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
  { /* Los labios: la frontera entre lo que baja y lo que no baja al abrir la boca. */ const u = muscles(bp).open, k = at.mouth * 3, ey = J[at.eyeL * 3 + 1], ez = J[at.eyeL * 3 + 2]; let best = -1, y = -9; if (u) u.v.forEach((v, i) => { const Y = O[v * 3 + 1]; if (Math.abs(O[v * 3]) < (q > 1 ? 0.006 : 0.012) && O[v * 3 + 2] > ez && u.d[i * 3 + 1] < -0.012 && Y < ey - 0.05 && Y > y) { y = Y; best = v; } }); J[k] = 0; J[k + 1] = best >= 0 ? y : ey - 0.076; J[k + 2] = best >= 0 ? O[best * 3 + 2] : ez + 0.03; }
  const N = normals(O, bp.tri), R = wardrobe(L, { p: bp, O, N, bones: H.bones, cloth }, jv, q), hide = R.hide, suit = W.suit !== 'none' ? part(W.suit) : null, shoes = W.shoes ? part('shoes') : null;
  for (const s of [suit, shoes]) if (s && bk !== 'bodyL') for (const i of (F ? s.hideF : s.hideM) || []) hide[i] = 1;
  const up = new Uint8Array(bp.n); for (let i = 0; i < bp.n; i++) { let w = 0; for (let c = 0; c < 4; c++) { const b = bp.J[i * 4 + c]; if (b === 5 || b === 4) w += bp.K[i * 4 + c]; } up[i] = w > 0.5 ? 1 : 0; }
  const seen = (a, b, c) => !(hide[a] && hide[b] && hide[c]), top = (a, b, c) => up[a] && up[b] && up[c], out = { bk, names, J, cape: R.cape, head: R.head && { ...R.head, gorro: undefined } };
  out.face = arrays(bp, O, N, (a, b, c) => top(a, b, c) && seen(a, b, c), R.ao); out.body = arrays(bp, O, N, (a, b, c) => !top(a, b, c) && seen(a, b, c), R.ao);
  const piece = (k) => { const p = part(k), o = fit(p, P); return arrays(p, o, normals(o, p.tri)); }, join = (l) => { const n = l.reduce((a, g) => a + g.pos.length / 3, 0), r = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), src: new Uint16Array(n), idx: [] }; let o = 0; for (const g of l) { r.pos.set(g.pos, o * 3); r.nor.set(g.nor, o * 3); r.uv.set(g.uv, o * 2); r.si.set(g.si, o * 4); r.sw.set(g.sw, o * 4); r.src.set(g.src, o); for (const i of g.idx) r.idx.push(i + o); o += g.pos.length / 3; } r.idx = Uint16Array.from(r.idx); r.cuts = l.map((g) => g.pos.length / 3); return r; };
  { const e = piece('eyes'); if (q) { const t = piece('teeth'); for (let i = 1; i < t.uv.length; i += 2) t.uv[i] = 2; for (let i = 0; i < t.pos.length; i += 3) { t.pos[i] *= 0.84; t.pos[i + 2] -= 0.0035; } /* los dientes no asoman por las comisuras */ out.eyes = join([e, t]); } else out.eyes = join([e]); }
  { const bw = 'brow' + ['001', '004', '007', '010'][L.brow], a = piece(bw), b = piece('lashes'), U = (g, x, y, w, h) => { for (let i = 0; i < g.uv.length; i += 2) { g.uv[i] = x + g.uv[i] * w; g.uv[i + 1] = y + g.uv[i + 1] * h; } return g; }; out.brow = join([U(a, L.brow * 0.25, 0.5, 0.25, 0.5), U(b, 0, 0, 0.25, 0.5)]); out.browK = bw; }
  const h = grow(L, P, 0, R.head, jv, q, R.cut, R.out.pos, R.hiltAt < R.out.idx.length ? R.out.idx[R.hiltAt] : R.out.n); out.hair = h && { pos: F32(h.pos), nor: F32(h.nor), uv: F32(h.uv), ao: F32(h.ao), si: Uint8Array.from(h.si), sw: F32(h.sw), idx: index(h.idx, h.n) };
  out.fur = fuzz(L, P, out.face, q, jv, R.cut, R.head);
  const w = R.out; out.wear = w.n ? { pos: F32(w.pos), nor: F32(w.nor), uv: F32(w.uv), col: F32(w.col), m: F32(w.m), si: Uint8Array.from(w.si), sw: F32(w.sw), idx: index(w.idx, w.n), hilt: R.hiltAt } : null;
  if (suit) out.suit = piece(W.suit); if (shoes) out.shoes = piece('shoes');
  return out;
}
/** Alisa el busto: la tela y la piel quedan sin detalle anatómico. */
function calm(O, bp) { let Y = 0; for (let i = 1; i < O.length; i += 3) Y = Math.max(Y, O[i]); for (const s of [1, -1]) { let b = -1, z = -9; for (let i = 0; i < bp.n; i++) { const x = O[i * 3] * s, y = O[i * 3 + 1]; if (x < 0.035 || x > 0.16 || y < Y * 0.64 || y > Y * 0.79) continue; if (O[i * 3 + 2] > z) { z = O[i * 3 + 2]; b = i; } } if (b < 0) continue; const c = [O[b * 3], O[b * 3 + 1], O[b * 3 + 2]], w = new Float32Array(bp.n), E = edges(bp), S = new Float32Array(bp.n * 3), C = new Uint8Array(bp.n); for (let i = 0; i < bp.n; i++) { const d = Math.hypot(O[i * 3] - c[0], O[i * 3 + 1] - c[1], O[i * 3 + 2] - c[2]); w[i] = d < 0.03 ? 1 : d < 0.055 ? (0.055 - d) / 0.025 : 0; } for (let it = 0; it < (bp.n > 5000 ? 14 : 3); it++) { S.fill(0); C.fill(0); for (let e = 0; e < E.length; e += 2) { const a = E[e], q = E[e + 1]; if (!w[a] && !w[q]) continue; for (let k = 0; k < 3; k++) { S[a * 3 + k] += O[q * 3 + k]; S[q * 3 + k] += O[a * 3 + k]; } C[a]++; C[q]++; } for (let i = 0; i < bp.n; i++) if (w[i] && C[i]) for (let k = 0; k < 3; k++) O[i * 3 + k] += (S[i * 3 + k] / C[i] - O[i * 3 + k]) * 0.7 * w[i]; } } }
/** Listas que se pueden pasar de un hilo a otro sin copiarlas. */
export function buffers(r) { const l = []; for (const k in r) { const g = r[k]; if (g?.buffer) l.push(g.buffer); else if (g && typeof g === 'object') for (const a in g) if (g[a]?.buffer) l.push(g[a].buffer); } return l; }
