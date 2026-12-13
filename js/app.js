import {Chess} from "../vendor/chess.js"
import {Chessboard, COLOR, INPUT_EVENT_TYPE, BORDER_TYPE} from "../vendor/cm-chessboard/src/Chessboard.js"
import {Markers, MARKER_TYPE} from "../vendor/cm-chessboard/src/extensions/markers/Markers.js"
import {PromotionDialog, PROMOTION_DIALOG_RESULT_TYPE} from "../vendor/cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js"
import {PieceRotation} from "../vendor/cm-chessboard/src/extensions/piece-rotation/PieceRotation.js"
import {play, unlockAudio, setSoundEnabled} from "./sounds.js"

/* ================= Constants ================= */

const ASSETS = "vendor/cm-chessboard/assets/"
const MK_LAST = {class: "marker-last", slice: "markerSquare"}
const MK_CHECK = {class: "marker-check", slice: "markerCircleFilled"}
const VALUES = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0}
const ORDER = ["q", "r", "b", "n", "p"]
const LOW_MS = 20000

const TIME_CONTROLS = [
  {id: "none", title: "None", sub: "Untimed", base: 0, inc: 0},
  {id: "1+0", title: "1 min", sub: "Bullet", base: 60, inc: 0},
  {id: "3+2", title: "3 + 2", sub: "Blitz", base: 180, inc: 2},
  {id: "5+0", title: "5 min", sub: "Blitz", base: 300, inc: 0},
  {id: "10+0", title: "10 min", sub: "Rapid", base: 600, inc: 0},
  {id: "15+10", title: "15 + 10", sub: "Rapid", base: 900, inc: 10},
  {id: "30+0", title: "30 min", sub: "Classical", base: 1800, inc: 0},
  {id: "60+0", title: "60 min", sub: "Classical", base: 3600, inc: 0},
]

const KEY = {current: "chess.current", match: "chess.match", prefs: "chess.prefs", saves: "chess.saves"}

/* ================= Storage ================= */

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key))
    return v ?? fallback
  } catch (e) {
    return fallback
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (e) {
    toast("Storage is full. Delete some saved games.")
    return false
  }
}

/* ================= State ================= */

const prefs = Object.assign(
  {theme: "auto", table: true, sound: true, hints: true, coords: true, orientation: "w", lastTc: "10+0"},
  load(KEY.prefs, {})
)
// Board scheme per appearance (lichess-style: pick a light-mode and a dark-mode board).
const BOARD_IDS = ["green", "brown", "blue", "deep-blue", "purple", "slate", "graphite", "walnut", "forest", "midnight"]
const DEFAULT_BOARDS = {light: "green", dark: "forest", oled: "midnight"}
prefs.boards = Object.assign({}, DEFAULT_BOARDS, prefs.boards)
for (const k of Object.keys(DEFAULT_BOARDS)) if (!BOARD_IDS.includes(prefs.boards[k])) prefs.boards[k] = DEFAULT_BOARDS[k]
const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(KEY.match, {}))

let chess = new Chess()
let game = newGameState(tcById(prefs.lastTc), 0)
let paused = false
let lastTick = performance.now()
let lastSave = 0
let lowWarned = {w: false, b: false}
let overlayDismissed = false

function tcById(id) {
  return TIME_CONTROLS.find(t => t.id === id) || TIME_CONTROLS[4]
}

function newGameState(tc, whiteIndex) {
  return {
    tc: {id: tc.id, base: tc.base * 1000, inc: tc.inc * 1000},
    clocks: {w: tc.base * 1000, b: tc.base * 1000},
    clockStack: [],   // clocks as they were before each move, for undo
    white: whiteIndex, // which player (0/1) has White
    result: null,     // {winner: "w" | "b" | null, reason}
    scored: false,
  }
}

function serializeGame() {
  return {pgn: chess.pgn(), ...game}
}

function restoreGame(data) {
  const c = new Chess()
  if (data.pgn) c.loadPgn(data.pgn)
  chess = c
  game = {
    tc: data.tc,
    clocks: {...data.clocks},
    clockStack: (data.clockStack || []).map(s => ({...s})),
    white: data.white ?? 0,
    result: data.result || null,
    scored: !!data.scored,
  }
  // Keep the undo stack aligned with the move list even if older data is short.
  while (game.clockStack.length < chess.history().length) game.clockStack.unshift({...game.clocks})
  lowWarned = {w: false, b: false}
}

