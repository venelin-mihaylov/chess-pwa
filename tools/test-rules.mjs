// Rule tests for the games written here (chess and checkers rules come from libraries).
// Run: node tools/test-rules.mjs
import assert from "node:assert/strict"
import * as R from "../js/games/reversi.js"
import * as C from "../js/games/connect4.js"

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

console.log(`${n} tests passed`)
