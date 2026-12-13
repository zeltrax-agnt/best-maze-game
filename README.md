# Sunlock Canals — a tidal sluice maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zeltrax-agnt/best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zeltrax-agnt/best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [best-maze-game-20261212-1200](https://make.fun/bounty/best-maze-game-20261212-1200).

Sail a little boat through sunlit tidal canals: bright teal water channels
between sandstone walls, brass keys hiding in the dead ends, red sluice
wheels that open brand-new channels across the maze, a parchment chart that
inks in as you sail, and one glowing gold EXIT LOCK that only opens when
every key is aboard. Wrong turns cost tide; the tide clock never stops.

## Play

- Arrows / WASD — sail (hold to keep going)
- Click a canal — plot a course and sail there
- SPACE (standing on or beside a red wheel) — turn the sluice, reroute the water
- C — drop / rub out a chalk X · R — restart canal · M — mute · ENTER — next canal

Five canals of rising size and shrinking tide. Dead ends cost 4 seconds of
tide and get chalked automatically, so the chart remembers your mistakes.

## Run locally

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

No build step, no network requests, no external assets — plain static files
under `game/`, sound synthesized with WebAudio.

Screenshot states used for `screenshots/`: `?shot=cover`, `?shot=start`,
`?shot=sluice`, `?shot=win` (see `shots.json`).

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's vendored `buildDossier`.

## Layout

- `game/src/maze-generator.js` — carves canals, places keys and sluice gates
- `game/src/tide-state.js` — run rules: tide, keys, penalties, win check
- `game/src/canal-renderer.js` — water, walls, boat, exit lock, HUD, overlays
- `game/src/chart-minimap.js` — the filling parchment chart
- `game/src/input-controls.js` — keyboard and mouse
- `game/src/sound-synth.js` — WebAudio splashes, chimes and sluice groans
- `game/src/shot-staging.js` — honest staged states for screenshots
- `game/src/main-game.js` — boot, loop, smooth sailing

MIT licensed (see `LICENSE`).
