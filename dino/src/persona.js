import { Vector3 } from 'three';
import { arrays, body, edges, fit, muscles, normals, part, shape } from './cuerpo.js';
import { wardrobe } from './prendas.js';
import { fuzz, grow } from './pelo.js';

/* Una persona entera a partir de su aspecto: piel, ojos, dientes, cejas, pelo y ropa, en listas listas para dibujar.
   q: 0 lejos o móvil sencillo, 1 normal, 2 protagonista. Sin pantalla: se usa igual en el hilo aparte. */
const F32 = (a) => Float32Array.from(a), index = (a, n) => (n > 65535 ? Uint32Array.from(a) : Uint16Array.from(a));
export function build(L, q = 1, cloth = false) {
  const H = body(), P = shape(L), F = L.sex < 0.5, W = L.wear, dressed = W.suit !== 'none' || W.shoes, bk = q > 1 && !dressed ? 'bodyH' : q || dressed ? (F ? 'bodyF' : 'bodyM') : 'bodyL', bp = part(bk), O = fit(bp, P);
  let low = 1e9; for (let i = 1; i < O.length; i += 3) low = Math.min(low, O[i]); for (let i = 1; i < P.length; i += 3) P[i] -= low; for (let i = 1; i < O.length; i += 3) O[i] -= low;
  if (L.sex < 0.75) calm(O, bp);
  const names = [...H.bones, ...H.extra], J = new Float32Array(names.length * 3); H.joints.forEach((l, i) => { for (const v of l) for (let c = 0; c < 3; c++) J[i * 3 + c] += P[v * 3 + c] / l.length; });
  const at = Object.fromEntries(names.map((n, i) => [n, i])), jv = (n) => new Vector3(J[at[n] * 3], J[at[n] * 3 + 1], J[at[n] * 3 + 2]);
  /* Los labios: el borde de arriba del labio inferior, que al abrir la boca baja unos tres centímetros. Lo que baja menos es mejilla o interior de la boca, y no cuenta. */
  const seam = [0, 0]; { const u = muscles(bp).open, k = at.mouth * 3, ey = J[at.eyeL * 3 + 1], ez = J[at.eyeL * 3 + 2], L0 = []; u?.v.forEach((v, i) => { const X = Math.abs(O[v * 3]), Y = O[v * 3 + 1], Z = O[v * 3 + 2]; if (X < (q > 1 ? 0.006 : 0.012) && Z > ez && u.d[i * 3 + 1] < -0.024 && Y < ey - 0.05) L0.push([Y, Z]); });
    let y = ey - 0.076, z = ez + 0.03, zm = z; if (L0.length) { zm = Math.max(...L0.map((p) => p[1])); y = -9; for (const [Y, Z] of L0) if (Z > zm - 0.0065 && Y > y) { y = Y; z = Z; } } J[k] = 0; J[k + 1] = y; J[k + 2] = z; seam[0] = y; seam[1] = zm; }
  const N = normals(O, bp.tri), R = wardrobe(L, { p: bp, O, N, bones: H.bones, cloth }, jv, q), hide = R.hide, suit = W.suit !== 'none' ? part(W.suit) : null, shoes = W.shoes ? part('shoes') : null;
  for (const s of [suit, shoes]) if (s && bk !== 'bodyL') for (const i of (F ? s.hideF : s.hideM) || []) hide[i] = 1;
  const up = new Uint8Array(bp.n); for (let i = 0; i < bp.n; i++) { let w = 0; for (let c = 0; c < 4; c++) { const b = bp.J[i * 4 + c]; if (b === 5 || b === 4) w += bp.K[i * 4 + c]; } up[i] = w > 0.5 ? 1 : 0; }
  const seen = (a, b, c) => !(hide[a] && hide[b] && hide[c]), top = (a, b, c) => up[a] && up[b] && up[c], out = { bk, names, J, seam, cape: R.cape, head: R.head && { ...R.head, gorro: undefined } };
  out.face = arrays(bp, O, N, (a, b, c) => top(a, b, c) && seen(a, b, c), R.ao); out.body = arrays(bp, O, N, (a, b, c) => !top(a, b, c) && seen(a, b, c), R.ao);
  const piece = (k) => { const p = part(k), o = fit(p, P); return arrays(p, o, normals(o, p.tri)); }, join = (l) => { const n = l.reduce((a, g) => a + g.pos.length / 3, 0), r = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), src: new Uint16Array(n), idx: [] }; let o = 0; for (const g of l) { r.pos.set(g.pos, o * 3); r.nor.set(g.nor, o * 3); r.uv.set(g.uv, o * 2); r.si.set(g.si, o * 4); r.sw.set(g.sw, o * 4); r.src.set(g.src, o); for (const i of g.idx) r.idx.push(i + o); o += g.pos.length / 3; } r.idx = Uint16Array.from(r.idx); r.cuts = l.map((g) => g.pos.length / 3); return r; };
  { const e = piece('eyes'); out.eyes = q ? join([e, dientes(piece('teeth'), [0, seam[0], seam[1]], q)]) : join([e]); }
  { const bw = 'brow' + ['001', '004', '007', '010'][L.brow], a = piece(bw), b = piece('lashes'), U = (g, x, y, w, h) => { for (let i = 0; i < g.uv.length; i += 2) { g.uv[i] = x + g.uv[i] * w; g.uv[i + 1] = y + g.uv[i + 1] * h; } return g; }; out.brow = join([U(a, L.brow * 0.25, 0.5, 0.25, 0.5), U(b, 0, 0, 0.25, 0.5)]); out.browK = bw; }
  const h = grow(L, P, 0, R.head, jv, q, R.cut, R.out.pos, R.hiltAt < R.out.idx.length ? R.out.idx[R.hiltAt] : R.out.n); out.hair = h && { pos: F32(h.pos), nor: F32(h.nor), uv: F32(h.uv), ao: F32(h.ao), si: Uint8Array.from(h.si), sw: F32(h.sw), idx: index(h.idx, h.n) };
  out.fur = fuzz(L, P, out.face, q, jv, R.cut, R.head);
  const w = R.out; out.wear = w.n ? { pos: F32(w.pos), nor: F32(w.nor), uv: F32(w.uv), col: F32(w.col), m: F32(w.m), si: Uint8Array.from(w.si), sw: F32(w.sw), idx: index(w.idx, w.n), hilt: R.hiltAt } : null;
  if (suit) out.suit = piece(W.suit); if (shoes) out.shoes = piece('shoes');
  return out;
}
/** Dentadura: dos arcos lisos y la lengua. El de arriba va fijo y asoma justo bajo el labio; el de abajo y la lengua bajan con la mandíbula.
    `t`: los dientes del cuerpo base, de donde salen el tamaño del arco y los vértices que se mueven con cada gesto. */
