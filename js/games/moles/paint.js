// Moles map art: palettes (day, and a night version on pure black for dark/OLED),
// the textured terrain painter, painted backgrounds, liquids and ambient effects.
import {H, M, hash, rng, noise, fbm} from "./terrain.js"

const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

/* ---------- Palettes ---------- */

const BASE = {
  soil: "#8b5a36", soilDark: "#6d4429", deep: "#3f2616", pebble: "#a97c55",
  top: "#5db53c", topLight: "#8be05a", topDark: "#3e8a2a", topDepth: 7, outline: "#2a1a0f",
  rock: "#8d9099", rockDark: "#6b6e77", crack: "#4d4f56", rockTop: null,
  wood: "#7a4b2a", woodDark: "#55331c",
  leaf: "#4caa3c", leafLight: "#7fd457", leafDark: "#2f7d2a",
  ice: "#9fd6f2", iceLight: "#e6f8ff",
  crystal: "#a66bff", crystalLight: "#f0dcff",
  cap: "#d9473f", capSpot: "#fff2e0", capDark: "#a32c27",
  brick: "#d6b07a", brickDark: "#b98f59", mortar: "#8a6436",
  basalt: "#3b3436", basaltDark: "#262123", vein: "#ff6a1f",
  grass: "#62c043", grassDark: "#3f9230", flowers: ["#ff6b8b", "#ffd84a", "#ffffff", "#b48cff"],
  glow: "#7dffd8", root: "#6b4a2e", burn: "#2b1d14",
  sky: ["#5aa9f0", "#9fd0ff", "#e4f3ff"], far: ["#b4d2e0", "#94c3a9", "#78b083"], sun: "#fff6c9",
  water: ["#47a3e6", "#1b5fa3"], waterLine: "#e3f5ff", cloud: "#ffffff",
  // Night: the sky is black; these light the edges.
  rim: "#7fae86", moon: "#f3efe2", nightFar: ["#05070b", "#080b11", "#0b0f17"], nightFarRim: "#1d2840",
  nightWater: "#02060c", nightWaterLine: "#2f7fd0", ambient: "fireflies",
}

const DAY = {
  meadow: {},
  dunes: {
    soil: "#e2b46b", soilDark: "#cc9852", deep: "#9c6c38", pebble: "#f0cd8e",
    top: "#f3d38f", topLight: "#fff0c6", topDark: "#dcb36c", topDepth: 9, outline: "#5a3a18",
    rock: "#cf9058", rockDark: "#ad6f3f", crack: "#7d4c28",
    leaf: "#4f9a4a", leafLight: "#7bc46c", leafDark: "#346d32",
    grass: "#b9a65a", grassDark: "#94843f",
    sky: ["#3f8fd8", "#8cc4ea", "#fbe0b0"], far: ["#ecd0a6", "#e0b682", "#d1a06a"], sun: "#fff3c4",
    water: ["#3fc0cf", "#167a96"], waterLine: "#eafcff",
    rim: "#c9b48a", ambient: "stars",
  },
  frost: {
    soil: "#7d6e66", soilDark: "#645852", deep: "#362e2a", pebble: "#998b83",
    top: "#f2f8ff", topLight: "#ffffff", topDark: "#c6daee", topDepth: 11, outline: "#1f2630",
    rock: "#7f8996", rockDark: "#5f6874", crack: "#424953", rockTop: "#eef6ff",
    wood: "#5b3d27", woodDark: "#3c2817",
    leaf: "#2f6e4e", leafLight: "#4f9a74", leafDark: "#1d4a34",
    sky: ["#6d9fd6", "#b2d0ef", "#eef6ff"], far: ["#dce7f3", "#bcd0e5", "#9db6d1"], sun: "#ffffff",
    water: ["#5b9bcd", "#24537f"], waterLine: "#f0faff",
    rim: "#d2e4ff", ambient: "snow",
  },
  grotto: {
    soil: "#6b5446", soilDark: "#57443a", deep: "#2c211b", pebble: "#86705f",
    top: "#7b8f4a", topLight: "#a9c463", topDark: "#5a6e34", topDepth: 6, outline: "#1a1210",
    rock: "#6f6a72", rockDark: "#55515a", crack: "#36333a",
    wood: "#eadcc2", woodDark: "#c3b093",
    cap: "#d9473f", capSpot: "#fff2e0", capDark: "#a32c27",
    crystal: "#a66bff", crystalLight: "#f3e2ff", glow: "#7dffd8",
    sky: ["#3a2c33", "#4e3c3c", "#5e4a3f"], far: ["#4b3b40", "#5a4848", "#6a5650"], sun: null,
    water: ["#2f7f9c", "#163d52"], waterLine: "#bdf3ff",
    rim: "#3fbf9c", ambient: "spores",
  },
  isles: {
    rock: "#8b8f9c", rockDark: "#6a6e7a",
    sky: ["#3f97ec", "#93cdff", "#fff0dc"], far: ["#ffffff", "#eef6ff", "#d8e9fa"], sun: "#fff8d8",
    water: ["#4aa8e8", "#1d64a8"],
    rim: "#8fb6e6", ambient: "fireflies",
  },
  volcano: {
    soil: "#5b4a43", soilDark: "#4a3c37", deep: "#241c1a", pebble: "#7a675d",
    top: "#6f6a5e", topLight: "#938c7c", topDark: "#4f4b43", topDepth: 5, outline: "#140d0b",
    rock: "#4a4446", rockDark: "#353032", crack: "#1d191a",
    wood: "#3a2a22", woodDark: "#22170f",
    grass: "#828a4c", grassDark: "#5e6636",
    sky: ["#4a3160", "#c05f58", "#f6ae68"], far: ["#7a4b5c", "#5e3a4b", "#44293a"], sun: "#ffd9a0",
    rim: "#ff8040", ambient: "embers",
  },
  fort: {
    top: "#57a83a", topLight: "#86d25a", topDark: "#3a7f2a",
    brick: "#b5ab9b", brickDark: "#968b7a", mortar: "#665d52",
    sky: ["#4f9be0", "#a5d2f6", "#fbefd9"], far: ["#a9c4d4", "#8fb89a", "#6ea27a"], sun: "#fff3c4",
  },
  wreck: {
    soil: "#efd29a", soilDark: "#dcb878", deep: "#b08a52", pebble: "#fae6be",
    top: "#f8e3b2", topLight: "#fff6dc", topDark: "#e6c98e", topDepth: 8, outline: "#5f4424",
    rock: "#9b8f84", rockDark: "#7a6f66", crack: "#51483f",
    wood: "#7c5434", woodDark: "#4e321d",
    leaf: "#3f9d4a", leafLight: "#74cc62", leafDark: "#256b33",
    grass: "#a9b060", grassDark: "#868c45",
    sky: ["#2b96e6", "#85d0f7", "#effcff"], far: ["#a7d8d0", "#86c7b8", "#63b39f"], sun: "#fffbe0",
    water: ["#36cfd0", "#0d7896"], waterLine: "#f0ffff",
    rim: "#bfe0d0",
  },
  moon: {
    soil: "#a7a6a1", soilDark: "#8e8d88", deep: "#5d5c58", pebble: "#c6c5c0",
    top: "#d9d8d3", topLight: "#f4f3ee", topDark: "#b6b5b0", topDepth: 6, outline: "#202024",
    rock: "#77767b", rockDark: "#5c5b60", crack: "#38373c",
    brick: "#e4e7ec", brickDark: "#b3b8c2", mortar: "#7b818d",
    sky: ["#4b63b0", "#93a9e2", "#dfe6f7"], far: ["#8d93a8", "#7a8094", "#686d80"], sun: null,
    rim: "#cfd4de", nightFarRim: "#3a3f4c", ambient: "stars",
  },
}