function saveCurrent() {
  lastSave = performance.now()
  store(KEY.current, serializeGame())
}

function savePrefs() { store(KEY.prefs, prefs) }
function saveMatch() { store(KEY.match, match) }

/* ================= Helpers ================= */

const $ = (sel, root = document) => root.querySelector(sel)
const other = c => (c === "w" ? "b" : "w")
const colorName = c => (c === "w" ? "White" : "Black")
const playerIndex = color => (color === "w" ? game.white : 1 - game.white)
const playerName = color => match.names[playerIndex(color)]
const hasClock = () => game.tc.base > 0
const clockStarted = () => hasClock() && chess.history().length > 0
const clockRunning = () => clockStarted() && !game.result && !paused && !document.hidden

function formatClock(ms) {
  ms = Math.max(0, ms)
  if (ms < 10000) {
    // Tenths when time is short.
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

function formatScore(n) {
  const whole = Math.floor(n)
  const half = n - whole >= 0.5
  if (!whole && half) return "½"
  return `${whole}${half ? "½" : ""}`
}

function kingSquare(color) {
  const files = "abcdefgh"
  const rows = chess.board()
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = rows[r][f]
      if (p && p.type === "k" && p.color === color) return files[f] + (8 - r)
    }
  }
  return null
}

/** True if `color` has nothing left that could ever deliver mate (lone king, or king + one minor). */
function cannotMate(color) {
  const pieces = chess.board().flat().filter(p => p && p.color === color && p.type !== "k")
  if (pieces.length === 0) return true
  return pieces.length === 1 && (pieces[0].type === "n" || pieces[0].type === "b")
}

let toastTimer = null
function toast(text) {
  const el = $("#toast")
  el.textContent = text
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.hidden = true }, 2200)
}

function confirmDialog(text, yesLabel = "OK") {
  const dlg = $("#dlg-confirm")
  $("#confirm-text").textContent = text
  $("#confirm-yes").textContent = yesLabel
  dlg.returnValue = ""
  dlg.showModal()
  return new Promise(resolve => {
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "yes"), {once: true})
  })
}

/* ================= Board ================= */

const board = new Chessboard($("#board"), {
  position: chess.fen(),
  orientation: prefs.orientation,
  assetsUrl: ASSETS,
  style: {
    cssClass: "spruce",
    borderType: BORDER_TYPE.none,
    showCoordinates: true,
    pieces: {file: `pieces/${piecesFor(prefs.boards[appearanceMode()])}.svg`},
    animationDuration: 220,
  },
  extensions: [
    {class: Markers, props: {autoMarkers: MARKER_TYPE.square}},
    {class: PromotionDialog, props: {language: "en"}},
    {class: PieceRotation, props: {animationDuration: 380}},
  ],
})

board.enableMoveInput(inputHandler)

function inputHandler(event) {
  if (event.type === INPUT_EVENT_TYPE.movingOverSquare) return
  if (event.type !== INPUT_EVENT_TYPE.moveInputFinished) board.removeLegalMovesMarkers()

  if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
    unlockAudio()
    if (game.result) {
      showResultOverlay()
      return false
    }
    if (paused) return false
    const moves = chess.moves({square: event.squareFrom, verbose: true})
    if (prefs.hints) board.addLegalMovesMarkers(moves)
    return moves.length > 0
  }

  if (event.type === INPUT_EVENT_TYPE.validateMoveInput) {
    // A piece selected before the game ended or was paused must not move now.
    if (game.result || paused) return false
    const {squareFrom: from, squareTo: to} = event
    const candidates = chess.moves({square: from, verbose: true}).filter(m => m.to === to)
    if (!candidates.length) {
      // Tapping another own piece just changes the selection; don't buzz for that.
      const target = chess.get(to)
      if (!target || target.color !== chess.turn()) play("illegal")
      return false
    }
    if (candidates.some(m => m.promotion)) {
      const color = chess.turn()
      const gen = inputGeneration
      board.showPromotionDialog(to, color, result => {
        if (gen !== inputGeneration) return // game ended, undone or replaced meanwhile
        if (result && result.type === PROMOTION_DIALOG_RESULT_TYPE.pieceSelected) {
          makeMove({from, to, promotion: result.piece.charAt(1)})
        } else {
          board.setPosition(chess.fen(), true)
        }
      })
      return true
    }
    return makeMove({from, to})
  }
}

