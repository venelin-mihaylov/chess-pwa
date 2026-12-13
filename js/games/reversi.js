// Reversi (Othello rules): place a disc so it traps a line of the opponent's discs,
// which flip to your colour. A player with no legal placement passes; the game ends
// when neither can move, and the player with more discs wins. Black moves first.
import {GridBoard, svgEl, animate} from "../grid-board.js"

const N = 8
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]
const other = s => (s === "b" ? "w" : "b")
const FILES = "abcdefgh"

/* ---------- Rules (pure, also used by the tests) ---------- */

export function startBoard() {
  const b = new Array(N * N).fill(null)
  // d5 and e4 Black, d4 and e5 White (row 0 is rank 8).
  b[3 * N + 3] = "b"
  b[3 * N + 4] = "w"
  b[4 * N + 3] = "w"
  b[4 * N + 4] = "b"
  return b
}

export function flipsFor(board, sq, side) {
  if (board[sq]) return []
  const r0 = Math.floor(sq / N)
  const c0 = sq % N
  const out = []
  for (const [dr, dc] of DIRS) {
    const line = []
    let r = r0 + dr
    let c = c0 + dc
    while (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === other(side)) {
      line.push(r * N + c)
      r += dr
      c += dc
    }
    if (line.length && r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === side) out.push(...line)
  }
  return out
}

export function legalMoves(board, side) {
  const out = []
  for (let sq = 0; sq < N * N; sq++) {
    const flips = flipsFor(board, sq, side)
    if (flips.length) out.push({sq, flips})
  }
  return out
}

/** Replay a move list from the start. Each entry: {sq, side, flips, pass} (pass: the opponent then had to pass). */
export function replay(hist) {
  const board = startBoard()
  let turn = "b"
  for (const h of hist) {
    const flips = flipsFor(board, h.sq, turn)
    if (!flips.length) throw new Error("illegal reversi move in saved game")
    board[h.sq] = turn
    for (const f of flips) board[f] = turn
    turn = nextTurn(board, turn)
  }
  return {board, turn}
}

/** Who moves after `side` has just moved: the opponent, or `side` again if the opponent must pass. */
export function nextTurn(board, side) {
  if (legalMoves(board, other(side)).length) return other(side)
  if (legalMoves(board, side).length) return side
  return other(side) // nobody can move: game over
}

export const count = (board, side) => board.filter(x => x === side).length
export const isOver = board => !legalMoves(board, "b").length && !legalMoves(board, "w").length

/* ---------- Drawing ---------- */

function discMarkup() {
  return `<circle class="disc" r="40"/>`
}

function staticBoard(board, size = 40) {
  let out = `<rect width="${N * size}" height="${N * size}" class="felt"/>`
  for (let i = 1; i < N; i++) {
    out += `<path class="grid" d="M${i * size} 0V${N * size}M0 ${i * size}H${N * size}"/>`
  }
  board.forEach((s, sq) => {
    if (!s) return
    const r = Math.floor(sq / N)
    const c = sq % N
    out += `<g class="pc ${s}" transform="translate(${c * size + size / 2} ${r * size + size / 2}) scale(${size / 100})">${discMarkup()}</g>`
  })
  return out
}

function hist(state) {
  return state && Array.isArray(state.hist) ? state.hist : []
}

function thumbnail(state) {
  return `<svg class="mini reversi" viewBox="0 0 320 320" aria-hidden="true">${staticBoard(replay(hist(state)).board)}</svg>`
}

function describe(state) {
  return {plies: hist(state).length, turn: replay(hist(state)).turn}
}

function preview() {
  let out = `<rect width="320" height="120" class="felt"/>`
  for (let i = 1; i < 8; i++) out += `<path class="grid" d="M${i * 40} 0V120"/>`
  out += `<path class="grid" d="M0 40H320M0 80H320"/>`
  out += `<rect x="120" y="40" width="40" height="40" style="fill:var(--last)"/>`
  const disc = (c, r, s) => `<g class="pc ${s}" transform="translate(${c * 40 + 20} ${r * 40 + 20}) scale(0.4)">${discMarkup()}</g>`
  out += disc(2, 0, "w") + disc(3, 0, "w") + disc(4, 0, "b") + disc(3, 1, "b") + disc(4, 1, "b") + disc(5, 1, "w") + disc(2, 2, "w") + disc(3, 2, "b")
  out += `<circle cx="100" cy="60" r="7" style="fill:var(--mark)"/><circle cx="260" cy="100" r="7" style="fill:var(--mark)"/>`
  return `<svg class="reversi" viewBox="0 0 320 120" aria-hidden="true">${out}</svg>`
}

/* ---------- The game ---------- */

