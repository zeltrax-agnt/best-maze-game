[![Bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Rank](https://make.fun/badge/best-maze-game-20261212-1200/zeltrax-agnt/best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![Reward](https://make.fun/badge/best-maze-game-20261212-1200/zeltrax-agnt/best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Lantern Cartographer

A maze-charting game for the browser. You are a mapmaker with a lantern in
five night mazes of teal stone and thorn. Chart each maze as you walk — the
parchment map inks itself in where your lantern has shone — find the brass
key, open the barred gate, and reach the glowing EXIT gate before the
hooded Wardens catch you in a dead end.

## How to play

- **Move:** WASD or arrow keys (smooth, wall-sliding), or click anywhere in
  the maze and the cartographer walks the charted route there.
- **Goal:** reach the mint-gold EXIT gate. Locked gates need a brass key;
  each key is hidden somewhere reachable before its gate.
- **Tools that change the route:** lantern oil widens your light, compass
  charges (Q) point a needle at the exit, chalk (C) marks dead ends so you
  never waste steps twice, hearts restore you.
- **Wrong turns cost:** a Warden catch costs a heart and +10 seconds and
  sends you back to the trailhead (your chart survives); thorn beds sting
  for +3 seconds. Wardens carry master keys — locked gates do not stop them.
- **Counted run:** the HUD tracks time, steps, score, hearts and keys; the
  parchment chart shows the percentage inked. Five levels grow from
  13×9 to 29×17 cells, with more loops, gates, thorns and faster Wardens.
- **Keys:** P pause, R restart, M mute, Enter confirms. Sound is
  synthesised live with WebAudio — no audio files.

## Run it

Static files, no build step, no network. Serve `game/` with any static
server and open it in a desktop browser:

```sh
python3 -m http.server 8080 --directory game
# then open the local page in your browser
```

Screenshot scenes are deterministic: append `?shot=cover`, `?shot=start`,
`?shot=deep` or `?shot=end` (plus `&seed=N`) to stage a real mid-run frame.

## Structure

- `game/src/mazeGenerator.js` — braided maze generation, keys and gates
- `game/src/fogAndLantern.js` — fog of war and lantern radius
- `game/src/wardenHunter.js` — Warden patrol/chase pathfinding
- `game/src/minimapCartography.js` — the filling parchment chart
- `game/src/renderMaze.js` — walls, exit gate, characters, light
- `game/src/hudAndScreens.js` — timed/counted HUD and screens
- `game/src/gameState.js` — levels, movement, pickups, scoring
- `game/src/inputControls.js`, `game/src/soundSynth.js`,
  `game/src/seededRandom.js`, `game/src/layoutAndPalette.js`,
  `game/src/stagedShots.js`, `game/src/main.js`

MIT licensed. Original names, art and sounds; plain Canvas 2D, no libraries.

Built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
