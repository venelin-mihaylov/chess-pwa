// Synthesized piece sounds via Web Audio: a wooden "knock" built from a short
// filtered noise burst plus a low thump. No audio files, so it works offline.

let ctx = null
let noise = null
let longNoise = null
let master = null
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
    const ll = Math.floor(ctx.sampleRate * 2)
    longNoise = ctx.createBuffer(1, ll, ctx.sampleRate)
    const e = longNoise.getChannelData(0)
    for (let i = 0; i < ll; i++) e[i] = Math.random() * 2 - 1
    // A gentle limiter so big explosions don't clip.
    master = ctx.createDynamicsCompressor()
    master.threshold.value = -10
    master.ratio.value = 6
    master.connect(ctx.destination)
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

function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
}

function noiseBurst(t, {type = "lowpass", from = 2000, to = 200, q = 0.7, gain = 0.6, attack = 0.005, decay = 0.4}) {
  const c = ctx
  const src = c.createBufferSource()
  src.buffer = longNoise
  const f = c.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + attack + decay)
  const g = c.createGain()
  env(g, t, gain, attack, decay)
  src.connect(f).connect(g).connect(master)
  src.start(t)
  src.stop(t + attack + decay + 0.05)
}

function tone(t, {type = "sine", from = 440, to = from, gain = 0.3, attack = 0.005, decay = 0.2, curve = "exp"}) {
  const c = ctx
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  if (curve === "exp") o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + attack + decay)
  else o.frequency.linearRampToValueAtTime(to, t + attack + decay)
  const g = c.createGain()
  env(g, t, gain, attack, decay)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + attack + decay + 0.05)
}