// At night, colours are mixed this far toward black (the sky is black on every map).
const NIGHT_DIM = 0.68
// Things that keep their glow at night.
const NIGHT_KEEP = ["crystal", "crystalLight", "glow", "vein", "rim", "moon", "nightFarRim", "nightWater", "nightWaterLine"]
const NIGHT_EXTRA = {
  meadow: {flowers: ["#6a3a4a", "#5a5030", "#9a9aa8", "#4a3a6a"]},
  grotto: {cap: "#2a1640", capDark: "#170b24", capSpot: "#62ffd0", wood: "#3a3a44", woodDark: "#26262e"},
  volcano: {vein: "#ff7a2a"},
  frost: {top: "#8ea3bd", topLight: "#c4d6ee", topDark: "#5a6c84", rockTop: "#7f93ad"},
  dunes: {top: "#6e6048", topLight: "#a89270", topDark: "#4c4232"},
  wreck: {top: "#6e6450", topLight: "#a5977a", topDark: "#4e4636"},
  moon: {top: "#5c5c60", topLight: "#8a8a90", topDark: "#45454a", brick: "#5d626c", brickDark: "#40444c", mortar: "#22252b"},
}

const COLOR_KEYS = Object.keys(BASE).filter(k => typeof BASE[k] === "string" && BASE[k].startsWith("#"))

/** Palette for a map: compiled to RGB arrays. */
export function palette(mapId, night) {
  const day = {...BASE, ...DAY[mapId]}
  const P = {night, map: mapId, topDepth: day.topDepth, ambient: day.ambient, sky: day.sky, far: day.far, sun: day.sun, water: day.water, nightFar: day.nightFar, space: mapId === "moon", panel: mapId === "moon"}
  for (const k of COLOR_KEYS) {
    if (day[k] == null) { P[k] = null; continue }
    let c = hex(day[k])
    if (night && !NIGHT_KEEP.includes(k)) c = mix(c, [2, 3, 8], NIGHT_DIM)
    P[k] = c
  }
  P.flowers = day.flowers.map(hex)
  if (night) {
    P.flowers = P.flowers.map(c => mix(c, [0, 0, 0], 0.55))
    P.outline = [0, 0, 0]
    for (const [k, v] of Object.entries(NIGHT_EXTRA[mapId] || {})) P[k] = Array.isArray(v) ? v.map(hex) : hex(v)
  }
  return P
}

/* ---------- Terrain painter ---------- */

// Tileable value-noise textures (256×256), built once.
function tile(cell, seed) {
  const n = 256
  const period = n / cell
  const out = new Float32Array(n * n)
  const at = (x, y) => hash(((x % period) + period) % period, ((y % period) + period) % period, seed)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const gx = x / cell
      const gy = y / cell
      const xi = Math.floor(gx)
      const yi = Math.floor(gy)
      const u = gx - xi
      const v = gy - yi
      const su = u * u * (3 - 2 * u)
      const sv = v * v * (3 - 2 * v)
      const a = at(xi, yi)
      const b = at(xi + 1, yi)
      const c = at(xi, yi + 1)
      const d = at(xi + 1, yi + 1)
      out[y * n + x] = a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv
    }
  }
  return out
}
let TEX = null
function textures() {
  if (!TEX) {
    const a = tile(32, 11)
    const b = tile(8, 12)
    const c = tile(16, 13)
    const fine = new Float32Array(65536)
    for (let i = 0; i < 65536; i++) fine[i] = a[i] * 0.6 + b[i] * 0.4
    TEX = {big: a, fine, mid: c}
  }
  return TEX
}

