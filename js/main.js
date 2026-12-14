// Entry point: ?game=<id> opens that game, anything else shows the game picker.
import {registerServiceWorker} from "./common.js"

const GAMES = {
  chess: () => import("./games/chess.js"),
  checkers: () => import("./games/checkers.js"),
  reversi: () => import("./games/reversi.js"),
  connect4: () => import("./games/connect4.js"),
  airhockey: () => import("./games/airhockey.js"),
  craters: () => import("./games/craters.js"),
}
const REALTIME = new Set(["airhockey", "craters"])

const id = new URLSearchParams(location.search).get("game")
const known = Object.hasOwn(GAMES, id ?? "")
document.documentElement.dataset.view = !known ? "hub" : REALTIME.has(id) ? "arena" : "game"

// Pages restored from the back/forward cache would show stale boards and clocks.
window.addEventListener("pageshow", e => {
  if (e.persisted) location.reload()
})

if (known && REALTIME.has(id)) {
  const {default: G} = await GAMES[id]()
  G.run()
} else if (known) {
  const [{default: G}, {runGame}] = await Promise.all([GAMES[id](), import("./shell.js")])
  runGame(G)
} else {
  const [{runHub}, ...mods] = await Promise.all([import("./hub.js"), ...Object.values(GAMES).map(load => load())])
  runHub(mods.map(m => m.default))
}

registerServiceWorker()
