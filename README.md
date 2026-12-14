# Table Games

Two-player (hot-seat) games for one phone or tablet: chess, checkers, reversi, Connect Four, air hockey and Moles
(turn-based artillery: teams of moles with rockets, grenades and more on six destructible maps). It's a PWA, so it
works fully offline once installed. The start screen is a game picker; every game shares the same clocks, undo, snapshots,
score, themes and face-to-face mode, and keeps its own saves and score.

Built on:
- [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2): chess rules, legal moves, check/mate/draw detection, PGN
- [cm-chessboard](https://github.com/shaack/cm-chessboard) 8.15.8 (MIT): chess board, touch input (tap or drag), move markers, promotion dialog, piece rotation
- [rapid-draughts](https://github.com/loks0n/rapid-draughts) 1.0.6 (MIT): checkers rules (English draughts, WCDF ruleset)
- Staunty piece set from lichess (CC BY-NC-SA 4.0, so non-commercial use only)
- Outline pieces on the Midnight board: lichess cburnett set (Colin M.L. Burnett, GPLv2+) redrawn as line art
- Fraunces font (SIL OFL)

Reversi and Connect Four rules and the air hockey physics are small and written here (`js/games/`), with tests:
`node tools/test-rules.mjs`. Air hockey and Moles run in their own full-screen view (`js/arena.js`) instead of the turn-based shell.
Moles lives in `js/games/moles.js` and `js/games/moles/` (terrain, map art, characters, weapons); all its art is drawn in code.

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

## Layout

- `js/main.js` picks the game from `?game=` (`chess`, `checkers`, `reversi`, `connect4`) or shows the picker (`js/hub.js`).
- `js/shell.js` is the frame every game plays in; the contract a game module follows is described at its top.
- `js/games/*.js` hold one game each; `js/grid-board.js` is the SVG board the non-chess games draw on.

## After changing any file

    node tools/build-sw.mjs

This regenerates `sw.js`, which has the file list and a content-hash cache version. Installed copies pick up the update the
next time they're opened online. It takes effect on the launch after that.
