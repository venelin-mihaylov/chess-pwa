// Moles characters and objects, drawn with canvas paths in world units (feet at 0,0).

const TAU = Math.PI * 2

function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU)
}

export function moleLook(night) {
  return night
    ? {fur: "#54463e", furLight: "#7c685b", furDark: "#2a211c", skin: "#b46a7a", nose: "#e05a80", tooth: "#e8e4d8", outline: "#000", eye: "#000", rim: "rgba(210,225,255,0.8)"}
    : {fur: "#6e5d55", furLight: "#a08b7f", furDark: "#43362f", skin: "#f2a6b6", nose: "#ff6f91", tooth: "#ffffff", outline: "#2a1d18", eye: "#1a1210", rim: null}
}

/**
 * m: {face, hp, talk, hurtT, blinkT, walkT, squash, aim (angle|null), weapon}
 * team: {fill, edge}
 */
export function drawMole(ctx, m, team, L, t) {
  const f = m.face
  ctx.save()
  ctx.translate(m.x, m.y)
  const breathe = 1 + Math.sin(t * 2.2 + m.id) * 0.015
  const sq = m.squash || 0
  const step = m.walkT ? Math.sin(m.walkT * 14) : 0
  ctx.rotate(step * 0.06)
  ctx.scale(f * (1 + sq * 0.25), breathe * (1 - sq * 0.25))
  ctx.lineWidth = 2
  ctx.strokeStyle = L.outline
  ctx.lineJoin = "round"

  // Feet.
  for (const [dx, k] of [[-6, step], [6, -step]]) {
    ell(ctx, dx + k * 3, -2.5 - Math.max(0, k) * 2, 6.5, 3.6)
    ctx.fillStyle = L.skin
    ctx.fill()
    ctx.stroke()
  }
  // Body.
  ell(ctx, 0, -19, 15, 18)
  const g = ctx.createRadialGradient(-6, -29, 2, 0, -19, 22)
  g.addColorStop(0, L.furLight)
  g.addColorStop(0.55, L.fur)
  g.addColorStop(1, L.furDark)
  ctx.fillStyle = g
  ctx.fill()
  ctx.stroke()
  if (L.rim) {
    ctx.beginPath()
    ctx.ellipse(0, -19, 14, 17, 0, Math.PI * 1.1, Math.PI * 1.75)
    ctx.strokeStyle = L.rim
    ctx.stroke()
    ctx.strokeStyle = L.outline
  }
  // Belly.
  ell(ctx, 3, -13, 8.5, 9.5)
  ctx.fillStyle = L.furLight
  ctx.globalAlpha = 0.55
  ctx.fill()
  ctx.globalAlpha = 1

  // Weapon in paws (behind the snout).
  const aiming = m.aim != null
  if (aiming && m.weapon) {
    const local = Math.atan2(Math.sin(m.aim), Math.cos(m.aim) * f)
    drawHeld(ctx, m.weapon, local, L, t)
  } else {
    ell(ctx, 10, -12, 4.2, 3.6)
    ctx.fillStyle = L.skin
    ctx.fill()
    ctx.stroke()
  }

  // Snout, nose, teeth, whiskers.
  ell(ctx, 12, -25, 9.5, 6.8)
  ctx.fillStyle = L.furLight
  ctx.fill()
  ctx.stroke()
  const talking = m.talk && m.talk.until > t
  const mouth = talking ? Math.abs(Math.sin(t * 22)) : 0
  if (mouth > 0.2) {
    ell(ctx, 12.5, -18.5, 3.4, 2.6 * mouth)
    ctx.fillStyle = "#3a0f18"
    ctx.fill()
  }
  ctx.fillStyle = L.tooth
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.rect(10.2, -20.5, 3, 4.6)
  ctx.rect(13.4, -20.5, 3, 4.6)
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 2
  ell(ctx, 20.5, -26.5, 4.8, 4.2)
  ctx.fillStyle = L.nose
  ctx.fill()
  ctx.stroke()
  ell(ctx, 19.2, -28, 1.4, 1.1)
  ctx.fillStyle = "rgba(255,255,255,0.8)"
  ctx.fill()
  ctx.strokeStyle = L.outline
  ctx.globalAlpha = 0.6
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(15, -24); ctx.lineTo(25, -21.5)
  ctx.moveTo(15, -23); ctx.lineTo(24, -19)
  ctx.moveTo(15, -25.5); ctx.lineTo(25, -25)
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.lineWidth = 2

  // Eyes and brows.
  const hurt = m.hurtT && m.hurtT > t
  const blink = !hurt && (t % (3 + (m.id % 3))) < 0.12
  ctx.strokeStyle = L.eye
  ctx.fillStyle = L.eye
  for (const [ex, ey, r] of [[4, -31, 2.6], [10.5, -32, 2.2]]) {
    if (hurt) {
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ex - 2.4, ey - 2.4); ctx.lineTo(ex + 2.4, ey + 2.4)
      ctx.moveTo(ex + 2.4, ey - 2.4); ctx.lineTo(ex - 2.4, ey + 2.4)
      ctx.stroke()
    } else if (blink) {
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ex - r, ey); ctx.lineTo(ex + r, ey)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(ex, ey, r, 0, TAU)
      ctx.fill()
      ctx.fillStyle = "#fff"
      ctx.beginPath()
      ctx.arc(ex + 0.8, ey - 0.9, r * 0.38, 0, TAU)
      ctx.fill()
      ctx.fillStyle = L.eye
    }
  }
  if (aiming && !hurt) {
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(1, -36.5); ctx.lineTo(7, -34.5)
    ctx.moveTo(8.5, -36); ctx.lineTo(13.5, -35)
    ctx.stroke()
  }
  if (m.hp < 30 && m.hp > 0) {
    // Nervous sweat drop.
    const k = (t * 1.3 + m.id) % 1
    ctx.fillStyle = "rgba(140,200,255,0.9)"
    ctx.beginPath()
    ctx.moveTo(-9, -33 + k * 8)
    ctx.quadraticCurveTo(-12, -28 + k * 8, -9, -27 + k * 8)
    ctx.quadraticCurveTo(-6, -28 + k * 8, -9, -33 + k * 8)
    ctx.fill()
  }

  // Helmet in team colour.
  ctx.strokeStyle = L.outline
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(-1, -33, 14.5, Math.PI + 0.12, TAU - 0.12)
  ctx.closePath()
  ctx.fillStyle = team.fill
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-17, -36, 33, 5, 2.5)
  ctx.fillStyle = team.edge
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-1, -33, 10, Math.PI * 1.2, Math.PI * 1.45)
  ctx.strokeStyle = "rgba(255,255,255,0.65)"
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.restore()
}

