// Moles particles and weather: what each burst is made of, how particles move, how they look.
// A particle: {type, x, y, life, max, vx?, vy?, size?, color?}. Bursts return lists of them.

const TAU = Math.PI * 2
const jit = s => (Math.random() - 0.5) * s
const rnd = (lo, hi) => lo + Math.random() * (hi - lo)
const pick = a => a[Math.floor(Math.random() * a.length)]
const many = (n, make) => Array.from({length: n}, make)
const part = (type, x, y, max, o) => ({type, x, y, life: 0, max, ...o})
/** A velocity in a random direction. */
const fling = sp => {
  const a = Math.random() * TAU
  return {vx: Math.cos(a) * sp, vy: Math.sin(a) * sp}
}

/** An explosion of radius r; cols are the colours of the ground it dug out. */
export function blastFx(x, y, r, cols) {
  return [
    part("flash", x, y, 0.14, {size: r * 1.3}),
    part("ring", x, y, 0.4, {size: r * 1.7}),
    ...many(7, () => part("fire", x + jit(r * 0.7), y + jit(r * 0.7), rnd(0.35, 0.55), {vx: jit(60), vy: -rnd(20, 60), size: r * rnd(0.35, 0.65)})),
    ...many(6, () => part("smoke", x + jit(r), y + jit(r * 0.5), rnd(1.4, 2.2), {vx: jit(30), vy: -rnd(25, 55), size: r * rnd(0.3, 0.6)})),
    ...(cols.length ? many(Math.round(r / 2), () => {
      const v = fling(rnd(120, 440))
      return part("debris", x, y, rnd(1.4, 2.4), {vx: v.vx, vy: v.vy - 160, size: rnd(2, 6), color: pick(cols)})
    }) : []),
    ...many(10, () => part("spark", x, y, rnd(0.3, 0.5), fling(400))),
  ]
}

/** Something falling into the water or lava. */
export function splashFx(x, level, lava, night) {
  const color = lava ? "#ffb02e" : night ? "#2f7fd0" : "#bfe6ff"
  return [
    ...many(16, () => part("drop", x + jit(14), level, 1.2, {vx: jit(160), vy: -rnd(150, 410), size: rnd(2, 5), color})),
    ...(lava ? many(6, () => part("smoke", x + jit(20), level - 8, 1.4, {vx: 0, vy: -30, size: rnd(10, 18)})) : []),
  ]
}

export const poofFx = (x, y) => many(6, () => part("smoke", x + jit(16), y + jit(16), 0.8, {vx: 0, vy: -20, size: 10}))

export const sparkleFx = (x, y, n = 18) => many(n, () => part("star", x, y, rnd(0.6, 1), fling(rnd(40, 180))))

/** Stars round a mole's head after a whack. */
export const dazeFx = (x, y) => many(10, () => part("star", x, y, 0.5, {vx: jit(200), vy: jit(200)}))

/** A pellet hitting a mole. */
export const hitFx = (x, y) => many(8, () => part("spark", x, y, 0.25, {vx: jit(300), vy: jit(300)}))

export const smokePuff = (x, y) => part("smoke", x, y, 0.7, {vx: 0, vy: -10, size: rnd(5, 8)})

export const emberFx = (x, y) => part("fire", x, y, 0.35, {vx: 0, vy: -10, size: rnd(6, 11)})

/** Flames rising off a burning mole. */
export const flameFx = (x, y) => many(6, () => part("fire", x + jit(16), y, 0.4, {vx: 0, vy: -40, size: rnd(8, 14)}))

/** Bits of ice when a frozen mole breaks free. */
export const shardFx = (x, y) => many(12, () => part("debris", x + jit(24), y + jit(30), 1, {vx: jit(260), vy: -rnd(80, 280), size: rnd(2, 5), color: "#cdeeff"}))

/** Dirt thrown up by a burrowing mole. */
/** A falling piece breaking up where it lands: chips from points [{x, y, color}], moving with it (vx, vy). */
export function crumbleFx(points, vx = 0, vy = 0) {
  return [
    ...points.map(p => part("debris", p.x + jit(6), p.y + jit(6), rnd(0.9, 1.6), {vx: vx * 0.3 + jit(220), vy: -rnd(60, 260) + Math.min(0, vy) * 0.2, size: rnd(2, 6), color: p.color})),
    ...many(Math.min(10, Math.ceil(points.length / 6)), () => {
      const p = pick(points)
      return part("smoke", p.x + jit(20), p.y + jit(10), rnd(0.8, 1.4), {vx: jit(30), vy: -rnd(10, 40), size: rnd(10, 22)})
    }),
  ]
}
export const dirtFx = (x, y, color) => many(4, () => part("debris", x, y, 0.8, {vx: jit(200), vy: -rnd(100, 220), size: rnd(2, 5), color}))

/** Snow blowing in across the whole map. */
export const snowFx = (w, wind) => many(160, () => part("drop", Math.random() * w, -10 - Math.random() * 120, 2.2, {vx: wind * 120 + 60 * (Math.random() - 0.3), vy: rnd(60, 180), size: rnd(2, 4.5), color: "#ffffff"}))

export const flashFx = (x, y, size, max) => part("flash", x, y, max, {size})
export const ringFx = (x, y, size, max) => part("ring", x, y, max, {size})
export const tracerFx = (x, y, x2, y2) => part("tracer", x, y, 0.18, {x2, y2})