function shade(m, x, y, depth, P, tx) {
  const t = tx.fine[((y & 255) << 8) | (x & 255)]
  const tm = tx.mid[(((y + 91) & 255) << 8) | ((x + 37) & 255)]
  switch (m) {
    case M.SOIL: {
      const band = P.topDepth + ((hash(x, 7) * 3) | 0)
      if (depth <= band) {
        if (depth <= 2) return mix(P.topLight, P.top, depth / 3)
        return mix(P.top, P.topDark, (depth / band) * 0.8 + (t - 0.5) * 0.4)
      }
      let c = mix(P.soil, P.soilDark, Math.min(1, Math.max(0, (t - 0.3) * 1.6)))
      const strata = ((y + tm * 40) / 20) | 0
      if (strata % 3 === 0) c = mix(c, P.soilDark, 0.35)
      if (hash(x >> 2, y >> 2, 5) < 0.025 && hash(x, y, 9) < 0.8) c = mix(P.pebble, c, 0.25)
      if (depth <= band + 3) c = mix(c, P.topDark, 0.5)
      return mix(c, P.deep, Math.min(0.5, Math.max(0, (y - 220) / 820)))
    }
    case M.ROCK: {
      if (P.rockTop && depth <= 4) return mix(P.rockTop, P.rock, depth / 6)
      let c = mix(P.rock, P.rockDark, Math.min(1, Math.max(0, (tm - 0.35) * 2)))
      if (Math.abs(t - 0.5) < 0.012) c = P.crack
      else if (depth <= 2) c = mix(c, [255, 255, 255], P.night ? 0.05 : 0.18)
      return c
    }
    case M.WOOD: {
      const g = 0.5 + 0.5 * Math.sin(x * 0.9 + tm * 9)
      return mix(P.wood, P.woodDark, g * 0.7)
    }
    case M.LEAF: {
      if (depth <= 3) return P.leafLight
      let c = mix(P.leaf, P.leafDark, Math.min(1, depth / 46))
      if (tm > 0.64) c = mix(c, P.leafLight, 0.35)
      return c
    }
    case M.ICE: {
      const streak = (x + y) % 21 < 3 ? 0.75 : t * 0.35
      return mix(P.ice, P.iceLight, streak)
    }
    case M.CRYSTAL:
      return mix(P.crystal, P.crystalLight, hash(x >> 3, y >> 3, 3) * 0.7 + (depth < 3 ? 0.3 : 0))
    case M.CAP: {
      if (tx.big[(((y * 2) & 255) << 8) | ((x * 2) & 255)] > 0.66) return P.capSpot
      return mix(P.cap, P.capDark, Math.min(0.7, depth / 40))
    }
    case M.BRICK: {
      if (P.panel) {
        // Metal plates with rivets.
        const px = x % 28
        const py = y % 18
        if (px === 0 || py === 0) return P.mortar
        if ((px === 3 || px === 24) && (py === 3 || py === 14)) return P.brickDark
        return mix(P.brick, P.brickDark, (py / 18) * 0.55 + t * 0.12)
      }
      const row = Math.floor(y / 12)
      const off = row % 2 ? 13 : 0
      if (y % 12 === 0 || (x + off) % 26 === 0) return P.mortar
      return mix(P.brick, P.brickDark, hash(Math.floor((x + off) / 26), row, 4) * 0.6 + t * 0.2)
    }
    case M.BASALT: {
      const v = Math.abs(tm - 0.5)
      let c = mix(P.basalt, P.basaltDark, t)
      // Glowing cracks, only in patches.
      if (tx.big[(((y + 50) & 255) << 8) | ((x + 120) & 255)] < 0.42) return c
      if (v < 0.009) return P.vein
      if (v < 0.03) c = mix(c, P.vein, 0.28 * (1 - v / 0.03))
      return c
    }
    case M.GRASS:
      return mix(P.grass, P.grassDark, hash(x, 3) * 0.8)
    case M.FLOWER:
      return P.flowers[Math.floor(hash(x >> 1, y >> 1, 8) * P.flowers.length)]
    case M.GLOW:
      return mix(P.glow, [255, 255, 255], hash(x, y) * 0.3)
    case M.ROOT:
      return P.root
    default:
      return [255, 0, 255]
  }
}

const GROUND = new Set([M.SOIL, M.ROCK, M.ICE, M.BASALT])

/** Paint the terrain (or a box of it) into a full-size ImageData. */
export function paintTerrain(T, P, img, x0 = 0, y0 = 0, x1 = T.w - 1, y1 = H - 1) {
  const tx = textures()
  const {w, mat, burn} = T
  const d = img.data
  const outline = P.outline
  for (let x = x0; x <= x1; x++) {
    let depth = 0
    let prev = 0
    for (let y = Math.max(0, y0 - 60); y <= y1; y++) {
      const i = y * w + x
      const m = mat[i]
      const solid = m > 0 && m < 10
      // Ground under a tree, cactus or ruin starts its own surface.
      depth = solid && !(GROUND.has(m) && !GROUND.has(prev)) ? depth + 1 : solid ? 1 : 0
      prev = solid ? m : 0
      if (y < y0) continue
      const o = i * 4
      if (!m) {
        d[o + 3] = 0
        continue
      }
      let c = shade(m, x, y, depth, P, tx)
      if (solid) {
        const s = q => q > 0 && q < 10
        const up = y > 0 && s(mat[i - w])
        const left = x > 0 && s(mat[i - 1])
        const right = x < w - 1 && s(mat[i + 1])
        const down = y < H - 1 && s(mat[i + w])
        if (!up) c = P.night ? P.rim : mix(c, [255, 255, 255], 0.25)
        else if (!left || !right || !down) c = mix(c, outline, P.night ? 0.9 : 0.7)
        else if (y > 1 && !s(mat[i - 2 * w]) && P.night) c = mix(c, P.rim, 0.45)
        if (burn[i]) c = mix(c, P.burn, 0.6)
      }
      d[o] = c[0]
      d[o + 1] = c[1]
      d[o + 2] = c[2]
      d[o + 3] = 255
    }
  }
}

