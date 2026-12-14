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
  sign: ["#ffffff", "#2e222f"], signink: ["#2e222f", "#fbb954"],
  c1: ["#e83b3b", "#e83b3b"], c2: ["#4d9be6", "#4d9be6"], c3: ["#f9c22b", "#f9c22b"], c4: ["#1ebc73", "#1ebc73"],
  c5: ["#a884f3", "#a884f3"], c6: ["#f68181", "#f68181"],
}

/** CSS for the palette: night by default, day in light mode (as the app's own themes do).
 *  .sc-day and .sc-night force one look inside an element (for previews). */
export function paletteCss() {
  const set = k => Object.entries(PAL).map(([n, v]) => `--sc-${n}:${k === 2 ? DUSK[n] || `color-mix(in srgb,${v[0]} 55%,${v[1]})` : v[k]}`).join(";")
  // The street colour, toned down after dark so bright awnings don't glare.
  const tint = (sel, pct, imp = "") => `${sel} [style*="--tint"]{--sc-tint:${pct < 100 ? `color-mix(in srgb,var(--tint) ${pct}%,#000)` : "var(--tint)"}${imp}}`
  const light = ':root[data-theme="light"]'
  const auto = ':root:not([data-theme="dark"]):not([data-theme="oled"])'
  const show = (sel, on, off, imp = "") => `${sel} .mk-${on}{display:inline${imp}}${sel} .mk-${off}{display:none${imp}}`
  const I = "!important"
  return `:root{${set(1)}}.mk-day{display:none}${tint(":root", 80)}
${light}{${set(0)}}${show(light, "day", "night")}${tint(light, 100)}
@media (prefers-color-scheme: light){${auto}{${set(0)}}${show(auto, "day", "night")}${tint(auto, 100)}}
.sc-night{${set(1)}}${show(".sc-night", "night", "day", I)}${tint(".sc-night", 80, I)}
.sc-dusk{${set(2)}}${show(".sc-dusk", "night", "day", I)}${tint(".sc-dusk", 90, I)}
.sc-day{${set(0)}}${show(".sc-day", "day", "night", I)}${tint(".sc-day", 100, I)}`
}

/** Evening: a sunset sky and lit windows; everything else halfway between day and night. */
const DUSK = {
  skytop: "#484a77", sky: "#f57d4a", haze: "#fca790", far: "#7a3045", far2: "#9e4539",
  glass: "#fbb954", glasslt: "#fbff86", flame: "#fbff86", water: "#4d65b4", waterlt: "#f68181",
  sign: "#2e222f", signink: "#fbb954",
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
    lin("mkg-dn", [0, 1], stop(0, "#fff", 1) + stop(1, "#fff", 0)) +
    `<mask id="mkm-dn" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#mkg-dn)"/></mask>` +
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
const T = "var(--sc-tint, var(--tint))"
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
  let s = R(0, 0, 100, 100, c("sky")) + R(0, 0, 100, 62, c("skytop"), ` mask="url(#mkm-dn)"`) + R(0, 0, 100, 60, "url(#mkg-top)") + R(0, 40, 100, 48, c("haze"), ` mask="url(#mkm-up)"`)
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

/* ---------- Townsfolk ---------- */

/** Someone walking to the right, feet at (0, 0), about 20 tall. */
function person(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)]
  const coat = c(pick(["wood", "sage", "lilac", "slate", "woodlt", "tiledk", "c2", "stonedk", "thatchdk"]))
  const hose = c(pick(["wooddk", "slate", "thatchdk", "metal"]))
  const leg = (x, cls) => g(R(x, -8.4, 2, 7.6, hose) + E(x + 1.4, -0.6, 1.8, 0.9, c("wooddk")), ` class="${cls}"`)
  let s = leg(-2.2, "a-legb") + leg(0.2, "a-lega")
  s += g(R(-1.6, -15.6, 1.9, 7, coat, O) + C(-0.65, -8.4, 1, c("skin")), ` class="a-armb"`)
  s += P(`M-4.2 -7.6L-3.1 -16.2Q0 -17.6 3.1 -16.2L4.2 -7.6Z`, coat, O) + P(`M-4.2 -7.6L-3.1 -16.2Q0 -17.6 3.1 -16.2L4.2 -7.6Z`, SX) + R(-3.7, -11.8, 7.4, 1.1, c("wooddk"))
  s += C(0.6, -19.2, 2.7, c("skin"), O) + C(2.2, -19.6, 0.35, c("line"))
  const hat = pick(["hood", "cap", "straw", "hair", "coif"])
  if (hat === "hood") s += P(`M-2.6 -16.4Q-3.4 -22.8 0.8 -22.6Q3.9 -22.3 3.5 -19.8L1.9 -21Q-0.8 -20.8 -1 -16.6Z`, coat, O)
  else if (hat === "cap") s += P(`M-2.3 -20.6Q0.6 -24.6 3.6 -20.6Z`, c(pick(["c1", "c4", "c5", "tiledk"])), O) + E(2.8, -20.6, 2.2, 0.6, c("wooddk"))
  else if (hat === "straw") s += E(0.6, -20.9, 4.8, 1.1, c("thatch"), O) + P(`M-1.7 -20.9Q0.6 -24.6 2.9 -20.9Z`, c("thatch"), O)
  else if (hat === "coif") s += P(`M-2.3 -18Q-2.9 -22.8 0.8 -22.6Q3.9 -22.4 3.2 -20.4L1 -21.2Q-0.9 -20.4 -1.2 -17.8Z`, c("white"), O)
  else s += P(`M-2.2 -19.2Q-2.4 -22.6 0.8 -22.3Q3.4 -22.1 3.2 -20.6Q0.6 -21.4 -0.6 -18.6Z`, c(pick(["wooddk", "thatchdk", "tiledk"])))
  const carry = pick(["basket", "sack", "lantern", "lantern", "none"])
  let arm = R(-0.6, -15.6, 1.9, 7, coat, O) + C(0.35, -8.4, 1, c("skin"))
  if (carry === "basket") arm += P(`M-1.6 -7.8h4.4l-0.7 3.4h-3z`, c("thatch"), O) + E(0.6, -7.8, 1.6, 0.7, c("bread"))
  else if (carry === "lantern") arm += L(`M0.4 -8.4v1.6`, c("metal"), 0.4) + E(0.4, -4.6, 6, 5, "url(#mkg-glow)", ` class="mk-night" opacity="0.75"`) +
    P(`M-0.6 -6.8h2l-0.3 2.6h-1.4z`, c("flame"), ` stroke="var(--sc-metal)" stroke-width="0.4"`)
  else if (carry === "sack") s += P(`M-5.6 -16.4q-1.6 4 0.4 7.4h3.4q1.2-4-0.6-7.6z`, c("stonelt"), O)
  s += g(arm, ` class="a-arma"`)
  return g(s, ` class="a-stepbob"`)
}

