// Market Town pictures: a small illustrated scene for every space, drawn in a 100×100 box
// (ground line at y 86). Colours are CSS variables (--sc-*) from the Resurrect 64 palette by
// Kerrie Lake, with a day set for light mode and a night set for dark and OLED (black sky,
// dark buildings, lit windows). Street colours come from --tint, so a street's buildings share
// it on their awnings, shutters and doors, and each street has its own building style.
// Elements with an a-* class move in the large picture in the middle of the board.
import {SPACES, GROUPS} from "./rules.js"
import {glyph} from "./glyphs.js"

/* ---------- Palette: [day, night] ---------- */

const PAL = {
  skytop: ["#4d9be6", "#000000"], sky: ["#8fd3ff", "#000000"], haze: ["#c7dcd0", "#231a2a"], sun: ["#fbff86", "#fbff86"], moon: ["#fbff86", "#fbff86"],
  cloud: ["#ffffff", "#ffffff"], star: ["#ffffff", "#ffffff"], far: ["#9babb2", "#2e222f"], far2: ["#c7dcd0", "#3e3546"],
  ground: ["#ab947a", "#3e3546"], cobble: ["#966c6c", "#2e222f"], grass: ["#91db69", "#165a4c"], grass2: ["#1ebc73", "#239063"],
  leaf: ["#239063", "#1ebc73"], line: ["#2e222f", "#7f708a"],
  peach: ["#fdcbb0", "#753c54"], sage: ["#b2ba90", "#374e4a"], lilac: ["#eaaded", "#6b3e75"], white: ["#ffffff", "#625565"],
  wood: ["#9e4539", "#45293f"], wooddk: ["#6e2727", "#2e222f"], woodlt: ["#cd683d", "#7a3045"],
  tile: ["#ea4f36", "#831c5d"], tiledk: ["#b33831", "#6e2727"], thatch: ["#e6904e", "#676633"], thatchdk: ["#cd683d", "#4c3e24"],
  slate: ["#484a77", "#323353"], slatelt: ["#4d65b4", "#484a77"], brick: ["#b33831", "#6e2727"],
  stone: ["#9babb2", "#484a77"], stonedk: ["#7f708a", "#3e3546"], stonelt: ["#c7dcd0", "#625565"],
  gold: ["#f9c22b", "#f9c22b"], metal: ["#3e3546", "#7f708a"], steel: ["#c7dcd0", "#9babb2"],
  water: ["#4d9be6", "#0b5e65"], waterlt: ["#8fd3ff", "#0eaf9b"], fire: ["#fb6b1d", "#fb6b1d"], flame: ["#f9c22b", "#fbff86"],
  glass: ["#323353", "#fbb954"], glasslt: ["#4d65b4", "#fbff86"], door: ["#6e2727", "#2e222f"], smoke: ["#c7dcd0", "#7f708a"],
  bread: ["#e6904e", "#cd683d"], hide: ["#e6904e", "#9e4539"], skin: ["#fca790", "#cf657f"],
  c1: ["#e83b3b", "#e83b3b"], c2: ["#4d9be6", "#4d9be6"], c3: ["#f9c22b", "#f9c22b"], c4: ["#1ebc73", "#1ebc73"],
  c5: ["#a884f3", "#a884f3"], c6: ["#f68181", "#f68181"],
}

/** CSS for the palette: night by default, day in light mode (as the app's own themes do).
 *  .sc-day and .sc-night force one look inside an element (for previews). */
export function paletteCss() {
  const set = k => Object.entries(PAL).map(([n, v]) => `--sc-${n}:${v[k]}`).join(";")
  const light = [':root[data-theme="light"]', '.sc-day']
  const auto = ':root:not([data-theme="dark"]):not([data-theme="oled"])'
  const show = (sel, on, off) => `${sel} .mk-${on}{display:inline}${sel} .mk-${off}{display:none}`
  return `:root,.sc-night{${set(1)}}.mk-day{display:none}.sc-night .mk-night{display:inline}.sc-night .mk-day{display:none}
${light.join(",")}{${set(0)}}${light.map(sel => show(sel, "day", "night")).join("")}
@media (prefers-color-scheme: light){${auto}{${set(0)}}${show(auto, "day", "night")}}
.sc-night{${set(1)}}.sc-night .mk-night{display:inline!important}.sc-night .mk-day{display:none!important}
.sc-day .mk-day{display:inline!important}.sc-day .mk-night{display:none!important}`
}

/** Shared gradients (one copy per page): light, shade, glows, glass, water. Stops use the palette. */
export function sceneDefs() {
  const stop = (o, col, op = 1) => `<stop offset="${o}" style="stop-color:${col};stop-opacity:${op}"/>`
  const lin = (id, [x2, y2], stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops}</linearGradient>`
  const rad = (id, stops, extra = "") => `<radialGradient id="${id}"${extra}>${stops}</radialGradient>`
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>` +
    lin("mkg-top", [0, 1], stop(0, "#000", 0.3) + stop(1, "#000", 0)) +
    lin("mkg-sx", [1, 0], stop(0, "#fff", 0.16) + stop(0.45, "#fff", 0) + stop(1, "#000", 0.24)) +
    lin("mkg-sy", [0, 1], stop(0, "#fff", 0.28) + stop(0.5, "#fff", 0) + stop(1, "#000", 0.2)) +
    lin("mkg-eave", [0, 1], stop(0, "#000", 0.42) + stop(1, "#000", 0)) +
    lin("mkg-up", [0, 1], stop(0, "#fff", 0) + stop(1, "#fff", 1)) +
    `<mask id="mkm-up" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#mkg-up)"/></mask>` +
    rad("mkg-glow", stop(0, "#fbff86", 0.9) + stop(0.35, "#fb6b1d", 0.35) + stop(1, "#fb6b1d", 0)) +
    rad("mkg-sun", stop(0, "#fbff86", 0.7) + stop(1, "#fbff86", 0)) +
    rad("mkg-hi", stop(0, "#fff", 0.35) + stop(1, "#fff", 0), ` cx="0.35" cy="0.3" r="0.7"`) +
    `<mask id="mkm-moon" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><circle cx="82" cy="14" r="6.5" fill="#fff"/><circle cx="85.2" cy="11.8" r="5.6" fill="#000"/></mask>` +
    `</defs></svg>`
}

/* ---------- Drawing helpers ---------- */

const G = 86 // ground line
const c = n => `var(--sc-${n})`
const T = "var(--tint)"
const n1 = v => Math.round(v * 10) / 10
const O = ` stroke="var(--sc-line)" stroke-width="0.6" stroke-opacity="0.7" stroke-linejoin="round"`
const SX = "url(#mkg-sx)"
const SY = "url(#mkg-sy)"
const EAVE = "url(#mkg-eave)"
const R = (x, y, w, h, f, a = "") => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${f}"${a}/>`
const P = (d, f, a = "") => `<path d="${d}" fill="${f}"${a}/>`
const C = (x, y, r, f, a = "") => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${f}"${a}/>`
const E = (x, y, rx, ry, f, a = "") => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${f}"${a}/>`
const L = (d, col, w = 0.8) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const g = (body, a = "") => `<g${a}>${body}</g>`
const delay = s => ` style="animation-delay:${n1(s)}s"`

