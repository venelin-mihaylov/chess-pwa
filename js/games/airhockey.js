// Air hockey for two on one screen. Each player drags the mallet on their own half;
// first to 7 goals wins. Physics runs in table units: the table is 1 wide and L long.
import {$, load, store, toast} from "../common.js"
import {prefs, savePrefs, applyTheme, setupThemePicker, onThemeChange} from "../theme.js"
import {play, unlockAudio, setSoundEnabled} from "../sounds.js"

export const MALLET = 0.085
export const PUCK = 0.05
export const GOAL = 0.36          // goal mouth width
const RESTITUTION_WALL = 0.9
const RESTITUTION_HIT = 0.92
const MAX_PUCK = 5.2               // table widths per second
const MAX_MALLET = 9
const FRICTION = 0.28              // per second, exponential
const SUBSTEP = 1 / 600
const TARGET = 7
const SIDES = ["b", "t"]          // bottom (Player 1) and top (Player 2)
const KEY = {current: "airhockey.current", match: "airhockey.match"}

/* ---------- Physics (pure, also used by the tests) ---------- */

export function newWorld(L) {
  return {
    L,
    puck: {x: 0.5, y: L / 2, vx: 0, vy: 0},
    mallets: {
      b: {x: 0.5, y: L * 0.84, vx: 0, vy: 0},
      t: {x: 0.5, y: L * 0.16, vx: 0, vy: 0},
    },
  }
}

/** Keep a mallet on its own half and inside the walls. Its centre may reach the centre line. */
export function clampMallet(side, p, L) {
  const x = Math.min(1 - MALLET, Math.max(MALLET, p.x))
  const y = side === "b"
    ? Math.min(L - MALLET, Math.max(L / 2, p.y))
    : Math.max(MALLET, Math.min(L / 2, p.y))
  return {x, y}
}

/** Put the puck at rest in the middle of `side`'s half (that player serves). */
export function servePuck(w, side) {
  w.puck = {x: 0.5, y: side === "b" ? w.L * 0.68 : w.L * 0.32, vx: 0, vy: 0}
}

/**
 * Advance the world by dt seconds. `targets` holds where each mallet should be by the end
 * of the step. Returns events: {type: "hit" | "wall", k} and {type: "goal", scorer}.
 */
