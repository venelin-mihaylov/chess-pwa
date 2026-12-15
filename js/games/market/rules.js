// Downtown rules: pure, so the tests and both phones replay the same game.
// A game is its seed plus the list of actions taken; the state is rebuilt by replaying them,
// so dice and cards come out the same after an undo, a reload or on the other phone.
//
// Two players go round the city buying places. Land on a rival's place and you pay them;
// own a whole street and you can build it up. Turn down a place and your rival may buy it
// instead. After the last round (20 unless the game says otherwise; 0 means no limit) the richer
// player wins, unless one goes broke first.
// Rules version 3: once a turned-down place is settled (the rival bought it or passed too, or
// couldn't afford it), the turn ends by itself. Version 2 games, saved before, replay as they were.
// (Internal kinds keep their first names: cross = Start, stocks = Traffic Jam, fair = City Park,
// sheriff = Wrong Turn, crier = Breaking News, toll = Parking Fine, gate = transport, mill = energy.)

export const SIDES = ["r", "y"]
/** Rounds in a game unless it says otherwise; a game with rounds 0 has no limit. */
export const ROUNDS = 20
export const START_CASH = 170
export const PASS_BONUS = 25
export const MAX_LEVEL = 3
/** The rules version new games are played by (see above). */
export const VERSION = 3
export const other = s => (s === "r" ? "y" : "r")

/** Streets: a full set doubles the rent and lets you build. build: cost of one upgrade. */
export const GROUPS = {
  oldtown: {name: "Old Town", tint: "yellow", build: 8},
  shopping: {name: "Shopping Street", tint: "orange", build: 8},
  downtown: {name: "Downtown", tint: "red", build: 12},
  centre: {name: "City Centre", tint: "purple", build: 12},
  beach: {name: "Beachfront", tint: "blue", build: 16},
  villas: {name: "Villa Hill", tint: "green", build: 16},
}

const trade = (name, group, price) => ({kind: "trade", name, group, price})
const gate = name => ({kind: "gate", name, price: 25})
const crier = {kind: "crier", name: "Breaking News"}
// 32 spaces, 8 to a side; corners at 0, 8, 16 and 24, a transport hub in the middle of each side.
export const SPACES = [
  {kind: "cross", name: "Start"},
  trade("Corner Shop", "oldtown", 12),
  crier,
  trade("Bakery", "oldtown", 12),
  gate("Train Station"),
  trade("Café", "oldtown", 14),
  {kind: "toll", name: "Parking Fine"},
  trade("Bookshop", "shopping", 18),
  {kind: "stocks", name: "Traffic Jam"},
  trade("Fashion Store", "shopping", 18),
  {kind: "mill", name: "Solar Farm", price: 30},
  trade("Shoe Shop", "shopping", 20),
  gate("Bus Station"),
  trade("Supermarket", "downtown", 22),
  trade("Cinema", "downtown", 22),
  trade("Gym", "downtown", 24),
  {kind: "fair", name: "City Park"},
  trade("Restaurant", "centre", 26),
  crier,
  trade("Hotel", "centre", 26),
  gate("Ferry Port"),
  trade("Shopping Mall", "centre", 28),
  {kind: "mill", name: "Wind Farm", price: 30},
  trade("Beach Bar", "beach", 30),
  {kind: "sheriff", name: "Wrong Turn"},
  trade("Surf Shop", "beach", 30),
  trade("Marina", "beach", 32),
  crier,
  gate("Airport"),
  trade("Garden Villa", "villas", 35),
  trade("Pool Villa", "villas", 35),
  trade("Sea-View Villa", "villas", 40),
]
export const N = SPACES.length
export const STOCKS = SPACES.findIndex(s => s.kind === "stocks")
export const ownable = i => SPACES[i] && ["trade", "mill", "gate"].includes(SPACES[i].kind)
const TOP_VILLA = SPACES.findIndex(s => s.name === "Sea-View Villa")
/** Rent at a transport hub, by how many hubs the owner holds. */
export const GATE_RENT = [4, 8, 16, 30]
export const groupOf = g => SPACES.map((s, i) => i).filter(i => SPACES[i].group === g)

