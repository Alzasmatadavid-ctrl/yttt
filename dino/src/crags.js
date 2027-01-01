import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, paint } from './shapes.js';
import { mats } from './materials.js';
import { BIOMES, PLACES, START } from './places.js';
import { PATIO } from './patio.js';
import { biomeAt, groundY, riverDist, seeded, slopeAt, trailDist, wrapAngle } from './util.js';

/* Riscos: lajas de roca que asoman en las cuestas de todo el mapa. Se reparten una sola vez al cargar. */
const TINT = { selva: [0.86, 0.92, 0.82], bosque: [0.92, 0.95, 0.86], sabana: [1.45, 1.08, 0.74], desierto: [1.62, 1.08, 0.68], pantano: [0.8, 0.86, 0.74], nieve: [0.95, 1, 1.08], volcan: [0.44, 0.4, 0.4], laderas: [1.02, 1, 0.95], costa: [1.3, 1.2, 1.02] };
export const CELL = 26;

/** Bloque partido: caja con las esquinas comidas y las caras quebradas. */
function block(r, w, h, d, lod) {
  const g = new THREE.BoxGeometry(1, 1, 1, lod ? 2 : 4, lod ? 1 : 2, lod ? 1 : 3), p = g.attributes.position, seen = new Map(), lean = (r() - 0.5) * 0.5;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = [x, y, z].map((v) => Math.round(v * 30)).join(); let q = seen.get(key);
    if (!q) { const edge = (Math.abs(x) > 0.49) + (Math.abs(y) > 0.49) + (Math.abs(z) > 0.49), in_ = edge === 3 ? 0.62 + r() * 0.3 : edge === 2 ? 0.8 + r() * 0.22 : 0.96 + r() * 0.26; q = [(x * in_ + (r() - 0.5) * 0.17) * w, (y * (0.86 + r() * 0.22) + (r() - 0.5) * 0.2 + x * lean) * h, (z * in_ + (r() - 0.5) * 0.2) * d]; seen.set(key, q); }
    p.setXYZ(i, ...q);
  }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return paint(f, (x, y) => 0.5 + 0.72 * Math.min(1, Math.max(0, y / h + 0.5)) ** 0.7, [1.42, 1.34, 1.22]);
}
/** Cortado de roca: estratos apilados que retroceden y contrafuertes a los lados. `z` positivo mira cuesta abajo. */
function model(seed, n, lod) {
  const r = seeded(seed, 77), list = []; let y = -1.3;
  for (let i = 0; i < n; i++) {
    const t = i / n, h = 0.75 + r() * 0.75, w = (4.6 - 2.2 * t) * (0.8 + r() * 0.35), d = 3 - 1.1 * t; list.push(block(r, w, h * 1.16, d, lod).rotateZ((r() - 0.5) * 0.2).rotateX((r() - 0.5) * 0.22).rotateY((r() - 0.5) * 0.8).translate((r() - 0.5) * 1.3, y + h / 2, 0.55 - i * 0.55 + (r() - 0.5) * 0.4)); y += h * 0.93;
  }
  for (const s of [-1, 1]) { const h = 2 + r() * 1.7; list.push(block(r, 1.3 + r() * 0.7, h, 1.7, lod).rotateZ(s * (0.05 + r() * 0.16)).rotateY(r() * 1.2).translate(s * (2 + r() * 0.6), h / 2 - 1.6, 0.4 - r() * 0.6)); }
  if (!lod) for (let i = 0; i < 4; i++) { const q = 0.45 + r() * 0.6; list.push(block(r, q * 1.3, q, q, true).rotateY(r() * 6).translate((r() - 0.5) * 5.4, -1.25 + q * 0.3, 2.1 + r() * 0.9)); }
  const g = mergeGeometries(list); return boxUV(g, 2.6);
}

