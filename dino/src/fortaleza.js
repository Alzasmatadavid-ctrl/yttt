import { L, FUEGO } from './arch.js';
import * as C from './casas.js';
import * as O from './obras.js';

/* Faro Mayor: fortaleza gótica sobre el cortado. Se dibuja en su propio marco: +z mira al valle (sur) y
   el centro es la explanada. Cada función es una pieza que se carga entera de lejos y en detalle de cerca. */
const PI = Math.PI, TAU = PI * 2, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], DARK = [0.05, 0.045, 0.04];
const ST = [1.08, 1.03, 0.98], RT = [0.27, 0.34, 0.5], KEY = [1.3, 1.24, 1.15], ROJO = [0.72, 0.09, 0.08], ORO = [1.5, 0.98, 0.3], BRASA = [1.9, 0.95, 0.32];
const look = (o) => ({ st: ST, rt: RT, c1: ROJO, c2: ORO, sym: 'faro', r: o.r });

/* ---------- Piezas góticas ---------- */
/** Pináculo de cuatro caras con su cuerpo. */
const pinaculo = (g, x, y, z, w, h, t = ST) => { g.box(L.sillar, w, h * 0.42, w, x, y, z, { t }); g.box(L.sillar, w * 1.25, 0.14, w * 1.25, x, y + h * 0.42, z, { t: mul(t, 1.15), no: 0 }); g.hipAt(x, y + h * 0.42 + 0.14, z, w * 0.95, h * 0.58, mul(t, 0.95)); };
/** Brasero sobre pie de piedra. */
const brasero = (g, x, y, z, s = 1, lod = 0) => { if (!lod) { g.lathe(L.sillar, [[0.5 * s, 0], [0.34 * s, 0.14 * s], [0.2 * s, 0.7 * s], [0.62 * s, 1.05 * s], [0.68 * s, 1.18 * s]], x, y, z, { n: 8, t: mul(ST, 0.7), cap: true }); g.round(x, y, z, 0.5 * s, 0.6 * s, 1.1 * s, L.sillar); for (let i = 0; i < 5; i++) { const a = i * 1.257, e = i ? 0.26 * s : 0; g.lathe(L.liso | FUEGO, [[0.24 * s, 0], [0.2 * s, 0.35 * s], [0.02, (0.8 + (i % 2) * 0.35) * s]], x + Math.sin(a) * e, y + 1.12 * s, z + Math.cos(a) * e, { n: 5, t: i % 2 ? [2.6, 0.75, 0.12] : [3, 1.35, 0.3] }); } } g.light(x, y + 1.8 * s, z, BRASA, 4.5 * s); };
/** Parapeto almenado de (ax, az) a (bx, bz) a la altura y. */
function almenas(g, ax, az, bx, bz, y, lod, st = ST, h = 0.8) { const q = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax); if (q < 0.5) return; g.at((ax + bx) / 2, y, (az + bz) / 2, ry); if (lod) g.box(L.sillar, q, h + 0.55, 0.46, 0, 0, 0, { t: st }); else { g.box(L.sillar, q, h, 0.46, 0, 0, 0, { t: st, no: 11 }); g.box(L.sillar, q, 0.22, 0.75, 0, -0.32, 0, { t: mul(st, 1.12), no: 3 }); const n = Math.max(1, Math.round(q / 2)); for (let i = 0; i < n; i++) { const x = -q / 2 + ((i + 0.5) / n) * q; g.box(L.sillar, (q / n) * 0.55, 0.92, 0.46, x, h, 0, { t: st }); g.hipAt(x, h + 0.92, 0, (q / n) * 0.55, 0.34, mul(st, 1.1)); } } g.wall(0, 0, 0, q, h + 0.9, 0.46, 0, L.sillar); g.end(); }
/** Torre con nervios, anillos, aguja alta, buhardillas y torrecillas colgadas. */
function aguja(g, x, y, z, R, H, o, { sh = 4, sat = 0, low = 4, slim = 0.94, a = 0, flag = false, at = 0.7, k = 0.3 } = {}, lod) {
  const { st, rt, r, c1, c2 } = o; g.at(x, y, z, a); C.torre(g, R, H, { st, rt, top: 'aguja', lod, r, sh, c1: flag ? c1 : null, c2, low, slim, win: !lod });
  if (!lod) {
    const n = R > 3 ? 8 : 6; for (let i = 0; i < n; i++) { const q = (i / n) * TAU; g.box(L.sillar, 0.42, H - 1.2, 0.5, Math.sin(q) * R * 0.99, 0, Math.cos(q) * R * 0.99, { ry: q, t: mul(st, 1.1), bat: 0.16, no: 40 }); }
    for (const e of [0.34, 0.66]) { const q = R * (1 + (slim - 1) * e); g.lathe(L.sillar, [[q, H * e], [q + 0.3, H * e + 0.24], [q + 0.3, H * e + 0.5], [q, H * e + 0.74]], 0, 0, 0, { n: 14, t: mul(st, 1.14) }); }
    const q = R * slim, h = q * sh; for (let i = 0; i < 4; i++) { const b = (i / 4) * TAU + 0.4, e = q * 1.02; g.at(Math.sin(b) * e, H + h * 0.1, Math.cos(b) * e, b); const w = q * 0.42; g.box(L.sillar, w, w * 1.25, w * 1.5, 0, 0, -w * 0.55, { t: mul(st, 1.06), no: 40 }); C.ventana(g, 0, w * 0.22, w * 0.52, w * 0.78, { r: () => 0, stone: null, z: w * 0.2 }); g.tri([-w * 0.62, w * 1.22, w * 0.24], [w * 0.62, w * 1.22, w * 0.24], [0, w * 2.2, w * 0.24], L.sillar, [[0, 0], [0.4, 0], [0.2, 0.2]], mul(st, 1.12)); for (const s of [-1, 1]) g.quad(s > 0 ? [w * 0.68, w * 1.14, w * 0.3] : [0, w * 2.3, w * 0.3], s > 0 ? [w * 0.68, w * 1.14, -w * 1.2] : [0, w * 2.3, -w * 1.2], s > 0 ? [0, w * 2.3, -w * 1.2] : [-w * 0.68, w * 1.14, -w * 1.2], s > 0 ? [0, w * 2.3, w * 0.3] : [-w * 0.68, w * 1.14, w * 0.3], L.teja, [[0, 0], [0.7, 0], [0.7, 0.6], [0, 0.6]], rt); g.end(); }
  }
  for (let i = 0; i < sat; i++) { const b = ((i + 0.5) / sat) * TAU, e = R * (1 + (slim - 1) * at) * 1.04, q = R * k; g.at(Math.sin(b) * e, H * at, Math.cos(b) * e, b); g.lathe(L.sillar, [[0.05, -q * 2.6], [q * 1.15, 0]], 0, 0, 0, { n: lod ? 6 : 9, t: mul(st, 0.9) }); C.torre(g, q, H * (1 - at) * 0.9 + q * 1.5, { st: mul(st, 1.04), rt, top: 'aguja', lod, r, sh: 5.2, low: 0, n: 8, win: false }); g.end(); }
  g.end();
}
/** Lienzo de muralla entre dos puntos, con contrafuertes. El exterior mira lejos del centro. */
function muro(g, ax, az, bx, bz, h, o, lod, { low = 12, t = 3, butt = 7 } = {}) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az); let nx = (bz - az) / len, nz = -(bx - ax) / len; if (nx * mx + nz * (mz - 6) < 0) { nx = -nx; nz = -nz; } g.at(mx, 0, mz, Math.atan2(nx, nz)); C.lienzo(g, len, h, { st: o.st, lod, low, t });
  const n = Math.max(1, Math.round(len / butt)); for (let i = 0; i < n; i++) { const x = -len / 2 + ((i + 0.5) / n) * len; g.box(L.sillar, 1.35, h * 0.86 + low, 1.7, x, -low, t / 2 + 0.72, { t: mul(o.st, 1.04), top: 0.28, bat: 0.3, no: 40 }); g.wall(x, -low, t / 2 + 0.72, 1.35, h * 0.86 + low, 1.7, 0, L.sillar); if (!lod) { g.box(L.sillar, 1.6, 0.26, 1.9, x, h * 0.45, t / 2 + 0.7, { t: mul(o.st, 1.16), no: 0 }); pinaculo(g, x, h * 0.86, t / 2 + 0.72, 0.7, 2.1, o.st); } }
  g.end();
}
/** Viaducto recto a lo largo de x: tablero en y = 0 y arcos por debajo. */
function viaducto(g, len, w, h, n, o, lod, gap) {
  const s = len / n, st = o.st; g.box(L.sillar, len, 0.9, w, 0, -0.9, 0, { t: st, no: 0 }); g.deck(0, 0, 0, len, w); if (!lod) g.quad([-len / 2, 0.02, w / 2], [len / 2, 0.02, w / 2], [len / 2, 0.02, -w / 2], [-len / 2, 0.02, -w / 2], L.suelo, [[0, 0], [len / 3, 0], [len / 3, w / 3], [0, w / 3]], C.COL.gris); g.wall(0, -0.9, 0, len, 0.88, w, 0, L.sillar);
  for (let i = 0; i <= n; i++) { const x = -len / 2 + i * s; if (i && i < n) { g.box(L.sillar, 2.2, h + 4, w + 0.5, x, -h - 4, 0, { t: mul(st, 0.95), bat: 0.35, no: 12 }); g.wall(x, -h - 4, 0, 2.2, h + 3.4, w + 0.5, 0, L.sillar); } }
  if (!lod) for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * s; g.at(x, -0.9 - (s - 2.2) * 0.62, 0); C.arco(g, s - 2.2, (s - 2.2) * 0.62, w, 0, mul(st, 0.95), { point: 1.18 }); g.end(); } for (const e of [-1, 1]) { const z = e * (w / 2 - 0.1); if (gap && gap[0] === e) { almenas(g, -len / 2, z, gap[1] - 1, z, 0, lod, st); almenas(g, gap[1] + 1, z, len / 2, z, 0, lod, st); } else almenas(g, -len / 2, z, len / 2, z, 0, lod, st); }
}
/** Rosa de los vientos en el suelo de una plataforma. */
function rosa(g, y, R) { g.lathe(L.suelo, [[R, y], [R * 0.86, y + 0.012]], 0, 0, 0, { n: 32, t: ROJO }); g.lathe(L.suelo, [[R * 0.42, y], [R * 0.36, y + 0.012]], 0, 0, 0, { n: 24, t: ORO }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? 0.55 : 0.82, P = (b, e) => [Math.sin(b) * e, y + 0.02, Math.cos(b) * e]; for (const s of [-1, 1]) { const A = P(a, R * q), B = P(a + s * 0.39, R * 0.2), Z = [0, y + 0.02, 0], c = s > 0 ? [0.95, 0.9, 0.82] : [0.34, 0.33, 0.36]; if (s > 0) g.tri(Z, A, B, L.suelo, [[0, 0], [1, 0], [0.5, 0.5]], c); else g.tri(Z, B, A, L.suelo, [[0, 0], [0.5, 0.5], [1, 0]], c); } } }
/** Escalón ancho a lo largo de z: de (z0, y0) arriba a (z1, y1) abajo. */
function gradas(g, x, w, z0, z1, y0, y1, st, lod) { const n = lod ? 6 : Math.round(Math.abs(y0 - y1) / 0.3), d = (z1 - z0) / n; for (let i = 0; i < n; i++) { const y = y1 + ((y0 - y1) * (n - i)) / n; g.box(L.sillar, w, 1.3, Math.abs(d) + 0.02, x, y - 1.3 - (y0 - y1) / n * 0, z0 + (i + 0.5) * d, { t: i % 2 ? st : mul(st, 0.96), no: 11 }); } g.ramp(x, z0, z1, w, y0, y1); }