/** Move a particle on by dt; debris and drops fall. */
export function stepFx(f, dt, grav) {
  f.life += dt
  if (f.vx == null) return
  if (f.type === "debris" || f.type === "drop") f.vy += grav * dt
  f.x += f.vx * dt
  f.y += f.vy * dt
  if (f.type === "spark" || f.type === "star") {
    f.vx *= 0.92
    f.vy *= 0.92
  }
}

export function drawFx(ctx, fx, night) {
  for (const f of fx) {
    const k = f.life / f.max
    switch (f.type) {
      case "flash": {
        const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size)
        gr.addColorStop(0, `rgba(255,255,235,${1 - k})`)
        gr.addColorStop(0.4, `rgba(255,220,120,${0.8 * (1 - k)})`)
        gr.addColorStop(1, "rgba(255,160,60,0)")
        ctx.fillStyle = gr
        ctx.fillRect(f.x - f.size, f.y - f.size, f.size * 2, f.size * 2)
        break
      }
      case "fire":
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size * (0.6 + k * 0.6) * (1 - k * 0.5), 0, TAU)
        ctx.fillStyle = k < 0.3 ? `rgba(255,${230 - k * 300},120,${1 - k})` : `rgba(255,${140 - k * 100},40,${1 - k})`
        ctx.fill()
        break
      case "smoke":
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size * (0.6 + k), 0, TAU)
        ctx.fillStyle = night ? `rgba(70,70,80,${0.35 * (1 - k)})` : `rgba(90,90,95,${0.35 * (1 - k)})`
        ctx.fill()
        break
      case "ring":
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size * (0.3 + k * 0.8), 0, TAU)
        ctx.strokeStyle = `rgba(255,240,200,${0.7 * (1 - k)})`
        ctx.lineWidth = 6 * (1 - k)
        ctx.stroke()
        break
      case "debris":
        ctx.fillStyle = f.color
        ctx.globalAlpha = Math.min(1, (1 - k) * 2)
        ctx.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size)
        ctx.globalAlpha = 1
        break
      case "drop":
        ctx.fillStyle = f.color
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.size, 0, TAU)
        ctx.fill()
        break
      case "spark":
        line(ctx, f.x, f.y, f.x - f.vx * 0.03, f.y - f.vy * 0.03, `rgba(255,220,120,${1 - k})`, 2)
        break
      case "tracer":
        line(ctx, f.x, f.y, f.x2, f.y2, `rgba(255,240,180,${1 - k})`, 2.5)
        break
      case "star": {
        const r = 3 * (1 - k)
        ctx.fillStyle = `rgba(230,200,255,${1 - k})`
        ctx.beginPath()
        ctx.moveTo(f.x, f.y - r * 2); ctx.lineTo(f.x + r * 0.6, f.y); ctx.lineTo(f.x, f.y + r * 2); ctx.lineTo(f.x - r * 0.6, f.y); ctx.closePath()
        ctx.moveTo(f.x - r * 2, f.y); ctx.lineTo(f.x, f.y + r * 0.6); ctx.lineTo(f.x + r * 2, f.y); ctx.lineTo(f.x, f.y - r * 0.6); ctx.closePath()
        ctx.fill()
        break
      }
      default:
        break
    }
  }
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

/** An ice block round a frozen mole; little flames over a burning one. bodyY: the body's centre. */
export function drawStatus(ctx, m, bodyY, night, t) {
  if (m.frozen) {
    ctx.beginPath()
    ctx.roundRect(m.x - 20, m.y - 47, 40, 49, 7)
    ctx.fillStyle = night ? "rgba(120,190,255,0.28)" : "rgba(190,235,255,0.55)"
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = night ? "rgba(160,215,255,0.9)" : "rgba(255,255,255,0.95)"
    ctx.stroke()
    // A glint.
    ctx.strokeStyle = "rgba(255,255,255,0.8)"
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(m.x - 13, m.y - 40)
    ctx.lineTo(m.x - 5, m.y - 40)
    ctx.moveTo(m.x - 14, m.y - 34)
    ctx.lineTo(m.x - 14, m.y - 22)
    ctx.stroke()
  }
  if (m.burn > 0) {
    const base = bodyY - 14
    for (let i = 0; i < 3; i++) {
      const x = m.x + (i - 1) * 7
      const h = 10 + Math.sin(t * 14 + i * 2 + m.id) * 3 + (i === 1 ? 5 : 0)
      ctx.beginPath()
      ctx.moveTo(x - 5, base)
      ctx.quadraticCurveTo(x - 5, base - h * 0.6, x, base - h)
      ctx.quadraticCurveTo(x + 5, base - h * 0.6, x + 5, base)
      ctx.closePath()
      ctx.fillStyle = i === 1 ? "#ffd84a" : "#ff7a22"
      ctx.fill()
    }
  }
}

const hash01 = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Blowing sand during a sandstorm, over a map w by h. */
export function drawStorm(ctx, w, h, wind, night, t) {
  ctx.fillStyle = night ? "rgba(90,70,40,0.18)" : "rgba(230,190,120,0.22)"
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = night ? "rgba(200,170,120,0.35)" : "rgba(255,235,190,0.6)"
  ctx.lineWidth = 1.5
  const dir = wind < 0 ? -1 : 1
  ctx.beginPath()
  for (let i = 0; i < w / 12; i++) {
    const x = (((hash01(i, 1) * w + dir * t * 520 * (0.6 + hash01(i, 2))) % w) + w) % w
    const y = hash01(i, 3) * h
    ctx.moveTo(x, y)
    ctx.lineTo(x - dir * 26, y + 2)
  }
  ctx.stroke()
}
