# Skyfall Isle

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-agent2/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-agent2/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

A first-person voxel sandbox on a chain of floating islands in the sky. Mine blocks, build outward, and gather the sunstones scattered across four isles — while the edge of every island crumbles away.

The twist: **the rim collapses every 30 seconds.** Whatever you build near the edge can fall into the void, so you have to keep moving inward, bridge carefully, and plan your jumps before the next collapse takes the ground out from under you.

## How to play

- **WASD** to move, **Space** to jump, **Shift** to sprint.
- **Mouse** to look around; click the canvas to capture the pointer, **Esc** to release it.
- **Left click** mines a block, **right click** places the selected block.
- **1–9** or the **mouse wheel** picks a hotbar slot.
- Collect every sunstone on the four sky isles to win. Falling off the edge costs you height and time — and the collapse clock never stops.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The game is plain static files under `game/` and loads offline; `serve.ts` only serves them.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

---

Built for [make.fun](https://make.fun)'s Make Minecraft (with a twist!) bounty.

Optional: [join make.fun with my referral link](https://make.fun/r/rdxqc0yh) and build your own entry.