/* ---------- Muralla exterior ---------- */
const W = { A: [56, -17], g0: [51, 13.5], G: [51, 23], g1: [51, 32.5], B: [45, 42.5], C: [25, 52], f1: [8.8, 54.5], F: [0, 54.5], f0: [-8.8, 54.5], D: [-25, 52], E: [-45, 41], H: [-54, 19] }, HM = 8.6;
/** Costado de levante: puerta principal, torres y mercado. */
export function fm_levante(g, o0, lod) {
  const o = look(o0); aguja(g, W.A[0], 0, W.A[1], 3.6, 17, o, { sh: 3.6, sat: 4, low: 8, flag: true }, lod); aguja(g, W.B[0], 0, W.B[1], 4.1, 18, o, { sh: 3.5, sat: 5, low: 14 }, lod); muro(g, ...W.A, ...W.g0, HM, o, lod); muro(g, ...W.g1, ...W.B, HM, o, lod, { butt: 5 }); muro(g, ...W.B, ...W.C, HM, o, lod);
  g.at(W.G[0], 0, W.G[1], PI / 2); C.puerta(g, { ...o, h: HM + 1.4, w: 5.4, R: 3.7, d: 6.4, top: 'aguja', lod }); if (!lod) for (const s of [-1, 1]) brasero(g, s * 4.4, 0, 6.2, 1.1); g.end();
  g.at(45.6, 0, 6, -PI / 2); O.escalera(g, { len: 12, h: HM, w: 2, st: o.st }, lod); g.end(); return { ...o0, top: HM };
}
/** Frente del cortado: torres, puerta pequeña y la gran terraza de vuelo. */
export function fm_frente(g, o0, lod) {
  const o = look(o0); aguja(g, W.C[0], 0, W.C[1], 3.7, 16, o, { sh: 3.8, sat: 4, low: 16 }, lod); aguja(g, W.D[0], 0, W.D[1], 3.7, 16.5, o, { sh: 3.8, sat: 4, low: 16 }, lod); muro(g, ...W.C, ...W.f1, HM, o, lod); muro(g, ...W.f0, ...W.D, HM, o, lod); g.at(W.F[0], 0, W.F[1]); C.puerta(g, { ...o, h: HM, w: 5.4, R: 3.1, d: 5, top: 'aguja', lod }); g.end();
  g.at(0, 0, 70); const R = 15; g.lathe(L.sillar, lod ? [[R * 1.12, -46], [R, -3], [R + 0.9, 0.1]] : [[R * 1.12, -46], [R * 1.03, -16], [R * 1.05, -15.6], [R, -14.8], [R, -3.4], [R + 1, -1.2], [R + 1, 0.1]], 0, 0, 0, { n: lod ? 16 : 36, t: ST, cap: true, floor: true, m: L.sillar }); g.round(0, -46, 0, R * 1.12, R, 43, L.sillar); g.round(0, -1.2, 0, R + 1, R + 1, 1.28, L.sillar);
  const n = 12; for (let i = 0; i < n; i++) { const a = -PI * 0.62 + (i / (n - 1)) * PI * 1.24, s = Math.sin(a), c = Math.cos(a); g.box(L.sillar, 2, 40, 2.6, s * (R + 0.7), -46, c * (R + 0.7), { ry: a, t: mul(ST, 1.05), bat: 0.9, top: 0.2, no: 40 }); if (!lod) { g.box(L.sillar, 2.4, 0.4, 3, s * (R + 0.6), -13, c * (R + 0.6), { ry: a, t: KEY, no: 0 }); if (i < n - 1) { const b = a + (PI * 1.24) / (n - 1) / 2; g.at(Math.sin(b) * (R + 0.05), -11.5, Math.cos(b) * (R + 0.05), b); C.ventana(g, 0, 0, 1.5, 4, { r: o.r, stone: KEY, arch: true }); g.end(); } } }
  if (!lod) { rosa(g, 0.13, 11.5); for (let i = 0; i < 26; i++) { const a = -PI * 0.78 + (i / 25) * PI * 1.56; g.box(L.sillar, 1.1, 0.75, 0.5, Math.sin(a) * (R + 0.6), 0.1, Math.cos(a) * (R + 0.6), { ry: a, t: KEY }); } for (const a of [-2.1, -1.25, -0.42, 0.42, 1.25, 2.1]) brasero(g, Math.sin(a) * (R - 1), 0.1, Math.cos(a) * (R - 1), 1.35); } else for (const a of [-1.25, 1.25]) g.light(Math.sin(a) * R, 2, Math.cos(a) * R, BRASA, 7);
  g.end(); return { ...o0, top: 0.1 };
}
/** Costado de poniente: torres, plataforma alta para dragones y puente. */
export function fm_poniente(g, o0, lod) {
  const o = look(o0); aguja(g, W.E[0], 0, W.E[1], 4.3, 19, o, { sh: 3.5, sat: 5, low: 14, flag: true }, lod); aguja(g, W.H[0], 0, W.H[1], 3.5, 15, o, { sh: 4, sat: 3, low: 8 }, lod); muro(g, ...W.D, ...W.E, HM, o, lod); muro(g, ...W.E, ...W.H, HM, o, lod);
  g.at(-60, 0, -2); const R = 12.5, T = 9; g.lathe(L.sillar, lod ? [[9.4, -9], [8.4, 3], [R, T]] : [[9.8, -9], [9, -1], [8.4, 1.5], [8.4, 3.4], [9.3, 4.4], [9.3, 4.9], [10.6, 6.2], [10.6, 6.7], [R, 8], [R, T]], 0, 0, 0, { n: lod ? 12 : 30, t: ST, cap: true, floor: true, m: L.sillar }); g.round(0, -9, 0, 9.6, 8.4, 13, L.sillar); g.round(0, 4, 0, 9.2, 10.6, 2.6, L.sillar); g.round(0, 6.6, 0, 10.8, R, 2.38, L.sillar);
  if (!lod) { rosa(g, T + 0.03, 9.5); for (let i = 0; i < 22; i++) { const a = PI / 2 + 0.3 + (i / 21) * (TAU - 0.6); g.box(L.sillar, 1.1, 0.7, 0.5, Math.sin(a) * (R - 0.4), T, Math.cos(a) * (R - 0.4), { ry: a, t: KEY }); } for (let i = 0; i < 5; i++) { const a = PI / 2 + 0.62 + i * 1.26; brasero(g, Math.sin(a) * (R - 1.6), T, Math.cos(a) * (R - 1.6), 1.25); } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.box(L.sillar, 0.9, 11, 1, Math.sin(a) * 8.6, -7, Math.cos(a) * 8.6, { ry: a, t: mul(ST, 1.08), top: 0.12, bat: 0.2, no: 40 }); } } g.end();
  g.at(-39.5, T, -2); viaducto(g, 17.4, 5, 9, 2, o, lod, [1, -1.5]); g.end(); return { ...o0, top: T };
}

