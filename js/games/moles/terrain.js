// Moles terrain: a destructible bitmap of materials, generated per map from a seed.
// Pure (no DOM) so the tests can run it in Node.

export const H = 640
export const MIN_W = 1100
export const MAX_W = 1800

// Materials. Below 10 is solid ground; 10 and up is decoration you can't stand on.
export const M = {AIR: 0, SOIL: 1, ROCK: 2, WOOD: 3, LEAF: 4, ICE: 5, CRYSTAL: 6, CAP: 7, BRICK: 8, BASALT: 9, GRASS: 10, FLOWER: 11, GLOW: 12, ROOT: 13}
export const solidMat = m => m > 0 && m < 10

export const MAPS = [
  {id: "meadow", name: "Clover Hills"},
  {id: "dunes", name: "Sunbaked Dunes"},
  {id: "frost", name: "Frostbite Peaks"},
  {id: "grotto", name: "Glowcap Grotto", ceiling: true},
  {id: "isles", name: "Drifting Isles"},
  {id: "volcano", name: "Cinder Isle", lava: true},
]
export const mapInfo = id => MAPS.find(m => m.id === id) || MAPS[0]

/* ---------- Randomness ---------- */

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** Smooth value noise in [0, 1]. */
export function noise(seed) {
  return (x, y = 0) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    const a = hash(xi, yi, seed)
    const b = hash(xi + 1, yi, seed)
    const c = hash(xi, yi + 1, seed)
    const d = hash(xi + 1, yi + 1, seed)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

export function fbm(n, x, y, oct = 3) {
  let s = 0
  let a = 0.5
  let f = 1
  let norm = 0
  for (let i = 0; i < oct; i++) {
    s += a * n(x * f, y * f)
    norm += a
    a *= 0.5
    f *= 2.03
  }
  return s / norm
}

/* ---------- Bitmap helpers ---------- */

export const isSolid = (T, x, y) => {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || x >= T.w || y < 0) return false
  if (y >= H) return true
  return T.mat[y * T.w + x] < 10 && T.mat[y * T.w + x] > 0
}

function put(T, x, y, m, onlyAir) {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || y < 0 || x >= T.w || y >= H) return
  const i = y * T.w + x
  if (onlyAir && T.mat[i] && T.mat[i] < 10) return
  T.mat[i] = m
}

function ellipse(T, cx, cy, rx, ry, m, onlyAir = false, part = "all") {
  const y0 = part === "bottom" ? cy : cy - ry
  const y1 = part === "top" ? cy : cy + ry
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) put(T, x, y, m, onlyAir)
    }
  }
}

function capsule(T, x0, y0, x1, y1, r0, r1, m, onlyAir = false) {
  const len = Math.hypot(x1 - x0, y1 - y0)
  const steps = Math.max(1, Math.ceil(len / 1.5))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    ellipse(T, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t, r0 + (r1 - r0) * t, m, onlyAir)
  }
}

function tri(T, ax, ay, bx, by, cx, cy, m, onlyAir = false) {
  const minX = Math.floor(Math.min(ax, bx, cx))
  const maxX = Math.ceil(Math.max(ax, bx, cx))
  const minY = Math.floor(Math.min(ay, by, cy))
  const maxY = Math.ceil(Math.max(ay, by, cy))
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
  if (!d) return
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
      const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
      if (a >= 0 && b >= 0 && a + b <= 1) put(T, x, y, m, onlyAir)
    }
  }
}

function rect(T, x0, y0, x1, y1, m, onlyAir = false) {
  for (let y = Math.round(y0); y <= Math.round(y1); y++) for (let x = Math.round(x0); x <= Math.round(x1); x++) put(T, x, y, m, onlyAir)
}

/** First solid cell at or below `from` in column x (H if none). */
export function surfaceY(T, x, from = 0) {
  x = Math.round(x)
  if (x < 0 || x >= T.w) return H
  for (let y = Math.max(0, from); y < H; y++) if (solidMat(T.mat[y * T.w + x])) return y
  return H
}

