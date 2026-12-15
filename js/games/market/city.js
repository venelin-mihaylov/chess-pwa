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
const f = n => { const s = String(Math.round(n * 10) / 10); return s[0] === "0" && s[1] ? s.slice(1) : s[0] === "-" && s[1] === "0" && s[2] ? "-" + s.slice(2) : s }
const K = c => c.split(" ").map(x => "ct-" + x).join(" ")
let SH = []
const r = (x, y, w, h, c, rx = 0, ex = "") => rx >= 1.5 ? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" class="${K(c)}"${ex}/>` : `<path class="${K(c)}" d="M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}z"${ex}/>`
// polygons are wound one way, so that neighbours of one class can share a path (see pack)
const p = (a, c, ex = "") => { let A = 0; a.forEach((q, i) => { const n = a[(i + 1) % a.length]; A += q[0] * n[1] - n[0] * q[1] }); if (A < 0) a = [...a].reverse(); return `<path class="${K(c)}" d="M${a.map(q => f(q[0]) + "," + f(q[1])).join("L")}z"${ex}/>` }
// neighbouring shapes of one class become one path: same picture, far fewer bytes
const pack = s => s.replace(/<path class="([^"]+)" d="([^"]+)"\/>(?:<path class="\1" d="[^"]+"\/>)+/g, (m, cl) => `<path class="${cl}" d="${m.match(/ d="[^"]+"/g).map(d => d.slice(4, -1)).join("")}"/>`)
const c = (x, y, R, cl, ex = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" class="${K(cl)}"${ex}/>`
const el = (x, y, rx, ry, cl, ex = "") => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" class="${K(cl)}"${ex}/>`
const pa = (d, cl, ex = "") => `<path d="${d}" class="${K(cl)}"${ex}/>`
const ln = (d, cl, w, ex = "") => `<path d="${d}" class="${K("k k-" + cl)}" stroke-width="${w}"${ex}/>`
const tx = (x, y, s, size, cl, ex = "") => `<text x="${f(x)}" y="${f(y)}" font-size="${size}" class="${K(cl)}"${ex}>${s}</text>`
const at = (x, y, s, body) => `<g transform="translate(${f(x)},${f(y)})${s !== 1 ? ` scale(${s})` : ""}">${body}</g>`
const rot = (a, x, y, body) => `<g transform="rotate(${a} ${f(x)} ${f(y)})">${body}</g>`
// a path string with its numbers rounded: P`M${x},${y}h4`
const P = (t, ...v) => t.reduce((a, s, i) => a + s + (i < v.length ? f(v[i]) : ""), "")
// fine lines: tile courses, planks, joints (a faint shade), and a light in any colour that only shows at night
const tl = (d, w = .7) => `<path d="${d}" class="ct-tl" stroke-width="${w}"/>`
const nl = (x, y, R, col = "#fff6c8") => `<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="${col}" class="ct-nl"/>`
// run a drawing, put its shadows underneath it
const draw = fn => { const keep = SH; SH = []; const b = fn(); const s = pack(SH.join("") + b); SH = keep; return s }
// Ambient motion: a group the stylesheet animates on the main board only (still elsewhere). t = its period.
const an = (kind, t, body, ex = "") => `<g class="ct-an-${kind}" style="--t:${t}s${ex}">${body}</g>`
const glow = (x, y, R, id = "gl") => `<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="url(#ct-${id})" class="ct-nl"/>`

/* ---------- the kit ---------- */
// Windows, given as [x, y, w, h, dark?]: the glass, a glint in its corner, glazing bars and a sill. One path per part.
function wins(list, o = {}) {
  let on = "", off = "", gl = "", mu = "", si = "", bal = ""
  for (const [x, y, w, h, dk] of list) {
    const q = P`M${x},${y}h${w}v${h}h${-w}z`; if (dk) off += q; else on += q
    if (w >= 6) gl += P`M${x},${y}h${w * .62}L${x},${y + h * .62}z`
    if (w >= 5) mu += P`M${x + w / 2},${y}v${h}`
    if (h >= 7) mu += P`M${x},${y + h * .44}h${w}`
    if (o.bal) bal += P`M${x - 1},${y + h + .7}h${w + 2}`
    else si += P`M${x - .8},${y + h + .5}h${w + 1.6}v1.1h${-w - 1.6}z`
  }
  return (on && pa(on, "win wr")) + (off && pa(off, "wof wr")) + (gl && pa(gl, "hl2")) + (mu && ln(mu, "mul", .8)) + (si && pa(si, "sh2")) + (bal && ln(bal, "rl", 1.3, ' style="stroke-linecap:butt"'))
}
// a shop pane with n glazing bars and a streak of sky in it
const glass = (x, y, w, h, n = 0) => r(x, y, w, h, "win", 1) + p([[x + w * .1, y], [x + w * .1 + 5, y], [x + w * .1 + 5 - h * .45, y + h], [x + w * .1 - h * .45, y + h]].map(q => [Math.max(x, q[0]), q[1]]), "hl2")
  + (n ? ln([...Array(n)].map((_, k) => P`M${x + (k + 1) * w / (n + 1)},${y}v${h}`).join(""), "mul", .9) : "")
// a front door: frame, a pane that is lit at night, a knob and a step
const door = (x, g, w = 9, h = 12) => r(x, g - h, w, h, "door", 1) + r(x + 1.6, g - h + 1.6, w - 3.2, h * .34, "win", .5) + c(x + w - 1.9, g - h * .38, .7, "l3") + r(x - 1.8, g - 1, w + 3.6, 1.2, "kb2", .5)
// A box building: x = left, g = ground line (bottom of the front wall), w wide, d deep (roof), h high (wall).
function bx(x, g, w, d, h, wall, roof, o = {}) {
  const e = o.e ?? 2, wt = g - h, y0 = g - d, sx = h * .3, sy = h * .2; let s = ""
  SH.push(p([[x + w, y0], [x + w + sx, y0 + sy], [x + w + sx, g + sy], [x + sx, g + sy], [x, g]], "shd"))
  s += r(x, wt, w, h, wall)
  // the wall: shade under the eaves, a lit left edge, a shaded right one, a plinth
  if (h > 12 && !o.flat) s += `<rect x="${f(x)}" y="${f(wt)}" width="${f(w)}" height="${f(Math.min(h, 15))}" fill="url(#ct-ao)"/>` + r(x + w - 1.6, wt, 1.6, h, "sh")
  s += r(x, g - 3, w, 3, "sh")
  if (o.win) {
    const [rows, cols, ww, wh, rh = wh + 5] = o.win, top = wt + (o.wt ?? 5), gx = (w - cols * ww) / (cols + 1), L = []
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) L.push([x + gx + j * (ww + gx), top + i * rh, ww, wh, (i * 7 + j * 3 + (o.seed || 0)) % 5 == 0])
    s += wins(L, o)
  }
  if (o.aw) {
    const ay = g - 17
    s += glass(x + 3, g - 10, w - 6, 8, Math.round(w / 16)) + r(x + 3, g - 2.2, w - 6, 2.2, "sh2")
    if (o.door != null) s += door(x + o.door, g)
    s += r(x + 1, ay + 7, w - 2, 2, "sh2") + p([[x - 1, ay], [x + w + 1, ay], [x + w + 3, ay + 7], [x - 3, ay + 7]], o.aw)
    for (let k = 0; k * 12 + 10 < w; k++) s += p([[x + k * 12 + 3, ay + 1], [x + k * 12 + 9, ay + 1], [x + k * 12 + 9.4, ay + 6], [x + k * 12 + 2.6, ay + 6]], "hl2")
    s += ln(P`M${x - 1.4},${ay + 7.2}h${w + 3}`, "n" + o.aw[1], 2.6, ' stroke-dasharray="0 3.6"') + r(x - 3, ay + 6.4, w + 6, .8, "sh") + glow(x + w / 2, g - 3, f(w * .46))
  } else if (o.door != null) s += door(x + o.door, g)
  const X = x - e, W = w + 2 * e, Y = wt - d - e, D = d + 2 * e
  switch (o.rt) {
    case "gable": s += r(X, Y, W, D, roof) + r(X, Y, W / 2, D, "hl") + r(X + W / 2, Y, W / 2, D, "sh") + r(X + W / 2 - 1, Y, 2, D, "hl2") + tl(P`M${X + W * .17},${Y}v${D}M${X + W * .34},${Y}v${D}M${X + W * .66},${Y}v${D}M${X + W * .83},${Y}v${D}`) + r(X, Y + D - 1.6, W, 1.6, "sh"); break
    case "gableEW": s += r(X, Y, W, D, roof) + r(X, Y, W, D / 2, "hl") + r(X, Y + D / 2, W, D / 2, "sh") + r(X, Y + D / 2 - 1, W, 2, "hl2") + tl(P`M${X},${Y + D * .25}h${W}M${X},${Y + D * .75}h${W}`) + r(X, Y + D - 1.4, W, 1.4, "sh"); break
    case "hip": {
      const m = Math.min(W, D) / 2; s += r(X, Y, W, D, roof) + p([[X, Y], [X + m, Y + m], [X + m, Y + D - m], [X, Y + D]], "hl2") + p([[X, Y], [X + W, Y], [X + W - m, Y + m], [X + m, Y + m]], "hl")
        + p([[X + W, Y], [X + W, Y + D], [X + W - m, Y + D - m], [X + W - m, Y + m]], "sh2") + p([[X, Y + D], [X + m, Y + D - m], [X + W - m, Y + D - m], [X + W, Y + D]], "sh")
        + tl(P`M${X + m * .5},${Y + m * .5}h${W - m}v${D - m}h${m - W}z`) + r(X, Y + D - 1.4, W, 1.4, "sh"); break
    }
    default: s += r(X, Y, W, D, roof) + r(X + 3, Y + 3, W - 6, D - 6, "hl") + (D > 13 ? r(X + 3, Y + 3, W - 6, 1.3, "sh") + r(X + 3, Y + 4.3, 1.3, D - 7.3, "sh") : "") + r(X, Y + D - 2, W, 2, "sh")
  }
  return s
}
function tree_(x, y, R) {
  SH.push(el(x + R * .45, y + R * .4, R, R * .8, "shd"))
  return c(x, y, R, "tr") + c(x - R * .25, y - R * .28, R * .58, "tr2") + c(x - R * .42, y - R * .46, R * .2, "hl2")
}
function palm(x, y) {
  SH.push(el(x + 7, y + 6, 9, 5, "shd")); let s = r(x - 1.3, y, 2.6, 10, "tk", 1) + tl(P`M${x - 1.3},${y + 4}h2.6M${x - 1.3},${y + 6.5}h2.6`)
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 - .3, ca = Math.cos(a), sa = Math.sin(a); s += p([[x, y], [x + 6 * ca - 2.6 * sa, y + 6 * sa + 2.6 * ca], [x + 13 * ca, y + 13 * sa], [x + 6 * ca + 2.6 * sa, y + 6 * sa - 2.6 * ca]], k % 2 ? "tr" : "tr2") }
  return s + c(x, y, 1.8, "tk") + c(x + 1.6, y + 1.4, 1.1, "l7")
}
function parasol(x, y, cl, R = 9) {
  SH.push(el(x + 4, y + 4, R, R * .8, "shd")); let s = c(x, y, R, cl)
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 4, q = R * .93; s += p([[x, y], [x + q * Math.cos(a), y + q * Math.sin(a)], [x + q * Math.cos(b), y + q * Math.sin(b)]], "hl2") }
  return s + c(x, y, 1.5, "wt")
}
const lounger = (x, y, cl) => r(x, y, 5, 12, cl, 1.5) + r(x, y, 5, 3.5, "wt", 1) + tl(P`M${x},${y + 7.5}h5`, .6)
// someone standing with their feet at g
const lamp = (x, y) => glow(x, y, 30) + c(x, y, 2.4, "dk") + c(x, y, 1.5, "bl")
const car = (x, y, ang, cl, s = 1, beam = false, ex = "") => { const t = `transform="translate(${f(x)},${f(y)}) rotate(${ang})${s !== 1 ? ` scale(${s})` : ""}"`; return beam || ex ? `<g${ex} ${t}>${beam ? `<path d="M10,-4L28,-8V8L10,4z" fill="#ffe9a8" opacity=".16" class="ct-nl"/>` : ""}<use href="#ct-car" class="ct-${cl}"/></g>` : `<use href="#ct-car" class="ct-${cl}" ${t}/>` }
function turbine(x, g, H, R, a0) {
  SH.push(p([[x - 1, g], [x + 1, g], [x + H * .3, g + H * .2], [x + H * .3 - 2, g + H * .2 + 1]], "shd")); const hy = g - H
  let s = el(x, g, 7, 3, "g2") + p([[x - 3, g], [x + 3, g], [x + 1.4, hy], [x - 1.4, hy]], "l4") + p([[x, g], [x + 3, g], [x + 1.4, hy], [x, hy]], "sh") + r(x - 1.1, g - 4.6, 2.2, 4.2, "l8", 1)
  let bl = ""
  for (let k = 0; k < 3; k++) { const a = a0 + k * Math.PI * 2 / 3, ca = Math.cos(a), sa = Math.sin(a); bl += p([[x - 2.6 * sa, hy + 2.6 * ca], [x + R * ca, hy + R * sa], [x + 2.6 * sa, hy - 2.6 * ca]], "l4") + p([[x, hy], [x + R * ca, hy + R * sa], [x + 2.6 * sa, hy - 2.6 * ca]], "sh") }
  return s + an("spin", f(R * .55), bl + c(x, hy, 3.4, "l8") + c(x, hy, 1.3, "hl2"), `;transform-origin:${f(x)}px ${f(hy)}px`)
}
const boat = (x, y, sail = "l4") => p([[x - 9, y], [x + 7, y], [x + 12, y + 3.5], [x + 7, y + 7], [x - 9, y + 7]], "l4") + p([[x - 9, y + 5], [x + 9.8, y + 5], [x + 7, y + 7], [x - 9, y + 7]], sail === "l4" ? "l5" : sail) + r(x - 7, y + 1.3, 12, 3, "wf", 1)
  + r(x - .6, y - 15, 1.2, 17, "l8") + p([[x + 1.2, y - 14], [x + 1.2, y - 1], [x + 10, y - 1]], sail) + p([[x + 1.2, y - 14], [x + 1.2, y - 1], [x + 4, y - 1]], "hl2") + p([[x - 1.2, y - 11], [x - 1.2, y - 1], [x - 7.5, y - 1]], "l4") + p([[x - 1.2, y - 11], [x - 1.2, y - 1], [x - 3.4, y - 1]], "sh")
  + p([[x + .6, y - 17.6], [x + 4.4, y - 16.3], [x + .6, y - 15]], "l1")
const wave = (x, y, t) => { const w = r(x, y, 9, 1.6, "hl2", 1) + r(x + 5, y + 4, 7, 1.6, "hl2", 1); return t ? an("wave", t, w) : w }
function bus(x, g, cl) {
  return bx(x, g, 50, 12, 13, cl, cl, { e: 0, flat: 1 }) + r(x + 3, g - 23, 44, 8, "hl2", 2) + r(x + 19, g - 22, 11, 6, "sh", 1.5) + r(x + 4, g - 10.5, 31, 5.5, "win", 1) + ln(P`M${x + 11.8},${g - 10.5}v5.5M${x + 19.5},${g - 10.5}v5.5M${x + 27.2},${g - 10.5}v5.5`, "mul", .8)
    + r(x + 36.6, g - 10.5, 4.6, 9.3, "win", .8) + r(x + 38.6, g - 10.5, .7, 9.3, cl) + r(x + 43, g - 10.5, 5.6, 6, "win", 1) + r(x, g - 3.6, 50, 1.1, "hl2")
    + c(x + 10, g, 3, "dk") + c(x + 10, g, 1.2, "l8") + c(x + 40, g, 3, "dk") + c(x + 40, g, 1.2, "l8") + nl(x + 49.4, g - 2.6, 1)
}
// small things for the pavement (all stand on the ground line g)
const O = (x, y, R) => P`M${x - R},${y}a${R},${R} 0 1 0 ${2 * R},0a${R},${R} 0 1 0 ${-2 * R},0`
const planter_ = (x, g, fl) => r(x, g - 3.6, 7, 3.6, "l7", 1) + c(x + 3.5, g - 5.4, 3.5, "tr") + c(x + 2.6, g - 6.3, 1.9, "tr2") + (fl ? c(x + 5.2, g - 6, 1, fl) + c(x + 1.6, g - 4.6, .9, fl) + c(x + 3.4, g - 7.8, .9, fl) : "")
const topiary_ = (x, g) => r(x - 2, g - 3.4, 4, 3.4, "l7", .8) + r(x - .5, g - 8, 1, 5, "tk") + c(x, g - 10.4, 3.3, "tr") + c(x - .8, g - 11.2, 1.8, "tr2")
const bike_ = (x, g, cl = "l1") => ln(O(x - 4.2, g - 2.6, 2.5) + O(x + 4.2, g - 2.6, 2.5), "ik", .9) + ln(P`M${x - 4.2},${g - 2.6}l2.4,-4.2h4.4l1.6,4.2M${x - 1.8},${g - 6.8}l1.8,4.2h4.2l-1.6,-4.2M${x - 2.8},${g - 7.6}h2.4M${x + 2.6},${g - 6.8}l-.6,-1.6h1.8`, cl, .9)
const chair = (x, g, m = 1) => r(m > 0 ? x : x + 2.6, g - 7.4, .9, 7.4, "l7") + r(x, g - 3.8, 3.5, .9, "l7") + r(m > 0 ? x + 2.6 : x, g - 3.8, .9, 3.8, "l7")
const cafeset_ = (x, g, cloth) => chair(x, g) + chair(x + 12.6, g, -1) + r(x + 7.6, g - 5.4, .9, 5.4, "l8") + r(x + 6.5, g - .7, 3.1, .7, "l8") + (cloth ? r(x + 4.4, g - 6, 7.3, 3.4, "wt", .5) + r(x + 4.4, g - 6, 7.3, 1.1, "hl2") : el(x + 8.05, g - 5.6, 3.7, 1.2, "wt")) + r(x + 7.2, g - 7.6, 1.5, 1.6, cloth ? "bl" : "l4", .4)
const bench_ = (x, g) => r(x + 1.4, g - 4, 1, 4, "ik") + r(x + 11.6, g - 4, 1, 4, "ik") + r(x, g - 4.6, 14, 1.4, "l7", .7) + r(x, g - 7.8, 14, 1.3, "l7", .6) + r(x, g - 6.5, 1, 2, "l7") + r(x + 13, g - 6.5, 1, 2, "l7")
const crate_ = (x, g) => `<circle cx="2" cy="-5" r="1.7"/><circle cx="4.6" cy="-5.4" r="1.7"/><circle cx="7.1" cy="-5" r="1.7"/>` + r(x, g - 4.6, 9, 4.6, "l9") + r(x, g - 4.6, 9, .9, "hl2") + r(x, g - 2.5, 9, .7, "sh2")
const cone_ = (x, g) => r(x - 3.6, g - 1.2, 7.2, 1.6, "l1", .6) + p([[x - 2.8, g - 1], [x + 2.8, g - 1], [x + .9, g - 8], [x - .9, g - 8]], "l1") + p([[x - 1.9, g - 4.2], [x + 1.9, g - 4.2], [x + 1.4, g - 6], [x - 1.4, g - 6]], "wt")
const cat_ = (x, g) => ln(P`M${x + 2.2},${g - .8}q2.6,-.2 2.2,-3.4`, "ik", .9) + el(x, g - 2, 2.6, 2, "ik") + c(x - 1.6, g - 4.3, 1.5, "ik") + p([[x - 3.1, g - 4.9], [x - 2.7, g - 6.7], [x - 1.8, g - 5.5]], "ik") + p([[x - 1.5, g - 5.5], [x - .6, g - 6.7], [x - .1, g - 4.9]], "ik")
const sheep_ = (x, g) => r(x - 2.1, g - 2.2, .8, 2.2, "ik") + r(x + 1.3, g - 2.2, .8, 2.2, "ik") + el(x, g - 3.4, 3.2, 2.2, "wt") + c(x - 3.2, g - 3.8, 1.3, "ik")
const gull_ = (x, y) => ln(P`M${x - 2.6},${y - .6}q1.5,-1.6 2.6,.4q1.1,-2 2.6,-.4`, "wt", .8)
const duck_ = (x, y) => el(x, y, 2.6, 1.8, "wt") + c(x + 2.2, y - 1.5, 1.3, "wt") + r(x + 3.2, y - 1.7, 1.4, .7, "l3")
const tuft = (x, y) => p([[x - 3, y], [x - 2.2, y - 4], [x - 1, y - 1], [x, y - 5.5], [x + 1, y - 1], [x + 2.4, y - 3.6], [x + 3, y]], "g2")
// roof furniture (3/4 view, sitting on a roof): an air conditioner, a chimney, a skylight
const ac_ = (x, y) => r(x + 1.4, y + 1.6, 8, 5.4, "sh2", 1) + r(x, y, 8, 5.4, "wd", 1) + c(x + 2.8, y + 2.7, 1.8, "rn") + r(x + 5.4, y + 1.2, 1.8, .7, "rn") + r(x + 5.4, y + 2.6, 1.8, .7, "rn")
const chim_ = (x, y, cl = "wb") => r(x + 1.6, y + 2, 5, 7, "sh2") + r(x, y, 5, 7, cl) + r(x + 2.5, y, 2.5, 7, "sh") + r(x - .8, y - 1.4, 6.6, 2.4, "rn", .6)
const sky = (x, y, w, h) => r(x, y, w, h, "we", 1) + p([[x, y], [x + w * .5, y], [x, y + h * .8]], "hl2") + tl(P`M${x + w / 2},${y}v${h}`, .6)
// Things drawn many times are drawn once, in <defs>, and stamped with <use>. A stamp's class colours its unpainted parts.
const SYM = {}
const sym = (id, body) => { SYM[id] = `<g id="ct-${id}">${body}</g>` }
const use = (id, x, y, cl = "", s = 1) => `<use href="#ct-${id}"${cl ? ` class="${K(cl)}"` : ""} ${s === 1 ? `x="${f(x)}" y="${f(y)}"` : `transform="translate(${f(x)},${f(y)}) scale(${f(s * 100) / 100})"`}/>`
sym("car", `<rect x="-11" y="-5.5" width="22" height="11" rx="3.5"/><rect x="-11" y="2.6" width="22" height="2.9" rx="1.4" class="ct-sh"/><rect x="-6.6" y="-4.2" width="11.4" height="8.4" rx="2" class="ct-cg"/><rect x="-3.6" y="-4.2" width="5.4" height="8.4" rx="1"/><rect x="-3.6" y="-4.2" width="5.4" height="8.4" rx="1" class="ct-hl2"/><g class="ct-nl"><path d="M-11.5,-4.5h1.6v2.6h-1.6zm0,6.4h1.6v2.6h-1.6z" fill="#ff3b30"/><path d="M9.6,-4.5h1.6v2.6h-1.6zm0,6.4h1.6v2.6h-1.6z" fill="#fff6c8"/></g>`)
for (const h of ["tk", "ik", "l7", "l3", "l1"]) sym("p" + h, el(2.2, .3, 3, 1.3, "shd") + r(-1.5, -4.2, 3, 4.2, "ik") + `<rect x="-2.1" y="-8.8" width="4.2" height="5.4" rx="1.8"/>` + c(0, -10.5, 2.1, "skin") + pa("M-2.1,-10.7a2.1,2.1 0 0 1 4.2,0z", h))
// someone standing with their feet at g; cl = their clothes
const person = (x, g, cl, hair = "tk") => use("p" + hair, x, g, cl)
sym("tree", draw(() => tree_(0, 0, 10)))
const tree = (x, y, R) => use("tree", x, y, "", R / 10)
sym("pl", planter_(0, 0)); sym("plf", planter_(0, 0, "X").replace(/ class="ct-X"/g, ""))
const planter = (x, g, fl) => use(fl ? "plf" : "pl", x, g, fl)
sym("top", topiary_(0, 0)); const topiary = (x, g) => use("top", x, g)
sym("bkl1", bike_(0, 0, "l1")); sym("bkl2", bike_(0, 0, "l2")); const bike = (x, g, cl = "l1") => use("bk" + cl, x, g)
sym("cafe", cafeset_(0, 0)); sym("cafe1", cafeset_(0, 0, 1)); const cafeset = (x, g, cloth) => use(cloth ? "cafe1" : "cafe", x, g)
sym("bench", bench_(0, 0)); const bench = (x, g) => use("bench", x, g)
sym("crate", crate_(0, 0)); const crate = (x, g, cl) => use("crate", x, g, cl)
sym("cone", cone_(0, 0)); const cone = (x, g) => use("cone", x, g)
sym("cat", cat_(0, 0)); const cat = (x, g) => use("cat", x, g)
sym("sheep", sheep_(0, 0)); const sheep = (x, g) => use("sheep", x, g)
sym("gull", gull_(0, 0)); const gull = (x, y) => use("gull", x, y)
sym("duck", duck_(0, 0)); const duck = (x, y) => use("duck", x, y)
sym("ac", ac_(0, 0)); const ac = (x, y) => use("ac", x, y)
sym("chim", chim_(0, 0)); const chim = (x, y) => use("chim", x, y)
// a shop sign with small lettering
const sign = (x, y, w, h, cl, t, tc = "tw", ex = "") => r(x, y, w, h, cl, 1) + tx(x + w / 2, y + h * .5 + h * .27, t, f(h * .74), tc, ex)
// the news kiosk (80 x 68)
const kiosk_ = () => r(20, 28, 2, 8, "l8") + r(58, 28, 2, 8, "l8") + glow(40, 44, 34) + bx(14, 66, 52, 16, 18, "wd", "rn") + ac(52, 36) + p([[12, 50], [68, 50], [70, 56], [10, 56]], "l1") + [0, 1, 2, 3].map(k => p([[19 + k * 14, 50], [26 + k * 14, 50], [26.4 + k * 14, 56], [18.6 + k * 14, 56]], "l4")).join("") + r(10, 55.6, 60, 1, "sh2")
  + r(18, 57.5, 26, 7, "win", 1) + [0, 1, 2, 3].map(k => r(19.6 + k * 4.2, 58.4, 3.1, 4, ["l1", "l3", "l5", "l6"][k], .4)).join("") + c(40, 60.6, 1.9, "skin") + r(37.8, 62.4, 4.4, 2.1, "l2", 1) + r(17, 64.3, 28, 1.3, "l4", .5)
  + r(48, 55, 14, 11, "l4", 1) + r(50, 57, 10, 1.6, "ik") + r(50, 60, 10, 1, "wof") + r(50, 62.5, 7, 1, "wof")
  + r(4.6, 62.8, 7.6, 3.6, "l4", .5) + r(4.6, 61.4, 7.6, 1.6, "l4", .5) + r(4.6, 62.6, 7.6, .5, "sh2") + r(7.9, 61.4, 1, 5, "l1") + person(73, 67, "l2", "l7")
  + r(2, 0, 76, 30, "dk", 3) + r(4, 2, 72, 26, "scr", 2) + r(4, 2, 72, 9, "hl", 2) + tx(40, 23, "NEWS", 22, "tsc t")