/* ---------- Terraza central, escalinata y gran sala ---------- */
const TM = 9;
export function fm_terraza(g, o0, lod) {
  const o = look(o0), w = 62, d = 47, z0 = 10; g.box(L.sillar, w, TM + 5, d, 0, -5, z0 - d / 2, { t: ST, no: 8, bat: lod ? 0 : 0.5 }); g.wall(0, -5, z0 - d / 2, w, TM + 5, d, 0, L.sillar); g.deck(0, TM, z0 - d / 2, w, d); g.quad([-w / 2, TM + 0.03, z0], [w / 2, TM + 0.03, z0], [w / 2, TM + 0.03, z0 - d], [-w / 2, TM + 0.03, z0 - d], L.suelo, [[0, 0], [w / 3, 0], [w / 3, d / 3], [0, d / 3]], [0.78, 0.77, 0.8]);
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const x = s * (6.6 + i * 5.1); g.box(L.sillar, 1.2, TM - 0.4, 1.5, x, 0, z0 + 0.6, { t: mul(ST, 1.06), bat: 0.25, top: 0.1, no: 40 }); g.wall(x, 0, z0 + 0.6, 1.2, TM - 0.4, 1.5, 0, L.sillar); if (!lod) pinaculo(g, x, TM - 0.4, z0 + 0.62, 0.85, 3.2, ST); if (i < 4) { g.at(x + s * 2.55, 0, z0 + (lod ? 0.03 : 0.26)); if (lod) g.quad([-0.9, 1.9, 0], [0.9, 1.9, 0], [0.9, 6.4, 0], [-0.9, 6.4, 0], L.vidrio, [[0, 0], [1, 0], [1, 2], [0, 2]], [1, 1, 1], [0, 0, 1]); else { C.ventana(g, 0, 1.9, 1.9, 3.3, { r: () => 0, stone: KEY, arch: true, n: 2 }); } g.end(); } } almenas(g, s * 5.6, z0 - 0.25, s * 28, z0 - 0.25, TM, lod); almenas(g, s * 30.8, 6, s * 30.8, s < 0 ? 1.2 : -36, TM, lod); if (s < 0) almenas(g, -30.8, -5.2, -30.8, -36, TM, lod);
    aguja(g, s * 30.6, 0, z0 - 0.4, 4.3, s > 0 ? 29 : 32, o, { sh: 4, sat: 4, low: 5, flag: s < 0, at: 0.74 }, lod);
    for (let k = 0; k < 4; k++) { const z = z0 + 4.25 * (k + 0.5), y = TM * (1 - k / 4) + 0.85; g.box(L.sillar, 1.3, y + 3, 4.25, s * 5.6, -3, z, { t: ST, no: 8 }); g.wall(s * 5.6, -3, z, 1.3, y + 3, 4.25, 0, L.sillar); if (!lod) { g.box(L.sillar, 1.6, 0.24, 4.5, s * 5.6, y, z, { t: KEY, no: 0 }); if (k % 2) brasero(g, s * 5.6, y + 0.24, z + 1.2, 0.85); else pinaculo(g, s * 5.6, y + 0.24, z + 1.4, 0.9, 2.6, ST); } } }
  gradas(g, 0, 9.9, z0, z0 + 17, TM, 0, mul(ST, 1.06), lod); if (!lod) { for (const s of [-1, 1]) { C.estandarte(g, s * 16.8, TM - 0.7, z0 + 0.5, 1.7, 6.4, ROJO, ORO, 'faro'); } g.at(0, TM, 7.4); g.lathe(L.sillar, [[1.5, 0], [1.4, 0.35]], 0, 0, 0, { n: 12, t: KEY, cap: true }); g.end(); } return { ...o0, top: TM };
}
/** Gran sala: nave con arbotantes, dos torres de fachada, rosetón y arcos. */
export function fm_sala(g, o0, lod) {
  const o = look(o0), w = 15, l = 34, h = 20; g.at(0, TM, -13); const room = O.nave(g, w, l, h, { st: ST, rt: RT, r: o.r, lod, pit: 2.35, door: 3.3, rose: true, id: o0.id });
  for (const s of [-1, 1]) {
    const m = Math.round(l / 4); for (let j = 1; j < m; j += lod ? 2 : 1) { const z = -l / 2 + (j / m) * l, x = s * 13.4; g.box(L.sillar, 1.7, 13, 1.25, x, 0, z, { t: ST, bat: 0.3, top: 0.1 }); g.wall(x, 0, z, 1.7, 13, 1.25, 0, L.sillar); if (!lod) pinaculo(g, x, 13, z, 1.05, 5, ST); let q = [x - s * 0.5, 12.2, z]; for (let k = 1; k <= 5; k++) { const e = k / 5, p = [s * (12.9 - 4.9 * e), 12.2 + 5.4 * Math.sin((e * PI) / 2), z]; g.pole(L.sillar, q, p, 0.42, 0.42, { n: 4, t: mul(ST, 1.08) }); q = p; } }
    g.at(s * 10.8, 0, l / 2 - 2.4); O.torreCuadrada(g, 6, s > 0 ? 37 : 34, { st: ST, rt: RT, lod, r: o.r, sh: 22, c1: ROJO, c2: ORO }); g.end(); if (!lod) C.estandarte(g, s * 3.5, 15.4, l / 2 + 0.35, 1.7, 8.5, ROJO, ORO, 'faro');
  }
  if (!lod) { for (let i = 0; i < 9; i++) { const x = -w / 2 + ((i + 0.5) / 9) * w, y = h + 0.7 + (w / 2 - Math.abs(x)) * 2.35; pinaculo(g, x, y + 0.2, l / 2 + 0.1, 0.5, 2.4, ST); } for (const s of [-1, 1]) brasero(g, s * 4.6, 0, l / 2 + 2.6, 1.3); g.lathe(L.hierro, [[0.1, h + w * 1.175 + 0.8], [0.35, h + w * 1.175 + 1.4], [0.06, h + w * 1.175 + 2], [0.04, h + w * 1.175 + 5]], 0, 0, l / 2 - 0.3, { n: 6, t: C.COL.oro }); }
  g.end(); return { ...o0, w, d: l, rooms: [room], fl: 0.7, T: 0.5, top: TM + 21 };
}
/** Alas del palacio, a los lados de la gran sala. */
export function fm_alas(g, o0, lod) { const o = look(o0); for (const s of [-1, 1]) { g.at(s * 22.6, TM, -20); O.nave(g, 9, 20, s > 0 ? 12 : 14, { st: mul(ST, 1.03), rt: RT, r: o.r, lod, pit: 2.3, door: 0, rose: false, FL: 0.6 }); if (!lod) { C.ventana(g, 0, 1.4, 2.2, 5, { r: () => 0, stone: KEY, arch: true, z: 10.02, n: 2 }); C.estandarte(g, -3, 9.5, 10.3, 1.2, 5, ROJO, ORO, 'faro'); C.estandarte(g, 3, 9.5, 10.3, 1.2, 5, ROJO, ORO, 'faro'); } g.end(); aguja(g, s * 28.4, TM, -30.5, 2.6, s > 0 ? 34 : 29, o, { sh: 5, low: 1, sat: 3 }, lod); aguja(g, s * 17.4, TM, -31.5, 2.1, s > 0 ? 27 : 31, o, { sh: 5.4, low: 1 }, lod); } return { ...o0, top: TM + 14 }; }

