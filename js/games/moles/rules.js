// Moles: the fixed numbers, the names and the things moles say.
import {WEAPONS} from "./weapons.js"

export const TEAMS = ["a", "b"]
export const PER_TEAM = 4
export const TURN_SECONDS = 45
export const GRAV = 620
export const BODY = 18          // feet to body centre
export const R = 15             // body radius
export const SUDDEN_DEATH = 24  // turns before the water starts rising
export const STATUS_MAX = 3     // longest a mole stays frozen or burning, in turns

export const NAMES = ["Digby", "Clod", "Mabel", "Pip", "Nibs", "Gravel", "Truffle", "Burrows", "Tuppence", "Bramble", "Spud", "Wiggles", "Crumb", "Dusty", "Pebble", "Loam", "Murphy", "Snuffles", "Biscuit", "Clover", "Mortimer", "Fudge", "Peat", "Humphrey"]

export const LINES = {
  start: ["My turn!", "Dig in!", "Here goes nothing", "Watch this", "Hold my snout", "Who wants some?", "I'm on it", "Squeak!", "Right then", "Time to shine"],
  fire: ["Fire!", "Catch!", "Special delivery!", "Incoming!", "Yeet!", "Take that!", "Present for you!"],
  hurt: ["Ow!", "My snout!", "Rude!", "Ouch!", "Hey!", "Not the helmet!", "Oof!", "That stings"],
  big: ["Aaargh!", "That's gonna leave a mark", "My whiskers!", "Oh, come ON"],
  die: ["Tell mum I dug well", "Bye!", "I regret nothing", "Avenge meee", "Worth it", "Tunnel... of... light"],
  drown: ["Blub blub", "Can't swim!", "Glub!"],
  lava: ["Hot hot hot!", "Toasty!", "Ow ow ow!"],
  space: ["Into the void!", "One small step... oops", "See you, space mole", "Wheeee!"],
  oops: ["Oops", "Meant that", "Whoops!", "Nobody saw that"],
  sorry: ["Sorry!", "My bad!", "Friendly fire!"],
  gloat: ["Ha!", "Gotcha!", "Bullseye!", "Too easy", "Dug you a grave"],
  miss: ["Hmm", "Wind did it", "Close enough", "Warning shot"],
  crate: ["Ooh, shiny!", "Mine!", "Presents!", "Loot!"],
  hedgehog: ["Go get 'em, Spike!", "Off you pop"],
  airstrike: ["Air support!", "Look up!", "Raining rockets!"],
  skip: ["I'll sit this one out", "Pass", "Nap time"],
  teleportFail: ["Too solid!", "Can't go there"],
  hurry: ["Hurry up!", "Any day now"],
  win: ["We won!", "Victory!", "Who's the mole now?", "Hooray!"],
  freeze: ["Brrr!", "So... cold...", "Can't feel my snout", "Ice ice baby"],
  thaw: ["Thawed!", "Warm again", "I'm free!"],
  burn: ["Hot hot hot!", "My fur's on fire!", "Toasty!", "Stop, drop and dig!"],
}

export const pick = a => a[Math.floor(Math.random() * a.length)]
export const other = t => (t === "a" ? "b" : "a")

/** Starting ammo for both teams: -1 means unlimited. */
export function freshAmmo() {
  const ammo = {}
  for (const t of TEAMS) {
    ammo[t] = {}
    for (const w of WEAPONS) ammo[t][w.id] = w.ammo === Infinity ? -1 : w.ammo
  }
  return ammo
}
