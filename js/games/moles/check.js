// Moles on two phones: messages come from the other player's phone, so take only
// known fields, of the right type and in range, and rebuild everything else.
import {H, MAPS, MIN_W, MAX_W} from "./terrain.js"
import {WEAPONS} from "./weapons.js"
import {TEAMS, PER_TEAM, STATUS_MAX, freshAmmo} from "./rules.js"

export const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi
export const str = (v, max) => typeof v === "string" && v.length <= max
export const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : [])
export const isPoint = (x, y) => num(x, -400, MAX_W + 400) && num(y, -400, H + 400)
export const isWeapon = id => WEAPONS.some(w => w.id === id)
export const isName = n => str(n, 40)
export const goodScore = s => Array.isArray(s) && s.length === 2 && s.every(x => num(x, 0, 1e6))
const or = (v, ok, fallback) => (ok ? v : fallback)
const status = v => (Number.isInteger(v) && v > 0 && v <= STATUS_MAX ? v : 0)
const side = v => (v < 0 ? -1 : 1)
const teamOf = v => (v === "b" ? "b" : "a")

const PHASES = new Set(["aim", "retreat", "settle", "dig", "drop", "over"])
const SHOT_KINDS = new Set(["rocket", "missile", "grenade", "cluster", "bomblet", "charge", "hedgehog", "lavabomb"])

/** Ammo, chosen weapon and fuse for both teams. */
export function cleanLoadout(x, fallbackAmmo) {
  const ammo = {}
  const weapon = {}
  const fuse = {}
  for (const t of TEAMS) {
    ammo[t] = {}
    for (const w of WEAPONS) {
      const v = x.ammo && x.ammo[t] ? x.ammo[t][w.id] : undefined
      ammo[t][w.id] = Number.isInteger(v) && v >= -1 && v < 100 ? v : fallbackAmmo[t][w.id]
    }
    weapon[t] = x.weapon && isWeapon(x.weapon[t]) ? x.weapon[t] : "rocket"
    fuse[t] = x.fuse && [1, 2, 3, 4, 5].includes(x.fuse[t]) ? x.fuse[t] : 3
  }
  return {ammo, weapon, fuse}
}

/** The turn's state from a live frame. The turn itself only changes hands through a handover. */
export function cleanG(x, g) {
  if (!x || typeof x !== "object" || !PHASES.has(x.phase)) return null
  return {
    turn: g.turn,
    active: or(x.active, g.moles.some(m => m.id === x.active), g.active),
    phase: x.phase,
    timer: or(x.timer, num(x.timer, -5, 100), 0),
    retreat: or(x.retreat, num(x.retreat, -5, 100), 0),
    wind: or(x.wind, num(x.wind, -2, 2), 0),
    liquid: or(x.liquid, num(x.liquid, 0, H + 100), g.liquid),
    liquidTarget: or(x.liquidTarget, num(x.liquidTarget, 0, H + 100), g.liquidTarget),
    shotsLeft: x.shotsLeft === 1 ? 1 : 0,
    storm: !!x.storm,
    turnNo: or(x.turnNo, Number.isInteger(x.turnNo) && x.turnNo >= 0, g.turnNo),
    ...cleanLoadout(x, g.ammo),
  }
}

/** One mole in a live frame: [x, y, hp, face, dead, air, walking, squash, hurt in, talk, dying, frozen, burn]. */
export function cleanMole(v) {
  if (!Array.isArray(v) || !isPoint(v[0], v[1]) || !num(v[2], -1000, 1000)) return null
  const [x, y, hp, face, dead, air, walking, squash, hurtIn, talk, dying, frozen, burn] = v
  return {
    x, y, hp, face: side(face), dead: !!dead, air: !!air, walking: !!walking, dying: !!dying,
    squash: or(squash, num(squash, 0, 2), 0),
    hurtIn: or(hurtIn, num(hurtIn, 0, 5), 0),
    talk: Array.isArray(talk) && str(talk[0], 80) && num(talk[1], 0, 10) ? talk : null,
    frozen: status(frozen),
    burn: status(burn),
  }
}

const n0 = v => or(v, num(v, -5000, 5000), 0)