function seeded(name) {
  let h = 2166136261
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ---------- Sky and ground ---------- */

function cloud(x, y, s, d) {
  return g(E(x, y, 8 * s, 3.2 * s, c("cloud")) + E(x + 4 * s, y - 2.2 * s, 5 * s, 3.4 * s, c("cloud")) + E(x - 4 * s, y - 1 * s, 4 * s, 2.6 * s, c("cloud")),
    ` class="a-cloud"${delay(d)}`)
}

function sky(rnd, {far = true} = {}) {
  let s = R(0, 0, 100, 100, c("sky")) + R(0, 0, 100, 60, "url(#mkg-top)") + R(0, 40, 100, 48, c("haze"), ` mask="url(#mkm-up)"`)
  s += g(C(84, 15, 18, "url(#mkg-sun)") + C(84, 15, 6.5, c("sun")) + cloud(16 + rnd() * 10, 14 + rnd() * 6, 1, -rnd() * 30) + cloud(56 + rnd() * 10, 26, 0.75, -rnd() * 30), ` class="mk-day"`)
  let stars = ""
  for (let i = 0; i < 12; i++) stars += C(rnd() * 100, rnd() * 50, 0.35 + rnd() * 0.55, c("star"), ` class="a-twinkle"${delay(-rnd() * 3)}`)
  s += g(C(82, 14, 14, "url(#mkg-sun)", ` opacity="0.35"`) + C(82, 14, 6.5, c("moon"), ` mask="url(#mkm-moon)"`) + stars, ` class="mk-night"`)
  if (far) {
    // Two rows of rooftops behind, the further one paler; lit windows at night.
    let lights = ""
    for (const [col, lo, hi] of [["far2", 50, 60], ["far", 58, 68]]) {
      let d = `M0 ${G}V${hi}`
      let x = -rnd() * 6
      while (x < 100) {
        const w = 7 + rnd() * 10
        const top = lo + rnd() * (hi - lo)
        d += `L${n1(x)} ${n1(top + 6)}L${n1(x + w / 2)} ${n1(top)}L${n1(x + w)} ${n1(top + 6)}`
        if (col === "far" && rnd() < 0.55) lights += R(x + w / 2 - 0.8, top + 9 + rnd() * 6, 1.6, 2, c("flame"), ` opacity="0.8"`)
        x += w
      }
      s += P(`${d}L100 ${G}Z`, c(col))
      if (col === "far2" && rnd() < 0.6) s += P(`M${n1(15 + rnd() * 70)} 30l-2.2 22h4.4z`, c(col))
    }
    s += g(lights, ` class="mk-night"`)
  }
  return s
}

function cobbles(rnd, y0 = G) {
  let s = R(0, y0, 100, 100 - y0, c("ground"))
  // Rows of stones that grow towards the viewer.
  let out = ""
  let y = y0 + 1.6
  for (let k = 0; y < 101; k++) {
    const hgt = 1.6 + k * 0.75
    const len = 3 + k * 1.3
    const off = rnd() * len
    let d = ""
    for (let x = -off; x < 100; x += len + hgt * 0.9) d += `M${n1(x + hgt / 2)} ${n1(y + hgt / 2)}h${n1(len - hgt / 2)}`
    out += `<path d="${d}" stroke="var(--sc-cobble)" stroke-width="${n1(hgt)}" stroke-linecap="round" opacity="0.6"/>`
    y += hgt + 0.7
  }
  return s + out + R(0, y0, 100, 100 - y0, SY, ` opacity="0.6"`)
}

function grass(rnd, y0 = G) {
  let s = R(0, y0, 100, 100 - y0, c("grass")) + R(0, y0, 100, 100 - y0, SY)
  let d = ""
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 100
    const y = y0 + 3 + rnd() * (98 - y0)
    d += `M${n1(x)} ${n1(y)}l-1 -2.4M${n1(x)} ${n1(y)}l1 -2.6`
  }
  return s + L(d, c("leaf"), 0.7)
}

function smoke(x, y, n = 3) {
  let s = ""
  for (let i = 0; i < n; i++) s += C(x + i * 1.6, y - i * 4.5, 2 + i * 0.9, c("smoke"), ` class="a-smoke" opacity="${n1(0.75 - i * 0.18)}"${delay(-i * 1.05)}`)
  return s
}

/* ---------- Buildings ---------- */

