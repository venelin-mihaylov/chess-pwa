// The game picker: every game as its live board, with who is to move and the score.
import {$, load, formatScore} from "./common.js"
import {applyTheme, setupThemePicker} from "./theme.js"

export function runHub(games) {
  document.title = "Table Games"
  const grid = $("#hub-grid")
  for (const G of games) {
    if (G.prepare) G.prepare()
    const current = load(`${G.id}.current`, null)
    const match = Object.assign({names: ["Player 1", "Player 2"], score: [0, 0]}, load(`${G.id}.match`, {}))
    const [S0] = G.sides
    const state = current ? current.state ?? current : null
    const first = current ? current.first ?? current.white ?? 0 : 0
    const nameOf = side => match.names[side === S0 ? first : 1 - first]

    let thumb = ""
    let info = {plies: 0, turn: S0}
    try {
      thumb = G.thumbnail(state)
      info = G.describe(state)
    } catch (e) {
      thumb = G.thumbnail(null)
    }

    let status = G.blurb
    if (G.hubStatus) {
      status = G.hubStatus(current, match)
    } else if (current && current.result) {
      status = current.result.winner ? `Last game: ${nameOf(current.result.winner)} won` : "Last game: drawn"
    } else if (info.plies > 0) {
      status = `In progress, ${nameOf(info.turn)} to move`
    }
    const [a, b] = match.score
    const score = a || b ? `${match.names[0]} ${formatScore(a)} – ${formatScore(b)} ${match.names[1]}` : ""

    const li = document.createElement("li")
    li.innerHTML = `<a class="game-card" href="?game=${G.id}">
        <span class="thumb">${thumb}</span>
        <span class="g-text"><b class="g-title"></b><span class="g-status"></span><span class="g-score"></span></span>
      </a>`
    li.querySelector(".g-title").textContent = G.title
    li.querySelector(".g-status").textContent = status
    const sc = li.querySelector(".g-score")
    sc.textContent = score
    sc.hidden = !score
    grid.appendChild(li)
  }
  const previewGame = games.find(g => g.id === "checkers") || games[0]
  setupThemePicker(() => previewGame.preview())
  applyTheme()
}