// Where people walk in each special picture (feet line and size); none on the hills.
const PATHS = {"Windmill": null, "Sheriff": null, "Bridge Toll": {y: 65.6, s: 0.55}, "Watermill": {y: 81.4, s: 0.62}}

/** Two passers-by for the large, moving picture of a space (not drawn on the small board). */
export function townsfolk(i) {
  const name = SPACES[i].name
  const path = name in PATHS ? PATHS[name] : {y: 96, s: 0.9}
  if (!path) return ""
  const rnd = seeded(`${name} folk`)
  let out = ""
  for (let k = 0; k < 2; k++) {
    const x0 = 25 + k * 45
    const dur = 26 + rnd() * 14
    const left = k === 1
    const who = `<g transform="translate(${x0} ${n1(path.y + k * 1.5)}) scale(${n1(path.s * (1 + k * 0.08))})">${person(rnd)}</g>`
    const walk = `<g class="a-walk" style="--a:${-(x0 + 15)}px;--b:${115 - x0}px;animation-duration:${n1(dur)}s;animation-delay:${n1(-rnd() * dur)}s">${who}</g>`
    out += left ? `<g transform="matrix(-1 0 0 1 100 0)">${walk}</g>` : walk
  }
  return out
}

/* ---------- Town crier's cards ---------- */