/** The weapon held in the paws, rotated to the aim (local frame, facing right). */
function drawHeld(ctx, id, a, L, t) {
  ctx.save()
  ctx.translate(3, -18)
  ctx.rotate(a)
  ctx.lineWidth = 1.8
  ctx.strokeStyle = L.outline
  switch (id) {
    case "rocket":
      ctx.fillStyle = "#6d7a3e"
      ctx.beginPath(); ctx.roundRect(-10, -4.5, 34, 9, 3); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#3d4422"
      ctx.fillRect(16, -4.5, 3, 9)
      ctx.fillStyle = "#e2543f"
      ctx.beginPath(); ctx.arc(24, 0, 3.2, 0, TAU); ctx.fill()
      break
    case "shotgun":
      ctx.fillStyle = "#8a5a36"
      ctx.beginPath(); ctx.roundRect(-8, -3, 14, 7, 2); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#555a62"
      ctx.beginPath(); ctx.roundRect(4, -2.5, 26, 4, 1.5); ctx.fill(); ctx.stroke()
      break
    case "bat":
      ctx.fillStyle = "#c8945a"
      ctx.beginPath()
      ctx.moveTo(-2, -2); ctx.lineTo(26, -5); ctx.arc(26, 0, 5, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-2, 2); ctx.closePath()
      ctx.fill(); ctx.stroke()
      break
    case "grenade": case "cluster": case "mine": case "charge": case "hedgehog": {
      const c = {grenade: "#4f8a3c", cluster: "#7b7f8a", mine: "#555a62", charge: "#d9473f", hedgehog: "#8a6038"}[id]
      ctx.fillStyle = c
      ctx.beginPath(); ctx.arc(13, 0, 5.5, 0, TAU); ctx.fill(); ctx.stroke()
      break
    }
    case "airstrike":
      ctx.fillStyle = "#3d4048"
      ctx.beginPath(); ctx.roundRect(6, -5, 9, 12, 2); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(13, -5); ctx.lineTo(16, -14); ctx.stroke()
      ctx.fillStyle = (t * 4) % 1 < 0.5 ? "#ff453a" : "#661a17"
      ctx.beginPath(); ctx.arc(16, -14, 1.8, 0, TAU); ctx.fill()
      break
    case "teleport":
      ctx.strokeStyle = "#b07bff"
      ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(20, 0); ctx.stroke()
      ctx.fillStyle = `rgba(220,190,255,${0.6 + 0.4 * Math.sin(t * 10)})`
      ctx.beginPath(); ctx.arc(21, 0, 4, 0, TAU); ctx.fill()
      break
    case "burrow":
      ctx.fillStyle = "#8a5a36"
      ctx.fillRect(0, -1.5, 18, 3)
      ctx.fillStyle = "#9aa1ab"
      ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(28, -4); ctx.lineTo(28, 4); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill(); ctx.stroke()
      break
    default:
      break
  }
  // Paw on the grip.
  ell(ctx, 8, 2, 4, 3.4)
  ctx.fillStyle = L.skin
  ctx.fill()
  ctx.strokeStyle = L.outline
  ctx.stroke()
  ctx.restore()
}

