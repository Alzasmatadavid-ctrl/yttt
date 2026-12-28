import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './util.js';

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
function card(L, W, up, droop, seg, y0, ang, r0 = 0.1, shade = 1) {
  const P = [], N = [], U = [], C = [], I = [], ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) {
    const t = i / seg, d = r0 + L * t, w = (s * W) / 2, y = y0 + up * t - droop * t * t - Math.abs(s) * 0.06 * W;
    P.push(ca * d - sa * w, y, sa * d + ca * w);
    const n = new THREE.Vector3(ca * 0.55 - sa * s * 0.25, 0.85, sa * 0.55 + ca * s * 0.25).normalize(); N.push(n.x, n.y, n.z);
    U.push((s + 1) / 2, t);
    const v = shade * (0.5 + 0.6 * t); C.push(v, v, v);
  }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g.toNonIndexed();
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
export function pine() {
  const list = [], r = seeded(3, 5);
  for (let l = 0; l < 7; l++) {
    const t = l / 6, y = 2.6 + 7.4 * t, L = 3.7 - 2.6 * t;
    for (let i = 0; i < 6; i++) list.push(card(L * (0.85 + r() * 0.3), L * 1.05, 0.35, L * 0.4, 2, y + r() * 0.6, (i / 6) * 6.283 + l * 0.9 + r() * 0.3, 0.05, 0.75 + 0.35 * t));
  }
  for (let i = 0; i < 3; i++) list.push(card(0.7, 1.1, 2.3, 0, 1, 10, i * 2.1, 0, 1.1));
  return [['bark', paint(trunk(0.42, 0.1, 11.4, 0), (x, y) => 0.55 + 0.05 * y)], ['pine', mergeGeometries(list)]];
}
export function palm() {
  const list = [], r = seeded(7, 2), B = 1.1;
  for (let i = 0; i < 12; i++) { const hi = i % 2; list.push(card(4 + r() * 0.8, 1.9, hi ? 2.2 : 0.9, hi ? 2.9 : 3.3, 3, 9.1, (i / 12) * 6.283 + r() * 0.2, 0.05, hi ? 1.05 : 0.8).translate(B, 0, 0)); }
  return [['bark', paint(trunk(0.38, 0.2, 9.5, B, 7), (x, y) => 0.8 + 0.12 * Math.sin(y * 11), [1, 0.95, 0.88])], ['palm', mergeGeometries(list)]];
}
export function rock() {
  const g = new THREE.IcosahedronGeometry(1.5, 3), p = g.attributes.position;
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
export function bush() {
  const leaves = fern(10, 1.5, 4)[0][1], berries = [];
  for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.35 + (i % 4) * 0.17; berries.push(new THREE.IcosahedronGeometry(0.12, 0).translate(Math.cos(a) * d, 0.72 + 0.16 * Math.sin(i * 1.9), Math.sin(a) * d)); }
  return [['fern', leaves], ['plain', paint(mergeGeometries(berries), () => 1, [0.62, 0.025, 0.05])]];
}
export function egg() {
  const spots = (x, y, z) => (Math.sin(x * 13 + y * 9) * Math.sin(z * 14 - y * 7) > 0.35 ? 0.42 : 0.95);
  const list = [[0, 0], [0.55, 0.25], [-0.2, 0.58]].map(([x, z], i) => paint(new THREE.SphereGeometry(0.36, 9, 7).scale(1, 1.35, 1).rotateZ((i - 1) * 0.25).translate(x - 0.1, 0.55, z - 0.25), spots, [0.8, 0.72, 0.55]));
  const nest = new THREE.TorusGeometry(0.95, 0.27, 5, 11).rotateX(Math.PI / 2).translate(0, 0.18, 0), u = nest.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i));
  return [['plain', mergeGeometries(list)], ['bark', paint(nest, () => 0.85, [1, 0.85, 0.6])]];
}
/** Mata de hierba: cinco briznas; la posición la pone la tarjeta gráfica. */
export function grassField(count, area) {
  const g = new THREE.InstancedBufferGeometry(), P = [], C = [], r = seeded(11, 4);
  for (let b = 0; b < 5; b++) {
    const a = r() * 6.283, x = (r() - 0.5) * 0.55, z = (r() - 0.5) * 0.55, h = 0.45 + r() * 0.4, w = 0.05, lx = (r() - 0.5) * 0.35, lz = (r() - 0.5) * 0.35;
    P.push(x - Math.cos(a) * w, 0, z - Math.sin(a) * w, x + Math.cos(a) * w, 0, z + Math.sin(a) * w, x + lx, h, z + lz);
    C.push(0.045, 0.075, 0.018, 0.045, 0.075, 0.018, 0.23, 0.31, 0.08);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const o = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) o.set([r() * area, r() * area, r() * 6.283, r()], i * 4);
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count;
  return g;
}
