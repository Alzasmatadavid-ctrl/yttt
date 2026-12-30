import * as THREE from 'three';
import { Kit } from './kit.js';
import { mats } from './materials.js';
import { PIECES } from './craft.js';
import { CELL, WATER, cellKey, clamp, decks, floors, groundY } from './util.js';
import { PLACES } from './places.js';

/* Construcción por casillas de 6 m y hasta cuatro plantas. Los muros encajan en los bordes; los muebles, cada 2 m. */
export const H = 4.5; const MAX = 420, HC = CELL / 2, W1 = [1.45, 1.3, 1.12], W2 = [1.05, 0.95, 0.85], ST = [1.05, 1.02, 0.98];
const EDGE = new Set(['wall', 'window', 'door', 'gate']), PROP = new Set(['fire', 'bench', 'forge', 'bed', 'chest']);
const post = (k, x, z, h = H, r = 0.17, y = -0.5) => k.cyl('post', r, r * 0.92, h - y, x, y, z, { n: 8, tint: W2, ao: 0.1 });
const SHAPE = {
  floor(k) { for (let i = 0; i < 6; i++) k.box('wood', 0.98, 0.22, CELL - 0.02, -2.5 + i, -0.22 - (i % 2) * 0.012, 0, { tint: i % 3 ? W1 : W2, ao: 0 }); for (const z of [-2.2, 0, 2.2]) k.box('wood', CELL - 0.1, 0.24, 0.24, 0, -0.46, z, { tint: W2, ao: 0 }); for (const [x, z] of [[-2.75, -2.75], [2.75, -2.75], [2.75, 2.75], [-2.75, 2.75]]) k.cyl('post', 0.2, 0.18, 4.4, x, -4.6, z, { n: 7, tint: W2 }); },
  wall(k) { for (let i = 0; i < 9; i++) k.box('wood', 0.64, H - (i % 3) * 0.07, 0.13, -2.66 + i * 0.665, 0, (i % 2) * 0.03, { tint: i % 4 ? W1 : W2, ao: 0.25 }); for (const y of [0.9, 3.3]) k.box('wood', CELL, 0.2, 0.26, 0, y, 0, { tint: W2, ao: 0 }); post(k, -HC, 0); post(k, HC, 0); },
  window(k) { for (let i = 0; i < 9; i++) { const x = -2.66 + i * 0.665, mid = Math.abs(x) < 1.1, tint = i % 4 ? W1 : W2; if (mid) { k.box('wood', 0.64, 1.3, 0.13, x, 0, 0, { tint }); k.box('wood', 0.64, 1.35, 0.13, x, 3.1, 0, { tint, ao: 0 }); } else k.box('wood', 0.64, H - (i % 3) * 0.07, 0.13, x, 0, (i % 2) * 0.03, { tint, ao: 0.25 }); } for (const y of [1.2, 3.05]) k.box('wood', 2.5, 0.16, 0.34, 0, y, 0, { tint: W2, ao: 0 }); for (const x of [-1.08, 0, 1.08]) k.box('wood', 0.12, 1.8, 0.16, x, 1.3, 0, { tint: W2, ao: 0 }); for (const s of [-1, 1]) k.box('wood', 0.9, 1.7, 0.06, s * 1.62, 1.35, 0.16, { ry: s * 0.12, tint: W1, ao: 0 }); post(k, -HC, 0); post(k, HC, 0); },
  door(k) { for (let i = 0; i < 9; i++) { const x = -2.66 + i * 0.665, mid = Math.abs(x) < 0.9, tint = i % 4 ? W1 : W2; k.box('wood', 0.64, mid ? H - 2.75 : H - (i % 3) * 0.07, 0.13, x, mid ? 2.75 : 0, (i % 2) * 0.03, { tint, ao: mid ? 0 : 0.25 }); } for (const s of [-1, 1]) k.box('wood', 0.18, 2.85, 0.3, s * 0.98, 0, 0, { tint: W2, ao: 0 }); k.box('wood', 2.2, 0.2, 0.32, 0, 2.7, 0, { tint: W2, ao: 0 }); k.box('wood', 1.7, 2.6, 0.08, -0.98, 0.04, 0.86, { ry: Math.PI / 2 - 0.12, tint: W1, ao: 0 }); post(k, -HC, 0); post(k, HC, 0); },
  gate(k) { for (const s of [-1, 1]) { k.cyl('post', 0.42, 0.34, H + 1.9, s * 2.75, -0.8, 0, { n: 9, tint: W2 }); k.cyl('stone', 0.75, 0.6, 1.5, s * 2.75, -0.8, 0, { n: 9, tint: ST }); k.limb('post', [s * 2.7, 3.3, 0], [s * 1.2, H + 0.4, 0], 0.2, 0.16, { tint: W2 }); } k.box('wood', 6.9, 0.5, 0.62, 0, H + 0.3, 0, { tint: W2, ao: 0 }); k.box('wood', 6.2, 0.3, 0.4, 0, H + 0.95, 0, { tint: W1, ao: 0 }); for (let i = -2; i < 3; i++) k.cyl('post', 0.09, 0.02, 0.9, i * 1.2, H + 1.2, 0, { n: 6, tint: W2 }); },
  stairs(k) { k.stairs('wood', 2.6, 0, -2.95, 2.95, 0, H, { tint: W1 }); for (const s of [-1, 1]) { k.limb('post', [s * 1.32, -0.35, -2.95], [s * 1.32, H - 0.35, 2.95], 0.14, 0.14, { tint: W2 }); k.limb('post', [s * 1.32, 1, -2.9], [s * 1.32, H + 1, 2.95], 0.055, 0.055, { tint: W2 }); for (let i = 0; i < 5; i++) { const t = i / 4; k.cyl('post', 0.05, 0.05, 1.05, s * 1.32, t * H, -2.9 + t * 5.85, { n: 5, tint: W2, ao: 0 }); } } },
  roof(k) { const g = new THREE.ConeGeometry(4.75, 2.5, 4, 4).rotateY(Math.PI / 4).translate(0, 1.18, 0); k.add('straw', g, [1.05, 0.92, 0.66], (x, y) => 0.72 + 0.12 * Math.sin(y * 11) + 0.08 * y); for (const s of [-1, 1]) { k.box('wood', 6.6, 0.2, 0.2, 0, -0.1, s * 3.15, { tint: W2, ao: 0 }); k.box('wood', 0.2, 0.2, 6.6, s * 3.15, -0.1, 0, { tint: W2, ao: 0 }); } },
  fire(k) { for (let i = 0; i < 9; i++) { const a = i * 0.698; k.box('stone', 0.34 + (i % 3) * 0.05, 0.26, 0.26, Math.cos(a) * 0.66, -0.04, Math.sin(a) * 0.66, { ry: -a + i, tint: ST, rough: 0.12, ao: 0.3 }); } for (let i = 0; i < 5; i++) { const a = i * 1.257; k.limb('post', [Math.cos(a) * 0.48, 0.05, Math.sin(a) * 0.48], [-Math.cos(a) * 0.06, 0.52, -Math.sin(a) * 0.06], 0.065, 0.05, { tint: [0.35, 0.3, 0.28] }); } k.disc(0, 0, 0.01, 0); },
  bench(k) { k.box('wood', 1.9, 0.12, 0.85, 0, 0.84, 0, { tint: W1, ao: 0 }); for (const x of [-0.8, 0.8]) for (const z of [-0.32, 0.32]) k.box('wood', 0.12, 0.84, 0.12, x, 0, z, { tint: W2 }); k.box('wood', 1.6, 0.08, 0.6, 0, 0.26, 0, { tint: W2, ao: 0 }); k.box('wood', 1.9, 0.7, 0.05, 0, 0.96, -0.4, { tint: W2, ao: 0 }); for (let i = 0; i < 4; i++) k.box('solid', 0.05, 0.34, 0.03, -0.6 + i * 0.36, 1.16, -0.35, { rz: 0.1 * (i - 1.5), tint: [0.3, 0.31, 0.33], ao: 0 }); k.box('solid', 0.2, 0.14, 0.16, 0.62, 0.96, 0.18, { tint: [0.22, 0.23, 0.25], ao: 0 }); },
  forge(k) { k.alias = { stone: 'mason' }; k.box('stone', 1.9, 1.2, 1.5, 0, 0, 0, { bat: 0.1, tint: ST, rough: 0.08, seg: 2 }); k.box('stone', 1.2, 1.7, 0.95, 0, 1.2, -0.22, { bat: 0.3, tint: ST, rough: 0.06 }); k.cyl('stone', 0.42, 0.34, 1.7, 0, 2.8, -0.22, { n: 8, tint: ST }); k.box('glow', 0.8, 0.42, 0.1, 0, 0.78, 0.74, { tint: [3.2, 1.1, 0.25], ao: 0 }); k.box('stone', 1.2, 0.2, 0.3, 0, 0.55, 0.84, { tint: ST, ao: 0 }); k.cyl('post', 0.24, 0.26, 0.6, 1.5, 0, 0.55, { n: 8, tint: W2 }); k.box('solid', 0.62, 0.17, 0.24, 1.5, 0.66, 0.55, { tint: [0.16, 0.17, 0.19], ao: 0 }); },
  bed(k) { k.box('wood', 1.2, 0.3, 2.2, 0, 0.12, 0, { tint: W2 }); k.box('cloth', 1.08, 0.18, 2.06, 0, 0.4, 0, { tint: [0.95, 0.88, 0.74], ao: 0 }); k.box('cloth', 1.16, 0.12, 1.35, 0, 0.53, 0.38, { tint: [0.5, 0.26, 0.2], ao: 0 }); k.box('cloth', 0.8, 0.15, 0.4, 0, 0.56, -0.76, { tint: [1.05, 1, 0.9], ao: 0 }); k.box('wood', 1.26, 1, 0.1, 0, 0, -1.12, { tint: W1 }); },
  chest(k) { k.box('wood', 1.1, 0.56, 0.68, 0, 0, 0, { tint: W1 }); k.box('wood', 1.14, 0.2, 0.72, 0, 0.56, 0, { tint: W2, ao: 0 }); for (const x of [-0.36, 0.36]) k.box('solid', 0.08, 0.79, 0.75, x, 0, 0, { tint: [0.24, 0.22, 0.2], ao: 0 }); k.box('solid', 0.15, 0.17, 0.06, 0, 0.45, 0.36, { tint: [0.6, 0.44, 0.18], ao: 0 }); },
  pad(k) { k.alias = { stone: 'mason' }; k.box('stone', 12, 3.4, 12, 0, -3.4, 0, { bat: 0.4, tint: ST, seg: 3 }); k.cyl('stone', 4.9, 4.9, 0.05, 0, 0, 0, { n: 28, tint: [1.35, 1.3, 1.2], ao: 0 }); k.cyl('stone', 4.3, 4.3, 0.05, 0, 0.012, 0, { n: 28, tint: [0.82, 0.8, 0.78], ao: 0 }); for (const x of [-5.4, 5.4]) for (const z of [-5.4, 5.4]) { k.cyl('stone', 0.36, 0.28, 1.1, x, 0, z, { n: 8, tint: ST }); k.cyl('glow', 0.2, 0.05, 0.4, x, 1.1, z, { n: 6, tint: [2.6, 1.2, 0.35], ao: 0 }); } },
  perch(k) { for (const x of [-2.3, 2.3]) for (const z of [-2.3, 2.3]) { k.cyl('post', 0.42, 0.32, 13, x, -4, z, { n: 9, tint: W2 }); k.cyl('stone', 0.8, 0.62, 5, x, -4, z, { n: 9, tint: ST }); } for (const s of [-1, 1]) { k.limb('post', [-2.3, 1.2, s * 2.3], [2.3, 7.6, s * 2.3], 0.17, 0.15, { tint: W2 }); k.limb('post', [s * 2.3, 1.2, 2.3], [s * 2.3, 7.6, -2.3], 0.17, 0.15, { tint: W2 }); k.limb('post', [s * 2.3, 1.2, -2.3], [s * 2.3, 7.6, 2.3], 0.17, 0.15, { tint: W2 }); } for (let i = 0; i < 7; i++) k.box('wood', 0.98, 0.26, 6.8, -2.95 + i * 0.985, 8.74, 0, { tint: i % 3 ? W1 : W2, ao: 0 }); k.cyl('post', 0.4, 0.4, 8, 0, 8.9, 0, { n: 9, tint: W2, rz: Math.PI / 2, ao: 0 }); for (let i = 0; i < 19; i++) k.box('wood', 0.9, 0.08, 0.1, 0, 0.2 + i * 0.46, 2.72, { tint: W2, ao: 0 }); for (const s of [-1, 1]) k.box('wood', 0.09, 9, 0.12, s * 0.48, 0, 2.76, { tint: W2, ao: 0 }); },
};
/* La viga de la percha va tumbada; se corrige aquí el giro que da Kit alrededor de su base. */
export function createBuilds(scene, { fx, world }) {
  const parts = new Map(), meshes = {}, ghosts = {}, gm = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }); let list = [];
  for (const t in PIECES) {
    const k = new Kit(); SHAPE[t](k); const g = k.build(mats), ms = [...g.children]; meshes[t] = ms.map((m) => { const o = new THREE.InstancedMesh(m.geometry, m.material, MAX); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = m.castShadow; o.receiveShadow = true; o.layers.enable(1); scene.add(o); return o; });
    const q = new THREE.Group(); for (const m of ms) q.add(new THREE.Mesh(m.geometry, gm)); q.visible = false; q.renderOrder = 8; scene.add(q); ghosts[t] = q;
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const cellTop = (cx, cz, n = 1) => { let m = -999; for (let i = 0; i <= 2 * n; i++) for (let j = 0; j <= 2 * n; j++) m = Math.max(m, groundY((cx + i / 2) * CELL, (cz + j / 2) * CELL)); return m; };
  const F = (x, z, l) => parts.get(`f:${x},${z},${l}`), E = (s, x, z, l) => parts.get(`e:${s},${x},${z},${l}`);
  const key = (p) => (EDGE.has(p.t) ? `e:${p.s},` : PROP.has(p.t) ? 'p:' : { floor: 'f:', roof: 'r:', stairs: 's:', pad: 'd:', perch: 't:' }[p.t]) + `${p.x},${p.z},${p.l}`;
  /** Altura de la planta baja en una casilla: la suya o la de una vecina. */
  const base = (x, z) => { const f = F(x, z, 0); if (f) return f.y; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = F(x + a, z + b, 0); if (q) return q.y; } return undefined; };
  const lvl = (x, z, l, g) => { const b = base(x, z); return b === undefined ? g : b + l * H; };
  function locate(p) {
    const wx = p.x * CELL, wz = p.z * CELL;
    if (EDGE.has(p.t)) { const [x, z] = p.s ? [wx, wz + HC] : [wx + HC, wz], a = F(p.x, p.z, 0) || F(p.x - (p.s ? 1 : 0), p.z - (p.s ? 0 : 1), 0); return { x, z, y: a ? a.y + p.l * H : lvl(p.x, p.z, p.l, groundY(x, z)), r: p.s ? Math.PI / 2 : 0 }; }
    if (PROP.has(p.t)) { const x = (p.x + 0.5) * 2, z = (p.z + 0.5) * 2, b = base(Math.floor(x / CELL), Math.floor(z / CELL)); const on = F(Math.floor(x / CELL), Math.floor(z / CELL), p.l); return { x, z, y: on ? on.at.y : p.l && b !== undefined ? b + p.l * H : groundY(x, z), r: (p.s * Math.PI) / 2 }; }
    if (p.t === 'pad') return { x: wx + CELL, z: wz + CELL, y: p.y, r: 0 };
    if (p.t === 'perch') return { x: wx + HC, z: wz + HC, y: p.y, r: (p.s * Math.PI) / 2 };
    return { x: wx + HC, z: wz + HC, y: p.t === 'floor' && !p.l ? p.y : lvl(p.x, p.z, p.l, groundY(wx + HC, wz + HC)), r: p.t === 'stairs' ? (p.s * Math.PI) / 2 : 0 };
  }
  const deck = { x: 0, z: 0, r: 0, at(x, z, y) { let best; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), put = (h) => { if (h <= y + 1.1 && (best === undefined || h > best)) best = h; }; for (let l = 1; l < 4; l++) { const f = F(cx, cz, l); if (f) put(f.at.y); } for (let l = 0; l < 4; l++) { const s = parts.get(`s:${cx},${cz},${l}`); if (s) { const dx = x - s.at.x, dz = z - s.at.z, c = Math.cos(s.at.r), n = Math.sin(s.at.r), u = dx * c - dz * n, v = dx * n + dz * c; if (Math.abs(u) < 1.45) put(s.at.y + clamp((v + 2.95) / 5.9, 0, 1) * H); } const r = parts.get(`r:${cx},${cz},${l}`); if (r) { const e = Math.max(Math.abs(x - r.at.x), Math.abs(z - r.at.z)); put(r.at.y + 2.3 * (1 - e / 3.3)); } } const t = parts.get(`t:${cx},${cz},0`); if (t) put(t.at.y + 9); return best; } };
  function redraw() {
    floors.clear(); list = [...parts.values()]; for (const p of list) { if (p.t === 'floor' && !p.l) floors.set(p.x + ',' + p.z, p.y); if (p.t === 'pad') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) floors.set(p.x + a + ',' + (p.z + b), p.y); if (p.t === 'perch' && !floors.has(p.x + ',' + p.z)) floors.set(p.x + ',' + p.z, Math.max(p.y, groundY((p.x + 0.5) * CELL, (p.z + 0.5) * CELL))); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; list.sort((a, b) => (a.t === 'floor' ? 0 : 1) - (b.t === 'floor' ? 0 : 1)); for (const p of list) { const l = (p.at = locate(p)); x0 = Math.min(x0, l.x); x1 = Math.max(x1, l.x); z0 = Math.min(z0, l.z); z1 = Math.max(z1, l.z); }
    fill(); deck.x = (x0 + x1) / 2; deck.z = (z0 + z1) / 2; deck.r = Math.max(x1 - x0, z1 - z0) / 2 + 8; const i = decks.indexOf(deck); if (list.length && i < 0) decks.push(deck); if (!list.length && i >= 0) decks.splice(i, 1); world.refresh();
  }
  /** Dibuja solo lo que está a menos de 430 m: en un mundo compartido hay casas por todas partes. */
  const eye = { x: 1e9, z: 1e9 };
  function fill() {
    const n = {}; for (const t in PIECES) n[t] = 0; const far = eye.x < 1e8;
    for (const p of list) { const l = p.at; if (n[p.t] >= MAX || (far && Math.hypot(l.x - eye.x, l.z - eye.z) > 430)) continue; M.compose(P.set(l.x, l.y, l.z), Q.setFromAxisAngle(UP, l.r), S); for (const m of meshes[p.t]) m.setMatrixAt(n[p.t], M); n[p.t]++; }
    for (const t in PIECES) for (const m of meshes[t]) { m.count = n[t]; m.visible = n[t] > 0 && shown; m.instanceMatrix.needsUpdate = true; }
  }
  let shown = true, rot = 0, tick = 0, allow = () => true;
  /** Lee piezas guardadas o llegadas de fuera y descarta las que no valen. */
  const read = (l, max) => { const r = []; for (const q of Array.isArray(l) ? l.slice(0, max) : []) { if (!Array.isArray(q)) continue; const [t, x, z, lv, s, y] = q; if (!Object.hasOwn(PIECES, t) || ![x, z].every((v) => Number.isInteger(v) && Math.abs(v) < 2000)) continue; const p = { t, x, z, l: clamp(lv | 0, 0, 4), s: clamp(s | 0, 0, 3) }; if ((t === 'floor' && !p.l) || t === 'pad' || t === 'perch') p.y = Number.isFinite(y) ? clamp(y, -60, 900) : 0; r.push(p); } return r; };
  /** Pieza que tocaría colocar ahí delante. */
  function aim(t, pos, yaw) {
    const d = t === 'pad' ? 10 : t === 'perch' ? 8 : PROP.has(t) ? 3 : 4.6, x = pos.x + Math.sin(yaw) * d, z = pos.z + Math.cos(yaw) * d, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), b = base(cx, cz), l = b === undefined ? 0 : clamp(Math.round((pos.y - b) / H), 0, 3), p = { t, x: cx, z: cz, l, s: 0 };
    if (EDGE.has(t)) { const u = x / CELL - cx, v = z / CELL - cz, m = Math.min(u, 1 - u, v, 1 - v); if (m === u) p.s = 1; else if (m === 1 - u) { p.s = 1; p.x++; } else if (m === v) p.s = 0; else { p.s = 0; p.z++; } }
    else if (PROP.has(t)) { p.x = Math.floor(x / 2); p.z = Math.floor(z / 2); p.s = rot; } else if (t === 'stairs') p.s = (Math.round(yaw / (Math.PI / 2)) + rot + 8) % 4;
    else if (t === 'floor') { if (F(cx, cz, l) && l < 3) p.l = l + 1; else if (!l) { const own = Math.max(cellTop(cx, cz) + 0.3, WATER + 1.1), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => F(cx + a, cz + c, 0)?.y).filter((y) => y !== undefined && y >= own - 0.4 && y - own < 3.2); p.y = near.length ? Math.max(...near) : own; } }
    else if (t === 'roof') p.l = l + 1; else if (t === 'pad') { p.l = 0; p.x = Math.floor(x / CELL - 0.5); p.z = Math.floor(z / CELL - 0.5); p.y = Math.max(cellTop(p.x, p.z, 2) + 0.35, WATER + 0.8); } else if (t === 'perch') { p.l = 0; p.s = rot; p.y = cellTop(cx, cz) - 0.2; }
    return p;
  }
  const edges = (x, z, l) => [E(0, x, z, l), E(1, x, z, l), E(0, x, z + 1, l), E(1, x + 1, z, l)].some(Boolean);
  function why(p, free) {
    if (parts.has(key(p))) return 'Ya hay una pieza ahí'; if (list.filter((q) => q.t === p.t && !q.o).length >= 300) return 'Has llegado al límite de estas piezas'; const l = locate(p);
    if (l.y < -10 && !free) return 'Bajo la bruma no aguanta ninguna construcción'; if (!free && PLACES.some((q) => q.kind !== 'mirador' && Math.hypot(q.x - l.x, q.z - l.z) < q.r + 6)) return 'Aquí no se puede construir: es de otra gente'; if (p.t !== 'floor' && !p.l && l.y < WATER + 0.1) return 'En el agua, pon antes un suelo';
    if (p.t === 'floor' && !p.l && p.y - cellTop(p.x, p.z) > 6) return 'Demasiado alto'; let lo = 1e9; if (p.t === 'floor' && !p.l) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lo = Math.min(lo, groundY((p.x + a) * CELL, (p.z + b) * CELL)); if (p.y - lo > 5.4) return 'El terreno es demasiado empinado'; }
    if (p.t === 'floor' && p.l && !edges(p.x, p.z, p.l - 1) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => F(p.x + a, p.z + b, p.l))) return 'Necesita un muro debajo'; if (p.t === 'roof' && !edges(p.x, p.z, p.l - 1)) return 'El techo necesita un muro debajo'; if (EDGE.has(p.t) && p.l && !F(p.x, p.z, p.l) && !F(p.x - (p.s ? 1 : 0), p.z - (p.s ? 0 : 1), p.l)) return 'Pon antes el suelo de esta planta'; return '';
  }
  const near = (t, pos) => { let best = null, bd = 1e9; for (const p of list) if (p.t === t || (Array.isArray(t) && t.includes(p.t))) { const d = Math.hypot(p.at.x - pos.x, p.at.z - pos.z) + Math.abs(p.at.y - pos.y) * 0.5; if (d < bd) { bd = d; best = p; } } return best && { p: best, d: bd, at: best.at }; };
  return {
    parts, aim, why, near, get list() { return list; }, turn() { rot = (rot + 1) % 4; },
    show(on) { shown = on; for (const t in PIECES) for (const m of meshes[t]) m.visible = on && m.count > 0; },
    ghost(t, pos, yaw, ok, free) { for (const k in ghosts) ghosts[k].visible = k === t; if (!t) return null; const p = aim(t, pos, yaw), l = locate(p), g = ghosts[t], bad = why(p, free); g.position.set(l.x, l.y + 0.02, l.z); g.rotation.y = l.r; gm.color.set(bad || !ok ? 0xe2452c : 0x9bd06a); p.bad = bad; return p; },
    place(p) { delete p.bad; parts.set(key(p), p); redraw(); for (let i = 0; i < 6; i++) fx.dust(p.at.x + (Math.random() - 0.5) * 5, p.at.z + (Math.random() - 0.5) * 5, 0.5); },
    /** Piezas de otras personas en el mismo mundo. */
    guest(o, l) { let n = 0; for (const [k, p] of parts) if (p.o === o) { parts.delete(k); n++; } for (const p of read(l, 900)) { p.o = o; const k = key(p); if (!parts.has(k)) { parts.set(k, p); n++; } } if (n) redraw(); }, set allow(f) { allow = f; },
    removeNear(pos, yaw) { const x = pos.x + Math.sin(yaw) * 3, z = pos.z + Math.cos(yaw) * 3; let best = null, bd = 5.5; for (const p of list) { if (p.o) continue; const d = Math.hypot(p.at.x - x, p.at.z - z) + Math.abs(p.at.y - pos.y) * 0.8 + (p.t === 'floor' ? 1.6 : 0); if (d < bd) { bd = d; best = p; } } if (!best) return null; parts.delete(key(best)); redraw(); return best; },
    remove(p) { parts.delete(key(p)); redraw(); },
    /** Aparta un cuerpo de muros, muebles y postes. */
    push(p, r) {
      if (!list.length || Math.abs(p.x - deck.x) > deck.r + 8 || Math.abs(p.z - deck.z) > deck.r + 8) return; const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), pt = (x, z, m) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { p.x = x + (dx / d) * m; p.z = z + (dz / d) * m; } };
      for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (let l = 0; l < 4; l++) for (const s of [0, 1]) {
        const e = E(s, a, b, l); if (!e || p.y > e.at.y + H - 0.3 || p.y + 1.5 < e.at.y) continue; const x0 = a * CELL, z0 = b * CELL, g = e.o && !allow(e.o) ? 0 : e.t === 'gate' ? 2.35 : e.t === 'door' && r < 0.7 ? 0.88 : 0;
        if (g) { const m = s ? z0 + HC : x0 + HC, q = s ? p.z : p.x, o = q - m; if (Math.abs(o) < g) { if (Math.abs(s ? p.x - x0 : p.z - z0) < 0.5 && Math.abs(o) > g - r * 0.6) { if (s) p.z = m + Math.sign(o) * (g - r * 0.6); else p.x = m + Math.sign(o) * (g - r * 0.6); } continue; } }
        if (s) pt(x0, clamp(p.z, z0, z0 + CELL), r + 0.16); else pt(clamp(p.x, x0, x0 + CELL), z0, r + 0.16);
      }
      for (const q of list) if (PROP.has(q.t) && Math.abs(q.at.y - p.y) < 1.4) pt(q.at.x, q.at.z, r + (q.t === 'forge' ? 1.05 : q.t === 'fire' ? 0.75 : 0.6)); else if (q.t === 'perch' && p.y < q.at.y + 7) for (const u of [-2.3, 2.3]) for (const v of [-2.3, 2.3]) pt(q.at.x + u, q.at.z + v, r + 0.5);
    },
    /** ¿Hay muro o techo en ese punto? Para que la cámara no lo atraviese. */
    solid(p) { if (!list.length || Math.abs(p.x - deck.x) > deck.r || Math.abs(p.z - deck.z) > deck.r) return false; const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL); for (let l = 0; l < 4; l++) { const f = F(cx, cz, l), r = parts.get(`r:${cx},${cz},${l}`); if (f && p.y < f.at.y + 0.1 && p.y > f.at.y - 0.45) return true; if (r && p.y > r.at.y - 0.2 && p.y < r.at.y + 1.5) return true; for (const [s, a, b] of [[0, cx, cz], [1, cx, cz], [0, cx, cz + 1], [1, cx + 1, cz]]) { const e = E(s, a, b, l); if (e && e.t !== 'gate' && p.y > e.at.y && p.y < e.at.y + H && Math.abs(s ? p.x - a * CELL : p.z - b * CELL) < 0.3) return true; } } return false; },
    covered(p) { const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL); for (let l = 0; l < 5; l++) { const r = parts.get(`r:${cx},${cz},${l}`) || (l && F(cx, cz, l)); if (r && r.at.y > p.y + 1.5) return true; } return false; },
    update(dt, pos) { if (list.length && Math.hypot(pos.x - eye.x, pos.z - eye.z) > 55) { eye.x = pos.x; eye.z = pos.z; fill(); } if ((tick += dt) > 0.06) { tick = 0; for (const p of list) if ((p.t === 'fire' || p.t === 'forge') && Math.hypot(p.at.x - pos.x, p.at.z - pos.z) < 60) { if (p.t === 'fire') fx.fire(p.at.x, p.at.y - 0.25, p.at.z, 0.6); else if (Math.random() < 0.3) fx.smoke?.(p.at.x, p.at.y + 4.6, p.at.z); } } },
    dump: () => list.filter((p) => !p.o).map((p) => [p.t, p.x, p.z, p.l, p.s, p.y === undefined ? 0 : +p.y.toFixed(2)]),
    load(l) { parts.clear(); for (const p of read(l, 3000)) parts.set(key(p), p); redraw(); },
  };
}
