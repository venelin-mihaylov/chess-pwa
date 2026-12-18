// Rule tests for the games written here (chess and checkers rules come from libraries).
// Run: node tools/test-rules.mjs
import assert from "node:assert/strict"
import * as R from "../js/games/reversi.js"
import * as C from "../js/games/connect4.js"
import * as H from "../js/games/airhockey.js"
import * as K from "../js/games/moles/terrain.js"
import {packDesc, unpackDesc, qrSvg} from "../js/netplay.js"
import * as Chk from "../js/games/moles/check.js"
import * as Mk from "../js/games/market/rules.js"

let n = 0
const test = (name, fn) => { fn(); n++; console.log("ok -", name) }

test("reversi start: Black has the four standard openings", () => {
  const moves = R.legalMoves(R.startBoard(), "b").map(m => m.sq).sort((a, b) => a - b)
  // e6 (r2,c4), f5 (r3,c5), c4 (r4,c2), d3 (r5,c3); row 0 is rank 8
  assert.deepEqual(moves, [2 * 8 + 4, 3 * 8 + 5, 4 * 8 + 2, 5 * 8 + 3])
})

test("reversi flips in several directions at once", () => {
  const b = new Array(64).fill(null)
  // Target (0,2). Lines: west (0,1)->(0,0); south-west (1,1)->(2,0); south-east (1,3)->(2,4).
  b[0] = "b"; b[1] = "w"
  b[16] = "b"; b[9] = "w"
  b[20] = "b"; b[11] = "w"
  b[10] = "w" // south: (1,2) white with nothing behind it, so no flip that way
  const flips = R.flipsFor(b, 2, "b").sort((a, c) => a - c)
  assert.deepEqual(flips, [1, 9, 11])
})

test("reversi pass: the mover goes again only when the opponent has no move", () => {
  let passes = 0
  for (let g = 0; g < 300; g++) {
    let board = R.startBoard(), turn = "b", seed = g + 1
    while (!R.isOver(board)) {
      const moves = R.legalMoves(board, turn)
      seed = (seed * 16807) % 2147483647
      const m = moves[seed % moves.length]
      board[m.sq] = turn
      for (const f of m.flips) board[f] = turn
      const next = R.nextTurn(board, turn)
      if (next === turn) {
        passes++
        assert.equal(R.legalMoves(board, turn === "b" ? "w" : "b").length, 0)
        assert.ok(R.legalMoves(board, turn).length > 0)
      }
      turn = next
    }
  }
  assert.ok(passes > 0, "random games should include some passes")
})

test("reversi replay matches incremental play and full game ends", () => {
  let board = R.startBoard(), turn = "b"
  const hist = []
  let seed = 7
  while (!R.isOver(board)) {
    const moves = R.legalMoves(board, turn)
    seed = (seed * 16807) % 2147483647
    const m = moves[seed % moves.length]
    board[m.sq] = turn
    for (const f of m.flips) board[f] = turn
    hist.push({sq: m.sq, side: turn, flips: m.flips})
    turn = R.nextTurn(board, turn)
  }
  const r = R.replay(hist)
  assert.deepEqual(r.board, board)
  assert.equal(R.count(board, "b") + R.count(board, "w") <= 64, true)
  assert.throws(() => R.replay([{sq: 0}]))
})

test("connect four: horizontal, vertical and both diagonals", () => {
  // r: 0,1,2,3 bottom row; y plays 0,1,2 on row 1
  assert.ok(C.winLine(C.gridFrom([0, 0, 1, 1, 2, 2, 3])))
  assert.ok(C.winLine(C.gridFrom([0, 1, 0, 1, 0, 1, 0])))
  // rising diagonal for red: (0,0) (1,1) (2,2) (3,3)
  assert.ok(C.winLine(C.gridFrom([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])))
  // falling diagonal for red: (3,0) (2,1) (1,2) (0,3)
  assert.ok(C.winLine(C.gridFrom([3, 2, 2, 1, 1, 0, 1, 0, 0, 6, 0])))
  assert.equal(C.winLine(C.gridFrom([0, 1, 2, 3, 4, 5, 6])), null)
})

test("connect four rejects overfull columns", () => {
  assert.throws(() => C.gridFrom([0, 0, 0, 0, 0, 0, 0]))
})