/* ---------- Background ---------- */

function silhouette(ctx, w, pts, color) {
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (const [x, y] of pts) ctx.lineTo(x, y)
  ctx.lineTo(w, H)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function strokeTop(ctx, pts, color, width) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function profile(w, seed, base, amp, kind) {
  const n = noise(seed)
  const pts = []
  for (let x = 0; x <= w; x += 6) {
    let y
    if (kind === "jagged") {
      const a = 1 - Math.abs(2 * n(x / 160, 1) - 1)
      const b = 1 - Math.abs(2 * n(x / 55, 2) - 1)
      y = base - amp * (a * a * 0.85 + b * 0.25)
    } else if (kind === "mesa") {
      const v = n(x / 140, 3)
      y = base - amp * (v > 0.6 ? 1 : v > 0.5 ? (v - 0.5) * 10 : 0) - amp * 0.15 * n(x / 40, 4)
    } else if (kind === "cloud") {
      y = base - amp * (0.5 + 0.5 * Math.abs(Math.sin(x / 38 + seed))) * (0.6 + 0.4 * n(x / 90, 5))
    } else {
      y = base - amp * fbm(n, x / 260, 0.5, 3)
    }
    pts.push([x, y])
  }
  return pts
}

/** Paint the static sky and far scenery for a map into ctx (w × H world units). */
export function paintBackground(ctx, w, P, seed) {
  const r = rng(seed ^ 0x51ed)
  const night = P.night
  if (P.space) return spaceBackground(ctx, w, P, seed, r)
  if (night) {
    ctx.fillStyle = "#000"
    ctx.fillRect(0, 0, w, H)
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, P.sky[0])
    g.addColorStop(0.55, P.sky[1])
    g.addColorStop(1, P.sky[2])
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, H)
  }
  const cave = P.map === "grotto"

  // Stars, moon, sun, aurora.
  if (night && !cave) {
    for (let i = 0; i < w / 5; i++) {
      const x = r() * w
      const y = r() * H * 0.7
      const s = r() < 0.08 ? 2.2 : 0.6 + r() * 1.2
      ctx.globalAlpha = 0.25 + r() * 0.6
      ctx.fillStyle = r() < 0.1 ? "#ffe9c4" : "#ffffff"
      ctx.fillRect(x, y, s, s)
    }
    ctx.globalAlpha = 1
    const mx = w * (0.15 + r() * 0.7)
    const my = 90 + r() * 50
    const mr = P.map === "dunes" ? 46 : 32
    const glow = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 4)
    glow.addColorStop(0, "rgba(255,250,230,0.10)")
    glow.addColorStop(1, "rgba(255,250,230,0)")
    ctx.fillStyle = glow
    ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8)
    ctx.beginPath()
    ctx.arc(mx, my, mr, 0, Math.PI * 2)
    ctx.fillStyle = css(P.moon)
    ctx.fill()
    ctx.fillStyle = "rgba(0,0,0,0.12)"
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.4, 0.12]]) {
      ctx.beginPath()
      ctx.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    P.moonX = mx
    if (P.map === "frost") aurora(ctx, w, r)
  } else if (!night && P.sun) {
    const sx = w * (0.62 + r() * 0.25)
    const sy = P.map === "volcano" ? H * 0.5 : 95
    const halo = ctx.createRadialGradient(sx, sy, 20, sx, sy, 260)
    halo.addColorStop(0, "rgba(255,255,240,0.55)")
    halo.addColorStop(1, "rgba(255,255,240,0)")
    ctx.fillStyle = halo
    ctx.fillRect(sx - 260, sy - 260, 520, 520)
    ctx.beginPath()
    ctx.arc(sx, sy, P.map === "volcano" ? 54 : 38, 0, Math.PI * 2)
    ctx.fillStyle = P.sun
    ctx.fill()
  }

  // Far layers, back to front.
  const kinds = {
    meadow: ["jagged", "soft", "soft"],
    dunes: ["mesa", "soft", "soft"],
    frost: ["jagged", "jagged", "soft"],
    grotto: ["soft", "soft", "soft"],
    isles: ["cloud", "cloud", "cloud"],
    volcano: ["jagged", "soft", "soft"],
    fort: ["jagged", "soft", "soft"],
    wreck: ["soft", "soft", "soft"],
  }[P.map]
  const bases = P.map === "isles" ? [H * 0.86, H * 0.9, H * 0.95] : P.map === "wreck" ? [H * 0.7, H * 0.74, H * 0.78] : [H * 0.5, H * 0.58, H * 0.66]
  const amps = P.map === "isles" ? [60, 50, 40] : P.map === "wreck" ? [70, 40, 22] : [H * 0.28, H * 0.16, H * 0.1]
  for (let i = 0; i < 3; i++) {
    const pts = profile(w, seed + i * 31, bases[i], amps[i], kinds[i])
    if (night) {
      silhouette(ctx, w, pts, P.nightFar[i])
      strokeTop(ctx, pts, css(P.nightFarRim, 0.55 - i * 0.12), 2)
    } else {
      silhouette(ctx, w, pts, P.far[i])
      if (P.map === "frost" && i < 2) snowCaps(ctx, w, pts)
      // Haze between layers.
      const g = ctx.createLinearGradient(0, bases[i] - amps[i], 0, H)
      g.addColorStop(0, "rgba(255,255,255,0)")
      g.addColorStop(1, `rgba(255,255,255,${0.18 - i * 0.04})`)
      ctx.fillStyle = g
      ctx.fillRect(0, bases[i] - amps[i], w, H)
    }
  }
  if (P.map === "volcano") smokePlume(ctx, w, r, night)
  if (P.map === "fort") farCastles(ctx, w, r, night ? P.nightFar[0] : P.far[0], night ? css(P.nightFarRim, 0.5) : null)
  if (cave) caveBackdrop(ctx, w, r, night)
}

