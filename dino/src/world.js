import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundY, seeded, wrapAngle } from './util.js';

const CHUNK = 32;
const VIEW = 4; // trozos visibles en cada dirección (~130 m)
const RESPAWN = 150; // segundos hasta que un recurso vuelve a salir

/* ---------- Formas simples ---------- */
function part(geo, color, jitter = 0.06) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color(), rnd = seeded(n, color);
  for (let i = 0; i < n; i += 3) {
    c.set(color).multiplyScalar(1 - jitter + rnd() * jitter * 2);
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const cone = (r, h, y, s = 7) => new THREE.ConeGeometry(r, h, s, 1, true).translate(0, y + h / 2, 0);
const tube = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s, 1, true).translate(0, h / 2, 0);

function pine() {
  return mergeGeometries([
    part(tube(0.28, 0.5, 2.6), 0x7a4a2b),
    part(cone(2.5, 3.6, 1.8), 0x2f7d4f),
    part(cone(2.0, 3.2, 3.9), 0x3a9159),
    part(cone(1.35, 3.0, 5.9), 0x4aa766),
  ]);
}
function palm() {
  const list = [part(new THREE.CylinderGeometry(0.24, 0.45, 7, 6, 1, true).translate(0, 3.5, 0), 0xa9743f, 0.12)];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = new THREE.BufferGeometry();
    // Hoja doblada en dos tramos, visible por ambos lados.
    const p = [[0, 0, 0], [1.6, 0.55, 0.5], [1.6, 0.55, -0.5], [3.4, -0.8, 0]];
    const tri = [0, 1, 2, 2, 1, 3, 0, 2, 1, 1, 2, 3];
    leaf.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => p[t]), 3));
    leaf.computeVertexNormals();
    leaf.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2));
    list.push(part(leaf.rotateY(a).translate(0, 7, 0), i % 2 ? 0x5fb548 : 0x4d9f40));
  }
  return mergeGeometries(list);
}
function rock() {
  const g = new THREE.IcosahedronGeometry(1.5, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.22 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7 + y);
    p.setXYZ(i, x * k, Math.max(y * k * 0.85, -0.6) + 0.45, z * k);
  }
  g.computeVertexNormals();
  return part(g, 0x8f9499, 0.1);
}
function log() {
  const g = new THREE.CylinderGeometry(0.5, 0.58, 5, 8);
  return part(g.rotateZ(Math.PI / 2).translate(0, 0.42, 0), 0x8a5a34, 0.14);
}
function bush() {
  const list = [
    part(new THREE.IcosahedronGeometry(0.85, 0).translate(0, 0.5, 0), 0x56a83f, 0.12),
    part(new THREE.IcosahedronGeometry(0.6, 0).translate(0.75, 0.35, 0.3), 0x67b84a, 0.12),
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    list.push(part(new THREE.OctahedronGeometry(0.15).translate(Math.cos(a) * 0.72, 0.6 + (i % 3) * 0.2, Math.sin(a) * 0.72), 0xe0354b));
  }
  return mergeGeometries(list);
}
function egg() {
  const g = new THREE.IcosahedronGeometry(0.55, 1).scale(1, 1.35, 1).translate(0, 0.72, 0);
  const nest = new THREE.TorusGeometry(0.75, 0.22, 4, 8).rotateX(Math.PI / 2).translate(0, 0.15, 0);
  return mergeGeometries([part(g, 0xfff1c9, 0.12), part(nest, 0x9a7440, 0.18)]);
}
function tuft() {
  const list = [];
  for (let i = 0; i < 3; i++) list.push(part(new THREE.ConeGeometry(0.1, 0.8, 3, 1, true).rotateX((i - 1) * 0.35).translate(i * 0.22 - 0.22, 0.35, 0), 0x77b843, 0.12));
  return mergeGeometries(list);
}

