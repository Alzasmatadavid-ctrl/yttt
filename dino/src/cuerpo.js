import { clamp } from './math.js';

/* Cuerpo paramétrico: malla, huesos y piezas ajustadas. Son cuentas puras, sin pantalla, para poder hacerlas
   en un hilo aparte. Los datos (../models/body.bin) los prepara tools/human.py con fuentes CC0 de MakeHuman. */
let H = null, buf, off; const cache = {};
const arr = (Type, [o, n]) => new Type(buf, off + o, n);

export function openBody(b) { buf = b; const n = new DataView(b).getUint32(0, true); H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); off = 4 + n; return H; }
export const body = () => H;

/** Forma del cuerpo para un aspecto, en metros y con los pies sin asentar. */
export function shape(L) {
  const n = H.n * 3, h = H.hn * 3, P = new Float32Array(n), base = arr(Int16Array, H.base), q = 1 / H.q; for (let i = 0; i < n; i++) P[i] = base[i] * q;
  const add = (k, w) => { if (w < 0.004) return; const [o, qa, sa, qb, sb, wide] = H.macro[k], A = arr(Int8Array, qa), B = arr(wide ? Int16Array : Int8Array, qb), fa = sa * w, fb = sb * w, ox = o[0] * w, oy = o[1] * w, oz = o[2] * w; for (let i = 0; i < h; i += 3) { P[i] += A[i] * fa + ox; P[i + 1] += A[i + 1] * fa + oy; P[i + 2] += A[i + 2] * fa + oz; } for (let i = h, j = 0; i < n; i++, j++) P[i] += B[j] * fb; };
  const tri = (v) => ({ mi: v < 0.5 ? 1 - v * 2 : 0, av: 1 - Math.abs(v * 2 - 1), ma: v > 0.5 ? v * 2 - 1 : 0 }), M = tri(L.muscle), W = tri(L.weight), rs = L.race[0] + L.race[1] + L.race[2] || 1;
  for (const [g, gw] of [['f', 1 - L.sex], ['m', L.sex]]) if (gw > 0.004) {
    for (const m in M) for (const w in W) add(g + m + w, gw * M[m] * W[w]);
    ['af', 'as', 'ca'].forEach((r, i) => add(`${g}_${r}`, (gw * L.race[i]) / rs));
    add(g + 'hmin', gw * Math.max(0, 1 - L.height * 2)); add(g + 'hmax', gw * Math.max(0, L.height * 2 - 1)); add(g + 'ideal', gw * L.ideal);
  }
  const bend = (k, v) => { const t = H.sl[k + (v < 0 ? '-' : '+')]; if (!t || Math.abs(v) < 0.01) return; const ix = arr(Uint16Array, t[0]), d = arr(Int8Array, t[1]), f = t[2] * Math.abs(v); for (let i = 0, j = 0; i < ix.length; i++, j += 3) { const o = ix[i] * 3; P[o] += d[j] * f; P[o + 1] += d[j + 1] * f; P[o + 2] += d[j + 2] * f; } };
  for (const k in L.s) bend(k, L.s[k]);
  bend('age', L.age); for (let i = 0; i < n; i++) P[i] *= 0.1; // decímetros -> metros
  return P;
}
/** Vértices propios de cada pieza y sus huesos (no dependen de la forma). */
export function part(k) {
  if (cache[k]) return cache[k];
  const p = H.parts[k], r = arr(Uint16Array, p.r), w = arr(Int16Array, p.w), n = r.length / 3, si = arr(Uint8Array, H.si), sw = arr(Uint8Array, H.sw), J = new Uint8Array(n * 4), K = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const m = {}; for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) { const v = r[i * 3 + c] * 4 + q, x = sw[v] * Math.max(0, w[i * 3 + c]); if (x) m[si[v]] = (m[si[v]] || 0) + x; }
    const t = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4), s = t.reduce((a, b) => a + b[1], 0) || 1; t.forEach(([b, x], c) => { J[i * 4 + c] = +b; K[i * 4 + c] = x / s; }); if (!t.length) K[i * 4] = 1;
  }
  const map = arr(Uint16Array, p.map), idx = arr(Uint16Array, p.idx), tri = new Uint16Array(idx.length); for (let i = 0; i < idx.length; i++) tri[i] = map[idx[i]];
  return (cache[k] = { k, r, w, d: arr(Int16Array, p.d), n, J, K, map, idx, tri, uv: Float32Array.from(arr(Uint16Array, p.uv), (v) => v / 65535), sc: p.sc, hideM: p.hideM && arr(Uint16Array, p.hideM), hideF: p.hideF && arr(Uint16Array, p.hideF) });
}
/** Aristas de una pieza, para suavizar sobre su propia malla. */
export function edges(p) {
  if (p.edges) return p.edges; const s = new Set(), E = [], n = p.n; for (let i = 0; i < p.tri.length; i += 3) for (let k = 0; k < 3; k++) { const a = p.tri[i + k], b = p.tri[i + ((k + 1) % 3)], q = a < b ? a * n + b : b * n + a; if (!s.has(q)) { s.add(q); E.push(a, b); } }
  return (p.edges = Uint16Array.from(E));
}
export function fit(p, P) {
  const O = new Float32Array(p.n * 3), s = [0, 1, 2].map((a) => (p.sc[a] ? Math.abs(P[p.sc[a][0] * 3 + a] - P[p.sc[a][1] * 3 + a]) / p.sc[a][2] : 0.1)), { r, w, d } = p;
  for (let i = 0; i < p.n * 3; i += 3) { const a = r[i] * 3, b = r[i + 1] * 3, c = r[i + 2] * 3, x = w[i], y = w[i + 1], z = w[i + 2]; for (let q = 0; q < 3; q++) O[i + q] = (P[a + q] * x + P[b + q] * y + P[c + q] * z + d[i + q] * s[q]) / 4000; }
  return O;
}
export function normals(O, tri) {
  const N = new Float32Array(O.length);
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3, ux = O[b] - O[a], uy = O[b + 1] - O[a + 1], uz = O[b + 2] - O[a + 2], vx = O[c] - O[a], vy = O[c + 1] - O[a + 1], vz = O[c + 2] - O[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
/** Junta todo en listas listas para dibujar. `keep(a, b, c)` decide qué triángulos quedan. */
export function arrays(p, O, N, keep, ao) {
  const n = p.map.length, use = new Int32Array(n).fill(-1), idx = []; let m = 0;
  for (let i = 0; i < p.idx.length; i += 3) { if (keep && !keep(p.tri[i], p.tri[i + 1], p.tri[i + 2])) continue; for (let k = 0; k < 3; k++) { const q = p.idx[i + k]; if (use[q] < 0) use[q] = m++; idx.push(use[q]); } }
  const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), si = new Uint8Array(m * 4), sw = new Float32Array(m * 4), src = new Uint16Array(m), A = ao && new Float32Array(m);
  for (let q = 0; q < n; q++) { const t = use[q]; if (t < 0) continue; const v = p.map[q]; src[t] = v; if (A) A[t] = ao[v]; for (let c = 0; c < 3; c++) { pos[t * 3 + c] = O[v * 3 + c]; nor[t * 3 + c] = N[v * 3 + c]; } uv[t * 2] = p.uv[q * 2]; uv[t * 2 + 1] = p.uv[q * 2 + 1]; for (let c = 0; c < 4; c++) { si[t * 4 + c] = p.J[v * 4 + c]; sw[t * 4 + c] = p.K[v * 4 + c]; } }
  return { pos, nor, uv, si, sw, idx: new Uint16Array(idx), src, ao: A || null };
}
/** Raíces de pelo o barba sobre una forma: puntos y vértices de los que cuelgan. */
export function roots(k, P, n) {
  const q = H.roots[k], r = arr(Uint16Array, q.r), w = arr(Uint16Array, q.w), m = Math.min(n, r.length / 3), O = new Float32Array(m * 3), N = new Float32Array(m * 3);
  for (let i = 0; i < m; i++) { const a = r[i * 3] * 3, b = r[i * 3 + 1] * 3, c = r[i * 3 + 2] * 3, x = w[i * 3] / 65535, y = w[i * 3 + 1] / 65535, z = w[i * 3 + 2] / 65535; for (let d = 0; d < 3; d++) O[i * 3 + d] = P[a + d] * x + P[b + d] * y + P[c + d] * z; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l; }
  return { O, N, n: m };
}
/** Músculos de la cara sobre una pieza: para cada gesto, qué vértices mueve y cuánto (metros). */
export function muscles(p) {
  if (p.face) return p.face; const out = {}, map = new Map();
  for (const k in H.face) {
    const [qi, qd, s] = H.face[k], ix = arr(Uint16Array, qi), d = arr(Int8Array, qd); map.clear(); ix.forEach((v, i) => map.set(v, i)); const V = [], D = [];
    for (let i = 0; i < p.n; i++) { let x = 0, y = 0, z = 0; for (let c = 0; c < 3; c++) { const q = map.get(p.r[i * 3 + c]), w = p.w[i * 3 + c] / 4000; if (q === undefined || !w) continue; x += d[q * 3] * w; y += d[q * 3 + 1] * w; z += d[q * 3 + 2] * w; } if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1.5) { V.push(i); D.push(x * s * 0.1, y * s * 0.1, z * s * 0.1); } }
    if (V.length) out[k] = { v: Uint16Array.from(V), d: Float32Array.from(D) };
  }
  return (p.face = out);
}
export const clampLook = clamp;