function create(el, api, {orientation}) {
  let history = []
  let board = startBoard()
  let turn = "b"

  const view = new GridBoard(el, {
    cols: N,
    rows: N,
    className: "reversi",
    label: "Reversi board",
    cell: () => "plain",
    coords: (r, c, vr, vc) => {
      if (!api.coords) return []
      const out = []
      if (vr === N - 1) out.push({text: FILES[c], at: "br"})
      if (vc === 0) out.push({text: String(N - r), at: "tl"})
      return out
    },
    decorate(v) {
      // Grid lines and the four marker dots of a tournament board.
      for (let i = 1; i < N; i++) {
        svgEl("path", {class: "grid", d: `M${i * 100} 0V${N * 100}M0 ${i * 100}H${N * 100}`}, v.decor)
      }
      for (const [x, y] of [[200, 200], [600, 200], [200, 600], [600, 600]]) svgEl("circle", {class: "star", cx: x, cy: y, r: 7}, v.decor)
    },
    onTap,
  })
  view.setFlipped(orientation === "w")

  function onTap(r, c) {
    if (!api.canStart()) return
    const sq = r * N + c
    const flips = flipsFor(board, sq, turn)
    if (!flips.length) {
      api.play("illegal")
      return
    }
    const mover = turn
    api.commit(() => {
      board[sq] = mover
      for (const f of flips) board[f] = mover
      turn = nextTurn(board, mover)
      const pass = turn === mover && !isOver(board)
      history.push({sq, side: mover, flips, pass})
      renderPieces({placed: sq, flipped: flips})
      drawMarks()
      api.play(flips.length >= 4 ? "capture" : "move")
      if (pass) setTimeout(() => api.toast(`${api.playerName(other(mover))} has no move and passes`, 2600), 350)
      return true
    })
  }

  const els = new Map()
  function renderPieces(anim) {
    view.pieces.textContent = ""
    els.clear()
    board.forEach((s, sq) => {
      if (!s) return
      const [x, y] = view.center(Math.floor(sq / N), sq % N)
      const g = svgEl("g", {class: "pc-pos"}, view.pieces)
      g.style.transform = `translate(${x}px, ${y}px)`
      const inner = svgEl("g", {class: `pc ${s}`}, g)
      inner.innerHTML = discMarkup()
      els.set(sq, inner)
    })
    if (!anim) return
    const placed = els.get(anim.placed)
    if (placed) animate(placed, [{transform: "scale(0.4)", opacity: 0}, {transform: "scale(1)", opacity: 1}], {duration: 180, easing: "ease-out"})
    // Flipped discs turn over edge-on, changing colour halfway.
    anim.flipped.forEach((sq, i) => {
      const g = els.get(sq)
      if (!g) return
      const now = board[sq]
      g.classList.replace(now, other(now))
      const delay = 120 + i * 35
      setTimeout(() => {
        animate(g, [{transform: "scaleX(1)"}, {transform: "scaleX(0)"}], {duration: 110, easing: "ease-in"}).then(() => {
          if (els.get(sq) !== g) return
          g.classList.replace(other(now), now)
          animate(g, [{transform: "scaleX(0)"}, {transform: "scaleX(1)"}], {duration: 110, easing: "ease-out"})
        })
      }, delay)
      // Whatever happens to the animation, end up showing the right colour.
      setTimeout(() => {
        if (els.get(sq) === g && g.classList.contains(other(now))) g.classList.replace(other(now), now)
      }, delay + 400)
    })
  }

  function drawMarks() {
    view.clearMarks()
    const last = history[history.length - 1]
    if (last) {
      const [x, y] = view.center(Math.floor(last.sq / N), last.sq % N)
      svgEl("circle", {cx: x, cy: y, r: 9, class: "mk mk-lastdot"}, view.top)
    }
    if (api.hints && !api.over() && !isOver(board)) {
      for (const m of legalMoves(board, turn)) view.markDot(Math.floor(m.sq / N), m.sq % N, "mk-dot", 13, view.marks)
    }
  }

  function sync() {
    renderPieces()
    drawMarks()
  }

  return {
    reset() {
      history = []
      board = startBoard()
      turn = "b"
    },
    load(state) {
      const h = hist(state)
      const r = replay(h)
      history = h.map(x => ({sq: x.sq, side: x.side, flips: [...(x.flips || [])], pass: !!x.pass}))
      board = r.board
      turn = r.turn
    },
    save: () => ({hist: history.map(h => ({...h, flips: [...h.flips]}))}),
    turn: () => turn,
    plies: () => history.length,
    undo() {
      const h = history.pop()
      if (!h) return
      board[h.sq] = null
      for (const f of h.flips) board[f] = other(h.side)
      turn = h.side
    },
    status() {
      if (!isOver(board)) return null
      const b = count(board, "b")
      const w = count(board, "w")
      return {winner: b > w ? "b" : w > b ? "w" : null, reason: "count"}
    },
    sync,
    abortInput: drawMarks,
    orientation: () => (view.flipped ? "w" : "b"),
    setOrientation(side) {
      view.setFlipped(side === "w")
      sync()
      return Promise.resolve()
    },
    info(side, el) {
      el.textContent = ""
      el.insertAdjacentHTML("beforeend", `<svg class="mini-disc" viewBox="-50 -50 100 100" aria-hidden="true"><g class="pc ${side}">${discMarkup()}</g></svg><span class="count">${count(board, side)}</span>`)
      el.setAttribute("aria-label", `${count(board, side)} discs`)
    },
    prefsChanged() {
      view.drawSquares()
      drawMarks()
    },
  }
}

export default {
  id: "reversi",
  title: "Reversi",
  blurb: "Trap a line of discs to flip them. Most discs wins.",
  sides: ["b", "w"],
  sideNames: {b: "Black", w: "White"},
  features: {flip: true, draws: false, hints: true, coords: true},
  hintHelp: "Dots on the squares where you can place a disc.",
  soundHelp: "Placing and flipping discs.",
  reasons: {count: ""},
  resultText(result, state) {
    const {board} = replay(hist(state))
    const b = count(board, "b")
    const w = count(board, "w")
    if (result.reason !== "count") return ""
    return b === w ? `${b} discs each` : `${Math.max(b, w)} discs to ${Math.min(b, w)}`
  },
  create,
  thumbnail,
  describe,
  preview,
}
