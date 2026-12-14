// Moles: what is drawn over the map. Team colours, name tags, floating numbers,
// the aim, and the screen-space panel with teams, timer and wind.
import {drawLabel} from "./sprites.js"

const TAU = Math.PI * 2

/* ---------- Team colours from the page theme ---------- */

const probe = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d")
function rgb(c) {
  probe.fillStyle = "#000"
  probe.fillStyle = c
  return probe.fillStyle
}
const parse = c => (c.startsWith("#") ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number))
const lum = c => {
  const [r, g, b] = parse(c)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/** The page background and each team's {fill, edge}, from the theme's disc colours. */
export function themeColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = n => cs.getPropertyValue(n).trim()
  const team = (fill, edge, df, de) => {
    fill = rgb(fill || df)
    edge = rgb(edge || de)
    // Midnight draws discs as outlines on black: use the bright outline colour instead.
    if (lum(fill) < 0.12) fill = edge
    if (lum(edge) > 0.5 && fill === edge) edge = `rgb(${parse(fill).map(c => Math.round(c * 0.55)).join(",")})`
    return {fill, edge}
  }
  return {
    pageBg: v("--bg") || "#1d2b28",
    teams: {a: team(v("--c4-r"), v("--c4-r-edge"), "#d94a3f", "#8a1f18"), b: team(v("--c4-y"), v("--c4-y-edge"), "#f2c230", "#8a6a10")},
  }
}

/* ---------- In the world (px: one CSS pixel in world units) ---------- */

/** Name and health over a mole; a bobbing pointer over the one whose turn it is. */
export function drawTag(ctx, m, tc, px, night, pointer, t) {
  const top = Math.max(m.y - 50, 30 * px)
  const ink = night ? tc.fill : tc.edge
  ctx.font = `700 ${11 * px}px system-ui, sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  ctx.lineWidth = 3 * px
  ctx.strokeStyle = night ? "#000" : "rgba(255,255,255,0.9)"
  ctx.strokeText(m.name, m.x, top - 15 * px)
  ctx.fillStyle = ink
  ctx.fillText(m.name, m.x, top - 15 * px)
  ctx.font = `800 ${12.5 * px}px system-ui, sans-serif`
  const hp = String(Math.max(0, Math.round(m.hp)))
  const bw = ctx.measureText(hp).width + 8 * px
  ctx.beginPath()
  ctx.roundRect(m.x - bw / 2, top - 14 * px, bw, 14 * px, 4 * px)
  ctx.fillStyle = night ? "#000" : "rgba(255,255,255,0.92)"
  ctx.fill()
  ctx.lineWidth = 1.5 * px
  ctx.strokeStyle = tc.fill
  ctx.stroke()
  ctx.fillStyle = ink
  ctx.textBaseline = "middle"
  ctx.fillText(hp, m.x, top - 6.6 * px)
  if (!pointer) return
  const bob = Math.sin(t * 5) * 4 * px
  ctx.beginPath()
  ctx.moveTo(m.x - 8 * px, top - 40 * px + bob)
  ctx.lineTo(m.x + 8 * px, top - 40 * px + bob)
  ctx.lineTo(m.x, top - 30 * px + bob)
  ctx.closePath()
  ctx.fillStyle = tc.fill
  ctx.fill()
  ctx.lineWidth = 1.5 * px
  ctx.strokeStyle = night ? "#fff" : tc.edge
  ctx.stroke()
}

/** Floating text (damage, names, banners); k runs 0 to 1 over its life. */
export function drawFloat(ctx, f, k, px, night) {
  ctx.globalAlpha = Math.max(0, 1 - k * k)
  ctx.font = `800 ${(f.big ? 24 : 15) * px}px system-ui, sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.lineWidth = 3.5 * px
  ctx.strokeStyle = night ? "#000" : "rgba(0,0,0,0.75)"
  ctx.strokeText(f.text, f.x, f.y - k * 40)
  ctx.fillStyle = f.color
  ctx.fillText(f.text, f.x, f.y - k * 40)
  ctx.globalAlpha = 1
}

function crosshair(ctx, x, y, r, color, px, night) {
  ctx.strokeStyle = night ? "#000" : "#fff"
  for (const lw of [4.5 * px, 2.2 * px]) {
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.moveTo(x - r * 1.6, y); ctx.lineTo(x - r * 0.5, y)
    ctx.moveTo(x + r * 0.5, y); ctx.lineTo(x + r * 1.6, y)
    ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x, y - r * 0.5)
    ctx.moveTo(x, y + r * 0.5); ctx.lineTo(x, y + r * 1.6)
    ctx.stroke()
    ctx.strokeStyle = color
  }
}

function dashed(ctx, x1, y1, x2, y2, color, width, dash) {
  ctx.setLineDash(dash)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.setLineDash([])
}

/**
 * The aim for weapon w from body centre c: a crosshair on the tapped spot, a dashed line
 * for direction-only weapons, or a power trail. a: {nx, ny, power} or null; pt: the finger.
 */
