// Downtown: the city board. Pure markup builders, no DOM access at import.
// Drawn in a 1000 × 1000 box: plots round the edge, a ring road (the track) inside them,
// and a river city in the middle that grows as its streets are built up.
import {SPACES as RULES, GROUPS} from "./rules.js"
// All art is upright, 3/4 top-down: roof on top, front wall below it, sun from the top-left.
export const SIZE = 1000, CORNER = 150, CELL = 100, PER = 8
export function cell(i) {
  const side = Math.floor(i / PER), k = i % PER
  if (k === 0) { const [x, y] = [[850, 850], [0, 850], [0, 0], [850, 0]][side]; return { x, y, w: 150, h: 150, edge: "corner" } }
  const off = CORNER + (PER - 1 - k) * CELL, on = CORNER + (k - 1) * CELL
  switch (side) {
    case 0: return { x: off, y: 850, w: 100, h: 150, edge: "bottom" }
    case 1: return { x: 0, y: off, w: 150, h: 100, edge: "left" }
    case 2: return { x: on, y: 0, w: 100, h: 150, edge: "top" }
    default: return { x: 850, y: on, w: 150, h: 100, edge: "right" }
  }
}
// [name, price, street letter], from the rules
const TINT = {yellow: "y", orange: "o", red: "r", purple: "p", blue: "b", green: "g"}
export const SPACES = RULES.map(sp => sp.group ? [sp.name, sp.price, TINT[GROUPS[sp.group].tint]] : sp.price ? [sp.name, sp.price] : [sp.name])
const STREETS = {}
SPACES.forEach(([, , st], i) => { if (st) (STREETS[st] ||= []).push(i) })

/* ---------- tiny markup helpers ---------- */
const f = n => Math.round(n * 10) / 10
const K = c => c.split(" ").map(x => "ct-" + x).join(" ")
let SH = []
const r = (x, y, w, h, c, rx = 0, ex = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${rx ? ` rx="${rx}"` : ""} class="${K(c)}"${ex}/>`
const p = (a, c, ex = "") => `<polygon points="${a.map(q => f(q[0]) + "," + f(q[1])).join(" ")}" class="${K(c)}"${ex}/>`
const c = (x, y, R, cl, ex = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" class="${K(cl)}"${ex}/>`
const el = (x, y, rx, ry, cl, ex = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" class="${K(cl)}"${ex}/>`
const pa = (d, cl, ex = "") => `<path d="${d}" class="${K(cl)}"${ex}/>`
const ln = (d, cl, w) => `<path d="${d}" class="${K("k k-" + cl)}" stroke-width="${w}"/>`
const tx = (x, y, s, size, cl, ex = "") => `<text x="${f(x)}" y="${f(y)}" font-size="${size}" class="${K(cl)}"${ex}>${s}</text>`
const at = (x, y, s, body) => `<g transform="translate(${f(x)},${f(y)})${s !== 1 ? ` scale(${s})` : ""}">${body}</g>`
const rot = (a, x, y, body) => `<g transform="rotate(${a} ${f(x)} ${f(y)})">${body}</g>`
// run a drawing, put its shadows underneath it
const draw = fn => { const keep = SH; SH = []; const b = fn(); const s = SH.join("") + b; SH = keep; return s }
// Ambient motion: a group the stylesheet animates on the main board only (still elsewhere). t = its period.
const an = (kind, t, body, ex = "") => `<g class="ct-an-${kind}" style="--t:${t}s${ex}">${body}</g>`
const glow = (x, y, R, id = "gl") => `<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="url(#ct-${id})" class="ct-nl"/>`

/* ---------- the kit ---------- */
// A box building: x = left, g = ground line (bottom of the front wall), w wide, d deep (roof), h high (wall).
function bx(x, g, w, d, h, wall, roof, o = {}) {
  const e = o.e ?? 2, wt = g - h, y0 = g - d, sx = h * .3, sy = h * .2; let s = ""
  SH.push(p([[x + w, y0], [x + w + sx, y0 + sy], [x + w + sx, g + sy], [x + sx, g + sy], [x, g]], "shd"))
  s += r(x, wt, w, h, wall) + r(x, g - 3, w, 3, "sh")
  if (o.win) {
    const [rows, cols, ww, wh, rh = wh + 5] = o.win, top = wt + (o.wt ?? 5), gx = (w - cols * ww) / (cols + 1)
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) s += r(x + gx + j * (ww + gx), top + i * rh, ww, wh, ((i * 7 + j * 3 + (o.seed || 0)) % 5 == 0) ? "wof" : "win", 1)
  }
  if (o.aw) {
    const ay = g - 17; s += r(x + 3, g - 10, w - 6, 9, "win", 1)
    if (o.door != null) s += r(x + o.door, g - 12, 9, 12, "door", 1)
    s += p([[x - 1, ay], [x + w + 1, ay], [x + w + 3, ay + 7], [x - 3, ay + 7]], o.aw)
    for (let k = 0; k * 12 + 10 < w; k++) s += p([[x + k * 12 + 3, ay + 1], [x + k * 12 + 9, ay + 1], [x + k * 12 + 9.4, ay + 6], [x + k * 12 + 2.6, ay + 6]], "hl2")
  } else if (o.door != null) s += r(x + o.door, g - 12, 9, 12, "door", 1)
  const X = x - e, W = w + 2 * e, Y = wt - d - e, D = d + 2 * e
  switch (o.rt) {
    case "gable": s += r(X, Y, W, D, roof) + r(X, Y, W / 2, D, "hl") + r(X + W / 2, Y, W / 2, D, "sh") + r(X + W / 2 - 1, Y, 2, D, "hl2"); break
    case "gableEW": s += r(X, Y, W, D, roof) + r(X, Y, W, D / 2, "hl") + r(X, Y + D / 2, W, D / 2, "sh") + r(X, Y + D / 2 - 1, W, 2, "hl2"); break
    case "hip": {
      const m = Math.min(W, D) / 2; s += r(X, Y, W, D, roof) + p([[X, Y], [X + m, Y + m], [X + m, Y + D - m], [X, Y + D]], "hl2") + p([[X, Y], [X + W, Y], [X + W - m, Y + m], [X + m, Y + m]], "hl")
        + p([[X + W, Y], [X + W, Y + D], [X + W - m, Y + D - m], [X + W - m, Y + m]], "sh2") + p([[X, Y + D], [X + m, Y + D - m], [X + W - m, Y + D - m], [X + W, Y + D]], "sh"); break
    }
    default: s += r(X, Y, W, D, roof) + r(X + 3, Y + 3, W - 6, D - 6, "hl") + r(X, Y + D - 2, W, 2, "sh")
  }
  return s
}
function tree(x, y, R) { SH.push(el(x + R * .45, y + R * .4, R, R * .8, "shd")); return c(x, y, R, "tr") + c(x - R * .25, y - R * .28, R * .58, "tr2") }
function palm(x, y) {
  SH.push(el(x + 7, y + 6, 9, 5, "shd")); let s = r(x - 1.3, y, 2.6, 10, "tk", 1)
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 - .3, ca = Math.cos(a), sa = Math.sin(a); s += p([[x, y], [x + 6 * ca - 2.6 * sa, y + 6 * sa + 2.6 * ca], [x + 13 * ca, y + 13 * sa], [x + 6 * ca + 2.6 * sa, y + 6 * sa - 2.6 * ca]], k % 2 ? "tr" : "tr2") }
  return s + c(x, y, 1.8, "tk")
}
function parasol(x, y, cl, R = 9) {
  SH.push(el(x + 4, y + 4, R, R * .8, "shd")); let s = c(x, y, R, cl)
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 4, q = R * .93; s += p([[x, y], [x + q * Math.cos(a), y + q * Math.sin(a)], [x + q * Math.cos(b), y + q * Math.sin(b)]], "hl2") }
  return s + c(x, y, 1.5, "wt")
}
const lounger = (x, y, cl) => r(x, y, 5, 12, cl, 1.5) + r(x, y, 5, 3.5, "wt", 1)
function person(x, y, cl) { SH.push(el(x + 2.5, y + 5, 3, 1.6, "shd")); return r(x - 2.2, y - 1, 4.4, 7, cl, 2) + c(x, y - 3, 2.4, "skin") }
const lamp = (x, y) => glow(x, y, 30) + c(x, y, 2.4, "dk") + c(x, y, 1.5, "bl")
const car = (x, y, ang, cl, s = 1, beam = false, ex = "") => `<g${ex} transform="translate(${f(x)},${f(y)}) rotate(${ang})${s !== 1 ? ` scale(${s})` : ""}">${beam ? `<polygon points="10,-4 28,-8 28,8 10,4" fill="#ffe9a8" opacity=".16" class="ct-nl"/>` : ""}<rect x="-11" y="-5.5" width="22" height="11" rx="3.5" class="ct-${cl}"/><rect x="-6" y="-4" width="10" height="8" rx="2" class="ct-cg"/><g class="ct-nl"><rect x="-11.5" y="-4.5" width="1.6" height="2.6" fill="#ff3b30"/><rect x="-11.5" y="1.9" width="1.6" height="2.6" fill="#ff3b30"/><rect x="9.6" y="-4.5" width="1.6" height="2.6" fill="#fff6c8"/><rect x="9.6" y="1.9" width="1.6" height="2.6" fill="#fff6c8"/></g></g>`
function turbine(x, g, H, R, a0) {
  SH.push(p([[x - 1, g], [x + 1, g], [x + H * .3, g + H * .2], [x + H * .3 - 2, g + H * .2 + 1]], "shd")); const hy = g - H
  let s = el(x, g, 7, 3, "g2") + p([[x - 3, g], [x + 3, g], [x + 1.4, hy], [x - 1.4, hy]], "l4") + p([[x, g], [x + 3, g], [x + 1.4, hy], [x, hy]], "sh")
  let bl = ""
  for (let k = 0; k < 3; k++) { const a = a0 + k * Math.PI * 2 / 3, ca = Math.cos(a), sa = Math.sin(a); bl += p([[x - 2.6 * sa, hy + 2.6 * ca], [x + R * ca, hy + R * sa], [x + 2.6 * sa, hy - 2.6 * ca]], "l4") }
  return s + an("spin", f(R * .55), bl, `;transform-origin:${f(x)}px ${f(hy)}px`) + c(x, hy, 3.4, "l8")
}
const boat = (x, y, sail = "l4") => p([[x - 9, y], [x + 7, y], [x + 12, y + 3.5], [x + 7, y + 7], [x - 9, y + 7]], "l4") + r(x - 7, y + 1.5, 12, 4, "wf", 1) + r(x - .6, y - 15, 1.2, 18, "l8") + p([[x + 1.2, y - 14], [x + 1.2, y], [x + 10, y]], sail)
const wave = (x, y, t) => { const w = r(x, y, 9, 1.6, "hl2", 1) + r(x + 5, y + 4, 7, 1.6, "hl2", 1); return t ? an("wave", t, w) : w }
function bus(x, g, cl) {
  return bx(x, g, 50, 12, 13, cl, cl, { e: 0 }) + r(x + 3, g - 23, 44, 8, "hl2", 2) + r(x + 4, g - 10, 34, 5, "win", 1) + r(x + 41, g - 10, 7, 6, "win", 1) + c(x + 10, g, 3, "dk") + c(x + 40, g, 3, "dk")
}
// the news kiosk (80 x 68)
const kiosk = () => bx(14, 66, 52, 16, 18, "wd", "rn") + p([[12, 50], [68, 50], [70, 56], [10, 56]], "l1") + [0, 1, 2, 3].map(k => p([[19 + k * 14, 50], [26 + k * 14, 50], [26.4 + k * 14, 56], [18.6 + k * 14, 56]], "l4")).join("")
  + r(18, 57.5, 26, 7, "win", 1) + r(48, 55, 14, 11, "l4", 1) + r(50, 57, 10, 1.6, "ik") + r(50, 60, 10, 1, "wof") + r(50, 62.5, 7, 1, "wof")
  + r(2, 0, 76, 30, "dk", 3) + r(4, 2, 72, 26, "scr", 2) + tx(40, 23, "NEWS", 22, "tsc")