test("connect four full board without a line is a draw position", () => {
  // Columns filled in a pattern that never makes four.
  const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6]
  const g = C.gridFrom(order)
  assert.equal(g.every(col => col.length === 6), true)
  assert.equal(C.winLine(g), null)
})

const run = (w, secs, targets) => {
  const ev = []
  for (let t = 0; t < secs; t += 1 / 60) ev.push(...H.step(w, 1 / 60, targets))
  return ev
}

test("air hockey: puck through the top mouth is a goal for the bottom player", () => {
  const w = H.newWorld(1.8)
  w.mallets.t.x = 0.9 // the goalkeeper steps aside
  w.puck = {x: 0.5, y: 0.5, vx: 0, vy: -3}
  const goals = run(w, 1, null).filter(e => e.type === "goal")
  assert.deepEqual(goals[0], {type: "goal", scorer: "b"})
})

test("air hockey: puck beside the mouth bounces off the end wall", () => {
  const w = H.newWorld(1.8)
  w.mallets.t.x = 0.9 // out of the way
  w.puck = {x: 0.1, y: 0.5, vx: 0, vy: -3}
  const ev = run(w, 0.3, null)
  assert.equal(ev.some(e => e.type === "goal"), false)
  assert.ok(w.puck.vy > 0, "bounced back down")
  assert.ok(w.puck.y >= H.PUCK - 1e-9)
})

test("air hockey: posts deflect a puck aimed at the corner of the mouth", () => {
  const w = H.newWorld(1.8)
  w.mallets.t.x = 0.9
  w.puck = {x: 0.5 - H.GOAL / 2, y: 0.4, vx: 0, vy: -3}
  run(w, 0.3, null)
  assert.ok(w.puck.vy > 0 || Math.abs(w.puck.x - 0.5) < H.GOAL / 2, "either bounced off the post or went in cleanly")
})

test("air hockey: mallets stay on their own half and inside the table", () => {
  const L = 1.8
  assert.deepEqual(H.clampMallet("b", {x: -1, y: 0.1}, L), {x: H.MALLET, y: L / 2})
  assert.deepEqual(H.clampMallet("t", {x: 2, y: 5}, L), {x: 1 - H.MALLET, y: L / 2})
})

test("air hockey: a mallet swing sends a resting puck away, never faster than the cap", () => {
  const w = H.newWorld(1.8)
  w.puck = {x: 0.5, y: 1.2, vx: 0, vy: 0}
  w.mallets.b = {x: 0.5, y: 1.6, vx: 0, vy: 0}
  const ev = run(w, 1 / 60, {b: {x: 0.5, y: 1.0}})
  assert.ok(ev.some(e => e.type === "hit"))
  assert.ok(w.puck.vy < -1, "puck flies up the table")
  for (let i = 0; i < 300; i++) {
    H.step(w, 1 / 60, {b: {x: 0.5, y: 1.0 + (i % 2) * 0.6}})
    assert.ok(Math.hypot(w.puck.vx, w.puck.vy) <= 5.2 + 1e-9)
    if (w.puck.x < -1) break
  }
})

test("moles: the same seed always builds the same map", () => {
  for (const m of K.MAPS) {
    const a = K.generate(m.id, 1234, 1400)
    assert.deepEqual(a.mat, K.generate(m.id, 1234, 1400).mat, m.id)
    assert.notDeepEqual(a.mat, K.generate(m.id, 99, 1400).mat, m.id)
  }
})

test("moles: a blast digs a round hole, and replaying craters rebuilds it", () => {
  const T = K.generate("meadow", 5, 1400)
  const x = 700
  let y = 0
  while (!K.isSolid(T, x, y)) y++
  const cy = y + 30
  K.carve(T, x, cy, 30)
  K.loosen(T, x, cy, 30)
  assert.equal(K.isSolid(T, x, cy), false)
  assert.equal(K.isSolid(T, x + 29, cy), false)
  assert.deepEqual(K.generate("meadow", 5, 1400, [[x, cy, 30]]).mat, T.mat)
})

