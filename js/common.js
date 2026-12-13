// Small helpers shared by the game picker and every game.

export const $ = (sel, root = document) => root.querySelector(sel)

export function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key))
    return v ?? fallback
  } catch (e) {
    return fallback
  }
}

export function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (e) {
    toast("Storage is full. Delete some saved games.")
    return false
  }
}

let toastTimer = null
export function toast(text, ms = 2200) {
  const el = $("#toast")
  el.textContent = text
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.hidden = true }, ms)
}

export function confirmDialog(text, yesLabel = "OK") {
  const dlg = $("#dlg-confirm")
  $("#confirm-text").textContent = text
  $("#confirm-yes").textContent = yesLabel
  dlg.returnValue = ""
  dlg.showModal()
  return new Promise(resolve => {
    dlg.addEventListener("close", () => resolve(dlg.returnValue === "yes"), {once: true})
  })
}

const ESC = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}
export const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c])

export function formatScore(n) {
  const whole = Math.floor(n)
  const half = n - whole >= 0.5
  if (!whole && half) return "½"
  return `${whole}${half ? "½" : ""}`
}

/** Close a sheet dialog when its backdrop is tapped. */
export function closeOnBackdrop(dlg, value = "") {
  dlg.addEventListener("click", e => {
    if (e.target === dlg) dlg.close(value)
  })
}

export function registerServiceWorker(beforeReload) {
  if (!("serviceWorker" in navigator)) return
  if (!(location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) return
  // When an update installs, the new worker takes over; reload once so the page runs the new files.
  const hadController = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return
    reloading = true
    if (beforeReload) beforeReload()
    location.reload()
  })
  navigator.serviceWorker.register("sw.js").then(reg => reg.update()).catch(() => {})
}