function road(rnd, y0 = 72) {
  let s = grass(rnd, y0) + P(`M45 ${y0}H55L82 100H18Z`, c("ground")) + P(`M45 ${y0}H55L82 100H18Z`, SY, ` opacity="0.5"`)
  s += L(`M47.5 ${y0 + 2}L36 100M52.5 ${y0 + 2}L64 100`, c("cobble"), 0.8)
  return s
}
function signpost(x, y, arrows) {
  let s = R(x - 1.3, y, 2.6, 96 - y, c("wood"), O) + R(x - 1.3, y, 2.6, 96 - y, SX)
  arrows.forEach(([dir, body], k) => {
    const ay = y + 2 + k * 9
    const d = dir > 0 ? `M${x - 2} ${ay}h16l3.5 3.5l-3.5 3.5h-16z` : `M${x + 2} ${ay}h-16l-3.5 3.5l3.5 3.5h16z`
    s += P(d, c("woodlt"), O) + P(d, SY) + body(dir > 0 ? x + 6.5 : x - 6.5, ay + 3.5)
  })
  return s
}
function cart(x, y, tilt = 0) {
  const wheel = (cx, cy, r, cls = "") => g(C(cx, cy, r, "none", ` stroke="var(--sc-wooddk)" stroke-width="1.6"`) +
    L(`M${cx - r} ${cy}h${2 * r}M${cx} ${cy - r}v${2 * r}M${n1(cx - r * 0.7)} ${n1(cy - r * 0.7)}l${n1(r * 1.4)} ${n1(r * 1.4)}M${n1(cx - r * 0.7)} ${n1(cy + r * 0.7)}l${n1(r * 1.4)} ${n1(-r * 1.4)}`, c("wood"), 0.7) +
    C(cx, cy, 1.3, c("metal")), cls)
  let s = `<g transform="rotate(${tilt} ${x} ${y})">` + R(x - 22, y - 12, 40, 8, c("woodlt"), O) + R(x - 22, y - 12, 40, 8, SY) +
    L(`M${x - 22} ${y - 8}h40M${x - 12} ${y - 12}v8M${x} ${y - 12}v8M${x + 10} ${y - 12}v8`, c("wood"), 0.5) +
    L(`M${x + 18} ${y - 6}l16 4`, c("wooddk"), 1.4) + E(x - 10, y - 13, 6, 3, c("stonelt"), O) + E(x + 2, y - 13.5, 5, 3.4, c("thatch"), O) +
    wheel(x - 14, y - 2, 7) + `</g>`
  return {s, wheel}
}
function stall(x, y, w, awn) {
  return R(x + 1, y - 18, 1.4, 18, c("wooddk")) + R(x + w - 2.4, y - 18, 1.4, 18, c("wooddk")) + awning(x + 2, w - 4, y - 24, 7).replaceAll(T, awn) +
    R(x, y - 10, w, 3, c("wood"), O) + R(x + 2, y - 7, w - 4, 7, c("wooddk"), ` opacity="0.6"`)
}
function figure(rnd, x, y, sc, extra = "") {
  return `<g transform="translate(${x} ${y}) scale(${sc})">${person(rnd)}${extra}</g>`
}
const sparkles = (pts) => pts.map(([x, y, r], i) => P(`M${x} ${y - r}L${n1(x + r * 0.25)} ${n1(y - r * 0.25)}L${x + r} ${y}L${n1(x + r * 0.25)} ${n1(y + r * 0.25)}L${x} ${y + r}L${n1(x - r * 0.25)} ${n1(y + r * 0.25)}L${x - r} ${y}L${n1(x - r * 0.25)} ${n1(y - r * 0.25)}Z`, "#fff", ` class="a-twinkle"${delay(-i * 0.7)}`)).join("")
const purse = (x, y, s = 1) => P(`M${x - 6 * s} ${y}q-1-${8 * s} ${6 * s}-${9 * s}q${7 * s} 1 ${6 * s} ${9 * s}z`, c("hide"), O) + P(`M${x - 6 * s} ${y}q-1-${8 * s} ${6 * s}-${9 * s}q${7 * s} 1 ${6 * s} ${9 * s}z`, SX) +
  L(`M${n1(x - 2.4 * s)} ${n1(y - 8.4 * s)}q${n1(2.4 * s)} ${n1(1.6 * s)} ${n1(4.8 * s)} 0`, c("wooddk"), 0.8 * s) + P(`M${n1(x - 2 * s)} ${n1(y - 8.8 * s)}l-1.4-2.4l2.4 1zM${n1(x + 2 * s)} ${n1(y - 8.8 * s)}l1.4-2.4l-2.4 1z`, c("hide"), O)

