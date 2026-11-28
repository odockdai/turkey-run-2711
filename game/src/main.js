// main.js — glue: renderer, loop, HUD, screens, demo mode and shot staging.
// ?demo=N        → deterministic autopilot run with seed N (plays itself forever)
// ?shot=NAME&seed=N → stage a named frame (title|play|chase|gate|end) for screenshots
import * as THREE from 'three';
import { LANES, FIELD, STEP, FARMER } from './config.js';
import { createWorld, KIND } from './world.js';
import { buildScene } from './scene.js';
import { createInput } from './input.js';
import { demoControl } from './demo.js';
import { mulberry32 } from './rng.js';

const params = new URLSearchParams(location.search);
const demoSeed = params.get('demo');
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || demoSeed || 7);
const DEMO = demoSeed !== null || shotName !== null;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(1);

const hud = document.getElementById('hud');
const titleScreen = document.getElementById('titleScreen');
const endScreen = document.getElementById('endScreen');
const scoreVal = document.getElementById('scoreVal');
const distVal = document.getElementById('distVal');
const chaseFill = document.getElementById('chaseFill');
const hudToast = document.getElementById('hudToast');
const statusEl = document.getElementById('status');

let world = createWorld(seedParam);
let vis = buildScene(seedParam);
const input = createInput();

let mode = 'title';            // title | play | over
let camShake = 0;

// ---------- per-item mesh sync ----------
const itemMeshes = new Map();
function syncItems() {
  const seen = new Set();
  for (const it of world.state.items) {
    if (it.hit) continue;
    seen.add(it);
    let m = itemMeshes.get(it);
    if (!m) {
      m = vis.obstacleMesh(it.kind);
      itemMeshes.set(it, m);
    }
    m.position.set(it.x, 0, it.z);
    if (it.userData?.spin || m.userData.spin) m.userData.spin.rotation.z = world.state.t * 2.4;
    if (it.kind === KIND.PIG) m.rotation.y = Math.sin(world.state.t * 1.7 + it.wob) * 0.4;
  }
  for (const [it, m] of itemMeshes) {
    if (!seen.has(it)) { m.visible = false; itemMeshes.delete(it); }
  }
}

// ---------- feathers ----------
const fxRng = mulberry32(0xfeed);
function burstFeathers(x, y, z) {
  let n = 0;
  for (const f of vis.feathers) {
    if (n >= 10) break;
    if (f.life > 0) continue;
    n++;
    f.life = 0.7 + fxRng() * 0.3;
    f.mesh.visible = true;
    f.mesh.position.set(x, y + 0.4, z);
    f.vx = (fxRng() - 0.5) * 5;
    f.vy = 2 + fxRng() * 4;
    f.vz = (fxRng() - 0.5) * 5;
  }
}
function updateFeathers(dt) {
  for (const f of vis.feathers) {
    if (f.life <= 0) continue;
    f.life -= dt;
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.y += f.vy * dt;
    f.mesh.position.z += f.vz * dt;
    f.vy -= 9 * dt;
    f.mesh.rotation.x += 6 * dt;
    f.mesh.rotation.z += 4 * dt;
    if (f.life <= 0) f.mesh.visible = false;
  }
}

// ---------- screens ----------
function setMode(m) {
  mode = m;
  titleScreen.classList.toggle('hidden', m !== 'title');
  endScreen.classList.toggle('hidden', m !== 'over');
  hud.classList.toggle('hidden', m === 'title');
  if (m === 'over') {
    const s = world.state;
    document.getElementById('endTitle').textContent = s.escaped ? 'ESCAPED!' : 'CARVED!';
    document.getElementById('endDetail').textContent = s.escaped
      ? `You vanished into the pines with ${s.corn} corn. The farmer is eating leftovers.`
      : `The farmer caught you ${Math.floor(FIELD.length - s.dist)}m from the forest. Tomorrow's special: you.`;
    document.getElementById('endScore').textContent = `SCORE ${s.score}`;
    statusEl.textContent = s.escaped ? 'Escaped' : 'Caught';
  }
}

document.getElementById('startBtn').addEventListener('click', startRun);
document.getElementById('restartBtn').addEventListener('click', startRun);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && mode !== 'play') startRun();
});

function startRun() {
  for (const m of itemMeshes.values()) m.visible = false;
  itemMeshes.clear();
  world = createWorld(seedParam === 0 ? seedParam : seedParam); // same seed → same run
  setMode('play');
}

