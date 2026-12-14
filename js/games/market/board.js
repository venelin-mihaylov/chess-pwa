// Market Town board: the square of 32 spaces round the town, drawn as SVG in a 1000×1000 box.
// Space 0 (Market Cross) is the bottom-right corner; play runs clockwise: left along the
// bottom, up the left side, right along the top, down the right side.
import {SPACES, GROUPS, N} from "./rules.js"

export const SIZE = 1000
export const CORNER = 150
const PER = N / 4  // spaces to a side, counting one corner
const CELL = (SIZE - 2 * CORNER) / (PER - 1)
export const INNER = {x: CORNER, y: CORNER, w: SIZE - 2 * CORNER, h: SIZE - 2 * CORNER}

/** Where space i sits: its box, and which edge of the board it is on. */
export function cell(i) {
  const side = Math.floor(i / PER)
  const k = i % PER
  if (k === 0) {
    const [x, y] = [[SIZE - CORNER, SIZE - CORNER], [0, SIZE - CORNER], [0, 0], [SIZE - CORNER, 0]][side]
    return {x, y, w: CORNER, h: CORNER, edge: "corner"}
  }
  const off = CORNER + (PER - 1 - k) * CELL
  const on = CORNER + (k - 1) * CELL
  switch (side) {
    case 0: return {x: off, y: SIZE - CORNER, w: CELL, h: CORNER, edge: "bottom"}
    case 1: return {x: 0, y: off, w: CORNER, h: CELL, edge: "left"}
    case 2: return {x: on, y: 0, w: CELL, h: CORNER, edge: "top"}
    default: return {x: SIZE - CORNER, y: on, w: CORNER, h: CELL, edge: "right"}
  }
}
export const centreOf = i => {
  const c = cell(i)
  return {x: c.x + c.w / 2, y: c.y + c.h / 2}
}

/* ---------- Pictures for each space (in a 60×60 box, stroked with currentColor) ---------- */