// the pieces that get built during play (drawn in a 34 x 68 lot, ground at 66)
const house_ = (x, g, st) => bx(x, g, 26, 12, 13, "wc", st, { rt: "gableEW", e: 1 }) + chim(x + 18.5, g - 25.5) + wins([[x + 3, g - 10, 8, 6], [x + 20.5, g - 10, 3.5, 6]]) + r(x + 14, g - 10, 5, 10, "door", 1) + c(x + 17.8, g - 5, .6, "l3") + r(x + 13, g - 1, 7, 1.1, "kb2", .5)
  + c(x + 24.6, g - .6, 2.3, "tr") + c(x + 24, g - 1.3, 1.2, "tr2") + r(x + 15.6, g + 1.4, 2.4, 1.3, "kb2") + r(x + 18.6, g + 2.6, 2.4, 1.3, "kb2")
const tower_ = (x, g) => glow(x + 14, g - 34, 36) + bx(x, g, 28, 12, 44, "we", "ROOF", { e: 1, win: [3, 3, 5, 5, 9], wt: 9, bal: 1 }) + r(x + 15, g - 53.5, 9, 5.4, "pool", 1.5) + r(x + 3.4, g - 53.5, 7, 5, "wd", 1) + r(x + 3.4, g - 49.5, 7, 1, "sh")
  + r(x + 1, g - 38.6, 26, .9, "bl nl") + door(x + 9.5, g, 9, 8) + c(x + 5, g - 1.6, 2, "tr") + c(x + 23, g - 1.6, 2, "tr") + r(x + 13.3, g - 66, 1.4, 9, "l8") + c(x + 14, g - 66, 2, "bl")
sym("kiosk", draw(kiosk_)); const kiosk = () => use("kiosk", 0, 0)
// a built piece is two stamps with its street-coloured roof between them
const split = s => { const m = s.match(/<path class="ct-ROOF"[^>]*>/)[0], i = s.indexOf(m); return [s.slice(0, i), s.slice(i + m.length)] }
{ const [a, b] = split(draw(() => house_(0, 0, "ROOF"))); sym("hsA", a); sym("hsB", b) }
const house = (x, g, st) => use("hsA", x, g) + r(x - 1, g - 26, 28, 14, "s" + st) + use("hsB", x, g)
{ const [a, b] = split(draw(() => tower_(0, 0))); sym("twA", a); sym("twB", b) }
const tower = (x, g, st) => use("twA", x, g) + r(x - 1, g - 57, 30, 14, "s" + st) + use("twB", x, g) + r(x, g - 44, 28, 5, "s" + st) + tx(x + 14, g - 40.2, "HOTEL", 3.8, TC[st], ' letter-spacing=".6"') + r(x + 6, g - 11, 16, 3, "s" + st)
// an empty lot waits for a builder: a low fence with a board, tufts round a stake, or a stack of bricks (pad: 34 x 48 from y = 20)
const fence = () => r(2, 60.5, 30, 1.5, "wf") + [3, 10, 17, 24, 30].map(x => r(x, 57.5, 1.6, 7, "wf")).join("")
sym("v0", pack(fence() + r(15.3, 40, 1.5, 12, "tk") + r(9, 33, 14, 9, "wc", 1.5) + r(11, 38, 10, .8, "sh2") + r(11, 39.8, 7, .8, "sh2") + tuft(27, 50) + tuft(7, 54)))
sym("v1", pack(el(16, 46, 11, 6, "kb2") + el(14, 45, 6, 3, "hl") + tuft(8, 38) + tuft(26, 56) + tuft(27, 36) + tuft(9, 60) + r(16.3, 33, 1.4, 13, "tk") + c(24, 49, .9, "wt") + c(9, 47, .9, "wt")))
sym("v2", pack(fence() + r(6, 44, 12, 5, "wb", 1) + r(8, 39.5, 10, 5, "wb", 1) + r(6, 48, 12, 1.2, "sh") + tl("M10,44v5M14,44v5M13,39.5v5") + r(21, 46, 8, 3.5, "wf", 1) + r(21, 46, 8, 1, "hl2") + tuft(27, 38) + tuft(28, 54)))
const VACANT = [st => use("v0", 0, 0) + r(9, 33, 14, 3, "n" + st), st => use("v1", 0, 0) + p([[17.7, 33], [25, 35.5], [17.7, 38]], "n" + st), () => use("v2", 0, 0)]
const LOTDRAW = [
  () => "",
  st => house(4, 64, st) + tree(8, 34, 5) + c(22, 30, 1, "l6") + c(26, 34, 1, "l3") + c(20, 37, 1, "wt") + c(27, 41, 1, "l6"),
  st => house(7, 32, st) + house(1, 66, st),
  st => tower(3, 66, st)]