/** Distant castle silhouettes on the far ridge. */
function farCastles(ctx, w, r, fill, rim) {
  for (let k = 0; k < 2; k++) {
    const x = w * (0.2 + k * 0.5 + r() * 0.2)
    const y = H * 0.36 + r() * 30
    ctx.beginPath()
    const tw = 9
    const parts = [[-34, 30], [-20, 46], [-6, 26], [8, 36], [22, 24]]
    ctx.moveTo(x - 40, y + 60)
    for (const [dx, hgt] of parts) {
      ctx.lineTo(x + dx, y + 60 - hgt)
      for (let c = 0; c < 2; c++) {
        ctx.lineTo(x + dx + c * tw / 2, y + 60 - hgt - 4)
        ctx.lineTo(x + dx + c * tw / 2 + tw / 4, y + 60 - hgt - 4)
        ctx.lineTo(x + dx + c * tw / 2 + tw / 4, y + 60 - hgt)
      }
      ctx.lineTo(x + dx + tw + 5, y + 60 - hgt)
    }
    ctx.lineTo(x + 40, y + 60)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    if (rim) {
      ctx.strokeStyle = rim
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }
}

/** The moon: a black starry sky at night, a pale daytime sky in light mode, the Earth, grey ridges. */
function spaceBackground(ctx, w, P, seed, r) {
  if (P.night) {
    ctx.fillStyle = "#000"
    ctx.fillRect(0, 0, w, H)
    for (let i = 0; i < w / 3; i++) {
      const s = r() < 0.06 ? 2.2 : 0.6 + r() * 1.1
      ctx.globalAlpha = 0.3 + r() * 0.7
      ctx.fillStyle = r() < 0.12 ? "#ffe2c0" : r() < 0.2 ? "#c8dcff" : "#ffffff"
      ctx.fillRect(r() * w, r() * H * 0.8, s, s)
    }
    ctx.globalAlpha = 1
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, "#4b63b0")
    g.addColorStop(0.55, "#93a9e2")
    g.addColorStop(1, "#dfe6f7")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, H)
    const sx = w * (0.62 + r() * 0.25)
    const halo = ctx.createRadialGradient(sx, 90, 20, sx, 90, 240)
    halo.addColorStop(0, "rgba(255,255,245,0.6)")
    halo.addColorStop(1, "rgba(255,255,245,0)")
    ctx.fillStyle = halo
    ctx.fillRect(sx - 240, 0, 480, 330)
    ctx.beginPath()
    ctx.arc(sx, 90, 34, 0, Math.PI * 2)
    ctx.fillStyle = "#fffdf0"
    ctx.fill()
  }
  // The Earth, half lit.
  const ex = w * (0.12 + r() * 0.76)
  const ey = 100 + r() * 40
  const er = 40
  const halo = ctx.createRadialGradient(ex, ey, er, ex, ey, er * 2.4)
  halo.addColorStop(0, "rgba(120,180,255,0.25)")
  halo.addColorStop(1, "rgba(120,180,255,0)")
  ctx.fillStyle = halo
  ctx.fillRect(ex - er * 3, ey - er * 3, er * 6, er * 6)
  ctx.save()
  ctx.beginPath()
  ctx.arc(ex, ey, er, 0, Math.PI * 2)
  ctx.clip()
  const sea = ctx.createLinearGradient(ex - er, ey - er, ex + er, ey + er)
  sea.addColorStop(0, "#5fb4ff")
  sea.addColorStop(1, "#1d4fa8")
  ctx.fillStyle = sea
  ctx.fillRect(ex - er, ey - er, er * 2, er * 2)
  const rr = rng(seed ^ 0xea7)
  ctx.fillStyle = "#4f9a55"
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.ellipse(ex + (rr() - 0.5) * er * 1.4, ey + (rr() - 0.5) * er * 1.4, 6 + rr() * 12, 4 + rr() * 9, rr() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = "rgba(255,255,255,0.85)"
  ctx.lineWidth = 3
  ctx.lineCap = "round"
  for (let i = 0; i < 6; i++) {
    const y = ey - er + rr() * er * 2
    ctx.beginPath()
    ctx.moveTo(ex - er + rr() * er, y)
    ctx.quadraticCurveTo(ex, y + (rr() - 0.5) * 10, ex + rr() * er, y + (rr() - 0.5) * 6)
    ctx.stroke()
  }
  const shadow = ctx.createLinearGradient(ex - er, 0, ex + er, 0)
  shadow.addColorStop(0, "rgba(0,0,0,0)")
  shadow.addColorStop(0.55, "rgba(0,0,0,0.1)")
  shadow.addColorStop(1, "rgba(0,0,0,0.85)")
  ctx.fillStyle = shadow
  ctx.fillRect(ex - er, ey - er, er * 2, er * 2)
  ctx.restore()
  if (!P.night) {
    // By day the Earth is pale, like the moon in our daytime sky.
    ctx.fillStyle = "rgba(200,215,245,0.45)"
    ctx.beginPath()
    ctx.arc(ex, ey, er + 1, 0, Math.PI * 2)
    ctx.fill()
  } else {
    // Dim it a little at night.
    ctx.fillStyle = "rgba(0,0,0,0.35)"
    ctx.beginPath()
    ctx.arc(ex, ey, er + 1, 0, Math.PI * 2)
    ctx.fill()
  }
  // Grey ridges, lit along the top.
  const bases = [H * 0.52, H * 0.6, H * 0.68]
  const amps = [H * 0.22, H * 0.14, H * 0.08]
  for (let i = 0; i < 3; i++) {
    const pts = profile(w, seed + i * 31, bases[i], amps[i], i === 0 ? "jagged" : "soft")
    silhouette(ctx, w, pts, P.night ? P.nightFar[i] : P.far[i])
    strokeTop(ctx, pts, P.night ? css(P.nightFarRim, 0.6 - i * 0.12) : `rgba(235,238,245,${0.55 - i * 0.12})`, 2)
    if (!P.night) {
      const g = ctx.createLinearGradient(0, bases[i] - amps[i], 0, H)
      g.addColorStop(0, "rgba(255,255,255,0)")
      g.addColorStop(1, `rgba(220,228,248,${0.22 - i * 0.05})`)
      ctx.fillStyle = g
      ctx.fillRect(0, bases[i] - amps[i], w, H)
    }
  }
  P.moonX = null
}