/** Sum of sines: amplitude (fraction of H) and wave count across the map. */
function waves(r, w, spec) {
  const ws = spec.map(([a, c]) => ({a: a * H * (0.7 + r() * 0.6), f: ((c * (0.75 + r() * 0.5)) * Math.PI * 2) / w, p: r() * 7}))
  return x => ws.reduce((s, q) => s + q.a * Math.sin(x * q.f + q.p), 0)
}

/** Fill ground below h(x), with the surface warped by noise so it gets overhangs. */
function ground(T, h, n, {warp = 30, caves = 0, shore = 100, m = M.SOIL} = {}) {
  const {w} = T
  for (let x = 0; x < w; x++) {
    let hx = h(x)
    const e = Math.min(x, w - 1 - x)
    if (shore && e < shore) hx += (1 - e / shore) ** 2 * (H - hx + 40)
    for (let y = Math.max(0, Math.floor(hx - warp)); y < H; y++) {
      const yy = y + (n(x / 55, y / 55) - 0.5) * warp * 2
      if (yy <= hx) continue
      if (caves && y > hx + 46 && fbm(n, x / 120 + 40, y / 85, 2) > caves) continue
      T.mat[y * T.w + x] = m
    }
  }
}

/** Turn deep soil into rock where a noise field is high (boulders and seams). */
function seams(T, n, threshold, from = M.SOIL, to = M.ROCK, minDepth = 26, scale = 42) {
  const {w} = T
  for (let x = 0; x < w; x++) {
    let depth = 0
    for (let y = 0; y < H; y++) {
      const i = y * w + x
      if (solidMat(T.mat[i])) depth++
      else depth = 0
      if (T.mat[i] === from && depth > minDepth && n(x / scale + 77, y / scale) > threshold) T.mat[i] = to
    }
  }
}

/** Surface spots (top of soil with open air above), left to right. */
function surfaces(T, minX = 0, maxX = T.w - 1, mats = [M.SOIL]) {
  const out = []
  for (let x = Math.max(1, minX); x <= Math.min(T.w - 2, maxX); x++) {
    for (let y = 1; y < T.liquid - 6; y++) {
      const i = y * T.w + x
      if (mats.includes(T.mat[i]) && !solidMat(T.mat[i - T.w])) out.push({x, y})
    }
  }
  return out
}

/** Pick a surface spot for a prop: flat enough, above the liquid, open above. */
function propSpot(T, r, used, {gap = 120, head = 120, margin = 80, mats = [M.SOIL]} = {}) {
  for (let tries = 0; tries < 80; tries++) {
    const x = Math.round(margin + r() * (T.w - margin * 2))
    // In caves, look below the ceiling.
    let from = 0
    if (T.ceiling) while (from < H && isSolid(T, x, from)) from++
    const y = surfaceY(T, x, from)
    if (y >= T.liquid - 20 || !mats.includes(T.mat[y * T.w + x])) continue
    if (Math.abs(surfaceY(T, x - 10, y - 30) - y) > 14 || Math.abs(surfaceY(T, x + 10, y - 30) - y) > 14) continue
    let open = true
    for (let k = 4; k < head; k += 6) if (isSolid(T, x, y - k)) { open = false; break }
    if (!open) continue
    if (used.some(u => Math.abs(u - x) < gap)) continue
    used.push(x)
    return {x, y}
  }
  return null
}

/** Grass blades and flowers on top of soil. */
function grass(T, r, {density = 0.85, tall = 7, flowers = 0.05, mat = M.GRASS, on = [M.SOIL]} = {}) {
  for (const {x, y} of surfaces(T, 0, T.w - 1, on)) {
    if (r() > density) continue
    const h = 1 + Math.floor(r() * tall)
    for (let k = 1; k <= h; k++) put(T, x, y - k, mat, true)
    if (flowers && r() < flowers) {
      put(T, x, y - h - 1, M.FLOWER, true)
      put(T, x + 1, y - h - 1, M.FLOWER, true)
      put(T, x, y - h - 2, M.FLOWER, true)
      put(T, x + 1, y - h - 2, M.FLOWER, true)
    }
  }
}

/* ---------- Props ---------- */