/* ---------- Torre de la luz y bosque de agujas ---------- */
export const LUZ = [0, 96, -46];
export function fm_luz(g, o0, lod) {
  const o = look(o0), H = LUZ[1], R = 8.4, q = 5.3; aguja(g, -15.5, 0, -43, 3.7, 60, o, { sh: 5, sat: 5, low: 4, flag: true, slim: 0.86 }, lod); aguja(g, 16, 0, -44, 4.1, 69, o, { sh: 5, sat: 6, low: 4, flag: true, slim: 0.84 }, lod); aguja(g, -32, 0, -39, 3.4, 46, o, { sh: 4.8, sat: 4, low: 6 }, lod); aguja(g, 33, 0, -38, 3.2, 52, o, { sh: 5.2, sat: 4, low: 6 }, lod); aguja(g, -8.6, 0, -39.5, 2.2, 52, o, { sh: 6, low: 0 }, lod); aguja(g, 8.8, 0, -39.8, 2.1, 57, o, { sh: 6, low: 0 }, lod);
  g.at(0, 0, LUZ[2]); const e = (y) => R + ((q - R) * y) / H, n = lod ? 10 : 20; g.lathe(L.sillar, lod ? [[R * 1.1, -6], [e(88), 88], [10.6, H - 1]] : [[R * 1.12, -6], [R * 1.04, 0], [e(6), 6], [e(33), 33], [e(33) + 1, 34.5], [e(33) + 1, 35.4], [e(36), 36], [e(63), 63], [e(63) + 1.2, 65], [e(63) + 1.2, 66], [e(66.4), 66.4], [e(87), 87], [7.4, 90], [7.4, 90.8], [9.4, 93], [9.4, 93.8], [10.8, H - 0.8], [10.8, H]], 0, 0, 0, { n, t: ST, cap: true, floor: true, m: L.sillar }); g.round(0, -6, 0, R * 1.08, e(87), 93, L.sillar); g.round(0, 87, 0, e(87), 10.8, H - 87 - 0.02, L.sillar);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; g.box(L.sillar, 1.1, 58, 1.5, Math.sin(a) * (R - 0.1), 0, Math.cos(a) * (R - 0.1), { ry: a, rx: -0.0325, t: mul(ST, 1.08), bat: 0.35, top: 0.1, no: 40 }); if (lod) continue; pinaculo(g, Math.sin(a) * (e(35) + 0.7), 35.4, Math.cos(a) * (e(35) + 0.7), 0.7, 3.2, ST); pinaculo(g, Math.sin(a) * (e(66) + 0.9), 66, Math.cos(a) * (e(66) + 0.9), 0.75, 4, ST); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, y = 62; g.at(Math.sin(a) * (e(y) + 0.9), y, Math.cos(a) * (e(y) + 0.9), a); g.lathe(L.sillar, [[0.05, -5], [1.75, 0]], 0, 0, 0, { n: lod ? 6 : 10, t: mul(ST, 0.92) }); C.torre(g, 1.5, 15, { st: mul(ST, 1.05), rt: RT, top: 'aguja', lod, r: o.r, sh: 6, low: 0, n: 9 }); g.end(); }
  for (let f = 0; f < (lod ? 5 : 11); f++) for (let i = 0; i < 4; i++) { const y = lod ? 14 + f * 16 : 9 + f * 7.2, a = (i / 4) * TAU + (f % 2) * 0.785, z = e(y) + (lod ? 0.12 : 0.06); if (y > 86) continue; g.at(Math.sin(a) * z, y, Math.cos(a) * z, a); if (lod) g.quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 3.2, 0], [-0.5, 3.2, 0], L.vidrio, [[0, 0], [1, 0], [1, 2], [0, 2]], [1, 1, 1], [0, 0, 1]); else C.ventana(g, 0, 0, 0.95, 2.4, { r: o.r, stone: KEY, arch: true }); g.end(); }
  if (!lod) { rosa(g, H + 0.03, 9); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; g.box(L.sillar, 1, 0.65, 0.45, Math.sin(a) * 10.5, H, Math.cos(a) * 10.5, { ry: a, t: KEY }); } }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = Math.sin(a) * 4.5, z = Math.cos(a) * 4.5; g.lathe(L.sillar, [[0.62, H], [0.45, H + 0.5], [0.4, H + 8.4], [0.7, H + 9]], x, 0, z, { n: lod ? 5 : 8, t: KEY, solid: true }); if (!lod) { const b = a + PI / 8, c = 4.5 * Math.cos(PI / 8); g.at(Math.sin(b) * c, H + 6.2, Math.cos(b) * c, b); C.arco(g, 2.7, 2.8, 0.7, 0, ST, { point: 1.3 }); g.end(); pinaculo(g, Math.sin(a) * 5.6, H + 9.6, Math.cos(a) * 5.6, 0.7, 4, ST); } }
  g.lathe(L.sillar, [[5.3, H + 8.9], [6, H + 9.3], [6, H + 9.9]], 0, 0, 0, { n, t: KEY, cap: true }); g.lathe(L.teja, lod ? [[5.6, H + 9.8], [0.05, H + 38]] : [[5.7, H + 9.8], [4.5, H + 13], [2.1, H + 23], [0.06, H + 38]], 0, 0, 0, { n, t: RT }); if (!lod) g.lathe(L.hierro, [[0.1, H + 37.8], [0.4, H + 38.4], [0.08, H + 39.2], [0.05, H + 43]], 0, 0, 0, { n: 6, t: C.COL.oro });
  g.lathe(L.sillar, [[2.6, H], [2.9, H + 0.9], [2.5, H + 1.2]], 0, 0, 0, { n: 12, t: mul(ST, 0.7), cap: true, solid: true }); for (let i = 0; i < (lod ? 1 : 7); i++) { const a = i * 0.9, d = i ? 1.2 : 0; g.lathe(L.liso | FUEGO, [[i ? 0.7 : 2, H + 1.2], [i ? 0.6 : 1.7, H + 2.8], [0.05, H + (i ? 4.4 + (i % 3) : 7.4)]], Math.sin(a) * d, 0, Math.cos(a) * d, { n: 7, t: i % 2 ? [3.2, 1, 0.16] : [3.6, 1.7, 0.42] }); } g.light(0, H + 4.5, 0, [2.8, 1.6, 0.62], 62); g.end(); return { ...o0, top: H };
}