// the pieces that get built during play (drawn in a 34 x 68 lot, ground at 66)
const house = (x, g, st) => bx(x, g, 26, 12, 13, "wc", "s" + st, { rt: "gableEW", e: 1 }) + r(x + 3, g - 10, 8, 6, "win", 1) + r(x + 14, g - 10, 5, 10, "door", 1) + r(x + 20.5, g - 10, 3.5, 6, "win", 1)
const tower = (x, g, st) => glow(x + 14, g - 34, 36) + bx(x, g, 28, 12, 44, "we", "s" + st, { e: 1, win: [3, 3, 5, 5, 9], wt: 9 }) + r(x, g - 44, 28, 5, "s" + st)
  + r(x + 9, g - 8, 10, 8, "door", 1) + r(x + 6, g - 10.5, 16, 3, "s" + st, 1) + r(x + 13.3, g - 66, 1.4, 9, "l8") + c(x + 14, g - 66, 2, "bl")
// an empty lot waits for a builder: a low fence with a board, tufts round a stake, or a stack of bricks (pad: 34 x 48 from y = 20)
const fence = () => r(2, 60.5, 30, 1.5, "wf") + [3, 10, 17, 24, 30].map(x => r(x, 57.5, 1.6, 7, "wf")).join("")
const tuft = (x, y) => p([[x - 3, y], [x - 2.2, y - 4], [x - 1, y - 1], [x, y - 5.5], [x + 1, y - 1], [x + 2.4, y - 3.6], [x + 3, y]], "g2")
const VACANT = [
  st => fence() + r(15.3, 40, 1.5, 12, "tk") + r(9, 33, 14, 9, "wc", 1.5) + r(9, 33, 14, 3, "n" + st, 1.5) + tuft(27, 50) + tuft(7, 54),
  st => el(16, 46, 11, 6, "kb2") + tuft(8, 38) + tuft(26, 56) + tuft(27, 36) + tuft(9, 60) + r(16.3, 33, 1.4, 13, "tk") + p([[17.7, 33], [25, 35.5], [17.7, 38]], "n" + st),
  st => fence() + r(6, 44, 12, 5, "wb", 1) + r(8, 39.5, 10, 5, "wb", 1) + r(6, 48, 12, 1.2, "sh") + r(21, 46, 8, 3.5, "wf", 1) + tuft(27, 38) + tuft(28, 54)]
const LOTDRAW = [
  () => "",
  st => house(4, 64, st) + tree(8, 34, 5),
  st => house(7, 32, st) + house(1, 66, st),
  st => tower(3, 66, st)]

