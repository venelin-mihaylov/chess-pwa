// Moles: turn-based artillery for two teams of moles on destructible maps.
// Walk, jump, pick a weapon, drag to aim, let go to fire. Retreat before it goes off.
// Crates drop between turns; mines lie in wait; late in the game the water rises.
import {$, load, store, toast} from "../common.js"
import {applyTheme, setupThemePicker, onThemeChange, appearanceMode, gamePrefs, savePrefs} from "../theme.js"
import {play as playSound, unlockAudio} from "../sounds.js"
import {setupLink} from "../netplay.js"
import {setupArena} from "../arena.js"
import {H, M, MAPS, mapInfo, generate, carve, isSolid, solidMat, standSpots, pickSpots, startPositions, rng, MIN_W, MAX_W} from "./moles/terrain.js"
import {palette, paintTerrain, paintBackground, makeClouds, drawClouds, drawLiquid, drawFalls, drawAmbient, debrisColor} from "./moles/paint.js"
import {moleLook, drawMole, drawGrave, drawCrate, drawMine, drawShot, drawBubble, drawLabel} from "./moles/sprites.js"
import {WEAPONS, weapon, CRATE_WEAPONS, HINTS, icon} from "./moles/weapons.js"

const TEAMS = ["a", "b"]
const PER_TEAM = 4
const TURN_SECONDS = 45
const GRAV = 620
const BODY = 18          // feet to body centre
const R = 15             // body radius
const SUDDEN_DEATH = 24  // turns before the water starts rising
const KEY = {current: "moles.current", match: "moles.match"}