/** A house: walls, timber or stone work, and a roof. Returns markup plus the wall top. */
function house({x, w, h, wall, roof, type = "gable", roofH = 16, beam = null, stone = false, jetty = 0, base = G, detail = true}) {
  const top = base - h
  const xl = x - jetty
  const xr = x + w + jetty
  let s = ""
  if (jetty) {
    const mid = top + h * 0.52
    s += R(x, mid, w, base - mid, c(wall), O) + R(xl, top, xr - xl, mid - top, c(wall), O)
    s += R(x, mid, w, base - mid, SX) + R(xl, top, xr - xl, mid - top, SX) + R(x, mid + 0.8, w, 4, EAVE)
    s += R(xl - 0.5, mid - 1.4, xr - xl + 1, 2.2, c(beam || "wooddk"))
  } else s += R(x, top, w, h, c(wall), O) + R(x, top, w, h, SX)
  if (detail && !stone) {
    const r = seeded(`${x},${w},${h}`)
    for (let i = 0; i < 5; i++) s += E(x + 3 + r() * (w - 6), top + 3 + r() * (h - 6), 1.5 + r() * 3, 0.8 + r() * 1.4, "#000", ` opacity="0.05"`)
  }
  if (stone && detail) {
    let k = 0
    let d = ""
    for (let y = top + 4.5; y < base - 0.5; y += 4.5, k++) {
      d += `M${n1(x + 0.4)} ${n1(y)}H${n1(x + w - 0.4)}`
      for (let jx = x + (k % 2 ? 3 : 6.5); jx < x + w - 1; jx += 7) d += `M${n1(jx)} ${n1(y - 4.5)}v4.5`
    }
    s += L(d, c("stonedk"), 0.45)
  }
  if (beam) {
    const col = c(beam)
    const mid = top + h * 0.52
    s += R(xl, top, xr - xl, 1.6, col) + R(xl, mid - 0.8, xr - xl, 1.6, col)
    for (let px = xl; px <= xr - 1.5; px += (xr - xl - 1.6) / Math.max(1, Math.round((xr - xl) / 11))) {
      s += R(px, top, 1.6, mid - top, col)
      if (!jetty || px > x - 0.5) s += R(Math.min(Math.max(px, x), x + w - 1.6), mid, 1.6, base - mid, col)
    }
    // Braces in the upper storey.
    s += L(`M${n1(xl + 1.6)} ${n1(mid)}L${n1(xl + 7)} ${n1(top + 1.6)}M${n1(xr - 1.6)} ${n1(mid)}L${n1(xr - 7)} ${n1(top + 1.6)}`, col, 1.3)
  }
  const e = 3
  const ink = c(roof + (roof === "slate" ? "lt" : "dk"))
  const shadeRoof = d => P(d, SY) + P(d, "#000", ` opacity="0.12" clip-path="inset(0 0 0 50%)"`)
  if (type === "gable") {
    const d = `M${n1(xl - e)} ${n1(top + 0.5)}L${n1(x + w / 2)} ${n1(top - roofH)}L${n1(xr + e)} ${n1(top + 0.5)}Z`
    s += P(d, c(roof), O) + P(`M${n1(x + w / 2)} ${n1(top - roofH)}L${n1(xr + e)} ${n1(top + 0.5)}H${n1(x + w / 2)}Z`, "#000", ` opacity="0.14"`) + P(d, SY)
    let lines = ""
    for (let k = 0; k * 3.2 < roofH - 3; k++) {
      const y = top - k * 3.2
      const half = (xr - xl + 2 * e) / 2 * (1 - (k * 3.2) / roofH) - 1
      const n = Math.max(1, Math.round((half * 2) / 3.4))
      const step = (half * 2) / n
      lines += `M${n1(x + w / 2 - half)} ${n1(y)}`
      for (let i = 0; i < n; i++) lines += `a${n1(step / 2)} ${n1(Math.min(1.6, step / 2))} 0 0 0 ${n1(step)} 0`
    }
    s += L(lines, ink, 0.5)
    s += L(`M${n1(xl - e)} ${n1(top + 0.5)}L${n1(x + w / 2)} ${n1(top - roofH)}L${n1(xr + e)} ${n1(top + 0.5)}`, "#c7dcd0", 0.7).replace("<path", `<path class="mk-night" opacity="0.55"`)
  } else {
    const inset = type === "hip" ? 9 : 4
    const d = `M${n1(xl - e)} ${n1(top + 0.5)}L${n1(xl + inset)} ${n1(top - roofH)}H${n1(xr - inset)}L${n1(xr + e)} ${n1(top + 0.5)}Z`
    s += P(d, c(roof), O) + P(d, SY) + P(`M${n1(xr - inset)} ${n1(top - roofH)}L${n1(xr + e)} ${n1(top + 0.5)}H${n1(xr - inset - 2)}Z`, "#000", ` opacity="0.16"`)
    if (type === "thatch") {
      // Layers of straw, each with a ragged lower edge.
      let d = ""
      for (let k = 0; k < 3; k++) {
        const y = top - roofH + (roofH * (k + 1)) / 3.4
        const f = (y - (top - roofH)) / roofH
        const a = xl + inset - (inset + e) * f
        const b = xr - inset + (inset + e) * f
        d += `M${n1(a)} ${n1(y)}`
        for (let px = a; px < b - 2; px += 2.4) d += `l1.2 1.1l1.2 -1.1`
      }
      for (let px = xl; px < xr; px += 2.2) d += `M${n1(px)} ${n1(top - roofH + 1.5)}l0.6 ${n1(roofH * 0.3)}`
      s += L(d, ink, 0.5)
      let fringe = `M${n1(xl - e)} ${n1(top + 0.5)}`
      for (let px = xl - e; px < xr + e; px += 2.5) fringe += `l1.25 1.8l1.25 -1.8`
      s += P(fringe + `V${n1(top - 1)}H${n1(xl - e)}Z`, c(roof), O)
    } else {
      // Courses of slates, the joints staggered.
      let d = ""
      for (let k = 1; k * 3 < roofH - 0.5; k++) {
        const y = top - k * 3
        const f = (k * 3) / roofH
        const a = xl - e + (inset + e) * f
        const b = xr + e - (inset + e) * f
        d += `M${n1(a)} ${n1(y)}H${n1(b)}`
        for (let px = a + (k % 2 ? 1.6 : 3.2); px < b; px += 3.2) d += `M${n1(px)} ${n1(y)}v3`
      }
      s += L(d, ink, 0.4)
      s += L(`M${n1(xl - e)} ${n1(top + 0.5)}L${n1(xl + inset)} ${n1(top - roofH)}H${n1(xr - inset)}L${n1(xr + e)} ${n1(top + 0.5)}`, "#c7dcd0", 0.7).replace("<path", `<path class="mk-night" opacity="0.55"`)
    }
  }
  s += R(xl - e, top + 0.5, xr - xl + 2 * e, 3.2, EAVE)
  return s
}

function chimney(x, y, h, puffs = true) {
  return R(x, y - h, 4.2, h, c("brick"), O) + R(x, y - h, 4.2, h, SX) + R(x - 0.6, y - h - 1.2, 5.4, 1.6, c("stonedk")) + (puffs ? smoke(x + 2, y - h - 3.5) : "")
}

function win(x, y, w, h, shutters = true) {
  let s = E(x + w / 2, y + h / 2, w * 1.5, h * 1.3, "url(#mkg-glow)", ` class="mk-night" opacity="0.55"`)
  s += R(x - 0.7, y - 0.7, w + 1.4, h + 1.4, c("wooddk")) + R(x, y, w, h, c("glass"), ` class="a-flicker"`) + R(x, y, w, h, SY)
  // Leaded diamond panes, clipped to the glass by a nested viewport.
  let lead = ""
  for (let k = -h; k < w + h; k += 2.6) lead += `M${n1(k)} 0l${n1(h)} ${n1(h)}M${n1(k)} ${n1(h)}l${n1(h)} ${n1(-h)}`
  s += `<svg x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" overflow="hidden"><path d="${lead}" fill="none" stroke="var(--sc-wooddk)" stroke-width="0.3" opacity="0.7"/></svg>`
  s += L(`M${n1(x + w / 2)} ${n1(y)}v${n1(h)}M${n1(x)} ${n1(y + h / 2)}h${n1(w)}`, c("wooddk"), 0.6)
  s += P(`M${n1(x + 0.6)} ${n1(y + h / 2 - 0.6)}l${n1(w / 2 - 1.2)} ${n1(-h / 2 + 1.2)}h1.4l${n1(-w / 2 + 1.2)} ${n1(h / 2 - 1.2)}z`, "#fff", ` opacity="0.35" class="mk-day"`)
  s += R(x - 1.2, y + h + 0.7, w + 2.4, 1.2, c("stonedk"))
  if (shutters) for (const sx of [x - w / 2 - 1.3, x + w + 1.3]) s += R(sx, y - 0.7, w / 2, h + 1.4, T, O) + R(sx, y - 0.7, w / 2, h + 1.4, SX) + L(`M${n1(sx + w / 4)} ${n1(y)}v${n1(h)}`, "#000", 0.4).replace("<path", `<path opacity="0.25"`)
  return s
}

function door(x, w, h, fill = T) {
  const d = `M${n1(x)} ${G}V${n1(G - h + w / 2)}A${n1(w / 2)} ${n1(w / 2)} 0 0 1 ${n1(x + w)} ${n1(G - h + w / 2)}V${G}Z`
  let planks = ""
  for (let px = x + w / 4; px < x + w - 0.5; px += w / 4) planks += `M${n1(px)} ${G}V${n1(G - h + w / 2 - Math.sqrt(Math.max(0, (w / 2) ** 2 - (px - x - w / 2) ** 2)) + 0.6)}`
  return R(x - 1.2, G - h - 1, w + 2.4, h + 1, c("stonedk"), ` rx="${n1(w / 2 + 1)}"`) + P(d, fill, O) + P(d, SX) +
    L(planks, "#000", 0.35).replace("<path", `<path opacity="0.35"`) +
    L(`M${n1(x)} ${n1(G - h * 0.72)}h${n1(w * 0.6)}M${n1(x)} ${n1(G - h * 0.25)}h${n1(w * 0.6)}`, c("metal"), 0.9) +
    C(x + w * 0.78, G - h * 0.45, 0.7, c("gold"))
}

