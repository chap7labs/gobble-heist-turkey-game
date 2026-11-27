# gobble-heist-turkey-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/chap7labs/gobble-heist-turkey-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/chap7labs/gobble-heist-turkey-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Gobble Heist: Hearth & Harvest** is an original, zero-dependency 3D WebGL2 turkey escape game with Canvas 2D crisp peripheral HUD and procedural Web Audio synthesis. Play as a sculpted feathered turkey escaping Thanksgiving dinner across 4 escalating zones while outrunning a cleaver-wielding Farmer and sniffing Farm Hound, dodging roaring 450°F brick roasting ovens and sweeping carving knives.

## Zones

1. **Barn** — Sunlit autumn barnyard with timber rafters, jump ramps, haystacks, and hiding barrels.
2. **Orchard** — Golden-hour dusk maple orchard with elevated Wing-Glide corn rings, patrolling lantern cones, burning braziers, and stalking Farm Hound.
3. **450°F Hearth Kitchen** — Farmhouse kitchen with terracotta-and-cream tiles, roaring red-brick roasting ovens, sweeping steel carving knives, gravy spills, and the open Escape back door.
4. **Pine Creek Sanctuary** — Sunlit pine-emerald river and arched cedar sanctuary footbridge.

## Controls

- `WASD` / `Arrow Keys` — Run & steer lanes
- `Space` — Jump (hold in mid-air for Wing-Glide)
- `Shift` — Feather Dash burst
- `E` — Hide in barrel or haystack
- `F` — Deploy Cranberry Smoke / Corn Decoy
- `P` / `Esc` — Pause
- `M` — Mute / unmute audio

## Architecture

- **WebGL2 3D Engine (`game/shaders/`, `game/src/`)** — 8 custom GLSL ES 3.00 `.vert`/`.frag` shaders and 13 modular ES source files (`config.js`, `math3d.js`, `meshes.js`, `worldGen.js`, `physics.js`, `ai.js`, `hazards.js`, `webglRenderer.js`, `hud.js`, `audio.js`, `input.js`, `shots.js`, `main.js`) with zero external network requests.
- **Dossier Packager (`main.ts`)** — Node 22 standard-library packager copying `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`) and emitting deterministic `dossier.json` via `vendor/makefun-game.ts`.

## Run it

```sh
node serve.ts
# Open http://localhost:8080 in desktop Chrome
# Build dossier locally:
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
