import * as THREE from 'three';
import * as shapes from './shapes.js';
import { GRASS_R, mats } from './materials.js';
import { clamp, dirtAt, floors, cellKey, groundY, riverDist, seeded, wrapAngle } from './util.js';

const CHUNK = 32;
const VIEW = 4; // trozos visibles en cada dirección (~130 m)
const RESPAWN = 150; // segundos hasta que un recurso vuelve a salir

/** Tabla de recursos: qué da cada cosa, cuánto aguanta y a qué distancia mínima del río nace. */
export const KINDS = {
  pine: { make: shapes.pine, max: 420, solid: 0.8, hp: 70, name: 'Pino', give: { wood: 9 }, chip: 0x6b4a2c, bank: 24 },
  palm: { make: shapes.palm, max: 260, solid: 0.7, hp: 50, name: 'Palmera', give: { wood: 5, fiber: 8 }, chip: 0x7a6038, bank: 18 },
  rock: { make: shapes.rock, max: 260, solid: 1.5, hp: 110, name: 'Roca', give: { stone: 10 }, chip: 0x77746c, bank: 0 },
  log: { make: shapes.log, max: 120, slow: 2.4, hp: 40, name: 'Tronco', give: { wood: 7 }, chip: 0x6b4a2c, bank: 18 },
  bush: { make: shapes.bush, max: 260, touch: 1.6, give: { berry: 4, fiber: 2 }, chip: 0x8a1420, bank: 20 },
  egg: { make: shapes.egg, max: 60, touch: 2.2, give: { egg: 1 }, chip: 0xd8c79c, bank: 24 },
  fern: { make: shapes.fern, max: 1100, bank: 17, decor: true },
};