/** A shot in flight: [kind, x, y, vx, vy, spin, dir, fuse, air]. */
export function cleanShot(v) {
  if (!Array.isArray(v) || !SHOT_KINDS.has(v[0]) || !isPoint(v[1], v[2])) return null
  const [kind, x, y, vx, vy, spin, dir, fuse, air] = v
  return {kind, x, y, vx: n0(vx), vy: n0(vy), spin: n0(spin), dir: side(dir), fuse: or(fuse, num(fuse, -1, 20), null), air: !!air, age: 1}
}

/** A particle: only the fields particles have. */
export function cleanFx(f) {
  if (!f || typeof f !== "object" || !str(f.type, 12) || !isPoint(f.x, f.y)) return null
  const o = {type: f.type, x: f.x, y: f.y, life: or(f.life, num(f.life, 0, 10), 0), max: or(f.max, num(f.max, 0, 10), 0.5), n: 1}
  for (const k of ["vx", "vy", "size", "x2", "y2"]) if (num(f[k], -5000, 5000)) o[k] = f[k]
  if (str(f.color, 40)) o.color = f.color
  return o
}

/** A sound to play: [name] or [name, strength] or [name, voice]. */
export function cleanSound(v) {
  if (!Array.isArray(v) || !str(v[0], 12) || !/^[a-z]+$/.test(v[0])) return null
  const k = v[1]
  if (k === undefined || num(k, 0, 10)) return [v[0], k]
  if (k && typeof k === "object" && num(k.pitch, 50, 5000) && num(k.syl, 1, 8) && str(k.mood, 8)) return [v[0], {pitch: k.pitch, syl: k.syl, mood: k.mood}]
  return null
}

/** The other phone's aim: where its finger is, and the angle and power it gives. */
export function cleanAim(a) {
  if (!a || !isPoint(a.x, a.y)) return null
  const i = a.info
  const info = i && num(i.nx, -1, 1) && num(i.ny, -1, 1) && num(i.angle, -7, 7) && num(i.power, 0, 1) ? {nx: i.nx, ny: i.ny, angle: i.angle, power: i.power, screen: 100} : null
  return {x: a.x, y: a.y, info}
}

const bad = what => {
  throw new Error(`bad ${what}`)
}

/** A whole saved game, as text: the same checks as a saved game, plus clean values. Throws if unusable. */
export function parseSnap(text) {
  if (!str(text, 200000)) bad("snapshot")
  const d = JSON.parse(text)
  if (!d || d.v !== 1 || !MAPS.some(m => m.id === d.map) || !Number.isInteger(d.seed) || !num(d.width, MIN_W, MAX_W) || !TEAMS.includes(d.turn)) bad("snapshot")
  if (!Array.isArray(d.moles) || d.moles.length !== PER_TEAM * 2) bad("snapshot")
  d.moles = d.moles.map((m, i) => {
    if (!m || !isPoint(m.x, m.y) || !num(m.hp, 0, 1000) || !str(m.name, 24)) bad("mole")
    return {id: i, team: teamOf(m.team), name: m.name, x: m.x, y: m.y, hp: m.hp, face: side(m.face), dead: !!m.dead, frozen: status(m.frozen), burn: status(m.burn)}
  })
  const at = x => x && isPoint(x.x, x.y)
  d.craters = list(d.craters, 5000).filter(c => Array.isArray(c) && isPoint(c[0], c[1]) && num(c[2], 1, 120))
  d.graves = list(d.graves, 20).filter(at).map(x => ({x: x.x, y: x.y, team: teamOf(x.team)}))
  d.mines = list(d.mines, 40).filter(at).map(x => ({x: x.x, y: x.y}))
  d.crates = list(d.crates, 20).filter(at).map(x => ({x: x.x, y: x.y, kind: x.kind === "health" ? "health" : "weapon", item: isWeapon(x.item) ? x.item : "grenade"}))
  d.next = {a: or(d.next?.a, Number.isInteger(d.next?.a), 0), b: or(d.next?.b, Number.isInteger(d.next?.b), 0)}
  d.active = or(d.active, Number.isInteger(d.active), 0)
  d.wind = or(d.wind, num(d.wind, -2, 2), 0)
  d.turnNo = or(d.turnNo, Number.isInteger(d.turnNo), 1)
  d.liquid = or(d.liquid, num(d.liquid, 0, H + 100), H - 40)
  d.result = ["a", "b", "draw"].includes(d.result) ? d.result : null
  d.storm = !!d.storm
  Object.assign(d, cleanLoadout(d, freshAmmo()))
  return d
}