/** A little cross on a mound with the mole's helmet hung on it. */
export function drawGrave(ctx, g, team, night) {
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.lineWidth = 2
  ctx.strokeStyle = night ? "#000" : "#2a1d18"
  ell(ctx, 0, 0, 14, 5)
  ctx.fillStyle = night ? "#2a2018" : "#7a5236"
  ctx.fill()
  ctx.fillStyle = night ? "#4a3a2c" : "#a07a52"
  ctx.beginPath()
  ctx.rect(-2.5, -30, 5, 30)
  ctx.rect(-10, -24, 20, 5)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, -29, 8, Math.PI + 0.2, TAU - 0.2)
  ctx.closePath()
  ctx.fillStyle = team.fill
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawCrate(ctx, c, night, t) {
  ctx.save()
  ctx.translate(c.x, c.y)
  const sway = c.chute ? Math.sin(t * 2 + c.x) * 0.12 : 0
  ctx.rotate(sway)
  if (c.chute) {
    ctx.strokeStyle = night ? "#777" : "#555"
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const dx of [-13, -5, 5, 13]) { ctx.moveTo(dx * 0.6, -24); ctx.lineTo(dx * 2.4, -62) }
    ctx.stroke()
    const segs = 6
    for (let i = 0; i < segs; i++) {
      ctx.beginPath()
      ctx.moveTo(0, -60)
      ctx.arc(0, -60, 36, Math.PI + (i / segs) * Math.PI, Math.PI + ((i + 1) / segs) * Math.PI)
      ctx.closePath()
      ctx.fillStyle = i % 2 ? (night ? "#5a1a22" : "#ff6b6b") : (night ? "#3a3a44" : "#ffffff")
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(0, -60, 36, Math.PI, TAU)
    ctx.strokeStyle = night ? "#888" : "#2a1d18"
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.lineWidth = 2
  ctx.strokeStyle = night ? "#000" : "#2a1d18"
  ctx.beginPath()
  ctx.roundRect(-14, -26, 28, 26, 3)
  if (c.kind === "health") {
    ctx.fillStyle = night ? "#cfcfd6" : "#f4f4f4"
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = "#e5363a"
    ctx.fillRect(-3.5, -21, 7, 16)
    ctx.fillRect(-8, -16.5, 16, 7)
  } else {
    ctx.fillStyle = night ? "#6a4a2a" : "#b07a42"
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = night ? "#2a1a0c" : "#6d4524"
    ctx.beginPath()
    ctx.moveTo(-14, -17); ctx.lineTo(14, -17)
    ctx.moveTo(-14, -9); ctx.lineTo(14, -9)
    ctx.moveTo(-12, -24); ctx.lineTo(12, -2)
    ctx.stroke()
    ctx.fillStyle = "#ffd84a"
    ctx.font = "800 15px system-ui, sans-serif"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.strokeStyle = "#2a1d18"
    ctx.lineWidth = 3
    ctx.strokeText("?", 0, -12)
    ctx.fillText("?", 0, -12)
  }
  ctx.restore()
}

export function drawMine(ctx, mn, night, t) {
  ctx.save()
  ctx.translate(mn.x, mn.y)
  ctx.lineWidth = 2
  ctx.strokeStyle = night ? "#888" : "#1b1d21"
  ctx.beginPath()
  ctx.arc(0, 0, 10, Math.PI, TAU)
  ctx.closePath()
  ctx.fillStyle = night ? "#1c1e22" : "#555a62"
  ctx.fill()
  ctx.stroke()
  const armed = mn.armAt <= t
  const fast = mn.trigger != null
  const on = fast ? (t * 10) % 1 < 0.5 : (t * 1.5) % 1 < 0.2
  ctx.fillStyle = !armed ? "#3ddc84" : on ? "#ff453a" : "#5a1a17"
  ctx.beginPath()
  ctx.arc(0, -5, 2.6, 0, TAU)
  ctx.fill()
  if (armed && on) {
    const g = ctx.createRadialGradient(0, -5, 0, 0, -5, 14)
    g.addColorStop(0, "rgba(255,69,58,0.5)")
    g.addColorStop(1, "rgba(255,69,58,0)")
    ctx.fillStyle = g
    ctx.fillRect(-14, -19, 28, 28)
  }
  ctx.restore()
}

/** Projectiles and the walking hedgehog. */
export function drawShot(ctx, s, night, t, fontPx) {
  ctx.save()
  ctx.translate(s.x, s.y)
  ctx.lineWidth = 1.8
  ctx.strokeStyle = night ? "#aaa" : "#1b1d21"
  switch (s.kind) {
    case "rocket":
    case "missile": {
      ctx.rotate(Math.atan2(s.vy, s.vx))
      const fl = 6 + Math.random() * 6
      ctx.fillStyle = "#ffb02e"
      ctx.beginPath(); ctx.moveTo(-10, -3); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 3); ctx.fill()
      ctx.fillStyle = s.kind === "missile" ? "#8a96a8" : "#6d7a3e"
      ctx.beginPath(); ctx.roundRect(-10, -4, 18, 8, 3); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#e2543f"
      ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(14, 0); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#3d4422"
      ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-14, -8); ctx.lineTo(-6, -4); ctx.moveTo(-10, 4); ctx.lineTo(-14, 8); ctx.lineTo(-6, 4); ctx.fill()
      break
    }
    case "grenade":
    case "cluster": {
      ctx.rotate(s.spin || 0)
      ctx.fillStyle = s.kind === "grenade" ? "#4f8a3c" : "#7b7f8a"
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#999"
      ctx.fillRect(-2, -10, 4, 4)
      ctx.rotate(-(s.spin || 0))
      if (s.fuse != null) label(ctx, String(Math.max(1, Math.ceil(s.fuse))), 0, -14, fontPx, night)
      break
    }
    case "lavabomb": {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 13)
      g.addColorStop(0, "#fff2b0")
      g.addColorStop(0.45, "#ff9a2e")
      g.addColorStop(1, "rgba(220,60,10,0)")
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill()
      ctx.fillStyle = "#3a1a10"
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill()
      ctx.fillStyle = "#ff7a22"
      ctx.beginPath(); ctx.arc(-1.5, -1.5, 2.6, 0, TAU); ctx.fill()
      break
    }
    case "bomblet":
      ctx.fillStyle = "#3d4048"
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill(); ctx.stroke()
      break
    case "charge": {
      ctx.fillStyle = "#d9473f"
      for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.roundRect(dx - 3, -16, 6, 16, 2); ctx.fill(); ctx.stroke() }
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(2, -24, 8, -26); ctx.stroke()
      const sp = 3 + Math.random() * 3
      ctx.fillStyle = "#ffd84a"
      ctx.beginPath(); ctx.arc(8, -26, sp, 0, TAU); ctx.fill()
      if (s.fuse != null) label(ctx, String(Math.max(1, Math.ceil(s.fuse))), 0, -34, fontPx, night)
      break
    }
    case "hedgehog": {
      ctx.scale(s.dir, 1)
      const leg = Math.sin(t * 20)
      ctx.strokeStyle = night ? "#000" : "#2a1d18"
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-6 + leg * 2, 0); ctx.moveTo(5, -3); ctx.lineTo(5 - leg * 2, 0); ctx.stroke()
      // Spines.
      ctx.fillStyle = night ? "#3a2614" : "#6b4423"
      ctx.beginPath()
      ctx.moveTo(-14, -4)
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI * 0.85
        ctx.lineTo(Math.cos(a) * 17 - 1, -4 + Math.sin(a) * 15)
        ctx.lineTo(Math.cos(a + 0.18) * 11 - 1, -4 + Math.sin(a + 0.18) * 10)
      }
      ctx.lineTo(10, -4)
      ctx.closePath()
      ctx.fill(); ctx.stroke()
      ctx.fillStyle = night ? "#8a6a52" : "#e8c9a0"
      ell(ctx, 10, -7, 7, 5.5); ctx.fill(); ctx.stroke()
      ctx.fillStyle = "#1a1210"
      ctx.beginPath(); ctx.arc(11, -9, 1.5, 0, TAU); ctx.fill()
      ctx.fillStyle = "#ff6f91"
      ctx.beginPath(); ctx.arc(17, -7, 2.2, 0, TAU); ctx.fill()
      ctx.scale(s.dir, 1)
      if (s.fuse != null) label(ctx, String(Math.max(1, Math.ceil(s.fuse))), 0, -26, fontPx, night)
      break
    }
    default:
      break
  }
  ctx.restore()
}

