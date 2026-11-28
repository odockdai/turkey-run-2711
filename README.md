# Turkey Run — a Thanksgiving-eve escape game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/odockdai/turkey-run-2711/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/odockdai/turkey-run-2711/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

An entry for make.fun's ["Make the best turkey escape game"](https://make.fun/bounty/turkey-run-game-01) bounty ($250 in USDC). A 3D three.js lane-runner: a turkey flees a pursuing farmer across a farmyard — dodging fences, hay bales, tractors and stray pigs, grabbing corn — to reach the forest gate 800m ahead. Title screen, HUD, stumble effects, win/lose endings, restart; `?demo=N` runs a deterministic seeded autopilot, `?shot=NAME&seed=N` stages fixed frames for screenshots. Plays offline in a desktop browser from `game/`.

Run: `node serve.ts` → http://localhost:8080 · `MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in.