export function step(w, dt, targets) {
  const events = []
  const n = Math.max(1, Math.ceil(dt / SUBSTEP))
  const h = dt / n
  const from = {}
  const to = {}
  for (const s of SIDES) {
    const m = w.mallets[s]
    from[s] = {x: m.x, y: m.y}
    to[s] = clampMallet(s, targets && targets[s] ? targets[s] : m, w.L)
    let vx = (to[s].x - m.x) / dt
    let vy = (to[s].y - m.y) / dt
    const sp = Math.hypot(vx, vy)
    if (sp > MAX_MALLET) {
      vx *= MAX_MALLET / sp
      vy *= MAX_MALLET / sp
    }
    m.vx = vx
    m.vy = vy
  }
  const p = w.puck
  let wallHit = 0
  let hit = 0
  for (let i = 1; i <= n; i++) {
    for (const s of SIDES) {
      const m = w.mallets[s]
      m.x = from[s].x + (to[s].x - from[s].x) * (i / n)
      m.y = from[s].y + (to[s].y - from[s].y) * (i / n)
    }
    p.x += p.vx * h
    p.y += p.vy * h

    // Side walls.
    if (p.x < PUCK) {
      p.x = PUCK
      if (p.vx < 0) { wallHit = Math.max(wallHit, -p.vx); p.vx = -p.vx * RESTITUTION_WALL }
    } else if (p.x > 1 - PUCK) {
      p.x = 1 - PUCK
      if (p.vx > 0) { wallHit = Math.max(wallHit, p.vx); p.vx = -p.vx * RESTITUTION_WALL }
    }

    // End walls, with a goal mouth in the middle of each.
    const inMouth = Math.abs(p.x - 0.5) < GOAL / 2
    for (const [lineY, dir] of [[0, -1], [w.L, 1]]) {
      const depth = (p.y - lineY) * dir // > 0 once the puck centre is past the line
      if (!inMouth && depth > -PUCK) {
        p.y = lineY - dir * PUCK
        if (p.vy * dir > 0) { wallHit = Math.max(wallHit, Math.abs(p.vy)); p.vy = -p.vy * RESTITUTION_WALL }
      }
      // Goal posts: round corners at each end of the mouth.
      for (const px of [0.5 - GOAL / 2, 0.5 + GOAL / 2]) {
        const dx = p.x - px
        const dy = p.y - lineY
        const d = Math.hypot(dx, dy)
        if (d < PUCK && d > 1e-9) {
          const nx = dx / d
          const ny = dy / d
          p.x = px + nx * PUCK
          p.y = lineY + ny * PUCK
          const vn = p.vx * nx + p.vy * ny
          if (vn < 0) {
            wallHit = Math.max(wallHit, -vn)
            p.vx -= (1 + RESTITUTION_WALL) * vn * nx
            p.vy -= (1 + RESTITUTION_WALL) * vn * ny
          }
        }
      }
      // Inside the goal, keep it between the posts.
      if (depth > 0) {
        const half = GOAL / 2 - PUCK
        if (Math.abs(p.x - 0.5) > half) {
          p.x = 0.5 + Math.sign(p.x - 0.5) * half
          p.vx = -p.vx * 0.5
        }
      }
      if (depth > PUCK * 1.2) {
        events.push({type: "goal", scorer: dir < 0 ? "b" : "t"})
        p.vx = p.vy = 0
        return events
      }
    }

    // Mallets.
    for (const s of SIDES) {
      const m = w.mallets[s]
      const dx = p.x - m.x
      const dy = p.y - m.y
      const d = Math.hypot(dx, dy)
      const min = MALLET + PUCK
      if (d < min) {
        const nx = d > 1e-9 ? dx / d : 0
        const ny = d > 1e-9 ? dy / d : (s === "b" ? -1 : 1)
        p.x = m.x + nx * min
        p.y = m.y + ny * min
        const vn = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny
        if (vn < 0) {
          p.vx -= (1 + RESTITUTION_HIT) * vn * nx
          p.vy -= (1 + RESTITUTION_HIT) * vn * ny
          hit = Math.max(hit, -vn)
        }
      }
    }

    const decay = Math.exp(-FRICTION * h)
    p.vx *= decay
    p.vy *= decay
    const sp = Math.hypot(p.vx, p.vy)
    if (sp > MAX_PUCK) {
      p.vx *= MAX_PUCK / sp
      p.vy *= MAX_PUCK / sp
    }
  }
  for (const s of SIDES) {
    w.mallets[s].x = to[s].x
    w.mallets[s].y = to[s].y
  }
  if (hit > 0.05) events.push({type: "hit", k: Math.min(1, hit / 4)})
  if (wallHit > 0.15) events.push({type: "wall", k: Math.min(1, wallHit / 4)})
  return events
}

/* ---------- Drawing ---------- */

function themeColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = name => cs.getPropertyValue(name).trim()
  return {
    rink: v("--rink"),
    line: v("--rink-line"),
    center: v("--rink-center"),
    goal: v("--rink-goal"),
    b: v("--c4-r"), bEdge: v("--c4-r-edge"),
    t: v("--c4-y"), tEdge: v("--c4-y-edge"),
    puck: v("--puck"), puckEdge: v("--puck-edge"),
    edgeW: parseFloat(v("--disc-edge-w")) || 2.5,
    ink: v("--ink"),
    bg: v("--bg"),
  }
}

function drawRink(ctx, w, C, unit) {
  const L = w.L
  ctx.fillStyle = C.rink
  ctx.fillRect(0, 0, 1, L)
  ctx.lineWidth = 2.5 / unit
  ctx.strokeStyle = C.line
  // Centre line and circle, goal creases.
  ctx.beginPath()
  ctx.moveTo(0, L / 2)
  ctx.lineTo(1, L / 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0.5, L / 2, 0.16, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0.5, 0, GOAL / 2 + 0.06, 0, Math.PI)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0.5, L, GOAL / 2 + 0.06, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = C.center
  ctx.beginPath()
  ctx.arc(0.5, L / 2, 0.018, 0, Math.PI * 2)
  ctx.fill()
  // Border with the goal mouths cut out.
  ctx.lineWidth = 6 / unit
  ctx.strokeStyle = C.line
  ctx.strokeRect(0, 0, 1, L)
  ctx.fillStyle = C.goal
  ctx.fillRect(0.5 - GOAL / 2, -0.03, GOAL, 0.045)
  ctx.fillRect(0.5 - GOAL / 2, L - 0.015, GOAL, 0.045)
}

