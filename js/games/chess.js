// Chess: chess.js for the rules, cm-chessboard for the board.
import {Chess} from "../../vendor/chess.js"
import {Chessboard, INPUT_EVENT_TYPE, BORDER_TYPE} from "../../vendor/cm-chessboard/src/Chessboard.js"
import {Markers, MARKER_TYPE} from "../../vendor/cm-chessboard/src/extensions/markers/Markers.js"
import {PromotionDialog, PROMOTION_DIALOG_RESULT_TYPE} from "../../vendor/cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js"
import {PieceRotation} from "../../vendor/cm-chessboard/src/extensions/piece-rotation/PieceRotation.js"
import {onThemeChange, currentBoard, sqRect} from "../theme.js"

const ASSETS = "vendor/cm-chessboard/assets/"
const MK_LAST = {class: "marker-last", slice: "markerSquare"}
const MK_CHECK = {class: "marker-check", slice: "markerCircleFilled"}
const VALUES = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0}
const ORDER = ["q", "r", "b", "n", "p"]
const other = c => (c === "w" ? "b" : "w")

/* ---------- Piece sprite ---------- */

/** Maestro pieces, coloured by the board; the true-black Midnight board has them as line drawings. */
const piecesFor = boardId => (boardId === "midnight" ? "maestro-outline" : "maestro")

// cm-chessboard copies the piece sprite into one hidden div and every piece (board,
// captured row, promotion picker, previews) is a <use href="#wk"> into it. Swapping that
// div's contents swaps the piece set everywhere at once.
let loadedPieces = null
function ensurePieces(name) {
  if (name === loadedPieces) return
  loadedPieces = name
  let holder = document.getElementById("cm-chessboard-sprite")
  if (!holder) {
    holder = document.createElement("div")
    holder.id = "cm-chessboard-sprite"
    holder.style.transform = "scale(0)"
    holder.style.position = "absolute"
    holder.setAttribute("aria-hidden", "true")
    document.body.appendChild(holder)
  }
  fetch(`${ASSETS}pieces/${name}.svg`).then(r => r.text()).then(text => {
    if (loadedPieces !== name) return // changed again meanwhile
    holder.innerHTML = text
    // Re-set each href so every browser re-resolves the reference to the new drawing.
    document.querySelectorAll('use[href^="#"]').forEach(u => u.setAttribute("href", u.getAttribute("href")))
  }).catch(() => {})
}

/** For pages that draw chess thumbnails without a board (the game picker). */
function prepare() {
  ensurePieces(piecesFor(currentBoard()))
  onThemeChange(board => ensurePieces(piecesFor(board)))
}

/* ---------- Static helpers ---------- */

function gameFrom(state) {
  const c = new Chess()
  if (state && state.pgn) c.loadPgn(state.pgn)
  return c
}

function miniBoard(fen) {
  const rows = fen.split(" ")[0].split("/")
  let squares = ""
  let pieces = ""
  rows.forEach((row, r) => {
    let f = 0
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch)
      else if (/^[pnbrqk]$/i.test(ch)) {
        const color = ch === ch.toUpperCase() ? "w" : "b"
        pieces += `<use href="#${color}${ch.toLowerCase()}" x="${f * 40}" y="${r * 40}"/>`
        f++
      }
    }
  })
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) squares += sqRect(f * 40, r * 40, (r + f) % 2 === 1)
  return `<svg class="mini" viewBox="0 0 320 320" aria-hidden="true">${squares}${pieces}</svg>`
}

function thumbnail(state) {
  if (state && state.fen) return miniBoard(state.fen)
  return miniBoard(gameFrom(state).fen())
}

function describe(state) {
  const c = gameFrom(state)
  return {plies: c.history().length, turn: c.turn()}
}

// Theme picker: three ranks of a real-looking position in the current colours.
function preview() {
  let out = ""
  for (let r = 0; r < 3; r++) for (let f = 0; f < 8; f++) out += sqRect(f * 40, r * 40, (r + f) % 2 === 1)
  out += `<rect x="160" y="40" width="40" height="40" style="fill:var(--last)"/>`
  out += `<rect x="200" y="80" width="40" height="40" style="fill:var(--last)"/>`
  out += `<rect x="80" y="80" width="40" height="40" style="fill:var(--select)"/>`
  out += `<circle cx="60" cy="60" r="7" style="fill:var(--mark)"/><circle cx="140" cy="60" r="7" style="fill:var(--mark)"/>`
  const top = ["br", "bn", "bb", "bq", "bk", "bb", "", "br"]
  top.forEach((p, f) => { if (p) out += `<use href="#${p}" x="${f * 40}" y="0"/>` })
  out += `<use href="#bn" x="160" y="40"/>`
  const bottom = ["wp", "wp", "wb", "wp", "wq", "wn", "wp", "wp"]
  bottom.forEach((p, f) => { out += `<use href="#${p}" x="${f * 40}" y="80"/>` })
  return `<svg viewBox="0 0 320 120" aria-hidden="true">${out}</svg>`
}