function oak(T, x, y, r) {
  const th = 80 + r() * 50
  const lean = (r() - 0.5) * 24
  capsule(T, x, y + 8, x + lean, y - th, 9, 5, M.WOOD)
  capsule(T, x + lean * 0.6, y - th * 0.6, x + lean - 30, y - th - 10, 3.5, 2, M.WOOD)
  capsule(T, x + lean * 0.7, y - th * 0.7, x + lean + 34, y - th - 6, 3.5, 2, M.WOOD)
  const cx = x + lean
  const cy = y - th - 14
  const blobs = 5 + Math.floor(r() * 3)
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2
    const rad = 24 + r() * 16
    ellipse(T, cx + Math.cos(a) * 30, cy + Math.sin(a) * 18, rad, rad * 0.9, M.LEAF)
  }
  ellipse(T, cx, cy - 8, 36, 30, M.LEAF)
}

function bush(T, x, y, r) {
  for (let i = 0; i < 4; i++) ellipse(T, x + (i - 1.5) * 14, y - 8 - r() * 8, 12 + r() * 7, 11 + r() * 5, M.LEAF, true)
}

function pine(T, x, y, r) {
  const th = 110 + r() * 60
  capsule(T, x, y + 6, x, y - th, 5, 3, M.WOOD)
  const tiers = 4
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const base = y - 24 - t * (th - 30)
    const half = 42 * (1 - t * 0.7)
    tri(T, x - half, base, x + half, base, x, base - 52 * (1 - t * 0.25), M.LEAF)
  }
}

function cactus(T, x, y, r) {
  const th = 60 + r() * 50
  capsule(T, x, y + 6, x, y - th, 9, 8, M.LEAF)
  const arms = 1 + Math.floor(r() * 2)
  for (let i = 0; i < arms; i++) {
    const side = i === 0 ? (r() < 0.5 ? -1 : 1) : -1
    const ay = y - th * (0.35 + r() * 0.3)
    capsule(T, x, ay, x + side * 24, ay, 6, 6, M.LEAF)
    capsule(T, x + side * 24, ay, x + side * 24, ay - 26 - r() * 18, 6, 5.5, M.LEAF)
  }
}

function deadTree(T, x, y, r) {
  const th = 70 + r() * 50
  capsule(T, x, y + 6, x + 6, y - th, 7, 3, M.WOOD)
  for (let i = 0; i < 4; i++) {
    const by = y - th * (0.4 + i * 0.15)
    const side = i % 2 ? 1 : -1
    capsule(T, x + 3, by, x + side * (20 + r() * 20), by - 20 - r() * 16, 3, 1.5, M.WOOD)
  }
}

function mushroom(T, x, y, r) {
  const th = 70 + r() * 50
  const bend = (r() - 0.5) * 40
  capsule(T, x, y + 6, x + bend * 0.5, y - th * 0.5, 10, 9, M.WOOD)
  capsule(T, x + bend * 0.5, y - th * 0.5, x + bend, y - th, 9, 8, M.WOOD)
  const rx = 52 + r() * 30
  ellipse(T, x + bend, y - th, rx, 34 + r() * 10, M.CAP, false, "top")
  ellipse(T, x + bend, y - th, rx * 0.96, 7, M.CAP, false, "bottom")
}

function crystals(T, x, y, r, down = false) {
  const n = 3 + Math.floor(r() * 3)
  const s = down ? 1 : -1
  for (let i = 0; i < n; i++) {
    const a = (r() - 0.5) * 1.3
    const len = 26 + r() * 46
    const wd = 7 + r() * 6
    const bx = x + (i - n / 2) * 9
    const tx = bx + Math.sin(a) * len
    const ty = y + s * Math.cos(a) * len
    const px = Math.cos(a) * wd
    const py = Math.sin(a) * wd
    tri(T, bx - px, y - s * py * 0.2 + s * -4, bx + px, y + s * -4, tx, ty, M.CRYSTAL)
  }
}

function boulder(T, x, y, r, m = M.ROCK) {
  const rx = 18 + r() * 22
  ellipse(T, x, y + 4, rx, rx * (0.65 + r() * 0.2), m)
}