function drawDisc(ctx, x, y, r, fill, edge, edgeW, unit, knob) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = edgeW / unit
  ctx.strokeStyle = edge
  ctx.stroke()
  if (knob) {
    ctx.beginPath()
    ctx.arc(x, y, r * 0.48, 0, Math.PI * 2)
    ctx.lineWidth = (edgeW * 0.8) / unit
    ctx.stroke()
  }
}

/* ---------- Picker thumbnail & theme preview ---------- */

function rinkSvg(viewBox, L, pos) {
  const m = pos || {b: {x: 0.5, y: L * 0.84}, t: {x: 0.5, y: L * 0.16}, p: {x: 0.5, y: L / 2}}
  return `<svg class="mini hockey" viewBox="${viewBox}" aria-hidden="true">
    <rect width="1" height="${L}" style="fill:var(--rink)"/>
    <g style="stroke:var(--rink-line);fill:none" stroke-width="0.012">
      <path d="M0 ${L / 2}H1"/><circle cx="0.5" cy="${L / 2}" r="0.16"/>
      <path d="M${0.5 - GOAL / 2 - 0.06} 0A${GOAL / 2 + 0.06} ${GOAL / 2 + 0.06} 0 0 0 ${0.5 + GOAL / 2 + 0.06} 0"/>
      <path d="M${0.5 - GOAL / 2 - 0.06} ${L}A${GOAL / 2 + 0.06} ${GOAL / 2 + 0.06} 0 0 1 ${0.5 + GOAL / 2 + 0.06} ${L}"/>
      <rect width="1" height="${L}" stroke-width="0.025"/>
    </g>
    <rect x="${0.5 - GOAL / 2}" y="-0.02" width="${GOAL}" height="0.035" style="fill:var(--rink-goal)"/>
    <rect x="${0.5 - GOAL / 2}" y="${L - 0.015}" width="${GOAL}" height="0.035" style="fill:var(--rink-goal)"/>
    <g stroke-width="0.02">
      <circle cx="${m.t.x}" cy="${m.t.y}" r="${MALLET}" style="fill:var(--c4-y);stroke:var(--c4-y-edge)"/>
      <circle cx="${m.t.x}" cy="${m.t.y}" r="${MALLET * 0.48}" style="fill:none;stroke:var(--c4-y-edge)"/>
      <circle cx="${m.b.x}" cy="${m.b.y}" r="${MALLET}" style="fill:var(--c4-r);stroke:var(--c4-r-edge)"/>
      <circle cx="${m.b.x}" cy="${m.b.y}" r="${MALLET * 0.48}" style="fill:none;stroke:var(--c4-r-edge)"/>
      <circle cx="${m.p.x}" cy="${m.p.y}" r="${PUCK}" style="fill:var(--puck);stroke:var(--puck-edge)"/>
    </g>
  </svg>`
}

function thumbnail() {
  // Shown square in the picker: the table on its side, fitted into the tile.
  const L = 1.7
  return `<svg class="mini hockey" viewBox="-0.05 -0.05 ${L + 0.1} ${L + 0.1}" aria-hidden="true">
    <g transform="translate(0 ${(L - 1) / 2 + 1}) rotate(-90)">${rinkSvg(`0 0 1 ${L}`, L, {b: {x: 0.35, y: L * 0.8}, t: {x: 0.62, y: L * 0.2}, p: {x: 0.58, y: L * 0.62}}).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>
  </svg>`
}

function preview() {
  const L = 1.7
  return `<svg viewBox="0 0 ${L} 0.75" aria-hidden="true"><g transform="translate(0 0.875) rotate(-90)">${rinkSvg(`0 0 1 ${L}`, L, {b: {x: 0.4, y: L * 0.78}, t: {x: 0.55, y: L * 0.2}, p: {x: 0.47, y: L * 0.6}}).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`
}

function hubStatus(current, match) {
  const s = current && Array.isArray(current.score) ? current.score : [0, 0]
  if (current && current.result) return `Last game: ${match.names[current.result === "b" ? 0 : 1]} won ${Math.max(...s)}–${Math.min(...s)}`
  if (s[0] || s[1]) return `In progress, ${s[0]}–${s[1]}`
  return "Fast and loud. First to 7 goals."
}

/* ---------- The game ---------- */