test("moles: a tree shot through its trunk comes loose, the ground stays, and a reload cuts the same", () => {
  let felled = 0
  for (const map of ["meadow", "frost", "isles"]) {
    for (let seed = 1; seed <= 4; seed++) {
      const T = K.generate(map, seed * 101, 1400)
      const craters = []
      // Cut every trunk a little above its foot.
      for (let x = 100; x < T.w - 100; x += 2) {
        let run = 0
        for (let y = 100; y < 600; y++) {
          if (T.mat[y * T.w + x] !== K.M.WOOD) { run = 0; continue }
          if (++run < 30) continue
          let foot = y
          while (T.mat[(foot + 1) * T.w + x] === K.M.WOOD) foot++
          const c = [x, foot - 30, 20]
          K.carve(T, ...c)
          const pieces = K.loosen(T, ...c)
          craters.push(c)
          for (const p of pieces) {
            assert.ok(p.cells.length <= K.LOOSE_MAX)
            const ground = [...p.mats].filter(m => [K.M.SOIL, K.M.ROCK, K.M.ICE, K.M.BASALT].includes(m)).length
            assert.ok(ground <= K.LOOSE_BASE, "a piece of real ground never falls")
            assert.ok(p.cells.every(i => T.mat[i] === 0), "a loose piece leaves the map")
          }
          if (pieces.some(p => p.mats.includes(K.M.WOOD))) felled++
          x += 60
          break
        }
      }
      assert.deepEqual(K.generate(map, seed * 101, 1400, craters).mat, T.mat, `${map} ${seed}`)
    }
  }
  assert.ok(felled >= 15, `trees felled: ${felled}`)
})

test("moles: every map fits four moles a side on dry land with room to stand", () => {
  for (const m of K.MAPS) {
    for (const w of [1100, 1800]) {
      for (let seed = 1; seed <= 25; seed++) {
        const T = K.generate(m.id, seed * 7919, w)
        const pos = K.startPositions(T, 4, seed)
        const where = `${m.id} w${w} seed ${seed}`
        assert.equal(pos.filter(p => p.team === "a").length, 4, where)
        assert.equal(pos.filter(p => p.team === "b").length, 4, where)
        for (const p of pos) {
          assert.ok(p.y < T.liquid - 20, `${where}: mole in the water`)
          assert.ok(K.isSolid(T, p.x, p.y + 1) && !K.isSolid(T, p.x, p.y) && !K.isSolid(T, p.x, p.y - 30), `${where}: mole at ${p.x},${p.y} has no room`)
        }
      }
    }
  }
})

test("two-phone codes keep everything a connection needs", () => {
  const sdp = [
    "v=0", "o=- 1 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0",
    "a=candidate:1 1 udp 2122260223 192.168.1.23 54321 typ host generation 0",
    "a=candidate:2 1 udp 2122194687 fe80::1 54322 typ host generation 0",
    "a=candidate:3 1 tcp 1518280447 192.168.1.23 9 typ host tcptype active",
    "a=candidate:4 1 udp 2122129151 0a1b2c3d-1111-2222-3333-444455556666.local 50000 typ host",
    "a=ice-ufrag:Ab+/", "a=ice-pwd:0123456789abcdefghij+/AB",
    "a=fingerprint:sha-256 " + Array.from({length: 32}, (_, i) => (i * 7 + 3).toString(16).padStart(2, "0").toUpperCase()).join(":"),
    "a=setup:actpass", "a=mid:0", "a=sctp-port:5000",
  ].join("\r\n")
  const code = packDesc(sdp, "o", "chess")
  assert.ok(code.length < 200, code)
  const d = unpackDesc(`https://example.org/app/?game=chess#j=${code}`)
  assert.equal(d.kind, "o")
  assert.equal(d.game, "chess")
  assert.deepEqual(d.candidates, ["192.168.1.23:54321", "0a1b2c3d-1111-2222-3333-444455556666:50000"])
  for (const line of ["a=ice-ufrag:Ab+/", "a=ice-pwd:0123456789abcdefghij+/AB", "a=setup:actpass", "a=mid:0", "192.168.1.23 54321 typ host", "0a1b2c3d-1111-2222-3333-444455556666.local 50000"]) assert.ok(d.sdp.includes(line), line)
  assert.ok(d.sdp.includes(sdp.match(/a=fingerprint:\S+ \S+/)[0]))
  assert.equal(packDesc(d.sdp, "o", "chess"), code)
  assert.equal(unpackDesc("hello"), null)
  assert.ok(qrSvg(code).startsWith("<svg"))
})

