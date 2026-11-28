// demo.js — deterministic autopilot for ?demo=N and shot staging.
// Greedy lane choice: score each lane by (nearest blocking obstacle time, corn ahead),
// pick the best safe lane, jump fences when committed to a lane blocked only by a fence.
import { LANES, FIELD, TURKEY } from './config.js';
import { KIND } from './world.js';

const LOOKAHEAD = 34;   // meters

function nearestBlock(state, lane, kindFilter) {
  const tz = -state.dist;
  let best = Infinity, fence = Infinity;
  for (const it of state.items) {
    if (it.hit || it.kind === KIND.CORN) continue;
    const d = tz - it.z; // meters ahead (positive when ahead)
    if (d < -1 || d > LOOKAHEAD) continue;
    if (it.lane !== lane) continue;
    if (it.kind === KIND.FENCE) { if (d < fence) fence = d; continue; }
    if (d < best) best = d;
  }
  return { block: best, fence };
}

function cornInLane(state, lane) {
  const tz = -state.dist;
  for (const it of state.items) {
    if (it.hit || it.kind !== KIND.CORN) continue;
    const d = tz - it.z;
    if (d > 2 && d < LOOKAHEAD && it.lane === lane) return d;
  }
  return Infinity;
}

export function demoControl(state) {
  const tz = -state.dist;
  const cur = state.lane;
  let jump = false;

  // score lanes: time-to-hit in seconds (inf = free), small corn bias
  const scores = [];
  for (let l = 0; l < 3; l++) {
    const { block } = nearestBlock(state, l);
    const tHit = block === Infinity ? Infinity : block / state.speed;
    let s = tHit === Infinity ? 100 : tHit * 10;
    const cd = cornInLane(state, l);
    if (cd !== Infinity) s += Math.min(6, 40 / cd);
    s -= Math.abs(l - cur) * 1.2; // lane-change friction
    scores.push(s);
  }
  let target = cur;
  for (let l = 0; l < 3; l++) if (scores[l] > scores[target] + 0.5) target = l;

  // jump: committed lane has a fence arriving soon and nothing else before it
  const { block, fence } = nearestBlock(state, cur);
  const dFence = fence === Infinity ? Infinity : fence;
  if (dFence !== Infinity && dFence < Math.max(6, state.speed * 0.55) && (block === Infinity || block > dFence + 4)) {
    if (state.y === 0) jump = true;
  }

  const move = target > cur ? 1 : target < cur ? -1 : 0;
  return { move, jump };
}