/** Tabla de recursos: qué da cada cosa y cuánto aguanta. */
export const KINDS = {
  pine: { make: pine, max: 420, solid: 0.9, hp: 70, name: 'Pino', give: { wood: 9 }, chip: 0x9a6236 },
  palm: { make: palm, max: 260, solid: 0.7, hp: 50, name: 'Palmera', give: { wood: 5, fiber: 8 }, chip: 0x5fb548 },
  rock: { make: rock, max: 260, solid: 1.6, hp: 110, name: 'Roca', give: { stone: 10 }, chip: 0x9ba0a5 },
  log: { make: log, max: 120, slow: 2.4, hp: 40, name: 'Tronco', give: { wood: 7 }, chip: 0x9a6236 },
  bush: { make: bush, max: 260, touch: 1.6, give: { berry: 4, fiber: 2 }, chip: 0xe0354b },
  egg: { make: egg, max: 60, touch: 2.2, give: { egg: 1 }, chip: 0xfff1c9 },
  tuft: { make: tuft, max: 1500 },
};

export function createWorld(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Lo que queda pegado a la cámara se encoge para no tapar la vista.
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed *= smoothstep(4.0, 9.0, distance(instanceMatrix[3].xz, cameraPosition.xz));
      #endif`);
  };
  const meshes = {};
  for (const [k, def] of Object.entries(KINDS)) {
    const m = new THREE.InstancedMesh(def.make(), mat, def.max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    meshes[k] = m;
  }

  /* ---------- Suelo que acompaña al jugador ---------- */
  const SEG = 68, CELL = 4;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(SEG * CELL, SEG * CELL, SEG, SEG).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  ground.geometry.deleteAttribute('uv');
  ground.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((SEG + 1) ** 2 * 3), 3));
  ground.frustumCulled = false;
  scene.add(ground);
  const base = ground.geometry.attributes.position.array.slice();
  const grass = new THREE.Color(0x8cc152), dark = new THREE.Color(0x5f9e45), dirt = new THREE.Color(0xd2ae6d), c = new THREE.Color();
  let gx = NaN, gz = NaN;
  function moveGround(x, z) {
    const sx = Math.round(x / CELL) * CELL, sz = Math.round(z / CELL) * CELL;
    if (sx === gx && sz === gz) return;
    gx = sx; gz = sz;
    const pos = ground.geometry.attributes.position, col = ground.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const wx = base[i * 3] + sx, wz = base[i * 3 + 2] + sz;
      pos.array[i * 3 + 1] = groundY(wx, wz);
      const f = 0.5 + 0.5 * Math.sin(wx * 0.05 + 2 * Math.sin(wz * 0.031));
      c.copy(dark).lerp(grass, f);
      const d = Math.sin(wx * 0.019 - wz * 0.013) + 0.5 * Math.sin(wz * 0.05 + wx * 0.03);
      if (d > 0.85) c.lerp(dirt, Math.min(1, (d - 0.85) * 3));
      c.toArray(col.array, i * 3);
    }
    ground.position.set(sx, 0, sz);
    pos.needsUpdate = col.needsUpdate = true;
  }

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
        if (Math.hypot(x, z) < 12) continue;
        if (KINDS[kind].solid && list.some((o) => KINDS[o.kind].solid && Math.hypot(o.x - x, o.z - z) < 4.5)) continue;
        const o = { id: `${cx},${cz},${kind}${i}`, kind, x, z, y: groundY(x, z), s, ry, hp: KINDS[kind].hp, tilt: 0, dir: 0, fall: 0, slot: -1 };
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
    add('tuft', 6 + ((rnd() * 9) | 0));
    return list;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function place(o) {
    Q.setFromAxisAngle(UP, o.ry);
    if (o.tilt) Q.premultiply(Q2.setFromAxisAngle(AX.set(Math.cos(o.dir), 0, -Math.sin(o.dir)), o.tilt));
    const s = o.s * (o.fall > 0.75 ? Math.max(0.001, (1 - o.fall) * 4) : 1);
    M.compose(P.set(o.x, o.y, o.z), Q, S.set(s, s, s));
    meshes[o.kind].setMatrixAt(o.slot, M);
    meshes[o.kind].instanceMatrix.needsUpdate = true;
  }
  function refill() {
    dirty = false;
    for (const k in meshes) meshes[k].count = 0;
    for (const list of chunks.values()) for (const o of list) {
      o.slot = -1;
      if (gone.has(o.id) && !o.fall) continue;
      if (o.fall >= 1) continue;
      const m = meshes[o.kind];
      if (m.count >= KINDS[o.kind].max) continue;
      o.slot = m.count++;
      place(o);
    }
  }

  return {
    meshes,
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
          if (o.kind === 'tuft' || o.fall || gone.has(o.id)) continue;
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