/* ---------- landmarks (local coordinates, origin = top-left of their plot box) ---------- */
const G = 96 // ground line in the row boxes (60 or 96 wide, 102 high)
const S = 90 // ground line in the side boxes (76 or 112 wide, 96 high)
const dress = (cx, top, s, cl = "l6") => at(cx, top, s, p([[-5, 0], [-2.5, 2], [2.5, 2], [5, 0], [4, 10], [12, 31], [-12, 31], [-4, 10]], cl) + p([[0, 2], [2.5, 2], [5, 0], [4, 10], [12, 31], [0, 31]], "sh") + r(-4.5, 9, 9, 2.4, "l4") + r(-1.4, -5, 2.8, 6, "l7") + c(0, -6.5, 2.6, "l7") + r(-1, 31, 2, 6, "l8") + el(0, 37.5, 7, 2, "l8"))
const archw = (x, y, w, h) => pa(P`M${x},${y + h}v${-h + w / 2}a${w / 2},${w / 2} 0 0 1 ${w},0v${h - w / 2}z`, "win") + ln(P`M${x + w / 2},${y}v${h}M${x},${y + w / 2}h${w}`, "mul", .8) + r(x - .8, y + h, w + 1.6, 1.1, "sh2")
const fig = (x, y) => c(x, y, 1.5, "ik") + r(x - 1.6, y + 1.7, 3.2, 5.4, "ik", 1.3)
const star = (x, y, R, cl) => p([...Array(10)].map((_, k) => { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? R * .45 : R; return [x + q * Math.cos(a), y + q * Math.sin(a)] }), cl)
const D = {
  // --- bottom row
  1: () => bx(6, G, 48, 24, 44, "wa", "sy", { rt: "hip", aw: "sy", door: 20, win: [2, 3, 9, 9, 13], wt: 4 })
    + p([[35, 2], [40, 4], [32, 26], [27, 24]], "l7") + tl("M35.5,6l3,1.2M33.8,11l3,1.2M32,16l3,1.2", .9) + c(21, 11, 6.5, "tr2") + c(15, 15, 5, "tr") + c(27, 8, 4.5, "tr") + c(40, 14, 5, "l1") + c(38.4, 12.2, 1.4, "hl2") + ln("M40.5,9.5q.5,-2 2.4,-2.4", "tr", 1)
    + p([[13, 16], [45, 16], [43, 42], [15, 42]], "l9") + p([[30, 16], [45, 16], [43, 42], [31, 42]], "sh") + r(18, 24, 9, 9, "l4", 1) + c(22.5, 29, 2.3, "l1") + ln("M22.5,26.8q.3,-1.3 1.5,-1.5", "tr", .8)
    + crate(7, G + 3, "l1") + crate(16.4, G + 3, "l3") + crate(36.6, G + 3, "tr2") + person(50.5, G + 3.4, "l2", "l7") + r(52.8, G - 3.4, 2.8, 3.6, "l9", .4),
  3: () => bx(3, G, 54, 28, 30, "wb", "sy", { rt: "gable", aw: "sy", door: 22 }) + (SH.push(r(50, 26, 9, 18, "shd")), "") + r(48, 22, 8, 20, "wb") + r(52, 22, 4, 20, "sh") + tl("M48,28h8M48,33h8M48,38h8") + r(47, 20, 10, 4, "rn", 1) + an("puff", 5, c(53, 13, 4, "smk")) + an("puff", 5, c(56, 6, 4, "smk"), ";animation-delay:-2.5s")
    + pa("M3,54 C3,32 12,26 24,26 C36,26 45,32 45,54 Z", "l7") + pa("M7,50 C7,35 14,30 24,30 C29,30 33,31 36,33 C28,33 14,36 7,50 Z", "hl2")
    + rot(24, 16, 42, r(14, 36, 4, 12, "l9", 2)) + rot(24, 25, 42, r(23, 35, 4, 13, "l9", 2)) + rot(24, 34, 42, r(32, 36, 4, 12, "l9", 2)) + r(3, 52.6, 42, 1.4, "sh")
    + r(38, G - 4.8, 13, 3.4, "l7", 1) + r(40, G - 9.4, 1.8, 6, "l9", .9) + r(42.8, G - 10, 1.8, 6.6, "l9", .9) + r(45.6, G - 9, 1.8, 5.6, "l9", .9) + r(48.2, G - 9.6, 1.8, 6.2, "l9", .9) + r(38, G - 4.8, 13, 1, "hl2")
    + el(10.5, G - 3.4, 3.2, 1.6, "l9") + el(18, G - 3.4, 3.2, 1.6, "l7") + bike(13, G + 3.4) + r(15.4, G - 6.6, 4, 2.6, "l9", .5),
  4: () => r(0, 90, 96, 10, "bal") + ln("M1,94.6h94", "tk", 7, ' stroke-dasharray="1.4 3.6" style="stroke-linecap:butt"') + r(0, 92, 96, 1.4, "rl") + r(0, 97, 96, 1.4, "rl") + r(2, 82, 92, 6, "kb2", 1) + r(2, 82.6, 92, .8, "l3")
    + bx(4, 82, 88, 22, 26, "wb", "rn", { rt: "gableEW" }) + [7, 17.5, 28, 61, 71.5, 82].map(x => archw(x, 62, 7, 13)).join("") + c(14, 40, 2, "l8") + c(82, 40, 2, "l8")
    + r(41, 67, 14, 15, "sh2", 7) + r(42, 68, 12, 14, "door", 6) + pa("M44,74a4,4 0 0 1 8,0z", "win") + r(47.6, 74, .8, 8, "sh2") + r(40, 81, 16, 1.4, "kb2", .6)
    + [33, 62.2].map(x => r(x, 70, .8, 12, "l8") + c(x + .4, 69.6, 1.3, "bl") + glow(x + .4, 70, 9)).join("") + person(21, 84.6, "l1") + person(26, 85.2, "l2", "l3") + person(74, 84.6, "l6", "ik") + bench(8, 84.6)
    + bx(38, 60, 20, 14, 40, "wb", "rn", { rt: "hip" }) + r(41, 47, 14, 4.4, "l2", 1) + r(43.5, 48.7, 9, 1, "wt", .5) + glow(48, 34, 17) + c(48, 34, 8, "dk") + c(48, 34, 6.5, "l4") + c(48, 28.8, .6, "ik") + c(48, 39.2, .6, "ik") + c(42.8, 34, .6, "ik") + c(53.2, 34, .6, "ik") + r(47.3, 29.6, 1.4, 5, "ik") + r(47.3, 33.3, 4.6, 1.4, "ik") + c(48, 34, 1, "l1")
    + [3, 34, 65].map(x => r(x, 84, 28, 12, "l5", 3) + r(x + 2, 84, 24, 2.4, "hl2", 1) + r(x + 3, 87.5, 22, 4, "win", 1) + ln(P`M${x + 8.5},87.5v4M${x + 14},87.5v4M${x + 19.5},87.5v4`, "mul", .8) + r(x, 93, 28, 1, "l4")).join("") + r(31, 89, 3, 2, "dk") + r(62, 89, 3, 2, "dk") + nl(4.2, 93.4, 1),
  5: () => bx(5, G, 50, 26, 34, "wa", "sy", { aw: "sy", door: 21 }) + sign(15, 64.5, 30, 7.5, "l7", "CAFE", "tw", ' letter-spacing="1.5"') + [10, 50].map(x => glow(x, 68, 9) + c(x, 68, 1.3, "bl")).join("") + el(30, 48, 21, 5, "l4") + el(30, 49.5, 14, 2.5, "sh")
    + ln("M45,26 q11,0 10,8 q-1,8 -12,8", "l4", 4) + pa("M13,20 L47,20 Q47,46 30,46 Q13,46 13,20Z", "l4") + pa("M13.5,26Q30,30 46.5,26L45.9,29.5Q30,33.5 14.1,29.5Z", "l1") + pa("M30,20 L47,20 Q47,46 30,46Z", "sh")
    + el(30, 20, 17, 4.5, "l4") + el(30, 20.4, 14, 3.2, "l7") + el(27, 19.6, 5, 1.2, "hl2") + an("steam", 4.5, ln("M24,14 q-4,-4 0,-6.5 q3.5,-2.5 0,-5.5", "smk", 2.6) + ln("M35,14 q-4,-4 0,-6.5 q3.5,-2.5 0,-5.5", "smk", 2.6))
    + cafeset(4.5, G + 4) + cafeset(38.5, G + 4) + topiary(24, G + 2.4),
  6: () => r(2, 26, 92, 72, "rd", 6) + r(3.5, 27.5, 89, 69, "k k-kb", 5, ' stroke-width="1.2"') + r(32, 28, 1.6, 34, "lnm") + r(62, 28, 1.6, 34, "lnm") + r(40, 30, 14, 2, "kb", 1) + el(46, 50, 4.4, 2.4, "sh") + ln("M90,84h-9m3.5,-3l-3.5,3l3.5,3", "lnm", 1.5) + lamp(47, 33)
    + car(17, 46, -90, "a2", 1.5) + car(79, 46, -90, "a4", 1.5)
    + (SH.push(r(7.4, 71.6, 7, 12, "shd")), "") + r(6, 70, 7, 12, "l3", 1.5) + r(7.4, 71.6, 4.2, 3, "scr", .5) + r(7.4, 76, 4.2, 1, "ik") + r(4.6, 86, 3.4, 9, "l8", 1) + r(5, 88.4, 20, 2.2, "l4", 1) + [9, 14, 19].map(x => r(x, 88.4, 2.6, 2.2, "l1")).join("")
    + car(52, 80, -8, "l1", 2.3) + rot(-8, 52, 80, r(53, 70, 11, 14, "l3", 1) + r(55, 73, 7, 1.6, "ik") + r(55, 77, 7, 1.6, "ik") + c(33, 93, 6, "l3") + c(33, 93, 2.6, "ik"))
    + r(13.5, 26, 3, 14, "l8") + r(2, 2, 26, 26, "l2", 5) + r(4, 4, 22, 10, "hl", 3) + tx(15, 24, "P", 24, "tw"),
  7: () => bx(8, G, 44, 24, 34, "wb", "so", { aw: "so", door: 18, win: [1, 3, 8, 8], wt: 5 })
    + p([[29.2, 45], [31.8, 45], [31.8, 55], [30.5, 53.4], [29.2, 55]], "l1") + p([[30, 13], [3, 5], [3, 43], [30, 50], [57, 43], [57, 5]], "l1") + p([[30, 10], [6, 3], [6, 39], [30, 46]], "l4") + p([[30, 10], [54, 3], [54, 39], [30, 46]], "l4") + p([[30, 10], [54, 3], [54, 39], [30, 46]], "sh")
    + [0, 1, 2, 3].map(k => p([[10, 10 + k * 7], [26, 14.5 + k * 7], [26, 17 + k * 7], [10, 12.5 + k * 7]], "wof") + p([[50, 10 + k * 7], [34, 14.5 + k * 7], [34, 17 + k * 7], [50, 12.5 + k * 7]], "wof")).join("") + r(29, 10, 2, 37, "ik")
    + r(9.6, G + .6, 15, 2.4, "l7", .6) + [0, 1, 2, 3, 4, 5].map(k => r(10.6 + k * 2.2, G - 4.4 - k % 3, 1.8, 5 + k % 3, ["l1", "l5", "l3", "l2", "l6", "l4"][k], .3)).join("") + c(12, G + 3.4, 1.1, "ik") + c(22, G + 3.4, 1.1, "ik")
    + person(43, G + 3.4, "l5", "l7") + r(44.6, G - 4.4, 3, 2.2, "l4", .3) + cat(51.5, G + 3.2),
  // --- top row
  17: () => bx(5, G, 50, 26, 34, "wa", "sp", { rt: "hip", aw: "sp", door: 21, win: [1, 3, 9, 7], wt: 4 })
    + r(5.6, 22, 3.4, 24, "l8", 1.7) + r(2.4, 15, 9.8, 9, "l8", 3) + [2.4, 6.2, 10].map(x => r(x, 3, 2.2, 15, "l8", 1)).join("") + r(2.4, 3, .9, 20, "hl2", .4)
    + r(51.2, 22, 3.4, 24, "l8", 1.7) + p([[50.6, 26], [50.6, 7], [52.5, 3], [57, 10], [57, 26]], "l8") + p([[51.4, 25], [51.4, 8], [52.6, 5.5], [53.4, 7], [53.4, 25]], "hl2")
    + c(30, 26, 17, "l4") + c(30, 26, 12, "l8") + c(30, 26, 10, "l4") + pa("M30,9a17,17 0 0 1 0,34v-5a12,12 0 0 0 0,-24z", "sh") + pa("M21,20a10.5,10.5 0 0 1 9,-4.5", "k k-hl", ' stroke-width="1.4"')
    + [0, 1, 2, 3, 4, 5, 6, 7].map(k => c(5 + k * 7.2, G - 8.6 + (k % 2 ? .8 : 0), .8, "bl")).join("") + glow(13, G - 2, 13) + glow(47, G - 2, 13)
    + cafeset(5.5, G + 4, 1) + cafeset(38.5, G + 4, 1) + topiary(24, G + 2.4) + topiary(37, G + 2.4),
  19: () => bx(8, G, 44, 22, 52, "wc", "sp", { win: [3, 4, 6, 7, 11], wt: 7, seed: 1, bal: 1 }) + door(22.5, G, 15, 11) + r(29.6, G - 11, .8, 11, "sh2") + r(15, 85, .9, 11, "l8") + r(44.1, 85, .9, 11, "l8") + p([[17, 79.5], [43, 79.5], [46, 85], [14, 85]], "sp") + tx(30, 84.1, "HOTEL", 4.6, "tw", ' letter-spacing=".8"') + glow(30, 90, 16)
    + r(11, 33, 3, 6, "l7") + r(46, 33, 3, 6, "l7") + r(12, 4, 36, 17, "l7", 3) + r(14, 6, 32, 3, "hl2", 1.5) + r(10, 19, 40, 8, "l4", 2) + r(15, 12, 13, 9, "l4", 3) + r(32, 12, 13, 9, "l4", 3) + r(15, 19, 30, 2, "sh") + r(10, 23, 40, 12, "sp", 2) + r(10, 23, 40, 3, "hl2", 2) + r(30, 26, 20, 9, "sh", 2)
    + person(12.5, G + 3.4, "l1", "ik") + r(40.6, G - 3.2, 5, 6.2, "l7", 1) + r(42.2, G - 4.4, 1.8, 1.4, "ik") + r(46.4, G - 1.4, 4.6, 4.6, "l2", 1) + r(40.6, G - .8, 5, .8, "sh2"),
  20: s => (s ? r(0, 0, 96, 54, "se", 4) : "") + wave(4, 50, 5) + wave(78, 6, 6.5) + gull(70, 9) + gull(9, 12) + ln("M88,49q4,.5 7,-2.5M2,43.5q-2.5,.5 -4,2.5", "fm", 1.2)
    + r(13, 70, 16, 32, "rd") + r(20.4, 72, 1.2, 5, "lnm") + r(20.4, 96, 1.2, 4, "lnm") + r(14, 44, 14, 26, "wf") + r(14, 44, 14, 3, "sh") + tl("M14,52h14M14,57h14M14,62h14M14,67h14") + c(15.8, 49, 1.2, "dk") + c(26.2, 49, 1.2, "dk")
    + p([[4, 30], [82, 30], [93, 34], [85, 46], [8, 46]], "l4") + p([[5.5, 39], [89.5, 39], [85, 46], [8, 46]], "l5") + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => c(13 + k * 7.4, 35, .9, "ik")).join("") + r(4.6, 38.4, 85, .8, "sh") + r(12, 20, 62, 10, "wt", 2) + r(12, 27.6, 62, 2.4, "sh", 1)
    + wins([0, 1, 2, 3, 4, 5, 6, 7].map(k => [15 + k * 7.2, 23, 4.6, 4.2])) + r(20, 12, 40, 8, "wd", 2) + r(22, 14.4, 36, 2.6, "win", 1) + r(64, 17, 8.4, 3.2, "l1", 1.6) + r(64, 17, 8.4, 1.2, "hl2", .6) + r(44, 2, 11, 12, "l1", 1) + r(44, 7.6, 11, 1.8, "l4") + r(44, 2, 11, 3.5, "dk", 1) + r(49.5, 2, 5.5, 12, "sh", 1)
    + bx(44, G, 48, 18, 20, "wc", "rn", { win: [1, 4, 7, 8], wt: 7 }) + ac(49, 62) + ac(78, 60) + r(44, 76, 48, 4, "l5") + tx(68, 79.3, "FERRY", 3.6, "tw", ' letter-spacing="1"') + car(21, 87, -90, "a3", 1.2) + r(13, 70.6, 16, 1.6, "l4") + [15, 21, 27].map(x => r(x, 70.6, 2.4, 1.6, "l1")).join("") + person(36, G + 2, "l6", "l7") + r(38.2, G - 2.6, 3, 4.6, "l2", .6),
  21: () => bx(3, G, 54, 30, 30, "wc", "sp") + r(3, 66, 54, 6, "sp") + tx(30, 70.8, "ARCADE", 4.2, "tw", ' letter-spacing="1.2"') + glass(6, 75, 48, 15, 0) + [0, 1, 2, 3, 4].map(k => r(13 + k * 8.4, 75, 1.4, 15, "wc")).join("") + r(6, 90, 48, 1.2, "sh2") + door(24, G, 12, 16) + r(29.6, G - 16, .8, 16, "sh2")
    + (SH.push(r(11, 46, 46, 16, "shd", 8)), "") + r(7, 42, 46, 18, "we", 9) + r(29.3, 42, 1.4, 18, "hl2") + r(18, 42, 1.4, 18, "hl2") + r(40.6, 42, 1.4, 18, "hl2") + r(7, 50.3, 46, 1.4, "hl2") + pa("M11,50a6,6 0 0 1 6,-6h14a12,12 0 0 0 -8,6z", "hl2")
    + ln("M12,22 v-3 a5,5 0 0 1 10,0 v3", "l8", 2.4) + p([[9, 22.5], [12, 19], [15, 22.5], [18, 18.6], [21, 22.5], [24, 19.5], [25, 22.5]], "l4") + r(8, 22, 18, 20, "l3", 2) + r(8, 28, 18, 3, "hl2") + p([[17, 22], [26, 22], [26, 42], [18, 42]], "sh")
    + ln("M34,12 v-3 a6,6 0 0 1 12,0 v3", "l8", 2.6) + p([[30, 12.5], [33.5, 8], [37, 12.5], [40, 7.5], [43, 12.5], [46.5, 8.5], [50, 12.5]], "l4") + r(28, 12, 24, 30, "l6", 2) + c(36, 25, 3.2, "hl2") + p([[40, 12], [52, 12], [52, 42], [41, 42]], "sh")
    + planter(13, G + 3.4, "l6") + planter(39.5, G + 3.4, "l3") + person(8, G + 4, "l6", "l7") + r(9.8, G - 2.4, 2.8, 3.6, "l3", .4) + person(50.5, G + 4, "l2", "ik") + person(55, G + 3.4, "l3", "l7") + r(56.8, G - 2.6, 2.6, 3.4, "l6", .4),
  22: () => ln("M2,101Q32,101 44,86Q56,71 95,73", "pth", 3.4) + tuft(10, 72) + tuft(62, 100) + tuft(88, 60) + c(34, 74, 1, "wt") + c(60, 66, 1, "wt") + c(13, 86, 1, "l3") + c(84, 96, 1, "wt") + c(57, 92, 1, "l3")
    + turbine(48, 66, 40, 18, 2.2) + turbine(22, 96, 64, 26, .3) + turbine(72, 90, 66, 26, 1.4) + tree(40, 92, 4) + tree(90, 80, 3.5)
    + bx(79, 99, 12, 7, 9, "wd", "rn", { e: 1 }) + r(81, 93, 3.6, 6, "door", .5) + p([[87.6, 91.6], [86, 94.6], [87.4, 94.6], [86.6, 97], [89, 93.6], [87.6, 93.6], [88.4, 91.6]], "l3") + gull(34, 22) + gull(84, 16),
  23: () => (SH.push(el(36, 66, 30, 8, "shd")), "") + ln("M4,99q5,-1.5 10,0M40,100.5q5,-1.5 10,0", "sh", .8) + r(1.6, 70, 1.2, 27, "tk") + glow(2.2, 68, 11) + pa("M2.2,63.5q2.6,3 1.2,5.2a1.9,1.9 0 0 1 -3.2,-1q0,-2 2,-4.2z", "l1") + c(2.2, 68, 1, "l3")
    + r(12, 56, 3, 30, "tk") + r(45, 56, 3, 30, "tk") + [20, 26, 32, 38].map((x, k) => r(x, 62 - k % 2 * -2, 3, 9, ["l5", "l1", "l3", "l5"][k], 1)).join("") + glow(30, 72, 30)
    + r(8, 74, 44, 17, "wf", 2) + tl("M8,80h44M8,85.5h44") + r(6, 72, 48, 4, "l7", 2) + r(6, 72, 48, 1.2, "hl2", .6) + c(30, 70.6, 1.9, "l7") + ln("M30.4,69.5l1.6,-3", "l1", .7) + [16, 30, 44].map(x => r(x - .6, 91, 1.2, 5, "l8") + c(x, 95, 3.2, "l7") + c(x, 94.4, 2.2, "hl2")).join("")
    + person(16, 97, "l5", "ik") + person(44, 97, "l6", "l3") + rot(13, 60, 80, el(60, 80, 2.8, 14, "l5") + r(59.5, 66, 1, 28, "l4") + r(57.4, 84, 5.2, 1.6, "l4"))
    + r(29, 16, 2, 13, "l4") + p([[30, 26], [0, 60], [60, 60]], "l9") + p([[30, 26], [30, 60], [60, 60]], "sh") + tl("M30,30L10,59M30,30L20,59M30,30L40,59M30,30L50,59", .8) + p([[5.3, 54], [54.7, 54], [60, 60], [0, 60]], "sb")
    + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => p([[k * 6, 61], [k * 6 + 6, 61], [k * 6 + 3, 67]], "l9")).join("") + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => c(6 + k * 6, 68.4 + (k % 2 ? .7 : 0), .9, "bl")).join("")
    + p([[16, 3], [44, 3], [30, 19]], "l4") + p([[19.5, 7], [40.5, 7], [30, 19]], "l5") + p([[30, 7], [40.5, 7], [30, 19]], "sh") + ln("M36,7l5,-6", "l3", 1) + c(41, 5, 3.4, "l1") + c(40, 4, 1, "hl2"),
  // --- left column
  9: () => bx(8, S, 60, 24, 34, "wc", "so") + ac(14, 36) + r(11, 65, 22, 22, "sh2", 1) + glass(12, 66, 20, 20) + r(43, 65, 22, 22, "sh2", 1) + glass(44, 66, 20, 20) + r(12, 84, 20, 2, "l4") + r(44, 84, 20, 2, "l4") + door(34, S, 8, 18)
    + r(8, 64, 60, 1.8, "sh2") + p([[6, 58], [70, 58], [72, 64], [4, 64]], "so") + [0, 1, 2, 3, 4].map(k => p([[10 + k * 13, 59], [16 + k * 13, 59], [16.4 + k * 13, 63.2], [9.6 + k * 13, 63.2]], "hl2")).join("")
    + dress(22, 69, .42, "l5") + dress(54, 69, .42, "l3") + dress(38, 10, 1.05)
    + topiary(4.4, S + 3) + topiary(71.6, S + 3) + r(32, S + .4, 12, 2.4, "l1", .8) + r(55, S - .8, 7.6, 4.4, "l6", .6) + r(54.6, S - 1.6, 8.4, 1.5, "l4", .5) + r(58.4, S - 1.6, 1, 5.2, "l4") + r(56.6, S - 5.2, 5.4, 3.6, "l3", .6) + r(56.2, S - 5.8, 6.2, 1.3, "l4", .5),
  10: () => {
    let s = tuft(108, 64) + tuft(70, 64) + tuft(36, 96) 
    for (const [x, y] of [[4, 6], [39, 6], [74, 6], [4, 37], [39, 37], [74, 37], [4, 68], [39, 68]]) { SH.push(r(x + 4, y + 7, 31, 18, "shd")); s += r(x + 3, y + 19, 2, 6, "l8") + r(x + 26, y + 19, 2, 6, "l8") + r(x, y, 31, 19, "pan", 1) + r(x + 9.8, y, 1, 19, "hl2") + r(x + 20.2, y, 1, 19, "hl2") + r(x, y + 9, 31, 1, "hl2") + tl(P`M${x},${y + 4.5}h31M${x},${y + 14}h31`, .5) + p([[x, y], [x + 12, y], [x, y + 12]], "hl") + p([[x + 19, y], [x + 24, y], [x + 8, y + 19], [x + 3, y + 19]], "hl") + r(x, y + 17.5, 31, 2.5, "l8", 1) }
    return s + sheep(52, 34) + sheep(90, 63.5) + sheep(17, 65) + bx(72, 91, 14, 7, 10, "wd", "rn", { e: 1 }) + r(74, 83.5, 4.4, 7.5, "door", .6) + r(80, 83, 4.4, 4.4, "l3", .8) + p([[82.6, 83.5], [81, 85.5], [82.2, 85.5], [81.6, 87], [83.5, 84.8], [82.3, 84.8], [83, 83.5]], "ik") + glow(20, 34, 22) + c(20, 34, 1.6, "bl") + glow(72, 34, 22) + c(72, 34, 1.6, "bl")
  },
  11: () => bx(6, S, 64, 26, 28, "wa", "so", { rt: "hip", aw: "so", door: 28, win: [1, 4, 9, 6], wt: 3 })
    + r(9, 41, 60, 7.5, "l4", 3.5) + pa("M11,43 V19 Q11,13 17,13 H25 Q28.5,13 29.5,17 Q33,27 45,30 Q58,32 64,36 Q68,39 68,43 Z", "l1")
    + pa("M52,31.5 Q61,33.5 65,37 Q68,39.5 68,43 H50 Q54,37 52,31.5 Z", "l4") + pa("M11,43 V19 Q11,13 17,13 H21 L19,43 Z", "sh") + r(13, 11, 13, 4.5, "l7", 2.2) + r(7.5, 17, 5, 9, "l4", 2)
    + ln("M30,21 l7,-4.5 M35,25.5 l7,-4.5 M40.5,29 l7,-4.5", "l4", 2.6) + ln("M24,40 l6,-9 M32,40 l5,-7", "l4", 3) + c(31.5, 24.5, .8, "ik") + c(36.5, 28.6, .8, "ik") + c(42, 31.6, .8, "ik") + ln("M14,41.5h52", "l1", .7, ' stroke-dasharray="1.5 2"') + r(9, 45.3, 60, 1.4, "sh")
    + [13, 20, 27, 48, 55, 62].map((x, k) => pa(P`M${x},${S - 2.6}h5.4v-1.3q-1.8,-.3 -2.6,-2h-2.8z`, ["l1", "l5", "l3"][k % 3])).join("")
    + r(8, S - 1, 9, 4.4, "l1", .5) + r(7.6, S - 1.8, 9.8, 1.5, "l4", .5) + r(9.4, S - 5.4, 8, 3.8, "l2", .5) + r(9, S - 6.2, 8.8, 1.5, "l4", .5) + bench(46, S + 3.6) + person(63.5, S + 3.6, "l5", "l7") + r(49, S - 3, 4.4, 1.8, "l3", .8),
  12: () => r(0, 2, 112, 64, "rd", 6) + r(0, 40, 86, 54, "rd", 6) + r(6, 70, 1.6, 22, "lnm") + r(60, 42, 1.6, 22, "lnm") + ln("M10,56h10m-3.5,-3l3.5,3l-3.5,3", "lnm", 1.4) + tx(96, 60, "BUS", 9, "lnm", ' opacity=".7"')
    + [9, 40, 71, 100].map(x => r(x, 20, 3, 14, "l8")).join("") + r(7.4, 25, 6.2, 7.4, "l4", .6) + r(8.4, 26.2, 4.2, 1.2, "l2") + r(8.4, 28.2, 4.2, .6, "ik") + r(8.4, 29.6, 4.2, .6, "ik")
    + person(19, 38, "l1") + person(24.5, 38.6, "l3", "ik") + person(33, 38, "l6", "l7") + bench(41, 37.6)
    + (SH.push(r(8, 8, 104, 22, "shd")), "") + r(4, 2, 104, 20, "rw", 2) + r(4, 2, 104, 6, "hl") + tl("M17,2v16M30,2v16M43,2v16M56,2v16M69,2v16M82,2v16M95,2v16", .6) + r(4, 18, 104, 4, "l5") + r(47, 15, 18, 6.6, "l2", 1) + tx(56, 20.2, "BUS", 5, "tw", ' letter-spacing=".8"')
    + bus(56, 62, "l5") + bus(26, 91, "l3") + glow(56, 30, 40),
  13: () => r(0, 56, 76, 38, "rd", 4) + [15, 31, 47, 63].map(x => r(x, 58, 1.4, 14, "lnm")).join("") + bx(2, 54, 72, 24, 20, "wc", "sr") + [8, 20, 32].map(x => sky(x, 13.5, 8, 5.4)).join("") + ac(50, 13.4) + ac(60.5, 13.4) + r(2, 34, 72, 6, "sr") + tx(30, 38.8, "MARKET", 4.4, "tw", ' letter-spacing="1.2"')
    + glass(6, 43, 48, 9, 4) + r(9, 44.6, 5, 5.4, "l3", .5) + r(27, 44.6, 5, 5.4, "l1", .5) + r(57, 41, 12, 13, "sh2", 1) + glass(58, 42, 10, 12, 1) + r(56, 53.2, 14, 1.2, "kb2", .5) + crate(44.5, 56.6, "l1") + person(71.5, 58.4, "l2", "l7") + r(73.4, 52.4, 2.6, 3.4, "l9", .4)
    + car(8, 66, -90, "a2", .95) + car(70, 66, -90, "a3", .95) + ln("M19,62 h7 l5,19 h21 l5,-15 h-28 M31,81 l-2,5 h24", "l4", 3.6) + ln("M36,66v15M43,66v15M50,66v15M29,71h27M30.5,76h24", "l4", 1.2) + ln("M19,62 h7", "l1", 4.4) + c(32, 90, 3.2, "l4") + c(32, 90, 1.2, "ik") + c(50, 90, 3.2, "l4") + c(50, 90, 1.2, "ik"),
  14: () => bx(4, S, 54, 26, 38, "wb", "sr") + ac(9, 30) + r(30, 31, 9, 7, "rn", 1) + r(31.5, 32.5, 6, 4, "hl") + [8, 21, 34, 47].map((x, k) => r(x - .8, 56.2, 9.6, 11.6, "sh2", 1) + r(x, 57, 8, 10, ["l3", "l5", "l6", "l2"][k], 1) + (k % 2 ? p([[x + 1, 66], [x + 3.4, 61], [x + 4.6, 63], [x + 5.8, 60], [x + 7, 66]], "ik") + c(x + 2.4, 59.4, 1, "l4") : fig(x + 4, 60.4)) + r(x, 57, 8, 2, "hl2", 1)).join("") + door(17, S) + door(31, S)
    + p([[18, S], [39, S], [42, S + 5.4], [15, S + 5.4]], "l1") + ln(P`M13.5,${S - 3}q3.5,3.5 7,0M36.5,${S - 3}q3.5,3.5 7,0`, "l1", .7) + [13, 43].map(x => r(x, S - 3.6, 1, 7.6, "l3") + c(x + .5, S - 4, 1.1, "l3")).join("") + person(48.5, S + 3.6, "l2") + person(53.5, S + 4.2, "l3", "ik")
    + glow(30, 74, 34) + r(0, 68, 62, 9, "l4", 2) + r(0, 68, 62, 1.3, "sr", .6) + r(0, 75.7, 62, 1.3, "sr", .6) + an("marq", 3.6, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => c(4.5 + k * 6.6, 72.5, 1.8, "bl")).join(""))
    + (SH.push(r(62, 30, 14, 62, "shd")), "") + r(58, 20, 14, 54, "sr", 3) + r(59.5, 21.5, 3, 51, "hl", 1.5) + [0, 1, 2, 3, 4].map(k => c(65, 32 + k * 8.5, 2.4, "bl")).join("")
    + c(65, 14, 12, "l8") + c(65, 14, 10.4, "hl") + c(65, 14, 2, "ik") + [0, 1, 2, 3, 4].map(k => c(65 + 6.6 * Math.cos(k * 1.2566 - 1.57), 14 + 6.6 * Math.sin(k * 1.2566 - 1.57), 2.7, "ik")).join("") + pa("M65,2a12,12 0 0 1 0,24v-1.6a10.4,10.4 0 0 0 0,-20.8z", "sh"),
  15: () => bx(6, S, 64, 26, 32, "we", "sr") + ac(12, 36) + sky(30, 36.5, 12, 6) + r(6, 58, 64, 5, "sr") + tx(38, 62.2, "GYM", 4.4, "tw", ' letter-spacing="2"') + glass(9, 66, 58, 7, 0) + glass(9, 77, 21, 10, 0) + glass(46, 77, 21, 10, 0) + fig(15, 79.4) + fig(24, 79.4) + fig(53, 79.4) + r(58, 82, 6.4, 1.2, "ik", .5) + r(57.6, 80.6, 1.6, 4, "ik", .5) + r(63.2, 80.6, 1.6, 4, "ik", .5) + door(32, S, 12, 14)
    + [0, 1, 2, 3].map(k => r(19.6 + k * 12.6, 63, 1.4, 10, "wc")).join("") + (SH.push(r(12, 34, 58, 8, "shd")), "")
    + r(12, 19.5, 52, 6, "l0", 2) + r(12, 19.5, 52, 1.8, "hl2", .9) + r(4, 5, 9, 35, "l0", 3) + r(14, 10, 7, 25, "l1", 3) + r(55, 10, 7, 25, "l1", 3) + r(63, 5, 9, 35, "l0", 3) + [5.3, 15, 56, 64.3].map(x => r(x, x > 10 && x < 60 ? 12 : 7.5, 1.6, x > 10 && x < 60 ? 21 : 30, "hl2", .8)).join("") + tl("M32,19.5v6M35,19.5v6M38,19.5v6M41,19.5v6M44,19.5v6", .6)
    + bike(53, S + 4) + bike(63, S + 4.6, "l2") + person(13, S + 4, "l5", "l3"),
  // --- right column
  25: () => (SH.push(el(66, 90, 12, 4, "shd")), "") + bx(4, S, 44, 22, 28, "wf", "sb", { rt: "gable" }) + tl("M5.2,68h41.2M5.2,74h41.2M5.2,80h41.2M5.2,86h41.2") + tx(16.5, 68.2, "SURF", 5.4, "lb", ' letter-spacing=".6"') + wins([[9, 70.5, 14, 9.5]]) + r(6.2, 70, 2.2, 10.5, "l2", .5) + r(23.6, 70, 2.2, 10.5, "l2", .5) + door(32, S)
    + c(28.8, 66, 2.5, "l1") + c(28.8, 66, 1.1, "wf") + el(44, 76, 3.6, 13, "l3") + r(43.3, 64, 1.4, 24, "l4") + el(50.2, 78.5, 3.2, 11, "l5") + r(49.6, 68, 1.2, 21, "l4") + r(47.4, 80, 5.6, 1.4, "l4")
    + el(62, 46, 11.5, 42, "l1") + pa("M62,4 C57,16 54,32 54,46 C54,60 57,76 62,88 Z", "hl2") + r(61, 5, 2, 82, "l4") + r(51.5, 60, 21, 5, "l4") + r(52.4, 67, 19.2, 1.4, "l4") + p([[62, 76], [65, 85], [62, 83.5]], "ik")
    + star(70, 93, 2.6, "l1") + c(8, 94, 1.1, "l6") + c(11, 95, 1.1, "l6") + ln("M30,95q4,-1.5 8,0", "sh", .8),
  26: s => (s ? r(0, 0, 76, 96, "se", 6) : "") + wave(60, 8, 5.6) + wave(8, 88, 7) + gull(66, 36) + r(0, 44, 72, 6, "wf") + r(0, 49, 72, 1.5, "sh") + [[24, 18, 26], [52, 18, 26], [24, 50, 26], [52, 50, 26]].map(q => r(q[0], q[1], 5, q[2], "wf") + r(q[0] + 3.6, q[1], 1.4, q[2], "sh")).join("")
    + tl("M6,44v5M12,44v5M18,44v5M36,44v5M42,44v5M48,44v5M60,44v5M66,44v5M24,24h5M24,30h5M24,36h5M52,24h5M52,30h5M52,36h5M24,56h5M24,62h5M24,68h5M52,56h5M52,62h5M52,68h5")
    + [[26.5, 19.5], [54.5, 19.5], [26.5, 74.5], [54.5, 74.5], [2, 46]].map(q => c(q[0], q[1], 1.3, "dk")).join("") + r(60, 44.4, 4, 4, "l9", .5) + r(64.6, 45.2, 3.2, 3.2, "l7", .5)
    + c(66, 22, 1.9, "l1") + c(66, 21.4, .8, "wt") + c(67, 70, 1.9, "l1") + c(67, 69.4, .8, "wt") + el(66, 84, 3.2, 6.5, "l7") + el(66, 84, 2, 5, "l9") + r(63.4, 83.4, 5.2, 1, "l7")
    + at(8, 34, 1.5, an("bob", 4.6, boat(0, 0))) + at(36, 34, 1.5, an("bob", 5.8, boat(0, 0, "l1"))) + at(8, 76, 1.5, an("bob", 5.2, boat(0, 0, "l3"))) + at(36, 76, 1.5, an("bob", 6.4, boat(0, 0, "l2"))) + c(70, 47, 2.4, "dk") + glow(70, 47, 20) + c(70, 47, 1.4, "bl"),
  28: () => r(74, 0, 34, 96, "rd") + r(75.4, 0, .8, 96, "lnm") + r(105.8, 0, .8, 96, "lnm") + [4, 22, 76].map(y => r(90.2, y, 1.6, 12, "lnm")).join("") + [78, 84, 96, 102].map(x => r(x, 86, 2.6, 8, "lnm")).join("")
    + ln("M76.5,6V94M105.5,6V94", "bl", 1.6, ' stroke-dasharray="0 11" class="ct-k ct-k-bl ct-nl"').replace('class="ct-k ct-k-bl" ', "")
    + (SH.push(p([[65, 9], [72.6, 11.4], [72.6, 14], [65, 15]], "shd")), "") + r(63.6, 8, 1, 16, "l8") + p([[64.6, 8], [72, 9.4], [72, 11.6], [64.6, 13]], "l1") + r(66.4, 8.4, 1.8, 4.4, "wt") + r(69.8, 9, 1.4, 3.2, "wt")
    + bx(34, 70, 16, 12, 44, "wd", "rn") + wins([[40, 36, 4, 5], [40, 48, 4, 5]]) + r(39.5, 62, 5, 8, "door", .6) + (SH.push(r(34, 20, 24, 12, "shd")), "") + r(28, 25, 28, 1.6, "l8", .8) + r(30, 14, 24, 12, "win", 2) + r(30, 14, 24, 4, "hl2", 2) + ln("M36,14v12M42,14v12M48,14v12", "mul", .8) + r(29, 9, 26, 6, "rn", 2) + r(31, 10.2, 22, 1.4, "hl", .7) + r(41.3, 1, 1.4, 9, "l8") + el(35, 8.4, 3.4, 1.4, "l8") + r(34.6, 5.6, .8, 3, "l8") + c(42, 2.5, 2.2, "l1") + `<g class="ct-nl"><circle class="ct-an-blink" cx="42" cy="2.5" r="10" fill="url(#ct-gr)"/></g>`
    + bx(28, 94, 42, 16, 14, "wc", "rn", { win: [1, 5, 5, 6], wt: 4 }) + sky(52, 66, 13, 5.4)
    + (SH.push(r(55, 74.6, 18, 4, "shd", 1)), "") + r(54, 73, 5.4, 4, "l3", 1) + r(55, 73.6, 2.4, 1.6, "cg") + r(60.6, 73.8, 5, 3.2, "l8", .6) + r(61.2, 72.6, 1.8, 1.8, "l1", .3) + r(63.4, 72.2, 1.8, 2.2, "l2", .3) + r(66.8, 73.8, 5, 3.2, "l8", .6) + r(67.6, 72.4, 3, 2, "l7", .3)
    + (SH.push(p([[96, 46], [118, 60], [118, 64], [96, 57], [74, 64], [74, 60]], "shd")), "")
    + r(79.4, 39, 3.4, 8, "l8", 1.7) + r(99.2, 39, 3.4, 8, "l8", 1.7) + p([[91, 34], [113, 49], [113, 54], [91, 46], [69, 54], [69, 49]], "l4") + p([[91, 43], [113, 51.5], [113, 54], [91, 46], [69, 54], [69, 51.5]], "sh") + p([[91, 58], [101, 66], [101, 69], [91, 66], [81, 69], [81, 66]], "l5") + el(91, 42, 5, 25, "l4") + pa("M91,17 A5,25 0 0 1 91,67 Z", "sh") + el(91, 23, 2.6, 3, "win")
    + ln("M89,30V54M93,30V54", "ik", .9, ' stroke-dasharray="0 2.8" opacity=".7"') + r(90.4, 56, 1.2, 11, "l1", .6) + nl(69.5, 51.5, 1.2, "#ff3b30") + nl(112.5, 51.5, 1.2, "#3fe07f"),
  29: () => bx(12, 56, 52, 24, 24, "wc", "sg", { rt: "hip", win: [1, 2, 8, 8], wt: 6, door: 21.5 }) + chim(49, 13) + r(4, 60, 68, 34, "tr", 7) + r(5, 60.6, 66, 3, "tr2", 3) + r(7, 63, 62, 28, "g", 5) + r(7, 63, 27, 7, "hl") + r(7, 77, 27, 7, "hl") + r(42, 63, 27, 7, "hl") + r(42, 77, 27, 7, "hl") + r(34, 56, 8, 38, "pth")
    + el(20, 77, 11, 10, "g2") + el(56, 77, 11, 10, "g2") + [[14, 73, "l1"], [22, 71, "l3"], [26, 79, "l6"], [17, 82, "l3"], [20, 77, "l1"], [25, 73.5, "wt"], [13, 78.5, "l6"], [22, 84, "wt"], [50, 73, "l6"], [58, 71, "l1"], [62, 79, "l3"], [53, 82, "l1"], [56, 77, "l6"], [51, 77.5, "wt"], [61, 74, "wt"], [58, 83.5, "l3"]].map(q => c(q[0], q[1], 2.3, q[2]) + c(q[0], q[1], .8, q[2] === "l3" ? "l1" : "l3")).join("")
    + c(38, 77, 5.4, "kb2") + c(38, 77, 3.8, "pool") + c(38, 77, 1.1, "wt") + r(31.6, 90.6, 1.8, 4.6, "wt", .5) + r(42.6, 90.6, 1.8, 4.6, "wt", .5) + r(33.4, 92, 9.2, 1.2, "wt") + r(45.8, 89.4, 3, 2.4, "l1", .6) + r(46.9, 91.8, .8, 3, "ik") + [6.5, 69.5].map(x => c(x, 62, 3.4, "tr") + c(x - .8, 61.2, 1.8, "tr2") + c(x, 92, 3.4, "tr") + c(x - .8, 91.2, 1.8, "tr2")).join("") + tree(70, 44, 6),
  30: () => bx(18, 46, 46, 22, 20, "wc", "sg", { rt: "hip", win: [1, 3, 7, 7], wt: 6 }) + chim(24, 8) + glow(38, 73, 40, "gb") + r(5, 54, 62, 38, "l4", 11) + r(5, 54, 62, 38, "k k-sh", 11, ' stroke-width=".8"') + r(9, 58, 54, 30, "pool", 8) + r(12, 61, 48, 24, "hl", 6) + pa("M9,66v14h4.5v-14z", "hl2") + pa("M13.5,68v10h3.5v-10z", "hl") + r(22, 64, 14, 1.6, "hl2", .8) + r(38, 79, 16, 1.6, "hl2", .8) + nl(14, 62, 1.2, "#eaffff") + nl(58, 84, 1.2, "#eaffff")
    + c(46, 68, 4.4, "l1") + `<circle cx="46" cy="68" r="3.2" class="ct-k ct-k-wt" stroke-width="2.4" stroke-dasharray="2.5 2.5" style="stroke-linecap:butt"/>` + c(46, 68, 2, "pool") + c(25, 80, 2.8, "l3") + pa("M25,77.2a2.8,2.8 0 0 1 0,5.6z", "l1") + c(25, 80, .9, "wt") + c(32, 71, 1.9, "skin") + pa("M30.1,70.8a1.9,1.9 0 0 1 3.8,0z", "tk") + ln("M28.5,73.5q3.5,2 7,0", "wt", .8)
    + (SH.push(r(1.5, 72.5, 11, 3.4, "shd")), "") + r(0, 71, 11, 3.4, "wt", .8) + r(0, 71, 3, 3.4, "l8", .8) + ln("M52,58 v-6 M58,58 v-6", "l8", 1.8) + ln("M52,54.5h6", "l8", 1)
    + lounger(69.5, 56, "sg") + lounger(69.5, 80, "sg") + r(69.5, 86, 5, 2, "l1") + parasol(72, 74, "l3", 6) + [57.5, 89.5].map(y => c(7.4, y, 3.2, "tr") + c(6.6, y - .8, 1.7, "tr2")).join(""),
  31: s => (s ? r(58, 0, 18, 96, "se") : "") + wave(62, 20) + palm(12, 14) + r(45, 68, 14, 23, "l9") + tl("M45,73h14M45,78h14M45,83h14M45,88h14") + bx(4, S, 40, 20, 22, "wd", "rw") + glass(8, 73, 32, 11, 3) + r(8, 84, 32, 1.2, "sh2") + nl(6, 71, 1) + nl(42, 71, 1) + glow(24, 84, 20)
    + r(58, 75, 10, 3.4, "wf") + tl("M61,75v3.4M64.5,75v3.4") + (SH.push(r(46, 68, 14, 8, "shd")), "") + lounger(50, 76, "l5") + bx(12, 66, 46, 20, 22, "wc", "sg") + lounger(17, 27, "l4") + lounger(24, 27, "l4") + parasol(36, 33, "l3", 5.5) + sky(45, 28, 10, 7)
    + glass(16, 49, 38, 12, 3) + r(16, 61, 38, 1.2, "sh2") + r(44, 66, 16, 2, "l4") + r(46, 60.5, 14, 5.5, "hl2") + ln("M46,60.5h14M46,60.5v5.5M53,60.5v5.5M60,60.5v5.5", "rl", .7) + at(66, 70, .9, boat(0, 0)) + el(51, 94, 6.5, 1.5, "l3") + c(51, 94, .9, "ik"),
  // --- corners (150 x 150, origin = the cell)
  0: () => (SH.push(r(54, 100, 96, 6, "shd")), "") + r(47.5, 101.5, 9, 4, "dk", 1.5) + r(137.5, 101.5, 9, 4, "dk", 1.5) + r(50, 72, 4, 32, "l8") + r(140, 72, 4, 32, "l8") + r(52, 72, 2, 32, "sh") + r(142, 72, 2, 32, "sh")
    + r(51.3, 26, 1.4, 20, "l8") + r(141.3, 26, 1.4, 20, "l8") + p([[52, 44], [52, 30], [66, 34.5], [52, 39]], "l1") + p([[142, 44], [142, 30], [128, 34.5], [142, 39]], "l3")
    + ln("M52,27Q97,43 142,27", "ik", .5) + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => { const t = k / 10, x = 52 + 90 * t, y = 27 + 32 * t * (1 - t); return p([[x - 2.6, y], [x + 2.6, y], [x, y + 5.4]], ["l1", "l3", "l2", "l6", "l5"][k % 5]) }).join("")
    + ln("M142,26L133,17M142,26L139,11M142,26L146,18", "ik", .4) + el(132, 13.5, 3.6, 4.4, "l1") + el(139, 7.5, 3.6, 4.4, "l3") + el(146.2, 14.5, 3.6, 4.4, "l2") + [[130.8, 12], [137.8, 6], [145, 13]].map(q => c(q[0], q[1], 1, "hl2")).join("")
    + r(46, 44, 100, 34, "l5", 7) + r(49, 47, 94, 28, "hl", 5) + r(50.5, 48.5, 91, 25, "k k-l4", 4, ' stroke-width=".9" stroke-dasharray="2.2 2.2" opacity=".75"') + tx(96, 71, "START", 28, "tw") + [50, 142].map(x => c(x, 49, 1.3, "l8") + c(x, 73, 1.3, "l8")).join("")
    + r(49.5, 85, 93, 16, "dk", 1) + [...Array(26)].map((_, n) => r(50.5 + (n % 13) * 7, 86 + (n > 12 ? 7 : 0), 7, 7, (n + (n > 12 ? 1 : 0)) % 2 ? "l4" : "dk")).join("")
    + (SH.push(el(74, 141, 16, 4, "shd")), "") + c(73.5, 131.5, 14, "l7") + c(72, 129, 14, "l9") + c(70, 126, 14, "l3") + c(70, 126, 10.5, "hl2") + c(70, 126, 10.5, "sh") + star(70, 126.3, 6, "l3") + pa("M59,117a14,14 0 0 1 9,-5", "k k-hl", ' stroke-width="1.6"') + pa("M88,112l1.2,3.3l3.3,1.2l-3.3,1.2l-1.2,3.3l-1.2,-3.3l-3.3,-1.2l3.3,-1.2z", "l3") + tx(112, 135, "+25", 26, "lb")
    + cone(44, 108) + cone(147, 108),
  8: () => p([[84, 50], [128, 10], [148, 30], [96, 74]], "rd") + rot(-42.3, 116, 40, r(92, 39.4, 46, 1.2, "lnm", 0, ' opacity=".6"')) + c(58, 82, 40, "kb") + c(58, 82, 38, "rd") + `<circle cx="58" cy="82" r="26.5" class="ct-k ct-k-lnm" stroke-width=".9" stroke-dasharray="5 5" opacity=".5"/>` + c(58, 82, 16, "kb") + `<circle cx="58" cy="82" r="15" class="ct-k ct-k-l4" stroke-width="2" stroke-dasharray="2.35 2.36" style="stroke-linecap:butt"/>` + c(58, 82, 14, "g") + c(48, 91, 1.2, "l3") + c(52, 93.5, 1.2, "l6") + c(66, 92, 1.2, "l3") + c(57, 71, 1.2, "l6")
    + ["a1", "a4", "a3", "a2", "a6", "a5", "a1", "a4"].map((cl, k) => { const a = k * Math.PI / 4 + .2; return car(58 + 26.5 * Math.cos(a), 82 + 26.5 * Math.sin(a), a * 180 / Math.PI + 90, cl, .92) }).join("")
    + car(104, 40, -42, "a3", .92) + car(122, 24, -42, "a2", .92) + c(94.5, 49.5, 2.2, "smk") + c(91, 53, 1.5, "smk") + ln("M27,47q-2.5,-3 -.5,-6.5M23,49.5q-4,-5 -1,-10.5", "l3", 1.1)
    + tree(53, 80, 7) + r(62, 72, 7, 18, "dk", 2) + glow(65.5, 76.5, 12, "gr") + c(65.5, 76.5, 2.4, "l1") + c(65.5, 81, 1.8, "ik") + c(65.5, 85.5, 1.8, "ik")
    + r(74.4, 34, 1.2, 9, "l8") + p([[67.5, 36], [75, 23], [82.5, 36]], "l1") + p([[70.4, 34.4], [75, 26.4], [79.6, 34.4]], "l4") + r(74.5, 28.8, 1, 3.2, "ik") + c(75, 33.2, .6, "ik") + person(63, 41, "l3", "l1") + cone(88, 44) + cone(99, 34) + cone(110, 24)
    + tx(8, 140, "TRAFFIC JAM", 22, "lb", ' textLength="134" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"'),
  16: () => el(34, 46, 18, 7, "hl") + el(84, 104, 20, 6, "hl") + `<ellipse cx="58" cy="76" rx="43" ry="30" class="ct-k ct-k-pth" stroke-width="5"/>` + ln("M90,96L111,111", "pth", 5)
    + tx(8, 27, "CITY PARK", 22, "lb", ' textLength="104" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"') + tree(14, 50, 9) + tree(102, 48, 9) + tree(13, 98, 9) + tree(103, 100, 9) + tree(58, 37, 5)
    + [[10, 76], [106, 76]].map(([x, y]) => el(x, y, 5.5, 9, "g2") + c(x - 1, y - 5, 1.6, "l1") + c(x + 1.4, y - 1, 1.6, "l6") + c(x - 1.4, y + 2.6, 1.6, "l3") + c(x + 1, y + 6, 1.6, "l1")).join("")
    + glow(58, 76, 44, "gb") + el(58, 76, 35, 23, "kb2") + el(58, 76, 32, 20, "pool") + el(54, 71, 20, 9, "hl") + c(41, 73, 2.6, "g2") + c(46, 84, 2.2, "g2") + c(76, 81, 2.4, "g2") + c(46.4, 83.6, .9, "l6") + duck(66, 68) + duck(71.5, 71) + ln("M62,70.5h3M67,73.5h3.5", "wt", .6)
    + c(58, 75, 5, "kb2") + c(58, 75, 3, "l4") + c(58, 75, 1.2, "pool") + ln("M54,69.5q1,-3 2.5,-.5M62,69.5q-1,-3 -2.5,-.5M58,68v-3.5", "wt", .8)
    + bench(51, 111) + person(60, 110.5, "l6", "l7") + r(24, 100, 11, 8, "l1", .6) + ln("M27.7,100v8M31.3,100v8M24,104h11", "wt", .7) + r(36.4, 104, 3.4, 2.8, "l7", .6) + person(84, 58, "l2", "l3") + ln("M86,50L96,37", "ik", .4) + p([[96, 31.5], [99, 36], [96, 41.5], [93, 36]], "l1") + p([[96, 31.5], [99, 36], [96, 36]], "hl2") + ln("M96,41.5q-1.5,2 0,3.5q1.5,1.5 0,3.5", "l1", .6)
    + [[25, 56], [91, 97]].map(q => glow(q[0], q[1], 16) + c(q[0], q[1], 1.8, "dk") + c(q[0], q[1], 1.1, "bl")).join(""),
  24: s => (s ? pa("M0,-3H153V153H148L140,130L100,62L50,34L0,26Z", "se") : "") + p([[2, 128], [22, 148], [92, 80], [72, 60]], "rd") + rot(-44, 47, 104, r(22, 103, 50, 1.8, "lnm")) + ln("M41,101q-9,1 -13,13M49,108q-9,1 -13,13", "sh2", 1.4)
    + p([[66, 62], [70, 58], [96, 82], [92, 86]], "l4") + p([[66, 62], [70, 58], [76, 63.5], [72, 67.5]], "l1") + p([[79, 74], [83, 70], [89, 75.5], [85, 79.5]], "l1") + `<g class="ct-nl"><circle class="ct-an-blink" cx="81" cy="72" r="9" fill="url(#ct-gr)"/></g>` + c(81, 72, 1.3, "l3")
    + car(46, 104, -44, "a3", 1.15) + cone(63, 60) + cone(100, 92) + palm(18, 60) + r(27, 44, 6.5, 12, "l6", 1) + r(27, 47, 6.5, 1.4, "wt") + r(27, 51.5, 6.5, 1.4, "wt") + parasol(41, 46, "l3", 7) + star(58, 53, 2.6, "l1")
    + el(36, 81, 2.6, 1.8, "l1") + c(33.2, 79.6, 1, "l1") + c(38.8, 79.6, 1, "l1") + ln("M33.8,82.5l-1.5,1.2M38.2,82.5l1.5,1.2", "l1", .6)
    + `<ellipse cx="133" cy="63" rx="9" ry="5" class="ct-k ct-k-fm" stroke-width=".9"/><ellipse cx="133" cy="63" rx="5.5" ry="3" class="ct-k ct-k-fm" stroke-width=".9"/>` + rot(-20, 133, 62, r(129, 59.5, 8, 5, "a2", 1.8) + r(130.5, 60.3, 5, 3.4, "hl2", 1)) + c(141, 55, 1, "wt") + c(143.5, 52, .7, "wt")
    + r(116.5, 104, 3, 20, "l8") + c(118, 92, 16, "l4") + c(118, 92, 13.5, "l2") + pa("M108.5,82.5a13.5,13.5 0 0 1 19,0a20,20 0 0 0 -19,0z", "hl2") + ln("M112,100 V89 a6,6 0 0 1 12,0 V96 M119.5,92 l4.5,5 l4.5,-5", "l4", 3.4)
    + tx(58, 28, "WRONG", 22, "lb", ' textLength="84" lengthAdjust="spacingAndGlyphs" style="text-anchor:start"') + tx(100, 51, "TURN", 22, "lb"),
}
D[2] = D[18] = () => use("kiosk", 0, 19, "", 1.2)
D[27] = () => use("kiosk", 0, 0, "", 1.05)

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
const SITES = { y: [[462, 713], [632, 736], [494, 792]], o: [[238, 736], [372, 736], [284, 792]], r: [[231, 662], [307, 662], [368, 662]], p: [[281, 330], [414, 330], [562, 330]], b: [[646, 294], [738, 294], [700, 330]], g: [[754, 638], [742, 758], [740, 706]] }
const GROW = { r: [16, 40, 64], p: [14, 28, 44], o: [12, 20, 28], y: [11, 18, 27], g: [11, 17, 25], b: [10, 16, 24] }
// District names: the two southern ones along the bottom; the others stand up the left and right
// edges (a = angle), where the panel leaves them in view.
const LABELS = [["o", 300, 810, "SHOPPING ST"], ["y", 560, 810, "OLD TOWN"],
  ["p", 212, 318, "CITY CENTRE", -90], ["r", 212, 590, "DOWNTOWN", -90], ["b", 788, 318, "BEACHFRONT", 90], ["g", 788, 640, "VILLA HILL", 90]]
