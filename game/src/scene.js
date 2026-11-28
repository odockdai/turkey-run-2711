// scene.js — all three.js visuals: farmyard track, turkey, farmer, obstacles,
// corn, forest gate, sky. Builds meshes once and recycles them by world state.
import * as THREE from 'three';
import { LANES, FIELD, TURKEY } from './config.js';
import { KIND } from './world.js';
import { mulberry32 } from './rng.js';

const COL = {
  sky: 0x8ec8e8, duskTop: 0x3f6fa8, ground: 0x6d8a3e, dirt: 0x8a6b42,
  barn: 0xa33327, barnRoof: 0x5c4a3a, fence: 0x9a7a4e, hay: 0xd9b23c,
  tractor: 0xb8412e, pig: 0xe8a0a8, corn: 0xf2c230, cornLeaf: 0x4d7a2a,
  turkeyBody: 0x6b4a2e, turkeyHead: 0x3d6ea5, wattle: 0xd23b22,
  feather1: 0x8a5a2a, feather2: 0xd98a2b, feather3: 0x8a2f1d,
  farmerShirt: 0x3a5a8a, farmerSkin: 0xd9a06b, farmerHat: 0xc9a24e,
  tree: 0x2d5a26, trunk: 0x5a4028, gate: 0xd69e2e,
};

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(r1, r2, h, color, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function sph(r, color, x = 0, y = 0, z = 0, w = 12, h = 9) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function buildTurkey() {
  const g = new THREE.Group();
  const body = sph(0.5, COL.turkeyBody, 0, 0.62, 0, 14, 10);
  body.scale.set(1, 0.95, 1.15);
  g.add(body);
  // fan tail — the signature silhouette
  const fanCols = [COL.feather1, COL.feather2, COL.feather3, COL.feather2, COL.feather1];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.85, 6), new THREE.MeshLambertMaterial({ color: fanCols[i] }));
    const a = (i - 2) * 0.5;
    f.position.set(Math.sin(a) * 0.45, 0.62 + Math.cos(a) * 0.3, 0.62);
    f.rotation.x = -0.5;
    f.rotation.z = -a * 0.9;
    f.castShadow = true;
    g.add(f);
  }
  // neck + head
  const neck = cyl(0.1, 0.14, 0.5, COL.turkeyBody, 0, 1.05, -0.35);
  neck.rotation.x = 0.5;
  g.add(neck);
  g.add(sph(0.19, COL.turkeyHead, 0, 1.32, -0.52));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), new THREE.MeshLambertMaterial({ color: 0xe8a12b }));
  beak.position.set(0, 1.3, -0.72);
  beak.rotation.x = -Math.PI / 2;
  g.add(beak);
  const wattle = sph(0.06, COL.wattle, 0, 1.18, -0.55);
  wattle.scale.set(0.6, 1.6, 0.6);
  g.add(wattle);
  // legs
  const legL = cyl(0.035, 0.035, 0.4, 0xd98a2b, -0.16, 0.2, 0);
  const legR = cyl(0.035, 0.035, 0.4, 0xd98a2b, 0.16, 0.2, 0);
  g.add(legL, legR);
  g.userData.legL = legL; g.userData.legR = legR;
  g.userData.body = body;
  return g;
}

export function buildFarmer() {
  const g = new THREE.Group();
  g.add(box(0.9, 1.0, 0.5, COL.farmerShirt, 0, 1.35, 0));           // torso
  g.add(sph(0.28, COL.farmerSkin, 0, 2.15, 0));                     // head
  const hat = cyl(0.42, 0.42, 0.08, COL.farmerHat, 0, 2.38, 0);
  g.add(hat, cyl(0.24, 0.26, 0.2, COL.farmerHat, 0, 2.5, 0));       // brim + crown
  const legL = box(0.3, 0.9, 0.34, 0x4a3828, -0.22, 0.45, 0);
  const legR = box(0.3, 0.9, 0.34, 0x4a3828, 0.22, 0.45, 0);
  g.add(legL, legR);
  const armL = box(0.22, 0.8, 0.24, COL.farmerShirt, -0.6, 1.4, 0);
  const armR = box(0.22, 0.8, 0.24, COL.farmerShirt, 0.6, 1.4, 0);
  armL.rotation.z = 0.4; armR.rotation.z = -0.4;
  g.add(armL, armR);
  // carving knife in right hand
  const knife = box(0.06, 0.5, 0.12, 0xd8d8e0, 0.85, 1.75, -0.15);
  knife.rotation.x = -0.6;
  g.add(knife);
  g.userData = { armL, armR, legL, legR };
  return g;
}