// Mole gibberish: buzzy syllables through two vowel formants, with a pitch contour per mood.
const VOWELS = [[800, 1200], [400, 2000], [300, 2300], [500, 900], [350, 700], [650, 1700]]
function voice(t, {pitch = 640, syl = 3, mood = "talk"} = {}) {
  const c = ctx
  let st = t
  for (let i = 0; i < syl; i++) {
    const last = i === syl - 1
    let dur = 0.06 + Math.random() * 0.07
    let f0 = pitch * (0.85 + Math.random() * 0.35)
    let f1 = f0 * (0.9 + Math.random() * 0.25)
    if (mood === "ouch") { f0 = pitch * (i ? 1.2 : 1.9); f1 = f0 * 0.6; dur = i ? 0.16 : 0.09 }
    if (mood === "yay") { f0 = pitch * (1 + i * 0.25); f1 = f0 * 1.35; if (last) dur = 0.18 }
    if (mood === "die") { f0 = pitch * 1.3; f1 = pitch * 0.45; dur = 0.55 }
    if (mood === "hup") { f0 = pitch * 1.1; f1 = pitch * 1.5; dur = 0.07 }
    if (mood === "talk" && last) { f1 = f0 * (Math.random() < 0.5 ? 1.4 : 0.7); dur += 0.05 }
    const o = c.createOscillator()
    o.type = "sawtooth"
    o.frequency.setValueAtTime(f0, st)
    o.frequency.exponentialRampToValueAtTime(f1, st + dur)
    // Wobble.
    const lfo = c.createOscillator()
    lfo.frequency.value = 18 + Math.random() * 10
    const lg = c.createGain()
    lg.gain.value = f0 * 0.04
    lfo.connect(lg).connect(o.frequency)
    const [a, b] = VOWELS[Math.floor(Math.random() * VOWELS.length)]
    const g = c.createGain()
    env(g, st, 0.42, 0.012, dur)
    for (const [f, q, k] of [[a * (pitch / 640), 5, 1], [b * (pitch / 640), 7, 0.55]]) {
      const bp = c.createBiquadFilter()
      bp.type = "bandpass"
      bp.frequency.value = f
      bp.Q.value = q
      const kg = c.createGain()
      kg.gain.value = k * 2.2
      o.connect(bp).connect(kg).connect(g)
    }
    g.connect(master)
    o.start(st)
    lfo.start(st)
    o.stop(st + dur + 0.05)
    lfo.stop(st + dur + 0.05)
    st += dur + 0.015 + Math.random() * 0.03
  }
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
  // Moles.
  voice(t, k) { voice(t, k) },
  boom(t, k = 1) {
    noiseBurst(t, {from: 1800 + k * 1500, to: 90, gain: 0.5 + 0.45 * Math.min(1, k), attack: 0.004, decay: 0.55 + 0.5 * k})
    tone(t, {from: 120, to: 32, gain: 0.7 * Math.min(1, k + 0.2), decay: 0.4 + 0.3 * k})
    noiseBurst(t + 0.02, {type: "bandpass", from: 3500, to: 1200, q: 1, gain: 0.25, decay: 0.12})
  },
  pop(t) {
    noiseBurst(t, {from: 1600, to: 200, gain: 0.35, decay: 0.25})
    tone(t, {from: 300, to: 90, gain: 0.3, decay: 0.15})
  },
  launch(t) {
    noiseBurst(t, {type: "bandpass", from: 900, to: 300, q: 1.2, gain: 0.5, decay: 0.25})
    tone(t, {from: 220, to: 70, gain: 0.45, decay: 0.18})
  },
  throw(t) { noiseBurst(t, {type: "bandpass", from: 600, to: 2400, q: 2, gain: 0.25, attack: 0.03, decay: 0.15}) },
  shotgun(t) {
    noiseBurst(t, {type: "highpass", from: 900, to: 300, q: 0.7, gain: 0.8, attack: 0.002, decay: 0.22})
    tone(t, {from: 160, to: 50, gain: 0.6, decay: 0.15})
    knock(t + 0.32, {band: 2400, gain: 0.25, decay: 0.03, tone: 400, toneGain: 0.1})
    knock(t + 0.42, {band: 2000, gain: 0.25, decay: 0.03, tone: 300, toneGain: 0.1})
  },
  bat(t) {
    noiseBurst(t, {type: "bandpass", from: 400, to: 2500, q: 2, gain: 0.2, attack: 0.08, decay: 0.06})
    knock(t + 0.12, {band: 2200, q: 0.8, gain: 0.9, decay: 0.07, tone: 240, toneGain: 0.6})
  },
  bounce(t, k = 1) { knock(t, {band: 1500, gain: 0.1 + 0.4 * k, decay: 0.05, tone: 200, toneGain: 0.2 * k}) },
  splash(t) {
    noiseBurst(t, {type: "bandpass", from: 1400, to: 500, q: 0.8, gain: 0.55, decay: 0.5})
    for (let i = 0; i < 5; i++) tone(t + 0.05 + i * 0.06 + Math.random() * 0.04, {from: 500 + Math.random() * 500, to: 1100 + Math.random() * 600, gain: 0.08, decay: 0.05})
  },
  sizzle(t) {
    noiseBurst(t, {type: "highpass", from: 3000, to: 5000, q: 0.5, gain: 0.35, attack: 0.02, decay: 0.8})
    tone(t, {from: 200, to: 60, gain: 0.2, decay: 0.3})
  },
  thud(t) { knock(t, {band: 500, gain: 0.6, decay: 0.1, tone: 80, toneGain: 0.7}) },
  pickup(t) { chime(t, [659.3, 880, 1318.5], {gain: 0.11, decay: 0.35, step: 0.06}) },
  beep(t) { tone(t, {type: "square", from: 1800, gain: 0.07, decay: 0.06}) },
  teleport(t) {
    tone(t, {type: "triangle", from: 300, to: 2200, gain: 0.15, decay: 0.35})
    chime(t + 0.3, [1568, 2093], {gain: 0.06, decay: 0.3, step: 0.05})
  },
  dig(t) {
    for (let i = 0; i < 3; i++) noiseBurst(t + i * 0.07, {type: "bandpass", from: 500 + Math.random() * 300, to: 250, q: 1.5, gain: 0.3, decay: 0.06})
  },
  freeze(t) {
    noiseBurst(t, {type: "highpass", from: 6000, to: 2500, q: 0.7, gain: 0.25, attack: 0.01, decay: 0.5})
    chime(t + 0.05, [2637, 3136, 2349], {gain: 0.05, decay: 0.25, step: 0.05})
  },
  crack(t) {
    for (let i = 0; i < 4; i++) noiseBurst(t + i * 0.035, {type: "bandpass", from: 3000 + Math.random() * 2000, to: 1500, q: 2, gain: 0.3, decay: 0.05})
  },
  ignite(t) {
    noiseBurst(t, {type: "bandpass", from: 600, to: 2500, q: 0.6, gain: 0.35, attack: 0.04, decay: 0.45})
  },
  rumble(t) {
    noiseBurst(t, {type: "lowpass", from: 260, to: 70, q: 0.8, gain: 0.9, attack: 0.15, decay: 1.8})
    tone(t, {from: 55, to: 35, gain: 0.35, attack: 0.1, decay: 1.5})
  },
  dice(t) {
    for (let i = 0; i < 6; i++) knock(t + i * 0.055 + Math.random() * 0.02, {band: 2200 + Math.random() * 900, gain: 0.3 - i * 0.03, decay: 0.035, tone: 300, toneGain: 0.01})
  },
  coins(t) { chime(t, [1760, 2349, 2637], {gain: 0.06, decay: 0.3, step: 0.045}) },
  whistle(t) { tone(t, {from: 1500, to: 500, gain: 0.07, attack: 0.05, decay: 0.9, curve: "lin"}) },
  tick(t) { tone(t, {type: "square", from: 1000, gain: 0.05, decay: 0.04}) },
  turn(t) { chime(t, [523.3, 784], {gain: 0.08, decay: 0.4, step: 0.08}) },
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
