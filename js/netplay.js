// Two-phone play: a WebRTC data channel between two phones on the same Wi-Fi or hotspot.
// There is no server. The phones swap connection details as QR codes: the first phone
// shows an offer, the second scans it and shows an answer, the first scans that back.
// The offer is a link, so the second phone can also scan it with its own camera app.
import {$} from "./common.js"
import qrcode from "../vendor/qrcode-generator/qrcode.mjs"

const VERSION = "1"
const SEP = "~"

/* ---------- Compact connection codes ---------- */

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))

/**
 * Squeeze a data-channel session description into a short code: ICE credentials, the DTLS
 * fingerprint and the local candidates (IPv4 addresses and mDNS names). kind: "o" offer, "a" answer.
 */
export function packDesc(sdp, kind, game = "") {
  const get = re => (sdp.match(re) || [])[1]
  const ufrag = get(/a=ice-ufrag:(\S+)/)
  const pwd = get(/a=ice-pwd:(\S+)/)
  const fp = get(/a=fingerprint:sha-256 (\S+)/i)
  const mid = get(/a=mid:(\S+)/) || "0"
  if (!ufrag || !pwd || !fp) throw new Error("bad description")
  const cands = new Set()
  for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (?:host|srflx)/gi)) {
    const addr = m[1]
    if (/^\d+\.\d+\.\d+\.\d+$/.test(addr)) cands.add(`${addr}:${m[2]}`)
    else if (addr.endsWith(".local")) cands.add(`${addr.slice(0, -6)}:${m[2]}`)
  }
  const fpBytes = fp.split(":").map(h => parseInt(h, 16))
  return [VERSION + kind, game, ufrag, pwd, b64url(fpBytes), mid, [...cands].join(",")].join(SEP)
}

/** The other half of packDesc: {kind, game, sdp, candidates} or null for a code that isn't ours. */
export function unpackDesc(text) {
  text = String(text || "").trim()
  const hash = text.indexOf("#j=")
  if (hash >= 0) text = text.slice(hash + 3)
  try { text = decodeURIComponent(text) } catch (e) { /* keep it raw */ }
  const parts = text.split(SEP)
  if (parts.length !== 7 || parts[0][0] !== VERSION) return null
  const [head, game, ufrag, pwd, fp64, mid, list] = parts
  const kind = head[1]
  if (kind !== "o" && kind !== "a") return null
  let fp
  try {
    fp = [...unb64url(fp64)].map(b => b.toString(16).padStart(2, "0").toUpperCase()).join(":")
  } catch (e) {
    return null
  }
  const candidates = list ? list.split(",") : []
  const lines = [
    "v=0",
    `o=- ${Date.now()} 2 IN IP4 127.0.0.1`,
    "s=-",
    "t=0 0",
    `a=group:BUNDLE ${mid}`,
    "a=msid-semantic: WMS",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
    "c=IN IP4 0.0.0.0",
    ...candidates.map((c, i) => {
      const at = c.lastIndexOf(":")
      let addr = c.slice(0, at)
      if (!/^\d+\.\d+\.\d+\.\d+$/.test(addr)) addr += ".local"
      return `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${addr} ${c.slice(at + 1)} typ host generation 0`
    }),
    "a=end-of-candidates",
    `a=ice-ufrag:${ufrag}`,
    `a=ice-pwd:${pwd}`,
    "a=ice-options:trickle",
    `a=fingerprint:sha-256 ${fp}`,
    `a=setup:${kind === "o" ? "actpass" : "active"}`,
    `a=mid:${mid}`,
    "a=sctp-port:5000",
    "a=max-message-size:262144",
  ]
  return {kind, game, candidates, sdp: lines.join("\r\n") + "\r\n"}
}

/* ---------- Peer ---------- */

function gathered(pc, ms = 3000) {
  return new Promise(resolve => {
    if (pc.iceGatheringState === "complete") return resolve()
    const t = setTimeout(resolve, ms)
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState !== "complete") return
      clearTimeout(t)
      resolve()
    })
  })
}

/**
 * One connection. Two channels, set up identically on both sides: "sync" is reliable and
 * ordered (moves, whole game states); "fast" drops late packets instead of waiting for them,
 * for real-time games.
 */
