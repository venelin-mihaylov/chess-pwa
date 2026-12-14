# Table Games

Two-player (hot-seat) games for one phone or tablet: chess, checkers, reversi, Connect Four, air hockey, Moles
(turn-based artillery: teams of moles with rockets, grenades and more on nine destructible maps, some with their own weather)
and Market Town (an original trading game round a medieval town square). It's a PWA, so it
works fully offline once installed. The start screen is a game picker; every game shares the same clocks, undo, snapshots,
score, themes and face-to-face mode, and keeps its own saves and score.

Built on:
- [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2): chess rules, legal moves, check/mate/draw detection, PGN
- [cm-chessboard](https://github.com/shaack/cm-chessboard) 8.15.8 (MIT): chess board, touch input (tap or drag), move markers, promotion dialog, piece rotation
- [rapid-draughts](https://github.com/loks0n/rapid-draughts) 1.0.6 (MIT): checkers rules (English draughts, WCDF ruleset)
- Maestro piece set from lichess by sadsnake1 (CC BY-NC-SA 4.0, so non-commercial use only), recoloured by
  `tools/piece-sprite.py` so the pieces take their colours from the board theme (line drawings on Midnight)
- Fraunces font (SIL OFL)
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT): QR codes for pairing two phones
- [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache-2.0): reads QR codes from the camera where the browser has no built-in detector

Reversi and Connect Four rules and the air hockey physics are small and written here (`js/games/`), with tests:
`node tools/test-rules.mjs`. Air hockey and Moles run in their own full-screen view (`js/arena.js`) instead of the turn-based shell.
Moles lives in `js/games/moles.js` (the game loop, turns, weapons, physics and two-phone sync) and `js/games/moles/`:
`terrain.js` (maps and what each one does), `paint.js` (map art), `sprites.js` (characters and objects), `effects.js`
(particles and weather), `hud.js` (labels, aim, top panel), `weapons.js`, `rules.js` (numbers, names, lines) and
`check.js` (cleaning data from the other phone). All its art is drawn in code.

Market Town: roll two dice, walk the 32 spaces round the square and buy the trades you land on. Besides the six streets
there are four city gates, whose rent grows with how many you own, and two mills, whose rent follows the dice. A trade you turn down is
offered to your rival at the same price. Landing on a rival's trade costs rent; owning a whole street doubles it and lets
you build up to three upgrades. Pawn trades or sell upgrades to pay debts, haggle with crowns and trades, and mind the
town crier's cards, the bridge toll, the sheriff and the stocks. After 20 rounds the merchant worth more wins, unless one
goes broke first. The rules are pure (`js/games/market/rules.js`): a game is a seed plus the list of actions, replayed,
so dice and cards come out the same after an undo, a reload or on the other phone. The board is drawn in
`js/games/market/board.js`. Every space has its own SVG picture (`js/games/market/scenes.js`), in a day version for
the light theme and a night version for the dark ones, coloured from Kerrie Lake's Resurrect 64 palette; the shops of a
street share their building style and awnings in the street colour (the first six of ColorBrewer Set 1). On the
board each trade also hangs a big sign with its emblem, framed in the street colour, and the players are standing
pawns with a halo so they show on any picture. The middle of
the board shows the space in play as a large, moving picture with townsfolk walking by, and each of the town
crier's cards has its own picture. The menu's Pictures setting picks day, night, the app theme, the clock (night
from 6 pm to 7 am) or the game's progress (day, dusk, then night over the 20 rounds). The players are white and black. It has no clocks.
`tools/market-scenes.html` shows all the pictures side by side (served by `tools/serve.py`, not part of the app).

Sounds are synthesized with Web Audio, so there are no audio files.

## Two phones

Chess, checkers, reversi, Connect Four, Moles and Market Town can also be played with one phone each (Menu, then "Play on two phones").
The phones talk directly over a WebRTC data channel (`js/netplay.js`), with no server and no internet: they only need
the same Wi-Fi, or one phone's hotspot. To pair, one phone shows a QR code. The other phone scans it, in the app or with its
own camera app, since the code is a link. That phone then shows a reply code, which the first phone scans back.
The codes carry only the connection details (ICE credentials, DTLS fingerprint, local addresses). After every change, the
phone that made it sends the whole game, and the other phone shows it as it is.

Moles works on two phones too ("Two phones" on its pause card). The phone whose team is playing runs the turn and streams it
about 20 times a second: positions, new craters, effects, sounds and its aim. The other phone draws that. When the turn
passes, the playing phone sends its turn-start snapshot and the other phone carries on from it.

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

- `js/main.js` picks the game from `?game=` (`chess`, `checkers`, `reversi`, `connect4`, `airhockey`, `moles`, `market`) or shows the picker (`js/hub.js`).
- `js/shell.js` is the frame every game plays in; the contract a game module follows is described at its top.
- `js/games/*.js` hold one game each; `js/grid-board.js` is the SVG board the non-chess games draw on.

## After changing any file

    node tools/build-sw.mjs

This regenerates `sw.js`, which has the file list and a content-hash cache version. Installed copies pick up the update the
next time they're opened online. It takes effect on the launch after that.
