import * as THREE from 'three';
import { mats } from './materials.js';

/* Cuerdas, cadenas y tirolinas. Cada una es un tubo fino; la que se está usando se dobla con el peso. */
export function createRopes(scene, ctx) {
  const N = 14, R = { list: [] }, SIDES = 5, up = new THREE.Vector3(), d = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const shape = (n) => { const g = new THREE.BufferGeometry(), P = new Float32Array((n + 1) * (SIDES + 1) * 3), U = new Float32Array((n + 1) * (SIDES + 1) * 2), C = new Float32Array((n + 1) * (SIDES + 1) * 3).fill(1), I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= SIDES; j++) { const k = i * (SIDES + 1) + j; U[k * 2] = j / SIDES; U[k * 2 + 1] = i * 0.8; if (i < n && j < SIDES) I.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); return g; };
  function bend(o, at) { const g = o.m.geometry, P = g.attributes.position, Q = g.attributes.normal, n = o.n; for (let i = 0; i <= n; i++) { at(i / n, a); at(Math.min(1, i / n + 0.02), b); at(Math.max(0, i / n - 0.02), up); d.copy(b).sub(up).normalize(); x.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(); y.crossVectors(d, x); for (let j = 0; j <= SIDES; j++) { const k = i * (SIDES + 1) + j, t = (j / SIDES) * 6.2832, c = Math.cos(t), s = Math.sin(t); Q.setXYZ(k, x.x * c + y.x * s, x.y * c + y.y * s, x.z * c + y.z * s); P.setXYZ(k, a.x + Q.getX(k) * o.w, a.y + Q.getY(k) * o.w, a.z + Q.getZ(k) * o.w); } } P.needsUpdate = Q.needsUpdate = true; }
  /** a: enganche. len: largo. top: dónde se pisa arriba. Con b en vez de len es una tirolina. */
  R.add = (o) => { const zip = !!o.b, n = zip ? 24 : N, g = shape(n), m = new THREE.Mesh(g, o.kind === 'cadena' ? mats.solid : mats.straw); m.layers.enable(1); m.castShadow = true; Object.assign(o, { m, n, w: zip ? 0.035 : 0.042, used: 0, wx: 0, wz: 0, vx: 0, vz: 0, s: 1 }); const L = zip ? Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1], o.b[2] - o.a[2]) : o.len; still(o, L); g.boundingSphere = new THREE.Sphere(zip ? new THREE.Vector3((o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2, (o.a[2] + o.b[2]) / 2) : new THREE.Vector3(o.a[0], o.a[1] - o.len / 2, o.a[2]), L); scene.add(m); R.list.push(o); return o; };
  const still = (o, L) => bend(o, o.b ? (k, q) => q.set(o.a[0] + (o.b[0] - o.a[0]) * k, o.a[1] + (o.b[1] - o.a[1]) * k - Math.sin(k * Math.PI) * L * 0.012, o.a[2] + (o.b[2] - o.a[2]) * k) : (k, q) => q.set(o.a[0] + Math.sin(k * 5) * 0.02, o.a[1] - k * o.len, o.a[2] + Math.cos(k * 4) * 0.02 - 0.02));
  R.remove = (f) => { for (const o of R.list.filter(f)) { o.m.removeFromParent(); o.m.geometry.dispose(); R.list.splice(R.list.indexOf(o), 1); } };
  /** Cuerda en el aire mientras vuela el gancho: de la mano a la punta, con algo de comba. */
  R.trail = (o, p, q) => { const L = p.distanceTo(q); bend(o, (k, v) => v.copy(p).lerp(q, k).setY(p.y + (q.y - p.y) * k - Math.sin(k * Math.PI) * L * 0.07)); };
  R.update = (dt, h) => {
    const p = ctx.caves && h.pos, C = h.climb; for (const o of R.list) {
      const dx = (o.b ? (o.a[0] + o.b[0]) / 2 : o.a[0]) - h.pos.x, dz = (o.b ? (o.a[2] + o.b[2]) / 2 : o.a[2]) - h.pos.z; o.m.visible = dx * dx + dz * dz < 260 * 260; if (!o.m.visible) continue; if (o.b) continue;
      const on = C.rope === o; if (!on) { if (o.used <= 0) continue; const L = o.s + 1.2, g = 9.8 / L; o.vx += (-g * o.wx - 0.9 * o.vx) * dt; o.vz += (-g * o.wz - 0.9 * o.vz) * dt; o.wx += o.vx * dt; o.wz += o.vz * dt; if (Math.abs(o.wx) + Math.abs(o.wz) + Math.abs(o.vx) + Math.abs(o.vz) < 0.04) { o.used = 0; o.wx = o.wz = 0; still(o); continue; } }
      const L = o.s + 1.2, X = o.wx / L, Z = o.wz / L, c = Math.sqrt(Math.max(0.1, 1 - X * X - Z * Z)); bend(o, (k, q) => { const s = k * o.len, w = s < L ? s : L + (s - L) * 0.8, lag = s < L ? 0 : (s - L) * 0.16; q.set(o.a[0] + X * w - o.vx * lag * 0.2, o.a[1] - c * Math.min(s, L) - Math.max(0, s - L) * 0.98, o.a[2] + Z * w - o.vz * lag * 0.2); });
    } void p;
  };
  return R;
}
