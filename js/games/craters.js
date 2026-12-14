// Craters: turn-based artillery on a destructible island. Two teams of three take turns:
// walk or jump, then drag to aim and release to fire a shell (pushed by the wind) or a
// bouncing grenade. Blasts dig craters and knock soldiers about; water is fatal.
// The last team with soldiers standing wins.
import {$, load, store} from "../common.js"
import {applyTheme, setupThemePicker, onThemeChange} from "../theme.js"
import {play, unlockAudio} from "../sounds.js"
import {setupArena} from "../arena.js"

// The world is H cells tall; its width follows the screen's shape when a game starts.
export let W = 640
export const H = 360
export const WATER = H - 20
/** Pick the world width for a new game (saved with it), from the screen's aspect ratio. */
export function setWidth(w) { W = Math.round(Math.min(900, Math.max(560, w))) }
const G = 300                 // gravity, cells/s²
const BODY = 9                // soldier radius
const SHOT_SPEED = 400        // at full power
const WIND_ACCEL = 55         // at wind ±1
const TURN_SECONDS = 40
const PER_TEAM = 3
const TEAMS = ["a", "b"]
const WEAPONS = {
  shell: {name: "Shell", radius: 24, damage: 48, wind: true, fuse: 0, bounce: 0},
  grenade: {name: "Grenade", radius: 22, damage: 44, wind: false, fuse: 3, bounce: 0.45},
}
const KEY = {current: "craters.current", match: "craters.match"}

/* ---------- Terrain (pure, also used by the tests) ---------- */

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ground height (top of land) per column for a seed. */
export function heights(seed) {
  const r = rng(seed)
  const waves = [
    {a: H * (0.1 + r() * 0.06), f: (1 + r() * 1.5) * Math.PI * 2 / W, p: r() * 7},
    {a: H * (0.04 + r() * 0.04), f: (3 + r() * 3) * Math.PI * 2 / W, p: r() * 7},
    {a: H * (0.015 + r() * 0.015), f: (9 + r() * 6) * Math.PI * 2 / W, p: r() * 7},
  ]
  const base = H * (0.5 + r() * 0.08)
  const out = new Float32Array(W)
  for (let x = 0; x < W; x++) {
    let h = base
    for (const w of waves) h += w.a * Math.sin(x * w.f + w.p)
    // The island slopes into the sea at both ends.
    const edge = Math.min(x, W - 1 - x)
    if (edge < 50) h += (1 - edge / 50) ** 2 * (WATER - h + 24)
    out[x] = Math.max(H * 0.18, h)
  }
  return out
}

/** Solid cells: 1 = ground. Craters are re-applied on top of the generated island. */
export function buildTerrain(seed, craters = []) {
  const hs = heights(seed)
  const solid = new Uint8Array(W * H)
  for (let x = 0; x < W; x++) {
    for (let y = Math.max(0, Math.ceil(hs[x])); y < H; y++) solid[y * W + x] = 1
  }
  for (const [cx, cy, cr] of craters) carve(solid, cx, cy, cr)
  return solid
}

export function carve(solid, cx, cy, r) {
  const x0 = Math.max(0, Math.floor(cx - r))
  const x1 = Math.min(W - 1, Math.ceil(cx + r))
  const y0 = Math.max(0, Math.floor(cy - r))
  const y1 = Math.min(H - 1, Math.ceil(cy + r))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) solid[y * W + x] = 0
    }
  }
  return [x0, y0, x1, y1]
}

export const isSolid = (solid, x, y) => {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || x >= W) return false
  if (y >= H) return true
  if (y < 0) return false
  return solid[y * W + x] === 1
}

/** Where soldiers start: spread out, teams alternating from left to right. */
export function startPositions(seed, solid) {
  const r = rng(seed ^ 0x9e3779b9)
  const out = []
  const slots = PER_TEAM * 2
  for (let i = 0; i < slots; i++) {
    const lo = 70 + (i * (W - 140)) / slots
    const x = Math.round(lo + r() * ((W - 140) / slots - 20) + 10)
    let y = 0
    while (y < H && !isSolid(solid, x, y)) y++
    out.push({team: TEAMS[i % 2], x, y: y - 1})
  }
  // Mix the order so a team isn't always on the same side.
  return out
}