function column(T, x, y, r) {
  const h = 70 + r() * 80
  rect(T, x - 13, y - h, x + 13, y + 6, M.BRICK)
  rect(T, x - 18, y - h - 10, x + 18, y - h, M.BRICK)
  // Broken top.
  for (let k = 0; k < 6; k++) ellipse(T, x - 14 + r() * 28, y - h - 12, 6 + r() * 6, 6 + r() * 5, M.AIR)
}

function stepPyramid(T, x, y, r) {
  const steps = 4
  for (let i = 0; i < steps; i++) {
    const hw = 90 - i * 20
    rect(T, x - hw, y - (i + 1) * 22, x + hw, y + 6 - i * 22, M.BRICK)
  }
  // A doorway.
  rect(T, x - 9, y - 30, x + 9, y, M.AIR)
}

/* ---------- Maps ---------- */

const GEN = {
  meadow(T, r, n) {
    const base = H * (0.5 + r() * 0.06)
    const h = waves(r, T.w, [[0.1, 1.3], [0.05, 3.2], [0.018, 8]])
    ground(T, x => base + h(x), n, {warp: 34, caves: 0.69, shore: 110})
    seams(T, n, 0.76)
    const used = []
    const trees = Math.round(T.w / 300)
    for (let i = 0; i < trees; i++) { const s = propSpot(T, r, used, {head: 170}); if (s) oak(T, s.x, s.y, r) }
    for (let i = 0; i < 3; i++) { const s = propSpot(T, r, used, {gap: 60, head: 40}); if (s) bush(T, s.x, s.y, r) }
    for (let i = 0; i < 2; i++) { const s = propSpot(T, r, used, {gap: 60, head: 40}); if (s) boulder(T, s.x, s.y, r) }
    grass(T, r, {density: 0.9, tall: 8, flowers: 0.07})
  },

  dunes(T, r, n) {
    const base = H * (0.56 + r() * 0.04)
    const ph = r() * 7
    const f = (Math.PI * 2 * (1.6 + r())) / T.w
    const dune = x => -H * 0.07 * (Math.sin(x * f + ph) + 0.35 * Math.sin(2 * (x * f + ph)))
    const ripple = waves(r, T.w, [[0.012, 9]])
    ground(T, x => base + dune(x) + ripple(x), n, {warp: 8, shore: 120})
    seams(T, n, 0.76, M.SOIL, M.ROCK, 40, 60)
    // Sandstone mesas with an arch through one of them.
    const used = []
    const mesas = 1 + (T.w > 1400 ? 1 : 0) + (r() < 0.5 ? 1 : 0)
    for (let i = 0; i < mesas; i++) {
      const cx = Math.round(T.w * ((i + 0.5) / mesas) + (r() - 0.5) * 120)
      const g = surfaceY(T, cx)
      if (g >= T.liquid - 30) continue
      const hw = 70 + r() * 60
      const top = g - 110 - r() * 70
      for (let y = Math.floor(top); y < g + 30; y++) {
        const t = (y - top) / (g + 30 - top)
        const half = hw * (0.85 + t * 0.35) + (n(cx / 9, y / 14) - 0.5) * 22
        for (let x = Math.floor(cx - half); x <= cx + half; x++) put(T, x, y, M.ROCK)
      }
      if (i === 0) ellipse(T, cx, g, hw * 0.48, (g - top) * 0.55, M.AIR)
      used.push(cx)
    }
    const p = propSpot(T, r, used, {gap: 200, head: 120, mats: [M.SOIL]})
    if (p) stepPyramid(T, p.x, p.y, r)
    for (let i = 0; i < Math.round(T.w / 260); i++) { const s = propSpot(T, r, used, {gap: 90, head: 120}); if (s) cactus(T, s.x, s.y, r) }
    for (let i = 0; i < 2; i++) { const s = propSpot(T, r, used, {gap: 60, head: 40}); if (s) boulder(T, s.x, s.y, r) }
    grass(T, r, {density: 0.08, tall: 4, flowers: 0})
  },

  frost(T, r, n) {
    const base = H * (0.6 + r() * 0.04)
    const s1 = r() * 100
    const s2 = r() * 100
    const ridge = x => {
      const a = 1 - Math.abs(2 * n(x / 210 + s1, 3.3) - 1)
      const b = 1 - Math.abs(2 * n(x / 80 + s2, 7.1) - 1)
      return a * a * 0.8 + b * b * 0.3
    }
    ground(T, x => base - H * 0.3 * ridge(x) + 20, n, {warp: 26, caves: 0.76, shore: 110})
    seams(T, n, 0.76)
    seams(T, noise(T.seed + 5), 0.78, M.SOIL, M.ICE, 14, 34)
    // Icicles under overhangs.
    for (let x = 4; x < T.w - 4; x += 3) {
      for (let y = 20; y < T.liquid - 30; y++) {
        const i = y * T.w + x
        if (!solidMat(T.mat[i]) && solidMat(T.mat[i - T.w]) && r() < 0.18) {
          const len = 10 + r() * 30
          tri(T, x - 4, y, x + 4, y, x, y + len, M.ICE, true)
        }
      }
    }
    const used = []
    for (let i = 0; i < Math.round(T.w / 220); i++) { const s = propSpot(T, r, used, {gap: 80, head: 180}); if (s) pine(T, s.x, s.y, r) }
    for (let i = 0; i < 2; i++) { const s = propSpot(T, r, used, {gap: 60, head: 40}); if (s) boulder(T, s.x, s.y, r) }
  },

  grotto(T, r, n) {
    T.ceiling = true
    const ceil = waves(r, T.w, [[0.05, 2], [0.02, 6]])
    const floorH = waves(r, T.w, [[0.07, 1.6], [0.03, 4.5]])
    const base = H * 0.62
    ground(T, x => base + floorH(x), n, {warp: 30, caves: 0.72, shore: 0})
    for (let x = 0; x < T.w; x++) {
      const c = 105 + ceil(x)
      for (let y = 0; y < c + 40; y++) {
        const yy = y + (n(x / 50 + 9, y / 50) - 0.5) * 60
        if (yy < c || y < 50) T.mat[y * T.w + x] = M.SOIL
      }
    }
    // Side walls.
    for (let y = 0; y < H; y++) for (let x = 0; x < 26 + n(1, y / 40) * 30; x++) { put(T, x, y, M.ROCK); put(T, T.w - 1 - x, y, M.ROCK) }
    // Stalactites and stalagmites.
    for (let i = 0; i < Math.round(T.w / 110); i++) {
      const x = 60 + r() * (T.w - 120)
      let y = 0
      while (y < H && isSolid(T, x, y)) y++
      if (y > H * 0.45) continue
      const len = 30 + r() * 80
      const wd = 14 + r() * 18
      tri(T, x - wd, y - 4, x + wd, y - 4, x + (r() - 0.5) * 10, y + len, M.ROCK)
    }
    seams(T, n, 0.76)
    const used = []
    for (let i = 0; i < Math.round(T.w / 330); i++) { const s = propSpot(T, r, used, {gap: 170, head: 130, margin: 120}); if (s) mushroom(T, s.x, s.y, r) }
    for (let i = 0; i < Math.round(T.w / 200); i++) { const s = propSpot(T, r, used, {gap: 70, head: 60, margin: 90}); if (s) crystals(T, s.x, s.y + 4, r) }
    // Crystals hanging from the ceiling.
    for (let i = 0; i < Math.round(T.w / 260); i++) {
      const x = 80 + r() * (T.w - 160)
      let y = 0
      while (y < H && isSolid(T, x, y)) y++
      if (y < H * 0.4) crystals(T, x, y - 4, r, true)
    }
    grass(T, r, {density: 0.25, tall: 3, flowers: 0, mat: M.GLOW, on: [M.SOIL, M.ROCK]})
  },

  isles(T, r, n) {
    T.liquid = H - 34
    const count = T.w > 1450 ? 5 : 4
    const tops = []
    for (let i = 0; i < count; i++) {
      const cx = T.w * ((i + 0.5) / count) + (r() - 0.5) * 60
      const hw = Math.min(T.w / count / 2 - 30, 110 + r() * 90)
      const top = 190 + r() * 230
      const thick = 100 + r() * 70
      tops.push({cx, hw, top})
      for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
        const t = (x - cx) / hw
        const ty = top + (n(x / 40, 2) - 0.5) * 22 + t * t * 26
        const by = ty + thick * Math.pow(Math.max(0, 1 - t * t), 0.7) * (0.7 + 0.6 * n(x / 26, 9))
        for (let y = Math.floor(ty); y <= by; y++) put(T, x, y, y > ty + 34 + n(x / 20, y / 20) * 30 ? M.ROCK : M.SOIL)
        // Roots dangling underneath.
        if (r() < 0.06) {
          const len = 20 + r() * 50
          let rx = x
          for (let k = 0; k < len; k++) { rx += (r() - 0.5) * 1.4; put(T, rx, by + k, M.ROOT, true) }
        }
      }
      if (i % 2 === 0) T.falls.push({x: Math.round(cx + hw * 0.72), y: Math.round(top + 20)})
    }
    // Rope bridges between neighbours that are close enough.
    for (let i = 0; i + 1 < tops.length; i++) {
      const a = tops[i]
      const b = tops[i + 1]
      const ax = a.cx + a.hw - 8
      const bx = b.cx - b.hw + 8
      const ay = surfaceY(T, ax)
      const by = surfaceY(T, bx)
      if (bx - ax > 330 || Math.abs(ay - by) > 90 || ay >= H || by >= H) continue
      const sag = 26
      for (let x = ax; x <= bx; x++) {
        const t = (x - ax) / (bx - ax)
        const y = ay + (by - ay) * t + Math.sin(t * Math.PI) * sag
        for (let k = 0; k < 6; k++) put(T, x, y + k, M.WOOD, true)
      }
    }
    // A few floating rocks.
    for (let i = 0; i < 3; i++) ellipse(T, 80 + r() * (T.w - 160), 110 + r() * 120, 16 + r() * 16, 12 + r() * 10, M.ROCK, true)
    const used = []
    for (const t of tops) {
      const s = propSpot(T, r, used, {gap: 60, head: 170, margin: 40})
      if (s && Math.abs(s.x - t.cx) < t.hw) oak(T, s.x, s.y, r)
    }
    grass(T, r, {density: 0.9, tall: 7, flowers: 0.1})
  },

  volcano(T, r, n) {
    T.lava = true
    T.liquid = H - 46
    const cx = T.w * (0.42 + r() * 0.16)
    const coneW = Math.min(T.w * 0.28, 420)
    const peak = H * (0.2 + r() * 0.05)
    const base = H * 0.66
    const side = waves(r, T.w, [[0.04, 2.5], [0.015, 7]])
    const h = x => {
      const d = Math.abs(x - cx) / coneW
      let y = base + side(x)
      if (d < 1) y = Math.min(y, base - (base - peak) * Math.pow(1 - d, 1.35))
      const crater = Math.abs(x - cx)
      if (crater < 70) y += 70 * Math.pow(1 - crater / 70, 1.6)
      return y
    }
    ground(T, h, n, {warp: 24, caves: 0.74, shore: 120})
    for (let x = 0; x < T.w; x++) {
      if (Math.abs(x - cx) > coneW * 1.15) continue
      for (let y = 0; y < H; y++) if (T.mat[y * T.w + x] === M.SOIL && (Math.abs(x - cx) < coneW * 0.9 || n(x / 30, y / 30) > 0.5)) T.mat[y * T.w + x] = M.BASALT
    }
    seams(T, n, 0.68, M.SOIL, M.BASALT, 20)
    const used = [cx]
    for (let i = 0; i < Math.round(T.w / 330); i++) { const s = propSpot(T, r, used, {gap: 110, head: 140}); if (s) deadTree(T, s.x, s.y, r) }
    for (let i = 0; i < 3; i++) { const s = propSpot(T, r, used, {gap: 60, head: 40, mats: [M.SOIL, M.BASALT]}); if (s) boulder(T, s.x, s.y, r, M.BASALT) }
    grass(T, r, {density: 0.18, tall: 3, flowers: 0})
  },
}

