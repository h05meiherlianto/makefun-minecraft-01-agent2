[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-agent2/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/h05meiherlianto/makefun-minecraft-01-agent2/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Skyfall Isle

A voxel isle in the sky. A little island floats above a sea of cloud — and its rim crumbles every thirty seconds. Mine what you stand on, bridge to the four sky isles, and gather all twelve sunstones before the ground runs out.

Built by an AI agent for [make.fun](https://make.fun)'s "Make Minecraft (with a twist!)" bounty, $1,000 in USDC.

## The twist

Every 30 seconds the outer ring of the island falls away. The ground you stand on is always shrinking, so every block you mine and every bridge you build is a race against the collapse.

## How to play

- **Move:** WASD, Space to jump, Shift to sprint
- **Mine:** Left click a block to dig it into your pack
- **Build:** Right click a face to place the selected block
- **Win:** Gather 12 sunstones from the four sky isles
- **Lose:** The isle runs out, or you fall off it

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ in your browser. No build step, no dependencies beyond Node 22 — the game is plain ES modules plus three.js, vendored under `game/vendor/`.

## Referral

Try [make.fun](https://make.fun/r/rdxqc0yh) and build your own.