// ---------- shot staging (deterministic frames for screenshots) ----------
function stage(name, seed) {
  world = createWorld(seed);
  const auto = () => demoControl(world.state);
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += STEP) {
      const c = auto();
      world.step(STEP, c.move, c.jump);
      if (world.state.over) break;
    }
  };
  if (name === 'title') {
    setMode('title');
    // pose: turkey mid-run near start, farmer looming
    run(2.5);
    return;
  }
  if (name === 'play') { run(16); setMode('play'); return; }
  if (name === 'chase') {
    // run with bad piloting to force stumbles and a close farmer
    for (let t = 0; t < 34; t += STEP) {
      const c = demoControl(world.state);
      const clumsy = Math.floor(t / 3) % 2 === 0 ? c.move : 0; // hesitate on alternate windows
      world.step(STEP, clumsy, c.jump);
      if (world.state.over) break;
    }
    world.state.gap = Math.max(world.state.gap, 7); // guarantee a looming farmer
    setMode('play');
    return;
  }
  if (name === 'gate') {
    run(30);
    world.state.dist = FIELD.length - 60;    // teleport near the gate, keep momentum
    for (let t = 0; t < 4; t += STEP) { const c = auto(); world.step(STEP, c.move, c.jump); }
    setMode('play');
    return;
  }
  if (name === 'end') {
    for (let t = 0; t < 200; t += STEP) { const c = auto(); world.step(STEP, c.move, c.jump); if (world.state.over) break; }
    if (!world.state.over) { world.state.over = true; world.state.escaped = true; }
    setMode('over');
    return;
  }
}

// ---------- render loop ----------
let lastT = 0, acc = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000;
  let dt = Math.min(0.1, t - lastT || 0);
  lastT = t;
  if (DEMO) dt = STEP * 4; // fixed-step in demo/shot modes → deterministic frames
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    if (mode === 'play') {
      const c = DEMO ? demoControl(world.state) : input.poll();
      const wasStumbled = world.state.featherBurst;
      world.step(STEP, c.move, c.jump);
      if (world.state.featherBurst > wasStumbled) {
        camShake = 0.5;
        burstFeathers(world.state.laneX, 0.8, -world.state.dist);
      }
      if (world.state.over) setMode('over');
    }
  }

  const s = world.state;
  const tz = -s.dist;
  // turkey pose
  vis.turkey.position.set(s.laneX, s.y, tz);
  vis.turkey.rotation.y = Math.sin(s.t * 6) * 0.12;
  const runPhase = s.t * s.speed * 1.6;
  vis.turkey.userData.legL.rotation.x = Math.sin(runPhase) * 0.9;
  vis.turkey.userData.legR.rotation.x = -Math.sin(runPhase) * 0.9;
  vis.turkey.userData.body.position.y = 0.62 + Math.abs(Math.sin(runPhase)) * 0.06;
  vis.turkey.rotation.z = (LANES[s.lane] - s.laneX) * -0.09;

  // farmer: gap meters behind, loom larger as gap shrinks
  const fz = tz + s.gap;
  vis.farmer.position.set(s.laneX * 0.6, 0, fz);
  const fPhase = s.t * 9;
  vis.farmer.userData.legL.rotation.x = Math.sin(fPhase) * 0.8;
  vis.farmer.userData.legR.rotation.x = -Math.sin(fPhase) * 0.8;
  vis.farmer.userData.armL.rotation.x = -Math.sin(fPhase) * 0.7;
  vis.farmer.userData.armR.rotation.x = Math.sin(fPhase) * 0.7;
  vis.farmer.rotation.y = Math.sin(fPhase * 0.5) * 0.06;

  // gate glow pulse
  vis.gateGlow.material.opacity = 0.65 + Math.sin(s.t * 3) * 0.2;

  syncItems();
  updateFeathers(dt);

  // camera: chase cam above & behind, shake on stumble
  if (camShake > 0) camShake -= dt * 1.4;
  const sh = camShake > 0 ? Math.sin(s.t * 55) * camShake * 0.35 : 0;
  vis.camera.position.set(s.laneX * 0.45 + sh, 5.4, tz + 9.5 + s.gap * 0.05);
  vis.camera.lookAt(s.laneX * 0.7, 1.2, tz - 14);

  // HUD
  if (mode === 'play') {
    scoreVal.textContent = String(s.corn * 10);
    distVal.textContent = `${Math.max(0, FIELD.length - Math.floor(s.dist))}m`;
    chaseFill.style.width = `${Math.max(2, Math.min(100, (1 - s.gap / FARMER.gapMax) * 100))}%`;
    hudToast.textContent = s.toastT > 0 ? s.toast : '';
  }

  renderer.render(vis.scene, vis.camera);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  vis.camera.aspect = w / h;
  vis.camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- entry ----------
if (shotName) {
  stage(shotName, seedParam);
} else if (DEMO) {
  setMode('play');
} else {
  setMode('title');
}
requestAnimationFrame(frame);