function buildObstacle(kind) {
  const g = new THREE.Group();
  if (kind === KIND.FENCE) {
    g.add(box(0.12, 0.9, 0.12, COL.fence, -1.3, 0.45, 0));
    g.add(box(0.12, 0.9, 0.12, COL.fence, 1.3, 0.45, 0));
    g.add(box(2.9, 0.12, 0.08, COL.fence, 0, 0.62, 0));
    g.add(box(2.9, 0.12, 0.08, COL.fence, 0, 0.28, 0));
  } else if (kind === KIND.HAY) {
    const bale = cyl(0.8, 0.8, 1.6, COL.hay, 0, 0.8, 0, 14);
    bale.rotation.z = Math.PI / 2;
    g.add(bale);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.05, 6, 16), new THREE.MeshLambertMaterial({ color: 0xa8842c }));
    band.position.set(0, 0.8, 0); band.rotation.y = Math.PI / 2;
    g.add(band);
  } else if (kind === KIND.TRACTOR) {
    g.add(box(1.9, 1.1, 2.4, COL.tractor, 0, 0.95, 0));
    g.add(box(1.2, 0.8, 1.0, 0x8a8a8a, 0, 1.9, -0.4));
    for (const [x, z, r] of [[-0.9, 0.9, 0.55], [0.9, 0.9, 0.55], [-0.9, -0.8, 0.7], [0.9, -0.8, 0.7]]) {
      const w = cyl(r, r, 0.3, 0x2a2a2a, x, r, z);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
  } else if (kind === KIND.PIG) {
    const b = sph(0.5, COL.pig, 0, 0.5, 0); b.scale.set(1, 0.85, 1.35); g.add(b);
    g.add(sph(0.28, COL.pig, 0, 0.62, -0.62));
    g.add(box(0.16, 0.12, 0.1, 0xc77f88, 0, 0.58, -0.88));
  } else if (kind === KIND.CORN) {
    const cob = cyl(0.16, 0.22, 0.7, COL.corn, 0, 0.9, 0, 8);
    cob.rotation.z = 0.35;
    g.add(cob);
    g.add(box(0.08, 0.5, 0.3, COL.cornLeaf, 0, 0.4, 0));
    // sparkle ring so corn reads at small sizes
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe98a }));
    ring.position.y = 0.9; ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.userData.spin = ring;
  }
  return g;
}