/** A wall lantern: lit at night, with its glow on the wall and the ground. */
function lantern(x, y) {
  return E(x, y + 3, 9, 7, "url(#mkg-glow)", ` class="mk-night" opacity="0.7"`) + E(x, G + 4, 12, 3.2, "url(#mkg-glow)", ` class="mk-night" opacity="0.45"`) +
    L(`M${n1(x - 3)} ${n1(y - 2)}h3v1.5`, c("metal"), 0.7) + P(`M${n1(x - 1.6)} ${n1(y)}h3.2l-0.5 4h-2.2z`, c("flame"), ` stroke="var(--sc-metal)" stroke-width="0.6" class="a-flicker"`) +
    P(`M${n1(x - 2)} ${n1(y)}l2-1.6l2 1.6z`, c("metal"))
}

/** A striped awning in the street colour. */
function awning(x, w, y, d = 6) {
  let s = P(`M${n1(x)} ${n1(y)}H${n1(x + w)}L${n1(x + w + 2.5)} ${n1(y + d)}H${n1(x - 2.5)}Z`, T, O)
  const n = Math.max(3, Math.round(w / 5))
  for (let i = 0; i < n; i += 2) {
    const a = x + (w * i) / n
    const b = x + (w * (i + 1)) / n
    const a2 = x - 2.5 + ((w + 5) * i) / n
    const b2 = x - 2.5 + ((w + 5) * (i + 1)) / n
    s += P(`M${n1(a)} ${n1(y)}H${n1(b)}L${n1(b2)} ${n1(y + d)}H${n1(a2)}Z`, "#fff", ` opacity="0.38"`)
  }
  let sc = `M${n1(x - 2.5)} ${n1(y + d)}`
  const step = (w + 5) / n
  for (let i = 0; i < n; i++) sc += `a${n1(step / 2)} ${n1(step / 2.4)} 0 0 0 ${n1(step)} 0`
  return s + P(sc + "Z", T, O) + P(`M${n1(x)} ${n1(y)}H${n1(x + w)}L${n1(x + w + 2.5)} ${n1(y + d)}H${n1(x - 2.5)}Z`, SY) + R(x - 2, y + d + 1.5, w + 4, 3.5, EAVE)
}

/** A shop sign hanging from a bracket, with the trade's picture on it. */
function sign(wallX, y, name, dir = 1) {
  const sx = wallX + dir * 4
  const bx = dir > 0 ? sx : sx - 17
  const board = g(
    L(`M${n1(bx + 2.5)} ${n1(y)}v2.4M${n1(bx + 14.5)} ${n1(y)}v2.4`, c("metal"), 0.6) +
    R(bx, y + 2.4, 17, 15, c("woodlt"), O + ` rx="1.6"`) + R(bx, y + 2.4, 17, 15, SY, ` rx="1.6"`) +
    R(bx + 1.2, y + 3.6, 14.6, 12.6, "none", ` rx="1" stroke="var(--sc-gold)" stroke-width="0.6"`) +
    `<g transform="translate(${n1(bx + 2.1)} ${n1(y + 4.4)}) scale(0.215)" fill="none" stroke="var(--sc-line)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${glyph(name)}</g>`,
    ` class="a-sign"`)
  return L(`M${n1(wallX)} ${n1(y)}H${n1(dir > 0 ? bx + 17 : bx)}M${n1(wallX)} ${n1(y + 3)}l${n1(dir * 3)} -3`, c("wooddk"), 1) + board
}

function barrel(x, y, s = 1) {
  return R(x - 4 * s, y - 9 * s, 8 * s, 9 * s, c("wood"), O + ` rx="${n1(2.4 * s)}"`) +
    L(`M${n1(x - 4 * s)} ${n1(y - 7 * s)}h${n1(8 * s)}M${n1(x - 4 * s)} ${n1(y - 2 * s)}h${n1(8 * s)}`, c("metal"), 0.9 * s)
}

function flowerBox(x, y, w, rnd) {
  let s = R(x - 1, y, w + 2, 2.2, c("wood"), O)
  for (let i = 0; i < 5; i++) {
    const fx = x + (i + 0.5) * (w / 5)
    s += C(fx, y - 0.4, 1.1, c("leaf")) + C(fx + (rnd() - 0.5), y - 1.2, 0.8, c(["c1", "c6", "c3", "c5"][Math.floor(rnd() * 4)]))
  }
  return s
}

/** Goods in a shop window: the same kind along one street. */
function display(group, x, y, w) {
  const item = {
    bakers: (ix) => E(ix, y - 1.4, 2, 1.4, c("bread"), O),
    tanners: (ix) => P(`M${n1(ix - 1.4)} ${n1(y)}v-4h1.6v2.6l1.6 0.6v0.8z`, c("hide"), O),
    smiths: (ix) => L(`M${n1(ix - 1.4)} ${n1(y - 0.6)}v-1.6a1.4 1.4 0 0 1 2.8 0v1.6`, c("steel"), 0.9),
    weavers: (ix, k) => R(ix - 1.4, y - 4.4, 2.8, 4.4, c(["c1", "c2", "c3", "c4", "c5", "c6"][k % 6]), O + ` rx="0.6"`),
    brewers: (ix, k) => k % 2 ? R(ix - 1, y - 4.6, 2, 4.6, c("leaf"), O + ` rx="0.8"`) : R(ix - 1.4, y - 3, 2.8, 3, c("woodlt"), O),
    guild: (ix, k) => k % 3 === 1 ? C(ix, y - 1.6, 1.5, c("c1"), O) : E(ix, y - 0.8, 1.6, 0.8, c("gold"), O),
  }[group]
  let s = ""
  for (let ix = x + 2.4, k = 0; ix < x + w - 1.5; ix += 4.2, k++) s += item(ix, k)
  return s
}

/* ---------- Street styles: buildings in one street look alike ---------- */

const STYLE = {
  bakers: {wall: "peach", roof: "tile", type: "gable", h: 42, roofH: 18, chimney: true, flowers: true},
  tanners: {wall: "sage", beam: "wooddk", roof: "thatch", type: "thatch", h: 38, roofH: 17},
  smiths: {wall: "stone", stone: true, roof: "slate", type: "side", h: 40, roofH: 13, chimney: true},
  weavers: {wall: "lilac", beam: "wood", jetty: 3, roof: "tile", type: "gable", h: 54, roofH: 15},
  brewers: {wall: "white", beam: "wooddk", roof: "tiledk", type: "gable", h: 46, roofH: 18},
  guild: {wall: "stonelt", stone: true, roof: "slate", type: "hip", h: 50, roofH: 14, flowers: true},
}