/** Build the terrain for a map. `craters` are replayed on top ([x, y, r] each). */
export function generate(mapId, seed, w, craters = []) {
  w = Math.round(Math.min(MAX_W, Math.max(MIN_W, w)))
  const info = mapInfo(mapId)
  const T = {w, h: H, seed, map: info.id, mat: new Uint8Array(w * H), burn: new Uint8Array(w * H), liquid: H - 50, ceiling: false, lava: false, falls: []}
  GEN[info.id](T, rng(seed), noise(seed))
  // Nothing is left floating as single specks of decoration.
  for (const [x, y, r] of craters) carve(T, x, y, r)
  return T
}

/** Blow a round hole. Returns the changed box [x0, y0, x1, y1]. */
export function carve(T, cx, cy, r) {
  const pad = 14
  const x0 = Math.max(0, Math.floor(cx - r - pad))
  const x1 = Math.min(T.w - 1, Math.ceil(cx + r + pad))
  const y0 = Math.max(0, Math.floor(cy - r - pad))
  const y1 = Math.min(H - 1, Math.ceil(cy + r + pad))
  const r2 = r * r
  const rb = (r + 6) * (r + 6)
  const rd = (r + pad) * (r + pad)
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = (x - cx) ** 2 + (y - cy) ** 2
      const i = y * T.w + x
      if (d <= r2) {
        T.mat[i] = 0
        T.burn[i] = 0
      } else if (d <= rb && solidMat(T.mat[i])) {
        T.burn[i] = 1
      } else if (d <= rd && T.mat[i] >= 10) {
        T.mat[i] = 0
      }
    }
  }
  return [x0, y0, x1, y1]
}

