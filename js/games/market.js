// Downtown: an original two-player property game set in a modern city.
// Roll, go round the city, buy places, collect rent, build up whole streets, haggle with your
// rival. After 20 rounds the richer player wins, unless one goes broke first.
// The rules live in market/rules.js (pure); this file draws the board and takes the input.
import {svgEl, animate} from "../grid-board.js"
import * as R from "./market/rules.js"
import {gamePrefs, savePrefs} from "../theme.js"
import {SIZE, INNER, PAWN, boardMarkup, ownership, placeUnder, tokenAt, pawnMarkup, characterSvg, cell, landmarkMarkup} from "./market/board.js"

const {SPACES, GROUPS, other} = R
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c])
// What stands on a place, by build level.
const LEVELS = ["", "1 house", "2 houses", "Hotel"]
const crowns = n => `${n} coin${Math.abs(n) === 1 ? "" : "s"}`

/* ---------- Saved games ---------- */

const isSeed = x => Number.isInteger(x) && x >= 0 && x < 2 ** 32
function stateOf(saved) {
  // Version 2 is the 32-space board (games from the first, smaller board can't be replayed on it);
  // version 3 ends the turn once a turned-down place is settled. Each game replays by its own version.
  if (!saved || ![2, 3].includes(saved.v) || !isSeed(saved.seed) || !Array.isArray(saved.actions) || saved.actions.length > 5000) throw new Error("bad market game")
  return R.replay(saved.seed, saved.actions, versionOf(saved), roundsOf(saved))
}
// Rounds in the game: 0 for no limit. Games saved before the setting have 20.
const roundsOf = saved => (Number.isInteger(saved.rounds) && saved.rounds >= 0 && saved.rounds <= 999 ? saved.rounds : R.ROUNDS)
const roundsPref = () => { const n = Number(gamePrefs("market").rounds ?? R.ROUNDS); return Number.isInteger(n) && n >= 0 ? n : R.ROUNDS }
// A game with no moves yet plays by the newest rules.
const versionOf = saved => (saved.actions.length ? saved.v : R.VERSION)
const newSeed = () => (Math.random() * 2 ** 32) >>> 0

function safeState(saved) {
  try {
    return stateOf(saved)
  } catch (e) {
    return R.newState(1)
  }
}

/* ---------- Thumbnails ---------- */

function miniBoard(s, cls = "") {
  const {under, over} = ownership(s)
  return `<svg class="mini mk-board city ${cls}" viewBox="0 0 ${SIZE} ${SIZE}" aria-hidden="true">${boardMarkup(under)}<g>${over}</g>` +
    `<g class="mk-tokens">${["r", "y"].map(side => {
      const p = tokenAt(s.pos[side], side, s.pos.r === s.pos.y)
      return `<g transform="translate(${p.x} ${p.y})">${pawnMarkup(side, PAWN * 1.25)}</g>`
    }).join("")}</g></svg>`
}

function thumbnail(saved) {
  return miniBoard(safeState(saved))
}

function describe(saved) {
  try {
    return {plies: saved.actions.length, turn: R.actor(stateOf(saved))}
  } catch (e) {
    return {plies: 0, turn: "r"}
  }
}

function preview() {
  const s = R.newState(7)
  Object.assign(s.owner, {1: "r", 3: "r", 5: "r", 4: "y", 12: "y", 9: "y", 21: "r", 22: "r", 29: "y"})
  s.level[1] = 2
  s.level[3] = 1
  s.pos = {r: 14, y: 26}
  return miniBoard(s, "preview")
}

/* ---------- Dice ---------- */

