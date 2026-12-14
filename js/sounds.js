// Synthesized piece sounds via Web Audio: a wooden "knock" built from a short
// filtered noise burst plus a low thump. No audio files, so it works offline.

let ctx = null
let noise = null
let enabled = true

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    const len = Math.floor(ctx.sampleRate * 0.25)
    noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === "suspended") ctx.resume()
  return ctx
}

/** Call from a user gesture (iOS needs this before any sound will play). */
export function unlockAudio() { audio() }

export function setSoundEnabled(on) { enabled = on }

function knock(t, {tone = 160, band = 1700, q = 1.4, gain = 0.55, decay = 0.07, toneGain = 0.5} = {}) {
  const c = ctx
  // Click: band-passed noise with a very fast decay.
  const src = c.createBufferSource()
  src.buffer = noise
  const bp = c.createBiquadFilter()
  bp.type = "bandpass"
  bp.frequency.value = band
  bp.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
  src.connect(bp).connect(g).connect(c.destination)
  src.start(t)
  src.stop(t + decay + 0.02)
  // Body: a short sine thump that drops in pitch, like wood on wood.
  const o = c.createOscillator()
  o.type = "sine"
  o.frequency.setValueAtTime(tone * 1.6, t)
  o.frequency.exponentialRampToValueAtTime(tone, t + 0.04)
  const og = c.createGain()
  og.gain.setValueAtTime(0.0001, t)
  og.gain.exponentialRampToValueAtTime(toneGain, t + 0.003)
  og.gain.exponentialRampToValueAtTime(0.0001, t + decay * 1.6)
  o.connect(og).connect(c.destination)
  o.start(t)
  o.stop(t + decay * 1.6 + 0.02)
}

function chime(t, freqs, {gain = 0.16, decay = 0.9, step = 0} = {}) {
  const c = ctx
  freqs.forEach((f, i) => {
    const st = t + i * step
    const o = c.createOscillator()
    o.type = "triangle"
    o.frequency.value = f
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, st)
    g.gain.exponentialRampToValueAtTime(gain, st + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, st + decay)
    o.connect(g).connect(c.destination)
    o.start(st)
    o.stop(st + decay + 0.05)
  })
}

const sounds = {
  move(t) { knock(t) },
  capture(t) {
    // Two pieces colliding: a sharper, louder crack and a second lower knock.
    knock(t, {band: 2600, q: 0.9, gain: 0.9, decay: 0.06, tone: 210, toneGain: 0.55})
    knock(t + 0.055, {band: 1300, gain: 0.5, decay: 0.09, tone: 120, toneGain: 0.6})
  },
  castle(t) {
    knock(t)
    knock(t + 0.12, {tone: 140, band: 1500})
  },
  check(t) {
    knock(t)
    chime(t + 0.04, [987.8], {gain: 0.09, decay: 0.5})
  },
  promote(t) {
    knock(t)
    chime(t + 0.05, [659.3, 880], {gain: 0.1, decay: 0.45, step: 0.08})
  },
  end(t) {
    chime(t, [392, 493.9, 587.3, 784], {gain: 0.12, decay: 1.4, step: 0.09})
  },
  illegal(t) {
    knock(t, {tone: 90, band: 600, gain: 0.25, decay: 0.05, toneGain: 0.3})
  },
  low(t) {
    chime(t, [1318.5], {gain: 0.06, decay: 0.12})
  },
  // Air hockey. `k` (0–1) is how hard the hit was.
  hit(t, k = 1) {
    knock(t, {band: 3200, q: 0.8, gain: 0.25 + 0.75 * k, decay: 0.045, tone: 260, toneGain: 0.2 + 0.4 * k})
  },
  wall(t, k = 1) {
    knock(t, {band: 1900, q: 1.2, gain: 0.12 + 0.4 * k, decay: 0.04, tone: 180, toneGain: 0.1 + 0.25 * k})
  },
  goal(t) {
    knock(t, {band: 900, gain: 0.7, decay: 0.12, tone: 90, toneGain: 0.8})
    chime(t + 0.08, [523.3, 659.3, 784], {gain: 0.11, decay: 0.7, step: 0.07})
  },
}

export function play(name, k) {
  if (!enabled) return
  const c = audio()
  if (!c || !sounds[name]) return
  sounds[name](c.currentTime + 0.005, k)
}