/** Drop any half-made move: selection, legal-move dots, and an open promotion dialog. */
let inputGeneration = 0
function abortMoveInput() {
  inputGeneration++
  if (board.isPromotionDialogShown && board.isPromotionDialogShown()) {
    const pd = board.getExtension(PromotionDialog)
    if (pd) {
      pd.state.callback = null
      pd.setDisplayState("hidden")
    }
    board.setPosition(chess.fen(), false)
  }
  if (board.cancelMoveInput) board.cancelMoveInput()
  board.removeLegalMovesMarkers()
}

function syncBoard(animated = true) {
  const process = board.state && board.state.moveInputProcess ? board.state.moveInputProcess : Promise.resolve()
  return process.then(() => board.setPosition(chess.fen(), animated)).then(() => {
    updateMarkers()
  })
}

function updateMarkers() {
  board.removeMarkers(MK_LAST)
  board.removeMarkers(MK_CHECK)
  const hist = chess.history({verbose: true})
  const last = hist[hist.length - 1]
  if (last) {
    board.addMarker(MK_LAST, last.from)
    board.addMarker(MK_LAST, last.to)
  }
  if (chess.inCheck()) {
    const k = kingSquare(chess.turn())
    if (k) board.addMarker(MK_CHECK, k)
  }
}

/* ================= Moves & results ================= */

function makeMove(m) {
  if (game.result || paused) {
    board.setPosition(chess.fen(), true)
    return false
  }
  tick() // charge the time since the last clock tick to the mover
  if (game.result) { // their flag fell in that last slice
    board.setPosition(chess.fen(), true)
    return false
  }
  const before = {...game.clocks}
  let move
  try {
    move = chess.move(m)
  } catch (e) {
    board.setPosition(chess.fen(), true)
    return false
  }
  if (hasClock() && chess.history().length > 1) {
    game.clocks[move.color] += game.tc.inc
  }
  game.clockStack.push(before)
  lastTick = performance.now()

  // Sound
  if (move.captured) play("capture")
  else if (chess.inCheck()) play("check")
  else if (move.promotion) play("promote")
  else if (move.flags.includes("k") || move.flags.includes("q")) play("castle")
  else play("move")
  if (move.captured && chess.inCheck()) setTimeout(() => play("check"), 90)

  syncBoard(true)
  checkGameEnd()
  render()
  saveCurrent()
  return true
}

function checkGameEnd() {
  if (chess.isCheckmate()) return finishGame(other(chess.turn()), "checkmate")
  if (chess.isStalemate()) return finishGame(null, "stalemate")
  if (chess.isInsufficientMaterial()) return finishGame(null, "insufficient")
  if (chess.isThreefoldRepetition()) return finishGame(null, "repetition")
  if (chess.isDrawByFiftyMoves()) return finishGame(null, "fifty")
}

const REASONS = {
  checkmate: "Checkmate",
  stalemate: "Stalemate",
  insufficient: "Not enough material to mate",
  repetition: "Same position three times",
  fifty: "Fifty moves without a capture or pawn move",
  timeout: "Time ran out",
  resign: "Resignation",
  agreement: "Draw agreed",
}

function finishGame(winner, reason) {
  if (game.result) return // already decided; never score a game twice
  abortMoveInput()
  game.result = {winner, reason}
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
  abortMoveInput()
  if (game.result) {
    const reason = game.result.reason
    revertResult()
    if (reason === "resign" || reason === "agreement") {
      render()
      saveCurrent()
      toast("Result taken back")
      return
    }
  }
  if (!chess.history().length) {
    render()
    return
  }
  chess.undo()
  game.clocks = game.clockStack.pop() || game.clocks
  lowWarned = {w: false, b: false}
  lastTick = performance.now()
  play("move")
  syncBoard(true)
  render()
  saveCurrent()
}

