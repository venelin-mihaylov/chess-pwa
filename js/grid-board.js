// A plain SVG square-grid board for the games that don't use cm-chessboard.
// Units: every cell is 100×100. Rows and columns are in the game's own frame
// (row 0 at the top when not flipped); flipping turns the board 180°.

const NS = "http://www.w3.org/2000/svg"
export const CELL = 100

export function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  if (parent) parent.appendChild(el)
  return el
}

export class GridBoard {
  /**
   * @param host element to draw into
   * @param opts.cols, opts.rows
   * @param opts.cell(r, c) -> "light" | "dark" | "plain": how a square is filled
   * @param opts.coords(r, c, vr, vc) -> [{text, at: "tl" | "br"}]: labels (vr/vc = row/col on screen)
   * @param opts.onTap(r, c)
   */
  constructor(host, opts) {
    this.opts = opts
    this.cols = opts.cols
    this.rows = opts.rows
    this.flipped = false
    host.textContent = ""
    this.svg = svgEl("svg", {
      viewBox: `0 0 ${this.cols * CELL} ${this.rows * CELL}`,
      class: `grid-board ${opts.className || ""}`,
      role: "img",
      "aria-label": opts.label || "Board",
    }, host)
    this.squares = svgEl("g", {class: "squares"}, this.svg)
    this.decor = svgEl("g", {class: "decor"}, this.svg)
    this.coords = svgEl("g", {class: "coords"}, this.svg)
    this.marks = svgEl("g", {class: "marks"}, this.svg)
    this.pieces = svgEl("g", {class: "pieces"}, this.svg)
    this.top = svgEl("g", {class: "top-marks"}, this.svg)
    this.svg.addEventListener("pointerdown", e => {
      if (e.button > 0) return
      const pt = this.svg.createSVGPoint()
      pt.x = e.clientX
      pt.y = e.clientY
      const m = this.svg.getScreenCTM()
      if (!m) return
      const p = pt.matrixTransform(m.inverse())
      const vc = Math.floor(p.x / CELL)
      const vr = Math.floor(p.y / CELL)
      if (vc < 0 || vr < 0 || vc >= this.cols || vr >= this.rows) return
      e.preventDefault()
      const [r, c] = this.fromView(vr, vc)
      opts.onTap(r, c)
    })
    this.drawSquares()
  }

  toView(r, c) { return this.flipped ? [this.rows - 1 - r, this.cols - 1 - c] : [r, c] }
  fromView(vr, vc) { return this.toView(vr, vc) } // a 180° turn is its own inverse

  /** Top-left corner of a cell on screen, in SVG units. */
  xy(r, c) {
    const [vr, vc] = this.toView(r, c)
    return [vc * CELL, vr * CELL]
  }

  /** Centre of a cell. */
  center(r, c) {
    const [x, y] = this.xy(r, c)
    return [x + CELL / 2, y + CELL / 2]
  }

  setFlipped(f) {
    this.flipped = f
    this.drawSquares()
  }

  drawSquares() {
    this.squares.textContent = ""
    this.coords.textContent = ""
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const [x, y] = this.xy(r, c)
        const kind = this.opts.cell(r, c)
        svgEl("rect", {x, y, width: CELL, height: CELL, class: `sq ${kind}`}, this.squares)
        if (!this.opts.coords) continue
        const [vr, vc] = this.toView(r, c)
        for (const {text, at} of this.opts.coords(r, c, vr, vc)) {
          const t = svgEl("text", at === "br"
            ? {x: x + CELL - 7, y: y + CELL - 8, "text-anchor": "end", class: `coord on-${kind}`}
            : {x: x + 7, y: y + 22, class: `coord on-${kind}`}, this.coords)
          t.textContent = text
        }
      }
    }
    if (this.opts.decorate) {
      this.decor.textContent = ""
      this.opts.decorate(this)
    }
  }

  clearMarks() {
    this.marks.textContent = ""
    this.top.textContent = ""
  }

  /** Tint a whole square (last move, selection). */
  markSquare(r, c, cls) {
    const [x, y] = this.xy(r, c)
    return svgEl("rect", {x, y, width: CELL, height: CELL, class: `mk ${cls}`}, this.marks)
  }

  /** A dot in the middle of a square (legal move). */
  markDot(r, c, cls = "mk-dot", radius = 15, layer = this.top) {
    const [x, y] = this.center(r, c)
    return svgEl("circle", {cx: x, cy: y, r: radius, class: `mk ${cls}`}, layer)
  }
}

/** Run a Web Animation if the browser has it; resolves when done (or at once). */
export function animate(el, keyframes, options) {
  if (!el.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve()
  const a = el.animate(keyframes, options)
  return a.finished.catch(() => {})
}
