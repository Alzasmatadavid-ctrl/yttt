import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, paint } from './shapes.js';
import { mats } from './materials.js';
import { CELL, WATER, cellKey, clamp, floors, groundY } from './util.js';

const H = 7.6; // altura de pared: cabe el rex con su jinete
export const PIECES = {
  floor: { name: 'Suelo', cost: { wood: 8 } },
  wall: { name: 'Muro', cost: { wood: 8, fiber: 2 } },
  gate: { name: 'Portón', cost: { wood: 10, stone: 4 } },
  roof: { name: 'Techo', cost: { wood: 6, fiber: 6 } },
  fire: { name: 'Hoguera', cost: { wood: 5, stone: 6 } },
  chest: { name: 'Baúl', cost: { wood: 12, fiber: 6 } },
};
const box = (w, h, d, x = 0, y = 0, z = 0) => boxUV(new THREE.BoxGeometry(w, h, d).translate(x, y, z), 2.6);
const pole = (r, h, x, y, z) => new THREE.CylinderGeometry(r * 0.92, r, h, 8).toNonIndexed().translate(x, y + h / 2, z);
const join = (l, tint, f) => paint(mergeGeometries(l), f, tint);

function shape(t) {
  if (t === 'floor') return [['wood', join([box(CELL - 0.04, 0.3, CELL - 0.04, 0, -0.15, 0)], [1.5, 1.4, 1.25])],
    ['bark', join([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => pole(0.24, 4.2, x * 2.7, -4.35, z * 2.7)))]];
  if (t === 'wall') {
    const planks = Array.from({ length: 6 }, (_, i) => box(0.94, H + 0.6 - (i % 3) * 0.13, 0.22, -2.5 + i, (H - 0.6) / 2 + 0.06 - (i % 3) * 0.06, (i % 2) * 0.05));
    return [['wood', join([...planks, box(6, 0.3, 0.42, 0, 1.4, 0), box(6, 0.3, 0.42, 0, 5.6, 0)], [1.5, 1.35, 1.15], (x, y) => 0.75 + 0.05 * y)],
      ['bark', join([pole(0.32, H + 1.4, -3, -1, 0), pole(0.32, H + 1.4, 3, -1, 0)])]];
  }
  if (t === 'gate') return [['bark', join([pole(0.5, H + 1.8, -2.75, -1, 0), pole(0.5, H + 1.8, 2.75, -1, 0)])],
    ['wood', join([box(6.6, 0.6, 0.7, 0, H + 0.1, 0), box(4.6, 0.3, 0.4, 0, H - 0.6, 0), box(0.6, 0.6, 0.9, -1.4, H - 0.2, 0), box(0.6, 0.6, 0.9, 1.4, H - 0.2, 0)], [1.4, 1.25, 1.1])]];
  if (t === 'roof') {
    const g = new THREE.ConeGeometry(4.75, 2.1, 4, 3).rotateY(Math.PI / 4).translate(0, H + 1.05, 0).toNonIndexed();
    return [['bark', join([boxUV(g, 1.6)], [1.35, 1.1, 0.6], (x, y) => 0.75 + 0.15 * Math.sin(y * 9))], ['wood', join([box(6.5, 0.24, 0.24, 0, H, 3.1), box(6.5, 0.24, 0.24, 0, H, -3.1), box(0.24, 0.24, 6.5, 3.1, H, 0), box(0.24, 0.24, 6.5, -3.1, H, 0)], [1.2, 1.1, 1])]];
  }
  if (t === 'fire') {
    const st = [], lg = [];
    for (let i = 0; i < 10; i++) { const a = i * 0.628; st.push(boxUV(new THREE.IcosahedronGeometry(0.34, 1).scale(1.1, 0.8, 1).rotateY(i).translate(Math.cos(a) * 1.25, 0.15, Math.sin(a) * 1.25), 1.2)); }
    for (let i = 0; i < 5; i++) lg.push(new THREE.CylinderGeometry(0.11, 0.14, 1.7, 6).toNonIndexed().translate(0, 0.65, 0).rotateX(0.75).rotateY(i * 1.257));
    return [['stone', join(st, [1.1, 1.05, 1])], ['bark', join(lg, [0.3, 0.27, 0.25])]];
  }
  return [['wood', join([box(2.3, 1.1, 1.4, 0, 0.55, 0), box(2.4, 0.4, 1.5, 0, 1.28, 0)], [1.6, 1.35, 1.05])],
    ['stone', join([box(0.16, 1.56, 1.6, -0.7, 0.75, 0), box(0.16, 1.56, 1.6, 0.7, 0.75, 0), box(0.4, 0.4, 0.1, 0, 1.05, 0.76)], [0.5, 0.48, 0.45])]];
}