/* ================= Clock ================= */

function tick() {
  const now = performance.now()
  const dt = now - lastTick
  lastTick = now
  if (!clockRunning()) return
  const turn = chess.turn()
  game.clocks[turn] -= dt
  if (game.clocks[turn] <= 10000 && !lowWarned[turn]) {
    lowWarned[turn] = true
    play("low")
  }
  if (game.clocks[turn] <= 0) {
    game.clocks[turn] = 0
    const winner = other(turn)
    if (cannotMate(winner)) finishGame(null, "timeout")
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
}

document.addEventListener("visibilitychange", () => {
  lastTick = performance.now()
  if (document.hidden) {
    if (clockRunning() || (clockStarted() && !game.result)) {
      paused = true
      render()
    }
    saveCurrent()
  }
})
window.addEventListener("pagehide", saveCurrent)

/* ================= Rendering ================= */

const app = $("#app")
const panels = {top: $("#panel-top"), bottom: $("#panel-bottom")}

function panelColor(which) {
  const bottom = board.getOrientation()
  return which === "bottom" ? bottom : other(bottom)
}

function render() {
  for (const which of ["top", "bottom"]) renderPanel(panels[which], panelColor(which))
  renderClocks()
  app.classList.toggle("paused", paused)
  const pauseBtn = $("#btn-pause")
  pauseBtn.disabled = !clockStarted() || !!game.result
  pauseBtn.querySelector("span").textContent = paused ? "Resume" : "Pause"
  $("#btn-undo").disabled = !chess.history().length && !game.result
  renderOverlay()
}

function renderPanel(el, color) {
  el.dataset.color = color
  const swatch = el.querySelector(".swatch")
  swatch.className = "swatch " + color
  el.querySelector(".name").textContent = playerName(color)
  el.querySelector(".score").textContent = formatScore(match.score[playerIndex(color)])
  el.classList.toggle("to-move", !game.result && chess.turn() === color)
  el.classList.toggle("no-clock", !hasClock())

  // Pieces this player has taken (they are the opponent's colour).
  const taken = chess.history({verbose: true}).filter(m => m.color === color && m.captured).map(m => m.captured)
  const cap = el.querySelector(".captured")
  cap.textContent = ""
  const oc = other(color)
  let prev = null
  for (const type of ORDER) {
    for (const t of taken.filter(x => x === type)) {
      if (prev && prev !== t) cap.appendChild(Object.assign(document.createElement("span"), {className: "gap"}))
      prev = t
      cap.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 40 40" aria-label="${oc}${t}"><use href="#${oc}${t}"/></svg>`)
    }
  }
  const material = c => chess.board().flat().filter(p => p && p.color === c).reduce((s, p) => s + VALUES[p.type], 0)
  const adv = material(color) - material(oc)
  if (adv > 0) cap.insertAdjacentHTML("beforeend", `<span class="adv">+${adv}</span>`)
}

function renderClocks() {
  for (const which of ["top", "bottom"]) {
    const el = panels[which]
    const color = panelColor(which)
    const ms = game.clocks[color]
    el.querySelector(".clock-time").textContent = hasClock() ? formatClock(ms) : ""
    el.classList.toggle("active", clockStarted() && !game.result && chess.turn() === color)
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
    let sub = REASONS[reason]
    if (reason === "timeout") sub = winner ? `${playerName(other(winner))} ran out of time` : `${playerName(chess.turn())} ran out of time, but ${playerName(other(chess.turn()))} can't mate`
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
    $("#overlay-sub").textContent = `${playerName(chess.turn())} to move. Clocks are stopped.`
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

/* ================= Layout ================= */

function layout() {
  const cs = getComputedStyle(app)
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
  const W = app.clientWidth - padX
  const H = app.clientHeight - padY
  const landscape = W > H * 1.15
  app.classList.toggle("landscape", landscape)
  let size
  if (landscape) {
    size = Math.min(H, W - Math.max(250, W * 0.3))
  } else {
    const tools = $(".toolbar").offsetHeight
    // Real minimum panel height: clock button plus the panel's vertical padding.
    const panel = $("#panel-bottom")
    const ps = getComputedStyle(panel)
    const panelMin = panel.querySelector(".clock").offsetHeight + parseFloat(ps.paddingTop) + parseFloat(ps.paddingBottom)
    size = Math.min(W, H - tools - Math.max(64, panelMin) * 2)
  }
  app.style.setProperty("--bs", Math.floor(Math.max(200, size)) + "px")
  applyRotation(false)
}

function applyRotation(animated = true) {
  const faceToFace = prefs.table && !app.classList.contains("landscape")
  app.classList.toggle("table", prefs.table)
  const top = panelColor("top")
  const want = {[top]: faceToFace ? 180 : 0, [other(top)]: 0}
  for (const c of ["w", "b"]) {
    if (board.getPiecesRotation(c) !== want[c]) board.setPiecesRotation(want[c], {color: c, animated})
  }
}

new ResizeObserver(layout).observe(app)
window.addEventListener("orientationchange", () => setTimeout(layout, 200))

/* ================= Theme & prefs ================= */

/** Piece set per board: the true-black Midnight board uses outline-only pieces. */
function piecesFor(boardId) {
  return boardId === "midnight" ? "cburnett-outline" : "staunty"
}

// cm-chessboard copies the piece sprite into one hidden div and every piece (board,
// captured row, promotion picker, previews) is a <use href="#wk"> into it. Swapping that
// div's contents swaps the piece set everywhere at once.
let loadedPieces = null
function ensurePieces(name) {
  if (loadedPieces === null) {
    loadedPieces = name // the board was created with this set
    return
  }
  if (name === loadedPieces) return
  loadedPieces = name
  fetch(`${ASSETS}pieces/${name}.svg`).then(r => r.text()).then(text => {
    if (loadedPieces !== name) return // changed again meanwhile
    const holder = document.getElementById("cm-chessboard-sprite")
    if (!holder) return
    holder.innerHTML = text
    // Re-set each href so every browser re-resolves the reference to the new drawing.
    document.querySelectorAll('use[href^="#"]').forEach(u => u.setAttribute("href", u.getAttribute("href")))
  }).catch(() => {})
}

/** The appearance actually showing: light, dark or oled (Auto resolves via the phone setting). */
function appearanceMode() {
  if (["light", "dark", "oled"].includes(prefs.theme)) return prefs.theme
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function applyTheme() {
  const root = document.documentElement
  if (["light", "dark", "oled"].includes(prefs.theme)) root.dataset.theme = prefs.theme
  else delete root.dataset.theme
  root.dataset.board = prefs.boards[appearanceMode()]
  ensurePieces(piecesFor(root.dataset.board))
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim()
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute("content", bg))
  syncThemePicker()
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme)

function applyPrefs() {
  setSoundEnabled(prefs.sound)
  app.classList.toggle("no-coords", !prefs.coords)
  $("#board").classList.toggle("no-coords", !prefs.coords)
  $("#opt-table").checked = prefs.table
  $("#opt-sound").checked = prefs.sound
  $("#opt-hints").checked = prefs.hints
  $("#opt-coords").checked = prefs.coords
  applyTheme()
}

/* ================= Menu ================= */

const dlgMenu = $("#dlg-menu")

$("#btn-menu").addEventListener("click", () => {
  const live = !game.result && chess.history().length > 0
  dlgMenu.querySelector('[data-action="draw"]').disabled = !live
  dlgMenu.querySelector('[data-action="resign"]').disabled = !live
  dlgMenu.showModal()
})

dlgMenu.addEventListener("click", async e => {
  if (e.target === dlgMenu) return dlgMenu.close() // backdrop tap
  const btn = e.target.closest("[data-action]")
  if (btn) {
    dlgMenu.close()
    const a = btn.dataset.action
    if (a === "new") openNewGame()
    else if (a === "draw") {
      // The clock keeps running behind the confirm sheet, so re-check the game afterwards.
      if (await confirmDialog("Both players agree to a draw?", "Draw") && !game.result) finishGame(null, "agreement")
    } else if (a === "resign") {
      const c = chess.turn()
      if (await confirmDialog(`${playerName(c)} (${colorName(c)}) resigns?`, "Resign") && !game.result && chess.turn() === c) finishGame(other(c), "resign")
    } else if (a === "flip") {
      prefs.orientation = other(board.getOrientation())
      savePrefs()
      await board.setOrientation(prefs.orientation, true)
      updateMarkers()
      render()
      applyRotation(false)
    } else if (a === "copy-pgn") copyPgn()
    else if (a === "reset-score") {
      if (await confirmDialog("Set both scores back to 0?", "Reset")) {
        match.score = [0, 0]
        saveMatch()
        render()
      }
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
})
$("#opt-coords").addEventListener("change", e => {
  prefs.coords = e.target.checked
  savePrefs()
  applyPrefs()
})

async function copyPgn() {
  const c = new Chess()
  c.loadPgn(chess.pgn())
  c.setHeader("Event", "Casual game")
  c.setHeader("Date", new Date().toISOString().slice(0, 10).replace(/-/g, "."))
  c.setHeader("White", playerName("w"))
  c.setHeader("Black", playerName("b"))
  if (game.result) c.setHeader("Result", game.result.winner === "w" ? "1-0" : game.result.winner === "b" ? "0-1" : "1/2-1/2")
  const text = c.pgn()
  try {
    await navigator.clipboard.writeText(text)
    toast("Moves copied")
  } catch (e) {
    toast("Copying isn't allowed here")
  }
}

/* ================= Theme picker ================= */

// Appearance (app chrome) and board colours are chosen separately; each appearance
// remembers its own board, so Auto can use a light board by day and a dark one at night.
const APPEARANCES = [
  {id: "auto", name: "Auto", scopes: ["tp-light", "tp-dark"]},
  {id: "light", name: "Light", scopes: ["tp-light"]},
  {id: "dark", name: "Dark", scopes: ["tp-dark"]},
  {id: "oled", name: "OLED", scopes: ["tp-oled"]},
]
const BOARDS = [
  {id: "green", name: "Green"},
  {id: "brown", name: "Brown"},
  {id: "blue", name: "Blue"},
  {id: "deep-blue", name: "Deep blue"},
  {id: "purple", name: "Purple"},
  {id: "slate", name: "Slate"},
  {id: "graphite", name: "Graphite"},
  {id: "walnut", name: "Walnut"},
  {id: "forest", name: "Forest"},
  {id: "midnight", name: "Midnight"},
]
const MODE_NAMES = {light: "light", dark: "dark", oled: "OLED"}

const sq = (x, y, dark, extra = "") =>
  `<rect x="${x}" y="${y}" width="40" height="40" style="fill:var(${dark ? "--sq-dark" : "--sq-light"})"${extra}/>`

// Live preview: three ranks of a real-looking position in the current colours.
function livePreview() {
  let out = ""
  for (let r = 0; r < 3; r++) for (let f = 0; f < 8; f++) out += sq(f * 40, r * 40, (r + f) % 2 === 1)
  out += `<rect x="160" y="40" width="40" height="40" style="fill:var(--last)"/>`
  out += `<rect x="200" y="80" width="40" height="40" style="fill:var(--last)"/>`
  out += `<rect x="80" y="80" width="40" height="40" style="fill:var(--select)"/>`
  out += `<circle cx="60" cy="60" r="7" style="fill:var(--mark)"/><circle cx="140" cy="60" r="7" style="fill:var(--mark)"/>`
  const top = ["br", "bn", "bb", "bq", "bk", "bb", "", "br"]
  top.forEach((p, f) => { if (p) out += `<use href="#${p}" x="${f * 40}" y="0"/>` })
  out += `<use href="#bn" x="160" y="40"/>`
  const bottom = ["wp", "wp", "wb", "wp", "wq", "wn", "wp", "wp"]
  bottom.forEach((p, f) => { out += `<use href="#${p}" x="${f * 40}" y="80"/>` })
  return `<svg viewBox="0 0 320 120" aria-hidden="true">${out}</svg>`
}

function boardSwatch(id) {
  return `<svg class="bd-${id}" viewBox="0 0 80 80" aria-hidden="true">` +
    sq(0, 0, false) + sq(40, 0, true) + sq(0, 40, true) + sq(40, 40, false) + `</svg>`
}

const dlgTheme = $("#dlg-theme")
const appearanceGrid = $("#appearance-grid")
const boardGrid = $("#board-grid")

for (const a of APPEARANCES) {
  const b = document.createElement("button")
  b.type = "button"
  b.className = "ap-card"
  b.dataset.appearance = a.id
  b.setAttribute("role", "radio")
  b.innerHTML = `<span class="ap-tile">${a.scopes.map(s => `<span class="${s}"><i></i></span>`).join("")}</span><span class="ap-name"></span>`
  b.querySelector(".ap-name").textContent = a.name
  b.addEventListener("click", () => {
    prefs.theme = a.id
    savePrefs()
    applyTheme()
  })
  appearanceGrid.appendChild(b)
}

for (const bd of BOARDS) {
  const b = document.createElement("button")
  b.type = "button"
  b.className = "bd-card"
  b.dataset.board = bd.id
  b.setAttribute("role", "radio")
  b.innerHTML = `${boardSwatch(bd.id)}<span></span>`
  b.querySelector("span").textContent = bd.name
  b.addEventListener("click", () => {
    prefs.boards[appearanceMode()] = bd.id
    savePrefs()
    applyTheme()
  })
  boardGrid.appendChild(b)
}

function syncThemePicker() {
  const mode = appearanceMode()
  $("#tp-live").innerHTML = livePreview()
  $("#board-heading").textContent = prefs.theme === "auto"
    ? `Board for ${MODE_NAMES[mode]} mode (your phone is in ${MODE_NAMES[mode]} mode now)`
    : `Board for ${MODE_NAMES[mode]} mode`
  appearanceGrid.querySelectorAll(".ap-card").forEach(b => b.setAttribute("aria-checked", String(b.dataset.appearance === prefs.theme)))
  boardGrid.querySelectorAll(".bd-card").forEach(b => b.setAttribute("aria-checked", String(b.dataset.board === prefs.boards[mode])))
}

$("#btn-theme").addEventListener("click", () => {
  applyTheme()
  dlgTheme.showModal()
})
dlgTheme.addEventListener("click", e => {
  if (e.target === dlgTheme) dlgTheme.close()
})

/* ================= New game ================= */

const dlgNew = $("#dlg-new")
const formNew = $("#form-new")
let newWhite = 0
let newTc = prefs.lastTc

function openNewGame() {
  // Players swap colours from the previous game by default.
  newWhite = chess.history().length ? 1 - game.white : game.white
  formNew.white.value = match.names[newWhite]
  formNew.black.value = match.names[1 - newWhite]
  newTc = game.tc.id || prefs.lastTc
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
  const tc = tcById(newTc)
  $("#new-hint").textContent = tc.base
    ? `Each player gets ${tc.base / 60} min${tc.inc ? ` plus ${tc.inc} s per move` : ""}. Clocks start after White's first move.`
    : "No clocks. Play at your own pace."
}

$("#btn-swap").addEventListener("click", () => {
  newWhite = 1 - newWhite
  const w = formNew.white.value
  formNew.white.value = formNew.black.value
  formNew.black.value = w
})

dlgNew.addEventListener("click", e => {
  if (e.target === dlgNew) dlgNew.close("cancel")
})
// A plain button (not a submit), so Enter/Go in a name field starts the game instead of closing.
$("#btn-new-close").addEventListener("click", () => dlgNew.close("cancel"))
formNew.addEventListener("submit", e => {
  e.preventDefault()
  dlgNew.close("start")
})

dlgNew.addEventListener("close", () => {
  if (dlgNew.returnValue !== "start") return
  match.names[newWhite] = formNew.white.value.trim() || `Player ${newWhite + 1}`
  match.names[1 - newWhite] = formNew.black.value.trim() || `Player ${2 - newWhite}`
  saveMatch()
  prefs.lastTc = newTc
  savePrefs()
  startGame(tcById(newTc), newWhite)
})

function startGame(tc, whiteIndex) {
  abortMoveInput()
  chess = new Chess()
  game = newGameState(tc, whiteIndex)
  paused = false
  lowWarned = {w: false, b: false}
  overlayDismissed = false
  board.removeLegalMovesMarkers()
  syncBoard(true)
  render()
  saveCurrent()
}

/* ================= Snapshots ================= */

const dlgSaves = $("#dlg-saves")

$("#btn-save").addEventListener("click", () => {
  const saves = load(KEY.saves, [])
  const snap = {
    id: Date.now().toString(36),
    savedAt: Date.now(),
    names: [...match.names],
    fen: chess.fen(),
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
dlgSaves.addEventListener("click", e => {
  if (e.target === dlgSaves) dlgSaves.close()
})

function miniBoard(fen) {
  const rows = fen.split(" ")[0].split("/")
  let squares = ""
  let pieces = ""
  rows.forEach((row, r) => {
    let f = 0
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch)
      else if (/^[pnbrqk]$/i.test(ch)) {
        const color = ch === ch.toUpperCase() ? "w" : "b"
        pieces += `<use href="#${color}${ch.toLowerCase()}" x="${f * 40}" y="${r * 40}"/>`
        f++
      }
    }
  })
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      squares += `<rect x="${f * 40}" y="${r * 40}" width="40" height="40" style="fill:var(${(r + f) % 2 ? "--sq-dark" : "--sq-light"})"/>`
    }
  }
  return `<svg class="mini" viewBox="0 0 320 320" aria-hidden="true">${squares}${pieces}</svg>`
}

function renderSaves() {
  const list = $("#save-list")
  const saves = load(KEY.saves, [])
  list.textContent = ""
  $("#save-empty").hidden = saves.length > 0
  const fmt = new Intl.DateTimeFormat(undefined, {dateStyle: "medium", timeStyle: "short"})
  for (const s of saves) {
    const g = s.game
    const wName = s.names[g.white ?? 0]
    const bName = s.names[1 - (g.white ?? 0)]
    const tmp = new Chess()
    try { tmp.loadPgn(g.pgn || "") } catch (e) { /* corrupted entry: still show it */ }
    const moveNo = Math.ceil(tmp.history().length / 2)
    const status = g.result
      ? (g.result.winner ? `${s.names[g.result.winner === "w" ? g.white : 1 - g.white]} won` : "Drawn")
      : `${colorName(tmp.turn())} to move`
    const li = document.createElement("li")
    li.className = "save-item"
    li.innerHTML = `${miniBoard(s.fen)}
      <div class="meta"><b></b><small></small><small></small></div>
      <div class="acts"><button type="button" class="primary" data-load>Resume</button><button type="button" class="ghost" data-del aria-label="Delete">✕</button></div>`
    li.querySelector("b").textContent = `${wName} vs ${bName}`
    const smalls = li.querySelectorAll("small")
    smalls[0].textContent = `Move ${moveNo || 0}, ${status}`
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
  const inProgress = chess.history().length > 0 && !game.result
  if (inProgress && !(await confirmDialog("Replace the game in progress with this snapshot? Save it first if you want to keep it.", "Resume"))) return
  abortMoveInput()
  match.names = [...s.names]
  saveMatch()
  restoreGame({...s.game, scored: false})
  paused = clockStarted() && !game.result
  overlayDismissed = false
  board.removeLegalMovesMarkers()
  syncBoard(true)
  render()
  applyRotation(false)
  saveCurrent()
  toast("Snapshot resumed")
}

/* ================= Toolbar & keys ================= */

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

/* ================= Boot ================= */

const saved = load(KEY.current, null)
if (saved && saved.tc) {
  try {
    restoreGame(saved)
    // A reload always comes back paused if a clock was running.
    paused = clockStarted() && !game.result
  } catch (e) {
    chess = new Chess()
    game = newGameState(tcById(prefs.lastTc), 0)
  }
}

applyPrefs()
layout()
board.setPosition(chess.fen(), false).then(updateMarkers)
render()

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  // When an update installs, the new worker takes over; reload once so the page runs the new files.
  const hadController = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return
    reloading = true
    saveCurrent()
    location.reload()
  })
  navigator.serviceWorker.register("sw.js").then(reg => reg.update()).catch(() => {})
}