/* ---------- landmarks (local coordinates, origin = top-left of their plot box) ---------- */
const G = 96 // ground line in the row boxes (60 or 96 wide, 102 high)
const S = 90 // ground line in the side boxes (76 or 112 wide, 96 high)
const dress = (cx, top, s, cl = "l6") => at(cx, top, s, p([[-5, 0], [-2.5, 2], [2.5, 2], [5, 0], [4, 10], [12, 31], [-12, 31], [-4, 10]], cl) + r(-4.5, 9, 9, 2.4, "l4") + r(-1.4, -5, 2.8, 6, "l7") + c(0, -6.5, 2.6, "l7") + r(-1, 31, 2, 6, "l8") + el(0, 37.5, 7, 2, "l8"))
const D = {
  // --- bottom row
  1: () => bx(6, G, 48, 24, 44, "wa", "sy", { rt: "hip", aw: "sy", door: 20, win: [2, 3, 9, 9, 13], wt: 4 })
    + p([[35, 2], [40, 4], [32, 26], [27, 24]], "l7") + c(21, 11, 6.5, "tr2") + c(15, 15, 5, "tr") + c(27, 8, 4.5, "tr") + c(40, 14, 5, "l1")
    + p([[13, 16], [45, 16], [43, 42], [15, 42]], "l9") + p([[30, 16], [45, 16], [43, 42], [31, 42]], "sh") + r(18, 24, 9, 9, "l4", 1),
  3: () => bx(3, G, 54, 28, 30, "wb", "sy", { rt: "gable", aw: "sy", door: 22 }) + r(48, 22, 8, 20, "wb") + r(47, 20, 10, 4, "rn") + an("puff", 5, c(53, 13, 4, "smk")) + an("puff", 5, c(56, 6, 4, "smk"), ";animation-delay:-2.5s")
    + pa("M3,54 C3,32 12,26 24,26 C36,26 45,32 45,54 Z", "l7") + pa("M7,50 C7,35 14,30 24,30 C29,30 33,31 36,33 C28,33 14,36 7,50 Z", "hl2")
    + rot(24, 16, 42, r(14, 36, 4, 12, "l9", 2)) + rot(24, 25, 42, r(23, 35, 4, 13, "l9", 2)) + rot(24, 34, 42, r(32, 36, 4, 12, "l9", 2)),
  4: () => r(0, 90, 96, 10, "bal") + r(0, 92, 96, 1.4, "rl") + r(0, 97, 96, 1.4, "rl") + r(2, 82, 92, 6, "kb2", 1)
    + bx(4, 82, 88, 22, 26, "wb", "rn", { rt: "gableEW", win: [1, 7, 7, 10], wt: 8 }) + r(42, 68, 12, 14, "door", 6)
    + bx(38, 60, 20, 14, 40, "wb", "rn", { rt: "hip" }) + c(48, 34, 8, "dk") + c(48, 34, 6.5, "l4") + r(47.3, 29, 1.4, 5.5, "ik") + r(47.3, 33.3, 5, 1.4, "ik")
    + [3, 34, 65].map(x => r(x, 84, 28, 12, "l5", 3) + r(x + 2, 84, 24, 2.4, "hl2", 1) + r(x + 3, 87.5, 22, 4, "win", 1)).join(""),
  5: () => bx(5, G, 50, 26, 34, "wa", "sy", { aw: "sy", door: 21 }) + el(30, 48, 21, 5, "l4") + el(30, 49.5, 14, 2.5, "sh")
    + ln("M45,26 q11,0 10,8 q-1,8 -12,8", "l4", 4) + pa("M13,20 L47,20 Q47,46 30,46 Q13,46 13,20Z", "l4") + pa("M30,20 L47,20 Q47,46 30,46Z", "sh")
    + el(30, 20, 17, 4.5, "l4") + el(30, 20.4, 14, 3.2, "l7") + an("steam", 4.5, ln("M24,14 q-4,-4 0,-6.500 q3.500,-2.500 0,-5.500", "smk", 2.6) + ln("M35,14 q-4,-4 0,-6.500 q3.500,-2.500 0,-5.500", "smk", 2.6)),
  6: () => r(2, 26, 92, 72, "rd", 6) + r(32, 28, 1.6, 34, "lnm") + r(62, 28, 1.6, 34, "lnm") + car(17, 46, -90, "a2", 1.5) + car(79, 46, -90, "a4", 1.5)
    + car(52, 80, -8, "l1", 2.3) + rot(-8, 52, 80, r(53, 70, 11, 14, "l3", 1) + r(55, 73, 7, 1.6, "ik") + r(55, 77, 7, 1.6, "ik") + c(33, 93, 6, "l3") + c(33, 93, 2.6, "ik"))
    + r(13.5, 26, 3, 14, "l8") + r(2, 2, 26, 26, "l2", 5) + tx(15, 24, "P", 24, "tw"),
  7: () => bx(8, G, 44, 24, 34, "wb", "so", { aw: "so", door: 18, win: [1, 3, 8, 8], wt: 5 })
    + p([[30, 13], [3, 5], [3, 43], [30, 50], [57, 43], [57, 5]], "l1") + p([[30, 10], [6, 3], [6, 39], [30, 46]], "l4") + p([[30, 10], [54, 3], [54, 39], [30, 46]], "l4") + p([[30, 10], [54, 3], [54, 39], [30, 46]], "sh")
    + [0, 1, 2, 3].map(k => p([[10, 10 + k * 7], [26, 14.5 + k * 7], [26, 17 + k * 7], [10, 12.5 + k * 7]], "wof") + p([[50, 10 + k * 7], [34, 14.5 + k * 7], [34, 17 + k * 7], [50, 12.5 + k * 7]], "wof")).join("") + r(29, 10, 2, 37, "ik"),
  // --- top row
  17: () => bx(5, G, 50, 26, 34, "wa", "sp", { rt: "hip", aw: "sp", door: 21, win: [1, 3, 9, 7], wt: 4 })
    + r(5.6, 22, 3.4, 24, "l8", 1.7) + r(2.4, 15, 9.8, 9, "l8", 3) + [2.4, 6.2, 10].map(x => r(x, 3, 2.2, 15, "l8", 1)).join("")
    + r(51.2, 22, 3.4, 24, "l8", 1.7) + p([[50.6, 26], [50.6, 7], [52.5, 3], [57, 10], [57, 26]], "l8")
    + c(30, 26, 17, "l4") + c(30, 26, 12, "l8") + c(30, 26, 10, "l4"),
  19: () => bx(8, G, 44, 22, 52, "wc", "sp", { win: [3, 4, 6, 7, 11], wt: 7, seed: 1 }) + r(22, 84, 16, 12, "door", 1) + p([[17, 80], [43, 80], [46, 85], [14, 85]], "sp")
    + r(11, 33, 3, 6, "l7") + r(46, 33, 3, 6, "l7") + r(12, 4, 36, 17, "l7", 3) + r(10, 19, 40, 8, "l4", 2) + r(15, 12, 13, 9, "l4", 3) + r(32, 12, 13, 9, "l4", 3) + r(15, 19, 30, 2, "sh") + r(10, 23, 40, 12, "sp", 2),
  20: s => (s ? r(0, 0, 96, 54, "se", 4) : "") + wave(4, 50, 5) + wave(78, 6, 6.5) + r(14, 44, 14, 26, "wf") + r(14, 44, 14, 3, "sh")
    + p([[4, 30], [82, 30], [93, 34], [85, 46], [8, 46]], "l4") + p([[5.5, 39], [89.5, 39], [85, 46], [8, 46]], "l5") + r(12, 20, 62, 10, "wt", 2)
    + [0, 1, 2, 3, 4, 5, 6, 7].map(k => r(15 + k * 7.2, 23, 4.6, 4.6, "win", 1)).join("") + r(20, 12, 40, 8, "wd", 2) + r(44, 2, 11, 12, "l1", 1) + r(44, 2, 11, 3.5, "dk", 1)
    + bx(44, G, 48, 18, 20, "wc", "rn", { win: [1, 4, 7, 8], wt: 7 }) + r(44, 76, 48, 4, "l5") + car(21, 86, -90, "a3", 1.2),
  21: () => bx(3, G, 54, 30, 30, "wc", "sp") + r(3, 66, 54, 6, "sp") + r(6, 75, 48, 15, "win", 1) + [0, 1, 2, 3, 4].map(k => r(13 + k * 8.4, 75, 1.4, 15, "wc")).join("") + r(24, 80, 12, 16, "door", 1)
    + r(7, 42, 46, 18, "we", 9) + r(29.3, 42, 1.4, 18, "hl2") + r(18, 42, 1.4, 18, "hl2") + r(40.6, 42, 1.4, 18, "hl2") + r(7, 50.3, 46, 1.4, "hl2")
    + ln("M12,22 v-3 a5,5 0 0 1 10,0 v3", "l8", 2.4) + r(8, 22, 18, 20, "l3", 2) + p([[17, 22], [26, 22], [26, 42], [18, 42]], "sh")
    + ln("M34,12 v-3 a6,6 0 0 1 12,0 v3", "l8", 2.6) + r(28, 12, 24, 30, "l6", 2) + p([[40, 12], [52, 12], [52, 42], [41, 42]], "sh"),
  22: () => turbine(48, 66, 40, 18, 2.2) + turbine(22, 96, 64, 26, .3) + turbine(72, 90, 66, 26, 1.4) + c(40, 90, 4, "tr") + c(88, 78, 3.5, "tr"),
  23: () => (SH.push(el(36, 66, 30, 8, "shd")), "") + r(12, 56, 3, 30, "tk") + r(45, 56, 3, 30, "tk") + [20, 26, 32, 38].map((x, k) => r(x, 62 - k % 2 * -2, 3, 9, ["l5", "l1", "l3", "l5"][k], 1)).join("")
    + r(8, 74, 44, 17, "wf", 2) + r(6, 72, 48, 4, "l7", 2) + [16, 30, 44].map(x => c(x, 95, 3.2, "l7")).join("")
    + r(29, 16, 2, 13, "l4") + p([[30, 26], [0, 60], [60, 60]], "l9") + p([[30, 26], [30, 60], [60, 60]], "sh") + p([[5.3, 54], [54.7, 54], [60, 60], [0, 60]], "sb")
    + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => p([[k * 6, 61], [k * 6 + 6, 61], [k * 6 + 3, 67]], "l9")).join("") + p([[16, 3], [44, 3], [30, 19]], "l4") + p([[19.500, 7], [40.500, 7], [30, 19]], "l5") + c(41, 5, 3.4, "l1"),
  // --- left column
  9: () => bx(8, S, 60, 24, 34, "wc", "so") + r(12, 66, 20, 20, "win", 1) + r(44, 66, 20, 20, "win", 1) + r(34, 72, 8, 18, "door", 1) + p([[6, 58], [70, 58], [72, 64], [4, 64]], "so")
    + dress(22, 69, .42, "l5") + dress(54, 69, .42, "l3") + dress(38, 10, 1.05),
  10: () => { let s = ""; for (const [x, y] of [[4, 6], [39, 6], [74, 6], [4, 37], [39, 37], [74, 37], [4, 68], [39, 68]]) { SH.push(r(x + 4, y + 7, 31, 18, "shd")); s += r(x + 3, y + 19, 2, 6, "l8") + r(x + 26, y + 19, 2, 6, "l8") + r(x, y, 31, 19, "pan", 1) + r(x + 9.8, y, 1, 19, "hl2") + r(x + 20.2, y, 1, 19, "hl2") + r(x, y + 9, 31, 1, "hl2") + p([[x, y], [x + 12, y], [x, y + 12]], "hl") + r(x, y + 17.5, 31, 2.5, "l8", 1) } return s + glow(20, 34, 22) + c(20, 34, 1.6, "bl") + glow(72, 34, 22) + c(72, 34, 1.6, "bl") },
  11: () => bx(6, S, 64, 26, 28, "wa", "so", { rt: "hip", aw: "so", door: 28, win: [1, 4, 9, 6], wt: 3 })
    + r(9, 41, 60, 7.5, "l4", 3.5) + pa("M11,43 V19 Q11,13 17,13 H25 Q28.500,13 29.500,17 Q33,27 45,30 Q58,32 64,36 Q68,39 68,43 Z", "l1")
    + pa("M52,31.500 Q61,33.500 65,37 Q68,39.500 68,43 H50 Q54,37 52,31.500 Z", "l4") + pa("M11,43 V19 Q11,13 17,13 H21 L19,43 Z", "sh") + r(13, 11, 13, 4.5, "l7", 2.2) + r(7.5, 17, 5, 9, "l4", 2)
    + ln("M30,21 l7,-4.500 M35,25.500 l7,-4.500 M40.500,29 l7,-4.500", "l4", 2.6) + ln("M24,40 l6,-9 M32,40 l5,-7", "l4", 3) + r(9, 45.3, 60, 1.4, "sh"),
  12: () => r(0, 2, 112, 64, "rd", 6) + r(0, 40, 86, 54, "rd", 6) + r(6, 70, 1.6, 22, "lnm") + r(60, 42, 1.6, 22, "lnm")
    + [9, 40, 71, 100].map(x => r(x, 20, 3, 14, "l8")).join("") + (SH.push(r(8, 8, 104, 22, "shd")), "") + r(4, 2, 104, 20, "rw", 2) + r(4, 2, 104, 6, "hl") + r(4, 18, 104, 4, "l5")
    + bus(56, 62, "l5") + bus(26, 91, "l3") + glow(56, 30, 40),
  13: () => r(0, 56, 76, 38, "rd", 4) + [15, 31, 47, 63].map(x => r(x, 58, 1.4, 14, "lnm")).join("") + bx(2, 54, 72, 24, 20, "wc", "sr") + r(2, 34, 72, 6, "sr") + r(6, 43, 48, 9, "win", 1) + r(58, 42, 10, 12, "door", 1) + r(52, 14, 12, 8, "wd", 1)
    + car(8, 66, -90, "a2", .95) + car(70, 66, -90, "a3", .95) + ln("M19,62 h7 l5,19 h21 l5,-15 h-28 M31,81 l-2,5 h24", "l4", 3.6) + ln("M19,62 h7", "l1", 4.4) + c(32, 90, 3.2, "l4") + c(50, 90, 3.2, "l4"),
  14: () => bx(4, S, 54, 26, 38, "wb", "sr") + [8, 21, 34, 47].map((x, k) => r(x, 57, 8, 10, ["l3", "l5", "l6", "l2"][k], 1)).join("") + r(17, 78, 9, 12, "door", 1) + r(31, 78, 9, 12, "door", 1)
    + glow(30, 74, 34) + r(0, 68, 62, 9, "l4", 2) + an("marq", 3.6, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => c(4.5 + k * 6.6, 72.5, 1.8, "bl")).join(""))
    + (SH.push(r(62, 30, 14, 62, "shd")), "") + r(58, 20, 14, 54, "sr", 3) + [0, 1, 2, 3, 4].map(k => c(65, 32 + k * 8.5, 2.4, "bl")).join("")
    + c(65, 14, 12, "l8") + c(65, 14, 2, "ik") + [0, 1, 2, 3, 4].map(k => c(65 + 6.6 * Math.cos(k * 1.2566 - 1.57), 14 + 6.6 * Math.sin(k * 1.2566 - 1.57), 2.7, "ik")).join(""),
  15: () => bx(6, S, 64, 26, 32, "we", "sr") + r(6, 58, 64, 5, "sr") + r(9, 66, 58, 7, "win", 1) + r(9, 77, 21, 10, "win", 1) + r(46, 77, 21, 10, "win", 1) + r(32, 76, 12, 14, "door", 1)
    + [0, 1, 2, 3].map(k => r(19.6 + k * 12.6, 63, 1.4, 12, "wc")).join("") + (SH.push(r(12, 34, 58, 8, "shd")), "")
    + r(12, 19.500, 52, 6, "l0", 2) + r(4, 5, 9, 35, "l0", 3) + r(14, 10, 7, 25, "l1", 3) + r(55, 10, 7, 25, "l1", 3) + r(63, 5, 9, 35, "l0", 3),
  // --- right column
  25: () => (SH.push(el(66, 90, 12, 4, "shd")), "") + bx(4, S, 44, 22, 28, "wf", "sb", { rt: "gable", door: 28 }) + r(9, 70, 14, 10, "win", 1) + el(44, 76, 3.6, 13, "l3") + r(43.300, 64, 1.400, 24, "l4")
    + el(62, 46, 11.5, 42, "l1") + pa("M62,4 C57,16 54,32 54,46 C54,60 57,76 62,88 Z", "hl2") + r(61, 5, 2, 82, "l4") + r(51.5, 60, 21, 5, "l4"),
  26: s => (s ? r(0, 0, 76, 96, "se", 6) : "") + wave(60, 8, 5.6) + wave(8, 88, 7) + r(0, 44, 72, 6, "wf") + r(0, 49, 72, 1.5, "sh") + [[24, 18, 26], [52, 18, 26], [24, 50, 26], [52, 50, 26]].map(q => r(q[0], q[1], 5, q[2], "wf")).join("")
    + at(8, 34, 1.5, an("bob", 4.6, boat(0, 0))) + at(36, 34, 1.5, an("bob", 5.8, boat(0, 0, "l1"))) + at(8, 76, 1.5, an("bob", 5.2, boat(0, 0, "l3"))) + at(36, 76, 1.5, an("bob", 6.4, boat(0, 0, "l2"))) + c(70, 47, 2.4, "dk") + glow(70, 47, 20) + c(70, 47, 1.4, "bl"),
  28: () => r(74, 0, 34, 96, "rd") + [4, 22, 76].map(y => r(90.2, y, 1.6, 12, "lnm")).join("") + [78, 84, 96, 102].map(x => r(x, 86, 2.6, 8, "lnm")).join("")
    + bx(34, 70, 16, 12, 44, "wd", "rn") + (SH.push(r(34, 20, 24, 12, "shd")), "") + r(30, 14, 24, 12, "win", 2) + r(29, 9, 26, 6, "rn", 2) + r(41.3, 1, 1.4, 9, "l8") + c(42, 2.5, 2.2, "l1") + `<g class="ct-nl"><circle class="ct-an-blink" cx="42" cy="2.5" r="10" fill="url(#ct-gr)"/></g>`
    + bx(28, 94, 42, 16, 14, "wc", "rn", { win: [1, 5, 5, 6], wt: 4 })
    + (SH.push(p([[96, 46], [118, 60], [118, 64], [96, 57], [74, 64], [74, 60]], "shd")), "")
    + p([[91, 34], [113, 49], [113, 54], [91, 46], [69, 54], [69, 49]], "l4") + p([[91, 58], [101, 66], [101, 69], [91, 66], [81, 69], [81, 66]], "l5") + el(91, 42, 5, 25, "l4") + pa("M91,17 A5,25 0 0 1 91,67 Z", "sh") + el(91, 23, 2.6, 3, "win"),
  29: () => bx(12, 56, 52, 24, 24, "wc", "sg", { rt: "hip", win: [1, 3, 8, 8], wt: 6, door: 22 }) + r(4, 60, 68, 34, "tr", 7) + r(7, 63, 62, 28, "g", 5) + r(34, 56, 8, 38, "pth")
    + el(20, 77, 11, 10, "g2") + el(56, 77, 11, 10, "g2") + [[14, 73, "l1"], [22, 71, "l3"], [26, 79, "l6"], [17, 82, "l3"], [20, 77, "l1"], [50, 73, "l6"], [58, 71, "l1"], [62, 79, "l3"], [53, 82, "l1"], [56, 77, "l6"]].map(q => c(q[0], q[1], 3, q[2])).join("") + tree(70, 44, 6),
  30: () => bx(18, 46, 46, 22, 20, "wc", "sg", { rt: "hip", win: [1, 3, 7, 7], wt: 6 }) + glow(38, 73, 40, "gb") + r(5, 54, 62, 38, "l4", 11) + r(9, 58, 54, 30, "pool", 8) + r(16, 65, 16, 1.8, "hl2", 1) + r(34, 77, 18, 1.8, "hl2", 1)
    + ln("M52,58 v-6 M58,58 v-6", "l8", 1.8) + lounger(69.500, 62, "sg") + lounger(69.500, 78, "sg"),
  31: s => (s ? r(58, 0, 18, 96, "se") : "") + wave(62, 20) + palm(12, 14) + bx(4, S, 40, 20, 22, "wd", "rw") + r(8, 73, 32, 11, "win", 1)
    + (SH.push(r(46, 68, 14, 8, "shd")), "") + bx(12, 66, 46, 20, 22, "wc", "sg") + r(16, 49, 38, 12, "win", 1) + r(34.300, 49, 1.400, 12, "wc") + r(44, 66, 16, 2, "l4") + at(66, 70, .9, boat(0, 0)),
  // --- corners (150 x 150, origin = the cell)
  0: () => (SH.push(r(54, 100, 96, 6, "shd")), "") + r(50, 72, 4, 32, "l8") + r(140, 72, 4, 32, "l8") + p([[52, 44], [52, 30], [66, 34.5], [52, 39]], "l1") + p([[142, 44], [142, 30], [128, 34.5], [142, 39]], "l3")
    + r(46, 44, 100, 34, "l5", 7) + r(49, 47, 94, 28, "hl", 5) + tx(96, 71, "START", 28, "tw")
    + [...Array(26)].map((_, n) => r(50.500 + (n % 13) * 7, 86 + (n > 12 ? 7 : 0), 7, 7, (n + (n > 12 ? 1 : 0)) % 2 ? "l4" : "dk")).join("")
    + c(70, 126, 14, "l3") + c(70, 126, 10, "hl2") + c(70, 126, 10, "sh") + tx(112, 135, "+25", 26, "lb"),
  8: () => p([[84, 50], [128, 10], [148, 30], [96, 74]], "rd") + c(58, 82, 40, "kb") + c(58, 82, 38, "rd") + c(58, 82, 16, "kb") + c(58, 82, 14, "g")
    + ["a1", "a4", "a3", "a2", "a6", "a5", "a1", "a4"].map((cl, k) => { const a = k * Math.PI / 4 + .2; return car(58 + 26.5 * Math.cos(a), 82 + 26.5 * Math.sin(a), a * 180 / Math.PI + 90, cl, .92) }).join("")
    + car(104, 40, -42, "a3", .92) + car(122, 24, -42, "a2", .92) + tree(53, 80, 7) + r(62, 72, 7, 18, "dk", 2) + glow(65.5, 76.5, 12, "gr") + c(65.5, 76.5, 2.4, "l1") + c(65.5, 81, 1.8, "ik") + c(65.5, 85.5, 1.8, "ik")
    + tx(8, 140, "TRAFFIC JAM", 22, "lb", ' textLength="134" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"'),
  16: () => tx(8, 27, "CITY PARK", 22, "lb", ' textLength="104" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"') + tree(14, 50, 9) + tree(102, 48, 9) + tree(13, 98, 9) + tree(103, 100, 9) + tree(58, 40, 6)
    + glow(58, 76, 44, "gb") + el(58, 76, 35, 23, "kb2") + el(58, 76, 32, 20, "pool") + [[42, 72], [52, 84], [68, 82], [74, 70], [60, 66], [48, 78]].map(q => c(q[0], q[1], 3, "l3")).join("") + c(58, 75, 5, "kb2") + c(58, 75, 3, "l4")
    + r(50, 104, 16, 4, "l7", 1),
  24: s => (s ? "" : "") + p([[2, 128], [22, 148], [92, 80], [72, 60]], "rd") + rot(-44, 47, 104, r(22, 103, 50, 1.800, "lnm"))
    + p([[66, 62], [70, 58], [96, 82], [92, 86]], "l4") + p([[66, 62], [70, 58], [76, 63.5], [72, 67.5]], "l1") + p([[79, 74], [83, 70], [89, 75.5], [85, 79.5]], "l1")
    + car(46, 104, -44, "a3", 1.15) + palm(18, 60) + r(116.5, 104, 3, 20, "l8") + c(118, 92, 16, "l4") + c(118, 92, 13.5, "l2") + ln("M112,100 V89 a6,6 0 0 1 12,0 V96 M119.500,92 l4.500,5 l4.500,-5", "l4", 3.4)
    + tx(58, 28, "WRONG", 22, "lb", ' textLength="84" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"') + tx(100, 51, "TURN", 22, "lb"),
}
D[2] = D[18] = () => at(0, 19, 1.2, kiosk())
D[27] = () => at(0, 0, 1.05, kiosk())