/** Reparte los riscos por las cuestas, lejos de caminos, ríos y lugares. */
export const crags = [];
export const cragCells = new Map();
export function spreadCrags(half) {
  crags.length = 0; cragCells.clear(); const n = Math.floor(half / CELL), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) {
    const r = seeded(i * 7 + 3, j * 11 - 5), x = (i + 0.15 + r() * 0.7) * CELL, z = (j + 0.15 + r() * 0.7) * CELL, roll = r(), sl = slopeAt(x, z); if (sl < 0.6 || sl > 3) continue;
    const k = Math.min(1, (sl - 0.55) / 0.5) * 0.7; if (roll > k) continue; const y = groundY(x, z); if (y < -24 || Math.hypot(x - START[0], z - START[1]) < 50) continue;
    if (trailDist(x, z) < 11 || riverDist(x, z) < 17 || PLACES.some((p) => { const q = Math.hypot(p.x - x, p.z - z); return q < p.r * 1.15 + 9 || (p.plan && q < p.plan.R + 8 && [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].some(([a, b]) => p.plan.at(x + a, z + b))); })) continue;
    const s = 1.25 + r() ** 1.9 * 3.5, gx = groundY(x + 3, z) - groundY(x - 3, z), gz = groundY(x, z + 3) - groundY(x, z - 3), ry = Math.atan2(-gx, -gz) + (r() - 0.5) * 0.9, tilt = -Math.min(0.42, Math.atan(sl) * 0.36), o = { x, z, y: y - 0.55 * s, s, id: r() < 0.5 ? 0 : 1, c: new THREE.Color(...(TINT[BIOMES[biomeAt(x, z)]?.id] || [1, 1, 1])).multiplyScalar(0.86 + r() * 0.3) };
    o.m = new THREE.Matrix4().compose(P.set(x, o.y, z), Q.setFromEuler(E.set(tilt, ry, (r() - 0.5) * 0.16, 'YXZ')), S.set(s, s * (0.9 + r() * 0.5), s)); crags.push(o);
    const key = Math.floor(x / 32) + ',' + Math.floor(z / 32); if (!cragCells.has(key)) cragCells.set(key, []); cragCells.get(key).push(o);
  }
  { /* el peñasco del patio de cornisas, apoyado en la muralla */ const f = PLACES.find((p) => p.kind === 'faro'), [lx, lz, s, sy, ry] = PATIO.penasco, x = f.x - lx, z = f.z - lz, y = f.y ?? groundY(x, z), o = { x, z, y: y - 0.5 * s, s: s * 1.2, id: 0, fixed: true, c: new THREE.Color(1.5, 1.46, 1.36) }; o.m = new THREE.Matrix4().compose(P.set(x, o.y, z), Q.setFromEuler(E.set(-0.05, ry + Math.PI, 0, 'YXZ')), S.set(s, s * sy, s)); crags.push(o); const key = Math.floor(x / 32) + ',' + Math.floor(z / 32); if (!cragCells.has(key)) cragCells.set(key, []); cragCells.get(key).push(o); }
}

export function createCrags(scene) {
  const mk = (g, max, sh) => { const m = new THREE.InstancedMesh(g, mats.rockIsle, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = sh; m.receiveShadow = true; scene.add(m); return m; };
  const near = [mk(model(3, 5, false), 90, true), mk(model(12, 6, false), 90, true)], far = [mk(model(3, 5, true), 700, false), mk(model(12, 6, true), 700, false)];
  let X = 1e9, Z = 0, Y = 0, W = 9, F = 0, was = true;
  return {
    reach: 950, near, far,
    update(x, y, z, yaw, fov, shown) {
      if (shown !== was) { was = shown; X = 1e9; } if (!shown) { for (const m of [...near, ...far]) m.count = 0; for (const m of [...near, ...far]) m.visible = false; return; }
      if (Math.abs(x - X) + Math.abs(z - Z) < 18 && Math.abs(y - Y) < 40 && Math.abs(wrapAngle(yaw - W)) < 0.22 && Math.abs(fov - F) < 0.05) return; X = x; Y = y; Z = z; W = yaw; F = fov;
      const n = [0, 0], f = [0, 0], R2 = this.reach ** 2;
      for (const o of crags) {
        const dx = o.x - x, dz = o.z - z, d2 = dx * dx + dz * dz; if (d2 > R2) continue; const d = Math.sqrt(d2 + (y - o.y) ** 2);
        if (d > 48 && Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) > fov + 0.34 + 12 / d) continue;
        const L = d < 150 ? near : far, c = d < 150 ? n : f, m = L[o.id]; if (d >= 150 && o.s * 520 < d) continue; if (c[o.id] >= m.instanceMatrix.count) continue; m.setMatrixAt(c[o.id], o.m); m.setColorAt(c[o.id]++, o.c);
      }
      near.forEach((m, i) => { m.count = n[i]; }); far.forEach((m, i) => { m.count = f[i]; }); for (const m of [...near, ...far]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
  };
}
