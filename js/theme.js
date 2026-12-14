// Preferences shared by all games, the appearance/board theme, and the theme picker.
import {$, load, store, closeOnBackdrop} from "./common.js"

export const BOARD_IDS = ["green", "brown", "blue", "deep-blue", "purple", "slate", "graphite", "walnut", "forest", "midnight"]
export const DEFAULT_BOARDS = {light: "green", dark: "forest", oled: "midnight"}
const PREFS_KEY = "games.prefs"

export const prefs = loadPrefs()

function loadPrefs() {
  let p = load(PREFS_KEY, null)
  if (!p) {
    // First run of the collection: carry over settings from the chess-only app.
    const old = load("chess.prefs", {}) || {}
    const {orientation, lastTc, ...rest} = old
    p = {...rest, games: {chess: {orientation, lastTc}}}
  }
  p = Object.assign({theme: "auto", table: true, sound: true, hints: true, coords: true}, p)
  p.games = p.games && typeof p.games === "object" ? p.games : {}
  p.boards = Object.assign({}, DEFAULT_BOARDS, p.boards)
  for (const k of Object.keys(DEFAULT_BOARDS)) if (!BOARD_IDS.includes(p.boards[k])) p.boards[k] = DEFAULT_BOARDS[k]
  return p
}

export function savePrefs() { store(PREFS_KEY, prefs) }

/** Per-game settings (orientation, last time control). */
export function gamePrefs(id) {
  if (!prefs.games[id] || typeof prefs.games[id] !== "object") prefs.games[id] = {}
  return prefs.games[id]
}

/** The appearance actually showing: light, dark or oled (Auto follows the phone setting). */
export function appearanceMode() {
  if (["light", "dark", "oled"].includes(prefs.theme)) return prefs.theme
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

export function currentBoard() { return prefs.boards[appearanceMode()] }

const listeners = []
/** Called with the board id whenever the theme is applied. */
export function onThemeChange(fn) { listeners.push(fn) }

export function applyTheme() {
  const root = document.documentElement
  if (["light", "dark", "oled"].includes(prefs.theme)) root.dataset.theme = prefs.theme
  else delete root.dataset.theme
  root.dataset.board = currentBoard()
  for (const fn of listeners) fn(root.dataset.board)
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim()
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute("content", bg))
  syncThemePicker()
}
if (typeof matchMedia === "function") matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme)

/* ---------- Theme picker ---------- */

// Appearance (app chrome) and board colours are chosen separately; each appearance
// remembers its own board, so Auto can use a light board by day and a dark one at night.
const APPEARANCES = [
  {id: "auto", name: "Auto", scopes: ["tp-light", "tp-dark"]},
  {id: "light", name: "Light", scopes: ["tp-light"]},
  {id: "dark", name: "Dark", scopes: ["tp-dark"]},
  {id: "oled", name: "OLED", scopes: ["tp-oled"]},
]
const BOARDS = [
  {id: "green", name: "Green"},
  {id: "brown", name: "Brown"},
  {id: "blue", name: "Blue"},
  {id: "deep-blue", name: "Deep blue"},
  {id: "purple", name: "Purple"},
  {id: "slate", name: "Slate"},
  {id: "graphite", name: "Graphite"},
  {id: "walnut", name: "Walnut"},
  {id: "forest", name: "Forest"},
  {id: "midnight", name: "Midnight"},
]
const MODE_NAMES = {light: "light", dark: "dark", oled: "OLED"}

export const sqRect = (x, y, dark, size = 40) =>
  `<rect x="${x}" y="${y}" width="${size}" height="${size}" style="fill:var(${dark ? "--sq-dark" : "--sq-light"})"/>`

function boardSwatch(id) {
  return `<svg class="bd-${id}" viewBox="0 0 80 80" aria-hidden="true">` +
    sqRect(0, 0, false) + sqRect(40, 0, true) + sqRect(0, 40, true) + sqRect(40, 40, false) + `</svg>`
}

let previewFn = () => ""
let pickerReady = false

function syncThemePicker() {
  if (!pickerReady) return
  const mode = appearanceMode()
  $("#tp-live").innerHTML = previewFn()
  $("#board-heading").textContent = prefs.theme === "auto"
    ? `Board for ${MODE_NAMES[mode]} mode (your phone is in ${MODE_NAMES[mode]} mode now)`
    : `Board for ${MODE_NAMES[mode]} mode`
  $("#appearance-grid").querySelectorAll(".ap-card").forEach(b => b.setAttribute("aria-checked", String(b.dataset.appearance === prefs.theme)))
  $("#board-grid").querySelectorAll(".bd-card").forEach(b => b.setAttribute("aria-checked", String(b.dataset.board === prefs.boards[mode])))
}

/** Wire up the theme sheet. `preview` returns SVG markup for the live preview strip. */
export function setupThemePicker(preview) {
  previewFn = preview
  const dlg = $("#dlg-theme")
  const appearanceGrid = $("#appearance-grid")
  const boardGrid = $("#board-grid")
  for (const a of APPEARANCES) {
    const b = document.createElement("button")
    b.type = "button"
    b.className = "ap-card"
    b.dataset.appearance = a.id
    b.setAttribute("role", "radio")
    b.innerHTML = `<span class="ap-tile">${a.scopes.map(s => `<span class="${s}"><i></i></span>`).join("")}</span><span class="ap-name"></span>`
    b.querySelector(".ap-name").textContent = a.name
    b.addEventListener("click", () => {
      prefs.theme = a.id
      savePrefs()
      applyTheme()
    })
    appearanceGrid.appendChild(b)
  }
  for (const bd of BOARDS) {
    const b = document.createElement("button")
    b.type = "button"
    b.className = "bd-card"
    b.dataset.board = bd.id
    b.setAttribute("role", "radio")
    b.innerHTML = `${boardSwatch(bd.id)}<span></span>`
    b.querySelector("span").textContent = bd.name
    b.addEventListener("click", () => {
      prefs.boards[appearanceMode()] = bd.id
      savePrefs()
      applyTheme()
    })
    boardGrid.appendChild(b)
  }
  pickerReady = true
  document.querySelectorAll("[data-open-theme]").forEach(btn => btn.addEventListener("click", () => {
    applyTheme()
    dlg.showModal()
  }))
  closeOnBackdrop(dlg)
}