const GATE = `<path d="M8 52V14h8v6h6v-6h16v6h6v-6h8v38z"/><path d="M20 52V36a10 10 0 0120 0v16"/><path d="M25 32v20M30 30v22M35 32v20M20 42h20"/>`
const G = {
  "Bread stall": `<path d="M8 38c0-12 10-18 22-18s22 6 22 18v6H8z"/><path d="M20 26l-4 10M30 24v12M40 26l4 10"/>`,
  "Pie shop": `<path d="M6 34h48l-6 12H12z"/><path d="M8 34c2-10 12-14 22-14s20 4 22 14"/><path d="M18 26l6 8M30 22v12M42 26l-6 8"/>`,
  "Bakehouse": `<path d="M8 50V30a22 22 0 0144 0v20z"/><path d="M22 50V38a8 8 0 0116 0v12"/><path d="M42 14v-6h6v12"/>`,
  "Watermill": `<circle cx="30" cy="30" r="20"/><circle cx="30" cy="30" r="5"/><path d="M30 10v40M10 30h40M16 16l28 28M44 16L16 44"/>`,
  "Windmill": `<path d="M24 52l3-22h6l3 22z"/><path d="M30 28L14 12M30 28l16-16M30 28L14 44M30 28l16 16"/><path d="M14 12l-4 6 6 2M46 12l4 6-6 2"/>`,
  "Cobbler": `<path d="M18 8h14v26l16 6c4 2 4 10-2 10H14c-2 0-4-2-4-4V40c4-2 8-4 8-8z"/><path d="M10 44h38"/>`,
  "Tannery": `<path d="M14 10l8 6h16l8-6-2 14 6 10-8 4 2 14-8-4H24l-8 4 2-14-8-4 6-10z"/>`,
  "Saddler": `<path d="M6 28c8 0 10 6 24 6s16-6 24-6c0 10-8 16-24 16S6 38 6 28z"/><path d="M14 30c0-8 6-12 16-12s16 4 16 12"/><path d="M30 44v8M26 52h8"/>`,
  "Farrier": `<path d="M18 50V30a12 12 0 0124 0v20"/><path d="M12 50h12M36 50h12"/><circle cx="22" cy="34" r="1.5"/><circle cx="38" cy="34" r="1.5"/>`,
  "Blacksmith": `<path d="M8 22h36c0 6 4 8 10 8v4H40c-2 4-4 6-4 10h6v6H18v-6h6c0-4-2-6-6-10h-6c-2-4-4-8-4-12z"/>`,
  "Armourer": `<path d="M14 44V26a16 16 0 0132 0v18z"/><path d="M14 34h32M30 10v34"/><path d="M20 38h6M34 38h6"/>`,
  "Dyer": `<path d="M12 22h36l-4 28H16z"/><path d="M8 22h44"/><path d="M22 8c0 6 6 6 6 12M34 8c0 6 6 6 6 12"/>`,
  "Weaver": `<path d="M10 10h40M10 50h40M14 10v40M46 10v40"/><path d="M20 10v40M26 10v40M32 10v40M38 10v40"/><path d="M14 24h32M14 36h32"/>`,
  "Tailor": `<circle cx="16" cy="42" r="7"/><circle cx="16" cy="18" r="7"/><path d="M21 37L50 14M21 23l29 23"/>`,
  "Alehouse": `<path d="M14 16h26v34H14z"/><path d="M40 22h6a4 4 0 014 4v10a4 4 0 01-4 4h-6"/><path d="M14 16c0-6 4-8 8-6 2-4 8-4 10 0 4-2 8 0 8 6"/>`,
  "Brewery": `<path d="M16 8h28c4 8 4 36 0 44H16c-4-8-4-36 0-44z"/><path d="M13 20h34M13 40h34"/><path d="M30 26v8"/>`,
  "Inn": `<path d="M10 8h40M18 8v8M42 8v8"/><path d="M12 16h36v26H12z"/><path d="M18 34l6-10 6 6 4-4 8 8"/>`,
  "Goldsmith": `<circle cx="30" cy="36" r="14"/><circle cx="30" cy="36" r="9"/><path d="M24 22l6-12 6 12"/>`,
  "Moneylender": `<ellipse cx="30" cy="44" rx="16" ry="5"/><path d="M14 44v-6M46 44v-6"/><ellipse cx="30" cy="36" rx="16" ry="5"/><path d="M14 36v-6M46 36v-6"/><ellipse cx="30" cy="28" rx="16" ry="5"/><path d="M14 28v-6M46 28v-6"/><ellipse cx="30" cy="20" rx="16" ry="5"/>`,
  "Guildhall": `<path d="M8 26L30 8l22 18"/><path d="M12 24v26h36V24"/><path d="M18 50V34M26 50V34M34 50V34M42 50V34"/><path d="M8 50h44"/>`,
  "South Gate": GATE, "West Gate": GATE, "North Gate": GATE, "East Gate": GATE,
  "Town Crier": `<path d="M18 40c2-4 2-14 4-18a8 8 0 0116 0c2 4 2 14 4 18z"/><path d="M14 40h32"/><path d="M26 44a4 4 0 008 0"/><path d="M30 14V8"/>`,
  "Bridge Toll": `<path d="M4 30h52"/><path d="M8 30v20M52 30v20"/><path d="M8 50c4-14 40-14 44 0"/><path d="M22 30V16h16v14"/><path d="M26 22h8"/>`,
  "Market Cross": `<path d="M30 6v32M20 16h20"/><path d="M14 38h32v6H14zM8 44h44v8H8z"/>`,
  "The Stocks": `<path d="M8 22h44v14H8z"/><circle cx="18" cy="29" r="3.5"/><circle cx="42" cy="29" r="3.5"/><path d="M30 22v14"/><path d="M14 36v18M46 36v18"/>`,
  "Fair Green": `<path d="M10 50L30 14l20 36z"/><path d="M30 14V6l10 4-10 4"/><path d="M26 50l4-12 4 12"/>`,
  "Sheriff": `<path d="M30 6l5 14h15l-12 9 5 15-13-9-13 9 5-15-12-9h15z"/>`,
}
export const glyph = name => G[name] || ""