/** A shop in its street's style: neighbours either side, the shop, awning, sign and wares. */
// Three layouts, so the shops in a street are alike but not copies.
const LAYOUT = [
  {x: 27, w: 58, dh: 0, cols: 3},
  {x: 31, w: 50, dh: 7, cols: 2, dormer: true},
  {x: 29, w: 54, dh: -4, cols: 2, chimneyAt: 0.22},
]

function shop(name, group, wares, k, tall = 0) {
  const lay = LAYOUT[k % 3]
  const {x, w} = lay
  const doorAt = 0.64
  const st = {...STYLE[group]}
  st.h += lay.dh + tall
  const rnd = seeded(name)
  let s = sky(rnd)
  s += group === "tanners" ? grass(rnd) : cobbles(rnd)
  // Neighbours in the same style, cut by the frame.
  s += house({...st, x: -24, w: 30, h: st.h - 6, detail: false})
  s += house({...st, x: 94, w: 30, h: st.h - 4, detail: false})
  const top = G - st.h
  if (st.chimney) s += chimney(x + w * (lay.chimneyAt || 0.72), top - st.roofH * 0.45, 9)
  s += house({...st, x, w})
  // Upper windows, then the shop front.
  const upper = st.jetty ? [top + 5, top + 17] : [top + 6]
  const cols = lay.cols === 3 ? [x + 8, x + w / 2 - 4, x + w - 16] : [x + 8, x + w - 16]
  for (const y of upper) for (const wx of cols) s += win(wx, y, 8, 8)
  if (lay.dormer) {
    const dx = x + w / 2
    const dy = top - st.roofH * 0.35
    s += R(dx - 5, dy - 3, 10, 7, c(st.wall), O) + P(`M${n1(dx - 6.5)} ${n1(dy - 2.6)}L${n1(dx)} ${n1(dy - 8)}L${n1(dx + 6.5)} ${n1(dy - 2.6)}Z`, c(st.roof), O) + win(dx - 2.5, dy - 1.6, 5, 4.6, false)
  } else if (st.type === "gable" && !st.jetty) s += C(x + w / 2, top - st.roofH * 0.42, 2.4, c("glass"), O) + C(x + w / 2, top - st.roofH * 0.42, 2.4, SY)
  s += door(x + w * doorAt, 10, 18)
  const sw = w * doorAt - 9
  s += R(x + 5, G - 16, sw, 11, c("glass"), O) + R(x + 5, G - 16, sw, 11, SY)
  s += display(group, x + 6, G - 6.4, sw - 2) + R(x + 5, G - 5, sw, 2, c("wooddk"))
  s += awning(x + 3, w - 6, G - 24, 6)
  s += R(-30, G, 160, 3.5, EAVE)
  s += E(x + w * 0.32, G + 4, w * 0.3, 3.4, "url(#mkg-glow)", ` class="mk-night" opacity="0.5"`)
  s += lantern(x + w * doorAt + 14, G - 21)
  if (st.flowers) for (const wx of cols) s += flowerBox(wx, upper[upper.length - 1] + 9.6, 8, rnd)
  s += sign(x, G - 46, name, -1)
  return s + `<g transform="translate(${x} ${G}) scale(1.25) translate(${-x} ${-G})">${wares(x, w)}</g>`
}

/* ---------- Wares ---------- */

const loaf = (x, y) => E(x, y, 3.2, 1.9, c("bread"), O) + L(`M${n1(x - 1.4)} ${n1(y - 0.6)}l0.8 1M${n1(x + 0.2)} ${n1(y - 0.9)}l0.8 1`, c("wooddk"), 0.4)
const pie = (x, y) => E(x, y, 3, 1.3, c("bread"), O) + E(x, y - 0.6, 2.4, 0.7, c("thatchdk"))
const tub = (x, y, w, fill) => P(`M${n1(x)} ${n1(y - 7)}h${n1(w)}l-1 7h${n1(-w + 2)}z`, c("wood"), O) + E(x + w / 2, y - 7, w / 2, 1.3, fill, O)
const boot = (x, y) => P(`M${n1(x)} ${n1(y)}v6h4.5l0-1.6-2.4-0.6v-3.8z`, c("wooddk"), O)
const shield = (x, y, f) => P(`M${n1(x - 3.5)} ${n1(y)}h7v3.5c0 3-3.5 5-3.5 5s-3.5-2-3.5-5z`, f, O) + L(`M${n1(x)} ${n1(y + 0.8)}v6.6M${n1(x - 2.6)} ${n1(y + 3)}h5.2`, c("gold"), 0.8)
const shoe = (x, y) => L(`M${n1(x - 2)} ${n1(y + 2)}v-1.6a2 2 0 0 1 4 0v1.6`, c("metal"), 1.1)
const cloth = (x, y, w, h, f, d = 0) => P(`M${n1(x)} ${n1(y)}h${n1(w)}v${n1(h)}l-${n1(w / 4)} -1.2l-${n1(w / 4)} 1.2l-${n1(w / 4)} -1.2l-${n1(w / 4)} 1.2z`, f, O + ` class="a-wave"${delay(d)}`)
const coins = (x, y, n) => Array.from({length: n}, (_, i) => E(x, y - i * 1.1, 2.4, 0.9, c("gold"), O)).join("")
const banner = (x, y, f, d = 0) => L(`M${n1(x)} ${n1(y)}v-12`, c("wooddk"), 0.8) + P(`M${n1(x)} ${n1(y - 12)}h8l-2 2.5l2 2.5h-8z`, f, O + ` class="a-wave"${delay(d)}`)

