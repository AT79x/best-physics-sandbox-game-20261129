# ROKET GRAVITASI — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AT79x/best-physics-sandbox-game-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AT79x/best-physics-sandbox-game-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A dark-lab physics sandbox: build a launch yard from crates, planks,
balloons, bombs and landing pads, then light the rocket and beat gravity.
Reach 300 m to win. Land soft on a pad to refuel. A hard crash costs a
rocket — you have 3.

- Own small 2D rigid-body engine: gravity, thrust, SAT collisions,
  balloon lift, bomb blasts, sleep for stable towers.
- Gravity slider (0.25x–2x), wind, time scale, slow-mo, pause, reset.
- Live telemetry: altitude, vertical velocity, best, fuel, bodies,
  contacts, solver ms, kinetic energy.
- All art drawn in canvas code, all sounds synthesised in WebAudio.
  No libraries, no network.

## Play

```sh
node serve.ts   # http://localhost:8080
```

SPACE (hold) thrust · A / D tilt · mouse builds · 1–7 tools · V plank
orientation · P pause · S slow-mo · R reset · M sound.

---

Built with [make.fun](https://make.fun) — referral code `t4a9a15t`.
