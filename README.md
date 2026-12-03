# SLIPSTREAM GP 🏁

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/lalangweb3/slipstream-gp-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/lalangweb3/slipstream-gp-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![License MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A 3D arcade racer built with Three.js for the
[make.fun **best-racing-game** bounty](https://make.fun/c/best-racing-game-20261202-2000)
($100, 50 paid places). One player vs eight AI rivals on the Ember Ridge
Circuit — a closed 12-corner loop, 3 laps, from the back of the grid (P9) to
the checkered flag.

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step — every file is local.

| Control | Action |
| --- | --- |
| W A S D / Arrow keys | Drive, brake / reverse, steer |
| Shift / Space | Nitro (limited — watch the bar) |
| Ctrl / C | Handbrake & drift (drifting earns nitro back) |
| R | Respawn on the track |
| Enter | Start / restart |
| M | Mute |

## The race

- **Slipstream:** tuck in behind a rival to go faster and refill nitro.
  The HUD flashes `» SLIPSTREAM! «` while it works.
- **Corners reward braking early:** the hairpin and S-curves punish
  flat-out driving; the AI slows for them too, and rubber-banding keeps
  the field close for the whole race.
- **9 cars, told apart:** the player's car is vivid orange with a cyan
  stripe; each rival has its own colour, spoiler and name (VEX, NOVA,
  JOLT, MIRA, ORBIT, PIXL, GHOST, DUSK).
- **A finish line that means something:** 3 laps across the checkered
  start/finish gantry, then a results screen with position, total time,
  best lap and overtakes.
- **HUD, readable at a glance:** LAP 1/3, POSITION (1st–9th), SPEED in
  km/h, NITRO bar, race timer, best lap, and a live minimap with the
  finish line marked.
- **Sound:** engine hum, countdown beeps and nitro, all synthesized with
  WebAudio — no audio files.

## Structure

```
game/
  index.html            page + HUD
  vendor/three.min.js   Three.js r128 (vendored, MIT)
  src/config.js         tuning: track, cars, physics
  src/track.js          Ember Ridge Circuit: spline, road, kerbs, gantry
  src/cars.js           car meshes + wheel/body posing
  src/input.js          keyboard + touch input
  src/audio.js          WebAudio engine / beeps / nitro
  src/race.js           state machine, physics, AI, laps, collisions
  src/render.js         scene, chase camera, HUD, minimap
  src/main.js           boot, frame loop, ?shot= modes
```

## Screenshots

Real renders of the game itself, in `screenshots/` — menu, mid-race
(Lap 2, on the finish straight) and the results screen. The first file
by name is the cover.

## Entry

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with `vendor/makefun-game.ts`. Check it with
`node cli/makefun.mjs check --repo .`.

MIT licensed. Original game — no commercial names, art or music.
