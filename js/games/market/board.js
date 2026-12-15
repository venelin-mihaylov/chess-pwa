// Downtown board: the city (./city.js) with the game's marks on it.
// Space 0 (Start) is the bottom-right corner; play runs clockwise: left along the bottom,
// up the left side, right along the top, down the right side. Pawns walk the ring road.
import {N} from "./rules.js"
import {cityMarkup, developmentMarkup, ownerMarkup, tokenPos, cell, SIZE} from "./city.js"
export {cell, SIZE}
export {landmarkMarkup} from "./city.js"

/** The middle of the board, inside the ring road: where the panel sits. */
export const INNER = {x: 186, y: 186, w: 628, h: 628}

// The city never changes, so it is drawn once.
let city = null
/** The board's fixed parts: the city, its plots and prices. Each space is a `.mk-space[data-i]`. */
export const boardMarkup = () => (city ??= cityMarkup())

/** What changes in play: houses and hotels (and the districts that grow with them), pawned places, owner flags. */
export function ownershipMarkup(s) {
  let out = developmentMarkup(s.level)
  for (let i = 0; i < N; i++) {
    const o = s.owner[i]
    if (!o) continue
    if (s.pawned[i]) {
      const c = cell(i)
      out += `<rect class="mk-pawned" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    }
    out += ownerMarkup(i, o)
  }
  return out
}

/** Where a token stands on space i: on the road in front of it (two on one space stand apart). */
export const tokenAt = (i, side, both) => tokenPos(i, side, both)
/** Pawn size on the board. */
export const PAWN = 0.58

// The players are white (side "r", who moves first) and black (side "y"): standing pawns on the board,
// drawn with a halo in the opposite colour so they show on any picture. Feet at (0, 0).
export const pawnMarkup = (side, scale = 1) => {
  const body = `<path d="M-19 -3Q-19 -11 0 -12Q19 -11 19 -3Q19 4 0 4Q-19 4-19 -3Z"/><path d="M-14 -8C-12 -22 -5 -30 -6.5 -38H6.5C5 -30 12 -22 14 -8Z"/><ellipse cx="0" cy="-38.5" rx="11.5" ry="3.8"/><circle cx="0" cy="-51" r="12.5"/>`
  return `<g class="mk-pawn ${side === "r" ? "w" : "b"}" transform="scale(${scale})"><ellipse class="shadow" cx="2" cy="2" rx="24" ry="7"/>` +
    `<g class="halo">${body}</g><g class="fill">${body}</g><path class="shine" d="M-6 -57a8 8 0 0 1 6 -3.5"/></g>`
}