const WARES = {
  "Bread stall": (x) => R(x - 14, G - 9, 24, 2, T, O) + R(x - 13, G - 7, 1.4, 7, c("wooddk")) + R(x + 7, G - 7, 1.4, 7, c("wooddk")) +
    loaf(x - 9, G - 10) + loaf(x - 3, G - 10.5) + loaf(x + 3, G - 10),
  "Pie shop": (x, w) => pie(x + 9, G - 6.5) + pie(x + 16, G - 6.5) + pie(x + 23, G - 6.5) + R(x + 4, G - 5, w * 0.62 - 7, 1.4, c("wooddk")),
  "Bakehouse": (x) => P(`M${n1(x - 20)} ${G}v-8a8 8 0 0 1 16 0v8z`, c("brick"), O) + P(`M${n1(x - 15)} ${G}v-4a3 3 0 0 1 6 0v4z`, c("fire"), ` class="a-flicker"`) +
    chimney(x - 14, G - 15, 6) + loaf(x - 12, G - 19),
  "Cobbler": (x) => boot(x + 6, G - 21) + boot(x + 13, G - 21) + boot(x + 20, G - 21) + R(x - 12, G - 4, 10, 4, c("wood"), O) + boot(x - 10, G - 10),
  "Tannery": (x) => R(x - 18, G - 22, 1.4, 22, c("wooddk")) + R(x - 3, G - 22, 1.4, 22, c("wooddk")) + R(x - 18, G - 22, 16.4, 1.4, c("wooddk")) +
    P(`M${n1(x - 16)} ${G - 20}l3 1l4-1l4 1l2-1l-1 5l1 4l-2 4l-4-1l-4 1l-3-1l1-4l-1-4z`, c("hide"), O + ` class="a-wave"`) +
    tub(x + 36, G, 10, c("thatchdk")) + tub(x + 47, G, 10, c("wood")),
  "Saddler": (x) => R(x - 17, G - 8, 14, 1.6, c("wooddk")) + L(`M${n1(x - 16)} ${G - 6.4}l-1.5 6.4M${n1(x - 4.5)} ${G - 6.4}l1.5 6.4`, c("wooddk"), 1.2) +
    P(`M${n1(x - 17)} ${G - 8}c0-5 4-4 7-4s7-1 7 4c-2 2-12 2-14 0z`, c("woodlt"), O) + L(`M${n1(x - 10)} ${G - 5}v5`, c("metal"), 0.6),
  "Farrier": (x) => shoe(x + 10, G - 30) + shoe(x + 16, G - 30) + shoe(x + 22, G - 30) + R(x - 14, G - 12, 1.8, 12, c("wooddk")) + C(x - 13.1, G - 9, 1.2, "none", ` stroke="var(--sc-metal)" stroke-width="0.7"`),
  "Blacksmith": (x) => P(`M${n1(x - 18)} ${G - 7}h12l-2 2.4h-2v3h3v1.6h-10v-1.6h3v-3h-2z`, c("metal"), O) +
    P(`M${n1(x + 6)} ${G}v-11a7 7 0 0 1 14 0v11z`, c("wooddk"), O) + P(`M${n1(x + 8)} ${G}v-7a5 5 0 0 1 10 0v7z`, c("fire"), ` class="a-flicker"`) +
    C(x - 6, G - 12, 0.5, c("flame"), ` class="a-twinkle"`) + C(x - 9, G - 14, 0.4, c("flame"), ` class="a-twinkle"${delay(-0.7)}`),
  "Armourer": (x) => shield(x + 9, G - 33, c("c2")) + shield(x + 19, G - 33, c("c4")) + R(x - 16, G - 14, 1.4, 14, c("wooddk")) +
    P(`M${n1(x - 18.5)} ${G - 14}a3.2 3.2 0 0 1 6.4 0v3h-6.4z`, c("steel"), O) + shield(x - 15.3, G - 9, T),
  "Dyer": (x) => tub(x - 20, G, 8, c("c1")) + tub(x - 11, G, 8, c("c2")) + L(`M${n1(x - 22)} ${G - 22}H${n1(x + 2)}`, c("wooddk"), 0.6) +
    cloth(x - 21, G - 22, 6, 9, c("c3")) + cloth(x - 14, G - 22, 6, 11, T, -0.4) + cloth(x - 7, G - 22, 6, 8, c("c4"), -0.8),
  "Weaver": (x) => R(x - 18, G - 4, 14, 4, c("wood"), O) + R(x - 17, G - 7, 12, 3, c("c2"), O + ` rx="1.4"`) + R(x - 16, G - 10, 10, 3, T, O + ` rx="1.4"`) + R(x - 15, G - 13, 8, 3, c("c3"), O + ` rx="1.4"`),
  "Tailor": (x) => P(`M${n1(x - 13)} ${G - 20}c-3 0-3 3-4 6l-1 6h10l-1-6c-1-3-1-6-4-6z`, T, O) + L(`M${n1(x - 13)} ${G - 20}v-2M${n1(x - 13)} ${G - 10}v10M${n1(x - 16)} ${G}h6`, c("wooddk"), 0.8) +
    L(`M${n1(x - 22)} ${G - 24}H${n1(x - 2)}`, c("wooddk"), 0.6) + cloth(x - 7, G - 24, 4, 7, c("c6"), -0.5),
  "Alehouse": (x) => R(x - 19, G - 5, 14, 1.4, c("wood")) + R(x - 18, G - 4, 1.2, 4, c("wooddk")) + R(x - 7, G - 4, 1.2, 4, c("wooddk")) +
    barrel(x - 21, G) + C(x + 59, G - 45, 3.6, c("leaf"), O) + L(`M${n1(x + 56)} ${G - 45}h-6`, c("wooddk"), 1),
  "Brewery": (x) => barrel(x - 15, G, 1.3) + barrel(x - 5, G, 1.3) + barrel(x - 10, G - 11.7, 1.3) + chimney(x + 4, G - 46, 16),
  "Inn": (x) => P(`M${n1(x - 22)} ${G - 4}h14l2-5h-18z`, c("woodlt"), O) + C(x - 18, G - 3, 3.5, "none", ` stroke="var(--sc-wooddk)" stroke-width="1.2"`) + C(x - 9, G - 3, 3.5, "none", ` stroke="var(--sc-wooddk)" stroke-width="1.2"`) +
    barrel(x + 60, G),
  "Goldsmith": (x) => coins(x + 10, G - 8, 3) + coins(x + 16, G - 8, 5) + C(x + 23, G - 11, 1.8, c("gold"), O) + C(x + 26, G - 9.5, 1.2, c("c1"), O) +
    banner(x - 6, G, T),
  "Moneylender": (x) => R(x - 19, G - 7, 14, 7, c("wood"), O + ` rx="1"`) + P(`M${n1(x - 19)} ${G - 7}a7 3 0 0 1 14 0z`, c("woodlt"), O) + L(`M${n1(x - 12)} ${G - 7}v7`, c("metal"), 1) +
    coins(x + 10, G - 8, 4) + banner(x - 22, G, T, -0.6),
  "Guildhall": () => "",
}

/* ---------- Special places ---------- */

function guildhall() {
  const rnd = seeded("Guildhall")
  let s = sky(rnd) + cobbles(rnd)
  s += house({...STYLE.guild, x: 8, w: 84, h: 46, roofH: 13})
  // Bell turret with a clock.
  s += R(44, 12, 12, 16, c("stonelt"), O) + P(`M42 12L50 2L58 12Z`, c("slate"), O) + C(50, 20, 3.6, c("white"), O) + L(`M50 20v-2.4M50 20h1.8`, c("line"), 0.6)
  // Arcade below, hall windows above.
  for (let i = 0; i < 4; i++) {
    const ax = 14 + i * 19
    s += P(`M${ax} ${G}v-12a5.5 5.5 0 0 1 11 0v12z`, c("door"), O)
    s += win(ax + 2, 46, 7, 11, false)
    s += R(ax - 1.5, 44, 14, 1.4, c("gold"))
  }
  s += banner(10, 52, T) + banner(82, 52, T, -0.5) + R(8, 39.5, 84, 1.6, c("gold"))
  return s
}