// Rent by upgrade level, as a share of the price.
const RENT = [0.2, 1, 3, 6]
export const rentAt = (price, level) => Math.max(1, Math.round(price * RENT[level]))
export const pawnValue = i => Math.floor(SPACES[i].price / 2)
export const redeemCost = i => Math.ceil(pawnValue(i) * 1.1)
export const buildCost = i => GROUPS[SPACES[i].group].build

export const CARDS = [
  {text: "Bonus day: your company pays you 15 coins.", gain: 15},
  {text: "Flat tyre. Pay 8 coins into the City Park fund.", pay: 8},
  {text: "A tourist loves your place. Collect 10 coins from your rival.", fromRival: 10},
  {text: "You lose a bet on the match. Pay your rival 10 coins.", toRival: 10},
  {text: `Head back to Start and collect ${PASS_BONUS} coins.`, goto: 0},
  {text: "Take a tour of the nearest energy farm.", nearest: "mill"},
  {text: "Catch a ride to the nearest transport hub.", nearest: "gate"},
  {text: "Wrong lane! You're stuck in the Traffic Jam.", stocks: true},
  {text: "Repairs: pay 3 coins for each house you own (a hotel counts as three).", repairs: 3},
  {text: "Go back three spaces.", back: 3},
  {text: "You're invited to the Sea-View Villa.", goto: TOP_VILLA},
  {text: "You find a wallet on the street. Collect 12 coins.", gain: 12},
  {text: "Taxes: pay a tenth of your coins into the City Park fund.", tithe: true},
]

/* ---------- Randomness ---------- */