/* ---------- Drawing helpers ---------- */

function parseColor(str, probe) {
  probe.fillStyle = "#000"
  probe.fillStyle = str || "#000"
  const c = probe.fillStyle
  if (c.startsWith("#")) return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255]
  const m = c.match(/[\d.]+/g) || [0, 0, 0, 1]
  return [+m[0], +m[1], +m[2], Math.round((m[3] === undefined ? 1 : +m[3]) * 255)]
}

function themeColors(probe) {
  const cs = getComputedStyle(document.documentElement)
  const v = name => cs.getPropertyValue(name).trim()
  return {
    sky: v("--sky"),
    ground: parseColor(v("--ground"), probe),
    edge: parseColor(v("--ground-edge"), probe),
    water: v("--water"),
    waterLine: v("--water-line"),
    a: v("--c4-r"), aEdge: v("--c4-r-edge"),
    b: v("--c4-y"), bEdge: v("--c4-y-edge"),
    shot: v("--puck"), shotEdge: v("--puck-edge"),
    ink: v("--sky-ink"),
    pageMuted: v("--muted"),
    muted: v("--muted"),
    brass: v("--brass"),
    bg: v("--bg"),
    edgeW: parseFloat(v("--disc-edge-w")) || 2.5,
  }
}

/* ---------- Picker thumbnail & theme preview ---------- */

function sceneSvg(viewBox, seed) {
  const hs = heights(seed)
  let d = `M0 ${H}`
  for (let x = 0; x < W; x += 8) d += `L${x} ${hs[x].toFixed(1)}`
  d += `L${W} ${hs[W - 1].toFixed(1)}L${W} ${H}Z`
  const solid = buildTerrain(seed)
  const pos = startPositions(seed, solid)
  const units = pos.map(p => {
    const c = p.team === "a" ? "r" : "y"
    return `<circle cx="${p.x}" cy="${p.y - BODY}" r="${BODY * 1.6}" style="fill:var(--c4-${c});stroke:var(--c4-${c}-edge)" stroke-width="4"/>`
  }).join("")
  return `<svg class="mini craters" viewBox="${viewBox}" aria-hidden="true">
    <rect width="${W}" height="${H}" style="fill:var(--sky)"/>
    <path d="${d}" style="fill:var(--ground);stroke:var(--ground-edge)" stroke-width="5"/>
    <rect y="${WATER}" width="${W}" height="${H - WATER}" style="fill:var(--water)"/>
    ${units}
  </svg>`
}

function withWidth(w, fn) {
  const keep = W
  W = w
  try { return fn() } finally { W = keep }
}
const thumbnail = () => withWidth(640, () => sceneSvg(`40 ${H * 0.2} 560 ${H * 0.8}`, 7))
const preview = () => withWidth(640, () => sceneSvg(`0 ${H * 0.25} 640 ${H * 0.75}`, 7).replace('class="mini craters"', 'class="craters"'))

function hubStatus(current, match) {
  if (current && current.result) {
    return current.result === "draw" ? "Last game: everyone fell" : `Last game: ${match.names[current.result === "a" ? 0 : 1]} won`
  }
  if (current && current.units) {
    const alive = t => current.units.filter(u => u.team === t && u.hp > 0).length
    return `In progress, ${alive("a")} against ${alive("b")}`
  }
  return "Lob shells across an island. Last team standing wins."
}

/* ---------- The game ---------- */