/* ---------- where things sit ---------- */
const isSt = i => !!SPACES[i][2]
function slot(i) {
  const q = cell(i), st = isSt(i)
  if (q.edge === "top") return { lm: [q.x + 2, 6], w: st ? 60 : 96, h: 102, lot: [q.x + 64, 36], plate: [q.x + 3, 110], flag: [q.x + 49, 133], band: [q.x + 3, 128, 94, 6], tok: [q.x + 50, 177], d: [17, 0] }
  if (q.edge === "bottom") return { lm: [q.x + 2, 892], w: st ? 60 : 96, h: 102, lot: [q.x + 64, 922], plate: [q.x + 3, 866], flag: [q.x + 49, 890], band: [q.x + 3, 866, 94, 6], tok: [q.x + 50, 863], d: [17, 0] }
  if (q.edge === "left") return { lm: [4, q.y + 2], w: st ? 76 : 112, h: 96, lot: [82, q.y + 2], plate: [93, q.y + 73], flag: [119, q.y + 32], band: [128, q.y + 3, 6, 94], tok: [157, q.y + 72], d: [10, 19] }
  if (q.edge === "right") {
    if (i === 27) return { lm: [886, q.y + 27], w: 84, h: 72, tok: [843, q.y + 72], d: [10, 19] }
    return { lm: [st ? 920 : 884, q.y + 2], w: st ? 76 : 112, h: 96, lot: [884, q.y + 2], plate: [866, q.y + 73], flag: [868, q.y + 32], band: [866, q.y + 3, 6, 94], tok: [843, q.y + 72], d: [10, 19] }
  }
  return { lm: [q.x, q.y], w: 150, h: 150, tok: [[843, 863], [157, 863], [157, 177], [843, 177]][i / 8], d: [14, 0] }
}
const TC = { y: "ty", o: "to", r: "tr_", p: "tp", b: "tb", g: "tg" }