export function drawAim(ctx, c, a, w, pt, color, px, night) {
  if (w.aim === "target") {
    if (!pt) return
    crosshair(ctx, pt.x, pt.y, 14 * px, color, px, night)
    if (w.id === "airstrike") dashed(ctx, pt.x, 0, pt.x, pt.y, color, 2 * px, [6 * px, 6 * px])
    return
  }
  if (!a || (w.aim !== "power" && w.aim !== "dir")) return
  crosshair(ctx, c.x + a.nx * 70, c.y + a.ny * 70, 10 * px, color, px, night)
  if (w.aim === "dir") {
    const reach = w.id === "bat" ? 50 : 200
    dashed(ctx, c.x + a.nx * 24, c.y + a.ny * 24, c.x + a.nx * reach, c.y + a.ny * reach, night ? "rgba(255,80,80,0.8)" : "rgba(220,30,30,0.75)", 1.5 * px, [5 * px, 7 * px])
    return
  }
  const n = Math.round(4 + a.power * 14)
  for (let i = 0; i < n; i++) {
    const k = i / 18
    const d = 26 + i * 7.5
    ctx.beginPath()
    ctx.arc(c.x + a.nx * d, c.y + a.ny * d, (2 + k * 5) * Math.min(1.4, px * 1.2), 0, TAU)
    ctx.fillStyle = `rgb(255,${Math.round(220 - k * 190)},${Math.round(60 - k * 40)})`
    ctx.fill()
  }
  drawLabel(ctx, `${Math.round(a.power * 100)}%`, c.x - a.nx * 30, c.y - a.ny * 30 - 14 * px, 12 * px, night)
}

/* ---------- On the screen (u: one CSS pixel in canvas pixels) ---------- */

/**
 * The top panel. hud: {teams: [{name, alive, of, health, color, playing}] (left, right),
 * over, clock: {secs, color, ink} or null, wind, banner}.
 */
export function drawHud(ctx, cw, u, night, hud, t) {
  const pad = 8 * u
  const boxBg = night ? "rgba(0,0,0,0.72)" : "rgba(255,255,255,0.8)"
  const ink = night ? "#eaeaea" : "#1d1f1e"
  hud.teams.forEach((tm, i) => {
    const bw = 130 * u
    const bh = 34 * u
    const x = i === 0 ? pad : cw - pad - bw
    const y = pad
    ctx.beginPath()
    ctx.roundRect(x, y, bw, bh, 9 * u)
    ctx.fillStyle = boxBg
    ctx.fill()
    ctx.lineWidth = (tm.playing ? 2.5 : 1) * u
    ctx.strokeStyle = tm.playing ? tm.color : night ? "#333" : "rgba(0,0,0,0.15)"
    ctx.stroke()
    ctx.font = `600 ${13 * u}px Fraunces, Georgia, serif`
    ctx.textAlign = "left"
    ctx.textBaseline = "top"
    ctx.fillStyle = ink
    ctx.fillText(tm.name, x + 9 * u, y + 5 * u, bw - 50 * u)
    ctx.textAlign = "right"
    ctx.font = `700 ${12 * u}px system-ui, sans-serif`
    ctx.fillText(`${tm.alive}/${tm.of}`, x + bw - 9 * u, y + 6 * u)
    const barW = bw - 18 * u
    bar(ctx, x + 9 * u, y + 23 * u, barW, 6 * u, night ? "#222" : "rgba(0,0,0,0.12)")
    bar(ctx, x + 9 * u, y + 23 * u, Math.max(0, Math.min(1, tm.health)) * barW, 6 * u, tm.color)
  })
  if (hud.over) return
  // Timer and wind in the middle.
  const cx = cw / 2
  const r = 17 * u
  const y0 = pad + r
  ctx.beginPath()
  ctx.arc(cx, y0, r, 0, TAU)
  ctx.fillStyle = boxBg
  ctx.fill()
  ctx.lineWidth = 2.5 * u
  ctx.strokeStyle = hud.clock.color
  ctx.stroke()
  ctx.font = `800 ${15 * u}px system-ui, sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = hud.clock.ink || ink
  ctx.fillText(hud.clock.secs == null ? "·" : String(Math.max(0, Math.ceil(hud.clock.secs))), cx, y0 + 0.5 * u)
  drawWind(ctx, cx, y0 + r + 10 * u, u, hud.wind, boxBg, night, t)
  if (hud.banner) {
    ctx.font = `700 ${11 * u}px system-ui, sans-serif`
    ctx.fillStyle = "#4fb3ff"
    ctx.fillText(hud.banner, cx, y0 + r + 30 * u)
  }
}

function bar(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, h / 2)
  ctx.fill()
}

/** The wind gauge: a bar from the middle, with chevrons moving the way it blows. */
function drawWind(ctx, cx, wy, u, wind, boxBg, night, t) {
  const ww = 110 * u
  bar(ctx, cx - ww / 2, wy, ww, 9 * u, boxBg)
  const wl = (Math.abs(wind) * ww) / 2
  if (wl > 1) {
    const dir = Math.sign(wind)
    const gr = ctx.createLinearGradient(cx, 0, cx + dir * ww / 2, 0)
    gr.addColorStop(0, "rgba(80,170,255,0.5)")
    gr.addColorStop(1, "rgba(80,170,255,1)")
    ctx.fillStyle = gr
    ctx.fillRect(dir > 0 ? cx : cx - wl, wy + 1.5 * u, wl, 6 * u)
    ctx.strokeStyle = night ? "#cfe6ff" : "#fff"
    ctx.lineWidth = 1.5 * u
    const shift = ((t * 30 * u) % (10 * u)) * dir
    for (let k = 0; k < wl - 6 * u; k += 10 * u) {
      const x = cx + dir * (k + 4 * u) + shift
      if (Math.abs(x - cx) > wl) continue
      ctx.beginPath()
      ctx.moveTo(x - dir * 2.5 * u, wy + 2 * u)
      ctx.lineTo(x + dir * 1.5 * u, wy + 4.5 * u)
      ctx.lineTo(x - dir * 2.5 * u, wy + 7 * u)
      ctx.stroke()
    }
  }
  ctx.fillStyle = night ? "#555" : "rgba(0,0,0,0.25)"
  ctx.fillRect(cx - 0.75 * u, wy, 1.5 * u, 9 * u)
}