function snowCaps(ctx, w, pts) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (const [x, y] of pts) ctx.lineTo(x, y)
  ctx.lineTo(w, H)
  ctx.closePath()
  ctx.clip()
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (const [x, y] of pts) ctx.lineTo(x, y + 26 + Math.sin(x / 13) * 6)
  ctx.lineTo(w, 0)
  ctx.closePath()
  ctx.fillStyle = "rgba(255,255,255,0.85)"
  ctx.fill()
  ctx.restore()
}

function aurora(ctx, w, r) {
  const ph = r() * 10
  for (let x = 0; x < w; x += 2) {
    const top = 50 + Math.sin(x / 170 + ph) * 34 + Math.sin(x / 61 + ph * 2) * 14
    const len = 130 + Math.sin(x / 90 + ph) * 50
    const a = 0.18 + 0.14 * Math.sin(x / 40 + ph * 3)
    const g = ctx.createLinearGradient(0, top, 0, top + len)
    g.addColorStop(0, "rgba(160,90,255,0)")
    g.addColorStop(0.35, `rgba(120,110,255,${a * 0.6})`)
    g.addColorStop(0.7, `rgba(60,255,170,${a})`)
    g.addColorStop(1, "rgba(60,255,170,0)")
    ctx.fillStyle = g
    ctx.fillRect(x, top, 2, len)
  }
}

function smokePlume(ctx, w, r, night) {
  const x0 = w * (0.2 + r() * 0.6)
  for (let i = 0; i < 26; i++) {
    const t = i / 26
    const x = x0 + t * 260 + Math.sin(t * 5) * 30
    const y = H * 0.36 - t * 230
    const rad = 20 + t * 60
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fillStyle = night ? `rgba(40,20,20,${0.25 * (1 - t)})` : `rgba(90,70,80,${0.22 * (1 - t)})`
    ctx.fill()
  }
  if (night) {
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H)
    g.addColorStop(0, "rgba(255,80,20,0)")
    g.addColorStop(1, "rgba(255,80,20,0.18)")
    ctx.fillStyle = g
    ctx.fillRect(0, H * 0.55, w, H * 0.45)
  }
}

function caveBackdrop(ctx, w, r, night) {
  // Hanging rock teeth in the distance.
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = night ? ["#07070a", "#0b0a0f"][layer] : ["#33262c", "#3d2f32"][layer]
    for (let i = 0; i < w / 70; i++) {
      const x = r() * w
      const wd = 20 + r() * 40
      const len = 60 + r() * 160
      ctx.beginPath()
      ctx.moveTo(x - wd, 0)
      ctx.lineTo(x + wd, 0)
      ctx.lineTo(x + (r() - 0.5) * 10, len)
      ctx.closePath()
      ctx.fill()
    }
  }
  if (!night) {
    // Warm light spilling from lanterns.
    for (let i = 0; i < 3; i++) {
      const x = w * (0.15 + i * 0.35 + r() * 0.1)
      const g = ctx.createRadialGradient(x, H * 0.45, 10, x, H * 0.45, 260)
      g.addColorStop(0, "rgba(255,190,110,0.22)")
      g.addColorStop(1, "rgba(255,190,110,0)")
      ctx.fillStyle = g
      ctx.fillRect(x - 260, H * 0.45 - 260, 520, 520)
    }
  } else {
    for (let i = 0; i < w / 12; i++) {
      ctx.fillStyle = r() < 0.5 ? "rgba(125,255,216,0.35)" : "rgba(180,120,255,0.3)"
      ctx.fillRect(r() * w, r() * H * 0.8, 1.6, 1.6)
    }
  }
}

