// Connect Four: drop discs into a 7×6 rack; four in a row in any direction wins.
// Red moves first; a full rack with no line is a draw.
import {svgEl, animate} from "../grid-board.js"

export const COLS = 7
export const ROWS = 6
const PAD = 14
const other = s => (s === "r" ? "y" : "r")

/* ---------- Rules (pure, also used by the tests) ---------- */

/** grid[c] lists the discs in column c from the bottom up. */
export function gridFrom(moves) {
  const grid = Array.from({length: COLS}, () => [])
  moves.forEach((c, i) => {
    if (!(c >= 0 && c < COLS) || grid[c].length >= ROWS) throw new Error("bad connect four move")
    grid[c].push(i % 2 === 0 ? "r" : "y")
  })
  return grid
}

/** The first line of four found, as [[c, r] ×4], or null. */
export function winLine(grid) {
  const at = (c, r) => (c >= 0 && c < COLS && r >= 0 && r < ROWS ? grid[c][r] : undefined)
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const s = at(c, r)
      if (!s) continue
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const line = [[c, r]]
        for (let k = 1; k < 4 && at(c + dc * k, r + dr * k) === s; k++) line.push([c + dc * k, r + dr * k])
        if (line.length === 4) return line
      }
    }
  }
  return null
}

/* ---------- Drawing ---------- */

const W = COLS * 100
const H = ROWS * 100
const cx = c => c * 100 + 50
const cy = r => (ROWS - 1 - r) * 100 + 50

function discMarkup() {
  return `<circle class="disc" r="39"/><circle class="ring" r="28"/>`
}

let maskSeq = 0
function rackMarkup(id, discs) {
  let holes = ""
  let rings = ""
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      holes += `<circle cx="${cx(c)}" cy="${cy(r)}" r="41"/>`
      rings += `<circle class="hole-ring" cx="${cx(c)}" cy="${cy(r)}" r="41"/>`
    }
  }
  return `<defs><mask id="${id}"><rect x="${-PAD}" y="${-PAD}" width="${W + 2 * PAD}" height="${H + 2 * PAD}" fill="#fff"/><g fill="#000">${holes}</g></mask></defs>` +
    `<rect class="back" x="0" y="0" width="${W}" height="${H}"/>` +
    `<g class="pieces">${discs}</g>` +
    `<rect class="frame" x="${-PAD}" y="${-PAD}" width="${W + 2 * PAD}" height="${H + 2 * PAD}" rx="26" mask="url(#${id})"/>` +
    `<g class="rings">${rings}</g>`
}

function staticDiscs(grid) {
  let out = ""
  grid.forEach((col, c) => col.forEach((s, r) => {
    out += `<g class="pc ${s}" transform="translate(${cx(c)} ${cy(r)})">${discMarkup()}</g>`
  }))
  return out
}

const movesOf = state => (state && Array.isArray(state.moves) ? state.moves : [])

function thumbnail(state) {
  const id = `c4m${++maskSeq}`
  return `<svg class="mini c4" viewBox="${-PAD} ${-PAD} ${W + 2 * PAD} ${H + 2 * PAD}" aria-hidden="true">${rackMarkup(id, staticDiscs(gridFrom(movesOf(state))))}</svg>`
}

function describe(state) {
  const n = movesOf(state).length
  return {plies: n, turn: n % 2 === 0 ? "r" : "y"}
}

function preview() {
  const id = `c4p${++maskSeq}`
  const grid = gridFrom([3, 3, 2, 4, 4, 2, 1])
  return `<svg class="c4" viewBox="${-PAD} ${300 - PAD} ${W + 2 * PAD} ${300 + 2 * PAD}" aria-hidden="true">${rackMarkup(id, staticDiscs(grid))}</svg>`
}

/* ---------- The game ---------- */

