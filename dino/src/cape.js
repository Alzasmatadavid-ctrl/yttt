import * as THREE from 'three';
import { clamp, lerp, smooth } from './math.js';
import { env } from './env.js';

/* Capa de tela: una malla de puntos con peso, viento y choque contra el cuerpo. Se calcula con pocos puntos y se dibuja con más. */
const NX = 6, NY = 9, RX = 28, RY = 16, V = () => new THREE.Vector3(), t1 = V(), t2 = V(), m1 = new THREE.Matrix4(), WIND = { clear: 2.2, cloudy: 3, mist: 1, rain: 4.4, storm: 9, snow: 3.6 };
/* Pesos para suavizar: cada punto dibujado mezcla 4 x 4 puntos de la tela. */
const spline = (n, r) => Array.from({ length: r + 1 }, (_, i) => { const f = (i / r) * n, k = Math.min(n - 1, Math.floor(f)), t = f - k, a = t * t, b = a * t, w = [(-b + 2 * a - t) / 2, (3 * b - 5 * a + 2) / 2, (-3 * b + 4 * a + t) / 2, (b - a) / 2]; const q = new Float64Array(n + 1); for (let j = 0; j < 4; j++) { const x = k - 1 + j; if (x < 0) { q[0] += 2 * w[j]; q[1] -= w[j]; } else if (x > n) { q[n] += 2 * w[j]; q[n - 1] -= w[j]; } else q[x] += w[j]; } return q; });
const SX = spline(NX, RX), SY = spline(NY, RY);