/* ---------- the middle: a river city in six districts ---------- */
const RIV = [[548, 648], [590, 662], [632, 674], [674, 668], [704, 640], [720, 590], [730, 530], [738, 470], [762, 412], [796, 378], [840, 364], [900, 364], [1004, 364]]
const smooth = pts => { let d = "M" + pts[0]; for (let i = 1; i < pts.length - 1; i++) d += ` Q${pts[i]} ${(pts[i][0] + pts[i + 1][0]) / 2},${(pts[i][1] + pts[i + 1][1]) / 2}`; return d + " L" + pts[pts.length - 1] }
const RS = []; { let a = RIV[0]; for (let i = 1; i < RIV.length - 3; i++) { const q = RIV[i], b = [(q[0] + RIV[i + 1][0]) / 2, (q[1] + RIV[i + 1][1]) / 2]; for (let t = 0; t < 1; t += .125) { const u = 1 - t; RS.push([u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]]) } a = b } }
const dRiver = (x, y) => { let m = 1e9; for (const q of RS) m = Math.min(m, Math.hypot(q[0] - x, q[1] - y)); return m }
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
// where a developed street builds in its own district: [left, ground line]. Empty plots until then.
const SITES = { y: [[462, 713], [632, 736], [494, 792]], o: [[238, 736], [372, 736], [284, 792]], r: [[231, 662], [307, 662], [368, 662]], p: [[281, 330], [414, 330], [562, 330]], b: [[646, 294], [738, 294], [700, 330]], g: [[764, 638], [742, 758], [740, 706]] }
const GROW = { r: [16, 40, 64], p: [14, 28, 44], o: [12, 20, 28], y: [11, 18, 27], g: [11, 17, 25], b: [10, 16, 24] }
// District names: the two southern ones along the bottom; the others stand up the left and right
// edges (a = angle), where the panel leaves them in view.
const LABELS = [["o", 300, 810, "SHOPPING ST"], ["y", 560, 810, "OLD TOWN"],
  ["p", 212, 318, "CITY CENTRE", -90], ["r", 212, 590, "DOWNTOWN", -90], ["b", 788, 318, "BEACHFRONT", 90], ["g", 788, 640, "VILLA HILL", 90]]
