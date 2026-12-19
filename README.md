# Amber Skies — Ring Runner

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/bioganteng75/amber-skies-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/bioganteng75/amber-skies-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete sunset flight game in one static page — no build step, no network,
no external assets. Chase the last light over the Amber Valley in a
cream-and-crimson tourer: thread glowing rings over a patchwork coast,
harbour town, river and mountain wall, mind your fuel and hull, then grease
the landing on runway 36.

## Sorties

1. **Ring Course** — 12 amber rings around the valley, then land.
2. **Coastal Delivery** — 8 low shoreline checkpoints under a 900 ft ceiling.
3. **Dusk Landing** — three precision approach gates and one silky touchdown.

Every sortie ends the same way: a gentle, aligned touchdown. Too fast, too
steep or too crooked and the valley keeps you. Scoring rewards rings, speed
against par, fuel and hull remaining, and landing quality, with a three-star
rating on the debrief screen.

## Flying

| Control | Action |
| --- | --- |
| W / ↑ | Climb |
| S / ↓ | Descend |
| A / D or ← / → | Bank and turn |
| Shift / Ctrl (or + / −) | Throttle up / down |
| Space | Boost (burns fuel fast) |
| Hold mouse | Steer toward the pointer |
| 1 · 2 · 3 | Pick a sortie on the title screen |
| Enter | Take off / resume |
| P | Pause |
| R | Restart sortie |
| M | Mute |
| Esc | Pause / back to sortie select |

The HUD is a lit instrument panel: altitude and speed tapes, compass strip,
artificial horizon, throttle/fuel/hull gauges, vertical speed, a valley
minimap and stall/low-fuel warnings. Physics bite the way they should:
climbing trades speed, slow flight stalls with a shake and a warbler, boost
drinks fuel, belly scrapes bend the hull, and only a soft, aligned arrival
counts as a landing. Engine hum, ring chimes, warnings and the victory
arpeggio are synthesised with WebAudio.

## Run it

Serve the `game/` folder with any static HTTP server and open it in desktop
Chrome:

```sh
python3 -m http.server 8000 --directory game
# then visit http://localhost:8000/
```

Deterministic screenshot scenes are built in for capture:
`?shot=cover`, `?shot=title`, `?shot=course`, `?shot=landing` (add
`&seed=1` for the canonical framing).

## Layout

- `game/index.html`, `game/style.css` — page shell.
- `game/src/main.js` — game state, loop, sortie flow, screenshot scenes.
- `game/src/flight-model.js` — pure, testable flight physics and scoring.
- `game/src/terrain.js` — the Amber Valley heightfield and scenery anchors.
- `game/src/render-world.js` — sunset sky, terrain mesh, runway, rings, town.
- `game/src/aircraft.js` — the tourer, drawn astern with live control surfaces.
- `game/src/hud.js` — instruments, minimap, title/pause/debrief screens.
- `game/src/missions.js`, `game/src/input.js`, `game/src/audio.js` — sorties,
  controls, synthesised sound.
- `main.ts` — copy-only entrypoint that hands in `game/`, `screenshots/` and
  `dossier.json` (via the kit's `vendor/makefun-game.ts`, unchanged).
- `screenshots/` — four real renders of the game, cover first.

MIT licensed. Built for the make.fun "best flight game" bounty.