/** The board's fixed parts: spaces, street colours, pictures, prices and corner names. */
export const BAND = 34
/** wash: also tint the whole space in its street colour. */
export function boardMarkup({band: bw = BAND, wash = false} = {}) {
  let out = `<rect class="mk-bg" width="${SIZE}" height="${SIZE}" rx="18"/>` +
    `<rect class="mk-square" x="${INNER.x}" y="${INNER.y}" width="${INNER.w}" height="${INNER.h}"/>`
  for (let i = 0; i < N; i++) {
    const sp = SPACES[i]
    const c = cell(i)
    out += `<g class="mk-space ${sp.kind}" data-i="${i}">`
    out += `<rect class="mk-cell" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    if (sp.group && wash) out += `<rect class="mk-wash t-${GROUPS[sp.group].tint}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    if (sp.group) out += band(c, `mk-band t-${GROUPS[sp.group].tint}`, bw)
    const corner = c.edge === "corner"
    const s = corner ? 1.5 : 1.05
    const gx = c.x + c.w / 2 - 30 * s
    const gy = c.y + c.h / 2 - 30 * s - (corner ? 10 : sp.price ? 8 : 0) + bandShift(c, sp.group ? bw / 2 : 0)
    out += `<g class="mk-glyph" transform="translate(${gx} ${gy}) scale(${s})">${glyph(sp.name)}</g>`
    if (sp.price) out += `<text class="mk-price" x="${c.x + c.w / 2}" y="${gy + 30 * s + 50}">${sp.price}</text>`
    if (corner) out += `<text class="mk-corner" x="${c.x + c.w / 2}" y="${c.y + c.h - 16}">${sp.name.replace(/^The /, "")}</text>`
    out += `</g>`
  }
  return out
}

// The street colour runs along the edge facing the middle of the board.
function band(c, cls, t) {
  const r = {
    bottom: [c.x, c.y, c.w, t], top: [c.x, c.y + c.h - t, c.w, t],
    left: [c.x + c.w - t, c.y, t, c.h], right: [c.x, c.y, t, c.h],
  }[c.edge]
  return `<rect class="${cls}" x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}"/>`
}
const bandShift = (c, d) => (c.edge === "bottom" ? d : c.edge === "top" ? -d : 0)

/** Owner marks, pawn shading and upgrades for the current state. */
export function ownershipMarkup(s) {
  let out = ""
  for (let i = 0; i < N; i++) {
    const o = s.owner[i]
    if (!o) continue
    const c = cell(i)
    // A flag in the owner's colour on the outer edge.
    const t = 16
    const r = {
      bottom: [c.x, c.y + c.h - t, c.w, t], top: [c.x, c.y, c.w, t],
      left: [c.x, c.y, t, c.h], right: [c.x + c.w - t, c.y, t, c.h],
    }[c.edge]
    out += `<rect class="mk-own ${o}" x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}"/>`
    if (s.pawned[i]) out += `<rect class="mk-pawned" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    for (let k = 0; k < s.level[i]; k++) {
      // Little houses on the street band.
      const along = c.edge === "bottom" || c.edge === "top"
      const off = (k - (s.level[i] - 1) / 2) * 30
      const bx = along ? c.x + c.w / 2 + off : c.edge === "left" ? c.x + c.w - 14 : c.x + 14
      const by = along ? (c.edge === "bottom" ? c.y + 14 : c.y + c.h - 14) : c.y + c.h / 2 + off
      out += `<path class="mk-house" d="M${bx - 13} ${by + 11}v-12l13-11 13 11v12z"/>`
    }
  }
  return out
}

/** Where a token stands on space i (two tokens on one space stand side by side). */
export function tokenAt(i, side, both) {
  const p = centreOf(i)
  const c = cell(i)
  const d = both ? (side === "r" ? -23 : 23) : 0
  const vertical = c.edge === "left" || c.edge === "right"
  return {x: p.x + (vertical ? 0 : d), y: p.y + (vertical ? d : 0) + (c.edge === "corner" ? 18 : 0)}
}

export const tokenMarkup = side => `<g class="pc ${side}"><g transform="scale(0.52)"><circle class="disc" r="39"/><circle class="ring" r="28"/></g></g>`