/* ---------- Per-frame scenery: clouds, liquid, waterfalls, ambient particles ---------- */

export function makeClouds(w, seed) {
  const r = rng(seed ^ 0xc10d)
  return Array.from({length: Math.round(w / 300)}, () => ({x: r() * w, y: 60 + r() * 150, s: 0.6 + r() * 0.7, puffs: Array.from({length: 5 + Math.floor(r() * 3)}, () => [0, r() * 2 - 1, 0.6 + r() * 0.4])}))
}

export function drawClouds(ctx, w, clouds, P, wind, dt) {
  if (P.map === "grotto" || P.space || P.night) return
  for (const c of clouds) {
    c.x += wind * 26 * dt * c.s + 3 * dt
    if (c.x > w + 200) c.x = -200
    if (c.x < -200) c.x = w + 200
    const s = c.s
    // Flat-bottomed cumulus: a row of puffs, taller in the middle, with a shaded underside.
    const shape = () => {
      ctx.beginPath()
      const n = c.puffs.length
      c.puffs.forEach(([dx, dy, rr], i) => {
        const t = i / (n - 1)
        const px = c.x + (t - 0.5) * 120 * s
        const rad = (18 + 26 * Math.sin(t * Math.PI) * rr) * s
        const py = c.y - rad * 0.55 + dy * 6 * s
        ctx.moveTo(px + rad, py)
        ctx.arc(px, py, rad, 0, Math.PI * 2)
      })
      ctx.rect(c.x - 66 * s, c.y - 10 * s, 132 * s, 12 * s)
    }
    shape()
    ctx.fillStyle = P.map === "volcano" ? "rgba(255,220,200,0.8)" : "rgba(255,255,255,0.92)"
    ctx.fill()
    ctx.save()
    shape()
    ctx.clip()
    ctx.fillStyle = P.map === "volcano" ? "rgba(150,80,90,0.25)" : "rgba(120,150,190,0.22)"
    ctx.fillRect(c.x - 120 * s, c.y - 14 * s, 240 * s, 40 * s)
    ctx.restore()
  }
}