const CARD_ART = [
  // Market day: the guild pays you.
  () => {
    const rnd = seeded("card market day")
    let s = sky(rnd) + cobbles(rnd)
    s += stall(-6, 86, 30, c("c4")) + stall(76, 86, 30, c("c2"))
    let bunting = L(`M0 44Q50 58 100 44`, c("wooddk"), 0.5)
    for (let i = 0; i < 9; i++) {
      const x = 6 + i * 11
      const y = 44 + Math.sin((x / 100) * Math.PI) * 7
      bunting += P(`M${x} ${n1(y)}h5l-2.5 4.4z`, c(["c1", "c3", "c4", "c2", "c6", "c5"][i % 6]))
    }
    s += g(bunting, ` class="a-sway"`)
    s += R(28, 80, 44, 3, c("wood"), O) + R(31, 83, 2.4, 9, c("wooddk")) + R(66.6, 83, 2.4, 9, c("wooddk"))
    s += P(`M36 68l2-8h24l2 8z`, c("wooddk"), O) + R(36, 68, 28, 12, c("wood"), O) + R(36, 68, 28, 12, SX) + L(`M36 72h28M50 68v12`, c("metal"), 0.9) + C(50, 74.5, 1.3, c("gold"))
    s += E(50, 67.6, 12.5, 3.6, c("gold"), O) + coins(42, 66, 3) + coins(57, 65.6, 4) + coins(50, 64.6, 2)
    return s + sparkles([[44, 60, 2.2], [58, 59, 1.8], [52, 56, 1.4]])
  },
  // The cart loses a wheel.
  () => {
    const rnd = seeded("card cart")
    let s = sky(rnd) + road(rnd)
    const {s: body, wheel} = cart(40, 88, -9)
    s += body + P(`M64 94q4-2 8-1M70 90q3-1 5 0`, "none", ` stroke="var(--sc-stonelt)" stroke-width="1" opacity="0.7"`)
    s += E(82, 95.6, 7, 1.4, "#000", ` opacity="0.2"`) + wheel(82, 88.6, 7, ` class="a-spin"`)
    s += E(34, 93, 4.2, 2.6, c("stonelt"), O) + E(27, 94, 3.6, 2.4, c("thatch"), O)
    return s
  },
  // A pilgrim buys your wares.
  () => {
    const rnd = seeded("card pilgrim")
    let s = sky(rnd) + cobbles(rnd)
    s += stall(10, 88, 38, T) + display("bakers", 13, 77.6, 32)
    const extra = L(`M5 -26v27`, c("wood"), 1.1) + E(5.4, -18, 1.6, 2.1, c("thatch"), O) +
      E(0.6, -21, 6.2, 1.3, c("wood"), O) + P(`M-2 -21Q0.6 -25 3.2 -21Z`, c("wood"), O) + P(`M-0.4 -21.8l1-1.6l1 1.6z`, "#fff")
    s += figure(rnd, 66, 95, 1.7, extra)
    s += C(56, 79, 1.6, c("gold"), O) + sparkles([[54, 75, 1.6]])
    return s
  },
  // A lost wager at the inn.
  () => {
    const rnd = seeded("card wager")
    let s = sky(rnd) + cobbles(rnd)
    s += house({x: -4, w: 108, h: 44, wall: "white", beam: "wooddk", roof: "tiledk", type: "side", roofH: 10})
    s += win(10, 52, 12, 10) + win(78, 52, 12, 10) + door(44, 12, 20, c("door")) + lantern(60, 58)
    s += R(18, 80, 64, 3, c("wood"), O) + R(22, 83, 2.6, 10, c("wooddk")) + R(75.4, 83, 2.6, 10, c("wooddk"))
    const mug = x => R(x, 72, 6, 8, c("woodlt"), O + ` rx="1"`) + L(`M${x} 74h6M${x} 78h6`, c("metal"), 0.5) + P(`M${x + 6} 74q3 0 3 2.4t-3 2.4`, "none", ` stroke="var(--sc-woodlt)" stroke-width="1"`) + E(x + 3, 72, 3.4, 1.4, "#fff")
    s += mug(26) + mug(66)
    const die = (x, y, pips, r) => `<g transform="rotate(${r} ${x + 3} ${y + 3})">` + R(x, y, 6, 6, "#fff", O + ` rx="1.2"`) + pips.map(([a, b]) => C(x + a, y + b, 0.6, c("line"))).join("") + `</g>`
    s += die(42, 74, [[1.5, 1.5], [3, 3], [4.5, 4.5]], -12) + die(51, 74.4, [[1.5, 1.5], [4.5, 4.5]], 8)
    return s + coins(60, 79.6, 3)
  },
  // Walk to the Market Cross.
  () => {
    const rnd = seeded("card cross")
    let s = sky(rnd) + road(rnd)
    s += R(48.4, 56, 3.2, 14, c("stonelt"), O) + R(45, 59, 10, 2.6, c("stonelt"), O) + R(44, 70, 12, 2.4, c("stone"), O)
    const cross = (x, y) => L(`M${x} ${y - 2.4}v4.8M${x - 1.8} ${y - 0.8}h3.6`, c("wooddk"), 0.9)
    s += signpost(26, 66, [[1, cross], [-1, (x, y) => coins(x, y + 1.6, 2)]])
    return s + sparkles([[50, 52, 2]])
  },
  // Ride to the nearest mill.
  () => {
    const rnd = seeded("card mill")
    let s = sky(rnd) + road(rnd, 74)
    s += P(`M56 75Q74 58 100 66V75Z`, c("grass2"))
    let sails = ""
    for (let k = 0; k < 4; k++) sails += R(77.4, 46, 1.2, 11, c("white"), ` transform="rotate(${k * 90} 78 57)"`)
    s += R(75, 57, 6, 8, c("woodlt"), O) + P(`M74.4 57l3.6-3l3.6 3z`, c("thatch"), O) + g(sails + C(78, 57, 0.9, c("metal")), ` class="a-spin"`)
    const wheel = (x, y) => C(x, y, 2.4, "none", ` stroke="var(--sc-wooddk)" stroke-width="0.8"`) + L(`M${x - 2.4} ${y}h4.8M${x} ${y - 2.4}v4.8`, c("wooddk"), 0.5)
    s += signpost(30, 64, [[1, wheel]])
    const shoe = L(`M-3 3v-3a3 3 0 0 1 6 0v3`, c("steel"), 1.4)
    return s + `<g transform="translate(60 92) rotate(-14)">${shoe}</g>`
  },
  // Take the road to the nearest gate.
  () => {
    const rnd = seeded("card gate")
    let s = sky(rnd, {far: false}) + road(rnd, 70)
    s += R(36, 50, 28, 20, c("stone"), O) + R(30, 44, 10, 26, c("stone"), O) + R(60, 44, 10, 26, c("stone"), O)
    for (const x of [30, 60]) s += P(`M${x - 1} 44l6-9l6 9z`, c("slate"), O) + L(`M${x + 5} 35v-5`, c("wooddk"), 0.5) + P(`M${x + 5} 30h5l-1.4 1.6l1.4 1.6h-5z`, c("c3"), ` class="a-wave"`)
    for (let x = 36; x < 64; x += 4) s += R(x, 47.4, 2.4, 2.6, c("stone"), O)
    s += P(`M44.6 70V61a5.4 5.4 0 0 1 10.8 0V70Z`, c("door"), O) + win(33, 52, 3.4, 4, false) + win(63.6, 52, 3.4, 4, false)
    return s + R(30, 50, 40, 20, SX)
  },
  // The sheriff's men march you to the stocks.
  () => {
    const rnd = seeded("card sheriff")
    let s = sky(rnd) + grass(rnd)
    s += R(18, 70, 2.4, 16, c("wooddk")) + R(48, 70, 2.4, 16, c("wooddk")) + R(14, 62, 40, 9, c("woodlt"), O) + L(`M14 66.5H54`, c("wooddk"), 0.6)
    for (const x of [24, 34, 44]) s += C(x, 66.5, 2.2, c("door"))
    const helm = P(`M-2.6 -20.6Q0.6 -25.6 3.8 -20.6Z`, c("steel"), O) + E(0.6, -20.6, 4.4, 0.9, c("steel"), O) +
      L(`M5.4 -30v31`, c("wooddk"), 0.9) + P(`M5.4 -30l-2.6 3.4l2.6 1.8l3-1.6z`, c("steel"), O) +
      P(`M-3.6 -15.4l7.2 0l-0.4 4.6l-3.2 1.4l-3.2-1.4z`, c("c1"), O) + P(`M0 -14.4l0.6 1.2h1.3l-1 0.8l0.4 1.3l-1.3-0.8l-1.3 0.8l0.4-1.3l-1-0.8h1.3z`, c("gold"))
    return s + figure(rnd, 74, 96, 1.6, helm)
  },
  // Repairs.
  () => {
    const rnd = seeded("card repairs")
    let s = sky(rnd) + cobbles(rnd)
    s += house({x: 16, w: 56, h: 34, wall: "peach", roof: "tile", type: "gable", roofH: 20}) + win(24, 60, 8, 7) + win(56, 60, 8, 7) + door(40, 10, 16)
    s += P(`M48 44l6-3l4 2l-6 3z`, c("door"))
    s += L(`M70 88L60 34M78 88L68 34`, c("wood"), 1.2)
    let rungs = ""
    for (let k = 1; k < 9; k++) rungs += `M${n1(70 - k * 1.85)} ${n1(88 - k * 6)}h8`
    s += L(rungs, c("wood"), 0.9)
    s += g(P(`M58 30l4-1.6l3 2.6l-4 1.6z`, c("tile"), O), ` class="a-bob"`)
    s += R(82, 82, 10, 4, c("tile"), O) + R(83, 78, 10, 4, c("tiledk"), O) + R(10, 82, 7, 4, c("metal"), O) + L(`M12 82l5-7`, c("wood"), 1.2) + R(15.6, 73.4, 4, 2.4, c("metal"), ` transform="rotate(-54 17 75)"`)
    return s + barrel(4, 86, 0.8)
  },
  // Go back three spaces.
  () => {
    const rnd = seeded("card back")
    let s = sky(rnd) + road(rnd)
    const step = (x, y, r) => `<g transform="rotate(${r} ${x} ${y})">${E(x, y, 1.6, 2.6, c("wooddk"), ` opacity="0.55"`)}${E(x, y - 3.6, 1.2, 1.1, c("wooddk"), ` opacity="0.55"`)}</g>`
    s += step(62, 96, -70) + step(54, 92, -74) + step(46, 95, -70) + step(38, 91, -76) + step(31, 94, -70)
    s += P(`M66 64Q50 46 32 60l-2.6-3.6l-2.4 10.4l10.4-1.6l-3-3Q50 52 62 68Z`, "#fff", O + ` class="a-bob"`)
    s += signpost(80, 62, [[-1, (x, y) => C(x - 3, y, 1, c("line")) + C(x, y, 1, c("line")) + C(x + 3, y, 1, c("line"))]])
    return s
  },
  // Summoned to the Guildhall.
  () => {
    let s = guildhall()
    s += P(`M24 70h52v20H24z`, c("stonelt"), O) + P(`M24 70h52v20H24z`, SY) + E(24, 80, 2.6, 10, c("thatch"), O) + E(76, 80, 2.6, 10, c("thatch"), O)
    s += L(`M32 75h30M32 79h36M32 83h26`, c("line"), 0.7)
    s += P(`M62 86l-2 7l2.6-1.6l1.6 2.4l1-7z`, c("c1")) + C(63.4, 85.4, 3.4, c("c1"), O) + C(63.4, 85.4, 1.6, c("tiledk"))
    return s
  },
  // A purse on the road.
  () => {
    const rnd = seeded("card purse")
    let s = sky(rnd) + road(rnd)
    s += E(50, 93, 13, 2, "#000", ` opacity="0.18"`) + purse(48, 92.6, 1.8) + coins(62, 94, 3) + E(67, 96, 2.6, 1, c("gold"), O) + E(36, 96, 2.6, 1, c("gold"), O) + E(58, 97, 2.6, 1, c("gold"), O)
    return s + sparkles([[52, 70, 2.6], [64, 82, 1.8], [38, 78, 1.6]]) + P(`M16 86l2-5l3 1l2-3l2 4l2-1l1 4z`, c("grass2")) + P(`M80 88l2-5l3 1l2-3l2 4l2-1l1 4z`, c("grass2"))
  },
  // Tithe.
  () => {
    const rnd = seeded("card tithe")
    let s = sky(rnd) + grass(rnd)
    s += house({x: 20, w: 60, h: 30, wall: "stone", stone: true, roof: "thatch", type: "thatch", roofH: 22})
    s += P(`M40 86V68h20v18z`, c("door"), O) + L(`M50 68v18M40 68l20 18M60 68L40 86`, c("wood"), 0.8)
    const sheaf = x => {
      let ears = ""
      for (let k = -3; k <= 3; k++) ears += E(x + k * 1.5, 70.6 + Math.abs(k) * 0.9, 1.1, 2.6, c("thatch"), O + ` transform="rotate(${k * 12} ${x + k * 1.5} ${70.6 + Math.abs(k) * 0.9})"`)
      return P(`M${x - 4.6} 86l2.6-13h4l2.6 13z`, c("thatch"), O) + L(`M${x - 2.6} 86l1.4-12M${x + 2.6} 86l-1.4-12M${x} 86v-12`, c("thatchdk"), 0.5) + ears + R(x - 3, 78, 6, 1.6, c("wooddk"))
    }
    s += sheaf(14) + sheaf(86) + sheaf(92)
    s += E(30, 92, 5, 4, c("stonelt"), O) + E(68, 93, 5.4, 4.2, c("stonelt"), O) + P(`M27 89h6M65 90h6`, "none", ` stroke="var(--sc-wooddk)" stroke-width="0.8"`)
    return s
  },
]

const cardCache = new Map()
/** The picture for card k of rules.CARDS. */
export function cardScene(k) {
  if (!cardCache.has(k)) cardCache.set(k, (CARD_ART[k] || CARD_ART[0])())
  return cardCache.get(k)
}
export const CARD_COUNT = CARD_ART.length

/**
 * For the small board: a big shop sign over the picture, with the trade's picture on it in a frame of the
 * street colour, so each trade reads at a glance (the pictures alone look alike at that size).
 */
export function cellSign(i) {
  const sp = SPACES[i]
  if (sp.kind !== "trade") return ""
  const x = 19, y = 12, w = 62, h = 54
  return L(`M${x + 8} 4V${y}M${x + w - 8} 4V${y}`, c("metal"), 1.6) +
    R(x - 1, y - 1, w + 2, h + 2, "#000", ` rx="8" opacity="0.35"`) +
    R(x, y, w, h, T, ` rx="8"`) + R(x + 5, y + 5, w - 10, h - 10, c("sign"), ` rx="4.5"`) +
    `<g transform="translate(${x + w / 2 - 24} ${y + h / 2 - 24}) scale(0.8)" fill="none" stroke="var(--sc-signink)" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">${glyph(sp.name)}</g>`
}