test("moles: data from the other phone is cleaned, and bad data is refused", () => {
  const moles = Array.from({length: 8}, (_, i) => ({id: i, team: i < 4 ? "a" : "b", name: `M${i}`, x: 100 + i * 50, y: 300, hp: 100, face: 1, dead: false, frozen: i === 0 ? 2 : 9, burn: "x"}))
  const snap = {v: 1, map: "moon", seed: 5, width: 1400, turn: "a", moles, craters: [[1, 2, 30], ["<b>", 0, 1]], mines: [{x: 5, y: 6, evil: 1}], crates: [{x: 1, y: 1, kind: "health"}, {x: 1, y: 1, item: "nuke"}], graves: [], ammo: {a: {rocket: "lots"}}}
  const d = Chk.parseSnap(JSON.stringify(snap))
  assert.equal(d.moles[0].frozen, 2)
  assert.equal(d.moles[1].frozen, 0)
  assert.equal(d.moles[0].burn, 0)
  assert.deepEqual(d.craters, [[1, 2, 30]])
  assert.deepEqual(d.mines, [{x: 5, y: 6}])
  assert.equal(d.crates[1].item, "grenade")
  assert.equal(d.ammo.a.rocket, -1)
  assert.throws(() => Chk.parseSnap(JSON.stringify({...snap, moles: moles.slice(1)})))
  assert.throws(() => Chk.parseSnap(JSON.stringify({...snap, map: "nowhere"})))
  assert.equal(Chk.cleanMole(["a", 1, 2]), null)
  assert.equal(Chk.cleanMole([1, 2, 50, -3, 1, 0, 0, 9, 1, ["hi", 1], 0, 2, 1]).face, -1)
  assert.equal(Chk.cleanShot(["laser", 1, 1]), null)
  assert.equal(Chk.cleanSound(["boom<", 1]), null)
  assert.deepEqual(Chk.cleanSound(["voice", {pitch: 600, syl: 2, mood: "yay", extra: 1}]), ["voice", {pitch: 600, syl: 2, mood: "yay"}])
  assert.equal(Chk.cleanAim({x: 1, y: 1, info: {nx: 5}}).info, null)
  assert.equal(Chk.goodScore([1, -1]), false)
})

test("market: the same seed and actions always replay to the same game", () => {
  const acts = [{t: "roll"}]
  const a = Mk.replay(42, acts)
  const b = Mk.replay(42, acts)
  assert.deepEqual(a.dice, b.dice)
  assert.deepEqual(a.pos, b.pos)
  assert.throws(() => Mk.replay(42, [{t: "end"}]))
  assert.throws(() => Mk.replay(42, [{t: "fly"}]))
})

test("market: a trade turned down is offered to the rival, and rent doubles on a full street", () => {
  const s = Mk.newState(1)
  s.pending = {kind: "buy", s: 1}
  s.phase = "act"
  Mk.apply(s, {t: "pass"})
  assert.equal(Mk.actor(s), "y")
  Mk.apply(s, {t: "buy"})
  assert.equal(s.owner[1], "y")
  assert.equal(s.cash.y, Mk.START_CASH - 12)
  assert.equal(Mk.rentFor(s, 1, 7), Mk.rentAt(12, 0))
  s.owner[3] = s.owner[5] = "y"
  assert.equal(Mk.rentFor(s, 1, 7), Mk.rentAt(12, 0) * 2)
  s.pawned[1] = true
  assert.equal(Mk.rentFor(s, 1, 7), 0)
})

test("market: from rules version 3 the turn ends once a turned-down place is settled", () => {
  const offered = v => {
    const s = Mk.newState(1, v)
    s.pending = {kind: "buy", s: 1}
    s.phase = "act"
    Mk.apply(s, {t: "pass"})
    return s
  }
  // Both pass: the turn moves on by itself.
  let s = offered(3)
  Mk.apply(s, {t: "pass"})
  assert.equal(s.turn, "y")
  assert.equal(s.phase, "roll")
  assert.equal(s.owner[1], null)
  // The rival buys it: it's theirs, and their turn.
  s = offered(3)
  Mk.apply(s, {t: "buy"})
  assert.equal(s.owner[1], "y")
  assert.equal(s.turn, "y")
  // A rival who can't afford it isn't asked.
  s = Mk.newState(1, 3)
  s.pending = {kind: "buy", s: 1}
  s.phase = "act"
  s.cash.y = 5
  Mk.apply(s, {t: "pass"})
  assert.equal(s.pending, null)
  assert.equal(s.turn, "y")
  // Buying it yourself keeps your turn, to build or trade.
  s = Mk.newState(1, 3)
  s.pending = {kind: "buy", s: 1}
  s.phase = "act"
  Mk.apply(s, {t: "buy"})
  assert.equal(s.turn, "r")
  // Version 2 games, saved before, still need the End turn they recorded.
  s = offered(2)
  Mk.apply(s, {t: "pass"})
  assert.equal(s.turn, "r")
  assert.equal(Mk.check(s, {t: "end"}), null)
})

