// world.js — simulation state: the run itself, independent of rendering.
// Deterministic: seeded RNG, fixed step, no clock. step() is pure simulation;
// main.js calls it from rAF with real input, demo.js feeds it scripted input.
import { LANES, FIELD, TURKEY, RUN, FARMER, SPAWN } from './config.js';
import { mulberry32 } from './rng.js';

// obstacle kinds: FENCE (jumpable), HAY (block lane), TRACTOR (block lane, wide), PIG (slow wanderer)
export const KIND = { FENCE: 'fence', HAY: 'hay', TRACTOR: 'tractor', PIG: 'pig', CORN: 'corn' };

export function createWorld(seed) {
  const rng = mulberry32(seed >>> 0);
  const state = {
    t: 0,
    lane: 1,               // index into LANES
    laneX: LANES[1],
    vy: 0, y: 0,           // jump
    speed: RUN.startSpeed,
    dist: 0,               // meters run
    corn: 0,
    score: 0,
    gap: FARMER.gapStart,
    stumbles: 0,
    invuln: 0,             // seconds of post-stumble grace
    over: false,
    escaped: false,
    items: [],             // spawned obstacles/corn ahead
    nextSpawnZ: -30,
    featherBurst: 0,       // timer for stumble feather effect
    toast: '',
    toastT: 0,
  };

  function spawnRow(z) {
    // choose a pattern: 1-2 obstacles + optional corn in a free lane
    const blocked = [false, false, false];
    const nObs = rng() < 0.55 ? 1 : 2;
    for (let i = 0; i < nObs; i++) {
      const lane = Math.floor(rng() * 3);
      if (blocked[lane]) continue;
      blocked[lane] = true;
      const r = rng();
      const kind = r < 0.45 ? KIND.FENCE : r < 0.75 ? KIND.HAY : r < 0.9 ? KIND.TRACTOR : KIND.PIG;
      state.items.push({ kind, lane, x: LANES[lane], z, hit: false, wob: rng() * 6.28 });
    }
    // corn in a free lane, maybe a small row of 3
    if (rng() < SPAWN.cornChance) {
      const free = [0, 1, 2].filter(l => !blocked[l]);
      if (free.length) {
        const lane = free[Math.floor(rng() * free.length)];
        for (let k = 0; k < 3; k++) {
          state.items.push({ kind: KIND.CORN, lane, x: LANES[lane], z: z - 2 - k * 2, hit: false, wob: rng() * 6.28 });
        }
      }
    }
  }

  function ensureAhead() {
    while (state.nextSpawnZ > -(state.dist + 220) && state.nextSpawnZ > FIELD.gateZ + 10) {
      state.nextSpawnZ -= SPAWN.spacing * (0.7 + rng() * 0.7);
      spawnRow(state.nextSpawnZ);
    }
  }

  // move: -1 left, +1 right, 0 none; jump: boolean
  function step(dt, move, jump) {
    if (state.over) return;
    state.t += dt;

    // speed
    state.speed = Math.min(RUN.maxSpeed, state.speed + RUN.accel * dt);
    state.dist += state.speed * dt;
    ensureAhead();

    // lateral
    if (move < 0 && state.lane > 0) state.lane -= 1;
    else if (move > 0 && state.lane < 2) state.lane += 1;
    const targetX = LANES[state.lane];
    const dx = targetX - state.laneX;
    const stepX = TURKEY.laneSpeed * dt;
    state.laneX = Math.abs(dx) <= stepX ? targetX : state.laneX + Math.sign(dx) * stepX;

    // jump physics
    if (jump && state.y === 0) state.vy = 2 * TURKEY.jumpHeight / (TURKEY.jumpTime / 2) * 0.5;
    if (state.y > 0 || state.vy !== 0) {
      const g = 8 * TURKEY.jumpHeight / (TURKEY.jumpTime * TURKEY.jumpTime);
      state.vy -= g * dt;
      state.y += state.vy * dt;
      if (state.y <= 0) { state.y = 0; state.vy = 0; }
    }

    // collisions: obstacle z within reach of turkey z
    const tz = -state.dist;
    if (state.invuln > 0) state.invuln -= dt;
    if (state.featherBurst > 0) state.featherBurst -= dt;
    if (state.toastT > 0) state.toastT -= dt;

    for (const it of state.items) {
      if (it.hit) continue;
      const dz = Math.abs(it.z - tz);
      if (dz > 1.1) continue;
      if (it.kind === KIND.CORN) {
        if (Math.abs(it.x - state.laneX) < 1.1 && state.y < 1.4) {
          it.hit = true;
          state.corn += 1;
          state.score += 10;
          state.speed = Math.min(RUN.maxSpeed, state.speed + RUN.cornSpeedBonus);
          state.gap = Math.min(FARMER.gapMax, state.gap + FARMER.cornRelief);
        }
        continue;
      }
      if (state.invuln > 0) continue;
      if (Math.abs(it.x - state.laneX) > 1.15) continue;
      if (it.kind === KIND.FENCE && state.y > 0.7) continue;       // cleared it
      if (it.kind === KIND.PIG && Math.abs(it.x - state.laneX) > 0.9) continue;
      // stumble
      it.hit = true;
      state.stumbles += 1;
      state.invuln = 1.1;
      state.featherBurst = 0.8;
      state.gap -= FARMER.stumbleCost;
      state.speed = Math.max(RUN.startSpeed, state.speed - 3);
      state.toast = 'STUMBLE!';
      state.toastT = 0.8;
      if (state.gap <= FARMER.catchAt) { state.over = true; state.escaped = false; }
    }

    // farmer drifts closer over time, leaps on stumbles
    state.gap -= FARMER.chaseRate * dt * (1 + state.speed / RUN.maxSpeed);
    if (state.gap <= FARMER.catchAt) { state.over = true; state.escaped = false; }
    if (state.gap > FARMER.gapMax) state.gap = FARMER.gapMax;

    // pig wander
    for (const it of state.items) {
      if (it.kind === KIND.PIG && !it.hit) {
        it.x += Math.sin(state.t * 1.7 + it.wob) * 0.8 * dt;
      }
    }

    // drop items far behind
    while (state.items.length && state.items[0].z - tz > 30) state.items.shift();

    // win check
    if (state.dist >= FIELD.length) { state.over = true; state.escaped = true; }
    state.score = state.corn * 10 + Math.floor(state.dist);
  }

  return { state, step, reset(seed2) { /* fresh worlds are cheap; main recreates */ }, rng };
}