/** `c` sale de la ropa a medida: { w, y, len, back, z, pins, c1, c2 }. Todo en metros y en postura de reposo. */
export function createCape(H, c, material) {
  const N = (NX + 1) * (NY + 1), P = new Float64Array(N * 3), Q = new Float64Array(N * 3), rest = new Float32Array(N * 3), id = (i, j) => j * (NX + 1) + i, L = [], bones = H.bones, J = { sp3: V().fromArray(c.joints.sp3), sp2: V().fromArray(c.joints.sp2), hip: c.joints.hip };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = (i / NX) * 2 - 1, t = j / NY, w = c.w * (1 + 0.72 * smooth(0, 0.9, t)), k = id(i, j) * 3; rest[k] = u * w; rest[k + 1] = c.y - 0.05 * u * u - c.len * t * (1 - 0.03 * u * u); rest[k + 2] = c.back - lerp(c.gap ?? 0.066, 0.066, smooth(0, 0.22, t)) - 0.075 * Math.sin(Math.min(1, t * 1.5) * 1.57) + u * u * (0.075 * (1 - t) ** 2 + 0.04 * t); }
  const link = (a, b, s = 1) => { L.push([a * 3, b * 3, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]), s]); };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { if (j) link(id(i, j - 1), id(i, j)); if (i && j) link(id(i - 1, j), id(i, j), 0.9); if (i && j) { link(id(i - 1, j - 1), id(i, j), 0.3); link(id(i, j - 1), id(i - 1, j), 0.3); } if (j > 1) link(id(i, j - 2), id(i, j), 0.12); }
  const LEN = new Float32Array(N); for (let i = NX + 1; i < N; i++) { const q = i * 3, a = q - (NX + 1) * 3; LEN[i] = Math.hypot(rest[q] - rest[a], rest[q + 1] - rest[a + 1], rest[q + 2] - rest[a + 2]); } const CUM = new Float32Array(N); for (let i = NX + 1; i < N; i++) CUM[i] = CUM[i - NX - 1] + LEN[i];
  /* Dibujo */
  const n = (RX + 1) * (RY + 1), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), aM = new Float32Array(n * 4), aO = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [], tmp = new Float64Array((NX + 1) * 3);
  for (let j = 0; j <= RY; j++) for (let i = 0; i <= RX; i++) { const k = j * (RX + 1) + i, t = j / RY, wd = c.w * (1 + 0.72 * smooth(0, 0.9, t)) * 2, q = c.c1, x = (i / RX - 0.5) * wd, side = Math.min(i, RX - i) / RX * wd, low = (1 - t) * c.len; col.set([q[0], q[1], q[2], 0.55 + 0.45 * smooth(0, 0.16, t)], k * 4); aM.set([0, 1, 0.12, Math.min(1, Math.min(side + 0.04, low) * 10)], k * 4); aO.set([x, c.y - c.len * t, 0.2], k * 3); uv.set([x / 0.13, (c.y - c.len * t) / 0.13], k * 2); if (i < RX && j < RY) idx.push(k, k + 1, k + RX + 1, k + 1, k + RX + 2, k + RX + 1); }
  for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['aC', col, 4], ['aM', aM, 4], ['aO', aO, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, m)); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.layers.enable(1); H.root.add(mesh);
  const pin = (i) => t1.set(rest[i * 3] - J.sp3.x, rest[i * 3 + 1] - J.sp3.y, rest[i * 3 + 2] - J.sp3.z), C = { mesh, ready: false, t: Math.random() * 50 };
  const world = (b, v) => v.applyMatrix4(b.matrixWorld);
  /* Cuerpo: un tronco ovalado y cuatro cápsulas para las piernas. */
  const caps = [['thigh_l', 'calf_l', 0.1, 0.08], ['thigh_r', 'calf_r', 0.1, 0.08], ['calf_l', 'foot_l', 0.1, 0.085], ['calf_r', 'foot_r', 0.1, 0.085]], ends = caps.map(() => [V(), V()]), hipC = V(), kneeC = V(), back = V(), inv = new THREE.Matrix4(), rootInv = new THREE.Matrix4();
  C.reset = () => { C.ready = false; };
  /** ground: altura del suelo. ride: sentado en una montura. air: viento de más. */
  C.update = (dt, s = {}) => {
    const sp = bones.spine_03, body = bones.spine_02; sp.updateWorldMatrix(true, false); for (const [a, b] of caps) bones[b].updateWorldMatrix(true, false), void a; const R = H.root.matrixWorld; rootInv.copy(R).invert(); inv.copy(body.matrixWorld).invert();
    if (!C.ready || Math.hypot(P[0] - R.elements[12], P[1] - R.elements[13], P[2] - R.elements[14]) > 6) { for (let i = 0; i < N; i++) { world(sp, pin(i)); P[i * 3] = Q[i * 3] = t1.x; P[i * 3 + 1] = Q[i * 3 + 1] = t1.y; P[i * 3 + 2] = Q[i * 3 + 2] = t1.z; } C.ready = true; world(sp, pin(NX >> 1)); (C.at ||= V()).copy(t1); (C.v ||= V()).set(0, 0, 0); }
    { /* Un salto brusco (montar, aparecer) se lleva la tela entera en vez de lanzarla por los aires. */
      world(sp, pin(NX >> 1)); const q = C.at || (C.at = V().copy(t1)), k = Math.max(dt, 1e-3), x = (t1.x - q.x) / k, y = (t1.y - q.y) / k, z = (t1.z - q.z) / k, v = C.v || (C.v = V().set(x, y, z));
      if (Math.hypot(x - v.x, y - v.y, z - v.z) > 20) for (let i = 0; i < N; i++) { const a = i * 3; P[a] += (x - v.x) * k; Q[a] += (x - v.x) * k; P[a + 1] += (y - v.y) * k; Q[a + 1] += (y - v.y) * k; P[a + 2] += (z - v.z) * k; Q[a + 2] += (z - v.z) * k; } else v.set(x, y, z);
      q.copy(t1);
    }
    dt = Math.min(dt, 0.05); C.t += dt; const steps = Math.max(1, Math.min(3, Math.ceil(dt / 0.017))), h = dt / steps, gust = 0.65 + 0.35 * Math.sin(C.t * 0.7) + 0.25 * Math.sin(C.t * 1.9), wk = (env.inside || s.indoor ? 0.15 : WIND[env.weather] ?? 2.2) * gust, wx = 0.88 * wk, wz = 0.47 * wk, G = 9.8, ground = s.ground ?? -1e9;
    caps.forEach(([a, b], i) => { ends[i][0].setFromMatrixPosition(bones[a].matrixWorld); ends[i][1].setFromMatrixPosition(bones[b].matrixWorld); }); const K = c.sk; if (K) { hipC.copy(ends[0][0]).add(ends[1][0]).multiplyScalar(0.5); kneeC.copy(ends[2][1]).add(ends[3][1]).multiplyScalar(0.5); back.set(-R.elements[8], -R.elements[9], -R.elements[10]).normalize(); } const e = rootInv.elements, rw = c.rw, rd = c.rd, ty = J.sp2, up0 = c.y - ty.y, lo0 = J.hip - ty.y - 0.05;
    const hang = lerp(0.24, -0.5, smooth(-3.5, -9, C.v?.y || 0)); // pesa: solo se levanta por encima de los hombros al caer
    for (let k = 0; k < steps; k++) {
      const f = (k + 1) / steps; for (let i = 0; i <= NX; i++) { world(sp, pin(i)); const q = i * 3; if (!k) { C['a' + i] = [P[q], P[q + 1], P[q + 2]]; } const o = C['a' + i]; P[q] = o[0] + (t1.x - o[0]) * f; P[q + 1] = o[1] + (t1.y - o[1]) * f; P[q + 2] = o[2] + (t1.z - o[2]) * f; Q[q] = P[q]; Q[q + 1] = P[q + 1]; Q[q + 2] = P[q + 2]; }
      for (let i = NX + 1; i < N; i++) { const q = i * 3, vx = (P[q] - Q[q]) / h, vy = (P[q + 1] - Q[q + 1]) / h, vz = (P[q + 2] - Q[q + 2]) / h, r = i % (NX + 1), a = C.t * 5.3 + i * 0.35 + r * 1.3, rx = wx - vx, ry = -vy, rz = wz - vz, sp1 = Math.hypot(rx, ry, rz), fl = sp1 * 0.42 * ((i / N) * 0.8 + 0.2), D = 1.5 + sp1 * 0.03; Q[q] = P[q]; Q[q + 1] = P[q + 1]; Q[q + 2] = P[q + 2];
        P[q] += clamp(vx + (D * rx + fl * Math.sin(a)) * h, -60, 60) * h; P[q + 1] += clamp(vy + (D * ry * 0.75 + fl * 0.7 * Math.sin(a * 1.31 + 1)) * h - G * h, -60, 60) * h; P[q + 2] += clamp(vz + (D * rz + fl * Math.cos(a * 0.87)) * h, -60, 60) * h; const mx = P[r * 3 + 1] - CUM[i] * hang; if (P[q + 1] > mx) { P[q + 1] = mx; if (Q[q + 1] < mx) Q[q + 1] = mx; } }
      for (let it = 0; it < 5; it++) {
        if (it === 4) { for (let i = NX + 1; i < N; i++) { /* la tela nunca da de sí más de un cuarto */ const q = i * 3, a = q - (NX + 1) * 3, l = LEN[i] * 1.25, dx = P[q] - P[a], dy = P[q + 1] - P[a + 1], dz = P[q + 2] - P[a + 2], d = Math.hypot(dx, dy, dz); if (d > l) { const m = l / d; P[q] = P[a] + dx * m; P[q + 1] = P[a + 1] + dy * m; P[q + 2] = P[a + 2] + dz * m; Q[q] += (dx * m - dx) * 0.6; Q[q + 1] += (dy * m - dy) * 0.6; Q[q + 2] += (dz * m - dz) * 0.6; } } break; }
        for (const [a, b, l, s1] of L) { const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (s1 < 0.2 && d > l * 0.86) continue; const m = ((d - l) / d) * s1, top = a < (NX + 1) * 3, ka = top ? 0 : 0.5, kb = top ? 1 : 0.5; P[a] += dx * m * ka; P[a + 1] += dy * m * ka; P[a + 2] += dz * m * ka; P[b] -= dx * m * kb; P[b + 1] -= dy * m * kb; P[b + 2] -= dz * m * kb; }
        if (it & 1) for (let i = NX + 1; i < N; i++) {
          const q = i * 3; let x = P[q], y = P[q + 1], z = P[q + 2]; t2.set(x, y, z).applyMatrix4(inv); // tronco, en su propio sistema
          if (t2.y < up0 && t2.y > lo0) { const w = rw * (1 - 0.12 * clamp(-t2.y / 0.3, 0, 1)), ex = t2.x / w, ez = (t2.z - c.cz) / rd, dd = ex * ex + ez * ez; if (dd < 1) { const m = 1 / Math.sqrt(dd || 1e-4); if (ez < 0.35) { t2.z = c.cz - Math.sqrt(Math.max(0, 1 - Math.min(1, ex * ex))) * rd; } else { t2.x *= m; t2.z = c.cz + ez * rd * m; } t2.applyMatrix4(body.matrixWorld); x = t2.x; y = t2.y; z = t2.z; } }
          if (K) { /* faldón del abrigo o vestido: un cono entre la cadera y las rodillas */ const u = (hipC.y + 0.06 - y) / Math.max(0.2, hipC.y - kneeC.y) / Math.max(0.2, (K.y0 - K.y1) / Math.max(0.2, K.y0 - 0.12)); if (u > 0 && u < 1.12 && kneeC.y < hipC.y - 0.35) { const v = Math.min(1, u) * 6, i0 = Math.min(5, v | 0), r = K.r[i0] + (K.r[i0 + 1] - K.r[i0]) * (v - i0) + 0.022, f = clamp((hipC.y - y) / (hipC.y - kneeC.y), 0, 1), dx = x - hipC.x - (kneeC.x - hipC.x) * f, dz = z - hipC.z - (kneeC.z - hipC.z) * f, bk = dx * back.x + dz * back.z, sd = dx * back.z - dz * back.x; if (bk > -r * 0.4 && Math.abs(sd) < r) { const w = Math.sqrt(r * r - sd * sd); if (bk < w) { x += back.x * (w - bk); z += back.z * (w - bk); } } } }
          for (let b = 0; b < 4; b++) { const [A, B] = ends[b], ax = B.x - A.x, ay = B.y - A.y, az = B.z - A.z, u = clamp(((x - A.x) * ax + (y - A.y) * ay + (z - A.z) * az) / (ax * ax + ay * ay + az * az || 1), 0, 1), r = (caps[b][2] + (caps[b][3] - caps[b][2]) * u) * c.k + 0.03, dx = x - A.x - ax * u, dy = y - A.y - ay * u, dz = z - A.z - az * u, d = Math.hypot(dx, dy, dz); if (d < r) { const m = r / (d || 1e-4); x = A.x + ax * u + dx * m; y = A.y + ay * u + dy * m; z = A.z + az * u + dz * m; } }
          if (s.ride) { const lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13]; if (Math.abs(lx) < s.ride && ly < 0.08) { const m = 0.08 - ly; x += R.elements[4] * m; y += R.elements[5] * m; z += R.elements[6] * m; } } else if (y < ground + 0.025) y = ground + 0.025;
          P[q] = x; P[q + 1] = y; P[q + 2] = z;
        }
      }
    }
    draw(e);
  };
  function draw(e) {
    let k = 0; for (let j = 0; j <= RY; j++) {
      const wy = SY[j]; tmp.fill(0); for (let b = 0; b <= NY; b++) { const w = wy[b]; if (w) for (let a = 0; a <= NX; a++) { const q = id(a, b) * 3; tmp[a * 3] += P[q] * w; tmp[a * 3 + 1] += P[q + 1] * w; tmp[a * 3 + 2] += P[q + 2] * w; } }
      for (let i = 0; i <= RX; i++, k += 3) { const wq = SX[i]; let x = 0, y = 0, z = 0; for (let a = 0; a <= NX; a++) { const w = wq[a]; if (w) { x += tmp[a * 3] * w; y += tmp[a * 3 + 1] * w; z += tmp[a * 3 + 2] * w; } } pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    }
    normals(); /* Pliegues: ondas a lo ancho que se abren hacia abajo. */
    k = 0; for (let j = 0; j <= RY; j++) for (let i = 0; i <= RX; i++, k += 3) { const u = i / RX, t = j / RY, d = (Math.sin(u * 31 + 0.6 + 0.5 * Math.sin(t * 2.6)) * (0.004 + 0.017 * t) + Math.sin(u * 15.5 + t * 1.6 + 1) * (0.003 + 0.02 * t)) * (1 - smooth(0.93, 1, Math.abs(u * 2 - 1)) * 0.6); pos[k] += nor[k] * d; pos[k + 1] += nor[k + 1] * d; pos[k + 2] += nor[k + 2] * d; }
    normals(); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  function normals() { const W = (RX + 1) * 3; let k = 0; for (let j = 0; j <= RY; j++) for (let i = 0; i <= RX; i++, k += 3) { const a = i < RX ? k + 3 : k, b = i ? k - 3 : k, c1 = j < RY ? k + W : k, d = j ? k - W : k, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c1] - pos[d], vy = pos[c1 + 1] - pos[d + 1], vz = pos[c1 + 2] - pos[d + 2], x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = 1 / (Math.hypot(x, y, z) || 1); nor[k] = -x * l; nor[k + 1] = -y * l; nor[k + 2] = -z * l; } }
  C.points = P; C.dispose = () => { mesh.removeFromParent(); g.dispose(); }; void m1;
  return C;
}