function label(ctx, text, x, y, px, night) {
  ctx.font = `800 ${px}px system-ui, sans-serif`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.lineWidth = px * 0.28
  ctx.strokeStyle = night ? "#000" : "rgba(255,255,255,0.95)"
  ctx.strokeText(text, x, y)
  ctx.fillStyle = night ? "#fff" : "#1b1d21"
  ctx.fillText(text, x, y)
}

/** Speech bubble above a point. px: one CSS pixel in world units. */
export function drawBubble(ctx, x, y, text, px, night, alpha = 1) {
  const fs = 13 * px
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `700 ${fs}px system-ui, sans-serif`
  const w = ctx.measureText(text).width + 14 * px
  const h = fs + 10 * px
  const bx = x - w / 2
  const by = y - h - 9 * px
  ctx.beginPath()
  ctx.roundRect(bx, by, w, h, 8 * px)
  ctx.moveTo(x - 5 * px, by + h)
  ctx.lineTo(x, by + h + 8 * px)
  ctx.lineTo(x + 5 * px, by + h)
  ctx.fillStyle = night ? "#101216" : "#ffffff"
  ctx.fill()
  ctx.lineWidth = 1.6 * px
  ctx.strokeStyle = night ? "#8a90a0" : "#2a1d18"
  ctx.stroke()
  ctx.fillStyle = night ? "#f2f2f2" : "#1b1d21"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(text, x, by + h / 2 + 0.5 * px)
  ctx.restore()
}

export {label as drawLabel}