function gate(name) {
  const rnd = seeded(name)
  let s = sky(rnd, {far: false}) + grass(rnd)
  s += P(`M38 ${G}L28 100H72L62 ${G}Z`, c("ground"))
  const tower = x => R(x, 36, 20, 50, c("stone"), O) + P(`M${x - 2} 36L${x + 10} 18L${x + 22} 36Z`, c("slate"), O) + win(x + 7, 46, 6, 9, false) +
    L(`M${x + 0.5} 54H${x + 19.5}M${x + 0.5} 66H${x + 19.5}`, c("stonedk"), 0.5)
  s += R(30, 44, 40, 42, c("stone"), O)
  for (let x = 30; x < 70; x += 6) s += R(x, 40, 4, 4, c("stone"), O)
  for (let y = 50; y < G; y += 6) s += L(`M30.4 ${y}H69.6`, c("stonedk"), 0.5)
  s += P(`M40 ${G}V64a10 10 0 0 1 20 0V${G}Z`, c("door"), O)
  s += L(`M43 56v20M47 54v22M51 54v22M55 55v21M41 62h18M41 70h18`, c("metal"), 0.9)
  s += tower(14) + tower(66)
  s += L(`M24 18v-8M76 18v-8`, c("wooddk"), 0.8) + P(`M24 10h8l-2 2.4l2 2.4h-8z`, c("c3"), O + ` class="a-wave"`) + P(`M76 10h8l-2 2.4l2 2.4h-8z`, c("c3"), O + ` class="a-wave"${delay(-0.6)}`)
  s += g(C(34, 58, 1.4, c("flame"), ` class="a-flicker"`) + C(66, 58, 1.4, c("flame"), ` class="a-flicker"${delay(-0.4)}`), ` class="mk-night"`)
  return s
}

function watermill() {
  const rnd = seeded("Watermill")
  let s = sky(rnd) + grass(rnd, 78)
  s += house({wall: "woodlt", beam: "wooddk", roof: "thatch", type: "thatch", x: 46, w: 44, h: 34, roofH: 15, base: 82})
  s += win(54, 56, 7, 7) + win(74, 56, 7, 7) + door(64, 9, 15)
  s += R(0, 82, 100, 18, c("water")) + L(`M4 88h10M24 92h14M50 89h12M70 94h16M8 97h10`, c("waterlt"), 0.8).replace("<path", `<path class="a-water"`)
  let wheel = C(30, 70, 18, "none", ` stroke="var(--sc-wooddk)" stroke-width="2"`) + C(30, 70, 13, "none", ` stroke="var(--sc-wood)" stroke-width="1"`) + C(30, 70, 2.4, c("metal"))
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4
    wheel += L(`M30 70L${n1(30 + Math.cos(a) * 18)} ${n1(70 + Math.sin(a) * 18)}`, c("wooddk"), 1.2)
    wheel += R(30 + Math.cos(a) * 18 - 2, 70 + Math.sin(a) * 18 - 2, 4, 4, c("wood"), O + ` transform="rotate(${k * 45} ${n1(30 + Math.cos(a) * 18)} ${n1(70 + Math.sin(a) * 18)})"`)
  }
  s += g(wheel, ` class="a-spin"`)
  return s + R(0, 86, 100, 14, c("water"), ` opacity="0.55"`)
}

function windmill() {
  const rnd = seeded("Windmill")
  let s = sky(rnd, {far: false}) + P(`M-10 100Q50 62 110 100Z`, c("grass"))
  s += L(`M44 86l6-22l6 22M47 76h6`, c("wooddk"), 1.4)
  s += R(38, 40, 24, 26, c("woodlt"), O) + P(`M36 40L50 30L64 40Z`, c("thatch"), O) + L(`M42 44v20M46 44v20M50 44v20M54 44v20M58 44v20`, c("wood"), 0.5)
  s += win(46, 48, 7, 7, false)
  let sails = ""
  for (let k = 0; k < 4; k++) {
    sails += g(R(48.6, 4, 2.8, 32, c("wooddk")) + R(51.4, 6, 7, 26, c("white"), O + ` opacity="0.92"`) +
      L(`M51.4 12h7M51.4 18h7M51.4 24h7`, c("wood"), 0.5), ` transform="rotate(${k * 90} 50 36)"`)
  }
  s += g(sails + C(50, 36, 2.6, c("metal")), ` class="a-spin slow"`)
  return s
}

function crier() {
  const rnd = seeded("Town Crier")
  let s = sky(rnd) + cobbles(rnd)
  s += house({wall: "peach", roof: "tile", x: -6, w: 28, h: 40}) + house({wall: "lilac", roof: "slate", type: "side", x: 74, w: 32, h: 44}) + win(4, 54, 7, 8, false) + win(82, 52, 7, 8, false)
  // Notice board.
  s += R(72, 60, 2, 26, c("wooddk")) + R(64, 56, 18, 12, c("woodlt"), O) + R(66, 58, 6, 8, c("white"), O) + R(74, 58, 6, 6, c("white"), O)
  // The crier: coat, hat, bell.
  const fig =
    E(44, 86.2, 2.8, 1.2, c("wooddk")) + E(52.6, 86.2, 2.8, 1.2, c("wooddk")) +
    R(42.4, 73, 2.8, 12.6, c("c2"), O) + R(51, 73, 2.8, 12.6, c("c4"), O) +
    P(`M39.5 77L42 59Q48 55.5 54 59L56.5 77Z`, c("c1"), O) + P(`M39.5 77L42 59Q48 55.5 54 59L56.5 77Z`, SX) +
    P(`M45.6 57.6h4.8L51 77h-6z`, c("gold"), O) + R(41, 67.6, 14.4, 2, c("wooddk")) + R(46.6, 67.4, 2.6, 2.4, c("gold")) +
    L(`M42.5 60.5L38.5 70`, c("c1"), 3) + C(38.4, 70.6, 1.5, c("skin"), O) + R(34.6, 69.4, 4.6, 7, c("white"), O + ` rx="1"`) + L(`M35.6 71.4h2.6M35.6 73.2h2.6`, c("line"), 0.3) +
    C(48, 51.4, 4.4, c("skin"), O) + C(49.9, 50.8, 0.5, c("line")) + E(51.2, 53.2, 0.9, 0.7, c("wooddk")) +
    P(`M42.3 49.4Q48 43.6 53.7 49.4Z`, c("c2"), O) + E(48, 49.4, 6.6, 1.3, c("c2"), O) + P(`M45 46c-3-5 2-8 5-6c-3 0-4 2-5 6z`, c("c3"), O)
  s += g(fig, ` class="a-bob"`)
  s += g(L(`M53.6 60L59.4 53`, c("c1"), 3) + C(59.8, 52.6, 1.5, c("skin"), O) + P(`M59 50.6l2.6-5.6l4.4 3.4z`, c("gold"), O) + C(63.3, 50.2, 0.8, c("metal")), ` class="a-bell"`)
  s += L(`M64 42l4-3M65 47h5M64 51l4 2`, c("line"), 0.8)
  return s
}