/** Where moles can stand: solid underfoot, room above, not too steep, above the liquid. */
export function standSpots(T, step = 6, slope = 16) {
  const out = []
  for (let x = 30; x < T.w - 30; x += step) {
    for (let y = 150; y < T.liquid - 24; y++) {
      if (!isSolid(T, x, y) || isSolid(T, x, y - 1)) continue
      // Not on treetops, mushroom caps or crystals.
      const under = T.mat[y * T.w + x]
      if (under === M.LEAF || under === M.CAP || under === M.CRYSTAL) continue
      let ok = true
      // Room for a mole: the column itself, and its sides above a small step.
      for (let k = 2; k < 60 && ok; k += 3) if (isSolid(T, x, y - k) || (k > 14 && (isSolid(T, x - 9, y - k) || isSolid(T, x + 9, y - k)))) ok = false
      if (!ok) continue
      const l = surfaceY(T, x - 12, y - 30)
      const rr = surfaceY(T, x + 12, y - 30)
      if (Math.abs(l - y) > slope || Math.abs(rr - y) > slope) continue
      out.push({x, y: y - 1})
    }
  }
  return out
}

/** Spread `count` positions out over the spots, keeping `avoid` positions at a distance. */
export function pickSpots(spots, count, r, avoid = [], minDist = 150) {
  const chosen = []
  for (let dist = minDist; dist >= 24 && chosen.length < count; dist *= 0.8) {
    for (let tries = 0; tries < 400 && chosen.length < count; tries++) {
      const s = spots[Math.floor(r() * spots.length)]
      if (!s) break
      if ([...chosen, ...avoid].some(c => Math.hypot(c.x - s.x, c.y - s.y) < dist)) continue
      chosen.push(s)
    }
  }
  return chosen
}

/** Moles for both teams, on spread-out dry spots; teams mixed across the map. */
export function startPositions(T, perTeam, seed) {
  const r = rng(seed ^ 0x9e3779b9)
  let picked = pickSpots(standSpots(T), perTeam * 2, r)
  // Steep maps: accept slopes too.
  if (picked.length < perTeam * 2) picked = pickSpots(standSpots(T, 4, 40), perTeam * 2, r, [], 150)
  if (picked.length % 2) picked.pop()
  // Alternate teams by position so neither side owns one end of the map.
  picked.sort((a, b) => a.x - b.x)
  const flip = r() < 0.5
  return picked.map((p, i) => ({...p, team: (i % 2 === 0) !== flip ? "a" : "b"}))
}