function dientes(t, M, q) {
  const m = muscles(part('teeth')), mv = new Set(Object.values(m).flatMap((u) => [...u.v])); let hw = 0, zf = -9, lo = 0, hi = 0, d = -1; for (let i = 0; i < t.pos.length; i += 3) { hw = Math.max(hw, Math.abs(t.pos[i])); zf = Math.max(zf, t.pos[i + 2]); }
  if (m.open) m.open.v.forEach((v, i) => { const k = Math.abs(m.open.d[i * 3 + 1]); if (k > d) { d = k; lo = v; } }); while (mv.has(hi)) hi++; zf = Math.min(zf - 0.0035, M[2] - 0.0052); hw = Math.min(hw * 0.84, 0.027);
  const g = { pos: [], nor: [], uv: [], si: [], sw: [], src: [], idx: [] }, n = q > 1 ? 14 : 8, H5 = [5, 0, 0, 0], W1 = [1, 0, 0, 0], put = (x, y, z, nx, ny, nz, u, s) => { const l = Math.hypot(nx, ny, nz); g.pos.push(x, y, z); g.nor.push(nx / l, ny / l, nz / l); g.uv.push(u, 2); g.si.push(...H5); g.sw.push(...W1); g.src.push(s); };
  const arco = (y0, y1, back, u, s, curl) => { const b = g.pos.length / 3; for (let i = 0; i <= n; i++) { const a = (i / n) * 2 - 1, x = a * hw * (back ? 0.94 : 1), z = zf - back - 0.026 * Math.abs(a) ** 2.3, nx = a * 1.1, k = 1 - 0.35 * a * a; put(x, M[1] + y0, z - 0.0015, nx, 0.1, 1, u, s); put(x, M[1] + y1 * k, z + curl, nx, -0.1, 1, u, s); if (i < n) { const v = b + i * 2; if (y0 > y1) g.idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); else g.idx.push(v, v + 2, v + 1, v + 2, v + 3, v + 1); } } };
  arco(0.0085, -0.0034, 0, 0.1, hi, 0.0006); arco(-0.0135, -0.0046, 0.0026, 0.4, lo, 0);
  { const b = g.pos.length / 3, r = 4; for (let j = 0; j <= 3; j++) for (let i = 0; i <= r; i++) { const a = (i / r) * 2 - 1, k = j / 3; put(a * hw * 0.62 * (1 - 0.3 * (1 - k) ** 2), M[1] - 0.0098 - 0.0022 * a * a - 0.001 * k, zf - 0.0085 - k * 0.028, a * 0.4, 1, 0.35 * (1 - k), 0.9, lo); if (j < 3 && i < r) { const v = b + j * (r + 1) + i; g.idx.push(v, v + 1, v + r + 1, v + 1, v + r + 2, v + r + 1); } } }
  return g;
}
/** Alisa el busto: la tela y la piel quedan sin detalle anatómico. */
function calm(O, bp) { let Y = 0; for (let i = 1; i < O.length; i += 3) Y = Math.max(Y, O[i]); for (const s of [1, -1]) { let b = -1, z = -9; for (let i = 0; i < bp.n; i++) { const x = O[i * 3] * s, y = O[i * 3 + 1]; if (x < 0.035 || x > 0.16 || y < Y * 0.64 || y > Y * 0.79) continue; if (O[i * 3 + 2] > z) { z = O[i * 3 + 2]; b = i; } } if (b < 0) continue; const c = [O[b * 3], O[b * 3 + 1], O[b * 3 + 2]], w = new Float32Array(bp.n), E = edges(bp), S = new Float32Array(bp.n * 3), C = new Uint8Array(bp.n); for (let i = 0; i < bp.n; i++) { const d = Math.hypot(O[i * 3] - c[0], O[i * 3 + 1] - c[1], O[i * 3 + 2] - c[2]); w[i] = d < 0.03 ? 1 : d < 0.055 ? (0.055 - d) / 0.025 : 0; } for (let it = 0; it < (bp.n > 5000 ? 14 : 3); it++) { S.fill(0); C.fill(0); for (let e = 0; e < E.length; e += 2) { const a = E[e], q = E[e + 1]; if (!w[a] && !w[q]) continue; for (let k = 0; k < 3; k++) { S[a * 3 + k] += O[q * 3 + k]; S[q * 3 + k] += O[a * 3 + k]; } C[a]++; C[q]++; } for (let i = 0; i < bp.n; i++) if (w[i] && C[i]) for (let k = 0; k < 3; k++) O[i * 3 + k] += (S[i * 3 + k] / C[i] - O[i * 3 + k]) * 0.7 * w[i]; } } }
/** Listas que se pueden pasar de un hilo a otro sin copiarlas. */
export function buffers(r) { const l = []; for (const k in r) { const g = r[k]; if (g?.buffer) l.push(g.buffer); else if (g && typeof g === 'object') for (const a in g) if (g[a]?.buffer) l.push(g[a].buffer); } return l; }