/* ---------- Patio de cornisas: el recorrido para aprender a trepar ---------- */
/** Empedrado de la explanada: sigue el trazado de la muralla. */
export function fm_suelo(g, o0, lod) {
  const P = [W.A, W.G, W.B, W.C, W.F, W.D, W.E, W.H, [-52, -6], [-34, -36], [34, -36]], S = lod ? 12 : 6; for (let z = -36; z < 56; z += S) { const cut = (Z) => { let a = 1e9, b = -1e9; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if ((p[1] - Z) * (q[1] - Z) > 0 || p[1] === q[1]) continue; const x = p[0] + ((q[0] - p[0]) * (Z - p[1])) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); } return a < b ? [a + 1, b - 1] : null; }, A = cut(z + 0.01), B = cut(Math.min(54, z + S) - 0.01); if (!A || !B) continue; const n = lod ? 2 : 6, z1 = Math.min(54, z + S); for (let i = 0; i < n; i++) { const X = (R, k) => R[0] + ((R[1] - R[0]) * k) / n, V = (x, Z) => [x, 0.06, Z], c = [[X(A, i), z], [X(B, i), z1], [X(B, i + 1), z1], [X(A, i + 1), z]], k = 0.86 + 0.16 * Math.sin(i * 2.3 + z * 0.37); g.quad(V(...c[0]), V(...c[1]), V(...c[2]), V(...c[3]), L.suelo, c.map(([x, Z]) => [x / 3, -Z / 3]), [1.02 * k, 0.97 * k, 0.9 * k], [0, 1, 0]); } } return { ...o0, top: 0 };
}
export const PATIO = { salida: [-10.5, 0, 24.4], meta: [-13.4, 0, 45.2], arbol: [-14.5, 34.5] };
export function fm_patio(g, o0, lod) {
  const o = look(o0), S = (x, y, z, w, h, d, t = ST, l = L.sillar, no = 8) => { g.box(l, w, h, d, x, y, z, { t, no }); g.wall(x, y, z, w, h, d, 0, l); }, cap = (x, y, z, w, d) => { if (!lod) g.box(L.sillar, w + 0.24, 0.16, d + 0.24, x, y - 0.16, z, { t: KEY, no: 0 }); }, wood = C.COL.roble;
  // barandilla y muros de tres alturas
  g.pole(L.viga, [-14.5, 0.9, 19], [-14.5, 0.9, 25.6], 0.07, 0.07, { n: 6, t: wood }); for (let i = 0; i < 4; i++) g.pole(L.viga, [-14.5, -0.3, 19 + i * 2.2], [-14.5, 0.95, 19 + i * 2.2], 0.08, 0.07, { n: 6, t: wood }); g.wall(-14.5, 0, 22.3, 0.16, 0.95, 6.8, 0, L.tabla);
  S(-19, -1, 22.3, 0.6, 2.15, 6.6); cap(-19, 1.15, 22.3, 0.6, 6.6); S(-23.6, -1, 22.3, 1.3, 3.35, 6.6); cap(-23.6, 2.35, 22.3, 1.3, 6.6); S(-29, -1, 22.3, 2.6, 5.7, 6.6); cap(-29, 4.7, 22.3, 2.6, 6.6);
  // viga estrecha y torre en cruz, con esquinas hacia dentro y hacia fuera y dos cornisas
  g.box(L.viga, 6.9, 0.3, 0.34, -33.7, 4.4, 22.3, { t: C.COL.miel, no: 0 }); g.deck(-33.7, 4.7, 22.3, 6.9, 0.34); g.wall(-33.7, 4.4, 22.3, 6.9, 0.28, 0.34, 0, L.viga);
  const X = -40, Z = 22.3, HT = 9.6; S(X, -1, Z, 6, HT + 1, 2.6); S(X, -1, Z, 2.6, HT + 1, 6); for (const y of [2.9, 6.1]) { g.box(L.sillar, 6.6, 0.3, 3.2, X, y, Z, { t: KEY, no: 0 }); g.box(L.sillar, 3.2, 0.3, 6.6, X, y, Z, { t: KEY, no: 0 }); g.wall(X, y, Z, 6.6, 0.3, 3.2, 0, L.sillar); g.wall(X, y, Z, 3.2, 0.3, 6.6, 0, L.sillar); } if (!lod) for (const [a, b] of [[2.8, 1.1], [-2.8, 1.1], [2.8, -1.1], [-2.8, -1.1], [1.1, 2.8], [-1.1, 2.8], [1.1, -2.8], [-1.1, -2.8]]) pinaculo(g, X + a, HT, Z + b, 0.42, 1.7, ST);
  // tejados que se saltan de uno a otro
  for (const [x, z, w, d, s] of [[-29, 31.6, 7, 6.4, 1], [-37.6, 33.2, 6.4, 6.8, 2]]) { g.at(x, 0, z); C.casa(g, { ...o, r: o.r, w, d, n: 1, hs: [2.7], b: L.campo, bt: ST, rf: L.teja, rt: s > 1 ? RT : C.COL.tejaV, pit: 0.72, ax: 1, ch: 0, dm: 0, fl: 0.25, flare: 0, sag: 0, id: null, win: 0.7, low: 2 }, lod); g.end(); }
  // muro con ventana para colarse
  g.at(-23, 0, 41.5); S(-2.15, -1, 0, 3, 4.8, 0.6); S(2.15, -1, 0, 3, 4.8, 0.6); S(0, -1, 0, 1.3, 2.05, 0.6, ST, L.sillar, 11); S(0, 2.55, 0, 1.3, 1.25, 0.6, ST, L.sillar, 3); if (!lod) { for (const s of [-1, 1]) g.box(L.sillar, 0.22, 1.5, 0.8, s * 0.76, 1.05, 0, { t: KEY, no: 0 }); g.box(L.sillar, 1.74, 0.24, 0.8, 0, 2.55, 0, { t: KEY, no: 0 }); g.box(L.sillar, 1.74, 0.14, 0.8, 0, 0.95, 0, { t: KEY, no: 0 }); } cap(0, 3.8, 0, 7.3, 0.6); g.end();
  // peñasco con repisas, apoyado en la muralla
  const r = o.r; g.at(-46.2, 0, 31.4, 1.13); for (let i = 0; i < 7; i++) { const w = 3.2 + r() * 2.2, y = i * 1.15 - 0.4, q = 2.6 - i * 0.24; g.box(L.campo, w, 1.35, q, (r() - 0.5) * 2.2, y, 0.2 - q * 0.12, { ry: (r() - 0.5) * 0.24, t: mul([0.86, 0.84, 0.78], 0.86 + r() * 0.24), no: 8, bat: 0.08, solid: true }); if (i % 2) g.box(L.campo, 1.1 + r(), 0.34, q + 0.7, (r() - 0.5) * 3.4, y + 0.7, 0.2, { t: [1, 0.97, 0.9], no: 0, solid: true }); } g.end();
  // soporte de la campana de salida y de la de llegada
  for (const [x, , z] of [PATIO.salida, PATIO.meta]) { for (const s of [-1, 1]) g.pole(L.viga, [x + s * 0.7, -0.3, z], [x + s * 0.5, 2.7, z], 0.1, 0.08, { n: 6, t: wood }); g.pole(L.viga, [x - 0.8, 2.6, z], [x + 0.8, 2.6, z], 0.09, 0.09, { n: 6, t: wood }); g.lathe(L.hierro, [[0.36, 1.72], [0.32, 1.8], [0.21, 2.16], [0.14, 2.42], [0.03, 2.5]], x, 0, z, { n: 12, t: C.COL.oro }); if (!lod) g.lathe(L.hierro, [[0.02, 1.62], [0.07, 1.66], [0.02, 1.76]], x, 0, z, { n: 6, t: C.COL.hierro }); }
  if (!lod) { g.at(-13.4, 0, 47.6); for (const [x, c] of [[-1.3, ROJO], [1.3, ROJO]]) { g.pole(L.viga, [x, -0.2, 0], [x, 3.6, 0], 0.07, 0.06, { n: 5, t: wood }); C.bandera(g, x, 2.6, 0, 1, c, ORO, 1.2); } g.end(); }
  // torno de la tirolina: poste sobre la torre y anclaje en el suelo
  g.pole(L.viga, [X, HT, Z + 2.4], [X, HT + 2.5, Z + 2.4], 0.13, 0.1, { n: 6, t: wood }); g.pole(L.viga, [X + 0.6, HT, Z + 1.7], [X, HT + 1.7, Z + 2.4], 0.08, 0.07, { n: 5, t: wood }); g.pole(L.viga, [-17, -0.3, 47], [-17, 2.6, 47], 0.14, 0.11, { n: 6, t: wood }); return { ...o0, top: HT };
}

