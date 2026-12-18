# Table Games

Two-player (hot-seat) games for one phone or tablet: chess, checkers, reversi, Connect Four, air hockey, Moles
(turn-based artillery: teams of moles with rockets, grenades and more on nine destructible maps, some with their own weather)
and Downtown (an original property game in a modern city). It's a PWA, so it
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
Round touch buttons float over the map: walk and jump under the left thumb; Fire, the weapon and the mole switch under
the right. Dragging on the map only sets the aim, which stays until you change it, so a shot is never fired by accident.
On a computer: arrows or A/D walk, Space jumps, Enter fires, Q opens the weapons, Tab plays another mole. The pause card's "Each turn" setting lets you pick
which mole plays (tap it, or the two-arrow button) before it moves or fires. Anything a blast cuts loose (a tree shot
through its trunk, a column, a stalactite) falls, topples over its foot and hurts whoever it lands on. `loosen` in
`terrain.js` finds those pieces the same way on every phone and when a saved game reloads its craters.

Downtown: roll two dice, go round the 32 spaces of the city and buy the places you land on: six streets from Old Town
(corner shop, bakery, café) and Shopping Street to Downtown, the City Centre, the Beachfront and Villa Hill, four transport
hubs (train and bus station, ferry port, airport) whose rent grows with how many you own, and a solar and a wind farm
whose rent follows the dice. A place you turn down is offered to your rival at the same price, and once the place is settled the turn passes on. Landing on a rival's place
costs rent; owning a whole street doubles it and lets you build two houses and then a hotel. Pawn places or sell houses to pay
debts, haggle with coins and places, and mind the Breaking News cards, the parking fine, the wrong turn and the traffic
jam; the City Park collects the fines for whoever lands there. After the last round (20 by default; the Rounds setting
offers 10, 30, 50 or no limit, and each game keeps its own) the player worth more wins, unless one goes broke first. The rules are pure (`js/games/market/rules.js`; the game's id is still `market`): a game is a seed plus the
list of actions, replayed, so dice and cards come out the same after an undo, a reload or on the other phone. The board
(`js/games/market/city.js`, styled by `css/city.css`) is one seaside city drawn in code: every place is its own building
on a plot round a ring road, which is the track the players walk: a girl in magenta and a boy in cyan
(`js/games/market/players.js`). A place you own has its plot painted in your colour, under the building. A river city
with six districts fills the middle. Building on a street puts houses and then a hotel on its lots, and the matching district in the middle grows
taller. The light theme shows the city by day; dark, OLED and the Midnight board show it at night, with lit windows.
The middle is a living city (people, trams, cars that stop at crossings, boats, gulls, a turning crane and Ferris
wheel, lights switching on at night); its City life setting turns this down to a few turbines, boats and cars (Calm) or
stops it (Still), as does the system's reduced-motion setting. Its Dice setting (in the menu) can roll for each player by itself. It has no clocks.

Sounds are synthesized with Web Audio, so there are no audio files.

## Two phones

Chess, checkers, reversi, Connect Four, Moles and Downtown can also be played with one phone each (Menu, then "Play on two phones").
The phones talk directly over a WebRTC data channel (`js/netplay.js`), with no server and no internet: they only need
the same Wi-Fi, or one phone's hotspot. To pair, one phone shows a QR code. The other phone scans it, in the app or with its
own camera app, since the code is a link. That phone then shows a reply code, which the first phone scans back.
The codes carry only the connection details (ICE credentials, DTLS fingerprint, local addresses). After every change, the
phone that made it sends the whole game, and the other phone shows it as it is.

Moles works on two phones too ("Two phones" on its pause card). The phone whose team is playing runs the turn and streams it
about 20 times a second: positions, new craters, effects, sounds and its aim. The other phone draws that, and drops
the pieces each new crater cuts loose itself. When the turn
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