function run() {
  document.title = "Air Hockey"
  const arena = $("#arena")
  const canvas = $("#rink")
  const ctx = canvas.getContext("2d")
  const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(KEY.match, {}))
  const saved = load(KEY.current, null)
  let score = saved && Array.isArray(saved.score) ? saved.score.slice(0, 2).map(n => Math.max(0, Math.min(TARGET, n | 0))) : [0, 0]
  let result = saved && saved.result ? saved.result : null // side that won
  let paused = !result && (score[0] > 0 || score[1] > 0) // coming back to a game in progress
  let pauseReason = "resume"
  let colors = themeColors()
  let world = newWorld(1.75)
  let goalUntil = 0
  let lastGoal = null
  let landscape = false
  let view = {s: 1, ox: 0, oy: 0}
  const targets = {b: null, t: null}
  const pointers = new Map() // pointerId -> side

  setSoundEnabled(prefs.sound)
  onThemeChange(() => { colors = themeColors() })
  setupThemePicker(preview)
  applyTheme()

  const sideIndex = s => (s === "b" ? 0 : 1)
  const nameOf = s => match.names[sideIndex(s)]

  function save() {
    store(KEY.current, {score, result})
  }

  /* Layout: the table's long side follows the screen's long side. */
  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const W = arena.clientWidth
    const H = arena.clientHeight
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    canvas.style.width = W + "px"
    canvas.style.height = H + "px"
    landscape = W > H
    const long = Math.max(W, H)
    const short = Math.min(W, H)
    const L = Math.min(2.1, Math.max(1.45, (long - 16) / (short - 16)))
    if (Math.abs(L - world.L) > 1e-6) {
      // Stretch positions to the new length.
      const k = L / world.L
      world.L = L
      world.puck.y *= k
      for (const s of SIDES) world.mallets[s].y *= k
    }
    const pad = 8
    const s = Math.min((short - 2 * pad), (long - 2 * pad) / L)
    view = {
      s: s * dpr,
      dpr,
      ox: ((landscape ? W : W) - (landscape ? L * s : s)) / 2 * dpr,
      oy: ((landscape ? H : H) - (landscape ? s : L * s)) / 2 * dpr,
    }
    arena.classList.toggle("landscape", landscape)
    draw()
  }

  /** Screen (CSS px) to table units. */
  function toTable(cx, cy) {
    const r = canvas.getBoundingClientRect()
    const px = (cx - r.left) * view.dpr
    const py = (cy - r.top) * view.dpr
    if (!landscape) return {x: (px - view.ox) / view.s, y: (py - view.oy) / view.s}
    // Landscape: table y runs left to right, table x runs bottom to top (top player on the left).
    return {x: 1 - (py - view.oy) / view.s, y: (px - view.ox) / view.s}
  }

  canvas.addEventListener("pointerdown", e => {
    unlockAudio()
    if (paused || result) return
    const p = toTable(e.clientX, e.clientY)
    const side = p.y < world.L / 2 ? "t" : "b"
    for (const [id, s] of pointers) if (s === side) pointers.delete(id) // newest finger wins
    pointers.set(e.pointerId, side)
    targets[side] = p
    canvas.setPointerCapture?.(e.pointerId)
    e.preventDefault()
  })
  canvas.addEventListener("pointermove", e => {
    const side = pointers.get(e.pointerId)
    if (!side) return
    targets[side] = toTable(e.clientX, e.clientY)
  })
  const release = e => { pointers.delete(e.pointerId) }
  canvas.addEventListener("pointerup", release)
  canvas.addEventListener("pointercancel", release)

  /* Main loop */
  let last = performance.now()
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!paused && !result) {
      if (goalUntil) {
        if (now >= goalUntil) {
          goalUntil = 0
          servePuck(world, lastGoal === "b" ? "t" : "b") // the player scored on serves
        } else {
          // Mallets still move while the puck is out.
          const saveP = {...world.puck}
          step(world, dt, targets)
          world.puck = saveP
        }
      } else {
        for (const ev of step(world, dt, targets)) {
          if (ev.type === "hit") play("hit", ev.k)
          else if (ev.type === "wall") play("wall", ev.k)
          else if (ev.type === "goal") scoreGoal(ev.scorer)
        }
      }
    }
    draw()
    requestAnimationFrame(frame)
  }

  function scoreGoal(scorer) {
    score[sideIndex(scorer)] += 1
    lastGoal = scorer
    play("goal")
    if (navigator.vibrate) navigator.vibrate(60)
    world.puck = {x: -10, y: -10, vx: 0, vy: 0}
    if (score[sideIndex(scorer)] >= TARGET) {
      result = scorer
      match.score[sideIndex(scorer)] += 1
      store(KEY.match, match)
      setTimeout(() => play("end"), 300)
      save()
      showCard()
      return
    }
    goalUntil = performance.now() + 900
    save()
  }

  function draw() {
    const {s, ox, oy} = view
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = colors.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (landscape) ctx.setTransform(0, -s, s, 0, ox, oy + s) // table x up the screen, y to the right
    else ctx.setTransform(s, 0, 0, s, ox, oy)
    const unit = s / view.dpr
    drawRink(ctx, world, colors, unit)

    // Scores near the centre line, each facing its player.
    const big = 0.2
    ctx.font = `600 ${big}px Fraunces, Georgia, serif`
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = colors.line
    ctx.globalAlpha = 0.75
    for (const side of SIDES) {
      const y = side === "b" ? world.L / 2 + 0.2 : world.L / 2 - 0.2
      ctx.save()
      ctx.translate(0.86, y)
      if (side === "t") ctx.rotate(Math.PI)
      if (landscape) ctx.rotate(side === "t" ? -Math.PI / 2 : Math.PI / 2)
      ctx.fillText(String(score[sideIndex(side)]), 0, 0)
      ctx.restore()
    }
    ctx.globalAlpha = 1

    const e = colors.edgeW * 1.4
    const p = world.puck
    if (p.x > -1) drawDisc(ctx, p.x, p.y, PUCK, colors.puck, colors.puckEdge, e, unit, false)
    const mb = world.mallets.b
    const mt = world.mallets.t
    drawDisc(ctx, mt.x, mt.y, MALLET, colors.t, colors.tEdge, e, unit, true)
    drawDisc(ctx, mb.x, mb.y, MALLET, colors.b, colors.bEdge, e, unit, true)
  }

  /* Pause / result card */
  const card = $("#arena-card")
  function showCard() {
    const title = $("#arena-title")
    const sub = $("#arena-sub")
    const resume = $("#ar-resume")
    if (result) {
      title.textContent = `${nameOf(result)} wins`
      sub.textContent = `${Math.max(...score)}–${Math.min(...score)}. Match ${match.score[0]}–${match.score[1]}.`
      resume.hidden = true
    } else {
      title.textContent = pauseReason === "resume" ? "Game in progress" : "Paused"
      sub.textContent = `${nameOf("b")} ${score[0]}, ${nameOf("t")} ${score[1]}. First to ${TARGET}.`
      resume.hidden = false
    }
    $("#ar-sound").textContent = prefs.sound ? "Sound: on" : "Sound: off"
    card.hidden = false
  }
  function setPaused(p, reason = "paused") {
    if (result) return
    paused = p
    pauseReason = reason
    pointers.clear()
    if (p) showCard()
    else card.hidden = true
    last = performance.now()
  }
  function newGame() {
    score = [0, 0]
    result = null
    lastGoal = null
    goalUntil = 0
    const L = world.L
    world = newWorld(L)
    targets.b = targets.t = null
    pointers.clear()
    save()
    card.hidden = true
    paused = false
    last = performance.now()
  }

  $("#ar-pause").addEventListener("click", () => setPaused(true))
  $("#ar-resume").addEventListener("click", () => setPaused(false))
  $("#ar-new").addEventListener("click", newGame)
  $("#ar-home").addEventListener("click", () => {
    save()
    const ref = document.referrer ? new URL(document.referrer) : null
    if (ref && ref.origin === location.origin && ref.pathname === location.pathname && !ref.searchParams.has("game") && history.length > 1) history.back()
    else location.replace("./")
  })
  $("#ar-sound").addEventListener("click", () => {
    prefs.sound = !prefs.sound
    savePrefs()
    setSoundEnabled(prefs.sound)
    $("#ar-sound").textContent = prefs.sound ? "Sound: on" : "Sound: off"
  })
  $("#ar-reset").addEventListener("click", () => {
    match.score = [0, 0]
    store(KEY.match, match)
    toast("Match score reset")
    showCard()
  })
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused && !result) setPaused(true)
    save()
  })
  window.addEventListener("pagehide", save)
  document.addEventListener("keydown", e => {
    if (e.key === " " || e.key === "Escape") {
      e.preventDefault()
      setPaused(!paused)
    }
  })

  new ResizeObserver(layout).observe(arena)
  layout()
  if (result || paused) showCard()
  requestAnimationFrame(frame)
}

export default {
  id: "airhockey",
  title: "Air Hockey",
  realtime: true,
  sides: SIDES,
  blurb: "Fast and loud. First to 7 goals.",
  thumbnail,
  describe: () => ({plies: 0, turn: "b"}),
  hubStatus,
  preview,
  run,
}