/** Poste de tirolina: anclaje, tirante y farol. `far` = el de llegada, con tarima. */
export function fm_poste(g, o0, lod) {
  const o = look(o0), wood = C.COL.roble; g.pole(L.viga, [0, -1.2, 0], [0, 3.5, 0], 0.17, 0.13, { n: 7, t: wood }); g.pole(L.viga, [0, -0.6, o.far ? 1.6 : -1.6], [0, 2.7, 0], 0.1, 0.09, { n: 6, t: wood }); g.pole(L.viga, [-0.6, 2.9, 0], [0.6, 2.9, 0], 0.08, 0.08, { n: 6, t: wood }); g.wall(0, -0.6, 0, 0.3, 4, 0.3, 0, L.tabla);
  if (o.far) { g.box(L.tabla, 4.4, 0.24, 4.2, 0, -0.1, -2.3, { t: wood, no: 0 }); g.deck(0, 0.14, -2.3, 4.4, 4.2); for (const [x, z] of [[-1.9, -0.6], [1.9, -0.6], [-1.9, -4], [1.9, -4]]) g.pole(L.viga, [x, -2.4, z], [x, -0.05, z], 0.13, 0.12, { n: 5, t: wood }); }
  if (!lod) { g.lathe(L.hierro, [[0.02, 3.42], [0.16, 3.36], [0.14, 3.2], [0.02, 3.14]], 0, 0, 0, { n: 8, t: C.COL.hierro }); g.box(L.liso | FUEGO, 0.16, 0.24, 0.16, 0.5, 2.5, 0, { t: [2.6, 1.4, 0.5], no: 0 }); g.light(0.5, 2.6, 0, [1.5, 0.8, 0.3], 9); } return { ...o0, top: 3.6 };
}
/** Donde acaba la gran tirolina, junto a Vereda. */
export const LLEGADA = [280, 480];

