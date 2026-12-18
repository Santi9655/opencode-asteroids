# AGENTS.md

Instructions for OpenCode sessions working in this repo.

## What this is

Asteroids arcade clone: plain HTML5 Canvas + vanilla ES6 JavaScript. **No build step, no bundler, no dependencies, no tests, no CI, no package.json.** The whole game is one file (~420 lines).

## Running

- Open `index.html` directly in a browser, or serve the root: `npx serve .` → http://localhost:3000.

There is no lint, typecheck, or test command to run. Verify changes by loading the game in a browser.

## Architecture

- `index.html` — static shell; hardcoded `<canvas>` at **800×600**, which must match the `W`/`H` constants at the top of `game.js`. Change both or the game breaks silently.
- `game.js` — all logic: `Bullet`, `Asteroid`, `Ship`, `Particle` classes, plain functions for game state, and a single `requestAnimationFrame` loop (`loop(ts)`) using delta-time `dt` (seconds).
- `favicon.svg`, `README.md`.

Key conventions in `game.js`:

- **All positions are toroidal**: every moving entity must update position through `wrap(v, max)` or it leaves the field. Reuse `wrap`, `dist`, `rand`, `randInt` helpers — don't inline math.
- **Asteroid sizes are 1–3**, indexed into the parallel arrays at the top: `RADII`/`SPEEDS`/`POINTS` (index 0 unused). Points run small→large as 100/50/20 — smallest is worth most, opposite of what size suggests.
- **Splitting**: `Asteroid.split()` returns two children of `size - 1`; empty array at size 1. Collision code collects via `newAsteroids.push(...a.split())`.
- **Levels**: when `asteroids` empties, `nextLevel()` increments `level` and spawns `3 + level` asteroids. Asteroid count and difficulty scale only through here.
- **Input**: `keys` is held-state, `justPressed`/`pressed(code)` is consume-once — use `pressed()` for one-shot actions (shoot) and `keys` for continuous (rotate/thrust), or movement gets spammed.

## Gotchas

- Comments and UI copy are in **Spanish** (e.g. canvas overlay text, HUD labels like "NIVEL"). Keep new comments, HUD strings, and README updates in Spanish to match the project.
- The power-up system is now **multi-type** (`PowerUp` class + `POWERUP_KINDS` = `SPEED`/`TRIPLE`/`SHIELD`, each with its own `*_TIME` constants): one buff active on field at a time — kind chosen at random by `spawnPowerUp`. The spawn is **event-driven, not timed**: destroying an asteroid (bullet collision in `update()`) drops one at the asteroid's position if none is active. The shield is a drop-in pickup (no key): `ship.shieldActive` grants a 3 s bubble (in `Ship.draw`) that neutralizes asteroids on contact in the ship-vs-asteroid collision. Adding more power-up types is a deliberate change — extend `POWERUP_KINDS` and the branches in `PowerUp.draw`, the pickup handler and `drawHUD`, don't accumulate ad-hoc arrays.
- Skins may carry two optional fields: `size` (visual scale **and** collision radius — `ship.radius` is recomputed from the active skin every frame, so switching skins mid-flight counts) and `scoreMult` (multiplies asteroid points, stacks with the Estrella Fugaz ×3). Skins without them behave as size 1 / mult 1 (e.g. TITAN is ×2/×2). Keep size-dependent values derived via `skinSize()` (radius, bullet `NOSE`, shield bubble, life-icon spacing), never hardcoded.