function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rngAt = (seed, n) => mulberry((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0)
function shuffled(seed, n) {
  const r = rngAt(seed ^ 0x5eed, n)
  const order = CARDS.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

/* ---------- State ---------- */

export function newState(seed, v = VERSION, rounds = ROUNDS) {
  return {
    v, seed, rounds, turns: 0, turn: "r", phase: "roll",
    pos: {r: 0, y: 0}, cash: {r: START_CASH, y: START_CASH}, stocks: {r: false, y: false},
    owner: SPACES.map(() => null), level: SPACES.map(() => 0), pawned: SPACES.map(() => false),
    pot: 0, dice: null, deck: shuffled(seed, 0), deckPos: 0, shuffles: 0,
    pending: null, over: null, n: 0,
    events: [],  // what the last action did, for the screen: {move}, {card}, {pay}, {say}...
  }
}

export const round = s => (s.rounds ? Math.min(s.rounds, Math.floor(s.turns / 2) + 1) : Math.floor(s.turns / 2) + 1)
/** Who has to act now: the player whose turn it is, or the one answering an offer. */
export const actor = s => (s.pending && s.pending.to ? s.pending.to : s.turn)
export const owns = (s, side, g) => groupOf(g).every(i => s.owner[i] === side)
export const upgrades = (s, side) => SPACES.reduce((n, _, i) => n + (s.owner[i] === side ? s.level[i] : 0), 0)

/** Everything a merchant has: cash, trades at their price (half if pawned), upgrades at cost. */
export function worth(s, side) {
  let w = s.cash[side]
  SPACES.forEach((sp, i) => {
    if (s.owner[i] !== side) return
    w += s.pawned[i] ? pawnValue(i) : sp.price
    if (sp.kind === "trade") w += s.level[i] * buildCost(i)
  })
  return w
}

/** What the most cash a merchant could raise by selling every upgrade and pawning everything. */
export function canRaise(s, side) {
  let v = 0
  SPACES.forEach((sp, i) => {
    if (s.owner[i] !== side) return
    if (sp.kind === "trade") v += Math.floor(s.level[i] * buildCost(i) / 2)
    if (!s.pawned[i]) v += pawnValue(i)
  })
  return v
}

/** Rent for landing on space i with this dice total; 0 if nothing is owed. */
export function rentFor(s, i, diceTotal) {
  const sp = SPACES[i]
  const o = s.owner[i]
  if (!o || s.pawned[i]) return 0
  if (sp.kind === "gate") return GATE_RENT[SPACES.filter((x, j) => x.kind === "gate" && s.owner[j] === o).length - 1]
  if (sp.kind === "mill") {
    const mills = SPACES.filter((x, j) => x.kind === "mill" && s.owner[j] === o).length
    return diceTotal * (mills === 2 ? 5 : 2)
  }
  const base = rentAt(sp.price, s.level[i])
  return s.level[i] === 0 && owns(s, o, sp.group) ? base * 2 : base
}

/* ---------- Actions ---------- */

// Each action: {t: "roll"} | {t: "buy"} | {t: "pass"} | {t: "build", s} | {t: "sell", s} |
// {t: "pawn", s} | {t: "redeem", s} | {t: "offer", give: {cash, spaces}, get: {cash, spaces}} |
// {t: "accept"} | {t: "decline"} | {t: "end"} | {t: "concede"}

const say = (s, text) => s.events.push({say: text})

function pay(s, from, amount, to) {
  if (amount <= 0) return
  s.cash[from] -= amount
  if (to === "pot") s.pot += amount
  else if (to) s.cash[to] += amount
  s.events.push({pay: amount, from, to: to || "bank"})
}

function moveTo(s, side, target, {bonus = true, steps = null} = {}) {
  const from = s.pos[side]
  const passed = bonus && (steps != null ? from + steps >= N : target < from)
  s.pos[side] = target
  s.events.push({move: side, from, to: target, steps: steps ?? (target - from + N) % N, jump: steps == null})
  if (passed) {
    s.cash[side] += PASS_BONUS
    s.events.push({gain: PASS_BONUS, side, why: "cross"})
  }
}

function toStocks(s, side) {
  s.events.push({move: side, from: s.pos[side], to: STOCKS, jump: true, stocks: true})
  s.pos[side] = STOCKS
  s.stocks[side] = true
}

function draw(s) {
  if (s.deckPos >= s.deck.length) {
    s.shuffles += 1
    s.deck = shuffled(s.seed, s.shuffles)
    s.deckPos = 0
  }
  return CARDS[s.deck[s.deckPos++]]
}

/** What happens on the space the player has just reached. */
function land(s, side, depth = 0) {
  const i = s.pos[side]
  const sp = SPACES[i]
  const total = s.dice ? s.dice[0] + s.dice[1] : 7
  if (ownable(i)) {
    const o = s.owner[i]
    if (!o) s.pending = {kind: "buy", s: i}
    else if (o !== side) {
      const rent = rentFor(s, i, total)
      if (rent) pay(s, side, rent, o)
      else say(s, `${sp.name} is pawned: no rent.`)
    }
    return
  }
  switch (sp.kind) {
    case "toll":
      pay(s, side, Math.max(5, Math.round(Math.max(0, s.cash[side]) / 10)), "pot")
      break
    case "fair":
      if (s.pot > 0) {
        s.cash[side] += s.pot
        s.events.push({gain: s.pot, side, why: "fair"})
        s.pot = 0
      }
      break
    case "sheriff":
      toStocks(s, side)
      break
    case "crier": {
      const c = draw(s)
      s.events.push({card: c.text})
      if (c.gain) { s.cash[side] += c.gain; s.events.push({gain: c.gain, side, why: "card"}) }
      if (c.pay) pay(s, side, c.pay, "pot")
      if (c.fromRival) pay(s, other(side), c.fromRival, side)
      if (c.toRival) pay(s, side, c.toRival, other(side))
      if (c.repairs) pay(s, side, c.repairs * upgrades(s, side), "pot")
      if (c.tithe) pay(s, side, Math.floor(Math.max(0, s.cash[side]) / 10), "pot")
      if (c.stocks) toStocks(s, side)
      if (c.goto != null) moveTo(s, side, c.goto)
      if (c.back) moveTo(s, side, (s.pos[side] - c.back + N) % N, {bonus: false})
      if (c.nearest) {
        let j = s.pos[side]
        do j = (j + 1) % N; while (SPACES[j].kind !== c.nearest)
        moveTo(s, side, j)
      }
      if ((c.goto != null || c.back || c.nearest) && depth < 2) land(s, side, depth + 1)
      break
    }
    default:
      break
  }
}

/** Why an action can't be taken now, or null if it can. */
export function check(s, a) {
  if (s.over) return "The game is over"
  const me = s.turn
  const p = s.pending
  const mine = i => Number.isInteger(i) && ownable(i) && s.owner[i] === me
  switch (a && a.t) {
    case "roll":
      if (p || s.phase !== "roll") return "Not now"
      if (s.cash[me] < 0) return "Pay your debts first"
      return null
    case "buy":
      if (!p || (p.kind !== "buy" && p.kind !== "offer")) return "Nothing to buy"
      return s.cash[actor(s)] >= SPACES[p.s].price ? null : "Not enough coins"
    case "pass":
      return p && (p.kind === "buy" || p.kind === "offer") ? null : "Nothing to pass on"
    case "end":
      if (p || s.phase !== "act") return "Not now"
      return s.cash[me] < 0 ? "Pay your debts first" : null
    case "build": {
      if (p) return "Not now"
      if (!mine(a.s) || SPACES[a.s].kind !== "trade") return "Not yours"
      const g = SPACES[a.s].group
      if (!owns(s, me, g)) return "Own the whole street first"
      if (groupOf(g).some(i => s.pawned[i])) return "Redeem the street first"
      if (s.level[a.s] >= MAX_LEVEL) return "Built up already"
      return s.cash[me] >= buildCost(a.s) ? null : "Not enough coins"
    }
    case "sell":
      if (p) return "Not now"
      return mine(a.s) && s.level[a.s] > 0 ? null : "Nothing to sell"
    case "pawn":
      if (p) return "Not now"
      if (!mine(a.s) || s.pawned[a.s]) return "Can't pawn that"
      return SPACES[a.s].kind === "trade" && groupOf(SPACES[a.s].group).some(i => s.level[i] > 0) ? "Sell the houses on this street first" : null
    case "redeem":
      if (p) return "Not now"
      if (!mine(a.s) || !s.pawned[a.s]) return "Not pawned"
      return s.cash[me] >= redeemCost(a.s) ? null : "Not enough coins"
    case "offer": {
      if (p) return "Not now"
      const side = (d, who) => d && Number.isInteger(d.cash) && d.cash >= 0 && d.cash <= Math.max(0, s.cash[who]) && Array.isArray(d.spaces) &&
        d.spaces.every(i => Number.isInteger(i) && ownable(i) && s.owner[i] === who && (SPACES[i].kind !== "trade" || groupOf(SPACES[i].group).every(j => s.level[j] === 0)))
      if (!side(a.give, me) || !side(a.get, other(me))) return "That offer doesn't work"
      if (!a.give.cash && !a.get.cash && !a.give.spaces.length && !a.get.spaces.length) return "Offer something"
      return null
    }
    case "accept":
    case "decline":
      return p && p.kind === "trade" ? null : "No offer to answer"
    case "concede":
      return s.cash[actor(s)] < 0 ? null : "Only when you can't pay"
    default:
      return "Unknown action"
  }
}

/** Take an action (checked first). Returns the state, changed in place. */
export function apply(s, a) {
  const why = check(s, a)
  if (why) throw new Error(why)
  s.events = []
  s.n += 1
  const me = s.turn
  const p = s.pending
  switch (a.t) {
    case "roll": {
      const r = rngAt(s.seed, s.n)
      s.dice = [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)]
      s.events.push({dice: s.dice, side: me})
      s.phase = "act"
      const steps = s.dice[0] + s.dice[1]
      moveTo(s, me, (s.pos[me] + steps) % N, {steps})
      land(s, me)
      break
    }
    case "buy": {
      const who = actor(s)
      pay(s, who, SPACES[p.s].price, null)
      s.owner[p.s] = who
      s.events.push({bought: p.s, side: who})
      s.pending = null
      if (p.kind === "offer") settled(s)
      break
    }
    case "pass":
      // Turned down: the rival may buy it at the same price.
      if (p.kind === "buy") {
        s.events.push({declined: p.s, side: me})
        if (s.v >= 3 && s.cash[other(me)] < SPACES[p.s].price) {
          s.pending = null
          settled(s)
        } else s.pending = {kind: "offer", s: p.s, to: other(me)}
      } else {
        s.pending = null
        s.events.push({declined: p.s, side: p.to})
        settled(s)
      }
      break
    case "build":
      pay(s, me, buildCost(a.s), null)
      s.level[a.s] += 1
      s.events.push({built: a.s, side: me})
      break
    case "sell":
      s.level[a.s] -= 1
      s.cash[me] += Math.floor(buildCost(a.s) / 2)
      s.events.push({sold: a.s, side: me})
      break
    case "pawn":
      s.pawned[a.s] = true
      s.cash[me] += pawnValue(a.s)
      s.events.push({pawned: a.s, side: me})
      break
    case "redeem":
      pay(s, me, redeemCost(a.s), null)
      s.pawned[a.s] = false
      s.events.push({redeemed: a.s, side: me})
      break
    case "offer":
      s.pending = {kind: "trade", to: other(me), give: {cash: a.give.cash, spaces: [...a.give.spaces]}, get: {cash: a.get.cash, spaces: [...a.get.spaces]}}
      s.events.push({offered: true})
      break
    case "accept": {
      const them = p.to
      s.cash[me] += p.get.cash - p.give.cash
      s.cash[them] += p.give.cash - p.get.cash
      for (const i of p.give.spaces) s.owner[i] = them
      for (const i of p.get.spaces) s.owner[i] = me
      s.pending = null
      s.events.push({traded: true})
      break
    }
    case "decline":
      s.pending = null
      s.events.push({refused: true})
      break
    case "end":
      nextTurn(s)
      break
    case "concede": {
      const loser = actor(s)
      s.over = {winner: other(loser), reason: "broke"}
      break
    }
  }
  return s
}

// A turned-down place is settled: from version 3 the turn ends there (unless its player is in debt).
function settled(s) {
  if (s.v >= 3 && s.cash[s.turn] >= 0) {
    s.events.push({ended: s.turn})
    nextTurn(s)
  }
}

function nextTurn(s) {
  s.turns += 1
  s.dice = null
  s.phase = "roll"
  let next = other(s.turn)
  // A player stuck in the traffic jam misses one turn (if both are, they each miss one).
  for (let k = 0; k < 2 && s.stocks[next]; k++) {
    s.stocks[next] = false
    s.turns += 1
    s.events.push({missed: next})
    next = other(next)
  }
  s.turn = next
  if (s.rounds && s.turns >= s.rounds * 2) {
    const a = worth(s, "r")
    const b = worth(s, "y")
    s.over = {winner: a === b ? null : a > b ? "r" : "y", reason: "rounds"}
  }
}

/** Rebuild a game from its seed and actions. Throws if any action isn't allowed. */
export function replay(seed, actions, v = VERSION, rounds = ROUNDS) {
  const s = newState(seed, v, rounds)
  for (const a of actions) apply(s, a)
  return s
}
