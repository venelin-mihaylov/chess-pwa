// The frame every game plays in: player panels and clocks, undo, pause, result overlay,
// score, snapshots, the new-game sheet, the menu and the layout.
//
// A game module default-exports a description:
//   id, title, sides: [firstSide, secondSide], sideNames: {side: "White"}, aspect (board h / w),
//   features: {flip, draws, hints, coords, clock (false: always untimed, no time choice)},
//   hintHelp, soundHelp, reasons: {reason: text},
//   options?: [{id, title, help, default, choices: [[value, label]]}]: the game's own settings, shown
//     in the menu and kept in gamePrefs(id)[option id]; the controller's prefsChanged() runs on a change.
//   create(boardEl, api, {orientation}) -> controller
//   thumbnail(state) -> SVG markup for a saved position (state null = start position)
//   describe(state) -> {plies, turn}
//   preview() -> SVG markup for the theme picker
//   resultText?(result, state) -> sub-line for the game-over card
// The controller holds the rules state and draws the board:
//   reset(), load(state), save() -> state, turn(), plies(), undo(), status() -> null | {winner, reason},
//   sync(animated), abortInput(), orientation(), setOrientation(side, animated) -> Promise,
//   info(side, el), applyTable?(faceToFace, topSide, animated), canWin?(side), copyText?(meta),
//   prefsChanged?()
// turn() is whoever has to act now (on two phones only that phone may commit), so a game can
// hand the move to the other player mid-turn, e.g. to answer an offer. api.mySide is this
// phone's side when two phones are linked, else null.
import {play, unlockAudio, setSoundEnabled} from "./sounds.js"
import {$, load, store, toast, confirmDialog, formatScore, closeOnBackdrop} from "./common.js"
import {prefs, savePrefs, gamePrefs, applyTheme, setupThemePicker} from "./theme.js"
import {setupLink} from "./netplay.js"

const LOW_MS = 20000

export const TIME_CONTROLS = [
  {id: "none", title: "None", sub: "Untimed", base: 0, inc: 0},
  {id: "1+0", title: "1 min", sub: "Bullet", base: 60, inc: 0},
  {id: "3+2", title: "3 + 2", sub: "Blitz", base: 180, inc: 2},
  {id: "5+0", title: "5 min", sub: "Blitz", base: 300, inc: 0},
  {id: "10+0", title: "10 min", sub: "Rapid", base: 600, inc: 0},
  {id: "15+10", title: "15 + 10", sub: "Rapid", base: 900, inc: 10},
  {id: "30+0", title: "30 min", sub: "Classical", base: 1800, inc: 0},
  {id: "60+0", title: "60 min", sub: "Classical", base: 3600, inc: 0},
]
const tcById = id => TIME_CONTROLS.find(t => t.id === id) || TIME_CONTROLS[4]

const GENERIC_REASONS = {
  timeout: "Time ran out",
  resign: "Resignation",
  agreement: "Draw agreed",
}

