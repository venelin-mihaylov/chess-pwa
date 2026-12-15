// Downtown players: the girl (first player, magenta) and the boy (second player, cyan), and how a place
// shows its owner: its plot painted in the owner's colour, under the building. Pure markup builders.
// Colours are in css/app.css (.ow-r / .ow-y and the --ow-* variables, day and night).
import {cell, plotOf} from "./city.js"

const f = n => Math.round(n * 10) / 10
const sideCls = side => (side === "r" ? "ow-r" : "ow-y")

/* Each character is drawn about 100 units tall with its feet at (0, 0), upright.
   sil: the outline shapes (drawn as a white halo, then an ink line, then the colours on top). */
const KIDS = {
    r: {
      sil: `<rect x="-11" y="-18" width="22" height="18" rx="4"/><path d="M-11,-54H11L28,-13Q0,-5 -28,-13Z"/><circle cx="-22" cy="-32" r="6"/><rect x="17" y="-30" width="20" height="21" rx="3"/><circle cx="0" cy="-71" r="23"/><circle cx="0" cy="-100" r="11"/>`,
      art: `<rect x="-10" y="-16" width="8" height="12" class="ow-skin"/><rect x="2" y="-16" width="8" height="12" class="ow-skin"/><rect x="-12" y="-5" width="11" height="5" rx="2.5" class="ow-k"/><rect x="1" y="-5" width="11" height="5" rx="2.5" class="ow-k"/>`
        + `<path d="M-11,-54H11L28,-13Q0,-5 -28,-13Z" class="ow-c"/><path d="M-22.500,-26L-28,-13Q0,-5 28,-13L22.500,-26Q0,-19 -22.500,-26Z" class="ow-cd"/><path d="M-9,-54H9L0,-42Z" class="ow-w"/><circle cx="-22" cy="-32" r="6" class="ow-skin"/><circle cx="24" cy="-33" r="6" class="ow-skin"/><rect x="17" y="-30" width="20" height="21" rx="3" class="ow-w"/><rect x="17" y="-22" width="20" height="6" class="ow-lamp"/>`
        + `<circle cx="0" cy="-71" r="23" class="ow-skin"/><circle cx="0" cy="-100" r="11" class="ow-hair"/><rect x="-8" y="-93" width="16" height="5" rx="2.5" class="ow-c"/>`
        + `<path d="M-23,-71A23,23 0 0 1 23,-71Q21,-80 8,-83Q-6,-80 -14,-72Q-19,-68 -23,-71Z" class="ow-hair"/>`
        + `<circle cx="-8" cy="-65" r="3" class="ow-k"/><circle cx="9" cy="-65" r="3" class="ow-k"/><circle cx="-15" cy="-58" r="3.600" class="ow-blush"/><circle cx="16" cy="-58" r="3.600" class="ow-blush"/><path d="M-4,-57Q0.500,-53 5,-57" class="ow-line"/>`,
    },
    y: {
      sil: `<rect x="-17" y="-24" width="14" height="24" rx="4"/><rect x="3" y="-24" width="14" height="24" rx="4"/><rect x="-22" y="-55" width="44" height="37" rx="9"/><circle cx="-26" cy="-27" r="6.5"/><circle cx="26" cy="-27" r="6.5"/><circle cx="0" cy="-70" r="22"/><path d="M-23,-73A23,23 0 0 1 23,-73L41,-71Q44,-64 38,-64H-23Z"/>`,
      art: `<rect x="-17" y="-24" width="14" height="24" rx="4" class="ow-k2"/><rect x="3" y="-24" width="14" height="24" rx="4" class="ow-k2"/><rect x="-18" y="-6" width="16" height="6" rx="3" class="ow-w"/><rect x="2" y="-6" width="16" height="6" rx="3" class="ow-w"/>`
        + `<rect x="-22" y="-55" width="44" height="37" rx="9" class="ow-c"/><rect x="-22" y="-28" width="44" height="10" rx="5" class="ow-cd"/><rect x="-3" y="-55" width="6" height="28" class="ow-w"/>`
        + `<circle cx="-26" cy="-27" r="6.5" class="ow-skin2"/><circle cx="26" cy="-27" r="6.5" class="ow-skin2"/>`
        + `<circle cx="0" cy="-70" r="22" class="ow-skin2"/><path d="M-23,-73A23,23 0 0 1 23,-73V-66H-23Z" class="ow-c"/><path d="M10,-73L41,-71Q44,-64 38,-64H10Z" class="ow-cd"/><circle cx="0" cy="-94" r="3.500" class="ow-w"/>`
        + `<circle cx="-5" cy="-60" r="3" class="ow-k"/><circle cx="11" cy="-60" r="3" class="ow-k"/><path d="M-1,-53Q4,-49 9,-53" class="ow-line"/>`,
    },
  }

/** A player's character, feet at (0, 0): "r" the girl, anything else the boy. */
export function characterMarkup(side, scale = 1) {
  const ch = KIDS[side === "r" ? "r" : "y"]
  return `<g class="ow-char ${sideCls(side)}" transform="scale(${scale})"><ellipse class="ow-shadow" cx="3" cy="1" rx="30" ry="8"/>`
    + `<g class="ow-halo">${ch.sil}</g><g class="ow-ink">${ch.sil}</g>${ch.art}</g>`
}
/** The same character as a picture on its own (player row, panel). */
export const characterSvg = (side, cls = "ow-pic") =>
  `<svg class="${cls}" viewBox="-62 -116 124 128" aria-hidden="true">${characterMarkup(side)}</svg>`

/* ---------- ownership: the plot painted in the owner's colour ---------- */
const rr = (x, y, w, h, rx, cls) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" class="${cls}"/>`
function plotBox(i) {
  const q = cell(i)
  if (q.edge === "top") return [q.x + 2, 3, 96, 105]
  if (q.edge === "bottom") return [q.x + 2, 892, 96, 105]
  if (q.edge === "left") return [3, q.y + 2, 105, 96]
  return [892, q.y + 2, 105, 96]
}
/** Space i owned by side: {under} goes below the building (in its space's group), {over} above the city. */
export function ownedMarkup(i, side, pawned = false) {
  if (!plotOf(i).plate) return {under: "", over: ""}
  const cls = sideCls(side) + (pawned ? " ow-pawned" : "")
  const [x, y, w, h] = plotBox(i)
  // The boy's plots carry a second, inner line, so the two owners differ by more than colour.
  const inner = side === "r" ? "" : rr(x + 6.5, y + 6.5, w - 13, h - 13, 5, "ow-g-inner")
  return {
    under: `<g class="ow-ground ${cls}">${rr(x + 2, y + 2, w - 4, h - 4, 8, "ow-g-fill")}${inner}</g>`,
    over: pawned ? `<g class="ow-ground ${cls}">${rr(x + 2, y + 2, w - 4, h - 4, 8, "ow-g-pawn")}</g>` : "",
  }
}
