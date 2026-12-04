# Starlight Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/shenxianlaodie/starlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/shenxianlaodie/starlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original top-down 2D space exploration game, built for the make.fun
"Make the best space exploration game" bounty.

## The game

You fly a survey ship across a 3200×2400 star map. Six planets and three anomalies
are worth reaching; fly close, hold a scan, and log the discovery for credits. Fuel
is the whole game: every burn costs it, the station refuels you, and drifting fuel
pods buy a second wind. Asteroid belts can breach your hull, and an empty tank
strands you in the dark. Chart all nine targets to complete the survey.

- **Thrust** — WASD / arrow keys (real drift physics, visible flame and trail)
- **Scan** — E or Space, hold the channel on a target in range
- **Navigate** — click a planet to set a guidance target with distance and fuel estimate
- **Pause** — P

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in desktop Chrome with no network request.
Sound effects are synthesized with the Web Audio API; there are no audio files.

## Layout

- `game/src/config.js` — tuning numbers, planets, palette
- `game/src/random.js` — seeded random source
- `game/src/input.js` — keyboard and mouse input
- `game/src/world.js` — ship physics, scanning, discoveries, hazards
- `game/src/render.js` — canvas painting, HUD, minimap, screens
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — staged screenshot scenes (real gameplay, scripted autopilot)
- `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program (copies `game/` and `screenshots/`, writes `dossier.json`)