// Batched drawing: within one band, everything of a kind shares a single <path>. z orders the kinds.
let QB = {}, MSH = "", MR = Math.random
const qa = (z, at, d) => { const k = z + at; QB[k] = (QB[k] || "") + d }
const qflush = () => { const s = Object.keys(QB).sort().map(k => `<path ${k.slice(1)} d="${QB[k]}"/>`).join(""); QB = {}; return s }
const qr = (z, cl, x, y, w, h) => qa(z, `class="ct-${cl}"`, `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`)
const qp = (z, cl, pts) => qa(z, `class="ct-${cl}"`, "M" + pts.map(q => f(q[0]) + "," + f(q[1])).join("L") + "z")
const qd = (z, cl, sw, x, y) => qa(z, `class="ct-k ct-k-${cl}" stroke-width="${sw}"`, `M${f(x)},${f(y)}h0`)
const ql = (z, cl, sw, d) => qa(z, `class="ct-k ct-k-${cl}" stroke-width="${sw}"`, d)
const qw = (z, cl, sw, x, y, len) => qa(z, `class="ct-${cl}" stroke-width="${sw}"`, `M${f(x)},${f(y)}h${f(len)}`)
const mshadow = (x, g, w, d, h) => { const sx = h * .3, sy = h * .2; MSH += "M" + [[x + w, g - d], [x + w + sx, g - d + sy], [x + w + sx, g + sy], [x + sx, g + sy], [x, g]].map(q => f(q[0]) + "," + f(q[1])).join("L") + "z" }
// a building in the middle: wall, rows of windows (dashed strokes), roof. o.rt: g = ridge east-west, n = ridge north-south, h = hip, else flat
function mbx(x, g, w, d, h, rc, o = {}) {
  const wt = g - h, zb = o.zb || 0, Z = n => String(zb + n), top = wt - d, sm = o.sm, pit = sm ? 7 : 9, on = sm ? 3 : 4, rh = sm ? 6.5 : 8
  if (!o.ns) mshadow(x, g, w, d, h)
  qr(Z(1), o.wl || "mw", x, wt, w, h)
  const rows = o.rows ?? 9, n = Math.floor((w - 4 - on) / pit) + 1, len = (n - 1) * pit + on, x0 = x + (w - len) / 2
  if (n > 0) for (let i = 0; i < rows; i++) {
    const y = wt + (sm ? 3.6 : 5.5) + i * rh; if (y > g - (o.aw ? 11 : 2.5)) break
    qw(Z(2), sm ? "nc" : "na", sm ? 3 : 4.4, x0, y, len)
    const q = MR(); if (q < .72) qw(Z(2), (sm ? "nd" : "nb") + (q < .36 ? 1 : 2), sm ? 3 : 4.4, x0, y, len)
  }
  if (o.aw) { qr(Z(2), "mlit", x + 2, g - 6, w - 4, 5); qr(Z(2), o.aw, x + .5, g - 9.5, w - 1, 3.5) }
  const e = o.e ?? 0, X = x - e, W = w + 2 * e, Y = top - e, D = d + e
  qr(Z(3), rc, X, Y, W, D)
  if (o.rt === "g") { qr(Z(4), "hl", X, Y, W, D / 2); qr(Z(4), "sh", X, Y + D / 2, W, D / 2) }
  else if (o.rt === "n") { qr(Z(4), "hl", X, Y, W / 2, D); qr(Z(4), "sh", X + W / 2, Y, W / 2, D) }
  else if (o.rt === "h") {
    const m = Math.min(W, D) / 2; qp(Z(4), "hl2", [[X, Y], [X + m, Y + m], [X + m, Y + D - m], [X, Y + D]]); qp(Z(4), "hl", [[X, Y], [X + W, Y], [X + W - m, Y + m], [X + m, Y + m]])
    qp(Z(4), "sh2", [[X + W, Y], [X + W, Y + D], [X + W - m, Y + D - m], [X + W - m, Y + m]]); qp(Z(4), "sh", [[X, Y + D], [X + m, Y + D - m], [X + W - m, Y + D - m], [X + W, Y + D]])
  } else qr(Z(4), "hl", X + 1.5, Y + 1.5, W - 3, D - 3)
}
// a perimeter block round a green courtyard (footprint w x D)
function pblock(x, g, w, D, h, rc, wing = 13, wl = "mw") {
  const top = g - D - h, ix = x + wing, iy = top + wing, iw = w - 2 * wing, ih = D - 2 * wing
  mshadow(x, g, w, D, h); qr("1", wl, x, g - h, w, h)
  const n = Math.floor((w - 8) / 9) + 1, len = (n - 1) * 9 + 4
  for (let i = 0; i * 8 + 8 < h; i++) { const y = g - h + 5.5 + i * 8; qw("2", "na", 4.4, x + (w - len) / 2, y, len); qw("2", "nb" + (1 + (i + n) % 2), 4.4, x + (w - len) / 2, y, len) }
  qr("3", rc, x, top, w, D); qr("4", "hl", x + 1.5, top + 1.5, w - 3, D - 3)
  qr("5", wl, ix, iy, iw, Math.min(h, ih)); qr("6", "sh", ix, iy, iw, Math.min(h, ih)); qw("6", "na", 4.4, ix + 3, iy + 5.5, iw - 6)
  if (ih > h) { qr("5", "mpk", ix, iy + h, iw, ih - h); qd("7", "mt1", 9, ix + iw * .3, iy + h + (ih - h) * .55); qd("8", "mt2", 5, ix + iw * .3 - 1.2, iy + h + (ih - h) * .55 - 1.3); if (iw > 40) { qd("7", "mt1", 8, ix + iw * .72, iy + h + (ih - h) * .45); qd("8", "mt2", 4.5, ix + iw * .72 - 1.1, iy + h + (ih - h) * .45 - 1.2) } }
}
// A house or shop of the two southern districts, drawn big enough to read on a phone.
// o.t "f" = gable to the street, else eaves to the street; o.aw = awning colour (a shop); o.d = roof depth; o.k varies the windows.
function hs(x, g, w, h, rc, o = {}) {
  const wl = o.wl || "mw", wt = g - h, cx = x + w / 2, k = o.k || 0, e = 1.5
  const win = (y, wh, skip = -1) => { const n = Math.max(2, Math.round((w - 8) / 10)), gx = (w - n * 4.6) / (n + 1); for (let j = 0; j < n; j++) if (j !== skip) qr("2", (j + k) % 3 ? "mwin" : "mwo", x + gx + j * (4.6 + gx), y, 4.6, wh) }
  if (o.t === "f") {
    const pk = o.pk ?? Math.round(w * .28), d = o.d ?? 8, sl = e * pk / (w / 2)
    mshadow(x, g, w, d, h + pk * .5)
    qp("1", wl, [[x, g], [x + w, g], [x + w, wt], [cx, wt - pk], [x, wt]])
    qr("2", k % 2 ? "mwo" : "mwin", cx - 2.2, wt - pk * .5, 4.4, 4.4)
    const L = [[x - e, wt + sl], [cx, wt - pk], [cx, wt - pk - d], [x - e, wt - d + sl]], Rr = [[x + w + e, wt + sl], [cx, wt - pk], [cx, wt - pk - d], [x + w + e, wt - d + sl]]
    qp("3", rc, L); qp("3", rc, Rr); qp("4", "hl", L); qp("4", "sh2", Rr); qr("5", "hl2", cx - .8, wt - pk - d, 1.6, d)
  } else {
    const d = o.d ?? 13, X = x - e, W = w + 2 * e, Y = wt - d, D = d + e
    mshadow(x, g, w, d, h)
    qr("1", wl, x, wt, w, h)
    qr("3", rc, X, Y, W, D); qr("4", "hl", X, Y, W, D / 2); qr("4", "sh", X, Y + D / 2, W, D / 2); qr("5", "hl2", X, Y + D / 2 - .8, W, 1.6); qr("5", "sh2", X + W - 1.3, Y, 1.3, D)
  }
  if (o.aw) {
    win(g - 19.5, 5)
    qr("2", "mlit", x + 3, g - 7.5, w - 6, 6); qr("3", "door", x + (k % 2 ? w - 10.5 : 5.5), g - 7.5, 5, 7.5)
    qp("3", o.aw, [[x + 1.5, g - 13.5], [x + w - 1.5, g - 13.5], [x + w + 1, g - 7.5], [x - 1, g - 7.5]])
    const m = Math.max(2, Math.round(w / 13)), bw = w / (2 * m + 1)
    for (let j = 0; j < m; j++) { const a = x + (2 * j + 1) * bw; qp("4", "mwh", [[a + .6, g - 13.5], [a + bw - .6, g - 13.5], [a + bw, g - 7.5], [a, g - 7.5]]) }
    qr("5", "sh", x + 1, g - 7.5, w - 2, 1.2)
  } else {
    const di = k % 2 ? 0 : Math.max(2, Math.round((w - 8) / 10)) - 1
    win(g - 9.5, 5, di)
    const n = Math.max(2, Math.round((w - 8) / 10)), gx = (w - n * 4.6) / (n + 1)
    qr("3", "door", x + gx + di * (4.6 + gx) - .2, g - 8.5, 5, 8.5)
    if (h >= 21) win(wt + 3.5, 5)
  }
}
function middle() {
  const R = MR = rng(11); QB = {}; MSH = ""
  const T = [], PL = [], tree = (x, y, k = 1) => T.push([x, y, k]), palm = (x, y) => PL.push([x, y])
  let s = "", b = "", x2 = ""
  const terr = (x, g, ws, d, h, roofs, o = {}) => ws.forEach((w, i) => { if (w < 0) { x -= w; return } mbx(x, g, w, d + Math.round((R() - .5) * 2), h + Math.round((R() - .5) * (o.jh ?? 4)), roofs[Math.floor(R() * roofs.length)], { ...o, aw: o.aws ? o.aws[i % o.aws.length] : o.aw }); x += w })
  // ---- ground: sand, the hill, the park ----
  s += r(184, 184, 632, 632, "mgd", 8) + r(606, 186, 208, 148, "msd")
    + pa("M814,392H790Q764,420 754,470Q746,530 738,592Q728,650 700,690L694,704V814H814Z", "mgr") + pa("M814,436Q788,470 786,540Q784,610 776,656Q762,700 776,814H814Z", "mgr2")
    + r(406, 590, 188, 100, "mpk", 12) + ln(smooth(RIV.slice(0, 10)), "mpk", 46)
  // ---- streets, squares, promenades ----
  s += r(186, 670, 260, 26, "pth") + r(186, 736, 250, 27, "pth") + r(446, 692, 248, 103, "pth", 5) + r(448, 262, 104, 74, "pth") + r(606, 296, 208, 12, "pth")
    + ln("M186,340H814M400,186V672M600,186V814M186,484H716", "ms", 12) + ln("M500,346V584", "ms", 20) + ln("M441,694V814", "ms", 10)
    + ln("M756,484Q762,540 750,592Q742,650 722,690Q712,718 750,718H814", "ms", 8) + ln("M500,354V578", "mpk", 5) + ln("M606,592H700", "pth", 4)
  // ---- lake and river (a sandy bank line round the water) ----
  s += ln(smooth(RIV), "msd", 29) + el(500, 640, 66.5, 38.5, "msd") + ln(smooth(RIV), "se", 24) + el(500, 640, 64, 36, "se") + el(486, 632, 40, 15, "se2")
    + `<circle cx="470" cy="630" r="6" fill="#eef2ff" opacity=".8" class="ct-nl"/>` + `<ellipse cx="500" cy="640" rx="73" ry="45" class="ct-k ct-k-pth" stroke-width="3"/>`
    + c(500, 596, 18, "pth") + r(496, 600, 8, 24, "pth") + c(500, 626, 7.5, "pth") + c(500, 626, 3.5, "se2")
  // ---- bridges: pale decks and parapets so they read against the water ----
  s += r(592, 644, 16, 46, "pth") + r(589.5, 644, 3, 46, "mwh") + r(607.5, 644, 3, 46, "mwh") + r(610.5, 652, 4, 30, "sh")
    + r(712, 477, 50, 14, "pth") + r(712, 474.5, 50, 3, "mwh") + r(712, 491, 50, 6.5, "kb2") + [727, 737.5, 748].map(x => pa(`M${x - 4},497.5a4,4.500 0 0 1 8,0z`, "rn")).join("") + r(714, 497.5, 50, 4, "sh")
    + r(698, 589, 44, 6, "mwh") + r(698, 595, 44, 2.5, "kb2") + r(700, 597.5, 44, 3.5, "sh")
  // ---- plots waiting for the districts to grow ----
  for (const k in SITES) for (const [x, g] of SITES[k]) s += r(x - 1, g - 13, 26, 13, "mpk", 2) + ln(`M${x},${g - .5}h24`, "kb2", 1.6)

  // ---- City Centre: the town hall heads the avenue, civic blocks stand round its square ----
  mbx(456, 258, 88, 20, 20, "mp", { rows: 0 }); qw("2", "na", 12, 462, 249, 76); qr("2", "mp", 456, 238, 88, 3)
  mbx(410, 262, 34, 22, 20, "mn"); mbx(556, 262, 36, 22, 22, "mp", { wl: "mgl" })
  b += qflush() + c(500, 227, 10, "mn") + c(497.5, 224.5, 6, "hl2") + r(499.3, 205, 1.4, 14, "l8") + p([[500.7, 205], [510, 208], [500.7, 211]], "mp")
  pblock(192, 330, 86, 84, 22, "mp", 16); pblock(308, 330, 84, 84, 24, "mn", 16, "mgl")
  for (const [x, y] of [[198, 228], [250, 228], [314, 226], [368, 290]]) { qr("5", "mwh", x, y, 7, 4); qr("5", "mwh", x + 10, y, 7, 4) }
  // ---- Beachfront: low white cafes on a boardwalk, parasols on the sand, a lagoon ----
  mbx(612, 294, 30, 13, 10, "mwh", { wl: "mwh", aw: "mb", sm: 1 }); mbx(676, 294, 26, 13, 11, "mb", { wl: "mwh", aw: "mwh", sm: 1 }); mbx(702, 294, 22, 12, 9, "mwh", { wl: "mwh", aw: "mb", sm: 1 }); mbx(768, 294, 36, 13, 10, "mwh", { wl: "mwh", aw: "mb", sm: 1 })
  mbx(624, 330, 18, 10, 8, "mb", { wl: "mwh", rows: 0 }); mbx(768, 330, 20, 10, 8, "mwh", { wl: "mwh", rows: 0 })
  b += qflush()
  s += pa("M816,224Q772,218 744,232Q720,246 738,262Q770,276 816,270Z", "se mlg") + wave(770, 240) + wave(752, 254)
  for (let i = 0; i < 12; i++) { const x = 620 + (i % 6) * 17 + (i > 5 ? 8 : 0), y = i > 5 ? 258 : 236; qd("0", "shd", 11, x + 2.5, y + 2.5); qd("1", i % 2 ? "mb" : "mwh", 11, x, y); qd("2", i % 2 ? "mwh" : "mb", 3, x, y); qr("0", "mwh", x + 6.5, y - 1, 3, 8) }
  for (const x of [614, 664, 730, 760, 808]) palm(x, 316); palm(652, 288); palm(732, 286); palm(700, 232); palm(806, 290)

  // ---- the neighbourhood between: blocks round courtyards ----
  mbx(192, 408, 58, 24, 26, "mr"); mbx(258, 408, 64, 24, 30, "mn", { wl: "mgl" }); mbx(330, 408, 62, 24, 24, "mr")
  pblock(412, 408, 74, 42, 14, "mn2", 12); pblock(610, 408, 104, 42, 14, "mn", 12)
  s += r(514, 352, 76, 56, "mpk", 5); mbx(538, 384, 28, 12, 9, "mn2", { rt: "h", rows: 1 }); tree(522, 362, 2); tree(580, 364); tree(524, 398); tree(578, 398, 2)
  b += qflush()
  mbx(192, 472, 44, 22, 34, "mn", { wl: "mgl2" }); mbx(244, 472, 56, 22, 40, "mr", { wl: "mgl" }); mbx(308, 472, 42, 22, 36, "mn"); mbx(358, 472, 34, 22, 44, "mr", { wl: "mgl2" })
  pblock(412, 474, 74, 46, 14, "mn", 12); pblock(514, 474, 76, 46, 14, "mn2", 12); pblock(610, 474, 98, 46, 14, "mn2", 12)
  b += qflush()
  // ---- Downtown: three rows of towers, the tallest behind ----
  const twr = (x, g, w, d, h, k) => {
    const wl = ["mgl", "mgl2", "mw"][k % 3], cx = x + w / 2
    mbx(x, g, w, d, h, k % 2 ? "mr" : "mn", { wl }); qr("2", "mr", x, g - h, w, 3)
    if (k % 3 === 0) qr("5", "mgl2", cx - 6, g - h - d + 4, 12, d - 8)
    else if (k % 3 === 1) mbx(x + 5, g - h - 4, w - 10, d - 8, 13, "mr", { zb: 4, wl, ns: 1, rows: 1 })
    else { ql("9", "l8", 1.4, `M${f(cx)},${f(g - h - d / 2)}v-13`); qd("9", "l1", 3.2, cx, g - h - d / 2 - 13) }
  }
  twr(192, 552, 30, 18, 58, 0); twr(228, 552, 34, 20, 74, 1); twr(270, 552, 28, 18, 62, 2); twr(304, 552, 36, 20, 78, 3); twr(348, 552, 42, 20, 60, 4)
  pblock(610, 566, 84, 62, 14, "mn", 13)
  b += qflush()
  twr(198, 606, 36, 20, 90, 5); twr(242, 606, 30, 18, 74, 6); twr(282, 606, 38, 20, 98, 7); twr(328, 606, 28, 18, 80, 8); twr(360, 606, 32, 20, 88, 9)
  pblock(412, 584, 74, 74, 16, "mn2", 14); pblock(514, 584, 76, 74, 16, "mn", 14)
  b += qflush()
  twr(192, 662, 34, 20, 54, 10); twr(260, 662, 42, 20, 70, 11); twr(336, 662, 28, 18, 50, 12)
  terr(610, 636, [18, 16, 20, 16], 12, 11, ["mn2", "mn", "mtc"], { rt: "g", sm: 1, jh: 3 })
  b += qflush()

  // ---- Shopping Street: a few big shops with awnings on a pedestrian street, houses behind it ----
  hs(192, 736, 44, 22, "mo", { aw: "mr", d: 15, k: 0 }); hs(266, 736, 34, 19, "mtc", { t: "f", aw: "mb", wl: "mwh", k: 1 })
  hs(300, 737, 38, 24, "my", { aw: "mg", wl: "mw2", d: 13, k: 2 }); hs(338, 736, 32, 18, "mn2", { t: "f", aw: "mo", k: 3 }); hs(400, 736, 32, 22, "mo", { aw: "my", wl: "mwh", d: 15, k: 4 })
  // ---- Old Town: three crooked rows of terracotta houses round the church and its square ----
  hs(490, 722, 30, 12, "mtc", { t: "f", wl: "mw2", k: 1 }); hs(610, 721, 28, 14, "mtc2", { k: 2 }); hs(638, 723, 26, 12, "my", { t: "f", wl: "mwh", k: 0 }); hs(664, 721, 26, 15, "mtc", { wl: "mw2", k: 4 })
  b += qflush()
  hs(450, 756, 34, 14, "mtc2", { k: 0 }); hs(484, 758, 34, 13, "mtc", { t: "f", wl: "mwh", pk: 8, k: 2 }); hs(610, 757, 19, 15, "my", { t: "f", wl: "mw2", k: 1 }); hs(660, 756, 30, 14, "mtc", { k: 3 })
  hs(543, 737, 42, 16, "mtc", { wl: "mw2", d: 14, k: 1 }); mbx(526, 736, 17, 13, 48, "mw2", { wl: "mw2", rows: 0 })
  b += qflush() + p([[526, 675], [526, 688], [534.5, 657]], "mtc") + p([[543, 675], [543, 688], [534.5, 657]], "mtc2") + p([[526, 688], [543, 688], [534.5, 657]], "mtc2") + p([[534.5, 688], [543, 688], [534.5, 657]], "sh")
    + c(534.5, 698, 6.4, "mtc2") + glow(534.5, 698, 18) + c(534.5, 698, 5.2, "wt") + ln("M534.5,694.5v3.5h2.8", "l7", 1.2) + r(532, 710, 5, 8, "mwin", 2.5)
  hs(192, 792, 32, 11, "mtc", { t: "f", wl: "mw2", k: 2 }); hs(224, 792, 30, 14, "mn2", { k: 0 }); hs(254, 792, 28, 11, "mo", { t: "f", wl: "mwh", k: 1 })
  hs(312, 792, 34, 14, "mo", { wl: "mw2", k: 3 }); hs(346, 792, 30, 11, "mtc", { t: "f", k: 0 }); hs(376, 792, 28, 14, "my", { wl: "mwh", k: 2 }); hs(404, 792, 28, 11, "mn2", { t: "f", wl: "mw2", k: 4 })
  hs(450, 792, 40, 14, "mtc", { wl: "mw2", k: 1 }); hs(610, 793, 26, 11, "mtc2", { t: "f", wl: "mwh", k: 3 }); hs(636, 791, 30, 14, "mtc", { k: 0 }); hs(666, 792, 24, 11, "my", { t: "f", wl: "mw2", k: 2 })
  b += qflush()
  // ---- Villa Hill: detached villas, each with its garden and pool ----
  const villa = (x, g, rc, px) => {
    s += r(x - 8, g - 30, 44, 50, "mpk", 6); mbx(x - 2, g, 30, 15, 11, rc, { wl: "mwh", rt: "h", sm: 1, rows: 1, e: 1 })
    x2 += r(x + px - 1.5, g + 3.5, 21, 12, "mwh", 4) + r(x + px, g + 5, 18, 9, "pool", 3)
    tree(x - 3, g - 20, 0); tree(x + 31, g - 4, 1); qd("0", "shd", 7, x + (px ? -1 : 28), g + 12); qd("1", "mwh", 7, x + (px ? -2.5 : 26.5), g + 10.5)
  }
  villa(776, 440, "mg", 0); villa(770, 528, "mtc", 8); villa(778, 600, "mg", 0); villa(780, 690, "mg", 6); villa(704, 756, "mg", 0); villa(777, 760, "mtc", 4)
  b += qflush()

  // ---- trees, palms, people, parasols ----
  for (let a = 0; a < 6.28; a += .33) { if (Math.abs(a - 4.71) < .55 || a < .5 || a > 5.95) continue; tree(500 + 84 * Math.cos(a) + R() * 4, 640 + 52 * Math.sin(a) + R() * 3, a * 7 % 3 | 0) }
  for (const [x, y, k] of [[416, 602, 2], [428, 614, 1], [414, 640, 1], [416, 662, 2], [584, 602, 2], [572, 612, 1], [586, 628, 1], [470, 598, 1], [530, 598, 1], [456, 606, 0], [544, 606, 0]]) tree(x, y, k)
  for (let n = 0; n < 60; n++) { const q = RS[Math.floor(R() * RS.length)], x = q[0] + (R() - .5) * 50, y = q[1] + (R() - .5) * 50, d = dRiver(x, y); if (d > 16 && d < 23 && !(x > 440 && x < 698 && y > 684) && Math.abs(y - 484) > 13 && Math.abs(x - 600) > 13 && Math.abs(y - 592) > 9 && x > 575 && Math.hypot(x - 750, y - 592) > 12) tree(x, y, n % 3 ? 0 : 1) }
  for (let y = 362; y < 580; y += 18) if (Math.abs(y - 484) > 12) tree(500, y, 0)
  for (const x of [202, 380, 428]) tree(x, 683, 1)
  for (const x of [250, 384]) tree(x, 753, 1)
  for (const [x, y, k] of [[530, 768, 1], [454, 712, 1], [640, 742, 1], [460, 274, 1], [540, 274, 1], [460, 324, 1], [540, 324, 1], [244, 652, 0], [320, 652, 0], [380, 652, 0], [198, 803, 0], [404, 803, 0], [424, 803, 0], [456, 803, 0], [648, 803, 0], [662, 803, 1], [212, 200, 0], [392, 200, 0], [426, 318, 1], [574, 318, 1], [287, 250, 1], [299, 268, 0], [746, 448, 0], [800, 486, 1], [796, 560, 0], [766, 572, 1], [802, 640, 1], [760, 668, 0], [716, 728, 0], [806, 730, 1], [764, 790, 0], [700, 790, 1], [808, 790, 0]]) tree(x, y, k)
  const SW = [7, 10, 13]
  for (const [x, y, k] of T) { const w = SW[k]; qd("0", "shd", w, x + w * .22, y + w * .2); qd("1", "mt1", w, x, y); qd("2", "mt2", f(w * .55), x - w * .13, y - w * .15) }
  for (const [x, y] of PL) { qd("0", "shd", 8, x + 5, y + 5); qr("0", "tk", x - 1, y, 2, 8); for (let k = 0; k < 6; k++) { const a = k * 1.047 - .3, ca = Math.cos(a), sa = Math.sin(a); qp(k % 2 ? "1" : "2", k % 2 ? "mt1" : "mt2", [[x - 2 * sa, y + 2 * ca], [x + 10 * ca, y + 10 * sa], [x + 2 * sa, y - 2 * ca]]) } }
  // street life: parasols and people on the pedestrian street, the square, the lake terrace
  for (const [x, y, cl] of [[486, 590, "mwh"], [514, 590, "mwh"], [640, 302, "mwh"], [690, 302, "mb"], [790, 302, "mwh"]]) { qd("0", "shd", 7, x + 1.6, y + 1.6); qd("1", cl, 7, x, y); qd("2", "mwh", 1.6, x, y) }
  // fewer, bigger parasols before the shops and on the church square
  for (const [x, y, cl, c2] of [[212, 750, "mr", "mwh"], [284, 751, "mwh", "mb"], [322, 751, "my", "mwh"], [416, 750, "mwh", "mo"], [574, 750, "mwh", "mtc"], [542, 780, "mo", "mwh"]]) { qd("0", "shd", 12, x + 2.6, y + 2.6); qd("1", cl, 12, x, y); qd("2", c2, 3.4, x, y) }
  for (const [x, y, cl] of [[232, 756, "a1"], [266, 745, "a2"], [302, 757, "a6"], [346, 746, "a1"], [366, 757, "a2"], [402, 757, "a6"], [540, 748, "a6"], [566, 770, "a1"], [580, 764, "a2"], [500, 610, "a2"], [494, 596, "a1"], [612, 592, "a6"], [720, 591, "a1"], [250, 684, "a2"], [336, 684, "a6"], [600, 668, "a1"], [660, 304, "a2"], [748, 303, "a1"], [484, 300, "a6"], [520, 288, "a2"]]) { qd("3", cl, 3.2, x, y) }
  b += qflush()
  s += `<path class="ct-shd" d="${MSH}"/>` + b + x2; MSH = ""
  // fountains, boats on the lake, a bandstand
  s += c(500, 302, 9, "kb2") + c(500, 302, 6.5, "pool") + c(500, 302, 2, "wt") + c(556, 757, 7, "kb2") + c(556, 757, 5, "pool") + c(556, 757, 1.6, "wt")
    + at(462, 648, .55, boat(0, 0)) + at(532, 656, .55, boat(0, 0, "l1")) + r(506, 624, 7, 3, "mwh", 1.5) + r(486, 660, 7, 3, "mwh", 1.5) + r(640, 670, 8, 3.2, "mwh", 1.6) + r(712, 560, 3.2, 8, "mwh", 1.6)
    + c(430, 672, 8, "mwh") + c(430, 672, 5, "mtc") + c(428.5, 670.5, 2.5, "hl2")
  // night: lamps along the streets, a ring of lights round the lake, fairy lights over the shops
  s += `<g class="ct-k ct-k-bl ct-nl" stroke-width="2.6"><path stroke-dasharray="0 31" d="M192,340H814M400,192V672M600,192V814M192,484H716M500,352V584M441,700V814M756,484Q762,540 750,592Q742,650 722,690Q712,718 750,718H814"/><ellipse cx="500" cy="640" rx="73" ry="45" stroke-dasharray="0 13"/><path stroke-width="2" stroke-dasharray="0 7" d="M192,739H434M192,760H434M524,741H588M612,300H810"/></g>`
    + glow(556, 757, 26) + glow(500, 600, 26) + [226, 314, 402].map(x => glow(x, 749, 32)).join("")
  for (const [k, x, y, t, a] of LABELS) { const l = tx(x, y, t, 20, "dn " + TC[k], ' letter-spacing="2.5"'); s += a ? rot(a, x, y, l) : l }
  return s
}

