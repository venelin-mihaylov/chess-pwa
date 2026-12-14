// The pause / result card and buttons shared by the real-time games (air hockey, Moles).
import {$, toast} from "./common.js"
import {prefs, savePrefs} from "./theme.js"
import {setSoundEnabled} from "./sounds.js"

/**
 * @param opts.onResume(), opts.onNew(), opts.onPause()
 * @param opts.onResetMatch(): clear the match score
 * @param opts.save(): persist before leaving
 * @param opts.gamesButton: show an "All games" button beside pause
 */
export function setupArena(opts) {
  const card = $("#arena-card")
  const soundLabel = () => { $("#ar-sound").textContent = prefs.sound ? "Sound: on" : "Sound: off" }
  setSoundEnabled(prefs.sound)

  $("#ar-pause").addEventListener("click", () => opts.onPause())
  $("#ar-resume").addEventListener("click", () => opts.onResume())
  $("#ar-new").addEventListener("click", () => opts.onNew())
  function goHome() {
    opts.save()
    // Coming from the picker, go back to it rather than stacking another history entry.
    const ref = document.referrer ? new URL(document.referrer) : null
    if (ref && ref.origin === location.origin && ref.pathname === location.pathname && !ref.searchParams.has("game") && history.length > 1) history.back()
    else location.replace("./")
  }
  $("#ar-home").addEventListener("click", goHome)
  // A games button beside pause, for games that ask for one (opts.gamesButton).
  const games = $("#ar-games")
  games.hidden = !opts.gamesButton
  games.addEventListener("click", goHome)
  $("#ar-sound").addEventListener("click", () => {
    prefs.sound = !prefs.sound
    savePrefs()
    setSoundEnabled(prefs.sound)
    soundLabel()
  })
  $("#ar-reset").addEventListener("click", () => {
    opts.onResetMatch()
    toast("Match score reset")
  })
  window.addEventListener("pagehide", () => opts.save())

  return {
    /** Show the card: {title, sub, canResume}. */
    show({title, sub, canResume}) {
      $("#arena-title").textContent = title
      $("#arena-sub").textContent = sub
      $("#ar-resume").hidden = !canResume
      soundLabel()
      card.hidden = false
    },
    hide() { card.hidden = true },
    get shown() { return !card.hidden },
  }
}