export function createPeer({onOpen, onMessage, onClose}) {
  const pc = new RTCPeerConnection({iceServers: []})
  const sync = pc.createDataChannel("sync", {negotiated: true, id: 0, ordered: true})
  const fast = pc.createDataChannel("fast", {negotiated: true, id: 1, ordered: false, maxRetransmits: 0})
  let opened = false
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    try { pc.close() } catch (e) { /* already gone */ }
    if (opened) onClose()
  }
  sync.onopen = () => {
    opened = true
    onOpen()
  }
  sync.onclose = close
  const receive = channel => e => {
    let msg
    try {
      msg = JSON.parse(e.data)
    } catch (err) {
      return
    }
    if (msg && typeof msg === "object") onMessage(msg, channel)
  }
  sync.onmessage = receive("sync")
  fast.onmessage = receive("fast")
  pc.addEventListener("connectionstatechange", () => {
    if (pc.connectionState === "failed" || pc.connectionState === "closed") close()
  })

  async function local(kind, game) {
    await gathered(pc)
    const code = packDesc(pc.localDescription.sdp, kind, game)
    if (!code.split(SEP)[6]) throw new Error("offline")
    return code
  }

  return {
    get open() { return opened && !closed && sync.readyState === "open" },
    async offer(game) {
      await pc.setLocalDescription(await pc.createOffer())
      return local("o", game)
    },
    async answer(desc) {
      await pc.setRemoteDescription({type: "offer", sdp: desc.sdp})
      await pc.setLocalDescription(await pc.createAnswer())
      return local("a")
    },
    accept(desc) {
      return pc.setRemoteDescription({type: "answer", sdp: desc.sdp})
    },
    send(msg) {
      if (sync.readyState === "open") sync.send(JSON.stringify(msg))
    },
    sendFast(msg) {
      if (fast.readyState === "open") fast.send(JSON.stringify(msg))
    },
    close,
  }
}

/* ---------- QR codes ---------- */