function run() {
  document.title = "Craters"
  const arena = $("#arena")
  arena.dataset.game = "craters"
  const canvas = $("#rink")
  canvas.setAttribute("aria-label", "Battlefield")
  const ctx = canvas.getContext("2d")
  const probe = document.createElement("canvas").getContext("2d")
  const ground = document.createElement("canvas")
  const gctx = ground.getContext("2d")
  function sizeWorld(w) {
    setWidth(w)
    ground.width = W
    ground.height = H
    layout()
  }
  const controls = $("#arena-controls")
  controls.hidden = false

  const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(KEY.match, {}))
  let colors = themeColors(probe)
  let g // game state, see newGame / restore
  let solid
  let paused = false
  let pauseReason = "paused"
  let view = {s: 1, ox: 0, oy: 0, dpr: 1}
  let aim = null // {x, y} pointer in world cells while aiming
  let walking = 0
  let jumpQueued = false
  let fx = [] // explosion rings {x, y, r, t}
  let last = performance.now()

  const nameOf = t => match.names[t === "a" ? 0 : 1]

  function newGame(seed = (Math.random() * 2 ** 31) >>> 0) {
    // Fit the island to the screen: wide on a phone held sideways, narrower upright.
    const cs = getComputedStyle(arena)
    const aw = arena.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const ah = arena.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - controls.offsetHeight
    sizeWorld(ah > 0 ? (H * aw) / ah : 640)
    solid = buildTerrain(seed)
    const units = startPositions(seed, solid).map((p, i) => ({id: i, team: p.team, x: p.x, y: p.y, vx: 0, vy: 0, hp: 100, air: false, face: p.x < W / 2 ? 1 : -1}))
    g = {
      seed,
      width: W,
      craters: [],
      units,
      turn: Math.random() < 0.5 ? "a" : "b",
      next: {a: 0, b: 0},
      active: null,
      wind: 0,
      weapon: "shell",
      phase: "aim",   // aim | flying | settling | over
      timer: TURN_SECONDS,
      shots: [],
      settleAt: 0,
      result: null,
    }
    paintGround()
    startTurn(true)
  }

  function restore(data) {
    sizeWorld(Number.isFinite(data.width) ? data.width : 640)
    solid = buildTerrain(data.seed, data.craters)
    g = {
      seed: data.seed,
      width: W,
      craters: data.craters.map(c => [...c]),
      units: data.units.map(u => ({...u, vx: 0, vy: 0, air: false})),
      turn: data.turn,
      next: {...data.next},
      active: data.active,
      wind: data.wind,
      weapon: WEAPONS[data.weapon] ? data.weapon : "shell",
      phase: data.result ? "over" : "aim",
      timer: TURN_SECONDS,
      shots: [],
      settleAt: 0,
      result: data.result || null,
    }
    paintGround()
  }

  function save() {
    if (!g) return
    const {seed, width, craters, turn, next, active, wind, weapon, result} = g
    const units = g.units.map(({id, team, x, y, hp, face}) => ({id, team, x: Math.round(x), y: Math.round(y), hp: Math.max(0, Math.round(hp)), face}))
    store(KEY.current, {seed, width, craters, units, turn, next, active, wind, weapon, result})
  }

  const alive = t => g.units.filter(u => u.team === t && u.hp > 0)
  const activeUnit = () => g.units.find(u => u.id === g.active && u.hp > 0)

  function startTurn(first = false) {
    if (!first) g.turn = g.turn === "a" ? "b" : "a"
    const team = alive(g.turn)
    if (!team.length) return
    const list = g.units.filter(u => u.team === g.turn)
    // Next living soldier of this team, round-robin.
    for (let k = 0; k < list.length; k++) {
      const u = list[(g.next[g.turn] + k) % list.length]
      if (u.hp > 0) {
        g.active = u.id
        g.next[g.turn] = (list.indexOf(u) + 1) % list.length
        break
      }
    }
    g.wind = Math.round((Math.random() * 2 - 1) * 10) / 10
    g.phase = "aim"
    g.timer = TURN_SECONDS
    g.shots = []
    aim = null
    walking = 0
    save()
    updateControls()
  }

  /* ---------- Ground painting ---------- */

  function paintGround(x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1) {
    x0 = Math.max(0, x0 - 2)
    y0 = Math.max(0, y0 - 2)
    x1 = Math.min(W - 1, x1 + 2)
    y1 = Math.min(H - 1, y1 + 2)
    const w = x1 - x0 + 1
    const h = y1 - y0 + 1
    const img = gctx.createImageData(w, h)
    const d = img.data
    const [gr, gg, gb, ga] = colors.ground
    const [er, eg, eb, ea] = colors.edge
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x
        if (!solid[i]) continue
        const edge = (y > 0 && !solid[i - W]) || (x > 0 && !solid[i - 1]) || (x < W - 1 && !solid[i + 1]) || (y < H - 1 && !solid[i + W]) ||
          (y > 1 && !solid[i - 2 * W]) || (x > 1 && !solid[i - 2]) || (x < W - 2 && !solid[i + 2])
        const o = ((y - y0) * w + (x - x0)) * 4
        if (edge) { d[o] = er; d[o + 1] = eg; d[o + 2] = eb; d[o + 3] = ea }
        else { d[o] = gr; d[o + 1] = gg; d[o + 2] = gb; d[o + 3] = ga }
      }
    }
    gctx.putImageData(img, x0, y0)
  }

  onThemeChange(() => {
    colors = themeColors(probe)
    if (solid) paintGround()
  })
  setupThemePicker(preview)
  applyTheme()

  /* ---------- Layout ---------- */

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const cs = getComputedStyle(arena)
    const Wp = arena.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const Hp = arena.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - controls.offsetHeight
    canvas.width = Math.round(Wp * dpr)
    canvas.height = Math.round(Hp * dpr)
    canvas.style.width = Wp + "px"
    canvas.style.height = Hp + "px"
    const s = Math.min(Wp / W, Hp / H)
    view = {s: s * dpr, dpr, ox: ((Wp - W * s) / 2) * dpr, oy: ((Hp - H * s) / 2) * dpr}
    arena.classList.toggle("landscape", Wp > Hp)
  }

  const toWorld = (cx, cy) => {
    const r = canvas.getBoundingClientRect()
    return {x: ((cx - r.left) * view.dpr - view.ox) / view.s, y: ((cy - r.top) * view.dpr - view.oy) / view.s}
  }

  /* ---------- Input ---------- */

  const canAct = () => g && g.phase === "aim" && !paused && !card.shown

  canvas.addEventListener("pointerdown", e => {
    unlockAudio()
    if (!canAct()) return
    aim = toWorld(e.clientX, e.clientY)
    canvas.setPointerCapture?.(e.pointerId)
    e.preventDefault()
  })
  canvas.addEventListener("pointermove", e => {
    if (aim) aim = toWorld(e.clientX, e.clientY)
  })
  canvas.addEventListener("pointerup", () => {
    if (!aim) return
    const a = aimVector()
    aim = null
    if (a && a.power > 0.06 && canAct()) fire(a)
  })
  canvas.addEventListener("pointercancel", () => { aim = null })

  function aimVector() {
    const u = activeUnit()
    if (!u || !aim) return null
    const cx = u.x
    const cy = u.y - BODY
    const dx = aim.x - cx
    const dy = aim.y - cy
    const dist = Math.hypot(dx, dy)
    if (dist < 1) return null
    return {nx: dx / dist, ny: dy / dist, power: Math.min(1, dist / 180)}
  }

  const hold = (el, dir) => {
    const stop = () => { if (walking === dir) walking = 0 }
    el.addEventListener("pointerdown", e => {
      unlockAudio()
      if (!canAct()) return
      walking = dir
      el.setPointerCapture?.(e.pointerId)
      e.preventDefault()
    })
    el.addEventListener("pointerup", stop)
    el.addEventListener("pointercancel", stop)
    el.addEventListener("lostpointercapture", stop)
  }
  hold($("#cr-left"), -1)
  hold($("#cr-right"), 1)
  $("#cr-jump").addEventListener("click", () => { if (canAct()) jumpQueued = true })
  $("#cr-weapon").addEventListener("click", () => {
    if (!canAct()) return
    g.weapon = g.weapon === "shell" ? "grenade" : "shell"
    updateControls()
  })

  function updateControls() {
    const can = g && g.phase === "aim"
    for (const id of ["cr-left", "cr-right", "cr-jump", "cr-weapon"]) $("#" + id).disabled = !can
    $("#cr-weapon").textContent = WEAPONS[g ? g.weapon : "shell"].name
    controls.dataset.team = g ? g.turn : "a"
  }

  /* ---------- Actions ---------- */

  function fire(a) {
    const u = activeUnit()
    if (!u) return
    const w = WEAPONS[g.weapon]
    const speed = SHOT_SPEED * a.power
    g.shots.push({
      kind: g.weapon,
      x: u.x + a.nx * (BODY + 4),
      y: u.y - BODY + a.ny * (BODY + 4),
      vx: a.nx * speed,
      vy: a.ny * speed,
      fuse: w.fuse,
      from: u.id,
      age: 0,
    })
    u.face = a.nx >= 0 ? 1 : -1
    g.phase = "flying"
    walking = 0
    play("hit", 0.4 + a.power * 0.6)
    updateControls()
  }

  function explode(x, y, w) {
    const box = carve(solid, x, y, w.radius)
    g.craters.push([Math.round(x), Math.round(y), w.radius])
    paintGround(...box)
    fx.push({x, y, r: w.radius, t: 0})
    play("goal")
    if (navigator.vibrate) navigator.vibrate(40)
    for (const u of g.units) {
      if (u.hp <= 0) continue
      const dx = u.x - x
      const dy = u.y - BODY - y
      const d = Math.hypot(dx, dy)
      const reach = w.radius * 1.6
      if (d > reach) continue
      const k = 1 - d / reach
      u.hp -= Math.round(w.damage * k)
      const push = 270 * k
      const nx = d > 0.5 ? dx / d : 0
      const ny = d > 0.5 ? dy / d : -1
      u.vx += nx * push
      u.vy += Math.min(ny, -0.35) * push
      u.air = true
    }
  }

  /* ---------- Simulation ---------- */

  function stepUnit(u, dt) {
    if (u.hp <= 0) return
    if (!u.air) {
      // Standing: walk (active soldier only), else check there is still ground below.
      if (u.id === g.active && g.phase === "aim" && walking) {
        u.face = walking
        const nx = u.x + walking * 32 * dt
        if (Math.round(nx) !== Math.round(u.x)) {
          const tx = Math.round(nx)
          let ty = Math.round(u.y)
          let climbed = 0
          while (isSolid(solid, tx, ty) && climbed < 5) { ty--; climbed++ }
          if (!isSolid(solid, tx, ty) && !isSolid(solid, tx, ty - BODY * 2) && tx > 2 && tx < W - 3) {
            u.x = nx
            u.y = ty
          }
        } else {
          u.x = nx
        }
      }
      if (u.id === g.active && g.phase === "aim" && jumpQueued) {
        jumpQueued = false
        u.vx = u.face * 70
        u.vy = -150
        u.air = true
        return
      }
      if (!isSolid(solid, u.x, u.y + 1)) {
        u.air = true
        u.vx = 0
        u.vy = 0
      }
      return
    }
    // Airborne.
    u.vy += G * dt
    const steps = Math.ceil((Math.abs(u.vx) + Math.abs(u.vy)) * dt) + 1
    for (let i = 0; i < steps; i++) {
      const nx = u.x + (u.vx * dt) / steps
      const ny = u.y + (u.vy * dt) / steps
      if (isSolid(solid, nx, u.y - BODY) || nx < 1 || nx > W - 2) u.vx = -u.vx * 0.2
      else u.x = nx
      if (u.vy < 0 && isSolid(solid, u.x, ny - BODY * 2)) {
        u.vy = 0
      } else if (u.vy >= 0 && isSolid(solid, u.x, ny)) {
        // Landed. Hard landings hurt.
        if (u.vy > 250) u.hp -= Math.round((u.vy - 250) * 0.14)
        while (isSolid(solid, u.x, u.y)) u.y--
        u.vx = 0
        u.vy = 0
        u.air = false
        break
      } else {
        u.y = ny
      }
    }
    if (u.y > WATER) {
      u.hp = 0
      play("illegal")
    }
  }

  function stepShot(s, dt) {
    const w = WEAPONS[s.kind]
    s.age += dt
    if (w.wind) s.vx += g.wind * WIND_ACCEL * dt
    s.vy += G * dt
    const steps = Math.ceil((Math.abs(s.vx) + Math.abs(s.vy)) * dt / 2) + 1
    for (let i = 0; i < steps; i++) {
      const px = s.x
      const py = s.y
      s.x += (s.vx * dt) / steps
      s.y += (s.vy * dt) / steps
      if (s.y > WATER + 6 || s.x < -60 || s.x > W + 60) return "gone"
      const hitUnit = g.units.some(u => u.hp > 0 && !(u.id === s.from && s.age < 0.25) && Math.hypot(u.x - s.x, u.y - BODY - s.y) < BODY + 3)
      if (isSolid(solid, s.x, s.y) || (hitUnit && !w.bounce)) {
        if (!w.bounce) return "boom"
        // Grenade: bounce off the local slope.
        let gx = 0
        let gy = 0
        for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) if (isSolid(solid, s.x + ox, s.y + oy)) { gx -= ox; gy -= oy }
        const gl = Math.hypot(gx, gy) || 1
        const nx = gx / gl
        const ny = gl > 0 ? gy / gl : -1
        s.x = px
        s.y = py
        const vn = s.vx * nx + s.vy * ny
        if (vn < 0) {
          s.vx -= (1 + w.bounce) * vn * nx
          s.vy -= (1 + w.bounce) * vn * ny
          s.vx *= 0.85
          if (Math.abs(vn) > 40) play("wall", Math.min(1, Math.abs(vn) / 300))
        }
        break
      }
    }
    if (w.fuse && s.age >= w.fuse) return "boom"
    return "fly"
  }

  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000)
    last = now
    if (g && !paused && g.phase !== "over") tick(dt, now)
    for (const f of fx) f.t += dt
    fx = fx.filter(f => f.t < 0.45)
    draw(now)
    requestAnimationFrame(frame)
  }

  function tick(dt, now) {
    const sub = 4
    for (let i = 0; i < sub; i++) {
      const h = dt / sub
      for (const u of g.units) stepUnit(u, h)
      for (const s of [...g.shots]) {
        const r = stepShot(s, h)
        if (r === "fly") continue
        g.shots.splice(g.shots.indexOf(s), 1)
        if (r === "boom") explode(s.x, s.y, WEAPONS[s.kind])
      }
    }
    if (g.phase === "aim") {
      g.timer -= dt
      const u = activeUnit()
      if (!u || g.timer <= 0) {
        g.phase = "settling"
        g.settleAt = 0
        aim = null
        updateControls()
      }
    }
    if (g.phase === "flying" && !g.shots.length) {
      g.phase = "settling"
      g.settleAt = 0
    }
    if (g.phase === "settling") {
      const moving = g.units.some(u => u.hp > 0 && u.air)
      if (moving) g.settleAt = 0
      else if (!g.settleAt) g.settleAt = now + 700
      else if (now >= g.settleAt) endTurn()
    }
  }

  function endTurn() {
    const a = alive("a").length
    const b = alive("b").length
    if (!a || !b) {
      g.phase = "over"
      g.result = !a && !b ? "draw" : a ? "a" : "b"
      if (g.result !== "draw") {
        match.score[g.result === "a" ? 0 : 1] += 1
        store(KEY.match, match)
      }
      save()
      updateControls()
      setTimeout(() => play("end"), 200)
      showCard()
      return
    }
    startTurn()
  }

  /* ---------- Drawing ---------- */

  function draw(now) {
    const {s, ox, oy} = view
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = colors.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (!g) return
    if (oy > 70 * view.dpr) {
      // Upright phone: the island is a band in the middle. Suggest turning it.
      ctx.fillStyle = colors.pageMuted
      ctx.font = `500 ${15 * view.dpr}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("Turn the phone sideways for a bigger island", canvas.width / 2, oy / 2)
    }
    ctx.setTransform(s, 0, 0, s, ox, oy)
    const px = 1 / (s / view.dpr) // one CSS pixel in world cells
    ctx.fillStyle = colors.sky
    ctx.fillRect(0, 0, W, H)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(ground, 0, 0)
    // Water with a few wave lines.
    ctx.fillStyle = colors.water
    ctx.fillRect(0, WATER, W, H - WATER)
    ctx.strokeStyle = colors.waterLine
    ctx.lineWidth = 2
    ctx.beginPath()
    const t = now / 1000
    for (let row = 0; row < 2; row++) {
      const y0 = WATER + 6 + row * 9
      ctx.moveTo(0, y0)
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y0 + Math.sin(x / 30 + t * 2 + row) * 2)
    }
    ctx.stroke()

    // Soldiers.
    const act = activeUnit()
    for (const u of g.units) {
      if (u.hp <= 0) continue
      const fill = u.team === "a" ? colors.a : colors.b
      const edge = u.team === "a" ? colors.aEdge : colors.bEdge
      const cx = u.x
      const cy = u.y - BODY
      ctx.beginPath()
      ctx.arc(cx, cy, BODY, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.lineWidth = Math.max(1.6, colors.edgeW * 0.6)
      ctx.strokeStyle = edge
      ctx.stroke()
      // Eye, looking the way they face.
      ctx.beginPath()
      ctx.arc(cx + u.face * 3.5, cy - 2, 1.8, 0, Math.PI * 2)
      ctx.fillStyle = edge
      ctx.fill()
      ctx.font = `700 ${Math.max(9, 11 * px)}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "bottom"
      ctx.fillStyle = edge
      ctx.fillText(String(Math.max(0, Math.round(u.hp))), cx, cy - BODY - 3)
      if (act && u.id === act.id && g.phase === "aim") {
        const bob = Math.sin(now / 180) * 2
        ctx.beginPath()
        ctx.moveTo(cx - 7, cy - BODY - 30 + bob)
        ctx.lineTo(cx + 7, cy - BODY - 30 + bob)
        ctx.lineTo(cx, cy - BODY - 19 + bob)
        ctx.closePath()
        ctx.fillStyle = colors.brass
        ctx.fill()
      }
    }

    // Aim: a line from the soldier, as long as the power.
    const a = aimVector()
    if (a && act && g.phase === "aim") {
      const cx = act.x
      const cy = act.y - BODY
      const len = 20 + a.power * 70
      ctx.setLineDash([6, 5])
      ctx.lineWidth = 2.5
      ctx.strokeStyle = colors.brass
      ctx.beginPath()
      ctx.moveTo(cx + a.nx * (BODY + 3), cy + a.ny * (BODY + 3))
      ctx.lineTo(cx + a.nx * len, cy + a.ny * len)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(cx + a.nx * len, cy + a.ny * len, 4, 0, Math.PI * 2)
      ctx.fillStyle = colors.brass
      ctx.fill()
      ctx.font = `700 ${Math.max(10, 12 * px)}px system-ui, sans-serif`
      ctx.textBaseline = "top"
      ctx.fillText(`${Math.round(a.power * 100)}%`, cx, cy + BODY + 6)
    }

    // Shots and blasts.
    for (const sh of g.shots) {
      ctx.beginPath()
      ctx.arc(sh.x, sh.y, sh.kind === "grenade" ? 4.5 : 3.5, 0, Math.PI * 2)
      ctx.fillStyle = colors.shot
      ctx.fill()
      ctx.lineWidth = 1.6
      ctx.strokeStyle = colors.shotEdge
      ctx.stroke()
      if (sh.kind === "grenade") {
        ctx.font = `700 ${Math.max(9, 11 * px)}px system-ui, sans-serif`
        ctx.textBaseline = "bottom"
        ctx.fillStyle = colors.ink
        ctx.fillText(String(Math.max(0, Math.ceil(WEAPONS.grenade.fuse - sh.age))), sh.x, sh.y - 7)
      }
    }
    for (const f of fx) {
      const k = f.t / 0.45
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.r * (0.4 + k * 0.9), 0, Math.PI * 2)
      ctx.lineWidth = 6 * (1 - k)
      ctx.strokeStyle = colors.brass
      ctx.globalAlpha = 1 - k
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    drawHud(px)
  }

  function drawHud(px) {
    const fs = 14 * px
    ctx.font = `600 ${fs * 1.15}px Fraunces, Georgia, serif`
    ctx.textBaseline = "top"
    // Team health on each side.
    for (const t of TEAMS) {
      const hp = alive(t).reduce((sum, u) => sum + Math.max(0, u.hp), 0)
      const left = t === "a"
      const x = left ? 10 : W - 10
      ctx.textAlign = left ? "left" : "right"
      ctx.fillStyle = t === "a" ? colors.aEdge : colors.bEdge
      ctx.fillText(`${nameOf(t)} ${hp}`, x, 8)
      if (g.turn === t && g.phase !== "over") {
        const w = ctx.measureText(`${nameOf(t)} ${hp}`).width
        ctx.fillRect(left ? x : x - w, 8 + fs * 1.35, w, 2.5 * px)
      }
    }
    // Wind and the turn clock in the middle.
    ctx.textAlign = "center"
    ctx.fillStyle = colors.ink
    if (g.phase === "aim" || g.phase === "flying") {
      ctx.font = `600 ${fs}px system-ui, sans-serif`
      ctx.fillText(g.phase === "aim" ? `${Math.max(0, Math.ceil(g.timer))}` : "", W / 2, 8)
      const len = Math.abs(g.wind) * 50
      const y = 8 + fs * 1.6
      ctx.strokeStyle = colors.ink
      ctx.lineWidth = 2.5 * px
      ctx.beginPath()
      ctx.moveTo(W / 2 - (g.wind * 50) / 2, y)
      ctx.lineTo(W / 2 + (g.wind * 50) / 2, y)
      if (len > 4) {
        const dir = Math.sign(g.wind)
        const tip = W / 2 + (g.wind * 50) / 2
        ctx.moveTo(tip - dir * 6, y - 5)
        ctx.lineTo(tip, y)
        ctx.lineTo(tip - dir * 6, y + 5)
      }
      ctx.stroke()
      ctx.font = `500 ${fs * 0.8}px system-ui, sans-serif`
      ctx.globalAlpha = 0.7
      ctx.fillStyle = colors.ink
      ctx.fillText(len > 4 ? "wind" : "no wind", W / 2, y + 8)
      ctx.globalAlpha = 1
    }
  }

  /* ---------- Card ---------- */

  const card = setupArena({
    onPause: () => setPaused(true),
    onResume: () => setPaused(false),
    onNew() {
      newGame()
      card.hide()
      paused = false
      last = performance.now()
    },
    onResetMatch() {
      match.score = [0, 0]
      store(KEY.match, match)
      showCard()
    },
    save,
  })

  function showCard() {
    if (g && g.result) {
      card.show({
        title: g.result === "draw" ? "Nobody left standing" : `${nameOf(g.result)} wins`,
        sub: `Match ${nameOf("a")} ${match.score[0]}, ${nameOf("b")} ${match.score[1]}.`,
        canResume: false,
      })
    } else {
      card.show({
        title: pauseReason === "resume" ? "Game in progress" : "Paused",
        sub: `${nameOf(g.turn)} to play. Drag anywhere to aim, release to fire.`,
        canResume: true,
      })
    }
  }

  function setPaused(p, reason = "paused") {
    if (g && g.result) return
    paused = p
    pauseReason = reason
    aim = null
    walking = 0
    if (p) showCard()
    else card.hide()
    last = performance.now()
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused && g && !g.result) setPaused(true)
    save()
  })
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") setPaused(!paused)
    if (!canAct()) return
    if (e.key === "ArrowLeft") walking = -1
    if (e.key === "ArrowRight") walking = 1
    if (e.key === "ArrowUp" || e.key === " ") jumpQueued = true
  })
  document.addEventListener("keyup", e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") walking = 0
  })

  /* ---------- Boot ---------- */

  const saved = load(KEY.current, null)
  let restored = false
  if (saved && Number.isFinite(saved.seed) && Array.isArray(saved.units) && Array.isArray(saved.craters)) {
    try {
      restore(saved)
      restored = true
    } catch (e) {
      restored = false
    }
  }
  if (!restored) newGame()
  else if (!g.result) {
    // Settle anyone left mid-air, then carry on with the saved soldier's turn.
    for (const u of g.units) if (u.hp > 0 && !isSolid(solid, u.x, u.y + 1)) u.air = true
    if (!activeUnit()) startTurn()
  }
  updateControls()
  new ResizeObserver(layout).observe(arena)
  layout()
  if (restored) {
    paused = !g.result
    pauseReason = "resume"
    showCard()
  }
  requestAnimationFrame(frame)
}

export default {
  id: "craters",
  title: "Craters",
  realtime: true,
  sides: TEAMS,
  blurb: "Lob shells across an island. Last team standing wins.",
  thumbnail,
  describe: () => ({plies: 0, turn: "a"}),
  hubStatus,
  preview,
  run,
}
