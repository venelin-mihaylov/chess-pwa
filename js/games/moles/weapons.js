// Moles weapons. `aim`: power (drag sets angle and strength), dir (angle only),
// place (dropped at your feet), target (tap a spot), none.
export const WEAPONS = [
  {id: "rocket", name: "Rocket", aim: "power", ammo: Infinity, radius: 50, damage: 50, wind: true, retreat: 3},
  {id: "grenade", name: "Grenade", aim: "power", ammo: Infinity, radius: 46, damage: 45, fuse: true, bounce: 0.5, retreat: 3},
  {id: "shotgun", name: "Shotgun", aim: "dir", ammo: Infinity, radius: 16, damage: 25, shots: 2, retreat: 3},
  {id: "cluster", name: "Cluster bomb", aim: "power", ammo: 2, radius: 36, damage: 30, fuse: true, bounce: 0.5, split: 5, retreat: 3},
  {id: "hedgehog", name: "Hedgehog", aim: "place", ammo: 1, radius: 70, damage: 70, retreat: 4},
  {id: "charge", name: "Charge", aim: "place", ammo: 1, radius: 84, damage: 75, retreat: 5},
  {id: "mine", name: "Mine", aim: "place", ammo: 2, radius: 44, damage: 40, retreat: 3},
  {id: "bat", name: "Bat", aim: "dir", ammo: 1, damage: 30, retreat: 3},
  {id: "airstrike", name: "Air strike", aim: "target", ammo: 1, radius: 40, damage: 30, retreat: 3, sky: true},
  {id: "teleport", name: "Teleport", aim: "target", ammo: 2, retreat: 1},
  {id: "burrow", name: "Burrow", aim: "dir", ammo: 2, free: true},
  {id: "skip", name: "Skip turn", aim: "none", ammo: Infinity},
]
export const weapon = id => WEAPONS.find(w => w.id === id) || WEAPONS[0]

/** What a crate can hold. */
export const CRATE_WEAPONS = ["cluster", "hedgehog", "charge", "mine", "bat", "airstrike", "teleport", "burrow", "cluster", "charge"]

export const HINTS = {
  power: "Drag to aim, further for more power. Let go to fire.",
  dir: "Drag to aim. Let go to fire.",
  place: "Tap the side to drop it on.",
  target: "Tap where it should go.",
}

// Menu icons, 32×32, drawn with currentColor plus a few fixed accents.
export const ICONS = {
  rocket: `<path d="M5 22l14-14 6 1 1 6-14 14z" fill="#7d8a4a" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M19 8l6 1 1 6" fill="#e2543f" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 19l-4 1 1-4M13 24l-1 4 4-1" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 28l3-3" stroke="#ff9b2f" stroke-width="3" stroke-linecap="round"/>`,
  grenade: `<circle cx="15" cy="19" r="9" fill="#4f8a3c" stroke="currentColor" stroke-width="2"/><path d="M13 10h5v-3h-5z" fill="#888" stroke="currentColor" stroke-width="2"/><circle cx="22" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 16h8M11 21h8" stroke="currentColor" stroke-width="1.5" opacity=".5"/>`,
  shotgun: `<path d="M3 20h18l3-3h6v3h-6l-4 4H9l-2 4H3z" fill="#8a5a36" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 17h19" stroke="currentColor" stroke-width="2.5"/>`,
  cluster: `<circle cx="11" cy="20" r="6" fill="#7b7f8a" stroke="currentColor" stroke-width="2"/><circle cx="21" cy="21" r="5" fill="#7b7f8a" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="11" r="5" fill="#7b7f8a" stroke="currentColor" stroke-width="2"/><path d="M16 6V3" stroke="currentColor" stroke-width="2"/>`,
  hedgehog: `<path d="M4 23c1-8 6-12 12-12s10 4 11 9l-3 3z" fill="#8a6038" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 15l-2-4 5 2M12 12l-1-5 4 4M18 11l2-5 1 6M24 14l4-3-1 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/><circle cx="25" cy="19" r="1.6" fill="currentColor"/><circle cx="28" cy="21" r="1.6" fill="#ff6f91"/><path d="M9 23v3M19 23v3" stroke="currentColor" stroke-width="2"/>`,
  charge: `<rect x="6" y="12" width="6" height="16" rx="2" fill="#d9473f" stroke="currentColor" stroke-width="2"/><rect x="13" y="12" width="6" height="16" rx="2" fill="#d9473f" stroke="currentColor" stroke-width="2"/><rect x="20" y="12" width="6" height="16" rx="2" fill="#d9473f" stroke="currentColor" stroke-width="2"/><path d="M16 12c0-4 3-6 6-7" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="23" cy="5" r="2.5" fill="#ffd84a"/>`,
  mine: `<path d="M5 24a11 9 0 0 1 22 0z" fill="#555a62" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="17" r="2.5" fill="#ff453a"/><path d="M3 24h26" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`,
  bat: `<path d="M6 27l-2-2 16-17c2-2 5-3 7-1s1 5-1 7z" fill="#c8945a" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 22l3 3" stroke="currentColor" stroke-width="2"/>`,
  airstrike: `<path d="M4 9h16l6-4v8l-6-1H4z" fill="#8a96a8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 16v8M15 16v10M21 16v8" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M6 22l3 3 3-3M12 24l3 3 3-3M18 22l3 3 3-3" stroke="#e2543f" stroke-width="2" fill="none" stroke-linejoin="round"/>`,
  teleport: `<path d="M16 3l2.5 8.5L27 14l-8.5 2.5L16 25l-2.5-8.5L5 14l8.5-2.5z" fill="#b07bff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="26" cy="26" r="2" fill="currentColor"/><circle cx="6" cy="25" r="1.5" fill="currentColor"/>`,
  burrow: `<path d="M14 4h4v14h-4z" fill="#8a5a36" stroke="currentColor" stroke-width="2"/><path d="M9 18h14l-2 8c-1 3-9 3-10 0z" fill="#9aa1ab" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 4h10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>`,
  skip: `<path d="M9 4h14M9 28h14M11 4c0 7 10 7 10 12s-10 5-10 12M21 4c0 7-10 7-10 12s10 5 10 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M13 25h6l-3-4z" fill="#e2b46b"/>`,
}

export const icon = id => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id] || ""}</svg>`