/** SVG markup for a QR code: dark modules on a white tile with the standard quiet zone. */
export function qrSvg(text) {
  const qr = qrcode(0, "L")
  qr.addData(text, "Byte")
  qr.make()
  const n = qr.getModuleCount()
  const q = 4
  let d = ""
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`
  }
  const s = n + q * 2
  return `<svg viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`
}

/**
 * Read QR codes from the back camera into `video`, calling onText for each code seen until
 * the returned stop() is called. Uses the browser's own detector where there is one, else jsQR.
 */
export async function startScanner(video, onText) {
  const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: "environment"}, audio: false})
  video.srcObject = stream
  video.setAttribute("playsinline", "")
  video.muted = true
  await video.play().catch(() => {})
  let detector = null
  if ("BarcodeDetector" in window) {
    try {
      if ((await BarcodeDetector.getSupportedFormats()).includes("qr_code")) detector = new BarcodeDetector({formats: ["qr_code"]})
    } catch (e) { /* fall back to jsQR */ }
  }
  if (!detector && !self.jsQR) await import("../vendor/jsqr/jsQR.js")
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d", {willReadFrequently: true})
  let stopped = false
  let timer = 0
  let last = ""
  async function frame() {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth) {
      let text = null
      try {
        if (detector) {
          const codes = await detector.detect(video)
          text = codes[0]?.rawValue ?? null
        } else {
          const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight))
          canvas.width = Math.round(video.videoWidth * k)
          canvas.height = Math.round(video.videoHeight * k)
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
          text = self.jsQR(img.data, img.width, img.height, {inversionAttempts: "attemptBoth"})?.data ?? null
        }
      } catch (e) { /* a bad frame: try the next one */ }
      if (text && text !== last && !stopped) {
        last = text
        onText(text)
      }
    }
    if (!stopped) timer = setTimeout(frame, 120)
  }
  frame()
  return function stop() {
    stopped = true
    clearTimeout(timer)
    for (const t of stream.getTracks()) t.stop()
    video.srcObject = null
  }
}

/* ---------- Pairing sheet ---------- */

/**
 * The "Play on two phones" sheet. opts: {game, onOpen(role), onMessage(msg, channel), onClose()}.
 * Messages come from the other player's phone: check their shape before using them.
 * role is "host" for the phone that showed the first code, "guest" for the one that scanned it.
 */
export function setupLink(opts) {
  const dlg = $("#dlg-link")
  const status = text => { $("#link-status").textContent = text || "" }
  let peer = null
  let role = null
  let stopCam = null
  let timer = 0
  let busy = false

  function show(step) {
    for (const s of dlg.querySelectorAll("[data-step]")) s.hidden = s.dataset.step !== step
  }
  function stopCamera() {
    if (stopCam) stopCam()
    stopCam = null
  }
  function teardown() {
    stopCamera()
    clearTimeout(timer)
    if (peer && !peer.open) {
      peer.close()
      peer = null
    }
  }
  function cameraTrouble(e) {
    if (!navigator.mediaDevices) return "This browser can't use the camera here."
    if (e && e.name === "NotAllowedError") return "Camera access is off. Allow it in the browser settings to scan."
    return "The camera isn't available."
  }
  const offlineText = "This phone isn't on a network. Join the same Wi-Fi as the other phone, or turn on a hotspot on one and join it from the other."

  function newPeer(r) {
    if (peer) peer.close()
    role = r
    const me = peer = createPeer({
      onOpen() {
        if (peer !== me) return
        clearTimeout(timer)
        stopCamera()
        if (dlg.open) dlg.close("linked")
        opts.onOpen(role)
      },
      onMessage: (msg, channel) => { if (peer === me) opts.onMessage(msg, channel) },
      onClose() {
        if (peer === me) peer = null
        opts.onClose()
      },
    })
    return me
  }

  async function host() {
    if (busy) return
    busy = true
    teardown()
    show("host")
    $("#link-qr").innerHTML = ""
    status("Making a code…")
    const me = newPeer("host")
    // Start the camera before gathering addresses: with camera access, browsers share the
    // phone's real local address, which connects more reliably than an anonymised one.
    let camErr = null
    try {
      stopCam = await startScanner($("#link-host-video"), onAnswer)
    } catch (e) {
      camErr = e
    }
    try {
      const code = await me.offer(opts.game)
      if (peer !== me) return
      $("#link-qr").innerHTML = qrSvg(joinUrl(code))
      status(camErr ? cameraTrouble(camErr) : "")
    } catch (e) {
      stopCamera()
      status(e.message === "offline" ? offlineText : "Couldn't make a code on this phone.")
    } finally {
      busy = false
    }
  }

  function joinUrl(code) {
    return `${location.origin}${location.pathname}?game=${encodeURIComponent(opts.game)}#j=${code}`
  }

  function onAnswer(text) {
    const d = unpackDesc(text)
    if (!d || d.kind !== "a") {
      status(d && d.kind === "o" ? "That's a code to join with. Scan the code on the other phone after it joins." : "That's not a Table Games code.")
      return
    }
    stopCamera()
    status("Connecting…")
    peer.accept(d).catch(() => status("That code didn't match. Close this and start again."))
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!peer || !peer.open) status("Couldn't connect. Check that both phones are on the same Wi-Fi or hotspot, then start again.")
    }, 12000)
  }

  async function scan() {
    teardown()
    show("scan")
    status("")
    try {
      stopCam = await startScanner($("#link-join-video"), text => onOffer(text))
    } catch (e) {
      status(cameraTrouble(e))
    }
  }

  async function onOffer(text) {
    if (busy) return
    const d = unpackDesc(text)
    if (!d || d.kind !== "o") {
      status(d ? "That's the reply code. Scan the code on the phone that started." : "That's not a Table Games code.")
      return
    }
    if (d.game !== opts.game) {
      // A code for another game: open that game and carry on joining there.
      stopCamera()
      const at = String(text).indexOf("#j=")
      const code = at >= 0 ? String(text).slice(at + 3) : String(text)
      location.href = `?game=${encodeURIComponent(d.game)}#j=${code}`
      return
    }
    busy = true
    status("Making a reply…")
    const me = newPeer("guest")
    try {
      const code = await me.answer(d)
      stopCamera()
      if (peer !== me) return
      show("reply")
      $("#link-reply-qr").innerHTML = qrSvg(code)
      status("")
    } catch (e) {
      stopCamera()
      status(e.message === "offline" ? offlineText : "Couldn't read that code. Close this and start again.")
    } finally {
      busy = false
    }
  }

  $("#link-host").addEventListener("click", host)
  $("#link-join").addEventListener("click", scan)
  $("#link-close").addEventListener("click", () => dlg.close())
  dlg.addEventListener("close", () => {
    if (dlg.returnValue !== "linked") teardown()
    dlg.returnValue = ""
  })

  function open() {
    show("start")
    status("")
    dlg.showModal()
  }

  // Opened from a scanned link: go straight to the reply code.
  if (location.hash.startsWith("#j=")) {
    const code = location.hash.slice(3)
    history.replaceState(null, "", location.pathname + location.search)
    show("scan")
    status("")
    dlg.showModal()
    onOffer(code)
  }

  return {
    open,
    get linked() { return !!peer && peer.open },
    get role() { return role },
    send: msg => peer && peer.send(msg),
    sendFast: msg => peer && peer.sendFast(msg),
    disconnect() {
      if (peer) peer.close()
      peer = null
    },
  }
}