/* ---------- the board ---------- */
const ring = (a, b, ra, rb, cl) => `<path fill-rule="evenodd" class="ct-${cl}" d="M${a + ra},${a} H${1000 - a - ra} Q${1000 - a},${a} ${1000 - a},${a + ra} V${1000 - a - ra} Q${1000 - a},${1000 - a} ${1000 - a - ra},${1000 - a} H${a + ra} Q${a},${1000 - a} ${a},${1000 - a - ra} V${a + ra} Q${a},${a} ${a + ra},${a} Z M${b + rb},${b} H${1000 - b - rb} Q${1000 - b},${b} ${1000 - b},${b + rb} V${1000 - b - rb} Q${1000 - b},${1000 - b} ${1000 - b - rb},${1000 - b} H${b + rb} Q${b},${1000 - b} ${b},${1000 - b - rb} V${b + rb} Q${b},${b} ${b + rb},${b} Z"/>`
const DEFS = `<defs><radialGradient id="ct-gl"><stop offset="0" stop-color="#ffd98a" stop-opacity=".5"/><stop offset=".4" stop-color="#ffc766" stop-opacity=".18"/><stop offset="1" stop-color="#ffc766" stop-opacity="0"/></radialGradient><radialGradient id="ct-gb"><stop offset="0" stop-color="#38d6ff" stop-opacity=".45"/><stop offset="1" stop-color="#38d6ff" stop-opacity="0"/></radialGradient><radialGradient id="ct-gr"><stop offset="0" stop-color="#ff3b30" stop-opacity=".6"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient></defs>`
const SEA = "M444,-20 V52 L452,60 H548 L556,52 V14 H752 L756,26 H850 L900,34 L950,62 L990,130 L992,246 L920,250 V364 L974,382 L978,448 L996,456 V746 L976,752 V846 L992,872 L1020,880 V-20 Z"

