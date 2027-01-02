import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, paint } from './shapes.js';
import { noise } from './terrain.js';

/* Caja de herramientas para edificios: piezas simples, unidas por material en una sola malla.
   Cada obra guarda además dónde se pisa (suelos) y contra qué se choca (sólidos). */
/* Material de escalada de cada pieza (ver holds.js). */
const MAT = { stone: 1, mason: 0, wood: 7, post: 8, straw: 6, cloth: 14, window: 12, rock: 16 };
const T = { stone: 5, mason: 4, wood: 2.4, post: 2.4, solid: 1, straw: 3, cloth: 2, glow: 1, window: 1 };
export class Kit {
  constructor(x = 0, y = 0, z = 0, ry = 0) { this.o = [x, y, z, ry]; this.parts = {}; this.floors = []; this.solids = []; this.lights = []; this.m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); this.stack = []; this.c = Math.cos(ry); this.s = Math.sin(ry); }
  /** Llama de k metros de alto: la dibuja llamas.js. */
  flame(x, y, z, k = 1, w = 1) { const [a, b] = this.world(x, z); (this.flames ||= []).push({ x: a, y: this.o[1] + y, z: b, k, w }); return this; }
  world(x, z) { return [this.o[0] + x * this.c + z * this.s, this.o[2] - x * this.s + z * this.c]; }
  add(mat, geo, tint = [1, 1, 1], shade) { mat = this.alias?.[mat] || mat; const g = paint(geo.index ? geo.toNonIndexed() : geo, shade || (() => 1), tint); if (!g.attributes.uv) boxUV(g, T[mat] || 3); g.applyMatrix4(this.m); (this.parts[mat] ||= []).push(g); return this; }
  /** Bloque: ancho, alto y fondo; `y` es la base. `bat` = cuánto se ensancha abajo. */
  box(mat, w, h, d, x, y, z, { ry = 0, rx = 0, rz = 0, bat = 0, tint, solid = false, floor = false, seg = 1, rough = 0, ao = 0.35 } = {}) {
    mat = this.alias?.[mat] || mat; const g = new THREE.BoxGeometry(w, h, d, seg, seg, 1).translate(0, h / 2, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = 1 - p.getY(i) / h; if (bat) { p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * bat * t); p.setZ(i, p.getZ(i) + Math.sign(p.getZ(i)) * bat * t); } if (rough) { const n = (q) => (noise(p.getX(i) * 0.9 + q + x, p.getY(i) * 0.9 + p.getZ(i) + z) - 0.5) * rough; p.setXYZ(i, p.getX(i) + n(3), p.getY(i) + n(19), p.getZ(i) + n(41)); } }
    const f = boxUV(g, T[mat] || 3); f.computeVertexNormals(); f.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z); this.add(mat, f, tint, (a, b) => 1 - ao * (1 - Math.min(1, (b - y) / Math.min(h, 14))));
    if (solid) { const [wx, wz] = this.world(x, z); this.solids.push({ x: wx, z: wz, w: w / 2 + bat * 0.6, d: d / 2 + bat * 0.6, ry: this.o[3] + ry, y0: this.o[1] + y - 1, y1: this.o[1] + y + h - 0.4, b: this.o[1] + y, t: this.o[1] + y + h, m: MAT[mat] ?? 15 }); }
    if (floor) this.floor(x, z, w / 2, d / 2, y + h, ry); return this;
  }
  /** Cilindro o cono: radios abajo y arriba. */
  cyl(mat, r0, r1, h, x, y, z, { n = 16, tint, solid = false, floor = false, open = false, seg = 1, rx = 0, rz = 0, ry = 0, ao = 0.35 } = {}) {
    mat = this.alias?.[mat] || mat; const g = new THREE.CylinderGeometry(r1, r0, h, n, seg, open).translate(0, h / 2, 0).toNonIndexed(), u = g.attributes.uv, k = T[mat] || 3, gp = g.attributes.position, gn = g.attributes.normal; for (let i = 0; i < u.count; i++) if (Math.abs(gn.getY(i)) > 0.98) u.setXY(i, gp.getX(i) / k, gp.getZ(i) / k); else u.setXY(i, u.getX(i) * Math.max(1, Math.round((6.283 * Math.max(r0, r1)) / k)), (u.getY(i) * h) / k);
    if (n <= 8) g.computeVertexNormals(); g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z); this.add(mat, g, tint, (a, b) => 1 - ao * (1 - Math.min(1, (b - y) / Math.min(h, 14))));
    if (solid) { const [wx, wz] = this.world(x, z); this.solids.push({ x: wx, z: wz, r: Math.max(r0, r1) * 0.96, y0: this.o[1] + y - 1, y1: this.o[1] + y + h - 0.4, r0, r1, b: this.o[1] + y, t: this.o[1] + y + h, m: MAT[mat] ?? 15 }); }
    if (floor) this.disc(x, z, r1, y + h); return this;
  }
  floor(x, z, hw, hd, y, ry = 0) { const [wx, wz] = this.world(x, z); this.floors.push({ x: wx, z: wz, w: hw, d: hd, ry: this.o[3] + ry, y: this.o[1] + y }); return this; }
  disc(x, z, r, y) { const [wx, wz] = this.world(x, z); this.floors.push({ x: wx, z: wz, rr: r, y: this.o[1] + y }); return this; }
  /** Rampa pisable entre dos alturas a lo largo de z local. */
  ramp(x, z0, z1, hw, y0, y1, ry = 0) { const cx = x, cz = (z0 + z1) / 2, [wx, wz] = this.world(cx, cz); this.floors.push({ x: wx, z: wz, w: hw, d: Math.abs(z1 - z0) / 2, ry: this.o[3] + ry, y: this.o[1] + (y0 + y1) / 2, k: (y1 - y0) / (z1 - z0) }); return this; }
  stairs(mat, w, x, z0, z1, y0, y1, o = {}) { const n = Math.max(2, Math.round(Math.abs(y1 - y0) / 0.42)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, z = z0 + (z1 - z0) * t, h = y0 + (y1 - y0) * ((i + 1) / n); this.box(mat, w * (1 - 0.03 * ((i * 7) % 3)), Math.max(0.5, o.full ? h - Math.min(y0, y1) + 0.6 : 0.9), Math.abs(z1 - z0) / n + 0.12, x, o.full ? Math.min(y0, y1) - 0.6 : h - 0.9, z, { tint: o.tint, ao: 0 }); } return this.ramp(x, z0, z1, w / 2, y0, y1); }
  /** Arco apuntado: hueco de w × h en un muro de grosor d. */
  arch(mat, w, h, d, x, y, z, { ry = 0, tint, t = 1.2 } = {}) {
    mat = this.alias?.[mat] || mat; const n = 8, m = new Kit(); for (const s of [-1, 1]) { m.box(mat, t, h * 0.6, d, s * (w / 2 + t / 2), 0, 0, { tint, ao: 0 }); for (let i = 0; i < n / 2; i++) { const a = (i / (n / 2)) * 1.25, b = ((i + 1) / (n / 2)) * 1.25, P = (q) => [s * (w / 2) * Math.cos(q) * (1 - 0.05 * q), h * 0.6 + Math.sin(q) * h * 0.42], [x0, y0] = P(a), [x1, y1] = P(b), l = Math.hypot(x1 - x0, y1 - y0); m.box(mat, t, l + 0.3, d, x0 + s * t * 0.45, y0, 0, { rz: -Math.atan2(x1 - x0, y1 - y0), tint, ao: 0 }); } }
    const g = m.parts[mat].map((q) => q.rotateY(ry).translate(x, y, z)); for (const q of g) { q.applyMatrix4(this.m); (this.parts[mat] ||= []).push(q); } return this;
  }
  limb(mat, a, b, r0, r1, { n = 6, tint } = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n, 1).translate(0, l / 2, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, (u.getY(i) * l) / 2.4); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); return this.add(mat, g, tint); }
  light(x, y, z, color, size) { const [wx, wz] = this.world(x, z); this.lights.push({ x: wx, y: this.o[1] + y, z: wz, color, size }); return this; }
  /** Une todo y devuelve un grupo listo para la escena. */
  build(mats, { shadow = true, far = 0 } = {}) {
    const g = new THREE.Group(); for (const k in this.parts) { const q = mergeGeometries(this.parts[k].map((p) => { for (const n of Object.keys(p.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) p.deleteAttribute(n); return p; })); q.computeBoundingSphere(); const m = new THREE.Mesh(q, mats[k]); m.castShadow = shadow && k !== 'glow' && k !== 'window'; m.receiveShadow = true; m.layers.enable(1); g.add(m); }
    this.parts = {}; return g;
  }
}
/** Altura de un suelo en un punto, o undefined si queda fuera. */
export function floorAt(f, x, z) {
  const dx = x - f.x, dz = z - f.z; if (f.rr) return dx * dx + dz * dz < f.rr * f.rr ? f.y : undefined;
  const c = Math.cos(f.ry), s = Math.sin(f.ry), u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) > f.w || Math.abs(v) > f.d) return undefined; return f.y + (f.k ? f.k * v : 0) + (f.f ? f.f(u, v) : 0);
}
/** Aparta un cuerpo de radio r de un sólido. Devuelve true si chocó. */
export function pushOut(q, p, r) {
  if (p.y > q.y1 || p.y + (p.tall || 1.6) < q.y0) return false; const dx = p.x - q.x, dz = p.z - q.z;
  if (q.r) { const d = Math.hypot(dx, dz), m = q.r + r; if (d >= m || d < 1e-5) return false; p.x = q.x + (dx / d) * m; p.z = q.z + (dz / d) * m; return true; }
  const c = Math.cos(q.ry), s = Math.sin(q.ry), u = dx * c - dz * s, v = dx * s + dz * c, a = q.w + r - Math.abs(u), b = q.d + r - Math.abs(v); if (a <= 0 || b <= 0) return false;
  let U = u, W = v; if (a < b) U = Math.sign(u || 1) * (q.w + r); else W = Math.sign(v || 1) * (q.d + r); p.x = q.x + U * c + W * s; p.z = q.z - U * s + W * c; return true;
}
