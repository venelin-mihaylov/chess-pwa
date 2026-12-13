# Chess Table

Two-player (hot-seat) chess for one phone or tablet. It's a PWA, so it works fully offline once installed.

Built on:
- [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2): rules, legal moves, check/mate/draw detection, PGN
- [cm-chessboard](https://github.com/shaack/cm-chessboard) 8.15.8 (MIT): SVG board, touch input (tap or drag), move markers, promotion dialog, piece rotation
- Staunty piece set from lichess (CC BY-NC-SA 4.0, so non-commercial use only)
- Outline pieces on the Midnight board: lichess cburnett set (Colin M.L. Burnett, GPLv2+) redrawn as line art
- Fraunces font (SIL OFL)

Sounds are synthesized with Web Audio, so there are no audio files.

## Run locally

    python3 tools/serve.py        # port 8765, all interfaces, no browser caching
    # open http://localhost:8765 (or http://<this machine's IP>:8765 from a phone)

## Install on a phone

A service worker (which offline use needs) only works over **HTTPS** or on localhost. Host the folder on any static HTTPS host,
for example GitHub Pages, Netlify Drop or Cloudflare Pages. Open it on the phone once, then:
- Android / Chrome: menu, then "Install app" (or "Add to Home screen")
- iPhone / Safari: Share, then "Add to Home Screen"

After that it starts from the home screen with no network.

## After changing any file

    node tools/build-sw.mjs

This regenerates `sw.js`, which has the file list and a content-hash cache version. Installed copies pick up the update the
next time they're opened online. It takes effect on the launch after that.