const PIPS = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]}
const pips = n => `<svg viewBox="-30 -30 60 60" aria-hidden="true">${PIPS[n].map(([x, y]) => `<circle cx="${x * 15}" cy="${y * 15}" r="6"/>`).join("")}</svg>`
// A die is a cube of six faces (opposite faces add up to 7). Each face is turned out from the
// middle; turning the cube by the opposite of a face's turn brings that face to the front.
const FACES = {1: [0, 0], 6: [0, 180], 3: [0, 90], 4: [0, -90], 2: [90, 0], 5: [-90, 0]}  // [rotateX, rotateY]
const cubeTurn = (n, tilt, spinX = 0, spinY = 0) => `rotateZ(${tilt}deg) rotateX(${-FACES[n][0] + spinX}deg) rotateY(${-FACES[n][1] + spinY}deg)`
const dieCube = (n, tilt) => `<div class="mk-die" role="img" aria-label="${n}"><div class="mk-cube" style="transform:${cubeTurn(n, tilt)}">` +
  Object.entries(FACES).map(([f, [x, y]]) => `<div class="mk-face" style="transform:rotateY(${y}deg) rotateX(${x}deg) translateZ(var(--half))">${pips(f)}</div>`).join("") +
  `</div></div>`
// A small fixed lean for each roll, so the dice don't sit square but don't twitch on redraws either.
const leanOf = (n, k) => ((n * 37 + k * 23) % 19) - 9

/** Throw the dice in, tumbling, and settle them on their numbers. */
function rollDice(box, dice, n, play) {
  const dies = [...box.querySelectorAll(".mk-die")]
  const turns = dies.map((die, k) => {
    const cube = die.querySelector(".mk-cube")
    const spin = () => (Math.random() < 0.5 ? -1 : 1) * 360 * (2 + Math.floor(Math.random() * 2))
    const from = cubeTurn(dice[k], leanOf(n, k) - 90 + Math.random() * 180, spin(), spin())
    const to = cubeTurn(dice[k], leanOf(n, k))
    const delay = k * 70
    const dx = k ? 1 : -1
    return Promise.all([
      animate(die, [
        {transform: `translate(${-220 + dx * 30}%, 170%) scale(1.6)`, offset: 0},
        {transform: `translate(${-40 + dx * 10}%, -35%) scale(1.25)`, offset: 0.42},
        {transform: "translate(0, 0) scale(1)", offset: 0.66},
        {transform: "translate(6%, -10%) scale(1.04)", offset: 0.8},
        {transform: "translate(0, 0) scale(1)", offset: 1},
      ], {duration: 1050, delay, easing: "ease-out", fill: "backwards"}),
      animate(cube, [{transform: from}, {transform: to}], {duration: 1050, delay, easing: "cubic-bezier(.15,.6,.25,1)", fill: "backwards"}),
    ])
  })
  setTimeout(() => play("dice"), 640)
  return Promise.all(turns)
}

/* ---------- The game ---------- */

