// Entry point: ?game=<id> opens that game, anything else shows the game picker.
import {registerServiceWorker} from "./common.js"

const GAMES = {
  chess: () => import("./games/chess.js"),
  checkers: () => import("./games/checkers.js"),
  reversi: () => import("./games/reversi.js"),
  connect4: () => import("./games/connect4.js"),
  airhockey: () => import("./games/airhockey.js"),
  moles: () => import("./games/moles.js"),
  market: () => import("./games/market.js"),
}
const REALTIME = new Set(["airhockey", "moles"])

const id = new URLSearchParams(location.search).get("game")
// Craters was renamed to Moles.
if (id === "craters") location.replace("?game=moles")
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
