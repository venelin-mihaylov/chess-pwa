// Market Town board: the square of 32 spaces round the town, drawn as SVG in a 1000×1000 box.
// Space 0 (Market Cross) is the bottom-right corner; play runs clockwise: left along the
// bottom, up the left side, right along the top, down the right side.
import {SPACES, GROUPS, N} from "./rules.js"
import {glyph} from "./glyphs.js"
import {scene, tintStyle, cellSign} from "./scenes.js"
export {glyph}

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



/** The board's fixed parts: spaces, street colours, pictures, prices and corner names. */
export const BAND = 34
/** The part of space i that shows its picture: all of it, less the street band. */
function picArea(c, bw) {
  switch (c.edge) {
    case "bottom": return {x: c.x, y: c.y + bw, w: c.w, h: c.h - bw}
    case "top": return {x: c.x, y: c.y, w: c.w, h: c.h - bw}
    case "left": return {x: c.x, y: c.y, w: c.w - bw, h: c.h}
    case "right": return {x: c.x + bw, y: c.y, w: c.w - bw, h: c.h}
    default: return c
  }
}

/**
 * The board's fixed parts. pictures: each space shows its illustrated scene (the game board);
 * without, a line picture (small boards). wash: also tint each street space in its colour.
 */
export function boardMarkup({band: bw = BAND, wash = false, pictures = false} = {}) {
  let out = `<rect class="mk-bg" width="${SIZE}" height="${SIZE}" rx="18"/>` +
    `<rect class="mk-square" x="${INNER.x}" y="${INNER.y}" width="${INNER.w}" height="${INNER.h}"/>`
  for (let i = 0; i < N; i++) {
    const sp = SPACES[i]
    const c = cell(i)
    const corner = c.edge === "corner"
    const gw = sp.group ? bw : 0
    out += `<g class="mk-space ${sp.kind}" data-i="${i}">`
    out += `<rect class="mk-cell" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    if (pictures) {
      const a = picArea(c, gw)
      out += `<svg class="mk-pic" x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="${tintStyle(i)}">${scene(i)}${cellSign(i)}</svg>`
      const label = sp.price ? String(sp.price) : corner ? sp.name.replace(/^The /, "") : ""
      if (label) {
        const pw = corner ? label.length * 13 + 20 : 46
        const py = a.y + a.h - 34
        out += `<rect class="mk-plaque" x="${a.x + a.w / 2 - pw / 2}" y="${py}" width="${pw}" height="28" rx="9"/>` +
          `<text class="mk-plaque-t" x="${a.x + a.w / 2}" y="${py + 20.5}">${label}</text>`
      }
      out += `<rect class="mk-frame" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    } else {
      if (sp.group && wash) out += `<rect class="mk-wash t-${GROUPS[sp.group].tint}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
      const s = corner ? 1.5 : 1.05
      const gx = c.x + c.w / 2 - 30 * s
      const gy = c.y + c.h / 2 - 30 * s - (corner ? 10 : sp.price ? 8 : 0) + bandShift(c, gw / 2)
      out += `<g class="mk-glyph" transform="translate(${gx} ${gy}) scale(${s})">${glyph(sp.name)}</g>`
      if (sp.price) out += `<text class="mk-price" x="${c.x + c.w / 2}" y="${gy + 30 * s + 50}">${sp.price}</text>`
      if (corner) out += `<text class="mk-corner" x="${c.x + c.w / 2}" y="${c.y + c.h - 16}">${sp.name.replace(/^The /, "")}</text>`
    }
    if (sp.group) out += band(c, `mk-band t-${GROUPS[sp.group].tint}`, bw)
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
    if (s.pawned[i]) out += `<rect class="mk-pawned" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}"/>`
    // The owner's disc in a corner of the picture, away from the street band.
    const a = picArea(c, SPACES[i].group ? BAND : 0)
    const ox = c.edge === "right" ? a.x + a.w - 19 : a.x + 19
    out += `<g transform="translate(${ox} ${a.y + 19})"><circle class="mk-plaque mk-ownring" r="16"/>${tokenMarkup(o, 0.33)}</g>`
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
  // Pawns stand side by side; on the side rows the space is wide enough for that too.
  return {x: p.x + d * (vertical ? 1.2 : 1), y: p.y + (c.edge === "corner" ? 18 : 0) + 26}
}

// The players are white (side "r", who moves first) and black (side "y"): standing pawns on the board,
// drawn with a halo in the opposite colour so they show on any picture. Feet at (0, 0).
export const pawnMarkup = (side, scale = 1) => {
  const body = `<path d="M-19 -3Q-19 -11 0 -12Q19 -11 19 -3Q19 4 0 4Q-19 4-19 -3Z"/><path d="M-14 -8C-12 -22 -5 -30 -6.5 -38H6.5C5 -30 12 -22 14 -8Z"/><ellipse cx="0" cy="-38.5" rx="11.5" ry="3.8"/><circle cx="0" cy="-51" r="12.5"/>`
  return `<g class="mk-pawn ${side === "r" ? "w" : "b"}" transform="scale(${scale})"><ellipse class="shadow" cx="2" cy="2" rx="24" ry="7"/>` +
    `<g class="halo">${body}</g><g class="fill">${body}</g><path class="shine" d="M-6 -57a8 8 0 0 1 6 -3.5"/></g>`
}
// Owner marks (and small boards) keep the flat disc.
export const tokenMarkup = (side, scale = 0.52) => `<g class="pc ${side === "r" ? "w" : "b"}"><g transform="scale(${scale})"><circle class="disc" r="39"/><circle class="ring" r="28"/></g></g>`