test("market: building needs the whole street; trades move crowns and trades", () => {
  const s = Mk.newState(2)
  s.owner[1] = s.owner[3] = "r"
  assert.match(Mk.check(s, {t: "build", s: 1}), /whole street/)
  s.owner[5] = "y"
  const offer = {t: "offer", give: {cash: 30, spaces: []}, get: {cash: 0, spaces: [5]}}
  assert.equal(Mk.check(s, offer), null)
  Mk.apply(s, offer)
  assert.equal(Mk.actor(s), "y")
  Mk.apply(s, {t: "accept"})
  assert.equal(s.owner[5], "r")
  assert.equal(s.cash.r, Mk.START_CASH - 30)
  assert.equal(s.cash.y, Mk.START_CASH + 30)
  assert.equal(Mk.check(s, {t: "build", s: 1}), null)
  Mk.apply(s, {t: "build", s: 1})
  assert.equal(s.level[1], 1)
  // A built-up street can't be traded or pawned.
  assert.ok(Mk.check(s, {t: "offer", give: {cash: 0, spaces: [3]}, get: {cash: 5, spaces: []}}))
  assert.ok(Mk.check(s, {t: "pawn", s: 3}))
})

test("market: gate rent grows with the gates owned; mill rent follows the dice", () => {
  const s = Mk.newState(4)
  const gates = Mk.SPACES.map((x, i) => i).filter(i => Mk.SPACES[i].kind === "gate")
  const mills = Mk.SPACES.map((x, i) => i).filter(i => Mk.SPACES[i].kind === "mill")
  assert.equal(gates.length, 4)
  assert.equal(mills.length, 2)
  gates.forEach((g, k) => {
    s.owner[g] = "y"
    assert.equal(Mk.rentFor(s, gates[0], 7), Mk.GATE_RENT[k])
  })
  s.owner[mills[0]] = "r"
  assert.equal(Mk.rentFor(s, mills[0], 9), 18)
  s.owner[mills[1]] = "r"
  assert.equal(Mk.rentFor(s, mills[0], 9), 45)
  // Gates and mills can be traded and pawned like trades.
  assert.equal(Mk.check(s, {t: "offer", give: {cash: 0, spaces: [mills[0]]}, get: {cash: 0, spaces: [gates[1]]}}), null)
})

test("market: the stocks cost a turn, debts must be paid, and the game ends after the last round", () => {
  const s = Mk.newState(3)
  s.phase = "act"
  s.stocks.y = true
  Mk.apply(s, {t: "end"})
  assert.equal(s.turn, "r")
  assert.equal(s.stocks.y, false)
  s.cash.r = -5
  assert.ok(Mk.check(s, {t: "roll"}))
  assert.equal(Mk.check(s, {t: "concede"}), null)
  s.cash.r = 50
  s.turns = Mk.ROUNDS * 2 - 1
  s.phase = "act"
  Mk.apply(s, {t: "end"})
  assert.equal(s.over.reason, "rounds")
  assert.equal(s.over.winner, Mk.worth(s, "r") > Mk.worth(s, "y") ? "r" : "y")
})

test("market: a game sets its own number of rounds, and 0 means no limit", () => {
  const endAt = (rounds, turns) => {
    const s = Mk.newState(5, Mk.VERSION, rounds)
    s.turns = turns - 1
    s.phase = "act"
    Mk.apply(s, {t: "end"})
    return s
  }
  assert.equal(Mk.newState(5).rounds, 20)
  assert.equal(endAt(10, 20).over?.reason, "rounds")
  assert.equal(endAt(10, 19).over, null)
  assert.equal(Mk.round(endAt(10, 19)), 10)
  const free = endAt(0, 2000)
  assert.equal(free.over, null)
  assert.equal(Mk.round(free), 1001)
  assert.equal(Mk.replay(5, [], Mk.VERSION, 0).rounds, 0)
})

console.log(`${n} tests passed`)