/** Construcción por casillas de 6 m: los muros encajan solos en el borde más cercano. */
export function createBuilds(scene, { fx, world }) {
  const MAX = 240, parts = new Map(), meshes = {}, ghosts = {};
  const gm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, fog: false });
  for (const t in PIECES) {
    const s = shape(t);
    meshes[t] = s.map(([m, g]) => {
      const o = new THREE.InstancedMesh(g, mats[m === 'bark' && t !== 'fire' ? 'post' : m], MAX);
      o.count = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.layers.enable(1); scene.add(o); return o;
    });
    const g = new THREE.Group(); for (const [, geo] of s) g.add(new THREE.Mesh(geo, gm)); g.visible = false; scene.add(g); ghosts[t] = g;
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const cellTop = (cx, cz) => {
    let m = -9;
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) m = Math.max(m, groundY((cx + i / 2) * CELL, (cz + j / 2) * CELL));
    return m;
  };
  const floorAt = (cx, cz) => floors.get(cx + ',' + cz);
  const key = (p) => (p.t === 'wall' || p.t === 'gate' ? `e${p.s}` : p.t === 'fire' || p.t === 'chest' ? 'p' : p.t) + `:${p.x},${p.z}`;
  /** Posición y altura de una pieza en el mundo. */
  function locate(p) {
    const wx = p.x * CELL, wz = p.z * CELL, h = CELL / 2;
    if (p.t === 'wall' || p.t === 'gate') {
      const f = Math.max(floorAt(p.x, p.z) ?? -99, floorAt(p.x - (p.s ? 1 : 0), p.z - (p.s ? 0 : 1)) ?? -99);
      const [x, z] = p.s ? [wx, wz + h] : [wx + h, wz];
      return { x, z, y: f > -90 ? f : groundY(x, z), r: p.s ? Math.PI / 2 : 0 };
    }
    if (p.t === 'floor') return { x: wx + h, z: wz + h, y: p.y, r: 0 };
    if (p.t === 'roof') return { x: wx + h, z: wz + h, y: floorAt(p.x, p.z) ?? groundY(wx + h, wz + h), r: 0 };
    return { x: wx + h, z: wz + h, y: floorAt(p.x, p.z) ?? groundY(wx + h, wz + h), r: 0 };
  }
  function redraw() {
    floors.clear();
    for (const p of parts.values()) if (p.t === 'floor') floors.set(p.x + ',' + p.z, p.y);
    const n = {}; for (const t in PIECES) n[t] = 0;
    for (const p of parts.values()) {
      if (n[p.t] >= MAX) continue;
      const l = (p.at = locate(p));
      M.compose(P.set(l.x, l.y, l.z), Q.setFromAxisAngle(UP, l.r), S);
      for (const m of meshes[p.t]) m.setMatrixAt(n[p.t], M);
      n[p.t]++;
    }
    for (const t in PIECES) for (const m of meshes[t]) { m.count = n[t]; m.instanceMatrix.needsUpdate = true; }
    world.refresh();
  }
  /** Pieza que tocaría colocar ahí delante. */
  function aim(t, pos, yaw) {
    const d = t === 'floor' || t === 'roof' ? 7 : 8, x = pos.x + Math.sin(yaw) * d, z = pos.z + Math.cos(yaw) * d;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), p = { t, x: cx, z: cz };
    if (t === 'wall' || t === 'gate') {
      const u = x / CELL - cx, v = z / CELL - cz, m = Math.min(u, 1 - u, v, 1 - v);
      if (m === u) p.s = 1; else if (m === 1 - u) { p.s = 1; p.x++; } else if (m === v) p.s = 0; else { p.s = 0; p.z++; }
    }
    if (t === 'floor') {
      // Se nivela con los suelos vecinos para que la base quede plana.
      const own = Math.max(cellTop(cx, cz) + 0.45, WATER + 1.1);
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => floorAt(cx + a, cz + b)).filter((y) => y !== undefined && y >= own - 0.35 && y - own < 3);
      p.y = near.length ? Math.max(...near) : own;
    }
    return p;
  }
  function why(p) {
    if (parts.has(key(p))) return 'Ya hay una pieza ahí';
    if (meshes[p.t][0].count >= MAX) return 'Límite de piezas alcanzado';
    if (p.t === 'roof' && ![`e0:${p.x},${p.z}`, `e1:${p.x},${p.z}`, `e0:${p.x},${p.z + 1}`, `e1:${p.x + 1},${p.z}`].some((k) => parts.has(k))) return 'El techo necesita un muro o portón debajo';
    if (p.t !== 'floor' && locate(p).y < WATER + 0.1) return 'En el agua, pon antes un suelo';
    return '';
  }
  const E = (cx, cz, s) => parts.get(`e${s}:${cx},${cz}`);
  let t = 0;
  return {
    parts,
    aim, why,
    ghost(t, pos, yaw, afford) {
      for (const k in ghosts) ghosts[k].visible = k === t;
      if (!t) return null;
      const p = aim(t, pos, yaw), l = locate(p), g = ghosts[t], bad = why(p);
      g.position.set(l.x, l.y + 0.02, l.z); g.rotation.y = l.r;
      gm.color.set(bad || !afford ? 0xff4a30 : 0x7dff9a);
      return p;
    },
    place(p) { parts.set(key(p), p); redraw(); const l = p.at; for (let i = 0; i < 6; i++) fx.dust(l.x + (Math.random() - 0.5) * 5, l.z + (Math.random() - 0.5) * 5, 0.6); },
    /** Quita la pieza más cercana al punto de mira. */
    removeNear(pos, yaw) {
      const x = pos.x + Math.sin(yaw) * 7, z = pos.z + Math.cos(yaw) * 7;
      let best = null, bd = 5;
      for (const p of parts.values()) { const d = Math.hypot(p.at.x - x, p.at.z - z) + (p.t === 'floor' ? 1.5 : 0); if (d < bd) { bd = d; best = p; } }
      if (!best) return null;
      parts.delete(key(best));
      if (best.t === 'wall' || best.t === 'gate') { // sin apoyos, el techo cae con el muro
        for (const p of [...parts.values()]) if (p.t === 'roof') {
          const ok = [`e0:${p.x},${p.z}`, `e1:${p.x},${p.z}`, `e0:${p.x},${p.z + 1}`, `e1:${p.x + 1},${p.z}`].some((k) => parts.has(k));
          if (!ok) parts.delete(key(p));
        }
      }
      redraw();
      return best;
    },
    /** Empuja hacia fuera de muros y postes: fn(nx, nz, cuánto). */
    collide(x, z, r, fn) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      const pt = (px, pz, rad) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 0.01; if (d < rad) fn(dx / d, dz / d, rad - d); };
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) {
        for (const s of [0, 1]) {
          const p = E(a, b, s); if (!p) continue;
          const x0 = a * CELL, z0 = b * CELL;
          if (p.t === 'gate') { pt(x0, z0, r * 0.55 + 0.5); pt(x0 + (s ? 0 : CELL), z0 + (s ? CELL : 0), r * 0.55 + 0.5); } else if (s) pt(x0, clamp(z, z0, z0 + CELL), r + 0.2); else pt(clamp(x, x0, x0 + CELL), z0, r + 0.2);
        }
        const c = parts.get(`p:${a},${b}`); if (c) pt(c.at.x, c.at.z, r + 0.9);
      }
    },
    nearest(t, pos) {
      let best = null, bd = 1e9;
      for (const p of parts.values()) if (p.t === t) { const d = Math.hypot(p.at.x - pos.x, p.at.z - pos.z); if (d < bd) { bd = d; best = p; } }
      return best && { p: best, d: bd };
    },
    update(dt, pos) {
      const covered = parts.has('roof:' + cellKey(pos.x, pos.z));
      for (const m of meshes.roof) m.visible = !covered;
      if ((t += dt) > 0.05) { t = 0; for (const p of parts.values()) if (p.t === 'fire' && Math.hypot(p.at.x - pos.x, p.at.z - pos.z) < 70) fx.fire(p.at.x, p.at.y, p.at.z); }
    },
    dump: () => [...parts.values()].map((p) => [p.t, p.x, p.z, p.s ?? 0, p.y === undefined ? 0 : +p.y.toFixed(2)]),
    load(list) {
      for (const [t, x, z, s, y] of list || []) if (PIECES[t] && Number.isInteger(x) && Number.isInteger(z)) { const p = { t, x, z, s: s ? 1 : 0, y: +y || 0 }; parts.set(key(p), p); }
      redraw();
    },
  };
}
