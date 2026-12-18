// Moles: turn-based artillery for two teams of moles on destructible maps.
// Walk, jump, pick a weapon, drag on the map to aim, press Fire. Retreat before it goes off.
// Crates drop between turns; mines lie in wait; late in the game the water rises.
import {$, load, store, toast} from "../common.js"
import {applyTheme, setupThemePicker, onThemeChange, appearanceMode, gamePrefs, savePrefs} from "../theme.js"
import {play as playSound, unlockAudio} from "../sounds.js"
import {setupLink} from "../netplay.js"
import {setupArena} from "../arena.js"
import {H, M, MAPS, mapInfo, generate, carve, loosen, isSolid, solidMat, standSpots, pickSpots, startPositions, rng, MIN_W, MAX_W} from "./moles/terrain.js"
import {palette, paintTerrain, paintBackground, makeClouds, drawClouds, drawLiquid, drawFalls, drawAmbient, debrisColor} from "./moles/paint.js"
import {moleLook, drawMole, drawGrave, drawCrate, drawMine, drawShot, drawBubble} from "./moles/sprites.js"
import {WEAPONS, weapon, CRATE_WEAPONS, HINTS, icon} from "./moles/weapons.js"
import {TEAMS, PER_TEAM, TURN_SECONDS, GRAV, BODY, R, SUDDEN_DEATH, NAMES, LINES, pick, other, freshAmmo} from "./moles/rules.js"
import {list, isName, goodScore, cleanG, cleanMole, cleanShot, cleanFx, cleanSound, cleanAim, isPoint, num, str, isWeapon, parseSnap} from "./moles/check.js"
import * as FX from "./moles/effects.js"
import {themeColors, drawTag, drawFloat, drawAim, drawHud} from "./moles/hud.js"

const KEY = {current: "moles.current", match: "moles.match"}
const r1 = v => Math.round(v * 10) / 10
const r2 = v => Math.round(v * 100) / 100

/* ---------- Picker thumbnail & theme preview ---------- */

function sceneSvg(viewBox, cls) {
  const mole = (x, y, team, f) => `<g transform="translate(${x} ${y}) scale(${f * 2.2} 2.2)">
    <ellipse cx="0" cy="-19" rx="15" ry="18" class="mo-fur"/><ellipse cx="12" cy="-25" rx="9.5" ry="6.8" class="mo-snout"/>
    <ellipse cx="20.5" cy="-26.5" rx="4.8" ry="4.2" class="mo-nose"/><circle cx="4" cy="-31" r="2.6" class="mo-eye"/><circle cx="10.5" cy="-32" r="2.2" class="mo-eye"/>
    <path d="M-15.4 -35 A14.5 14.5 0 0 1 13.4 -35 Z" style="fill:var(--c4-${team});stroke:var(--mo-line)" stroke-width="2"/>
    <rect x="-17" y="-36" width="33" height="5" rx="2.5" style="fill:var(--c4-${team}-edge);stroke:var(--mo-line)" stroke-width="2"/></g>`
  return `<svg class="${cls} moles" viewBox="${viewBox}" aria-hidden="true">
    <defs><linearGradient id="mo-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--mo-sky1)"/><stop offset="1" style="stop-color:var(--mo-sky2)"/></linearGradient></defs>
    <rect width="640" height="640" fill="url(#mo-sky)"/>
    <circle cx="500" cy="120" r="40" style="fill:var(--mo-sun)"/>
    <path d="M0 380 Q120 300 230 350 T450 330 T640 360 V640 H0Z" style="fill:var(--mo-far)"/>
    <path d="M0 470 Q90 390 190 420 Q300 455 360 400 Q450 330 560 390 Q610 420 640 410 V640 H0Z" style="fill:var(--mo-soil);stroke:var(--mo-grass)" stroke-width="10"/>
    <rect y="560" width="640" height="80" style="fill:var(--mo-water)"/>
    <path d="M0 560 Q40 552 80 560 T160 560 T240 560 T320 560 T400 560 T480 560 T560 560 T640 560" style="fill:none;stroke:var(--mo-wave)" stroke-width="5"/>
    ${mole(170, 422, "r", 1)}${mole(470, 375, "y", -1)}
    <g transform="translate(320 150)"><path d="M-45 0 A45 45 0 0 1 45 0Z" style="fill:var(--mo-chute)"/><path d="M-40 0 L-12 62 M40 0 L12 62" style="stroke:var(--mo-line)" stroke-width="2"/>
    <rect x="-18" y="60" width="36" height="32" rx="4" style="fill:var(--mo-crate);stroke:var(--mo-line)" stroke-width="3"/></g>
  </svg>`
}
const thumbnail = () => sceneSvg("60 80 520 520", "mini")
const preview = () => sceneSvg("0 160 640 400", "")

function hubStatus(current, match) {
  if (current && current.result) {
    return current.result === "draw" ? "Last game: nobody survived" : `Last game: ${match.names[current.result === "a" ? 0 : 1]} won`
  }
  if (current && Array.isArray(current.moles)) {
    const alive = t => current.moles.filter(m => m.team === t && !m.dead).length
    return `In progress, ${alive("a")} moles against ${alive("b")}`
  }
  return "Moles with rockets on islands that blow apart."
}

/* ---------- The game ---------- */