function create(el, api) {
  let seed = newSeed()
  let version = R.VERSION
  let rounds = roundsPref()
  let actions = []
  let s = R.newState(seed, R.VERSION, rounds)

  // What the screen is doing: picking a space to look at, or putting together a trade.
  let picked = null
  let trade = null        // {give: Set, get: Set, giveCash, getCash}
  let faceToFace = false
  let topSide = "y"
  let anim = 0            // bumps to cancel a running animation
  let moving = false

  el.textContent = ""
  el.classList.add("mk-host", "city")
  const life = () => { el.dataset.life = gamePrefs("market").life || "lively" }
  life()
  const svg = svgEl("svg", {viewBox: `0 0 ${SIZE} ${SIZE}`, class: "grid-board mk-board", role: "img", "aria-label": "City board"}, el)
  svg.innerHTML = boardMarkup()
  const own = svgEl("g", {class: "mk-owners"}, svg)
  const marks = svgEl("g", {class: "mk-marks"}, svg)
  const tokens = {}
  for (const side of ["r", "y"]) {
    tokens[side] = svgEl("g", {class: "mk-token"}, svg)
    tokens[side].innerHTML = pawnMarkup(side, PAWN)
  }
  // The middle of the board, inside the ring road: the panel, over the city's north side.
  const centre = document.createElement("div")
  centre.className = "mk-centre"
  el.append(centre)
  const inset = v => `${(v / SIZE) * 100}%`
  Object.assign(centre.style, {left: inset(INNER.x), top: inset(INNER.y), width: inset(INNER.w), height: inset(INNER.h)})
  // The place the panel shows: the one being looked at, else where the player who acts now stands.
  // While a pawn walks it keeps showing the last place, so the picture doesn't run ahead of it.
  let shown = 0
  const landmark = (i, cls = "") => `<div class="mk-lm ${cls}" aria-hidden="true">${landmarkMarkup(i)}</div>`

  svg.addEventListener("pointerdown", e => {
    if (e.button > 0) return
    const g = e.target.closest(".mk-space")
    if (!g) return
    e.preventDefault()
    tapSpace(Number(g.dataset.i))
  })
  centre.addEventListener("click", e => {
    const b = e.target.closest("button[data-do]")
    if (b && !b.disabled) act(b.dataset.do, b.dataset.arg)
  })

  /* ---------- Who may do what on this phone ---------- */

  const me = () => R.actor(s)
  // On two phones only the player who has to act gets the buttons.
  const myMove = () => api.mySide == null || api.mySide === me()
  const name = side => esc(api.playerName(side))

  /* ---------- Input ---------- */

  function tapSpace(i) {
    if (trade && R.ownable(i)) {
      const side = s.owner[i]
      if (!side) return api.toast("Nobody owns that yet")
      if (R.check(s, {t: "offer", give: {cash: 0, spaces: side === s.turn ? [i] : []}, get: {cash: 0, spaces: side === s.turn ? [] : [i]}})) {
        api.play("illegal")
        return api.toast("Sell the houses on that street first")
      }
      const set = side === s.turn ? trade.give : trade.get
      if (set.has(i)) set.delete(i)
      else set.add(i)
      api.play("tick")
      return draw()
    }
    picked = picked === i ? null : i
    draw()
  }

  function act(what, arg) {
    const i = Number(arg)
    switch (what) {
      case "close": picked = null; return draw()
      case "fold": {
        // Fold the panel down to the question and its buttons, to see the whole city (kept as a setting).
        const gp = gamePrefs("market")
        gp.fold = gp.fold === "1" ? "" : "1"
        savePrefs()
        return draw()
      }
      case "trade":
        trade = {give: new Set(), get: new Set(), giveCash: 0, getCash: 0}
        picked = null
        return draw()
      case "cancel-trade": trade = null; return draw()
      case "cash": {
        const [which, d] = arg.split(":")
        const key = which === "give" ? "giveCash" : "getCash"
        const cap = Math.max(0, s.cash[which === "give" ? s.turn : other(s.turn)])
        trade[key] = Math.max(0, Math.min(cap, trade[key] + Number(d)))
        return draw()
      }
      case "send": {
        const a = {t: "offer", give: {cash: trade.giveCash, spaces: [...trade.give]}, get: {cash: trade.getCash, spaces: [...trade.get]}}
        if (run(a)) trade = null
        return
      }
      case "build": case "sell": case "pawn": case "redeem":
        return run({t: what, s: i})
      default:
        return run({t: what})
    }
  }

  function run(a) {
    if (!api.canStart() || moving) return false
    const why = R.check(s, a)
    if (why) {
      api.play("illegal")
      api.toast(why)
      return false
    }
    return api.commit(() => {
      actions.push(a)
      held = false
      R.apply(s, a)
      if (a.t === "roll" || a.t === "end") picked = null
      show(true)
      return true
    })
  }

  /* ---------- Drawing ---------- */

  function placeTokens() {
    const both = s.pos.r === s.pos.y
    for (const side of ["r", "y"]) {
      const p = tokenAt(s.pos[side], side, both)
      tokens[side].style.transform = `translate(${p.x}px, ${p.y}px)`
      tokens[side].classList.toggle("to-move", !s.over && R.actor(s) === side)
    }
  }

  function drawBoard() {
    const {under, over} = ownership(s)
    placeUnder(svg, under)
    own.innerHTML = over
    marks.textContent = ""
    const ring = (i, cls) => {
      const c = cell(i)
      svgEl("rect", {class: cls, x: c.x + 4, y: c.y + 4, width: c.w - 8, height: c.h - 8, rx: 8}, marks)
    }
    if (trade) {
      for (const i of trade.give) ring(i, "mk-pick give")
      for (const i of trade.get) ring(i, "mk-pick get")
    } else if (s.pending && s.pending.kind === "trade") {
      for (const i of s.pending.give.spaces) ring(i, "mk-pick give")
      for (const i of s.pending.get.spaces) ring(i, "mk-pick get")
    } else if (picked != null) ring(picked, "mk-pick")
    else if (s.pending && s.pending.s != null) ring(s.pending.s, "mk-pick")
  }

  // Animate what the last action did (walk the token, roll the dice), then settle.
  async function show(animated) {
    const gen = ++anim
    drawBoard()
    const steps = animated && s.events.some(e => e.move || e.dice)
    if (!steps) {
      placeTokens()
      draw()
      sounds(animated)
      autoRoll()
      return
    }
    moving = true
    draw(true)
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
    let both = false
    for (const e of s.events) {
      if (gen !== anim) return
      if (e.dice) {
        if (reduced) api.play("dice")
        else await rollDice(centre, e.dice, s.n, api.play)
        await wait(reduced ? 0 : 150)
      }
      if (e.move) {
        const tok = tokens[e.move]
        const at = i => tokenAt(i, e.move, false)
        if (e.jump) {
          const a = at(e.from)
          const b = at(e.to)
          if (e.stocks) api.play("crack")
          await animate(tok, [{transform: `translate(${a.x}px, ${a.y}px)`}, {transform: `translate(${b.x}px, ${b.y}px)`}], {duration: 420, easing: "ease-in-out"})
          tok.style.transform = `translate(${b.x}px, ${b.y}px)`
        } else {
          for (let k = 1; k <= e.steps; k++) {
            if (gen !== anim) return
            const a = at((e.from + k - 1) % R.N)
            const b = at((e.from + k) % R.N)
            await animate(tok, [
              {transform: `translate(${a.x}px, ${a.y}px)`},
              {transform: `translate(${(a.x + b.x) / 2}px, ${(a.y + b.y) / 2 - 26}px) scale(1.12)`},
              {transform: `translate(${b.x}px, ${b.y}px)`},
            ], {duration: 150, easing: "ease-in-out"})
            tok.style.transform = `translate(${b.x}px, ${b.y}px)`
            api.play("bounce", 0.35)
          }
        }
        both = true
      }
    }
    if (gen !== anim) return
    moving = false
    if (both) api.play("move")
    placeTokens()
    draw()
    sounds(true)
    autoRoll()
  }
  const wait = ms => new Promise(r => setTimeout(r, ms))

  // The "Roll by itself" setting: a moment after a turn starts on this phone, roll for its player.
  // Only after a fresh move or at a new game, never after an undo or a reload, so undo still works.
  let rollTimer = 0
  let held = false        // after an undo or a load: wait for the next real move
  function autoRoll() {
    clearTimeout(rollTimer)
    const ready = () => gamePrefs("market").dice === "auto" && !held && !s.over && !api.over() && !s.pending &&
      s.phase === "roll" && myMove() && !trade && picked == null && !moving
    if (!ready()) return
    const n = actions.length
    rollTimer = setTimeout(() => {
      if (ready() && actions.length === n) act("roll")
    }, 900)
  }

  function sounds(animated) {
    if (!animated) return
    const ev = s.events
    if (ev.some(e => e.card)) api.play("turn")
    if (ev.some(e => e.bought != null || e.traded)) api.play("pickup")
    else if (ev.some(e => e.pay || e.gain)) api.play("coins")
    if (ev.some(e => e.built != null)) api.play("thud")
    if (ev.some(e => e.refused || e.declined != null)) api.play("move")
  }

  // A drawn card.
  function cardMarkup(text) {
    return `<blockquote class="mk-card"><span>Breaking News</span>${esc(text)}</blockquote>`
  }

  // What just happened, in words.
  function story() {
    const out = []
    let card = null
    for (const e of s.events) {
      if (e.dice) out.push(`${name(e.side)} rolled ${e.dice[0]} and ${e.dice[1]}.`)
      else if (e.card) card = e.card
      else if (e.gain && e.why === "cross") out.push(`${name(e.side)} passed Start: +${e.gain}.`)
      else if (e.gain && e.why === "fair") out.push(`${name(e.side)} collected the City Park fund: +${e.gain}.`)
      else if (e.pay && e.to !== "bank") out.push(`${name(e.from)} paid ${e.to === "pot" ? "the City Park fund" : name(e.to)} ${crowns(e.pay)}.`)
      else if (e.bought != null) out.push(`${name(e.side)} bought the ${esc(SPACES[e.bought].name)}.`)
      else if (e.declined != null) out.push(`${name(e.side)} passed on the ${esc(SPACES[e.declined].name)}.`)
      else if (e.built != null) out.push(`${name(e.side)} built ${s.level[e.built] === 3 ? "a hotel" : "a house"} on the ${esc(SPACES[e.built].name)}.`)
      else if (e.sold != null) out.push(`${name(e.side)} sold a ${s.level[e.sold] === 2 ? "hotel" : "house"} on the ${esc(SPACES[e.sold].name)}.`)
      else if (e.pawned != null) out.push(`${name(e.side)} pawned the ${esc(SPACES[e.pawned].name)}.`)
      else if (e.redeemed != null) out.push(`${name(e.side)} redeemed the ${esc(SPACES[e.redeemed].name)}.`)
      else if (e.missed) out.push(`${name(e.missed)} sits out a turn in the traffic jam.`)
      else if (e.traded) out.push(`Deal done.`)
      else if (e.refused) out.push(`Offer turned down.`)
      else if (e.move && e.stocks) out.push(`${name(e.move)} is stuck in the traffic jam.`)
      else if (e.say) out.push(esc(e.say))
    }
    return {lines: out, card}
  }

  // Facts about one space, and what its owner can do with it now.
  function spaceDetail(i) {
    const sp = SPACES[i]
    const o = s.owner[i]
    let rows = ""
    let head = sp.group ? `<span class="mk-street t-${GROUPS[sp.group].tint}">${esc(GROUPS[sp.group].name)}</span>` : ""
    if (sp.kind === "trade") {
      const r = l => R.rentAt(sp.price, l)
      rows = `<table class="mk-rents"><tr><td>Rent</td><td>${r(0)}</td></tr><tr><td>Whole street</td><td>${r(0) * 2}</td></tr>` +
        [1, 2, 3].map(l => `<tr${o && s.level[i] === l ? ` class="on"` : ""}><td>${LEVELS[l]}</td><td>${r(l)}</td></tr>`).join("") +
        `</table><p class="mk-small">Build for ${R.buildCost(i)} · pawn for ${R.pawnValue(i)}</p>`
    } else if (sp.kind === "gate") {
      rows = `<table class="mk-rents">${R.GATE_RENT.map((r, k) => `<tr><td>Owner has ${k + 1} hub${k ? "s" : ""}</td><td>${r}</td></tr>`).join("")}</table>` +
        `<p class="mk-small">Pawn for ${R.pawnValue(i)}</p>`
    } else if (sp.kind === "mill") {
      rows = `<p class="mk-small">Rent: twice the dice, or five times the dice if one player owns both energy farms.</p>`
    } else {
      const about = {
        cross: `Collect ${R.PASS_BONUS} coins each time you pass.`,
        stocks: "Stuck here, you miss your next turn. Just passing by is fine.",
        fair: `Land here to collect the park fund: ${crowns(s.pot)} so far.`,
        sheriff: "Go straight to the Traffic Jam.",
        crier: "Draw a Breaking News card.",
        toll: "Pay a tenth of your coins (at least 5) into the City Park fund.",
      }[sp.kind]
      rows = `<p class="mk-small">${about}</p>`
    }
    const owner = o ? `<p class="mk-owner"><span class="swatch ${o}"></span>${name(o)}${s.pawned[i] ? ", pawned" : ""}</p>` : sp.price ? `<p class="mk-owner">For sale: ${crowns(sp.price)}</p>` : ""
    let btns = ""
    if (o && o === s.turn && !s.pending && !s.over && myMove()) {
      const b = (t, label) => R.check(s, {t, s: i}) ? "" : `<button type="button" data-do="${t}" data-arg="${i}">${label()}</button>`
      btns = b("build", () => `Build (${R.buildCost(i)})`) + b("sell", () => `Sell ${s.level[i] === 3 ? "hotel" : "house"} (+${Math.floor(R.buildCost(i) / 2)})`) +
        b("pawn", () => `Pawn (+${R.pawnValue(i)})`) + b("redeem", () => `Redeem (${R.redeemCost(i)})`)
    }
    return `<div class="mk-detail"><div class="mk-main">${landmark(i)}<div class="mk-side"><h3>${esc(sp.name)}</h3>${head}${owner}</div></div>${rows}` +
      `<div class="mk-actions">${btns}<button type="button" class="ghost" data-do="close">Close</button></div></div>`
  }

  const listNames = set => [...set].map(i => esc(SPACES[i].name)).join(", ")
  function dealText(give, get, from) {
    const part = (d) => [d.spaces.length ? listNames(d.spaces) : "", d.cash ? crowns(d.cash) : ""].filter(Boolean).join(" and ") || "nothing"
    return `<p>${name(from)} gives <b>${part(give)}</b></p><p>and wants <b>${part(get)}</b>.</p>`
  }

  function tradeBuilder() {
    const rival = other(s.turn)
    const stepper = (which, v) => `<div class="mk-step"><button type="button" class="ghost" data-do="cash" data-arg="${which}:-5" aria-label="5 fewer coins">−</button>` +
      `<span>${v}</span><button type="button" class="ghost" data-do="cash" data-arg="${which}:5" aria-label="5 more coins">+</button></div>`
    const empty = !trade.give.size && !trade.get.size && !trade.giveCash && !trade.getCash
    return `<div class="mk-trade"><h3>Offer to ${name(rival)}</h3><p class="mk-small">Tap places on the board to add them.</p>` +
      `<div class="mk-sides"><div class="give"><h4>You give</h4><p>${listNames(trade.give) || "No places"}</p>${stepper("give", trade.giveCash)}</div>` +
      `<div class="get"><h4>You get</h4><p>${listNames(trade.get) || "No places"}</p>${stepper("get", trade.getCash)}</div></div>` +
      `<div class="mk-actions"><button type="button" class="primary" data-do="send"${empty ? " disabled" : ""}>Send offer</button><button type="button" class="ghost" data-do="cancel-trade">Cancel</button></div></div>`
  }

  // The middle of the board: whose turn, the dice, what happened, and the buttons.
  function draw(busy = false) {
    if (!busy) drawBoard()
    const p = s.pending
    const who = me()
    const mine = myMove() && !s.over
    centre.classList.toggle("flip", faceToFace && who === topSide && api.mySide == null)
    let body = ""
    if (trade && !busy) body = tradeBuilder()
    else if (picked != null && !busy) body = spaceDetail(picked)
    else {
      const {lines, card} = story()
      const dice = s.dice ? `<div class="mk-dice">${dieCube(s.dice[0], leanOf(s.n, 0))}${dieCube(s.dice[1], leanOf(s.n, 1))}</div>` : ""
      let prompt = ""
      let btns = ""
      const b = (t, label, cls = "") => `<button type="button" class="${cls}" data-do="${t}"${R.check(s, {t}) ? " disabled" : ""}>${label}</button>`
      if (s.over) {
        const line = side => `<p>${name(side)}: worth ${crowns(R.worth(s, side))}</p>`
        prompt = (s.over.reason === "broke" ? `<p>${name(other(s.over.winner))} ran out of coins.</p>` : `<p>The city closes for the night.</p>`) +
          `<div class="mk-story">${line("r")}${line("y")}</div>`
      } else if (p && (p.kind === "buy" || p.kind === "offer")) {
        const sp = SPACES[p.s]
        prompt = p.kind === "buy" ? `Buy the <b>${esc(sp.name)}</b> for ${crowns(sp.price)}?`
          : `${name(s.turn)} passed. ${name(who)}, buy the <b>${esc(sp.name)}</b> for ${crowns(sp.price)}?`
        btns = b("buy", `Buy (${sp.price})`, "primary") + b("pass", "Pass", "ghost")
      } else if (p && p.kind === "trade") {
        prompt = `<div class="mk-offer">${dealText(p.give, p.get, s.turn)}</div>`
        btns = b("accept", "Accept", "primary") + b("decline", "Decline", "ghost")
      } else if (s.cash[who] < 0) {
        prompt = `${name(who)} owes ${crowns(-s.cash[who])}. Sell houses or pawn places (tap them), or give up.`
        btns = b("concede", "Give up", "ghost")
      } else if (s.phase === "roll") {
        prompt = s.turns === 0 ? `${name(who)} goes first.` : `${name(who)} to roll.`
        btns = b("roll", "Roll", "primary") + `<button type="button" class="ghost" data-do="trade">Trade</button>`
      } else {
        prompt = `Build on a whole street, trade, or end your turn.`
        btns = b("end", "End turn", "primary") + `<button type="button" class="ghost" data-do="trade">Trade</button>`
      }
      if (api.over() && !s.over) {
        // Ended by resigning: nothing left to do here.
        btns = ""
        prompt = ""
      } else if (!mine && !s.over) {
        btns = ""
        prompt = `${name(who)} is playing on the other phone.`
      }
      if (busy) btns = ""
      const folded = gamePrefs("market").fold === "1"
      const fold = `<button type="button" class="mk-fold" data-do="fold" aria-expanded="${!folded}" aria-label="${folded ? "Show the whole panel" : "Fold the panel"}">` +
        `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${folded ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"}"/></svg></button>`
      const head = `<div class="mk-head"><span>Round ${R.round(s)}${s.rounds ? ` of ${s.rounds}` : ""}</span><span>City Park ${s.pot}</span>${fold}</div>`
      if (!busy) shown = s.pos[who]
      const told = lines.length && !busy ? `<div class="mk-story">${lines.map(l => `<p>${l}</p>`).join("")}</div>` : ""
      if (folded) {
        // Folded: just the question (or the latest news) and the buttons; the dice still sound.
        const line = busy ? "" : prompt || (card ? `Breaking News: ${esc(card)}` : lines[lines.length - 1] || "")
        body = head + (line ? `<p class="mk-prompt">${line}</p>` : "") + (btns ? `<div class="mk-actions">${btns}</div>` : "") +
          (dice ? `<div hidden>${dice}</div>` : "")
      } else {
        // The place in play beside the dice and what just happened; a card, the question and the buttons below.
        body = head + `<div class="mk-main">${landmark(shown)}<div class="mk-side">${dice}${told}</div></div>` +
          (card && !busy ? cardMarkup(card) : "") +
          (prompt && !busy ? `<p class="mk-prompt">${prompt}</p>` : "") +
          (btns ? `<div class="mk-actions">${btns}</div>` : "")
      }
    }
    centre.innerHTML = `<div class="mk-ui">${body}</div>`
  }

  let refreshQueued = false
  function refreshSoon() {
    if (refreshQueued || moving) return
    refreshQueued = true
    queueMicrotask(() => {
      refreshQueued = false
      if (!moving) draw()
    })
  }

  function loadFrom(saved) {
    const st = stateOf(saved)
    seed = saved.seed
    version = versionOf(saved)
    rounds = roundsOf(saved)
    actions = saved.actions.map(a => JSON.parse(JSON.stringify(a)))
    s = st
  }

  return {
    reset() {
      clearTimeout(rollTimer)
      held = false
      anim++
      moving = false
      seed = newSeed()
      version = R.VERSION
      rounds = roundsPref()
      actions = []
      s = R.newState(seed, version, rounds)
      picked = null
      trade = null
    },
    load(saved) {
      clearTimeout(rollTimer)
      // The other phone's next move continues this game: rolling by itself goes on. A reload, a saved
      // game or a move taken back waits for the next real move.
      const onward = saved.seed === seed && saved.actions.length > actions.length
      held = saved.actions.length > 0 && !onward
      loadFrom(saved)
      picked = null
      trade = null
    },
    save: () => ({v: version, seed, rounds, actions: actions.map(a => JSON.parse(JSON.stringify(a)))}),
    turn: () => R.actor(s),
    plies: () => actions.length,
    undo() {
      if (!actions.length) return
      clearTimeout(rollTimer)
      held = true
      actions.pop()
      s = R.replay(seed, actions, version, rounds)
      s.events = []
      picked = null
      trade = null
    },
    status: () => s.over,
    sync(animated) {
      anim++
      moving = false
      // Another phone's move or a fresh load: play what the last action did.
      show(animated)
    },
    abortInput() {
      trade = null
    },
    orientation: () => "r",
    setOrientation: () => Promise.resolve(),
    applyTable(face, top) {
      faceToFace = face
      topSide = top
      refreshSoon()
    },
    info(side, box) {
      box.textContent = ""
      const n = SPACES.filter((_, i) => s.owner[i] === side).length
      box.insertAdjacentHTML("beforeend", characterSvg(side, "mini-disc") +
        `<span class="count">${s.cash[side]} coins</span><span class="adv">${n} place${n === 1 ? "" : "s"}, worth ${R.worth(s, side)}</span>`)
      refreshSoon()
    },
    prefsChanged: () => {
      life()
      // A game with no moves yet takes the new number of rounds; one under way keeps its own.
      if (!actions.length && roundsPref() !== rounds) {
        rounds = roundsPref()
        s = R.newState(seed, version, rounds)
      }
      refreshSoon()
      autoRoll()
    },
  }
}