export function cityMarkup() {
  SH = []
  let s = DEFS + r(0, 0, 1000, 1000, "pv")
  // sand, grass, sea
  s += r(752, 0, 250, 110, "sd", 8) + r(880, 0, 122, 250, "sd", 8) + r(0, 0, 112, 112, "g") + r(652, 4, 96, 106, "g", 8) + r(2, 652, 110, 96, "g", 8) + r(884, 552, 114, 296, "g", 8)
  s += pa(SEA, "foam") + pa(SEA, "se sek")
  s += draw(middle)
  // kerb, pavement, ring road
  s += ring(110, 186, 10, 8, "kb") + ring(112, 134, 10, 26, "sw") + ring(134, 180, 26, 8, "rd") + `<rect x="157" y="157" width="686" height="686" rx="17" class="ct-lane" stroke-dasharray="14 12"/>`
  s += [[179, 334, 8, 12], [813, 334, 8, 12], [179, 478, 8, 12], [394, 179, 12, 8], [594, 179, 12, 8], [594, 813, 12, 8], [436, 813, 10, 8], [813, 714, 8, 8]].map(q => r(...q, "ms")).join("")
    + r(817, 348, 52, 3, "kb2", 1.5) + r(817, 377, 52, 3, "kb2", 1.5)
  for (let i = 0; i < 32; i++) {
    const q = cell(i), o = slot(i), [name, price, st] = SPACES[i]
    let g = `<rect class="ct-hit" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}"/>`
    if (o.band && st) g += r(...o.band, "n" + st, 2.5)
    if (st) g += r(o.lot[0], o.lot[1] + 20, 34, 48, "lot", 6)
    g += at(o.lm[0], o.lm[1], 1, draw(() => D[i](false)))
    if (price) g += r(o.plate[0], o.plate[1], 41, 24, st ? "s" + st : "pn", 6) + tx(o.plate[0] + 20.5, o.plate[1] + 20, price, 24, st ? TC[st] : "tn")
    s += `<g class="mk-space" data-i="${i}" data-name="${name}">${g}</g>`
  }
  let top = ""
  for (let v = 150; v <= 850; v += 100) top += lamp(v, 124) + lamp(v, 876) + lamp(124, v) + lamp(876, v)
  // Traffic. At rest eight cars stand on the ring road; with motion on, four of them drive round it
  // (each along its own lane, see .ct-an-car in city.css) and the other four leave the road clear.
  const go = n => ` class="ct-an-car ct-an-c${n}"`, park = ` class="ct-an-park"`
  top += car(330, 146, 180, "a1", 1, true, go(1)) + car(612, 168, 0, "a4", 1, true, go(3)) + car(168, 610, -90, "a3", 1, true, go(4)) + car(146, 320, 90, "a5", 1, true, park) + car(832, 310, -90, "a6", 1, true, park) + car(854, 660, 90, "a2", 1, true, park) + car(420, 854, 0, "a4", 1, true, go(2)) + car(715, 832, 180, "a1", 1, true, park)
  return s + `<g class="ct-top">${top}</g>`
}

// one building on a district plot: a house, then a block of flats, then a tower (k = which plot)
function grown(x, g, st, L, k) {
  const h = GROW[st][L - 1] + (L === 3 ? k * 4 : 0), rf = "s" + st
  if (L === 1) return bx(x, g, 24, 11, h, "wc", rf, { rt: "gableEW", e: 1 }) + r(x + 3, g - h + 3, 7, 5, "win", 1) + r(x + 14, g - 8.5, 5, 8.5, "door", 1)
  let s = glow(x + 12, g - h * .6, 20 + h * .5) + bx(x, g, 24, 12, h, L === 3 ? "we" : "wc", rf, { e: 1, win: [Math.max(1, Math.floor((h - 5) / 8)), 3, 4.5, 4.5, 8], wt: L === 3 ? 8 : 4, seed: k + 1 })
  if (L === 3) s += r(x, g - h, 24, 4.5, rf) + r(x + 11.3, g - h - 21, 1.4, 10, "l8") + c(x + 12, g - h - 21, 2, "bl")
  return s
}
// level: 32 numbers, 0 = empty lot, 1 = a house, 2 = two houses, 3 = a hotel tower
export function developmentMarkup(level) {
  let s = ""; const G = []
  // the district answers: every house on the street adds a step on one of its three plots
  for (const st in STREETS) {
    const sum = STREETS[st].reduce((a, i) => a + (level[i] || 0), 0)
    SITES[st].forEach(([x, g], k) => { const L = Math.max(0, Math.min(3, Math.floor((sum + 2 - k) / 3))); if (L) G.push([g, x, st, L, k]) })
  }
  for (const [g, x, st, L, k] of G.sort((a, b) => a[0] - b[0])) s += draw(() => grown(x, g, st, L, k))
  for (let i = 0; i < 32; i++) {
    const L = level[i] | 0, st = SPACES[i][2]; if (!st) continue
    const o = slot(i); s += `<g class="ct-dev" data-i="${i}" transform="translate(${o.lot[0]},${o.lot[1]})">${draw(() => L ? LOTDRAW[L](st) : VACANT[i % 3](st))}</g>`
  }
  return `<g class="ct-devs">${s}</g>`
}

// side "r" = the white player, anything else = black (as in the game)
/** Where space i's parts sit: landmark, lot, price plate, owner mark, kerb band, pawn spot. */
export const plotOf = i => slot(i)

export function ownerMarkup(i, side) {
  const o = slot(i); if (!o.flag) return ""
  const [x, y] = o.flag
  return `<g class="ct-flag ${side === "r" ? "w" : "b"}" transform="translate(${x},${y})"><path class="pole" d="M0,0 V-31"/><path class="cloth" d="M1.500,-30 H23 L18.500,-22 L23,-14 H1.500 Z"/><circle class="dot" cx="9.500" cy="-22" r="3.400"/></g>`
}

const pawnMarkup = (side, scale = 1) => {
  const body = `<path d="M-19 -3Q-19 -11 0 -12Q19 -11 19 -3Q19 4 0 4Q-19 4-19 -3Z"/><path d="M-14 -8C-12 -22 -5 -30 -6.5 -38H6.5C5 -30 12 -22 14 -8Z"/><ellipse cx="0" cy="-38.5" rx="11.5" ry="3.8"/><circle cx="0" cy="-51" r="12.5"/>`
  return `<g class="mk-pawn ${side === "r" ? "w" : "b"}" transform="scale(${scale})"><ellipse class="shadow" cx="2" cy="2" rx="24" ry="7"/>` +
    `<g class="halo">${body}</g><g class="fill">${body}</g><path class="shine" d="M-6 -57a8 8 0 0 1 6 -3.5"/></g>`
}
// where a pawn stands on the road in front of space i (two on one space stand apart)
export function tokenPos(i, side, both = false) {
  const o = slot(i), k = both ? (side === "r" ? -1 : 1) : 0
  return {x: o.tok[0] + k * o.d[0], y: o.tok[1] + k * o.d[1]}
}
// a pawn standing on the road in front of space i; both = the other pawn is there too
export function tokenAt(i, side, both = false) {
  const o = slot(i), k = both ? (side === "r" ? -1 : 1) : 0
  return `<g class="mk-token" transform="translate(${o.tok[0] + k * o.d[0]},${o.tok[1] + k * o.d[1]})">${pawnMarkup(side, .58)}</g>`
}

// one landmark alone, for the panel and the cards
export function landmarkMarkup(i) {
  const o = slot(i)
  return `<svg class="ct-lm" viewBox="-3 -3 ${o.w + 6} ${o.h + 6}" xmlns="http://www.w3.org/2000/svg">${draw(() => D[i](true))}</svg>`
}