export function createWorld(scene) {
  const meshes = {};
  for (const [k, def] of Object.entries(KINDS)) {
    let shared;
    meshes[k] = def.make().map(([mat, geo]) => {
      const m = new THREE.InstancedMesh(geo, mats[mat], def.max);
      if (shared) m.instanceMatrix = shared; else { shared = m.instanceMatrix; shared.setUsage(THREE.DynamicDrawUsage); }
      m.frustumCulled = false; m.count = 0;
      m.castShadow = !def.decor; m.receiveShadow = true;
      if (!def.decor) m.layers.enable(1);
      scene.add(m);
      return m;
    });
  }

  /* ---------- Suelo que acompaña al jugador ---------- */
  const SEG = 90, CELL = 3;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SEG * CELL, SEG * CELL, SEG, SEG).rotateX(-Math.PI / 2), mats.ground);
  ground.geometry.deleteAttribute('uv');
  ground.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((SEG + 1) ** 2 * 3), 3));
  ground.frustumCulled = false; ground.receiveShadow = true; ground.layers.enable(1);
  scene.add(ground);
  const base = ground.geometry.attributes.position.array.slice(), W = SEG + 1, H = new Float32Array((W + 2) ** 2);
  let gx = NaN, gz = NaN;
  function moveGround(x, z) {
    const sx = Math.round(x / 12) * 12, sz = Math.round(z / 12) * 12;
    if (sx === gx && sz === gz) return;
    gx = sx; gz = sz;
    const { position: pos, color: col, normal: nor } = ground.geometry.attributes, half = (SEG * CELL) / 2;
    for (let j = 0; j < W + 2; j++) for (let i = 0; i < W + 2; i++) H[j * (W + 2) + i] = groundY(sx - half + (i - 1) * CELL, sz - half + (j - 1) * CELL);
    for (let i = 0; i < pos.count; i++) {
      const wx = base[i * 3] + sx, wz = base[i * 3 + 2] + sz, k = (((i / W) | 0) + 1) * (W + 2) + (i % W) + 1, y = H[k];
      pos.array[i * 3 + 1] = y;
      const nx = H[k - 1] - H[k + 1], nz = H[k - W - 2] - H[k + W + 2], l = Math.hypot(nx, 2 * CELL, nz);
      nor.array[i * 3] = nx / l; nor.array[i * 3 + 1] = (2 * CELL) / l; nor.array[i * 3 + 2] = nz / l;
      col.array[i * 3] = dirtAt(wx, wz);
      col.array[i * 3 + 1] = 0.86 + 0.2 * Math.sin(wx * 0.05 + 2 * Math.sin(wz * 0.031));
      col.array[i * 3 + 2] = clamp((-0.15 - y) / 0.7, 0, 1);
    }
    ground.position.set(sx, 0, sz); mats.offset.value.set(sx, sz);
    pos.needsUpdate = col.needsUpdate = nor.needsUpdate = true;
  }
  const grass = new THREE.Mesh(shapes.grassField(8000, GRASS_R), mats.grass);
  grass.frustumCulled = false; grass.receiveShadow = true;
  scene.add(grass);

  /* ---------- Trozos de valle, generados sin fin ---------- */
  const chunks = new Map();
  const gone = new Map(); // recursos ya recogidos -> instante en que vuelven
  const moving = new Set();
  let clock = 0, pcx = NaN, pcz = NaN, dirty = true;

  function build(cx, cz) {
    const rnd = seeded(cx, cz), list = [];
    const forest = Math.sin(cx * 0.9 + 1.3) + Math.cos(cz * 0.8 - cx * 0.35);
    const tropical = Math.sin(cx * 0.37 - cz * 0.29) > 0;
    const add = (kind, n) => {
      for (let i = 0; i < n; i++) {
        const x = (cx + rnd()) * CHUNK, z = (cz + rnd()) * CHUNK;
        const s = kind === 'egg' ? 1 : 0.75 + rnd() * 0.6, ry = rnd() * 6.283;
        if (Math.hypot(x, z) < 12 || riverDist(x, z) < KINDS[kind].bank) continue;
        if (KINDS[kind].solid && list.some((o) => KINDS[o.kind].solid && Math.hypot(o.x - x, o.z - z) < 4.5)) continue;
        const o = { id: `${cx},${cz},${kind}${i}`, kind, x, z, y: groundY(x, z) - (kind === 'rock' ? 0.15 : 0), s, ry, hp: KINDS[kind].hp, tilt: 0, dir: 0, fall: 0, slot: -1 };
        list.push(o);
      }
    };
    const trees = forest > 0.4 ? 4 + ((rnd() * 4) | 0) : (rnd() * 3) | 0;
    add(tropical ? 'palm' : 'pine', trees);
    if (rnd() < 0.3) add(tropical ? 'pine' : 'palm', 1);
    add('rock', rnd() < 0.55 ? 1 + ((rnd() * 2) | 0) : 0);
    add('log', rnd() < 0.35 ? 1 : 0);
    add('bush', (rnd() * 3) | 0);
    add('egg', rnd() < 0.16 ? 1 : 0);
    add('fern', 5 + ((rnd() * 7) | 0));
    return list;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function place(o) {
    Q.setFromAxisAngle(UP, o.ry);
    if (o.tilt) Q.premultiply(Q2.setFromAxisAngle(AX.set(Math.cos(o.dir), 0, -Math.sin(o.dir)), o.tilt));
    const s = o.s * (o.fall > 0.75 ? Math.max(0.001, (1 - o.fall) * 4) : 1);
    M.compose(P.set(o.x, o.y, o.z), Q, S.set(s, s, s));
    meshes[o.kind][0].setMatrixAt(o.slot, M);
    meshes[o.kind][0].instanceMatrix.needsUpdate = true;
  }
  function refill() {
    dirty = false;
    const n = {};
    for (const k in meshes) n[k] = 0;
    for (const list of chunks.values()) for (const o of list) {
      o.slot = -1;
      if (gone.has(o.id) && !o.fall) continue;
      if (o.fall >= 1) continue;
      if (n[o.kind] >= KINDS[o.kind].max || floors.has(cellKey(o.x, o.z))) continue;
      o.slot = n[o.kind]++;
      place(o);
    }
    for (const k in meshes) for (const m of meshes[k]) m.count = n[k];
  }

  return {
    meshes, grass,
    refresh() { dirty = true; },
    update(dt, px, pz) {
      clock += dt;
      moveGround(px, pz);
      const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK);
      if (cx !== pcx || cz !== pcz) {
        pcx = cx; pcz = cz; dirty = true;
        for (const [id, t] of gone) if (t < clock) gone.delete(id);
        for (const key of chunks.keys()) {
          const [a, b] = key.split(',').map(Number);
          if (Math.abs(a - cx) > VIEW || Math.abs(b - cz) > VIEW) chunks.delete(key);
        }
        for (let a = cx - VIEW; a <= cx + VIEW; a++) for (let b = cz - VIEW; b <= cz + VIEW; b++) {
          const key = a + ',' + b;
          if (!chunks.has(key)) chunks.set(key, build(a, b));
        }
      }
      for (const o of moving) {
        if (o.fall) {
          o.fall += dt / 1.1;
          o.tilt = Math.min(1.5, 1.5 * (o.fall / 0.7) ** 2);
          if (o.fall >= 1) { moving.delete(o); dirty = true; continue; }
        } else {
          o.wob -= dt * 3.2;
          o.tilt = o.wob > 0 ? Math.sin(o.wob * 18) * 0.09 * o.wob : 0;
          if (o.wob <= 0) moving.delete(o);
        }
        if (o.slot >= 0) place(o);
      }
      if (dirty) refill();
    },
    /** Recorre los objetos vivos cerca de un punto. */
    near(x, z, r, fn) {
      const x0 = Math.floor((x - r) / CHUNK), x1 = Math.floor((x + r) / CHUNK), z0 = Math.floor((z - r) / CHUNK), z1 = Math.floor((z + r) / CHUNK);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
        const list = chunks.get(a + ',' + b);
        if (list) for (const o of list) {
          if (KINDS[o.kind].decor || o.fall || gone.has(o.id) || floors.has(cellKey(o.x, o.z))) continue;
          const d = Math.hypot(o.x - x, o.z - z);
          if (d < r) fn(o, d);
        }
      }
    },
    /** Golpea un recurso. Devuelve true si se rompe. */
    hit(o, dmg, fromX, fromZ) {
      o.hp -= dmg;
      o.dir = wrapAngle(Math.atan2(o.x - fromX, o.z - fromZ));
      if (o.hp > 0) { o.wob = 1; moving.add(o); return false; }
      gone.set(o.id, clock + RESPAWN);
      o.fall = 0.01; moving.add(o);
      return true;
    },
    take(o) { gone.set(o.id, clock + RESPAWN); dirty = true; },
  };
}