function resultText(result, saved) {
  const s = safeState(saved)
  const w = R.worth(s, "r")
  const y = R.worth(s, "y")
  if (result.reason !== "rounds") return null
  const n = s.rounds || R.round(s)
  if (!result.winner) return `Both players are worth ${w} coins after ${n} rounds`
  const [a, b] = result.winner === "r" ? [w, y] : [y, w]
  return `Worth ${a} coins to ${b} after ${n} rounds`
}

export default {
  id: "market",
  title: "Downtown",
  blurb: "Buy places round the city, charge rent, outdeal your rival.",
  sides: ["r", "y"],
  sideNames: {r: "Girl", y: "Boy"},
  aspect: 1,
  features: {clock: false},
  options: [{id: "dice", title: "Dice", help: "Roll by itself rolls for each player a moment after their turn starts.",
    default: "tap", choices: [["tap", "Tap to roll"], ["auto", "Roll by itself"]]},
    {id: "life", title: "City life", help: "How much the city moves. Calm keeps a few turbines, boats and cars; Still saves the most battery.",
      default: "lively", choices: [["lively", "Lively"], ["calm", "Calm"], ["still", "Still"]]},
    {id: "rounds", title: "Rounds", help: "How long the city stays open before the richer player wins. With no limit, the game goes on until a player runs out of coins. A game under way keeps its own.",
      default: "20", choices: [["10", "10 rounds"], ["20", "20 rounds"], ["30", "30 rounds"], ["50", "50 rounds"], ["0", "No limit"]]}],
  soundHelp: "Dice, footsteps round the city and coins changing hands.",
  reasons: {
    rounds: "The city closed after the last round",
    broke: "Out of coins",
  },
  create,
  thumbnail,
  describe,
  preview,
  resultText,
}
