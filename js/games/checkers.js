// Checkers (English draughts / American checkers, WCDF rules) on rapid-draughts.
// Black moves first; captures are compulsory; a man that reaches the far row is crowned.
import {EnglishDraughts as Draughts} from "../../vendor/rapid-draughts/english.js"
import {GridBoard, CELL, svgEl, animate} from "../grid-board.js"
import {sqRect} from "../theme.js"

const SIDE = {dark: "b", light: "w"}
const other = s => (s === "b" ? "w" : "b")

// The library numbers the 32 playable squares 0–31 from the top-left, with dark (Black) at the top.
const posRC = p => {
  const r = p >> 2
  return [r, r % 2 === 0 ? 2 * (p % 4) + 1 : 2 * (p % 4)]
}
const rcPos = (r, c) => ((r + c) % 2 === 1 ? r * 4 + (c >> 1) : -1)

const clone = o => JSON.parse(JSON.stringify(o))

/** 32 entries: null or {side, king}. */
function positions(d) {
  const out = new Array(32).fill(null)
  for (const sq of d.board) {
    if (sq.dark && sq.piece) out[sq.position] = {side: SIDE[sq.piece.player], king: !!sq.piece.king}
  }
  return out
}

function gameFrom(state) {
  const states = state && Array.isArray(state.states) ? state.states : null
  return states && states.length ? Draughts.setup(clone(states[states.length - 1])) : Draughts.setup()
}

/* ---------- Drawing ---------- */

const CROWN = "M-19 11 L-19 -9 L-9.5 1 L0 -15 L9.5 1 L19 -9 L19 11 Z"

/** Disc markup centred on (0,0), radius ~38 for a 100-unit cell. */
function discMarkup(side, king, turned) {
  return `<circle class="disc" r="38"/><circle class="ring" r="27"/>` +
    (king ? `<path class="crown" d="${CROWN}"${turned ? ' transform="rotate(180)"' : ""}/>` : "")
}

function staticBoard(pos, size = 40) {
  const k = size / CELL
  let out = ""
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) out += sqRect(c * size, r * size, (r + c) % 2 === 1, size)
  pos.forEach((p, i) => {
    if (!p) return
    const [r, c] = posRC(i)
    out += `<g class="pc ${p.side}${p.king ? " king" : ""}" transform="translate(${c * size + size / 2} ${r * size + size / 2}) scale(${k})">${discMarkup(p.side, p.king)}</g>`
  })
  return out
}

function thumbnail(state) {
  // Shown with Black at the bottom, the way a new game starts.
  return `<svg class="mini" viewBox="0 0 320 320" aria-hidden="true"><g transform="rotate(180 160 160)">${staticBoard(positions(gameFrom(state)))}</g></svg>`
}

function describe(state) {
  const d = gameFrom(state)
  return {plies: state && Array.isArray(state.moves) ? state.moves.length : 0, turn: SIDE[d.player]}
}

function preview() {
  let out = ""
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) out += sqRect(c * 40, r * 40, (r + c) % 2 === 1)
  out += `<rect x="120" y="40" width="40" height="40" style="fill:var(--last)"/><rect x="80" y="80" width="40" height="40" style="fill:var(--last)"/>`
  out += `<rect x="200" y="80" width="40" height="40" style="fill:var(--select)"/>`
  out += `<circle cx="180" cy="60" r="7" style="fill:var(--mark)"/><circle cx="260" cy="60" r="7" style="fill:var(--mark)"/>`
  const disc = (c, r, side, king) => `<g class="pc ${side}${king ? " king" : ""}" transform="translate(${c * 40 + 20} ${r * 40 + 20}) scale(0.4)">${discMarkup(side, king)}</g>`
  ;[1, 3, 7].forEach(c => { out += disc(c, 0, "w") })
  out += disc(5, 0, "w", true) + disc(3, 1, "b")
  ;[0, 6].forEach(c => { out += disc(c, 2, "b") })
  out += disc(5, 2, "b")
  return `<svg viewBox="0 0 320 120" aria-hidden="true">${out}</svg>`
}

/* ---------- The game ---------- */