/* ---------- Reparto ---------- */
/** Piezas de la fortaleza en coordenadas del mundo, listas para cargarse por separado. */
export function fortaleza(p, groundY) {
  const at = (fn, x, z, R, extra = {}) => ({ fn, x: p.x, y: p.y, z: p.z, ry: PI, cx: p.x - x, cz: p.z - z, R, seed: 5, o: {}, id: 'faro:' + fn, ...extra }), put = (fn, x, z, ry, o = {}, y = 0, R) => ({ fn, x: p.x - x, y: p.y + y, z: p.z - z, ry: ry + PI, o, ...(R && { R }) });
  const sala = { fn: 'fm_sala', pub: true, i: 0, cx: p.x, cz: p.z + 13, x: p.x, z: p.z + 13, ry: PI, w: 15, d: 34, front: [p.x, p.z - 6] };
  return [
    ['faro:suelo', [at('fm_suelo', 0, 10, 46)]], ['faro:levante', [at('fm_levante', 48, 16, 24)]], ['faro:frente', [at('fm_frente', 0, 60, 27)]], ['faro:poniente', [at('fm_poniente', -50, 18, 24)]], ['faro:terraza', [at('fm_terraza', 0, -4, 30)]], ['faro:sala', [at('fm_sala', 0, -13, 20, { lot: sala })]], ['faro:alas', [at('fm_alas', 0, -22, 29)]], ['faro:luz', [at('fm_luz', 0, -42, 22)]], ['faro:patio', [at('fm_patio', -28, 32, 19)]],
    ['faro:vuelo', [put('fm_poste', -9, 82, 0, {}, 0, 3)]], ...(groundY ? [['faro:llegada', [{ fn: 'fm_poste', x: LLEGADA[0], y: groundY(...LLEGADA), z: LLEGADA[1], ry: Math.atan2(p.x + 9 - LLEGADA[0], p.z - 82 - LLEGADA[1]) + PI, o: { far: true }, R: 4 }]]] : []),
    ['faro:mercado', [put('herreria', 39.5, -3, -PI / 2, {}, 0, 8), put('establo', 41, 36, -2.4, {}, 0, 8), put('puesto', 16, 32, 0.5, { c: 0 }), put('puesto', 24, 30, -0.4, { c: 2, kind: 'pan' }), put('puesto', 30, 36, -1.2, { c: 1, kind: 'tela' }), put('fuente', 22, 38.5, 0, { s: 1 }, 0, 3), put('diana', 12, 48.4, PI), put('diana', 15, 48.8, PI), put('diana', 18, 49.2, PI), put('carro', 34, 28, 0.8), put('barriles', 33.6, 6, 0), put('barriles', 12.4, 13.6, 0), put('lena', 34, -9, 1.4), put('banco', 18.6, 36, -0.8), put('banco', 25.4, 41, 2.6), ...[[8, 30], [-8, 30], [34, 20], [10, 44], [-8.6, 46], [28, 45]].map(([x, z]) => put('farol', x, z, 0, { h: 3.2 }))]],
  ];
}
/** Cuerdas, cadenas y tirolinas de Faro Mayor, en el mismo marco. */
export function cuerdas(p, groundY, goal) {
  const at = (x, y, z) => [p.x - x, p.y + y, p.z - z], L = [
    { a: at(-41, 9.15, 0.75), len: 8.6, top: at(-41, 9, -0.6), kind: 'cuerda' }, { a: at(0.4, 0.35, 86.2), len: 17, top: at(0.4, 0.1, 85), kind: 'cadena' }, { a: at(-7.2, 9.1, 10.45), len: 8.6, top: null, kind: 'cadena' }, { a: at(-40, 12, 24.7), b: at(-17, 2.4, 47) },
  ]; if (goal) L.push({ a: at(-9, 3.4, 82), b: goal, big: true }); return L;
}