export function drawLiquid(ctx, w, level, P, lava, t) {
  if (P.space) {
    // No sea on the moon: the bottom of the map fades into space.
    const g = ctx.createLinearGradient(0, level - 50, 0, H)
    g.addColorStop(0, P.night ? "rgba(0,0,0,0)" : "rgba(223,230,247,0)")
    g.addColorStop(1, P.night ? "rgba(0,0,0,0.95)" : "rgba(223,230,247,0.9)")
    ctx.fillStyle = g
    ctx.fillRect(0, level - 50, w, H - level + 50)
    return
  }
  const wave = x => Math.sin(x / 42 + t * 1.8) * 3.2 + Math.sin(x / 17 - t * 2.6) * 1.4
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= w; x += 8) ctx.lineTo(x, level + wave(x))
  ctx.lineTo(w, H)
  ctx.closePath()
  if (lava) {
    const g = ctx.createLinearGradient(0, level, 0, H)
    g.addColorStop(0, "#ffb02e")
    g.addColorStop(0.4, "#f05a14")
    g.addColorStop(1, "#a8200a")
    ctx.fillStyle = g
    ctx.fill()
    const glow = ctx.createLinearGradient(0, level - 70, 0, level)
    glow.addColorStop(0, "rgba(255,110,30,0)")
    glow.addColorStop(1, "rgba(255,110,30,0.35)")
    ctx.fillStyle = glow
    ctx.fillRect(0, level - 70, w, 70)
    // Bubbles.
    for (let i = 0; i < w / 90; i++) {
      const ph = (t * 0.6 + hash(i, 1)) % 1
      const x = hash(i, 2) * w
      ctx.beginPath()
      ctx.arc(x, level + 6 - ph * 4, 2 + ph * 6, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255,230,140,${1 - ph})`
      ctx.lineWidth = 2
      ctx.stroke()
    }
    return
  }
  if (P.night) {
    ctx.fillStyle = css(P.nightWater, 0.94)
    ctx.fill()
  } else {
    const g = ctx.createLinearGradient(0, level, 0, H)
    g.addColorStop(0, css(hex(P.water[0]), 0.88))
    g.addColorStop(1, css(hex(P.water[1]), 0.97))
    ctx.fillStyle = g
    ctx.fill()
  }
  // Surface line and drifting glints.
  ctx.beginPath()
  for (let x = 0; x <= w; x += 8) ctx[x ? "lineTo" : "moveTo"](x, level + wave(x))
  ctx.strokeStyle = P.night ? css(P.nightWaterLine, 0.9) : css(P.waterLine, 0.85)
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.lineWidth = 2
  for (let i = 0; i < w / 60; i++) {
    const x = (hash(i, 4) * w + t * 14 * (hash(i, 5) - 0.5)) % w
    const y = level + 12 + hash(i, 6) * (H - level - 16)
    const a = 0.25 + 0.25 * Math.sin(t * 2 + i)
    ctx.strokeStyle = P.night ? `rgba(60,140,230,${a * 0.6})` : `rgba(255,255,255,${a})`
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 14, y)
    ctx.stroke()
  }
  if (P.night && P.moonX != null) {
    for (let k = 0; k < 6; k++) {
      const y = level + 8 + k * 7
      if (y > H) break
      const half = 26 - k * 3 + Math.sin(t * 3 + k) * 4
      ctx.strokeStyle = `rgba(255,248,220,${0.45 - k * 0.06})`
      ctx.beginPath()
      ctx.moveTo(P.moonX - half, y)
      ctx.lineTo(P.moonX + half, y)
      ctx.stroke()
    }
  }
}

export function drawFalls(ctx, T, level, P, t) {
  for (const f of T.falls) {
    // Only while the spring is still there.
    const i = f.y * T.w + f.x
    if (!(T.mat[i] > 0 && T.mat[i] < 10) && !(T.mat[i + 8] > 0 && T.mat[i + 8] < 10)) continue
    const x = f.x
    ctx.save()
    ctx.globalAlpha = P.night ? 0.35 : 0.75
    const g = ctx.createLinearGradient(x - 8, 0, x + 8, 0)
    g.addColorStop(0, "rgba(180,225,255,0.2)")
    g.addColorStop(0.5, "rgba(235,250,255,0.95)")
    g.addColorStop(1, "rgba(180,225,255,0.2)")
    ctx.fillStyle = g
    ctx.fillRect(x - 8, f.y, 16, level - f.y)
    ctx.strokeStyle = "rgba(255,255,255,0.9)"
    ctx.lineWidth = 2
    ctx.setLineDash([10, 16])
    ctx.lineDashOffset = -t * 160
    ctx.beginPath()
    ctx.moveTo(x - 3, f.y)
    ctx.lineTo(x - 3, level)
    ctx.moveTo(x + 4, f.y + 8)
    ctx.lineTo(x + 4, level)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    ctx.fillStyle = P.night ? "rgba(140,190,255,0.3)" : "rgba(255,255,255,0.7)"
    for (let k = 0; k < 4; k++) {
      ctx.beginPath()
      ctx.arc(x + Math.sin(t * 5 + k * 2) * 12, level - 2, 5 + ((t * 3 + k) % 1) * 6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

/** Ambient particles: snow, fireflies, spores, embers. State lives in `amb`. */
export function drawAmbient(ctx, w, P, amb, wind, dt, t) {
  const kind = P.map === "frost" ? "snow" : P.night ? P.ambient : P.map === "volcano" ? "embers" : P.map === "grotto" ? "spores" : null
  if (!kind || kind === "stars") return
  const want = kind === "snow" ? Math.round(w / 9) : Math.round(w / 40)
  while (amb.length < want) amb.push({x: Math.random() * w, y: Math.random() * H, p: Math.random() * 7, s: 0.5 + Math.random()})
  if (kind === "snow") {
    // Up to 200 flakes: one path, one fill.
    ctx.fillStyle = P.night ? "rgba(220,235,255,0.75)" : "rgba(255,255,255,0.95)"
    ctx.beginPath()
    for (const a of amb) {
      a.y += (26 + a.s * 22) * dt
      a.x += (wind * 60 + Math.sin(t + a.p) * 10) * dt
      if (a.y > H) { a.y = -4; a.x = Math.random() * w }
      const x = ((a.x % w) + w) % w
      const r = 1.2 + a.s * 1.3
      ctx.moveTo(x + r, a.y)
      ctx.arc(x, a.y, r, 0, Math.PI * 2)
    }
    ctx.fill()
    return
  }
  if (kind === "embers") {
    for (const a of amb) {
      a.y -= (20 + a.s * 30) * dt
      a.x += (wind * 30 + Math.sin(t * 2 + a.p) * 14) * dt
      if (a.y < 0) { a.y = H; a.x = Math.random() * w }
      ctx.fillStyle = `rgb(255,${Math.round(140 + a.s * 60)},40)`
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 6 + a.p)
      ctx.fillRect(a.x, a.y, 2.4, 2.4)
    }
    ctx.globalAlpha = 1
    return
  }
  // Fireflies and spores drift and pulse: one glow drawn once, stamped with varying strength.
  const sprite = glowSprite(kind === "fireflies" ? "220,255,110" : "125,255,216")
  for (const a of amb) {
    a.x += Math.sin(t * 0.7 + a.p) * 14 * dt + wind * 8 * dt
    a.y += Math.cos(t * 0.9 + a.p * 2) * 10 * dt
    if (a.x < 0) a.x += w
    if (a.x > w) a.x -= w
    ctx.globalAlpha = 0.85 * (0.5 + 0.5 * Math.sin(t * 2.5 + a.p * 3))
    ctx.drawImage(sprite, a.x - 9, a.y - 9, 18, 18)
  }
  ctx.globalAlpha = 1
}

const glows = new Map()
/** A soft round glow in one colour, 18 world pixels across (drawn at 4x for sharp scaling). */
function glowSprite(rgb) {
  let c = glows.get(rgb)
  if (c) return c
  c = document.createElement("canvas")
  c.width = c.height = 72
  const x = c.getContext("2d")
  const g = x.createRadialGradient(36, 36, 0, 36, 36, 36)
  g.addColorStop(0, `rgba(${rgb},1)`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  x.fillStyle = g
  x.fillRect(0, 0, 72, 72)
  glows.set(rgb, c)
  return c
}

/** Colour of debris thrown out of the ground at a spot. */
export function debrisColor(P, m) {
  const c = m === M.ROCK ? P.rock : m === M.WOOD ? P.wood : m === M.LEAF ? P.leaf : m === M.ICE ? P.ice : m === M.CRYSTAL ? P.crystal : m === M.CAP ? P.cap : m === M.BRICK ? P.brick : m === M.BASALT ? P.basalt : P.soil
  return css(P.night ? mix(c, [255, 255, 255], 0.12) : c)
}
