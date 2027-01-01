import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './math.js';

/** Colorea por vértice: `f(x, y, z)` devuelve el brillo (1 = tal cual la textura). */
export function paint(geo, f = () => 1, tint = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); for (let k = 0; k < 3; k++) c[i * 3 + k] = v * tint[k]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
/** Proyecta la textura desde el lado al que mira cada cara. `t` = metros por repetición. */
export function boxUV(geo, t) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, u = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c);
    const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) {
      const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k), [s, v] = y > x && y > z ? [X, Z] : x > z ? [Z, Y] : [X, Y];
      u[k * 2] = s / t; u[k * 2 + 1] = v / t;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  return g;
}
/** Hoja o rama: tira doblada que sale del centro y cae. */
function card(L, W, up, droop, seg, y0, ang, r0 = 0.1, shade = 1, roll = 0) {
  const P = [], N = [], U = [], C = [], I = [], ca = Math.cos(ang), sa = Math.sin(ang), cr = Math.cos(roll), sr = Math.sin(roll);
  for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) {
    const t = i / seg, d = r0 + L * t, w = (s * W * cr) / 2, y = y0 + up * t - droop * t * t - Math.abs(s) * 0.06 * W + (s * W * sr) / 2;
    P.push(ca * d - sa * w, y, sa * d + ca * w);
    const n = new THREE.Vector3(ca * 0.55 - sa * s * 0.25, 0.85, sa * 0.55 + ca * s * 0.25).normalize(); N.push(n.x, n.y, n.z);
    U.push((s + 1) / 2, t);
    const v = shade * (0.58 + 0.5 * t); C.push(v, v, v);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g.toNonIndexed();
}
/** Media rama que cuelga de otra: el canto de arriba sigue su curva y las ramillas caen. */
function hang(L, W, up, droop, seg, y0, ang, r0, shade) {
  const P = [], N = [], U = [], C = [], I = [], ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i <= seg; i++) for (const s of [0, 1]) { const t = i / seg, d = r0 + L * t, v = shade * (0.56 + 0.44 * t) * (s ? 0.94 : 1); P.push(ca * (d + s * W * 0.22), y0 + up * t - droop * t * t - s * W, sa * (d + s * W * 0.22)); N.push(ca * 0.72, 0.62, sa * 0.72); U.push(0.5 + 0.5 * s, t); C.push(v, v, v); }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g.toNonIndexed();
}
function trunk(r0, r1, h, bend, seg = 5) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 8, seg, true).translate(0, h / 2 - 0.3, 0), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h, flare = 1 + 0.7 * Math.exp(-Math.max(0, p.getY(i)) * 1.6);
    p.setX(i, p.getX(i) * flare + bend * t * t); p.setZ(i, p.getZ(i) * flare);
    u.setXY(i, u.getX(i) * 2, (u.getY(i) * h) / 2.4);
  }
  g.computeVertexNormals();
  return g;
}
export function pine(lod) {
  // Abeto: pisos de ramas desiguales que salen casi rectas y caen por su peso. De cada una cuelga media rama más: así tiene cuerpo también de lado.
  const list = [], r = seeded(3, 5), LV = lod ? 7 : 15, K = lod ? 4 : 6, H = 17.5;
  for (let l = 0; l < LV; l++) {
    const t = l / (LV - 1), y = 2.5 + (H - 3.3) * t ** 0.95, L = (3.05 * (1 - t) ** 0.82 + 0.42) * (0.86 + 0.26 * r()) * (lod ? 1.14 : 1), sh = 0.68 + 0.36 * t;
    for (let i = 0; i < K; i++) { const q = L * (0.68 + r() * 0.52), a = (i / K) * 6.283 + l * 1.1 + r() * 0.5, up = q * (0.1 + 0.36 * t), dr = q * (0.44 - 0.22 * t), y1 = y + r() * 0.65, s = sh * (0.8 + 0.4 * r()); list.push(card(q, q * (lod ? 1.2 : 0.82) + 0.2, up, dr, lod ? 1 : 2, y1, a, 0.03, s, (r() - 0.5) * 0.7)); if (!lod || (i + l) % 2) list.push(hang(q * 0.95, q * 0.36 + 0.18, up, dr, lod ? 1 : 2, y1, a, 0.03, s * 0.86)); }
  }
  for (let i = 0; i < 3; i++) list.push(card(0.4, 0.9, 1.9, 0, 1, H - 1.3, i * 2.1, 0, 1.1));
  return [['trunk', lod ? far(0.34, 0.07, H - 0.6, BARK) : paint(trunk(0.42, 0.05, H, 0, 6), (x, y) => 0.42 + 0.035 * y)], ['pine', tinted(mergeGeometries(list), [0.74, 0.8, 0.86])]];
}
const tinted = (g, t) => { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t[0], c.getY(i) * t[1], c.getZ(i) * t[2]); return g; };
export function palm(lod) {
  if (lod) return [['trunk', far(0.34, 0.2, 9.4, [1, 0.95, 0.88])], ['palm', mergeGeometries(Array.from({ length: 8 }, (_, i) => card(4.4, 2.3, i % 2 ? 2 : 0.9, i % 2 ? 2.8 : 3.2, 2, 9.1, i * 0.785, 0.05, 0.9)))]];
  const list = [], r = seeded(7, 2), B = 1.1;
  for (let i = 0; i < 12; i++) { const hi = i % 2; list.push(card(4 + r() * 0.8, 1.9, hi ? 2.2 : 0.9, hi ? 2.9 : 3.3, 3, 9.1, (i / 12) * 6.283 + r() * 0.2, 0.05, hi ? 1.05 : 0.8).translate(B, 0, 0)); }
  return [['trunk', paint(trunk(0.38, 0.2, 9.5, B, 7), (x, y) => 0.8 + 0.12 * Math.sin(y * 11), [1, 0.95, 0.88])], ['palm', mergeGeometries(list)]];
}
/* ---------- Selva ---------- */
const box = (geo) => { // recorta la textura de copa por su centro, donde es opaca
  const p = geo.attributes.position, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { u[i * 2] = 0.5 + 0.17 * Math.sin(p.getX(i) * 1.3 + p.getY(i)); u[i * 2 + 1] = 0.5 + 0.17 * Math.sin(p.getZ(i) * 1.3 - p.getY(i)); }
  geo.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return geo;
};
/** Copa: un volumen oscuro por dentro y ramilletes de hojas por fuera. */
function crown(out, [x, y, z], R, H, n, size, r, shade = 1) {
  const inner = box(new THREE.OctahedronGeometry(1, 1).scale(R * 0.66, H * 0.56, R * 0.66).translate(x, y + H * 0.08, z));
  { const p = inner.attributes.position, q = inner.attributes.normal; for (let i = 0; i < p.count; i++) { const dx = (p.getX(i) - x) / R, dy = (p.getY(i) - y) / H, dz = (p.getZ(i) - z) / R, l = Math.hypot(dx, dy, dz) || 1; q.setXYZ(i, dx / l, Math.abs(dy / l) * 0.6 + 0.35, dz / l); } }
  out.push(paint(inner, (a, b) => shade * (0.58 + 0.2 * Math.max(-0.5, (b - y) / H))));
  const N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const v = 1 - (1.86 * (i + 0.5)) / n, a = i * 2.4 + r(), h = Math.sqrt(1 - v * v), s = size * (0.85 + r() * 0.35);
    N.set(Math.cos(a) * h, v, Math.sin(a) * h);
    const cx = x + N.x * R * 0.85, cy = y + N.y * H * 0.85, cz = z + N.z * R * 0.85, roll = r() * 6.283;
    const F = N.clone(); F.y += 0.5; F.normalize();
    A.set(Math.cos(roll), 0.2, Math.sin(roll)).cross(F).normalize(); B.crossVectors(F, A);
    const P = [], C = [], nn = [], c = shade * (0.7 + 0.32 * v + r() * 0.14);
    for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      P.push(cx + (A.x * q + B.x * w) * s, cy + (A.y * q + B.y * w) * s, cz + (A.z * q + B.z * w) * s); C.push(c, c, c); nn.push(N.x, Math.abs(N.y) * 0.6 + 0.35, N.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    out.push(g);
  }
}
/** Liana colgando: dos tiras cruzadas. */
function vines(out, x, y, z, len, w) {
  for (const a of [0, 1.6]) {
    const g = new THREE.PlaneGeometry(w, len).translate(0, y - len / 2, 0).rotateY(a + x).translate(x, 0, z).toNonIndexed();
    g.attributes.normal.array.fill(0.5); out.push(paint(g, () => 0.8));
  }
}
const limb = (a, b, r0, r1) => {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length();
  return new THREE.CylinderGeometry(r1, r0, l, 5, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a).toNonIndexed();
};
const stem = (r0, r1, h, bend, tint) => paint(trunk(r0, r1, h, bend, 4), (x, y) => 0.55 + 0.03 * y, tint);
const far = (r0, r1, h, tint) => paint(new THREE.CylinderGeometry(r1, r0, h, 4, 1, true).translate(0, h / 2 - 0.3, 0), () => 0.6, tint);
const MOSS = [0.82, 0.92, 0.66], PALE = [1.25, 1.2, 1.05];
/** Árbol de dosel: tronco recto, copa a partir de 10 m y lianas. */
export function jungle(lod) {
  const r = seeded(9, 4), leaves = [];
  if (lod) { crown(leaves, [0.3, 13.6, 0], 5, 3.4, 9, 3, r, 0.95); return [['trunk', far(0.6, 0.3, 12.5, MOSS)], ['crown', mergeGeometries(leaves)]]; }
  crown(leaves, [0.4, 15, 0.2], 3.7, 2.3, 17, 1.8, r, 1.05); crown(leaves, [3, 12.8, 1.2], 2.9, 1.8, 13, 1.55, r, 0.92); crown(leaves, [-2.5, 12.6, -1.6], 3.1, 1.8, 13, 1.6, r, 0.9); crown(leaves, [-0.4, 12.9, 3], 2.5, 1.6, 10, 1.5, r, 0.88);
  const hang = []; vines(hang, 2.6, 11.8, 0.6, 7, 1.7); vines(hang, -2.2, 11.6, -1.4, 5.5, 1.5);
  const wood = [stem(0.55, 0.26, 13.4, 0.5, MOSS), ...[[3, 12.6, 1.2], [-2.5, 12.4, -1.6], [-0.4, 12.6, 2.8]].map((e) => paint(limb([0.25, 9.3, 0], e, 0.2, 0.08), () => 0.75, MOSS))];
  return [['trunk', mergeGeometries(wood.map(flat))], ['crown', mergeGeometries(leaves)], ['vine', mergeGeometries(hang)]];
}
const flat = (g) => (g.index ? g.toNonIndexed() : g);
/** Ceiba gigante: raíces en tabla y copa de sombrilla por encima de todas las demás. */
export function kapok(lod) {
  const r = seeded(21, 8), leaves = [];
  if (lod) { crown(leaves, [0, 24.5, 0], 10.5, 3.6, 13, 5.2, r, 1); return [['trunk', far(1.7, 0.75, 24, PALE)], ['crown', mergeGeometries(leaves)]]; }
  crown(leaves, [0, 26.2, 0], 5.8, 2.6, 12, 2.9, r, 1.1);
  const wood = [paint(trunk(1.25, 0.62, 25, 0, 5), (x, y) => 0.62 + 0.012 * y, PALE)], hang = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566 + 0.4, c = Math.cos(a), s = Math.sin(a), y = 23.2 + (i % 2) * 1.2;
    crown(leaves, [c * 7, y, s * 7], 4.6, 2.1, 10, 2.6, r, 0.95);
    wood.push(paint(limb([0, 18.5, 0], [c * 6.4, y - 0.4, s * 6.4], 0.45, 0.16), () => 0.85, PALE));
    vines(hang, c * 5.6, y - 1, s * 5.6, 9 + (i % 3) * 3, 2);
  }
  for (let i = 0; i < 6; i++) { // raíces
    const a = i * 1.047, g = new THREE.BufferGeometry(), w = 0.22;
    const T = [0.5, 5.2, 0], O = [3.5, -0.5, 0], L = [0.5, -0.5, -w * 2], Rr = [0.5, -0.5, w * 2];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...T, ...O, ...L, ...T, ...Rr, ...O], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2.2, 1.3, 0, 0, 0, 0, 2.2, 0, 0, 1.3, 0], 2));
    g.rotateY(a); g.computeVertexNormals(); wood.push(paint(g, (x, y) => 0.55 + 0.07 * y, PALE));
  }
  return [['trunk', mergeGeometries(wood.map(flat))], ['crown', mergeGeometries(leaves)], ['vine', mergeGeometries(hang)]];
}
/** Platanera o heliconia: hojas enormes a ras de suelo. */
export function banana() {
  const r = seeded(6, 6), list = [];
  for (let i = 0; i < 8; i++) { const hi = i % 2; list.push(card(2.5 + r() * 0.7, 1, hi ? 3.3 : 2.1, hi ? 2 : 1.9, 3, 0.15, i * 0.785 + r() * 0.35, 0.05, hi ? 1.15 : 0.85)); }
  return [['banana', mergeGeometries(list)]];
}
/** Nenúfares gigantes del Amazonas, a flote. */
export function lily() {
  const list = [], pad = (x, z, R) => {
    const top = new THREE.CircleGeometry(R, 12).rotateX(-Math.PI / 2).translate(x, 0.04, z), rim = new THREE.CylinderGeometry(R * 1.05, R, 0.16, 12, 1, true).translate(x, 0.1, z);
    list.push(paint(top, () => 1, [0.13, 0.25, 0.06]), paint(rim, () => 1, [0.2, 0.17, 0.07]));
  };
  pad(0, 0, 1.15); pad(2.1, 0.8, 0.85); pad(0.5, 2.1, 0.95); pad(-1.7, 1.2, 0.7);
  list.push(paint(new THREE.ConeGeometry(0.3, 0.4, 7, 1, true).rotateX(Math.PI).translate(1.1, 0.3, -0.9), () => 1, [0.85, 0.45, 0.55]));
  return [['plain', mergeGeometries(list)]];
}
export function rock(detail = 3) {
  const g = new THREE.IcosahedronGeometry(1.5, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Planos cortados a distintas alturas: parece piedra partida, no una bola.
    let k = 1.12;
    for (const [a, b, c, d] of [[0.8, 0.5, 0.3, 1.25], [-0.7, 0.6, 0.4, 1.2], [0.1, 0.95, -0.3, 1.05], [0.3, 0.2, -0.93, 1.2], [-0.5, 0.1, -0.86, 1.28], [-0.2, 0.3, 0.93, 1.22], [0.95, -0.1, -0.3, 1.3], [-0.98, 0.1, -0.1, 1.3]]) { const q = x * a + y * b + z * c; if (q > 0) k = Math.min(k, d / q); }
    k *= 1 + 0.05 * Math.sin(x * 5 + y * 7) * Math.cos(z * 6 - y * 3);
    p.setXYZ(i, x * k, y * k * 0.9 + 0.35, z * k);
  }
  const s = boxUV(g, 2.4); smooth(s);
  return [['rock', paint(s, (x, y) => 0.75 + 0.4 * Math.min(1, Math.max(0, y)), [1.25, 1.2, 1.12])]];
}
/** Normales promediadas por posición (para mallas sin índice). */
export function smooth(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); }
  for (const v of m.values()) v.normalize();
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)); n.setXYZ(i, v.x, v.y, v.z); }
}
export function log() {
  const g = new THREE.CylinderGeometry(0.5, 0.62, 5.4, 10, 3), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 2.2);
  const stub = new THREE.CylinderGeometry(0.12, 0.2, 1.1, 6).translate(0, 0.6, 0).rotateX(0.7).translate(0, 0.9, 0);
  return [['bark', paint(mergeGeometries([g.toNonIndexed(), stub.toNonIndexed()]).rotateZ(Math.PI / 2).translate(0, 0.45, 0), (x, y) => 0.5 + 0.35 * y)]];
}
export function fern(n = 7, L = 1.35, seed = 1) {
  const r = seeded(seed, 9), list = [];
  for (let i = 0; i < n; i++) list.push(card(L * (0.8 + r() * 0.4), L * 0.5, 0.9, 1.05, 2, 0.05, (i / n) * 6.283 + r() * 0.4, 0.02, 1));
  return [['fern', mergeGeometries(list)]];
}
/** Zarza: mata redonda y tupida con las bayas asomando entre las hojas. */
export function bush() {
  const r = seeded(19, 6), leaves = [], berries = []; crown(leaves, [0, 0.5, 0], 0.72, 0.42, 11, 0.86, r, 0.92); crown(leaves, [0.52, 0.34, 0.3], 0.42, 0.26, 6, 0.66, r, 0.8); crown(leaves, [-0.42, 0.36, -0.42], 0.44, 0.26, 6, 0.66, r, 0.8);
  for (let i = 0; i < 15; i++) { const a = i * 2.4, e = 0.12 + ((i * 7) % 5) * 0.22, k = 1.02 + r() * 0.12; berries.push(new THREE.IcosahedronGeometry(0.052 + r() * 0.02, 0).translate(Math.cos(a) * Math.cos(e) * k, 0.46 + Math.sin(e) * 0.68, Math.sin(a) * Math.cos(e) * k)); }
  return [['leafy', mergeGeometries(leaves)], ['plain', paint(mergeGeometries(berries), () => 1, [0.5, 0.015, 0.05])]];
}
export function egg() {
  const spots = (x, y, z) => (Math.sin(x * 13 + y * 9) * Math.sin(z * 14 - y * 7) > 0.35 ? 0.42 : 0.95);
  const list = [[0, 0], [0.55, 0.25], [-0.2, 0.58]].map(([x, z], i) => paint(new THREE.SphereGeometry(0.36, 9, 7).scale(1, 1.35, 1).rotateZ((i - 1) * 0.25).translate(x - 0.1, 0.55, z - 0.25), spots, [0.8, 0.72, 0.55]));
  const nest = new THREE.TorusGeometry(0.95, 0.27, 5, 11).rotateX(Math.PI / 2).translate(0, 0.18, 0), u = nest.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i));
  return [['plain', mergeGeometries(list)], ['bark', paint(nest, () => 0.85, [1, 0.85, 0.6])]];
}
/** Mata de hierba: siete briznas finas; la posición la pone la tarjeta gráfica. */
export function grassField(count, area) {
  const g = new THREE.InstancedBufferGeometry(), P = [], C = [], U = [], I = [], r = seeded(11, 4);
  for (let q = 0; q < 2; q++) { // dos tarjetas cruzadas con matas finas
    const a = q * 1.75 + 0.2, c = Math.cos(a) * 0.46, s = Math.sin(a) * 0.46, h = q ? 0.6 : 0.7, k = q * 4, lx = -Math.sin(a) * 0.1, lz = Math.cos(a) * 0.1;
    for (const [e, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { P.push(e * c + lx * y, y * h, e * s + lz * y); U.push((e + 1) / 2, y); const v = 0.5 + 0.75 * y; C.push(v, v, v); } I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const o = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) o.set([r() * area, r() * area, r() * 6.283, r()], i * 4);
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count;
  return g;
}

/** Peñasco: varias rocas grandes encajadas, medio hundidas en la ladera. */
export function boulder() {
  const L = [[0, 0, 0, 1.75, 1.35, 0], [2.7, -0.35, 0.9, 1.05, 0.95, 1.9], [-1.9, -0.3, 1.9, 0.85, 0.8, 4.1], [0.7, -0.5, -2.7, 0.7, 0.62, 2.7], [-2.7, -0.45, -1.1, 0.55, 0.5, 5.2]];
  return [['rock', boxUV(mergeGeometries(L.map(([x, y, z, s, h, a], i) => { const g = rock(i ? 1 : 2)[0][1].clone(); g.rotateY(a).scale(s, h, s).translate(x, y, z); return g; })), 3.4)]];
}
/** Cantos sueltos del suelo. */
export function pebble() {
  const r = seeded(8, 21), list = []; for (let i = 0; i < 7; i++) { const s = 0.07 + r() ** 2 * 0.24, a = r() * 6.283, d = 0.3 + r() * 2.1; const g = rock(1)[0][1].clone(); g.scale(s, s * (0.55 + r() * 0.35), s).rotateY(r() * 6.283).translate(Math.cos(a) * d, -s * 0.35, Math.sin(a) * d); list.push(g); }
  return [['rock', boxUV(mergeGeometries(list), 1.6)]];
}
/** Flores del prado: ramilletes de tallo fino; el color lo decide el sombreador por manchas. */
export function flowerField(count, area) {
  const P = [], C = [], r = seeded(41, 7), g = new THREE.InstancedBufferGeometry();
  for (let f = 0; f < 6; f++) {
    const a = r() * 6.283, d = r() * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.3 + r() * 0.3, R = 0.034 + r() * 0.022, tx = (r() - 0.5) * 0.14, tz = (r() - 0.5) * 0.14, X = x + tx, Z = z + tz;
    P.push(x - 0.007, 0, z, x + 0.007, 0, z, X, h, Z); C.push(0.05, 0.1, 0.02, 0.05, 0.1, 0.02, 0.1, 0.19, 0.04);
    for (let k = 0; k < 5; k++) { const u = k * 1.2566 + a, v = u + 0.95, e = 0.012 + r() * 0.012; P.push(X, h, Z, X + Math.cos(u) * R, h + e, Z + Math.sin(u) * R, X + Math.cos(v) * R, h + e, Z + Math.sin(v) * R); C.push(0.8, 0.62, 0.16, 1, 1, 1, 1, 1, 1); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * area, r() * area, r() * 6.283, r()], i * 4); g.setAttribute('aOff', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count; return g;
}

/** Sotobosque: matas que se reparten solas alrededor de la cámara, sin coste para el procesador. */
export function coverField(kind, count, area, seed = 5) {
  const r = seeded(seed, 13), list = [];
  if (kind === 'fern') for (let i = 0; i < 6; i++) list.push(card(1.25 * (0.8 + r() * 0.4), 0.62, 0.9, 1.05, 2, 0.05, (i / 6) * 6.283 + r() * 0.5, 0.02, 1));
  else for (let i = 0; i < 6; i++) list.push(card(1.05 + r() * 0.5, 0.5, i % 2 ? 1.25 : 0.7, 1.25, 2, 0.1, i * 1.047 + r() * 0.5, 0.03, i % 2 ? 1.1 : 0.8));
  const b = mergeGeometries(list), g = new THREE.InstancedBufferGeometry(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); if (b.index) g.setIndex(b.index);
  const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([r() * area, r() * area, r() * 6.283, r()], i * 4); g.setAttribute('aOff', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count; return g;
}

/* ---------- Otras zonas del mundo ---------- */
const merged = (list) => mergeGeometries(list.map(flat));
const BARK = [1, 0.95, 0.85], DRY = [1.15, 1.02, 0.86], BURNT = [0.55, 0.5, 0.48];
/** Roble: copa redonda y ancha. */
export function oak(lod) {
  const r = seeded(31, 4), leaves = [];
  if (lod) { crown(leaves, [0, 8.4, 0], 4.7, 3.6, 13, 2.7, r, 1); return [['trunk', far(0.55, 0.3, 6.8, BARK)], ['leafy', mergeGeometries(leaves)]]; }
  const L = [[0.2, 10.6, 0.1, 2.7, 2, 15], [2.9, 8.7, 0.8, 2.3, 1.6, 12], [-2.6, 9, -1.2, 2.4, 1.7, 12], [0.4, 8.4, -3, 2.1, 1.5, 11], [-1, 8.2, 2.9, 2.2, 1.5, 11], [3.4, 6.5, -1.9, 1.5, 1.05, 8], [-3.5, 6.7, 1.3, 1.6, 1.1, 8]];
  for (const [x, y, z, R, H, n] of L) crown(leaves, [x, y, z], R, H, n, 1.5, r, 0.78 + 0.028 * y);
  return [['trunk', merged([stem(0.6, 0.3, 7.6, 0.3, BARK), paint(limb([0.3, 7.25, 0], [0.1, 10.7, 0.1], 0.3, 0.07), () => 0.8, BARK), ...L.slice(1).map(([x, y, z], i) => paint(limb([0.05, 3.2 + (i % 3) * 0.9, 0], [x * 0.86, y - 0.3, z * 0.86], 0.2, 0.06), () => 0.8, BARK))])], ['leafy', mergeGeometries(leaves)]];
}
/** Acacia: sombrilla plana de la sabana. */
export function acacia(lod) {
  const r = seeded(14, 7), leaves = [];
  if (lod) { crown(leaves, [0, 7, 0], 4.8, 0.9, 9, 2.4, r, 1); return [['trunk', far(0.32, 0.2, 6.6, DRY)], ['leafy', mergeGeometries(leaves)]]; }
  const tips = [[2.7, 7, 0.4], [-1.9, 7.5, 1.7], [0.5, 6.9, -2.6], [0.4, 7.9, 0.2]];
  for (const p of tips) crown(leaves, p, 2.8, 0.55, 15, 1.3, r, 1.02);
  return [['trunk', merged([stem(0.38, 0.22, 4, 0.5, DRY), ...tips.map((e) => paint(limb([0.42, 3.3, 0], [e[0], e[1] - 0.2, e[2]], 0.19, 0.07), () => 0.8, DRY))])], ['leafy', mergeGeometries(leaves)]];
}
/** Baobab: tronco barrigudo y ramas cortas. */
export function baobab(lod) {
  const r = seeded(17, 3), leaves = [], tips = Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.3; return [Math.cos(a) * 4.6, 13 + (i % 3) * 1.3, Math.sin(a) * 4.6]; });
  if (lod) { crown(leaves, [0, 14, 0], 6, 2, 10, 2.8, r, 0.95); return [['trunk', far(2.9, 1.5, 12, DRY)], ['leafy', mergeGeometries(leaves)]]; }
  const body = new THREE.CylinderGeometry(1, 1, 12, 14, 7, true).translate(0, 5.6, 0), p = body.attributes.position, u = body.attributes.uv;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / 11.6, k = (3 - 1.5 * t * t + 0.35 * Math.sin(t * 5)) * (1 + 0.05 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 7)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); u.setXY(i, u.getX(i) * 6, y / 2.4); }
  body.computeVertexNormals();
  for (const e of tips) crown(leaves, e, 1.9, 0.9, 6, 1.35, r, 0.95);
  return [['trunk', merged([paint(body, (x, y) => 0.62 + 0.03 * y, DRY), ...tips.map((e) => paint(limb([e[0] * 0.24, 10.6, e[2] * 0.24], e, 0.75, 0.16), () => 0.85, DRY))])], ['leafy', mergeGeometries(leaves)]];
}
/** Mangle: se sostiene sobre raíces zancudas. */
export function mangrove(lod) {
  const r = seeded(8, 21), leaves = [];
  if (lod) { crown(leaves, [0, 7.6, 0], 3.9, 2.4, 8, 2.6, r, 0.85); return [['trunk', far(0.9, 0.25, 7, MOSS)], ['crown', mergeGeometries(leaves)]]; }
  crown(leaves, [0.3, 8.6, 0], 3.1, 1.8, 9, 1.9, r, 0.95); crown(leaves, [1.9, 7, 1.5], 2.2, 1.4, 7, 1.6, r, 0.85); crown(leaves, [-1.8, 7.2, -1.2], 2.4, 1.4, 7, 1.6, r, 0.85);
  const wood = [paint(limb([0, 2.2, 0], [0.3, 8.4, 0], 0.34, 0.16), () => 0.75, MOSS), paint(limb([0.1, 4.6, 0], [1.8, 6.9, 1.4], 0.16, 0.07), () => 0.75, MOSS), paint(limb([0.1, 5, 0], [-1.7, 7, -1.1], 0.16, 0.07), () => 0.75, MOSS)], hang = [];
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + r() * 0.4, c = Math.cos(a), s = Math.sin(a), R = 1.4 + r() * 0.7, h = 2.2 + r() * 0.7; wood.push(paint(limb([0, h, 0], [c * R * 0.6, h * 0.72, s * R * 0.6], 0.13, 0.11), () => 0.65, MOSS), paint(limb([c * R * 0.6, h * 0.72, s * R * 0.6], [c * R, -2.2, s * R], 0.11, 0.09), () => 0.5, MOSS)); }
  vines(hang, 1.6, 7, 1.2, 3.6, 1.2); vines(hang, -1.6, 7, -1, 3, 1.2);
  return [['trunk', merged(wood)], ['crown', mergeGeometries(leaves)], ['vine', mergeGeometries(hang)]];
}
/** Árbol muerto. */
export function dead(lod) {
  if (lod) return [['trunk', far(0.36, 0.08, 7.5, BURNT)]];
  const r = seeded(4, 40), wood = [stem(0.42, 0.13, 7.4, 0.5, BURNT)];
  for (let i = 0; i < 7; i++) { const a = i * 2.2, y = 2.8 + i * 0.62, L = 2.3 - i * 0.2, b = 0.5 * (y / 7.4) ** 2, e = [b + Math.cos(a) * L, y + 1 + r() * 0.6, Math.sin(a) * L]; wood.push(paint(limb([b, y, 0], e, 0.13, 0.05), () => 0.8, BURNT), paint(limb(e, [e[0] + Math.cos(a + 0.8) * 0.8, e[1] + 0.8, e[2] + Math.sin(a + 0.8) * 0.8], 0.05, 0.02), () => 0.8, BURNT)); }
  return [['trunk', merged(wood)]];
}
/** Cactus saguaro. */
export function cactus() {
  const P = [], C = [], I = [], r = seeded(6, 12), v = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), put = (x, y, z, c) => { P.push(x, y, z); C.push(...c); return P.length / 3 - 1; };
  /** Columna acanalada que sigue una curva, con cúpula y espinas en las aristas. */
  const column = (pts, R, ribs, seg) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), L = curve.getLength(), n = ribs * 2, rows = []; u.set(1, 0, 0);
    for (let k = 0; k <= seg + 3; k++) {
      const cap = Math.max(0, k - seg) / 3, f = Math.min(1, k / seg), q = cap ? Math.cos(cap * 1.5) : 0.86 + 0.14 * Math.min(1, f * 5) + 0.04 * Math.sin(f * 9 + R * 40); curve.getPointAt(f, v); curve.getTangentAt(f, t); w.crossVectors(t, u).normalize(); u.crossVectors(w, t).normalize(); v.addScaledVector(t, Math.sin(cap * 1.5) * R * 1.05); const row = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283, top = i % 2 === 0, e = R * q * (top ? 1.1 : 0.84), cork = Math.max(0, 1 - f * L * 1.6) * (R > 0.3 ? 1 : 0), m = (top ? 1.18 : 0.5) * (0.8 + 0.3 * f + 0.12 * r()), x = v.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * e, y = v.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * e, z = v.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * e;
        row.push(put(x, y, z, [(0.15 + 0.14 * cork) * m, (0.205 - 0.02 * cork) * m, (0.1 - 0.01 * cork) * m]));
        if (top && k < seg + 2 && k > 0) { const dx = (x - v.x) * 0.34, dy = (y - v.y) * 0.34, dz = (z - v.z) * 0.34, c = [0.62, 0.55, 0.36]; for (const s of [-1, 1]) { const o = put(x + t.x * 0.05, y + t.y * 0.05, z + t.z * 0.05, c); put(x - t.x * 0.05, y - t.y * 0.05, z - t.z * 0.05, c); put(x + dx + t.x * 0.12 * s, y + dy + t.y * 0.12 * s, z + dz + t.z * 0.12 * s, c); I.push(o, o + 1, o + 2); } }
      }
      if (k) { const b = rows[k - 1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(b[i], row[i], b[j], b[j], row[i], row[j]); } } rows.push(row);
    }
    curve.getPointAt(1, v); return [v.x, v.y + R * 1.02, v.z];
  };
  const tips = [column([[0, -0.4, 0], [0.03, 1.6, 0.02], [-0.02, 4.5, 0]], 0.37, 11, 6), column([[0.2, 1.75, 0.02], [0.72, 1.82, 0.08], [0.95, 2.25, 0.1], [0.97, 3.5, 0.1]], 0.23, 8, 6), column([[-0.2, 2.35, -0.04], [-0.64, 2.42, -0.15], [-0.84, 2.8, -0.2], [-0.86, 3.75, -0.2]], 0.21, 8, 6)];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals();
  const bloom = tips.flatMap(([x, y, z], k) => Array.from({ length: k ? 2 : 4 }, (_, i) => { const a = i * 1.9 + k; return paint(new THREE.ConeGeometry(0.085, 0.16, 6, 1, true).rotateX(Math.PI).translate(x + Math.cos(a) * 0.12, y + 0.02, z + Math.sin(a) * 0.12), (X, Y) => 0.75 + (Y - y) * 3, [0.85, 0.5, 0.36]); }));
  return [['plain', merged([g, ...bloom])]];
}
/** Costillar y calavera de un gigante. */
export function bones() {
  const B = [0.72, 0.64, 0.48], list = [];
  for (let i = 0; i < 6; i++) { const R = 1.5 - Math.abs(i - 2) * 0.17; for (const s of [0, Math.PI]) list.push(paint(new THREE.TorusGeometry(R, 0.085, 5, 8, 1.35).rotateZ(1.57 - 0.1).rotateY(s).translate(0, 0.55, i * 0.72 - 1.9), (x, y) => 0.6 + 0.2 * y, B)); }
  list.push(paint(new THREE.CylinderGeometry(0.13, 0.1, 6, 6).rotateX(1.57).translate(0, 2, -0.4), () => 0.9, B), paint(new THREE.IcosahedronGeometry(0.62, 1).scale(0.8, 0.75, 1.3).translate(0, 0.55, 3), () => 0.95, B), paint(new THREE.BoxGeometry(0.62, 0.3, 1).translate(0, 0.35, 3.7), () => 0.85, B));
  for (const s of [-1, 1]) list.push(paint(new THREE.IcosahedronGeometry(0.17, 0).translate(s * 0.36, 0.75, 3.45), () => 0.06, B));
  return [['plain', merged(list)]];
}
/** Termitero de tierra roja. */
export function termite() {
  const list = [[0, 0, 3.4, 0.9], [0.8, 0.3, 2, 0.6], [-0.6, 0.5, 2.4, 0.6], [0.1, -0.8, 1.7, 0.6]].map(([x, z, h, R]) => { const g = new THREE.CylinderGeometry(0.14, R, h, 8, 4).translate(x, h / 2 - 0.2, z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.09 * Math.sin(p.getY(i) * 6 + i), p.getY(i), p.getZ(i) + 0.09 * Math.cos(p.getY(i) * 5 + i * 2)); return boxUV(g, 1.6); });
  const g = mergeGeometries(list); g.computeVertexNormals(); return [['rock', paint(g, (x, y) => 0.6 + 0.15 * y, [2.1, 1.05, 0.55])]];
}
/** Cristales en punta. `c` = color. */
export function crystal(c = [0.12, 0.5, 0.62]) {
  const r = seeded(2, 12), list = [];
  for (let i = 0; i < 7; i++) { const h = i ? 0.9 + r() * 1.3 : 2.7, R = h * 0.17, a = i * 1.05, t = i ? 0.45 + r() * 0.25 : 0.08; list.push(mergeGeometries([new THREE.CylinderGeometry(R, R * 0.8, h, 6, 1).translate(0, h / 2, 0).toNonIndexed(), new THREE.ConeGeometry(R, R * 1.7, 6, 1).translate(0, h + R * 0.85, 0).toNonIndexed()]).rotateZ(-t).rotateY(-a).translate(Math.cos(a) * (i ? 0.35 : 0), -0.15, Math.sin(a) * (i ? 0.35 : 0))); }
  const g = mergeGeometries(list); g.computeVertexNormals(); return [['crystal', paint(g, (x, y) => 0.5 + 0.35 * y, c)]];
}
export const ember = () => crystal([0.75, 0.14, 0.03]);
/** Juncos de la orilla. */
export function reed() {
  const r = seeded(5, 5), list = [];
  for (let i = 0; i < 12; i++) list.push(card(0.35 + r() * 0.5, 0.16, 2 + r() * 0.9, 0.3, 2, 0, i * 2.4, 0.05 + r() * 0.4, 1.15));
  return [['banana', mergeGeometries(list)]];
}
/** Setas rojas. */
export function mushroom() {
  return [['plain', merged([[0, 0, 0.34, 0.21], [0.27, 0.1, 0.24, 0.15], [-0.15, 0.25, 0.2, 0.12], [-0.22, -0.13, 0.27, 0.16], [0.12, -0.27, 0.16, 0.1]].flatMap(([x, z, h, R]) => [paint(new THREE.CylinderGeometry(R * 0.25, R * 0.36, h, 7).translate(x, h / 2, z), () => 1, [0.75, 0.68, 0.55]), paint(new THREE.SphereGeometry(R, 10, 5, 0, 6.283, 0, 1.6).scale(1, 0.72, 1).translate(x, h - 0.04, z), (X, Y, Z) => 0.72 + 0.5 * Math.min(1, Math.hypot(X - x, Z - z) / R) + 0.12 * Math.sin(X * 23) * Math.sin(Z * 21), [0.27, 0.15, 0.075])]))]];
}
/** Estrella de mar y caracola. */
export function shell() {
  const list = []; for (let i = 0; i < 5; i++) { const a = i * 1.2566; list.push(paint(new THREE.ConeGeometry(0.13, 0.55, 4).rotateZ(-1.57).translate(0.27, 0.06, 0).rotateY(a), () => 1, [0.85, 0.3, 0.12])); }
  for (let i = 0; i < 6; i++) list.push(paint(new THREE.SphereGeometry(0.24 - i * 0.035, 7, 5).translate(1.1 + i * 0.13, 0.16, 0.5 + i * 0.05), () => 1 - i * 0.06, [0.9, 0.72, 0.6]));
  return [['plain', merged(list)]];
}