const NAMES = ["Digby", "Clod", "Mabel", "Pip", "Nibs", "Gravel", "Truffle", "Burrows", "Tuppence", "Bramble", "Spud", "Wiggles", "Crumb", "Dusty", "Pebble", "Loam", "Murphy", "Snuffles", "Biscuit", "Clover", "Mortimer", "Fudge", "Peat", "Humphrey"]
const LINES = {
  start: ["My turn!", "Dig in!", "Here goes nothing", "Watch this", "Hold my snout", "Who wants some?", "I'm on it", "Squeak!", "Right then", "Time to shine"],
  fire: ["Fire!", "Catch!", "Special delivery!", "Incoming!", "Yeet!", "Take that!", "Present for you!"],
  hurt: ["Ow!", "My snout!", "Rude!", "Ouch!", "Hey!", "Not the helmet!", "Oof!", "That stings"],
  big: ["Aaargh!", "That's gonna leave a mark", "My whiskers!", "Oh, come ON"],
  die: ["Tell mum I dug well", "Bye!", "I regret nothing", "Avenge meee", "Worth it", "Tunnel... of... light"],
  drown: ["Blub blub", "Can't swim!", "Glub!"],
  lava: ["Hot hot hot!", "Toasty!", "Ow ow ow!"],
  oops: ["Oops", "Meant that", "Whoops!", "Nobody saw that"],
  sorry: ["Sorry!", "My bad!", "Friendly fire!"],
  gloat: ["Ha!", "Gotcha!", "Bullseye!", "Too easy", "Dug you a grave"],
  miss: ["Hmm", "Wind did it", "Close enough", "Warning shot"],
  crate: ["Ooh, shiny!", "Mine!", "Presents!", "Loot!"],
  hedgehog: ["Go get 'em, Spike!", "Off you pop"],
  teleportFail: ["Too solid!", "Can't go there"],
  hurry: ["Hurry up!", "Any day now"],
  freeze: ["Brrr!", "So... cold...", "Can't feel my snout", "Ice ice baby"],
  thaw: ["Thawed!", "Warm again", "I'm free!"],
  burn: ["Hot hot hot!", "My fur's on fire!", "Toasty!", "Stop, drop and dig!"],
  space: ["Into the void!", "One small step... oops", "See you, space mole", "Wheeee!"],
}
const pick = a => a[Math.floor(Math.random() * a.length)]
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
  const ctx = canvas.getContext("2d")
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
  let later = []
  let fx = []
  let floats = []
  let amb = []
  let clouds = []
  let shake = 0
  let aim = null         // pointer in world while aiming {x, y, sx, sy}
  let walking = 0
  let jumpAt = -1
  let jumpQueued = null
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
  const centre = m => ({x: m.x, y: m.y - BODY})

  /* ---------- Setup ---------- */

  function readTeamColors() {
    const cs = getComputedStyle(document.documentElement)
    const v = n => cs.getPropertyValue(n).trim()
    pageBg = v("--bg") || "#1d2b28"
    const team = (fill, edge, df, de) => {
      fill = rgb(fill || df)
      edge = rgb(edge || de)
      // Midnight draws discs as outlines on black: use the bright outline colour instead.
      if (lum(fill) < 0.12) fill = edge
      if (lum(edge) > 0.5 && fill === edge) edge = `rgb(${parse(fill).map(c => Math.round(c * 0.55)).join(",")})`
      return {fill, edge}
    }
    teamColors = {a: team(v("--c4-r"), v("--c4-r-edge"), "#d94a3f", "#8a1f18"), b: team(v("--c4-y"), v("--c4-y-edge"), "#f2c230", "#8a6a10")}
  }
  const probe = document.createElement("canvas").getContext("2d")
  function rgb(c) {
    probe.fillStyle = "#000"
    probe.fillStyle = c
    return probe.fillStyle
  }
  function parse(c) {
    if (c.startsWith("#")) return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
    return (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number)
  }
  function lum(c) {
    const [r, gg, b] = parse(c)
    return (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255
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

  function arenaSize() {
    const cs = getComputedStyle(arena)
    return {
      w: arena.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      h: arena.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - controls.offsetHeight,
    }
  }

  function newGame(mapId = gp.map) {
    const seed = (Math.random() * 2 ** 31) >>> 0
    if (!mapId || mapId === "random" || !MAPS.some(m => m.id === mapId)) mapId = MAPS[Math.floor(Math.random() * MAPS.length)].id
    const {w, h} = arenaSize()
    const width = Math.round(Math.min(MAX_W, Math.max(MIN_W, h > 0 ? (H * w) / h : 1400)))
    T = generate(mapId, seed, width)
    const r = rng(seed ^ 0x77)
    const names = [...NAMES].sort(() => r() - 0.5)
    const pos = startPositions(T, PER_TEAM, seed)
    const moles = pos.map((p, i) => ({id: i, team: p.team, name: names[i], x: p.x, y: p.y, hp: 100, face: p.x < T.w / 2 ? 1 : -1, dead: false, frozen: 0, burn: 0}))
    const mines = pickSpots(standSpots(T), 3 + Math.floor(r() * 3), r, pos, 90).map(s => ({x: s.x, y: s.y, armAt: 0, trigger: null}))
    const ammo = {}
    for (const t of TEAMS) {
      ammo[t] = {}
      for (const w of WEAPONS) ammo[t][w.id] = w.ammo === Infinity ? -1 : w.ammo
    }
    g = {
      v: 1, map: mapId, seed, width: T.w, craters: [], liquid: T.liquid,
      moles, graves: [], mines, crates: [],
      turn: r() < 0.5 ? "a" : "b", next: {a: 0, b: 0}, active: null, wind: 0, turnNo: 0,
      ammo, weapon: {a: "rocket", b: "rocket"}, fuse: {a: 3, b: 3},
      phase: "aim", timer: TURN_SECONDS, retreat: 0, shotsLeft: 0, result: null, liquidTarget: T.liquid,
    }
    prep()
    startTurn(true)
  }

  function restore(d) {
    T = generate(d.map, d.seed, d.width, d.craters)
    g = {
      ...d,
      moles: d.moles.map(m => ({...m})),
      graves: (d.graves || []).map(x => ({...x})),
      mines: (d.mines || []).map(x => ({...x, armAt: 0, trigger: null})),
      crates: (d.crates || []).map(x => ({...x, chute: false})),
      phase: d.result ? "over" : "aim",
      timer: TURN_SECONDS, retreat: 0, shotsLeft: 0,
      liquidTarget: d.liquid,
      dealt: {hit: 0, friendly: false, self: false, kills: 0},
    }
    T.liquid = g.liquid
    prep()
    snapshot = serialize()
    updateControls()
  }

  function prep() {
    shots = []
    later = []
    fx = []
    floats = []
    aim = null
    walking = 0
    for (const m of g.moles) {
      m.vx = m.vy = 0
      m.air = !m.dead
      m.pitch = (m.team === "a" ? 560 : 720) + (m.id % 4) * 45
      m.talk = null
      m.hurtT = 0
      m.squash = 0
      m.walkT = 0
    }
    for (const x of [...g.graves, ...g.mines, ...g.crates]) { x.vx = x.vy = 0; x.air = true }
    readTeamColors()
    paintAll()
    layout()
  }

  function serialize() {
    const {v, map, seed, width, craters, liquid, turn, next, active, wind, turnNo, ammo, weapon: wp, fuse, result, storm} = g
    return JSON.stringify({
      v, map, seed, width, craters, liquid, turn, next, active, wind, turnNo, ammo, weapon: wp, fuse, result, storm: !!storm,
      moles: g.moles.map(({id, team, name, x, y, hp, face, dead, frozen, burn}) => ({id, team, name, x: Math.round(x), y: Math.round(y), hp: Math.max(0, Math.round(hp)), face, dead, frozen: frozen || 0, burn: burn || 0})),
      graves: g.graves.map(({x, y, team}) => ({x: Math.round(x), y: Math.round(y), team})),
      mines: g.mines.map(({x, y}) => ({x: Math.round(x), y: Math.round(y)})),
      crates: g.crates.map(({x, y, kind, item}) => ({x: Math.round(x), y: Math.round(y), kind, item})),
    })
  }

  function save() {
    if (snapshot) localStorage.setItem(KEY.current, snapshot)
  }

  /* ---------- Turns ---------- */

  function startTurn(first = false) {
    if (!first) g.turn = g.turn === "a" ? "b" : "a"
    const list = g.moles.filter(m => m.team === g.turn)
    // Frozen moles sit this turn out; if the whole team is frozen, the ice breaks.
    if (!list.some(m => !m.dead && !m.frozen)) for (const m of list) if (m.frozen) thaw(m)
    for (let k = 0; k < list.length; k++) {
      const m = list[(g.next[g.turn] + k) % list.length]
      if (!m.dead && !m.frozen) {
        g.active = m.id
        g.next[g.turn] = (list.indexOf(m) + 1) % list.length
        break
      }
    }
    for (const m of list) {
      if (m.dead || !m.frozen) continue
      m.frozen -= 1
      if (!m.frozen) thaw(m)
    }
    g.turnNo += 1
    g.wind = Math.round((Math.random() * 2 - 1) * 10) / 10 * (T.ceiling ? 0.4 : 1)
    // A sandstorm every third turn in the dunes: much stronger wind.
    g.storm = T.map === "dunes" && g.turnNo % 3 === 0
    if (g.storm) {
      g.wind = Math.max(-2, Math.min(2, (g.wind < 0 ? -1 : 1) * (1.3 + Math.random() * 0.6)))
      floats.push({x: T.w / 2, y: H * 0.3, text: "Sandstorm!", color: "#ffd38a", t0: clock, big: true})
    }
    g.statusDone = false
    g.eventDone = false
    g.phase = "aim"
    g.timer = TURN_SECONDS
    g.retreat = 0
    g.shotsLeft = 0
    g.hurried = false
    g.dealt = {hit: 0, friendly: false, self: false, kills: 0}
    if (!usable(g.weapon[g.turn])) g.weapon[g.turn] = "rocket"
    aim = null
    walking = 0
    jumpQueued = null
    const m = activeMole()
    if (m) say(m, pick(LINES.start))
    play("turn")
    snapshot = serialize()
    save()
    if (linked && !first && g.turn !== myTeam) handOver()
    updateControls()
  }

  const ammoOf = id => g.ammo[g.turn][id]
  function usable(id) {
    const w = weapon(id)
    if (w.sky && T.ceiling) return false
    const a = ammoOf(id)
    return a === -1 || a > 0
  }
  function spend(id) {
    if (g.ammo[g.turn][id] > 0) g.ammo[g.turn][id] -= 1
  }

  function beginRetreat(w) {
    g.phase = "retreat"
    g.retreat = w.retreat ?? 3
    aim = null
    updateControls()
  }

  function endTurnNow() {
    g.phase = "settle"
    quietSince = 0
    aim = null
    walking = 0
    updateControls()
  }

  function quiet() {
    if (shots.length || later.length) return false
    if (g.moles.some(m => !m.dead && (m.air || Math.abs(m.slip || 0) > 6))) return false
    if (g.mines.some(m => m.air || m.trigger != null)) return false
    if (g.crates.some(c => c.air)) return false
    return true
  }

  function afterSettle() {
    // Burning moles smoulder once a turn.
    if (!g.statusDone) {
      g.statusDone = true
      const burning = g.moles.filter(m => !m.dead && m.burn > 0)
      for (const m of burning) {
        m.burn -= 1
        hurt(m, 6, null)
        for (let i = 0; i < 6; i++) fx.push({type: "fire", x: m.x + (Math.random() - 0.5) * 16, y: m.y - BODY - 10, vx: 0, vy: -40, life: 0, max: 0.4, size: 8 + Math.random() * 6})
      }
      if (burning.length) {
        play("ignite")
        later.push({at: clock + 0.9, fn: () => {}})
        return
      }
    }
    // The map's own weather, every third turn.
    if (!g.eventDone) {
      g.eventDone = true
      if (mapEvent()) return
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
      const line = d.kills ? pick(LINES.gloat) : d.self ? pick(LINES.oops) : d.friendly ? pick(LINES.sorry) : d.fired && !d.hit ? pick(LINES.miss) : null
      if (line) {
        say(shooter, line, d.kills ? "yay" : "talk")
        later.push({at: clock + 1.1, fn: () => {}})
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
    g.dropUntil = clock + 6
    g.saidAfter = false
    if (g.crates.length < 3 && Math.random() < 0.55) spawnCrate()
    if (g.turnNo >= SUDDEN_DEATH) {
      if (g.turnNo === SUDDEN_DEATH) floats.push({x: T.w / 2, y: H * 0.3, text: "The water is rising!", color: "#4fb3ff", t0: clock, big: true})
      g.liquidTarget = Math.max(H * 0.3, g.liquid - 16)
    }
  }

  function mapEvent() {
    if (g.turnNo % 3 !== 0) return false
    if (T.map === "frost") return blizzard()
    if (T.map === "volcano") return erupt()
    return false
  }

  // Moles out in the open (nothing overhead) may freeze solid and miss their next turn.
  function blizzard() {
    floats.push({x: T.w / 2, y: H * 0.3, text: "Blizzard!", color: "#d8ecff", t0: clock, big: true})
    play("whistle")
    play("freeze")
    for (let i = 0; i < 160; i++) {
      fx.push({type: "drop", x: Math.random() * T.w, y: -10 - Math.random() * 120, vx: g.wind * 120 + 60 * (Math.random() - 0.3), vy: 60 + Math.random() * 120, life: 0, max: 2.2, size: 2 + Math.random() * 2.5, color: "#ffffff"})
    }
    const exposed = m => [-8, 0, 8].every(dx => {
      for (let y = m.y - 40; y > m.y - 260; y -= 6) if (isSolid(T, m.x + dx, y)) return false
      return true
    })
    let n = 0
    for (const m of g.moles) {
      if (m.dead || m.frozen || !exposed(m) || Math.random() > 0.6) continue
      later.push({at: clock + 0.6 + n * 0.35, fn: () => {
        if (m.dead) return
        m.frozen = 1
        m.burn = 0
        play("freeze")
        say(m, pick(LINES.freeze), "ouch")
        sparkle(m.x, m.y - BODY, 14)
      }})
      n++
    }
    later.push({at: clock + 1.2 + n * 0.35, fn: () => {}})
    return true
  }

  // The volcano spits lava bombs that set moles on fire.
  function erupt() {
    if (!T.vent) return false
    floats.push({x: T.w / 2, y: H * 0.3, text: "Eruption!", color: "#ffb02e", t0: clock, big: true})
    play("rumble")
    shake = Math.max(shake, 14)
    const count = 4 + Math.floor(Math.random() * 3)
    for (let i = 0; i < count; i++) {
      later.push({at: clock + 0.5 + i * 0.25, fn: () => {
        play("launch")
        shots.push({kind: "lavabomb", x: T.vent.x + (Math.random() - 0.5) * 30, y: T.vent.y - 8, vx: (Math.random() - 0.5) * 560, vy: -520 - Math.random() * 260, radius: 26, damage: 14, ignite: true, from: null, age: 0, smoke: 0})
      }})
    }
    return true
  }

  function thaw(m) {
    m.frozen = 0
    play("crack")
    for (let i = 0; i < 12; i++) fx.push({type: "debris", x: m.x + (Math.random() - 0.5) * 24, y: m.y - BODY + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 260, vy: -80 - Math.random() * 200, life: 0, max: 1, size: 2 + Math.random() * 3, color: "#cdeeff"})
    if (!m.dead) say(m, pick(LINES.thaw), "yay")
  }

  function finish(result) {
    g.phase = "over"
    g.result = result
    if (result !== "draw") {
      match.score[result === "a" ? 0 : 1] += 1
      store(KEY.match, match)
      for (const m of alive(result)) say(m, pick(["We won!", "Victory!", "Who's the mole now?", "Hooray!"]), "yay")
    }
    snapshot = serialize()
    save()
    if (linked) {
      sendState()
      link.send({t: "mo-end", snap: snapshot, score: match.score})
    }
    updateControls()
    setTimeout(() => {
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
    floats.push({x: m.x, y: m.y - 54, text: `-${amount}`, color: teamColors[m.team].fill, t0: clock})
    const shooter = g.moles.find(x => x.id === by)
    if (shooter) {
      if (shooter.id === m.id) g.dealt.self = true
      else if (shooter.team === m.team) g.dealt.friendly = true
      else g.dealt.hit += amount
      if (m.hp <= 0 && shooter.team !== m.team) g.dealt.kills += 1
    }
    if (m.hp > 0) say(m, pick(amount >= 35 ? LINES.big : LINES.hurt), "ouch")
  }

  function pop(m) {
    m.dead = true
    m.dying = false
    floats.push({x: m.x, y: m.y - 40, text: m.name, color: teamColors[m.team].fill, t0: clock})
    explode(m.x, m.y - BODY, 28, 12, null)
    g.graves.push({x: m.x, y: m.y, team: m.team, vx: 0, vy: -120, air: true})
  }

  function drown(m, lava) {
    if (m.dead) return
    m.hp = 0
    m.dead = true
    m.drowned = true
    floats.push({x: m.x, y: g.liquid - 20, text: pick(T.void ? LINES.space : lava ? LINES.lava : LINES.drown), color: T.void ? "#d8dcff" : lava ? "#ffb02e" : "#7fc8ff", t0: clock})
    if (!T.void) play(lava ? "sizzle" : "splash")
    play("voice", {pitch: m.pitch, syl: 1, mood: "die"})
    splash(m.x, lava)
    if (m.id === g.active && (g.phase === "aim" || g.phase === "retreat")) endTurnNow()
  }

  function splash(x, lava) {
    if (T.void) return
    for (let i = 0; i < 16; i++) {
      fx.push({type: "drop", x: x + (Math.random() - 0.5) * 14, y: g.liquid, vx: (Math.random() - 0.5) * 160, vy: -150 - Math.random() * 260, life: 0, max: 1.2, size: 2 + Math.random() * 3, color: lava ? "#ffb02e" : P.night ? "#2f7fd0" : "#bfe6ff"})
    }
    if (lava) for (let i = 0; i < 6; i++) fx.push({type: "smoke", x: x + (Math.random() - 0.5) * 20, y: g.liquid - 8, vx: 0, vy: -30, life: 0, max: 1.4, size: 10 + Math.random() * 8})
  }

  function explode(x, y, r, dmg, by, opts = {}) {
    // Sample the ground for debris colours before digging it out.
    const cols = []
    for (let i = 0; i < 8; i++) {
      const sx = Math.round(x + (Math.random() - 0.5) * r * 1.6)
      const sy = Math.round(y + (Math.random() - 0.5) * r * 1.6)
      if (sx >= 0 && sx < T.w && sy >= 0 && sy < H && solidMat(T.mat[sy * T.w + sx])) cols.push(debrisColor(P, T.mat[sy * T.w + sx]))
    }
    if (!opts.noCarve) {
      const box = carve(T, x, y, r)
      g.craters.push([Math.round(x), Math.round(y), r])
      repaint(box)
    }
    play("boom", r / 60)
    shake = Math.max(shake, r / 6)
    if (navigator.vibrate) navigator.vibrate(Math.min(80, r))
    fx.push({type: "flash", x, y, life: 0, max: 0.14, size: r * 1.3})
    fx.push({type: "ring", x, y, life: 0, max: 0.4, size: r * 1.7})
    for (let i = 0; i < 7; i++) fx.push({type: "fire", x: x + (Math.random() - 0.5) * r * 0.7, y: y + (Math.random() - 0.5) * r * 0.7, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, life: 0, max: 0.35 + Math.random() * 0.2, size: r * (0.35 + Math.random() * 0.3)})
    for (let i = 0; i < 6; i++) fx.push({type: "smoke", x: x + (Math.random() - 0.5) * r, y: y + (Math.random() - 0.5) * r * 0.5, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 30, life: 0, max: 1.4 + Math.random() * 0.8, size: r * (0.3 + Math.random() * 0.3)})
    if (cols.length) for (let i = 0; i < Math.round(r / 2); i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 120 + Math.random() * 320
      fx.push({type: "debris", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, life: 0, max: 1.4 + Math.random(), size: 2 + Math.random() * 4, color: pick(cols)})
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2
      fx.push({type: "spark", x, y, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, life: 0, max: 0.3 + Math.random() * 0.2})
    }
    // Moles.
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
      m.vx += nx * push
      m.vy += Math.min(ny, -0.45) * push
      m.air = true
      m.knocked = true
    }
    // Mines go off nearby; crates burst.
    for (const mn of g.mines) {
      const d = Math.hypot(mn.x - x, mn.y - 6 - y)
      if (d < r * 1.5) {
        mn.vx = ((mn.x - x) / (d || 1)) * 300
        mn.vy = -250
        mn.air = true
        if (d < r && mn.trigger == null) mn.trigger = clock + 0.25 + Math.random() * 0.3
      }
    }
    for (const c of [...g.crates]) {
      if (Math.hypot(c.x - x, c.y - 13 - y) < r + 14) {
        g.crates.splice(g.crates.indexOf(c), 1)
        if (c.kind === "weapon") later.push({at: clock + 0.12, fn: () => explode(c.x, c.y - 13, 30, 20, null)})
        else poof(c.x, c.y - 13)
      }
    }
    for (const gr of g.graves) {
      const d = Math.hypot(gr.x - x, gr.y - y)
      if (d < r * 1.5) { gr.vx = ((gr.x - x) / (d || 1)) * 200; gr.vy = -220; gr.air = true }
    }
  }

  function poof(x, y) {
    for (let i = 0; i < 6; i++) fx.push({type: "smoke", x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 16, vx: 0, vy: -20, life: 0, max: 0.8, size: 10})
  }

  function sparkle(x, y, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 40 + Math.random() * 140
      fx.push({type: "star", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.6 + Math.random() * 0.4})
    }
  }

  /* ---------- Crates ---------- */

  function spawnCrate() {
    const r = Math.random
    const kind = r() < 0.35 ? "health" : "weapon"
    let item = null
    if (kind === "weapon") {
      const pool = CRATE_WEAPONS.filter(id => !(weapon(id).sky && T.ceiling))
      item = pool[Math.floor(r() * pool.length)]
    }
    if (T.ceiling) {
      const spots = standSpots(T, 10)
      const s = spots[Math.floor(r() * spots.length)]
      if (!s) return
      g.crates.push({x: s.x, y: s.y, kind, item, vx: 0, vy: 0, air: true, chute: false})
      sparkle(s.x, s.y - 13)
      return
    }
    for (let tries = 0; tries < 40; tries++) {
      const x = 60 + r() * (T.w - 120)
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
    sparkle(c.x, c.y - 13, 12)
    if (c.kind === "health") {
      m.hp += 30
      floats.push({x: m.x, y: m.y - 54, text: "+30", color: "#3ddc84", t0: clock})
    } else {
      const team = m.team
      if (g.ammo[team][c.item] !== -1) g.ammo[team][c.item] += 1
      floats.push({x: m.x, y: m.y - 54, text: weapon(c.item).name, color: "#ffd84a", t0: clock})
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

  function fire(a, target) {
    const m = activeMole()
    if (!m) return
    const w = weapon(g.weapon[g.turn])
    if (!usable(w.id)) return
    const c = centre(m)
    if (a) m.face = a.nx >= 0 ? 1 : -1
    g.dealt.fired = true
    switch (w.id) {
      case "rocket": {
        const sp = 1050 * a.power
        shots.push({kind: "rocket", x: c.x + a.nx * 24, y: c.y + a.ny * 24, vx: a.nx * sp, vy: a.ny * sp, wind: true, radius: w.radius, damage: w.damage, from: m.id, age: 0, smoke: 0})
        play("launch")
        if (Math.random() < 0.5) say(m, pick(LINES.fire))
        spend(w.id)
        beginRetreat(w)
        break
      }
      case "grenade":
      case "cluster": {
        const sp = 880 * a.power
        shots.push({kind: w.id, x: c.x + a.nx * 22, y: c.y + a.ny * 22, vx: a.nx * sp, vy: a.ny * sp, fuse: g.fuse[g.turn], bounce: w.bounce, radius: w.radius, damage: w.damage, split: w.split, from: m.id, age: 0, spin: 0})
        play("throw")
        if (Math.random() < 0.5) say(m, pick(LINES.fire))
        spend(w.id)
        beginRetreat(w)
        break
      }
      case "shotgun":
        shotgun(m, a, w)
        spend(w.id)
        if (g.shotsLeft === 0) {
          g.shotsLeft = 1
          g.shotReadyAt = clock + 0.7
          updateControls()
        } else {
          g.shotsLeft = 0
          beginRetreat(w)
        }
        break
      case "bat":
        bat(m, a)
        spend(w.id)
        beginRetreat(w)
        break
      case "hedgehog":
        shots.push({kind: "hedgehog", x: m.x + m.face * 22, y: m.y - 4, vx: m.face * 60, vy: -120, dir: m.face, fuse: 7, air: true, radius: w.radius, damage: w.damage, from: m.id, age: 0, bumps: 0})
        say(m, pick(LINES.hedgehog))
        play("voice", {pitch: 1300, syl: 2, mood: "yay"})
        spend(w.id)
        beginRetreat(w)
        break
      case "charge":
        shots.push({kind: "charge", x: m.x + m.face * 16, y: m.y - 6, vx: m.face * 50, vy: -80, fuse: 5, bounce: 0.15, radius: w.radius, damage: w.damage, from: m.id, age: 0})
        play("throw")
        spend(w.id)
        beginRetreat(w)
        break
      case "mine":
        g.mines.push({x: m.x + m.face * 18, y: m.y - 6, vx: m.face * 80, vy: -140, air: true, armAt: clock + 2.5, trigger: null})
        play("throw")
        spend(w.id)
        beginRetreat(w)
        break
      case "airstrike":
        airstrike(target.x, m)
        spend(w.id)
        beginRetreat(w)
        break
      case "teleport":
        if (!teleport(m, target)) return
        spend(w.id)
        beginRetreat(w)
        break
      case "burrow":
        spend(w.id)
        g.phase = "dig"
        g.dig = {nx: a.nx, ny: a.ny, left: 230, acc: 0, sound: 0}
        m.face = a.nx >= 0 ? 1 : -1
        updateControls()
        break
      case "skip":
        say(m, pick(["I'll sit this one out", "Pass", "Nap time"]))
        endTurnNow()
        break
      default:
        break
    }
    updateControls()
  }

  function shotgun(m, a, w) {
    const c = centre(m)
    play("shotgun")
    let x = c.x + a.nx * 20
    let y = c.y + a.ny * 20
    fx.push({type: "flash", x, y, life: 0, max: 0.08, size: 14})
    for (let d = 0; d < 1600; d += 3) {
      x += a.nx * 3
      y += a.ny * 3
      if (x < 0 || x > T.w || y < 0 || y > H) break
      const hit = g.moles.find(o => !o.dead && o.id !== m.id && Math.hypot(o.x - x, o.y - BODY - y) < R + 2)
      if (hit) {
        hurt(hit, w.damage, m.id)
        hit.vx += a.nx * 320
        hit.vy += Math.min(a.ny, -0.3) * 320
        hit.air = true
        hit.knocked = true
        for (let i = 0; i < 8; i++) fx.push({type: "spark", x, y, vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300, life: 0, max: 0.25})
        break
      }
      if (isSolid(T, x, y)) {
        explode(x, y, w.radius, 10, m.id)
        break
      }
    }
    fx.push({type: "tracer", x: c.x + a.nx * 20, y: c.y + a.ny * 20, x2: x, y2: y, life: 0, max: 0.18})
  }

  function bat(m, a) {
    const c = centre(m)
    const hx = c.x + a.nx * 26
    const hy = c.y + a.ny * 26
    play("bat")
    fx.push({type: "ring", x: hx, y: hy, life: 0, max: 0.25, size: 30})
    const target = g.moles.filter(o => !o.dead && o.id !== m.id).map(o => ({o, d: Math.hypot(o.x - hx, o.y - BODY - hy)})).filter(q => q.d < 32).sort((p, q) => p.d - q.d)[0]
    if (!target) return
    const o = target.o
    hurt(o, 30, m.id)
    o.vx = a.nx * 760
    o.vy = Math.min(a.ny, -0.3) * 760
    o.air = true
    o.knocked = true
    for (let i = 0; i < 10; i++) fx.push({type: "star", x: o.x, y: o.y - BODY, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, life: 0, max: 0.5})
  }

  function airstrike(tx, m) {
    const dir = m.x <= tx ? 1 : -1
    play("whistle")
    for (let i = 0; i < 5; i++) {
      shots.push({kind: "missile", x: tx - dir * 230 + (i - 2) * 36, y: -40 - i * 22, vx: dir * 200, vy: 160, radius: 40, damage: 30, from: m.id, age: 0, smoke: 0})
    }
    say(m, pick(["Air support!", "Look up!", "Raining rockets!"]))
  }

  function teleport(m, p) {
    const ok = p.x > 20 && p.x < T.w - 20 && p.y > 40 && p.y < g.liquid - 30 &&
      ![[0, 0], [0, -BODY], [0, -34], [-10, -BODY], [10, -BODY], [0, -6]].some(([dx, dy]) => isSolid(T, p.x + dx, p.y + dy))
    if (!ok) {
      say(m, pick(LINES.teleportFail))
      play("illegal")
      return false
    }
    sparkle(m.x, m.y - BODY)
    m.x = p.x
    m.y = p.y
    m.vx = m.vy = 0
    m.air = true
    sparkle(m.x, m.y - BODY)
    play("teleport")
    return true
  }

  /* ---------- Physics ---------- */

  function stepMole(m, h) {
    if (m.dead) return
    m.squash = Math.max(0, (m.squash || 0) - h * 4)
    const canMove = m.id === g.active && (g.phase === "aim" || g.phase === "retreat") && !(g.phase === "aim" && g.shotsLeft) && !paused
    if (!m.air) {
      const icy = T.map === "frost"
      if (canMove && walking) {
        walk(m, walking, h)
        if (icy) m.slip = walking * 72
      } else if (icy && Math.abs(m.slip || 0) > 6) {
        // Snow and ice are slippery: keep sliding after you stop.
        walk(m, Math.sign(m.slip), h, Math.abs(m.slip), false)
        m.slip *= 1 - h * (matAt(m.x, m.y + 2) === M.ICE ? 0.8 : 3)
      } else {
        m.walkT = 0
        m.slip = 0
      }
      if (canMove && jumpQueued) {
        const back = jumpQueued === "back"
        jumpQueued = null
        m.vx = back ? -m.face * 75 : m.face * 175
        m.vy = (back ? -480 : -330) * jumpK()
        m.air = true
        m.squash = 0.6
        play("voice", {pitch: m.pitch, syl: 1, mood: "hup"})
        return
      }
      if (!isSolid(T, m.x, m.y + 1) && !isSolid(T, m.x - 5, m.y + 1) && !isSolid(T, m.x + 5, m.y + 1)) {
        m.air = true
        m.vx = 0
        m.vy = 0
      }
      return
    }
    m.vy += gv() * h
    const nx = m.x + m.vx * h
    const ny = m.y + m.vy * h
    // Sideways into a wall.
    const side = Math.sign(m.vx)
    if (side && (isSolid(T, nx + side * 10, m.y - BODY) || isSolid(T, nx + side * 10, m.y - 30) || nx < 6 || nx > T.w - 6)) {
      m.vx = -m.vx * 0.3
    } else {
      m.x = nx
    }
    if (m.vy < 0 && isSolid(T, m.x, ny - 36)) {
      m.vy = 0
    } else if (m.vy >= 0 && (isSolid(T, m.x, ny) || isSolid(T, m.x - 5, ny) || isSolid(T, m.x + 5, ny))) {
      const impact = m.vy
      const under = matAt(m.x, ny)
      if (under === M.CAP && impact > 120) {
        // Mushroom caps are springy.
        m.vy = -Math.max(impact * 0.9, 430)
        m.squash = 0.8
        play("bounce", 1)
        return
      }
      if (m.knocked && impact > 260) {
        m.vy = -impact * 0.3
        m.vx *= 0.55
        play("bounce", Math.min(1, impact / 700))
      } else {
        const soft = (T.map === "dunes" || T.map === "wreck") && under === M.SOIL
        if (impact > 540 && !soft) hurt(m, Math.round((impact - 540) * 0.08), null)
        let k = 0
        while (isSolid(T, m.x, m.y) && k++ < 30) m.y -= 1
        if (T.map === "frost") m.slip = m.vx * 0.7
        m.vx = 0
        m.vy = 0
        m.air = false
        m.knocked = false
        m.squash = Math.min(1, impact / 700)
      }
    } else {
      m.y = ny
    }
    if (m.y - BODY > g.liquid) drown(m, T.lava)
  }

  const matAt = (x, y) => {
    x = Math.round(x)
    y = Math.round(y)
    return x >= 0 && x < T.w && y >= 0 && y < H ? T.mat[y * T.w + x] : 0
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
    let ty = Math.round(m.y)
    let k = 0
    while (isSolid(T, tx, ty) && k <= 12) { ty--; k++ }
    if (isSolid(T, tx, ty) || isSolid(T, tx, ty - 34) || isSolid(T, tx + dir * 9, ty - BODY)) return
    // Step down slopes; walk off ledges.
    let drop = 0
    while (!isSolid(T, tx, ty + 1) && drop < 10) { ty++; drop++ }
    m.x = nx
    m.y = ty
    if (!isSolid(T, tx, ty + 1)) {
      m.air = true
      m.vx = dir * 50
      m.vy = 0
    }
    for (const c of [...g.crates]) if (Math.hypot(c.x - m.x, c.y - 13 - (m.y - BODY)) < 28) pickUp(m, c)
  }

  function groundNormal(x, y) {
    let gx = 0
    let gy = 0
    for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) if (isSolid(T, x + ox, y + oy)) { gx -= ox; gy -= oy }
    const l = Math.hypot(gx, gy)
    return l ? {x: gx / l, y: gy / l} : {x: 0, y: -1}
  }

  function stepShot(s, h) {
    s.age += h
    if (s.fuse != null) {
      s.fuse -= h
      if (s.fuse <= 0) return "boom"
    }
    if (s.kind === "hedgehog") return stepHedgehog(s, h)
    if (s.wind) s.vx += g.wind * 140 * h
    s.vy += gv() * h
    if (s.kind === "lavabomb" && Math.random() < 0.6) fx.push({type: "fire", x: s.x, y: s.y, vx: 0, vy: -10, life: 0, max: 0.35, size: 6 + Math.random() * 5})
    if (s.kind === "rocket" || s.kind === "missile") {
      s.smoke += h
      if (s.smoke > 0.025) {
        s.smoke = 0
        fx.push({type: "smoke", x: s.x, y: s.y, vx: 0, vy: -10, life: 0, max: 0.7, size: 5 + Math.random() * 3})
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
    if (s.y > g.liquid + 4) {
      splash(s.x, T.lava)
      if (!T.void) play(T.lava ? "sizzle" : "splash")
      return "gone"
    }
    const impact = !s.bounce
    if (impact && s.age > 0.04) {
      const hit = g.moles.some(m => !m.dead && !(m.id === s.from && s.age < 0.2) && Math.hypot(m.x - s.x, m.y - BODY - s.y) < R + 3)
      if (hit) return "boom"
    }
    const solidHere = isSolid(T, s.x, s.y)
    if (!solidHere) return "fly"
    if (impact) return "boom"
    const n = groundNormal(s.x, s.y)
    s.x = px
    s.y = py
    const vn = s.vx * n.x + s.vy * n.y
    if (vn < 0) {
      const b = matAt(s.x + n.x * -3, s.y + n.y * -3) === M.CAP ? 0.95 : s.bounce
      s.vx -= (1 + b) * vn * n.x
      s.vy -= (1 + b) * vn * n.y
      s.vx *= 0.8
      if (Math.abs(vn) > 50) play("bounce", Math.min(1, Math.abs(vn) / 400))
      if (Math.hypot(s.vx, s.vy) < 35) s.rest = true
    }
    return "fly"
  }

  function stepHedgehog(s, h) {
    if (s.y > g.liquid) {
      splash(s.x, T.lava)
      if (!T.void) play(T.lava ? "sizzle" : "splash")
      return "gone"
    }
    if (s.air) {
      s.vy += gv() * h
      const nx = s.x + s.vx * h
      const ny = s.y + s.vy * h
      if (isSolid(T, nx, s.y - 8) || nx < 4 || nx > T.w - 4) s.vx = -s.vx * 0.3
      else s.x = nx
      if (s.vy > 0 && isSolid(T, s.x, ny)) {
        while (isSolid(T, s.x, s.y)) s.y--
        s.air = false
        s.vx = s.vy = 0
      } else s.y = ny
      return "fly"
    }
    const nx = s.x + s.dir * 85 * h
    const tx = Math.round(nx)
    if (tx !== Math.round(s.x)) {
      let ty = Math.round(s.y)
      let k = 0
      while (isSolid(T, tx, ty) && k <= 14) { ty--; k++ }
      if (isSolid(T, tx, ty) || tx < 4 || tx > T.w - 4) {
        s.bumps += 1
        if (s.bumps % 2) {
          s.vy = -300
          s.vx = s.dir * 90
          s.air = true
        } else s.dir = -s.dir
        return "fly"
      }
      let drop = 0
      while (!isSolid(T, tx, ty + 1) && drop < 14) { ty++; drop++ }
      s.y = ty
      if (!isSolid(T, tx, ty + 1)) { s.air = true; s.vx = s.dir * 85; s.vy = 0 }
    }
    s.x = nx
    if (Math.random() < h * 0.6) play("voice", {pitch: 1400, syl: 1, mood: "hup"})
    return "fly"
  }

  function boom(s) {
    if (s.split) {
      for (let i = 0; i < s.split; i++) {
        shots.push({kind: "bomblet", x: s.x, y: s.y - 6, vx: (Math.random() - 0.5) * 420, vy: -260 - Math.random() * 220, radius: 26, damage: 22, from: s.from, age: 0})
      }
    }
    explode(s.x, s.y, s.radius, s.damage, s.from, {ignite: s.ignite})
    if (s.ignite) play("ignite")
  }

  function stepThing(o, h, landSound) {
    // Mines, crates, graves: fall, land, sit.
    if (!o.air) {
      if (!isSolid(T, o.x, o.y + 1)) { o.air = true; o.vx = 0; o.vy = 0 }
      return
    }
    if (o.chute) {
      o.vy = 70
      o.x += Math.sin(clock * 1.5 + o.y / 50) * 12 * h + g.wind * 20 * h
    } else o.vy += gv() * h
    const nx = o.x + (o.vx || 0) * h
    if (!isSolid(T, nx, o.y - 4) && nx > 4 && nx < T.w - 4) o.x = nx
    else o.vx = -(o.vx || 0) * 0.3
    const ny = o.y + o.vy * h
    if (o.vy >= 0 && isSolid(T, o.x, ny)) {
      while (isSolid(T, o.x, o.y)) o.y--
      if (o.vy > 200 && landSound) play(landSound)
      o.vx = 0
      o.vy = 0
      o.air = false
      o.chute = false
    } else o.y = ny
  }

  function tick(dt) {
    const sub = 4
    const h = dt / sub
    for (let i = 0; i < sub; i++) {
      for (const m of g.moles) stepMole(m, h)
      for (const s of [...shots]) {
        const r = stepShot(s, h)
        if (r === "fly") continue
        shots.splice(shots.indexOf(s), 1)
        if (r === "boom") boom(s)
      }
      for (const mn of [...g.mines]) {
        stepThing(mn, h, "bounce")
        if (mn.y > g.liquid) { g.mines.splice(g.mines.indexOf(mn), 1); splash(mn.x, T.lava); continue }
        if (mn.trigger == null && mn.armAt <= clock && !mn.air && g.moles.some(m => !m.dead && Math.hypot(m.x - mn.x, m.y - mn.y) < 30)) {
          mn.trigger = clock + 1.1
          mn.beep = 0
        }
        if (mn.trigger != null) {
          mn.beep = (mn.beep || 0) - h
          if (mn.beep <= 0) { play("beep"); mn.beep = 0.18 }
          if (clock >= mn.trigger) {
            g.mines.splice(g.mines.indexOf(mn), 1)
            explode(mn.x, mn.y - 4, 44, 40, null)
          }
        }
      }
      for (const c of [...g.crates]) {
        stepThing(c, h, "thud")
        if (c.y > g.liquid) { g.crates.splice(g.crates.indexOf(c), 1); splash(c.x, T.lava); continue }
        const m = g.moles.find(x => !x.dead && Math.hypot(c.x - x.x, c.y - 13 - (x.y - BODY)) < 28)
        if (m) pickUp(m, c)
      }
      for (const gr of [...g.graves]) {
        stepThing(gr, h)
        if (gr.y > g.liquid + 10) g.graves.splice(g.graves.indexOf(gr), 1)
      }
    }
    for (const e of [...later]) {
      if (clock >= e.at) {
        later.splice(later.indexOf(e), 1)
        e.fn()
      }
    }
    // Rising water.
    if (g.liquid > g.liquidTarget) {
      g.liquid = Math.max(g.liquidTarget, g.liquid - 22 * dt)
      T.liquid = g.liquid
      for (const m of g.moles) if (!m.dead && m.y - BODY > g.liquid) drown(m, T.lava)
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
        if ((!g.crates.some(c => c.air) && g.liquid <= g.liquidTarget && quiet()) || clock > g.dropUntil) startTurn()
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
    const stop = d.left <= 0 || nx < 20 || nx > T.w - 20 || ny - BODY < 30 || ny - BODY > g.liquid - 26
    if (!stop) {
      m.x = nx
      m.y = ny
      const box = carve(T, m.x, m.y - BODY, 22)
      repaint(box)
      if (d.sound <= 0) {
        play("dig")
        d.sound = 0.2
        for (let i = 0; i < 4; i++) fx.push({type: "debris", x: m.x + d.nx * 20, y: m.y - BODY + d.ny * 20, vx: (Math.random() - 0.5) * 200, vy: -100 - Math.random() * 120, life: 0, max: 0.8, size: 2 + Math.random() * 3, color: debrisColor(P, M.SOIL)})
      }
      d.acc += step
      if (d.acc > 12) {
        d.acc = 0
        g.craters.push([Math.round(m.x), Math.round(m.y - BODY), 22])
      }
    }
    if (stop) {
      g.craters.push([Math.round(m.x), Math.round(m.y - BODY), 22])
      g.dig = null
      m.air = true
      m.vx = m.vy = 0
      g.phase = "aim"
      updateControls()
    }
  }

  /* ---------- Drawing ---------- */

  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    if (g && !paused && !card.shown) {
      clock += dt
      if (!driving()) watchTick(dt)
      else if (g.phase !== "over" || shots.length || fx.length) tick(dt)
      for (const f of fx) stepFx(f, dt)
      fx = fx.filter(f => f.life < f.max)
      if (fx.length > 700) fx.splice(0, fx.length - 700)
      floats = floats.filter(f => clock - f.t0 < (f.big ? 3 : 1.5))
      shake *= Math.pow(0.02, dt)
    }
    if (linked && g && driving() && !paused && now - lastSent > 50) sendState()
    draw(now / 1000, paused ? 0 : dt)
    requestAnimationFrame(frame)
  }

  function stepFx(f, dt) {
    f.life += dt
    if (f.type === "debris" || f.type === "drop") {
      f.vy += gv() * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
    } else if (f.vx != null) {
      f.x += f.vx * dt
      f.y += f.vy * dt
      if (f.type === "spark" || f.type === "star") { f.vx *= 0.92; f.vy *= 0.92 }
    }
  }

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

    ctx.drawImage(bg, 0, 0)
    drawClouds(ctx, T.w, clouds, P, g.wind, dt)
    drawFalls(ctx, T, g.liquid, P, t)
    ctx.drawImage(terrainCanvas, 0, 0)
    const ct = clock
    for (const gr of g.graves) drawGrave(ctx, gr, teamColors[gr.team], P.night)
    for (const c of g.crates) drawCrate(ctx, c, P.night, ct)
    for (const mn of g.mines) drawMine(ctx, mn, P.night, ct)
    const act = activeMole()
    const aimInfo = !act ? null : driving() ? (aim ? aimVector(aim.x, aim.y) : null) : remoteAim && remoteAim.info
    const w = weapon(g.weapon[g.turn])
    for (const m of g.moles) {
      if (m.dead || m === act) continue
      drawMole(ctx, {...m, aim: null}, teamColors[m.team], L, ct)
    }
    if (act) {
      const showAim = aimInfo && (w.aim === "power" || w.aim === "dir") && g.phase === "aim"
      drawMole(ctx, {...act, aim: showAim ? aimInfo.angle : g.phase === "aim" ? (act.face > 0 ? -0.35 : Math.PI + 0.35) : null, weapon: g.phase === "aim" ? w.id : null}, teamColors[act.team], L, ct)
    }
    for (const m of g.moles) if (!m.dead) drawStatus(ctx, m, t)
    for (const sh of shots) drawShot(ctx, sh, P.night, ct, 12 * px)
    drawFx(ctx)
    drawLiquid(ctx, T.w, g.liquid, P, T.lava, t)
    if (g.storm) drawStorm(ctx, t)
    drawAmbient(ctx, T.w, P, amb, g.wind, dt, t)

    // Labels, aim, bubbles, floating numbers.
    for (const m of g.moles) {
      if (m.dead) continue
      const tc = teamColors[m.team]
      const top = Math.max(m.y - 50, 30 * px)
      ctx.font = `700 ${11 * px}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "bottom"
      ctx.lineWidth = 3 * px
      ctx.strokeStyle = P.night ? "#000" : "rgba(255,255,255,0.9)"
      ctx.strokeText(m.name, m.x, top - 15 * px)
      ctx.fillStyle = P.night ? tc.fill : tc.edge
      ctx.fillText(m.name, m.x, top - 15 * px)
      ctx.font = `800 ${12.5 * px}px system-ui, sans-serif`
      const hpTxt = String(Math.max(0, Math.round(m.hp)))
      const bw = ctx.measureText(hpTxt).width + 8 * px
      ctx.beginPath()
      ctx.roundRect(m.x - bw / 2, top - 14 * px, bw, 14 * px, 4 * px)
      ctx.fillStyle = P.night ? "#000" : "rgba(255,255,255,0.92)"
      ctx.fill()
      ctx.lineWidth = 1.5 * px
      ctx.strokeStyle = tc.fill
      ctx.stroke()
      ctx.fillStyle = P.night ? tc.fill : tc.edge
      ctx.textBaseline = "middle"
      ctx.fillText(hpTxt, m.x, top - 6.6 * px)
      if (m === act && g.phase === "aim") {
        const bob = Math.sin(t * 5) * 4 * px
        ctx.beginPath()
        ctx.moveTo(m.x - 8 * px, top - 40 * px + bob)
        ctx.lineTo(m.x + 8 * px, top - 40 * px + bob)
        ctx.lineTo(m.x, top - 30 * px + bob)
        ctx.closePath()
        ctx.fillStyle = tc.fill
        ctx.fill()
        ctx.lineWidth = 1.5 * px
        ctx.strokeStyle = P.night ? "#fff" : tc.edge
        ctx.stroke()
      }
    }
    if (act && g.phase === "aim") drawAim(ctx, act, aimInfo, w, px, t)
    for (const m of g.moles) {
      if (m.talk && m.talk.until > ct && (!m.dead || m.dying)) {
        const fade = Math.min(1, (m.talk.until - ct) * 3)
        drawBubble(ctx, m.x, Math.max(m.y - 50 - 34 * px, 82 * px), m.talk.text, px, P.night, fade)
      }
    }
    for (const f of floats) {
      const k = (ct - f.t0) / (f.big ? 3 : 1.5)
      ctx.globalAlpha = Math.max(0, 1 - k * k)
      ctx.font = `800 ${(f.big ? 24 : 15) * px}px system-ui, sans-serif`
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      ctx.lineWidth = 3.5 * px
      ctx.strokeStyle = P.night ? "#000" : "rgba(0,0,0,0.75)"
      ctx.strokeText(f.text, f.x, f.y - k * 40)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, f.x, f.y - k * 40)
      ctx.globalAlpha = 1
    }
    ctx.restore()

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    drawHud(t)
  }

  // An ice block round a frozen mole; little flames on a burning one.
  function drawStatus(ctx, m, t) {
    if (m.frozen) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(m.x - 20, m.y - 47, 40, 49, 7)
      ctx.fillStyle = P.night ? "rgba(120,190,255,0.28)" : "rgba(190,235,255,0.55)"
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = P.night ? "rgba(160,215,255,0.9)" : "rgba(255,255,255,0.95)"
      ctx.stroke()
      ctx.strokeStyle = "rgba(255,255,255,0.8)"
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(m.x - 13, m.y - 40)
      ctx.lineTo(m.x - 5, m.y - 40)
      ctx.moveTo(m.x - 14, m.y - 34)
      ctx.lineTo(m.x - 14, m.y - 22)
      ctx.stroke()
      ctx.restore()
    }
    if (m.burn > 0) {
      ctx.save()
      for (let i = 0; i < 3; i++) {
        const fx0 = m.x + (i - 1) * 7
        const hgt = 10 + Math.sin(t * 14 + i * 2 + m.id) * 3 + (i === 1 ? 5 : 0)
        const base = m.y - BODY - 14
        ctx.beginPath()
        ctx.moveTo(fx0 - 5, base)
        ctx.quadraticCurveTo(fx0 - 5, base - hgt * 0.6, fx0, base - hgt)
        ctx.quadraticCurveTo(fx0 + 5, base - hgt * 0.6, fx0 + 5, base)
        ctx.closePath()
        ctx.fillStyle = i === 1 ? "#ffd84a" : "#ff7a22"
        ctx.fill()
      }
      ctx.restore()
    }
  }

  // Blowing sand during a sandstorm.
  function drawStorm(ctx, t) {
    ctx.save()
    ctx.fillStyle = P.night ? "rgba(90,70,40,0.18)" : "rgba(230,190,120,0.22)"
    ctx.fillRect(0, 0, T.w, H)
    ctx.strokeStyle = P.night ? "rgba(200,170,120,0.35)" : "rgba(255,235,190,0.6)"
    ctx.lineWidth = 1.5
    const dir = g.wind < 0 ? -1 : 1
    ctx.beginPath()
    for (let i = 0; i < T.w / 12; i++) {
      const x = (((hash01(i, 1) * T.w + dir * t * 520 * (0.6 + hash01(i, 2))) % T.w) + T.w) % T.w
      const y = hash01(i, 3) * H
      ctx.moveTo(x, y)
      ctx.lineTo(x - dir * 26, y + 2)
    }
    ctx.stroke()
    ctx.restore()
  }
  const hash01 = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return v - Math.floor(v)
  }

  function drawFx(ctx) {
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
        case "fire": {
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.size * (0.6 + k * 0.6) * (1 - k * 0.5), 0, Math.PI * 2)
          ctx.fillStyle = k < 0.3 ? `rgba(255,${230 - k * 300},120,${1 - k})` : `rgba(255,${140 - k * 100},40,${1 - k})`
          ctx.fill()
          break
        }
        case "smoke": {
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.size * (0.6 + k), 0, Math.PI * 2)
          ctx.fillStyle = P.night ? `rgba(70,70,80,${0.35 * (1 - k)})` : `rgba(90,90,95,${0.35 * (1 - k)})`
          ctx.fill()
          break
        }
        case "ring": {
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.size * (0.3 + k * 0.8), 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(255,240,200,${0.7 * (1 - k)})`
          ctx.lineWidth = 6 * (1 - k)
          ctx.stroke()
          break
        }
        case "debris":
          ctx.fillStyle = f.color
          ctx.globalAlpha = Math.min(1, (1 - k) * 2)
          ctx.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size)
          ctx.globalAlpha = 1
          break
        case "drop":
          ctx.fillStyle = f.color
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2)
          ctx.fill()
          break
        case "spark":
          ctx.strokeStyle = `rgba(255,220,120,${1 - k})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(f.x, f.y)
          ctx.lineTo(f.x - f.vx * 0.03, f.y - f.vy * 0.03)
          ctx.stroke()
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
        case "tracer":
          ctx.strokeStyle = `rgba(255,240,180,${1 - k})`
          ctx.lineWidth = 2.5
          ctx.beginPath()
          ctx.moveTo(f.x, f.y)
          ctx.lineTo(f.x2, f.y2)
          ctx.stroke()
          break
        default:
          break
      }
    }
  }

  function drawAim(ctx, m, a, w, px, t) {
    const c = centre(m)
    const tc = teamColors[m.team]
    const pt = driving() ? aim : remoteAim
    if (w.aim === "target" && pt) {
      crosshair(ctx, pt.x, pt.y, 14 * px, tc.fill, px)
      if (w.id === "airstrike") {
        ctx.setLineDash([6 * px, 6 * px])
        ctx.strokeStyle = tc.fill
        ctx.lineWidth = 2 * px
        ctx.beginPath()
        ctx.moveTo(pt.x, 0)
        ctx.lineTo(pt.x, pt.y)
        ctx.stroke()
        ctx.setLineDash([])
      }
      return
    }
    if (!a || (w.aim !== "power" && w.aim !== "dir")) return
    const ch = 70
    crosshair(ctx, c.x + a.nx * ch, c.y + a.ny * ch, 10 * px, tc.fill, px)
    if (w.aim === "dir") {
      ctx.setLineDash([5 * px, 7 * px])
      ctx.strokeStyle = P.night ? "rgba(255,80,80,0.8)" : "rgba(220,30,30,0.75)"
      ctx.lineWidth = 1.5 * px
      ctx.beginPath()
      ctx.moveTo(c.x + a.nx * 24, c.y + a.ny * 24)
      ctx.lineTo(c.x + a.nx * (w.id === "bat" ? 50 : 200), c.y + a.ny * (w.id === "bat" ? 50 : 200))
      ctx.stroke()
      ctx.setLineDash([])
      return
    }
    const n = Math.round(4 + a.power * 14)
    for (let i = 0; i < n; i++) {
      const k = i / 18
      const d = 26 + i * 7.5
      ctx.beginPath()
      ctx.arc(c.x + a.nx * d, c.y + a.ny * d, (2 + k * 5) * Math.min(1.4, px * 1.2), 0, Math.PI * 2)
      ctx.fillStyle = `rgb(255,${Math.round(220 - k * 190)},${Math.round(60 - k * 40)})`
      ctx.fill()
    }
    drawLabel(ctx, `${Math.round(a.power * 100)}%`, c.x - a.nx * 30, c.y - a.ny * 30 - 14 * px, 12 * px, P.night)
  }

  function crosshair(ctx, x, y, r, color, px) {
    ctx.lineWidth = 2.2 * px
    ctx.strokeStyle = P.night ? "#000" : "#fff"
    for (const lw of [4.5 * px, 2.2 * px]) {
      ctx.lineWidth = lw
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.moveTo(x - r * 1.6, y); ctx.lineTo(x - r * 0.5, y)
      ctx.moveTo(x + r * 0.5, y); ctx.lineTo(x + r * 1.6, y)
      ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x, y - r * 0.5)
      ctx.moveTo(x, y + r * 0.5); ctx.lineTo(x, y + r * 1.6)
      ctx.stroke()
      ctx.strokeStyle = color
    }
  }

  function drawHud(t) {
    const {dpr} = view
    const cw = canvas.width
    const u = dpr
    const pad = 8 * u
    const night = P.night
    const boxBg = night ? "rgba(0,0,0,0.72)" : "rgba(255,255,255,0.8)"
    const ink = night ? "#eaeaea" : "#1d1f1e"
    // Team cards.
    const startHp = PER_TEAM * 100
    for (const team of TEAMS) {
      const left = team === "a"
      const tc = teamColors[team]
      const hp = alive(team).reduce((s, m) => s + Math.max(0, m.hp), 0)
      const bw = 130 * u
      const bh = 34 * u
      const x = left ? pad : cw - pad - bw
      const y = pad
      ctx.beginPath()
      ctx.roundRect(x, y, bw, bh, 9 * u)
      ctx.fillStyle = boxBg
      ctx.fill()
      ctx.lineWidth = (g.turn === team && g.phase !== "over" ? 2.5 : 1) * u
      ctx.strokeStyle = g.turn === team && g.phase !== "over" ? tc.fill : night ? "#333" : "rgba(0,0,0,0.15)"
      ctx.stroke()
      ctx.font = `600 ${13 * u}px Fraunces, Georgia, serif`
      ctx.textAlign = "left"
      ctx.textBaseline = "top"
      ctx.fillStyle = ink
      ctx.fillText(nameOf(team), x + 9 * u, y + 5 * u, bw - 50 * u)
      ctx.textAlign = "right"
      ctx.font = `700 ${12 * u}px system-ui, sans-serif`
      ctx.fillText(`${alive(team).length}/${PER_TEAM}`, x + bw - 9 * u, y + 6 * u)
      const barW = bw - 18 * u
      ctx.fillStyle = night ? "#222" : "rgba(0,0,0,0.12)"
      ctx.beginPath()
      ctx.roundRect(x + 9 * u, y + 23 * u, barW, 6 * u, 3 * u)
      ctx.fill()
      ctx.fillStyle = tc.fill
      ctx.beginPath()
      ctx.roundRect(x + 9 * u, y + 23 * u, Math.max(0, Math.min(1, hp / startHp)) * barW, 6 * u, 3 * u)
      ctx.fill()
    }
    if (g.phase === "over") return
    // Timer and wind in the middle.
    const cx = cw / 2
    const r = 17 * u
    const y0 = pad + r
    ctx.beginPath()
    ctx.arc(cx, y0, r, 0, Math.PI * 2)
    ctx.fillStyle = boxBg
    ctx.fill()
    const retreat = g.phase === "retreat"
    const secs = retreat ? g.retreat : g.timer
    ctx.lineWidth = 2.5 * u
    ctx.strokeStyle = retreat ? "#ff9b2f" : teamColors[g.turn].fill
    ctx.stroke()
    ctx.font = `800 ${15 * u}px system-ui, sans-serif`
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = retreat ? "#ff9b2f" : g.timer < 5.5 ? "#ff453a" : ink
    ctx.fillText(g.phase === "aim" || retreat ? String(Math.max(0, Math.ceil(secs))) : "·", cx, y0 + 0.5 * u)
    // Wind gauge.
    const ww = 110 * u
    const wy = y0 + r + 10 * u
    ctx.beginPath()
    ctx.roundRect(cx - ww / 2, wy, ww, 9 * u, 4.5 * u)
    ctx.fillStyle = boxBg
    ctx.fill()
    const wl = (Math.abs(g.wind) * ww) / 2
    if (wl > 1) {
      const dir = Math.sign(g.wind)
      const gr = ctx.createLinearGradient(cx, 0, cx + dir * ww / 2, 0)
      gr.addColorStop(0, "rgba(80,170,255,0.5)")
      gr.addColorStop(1, "rgba(80,170,255,1)")
      ctx.fillStyle = gr
      ctx.fillRect(dir > 0 ? cx : cx - wl, wy + 1.5 * u, wl, 6 * u)
      // Moving chevrons.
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
    if (g.turnNo >= SUDDEN_DEATH) {
      ctx.font = `700 ${11 * u}px system-ui, sans-serif`
      ctx.fillStyle = "#4fb3ff"
      ctx.fillText("Water rising", cx, wy + 20 * u)
    }
  }

  /* ---------- Layout & input ---------- */

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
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

  const canAim = () => g && driving() && g.phase === "aim" && !paused && !card.shown && menu.hidden && activeMole() && !(g.shotsLeft && clock < g.shotReadyAt)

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
    if (!canAim()) return
    const p = toWorld(e.clientX, e.clientY)
    aim = {...p, sx: e.clientX, sy: e.clientY, moved: 0}
    canvas.setPointerCapture?.(e.pointerId)
    e.preventDefault()
  })
  canvas.addEventListener("pointermove", e => {
    if (!aim) return
    const p = toWorld(e.clientX, e.clientY)
    aim.moved = Math.max(aim.moved, Math.hypot(e.clientX - aim.sx, e.clientY - aim.sy))
    aim.x = p.x
    aim.y = p.y
    const m = activeMole()
    if (m && Math.abs(p.x - m.x) > 4) m.face = p.x > m.x ? 1 : -1
  })
  canvas.addEventListener("pointerup", () => {
    if (!aim) return
    const p = aim
    aim = null
    if (!canAim()) return
    const w = weapon(g.weapon[g.turn])
    const m = activeMole()
    if (w.aim === "place") {
      m.face = p.x >= m.x ? 1 : -1
      fire(null)
      return
    }
    if (w.aim === "target") {
      fire(null, {x: p.x, y: p.y})
      return
    }
    if (w.aim === "none") return
    const a = aimVector(p.x, p.y)
    if (!a) return
    if (w.aim === "power" && a.power < 0.05) return
    if (a.screen < 24) return
    fire(a)
  })
  canvas.addEventListener("pointercancel", () => { aim = null })

  const hold = (el, dir) => {
    const stop = () => { if (walking === dir) walking = 0 }
    el.addEventListener("pointerdown", e => {
      unlockAudio()
      if (!driving()) return
      walking = dir
      el.setPointerCapture?.(e.pointerId)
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
    jumpQueued = "fwd"
    jumpAt = now
  }
  $("#mo-jump").addEventListener("click", jump)
  $("#mo-weapon").addEventListener("click", () => {
    unlockAudio()
    if (menu.hidden) openMenu()
    else closeMenu()
  })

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
    const w = weapon(g.weapon[g.turn])
    const a = g.ammo[g.turn][w.id]
    const btn = $("#mo-weapon")
    btn.disabled = watching || g.phase !== "aim" || !!g.shotsLeft
    btn.innerHTML = `${icon(w.id)}<span class="mo-wname"></span>${a === -1 ? "" : `<span class="mo-count"></span>`}`
    if (a !== -1) btn.querySelector(".mo-count").textContent = String(a)
    btn.querySelector(".mo-wname").textContent = w.fuse ? `${w.name} · ${g.fuse[g.turn]}s` : w.name
    controls.dataset.team = g.turn
    const hint = $("#mo-hint")
    hint.textContent = g.phase === "over" ? "" : watching ? `${nameOf(g.turn)} is playing on the other phone` : g.phase === "aim" ? (g.shotsLeft ? "One more shot. Drag to aim." : HINTS[w.aim] || "") : g.phase === "retreat" ? (shots.some(s => s.kind === "hedgehog") ? "Run! Tap the map to set off the hedgehog." : "Run for cover!") : ""
    if (!menu.hidden && g.phase !== "aim") closeMenu()
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (!menu.hidden) closeMenu()
      else setPaused(!paused)
      return
    }
    if (!g || paused || card.shown || !driving()) return
    if (e.key === "ArrowLeft") walking = -1
    if (e.key === "ArrowRight") walking = 1
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jump() }
  })
  document.addEventListener("keyup", e => {
    if ((e.key === "ArrowLeft" && walking === -1) || (e.key === "ArrowRight" && walking === 1)) walking = 0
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
    aim = null
    walking = 0
    closeMenu()
    if (p) showCard()
    else card.hide()
    last = performance.now()
  }

  onThemeChange(() => {
    if (!T) return
    readTeamColors()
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
    const fresh = list => list.filter(f => !f.n).map(f => {
      f.n = 1
      return f
    })
    const newFx = fresh(fx).map(({n, ...f}) => f)
    const newFloats = fresh(floats).map(({x, y, text, color, t0, big}) => [r1(x), r1(y), text, color, r2(clock - t0), big ? 1 : 0])
    const craters = g.craters.slice(sentCraters)
    const from = sentCraters
    sentCraters = g.craters.length
    const act = activeMole()
    link.send({
      t: "mo",
      g: {storm: !!g.storm, turn: g.turn, active: g.active, phase: g.phase, timer: r2(g.timer), retreat: r2(g.retreat), wind: g.wind, liquid: r1(g.liquid), liquidTarget: g.liquidTarget, weapon: g.weapon, fuse: g.fuse, shotsLeft: g.shotsLeft, turnNo: g.turnNo, ammo: g.ammo},
      m: g.moles.map(m => [r1(m.x), r1(m.y), Math.round(m.hp), m.face, m.dead ? 1 : 0, m.air ? 1 : 0, m.walkT > 0 ? 1 : 0, r2(m.squash || 0), r2(Math.max(0, (m.hurtT || 0) - clock)), m.talk && m.talk.until > clock ? [m.talk.text, r2(m.talk.until - clock)] : 0, m.dying ? 1 : 0, m.frozen || 0, m.burn || 0]),
      s: shots.map(x => [x.kind, r1(x.x), r1(x.y), r1(x.vx), r1(x.vy), r2(x.spin || 0), x.dir || 0, x.fuse == null ? null : r2(x.fuse), x.air ? 1 : 0]),
      mi: g.mines.map(x => [r1(x.x), r1(x.y), r2(Math.max(0, (x.armAt || 0) - clock)), x.trigger == null ? -1 : r2(Math.max(0, x.trigger - clock))]),
      cr: g.crates.map(x => [r1(x.x), r1(x.y), x.kind, x.item, x.chute ? 1 : 0]),
      gr: g.graves.map(x => [r1(x.x), r1(x.y), x.team]),
      k: craters.length ? [from, craters] : 0,
      fx: newFx.length ? newFx : 0,
      fl: newFloats.length ? newFloats : 0,
      snd: netSounds.length ? netSounds : 0,
      sh: r1(shake),
      a: act && aim && g.phase === "aim" ? {x: r1(aim.x), y: r1(aim.y), info: aimVector(aim.x, aim.y)} : null,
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
  const aimAt = (o, x, y) => {
    if (o.tx == null || Math.hypot(x - o.x, y - o.y) > 160) { o.x = x; o.y = y }
    o.tx = x
    o.ty = y
  }

  /* Messages come from the other player's phone: take only known fields of the right type. */
  const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi
  const str = (v, max) => typeof v === "string" && v.length <= max
  const isWeapon = id => WEAPONS.some(w => w.id === id)
  const PHASES = new Set(["aim", "retreat", "settle", "dig", "drop", "over"])
  const SHOT_KINDS = new Set(["rocket", "missile", "grenade", "cluster", "bomblet", "charge", "hedgehog", "lavabomb"])
  function cleanLoadout(x, fallback) {
    const ammo = {}
    const wp = {}
    const fuse = {}
    for (const t of TEAMS) {
      ammo[t] = {}
      for (const w of WEAPONS) {
        const v = x.ammo && x.ammo[t] ? x.ammo[t][w.id] : undefined
        ammo[t][w.id] = Number.isInteger(v) && v >= -1 && v < 100 ? v : fallback.ammo[t][w.id]
      }
      wp[t] = x.weapon && isWeapon(x.weapon[t]) ? x.weapon[t] : "rocket"
      fuse[t] = x.fuse && [1, 2, 3, 4, 5].includes(x.fuse[t]) ? x.fuse[t] : 3
    }
    return {ammo, weapon: wp, fuse}
  }
  const freshLoadout = () => {
    const ammo = {}
    for (const t of TEAMS) {
      ammo[t] = {}
      for (const w of WEAPONS) ammo[t][w.id] = w.ammo === Infinity ? -1 : w.ammo
    }
    return {ammo}
  }
  function cleanG(x) {
    if (!x || typeof x !== "object" || !PHASES.has(x.phase)) return null
    return {
      // The turn only changes hands through a handover message.
      turn: g.turn,
      active: g.moles.some(m => m.id === x.active) ? x.active : g.active,
      phase: x.phase,
      timer: num(x.timer, -5, 100) ? x.timer : 0,
      retreat: num(x.retreat, -5, 100) ? x.retreat : 0,
      wind: num(x.wind, -2, 2) ? x.wind : 0,
      liquid: num(x.liquid, 0, H + 100) ? x.liquid : g.liquid,
      liquidTarget: num(x.liquidTarget, 0, H + 100) ? x.liquidTarget : g.liquidTarget,
      shotsLeft: x.shotsLeft === 1 ? 1 : 0,
      storm: !!x.storm,
      turnNo: Number.isInteger(x.turnNo) && x.turnNo >= 0 ? x.turnNo : g.turnNo,
      ...cleanLoadout(x, g),
    }
  }
  const W_MAX = MAX_W + 400
  const isPoint = (x, y) => num(x, -400, W_MAX) && num(y, -400, H + 400)
  const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : [])
  function cleanFx(f) {
    if (!f || typeof f !== "object" || !str(f.type, 12) || !isPoint(f.x, f.y)) return null
    const o = {type: f.type, x: f.x, y: f.y, life: num(f.life, 0, 10) ? f.life : 0, max: num(f.max, 0, 10) ? f.max : 0.5, n: 1}
    for (const k of ["vx", "vy", "size", "x2", "y2"]) if (num(f[k], -5000, 5000)) o[k] = f[k]
    if (str(f.color, 40)) o.color = f.color
    return o
  }
  function cleanSound(v) {
    if (!Array.isArray(v) || !str(v[0], 12) || !/^[a-z]+$/.test(v[0])) return null
    const k = v[1]
    if (k === undefined || num(k, 0, 10)) return [v[0], k]
    if (k && typeof k === "object" && num(k.pitch, 50, 5000) && num(k.syl, 1, 8) && str(k.mood, 8)) return [v[0], {pitch: k.pitch, syl: k.syl, mood: k.mood}]
    return null
  }

  function onStream(d) {
    if (!g || driving()) return
    const gs = cleanG(d.g)
    if (!gs) return
    Object.assign(g, gs)
    T.liquid = g.liquid
    if (Array.isArray(d.k) && Number.isInteger(d.k[0])) {
      const from = d.k[0]
      list(d.k[1], 60).forEach((c, i) => {
        if (from + i < g.craters.length || !Array.isArray(c) || !isPoint(c[0], c[1]) || !num(c[2], 1, 120)) return
        const cr = [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])]
        g.craters.push(cr)
        repaint(carve(T, cr[0], cr[1], cr[2]))
      })
      sentCraters = g.craters.length
    }
    list(d.m, g.moles.length).forEach((v, i) => {
      const m = g.moles[i]
      if (!m || !Array.isArray(v) || !isPoint(v[0], v[1]) || !num(v[2], -1000, 1000)) return
      const [x, y, hp, face, dead, air, walk, squash, hurtIn0, talk0, dying, frozen, burn] = v
      m.frozen = Number.isInteger(frozen) && frozen > 0 && frozen < 4 ? frozen : 0
      m.burn = Number.isInteger(burn) && burn > 0 && burn < 4 ? burn : 0
      const hurtIn = num(hurtIn0, 0, 5) ? hurtIn0 : 0
      const talk = Array.isArray(talk0) && str(talk0[0], 80) && num(talk0[1], 0, 10) ? talk0 : 0
      aimAt(m, x, y)
      m.hp = hp
      m.face = face < 0 ? -1 : 1
      m.dead = !!dead
      m.air = !!air
      m.walking = !!walk
      m.squash = num(squash, 0, 2) ? squash : 0
      m.hurtT = hurtIn ? clock + hurtIn : 0
      m.talk = talk ? {text: talk[0], until: clock + talk[1]} : m.talk && m.talk.until > clock + 0.3 ? {...m.talk, until: clock + 0.3} : null
      m.dying = !!dying
    })
    const n0 = v => (num(v, -5000, 5000) ? v : 0)
    shots = list(d.s, 40).filter(v => Array.isArray(v) && SHOT_KINDS.has(v[0]) && isPoint(v[1], v[2]))
      .map(([kind, x, y, vx, vy, spin, dir, fuse, air]) => ({kind, x, y, vx: n0(vx), vy: n0(vy), spin: n0(spin), dir: dir < 0 ? -1 : 1, fuse: num(fuse, -1, 20) ? fuse : null, air: !!air, age: 1}))
    const things = (old, items, make) => {
      items = items.filter(v => Array.isArray(v) && isPoint(v[0], v[1]))
      return items.map((v, i) => {
        const o = old[i] && old.length === items.length ? old[i] : make(v)
        Object.assign(o, make(v), {x: o.x, y: o.y})
        aimAt(o, v[0], v[1])
        return o
      })
    }
    const secs = v => (num(v, 0, 30) ? v : 0)
    g.mines = things(g.mines, list(d.mi, 40), ([x, y, arm, trig]) => ({x, y, armAt: clock + secs(arm), trigger: num(trig, 0, 30) ? clock + trig : null}))
    g.crates = things(g.crates, list(d.cr, 20), ([x, y, kind, item, chute]) => ({x, y, kind: kind === "health" ? "health" : "weapon", item: isWeapon(item) ? item : null, chute: !!chute}))
    g.graves = things(g.graves, list(d.gr, 20), ([x, y, team]) => ({x, y, team: team === "b" ? "b" : "a"}))
    for (const f of list(d.fx, 300)) {
      const o = cleanFx(f)
      if (o) fx.push(o)
    }
    for (const v of list(d.fl, 30)) {
      if (!Array.isArray(v) || !isPoint(v[0], v[1]) || !str(v[2], 40) || !str(v[3], 40)) continue
      floats.push({x: v[0], y: v[1], text: v[2], color: v[3], t0: clock - secs(v[4]), big: !!v[5], n: 1})
    }
    for (const v of list(d.snd, 40)) {
      const sd = cleanSound(v)
      if (sd) playSound(sd[0], sd[1])
    }
    shake = Math.max(shake, num(d.sh, 0, 60) ? d.sh : 0)
    const a = d.a
    remoteAim = a && isPoint(a.x, a.y) ? {x: a.x, y: a.y, info: a.info && num(a.info.nx, -1, 1) && num(a.info.ny, -1, 1) && num(a.info.angle, -7, 7) && num(a.info.power, 0, 1) ? {nx: a.info.nx, ny: a.info.ny, angle: a.info.angle, power: a.info.power, screen: 100} : null} : null
    const key = [g.turn, g.phase, g.weapon[g.turn], g.fuse[g.turn], g.shotsLeft, JSON.stringify(g.ammo[g.turn])].join("|")
    if (key !== controlsKey) {
      controlsKey = key
      updateControls()
    }
  }

  function watchTick(dt) {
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
    for (let i = g.craters.length; i < d.craters.length; i++) {
      const c = d.craters[i]
      g.craters.push(c)
      repaint(carve(T, c[0], c[1], c[2]))
    }
    sentCraters = g.craters.length
    for (const k of ["turn", "next", "active", "wind", "turnNo", "ammo", "weapon", "fuse", "liquid", "result", "storm"]) g[k] = d[k]
    const byId = new Map(g.moles.map(m => [m.id, m]))
    for (const dm of d.moles) {
      const m = byId.get(dm.id)
      if (!m) continue
      Object.assign(m, {x: dm.x, y: dm.y, hp: dm.hp, face: dm.face, dead: dm.dead, frozen: dm.frozen || 0, burn: dm.burn || 0, slip: 0, vx: 0, vy: 0, air: !dm.dead, tx: null, ty: null, walking: false, dying: false})
    }
    const settle = x => ({...x, vx: 0, vy: 0, air: true})
    g.mines = d.mines.map(x => settle({...x, armAt: 0, trigger: null}))
    g.crates = d.crates.map(x => settle({...x, chute: false}))
    g.graves = d.graves.map(settle)
    shots = []
    later = []
    remoteAim = null
    g.phase = "aim"
    g.timer = TURN_SECONDS
    g.retreat = 0
    g.shotsLeft = 0
    g.hurried = false
    g.statusDone = false
    g.eventDone = false
    g.dealt = {hit: 0, friendly: false, self: false, kills: 0}
    g.liquidTarget = g.liquid
    T.liquid = g.liquid
    aim = null
    walking = 0
    jumpQueued = null
    snapshot = JSON.stringify(d)
    save()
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

  const isName = n => typeof n === "string" && n.length <= 40
  const isScore = x => typeof x === "number" && Number.isFinite(x) && x >= 0 && x < 1e6
  const goodScore = s => Array.isArray(s) && s.length === 2 && s.every(isScore)
  // A snapshot from the other phone: the same checks as a saved game, plus clean values.
  const parseSnap = text => {
    if (!str(text, 200000)) throw new Error("bad snapshot")
    const d = JSON.parse(text)
    if (!d || d.v !== 1 || !MAPS.some(m => m.id === d.map) || !Number.isInteger(d.seed) || !num(d.width, MIN_W, MAX_W) || !TEAMS.includes(d.turn)) throw new Error("bad snapshot")
    if (!Array.isArray(d.moles) || d.moles.length !== PER_TEAM * 2) throw new Error("bad snapshot")
    d.moles = d.moles.map((m, i) => {
      if (!m || !isPoint(m.x, m.y) || !num(m.hp, 0, 1000) || !str(m.name, 24)) throw new Error("bad mole")
      const small = v => (Number.isInteger(v) && v > 0 && v < 4 ? v : 0)
      return {id: i, team: m.team === "b" ? "b" : "a", name: m.name, x: m.x, y: m.y, hp: m.hp, face: m.face < 0 ? -1 : 1, dead: !!m.dead, frozen: small(m.frozen), burn: small(m.burn)}
    })
    d.craters = list(d.craters, 5000).filter(c => Array.isArray(c) && isPoint(c[0], c[1]) && num(c[2], 1, 120))
    d.graves = list(d.graves, 20).filter(x => x && isPoint(x.x, x.y)).map(x => ({x: x.x, y: x.y, team: x.team === "b" ? "b" : "a"}))
    d.mines = list(d.mines, 40).filter(x => x && isPoint(x.x, x.y)).map(x => ({x: x.x, y: x.y}))
    d.crates = list(d.crates, 20).filter(x => x && isPoint(x.x, x.y)).map(x => ({x: x.x, y: x.y, kind: x.kind === "health" ? "health" : "weapon", item: isWeapon(x.item) ? x.item : "grenade"}))
    d.next = {a: Number.isInteger(d.next?.a) ? d.next.a : 0, b: Number.isInteger(d.next?.b) ? d.next.b : 0}
    d.active = Number.isInteger(d.active) ? d.active : 0
    d.wind = num(d.wind, -2, 2) ? d.wind : 0
    d.turnNo = Number.isInteger(d.turnNo) ? d.turnNo : 1
    d.liquid = num(d.liquid, 0, H + 100) ? d.liquid : H - 40
    d.result = ["a", "b", "draw"].includes(d.result) ? d.result : null
    d.storm = !!d.storm
    Object.assign(d, cleanLoadout(d, freshLoadout()))
    return d
  }

  function onNet(m) {
    try {
      if (m.t === "mo") onStream(m)
      else if (m.t === "mo-turn") takeOver(parseSnap(m.snap))
      else if (m.t === "mo-sync") {
        const d = parseSnap(m.snap)
        if (Array.isArray(m.names) && m.names.length === 2 && m.names.every(isName)) match.names = [...m.names]
        if (goodScore(m.score)) match.score = [...m.score]
        store(KEY.match, match)
        restore(d)
        sentCraters = g.craters.length
        paused = false
        last = performance.now()
        if (g.result) showCard()
        else card.hide()
        if (m.why === "new") toast(`${nameOf(myTeam === "a" ? "b" : "a")} started a new game`)
        else toast(`Connected. You play ${nameOf(myTeam)}.`)
      } else if (m.t === "mo-end") {
        const d = parseSnap(m.snap)
        if (goodScore(m.score)) match.score = [...m.score]
        store(KEY.match, match)
        g.result = d.result
        g.phase = "over"
        snapshot = JSON.stringify(d)
        save()
        updateControls()
        setTimeout(() => {
          playSound("end")
          showCard()
        }, 1400)
      } else if (m.t === "mo-pause") setPaused(!!m.p, "paused", true)
      else if (m.t === "mo-score" && goodScore(m.score)) {
        match.score = [...m.score]
        store(KEY.match, match)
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
          restore(JSON.parse(snapshot))
          sendSync("connect")
          paused = false
          last = performance.now()
          if (g.result) showCard()
          else card.hide()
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