function toll() {
  const rnd = seeded("Bridge Toll")
  let s = sky(rnd) + grass(rnd, 70)
  s += R(0, 72, 100, 28, c("water")) + R(0, 72, 100, 28, SY) + L(`M20 90h12M44 95h10M60 88h14M30 84h8`, c("waterlt"), 0.8).replace("<path", `<path class="a-water"`)
  // The bridge: a deck on one wide arch, the river showing through.
  const arch = `M0 66H100V100H88A38 20 0 0 0 12 100H0Z`
  s += P(arch, c("stone"), O) + P(arch, SY) + L(`M12 100A38 20 0 0 1 88 100`, c("stonedk"), 2.2)
  let blocks = ""
  for (let a = 0.08; a < 1; a += 0.09) blocks += `M${n1(50 - 38 * Math.cos(Math.PI * a))} ${n1(100 - 20 * Math.sin(Math.PI * a))}l${n1(-3 * Math.cos(Math.PI * a))} ${n1(-3 * Math.sin(Math.PI * a))}`
  s += L(blocks, c("stonedk"), 0.6)
  for (let x = 2; x < 100; x += 8) s += R(x, 62, 4, 4, c("stone"), O)
  s += R(0, 65.4, 100, 1.4, c("stonedk"))
  s += house({wall: "sage", beam: "wooddk", roof: "thatch", type: "thatch", x: 8, w: 22, h: 22, roofH: 11, base: 66}) + win(15, 50, 7, 6) + door(24, 4.6, 9).replaceAll(`${G}`, "66")
  s += R(70, 46, 2.4, 20, c("wooddk")) + g(R(42, 46, 30, 3, "#fff", O) + R(46, 46, 5, 3, c("c1")) + R(56, 46, 5, 3, c("c1")) + R(66, 46, 4, 3, c("c1")), ` class="a-bob"`)
  s += coins(36, 65, 3) + lantern(33, 52)
  return s
}

function marketCross() {
  const rnd = seeded("Market Cross")
  let s = sky(rnd) + cobbles(rnd)
  const stall = (x, f) => R(x + 1, 68, 1.4, 18, c("wooddk")) + R(x + 21, 68, 1.4, 18, c("wooddk")) + awning(x + 2, 20, 62, 7).replaceAll(T, f) + R(x, 76, 24, 3, c("wood"), O)
  s += stall(-4, c("c2")) + stall(80, c("c4"))
  s += R(28, 80, 44, 6, c("stone"), O) + R(34, 74, 32, 6, c("stone"), O) + R(40, 68, 20, 6, c("stone"), O)
  s += R(47, 30, 6, 38, c("stonelt"), O) + R(39, 38, 22, 6, c("stonelt"), O) + C(50, 41, 2, c("gold"))
  for (let i = 0; i < 3; i++) s += L(`M${n1(14 + i * 9)} ${n1(26 + i * 5)}q2-2 4 0q2-2 4 0`, c("line"), 0.8).replace("<path", `<path class="a-bird"${delay(-i * 0.3)}`)
  return s
}

function stocks() {
  const rnd = seeded("The Stocks")
  let s = sky(rnd) + grass(rnd)
  s += L(`M2 74h30M2 80h30M6 70v16M16 70v16M26 70v16`, c("wood"), 1.4)
  s += R(36, 70, 2.4, 16, c("wooddk")) + R(66, 70, 2.4, 16, c("wooddk"))
  s += R(32, 62, 40, 9, c("woodlt"), O) + L(`M32 66.5H72`, c("wooddk"), 0.6)
  for (const x of [42, 52, 62]) s += C(x, 66.5, 2.2, c("door"))
  s += R(80, 79, 8, 7, c("wood"), O) + E(84, 79, 4, 1.2, c("water"))
  s += P(`M14 86l2-5l3 1l2-3l2 4l2-1l1 4z`, c("grass2"))
  return s
}

function fair() {
  const rnd = seeded("Fair Green")
  let s = sky(rnd, {far: false}) + grass(rnd, 76)
  const tent = (x, w, a, b) => {
    let t = P(`M${x} 86V66L${x + w / 2} 50L${x + w} 66V86Z`, a, O)
    for (let i = 1; i < 6; i += 2) t += P(`M${n1(x + (w * i) / 6)} 86V${n1(66 - (16 * Math.min(i, 6 - i)) / 3)}L${n1(x + (w * (i + 1)) / 6)} ${n1(66 - (16 * Math.min(i + 1, 5 - i)) / 3)}V86Z`, b, ` opacity="0.9"`)
    return t + P(`M${n1(x + w / 2 - 4)} 86v-10a4 4 0 0 1 8 0v10z`, c("door"), O) + banner(x + w / 2, 50, c("c3"), -rnd())
  }
  s += tent(4, 34, c("c1"), "#fff") + tent(62, 34, c("c2"), "#fff")
  s += R(49, 22, 2, 64, c("woodlt"), O) + C(50, 21, 2, c("gold"))
  s += L(`M50 24L40 52M50 24L60 52M50 24L46 56M50 24L54 56`, c("c5"), 0.8)
  let bunting = L(`M0 30Q25 40 50 26Q75 40 100 30`, c("wooddk"), 0.5)
  const cols = ["c1", "c3", "c4", "c2", "c6", "c5"]
  for (let i = 0; i < 10; i++) {
    const x = 4 + i * 10
    const y = 30 + Math.sin((x / 100) * Math.PI * 2) * -4 + 3
    bunting += P(`M${x} ${n1(y)}h5l-2.5 4z`, c(cols[i % 6]))
  }
  s += g(bunting, ` class="a-sway"`)
  return s
}

function sheriff() {
  const rnd = seeded("Sheriff")
  let s = sky(rnd, {far: false}) + P(`M-10 100Q50 58 110 100Z`, c("grass"))
  s += R(30, 34, 40, 48, c("stone"), O)
  for (let x = 30; x < 70; x += 6) s += R(x, 30, 4, 4, c("stone"), O)
  for (let y = 40; y < 82; y += 6) s += L(`M30.4 ${y}H69.6`, c("stonedk"), 0.5)
  s += win(36, 42, 6, 9, false) + win(58, 42, 6, 9, false) + P(`M44 82V70a6 6 0 0 1 12 0V82Z`, c("door"), O)
  s += P(`M50 50l2 4.6h5l-4 3l1.6 4.8L50 59.4l-4.6 3l1.6-4.8l-4-3h5z`, c("gold"), O)
  s += L(`M50 30v-14`, c("wooddk"), 0.9) + P(`M50 16h11l-3 3l3 3h-11z`, c("c1"), O + ` class="a-wave"`)
  s += g(C(32, 62, 1.6, c("fire"), ` class="a-flicker"`) + C(68, 62, 1.6, c("fire"), ` class="a-flicker"${delay(-0.3)}`), ` class="mk-night"`)
  return s
}

/* ---------- Every space ---------- */

const SPECIAL = {
  "Guildhall": guildhall, "Watermill": watermill, "Windmill": windmill, "Town Crier": crier, "Bridge Toll": toll,
  "Market Cross": marketCross, "The Stocks": stocks, "Fair Green": fair, "Sheriff": sheriff,
}

const cache = new Map()
/** The picture for space i, as SVG content for a 0 0 100 100 view box. */
export function scene(i) {
  const sp = SPACES[i]
  if (cache.has(sp.name)) return cache.get(sp.name)
  let s
  if (SPECIAL[sp.name]) s = SPECIAL[sp.name]()
  else if (sp.kind === "gate") s = gate(sp.name)
  else {
    const k = SPACES.filter(x => x.group === sp.group).indexOf(sp)
    s = shop(sp.name, sp.group, WARES[sp.name] || (() => ""), k, sp.name === "Inn" ? 6 : 0)
  }
  cache.set(sp.name, s)
  return s
}

/** The street colour a scene uses, as a style attribute. */
export const tintStyle = i => {
  const gr = SPACES[i].group
  return gr ? `--tint:var(--mk-${GROUPS[gr].tint})` : "--tint:var(--sc-c3)"
}