export function buildScene(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.sky);
  scene.fog = new THREE.Fog(0xa8c8d8, 60, 190);

  scene.add(new THREE.AmbientLight(0xfff2dd, 0.75));
  const sun = new THREE.DirectionalLight(0xffe0b0, 1.6);
  sun.position.set(-18, 30, 14);
  sun.castShadow = true;
  sun.shadow.camera.left = -25; sun.shadow.camera.right = 25;
  sun.shadow.camera.top = 25; sun.shadow.camera.bottom = -60;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // sky dome gradient: big sphere with vertex-ish gradient via two layered colors — cheap: backdrop plane
  const dusk = new THREE.Mesh(new THREE.PlaneGeometry(700, 220),
    new THREE.MeshBasicMaterial({ color: 0xf2b268 }));
  dusk.position.set(0, 60, -320);
  scene.add(dusk);
  const sunDisc = sph(16, 0xffd98a, -80, 52, -310, 16, 12);
  sunDisc.castShadow = false;
  scene.add(sunDisc);

  // ground: long dirt track + grass
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, FIELD.length + 400),
    new THREE.MeshLambertMaterial({ color: COL.ground }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -FIELD.length / 2);
  ground.receiveShadow = true;
  scene.add(ground);
  const track = new THREE.Mesh(new THREE.PlaneGeometry(11, FIELD.length + 400),
    new THREE.MeshLambertMaterial({ color: COL.dirt }));
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, -FIELD.length / 2);
  track.receiveShadow = true;
  scene.add(track);
  // lane stripes (worn dirt dashes)
  for (const x of [-1.6, 1.6]) {
    for (let z = 0; z > -FIELD.length - 60; z -= 8) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 3),
        new THREE.MeshLambertMaterial({ color: 0x77572f }));
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.01, z);
      scene.add(dash);
    }
  }

  // barn at the start (behind camera at race start, visible in title shot)
  const barn = new THREE.Group();
  barn.add(box(10, 6, 8, COL.barn, 0, 3, 0));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 5.6, 10.4, 4, 1),
    new THREE.MeshLambertMaterial({ color: COL.barnRoof }));
  roof.rotation.y = Math.PI / 4; roof.position.y = 7; roof.scale.z = 0.72;
  barn.add(roof);
  barn.add(box(2.6, 3.2, 0.2, 0x4a2a1a, 0, 1.6, 4.05));
  barn.add(box(0.14, 3.0, 0.22, 0xf0e0c0, -0.7, 1.6, 4.1));
  barn.add(box(0.14, 3.0, 0.22, 0xf0e0c0, 0.7, 1.6, 4.1));
  barn.position.set(-14, 0, 6);
  scene.add(barn);

  // cornfield rows on the left, fence lines on both sides, trees right
  for (let z = -6; z > -FIELD.length - 60; z -= 6) {
    for (let x = -8.5; x > -16; x -= 2.4) {
      const h = 1.1 + rng() * 0.5;
      const stalk = box(0.14, h, 0.14, COL.cornLeaf, x + (rng() - 0.5), h / 2, z + (rng() - 0.5) * 3);
      stalk.castShadow = false;
      scene.add(stalk);
    }
    if (z % 18 === 0) {
      const post = box(0.16, 1.1, 0.16, COL.fence, 7.6, 0.55, z);
      scene.add(post);
    }
    if (z % 6 === 0) {
      const rail = box(0.08, 0.12, 6.1, COL.fence, 7.6, 0.8, z - 3);
      scene.add(rail);
    }
  }
  // trees scattered on the right and far left edge
  const trees = new THREE.Group();
  for (let i = 0; i < 60; i++) {
    const z = -10 - rng() * (FIELD.length + 60);
    const x = 10 + rng() * 30;
    const s = 0.8 + rng() * 1.4;
    const t = new THREE.Group();
    t.add(cyl(0.2 * s, 0.3 * s, 1.6 * s, COL.trunk, 0, 0.8 * s, 0));
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5 * s, 3.2 * s, 8),
      new THREE.MeshLambertMaterial({ color: COL.tree }));
    c.position.y = 2.8 * s; c.castShadow = true;
    t.add(c);
    t.position.set(x, 0, z);
    trees.add(t);
  }
  scene.add(trees);

  // forest wall + glowing gate at the finish
  const gateZ = FIELD.gateZ;
  const wall = new THREE.Group();
  for (let i = -14; i <= 14; i++) {
    if (Math.abs(i) < 3) continue;
    const s = 1.6 + rng() * 1.2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.8 * s, 5 * s, 7),
      new THREE.MeshLambertMaterial({ color: 0x1f4420 }));
    c.position.set(i * 2.1, 2.5 * s, gateZ - 4 - rng() * 4);
    wall.add(c);
  }
  scene.add(wall);
  const gate = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 7),
    new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.85 }));
  glow.position.set(0, 3, gateZ - 5.5);
  gate.add(glow);
  gate.add(cyl(0.35, 0.35, 6, COL.trunk, -3.2, 3, gateZ - 4));
  gate.add(cyl(0.35, 0.35, 6, COL.trunk, 3.2, 3, gateZ - 4));
  const beam = box(7.2, 0.7, 0.7, COL.trunk, 0, 6, gateZ - 4);
  gate.add(beam);
  scene.add(gate);

  // pooled obstacle meshes
  const pools = {};
  for (const k of Object.values(KIND)) pools[k] = [];
  function obstacleMesh(kind) {
    const pool = pools[kind];
    for (const m of pool) if (!m.visible) { m.visible = true; return m; }
    const m = buildObstacle(kind);
    scene.add(m);
    pool.push(m);
    return m;
  }

  const turkey = buildTurkey();
  scene.add(turkey);
  const farmer = buildFarmer();
  scene.add(farmer);

  // feathers burst particles (simple sprites)
  const feathers = [];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.26),
      new THREE.MeshBasicMaterial({ color: [0xd98a2b, 0x8a5a2a, 0xf0e0c0][i % 3], side: THREE.DoubleSide }));
    f.visible = false;
    scene.add(f);
    feathers.push({ mesh: f, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 400);

  return { scene, camera, turkey, farmer, obstacleMesh, feathers, gateGlow: glow };
}