/* ---------- The game ---------- */

function create(el, api, {orientation}) {
  let chess = new Chess()
  loadedPieces = piecesFor(currentBoard()) // the board loads this set itself
  onThemeChange(board => ensurePieces(piecesFor(board)))

  const board = new Chessboard(el, {
    position: chess.fen(),
    orientation,
    assetsUrl: ASSETS,
    style: {
      cssClass: "spruce",
      borderType: BORDER_TYPE.none,
      showCoordinates: true,
      pieces: {file: `pieces/${loadedPieces}.svg`},
      animationDuration: 220,
    },
    extensions: [
      {class: Markers, props: {autoMarkers: MARKER_TYPE.square}},
      {class: PromotionDialog, props: {language: "en"}},
      {class: PieceRotation, props: {animationDuration: 380}},
    ],
  })
  board.enableMoveInput(inputHandler)

  function inputHandler(event) {
    if (event.type === INPUT_EVENT_TYPE.movingOverSquare) return
    if (event.type !== INPUT_EVENT_TYPE.moveInputFinished) board.removeLegalMovesMarkers()

    if (event.type === INPUT_EVENT_TYPE.moveInputStarted) {
      if (!api.canStart()) return false
      const moves = chess.moves({square: event.squareFrom, verbose: true})
      if (api.hints) board.addLegalMovesMarkers(moves)
      return moves.length > 0
    }

    if (event.type === INPUT_EVENT_TYPE.validateMoveInput) {
      // A piece selected before the game ended or was paused must not move now.
      if (!api.live()) return false
      const {squareFrom: from, squareTo: to} = event
      const candidates = chess.moves({square: from, verbose: true}).filter(m => m.to === to)
      if (!candidates.length) {
        // Tapping another own piece just changes the selection; don't buzz for that.
        const target = chess.get(to)
        if (!target || target.color !== chess.turn()) api.play("illegal")
        return false
      }
      if (candidates.some(m => m.promotion)) {
        const color = chess.turn()
        const gen = inputGeneration
        board.showPromotionDialog(to, color, result => {
          if (gen !== inputGeneration) return // game ended, undone or replaced meanwhile
          if (result && result.type === PROMOTION_DIALOG_RESULT_TYPE.pieceSelected) {
            makeMove({from, to, promotion: result.piece.charAt(1)})
          } else {
            board.setPosition(chess.fen(), true)
          }
        })
        return true
      }
      return makeMove({from, to})
    }
  }

  function makeMove(m) {
    const ok = api.commit(() => {
      let move
      try {
        move = chess.move(m)
      } catch (e) {
        return false
      }
      if (move.captured) api.play("capture")
      else if (chess.inCheck()) api.play("check")
      else if (move.promotion) api.play("promote")
      else if (move.flags.includes("k") || move.flags.includes("q")) api.play("castle")
      else api.play("move")
      if (move.captured && chess.inCheck()) setTimeout(() => api.play("check"), 90)
      syncBoard(true)
      return true
    })
    if (!ok) board.setPosition(chess.fen(), true)
    return ok
  }

  /** Drop any half-made move: selection, legal-move dots, and an open promotion dialog. */
  let inputGeneration = 0
  function abortInput() {
    inputGeneration++
    if (board.isPromotionDialogShown && board.isPromotionDialogShown()) {
      const pd = board.getExtension(PromotionDialog)
      if (pd) {
        pd.state.callback = null
        pd.setDisplayState("hidden")
      }
      board.setPosition(chess.fen(), false)
    }
    if (board.cancelMoveInput) board.cancelMoveInput()
    board.removeLegalMovesMarkers()
  }

  function syncBoard(animated = true) {
    const process = board.state && board.state.moveInputProcess ? board.state.moveInputProcess : Promise.resolve()
    return process.then(() => board.setPosition(chess.fen(), animated)).then(updateMarkers)
  }

  function kingSquare(color) {
    const rows = chess.board()
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = rows[r][f]
        if (p && p.type === "k" && p.color === color) return "abcdefgh"[f] + (8 - r)
      }
    }
    return null
  }

  function updateMarkers() {
    board.removeMarkers(MK_LAST)
    board.removeMarkers(MK_CHECK)
    const hist = chess.history({verbose: true})
    const last = hist[hist.length - 1]
    if (last) {
      board.addMarker(MK_LAST, last.from)
      board.addMarker(MK_LAST, last.to)
    }
    if (chess.inCheck()) {
      const k = kingSquare(chess.turn())
      if (k) board.addMarker(MK_CHECK, k)
    }
  }

  /** True if `color` has nothing left that could ever deliver mate (lone king, or king + one minor). */
  function cannotMate(color) {
    const pieces = chess.board().flat().filter(p => p && p.color === color && p.type !== "k")
    if (pieces.length === 0) return true
    return pieces.length === 1 && (pieces[0].type === "n" || pieces[0].type === "b")
  }

  return {
    reset() { chess = new Chess() },
    load(state) { chess = gameFrom(state) },
    save: () => ({pgn: chess.pgn()}),
    turn: () => chess.turn(),
    plies: () => chess.history().length,
    undo() { chess.undo() },
    status() {
      if (chess.isCheckmate()) return {winner: other(chess.turn()), reason: "checkmate"}
      if (chess.isStalemate()) return {winner: null, reason: "stalemate"}
      if (chess.isInsufficientMaterial()) return {winner: null, reason: "insufficient"}
      if (chess.isThreefoldRepetition()) return {winner: null, reason: "repetition"}
      if (chess.isDrawByFiftyMoves()) return {winner: null, reason: "fifty"}
      return null
    },
    sync: syncBoard,
    abortInput,
    orientation: () => board.getOrientation(),
    setOrientation: (side, animated) => board.setOrientation(side, animated).then(updateMarkers),
    canWin: color => !cannotMate(color),

    info(color, el) {
      // Pieces this player has taken (they are the opponent's colour).
      const taken = chess.history({verbose: true}).filter(m => m.color === color && m.captured).map(m => m.captured)
      el.textContent = ""
      const oc = other(color)
      let prev = null
      for (const type of ORDER) {
        for (const t of taken.filter(x => x === type)) {
          if (prev && prev !== t) el.appendChild(Object.assign(document.createElement("span"), {className: "gap"}))
          prev = t
          el.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 40 40" aria-label="${oc}${t}"><use href="#${oc}${t}"/></svg>`)
        }
      }
      const material = c => chess.board().flat().filter(p => p && p.color === c).reduce((s, p) => s + VALUES[p.type], 0)
      const adv = material(color) - material(oc)
      if (adv > 0) el.insertAdjacentHTML("beforeend", `<span class="adv">+${adv}</span>`)
    },

    applyTable(faceToFace, top, animated) {
      const want = {[top]: faceToFace ? 180 : 0, [other(top)]: 0}
      for (const c of ["w", "b"]) {
        if (board.getPiecesRotation(c) !== want[c]) board.setPiecesRotation(want[c], {color: c, animated})
      }
    },

    copyText({names, result}) {
      const c = gameFrom({pgn: chess.pgn()})
      c.setHeader("Event", "Casual game")
      c.setHeader("Date", new Date().toISOString().slice(0, 10).replace(/-/g, "."))
      c.setHeader("White", names.w)
      c.setHeader("Black", names.b)
      if (result) c.setHeader("Result", result.winner === "w" ? "1-0" : result.winner === "b" ? "0-1" : "1/2-1/2")
      return c.pgn()
    },
  }
}

export default {
  id: "chess",
  title: "Chess",
  blurb: "The classic. Checkmate the king.",
  sides: ["w", "b"],
  sideNames: {w: "White", b: "Black"},
  features: {flip: true, draws: true, hints: true, coords: true},
  hintHelp: "Dots on squares the selected piece can reach.",
  soundHelp: "Moves, captures and check.",
  reasons: {
    checkmate: "Checkmate",
    stalemate: "Stalemate",
    insufficient: "Not enough material to mate",
    repetition: "Same position three times",
    fifty: "Fifty moves without a capture or pawn move",
  },
  create,
  thumbnail,
  describe,
  preview,
  prepare,
}
