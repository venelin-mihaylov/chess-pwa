// Downtown board: the city (./city.js) with the game's marks on it.
// Space 0 (Start) is the bottom-right corner; play runs clockwise: left along the bottom,
// up the left side, right along the top, down the right side. The players walk the ring road.
import {N} from "./rules.js"
import {cityMarkup, developmentMarkup, tokenPos, cell, SIZE} from "./city.js"
import {characterMarkup, ownedMarkup} from "./players.js"
export {cell, SIZE}
export {landmarkMarkup} from "./city.js"
export {characterSvg} from "./players.js"

/** The middle of the board, inside the ring road: where the panel sits. */
export const INNER = {x: 186, y: 186, w: 628, h: 628}

// The city never changes, so it is drawn once.
let city = null
const base = () => (city ??= cityMarkup())

/** What owning shows, for a state: {under: {i: markup}} goes below each owned place's building (its plot
 * painted in the owner's colour); over (houses and hotels, the districts that grow with them, pawned
 * places) goes above the city. */
export function ownership(s) {
  const under = {}
  let over = developmentMarkup(s.level)
  for (let i = 0; i < N; i++) {
    const o = s.owner[i]
    if (!o) continue
    const m = ownedMarkup(i, o, s.pawned[i])
    if (m.under) under[i] = m.under
    if (s.pawned[i]) {
      const c = cell(i)
      over += `<rect class="mk-pawned" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    }
    over += m.over
  }
  return {under, over}
}

/** The board's fixed parts: the city, its plots and prices (each space a `.mk-space[data-i]`),
 * with any owned plots painted under their buildings. */
export function boardMarkup(under = {}) {
  let out = base()
  for (const i in under) {
    // Right after the space's hit area, so the paint lies under everything else on the plot.
    const at = out.indexOf(`<g class="mk-space" data-i="${i}"`)
    const end = out.indexOf("/>", out.indexOf("ct-hit", at)) + 2
    out = out.slice(0, end) + `<g class="ow-under">${under[i]}</g>` + out.slice(end)
  }
  return out
}

/** Repaint the owned plots of a board already on screen. */
export function placeUnder(svg, under) {
  for (const g of svg.querySelectorAll(".mk-space")) {
    const i = g.dataset.i
    let u = g.querySelector(":scope > .ow-under")
    const want = under[i] || ""
    if (!want) { u?.remove(); continue }
    if (u && u.dataset.m === want) continue
    if (!u) {
      u = document.createElementNS("http://www.w3.org/2000/svg", "g")
      u.setAttribute("class", "ow-under")
      g.insertBefore(u, g.querySelector(":scope > .ct-hit").nextSibling)
    }
    u.innerHTML = want
    u.dataset.m = want
  }
}

/** Where a player stands on space i: on the road in front of it (two on one space stand apart). */
export function tokenAt(i, side, both) {
  if (!both) return tokenPos(i, side, false)
  // The characters are wider than the old pawns, so two on one space stand further apart.
  const one = tokenPos(i, side, false), two = tokenPos(i, side, true)
  return {x: one.x + (two.x - one.x) * 1.3, y: one.y + (two.y - one.y) * 1.3}
}
/** Character size on the board. */
export const PAWN = 0.52

/** A player's character, feet at (0, 0): the girl ("r", who moves first) or the boy. */
export const pawnMarkup = (side, scale = 1) => characterMarkup(side, scale)