// Batched drawing: within one band, everything of a kind shares a single <path>. z (one character: 0-9, then a-z) orders the kinds.
let QB = {}, MSH = "", MR = Math.random
const qa = (z, at, d) => { const k = z + at; QB[k] = (QB[k] || "") + d }
const qflush = () => { const s = Object.keys(QB).sort().map(k => `<path ${k.slice(1)} d="${QB[k]}"/>`).join(""); QB = {}; return s }
const qr = (z, cl, x, y, w, h) => qa(z, `class="ct-${cl}"`, `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`)
const qp = (z, cl, pts) => qa(z, `class="ct-${cl}"`, "M" + pts.map(q => f(q[0]) + "," + f(q[1])).join("L") + "z")
const qd = (z, cl, sw, x, y) => qa(z, `class="ct-k ct-k-${cl}" stroke-width="${sw}"`, `M${f(x)},${f(y)}h0`)
const ql = (z, cl, sw, d) => qa(z, `class="ct-k ct-k-${cl}" stroke-width="${sw}"`, d)
const qw = (z, cl, sw, x, y, len) => qa(z, `class="ct-${cl}" stroke-width="${sw}"`, `M${f(x)},${f(y)}h${f(len)}`)
const zc = (z, k) => String.fromCharCode(z.charCodeAt(0) + k)
const mshadow = (x, g, w, d, h) => { const sx = h * .3, sy = h * .2; MSH += "M" + [[x + w, g - d], [x + w + sx, g - d + sy], [x + w + sx, g + sy], [x + sx, g + sy], [x, g]].map(q => f(q[0]) + "," + f(q[1])).join("L") + "z" }
// roof furniture for the flat roofs: air conditioners, stair heads, skylights, water tanks (z = the layers to use)
let GR = Math.random
function gear(X, Y, W, D, z = 5, n = W > 44 ? 3 : 2) {
  for (let i = 0; i < n; i++) {
    const x = Math.round(X + 4 + (W - 15) * (i + GR() * .7) / n), y = Math.round(Y + 3 + GR() * Math.max(0, D - 10.5)), k = Math.floor(GR() * 4), a = String(z), b = String(z + 1), t = String(z + 2)
    if (k === 0) { qr(a, "sh2", x + 1.2, y + 1.4, 6, 4); qr(b, "mwh", x, y, 6, 4); qd(t, "ms", 2.2, x + 2.1, y + 2) }
    else if (k === 1) { qr(a, "sh2", x + 1.6, y + 1.8, 7, 5); qr(b, "mw", x, y + 2.2, 7, 2.8); qr(t, "mn", x, y, 7, 2.4) }
    else if (k === 2) { qr(b, "mgl2", x, y, 8, 4.6); qr(t, "hl2", x, y, 8, 1.3) }
    else { qd(a, "shd", 5, x + 3.7, y + 3.5); qd(b, "kb2", 5, x + 2.5, y + 2.4); qd(t, "mwh", 2, x + 2, y + 1.9) }
  }
}
// a building in the middle: wall, rows of windows (dashed strokes), roof. o.rt: g = ridge east-west, n = ridge north-south, h = hip, else flat.
// Returns where its window rows are, for the lights that come and go at night.
function mbx(x, g, w, d, h, rc, o = {}) {
  const wt = g - h, zb = o.zb || 0, Z = n => String(zb + n), top = wt - d, sm = o.sm, pit = sm ? 7 : 9, on = sm ? 3 : 4, rh = sm ? 6.5 : 8, ys = []
  if (!o.ns) mshadow(x, g, w, d, h)
  qr(Z(1), o.wl || "mw", x, wt, w, h)
  const rows = o.rows ?? 9, n = Math.floor((w - 4 - on) / pit) + 1, len = (n - 1) * pit + on, x0 = x + (w - len) / 2
  if (n > 0) for (let i = 0; i < rows; i++) {
    const y = wt + (sm ? 3.6 : 5.5) + i * rh; if (y > g - (o.aw ? 11 : 2.5)) break
    qw(Z(2), sm ? "nc" : "na", sm ? 3 : 4.4, x0, y, len); ys.push(y)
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
  } else { qr(Z(4), "hl", X + 1.5, Y + 1.5, W - 3, D - 3); if (!zb && !o.ng && w >= 24 && d >= 14) gear(X, Y, W, D) }
  return { x0, len, ys }
}
// a perimeter block round a green courtyard (footprint w x D)
function pblock(x, g, w, D, h, rc, wing = 13, wl = "mw") {
  const top = g - D - h, ix = x + wing, iy = top + wing, iw = w - 2 * wing, ih = D - 2 * wing
  mshadow(x, g, w, D, h); qr("1", wl, x, g - h, w, h)
  const n = Math.floor((w - 8) / 9) + 1, len = (n - 1) * 9 + 4
  for (let i = 0; i * 8 + 8 < h; i++) { const y = g - h + 5.5 + i * 8; qw("2", "na", 4.4, x + (w - len) / 2, y, len); qw("2", "nb" + (1 + (i + n) % 2), 4.4, x + (w - len) / 2, y, len) }
  qr("3", rc, x, top, w, D); qr("4", "hl", x + 1.5, top + 1.5, w - 3, D - 3); gear(x, top - 1, w, wing + 3, 5, 2)
  qr("5", wl, ix, iy, iw, Math.min(h, ih)); qr("6", "sh", ix, iy, iw, Math.min(h, ih)); qw("6", "na", 4.4, ix + 3, iy + 5.5, iw - 6)
  if (ih > h) { qr("5", "mpk", ix, iy + h, iw, ih - h); qd("7", "mt1", 9, ix + iw * .3, iy + h + (ih - h) * .55); qd("8", "mt2", 5, ix + iw * .3 - 1.2, iy + h + (ih - h) * .55 - 1.3); if (iw > 40) { qd("7", "mt1", 8, ix + iw * .72, iy + h + (ih - h) * .45); qd("8", "mt2", 4.5, ix + iw * .72 - 1.1, iy + h + (ih - h) * .45 - 1.2) } }
}
// A house or shop of the two southern districts, drawn big enough to read on a phone.
// o.t "f" = gable to the street, else eaves to the street; o.aw = awning colour (a shop); o.d = roof depth; o.k varies the windows.
let WIN = []
function hs(x, g, w, h, rc, o = {}) {
  const wl = o.wl || "mw", wt = g - h, cx = x + w / 2, k = o.k || 0, e = 1.5
  const win = (y, wh, skip = -1) => { const n = Math.max(2, Math.round((w - 8) / 10)), gx = (w - n * 4.6) / (n + 1); for (let j = 0; j < n; j++) if (j !== skip) { qr("2", (j + k) % 3 ? "mwin" : "mwo", x + gx + j * (4.6 + gx), y, 4.6, wh); WIN.push([x + gx + j * (4.6 + gx), y, wh, (j + k) % 3]) } }
  if (o.t === "f") {
    const pk = o.pk ?? Math.round(w * .28), d = o.d ?? 8, sl = e * pk / (w / 2)
    mshadow(x, g, w, d, h + pk * .5)
    qp("1", wl, [[x, g], [x + w, g], [x + w, wt], [cx, wt - pk], [x, wt]])
    qr("2", k % 2 ? "mwo" : "mwin", cx - 2.2, wt - pk * .5, 4.4, 4.4)
    const L = [[x - e, wt + sl], [cx, wt - pk], [cx, wt - pk - d], [x - e, wt - d + sl]], Rr = [[x + w + e, wt + sl], [cx, wt - pk], [cx, wt - pk - d], [x + w + e, wt - d + sl]]
    qp("3", rc, L); qp("3", rc, Rr); qp("4", "hl", L); qp("4", "sh2", Rr); qr("5", "hl2", cx - .8, wt - pk - d, 1.6, d)
    if (k % 3 !== 1) { const a = x + w * .2, b = wt - pk * .45 - d * .62; qr("6", wl, a, b, 2.8, 4.6); qr("7", "sh2", a + 1.4, b, 1.4, 4.6); qr("7", "mn", a - .5, b - .9, 3.8, 1.4) }
  } else {
    const d = o.d ?? 13, X = x - e, W = w + 2 * e, Y = wt - d, D = d + e
    mshadow(x, g, w, d, h)
    qr("1", wl, x, wt, w, h)
    qr("3", rc, X, Y, W, D); qr("4", "hl", X, Y, W, D / 2); qr("4", "sh", X, Y + D / 2, W, D / 2); qr("5", "hl2", X, Y + D / 2 - .8, W, 1.6); qr("5", "sh2", X + W - 1.3, Y, 1.3, D)
    if (k % 3 !== 1) { const a = x + w * (k % 2 ? .24 : .7), b = Y + 1.6; qr("6", wl, a, b, 2.8, 4.6); qr("7", "sh2", a + 1.4, b, 1.4, 4.6); qr("7", "mn", a - .5, b - .9, 3.8, 1.4) }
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

/* ---------- city life ----------
   What moves in the middle (the "lively" setting; see city.css). Chrome moves a direct child of the <svg> without
   repainting the board, and nothing deeper, so every moving thing is one root element. They come in three runs,
   so the still picture stays in a few layers: LW on the water (under the bridges), LA on the ground (under the
   roofs and the trees), LB over everything. A moving thing never sits in a <g transform>: its place is --m. */
let LW = "", LA = "", LB = "", NAMES = ""
const lv = (kind, body, style) => `<g class="ct-lv ct-lv-${kind}" style="${style}">${body}</g>`
const ph = (d, t) => f(((d % t) + t) % t - t) // a phase: d seconds into a cycle of t
// someone strolling to (x + dx, y + dy) and back
const walker = (x, y, dx, dy, cl, t, d = 0) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.6" class="ct-lv ct-lv-walk ct-${cl}" style="--dx:${dx}px;--dy:${dy}px;--t:${t}s;--d:${ph(d, t)}s"/>`
// someone on a bicycle, likewise (v = up and down the board)
const rider = (x, y, dx, dy, cl, t, d = 0) => `<use href="#ct-cy" class="ct-lv ct-lv-walk ct-${cl}" style="--m:translate(${f(x)}px,${f(y)}px)${dy ? " rotate(90deg)" : ""};--dx:${dy || dx}px;--dy:0px;--t:${t}s;--d:${ph(d, t)}s"/>`
// a car or a bus on a street: it drives (a = heading) sx on, waits there, drives on to ex and is gone; rx = where it stands when nothing moves
const trip = (id, cl, x, y, a, sx, ex, rx, d, t = 40) => `<use href="#ct-${id}" class="ct-lv ct-lv-trip ct-${cl}" style="--m:translate(${x}px,${y}px) rotate(${a}deg);--sx:${sx}px;--ex:${ex}px;--rx:${rx}px;--t:${t}s;--d:${ph(d, t)}s"/>`
// someone who waits at the kerb, crosses while the car waits, and walks on
const crosser = (x, y, dx, dy, cl, d, t = 40) => `<circle cx="${f(x)}" cy="${f(y)}" r="1.6" class="ct-lv ct-lv-cross ct-${cl}" style="--dx:${dx}px;--dy:${dy}px;--t:${t}s;--d:${ph(d, t)}s"/>`
const flag = (x, y, w, h, cl, t, d = 0) => `<path class="ct-lv ct-lv-flag ct-${cl}" d="M${f(x)},${f(y)}l${f(w)},${f(h / 2)}l${f(-w)},${f(h / 2)}z" style="--t:${t}s;--d:${-d}s"/>`
const jet = (x, y, R, t, d = 0) => `<circle cx="${f(x)}" cy="${f(y)}" r="${R}" class="ct-lv ct-lv-jet" style="--t:${t}s;--d:${-d}s"/>`
const gullfly = (x, y, dx, dy, t, d) => lv("glide", `<path d="M1.6,2.6q1.5,-1.6 2.6,.4q1.1,-2 2.6,-.4" class="ct-k ct-k-shd" stroke-width="1"/><path d="M-2.6,-.6q1.5,-1.6 2.6,.4q1.1,-2 2.6,-.4" class="ct-k ct-k-wt" stroke-width="1"/>`, `--m:translate(${x}px,${y}px);--dx:${dx}px;--dy:${dy}px;--t:${t}s;--d:${-d}s`)
sym("mc", `<rect x="-4.6" y="-2.3" width="9.2" height="4.6" rx="2.2"/><rect x="-.3" y="-1.5" width="2.5" height="3" rx=".9" class="ct-ik"/><g class="ct-nl"><path d="M4.2,-2L14,-4.4V4.4L4.2,2z" fill="#ffe9a8" opacity=".22"/><path d="M3.7,-2h1v1.2h-1zm0,2.8h1v1.2h-1z" fill="#fff6c8"/><path d="M-4.7,-2h.8v1.2h-.8zm0,2.8h.8v1.2h-.8z" fill="#ff3b30"/></g>`)
sym("mbus", `<rect x="-7.5" y="-2.6" width="15" height="5.2" rx="1.6"/><rect x="-6" y="-1.6" width="10.4" height="3.2" rx=".8" class="ct-hl2"/><rect x="5" y="-1.9" width="1.5" height="3.8" rx=".6" class="ct-ik"/><g class="ct-nl"><path d="M7,-2.2L17,-4.8V4.8L7,2.2z" fill="#ffe9a8" opacity=".22"/><path d="M6.6,-2.3h1v1.2h-1zm0,3.4h1v1.2h-1z" fill="#fff6c8"/><path d="M-7.6,-2.3h.8v1.2h-.8zm0,3.4h.8v1.2h-.8z" fill="#ff3b30"/><path d="M-5.5,-2.6h9M-5.5,2.6h9" stroke="#ffe9a8" stroke-width=".7" stroke-dasharray="1.6 1.2"/></g>`)
sym("cy", `<path class="ct-k ct-k-ik" stroke-width="1.5" d="M-2.2,0h0M2.2,0h0"/><path class="ct-k ct-k-ik" stroke-width=".5" d="M-2.2,0h4.4"/><circle r="1.4"/>`)
const stall = (x, y, cl, fr) => r(x + 1.6, y + 2.4, 13, 8, "shd") + r(x, y + 5, 13, 3.4, "wf") + ln(`M${x + 2},${y + 7}h9`, fr, 1.8, ' stroke-dasharray="0 3"') + r(x, y, 13, 5.6, cl) + r(x + 2.6, y, 2.6, 5.6, "mwh") + r(x + 7.8, y, 2.6, 5.6, "mwh") + r(x, y + 4.8, 13, .8, "sh2")
const BUTT = ' style="stroke-linecap:butt"'

function middle() {
  const R = MR = rng(11); QB = {}; MSH = ""; GR = rng(5); LW = ""; LA = ""; LB = ""; WIN = []
  const T = [], PL = [], tree = (x, y, k = 1) => T.push([x, y, k]), palm = (x, y) => PL.push([x, y])
  let s = "", b = "", x2 = "", post = ""
  const terr = (x, g, ws, d, h, roofs, o = {}) => ws.forEach((w, i) => { if (w < 0) { x -= w; return } mbx(x, g, w, d + Math.round((R() - .5) * 2), h + Math.round((R() - .5) * (o.jh ?? 4)), roofs[Math.floor(R() * roofs.length)], { ...o, aw: o.aws ? o.aws[i % o.aws.length] : o.aw }); x += w })
  // a parasol, people, cars standing (each a round-capped dash with a dark dab for the glass); z = the layer
  const sun = (x, y, cl, c2, w = 7, z = "0") => { qd(z, "shd", w, x + w * .22, y + w * .22); qd(zc(z, 1), cl, w, x, y); qd(zc(z, 2), c2, f(w * .28), x, y) }
  const who = (L, w = 3.2, z = "3") => { for (const [x, y, cl] of L) qd(z, cl, w, x, y) }
  const parked = (L, z = "1") => { for (const [x, y, v, cl, n = 4.6] of L) { ql(z, cl, 4.6, `M${x},${y}${v ? "v" : "h"}${n}`); ql(zc(z, 1), "ik", 2.6, `M${v ? x : x + n * .55},${v ? y + n * .55 : y}${v ? "v" : "h"}${f(n * .3)}`) } }

  // ---- ground: sand, the hill, parks, yards ----
  s += r(184, 184, 632, 632, "mgd", 8) + r(606, 186, 208, 148, "msd")
    + pa("M814,392H790Q764,420 754,470Q746,530 738,592Q728,650 700,690L694,704V814H814Z", "mgr") + pa("M814,436Q788,470 786,540Q784,610 776,656Q762,700 776,814H814Z", "mgr2")
    + r(406, 590, 188, 100, "mpk", 12) + ln(smooth(RIV.slice(0, 10)), "mpk", 46)
    + r(228, 190, 162, 28, "mpk", 4) + r(514, 352, 76, 56, "mpk", 5) + r(514, 494, 76, 90, "mpk", 4) + r(412, 494, 74, 90, "msd", 3)
    + r(412, 373, 74, 35, "pth", 3) + r(608, 347, 106, 20, "pth", 3) + r(460, 441, 26, 33, "pth", 3) + r(680, 414, 30, 60, "pth", 3) + r(610, 509, 84, 39, "pth", 3) + r(610, 552, 84, 32, "kb2", 6)
  // ---- streets, squares, promenades; the tram runs on grass down the avenue, with a cycle lane each side ----
  const ST = "M186,340H814M400,186V672M600,186V814M186,484H716"
  s += r(186, 670, 260, 26, "pth") + r(186, 736, 250, 27, "pth") + r(446, 692, 248, 103, "pth", 5) + r(448, 262, 104, 74, "pth") + r(606, 296, 208, 12, "pth")
    + ln(ST, "kb2", 14.4) + ln(ST, "ms", 12) + ln("M500,346V584", "ms", 20) + ln("M441,694V814", "ms", 10)
    + ln("M194,340H384M416,340H584M616,340H806M400,194V324M400,356V468M400,500V664M600,194V324M600,356V468M600,500V806M194,484H384M416,484H584M616,484H708", "pth", .9, ' stroke-dasharray="5 6" opacity=".75"')
    + ln([[400, 340], [600, 340], [400, 484], [600, 484]].map(([x, y]) => `M${x - 10},${y - 5.5}v11M${x + 10},${y - 5.5}v11M${x - 5.5},${y - 10}h11M${x - 5.5},${y + 10}h11`).join(""), "pth", 4.6, ' stroke-dasharray="1.3 1.3" style="stroke-linecap:butt" opacity=".8"')
    + ln("M756,484Q762,540 750,592Q742,650 722,690Q712,718 750,718H814", "ms", 8) + ln("M606,592H700", "pth", 4)
    + ln("M500,350V580", "mpk", 6.4) + ln("M498.5,348V582M501.5,348V582", "rl", .6) + ln("M493.3,350V476M493.3,492V580M506.7,350V476M506.7,492V580", "pth", .6, ' stroke-dasharray="3 3" opacity=".7"')
    + ln("M190,692.4H438", "mg", 3.2, ' opacity=".5"') + ln("M190,692.4H438", "mwh", .5, ' stroke-dasharray="4 4"')
    + ln("M607,302H813", "kb2", 12, ' stroke-dasharray=".6 5.4" style="stroke-linecap:butt" opacity=".8"') + ln("M612,222q4,-2 8,0M724,278q4,-2 8,0M640,276q4,-2 8,0M790,200q4,-2 8,0M756,206q4,-2 8,0M612,274q4,-2 8,0M800,284q4,-2 8,0", "kb2", .9)
    // paving: flags on the shopping street, cobbles in the old town, rings round the town hall fountain
    + ln("M188,742.5H434M188,756.5H434", "kb2", .8, ' stroke-dasharray="6 3" opacity=".7"')
    + ln([...Array(20)].map((_, k) => `M${449 + (k % 2) * 2.5},${698 + k * 5}H691`).join(""), "kb2", 1.1, ' stroke-dasharray="0 5" opacity=".6"')
    + c(500, 302, 17, "k k-kb2", ' stroke-width="1"') + c(500, 302, 27, "k k-kb2", ' stroke-width=".7" stroke-dasharray="2 3"')
  // ---- lake, river, the harbour basin, the lagoon (a sandy bank line round the water) ----
  s += r(637, 642.5, 49, 23, "msd", 6) + ln(smooth(RIV), "msd", 29) + el(500, 640, 66.5, 38.5, "msd") + ln(smooth(RIV), "se", 24) + el(500, 640, 64, 36, "se") + r(639.5, 645, 44, 19, "se", 4.5) + el(486, 632, 40, 15, "se2")
    + `<circle cx="470" cy="630" r="6" fill="#eef2ff" opacity=".8" class="ct-nl"/>` + `<ellipse cx="500" cy="640" rx="73" ry="45" class="ct-k ct-k-pth" stroke-width="3"/>`
    + c(500, 596, 18, "pth") + r(496, 600, 8, 24, "pth") + c(500, 626, 7.5, "pth") + c(500, 626, 3.5, "se2")
    + pa("M816,224Q772,218 744,232Q720,246 738,262Q770,276 816,270Z", "se mlg") + wave(748, 252) + wave(776, 262)
    + ln("M520,644q3,-1.5 6,0M468,650q3,-1.5 6,0M540,634q3,-1.5 6,0M476,622q3,-1.5 6,0M660,655q3,-1.5 6,0M728,560q3,-1.5 6,0M744,440q3,-1.5 6,0", "mwh", .7, ' opacity=".5"')
  // on the water: sailing boats, a rowing boat, ducks, two kayaks down the river, a pedalo in the lagoon
  LW = lv("drift", boat(0, 0) + nl(0, 0, 2), "--m:translate(462px,648px) scale(.55);--ax:22px;--ay:-10px;--bx:50px;--by:6px;--cx:16px;--cy:14px;--t:74s")
    + lv("drift", boat(0, 0, "l1") + nl(0, 0, 2), "--m:translate(532px,656px) scale(.55);--ax:-30px;--ay:8px;--bx:-56px;--by:-16px;--cx:-12px;--cy:-22px;--t:91s;--d:-30s")
    + lv("drift", r(-3.5, -1.5, 7, 3, "mwh", 1.5) + ln("M0,-3.2V3.2", "l7", .6) + c(0, 0, 1, "a1"), "--m:translate(508px,625px);--ax:14px;--ay:6px;--bx:26px;--by:-1px;--cx:10px;--cy:-4px;--t:48s;--d:-11s")
    + lv("drift", duck(0, 0) + duck(-5, 2.4) + duck(-9.4, 1), "--m:translate(516px,664px) scale(.7);--ax:-16px;--ay:4px;--bx:-40px;--by:-2px;--cx:-18px;--cy:-8px;--t:57s;--d:-20s")
    + lv("kayak", el(0, 0, 4.4, 1.5, "a1") + c(0, 0, 1.1, "ik") + ln("M0,-2.8V2.8", "ik", .5), "--m:translate(642px,672px);--t:104s;--d:-17s")
    + lv("kayak back", el(0, 0, 4.4, 1.5, "a3") + c(0, 0, 1.1, "ik") + ln("M0,-2.8V2.8", "ik", .5), "--m:translate(729px,536px) rotate(-81deg);--t:127s;--d:-70s")
    + lv("drift", r(-3.4, -2.4, 6.8, 4.8, "mwh", 1.6) + r(-1, -2.4, 2, 4.8, "mb") + c(-1.6, 0, .9, "skin") + c(1.6, 0, .9, "skin"), "--m:translate(769px,256px);--ax:4px;--ay:4px;--bx:7px;--by:0px;--cx:2px;--cy:-3px;--t:39s;--d:-5s")
  const S1 = s; s = ""
  // ---- bridges: pale decks and parapets so they read against the water ----
  s += r(592, 644, 16, 46, "pth") + r(589.5, 644, 3, 46, "mwh") + r(607.5, 644, 3, 46, "mwh") + r(610.5, 652, 4, 30, "sh")
    + r(712, 477, 50, 14, "pth") + r(712, 474.5, 50, 3, "mwh") + r(712, 491, 50, 6.5, "kb2") + [727, 737.5, 748].map(x => pa(`M${x - 4},497.5a4,4.5 0 0 1 8,0z`, "rn")).join("") + r(714, 497.5, 50, 4, "sh")
    + r(698, 589, 44, 6, "mwh") + r(698, 595, 44, 2.5, "kb2") + r(700, 597.5, 44, 3.5, "sh")
  // ---- plots waiting for the districts to grow ----
  for (const k in SITES) for (const [x, g] of SITES[k]) s += r(x - 1, g - 13, 26, 13, "mpk", 2) + ln(`M${x},${g - .5}h24`, "kb2", 1.6)
  // ---- the harbour: a quay, three jetties, boats tied up ----
  s += r(639, 641.2, 46, 3.6, "wf") + ln("M640,643H684", "sh2", 3.6, ' stroke-dasharray=".5 2.5"' + BUTT) + [650.5, 662.5, 674.5].map(x => r(x, 644.8, 1.5, 10, "wf")).join("")
    + [[644.6, "mb"], [656.6, "mr"], [668.6, "mwh"], [679.4, "my"]].map(([x, cl]) => r(x, 646.4, 3.6, 8.4, "mwh", 1.8) + r(x + .7, 649, 2.2, 3.6, cl)).join("")
    + r(640, 670, 8, 3.2, "mwh", 1.6) + r(712, 560, 3.2, 8, "mwh", 1.6) + ln("M630,671.6h8M713.6,570v6", "mwh", .7, ' opacity=".6"') + ln("M726,520v4", "l1", 1.8) + ln("M731,541v4", "l3", 1.8)
  // ---- City Centre: a formal garden behind the town hall's neighbours ----
  s += ln("M232,204H386M309,193V215", "pth", 3) + [[235, 193.4], [318.5, 193.4], [235, 207.4], [318.5, 207.4]].map(([x, y]) => r(x, y, 64.5, 7.2, "mt2", 2)).join("")
    + c(309, 204, 8, "pth") + c(309, 204, 5.2, "pool") + c(309, 204, 1.5, "wt")
    + ln("M240,197H296M323.5,197H380M240,211H296M323.5,211H380", "mt1", 4, ' stroke-dasharray="0 9.3"') + ln("M244.6,197H296M328.1,197H380M244.6,211H296M328.1,211H380", "a6", 1.8, ' stroke-dasharray="0 9.3"')
    + r(268, 203.2, 5, 1.6, "l7") + r(345, 203.2, 5, 1.6, "l7") + r(534, 330.6, 12, 2.4, "mgl", 1)
  // ---- the school yard: a court, a sandpit with a slide, swings, hopscotch, a roundabout ----
  s += r(415.5, 380.5, 35, 22, "mb", 2) + ln("M417,382h32v19h-32zM433,382v19M417,387.5h5.5v8h-5.5M449,387.5h-5.5v8h5.5", "mwh", .6) + c(433, 391.5, 3, "k k-mwh", ' stroke-width=".6"')
    + el(471, 397.5, 12.5, 8.5, "msd") + r(475, 388.5, 2.6, 9, "my", 1.3) + r(474.4, 387.4, 3.8, 2.2, "l8") + ln("M476.5,403h7", "rl", .8) + ln("M478,403v2.6M482,403v2.6", "rl", .5)
    + ln("M455.5,384h7.5", "mwh", 2.4, ' stroke-dasharray="1.6 .4"' + BUTT) + c(464.6, 397.1, 3.6, "shd") + glow(433, 391.5, 26)
  LA += lv("spin", c(463.5, 396, 3.6, "mr") + ln("M460.1,396h6.8M463.5,392.6v6.8", "mwh", .8) + c(461.4, 396, .9, "a2") + c(465.2, 394.6, .9, "a3"), "transform-origin:463.5px 396px;--t:11s")
  who([[441, 386, "a1"], [426, 397, "a2"], [438, 398, "a6"], [457, 391, "a3"], [468, 402, "a1"], [481, 394, "a2"], [452, 403, "a5"]], 2.4)
  // ---- the park: a path, a pond, flower rings, a statue, benches ----
  s += ln("M514,401Q536,397 548,381T590,361", "pth", 3.2) + ln("M548,381Q553,398 566,408", "pth", 2.4)
    + el(574, 393, 11.5, 7, "msd") + el(574, 393, 10, 5.6, "se") + el(571, 391.6, 5, 2, "se2") + c(552, 384.5, 2.8, "kb2") + c(552, 384.5, 1.4, "l8")
    + c(531, 389, 5.6, "k k-a6", ' stroke-width="2" stroke-dasharray="0 3.52"') + c(566, 373, 4.6, "k k-a3", ' stroke-width="1.8" stroke-dasharray="0 3.21"')
    + r(539, 392.4, 5, 1.6, "l7") + r(557, 377.6, 5, 1.6, "l7") + r(586.4, 383, 1.6, 5, "l7") + duck(576, 394) + duck(571.4, 391)
  who([[545, 385, "a2"], [560, 372, "a6"], [583, 388, "a1"], [551, 364, "a3"]])
  // ---- the hospital's forecourt: a loop for the ambulance ----
  s += ln("M622,346.5q0,11 11,11h32q11,0 11,-11", "ms", 5.4) + ln("M622,346.5q0,11 11,11h32q11,0 11,-11", "pth", .6, ' stroke-dasharray="3 3" opacity=".7"') + r(688, 360, 5, 1.6, "l7")
  parked([[643, 357.5, 0, "mwh", 5.4]]); qd("3", "l1", 1.7, 644.4, 357.5); who([[684, 353, "a5"], [612, 362, "a2"]])
  // ---- the market yard: stalls, crates, a van ----
  s += [[682, 418, "mr", "l3"], [696, 418, "mb", "l1"], [682, 433, "my", "tr"], [696, 433, "mg", "l1"], [682, 448, "mb", "l3"]].map(q => stall(...q)).join("") + r(697, 449, 5, 3.6, "wf") + r(703, 450.4, 4.4, 3.2, "wf") + r(698.4, 453.4, 5, 3.4, "wb")
  parked([[690, 468, 0, "a4", 6.4]]); who([[679, 429.6, "a1"], [693, 444.6, "a2"], [709, 430, "a6"], [689, 460, "a3"], [702, 462, "a1"]])
  // ---- allotments in the open court of the roof-garden block ----
  s += r(526, 440, 52, 34, "mgr2") + [528, 536.2, 544.4, 554.6, 562.8, 571].map((x, i) => r(x, 444, 6.6, 26, i % 2 ? "mn2" : "wf", 1.5)).join("") + r(551.3, 440, 2.6, 34, "pth")
    + ln("M529.9,446V469M542,446V469M556.4,446V469M572.8,446V469", "mt1", 2.2, ' stroke-dasharray="0 3.2"') + ln("M532.9,447V469M538.3,446V469M564.6,446V469M567.9,447V469", "mt2", 1.8, ' stroke-dasharray="0 2.6"')
    + ln("M545.8,446V469M576,447V469", "a6", 1.4, ' stroke-dasharray="0 4"') + ln("M549.2,447V469M559.6,447V469", "a3", 1.4, ' stroke-dasharray="0 4"') + r(527, 440.4, 6.4, 5, "wb") + r(527, 440.4, 6.4, 1.8, "mtc") + r(526, 472.6, 52, 1.4, "wf")
  who([[553, 458, "a2"]], 2.6)
  // ---- the building site: a hoarding, heaps of sand and gravel, bricks, pipes, a digger, the crane's foot ----
  s += r(413.2, 495.2, 71.6, 87.6, "k k-wf", 3, ' stroke-width="1.6"') + ln("M434,495.2h12", "msd", 2.6, BUTT)
    + el(426, 507, 10, 6, "kb2") + el(424.4, 505.4, 6, 3.2, "hl2") + el(441, 513.5, 6.4, 3.8, "mn2") + el(439.8, 512.4, 3.6, 1.8, "hl2")
    + r(464, 499, 7, 4.4, "wb") + r(472.5, 499, 7, 4.4, "wb") + r(468, 504.6, 7, 4.4, "wb") + r(464, 499, 15.5, 1, "hl2") + r(468, 504.6, 7, 1, "hl2")
    + ln("M463,516h0M467.4,516h0M471.8,516h0M465.2,519.8h0M469.6,519.8h0", "kb", 4.2) + ln("M463,516h0M467.4,516h0M471.8,516h0M465.2,519.8h0M469.6,519.8h0", "sh2", 1.8)
    + ln("M448.6,500V519M452.6,500V519", "kb2", 1, ' stroke-dasharray="1.2 1.2"' + BUTT) + ln("M449,506.4h3.4", "a3", 4.6) + ln("M454,505.6l5.4,-4", "a3", 1.3) + c(460, 501, 1.5, "ik") + ln("M450.6,506.4h1", "ik", 2.4)
    + r(473.6, 542.6, 8, 8, "shd") + r(466.2, 534.2, 7.6, 7.6, "kb2", 1) + ln("M474,553.5v5", "mwh", 4.4) + c(474, 557.6, 2, "l8") + ln("M478,566.5h0M481,563.4h0M436,497.6h0", "l1", 1.5)
  who([[432, 517, "a3"], [461, 529, "a3"], [479, 545, "a3"]], 2.6)
  // ---- the football ground: mown stripes, lines, goals, two tennis courts ----
  s += r(520, 516, 64, 44, "mgr") + pa("M528,516h8v44h-8zM544,516h8v44h-8zM560,516h8v44h-8zM576,516h8v44h-8z", "mpk")
    + ln("M520,516h64v44h-64zM552,516v44M520,527h9v22h-9M584,527h-9v22h9M520,533.5h3.6v9h-3.6M584,533.5h-3.6v9h3.6", "mwh", .7) + c(552, 538, 5.5, "k k-mwh", ' stroke-width=".7"')
    + r(517.6, 535, 2.4, 6, "mwh") + r(584, 535, 2.4, 6, "mwh") + r(520, 566, 30, 16, "mtc", 1.5) + r(554, 566, 30, 16, "mtc", 1.5)
    + ln("M522.5,568h25v12h-25zM535,566.6v14.8M522.5,570.5h25M522.5,577.5h25M556.5,568h25v12h-25zM569,566.6v14.8M556.5,570.5h25M556.5,577.5h25", "mwh", .5)
    + `<path d="M520,516h64v44h-64z" fill="#d8ffb8" fill-opacity=".14" class="ct-nl"/>`
  who([[523, 538, "a3"], [581, 538, "a5"], [529, 573, "a4"], [543, 575, "a6"], [563, 574, "a2"], [576, 572, "a4"]], 2.6)
  LA += lv("drift", c(532, 524, 1.4, "a1") + c(545, 544, 1.4, "a2") + c(538, 534, 1.4, "a2") + c(541, 522, 1.4, "a1"), "--ax:5px;--ay:3px;--bx:9px;--by:-2px;--cx:3px;--cy:-4px;--t:23s")
    + lv("drift", c(566, 529, 1.4, "a2") + c(573, 547, 1.4, "a1") + c(560, 542, 1.4, "a1") + c(570, 536, 1.4, "a2"), "--ax:-6px;--ay:2px;--bx:-9px;--by:-4px;--cx:-2px;--cy:3px;--t:29s;--d:-9s")
    + `<circle cx="551" cy="536" r="1" class="ct-lv ct-lv-drift ct-wt" style="--ax:9px;--ay:-6px;--bx:-7px;--by:5px;--cx:12px;--cy:7px;--t:17s"/>`
  // ---- the lido: a pool with lanes, a paddling pool, a slide, sunbeds; below it the skate park ----
  s += r(616, 513.5, 50, 26, "mwh", 4) + r(618, 515.5, 46, 22, "pool", 3) + ln("M619,519.9h44M619,524.3h44M619,528.7h44M619,533.1h44", "mwh", .45, ' stroke-dasharray="3 1" opacity=".8"')
    + c(681, 521, 7.4, "mwh") + c(681, 521, 5.8, "pool") + c(679.6, 519.6, 2.4, "hl2") + c(679, 522.4, 1, "skin") + c(683.4, 519.4, 1, "skin")
    + r(685.6, 531.6, 5.6, 5.6, "mwh", 1.5) + ln("M688.4,536q1,7.6 -9.4,7.6q-9,0 -13.4,-8", "mb", 2.4) + ln("M688.4,536q1,7.6 -9.4,7.6q-9,0 -13.4,-8", "hl", .8)
    + ln("M620,543.6H660", "mwh", 5, ' stroke-dasharray="2.2 3.4"' + BUTT) + ln("M620,541.9H660", "mb", 1.6, ' stroke-dasharray="2.2 3.4"' + BUTT)
    + glow(630, 526, 17, "gb") + glow(652, 526, 17, "gb") + glow(681, 521, 12, "gb")
    + el(628, 568, 13.5, 10.5, "sh") + el(629.4, 569.2, 11.4, 8.6, "kb2") + el(629.4, 569.2, 11.4, 8.6, "hl2") + el(653, 565.4, 8.5, 9.5, "sh") + el(654, 566.4, 6.8, 7.8, "kb2") + el(654, 566.4, 6.8, 7.8, "hl2")
    + r(668, 556, 22, 24, "kb", 2) + r(668, 556, 6, 24, "sh") + r(684, 556, 6, 24, "hl2") + ln("M674,556v24M684,556v24", "rl", .6) + ln("M614,556.5h14M638,580.6h14", "rl", .9)
    + ln("M612,585.2H657", "a1", 1.8, ' stroke-dasharray="5 10"' + BUTT) + ln("M617,585.2H657", "a3", 1.8, ' stroke-dasharray="5 10"' + BUTT) + ln("M622,585.2H657", "a5", 1.8, ' stroke-dasharray="5 10"' + BUTT)
  who([[670, 516.5, "a1"], [672, 534, "a2"], [641, 511, "a6"]]); who([[624, 566, "a2"], [656, 568, "a1"], [644, 557, "a6"], [664, 582, "a5"]], 2.6)
  LA += lv("sway", c(626, 517.8, 1.1, "skin") + c(646, 526.5, 1.1, "skin") + c(634, 531, 1.1, "skin"), "--dx:13px;--dy:0px;--t:8.6s")
    + `<circle cx="672.4" cy="568" r="1.4" class="ct-lv ct-lv-sway ct-a3" style="--dx:13.2px;--dy:0px;--t:2.9s"/>`
  // ---- Downtown's plaza: a taxi rank, a sculpture, benches, a snack van; a cycle lane along it ----
  parked([[298, 674.4, 0, "a3"], [307.5, 674.4, 0, "a3"], [317, 674.4, 0, "a3"], [360, 675.4, 0, "a5", 6]])
  s += c(347, 684, 4.6, "kb2") + c(347, 684, 2.6, "k k-mr", ' stroke-width="1.7"') + r(359, 678.4, 9, 2.2, "mwh") + r(226, 687, 5, 1.6, "l7") + r(262, 687, 5, 1.6, "l7") + r(398, 687, 5, 1.6, "l7") + ln("M220,675.4h10M270,675.4h10", "rl", .7, ' stroke-dasharray=".7 1.3"')
  // ---- the shopping street: bunting, a flower barrow, a balloon seller, a carousel ----
  const ZIG = "M190,739L214,761L238,739L262,761L286,739L310,761L334,739L358,761L382,739L406,761L430,739"
  s += ln(ZIG, "rl", .35) + ln(ZIG, "a3", 1.5, ' stroke-dasharray="0 4.07"') + ln(ZIG, "a1", 1.5, ' stroke-dasharray="0 8.14" stroke-dashoffset="-2"')
    + r(266, 757.6, 8, 3.2, "wf") + ln("M267.4,757.2h5.6", "a6", 2, ' stroke-dasharray="0 1.86"') + c(409, 741, 1.3, "a1") + c(411, 742.6, 1.3, "a3") + c(409.6, 739, 1.3, "a2") + ln("M408,746l1,-5M408,746l3,-3.4M408,746l1.6,-7", "rl", .3)
    + c(353.6, 752.2, 7.6, "shd") + r(300, 759.4, 5, 1.6, "l7") + r(232, 741.2, 5, 1.6, "l7")
  LA += lv("spin", c(352, 750.6, 7.2, "mr") + pa([0, 2, 4, 6].map(k => { const a = k * Math.PI / 4, q = a + Math.PI / 4; return P`M352,750.6L${352 + 7.2 * Math.cos(a)},${750.6 + 7.2 * Math.sin(a)}A7.2,7.2 0 0 1 ${352 + 7.2 * Math.cos(q)},${750.6 + 7.2 * Math.sin(q)}z` }).join(""), "mwh") + c(352, 750.6, 7.2, "k k-kb2", ' stroke-width=".6"') + c(352, 750.6, 1.7, "my") + nl(352, 750.6, 1.2), "transform-origin:352px 750.6px;--t:19s")
  // ---- the old town: stalls on the church square, washing between the houses, pigeons ----
  s += stall(560, 766, "mtc", "l3") + stall(576, 766, "my", "l1") + ln("M629,750Q644,753 660,750", "rl", .4) + ln("M631,751.6Q644,754.4 658,751.6", "mwh", 2.4, ' stroke-dasharray="2 2.6"' + BUTT) + ln("M635.6,752.4Q644,754.2 654,752.2", "a2", 2.2, ' stroke-dasharray="1.6 7.6"' + BUTT)
    + ln("M547,766h0M550,768.4h0M545.4,769.6h0M552.6,765h0M549,771h0", "l8", 1.2)
  // ---- Villa Hill: a vineyard, a tennis court, cypresses along the lane ----
  s += ln([...Array(8)].map((_, k) => `M${766 + (k % 2) * 1.6},${569 + k * 7}H811`).join(""), "mt2", 2.6, ' stroke-dasharray="4 1.4" opacity=".7"' + BUTT)
    + r(767, 465, 36, 22, "mg", 3) + r(770.5, 468.5, 29, 15, "mtc") + ln("M770.5,468.5h29v15h-29zM785,467v18M770.5,471.5h29M770.5,480.5h29M777,471.5v9M793,471.5v9", "mwh", .5)
  // ---- the beach: more towels, an ice-cream van on the boardwalk, a pier into the lagoon ----
  s += r(698, 226, 6, 3.2, "mb") + r(616, 208, 3.2, 6, "my") + r(668, 266, 6, 3.2, "mr") + c(699.6, 227.6, 1.3, "skin") + c(617.6, 209.6, 1.3, "skin") + r(708, 298.4, 9, 4.6, "mwh", 1.5) + r(708, 298.4, 4, 4.6, "a6", 1.5) + r(713.4, 299.4, 2.4, 2.6, "ik")
  s += c(586, 786, 3.6, "kb2") + c(586, 786, 2.2, "se") + ln("M582.4,786h7.2", "l7", .7) + ln("M521,750h0M526,754.5h0", "mwh", 3.2) + ln("M519,752.6h0M523.4,748.4h0M528.4,752h0M524,757h0", "l7", 1.5)
    + ln("M468,662h0M472,664.6h0M465.6,665.6h0M538,668h0M541.6,665.4h0M455,628h0", "mt1", 2.6) + ln("M472,664.6h0M541.6,665.4h0", "a6", 1) + r(497.4, 632, 5.2, 9, "wf") + r(493, 634.6, 3.2, 6, "mwh", 1.6) + r(503.8, 634.6, 3.2, 6, "mwh", 1.6)
    + r(326, 671.6, 12, 2.4, "mgl", 1) + r(194, 190, 26, 26, "mpk", 5) + c(207, 203, 4.4, "kb2") + c(207, 203, 2.2, "l8") + r(196.4, 208.6, 1.6, 5, "l7") + r(216, 196, 1.6, 5, "l7")
  s += r(725, 244.6, 45, 2, "shd") + r(722, 238.6, 47, 6, "wf") + ln("M722,241.6H769", "sh2", 6, ' stroke-dasharray=".5 3.5"' + BUTT) + r(722, 243.8, 47, .8, "sh2")
  s += qflush()
  const S2 = s; s = "" // from here on s takes the villas' lawns

  // ---- on the streets: a tram, cars and a bus that wait at the crossings, people crossing, cyclists ----
  LA += lv("tram", r(-1.6, -8.6, 5.4, 19, "shd", 1.6) + r(-2.7, -9.6, 5.4, 9.2, "a4", 1.6) + r(-2.7, .4, 5.4, 9.2, "a4", 1.6) + r(-1.7, -.9, 3.4, 1.8, "ik") + r(-1.3, -8.2, 2.6, 6.4, "a1", 1) + r(-1.3, 1.8, 2.6, 6.4, "a1", 1)
      + ln("M-2.7,-8v6M2.7,-8v6M-2.7,2v6M2.7,2v6", "bl nl", .8, ' stroke-dasharray="1.4 .9"' + BUTT) + nl(0, -9.6, 1.1) + nl(0, 9.6, 1.1), "--m:translate(500px,358px);--a:108px;--b:214px;--t:80s")
    + trip("mc", "a2", 190, 486.6, 0, 291, 566, 250, -2) + trip("mc", "a1", 756, 481.4, 180, 237, 566, 120, 13)
    + trip("mc", "a6", 190, 342.6, 0, 286, 620, 100, 20) + trip("mbus", "a3", 810, 337.4, 180, 270, 620, 270, 36)
    + trip("mc", "a4", 597.4, 190, 90, 279, 620, 380, 10) + trip("mc", "a5", 402.6, 668, -90, 169, 478, 60, 12)
    + crosser(484, 330.6, 0, 18.8, "a1", 20) + crosser(391.6, 494, 16.8, 0, "a6", 12)
    + rider(493.3, 354, 0, 220, "a2", 58, 0) + rider(506.7, 574, 0, -220, "a1", 66, 21) + rider(194, 692.4, 240, 0, "a6", 62, 30)
    + `<circle r="1.5" class="ct-lv ct-lv-orbit ct-a1" style="--m:translate(573px,640px);--t:84s"/><use href="#ct-cy" class="ct-lv ct-lv-orbit back ct-a2" style="--m:translate(455px,605px);--t:57s;--d:-20s"/>`
    + `<use href="#ct-mc" class="ct-lv ct-lv-hill ct-a4" style="--m:translate(757px,530px) rotate(90deg);--t:64s;--d:-12s"/>`
    // people out walking
    + walker(204, 746, 216, 0, "a1", 64) + walker(428, 758.4, -204, 0, "a2", 71, 20) + walker(300, 744.4, 84, 12, "a6", 47, 11) + walker(214, 681, 150, 0, "a2", 58, 7)
    + walker(520, 742.6, 72, 3, "a6", 53, 3) + walker(457, 318, 86, 0, "a1", 52, 13) + walker(616, 304, 150, 0, "a6", 75, 30) + walker(517, 400.6, 29, -18, "a1", 41, 9)
    + walker(512, 498, 0, 82, "a2", 50, 5) + walker(609, 592, 136, 0, "a1", 66, 40) + walker(615, 547.4, 74, 0, "a5", 48, 17)
    + `<circle cx="650.5" cy="206" r="1" class="ct-lv ct-lv-sway ct-mwh" style="--dx:-10px;--dy:3px;--t:2.3s"/>`

  // ---- City Centre: the town hall heads the avenue, civic blocks stand round its square; a museum under a glass roof ----
  mbx(456, 258, 88, 20, 20, "mp", { rows: 0 }); qw("2", "na", 12, 462, 249, 76); qr("2", "mp", 456, 238, 88, 3)
  mbx(410, 262, 34, 22, 20, "mn"); mbx(556, 262, 36, 22, 22, "mp", { wl: "mgl" })
  b += qflush() + c(500, 227, 10, "mn") + c(497.5, 224.5, 6, "hl2") + r(499.3, 205, 1.4, 14, "l8")
  pblock(192, 330, 86, 84, 22, "mp", 16); pblock(308, 330, 84, 84, 24, "mn", 16, "mgl")
  for (const [x, y] of [[198, 228], [250, 228], [314, 226], [368, 290]]) { qr("5", "mwh", x, y, 7, 4); qr("5", "mwh", x + 10, y, 7, 4) }
  qr("a", "mgl", 324, 238, 52, 52); qp("b", "hl2", [[324, 238], [376, 238], [350, 264]]); qp("b", "hl", [[324, 238], [350, 264], [324, 290]]); qp("b", "sh2", [[376, 238], [376, 290], [350, 264]]); qp("b", "sh", [[324, 290], [350, 264], [376, 290]])
  ql("c", "mwh", .5, "M330.5,244.5h39v39h-39zM337,251h26v26h-26zM343.5,257.5h13v13h-13zM324,238l52,52M376,238l-52,52")
  qr("2", "mr", 334, 309, 3.4, 13); qr("2", "my", 348.3, 309, 3.4, 13); qr("2", "mb", 362.6, 309, 3.4, 13)
  qr("a", "mpk", 264, 246, 12, 44); for (const [y, w] of [[251, 5], [259, 4], [267, 5], [276, 4], [284, 5]]) qd("b", "mt1", w, 270, y)
  // ---- Beachfront: low white cafes on a boardwalk, beach huts, parasols on the sand ----
  mbx(612, 294, 30, 13, 10, "mwh", { wl: "mwh", aw: "mb", sm: 1 }); mbx(676, 294, 26, 13, 11, "mb", { wl: "mwh", aw: "mwh", sm: 1 }); mbx(702, 294, 22, 12, 9, "mwh", { wl: "mwh", aw: "mb", sm: 1 }); mbx(768, 294, 36, 13, 10, "mwh", { wl: "mwh", aw: "mb", sm: 1 })
  mbx(624, 330, 18, 10, 8, "mb", { wl: "mwh", rows: 0 }); mbx(768, 330, 20, 10, 8, "mwh", { wl: "mwh", rows: 0 })
  for (let k = 0; k < 5; k++) { const x = 672 + k * 9, cl = ["mb", "my", "mr", "mg", "mb"][k]; mshadow(x, 202.4, 7.6, 3, 7); qr("1", "mwh", x, 196, 7.6, 6.4); qr("2", cl, x + 2.6, 198.2, 2.4, 4.2); qp("3", cl, [[x - .8, 196.4], [x + 3.8, 191.2], [x + 8.4, 196.4]]); qp("4", "sh", [[x + 3.8, 191.2], [x + 8.4, 196.4], [x + 3.8, 196.4]]) }
  b += qflush()
  for (let i = 0; i < 12; i++) { const x = 620 + (i % 6) * 17 + (i > 5 ? 8 : 0), y = i > 5 ? 258 : 236; qd("0", "shd", 11, x + 2.5, y + 2.5); qd("1", i % 2 ? "mb" : "mwh", 11, x, y); qd("2", i % 2 ? "mwh" : "mb", 3, x, y); qr("0", "mwh", x + 6.5, y - 1, 3, 8) }
  for (const x of [614, 664, 730, 760, 808]) palm(x, 316); palm(652, 288); palm(732, 286); palm(708, 222); palm(806, 290)

  // ---- the neighbourhood between. First row: three mid-rises (a roof terrace, a roof court, a roof garden), the school, the park cafe, the hospital ----
  mbx(192, 408, 58, 24, 26, "mr", { ng: 1 }); mbx(258, 408, 64, 24, 30, "mn", { wl: "mgl", ng: 1 }); mbx(330, 408, 62, 24, 24, "mr", { ng: 1 })
  qr("5", "wf", 195, 361, 28, 17); ql("6", "sh", .5, "M195,365.2h28M195,369.4h28M195,373.6h28"); sun(202.5, 366, "mwh", "mr", 6, "a"); sun(214.5, 372, "mr", "mwh", 6, "a"); gear(224, 358, 26, 24, 7, 2)
  qr("5", "mg", 262, 356.5, 34, 19); qr("6", "mb", 265, 359, 28, 14); ql("7", "mwh", .5, "M265,359h28v14h-28zM279,358v16M265,362.5h28M265,369.5h28"); gear(298, 354, 24, 24, 7, 2)
  qr("5", "mpk", 333, 363, 34, 18); for (const [x, y, w] of [[339, 369, 5], [347, 375, 4], [355, 368, 5], [362, 376, 4]]) { qd("6", "mt1", w, x, y); qd("7", "mt2", f(w * .5), x - .6, y - .7) } qd("7", "a6", 1.6, 343, 373)
  qd("5", "shd", 7, 381.4, 372.4); qd("6", "wf", 7, 380, 371); qd("7", "mn2", 3, 379.6, 370.6)
  mbx(412, 374, 74, 10, 12, "mtc", { rt: "g", e: 1 }); qr("5", "mw2", 444, 346.6, 10, 8); qr("6", "mtc2", 443, 345, 12, 3.4); qd("7", "mwh", 3, 449, 351.6)
  mbx(518, 372, 24, 9, 8, "mn2", { rt: "h", rows: 1, sm: 1 }); sun(548, 359.5, "mwh", "mr", 7, "a"); sun(557.5, 357, "mr", "mwh", 7, "a")
  mbx(610, 408, 68, 26, 16, "mn", { wl: "mwh", ng: 1 }); mbx(678, 408, 36, 18, 10, "mgl2", { wl: "mwh", rows: 1, ng: 1 })
  qd("5", "mwh", 17, 627, 379); qd("6", "mn", 14.4, 627, 379); ql("7", "mwh", 1.3, "M624.4,376v6m5.2,-6v6m-5.2,-3h5.2")
  qr("5", "mwh", 648, 372.5, 13, 13); ql("6", "l1", 3.2, "M654.5,375.8v6.4M651.3,379h6.4"); gear(660, 366, 18, 26, 7, 2); gear(680, 380, 34, 18, 5, 2)
  qr("2", "mlit", 689, 401, 14, 7); qr("2", "mr", 686.5, 398.4, 19, 2.6)
  b += qflush()
  // second row: more mid-rises (a court on a roof), a car park with its top deck, a corner cafe, flats round allotments with gardens on the roof, the market hall
  mbx(192, 472, 44, 22, 34, "mn", { wl: "mgl2" }); mbx(244, 472, 56, 22, 40, "mr", { wl: "mgl", ng: 1 }); mbx(308, 472, 42, 22, 36, "mn"); mbx(358, 472, 34, 22, 44, "mr", { wl: "mgl2" })
  qr("5", "mb", 249, 413, 27, 16); ql("6", "mwh", .5, "M250.5,414.5h24v13h-24zM262.5,414.5v13" + O(262.5, 421, 2.4)); gear(278, 410, 22, 22, 7, 2)
  mbx(412, 474, 46, 46, 14, "mn", { wl: "kb2", rows: 0, ng: 1 }); qr("2", "sh2", 414, 463, 42, 2.4); qr("2", "sh2", 414, 467.6, 42, 2.4); qr("2", "door", 446, 465, 9, 9)
  { let d = ""; for (let k = 0; k <= 6; k++) d += `M${f(414.6 + k * 5.5)},416v8.6M${f(414.6 + k * 5.5)},432.6v17`; ql("5", "mwh", .5, d + "M414.6,441.1h33") }
  for (const [k, y, cl] of [[0, 420.4, "a1"], [1, 420.4, "a4"], [3, 420.4, "a2"], [5, 420.4, "a6"], [0, 437, "a3"], [2, 437, "a5"], [3, 437, "a4"], [1, 445.4, "a2"], [4, 445.4, "a1"], [5, 445.4, "a3"]]) { const x = f(417.35 + k * 5.5); ql("6", cl, 3.5, `M${x},${y - 1.3}v2.6`); ql("7", "ik", 2, `M${x},${y + .2}v.5`) }
  qr("5", "sh2", 450.4, 432, 6.2, 26); ql("6", "mwh", .6, "M451.8,438.6l1.7,-2l1.7,2M451.8,446l1.7,-2l1.7,2M451.8,453.4l1.7,-2l1.7,2"); qr("5", "l2", 415, 451.6, 7, 7); qr("5", "mw", 426, 452, 8, 6); qr("6", "mn", 426, 452, 8, 2.2)
  mbx(462, 440, 24, 12, 11, "mtc2", { sm: 1, aw: "my", wl: "mw2", ng: 1 }); sun(468.5, 452, "mr", "mwh", 11, "a"); sun(479, 463, "mwh", "mr", 11, "a"); who([[475, 446, "a2"], [464, 464, "a1"], [472, 470, "a6"]], 3.2, "d")
  mbx(514, 440, 76, 12, 14, "mn2", { ng: 1 }); qr("2", "sh", 526, 426, 52, 14); mbx(514, 474, 12, 46, 14, "mn2", { zb: 4, ng: 1 }); mbx(578, 474, 12, 46, 14, "mn2", { zb: 4, ng: 1 })
  qr("a", "mpk", 517, 416, 33, 8); [521, 527.5, 534, 540.5, 546].forEach((x, i) => qd("b", "mt1", i % 2 ? 3.6 : 4.6, x, 420)); qd("c", "a6", 1.6, 524.4, 418.4); qd("c", "a3", 1.6, 537.4, 421.6)
  qr("a", "wf", 553, 416, 12, 8); ql("b", "sh2", .5, "M555.4,416v8M557.8,416v8M560.2,416v8M562.6,416v8"); qr("a", "mwh", 568.5, 415.6, 18, 8.8); qr("b", "pool", 570, 417, 15, 6)
  for (const y of [430, 437, 444]) { qr("a", "pan", 516, y, 8, 5.6); qr("b", "hl2", 516, y, 8, 1.1) }
  qr("a", "mpk", 580, 429, 8, 27); qd("b", "mt1", 4, 584, 433.5); qd("b", "mt1", 4, 584, 441.5); qd("b", "mt1", 4, 584, 450); qd("c", "a3", 1.5, 584, 437.4); qd("c", "a6", 1.5, 584, 445.8)
  mbx(610, 474, 66, 46, 14, "mn2", { rt: "g", aw: "mr", e: 1, rows: 0 }); for (let k = 0; k < 8; k++) qr("3", "mwh", 613 + k * 8, 464.5, 4, 3.5)
  ql("5", "sh", .6, [0, 1, 2, 3, 4, 5, 6].map(k => `M${617.5 + k * 8.5},413v46.6`).join("")); qr("5", "mgl", 616, 431.5, 54, 9); qr("6", "hl2", 616, 431.5, 54, 2.4); ql("7", "mwh", .5, [1, 2, 3, 4, 5, 6, 7, 8].map(k => `M${616 + k * 6},431.5v9`).join(""))
  b += qflush()
  // ---- Downtown: three rows of towers, the tallest behind; pools, gardens and a court on their roofs ----
  const TW = {}
  const twr = (x, g, w, d, h, k) => {
    const wl = ["mgl", "mgl2", "mw"][k % 3], cx = x + w / 2, ry = g - h - d
    TW[k] = mbx(x, g, w, d, h, k % 2 ? "mr" : "mn", { wl, ng: 1 }); qr("2", "mr", x, g - h, w, 3); qr("3", "mlit", cx - 4, g - 5, 8, 5); qr("5", "mr", cx - 5.5, g - 6.6, 11, 1.8)
    if (k === 9) { qr("5", "mg", x + 3, ry + 3, w - 6, d - 6); qr("6", "mb", x + 5.5, ry + 5, w - 11, d - 10); ql("7", "mwh", .5, `M${x + 5.5},${ry + 5}h${w - 11}v${d - 10}h${11 - w}zM${cx},${ry + 4}v${d - 8}`) }
    else if (k === 3) { qr("5", "mpk", x + 3, ry + 3, w - 6, d - 6); for (const [a, c, q] of [[9, 8, 5], [17, 12.5, 4], [26.5, 9, 5]]) { qd("6", "mt1", q, x + a, ry + c); qd("7", "mt2", f(q * .5), x + a - .6, ry + c - .7) } qr("6", "wf", x + 19, ry + 4.6, 5, 4) }
    else if (k === 6) { qr("5", "mwh", x + 4, ry + 4, w - 8, d - 8); qr("6", "pool", x + 5.6, ry + 5.6, w - 14, d - 11.2); qr("6", "mb", x + w - 7.4, ry + 6, 1.6, 4.4); x2 += glow(cx, ry + d / 2, 15, "gb") }
    else if (k % 3 === 0) { qr("5", "mgl2", cx - 6, ry + 4, 12, d - 8); qr("6", "hl2", cx - 6, ry + 4, 12, 1.4) }
    else if (k % 3 === 1) mbx(x + 5, g - h - 4, w - 10, d - 8, 13, "mr", { zb: 4, wl, ns: 1, rows: 1 })
    else { ql("9", "l8", 1.4, `M${f(cx)},${f(ry + d / 2)}v-13`); qd("9", "l1", 3.2, cx, ry + d / 2 - 13); if (k !== 8) { qd("5", "shd", 7, x + 8.4, ry + 7.4); qd("6", "wf", 7, x + 7, ry + 6); qd("7", "mn2", 3, x + 6.6, ry + 5.6) } }
  }
  twr(192, 552, 30, 18, 58, 0); twr(228, 552, 34, 20, 74, 1); twr(270, 552, 28, 18, 62, 2); twr(304, 552, 36, 20, 78, 3); twr(348, 552, 42, 20, 60, 4)
  // the lido's changing rooms, the stand of the football ground
  mbx(610, 508, 84, 9, 9, "mwh", { wl: "mwh", sm: 1, rows: 1, aw: "mb", ng: 1 }); ql("5", "mb", 1.4, "M612,492.6h80M612,496.4h80")
  mbx(524, 511, 56, 6, 5, "mwh", { wl: "mr", rows: 0, ng: 1 }); ql("5", "sh", .5, "M538,500v6M552,500v6M566,500v6")
  sun(673, 543.6, "mb", "mwh", 7, "a"); sun(690, 546, "mwh", "mb", 7, "a")
  b += qflush()
  twr(198, 606, 36, 20, 90, 5); twr(242, 606, 30, 18, 74, 6); twr(282, 606, 38, 20, 98, 7); twr(328, 606, 28, 18, 80, 8); twr(360, 606, 32, 20, 88, 9)
  qr("2", "mgl", 234, 556, 8, 5); qr("3", "hl2", 234, 556, 8, 1.2); qr("3", "sh", 234, 559.8, 8, 1.2)
  // the building going up: bare floors, columns and mesh on the top slab, scaffolding, site cabins
  mbx(418, 574, 40, 30, 20, "kb", { wl: "kb2", rows: 0, ng: 1 })
  for (let k = 0; k < 4; k++) { qr("2", "sh2", 421.2 + k * 9.2, 557.4, 6, 5.2); qr("2", "sh2", 421.2 + k * 9.2, 566.4, 6, 5.2) }
  for (const y of [528, 538, 548]) for (const x of [422, 431, 440, 449, 455]) qd("6", "rl", 1.6, x, y)
  ql("5", "sh", .5, "M441,526v26M444,526v26M447,526v26M450,526v26M453,526v26M439,530h17M439,535h17M439,540h17M439,545h17M439,550h17"); qr("5", "wb", 423, 530.6, 7, 4.6); qr("5", "mb", 424, 541, 10, 7); qr("6", "hl2", 424, 541, 10, 1.6)
  ql("3", "wf", .7, "M446,554v20M452,554v20M457.6,554v20M446,560.6h11.6M446,567.2h11.6")
  mbx(462, 582, 22, 7, 7, "mb", { wl: "mwh", sm: 1, rows: 1, ng: 1 })
  b += qflush()
  twr(192, 662, 34, 20, 54, 10); twr(260, 662, 42, 20, 70, 11); twr(336, 662, 28, 18, 50, 12)
  terr(610, 636, [18, 16, 20, 16], 12, 11, ["mn2", "mn", "mtc"], { rt: "g", sm: 1, jh: 3 })
  mbx(626, 653, 9, 5, 6, "mb", { wl: "mwh", rows: 0, ng: 1 })
  b += qflush()

  // ---- Shopping Street: a few big shops with awnings on a pedestrian street, houses behind it ----
  hs(192, 736, 44, 22, "mo", { aw: "mr", d: 15, k: 0 }); hs(266, 736, 34, 19, "mtc", { t: "f", aw: "mb", wl: "mwh", k: 1 })
  hs(300, 737, 38, 24, "my", { aw: "mg", wl: "mw2", d: 13, k: 2 }); hs(338, 736, 32, 18, "mn2", { t: "f", aw: "mo", k: 3 }); hs(400, 736, 32, 22, "mo", { aw: "my", wl: "mwh", d: 15, k: 4 })
  // ---- Old Town: three crooked rows of terracotta houses round the church and its square; a gate at the bridge ----
  hs(490, 722, 30, 12, "mtc", { t: "f", wl: "mw2", k: 1 }); hs(610, 721, 28, 14, "mtc2", { k: 2 }); hs(638, 723, 26, 12, "my", { t: "f", wl: "mwh", k: 0 }); hs(664, 721, 26, 15, "mtc", { wl: "mw2", k: 4 })
  mbx(591, 703, 18, 7, 12, "mtc", { wl: "mw2", rows: 0, ng: 1, rt: "g", e: 1 }); qr("2", "dk", 596.6, 695.4, 6.8, 7.6); qd("2", "dk", 6.8, 600, 695.4)
  b += qflush()
  WIN = []
  hs(450, 756, 34, 14, "mtc2", { k: 0 }); hs(484, 758, 34, 13, "mtc", { t: "f", wl: "mwh", pk: 8, k: 2 }); hs(610, 757, 19, 15, "my", { t: "f", wl: "mw2", k: 1 }); hs(660, 756, 30, 14, "mtc", { k: 3 })
  hs(543, 737, 42, 16, "mtc", { wl: "mw2", d: 14, k: 1 }); mbx(526, 736, 17, 13, 48, "mw2", { wl: "mw2", rows: 0 })
  b += qflush() + p([[526, 675], [526, 688], [534.5, 657]], "mtc") + p([[543, 675], [543, 688], [534.5, 657]], "mtc2") + p([[526, 688], [543, 688], [534.5, 657]], "mtc2") + p([[534.5, 688], [543, 688], [534.5, 657]], "sh")
    + c(534.5, 698, 6.4, "mtc2") + glow(534.5, 698, 18) + c(534.5, 698, 5.2, "wt") + ln("M534.5,694.5v3.5h2.8", "l7", 1.2) + r(532, 710, 5, 8, "mwin", 2.5)
  hs(192, 792, 32, 11, "mtc", { t: "f", wl: "mw2", k: 2 }); hs(224, 792, 30, 14, "mn2", { k: 0 }); hs(254, 792, 28, 11, "mo", { t: "f", wl: "mwh", k: 1 })
  hs(312, 792, 34, 14, "mo", { wl: "mw2", k: 3 }); hs(346, 792, 30, 11, "mtc", { t: "f", k: 0 }); hs(376, 792, 28, 14, "my", { wl: "mwh", k: 2 }); hs(404, 792, 28, 11, "mn2", { t: "f", wl: "mw2", k: 4 })
  hs(450, 792, 40, 14, "mtc", { wl: "mw2", k: 1 }); hs(610, 793, 26, 11, "mtc2", { t: "f", wl: "mwh", k: 3 }); hs(636, 791, 30, 14, "mtc", { k: 0 }); hs(666, 792, 24, 11, "my", { t: "f", wl: "mw2", k: 2 })
  b += qflush()
  // ---- Villa Hill: detached villas, each with its hedge, garden and pool ----
  const villa = (x, g, rc, px) => {
    s += r(x - 8, g - 30, 44, 50, "mpk", 6) + r(x - 7, g - 29, 42, 48, "k k-mt1", 5, ' stroke-width="1.3" opacity=".55"'); mbx(x - 2, g, 30, 15, 11, rc, { wl: "mwh", rt: "h", sm: 1, rows: 1, e: 1 })
    x2 += r(x + px - 1.5, g + 3.5, 21, 12, "mwh", 4) + r(x + px, g + 5, 18, 9, "pool", 3)
    tree(x - 3, g - 20, 0); tree(x + 31, g - 4, 1); qd("0", "shd", 7, x + (px ? -1 : 28), g + 12); qd("1", "mwh", 7, x + (px ? -2.5 : 26.5), g + 10.5)
  }
  villa(776, 440, "mg", 0); villa(770, 528, "mtc", 8); villa(780, 690, "mg", 6); villa(704, 756, "mg", 0); villa(777, 760, "mtc", 4)
  b += qflush()

  // ---- trees of several kinds, palms, people, parasols ----
  for (let a = 0; a < 6.28; a += .33) { if (Math.abs(a - 4.71) < .55 || a < .5 || a > 5.95) continue; tree(500 + 84 * Math.cos(a) + R() * 4, 640 + 52 * Math.sin(a) + R() * 3, a * 7 % 3 | 0) }
  for (const [x, y, k] of [[416, 602, 2], [428, 614, 4], [414, 640, 1], [416, 662, 2], [584, 602, 2], [572, 612, 4], [586, 628, 1], [470, 598, 1], [530, 598, 1], [456, 606, 0], [544, 606, 0]]) tree(x, y, k)
  for (let n = 0; n < 60; n++) { const q = RS[Math.floor(R() * RS.length)], x = q[0] + (R() - .5) * 50, y = q[1] + (R() - .5) * 50, d = dRiver(x, y); if (d > 16 && d < 23 && !(x > 440 && x < 698 && y > 684) && !(x > 630 && x < 698 && y > 632 && y < 670) && Math.abs(y - 484) > 13 && Math.abs(x - 600) > 13 && Math.abs(y - 592) > 9 && x > 575 && Math.hypot(x - 750, y - 592) > 12) tree(x, y, n % 3 ? 0 : 1) }
  for (let y = 364, k = 0; y < 580; y += 18, k++) if (Math.abs(y - 484) > 12) tree(k % 2 ? 512.4 : 487.6, y, 0)
  for (const x of [202, 380, 428, 244, 282]) tree(x, x > 240 && x < 300 ? 679 : 683, x > 240 && x < 300 ? 0 : 1)
  for (const x of [250, 384]) tree(x, 753, 1)
  for (const [x, y, k] of [[530, 768, 1], [454, 712, 1], [640, 742, 1], [460, 274, 1], [540, 274, 1], [460, 324, 1], [540, 324, 1], [244, 652, 0], [320, 652, 0], [380, 652, 0], [198, 803, 0], [404, 803, 0], [424, 803, 0], [456, 803, 0], [648, 803, 0], [662, 803, 1], [198, 194, 5], [216, 212, 5], [426, 318, 1], [574, 318, 1], [287, 250, 1], [299, 268, 0], [746, 448, 0], [796, 560, 0], [766, 554, 1], [802, 640, 1], [760, 668, 0], [716, 728, 0], [806, 730, 1], [764, 790, 0], [808, 790, 0],
    // the park, the school, the hospital, the squares
    [531, 389, 0], [566, 373, 4], [519, 381, 1], [524, 404, 5], [586, 372, 2], [538, 403, 4], [583, 404, 5], [581, 356, 1], [570, 355, 0], [484, 378, 0], [414, 404, 0], [694, 356, 1], [706, 358, 0], [614, 353, 0], [483, 446, 0], [462, 472, 0], [708, 472, 0],
    [222, 197, 3], [222, 211, 3], [394, 197, 3], [394, 211, 3], [516, 498, 5], [588, 498, 5], [516, 562, 0], [588, 562, 0], [697, 512, 0], [699, 540, 1], [698, 570, 0], [612, 548, 0], [348, 352, 0], [206, 352, 0], [270, 350, 0], [328, 352, 0], [422, 352, 0],
    // Villa Hill: cypresses along the lane, an orchard, blossom
    [756, 711, 3], [766, 711, 3], [776, 711, 3], [786, 711, 3], [796, 711, 3], [806, 711, 3], [764, 462, 3], [806, 462, 3], [764, 490, 3], [806, 490, 3], [760, 566, 3], [760, 580, 3], [760, 594, 3], [760, 608, 3], [760, 622, 3],
    [700, 786, 0], [709, 786, 0], [718, 786, 4], [727, 786, 0], [736, 786, 0], [700, 795, 0], [709, 795, 4], [718, 795, 0], [727, 795, 0], [736, 795, 0], [700, 804, 0], [709, 804, 0], [718, 804, 0], [727, 804, 4], [736, 804, 0], [800, 512, 4], [752, 470, 4]]) tree(x, y, k)
  // [width, canopy, its light]: three sizes of round tree, a cypress, a tree in blossom, a pine
  const KIND = [[7, "mt1", "mt2"], [10, "mt1", "mt2"], [13, "mt1", "mt2"], [5, "tr", "mt1"], [8.6, "a6", "hl"], [8, "tr", "tr2"]]
  for (const [x, y, k] of T) { const [w, c1, c2] = KIND[k]; qd("0", "shd", w, x + w * .22, y + w * .2); qd("1", c1, w, x, y); qd("2", c2, f(w * (k === 3 ? .36 : .55)), x - w * .13, y - w * .15) }
  for (const [x, y] of PL) { qd("0", "shd", 8, x + 5, y + 5); qr("0", "tk", x - 1, y, 2, 8); for (let k = 0; k < 6; k++) { const a = k * 1.047 - .3, ca = Math.cos(a), sa = Math.sin(a); qp(k % 2 ? "1" : "2", k % 2 ? "mt1" : "mt2", [[x - 2 * sa, y + 2 * ca], [x + 10 * ca, y + 10 * sa], [x + 2 * sa, y - 2 * ca]]) } }
  // street life: parasols and people on the pedestrian street, the square, the lake terrace
  for (const [x, y, cl] of [[486, 590, "mwh"], [514, 590, "mwh"], [640, 302, "mwh"], [690, 302, "mb"], [790, 302, "mwh"]]) sun(x, y, cl, "mwh")
  // fewer, bigger parasols before the shops and on the church square
  for (const [x, y, cl, c2] of [[212, 750, "mr", "mwh"], [284, 751, "mwh", "mb"], [322, 751, "my", "mwh"], [416, 750, "mwh", "mo"], [574, 750, "mwh", "mtc"], [542, 780, "mo", "mwh"]]) sun(x, y, cl, c2, 12)
  who([[232, 756, "a1"], [266, 745, "a2"], [302, 757, "a6"], [336, 744, "a1"], [370, 758, "a2"], [402, 757, "a6"], [408, 747, "ik"], [260, 757.6, "a5"], [540, 748, "a6"], [553, 778, "a1"], [592, 762, "a2"], [567, 777.6, "a5"], [500, 610, "a2"], [494, 596, "a1"], [612, 592, "a6"], [250, 684, "a2"], [336, 684, "a6"], [364, 681, "a1"], [303, 679, "ik"], [600, 668, "a1"], [660, 304, "a2"], [748, 303, "a1"], [484, 300, "a6"], [520, 288, "a2"], [478, 312, "a3"], [657, 640, "a5"], [300, 206, "a2"], [330, 201, "a6"], [508, 361, "a1"], [508, 468, "a5"]])
  b += qflush()

  // ---- over the roofs: things that stand on top of the picture ----
  // market stalls on the town hall square, its steps, flagpoles, a cross on the church
  for (const q of [[461, 285, "mr", "l3"], [461, 300, "mb", "l1"], [527, 285, "mg", "l1"], [527, 300, "my", "tr"]]) post += stall(...q)
  post += r(472, 258, 56, 2.4, "kb2") + glow(500, 250, 36) + ln("M534.5,657v-6.5M532.2,653h4.6", "l8", 1.1) + ln("M474.6,264v10M525.4,264v10", "l8", .9) + r(510.6, 354, 3, 9.6, "mgl", 1.5) + r(510.6, 461, 3, 9.6, "mgl", 1.5) + r(486.4, 566, 3, 9.6, "mgl", 1.5)
  // the beach: volleyball, towels, a lifeguard's chair, boards in the sand, swimmers and a buoy in the lagoon, a big wheel at the end of the pier
  post += r(630, 196, 34, 22, "k k-mwh", 0, ' stroke-width=".9"') + ln("M647,194v26", "l8", 1.1) + c(638, 203, 1.6, "a1") + c(640, 213, 1.6, "a2") + c(655, 201, 1.6, "a6") + c(657, 212, 1.6, "a2")
    + r(676, 214, 3.2, 6, "mr") + r(684, 220, 3.2, 6, "mb") + r(790, 206, 6, 3.2, "my") + r(721, 266, 3.2, 6, "mr") + c(677.6, 215.6, 1.3, "skin") + c(793.5, 207.6, 1.3, "skin")
    + r(725.6, 208.6, 7, 6, "shd") + r(724, 206, 7, 6, "mwh") + r(723, 204.6, 9, 2.4, "mr") + ln("M724,204v-6", "l8", .7)
    + ln("M745,288v-6", "my", 2.2) + ln("M749,289v-6", "mr", 2.2) + ln("M753,288v-6", "mb", 2.2) + c(746, 254, 1.3, "skin") + c(751, 258, 1.3, "skin") + c(776, 250, 2.2, "mr") + c(776, 250, 1, "se")
    + c(700, 212, 1.6, "a2") + p([[742, 213], [746, 213], [745, 209.6], [743, 209.6]], "msd") + p([[742.6, 209.8], [745.4, 209.8], [744, 207.4]], "kb2") + c(736, 214, 1.4, "a3")
    + el(771, 246.6, 11, 3, "shd") + ln("M764,227L758.4,242.4M764,227L769.6,242.4", "l8", 1.7) + glow(764, 228, 30)
  // night: the villas' pools are lit; so are the courts and the pitch (four masts)
  for (const [x, y] of [[785, 449.5], [787, 537.5], [795, 699.5], [713, 765.5], [790, 769.5]]) post += glow(x, y, 15, "gb")
  for (const [x, y] of [[518, 514], [586, 514], [518, 562], [586, 562]]) post += c(x, y, 1.6, "l8") + nl(x, y, 1) + glow(x, y, 24)
  post += glow(785, 476, 24) + glow(279, 366, 20) + glow(262.5, 421, 18) + glow(650, 568, 26) + glow(430, 430, 22) + glow(440, 446, 22) + c(612.6, 553.6, 1.4, "l8") + c(691.4, 553.6, 1.4, "l8")
    + tx(418.5, 457.4, "P", 6.4, "tw") + tx(652, 496.2, "LIDO", 4.4, "lb", ' letter-spacing="1.2"')
  // fountains, the bandstand, the harbour light, spectators, a billboard and signs downtown
  post += c(500, 302, 9, "kb2") + c(500, 302, 6.5, "pool") + c(500, 302, 2, "wt") + c(556, 757, 7, "kb2") + c(556, 757, 5, "pool") + c(556, 757, 1.6, "wt")
    + r(486, 660, 7, 3, "mwh", 1.5) + ln("M477,661.5h7", "mwh", .7, ' opacity=".6"') + ln("M474,639h4", "l7", 2.8) + ln("M524,629h4", "l7", 2.8)
    + c(430, 672, 8, "mwh") + c(430, 672, 5, "mtc") + c(428.5, 670.5, 2.5, "hl2")
    + r(488, 604, 5, 1.6, "l7") + r(507, 604, 5, 1.6, "l7") + r(548, 769, 5, 1.6, "l7") + r(425, 651, 5.4, 4, "mr") + c(426.4, 652.4, 1.2, "skin")
    + c(691, 644.4, 3.8, "shd") + c(689.4, 643, 3.8, "mwh") + c(689.4, 643, 2.5, "l1") + c(689.4, 643, 1.4, "bl") + glow(689.4, 643, 15)
    + ln("M527,507.4H577", "a4", 1.5, ' stroke-dasharray="0 3.7"') + ln("M528.8,509.5H577", "a2", 1.5, ' stroke-dasharray="0 7.4"') + ln("M532.5,509.5H577", "a1", 1.5, ' stroke-dasharray="0 7.4"')
    + r(267, 599, 28, 11, "dk", 1.5) + r(268.4, 600.4, 25.2, 8.2, "scr") + r(270, 602, 7, 5, "nr") + r(279, 602, 13, 1.6, "tsc") + r(279, 605.2, 9, 1.6, "tsc")
    + r(283.4, 519, 2.4, 24, "nr nl", 1.2) + r(388.4, 532, 2.2, 20, "nb nl", 1.1) + r(193.4, 618, 2.2, 18, "ny nl", 1.1) + glow(284.6, 531, 12, "gr")
  // night: lamps along the streets, a ring of lights round the lake, fairy lights over the shops, along the pier and the quay
  post += `<g class="ct-k ct-k-bl ct-nl" stroke-width="2.6"><path stroke-dasharray="0 31" d="M192,340H814M400,192V672M600,192V814M192,484H716M441,700V814M756,484Q762,540 750,592Q742,650 722,690Q712,718 750,718H814"/><path stroke-dasharray="0 27" d="M489,352V584M511,365.5V584"/><ellipse cx="500" cy="640" rx="73" ry="45" stroke-dasharray="0 13"/><path stroke-width="2" stroke-dasharray="0 7" d="M192,739H434M192,760H434M524,741H588M612,300H810M724,238H768M640,641H684M612,510H692"/></g>`
    + glow(556, 757, 26) + glow(500, 600, 26) + [226, 314, 402].map(x => glow(x, 749, 32)).join("") + glow(309, 204, 22) + glow(576, 770, 20) + glow(694, 440, 26) + glow(473, 458, 22)

  // ---- over the roofs, moving: flags, fountains, the crane, the big wheel, gulls, a kite, smoke, the harbour light ----
  LB += flag(500.7, 205, 9.3, 6, "mp", 5.3) + flag(475, 264, 7, 4.6, "mp", 4.7, 1.3) + flag(525.8, 264, 7, 4.6, "mwh", 6.1, 3) + flag(724.3, 198, 4.4, 2.8, "mr", 3.9, 2)
    + jet(500, 302, 6, 3.4) + jet(500, 302, 6, 3.4, 1.7) + jet(556, 757, 4.6, 4.1, 1) + jet(309, 204, 4.8, 3.8, 2.2)
  const jib = cl => ln("M470,538H429", cl, 2.6, BUTT) + ln("M470,538h13", cl, 2.2, BUTT) + r(479.6, 535.2, 5.6, 5.6, cl === "shd" ? "shd" : "kb") + (cl === "shd" ? "" : ln("M468,538H430", "ik", 1.2, ' stroke-dasharray=".6 2.6"' + BUTT) + r(440, 536.4, 3.2, 3.2, "ik") + r(466.4, 534.4, 7.2, 7.2, "a3", 1.6) + c(470, 538, 1.7, "ik") + nl(430, 538, 1.2, "#ff3b30"))
  LB += lv("swing", jib("shd"), "transform-origin:478px 544px;--a0:-24deg;--a1:52deg;--t:41s") + lv("swing", jib("a3"), "transform-origin:470px 538px;--a0:-24deg;--a1:52deg;--t:41s")
    + lv("spin", c(764, 227, 12.4, "k k-l8", ' stroke-width="1.3"') + ln("M751.6,227h24.8M764,214.6v24.8M755.2,218.2l17.6,17.6M772.8,218.2l-17.6,17.6", "l8", .6) + c(764, 227, 8, "k k-l8", ' stroke-width=".5"')
      + [0, 1, 2, 3, 4, 5, 6, 7].map(k => c(764 + 12.4 * Math.cos(k * Math.PI / 4), 227 + 12.4 * Math.sin(k * Math.PI / 4), 1.9, ["a1", "a3", "a2", "a5"][k % 4])).join("") + c(764, 227, 12.4, "k k-bl nl", ' stroke-width="1.4" stroke-dasharray="0 4.87"') + c(764, 227, 2.2, "l1"), "transform-origin:764px 227px;--t:52s")
    + gullfly(620, 226, 150, -24, 31, 0) + gullfly(800, 270, -170, -40, 43, 12) + gullfly(700, 200, 96, 52, 37, 25)
    + lv("sway", p([[0, -4.4], [3.4, 0], [0, 5.6], [-3.4, 0]], "a1") + p([[0, -4.4], [3.4, 0], [0, 0]], "hl2") + ln("M0,5.6q-2,3 0,5t-1,5", "a3", .6), "--m:translate(752px,198px) rotate(-24deg);--dx:5px;--dy:3.4px;--t:5.7s")
    + `<circle cx="668.6" cy="727" r="2.1" class="ct-lv ct-lv-puff ct-smk" style="--t:6.4s"/><circle cx="475.2" cy="727" r="2.1" class="ct-lv ct-lv-puff ct-smk" style="--t:7.3s;--d:-3s"/>`
    + `<path class="ct-lv ct-lv-spin ct-beam" d="M689.4,643L752,628V658z" style="transform-origin:689.4px 643px;--t:17s"/>`
  // night: windows that light up and go dark again, downtown and in the old houses
  const tw = (k, rows, on, pat, off, t, d) => { const m = TW[k]; LB += `<path class="ct-lv ct-lv-win ct-nw${on}" stroke-dasharray="${pat}" stroke-dashoffset="${off}" d="${rows.filter(i => i < m.ys.length).map(i => `M${f(m.x0)},${f(m.ys[i])}h${f(m.len)}`).join("")}" style="--t:${t}s;--d:${-d}s"/>` }
  tw(5, [0, 2, 3, 5], 1, "0 9 4 14 4 23", 0, 23, 0); tw(7, [1, 2, 4, 6], 1, "0 18 4 32", 0, 31, 12); tw(7, [0, 3, 5], 0, "4 50", 0, 37, 5); tw(9, [0, 1, 3, 4], 1, "0 9 4 14 4 23", 9, 27, 20)
  tw(11, [0, 2, 3, 5, 6], 1, "0 9 4 14 4 23", 0, 29, 8); tw(10, [1, 2, 4], 0, "0 9 4 41", 0, 41, 30); tw(12, [0, 1, 3], 1, "0 18 4 32", 0, 19, 3)
  { const W1 = WIN.filter((q, i) => !q[3] && i % 2 === 0), W0 = WIN.filter((q, i) => q[3] && i % 5 === 1), wp = L => L.map(q => `M${f(q[0])},${f(q[1])}h4.6v${q[2]}h-4.6z`).join("")
    LB += `<path class="ct-lv ct-lv-win ct-nf1" d="${wp(W1)}" style="--t:33s;--d:-6s"/><path class="ct-lv ct-lv-win ct-nf0" d="${wp(W0)}" style="--t:47s;--d:-21s"/>` }
  // by day: the shadows of two clouds cross the city
  const puffy = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#ct-cl)"/>`
  LB += lv("cloud", puffy(0, 0, 150, 84) + puffy(120, 34, 110, 66) + puffy(-96, 30, 96, 56), "--t:140s") + lv("cloud", puffy(0, 0, 120, 70) + puffy(96, -24, 90, 52), "--t:190s;--d:-80s;--y0:-200px;--y1:380px")
  NAMES = ""; for (const [k, x, y, t, a] of LABELS) { const l = tx(x, y, t, 20, "dn " + TC[k], ' letter-spacing="2.5"'); NAMES += a ? rot(a, x, y, l) : l }
  return S1 + LW + S2 + s + LA + `<path class="ct-shd" d="${MSH}"/>` + b + x2 + post
}


/* ---------- the board ---------- */
const ring = (a, b, ra, rb, cl) => `<path fill-rule="evenodd" class="ct-${cl}" d="M${a + ra},${a} H${1000 - a - ra} Q${1000 - a},${a} ${1000 - a},${a + ra} V${1000 - a - ra} Q${1000 - a},${1000 - a} ${1000 - a - ra},${1000 - a} H${a + ra} Q${a},${1000 - a} ${a},${1000 - a - ra} V${a + ra} Q${a},${a} ${a + ra},${a} Z M${b + rb},${b} H${1000 - b - rb} Q${1000 - b},${b} ${1000 - b},${b + rb} V${1000 - b - rb} Q${1000 - b},${1000 - b} ${1000 - b - rb},${1000 - b} H${b + rb} Q${b},${1000 - b} ${b},${1000 - b - rb} V${b + rb} Q${b},${b} ${b + rb},${b} Z"/>`
const defs = () => `<defs><clipPath id="ct-sea"><path d="M444,-20 V52 L452,60 H548 L556,52 V14 H752 L756,26 H850 L900,34 L950,62 L990,130 L992,246 L920,250 V364 L974,382 L978,448 L996,456 V746 L976,752 V846 L992,872 L1020,880 V-20 Z"/></clipPath><linearGradient id="ct-ao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2260" stop-opacity=".2"/><stop offset="1" stop-color="#1c2260" stop-opacity="0"/></linearGradient><radialGradient id="ct-gl"><stop offset="0" stop-color="#ffd98a" stop-opacity=".5"/><stop offset=".4" stop-color="#ffc766" stop-opacity=".18"/><stop offset="1" stop-color="#ffc766" stop-opacity="0"/></radialGradient><radialGradient id="ct-gb"><stop offset="0" stop-color="#38d6ff" stop-opacity=".45"/><stop offset="1" stop-color="#38d6ff" stop-opacity="0"/></radialGradient><radialGradient id="ct-cl"><stop offset="0" stop-color="#232a6e" stop-opacity=".1"/><stop offset=".55" stop-color="#232a6e" stop-opacity=".06"/><stop offset="1" stop-color="#232a6e" stop-opacity="0"/></radialGradient><radialGradient id="ct-gr"><stop offset="0" stop-color="#ff3b30" stop-opacity=".6"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient>${Object.values(SYM).join("")}</defs>`
const SEA = "M444,-20 V52 L452,60 H548 L556,52 V14 H752 L756,26 H850 L900,34 L950,62 L990,130 L992,246 L920,250 V364 L974,382 L978,448 L996,456 V746 L976,752 V846 L992,872 L1020,880 V-20 Z"

// The moving parts of a landmark (the groups made by an(), the beacon) are lifted out of it, to stand as direct
// children of the <svg> (see "city life" above). Each keeps its place in --m: the landmark's corner, then any
// translate or scale it sat inside. Returns [the landmark without them, the lifted parts].
function lift(body, x, y) {
  if (!body.includes("ct-an-")) return [body, ""]
  const re = /<g\b([^>]*)>|<\/g>|<circle class="ct-an-blink"[^>]*\/>/g, st = []; let out = "", up = "", last = 0, m
  const place = () => `--m:translate(${f(x)}px,${f(y)}px)` + st.map(t => t ? " " + t.replace(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/g, "translate($1px,$2px)").replace(/rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/g, "translate($2px,$3px) rotate($1deg) translate(-$2px,-$3px)") : "").join("")
  while ((m = re.exec(body))) {
    if (m[0] === "</g>") { st.pop(); continue }
    const an = /class="ct-an-/.test(m[0])
    if (!an) { const t = /transform="([^"]*)"/.exec(m[1] || ""); st.push(t ? t[1] : ""); continue }
    let end = re.lastIndex
    if (m[0][1] === "g") { let depth = 1, q; const r2 = /<g\b[^>]*>|<\/g>/g; r2.lastIndex = end; while (depth && (q = r2.exec(body))) depth += q[0] === "</g>" ? -1 : 1; end = r2.lastIndex }
    const el = body.slice(m.index, end)
    up += / style="/.test(m[0]) ? el.replace(/ style="([^"]*)"/, (_, v) => ` style="${v};${place()}"`) : el.replace(/^(<\w+)/, `$1 style="${place()}"`)
    out += body.slice(last, m.index); last = end; re.lastIndex = end
  }
  return [out + body.slice(last), up]
}

export function cityMarkup() {
  SH = []
  let s = defs() + r(0, 0, 1000, 1000, "pv")
  // sand, grass, sea
  s += r(752, 0, 250, 110, "sd", 8) + r(880, 0, 122, 250, "sd", 8) + r(0, 0, 112, 112, "g") + r(652, 4, 96, 106, "g", 8) + r(2, 652, 110, 96, "g", 8) + r(884, 552, 114, 296, "g", 8)
  s += pa(SEA, "foam") + pa(SEA, "se sek") + `<g clip-path="url(#ct-sea)">` + pa(SEA, "shal") + pa(SEA, "surf") + pa(SEA, "shal", ' style="stroke-width:7"') + `</g>`
   
  s += draw(middle)
  // kerb, pavement, ring road
  s += ring(110, 186, 10, 8, "kb") + ring(112, 134, 10, 26, "sw") + `<rect x="123" y="123" width="754" height="754" rx="18" class="ct-k ct-k-kb2 ct-jnt" stroke-width="19" stroke-dasharray=".7 11.8"/>`
    + ring(134, 180, 26, 8, "rd") + `<rect x="157" y="157" width="686" height="686" rx="17" class="ct-lane" stroke-dasharray="14 12"/>`
    + [[300, 169], [690, 145], [169, 420], [831, 560], [540, 831], [145, 690]].map(q => c(q[0], q[1], 3.2, "sh") + c(q[0], q[1], 1.9, "sh")).join("")
  s += [[179, 334, 8, 12], [813, 334, 8, 12], [179, 478, 8, 12], [394, 179, 12, 8], [594, 179, 12, 8], [594, 813, 12, 8], [436, 813, 10, 8], [813, 714, 8, 8]].map(q => r(...q, "ms")).join("")
    + r(817, 348, 52, 3, "kb2", 1.5) + r(817, 377, 52, 3, "kb2", 1.5)
    + ln("M180.8,335v10M180.8,479v10M819.2,335v10M819.2,715v6M395,180.8h10M595,180.8h10M595,819.2h10M437,819.2h8", "lnm", 1.2, ' stroke-dasharray="2 1.5" style="stroke-linecap:butt"')
  let up = ""
  for (let i = 0; i < 32; i++) {
    const q = cell(i), o = slot(i), [name, price, st] = SPACES[i]
    let g = `<rect class="ct-hit" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}"/>`
    if (o.band && st) g += r(...o.band, "n" + st, 2.5)
    if (st) g += r(o.lot[0], o.lot[1] + 20, 34, 48, "lot", 6)
    const [still, moving] = lift(draw(() => D[i](false)), o.lm[0], o.lm[1]); up += moving
    g += at(o.lm[0], o.lm[1], 1, still)
    if (price) g += r(o.plate[0], o.plate[1], 41, 24, st ? "s" + st : "pn", 6) + tx(o.plate[0] + 20.5, o.plate[1] + 20, price, 24, st ? TC[st] : "tn")
    s += `<g class="mk-space" data-i="${i}" data-name="${name}">${g}</g>`
  }
  let top = ""
  for (let v = 150; v <= 850; v += 100) top += lamp(v, 124) + lamp(v, 876) + lamp(124, v) + lamp(876, v)
  // Traffic. At rest eight cars stand on the ring road; with motion on, four of them drive round it
  // (each along its own lane, see .ct-an-car in city.css) and the other four leave the road clear.
  const go = n => ` class="ct-an-car ct-an-c${n}"`, park = ` class="ct-an-park"`
  top += car(146, 320, 90, "a5", 1, true, park) + car(832, 310, -90, "a6", 1, true, park) + car(854, 660, 90, "a2", 1, true, park) + car(715, 832, 180, "a1", 1, true, park)
  const cars = car(330, 146, 180, "a1", 1, true, go(1)) + car(612, 168, 0, "a4", 1, true, go(3)) + car(168, 610, -90, "a3", 1, true, go(4)) + car(420, 854, 0, "a4", 1, true, go(2))
  // Last, in one run: everything that moves above the roofs, then the district names (so nothing passes over them)
  return s + `<g class="ct-top">${top}</g>` + LB + up + cars + NAMES
}

// one building on a district plot: a house, then a block of flats, then a tower (k = which plot)
function grown(x, g, st, L, k) {
  const h = GROW[st][L - 1] + (L === 3 ? k * 4 : 0), rf = "s" + st
  if (L === 1) return bx(x, g, 24, 11, h, "wc", rf, { rt: "gableEW", e: 1 }) + chim(x + 16.5, g - h - 10.5) + wins([[x + 3, g - h + 3, 7, 5]]) + r(x + 14, g - 8.5, 5, 8.5, "door", 1) + c(x + 17.8, g - 4.2, .6, "l3")
  let s = glow(x + 12, g - h * .6, 20 + h * .5) + bx(x, g, 24, 12, h, L === 3 ? "we" : "wc", rf, { e: 1, win: [Math.max(1, Math.floor((h - 5) / 8)), 3, 4.5, 4.5, 8], wt: L === 3 ? 8 : 4, seed: k + 1, bal: 1 })
    + r(x + 9.5, g - 5.5, 5, 5.5, "door") + r(x + 7.5, g - 7, 9, 1.6, rf) + (k % 2 ? ac(x + 3, g - h - 9.5) : r(x + 13, g - h - 10, 7, 4.6, "wd") + r(x + 13, g - h - 6.4, 7, 1, "sh"))
  if (L === 3) s += r(x, g - h, 24, 4.5, rf) + r(x + 1, g - h + 5.2, 22, .9, "bl nl") + r(x + 11.3, g - h - 21, 1.4, 10, "l8") + c(x + 12, g - h - 21, 2, "bl")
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

/** Where space i's parts sit: landmark, lot, price plate, owner mark, kerb band, pawn spot. */
export const plotOf = i => slot(i)

// side "r" = the white player, anything else = black (as in the game)
export function ownerMarkup(i, side) {
  const o = slot(i); if (!o.flag) return ""
  const [x, y] = o.flag
  return `<g class="ct-flag ${side === "r" ? "w" : "b"}" transform="translate(${x},${y})"><path class="pole" d="M0,0 V-31"/><path class="cloth" d="M1.5,-30 H23 L18.5,-22 L23,-14 H1.5 Z"/><circle class="dot" cx="9.5" cy="-22" r="3.4"/></g>`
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
  const o = slot(i), body = draw(() => D[i](true)), need = new Set()
  const want = t => { for (const m of t.matchAll(/href="#ct-(\w+)"/g)) if (!need.has(m[1])) { need.add(m[1]); want(SYM[m[1]]) } }
  want(body)
  return `<svg class="ct-lm" viewBox="-3 -3 ${o.w + 6} ${o.h + 6}" xmlns="http://www.w3.org/2000/svg">${need.size ? `<defs>${[...need].map(k => SYM[k]).join("")}</defs>` : ""}${body}</svg>`
}