function create(el, api) {
  let moves = []
  let grid = gridFrom(moves)
  const id = `c4b${++maskSeq}`

  el.textContent = ""
  const svg = svgEl("svg", {
    viewBox: `${-PAD} ${-PAD} ${W + 2 * PAD} ${H + 2 * PAD}`,
    class: "grid-board c4",
    role: "img",
    "aria-label": "Connect Four rack",
  }, el)
  svg.innerHTML = rackMarkup(id, "")
  const pieces = svg.querySelector(".pieces")
  const top = svgEl("g", {class: "top-marks"}, svg)

  svg.addEventListener("pointerdown", e => {
    if (e.button > 0) return
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const m = svg.getScreenCTM()
    if (!m) return
    const p = pt.matrixTransform(m.inverse())
    const c = Math.floor(p.x / 100)
    if (c < 0 || c >= COLS) return
    e.preventDefault()
    drop(c)
  })

  function drop(c) {
    if (!api.canStart()) return
    if (grid[c].length >= ROWS) {
      api.play("illegal")
      return
    }
    api.commit(() => {
      const side = moves.length % 2 === 0 ? "r" : "y"
      moves.push(c)
      grid[c].push(side)
      const r = grid[c].length - 1
      const g = renderPieces()
      const disc = g.get(`${c},${r}`)
      if (disc) {
        // Fall from above the rack, with a small bounce at the bottom.
        const fall = cy(r) + 100
        const t = 140 + Math.sqrt(fall) * 14
        animate(disc, [
          {transform: `translate(${cx(c)}px, -60px)`, easing: "cubic-bezier(.5,0,1,1)"},
          {transform: `translate(${cx(c)}px, ${cy(r)}px)`, offset: 0.78, easing: "ease-out"},
          {transform: `translate(${cx(c)}px, ${cy(r) - 14}px)`, offset: 0.89, easing: "ease-in"},
          {transform: `translate(${cx(c)}px, ${cy(r)}px)`},
        ], {duration: t / 0.78})
        setTimeout(() => api.play("move"), t * 0.95)
      }
      drawMarks()
      return true
    })
  }

  function renderPieces() {
    pieces.textContent = ""
    const map = new Map()
    grid.forEach((col, c) => col.forEach((s, r) => {
      const g = svgEl("g", {class: `pc ${s}`}, pieces)
      g.style.transform = `translate(${cx(c)}px, ${cy(r)}px)`
      g.innerHTML = discMarkup()
      map.set(`${c},${r}`, g)
    }))
    return map
  }

  function drawMarks() {
    top.textContent = ""
    const line = winLine(grid)
    if (line) {
      const [a, b] = [line[0], line[3]]
      svgEl("line", {class: "win-line", x1: cx(a[0]), y1: cy(a[1]), x2: cx(b[0]), y2: cy(b[1])}, top)
      for (const [c, r] of line) svgEl("circle", {class: "win-ring", cx: cx(c), cy: cy(r), r: 39}, top)
      return
    }
    const last = moves[moves.length - 1]
    if (last !== undefined) svgEl("circle", {class: "mk-lastdot", cx: cx(last), cy: cy(grid[last].length - 1), r: 9}, top)
  }

  function sync() {
    renderPieces()
    drawMarks()
  }

  return {
    reset() {
      moves = []
      grid = gridFrom(moves)
    },
    load(state) {
      grid = gridFrom(movesOf(state))
      moves = [...movesOf(state)]
    },
    save: () => ({moves: [...moves]}),
    turn: () => (moves.length % 2 === 0 ? "r" : "y"),
    plies: () => moves.length,
    undo() {
      const c = moves.pop()
      if (c !== undefined) grid[c].pop()
    },
    status() {
      const line = winLine(grid)
      if (line) {
        const [c, r] = line[0]
        return {winner: grid[c][r], reason: "four"}
      }
      if (moves.length >= COLS * ROWS) return {winner: null, reason: "full"}
      return null
    },
    sync,
    abortInput() {},
    orientation: () => "r",
    setOrientation: () => Promise.resolve(),
    info(side, el) {
      const placed = moves.filter((_, i) => (i % 2 === 0 ? "r" : "y") === side).length
      const left = COLS * ROWS / 2 - placed
      el.textContent = ""
      el.insertAdjacentHTML("beforeend", `<svg class="mini-disc" viewBox="-50 -50 100 100" aria-hidden="true"><g class="pc ${side}">${discMarkup()}</g></svg><span class="count">${left} left</span>`)
    },
  }
}

export default {
  id: "connect4",
  title: "Connect Four",
  blurb: "Drop discs. Line up four in a row.",
  sides: ["r", "y"],
  sideNames: {r: "Red", y: "Yellow"},
  aspect: (H + 2 * PAD) / (W + 2 * PAD),
  features: {},
  soundHelp: "Discs dropping into the rack.",
  reasons: {
    four: "Four in a row",
    full: "The rack is full",
  },
  create,
  thumbnail,
  describe,
  preview,
}