export function runGame(G) {
  const app = $("#app")
  app.dataset.game = G.id
  document.title = G.title
  const KEY = {current: `${G.id}.current`, match: `${G.id}.match`, saves: `${G.id}.saves`}
  const gp = gamePrefs(G.id)
  const [S0, S1] = G.sides
  const features = Object.assign({flip: false, draws: false, hints: false, coords: false, clock: true}, G.features)
  // Games without clocks always start untimed and hide the time choice.
  const pickTc = id => (features.clock ? tcById(id) : TIME_CONTROLS[0])
  const reasons = {...GENERIC_REASONS, ...G.reasons}
  const other = s => (s === S0 ? S1 : S0)
  const sideName = s => G.sideNames[s]

  const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(KEY.match, {}))
  let game = newGameState(pickTc(gp.lastTc), 0)
  let paused = false
  let lastTick = performance.now()
  let lastSave = 0
  let lowWarned = {}
  let overlayDismissed = false
  // Two-phone play: which player (0/1) this phone is, and whether a change came from the other phone.
  let linked = false
  let myIndex = 0
  let applyingRemote = false
  let greeted = false

  function newGameState(tc, first) {
    return {
      tc: {id: tc.id, base: tc.base * 1000, inc: tc.inc * 1000},
      clocks: {[S0]: tc.base * 1000, [S1]: tc.base * 1000},
      clockStack: [],   // clocks as they were before each move, for undo
      first,            // which player (0/1) plays the side that moves first
      result: null,     // {winner: side | null, reason}
      scored: false,
    }
  }

  /* ---------- Game API ---------- */

  const api = {
    /** May a move be started now? Shows the result card when the game is over. */
    canStart() {
      if (game.result) {
        showResultOverlay()
        return false
      }
      if (!paused && notMyTurn()) {
        waitToast()
        return false
      }
      return !paused
    },
    /** Is the game live (not over, not paused)? */
    live: () => !game.result && !paused,
    /** Has the game been decided (by the rules, the clock, resignation or agreement)? */
    over: () => !!game.result,
    /**
     * Make a move. `apply` changes the rules state and draws it, returning true on success.
     * Handles the clocks, game end, score and autosave around it.
     */
    commit(apply) {
      if (game.result || paused || notMyTurn()) return false
      tick() // charge the time since the last clock tick to the mover
      if (game.result) return false // their flag fell in that last slice
      const mover = ctl.turn()
      const before = {...game.clocks}
      if (!apply()) return false
      if (hasClock() && ctl.plies() > 1) game.clocks[mover] += game.tc.inc
      game.clockStack.push(before)
      lastTick = performance.now()
      const st = ctl.status()
      if (st) finishGame(st.winner, st.reason)
      render()
      saveCurrent()
      broadcast()
      return true
    },
    play,
    toast,
    playerName: s => playerName(s),
    get hints() { return prefs.hints },
    get coords() { return prefs.coords },
    /** On two phones, the side this phone plays; null when both players share one phone. */
    get mySide() { return linked ? mySide() : null },
  }

  const ctl = G.create($("#board"), api, {orientation: G.sides.includes(gp.orientation) ? gp.orientation : S0})

  /* ---------- Persistence ---------- */

  function serializeGame() {
    const {tc, clocks, clockStack, first, result, scored} = game
    return {tc, clocks, clockStack, first, result, scored, state: ctl.save()}
  }

  function restoreGame(data) {
    ctl.load(data.state ?? data) // older chess saves kept the PGN at the top level
    game = {
      tc: data.tc,
      clocks: {...data.clocks},
      clockStack: (data.clockStack || []).map(s => ({...s})),
      first: data.first ?? data.white ?? 0,
      result: data.result || null,
      scored: !!data.scored,
    }
    // Keep the undo stack aligned with the move list even if older data is short.
    while (game.clockStack.length < ctl.plies()) game.clockStack.unshift({...game.clocks})
    lowWarned = {}
  }

  function saveCurrent() {
    lastSave = performance.now()
    store(KEY.current, serializeGame())
  }
  const saveMatch = () => store(KEY.match, match)

  /* ---------- Helpers ---------- */

  const playerIndex = side => (side === S0 ? game.first : 1 - game.first)
  const playerName = side => match.names[playerIndex(side)]
  const hasClock = () => game.tc.base > 0
  const clockStarted = () => hasClock() && ctl.plies() > 0
  const clockRunning = () => clockStarted() && !game.result && !paused && !document.hidden

  function formatClock(ms) {
    ms = Math.max(0, ms)
    if (ms < 10000) {
      const s = Math.floor(ms / 1000)
      const t = Math.floor((ms % 1000) / 100)
      return `0:0${s}.${t}`
    }
    const total = Math.ceil(ms / 1000)
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`
  }

  /* ---------- Results ---------- */

  function finishGame(winner, reason) {
    if (game.result) return // already decided; never score a game twice
    game.result = {winner, reason}
    ctl.abortInput()
    if (winner) match.score[playerIndex(winner)] += 1
    else {
      match.score[0] += 0.5
      match.score[1] += 0.5
    }
    game.scored = true
    overlayDismissed = false
    saveMatch()
    saveCurrent()
    setTimeout(() => play("end"), 180)
    render()
    broadcast()
  }

  function revertResult() {
    if (!game.result) return
    if (game.scored) {
      const {winner} = game.result
      if (winner) match.score[playerIndex(winner)] -= 1
      else {
        match.score[0] -= 0.5
        match.score[1] -= 0.5
      }
      match.score = match.score.map(s => Math.max(0, s))
      saveMatch()
    }
    game.result = null
    game.scored = false
  }

  function undo() {
    ctl.abortInput()
    if (game.result) {
      const reason = game.result.reason
      revertResult()
      if (reason === "resign" || reason === "agreement") {
        render()
        saveCurrent()
        broadcast("undo")
        toast("Result taken back")
        return
      }
    }
    if (!ctl.plies()) {
      render()
      return
    }
    ctl.undo()
    game.clocks = game.clockStack.pop() || game.clocks
    lowWarned = {}
    lastTick = performance.now()
    play("move")
    ctl.sync(true)
    render()
    saveCurrent()
    broadcast("undo")
  }

  /* ---------- Clock ---------- */

  function tick() {
    const now = performance.now()
    const dt = now - lastTick
    lastTick = now
    if (!clockRunning()) return
    const turn = ctl.turn()
    game.clocks[turn] -= dt
    if (game.clocks[turn] <= 10000 && !lowWarned[turn]) {
      lowWarned[turn] = true
      play("low")
    }
    if (game.clocks[turn] <= 0) {
      game.clocks[turn] = 0
      const winner = other(turn)
      if (ctl.canWin && !ctl.canWin(winner)) finishGame(null, "timeout")
      else finishGame(winner, "timeout")
      return
    }
    renderClocks()
    if (now - lastSave > 2000) saveCurrent()
  }
  setInterval(tick, 100)

  function setPaused(p) {
    if (p && !clockStarted()) return
    if (p && game.result) return
    paused = p
    lastTick = performance.now()
    render()
    saveCurrent()
    broadcast()
  }

  document.addEventListener("visibilitychange", () => {
    lastTick = performance.now()
    if (document.hidden) {
      // With two phones the other player is still there: leave the clock to them.
      if (clockStarted() && !game.result && !linked) {
        paused = true
        render()
      }
      saveCurrent()
    }
  })
  window.addEventListener("pagehide", saveCurrent)

  /* ---------- Rendering ---------- */

  const panels = {top: $("#panel-top"), bottom: $("#panel-bottom")}
  // With two phones, each phone shows its own player at the bottom.
  const bottomSide = () => (linked ? mySide() : ctl.orientation())
  const panelSide = which => (which === "bottom" ? bottomSide() : other(bottomSide()))

  function render() {
    for (const which of ["top", "bottom"]) renderPanel(panels[which], panelSide(which))
    app.classList.toggle("linked", linked)
    renderClocks()
    app.classList.toggle("paused", paused)
    const pauseBtn = $("#btn-pause")
    pauseBtn.disabled = !clockStarted() || !!game.result
    pauseBtn.querySelector("span").textContent = paused ? "Resume" : "Pause"
    $("#btn-undo").disabled = !ctl.plies() && !game.result
    renderOverlay()
  }

  function renderPanel(el, side) {
    el.dataset.color = side
    el.querySelector(".swatch").className = "swatch " + side
    el.querySelector(".name").textContent = playerName(side)
    el.querySelector(".score").textContent = formatScore(match.score[playerIndex(side)])
    el.classList.toggle("to-move", !game.result && ctl.turn() === side)
    el.classList.toggle("remote", linked && side !== mySide())
    el.classList.toggle("no-clock", !hasClock())
    ctl.info(side, el.querySelector(".captured"))
  }

  function renderClocks() {
    for (const which of ["top", "bottom"]) {
      const el = panels[which]
      const side = panelSide(which)
      const ms = game.clocks[side]
      el.querySelector(".clock-time").textContent = hasClock() ? formatClock(ms) : ""
      el.classList.toggle("active", clockStarted() && !game.result && ctl.turn() === side)
      el.classList.toggle("low", hasClock() && ms < LOW_MS && ms > 0)
      el.classList.toggle("flagged", hasClock() && ms <= 0)
    }
  }

  function renderOverlay() {
    const ov = $("#overlay")
    const actions = $("#overlay-actions")
    actions.textContent = ""
    const button = (label, cls, fn) => {
      const b = document.createElement("button")
      b.type = "button"
      b.className = cls
      b.textContent = label
      b.addEventListener("click", e => {
        e.stopPropagation()
        fn()
      })
      actions.appendChild(b)
    }
    if (game.result && !overlayDismissed) {
      const {winner, reason} = game.result
      $("#overlay-title").textContent = winner ? `${playerName(winner)} wins` : "Draw"
      let sub = (G.resultText && G.resultText(game.result, ctl.save())) || reasons[reason] || ""
      const turn = ctl.turn()
      if (reason === "timeout") {
        sub = winner ? `${playerName(other(winner))} ran out of time`
          : `${playerName(turn)} ran out of time, but ${playerName(other(turn))} can't win`
      }
      if (reason === "resign") sub = `${playerName(other(winner))} resigned`
      $("#overlay-sub").textContent = sub
      button("New game", "primary", openNewGame)
      button("Undo", "ghost", undo)
      button("See board", "ghost", () => {
        overlayDismissed = true
        renderOverlay()
      })
      ov.hidden = false
      ov.onclick = null
    } else if (paused && !game.result) {
      $("#overlay-title").textContent = "Paused"
      $("#overlay-sub").textContent = `${playerName(ctl.turn())} to move. Clocks are stopped.`
      button("Resume", "primary", () => setPaused(false))
      ov.hidden = false
      ov.onclick = () => setPaused(false)
    } else {
      ov.hidden = true
      ov.onclick = null
    }
  }

  function showResultOverlay() {
    overlayDismissed = false
    renderOverlay()
  }

  /* ---------- Layout ---------- */

  const aspect = G.aspect || 1
  function layout() {
    const cs = getComputedStyle(app)
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
    const W = app.clientWidth - padX
    const H = app.clientHeight - padY
    const landscape = W > H * 1.15
    app.classList.toggle("landscape", landscape)
    let width
    if (landscape) {
      width = Math.min(H / aspect, W - Math.max(250, W * 0.3))
    } else {
      const tools = $(".toolbar").offsetHeight
      // Real minimum panel height: clock button plus the panel's vertical padding.
      const panel = $("#panel-bottom")
      const ps = getComputedStyle(panel)
      const panelMin = panel.querySelector(".clock").offsetHeight + parseFloat(ps.paddingTop) + parseFloat(ps.paddingBottom)
      width = Math.min(W, (H - tools - Math.max(64, panelMin) * 2) / aspect)
    }
    width = Math.floor(Math.max(200, width))
    app.style.setProperty("--bw", width + "px")
    app.style.setProperty("--bh", Math.floor(width * aspect) + "px")
    applyRotation(false)
  }

  function applyRotation(animated = true) {
    const faceToFace = prefs.table && !linked && !app.classList.contains("landscape")
    app.classList.toggle("table", prefs.table && !linked)
    if (ctl.applyTable) ctl.applyTable(faceToFace, panelSide("top"), animated)
  }

  new ResizeObserver(layout).observe(app)
  window.addEventListener("orientationchange", () => setTimeout(layout, 200))

  /* ---------- Prefs ---------- */

  function applyPrefs() {
    setSoundEnabled(prefs.sound)
    app.classList.toggle("no-coords", !prefs.coords)
    $("#board").classList.toggle("no-coords", !prefs.coords)
    $("#opt-table").checked = prefs.table
    $("#opt-sound").checked = prefs.sound
    $("#opt-hints").checked = prefs.hints
    $("#opt-coords").checked = prefs.coords
    applyTheme()
    if (ctl.prefsChanged) ctl.prefsChanged()
  }

  /* ---------- Menu ---------- */

  const dlgMenu = $("#dlg-menu")
  const menuBtn = a => dlgMenu.querySelector(`[data-action="${a}"]`)
  menuBtn("draw").hidden = !features.draws
  menuBtn("flip").hidden = !features.flip
  menuBtn("copy").hidden = !ctl.copyText
  $("#opt-hints").closest(".switch-row").hidden = !features.hints
  $("#opt-coords").closest(".switch-row").hidden = !features.coords
  if (G.hintHelp) $("#hint-help").textContent = G.hintHelp
  if (G.soundHelp) $("#sound-help").textContent = G.soundHelp
  if (G.coordsHelp) $("#coords-help").textContent = G.coordsHelp
  const gameOpts = $("#game-opts")
  for (const o of G.options || []) {
    const row = document.createElement("label")
    row.className = "switch-row select-row"
    row.innerHTML = `<span><b></b><small></small></span><select></select>`
    row.querySelector("b").textContent = o.title
    row.querySelector("small").textContent = o.help
    const sel = row.querySelector("select")
    for (const [v, label] of o.choices) sel.add(new Option(label, v))
    sel.value = gp[o.id] ?? o.default
    sel.addEventListener("change", () => {
      gp[o.id] = sel.value
      savePrefs()
      if (ctl.prefsChanged) ctl.prefsChanged()
    })
    gameOpts.append(row)
  }

  $("#btn-menu").addEventListener("click", () => {
    const live = !game.result && ctl.plies() > 0
    menuBtn("draw").disabled = !live
    menuBtn("resign").disabled = !live
    menuBtn("link").textContent = linked ? "Disconnect other phone" : "Play on two phones"
    dlgMenu.showModal()
  })

  dlgMenu.addEventListener("click", async e => {
    if (e.target === dlgMenu) return dlgMenu.close() // backdrop tap
    const btn = e.target.closest("[data-action]")
    if (!btn) return
    dlgMenu.close()
    const a = btn.dataset.action
    if (a === "new") openNewGame()
    else if (a === "home") goHome()
    else if (a === "draw") {
      if (linked) {
        link.send({t: "draw?"})
        toast(`Draw offered to ${playerName(other(mySide()))}`)
      // The clock keeps running behind the confirm sheet, so re-check the game afterwards.
      } else if (await confirmDialog("Both players agree to a draw?", "Draw") && !game.result) finishGame(null, "agreement")
    } else if (a === "resign") {
      // With two phones, this phone's player resigns, whoever is to move.
      const c = linked ? mySide() : ctl.turn()
      if (await confirmDialog(`${playerName(c)} (${sideName(c)}) resigns?`, "Resign") && !game.result && (linked || ctl.turn() === c)) finishGame(other(c), "resign")
    } else if (a === "flip") {
      gp.orientation = other(ctl.orientation())
      savePrefs()
      await ctl.setOrientation(gp.orientation, true)
      render()
      applyRotation(false)
    } else if (a === "copy") copyMoves()
    else if (a === "link") {
      if (!linked) link.open()
      else if (await confirmDialog("Disconnect the other phone? The game stays saved on both.", "Disconnect")) link.disconnect()
    }
    else if (a === "reset-score") {
      if (await confirmDialog("Set both scores back to 0?", "Reset")) {
        match.score = [0, 0]
        saveMatch()
        render()
        broadcast()
      }
    }
  })

  $("#opt-table").addEventListener("change", e => {
    prefs.table = e.target.checked
    savePrefs()
    applyRotation(true)
  })
  $("#opt-sound").addEventListener("change", e => {
    prefs.sound = e.target.checked
    savePrefs()
    setSoundEnabled(prefs.sound)
    if (prefs.sound) play("move")
  })
  $("#opt-hints").addEventListener("change", e => {
    prefs.hints = e.target.checked
    savePrefs()
    if (ctl.prefsChanged) ctl.prefsChanged()
  })
  $("#opt-coords").addEventListener("change", e => {
    prefs.coords = e.target.checked
    savePrefs()
    applyPrefs()
  })

  async function copyMoves() {
    const text = ctl.copyText({
      names: {[S0]: playerName(S0), [S1]: playerName(S1)},
      result: game.result,
    })
    try {
      await navigator.clipboard.writeText(text)
      toast("Moves copied")
    } catch (e) {
      toast("Copying isn't allowed here")
    }
  }

  function goHome() {
    saveCurrent()
    // Coming from the picker, go back to it rather than stacking another history entry.
    const ref = document.referrer ? new URL(document.referrer) : null
    if (ref && ref.origin === location.origin && ref.pathname === location.pathname && !ref.searchParams.has("game") && history.length > 1) history.back()
    else location.replace("./")
  }
  $("#btn-home").addEventListener("click", goHome)

  setupThemePicker(() => G.preview())

  /* ---------- New game ---------- */

  const dlgNew = $("#dlg-new")
  const formNew = $("#form-new")
  let newFirst = 0
  let newTc = gp.lastTc
  $("#label-p0").textContent = sideName(S0)
  $("#label-p1").textContent = sideName(S1)
  for (const el of [$("#tc-title"), $("#tc-grid"), $("#new-hint")]) el.hidden = !features.clock
  $("#btn-swap").setAttribute("aria-label", "Swap sides")
  $("#btn-swap").title = "Swap sides"

  function openNewGame() {
    // Players swap sides from the previous game by default.
    newFirst = ctl.plies() ? 1 - game.first : game.first
    formNew.p0.value = match.names[newFirst]
    formNew.p1.value = match.names[1 - newFirst]
    newTc = game.tc.id || gp.lastTc
    renderTcGrid()
    dlgNew.returnValue = ""
    dlgNew.showModal()
  }

  function renderTcGrid() {
    const grid = $("#tc-grid")
    grid.textContent = ""
    for (const tc of TIME_CONTROLS) {
      const b = document.createElement("button")
      b.type = "button"
      b.setAttribute("aria-pressed", String(tc.id === newTc))
      b.innerHTML = `<b>${tc.title}</b><small>${tc.sub}</small>`
      b.addEventListener("click", () => {
        newTc = tc.id
        renderTcGrid()
      })
      grid.appendChild(b)
    }
    const tc = pickTc(newTc)
    $("#new-hint").textContent = tc.base
      ? `Each player gets ${tc.base / 60} min${tc.inc ? ` plus ${tc.inc} s per move` : ""}. Clocks start after ${sideName(S0)}'s first move.`
      : "No clocks. Play at your own pace."
  }

  $("#btn-swap").addEventListener("click", () => {
    newFirst = 1 - newFirst
    const a = formNew.p0.value
    formNew.p0.value = formNew.p1.value
    formNew.p1.value = a
  })

  closeOnBackdrop(dlgNew, "cancel")
  // A plain button (not a submit), so Enter/Go in a name field starts the game instead of closing.
  $("#btn-new-close").addEventListener("click", () => dlgNew.close("cancel"))
  formNew.addEventListener("submit", e => {
    e.preventDefault()
    dlgNew.close("start")
  })

  dlgNew.addEventListener("close", () => {
    if (dlgNew.returnValue !== "start") return
    match.names[newFirst] = formNew.p0.value.trim() || `Player ${newFirst + 1}`
    match.names[1 - newFirst] = formNew.p1.value.trim() || `Player ${2 - newFirst}`
    saveMatch()
    gp.lastTc = newTc
    savePrefs()
    startGame(pickTc(newTc), newFirst)
  })

  function startGame(tc, first) {
    ctl.abortInput()
    ctl.reset()
    game = newGameState(tc, first)
    paused = false
    lowWarned = {}
    overlayDismissed = false
    ctl.sync(true)
    render()
    saveCurrent()
    broadcast("new")
    faceMySide(true)
  }

  /* ---------- Snapshots ---------- */

  const dlgSaves = $("#dlg-saves")

  $("#btn-save").addEventListener("click", () => {
    const saves = load(KEY.saves, [])
    const snap = {
      id: Date.now().toString(36),
      savedAt: Date.now(),
      names: [...match.names],
      game: serializeGame(),
    }
    snap.game.scored = false
    saves.unshift(snap)
    if (store(KEY.saves, saves.slice(0, 50))) toast("Snapshot saved")
  })

  $("#btn-saves").addEventListener("click", () => {
    renderSaves()
    dlgSaves.showModal()
  })
  closeOnBackdrop(dlgSaves)

  function renderSaves() {
    const list = $("#save-list")
    const saves = load(KEY.saves, [])
    list.textContent = ""
    $("#save-empty").hidden = saves.length > 0
    const fmt = new Intl.DateTimeFormat(undefined, {dateStyle: "medium", timeStyle: "short"})
    for (const s of saves) {
      const g = s.game || {}
      const first = g.first ?? g.white ?? 0
      const state = g.state ?? g
      let info = {plies: 0, turn: S0}
      let thumb = ""
      try {
        info = G.describe(state)
        thumb = G.thumbnail(state)
      } catch (e) { /* corrupted entry: still list it */ }
      const nameOf = side => s.names[side === S0 ? first : 1 - first]
      const status = g.result
        ? (g.result.winner ? `${nameOf(g.result.winner)} won` : "Drawn")
        : `${sideName(info.turn)} to move`
      const li = document.createElement("li")
      li.className = "save-item"
      li.innerHTML = `<div class="mini">${thumb}</div>
        <div class="meta"><b></b><small></small><small></small></div>
        <div class="acts"><button type="button" class="primary" data-load>Resume</button><button type="button" class="ghost" data-del aria-label="Delete">✕</button></div>`
      li.querySelector("b").textContent = `${nameOf(S0)} vs ${nameOf(S1)}`
      const smalls = li.querySelectorAll("small")
      smalls[0].textContent = `${info.plies ? `${info.plies} ${info.plies === 1 ? "move" : "moves"} played` : "Not started"}, ${status}`
      smalls[1].textContent = fmt.format(new Date(s.savedAt))
      li.querySelector("[data-load]").addEventListener("click", () => resumeSnapshot(s))
      li.querySelector("[data-del]").addEventListener("click", () => {
        store(KEY.saves, load(KEY.saves, []).filter(x => x.id !== s.id))
        renderSaves()
      })
      list.appendChild(li)
    }
  }

  async function resumeSnapshot(s) {
    dlgSaves.close()
    const inProgress = ctl.plies() > 0 && !game.result
    if (inProgress && !(await confirmDialog("Replace the game in progress with this snapshot? Save it first if you want to keep it.", "Resume"))) return
    ctl.abortInput()
    const backup = serializeGame()
    try {
      restoreGame({...s.game, scored: false})
    } catch (e) {
      restoreGame(backup) // leave the game in progress exactly as it was
      ctl.sync(false)
      render()
      toast("This snapshot can't be opened")
      return
    }
    match.names = [...s.names]
    saveMatch()
    paused = clockStarted() && !game.result
    overlayDismissed = false
    ctl.sync(true)
    render()
    applyRotation(false)
    saveCurrent()
    broadcast("snapshot")
    faceMySide(true)
    toast("Snapshot resumed")
  }

  /* ---------- Two phones ---------- */

  // The phone that showed the first code is player 1 (match.names[0]), the other player 2.
  // Sides follow the players, so they swap between games as usual. After any change, the
  // phone that made it sends the whole game; the other phone takes it as it is.
  function mySide() {
    return playerIndex(S0) === myIndex ? S0 : S1
  }
  function notMyTurn() {
    return linked && ctl.turn() !== mySide()
  }
  let lastWaitToast = 0
  function waitToast() {
    if (performance.now() - lastWaitToast < 2500) return
    lastWaitToast = performance.now()
    toast(`${playerName(ctl.turn())} is playing on the other phone`)
  }

  // why: "undo", "new" or "snapshot" when the other phone should say what happened.
  let sendQueued = false
  let sendWhy = ""
  function broadcast(why = "") {
    if (!linked || applyingRemote) return
    sendWhy = why || sendWhy
    if (sendQueued) return
    sendQueued = true
    queueMicrotask(() => {
      sendQueued = false
      const w = sendWhy
      sendWhy = ""
      if (linked) link.send({t: "state", game: G.id, data: serializeGame(), names: match.names, score: match.score, paused, why: w})
    })
  }

  // Turn the board so this phone's pieces are at the bottom, then redraw the position.
  // Queued, so a turn never races a position change.
  let boardQueue = Promise.resolve()
  const needsTurn = () => features.flip && ctl.orientation() !== mySide()
  function faceMySide(animated) {
    boardQueue = boardQueue.then(async () => {
      if (!linked || !needsTurn()) return
      await ctl.setOrientation(mySide(), animated)
      ctl.sync(false)
      render()
      applyRotation(false)
    }).catch(() => {})
    return boardQueue
  }

  // The other phone is the other player, so this trusts it as far as a shared phone would
  // (it can undo, start a new game or reset the score), but checks shapes so a malformed
  // message can't break this phone's game.
  const isName = n => typeof n === "string" && n.length <= 40
  const isScore = x => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e6
  function validState(m) {
    return m.game === G.id && m.data && typeof m.data === "object" && m.data.tc && typeof m.data.tc === "object" &&
      Array.isArray(m.names) && m.names.length === 2 && m.names.every(isName) &&
      Array.isArray(m.score) && m.score.length === 2 && m.score.every(isScore)
  }

  function applyRemote(m) {
    if (!validState(m)) return
    const plies = ctl.plies()
    const hadResult = !!game.result
    const backup = serializeGame()
    ctl.abortInput()
    applyingRemote = true
    try {
      restoreGame(m.data)
      ctl.status() // a state the rules can't read throws here
    } catch (e) {
      try { restoreGame(backup) } catch (e2) { /* keep what loaded */ }
      ctl.sync(false)
      applyingRemote = false
      toast("The other phone sent a game this one can't open")
      return
    }
    try {
      match.names = [...m.names]
      match.score = [...m.score]
      saveMatch()
      paused = !!m.paused
      lastTick = performance.now()
      overlayDismissed = false
      if (needsTurn()) faceMySide(false)
      else ctl.sync(true)
      render()
      saveCurrent()
    } finally {
      applyingRemote = false
    }
    const by = playerName(other(mySide()))
    if (game.result && !hadResult) setTimeout(() => play("end"), 180)
    else if (m.why === "new") toast(`${by} started a new game. You play ${sideName(mySide())}.`)
    else if (m.why === "snapshot") toast(`${by} opened a saved game`)
    else if (m.why === "undo") toast(`${by} took back a move`)
    else if (ctl.plies() !== plies) play("move")
  }

  const link = setupLink({
    game: G.id,
    onOpen(role) {
      linked = true
      myIndex = role === "host" ? 0 : 1
      paused = false
      greeted = role === "host"
      if (role === "host") {
        broadcast()
        toast(`Connected. You play ${sideName(mySide())}.`)
        faceMySide(true)
      }
      applyRotation(false)
      render()
    },
    onMessage(m, channel) {
      if (channel !== "sync") return
      if (m.t === "state") {
        applyRemote(m)
        if (!greeted) {
          greeted = true
          toast(`Connected. You play ${sideName(mySide())}.`)
        }
      } else if (m.t === "draw?") {
        confirmDialog(`${playerName(other(mySide()))} offers a draw. Accept?`, "Accept").then(ok => {
          if (ok && !game.result) finishGame(null, "agreement")
          else link.send({t: "draw-no"})
        })
      } else if (m.t === "draw-no") toast("Draw declined")
    },
    onClose() {
      if (!linked) return
      linked = false
      toast("Disconnected. The game is saved on both phones.", 3500)
      applyRotation(false)
      render()
    },
  })

  /* ---------- Toolbar & keys ---------- */

  $("#btn-undo").addEventListener("click", undo)
  $("#btn-pause").addEventListener("click", () => setPaused(!paused))
  document.querySelectorAll(".clock").forEach(c => c.addEventListener("click", () => {
    if (clockStarted() && !game.result) setPaused(!paused)
  }))
  document.addEventListener("pointerdown", unlockAudio, {passive: true})
  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]")) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault()
      undo()
    } else if (e.key === " " && e.target === document.body) {
      e.preventDefault()
      setPaused(!paused)
    }
  })

  /* ---------- Boot ---------- */

  const saved = load(KEY.current, null)
  if (saved && saved.tc) {
    try {
      restoreGame(saved)
      // A reload always comes back paused if a clock was running.
      paused = clockStarted() && !game.result
    } catch (e) {
      ctl.reset()
      game = newGameState(pickTc(gp.lastTc), 0)
    }
  }

  applyPrefs()
  layout()
  ctl.sync(false)
  render()

  return {saveCurrent}
}