function create(el, api, {orientation}) {
  let d = Draughts.setup()
  let states = [clone(d.engine.data)]
  let moves = []
  let selected = null
  let turnedSide = null // the side whose crowns face the far end (face-to-face play)
  let flash = []
  let routeChoice = null // capture moves waiting for the player to pick a route

  const board = new GridBoard(el, {
    cols: 8,
    rows: 8,
    className: "checkers",
    label: "Checkers board",
    cell: (r, c) => ((r + c) % 2 === 1 ? "dark" : "light"),
    coords: (r, c) => {
      const p = rcPos(r, c)
      return p >= 0 && api.coords ? [{text: String(p + 1), at: "tl"}] : []
    },
    onTap,
  })
  board.setFlipped(orientation === "b")

  function onTap(r, c) {
    if (!api.canStart()) return
    const p = rcPos(r, c)
    const legal = d.moves
    const pos = positions(d)
    if (routeChoice) {
      // Two jump routes end on the same square: the player taps the first square to jump to.
      const pick = routeChoice.filter(m => pathOf(m, pos)[1] === p)
      routeChoice = null
      if (pick.length) {
        makeMove(pick[0])
        return
      }
    }
    if (selected !== null && p >= 0) {
      const cands = legal.filter(m => m.origin === selected && m.destination === p)
      const firstSteps = new Set(cands.map(m => pathOf(m, pos)[1]))
      if (cands.length > 1 && firstSteps.size > 1) {
        routeChoice = cands
        api.toast("Two ways to jump there. Tap the first square to land on.", 3200)
        drawMarks()
        return
      }
      if (cands.length) {
        makeMove(cands[0])
        return
      }
    }
    const piece = p >= 0 ? pos[p] : null
    if (piece && piece.side === SIDE[d.player]) {
      if (selected === p) {
        selected = null
      } else if (legal.some(m => m.origin === p)) {
        selected = p
      } else {
        selected = null
        const capturers = [...new Set(legal.filter(m => m.captures.length).map(m => m.origin))]
        if (capturers.length) {
          api.toast("A capture is required")
          showFlash(capturers)
        } else {
          api.play("illegal")
        }
      }
      drawMarks()
      return
    }
    if (selected !== null) api.play("illegal")
    selected = null
    drawMarks()
  }

  function showFlash(list) {
    flash = list
    drawMarks()
    setTimeout(() => {
      if (flash === list) {
        flash = []
        drawMarks()
      }
    }, 1400)
  }

  function makeMove(m) {
    const before = positions(d)
    const ok = api.commit(() => {
      try {
        d.move(m)
      } catch (e) {
        return false
      }
      states.push(clone(d.engine.data))
      moves.push({origin: m.origin, destination: m.destination, captures: [...m.captures], man: !before[m.origin].king})
      selected = null
      flash = []
      routeChoice = null
      const after = positions(d)
      renderPieces()
      drawMarks()
      animateMove(m, before)
      const crowned = !before[m.origin].king && after[m.destination] && after[m.destination].king
      api.play(m.captures.length ? "capture" : crowned ? "promote" : "move")
      return true
    })
    if (!ok) {
      selected = null
      drawMarks()
    }
  }

  /** Squares the moving piece passes through, in order (jump landings for captures). */
  function pathOf(m, before) {
    if (!m.captures.length) return [m.origin, m.destination]
    const [r0, c0] = posRC(m.origin)
    const want = new Set(m.captures)
    const search = (r, c, left, path) => {
      if (!left.size) return rcPos(r, c) === m.destination ? path : null
      for (const cp of left) {
        const [cr, cc] = posRC(cp)
        const dr = cr - r
        const dc = cc - c
        if (Math.abs(dr) !== 1 || Math.abs(dc) !== 1) continue
        const lr = cr + dr
        const lc = cc + dc
        if (lr < 0 || lr > 7 || lc < 0 || lc > 7) continue
        const lp = rcPos(lr, lc)
        if (before[lp] && lp !== m.origin) continue
        const rest = new Set(left)
        rest.delete(cp)
        const found = search(lr, lc, rest, [...path, lp])
        if (found) return found
      }
      return null
    }
    return search(r0, c0, want, [m.origin]) || [m.origin, m.destination]
  }

  function animateMove(m, before) {
    const el = pieceEls.get(m.destination)
    const path = pathOf(m, before)
    if (el) {
      const frames = path.map(p => {
        const [x, y] = board.center(...posRC(p))
        return {transform: `translate(${x}px, ${y}px)`}
      })
      animate(el, frames, {duration: 170 * (path.length - 1) + 60, easing: "ease-in-out"})
    }
    // Captured pieces linger, then fade as the jumper passes over them, in jump order.
    const victims = path.slice(1).map((land, i) => {
      const [r1, c1] = posRC(path[i])
      const [r2, c2] = posRC(land)
      return rcPos((r1 + r2) / 2, (c1 + c2) / 2)
    }).filter(cp => m.captures.includes(cp))
    for (const cp of m.captures) if (!victims.includes(cp)) victims.push(cp)
    victims.forEach((cp, i) => {
      const p = before[cp]
      if (!p) return
      const [x, y] = board.center(...posRC(cp))
      const g = svgEl("g", {class: `pc ${p.side}${p.king ? " king" : ""} ghost`}, board.pieces)
      g.style.transform = `translate(${x}px, ${y}px)`
      g.innerHTML = discMarkup(p.side, p.king, p.side === turnedSide)
      const delay = 170 * (i + 0.5)
      animate(g, [{opacity: 1}, {opacity: 1, offset: delay / (delay + 160)}, {opacity: 0}], {duration: delay + 160, fill: "forwards"})
        .then(() => g.remove())
      setTimeout(() => g.remove(), delay + 400)
    })
  }

  const pieceEls = new Map()
  function renderPieces() {
    board.pieces.textContent = ""
    pieceEls.clear()
    positions(d).forEach((p, i) => {
      if (!p) return
      const [x, y] = board.center(...posRC(i))
      const g = svgEl("g", {class: `pc ${p.side}${p.king ? " king" : ""}`}, board.pieces)
      g.style.transform = `translate(${x}px, ${y}px)`
      g.innerHTML = discMarkup(p.side, p.king, p.side === turnedSide)
      pieceEls.set(i, g)
    })
  }

  function drawMarks() {
    board.clearMarks()
    const last = moves[moves.length - 1]
    if (last) {
      board.markSquare(...posRC(last.origin), "mk-last")
      board.markSquare(...posRC(last.destination), "mk-last")
    }
    if (selected !== null) {
      board.markSquare(...posRC(selected), "mk-select")
      if (api.hints) {
        const seen = new Set()
        for (const m of d.moves) {
          if (m.origin !== selected || seen.has(m.destination)) continue
          seen.add(m.destination)
          board.markDot(...posRC(m.destination))
        }
      }
    }
    for (const p of flash) board.markDot(...posRC(p), "mk-ring", 44)
    if (routeChoice) {
      const pos = positions(d)
      board.markSquare(...posRC(routeChoice[0].origin), "mk-select")
      for (const m of routeChoice) board.markDot(...posRC(pathOf(m, pos)[1]), "mk-ring", 30)
    }
  }

  function sync() {
    selected = null
    flash = []
    routeChoice = null
    renderPieces()
    drawMarks()
  }

  return {
    reset() {
      d = Draughts.setup()
      states = [clone(d.engine.data)]
      moves = []
    },
    load(state) {
      if (!state || !Array.isArray(state.states) || !state.states.length) throw new Error("bad checkers state")
      d = gameFrom(state)
      states = clone(state.states)
      moves = clone(state.moves || [])
    },
    save: () => ({states: clone(states), moves: clone(moves)}),
    turn: () => SIDE[d.player],
    plies: () => moves.length,
    undo() {
      if (!moves.length) return
      moves.pop()
      states.pop()
      d = Draughts.setup(clone(states[states.length - 1]))
    },
    status() {
      const s = d.status
      // The library's own draw counter never resets on man moves, so apply the rule here:
      // a draw after 40 moves by each side with no capture and no man moving.
      if (s === "playing" || s === "draw") {
        const recent = moves.slice(-80)
        const quiet = recent.length === 80 && recent.every(m => !m.captures.length && m.man === false)
        return quiet ? {winner: null, reason: "forty"} : null
      }
      const winner = s === "dark_won" ? "b" : "w"
      const loserHasPieces = positions(d).some(p => p && p.side === other(winner))
      return {winner, reason: loserHasPieces ? "blocked" : "captured"}
    },
    sync,
    abortInput() {
      selected = null
      flash = []
      routeChoice = null
      drawMarks()
    },
    orientation: () => (board.flipped ? "b" : "w"),
    setOrientation(side) {
      board.setFlipped(side === "b")
      sync()
      return Promise.resolve()
    },
    info(side, el) {
      const oc = other(side)
      const left = positions(d).filter(p => p && p.side === oc).length
      const taken = 12 - left
      el.textContent = ""
      for (let i = 0; i < taken; i++) {
        el.insertAdjacentHTML("beforeend", `<svg class="mini-disc" viewBox="-50 -50 100 100" aria-hidden="true"><g class="pc ${oc}">${discMarkup(oc, false)}</g></svg>`)
      }
      if (taken) el.setAttribute("aria-label", `${taken} captured`)
      const mine = positions(d).filter(p => p && p.side === side).length
      if (mine > left) el.insertAdjacentHTML("beforeend", `<span class="adv">+${mine - left}</span>`)
    },
    applyTable(faceToFace, top) {
      const want = faceToFace ? top : null
      if (want === turnedSide) return
      turnedSide = want
      renderPieces()
    },
    prefsChanged() {
      board.drawSquares()
      drawMarks()
    },
  }
}

export default {
  id: "checkers",
  title: "Checkers",
  blurb: "Jump and capture. Reach the far row to crown a king.",
  sides: ["b", "w"],
  sideNames: {b: "Black", w: "White"},
  features: {flip: true, draws: true, hints: true, coords: true},
  hintHelp: "Dots on squares the selected piece can reach.",
  coordsHelp: "Square numbers 1 to 32, as used in checkers notation.",
  soundHelp: "Moves, captures and crowning.",
  reasons: {
    captured: "All pieces captured",
    blocked: "No moves left",
    forty: "40 moves each without a capture or a man moving",
  },
  create,
  thumbnail,
  describe,
  preview,
}