function run() {
  document.title = "Moles"
  const arena = $("#arena")
  arena.dataset.game = "moles"
  const canvas = $("#rink")
  canvas.setAttribute("aria-label", "Battlefield")
  // Opaque: every frame paints the whole canvas, so the page behind never needs blending in.
  const ctx = canvas.getContext("2d", {alpha: false})
  const controls = $("#arena-controls")
  controls.hidden = false
  const menu = $("#mo-menu")
  const extra = $("#arena-extra")

  const gp = gamePrefs("moles")
  // Carry the score over from when this game was called Craters.
  if (!load(KEY.match, null) && load("craters.match", null)) store(KEY.match, load("craters.match", null))
  localStorage.removeItem("craters.current")
  const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(KEY.match, {}))

  let T = null           // terrain
  let P = null           // palette
  let L = null           // mole look
  let g = null           // game state (saved)
  let snapshot = null    // g as of the start of the turn (what gets saved)
  let clock = 0          // game time in seconds (stops while paused)
  let paused = false
  let pauseReason = "paused"
  let shots = []
  let pieces = []        // ground cut loose by a blast, falling (see cutLoose)
  let later = []
  let fx = []
  let floats = []
  let amb = []
  let clouds = []
  let shake = 0
  let aim = null         // the aim: {dx, dy} from the active mole's middle, or {spot, x, y} for a place on the map
  let dragging = false   // a finger is aiming on the map
  let walking = 0
  let jumpAt = -1
  let jumpQueued = false   // a hop forward, taken on the next step on the ground
  let quietSince = 0
  let view = {s: 1, ox: 0, oy: 0, dpr: 1}
  let last = performance.now()
  let teamColors = {}
  // Two phones: the phone whose team is playing runs the game and streams it; the other watches.
  let link = null
  let linked = false
  let myTeam = "a"
  let remoteAim = null   // the playing phone's aim, for the watching phone to draw
  let netSounds = []
  let sentCraters = 0
  let lastSent = 0
  let controlsKey = ""
  const driving = () => !linked || (g && g.turn === myTeam)
  // Every sound goes through here, so the playing phone can pass it on.
  function play(name, arg) {
    playSound(name, arg)
    if (linked && driving()) netSounds.push(arg === undefined ? [name] : [name, arg])
  }
  let pageBg = "#000"

  const bg = document.createElement("canvas")
  const terrainCanvas = document.createElement("canvas")
  const tctx = terrainCanvas.getContext("2d")
  let img = null

  const nameOf = t => match.names[t === "a" ? 0 : 1]
  // Gravity: lower on the moon. Jumps get a little higher there too.
  const gv = () => GRAV * ((T && T.grav) || 1)
  const jumpK = () => Math.pow((T && T.grav) || 1, 0.3)
  const night = () => appearanceMode() !== "light"
  const alive = t => g.moles.filter(m => m.team === t && !m.dead)
  const activeMole = () => g && g.moles.find(m => m.id === g.active && !m.dead)
  const curWeapon = () => weapon(g.weapon[g.turn])
  const centre = m => ({x: m.x, y: m.y - BODY})
  const emit = (...parts) => fx.push(...parts.flat())
  const floatText = (x, y, text, color, big = false) => floats.push({x, y, text, color, t0: clock, big})
  const banner = (text, color) => floatText(T.w / 2, H * 0.3, text, color, true)
  // Hold the game a moment (for a line or an animation) before the turn moves on.
  const linger = secs => later.push({at: clock + secs, fn: () => {}})
  const matAt = (x, y) => {
    x = Math.round(x)
    y = Math.round(y)
    return x >= 0 && x < T.w && y >= 0 && y < H ? T.mat[y * T.w + x] : 0
  }

  /* ---------- Setup ---------- */

  function readColors() {
    ;({pageBg, teams: teamColors} = themeColors())
  }

  function paintAll() {
    P = palette(T.map, night())
    L = moleLook(P.night)
    bg.width = T.w
    bg.height = H
    paintBackground(bg.getContext("2d"), T.w, P, T.seed)
    terrainCanvas.width = T.w
    terrainCanvas.height = H
    img = tctx.createImageData(T.w, H)
    paintTerrain(T, P, img)
    tctx.putImageData(img, 0, 0)
    clouds = makeClouds(T.w, T.seed)
    amb = []
  }

  function repaint([x0, y0, x1, y1]) {
    paintTerrain(T, P, img, x0, y0, x1, y1)
    tctx.putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1)
  }

  /** Dig a hole and remember it, so the map can be rebuilt from the saved game. */
  function addCrater(x, y, r, by = null) {
    const c = [Math.round(x), Math.round(y), Math.round(r)]
    repaint(carve(T, ...c))
    keepCrater(c, by)
  }
  // Remember a hole already dug (so a reload digs it too), and drop whatever it cut loose.
  function keepCrater(c, by) {
    g.craters.push(c)
    cutLoose(c, by)
  }

  /* ---------- Falling pieces ----------
     A blast can cut a piece free: a tree through its trunk, a column at its foot, a stalactite,
     a lump of overhang (terrain.js decides, the same way when a saved game is rebuilt). The piece
     leaves the map and falls as one rigid body: it drops, lands on its foot and topples over
     (tall things), then breaks up where it hits. Moles in its way get hurt. */

  function cutLoose([x, y, r], by) {
    for (const p of loosen(T, x, y, r)) {
      pieces.push(makePiece(p, x, by))
      repaint(p.box)
    }
  }

  function makePiece({cells, mats, box: [x0, y0, x1, y1]}, blastX, by) {
    const w = T.w
    const bw = x1 - x0 + 1
    const bh = y1 - y0 + 1
    // Its picture, lifted from the painted map before the hole is painted over.
    const sprite = document.createElement("canvas")
    sprite.width = bw
    sprite.height = bh
    const sc = sprite.getContext("2d")
    const pic = sc.createImageData(bw, bh)
    const inside = new Uint8Array(bw * bh)
    let sx = 0
    let sy = 0
    let mass = 0
    const cols = []
    cells.forEach((i, k) => {
      const x = i % w
      const y = (i - x) / w
      const j = (y - y0) * bw + (x - x0)
      pic.data.set(img.data.subarray(i * 4, i * 4 + 4), j * 4)
      if (!solidMat(mats[k])) return
      inside[j] = 1
      sx += x
      sy += y
      mass++
      if (k % 97 === 0 && cols.length < 6) cols.push(debrisColor(P, mats[k]))
    })
    sc.putImageData(pic, 0, 0)
    const cx = sx / mass
    const cy = sy / mass
    let k2 = 0
    const edge = []
    let bottom = 0
    for (let j = 0; j < inside.length; j++) {
      if (!inside[j]) continue
      const lx = j % bw
      const ly = (j - lx) / bw
      k2 += (lx + x0 - cx) ** 2 + (ly + y0 - cy) ** 2
      if (lx === 0 || ly === 0 || lx === bw - 1 || ly === bh - 1 || !inside[j - 1] || !inside[j + 1] || !inside[j - bw] || !inside[j + bw]) edge.push([lx + x0 - cx, ly + y0 - cy])
      bottom = Math.max(bottom, ly + y0 - cy)
    }
    const step = Math.max(1, Math.ceil(edge.length / 56))
    const pts = edge.filter((_, k) => k % step === 0)
    // Tipping: from the blast's side, and the way it already leans over its foot.
    const foot = pts.filter(p => p[1] > bottom - 6)
    const footX = foot.length ? foot.reduce((t, p) => t + p[0], 0) / foot.length : 0
    const footSpan = foot.length ? Math.max(...foot.map(p => p[0])) - Math.min(...foot.map(p => p[0])) : bw
    // Things standing on a narrow foot (trees, columns, cacti) topple when they land; lumps break.
    const tall = bh >= 36 && (footSpan < bw * 0.5 || bh > bw * 1.1)
    const away = cx >= blastX ? 1 : -1
    let spin = Math.max(-0.7, Math.min(0.7, (cx - blastX) * 0.006 - footX * 0.012))
    if (Math.abs(spin) < 0.2) spin = 0.2 * away
    return {
      sprite, ox: x0 - cx, oy: y0 - cy, x: cx, y: cy, ang: 0, w: spin, vx: Math.max(-70, Math.min(70, (cx - blastX) * 0.5)), vy: -30,
      mass, k2: k2 / mass, pts, cols: cols.length ? cols : [debrisColor(P, M.SOIL)], reach: Math.max(bw, bh),
      tall, bottom, pivot: null, hinged: false, hit: new Set(), by, age: 0,
    }
  }

  /** The outline points where they are now, as x, y pairs; worked out again only once the piece moves. */
  function placed(p) {
    if (p.at && p.at[0] === p.x && p.at[1] === p.y && p.at[2] === p.ang) return p.wp
    const c = Math.cos(p.ang)
    const s = Math.sin(p.ang)
    const wp = p.wp || (p.wp = new Float64Array(p.pts.length * 2))
    p.pts.forEach(([px, py], i) => {
      wp[2 * i] = p.x + px * c - py * s
      wp[2 * i + 1] = p.y + px * s + py * c
    })
    p.at = [p.x, p.y, p.ang]
    return wp
  }
  // How fast a point of the piece moves.
  function pieceSpeed(p, wx, wy) {
    const ox = p.pivot ? p.pivot.x : p.x
    const oy = p.pivot ? p.pivot.y : p.y
    const vx = (p.pivot ? 0 : p.vx) - p.w * (wy - oy)
    const vy = (p.pivot ? 0 : p.vy) + p.w * (wx - ox)
    return {vx, vy, sp: Math.hypot(vx, vy)}
  }
  const pieceHarm = (p, sp) => Math.min(45, Math.round(5 + Math.sqrt(p.mass) * sp / 1400))

  // Moles the piece sweeps through get hurt once each (only the playing phone deals damage).
  function pieceHits(p, harm, near = 16) {
    for (const m of g.moles) {
      if (m.dead || p.hit.has(m.id)) continue
      const c = centre(m)
      if (Math.hypot(c.x - p.x, c.y - p.y) > p.reach + 30) continue
      const wp = placed(p)
      for (let i = 0; i < wp.length; i += 2) {
        const wx = wp[i]
        const wy = wp[i + 1]
        if (Math.hypot(wx - c.x, wy - c.y) > near) continue
        const v = pieceSpeed(p, wx, wy)
        if (v.sp < 120 && near <= 16) break
        p.hit.add(m.id)
        if (harm) {
          hurt(m, pieceHarm(p, Math.max(v.sp, 150)), p.by)
          knock(m, m.vx + v.vx * 0.5, Math.min(m.vy, -140) + Math.min(0, v.vy) * 0.2)
          if (m.frozen) thaw(m)
        }
        break
      }
    }
  }

  // harm is false on the watching phone: the playing phone streams the hits, chips and sounds.
  function crumble(p, harm) {
    if (!harm) return
    shake = Math.max(shake, Math.min(12, Math.sqrt(p.mass) / 10))
    const v = pieceSpeed(p, p.x, p.y)
    pieceHits(p, harm, 24)
    const wp = placed(p)
    emit(FX.crumbleFx(p.pts.map((q, i) => ({x: wp[2 * i], y: wp[2 * i + 1], color: pick(p.cols)})), v.vx, v.vy))
    play("crack")
    play("thud")
  }

  // Which of its outline points hit the ground: inside it and moving fast enough to matter (leaves
  // brushing a slope don't count); skip those close to (sx, sy).
  function pieceContact(p, sx = null, sy = null, skip = 0, slow = 0) {
    let n = 0
    let cx = 0
    let cy = 0
    let deep = 0
    const wp = placed(p)
    for (let i = 0; i < p.pts.length; i++) {
      const wx = wp[2 * i]
      const wy = wp[2 * i + 1]
      if (skip && Math.hypot(wx - sx, wy - sy) < skip) continue
      if (!isSolid(T, wx, wy)) continue
      if (slow && pieceSpeed(p, wx, wy).sp < slow) continue
      n++
      cx += wx
      cy += wy
      if (p.pts[i][1] > p.bottom - p.reach * 0.25) deep++
    }
    return n ? {x: cx / n, y: cy / n, n, foot: deep === n} : null
  }

  /** Move a piece on by h seconds. Returns false once it has broken up or sunk. */
  function stepPiece(p, h, harm) {
    p.age += h
    if (p.y - p.reach * 0.3 > g.liquid || p.x < -200 || p.x > T.w + 200) {
      if (p.y > g.liquid && harm) splash(p.x)
      return false
    }
    // Something wedged that won't come down crumbles where it is.
    if (p.age > 5) {
      crumble(p, harm)
      return false
    }
    if (p.pivot) {
      // Tipping over its foot, like a felled tree: gravity pulls the weight round the pivot.
      const rx = p.x - p.pivot.x
      p.w += (gv() * rx / (p.r2 + p.k2)) * h
      p.ang += p.w * h
      const c = Math.cos(p.w * h)
      const s = Math.sin(p.w * h)
      p.x = p.pivot.x + rx * c - (p.y - p.pivot.y) * s
      p.y = p.pivot.y + rx * s + (p.y - p.pivot.y) * c
      if (!isSolid(T, p.pivot.x, p.pivot.y + 3)) {
        // The ground under its foot went: it falls free, keeping its swing.
        const v = pieceSpeed(p, p.x, p.y)
        Object.assign(p, {pivot: null, vx: v.vx, vy: v.vy})
      } else if (pieceContact(p, p.pivot.x, p.pivot.y, 18, 110) || Math.abs(p.ang - p.angAt) > 2.3) {
        crumble(p, harm)
        return false
      }
    } else {
      p.vy += gv() * h
      p.x += p.vx * h
      p.y += p.vy * h
      p.ang += p.w * h
      const hit = pieceContact(p, null, null, 0, 90)
      if (hit) {
        if (p.tall && !p.hinged && hit.foot) {
          // Landed on its foot: back out of the ground, then tip over from there.
          for (let k = 0; k < 12 && pieceContact(p); k++) p.y -= 1
          const rx = p.x - hit.x
          const ry = p.y - hit.y
          const lean = rx || (p.w >= 0 ? 0.1 : -0.1)
          Object.assign(p, {pivot: {x: hit.x, y: hit.y}, hinged: true, r2: rx * rx + ry * ry, angAt: p.ang, w: p.w * 0.5 + (lean > 0 ? 0.25 : -0.25) + p.vx * 0.002})
        } else {
          crumble(p, harm)
          return false
        }
      }
    }
    pieceHits(p, harm)
    return true
  }

  function arenaSize() {
    const cs = getComputedStyle(arena)
    return {
      w: arena.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      // The round buttons float over the map, so it gets the whole screen.
      h: arena.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom),
    }
  }

  // Mines, crates and graves from a saved game: dropped in place, and they fall onto the ground.
  const loose = x => ({...x, vx: 0, vy: 0, air: true})
  function loadThings(d) {
    g.mines = d.mines.map(x => loose({...x, armAt: 0, trigger: null}))
    g.crates = d.crates.map(x => loose({...x, chute: false}))
    g.graves = d.graves.map(loose)
  }

  function newGame(mapId = gp.map) {
    const seed = (Math.random() * 2 ** 31) >>> 0
    if (!mapId || mapId === "random" || !MAPS.some(m => m.id === mapId)) mapId = pick(MAPS).id
    const {w, h} = arenaSize()
    const width = Math.round(Math.min(MAX_W, Math.max(MIN_W, h > 0 ? (H * w) / h : 1400)))
    T = generate(mapId, seed, width)
    const r = rng(seed ^ 0x77)
    const names = [...NAMES].sort(() => r() - 0.5)
    const pos = startPositions(T, PER_TEAM, seed)
    g = {
      v: 1, map: mapId, seed, width: T.w, craters: [], liquid: T.liquid, liquidTarget: T.liquid,
      moles: pos.map((p, i) => ({id: i, team: p.team, name: names[i], x: p.x, y: p.y, hp: 100, face: p.x < T.w / 2 ? 1 : -1, dead: false, frozen: 0, burn: 0})),
      turn: r() < 0.5 ? "a" : "b", next: {a: 0, b: 0}, active: null, wind: 0, turnNo: 0,
      ammo: freshAmmo(), weapon: {a: "rocket", b: "rocket"}, fuse: {a: 3, b: 3}, result: null,
    }
    const mines = pickSpots(standSpots(T), 3 + Math.floor(r() * 3), r, pos, 90).map(s => ({x: s.x, y: s.y}))
    loadThings({mines, crates: [], graves: []})
    prep()
    startTurn(true)
  }

  function restore(d) {
    T = generate(d.map, d.seed, d.width, d.craters)
    g = {...d, moles: d.moles.map(m => ({...m})), liquidTarget: d.liquid}
    loadThings({mines: d.mines || [], crates: d.crates || [], graves: d.graves || []})
    T.liquid = g.liquid
    resetTurn()
    prep()
    snapshot = serialize()
    updateControls()
  }

  // Everything that only lives while the game runs: fresh after a load.
  function prep() {
    shots = []
    pieces = []
    later = []
    fx = []
    floats = []
    for (const m of g.moles) {
      Object.assign(m, {vx: 0, vy: 0, air: !m.dead, talk: null, hurtT: 0, squash: 0, walkT: 0, slip: 0})
      m.pitch = (m.team === "a" ? 560 : 720) + (m.id % 4) * 45
    }
    readColors()
    paintAll()
    layout()
  }

  // The state that starts every turn the same, wherever it came from.
  function resetTurn() {
    Object.assign(g, {
      phase: g.result ? "over" : "aim", timer: TURN_SECONDS, retreat: 0, shotsLeft: 0,
      hurried: false, saidAfter: false, statusDone: false, eventDone: false, moved: false,
      dealt: {hit: 0, friendly: false, self: false, kills: 0},
    })
    aim = null
    dragging = false
    walking = 0
    jumpQueued = false
  }

  function serialize() {
    const {v, map, seed, width, craters, liquid, turn, next, active, wind, turnNo, ammo, weapon: wp, fuse, result, storm} = g
    const at = o => ({x: Math.round(o.x), y: Math.round(o.y)})
    return JSON.stringify({
      v, map, seed, width, craters, liquid, turn, next, active, wind, turnNo, ammo, weapon: wp, fuse, result, storm: !!storm,
      moles: g.moles.map(({id, team, name, hp, face, dead, frozen, burn, ...m}) => ({id, team, name, ...at(m), hp: Math.max(0, Math.round(hp)), face, dead, frozen: frozen || 0, burn: burn || 0})),
      graves: g.graves.map(x => ({...at(x), team: x.team})),
      mines: g.mines.map(at),
      crates: g.crates.map(x => ({...at(x), kind: x.kind, item: x.item})),
    })
  }

  function save() {
    if (snapshot) localStorage.setItem(KEY.current, snapshot)
  }

  /* ---------- Turns ---------- */

  function startTurn(first = false) {
    if (!first) g.turn = other(g.turn)
    const team = g.moles.filter(m => m.team === g.turn)
    // Frozen moles sit this turn out; if the whole team is frozen, the ice breaks.
    if (!team.some(m => !m.dead && !m.frozen)) for (const m of team) if (m.frozen) thaw(m)
    g.active = null
    for (let k = 0; k < team.length; k++) {
      const m = team[(g.next[g.turn] + k) % team.length]
      if (!m.dead && !m.frozen) {
        g.active = m.id
        g.next[g.turn] = (team.indexOf(m) + 1) % team.length
        break
      }
    }
    for (const m of team) if (!m.dead && m.frozen && !--m.frozen) thaw(m)
    g.turnNo += 1
    g.wind = Math.round((Math.random() * 2 - 1) * 10) / 10 * (T.ceiling ? 0.4 : 1)
    // A sandstorm every third turn: much stronger wind.
    g.storm = T.weather === "sandstorm" && g.turnNo % 3 === 0
    if (g.storm) {
      g.wind = Math.max(-2, Math.min(2, (g.wind < 0 ? -1 : 1) * (1.3 + Math.random() * 0.6)))
      banner("Sandstorm!", "#ffd38a")
    }
    resetTurn()
    if (!usable(g.weapon[g.turn])) g.weapon[g.turn] = "rocket"
    const handing = linked && !first && g.turn !== myTeam
    // Handing over: the other phone greets its own turn (see takeOver).
    if (!handing) greet()
    snapshot = serialize()
    save()
    if (handing) handOver()
    updateControls()
  }

  function greet() {
    const m = activeMole()
    if (m) say(m, pick(LINES.start))
    play("turn")
  }

  function usable(id) {
    if (weapon(id).sky && T.ceiling) return false
    const a = g.ammo[g.turn][id]
    return a === -1 || a > 0
  }
  function spend(id) {
    if (g.ammo[g.turn][id] > 0) g.ammo[g.turn][id] -= 1
  }

  function beginRetreat(w) {
    g.phase = "retreat"
    g.retreat = w.retreat ?? 3
    aim = null
  }

  function endTurnNow() {
    g.phase = "settle"
    quietSince = 0
    aim = null
    walking = 0
    updateControls()
  }

  function quiet() {
    if (shots.length || later.length || pieces.length) return false
    if (g.moles.some(m => !m.dead && (m.air || Math.abs(m.slip || 0) > 6))) return false
    if (g.mines.some(m => m.air || m.trigger != null)) return false
    return !g.crates.some(c => c.air)
  }

  // Once everything has stopped moving: burns, weather, deaths, a last word, then the next turn.
  // Each step that starts something returns, and the next settle carries on from there.
  function afterSettle() {
    if (!g.statusDone) {
      g.statusDone = true
      const burning = g.moles.filter(m => !m.dead && m.burn > 0)
      for (const m of burning) {
        m.burn -= 1
        hurt(m, 6, null)
        emit(FX.flameFx(m.x, m.y - BODY - 10))
      }
      if (burning.length) {
        play("ignite")
        linger(0.9)
        return
      }
    }
    if (!g.eventDone) {
      g.eventDone = true
      const event = g.turnNo % 3 === 0 && WEATHER[T.weather]
      if (event && event()) return
    }
    const dying = g.moles.filter(m => !m.dead && m.hp <= 0 && !m.dying)
    if (dying.length) {
      dying.forEach((m, i) => {
        m.dying = true
        later.push({at: clock + 0.15 + i * 1.1, fn: () => say(m, pick(LINES.die), "die")})
        later.push({at: clock + 1.0 + i * 1.1, fn: () => pop(m)})
      })
      return
    }
    // Gloat or grumble about the shot.
    const shooter = g.moles.find(m => m.id === g.active)
    if (shooter && !shooter.dead && !g.saidAfter) {
      g.saidAfter = true
      const d = g.dealt
      const line = d.kills ? LINES.gloat : d.self ? LINES.oops : d.friendly ? LINES.sorry : d.fired && !d.hit ? LINES.miss : null
      if (line) {
        say(shooter, pick(line), d.kills ? "yay" : "talk")
        linger(1.1)
        return
      }
    }
    const a = alive("a").length
    const b = alive("b").length
    if (!a || !b) {
      finish(!a && !b ? "draw" : a ? "a" : "b")
      return
    }
    g.phase = "drop"
    g.dropUntil = clock + 3.5
    if (g.crates.length < 3 && Math.random() < 0.55) spawnCrate()
    if (g.turnNo >= SUDDEN_DEATH) {
      if (g.turnNo === SUDDEN_DEATH) banner("The water is rising!", "#4fb3ff")
      g.liquidTarget = Math.max(H * 0.3, g.liquid - 16)
    }
  }

  // Weather that happens between turns. Each returns true if it started something.
  const WEATHER = {
    // Moles out in the open (nothing overhead) may freeze solid and miss their next turn.
    blizzard() {
      banner("Blizzard!", "#d8ecff")
      play("whistle")
      play("freeze")
      emit(FX.snowFx(T.w, g.wind))
      const open = m => [-8, 0, 8].every(dx => {
        for (let y = m.y - 40; y > m.y - 260; y -= 6) if (isSolid(T, m.x + dx, y)) return false
        return true
      })
      const hit = g.moles.filter(m => !m.dead && !m.frozen && open(m) && Math.random() < 0.6)
      hit.forEach((m, n) => later.push({at: clock + 0.6 + n * 0.35, fn: () => {
        if (m.dead) return
        m.frozen = 1
        m.burn = 0
        play("freeze")
        say(m, pick(LINES.freeze), "ouch")
        emit(FX.sparkleFx(m.x, m.y - BODY, 14))
      }}))
      linger(1.2 + hit.length * 0.35)
      return true
    },
    // The volcano spits lava bombs that set moles on fire.
    eruption() {
      if (!T.vent) return false
      banner("Eruption!", "#ffb02e")
      play("rumble")
      shake = Math.max(shake, 14)
      const count = 4 + Math.floor(Math.random() * 3)
      for (let i = 0; i < count; i++) later.push({at: clock + 0.5 + i * 0.25, fn: () => {
        play("launch")
        shots.push({kind: "lavabomb", x: T.vent.x + (Math.random() - 0.5) * 30, y: T.vent.y - 8, vx: (Math.random() - 0.5) * 560, vy: -520 - Math.random() * 260, radius: 26, damage: 14, ignite: true, from: null, age: 0})
      }})
      return true
    },
  }

  function thaw(m) {
    m.frozen = 0
    play("crack")
    emit(FX.shardFx(m.x, m.y - BODY))
    if (!m.dead) say(m, pick(LINES.thaw), "yay")
  }

  function finish(result) {
    g.phase = "over"
    g.result = result
    if (result !== "draw") {
      match.score[result === "a" ? 0 : 1] += 1
      store(KEY.match, match)
      for (const m of alive(result)) say(m, pick(LINES.win), "yay")
    }
    snapshot = serialize()
    save()
    if (linked) {
      sendState()
      link.send({t: "mo-end", snap: snapshot, score: match.score})
    }
    updateControls()
    endCard()
  }

  function endCard() {
    const ended = g
    setTimeout(() => {
      // Not if a new game has started meanwhile.
      if (g !== ended || g.phase !== "over") return
      playSound("end")
      showCard()
    }, 1400)
  }

  /* ---------- Speech, damage, effects ---------- */

  function say(m, text, mood = "talk") {
    const fresh = !m.talk || m.talk.until - 1.9 < clock - 0.5
    m.talk = {text, until: clock + 1.9}
    if (fresh || mood !== "talk") play("voice", {pitch: m.pitch, syl: Math.min(5, Math.max(1, Math.round(text.length / 5))), mood})
  }

  function hurt(m, amount, by) {
    if (m.dead || amount <= 0) return
    // The ice block takes half the blow.
    if (m.frozen) amount = Math.max(1, Math.round(amount / 2))
    m.hp -= amount
    m.hurtT = clock + 0.8
    floatText(m.x, m.y - 54, `-${amount}`, teamColors[m.team].fill)
    const shooter = g.moles.find(x => x.id === by)
    if (shooter) {
      if (shooter.id === m.id) g.dealt.self = true
      else if (shooter.team === m.team) g.dealt.friendly = true
      else g.dealt.hit += amount
      if (m.hp <= 0 && shooter.team !== m.team) g.dealt.kills += 1
    }
    if (m.hp > 0) say(m, pick(amount >= 35 ? LINES.big : LINES.hurt), "ouch")
  }

  /** Send a mole flying. */
  function knock(m, vx, vy) {
    m.vx = vx
    m.vy = vy
    m.air = true
    m.knocked = true
  }

  function pop(m) {
    m.dead = true
    m.dying = false
    floatText(m.x, m.y - 40, m.name, teamColors[m.team].fill)
    explode(m.x, m.y - BODY, 28, 12, null)
    g.graves.push({x: m.x, y: m.y, team: m.team, vx: 0, vy: -120, air: true})
  }

  function drown(m) {
    if (m.dead) return
    m.hp = 0
    m.dead = true
    m.drowned = true
    const [line, color] = T.void ? [LINES.space, "#d8dcff"] : T.lava ? [LINES.lava, "#ffb02e"] : [LINES.drown, "#7fc8ff"]
    floatText(m.x, g.liquid - 20, pick(line), color)
    play("voice", {pitch: m.pitch, syl: 1, mood: "die"})
    splash(m.x)
    if (m.id === g.active && (g.phase === "aim" || g.phase === "retreat")) endTurnNow()
  }

  /** Something fell in the water or lava (on the moon, it just falls away). */
  function splash(x, sound = true) {
    if (T.void) return
    if (sound) play(T.lava ? "sizzle" : "splash")
    emit(FX.splashFx(x, g.liquid, T.lava, P.night))
  }

  function explode(x, y, r, dmg, by, opts = {}) {
    // Sample the ground for debris colours before digging it out.
    const cols = []
    for (let i = 0; i < 8; i++) {
      const m = matAt(x + (Math.random() - 0.5) * r * 1.6, y + (Math.random() - 0.5) * r * 1.6)
      if (solidMat(m)) cols.push(debrisColor(P, m))
    }
    addCrater(x, y, r, by)
    play("boom", r / 60)
    shake = Math.max(shake, r / 6)
    if (navigator.vibrate) navigator.vibrate(Math.min(80, r))
    emit(FX.blastFx(x, y, r, cols))
    for (const m of g.moles) {
      if (m.dead) continue
      const c = centre(m)
      const d = Math.hypot(c.x - x, c.y - y)
      const reach = r * 1.45 + R
      if (d > reach) continue
      const k = 1 - d / reach
      hurt(m, Math.round(dmg * (0.3 + 0.7 * k)), by)
      if (m.frozen && k > 0.25) thaw(m)
      if (opts.ignite && !m.dead && m.hp > 0) {
        if (!m.burn) say(m, pick(LINES.burn), "ouch")
        m.burn = 2
      }
      const nx = d > 1 ? (c.x - x) / d : 0
      const ny = d > 1 ? (c.y - y) / d : -1
      const push = 540 * k * (0.55 + r / 110) * (m.frozen ? 0.5 : 1)
      knock(m, m.vx + nx * push, m.vy + Math.min(ny, -0.45) * push)
    }
    // Mines go off nearby; crates burst; graves get thrown about.
    for (const mn of g.mines) {
      const d = Math.hypot(mn.x - x, mn.y - 6 - y)
      if (d >= r * 1.5) continue
      Object.assign(mn, {vx: ((mn.x - x) / (d || 1)) * 300, vy: -250, air: true})
      if (d < r && mn.trigger == null) mn.trigger = clock + 0.25 + Math.random() * 0.3
    }
    for (const c of [...g.crates]) {
      if (Math.hypot(c.x - x, c.y - 13 - y) >= r + 14) continue
      g.crates.splice(g.crates.indexOf(c), 1)
      if (c.kind === "weapon") later.push({at: clock + 0.12, fn: () => explode(c.x, c.y - 13, 30, 20, null)})
      else emit(FX.poofFx(c.x, c.y - 13))
    }
    for (const gr of g.graves) {
      const d = Math.hypot(gr.x - x, gr.y - y)
      if (d < r * 1.5) Object.assign(gr, {vx: ((gr.x - x) / (d || 1)) * 200, vy: -220, air: true})
    }
  }

  /* ---------- Crates ---------- */

  function spawnCrate() {
    const kind = Math.random() < 0.35 ? "health" : "weapon"
    const item = kind === "weapon" ? pick(CRATE_WEAPONS.filter(id => !(weapon(id).sky && T.ceiling))) : null
    if (T.ceiling) {
      // No sky in a cave: it appears on the ground instead of floating down.
      const s = pick(standSpots(T, 10))
      if (!s) return
      g.crates.push({x: s.x, y: s.y, kind, item, vx: 0, vy: 0, air: true, chute: false})
      emit(FX.sparkleFx(s.x, s.y - 13))
      return
    }
    for (let tries = 0; tries < 40; tries++) {
      const x = 60 + Math.random() * (T.w - 120)
      let y = 0
      while (y < H && !isSolid(T, x, y)) y++
      if (y >= g.liquid - 20) continue
      g.crates.push({x, y: -40, kind, item, vx: 0, vy: 0, air: true, chute: true})
      return
    }
  }

  function pickUp(m, c) {
    g.crates.splice(g.crates.indexOf(c), 1)
    play("pickup")
    emit(FX.sparkleFx(c.x, c.y - 13, 12))
    if (c.kind === "health") {
      m.hp += 30
      floatText(m.x, m.y - 54, "+30", "#3ddc84")
    } else {
      if (g.ammo[m.team][c.item] !== -1) g.ammo[m.team][c.item] += 1
      floatText(m.x, m.y - 54, weapon(c.item).name, "#ffd84a")
    }
    say(m, pick(LINES.crate), "yay")
    updateControls()
  }

  /* ---------- Weapons ---------- */

  function aimVector(px, py) {
    const m = activeMole()
    if (!m) return null
    const c = centre(m)
    const dx = px - c.x
    const dy = py - c.y
    const dist = Math.hypot(dx, dy)
    if (dist < 1) return null
    const screen = (dist * view.s) / view.dpr
    return {nx: dx / dist, ny: dy / dist, angle: Math.atan2(dy, dx), power: Math.min(1, Math.max(0, (screen - 14) / 150)), screen}
  }

  // What each weapon does when fired by mole m (body centre c) with aim a or at target.
  // Returns "stay" to keep the turn going (no retreat yet), or false if nothing happened.
  const LAUNCH = {
    rocket: (m, c, a, w) => lob(m, c, a, w, 1050, 24, "launch", {wind: true, smoke: 0}),
    grenade: (m, c, a, w) => lob(m, c, a, w, 880, 22, "throw", {fuse: g.fuse[g.turn], bounce: w.bounce, spin: 0}),
    cluster: (m, c, a, w) => lob(m, c, a, w, 880, 22, "throw", {fuse: g.fuse[g.turn], bounce: w.bounce, split: w.split, spin: 0}),
    shotgun(m, c, a, w) {
      shotgun(m, c, a, w)
      // Two shots: the second after a moment.
      if (g.shotsLeft) {
        g.shotsLeft = 0
        return
      }
      g.shotsLeft = 1
      g.shotReadyAt = clock + 0.7
      return "stay"
    },
    bat: (m, c, a) => bat(m, c, a),
    hedgehog(m, c, a, w) {
      shots.push({kind: "hedgehog", x: m.x + m.face * 22, y: m.y - 4, vx: m.face * 60, vy: -120, dir: m.face, fuse: 7, air: true, radius: w.radius, damage: w.damage, from: m.id, age: 0, bumps: 0})
      say(m, pick(LINES.hedgehog))
      play("voice", {pitch: 1300, syl: 2, mood: "yay"})
    },
    charge(m, c, a, w) {
      shots.push({kind: "charge", x: m.x + m.face * 16, y: m.y - 6, vx: m.face * 50, vy: -80, fuse: 5, bounce: 0.15, radius: w.radius, damage: w.damage, from: m.id, age: 0})
      play("throw")
    },
    mine(m) {
      g.mines.push({x: m.x + m.face * 18, y: m.y - 6, vx: m.face * 80, vy: -140, air: true, armAt: clock + 2.5, trigger: null})
      play("throw")
    },
    airstrike(m, c, a, w, target) {
      const dir = m.x <= target.x ? 1 : -1
      play("whistle")
      for (let i = 0; i < 5; i++) {
        shots.push({kind: "missile", x: target.x - dir * 230 + (i - 2) * 36, y: -40 - i * 22, vx: dir * 200, vy: 160, radius: w.radius, damage: w.damage, from: m.id, age: 0, smoke: 0})
      }
      say(m, pick(LINES.airstrike))
    },
    teleport: (m, c, a, w, target) => teleport(m, target),
    burrow(m, c, a) {
      g.phase = "dig"
      g.dig = {nx: a.nx, ny: a.ny, left: 230, acc: 0, sound: 0}
      return "stay"
    },
    skip(m) {
      say(m, pick(LINES.skip))
      endTurnNow()
      return "stay"
    },
  }

  /** Something thrown or launched from the mole along the aim, faster with more power. */
  function lob(m, c, a, w, speed, from, sound, extra) {
    const sp = speed * a.power
    shots.push({kind: w.id, x: c.x + a.nx * from, y: c.y + a.ny * from, vx: a.nx * sp, vy: a.ny * sp, radius: w.radius, damage: w.damage, from: m.id, age: 0, ...extra})
    play(sound)
    if (Math.random() < 0.5) say(m, pick(LINES.fire))
  }

  function fire(a, target) {
    const m = activeMole()
    if (!m) return
    const w = curWeapon()
    if (!usable(w.id)) return
    if (a) m.face = a.nx >= 0 ? 1 : -1
    const done = LAUNCH[w.id](m, centre(m), a, w, target)
    if (done === false) return
    if (w.id !== "skip") {
      g.dealt.fired = true
      spend(w.id)
    }
    if (done !== "stay") beginRetreat(w)
    updateControls()
  }

  function shotgun(m, c, a, w) {
    play("shotgun")
    let x = c.x + a.nx * 20
    let y = c.y + a.ny * 20
    emit(FX.flashFx(x, y, 14, 0.08))
    for (let d = 0; d < 1600; d += 3) {
      x += a.nx * 3
      y += a.ny * 3
      if (x < 0 || x > T.w || y < 0 || y > H) break
      const hit = g.moles.find(o => !o.dead && o.id !== m.id && Math.hypot(o.x - x, o.y - BODY - y) < R + 2)
      if (hit) {
        hurt(hit, w.damage, m.id)
        knock(hit, hit.vx + a.nx * 320, hit.vy + Math.min(a.ny, -0.3) * 320)
        emit(FX.hitFx(x, y))
        break
      }
      if (isSolid(T, x, y)) {
        explode(x, y, w.radius, 10, m.id)
        break
      }
    }
    emit(FX.tracerFx(c.x + a.nx * 20, c.y + a.ny * 20, x, y))
  }

  function bat(m, c, a) {
    const hx = c.x + a.nx * 26
    const hy = c.y + a.ny * 26
    play("bat")
    emit(FX.ringFx(hx, hy, 30, 0.25))
    const target = g.moles.filter(o => !o.dead && o.id !== m.id).map(o => ({o, d: Math.hypot(o.x - hx, o.y - BODY - hy)})).filter(q => q.d < 32).sort((p, q) => p.d - q.d)[0]
    if (!target) return
    const o = target.o
    hurt(o, 30, m.id)
    knock(o, a.nx * 760, Math.min(a.ny, -0.3) * 760)
    emit(FX.dazeFx(o.x, o.y - BODY))
  }

  function teleport(m, p) {
    const ok = p.x > 20 && p.x < T.w - 20 && p.y > 40 && p.y < g.liquid - 30 &&
      ![[0, 0], [0, -BODY], [0, -34], [-10, -BODY], [10, -BODY], [0, -6]].some(([dx, dy]) => isSolid(T, p.x + dx, p.y + dy))
    if (!ok) {
      say(m, pick(LINES.teleportFail))
      play("illegal")
      return false
    }
    emit(FX.sparkleFx(m.x, m.y - BODY))
    Object.assign(m, {x: p.x, y: p.y, vx: 0, vy: 0, air: true})
    emit(FX.sparkleFx(m.x, m.y - BODY))
    play("teleport")
  }

  /* ---------- Physics ---------- */

  function stepMole(m, h) {
    if (m.dead) return
    m.squash = Math.max(0, (m.squash || 0) - h * 4)
    // A burrowing mole goes where it digs (stepDig), not down into its own fresh tunnel.
    if (g.phase === "dig" && m.id === g.active) return
    if (m.air) fall(m, h)
    else stand(m, h)
    if (m.y - BODY > g.liquid) drown(m)
  }

  function stand(m, h) {
    const canMove = m.id === g.active && (g.phase === "aim" || g.phase === "retreat") && !(g.phase === "aim" && g.shotsLeft) && !paused
    if (canMove && walking) {
      walk(m, walking, h)
      if (T.slippery) m.slip = walking * 72
    } else if (Math.abs(m.slip || 0) > 6) {
      // Snow and ice are slippery: keep sliding after you stop.
      walk(m, Math.sign(m.slip), h, Math.abs(m.slip), false)
      m.slip *= 1 - h * (matAt(m.x, m.y + 2) === M.ICE ? 0.8 : 3)
    } else {
      m.walkT = 0
      m.slip = 0
    }
    if (canMove && jumpQueued) {
      // (A second tap in the air turns it into a backflip: see jump.)
      jumpQueued = false
      Object.assign(m, {vx: m.face * 175, vy: -330 * jumpK(), air: true, squash: 0.6})
      play("voice", {pitch: m.pitch, syl: 1, mood: "hup"})
      return
    }
    if (!isSolid(T, m.x, m.y + 1) && !isSolid(T, m.x - 5, m.y + 1) && !isSolid(T, m.x + 5, m.y + 1)) Object.assign(m, {air: true, vx: 0, vy: 0})
  }

  function fall(m, h) {
    m.vy += gv() * h
    const nx = m.x + m.vx * h
    const ny = m.y + m.vy * h
    // Sideways into a wall.
    const side = Math.sign(m.vx)
    if (side && (isSolid(T, nx + side * 10, m.y - BODY) || isSolid(T, nx + side * 10, m.y - 30) || nx < 6 || nx > T.w - 6)) m.vx = -m.vx * 0.3
    else m.x = nx
    if (m.vy < 0 && isSolid(T, m.x, ny - 36)) {
      m.vy = 0
      return
    }
    if (m.vy < 0 || !(isSolid(T, m.x, ny) || isSolid(T, m.x - 5, ny) || isSolid(T, m.x + 5, ny))) {
      m.y = ny
      return
    }
    const impact = m.vy
    const under = matAt(m.x, ny)
    if (under === M.CAP && impact > 120) {
      // Mushroom caps are springy.
      m.vy = -Math.max(impact * 0.9, 430)
      m.squash = 0.8
      play("bounce", 1)
    } else if (m.knocked && impact > 260) {
      m.vy = -impact * 0.3
      m.vx *= 0.55
      play("bounce", Math.min(1, impact / 700))
    } else {
      // Land. Sand breaks a fall.
      if (impact > 540 && !(T.soft && under === M.SOIL)) hurt(m, Math.round((impact - 540) * 0.08), null)
      let k = 0
      while (isSolid(T, m.x, m.y) && k++ < 30) m.y -= 1
      if (T.slippery) m.slip = m.vx * 0.7
      Object.assign(m, {vx: 0, vy: 0, air: false, knocked: false, squash: Math.min(1, impact / 700)})
    }
  }

  /**
   * Walking over ground: the height at column tx starting from y, climbing at most `climb`
   * and stepping down at most `drop`. Null if a wall is in the way; air: nothing underfoot.
   */
  function groundAt(tx, y, climb, drop) {
    let ty = Math.round(y)
    let k = 0
    while (isSolid(T, tx, ty) && k <= climb) { ty--; k++ }
    if (isSolid(T, tx, ty)) return null
    let d = 0
    while (!isSolid(T, tx, ty + 1) && d < drop) { ty++; d++ }
    return {y: ty, air: !isSolid(T, tx, ty + 1)}
  }

  function walk(m, dir, h, speed = 72, turn = true) {
    if (turn) m.face = dir
    m.walkT = (m.walkT || 0) + h
    const nx = m.x + dir * speed * h
    const tx = Math.round(nx)
    if (tx === Math.round(m.x)) {
      m.x = nx
      return
    }
    if (tx < 8 || tx > T.w - 8) return
    const ground = groundAt(tx, m.y, 12, 0)
    if (!ground || isSolid(T, tx, ground.y - 34) || isSolid(T, tx + dir * 9, ground.y - BODY)) return
    // Step down slopes; walk off ledges.
    const step = groundAt(tx, ground.y, 0, 10)
    m.x = nx
    m.y = step.y
    if (step.air) Object.assign(m, {air: true, vx: dir * 50, vy: 0})
  }

  function groundNormal(x, y) {
    let gx = 0
    let gy = 0
    for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) if (isSolid(T, x + ox, y + oy)) { gx -= ox; gy -= oy }
    const l = Math.hypot(gx, gy)
    return l ? {x: gx / l, y: gy / l} : {x: 0, y: -1}
  }

  // A shot's step: "fly" (carry on), "boom" (explode here) or "gone".
  function stepShot(s, h) {
    s.age += h
    if (s.fuse != null) {
      s.fuse -= h
      if (s.fuse <= 0) return "boom"
    }
    if (s.y > g.liquid + 4) {
      splash(s.x)
      return "gone"
    }
    if (s.kind === "hedgehog") return stepHedgehog(s, h)
    if (s.wind) s.vx += g.wind * 140 * h
    s.vy += gv() * h
    if (s.kind === "lavabomb" && Math.random() < 0.6) emit(FX.emberFx(s.x, s.y))
    if (s.smoke != null) {
      s.smoke += h
      if (s.smoke > 0.025) {
        s.smoke = 0
        emit(FX.smokePuff(s.x, s.y))
      }
    }
    if (s.spin != null) s.spin += s.vx * h * 0.05
    if (s.rest) {
      if (!isSolid(T, s.x, s.y + 6)) s.rest = false
      else { s.vx = s.vy = 0; return "fly" }
    }
    const px = s.x
    const py = s.y
    s.x += s.vx * h
    s.y += s.vy * h
    if (s.x < -150 || s.x > T.w + 150 || s.y > H + 20) return "gone"
    const impact = !s.bounce
    if (impact && s.age > 0.04 && g.moles.some(m => !m.dead && !(m.id === s.from && s.age < 0.2) && Math.hypot(m.x - s.x, m.y - BODY - s.y) < R + 3)) return "boom"
    if (!isSolid(T, s.x, s.y)) return "fly"
    if (impact) return "boom"
    // Bounce off the ground; mushroom caps are springier.
    const n = groundNormal(s.x, s.y)
    s.x = px
    s.y = py
    const vn = s.vx * n.x + s.vy * n.y
    if (vn < 0) {
      const b = matAt(s.x - n.x * 3, s.y - n.y * 3) === M.CAP ? 0.95 : s.bounce
      s.vx -= (1 + b) * vn * n.x
      s.vy -= (1 + b) * vn * n.y
      s.vx *= 0.8
      if (Math.abs(vn) > 50) play("bounce", Math.min(1, Math.abs(vn) / 400))
      if (Math.hypot(s.vx, s.vy) < 35) s.rest = true
    }
    return "fly"
  }

  // The hedgehog trots along the ground, hops the first wall it meets and turns at the next.
  function stepHedgehog(s, h) {
    if (s.air) {
      s.vy += gv() * h
      const nx = s.x + s.vx * h
      const ny = s.y + s.vy * h
      if (isSolid(T, nx, s.y - 8) || nx < 4 || nx > T.w - 4) s.vx = -s.vx * 0.3
      else s.x = nx
      if (s.vy > 0 && isSolid(T, s.x, ny)) {
        while (isSolid(T, s.x, s.y)) s.y--
        Object.assign(s, {air: false, vx: 0, vy: 0})
      } else s.y = ny
      return "fly"
    }
    const nx = s.x + s.dir * 85 * h
    const tx = Math.round(nx)
    if (tx !== Math.round(s.x)) {
      const ground = tx < 4 || tx > T.w - 4 ? null : groundAt(tx, s.y, 14, 14)
      if (!ground) {
        s.bumps += 1
        if (s.bumps % 2) Object.assign(s, {vy: -300, vx: s.dir * 90, air: true})
        else s.dir = -s.dir
        return "fly"
      }
      s.y = ground.y
      if (ground.air) Object.assign(s, {air: true, vx: s.dir * 85, vy: 0})
    }
    s.x = nx
    if (Math.random() < h * 0.6) play("voice", {pitch: 1400, syl: 1, mood: "hup"})
    return "fly"
  }

  function boom(s) {
    for (let i = 0; i < (s.split || 0); i++) {
      shots.push({kind: "bomblet", x: s.x, y: s.y - 6, vx: (Math.random() - 0.5) * 420, vy: -260 - Math.random() * 220, radius: 26, damage: 22, from: s.from, age: 0})
    }
    explode(s.x, s.y, s.radius, s.damage, s.from, {ignite: s.ignite})
    if (s.ignite) play("ignite")
  }

  // Mines, crates, graves: fall, land, sit. Returns false once sunk.
  function stepThing(o, h, landSound) {
    if (!o.air) {
      if (!isSolid(T, o.x, o.y + 1)) Object.assign(o, {air: true, vx: 0, vy: 0})
    } else {
      if (o.chute) {
        o.vy = 230
        o.x += Math.sin(clock * 1.5 + o.y / 50) * 12 * h + g.wind * 20 * h
      } else o.vy += gv() * h
      const nx = o.x + (o.vx || 0) * h
      if (!isSolid(T, nx, o.y - 4) && nx > 4 && nx < T.w - 4) o.x = nx
      else o.vx = -(o.vx || 0) * 0.3
      const ny = o.y + o.vy * h
      if (o.vy >= 0 && isSolid(T, o.x, ny)) {
        while (isSolid(T, o.x, o.y)) o.y--
        if (o.vy > 200 && landSound) play(landSound)
        Object.assign(o, {vx: 0, vy: 0, air: false, chute: false})
      } else o.y = ny
    }
    return o.y <= g.liquid
  }

  const sink = o => {
    splash(o.x, false)
    return false
  }

  /** Step every item of a list, dropping the ones step says are finished. */
  // Steps a copy, since a step may add items or remove others (a blast bursts crates). An item that
  // something else already removed is left alone.
  function stepAll(items, step) {
    for (const o of [...items]) {
      if (step(o) !== false) continue
      const i = items.indexOf(o)
      if (i >= 0) items.splice(i, 1)
    }
  }

  function tick(dt) {
    const sub = 4
    const h = dt / sub
    for (let i = 0; i < sub; i++) {
      for (const m of g.moles) stepMole(m, h)
      stepAll(shots, s => {
        const r = stepShot(s, h)
        if (r === "boom") boom(s)
        return r === "fly"
      })
      stepAll(g.mines, mn => {
        if (!stepThing(mn, h, "bounce")) return sink(mn)
        if (mn.trigger == null && mn.armAt <= clock && !mn.air && g.moles.some(m => !m.dead && Math.hypot(m.x - mn.x, m.y - mn.y) < 30)) {
          mn.trigger = clock + 1.1
          mn.beep = 0
        }
        if (mn.trigger == null) return
        mn.beep = (mn.beep || 0) - h
        if (mn.beep <= 0) { play("beep"); mn.beep = 0.18 }
        if (clock < mn.trigger) return
        explode(mn.x, mn.y - 4, 44, 40, null)
        return false
      })
      stepAll(g.crates, c => {
        if (!stepThing(c, h, "thud")) return sink(c)
        const m = g.moles.find(x => !x.dead && Math.hypot(c.x - x.x, c.y - 13 - (x.y - BODY)) < 28)
        if (m) pickUp(m, c)
      })
      stepAll(g.graves, gr => stepThing(gr, h) || gr.y <= g.liquid + 10)
      stepAll(pieces, p => stepPiece(p, h, true))
    }
    stepAll(later, e => {
      if (clock < e.at) return
      e.fn()
      return false
    })
    // Rising water.
    if (g.liquid > g.liquidTarget) {
      g.liquid = Math.max(g.liquidTarget, g.liquid - 22 * dt)
      T.liquid = g.liquid
      for (const m of g.moles) if (!m.dead && m.y - BODY > g.liquid) drown(m)
    }

    switch (g.phase) {
      case "aim": {
        g.timer -= dt
        if (g.timer < 5.5 && !g.hurried) {
          g.hurried = true
          const m = activeMole()
          if (m) say(m, pick(LINES.hurry))
        }
        if (g.timer <= 5 && Math.floor(g.timer + dt) !== Math.floor(g.timer)) play("tick")
        if (g.timer <= 0 || !activeMole()) endTurnNow()
        break
      }
      case "retreat":
        g.retreat -= dt
        if (g.retreat <= 0 || !activeMole()) endTurnNow()
        break
      case "dig":
        stepDig(dt)
        break
      case "settle":
        if (!quiet()) quietSince = 0
        else if (!quietSince) quietSince = clock
        else if (clock - quietSince > 0.45) {
          quietSince = 0
          afterSettle()
        }
        break
      case "drop":
        if ((!g.crates.some(c => c.air) && g.liquid <= g.liquidTarget && quiet()) || clock > g.dropUntil) {
          // Rising water or a bursting crate can take a team's last mole between turns.
          const a = alive("a").length
          const b = alive("b").length
          if (!a || !b) finish(!a && !b ? "draw" : a ? "a" : "b")
          else startTurn()
        }
        break
      default:
        break
    }
  }

  function stepDig(dt) {
    const m = activeMole()
    const d = g.dig
    if (!m || !d) { g.phase = "aim"; return }
    const step = 120 * dt
    d.left -= step
    d.sound -= dt
    const nx = m.x + d.nx * step
    const ny = m.y + d.ny * step
    if (d.left > 0 && nx >= 20 && nx <= T.w - 20 && ny - BODY >= 30 && ny - BODY <= g.liquid - 26) {
      m.x = nx
      m.y = ny
      repaint(carve(T, m.x, m.y - BODY, 22))
      if (d.sound <= 0) {
        play("dig")
        d.sound = 0.2
        emit(FX.dirtFx(m.x + d.nx * 20, m.y - BODY + d.ny * 20, debrisColor(P, M.SOIL)))
      }
      // Remember the tunnel every few steps, so a reload digs the same one.
      d.acc += step
      if (d.acc > 12) {
        d.acc = 0
        keepCrater([Math.round(m.x), Math.round(m.y - BODY), 22], m.id)
      }
      return
    }
    keepCrater([Math.round(m.x), Math.round(m.y - BODY), 22], m.id)
    g.dig = null
    Object.assign(m, {air: true, vx: 0, vy: 0})
    g.phase = "aim"
    updateControls()
  }

  /* ---------- Drawing ---------- */

  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    if (g && !paused && !card.shown) {
      clock += dt
      if (!driving()) watchTick(dt)
      else if (g.phase !== "over" || shots.length || fx.length) tick(dt)
      for (const f of fx) FX.stepFx(f, dt, gv())
      fx = fx.filter(f => f.life < f.max)
      if (fx.length > 700) fx.splice(0, fx.length - 700)
      floats = floats.filter(f => clock - f.t0 < (f.big ? 3 : 1.5))
      shake *= Math.pow(0.02, dt)
    }
    if (linked && g && driving() && !paused && now - lastSent > 50) sendState()
    liveControls()
    // Behind the pause card nothing moves: redraw only when the size or theme changes, or once a second.
    const still = paused || card.shown
    const key = still ? `${canvas.width}x${canvas.height}|${pageBg}|${P && P.night}` : ""
    if (!still || key !== stillKey || now - stillAt > 1000) {
      draw(now / 1000, paused ? 0 : dt)
      stillKey = key
      stillAt = now
    }
    requestAnimationFrame(frame)
  }
  let stillKey = ""
  let stillAt = 0

  function draw(t, dt) {
    const {s, ox, oy, dpr} = view
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = P && P.night ? "#000" : pageBg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (!g || !T) return
    if (oy > 70 * dpr) {
      ctx.fillStyle = P.night ? "#8a8f98" : "#6b6f6c"
      ctx.font = `500 ${15 * dpr}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.fillText("Turn the phone sideways for a bigger map", canvas.width / 2, oy / 2)
    }
    const sx = shake > 0.5 ? (Math.random() - 0.5) * shake : 0
    const sy = shake > 0.5 ? (Math.random() - 0.5) * shake : 0
    ctx.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, T.w, H)
    ctx.clip()
    const px = dpr / s // one CSS pixel in world units
    const night = P.night
    const ct = clock

    // The world, back to front.
    ctx.drawImage(bg, 0, 0)
    drawClouds(ctx, T.w, clouds, P, g.wind, dt)
    drawFalls(ctx, T, g.liquid, P, t)
    ctx.drawImage(terrainCanvas, 0, 0)
    for (const p of pieces) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.ang)
      ctx.drawImage(p.sprite, p.ox, p.oy)
      ctx.restore()
    }
    for (const gr of g.graves) drawGrave(ctx, gr, teamColors[gr.team], night)
    for (const c of g.crates) drawCrate(ctx, c, night, ct)
    for (const mn of g.mines) drawMine(ctx, mn, night, ct)
    const act = activeMole()
    const aimPt = driving() ? aimAt() : remoteAim
    const aimInfo = !act ? null : driving() ? (aimPt ? aimVector(aimPt.x, aimPt.y) : null) : remoteAim && remoteAim.info
    const w = curWeapon()
    const aiming = act && g.phase === "aim"
    // The active mole goes last, holding its weapon and pointing it.
    const living = g.moles.filter(m => !m.dead)
    for (const m of [...living.filter(m => m !== act), ...(act ? [act] : [])]) {
      const pose = m !== act ? {aim: null} : {
        aim: aiming && aimInfo && (w.aim === "power" || w.aim === "dir") ? aimInfo.angle : aiming ? (m.face > 0 ? -0.35 : Math.PI + 0.35) : null,
        weapon: aiming ? w.id : null,
      }
      drawMole(ctx, {...m, ...pose}, teamColors[m.team], L, ct)
    }
    for (const m of living) FX.drawStatus(ctx, m, m.y - BODY, night, t)
    for (const sh of shots) drawShot(ctx, sh, night, ct, 12 * px)
    FX.drawFx(ctx, fx, night)
    drawLiquid(ctx, T.w, g.liquid, P, T.lava, t)
    if (g.storm) FX.drawStorm(ctx, T.w, H, g.wind, night, t)
    drawAmbient(ctx, T.w, P, amb, g.wind, dt, t)

    // Over it: tags, aim, speech, floating text.
    for (const m of living) drawTag(ctx, m, teamColors[m.team], px, night, aiming && m === act, t)
    if (aiming) drawAim(ctx, centre(act), aimInfo, w, aimPt, teamColors[act.team].fill, px, night)
    for (const m of g.moles) {
      if (m.talk && m.talk.until > ct && (!m.dead || m.dying)) {
        drawBubble(ctx, m.x, Math.max(m.y - 50 - 34 * px, 82 * px), m.talk.text, px, night, Math.min(1, (m.talk.until - ct) * 3))
      }
    }
    for (const f of floats) drawFloat(ctx, f, (ct - f.t0) / (f.big ? 3 : 1.5), px, night)
    ctx.restore()

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    drawHud(ctx, canvas.width, dpr, night, hudModel(), t)
  }

  // What the top panel shows.
  function hudModel() {
    const over = g.phase === "over"
    const retreat = g.phase === "retreat"
    return {
      teams: TEAMS.map(team => ({
        name: nameOf(team),
        alive: alive(team).length,
        of: PER_TEAM,
        health: alive(team).reduce((s, m) => s + Math.max(0, m.hp), 0) / (PER_TEAM * 100),
        color: teamColors[team].fill,
        playing: g.turn === team && !over,
      })),
      over,
      clock: {
        secs: g.phase === "aim" ? g.timer : retreat ? g.retreat : null,
        color: retreat ? "#ff9b2f" : teamColors[g.turn].fill,
        ink: retreat ? "#ff9b2f" : g.timer < 5.5 ? "#ff453a" : null,
      },
      wind: g.wind,
      banner: g.turnNo >= SUDDEN_DEATH ? "Water rising" : null,
    }
  }

  /* ---------- Layout & input ---------- */

  function layout() {
    // At 2x the map's own pixels already land about one to one on the screen; 3x would fill more than
    // twice the pixels every frame for art that can't get sharper.
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const {w: Wp, h: Hp} = arenaSize()
    canvas.width = Math.round(Wp * dpr)
    canvas.height = Math.round(Math.max(10, Hp) * dpr)
    canvas.style.width = Wp + "px"
    canvas.style.height = Math.max(10, Hp) + "px"
    const W = T ? T.w : 1400
    const s = Math.min(Wp / W, Hp / H)
    view = {s: s * dpr, dpr, ox: ((Wp - W * s) / 2) * dpr, oy: ((Hp - H * s) / 2) * dpr}
    arena.classList.toggle("landscape", Wp > Hp)
  }

  const toWorld = (cx, cy) => {
    const r = canvas.getBoundingClientRect()
    return {x: ((cx - r.left) * view.dpr - view.ox) / view.s, y: ((cy - r.top) * view.dpr - view.oy) / view.s}
  }

  // Aiming can start as soon as the turn does; Fire waits for a shotgun's second barrel.
  const canDrag = () => g && driving() && g.phase === "aim" && !paused && !card.shown && menu.hidden && activeMole()
  const canAim = () => canDrag() && !(g.shotsLeft && clock < g.shotReadyAt)
  /** Where the aim points in the world: it moves with the mole. */
  function aimAt() {
    if (!aim) return null
    if (aim.spot) return aim
    const m = activeMole()
    if (!m) return null
    const c = centre(m)
    return {x: c.x + aim.dx, y: c.y + aim.dy}
  }
  function setAim(p) {
    const w = curWeapon()
    const m = activeMole()
    if (w.aim === "target") aim = {spot: true, x: p.x, y: p.y}
    else if (w.aim === "place") {
      m.face = p.x >= m.x ? 1 : -1
      aim = null
    } else if (w.aim === "power" || w.aim === "dir") {
      const c = centre(m)
      aim = {dx: p.x - c.x, dy: p.y - c.y}
      if (Math.abs(aim.dx) > 4) m.face = aim.dx > 0 ? 1 : -1
    }
  }
  /** What Fire would do now, or null if it can't. */
  function fireReady() {
    if (!canAim()) return null
    const w = curWeapon()
    if (w.aim === "place") return {}
    const p = aimAt()
    if (!p) return null
    if (w.aim === "target") return {target: {x: p.x, y: p.y}}
    if (w.aim !== "power" && w.aim !== "dir") return null
    const a = aimVector(p.x, p.y)
    if (!a || a.screen < 24 || (w.aim === "power" && a.power < 0.05)) return null
    return {a}
  }
  function fireNow() {
    unlockAudio()
    const f = fireReady()
    if (!f) return
    dragging = false
    if (f.target) aim = null
    fire(f.a || null, f.target)
  }

  /* Playing another mole, when the setting allows: before this one has moved or fired. */
  const choosable = () => alive(g.turn).filter(m => !m.frozen)
  const canSwitch = () => gp.pick === "choose" && canDrag() && !g.moved && !g.dealt.fired && !g.shotsLeft && choosable().length > 1
  function switchTo(m) {
    if (!m || m.id === g.active) return
    g.active = m.id
    const team = g.moles.filter(x => x.team === g.turn)
    g.next[g.turn] = (team.indexOf(m) + 1) % team.length
    aim = null
    walking = 0
    say(m, pick(LINES.start))
    updateControls()
  }
  function nextMole() {
    if (!canSwitch()) return
    const list = choosable()
    const i = list.findIndex(m => m.id === g.active)
    switchTo(list[(i + 1) % list.length])
  }
  // A tap on one of your other moles plays that one.
  function tapMole(p) {
    if (!canSwitch()) return false
    const m = choosable().find(x => x.id !== g.active && Math.hypot(p.x - x.x, p.y - (x.y - BODY)) < 30)
    if (!m) return false
    switchTo(m)
    return true
  }
  const moved = () => { if (g && g.phase === "aim") g.moved = true }

  canvas.addEventListener("pointerdown", e => {
    unlockAudio()
    if (!g || paused || card.shown) return
    if (!menu.hidden) { closeMenu(); return }
    // Tap during the retreat to set off your hedgehog early.
    if (!driving()) return
    if (g.phase === "retreat" || g.phase === "settle") {
      const hog = shots.find(s => s.kind === "hedgehog" && s.from === g.active)
      if (hog) { hog.fuse = 0; return }
    }
    if (!canDrag()) return
    const p = toWorld(e.clientX, e.clientY)
    if (tapMole(p)) return
    // Dragging only aims: nothing goes off until Fire.
    setAim(p)
    dragging = true
    try { canvas.setPointerCapture(e.pointerId) } catch {}
    e.preventDefault()
  })
  canvas.addEventListener("pointermove", e => {
    if (!dragging || !canDrag()) return
    setAim(toWorld(e.clientX, e.clientY))
  })
  const endDrag = () => { dragging = false }
  canvas.addEventListener("pointerup", endDrag)
  canvas.addEventListener("pointercancel", endDrag)

  $("#mo-fire").addEventListener("click", fireNow)
  $("#mo-switch").addEventListener("click", () => { unlockAudio(); nextMole() })

  const hold = (el, dir) => {
    const stop = () => { if (walking === dir) walking = 0 }
    el.addEventListener("pointerdown", e => {
      unlockAudio()
      if (!driving()) return
      walking = dir
      moved()
      try { el.setPointerCapture(e.pointerId) } catch {}
      e.preventDefault()
    })
    el.addEventListener("pointerup", stop)
    el.addEventListener("pointercancel", stop)
    el.addEventListener("lostpointercapture", stop)
  }
  hold($("#mo-left"), -1)
  hold($("#mo-right"), 1)
  // Tap to hop forward; tap again quickly for a high backflip.
  function jump() {
    if (!g || !driving()) return
    unlockAudio()
    const m = activeMole()
    if (!m || !(g.phase === "aim" || g.phase === "retreat") || g.shotsLeft) return
    const now = performance.now()
    if (m.air) {
      if (now - jumpAt < 350 && !m.flipped) {
        m.flipped = true
        m.vx = -m.face * 80
        m.vy = -470 * jumpK()
      }
      return
    }
    m.flipped = false
    moved()
    jumpQueued = true
    jumpAt = now
  }
  $("#mo-jump").addEventListener("click", jump)
  $("#mo-weapon").addEventListener("click", () => {
    unlockAudio()
    if (menu.hidden) openMenu()
    else closeMenu()
  })

  // For testing in a browser (?debug): reach into the running game.
  if (new URLSearchParams(location.search).has("debug")) window.__mo = {get g() { return g }, get T() { return T }, get pieces() { return pieces }, explode: (...a) => explode(...a), setAim, fireNow}

  /* ---------- Weapon menu ---------- */

  function openMenu() {
    if (!g || !driving() || g.phase !== "aim" || g.shotsLeft) return
    const team = g.turn
    const grid = menu.querySelector(".mo-grid")
    grid.innerHTML = ""
    for (const w of WEAPONS) {
      const b = document.createElement("button")
      b.type = "button"
      b.className = "mo-wpn"
      const a = g.ammo[team][w.id]
      const blocked = w.sky && T.ceiling
      b.disabled = blocked || (a !== -1 && a <= 0)
      b.setAttribute("aria-pressed", String(g.weapon[team] === w.id))
      b.innerHTML = `${icon(w.id)}<span class="mo-name"></span><span class="mo-count"></span>`
      b.querySelector(".mo-name").textContent = w.name
      b.querySelector(".mo-count").textContent = w.id === "skip" ? "" : a === -1 ? "∞" : String(a)
      if (blocked) b.title = "No sky in a cave"
      b.addEventListener("click", () => {
        if (w.id === "skip") {
          closeMenu()
          g.weapon[team] = "skip"
          fire(null)
          g.weapon[team] = "rocket"
          updateControls()
          return
        }
        if (weapon(g.weapon[team]).aim !== w.aim) aim = null
        g.weapon[team] = w.id
        closeMenu()
        updateControls()
      })
      grid.appendChild(b)
    }
    menu.querySelectorAll(".mo-fuse button").forEach(b => {
      b.setAttribute("aria-pressed", String(+b.dataset.fuse === g.fuse[team]))
    })
    menu.hidden = false
  }
  function closeMenu() { menu.hidden = true }
  menu.querySelectorAll(".mo-fuse button").forEach(b => b.addEventListener("click", () => {
    g.fuse[g.turn] = +b.dataset.fuse
    menu.querySelectorAll(".mo-fuse button").forEach(x => x.setAttribute("aria-pressed", String(x === b)))
    updateControls()
  }))
  $("#mo-menu-close").addEventListener("click", closeMenu)

  function updateControls() {
    if (!g) return
    const watching = !driving()
    const can = !watching && (g.phase === "aim" || g.phase === "retreat")
    $("#mo-left").disabled = !can
    $("#mo-right").disabled = !can
    $("#mo-jump").disabled = !can
    const w = curWeapon()
    const a = g.ammo[g.turn][w.id]
    const btn = $("#mo-weapon")
    btn.disabled = watching || g.phase !== "aim" || !!g.shotsLeft
    btn.innerHTML = `${icon(w.id)}<span class="mo-wname"></span>${a === -1 ? "" : `<span class="mo-count"></span>`}`
    if (a !== -1) btn.querySelector(".mo-count").textContent = String(a)
    btn.querySelector(".mo-wname").textContent = w.fuse ? `${w.name} · ${g.fuse[g.turn]}s` : w.name
    controls.dataset.team = g.turn
    const fireBtn = $("#mo-fire")
    fireBtn.hidden = watching
    fireBtn.disabled = !fireReady()
    fireBtn.textContent = w.aim === "place" ? "Drop" : w.id === "teleport" ? "Go" : "Fire"
    const sw = $("#mo-switch")
    sw.hidden = watching || gp.pick !== "choose"
    sw.disabled = !canSwitch()
    const hint = $("#mo-hint")
    const said = hint.textContent
    hint.textContent = hintText(w, watching)
    // A new hint shows again, then fades.
    if (hint.textContent !== said) { hint.style.animation = "none"; void hint.offsetWidth; hint.style.animation = "" }
    controlsLive = liveKey()
    if (!menu.hidden && g.phase !== "aim") closeMenu()
  }
  function hintText(w, watching) {
    if (g.phase === "over") return ""
    if (watching) return `${nameOf(g.turn)} is playing on the other phone`
    if (g.phase === "aim") {
      if (g.shotsLeft) return "One more shot: aim, then Fire."
      return (HINTS[w.aim] || "") + (canSwitch() ? " Tap another of your moles to play it." : "")
    }
    if (g.phase === "retreat") return shots.some(s => s.kind === "hedgehog") ? "Run! Tap the map to set off the hedgehog." : "Run for cover!"
    return ""
  }

  // Fire and switch follow the aim and the clock: check them every frame, touch the page only on change.
  let controlsLive = ""
  const liveKey = () => (g ? `${!!fireReady()}|${canSwitch()}|${g.phase}` : "")
  function liveControls() {
    if (g && driving() && liveKey() !== controlsLive) updateControls()
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (!menu.hidden) closeMenu()
      else setPaused(!paused)
      return
    }
    if (!g || paused || card.shown || !driving()) return
    // Keys on a computer: arrows or A/D walk, Space (or up, W) jumps, Enter (or F) fires, Q picks a
    // weapon, Tab plays another mole.
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (e.repeat && k !== "ArrowLeft" && k !== "ArrowRight" && k !== "a" && k !== "d") { e.preventDefault(); return }
    // A round button clicked with the mouse keeps focus; Space or Enter mustn't press it as well.
    if (controls.contains(document.activeElement)) document.activeElement.blur()
    if (k === "ArrowLeft" || k === "a") { walking = -1; moved() }
    else if (k === "ArrowRight" || k === "d") { walking = 1; moved() }
    else if (k === " " || k === "ArrowUp" || k === "w") { e.preventDefault(); jump() }
    else if (k === "Enter" || k === "f") { e.preventDefault(); fireNow() }
    else if (k === "q" && !$("#mo-weapon").disabled) $("#mo-weapon").click()
    else if (k === "Tab" && gp.pick === "choose") { e.preventDefault(); nextMole() }
  })
  document.addEventListener("keyup", e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (((k === "ArrowLeft" || k === "a") && walking === -1) || ((k === "ArrowRight" || k === "d") && walking === 1)) walking = 0
  })

  /* ---------- Card, maps, theme ---------- */

  const card = setupArena({
    onPause: () => setPaused(true),
    onResume: () => setPaused(false),
    onNew() {
      newGame(gp.map)
      card.hide()
      paused = false
      last = performance.now()
      if (linked) sendSync("new")
    },
    onResetMatch() {
      match.score = [0, 0]
      store(KEY.match, match)
      if (linked) link.send({t: "mo-score", score: match.score})
      showCard()
    },
    save,
    gamesButton: true,
  })

  function renderMaps() {
    extra.hidden = false
    extra.innerHTML = `<p class="mo-maps-label">Map for the next game</p><div class="mo-maps" role="radiogroup" aria-label="Map"></div>`
    const box = extra.querySelector(".mo-maps")
    for (const m of [{id: "random", name: "Surprise me"}, ...MAPS]) {
      const b = document.createElement("button")
      b.type = "button"
      b.className = `mo-map mo-map-${m.id}`
      b.setAttribute("role", "radio")
      b.setAttribute("aria-checked", String((gp.map || "random") === m.id))
      b.textContent = m.name
      b.addEventListener("click", () => {
        gp.map = m.id
        savePrefs()
        box.querySelectorAll(".mo-map").forEach(x => x.setAttribute("aria-checked", String(x === b)))
      })
      box.appendChild(b)
    }
    // Who plays each turn: the next mole in line, or any mole you pick (tap it, or the switch button).
    extra.insertAdjacentHTML("beforeend", `<p class="mo-maps-label">Each turn</p><div class="mo-maps mo-pick" role="radiogroup" aria-label="Each turn"></div>`)
    const pickBox = extra.querySelector(".mo-pick")
    for (const [id, name] of [["turns", "Moles take turns"], ["choose", "You pick the mole"]]) {
      const b = document.createElement("button")
      b.type = "button"
      b.className = "mo-map"
      b.setAttribute("role", "radio")
      b.setAttribute("aria-checked", String((gp.pick || "turns") === id))
      b.textContent = name
      b.addEventListener("click", () => {
        gp.pick = id
        savePrefs()
        pickBox.querySelectorAll(".mo-map").forEach(x => x.setAttribute("aria-checked", String(x === b)))
        updateControls()
      })
      pickBox.appendChild(b)
    }
  }

  function showCard() {
    renderMaps()
    if (g && g.result) {
      card.show({
        title: g.result === "draw" ? "Nobody left standing" : `${nameOf(g.result)} wins`,
        sub: `Match ${nameOf("a")} ${match.score[0]}, ${nameOf("b")} ${match.score[1]}.`,
        canResume: false,
      })
    } else {
      card.show({
        title: pauseReason === "resume" ? "Game in progress" : "Paused",
        sub: g ? `${mapInfo(g.map).name}. ${nameOf(g.turn)} to play.` : "",
        canResume: !!g,
      })
    }
  }

  function setPaused(p, reason = "paused", fromNet = false) {
    if (g && g.result && !p) return
    if (linked && !fromNet && paused !== p) link.send({t: "mo-pause", p})
    paused = p
    pauseReason = reason
    dragging = false
    walking = 0
    closeMenu()
    if (p) showCard()
    else card.hide()
    last = performance.now()
  }

  onThemeChange(() => {
    if (!T) return
    readColors()
    paintAll()
  })
  setupThemePicker(preview)
  applyTheme()

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused && g && !g.result) setPaused(true)
    save()
  })

  /* ---------- Two phones ---------- */

  // The playing phone sends what the other needs to draw the turn about 20 times a second:
  // positions, new craters, new particles and floating text, sounds and its aim. When the
  // turn passes, it sends the turn-start snapshot and the other phone carries on from it.
  function sendState() {
    lastSent = performance.now()
    // Particles and floating text go once each: mark them as sent.
    const unsent = items => items.filter(f => !f.n).map(f => {
      f.n = 1
      return f
    })
    const newFx = unsent(fx).map(({n, ...f}) => f)
    const newFloats = unsent(floats).map(({x, y, text, color, t0, big}) => [r1(x), r1(y), text, color, r2(clock - t0), big ? 1 : 0])
    const craters = g.craters.slice(sentCraters)
    const from = sentCraters
    sentCraters = g.craters.length
    const left = at => r2(Math.max(0, (at || 0) - clock))
    link.send({
      t: "mo",
      seed: g.seed,
      g: {storm: !!g.storm, turn: g.turn, active: g.active, phase: g.phase, timer: r2(g.timer), retreat: r2(g.retreat), wind: g.wind, liquid: r1(g.liquid), liquidTarget: g.liquidTarget, weapon: g.weapon, fuse: g.fuse, shotsLeft: g.shotsLeft, turnNo: g.turnNo, ammo: g.ammo},
      m: g.moles.map(m => [r1(m.x), r1(m.y), Math.round(m.hp), m.face, +!!m.dead, +!!m.air, +(m.walkT > 0), r2(m.squash || 0), left(m.hurtT), m.talk && m.talk.until > clock ? [m.talk.text, left(m.talk.until)] : 0, +!!m.dying, m.frozen || 0, m.burn || 0]),
      s: shots.map(x => [x.kind, r1(x.x), r1(x.y), r1(x.vx), r1(x.vy), r2(x.spin || 0), x.dir || 0, x.fuse == null ? null : r2(x.fuse), +!!x.air]),
      mi: g.mines.map(x => [r1(x.x), r1(x.y), left(x.armAt), x.trigger == null ? -1 : left(x.trigger)]),
      cr: g.crates.map(x => [r1(x.x), r1(x.y), x.kind, x.item, +!!x.chute]),
      gr: g.graves.map(x => [r1(x.x), r1(x.y), x.team]),
      k: craters.length ? [from, craters] : 0,
      fx: newFx.length ? newFx : 0,
      fl: newFloats.length ? newFloats : 0,
      snd: netSounds.length ? netSounds : 0,
      sh: r1(shake),
      a: activeMole() && aimAt() && g.phase === "aim" ? (({x, y}) => ({x: r1(x), y: r1(y), info: aimVector(x, y)}))(aimAt()) : null,
    })
    netSounds = []
  }

  // Ease drawn positions toward the latest ones, so 20 updates a second look smooth.
  const ease = (o, dt) => {
    if (o.tx == null) return
    const k = Math.min(1, dt * 16)
    o.x += (o.tx - o.x) * k
    o.y += (o.ty - o.y) * k
  }
  const moveTo = (o, x, y) => {
    if (o.tx == null || Math.hypot(x - o.x, y - o.y) > 160) { o.x = x; o.y = y }
    o.tx = x
    o.ty = y
  }
  // Keep the objects already on screen (so they ease), unless the list changed length.
  const things = (old, items, make) => {
    items = items.filter(v => Array.isArray(v) && isPoint(v[0], v[1]))
    return items.map((v, i) => {
      const o = old.length === items.length ? old[i] : make(v)
      Object.assign(o, make(v), {x: o.x, y: o.y})
      moveTo(o, v[0], v[1])
      return o
    })
  }
  const secs = v => (num(v, 0, 30) ? v : 0)

  // A frame from the playing phone. Everything in it is checked before use.
  function onStream(d) {
    if (!g || driving()) return
    // A frame still in flight from the previous game must not carve into this one.
    if (d.seed != null && d.seed !== g.seed) return
    const gs = cleanG(d.g, g)
    if (!gs) return
    Object.assign(g, gs)
    T.liquid = g.liquid
    if (Array.isArray(d.k) && Number.isInteger(d.k[0])) {
      const from = d.k[0]
      list(d.k[1], 60).forEach((c, i) => {
        if (from + i >= g.craters.length && Array.isArray(c) && isPoint(c[0], c[1]) && num(c[2], 1, 120)) addCrater(c[0], c[1], c[2])
      })
      sentCraters = g.craters.length
    }
    list(d.m, g.moles.length).forEach((v, i) => {
      const m = g.moles[i]
      const c = cleanMole(v)
      if (!c) return
      moveTo(m, c.x, c.y)
      Object.assign(m, {
        hp: c.hp, face: c.face, dead: c.dead, air: c.air, walking: c.walking, squash: c.squash, dying: c.dying, frozen: c.frozen, burn: c.burn,
        hurtT: c.hurtIn ? clock + c.hurtIn : 0,
        // A line that stopped coming fades out quickly.
        talk: c.talk ? {text: c.talk[0], until: clock + c.talk[1]} : m.talk && m.talk.until > clock + 0.3 ? {...m.talk, until: clock + 0.3} : null,
      })
    })
    shots = list(d.s, 40).map(cleanShot).filter(Boolean)
    g.mines = things(g.mines, list(d.mi, 40), ([x, y, arm, trig]) => ({x, y, armAt: clock + secs(arm), trigger: num(trig, 0, 30) ? clock + trig : null}))
    g.crates = things(g.crates, list(d.cr, 20), ([x, y, kind, item, chute]) => ({x, y, kind: kind === "health" ? "health" : "weapon", item: isWeapon(item) ? item : null, chute: !!chute}))
    g.graves = things(g.graves, list(d.gr, 20), ([x, y, team]) => ({x, y, team: team === "b" ? "b" : "a"}))
    emit(list(d.fx, 300).map(cleanFx).filter(Boolean))
    for (const v of list(d.fl, 30)) {
      if (Array.isArray(v) && isPoint(v[0], v[1]) && str(v[2], 40) && str(v[3], 40)) floats.push({x: v[0], y: v[1], text: v[2], color: v[3], t0: clock - secs(v[4]), big: !!v[5], n: 1})
    }
    for (const sd of list(d.snd, 40).map(cleanSound).filter(Boolean)) playSound(sd[0], sd[1])
    shake = Math.max(shake, num(d.sh, 0, 60) ? d.sh : 0)
    remoteAim = cleanAim(d.a)
    const key = [g.turn, g.phase, g.weapon[g.turn], g.fuse[g.turn], g.shotsLeft, JSON.stringify(g.ammo[g.turn])].join("|")
    if (key !== controlsKey) {
      controlsKey = key
      updateControls()
    }
  }

  // Between frames: ease things along and keep shots flying.
  function watchTick(dt) {
    // Pieces cut loose here fall here too; the playing phone deals any damage.
    for (let k = 0; k < 4; k++) stepAll(pieces, p => stepPiece(p, dt / 4, false))
    for (const m of g.moles) {
      ease(m, dt)
      m.walkT = m.walking ? (m.walkT || 0) + dt : 0
    }
    for (const o of [...g.mines, ...g.crates, ...g.graves]) ease(o, dt)
    for (const x of shots) {
      if (x.kind === "hedgehog" && !x.air) {
        x.x += x.dir * 85 * dt
        continue
      }
      x.vy += gv() * dt
      x.x += x.vx * dt
      x.y += x.vy * dt
      if (x.spin != null) x.spin += x.vx * dt * 0.05
    }
  }

  // This phone's team is up next: carry on from the snapshot the other phone just made.
  function takeOver(d) {
    for (const c of d.craters.slice(g.craters.length)) addCrater(...c)
    sentCraters = g.craters.length
    for (const k of ["turn", "next", "active", "wind", "turnNo", "ammo", "weapon", "fuse", "liquid", "result", "storm"]) g[k] = d[k]
    const byId = new Map(g.moles.map(m => [m.id, m]))
    for (const dm of d.moles) {
      const m = byId.get(dm.id)
      if (m) Object.assign(m, dm, {slip: 0, vx: 0, vy: 0, air: !dm.dead, tx: null, ty: null, walking: false, dying: false})
    }
    loadThings(d)
    shots = []
    pieces = []
    later = []
    remoteAim = null
    g.liquidTarget = g.liquid
    T.liquid = g.liquid
    resetTurn()
    snapshot = JSON.stringify(d)
    save()
    greet()
    updateControls()
  }

  function handOver() {
    sendState()
    link.send({t: "mo-turn", snap: snapshot})
    walking = 0
    aim = null
  }

  // Both phones start from the same snapshot: on connecting, and after a new game.
  function sendSync(why) {
    sentCraters = g.craters.length
    link.send({t: "mo-sync", snap: snapshot, names: match.names, score: match.score, why})
  }

  function takeScore(score) {
    if (goodScore(score)) match.score = [...score]
    store(KEY.match, match)
  }

  // Start over from a snapshot, both phones together.
  function resync(d) {
    restore(d)
    sentCraters = g.craters.length
    paused = false
    last = performance.now()
    if (g.result) showCard()
    else card.hide()
  }

  function onNet(m) {
    try {
      if (m.t === "mo") onStream(m)
      else if (m.t === "mo-turn") takeOver(parseSnap(m.snap))
      else if (m.t === "mo-sync") {
        const d = parseSnap(m.snap)
        if (Array.isArray(m.names) && m.names.length === 2 && m.names.every(isName)) match.names = [...m.names]
        takeScore(m.score)
        resync(d)
        toast(m.why === "new" ? `${nameOf(other(myTeam))} started a new game` : `Connected. You play ${nameOf(myTeam)}.`)
      } else if (m.t === "mo-end") {
        const d = parseSnap(m.snap)
        takeScore(m.score)
        g.result = d.result
        g.phase = "over"
        snapshot = JSON.stringify(d)
        save()
        updateControls()
        endCard()
      } else if (m.t === "mo-pause") setPaused(!!m.p, "paused", true)
      else if (m.t === "mo-score" && goodScore(m.score)) {
        takeScore(m.score)
        if (card.shown) showCard()
      }
    } catch (e) {
      console.warn("moles: bad message", e)
    }
  }

  function setupTwoPhones() {
    const btn = $("#ar-link")
    btn.hidden = false
    const label = () => { btn.textContent = linked ? "Disconnect phone" : "Two phones" }
    label()
    link = setupLink({
      game: "moles",
      onOpen(role) {
        linked = true
        myTeam = role === "host" ? "a" : "b"
        label()
        if (role === "host") {
          // Both phones start from the start of this turn.
          resync(JSON.parse(snapshot))
          sendSync("connect")
          toast(`Connected. You play ${nameOf(myTeam)}.`)
        }
        updateControls()
      },
      onMessage(m, channel) {
        if (channel === "sync") onNet(m)
      },
      onClose() {
        if (!linked) return
        linked = false
        label()
        remoteAim = null
        // Carry on with one phone from the start of the current turn.
        if (snapshot) restore(JSON.parse(snapshot))
        paused = !g.result
        pauseReason = "resume"
        showCard()
        toast("Disconnected. You can keep playing on this phone.", 3500)
      },
    })
    btn.addEventListener("click", () => {
      if (linked) link.disconnect()
      else link.open()
    })
  }
  setupTwoPhones()

  /* ---------- Boot ---------- */

  new ResizeObserver(layout).observe(arena)
  let restored = false
  const saved = load(KEY.current, null)
  if (saved && saved.v === 1 && Array.isArray(saved.moles) && MAPS.some(m => m.id === saved.map)) {
    try {
      restore(saved)
      restored = true
    } catch (e) {
      restored = false
    }
  }
  if (!restored) {
    layout()
    newGame(gp.map)
  }
  layout()
  if (restored) {
    paused = !g.result
    pauseReason = "resume"
    showCard()
  }
  requestAnimationFrame(frame)
}

export default {
  id: "moles",
  title: "Moles",
  realtime: true,
  sides: TEAMS,
  blurb: "Moles with rockets on islands that blow apart.",
  thumbnail,
  describe: () => ({plies: 0, turn: "a"}),
  hubStatus,
  preview,
  run,
}
