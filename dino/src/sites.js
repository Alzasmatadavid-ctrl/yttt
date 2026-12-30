import * as THREE from 'three';
import { Kit, floorAt, pushOut } from './kit.js';
import { mats, tex, time } from './materials.js';
import { SKY_GLSL, env } from './env.js';
import { BRIDGES, PLACES, RUINS } from './places.js';
import { cueva, reino, ruina } from './reino.js';
import { noise } from './terrain.js';
import { decks, groundY, WATER } from './util.js';
import { lerp, seeded } from './math.js';

/* Lugares hechos por personas: Faro Mayor, puentes, aldeas, el reino del árbol y las ruinas.
   Se levantan cuando te acercas y se guardan; lo monumental está siempre, para verlo de lejos. */
const DARK = [0.5, 0.5, 0.56], MID = [0.66, 0.65, 0.66], PALE = [0.95, 0.9, 0.8], LOG = [0.92, 0.8, 0.66], OLD = [0.62, 0.56, 0.5], THATCH = [1.75, 1.42, 0.78], RED = [0.42, 0.07, 0.05], BLUE = [0.07, 0.16, 0.26], GOLD = [0.75, 0.48, 0.12];
const FIRE = [1.9, 0.95, 0.32];

/* ---------- Piezas repetidas ---------- */
export function brazier(k, x, y, z, s = 1) { k.cyl('stone', 0.5 * s, 0.8 * s, 0.5 * s, x, y + 0.7 * s, z, { n: 8, tint: DARK }).cyl('stone', 0.42 * s, 0.24 * s, 0.75 * s, x, y, z, { n: 8, tint: DARK }); flame(k, x, y + 1.05 * s, z, 1.05 * s); k.light(x, y + 1.7 * s, z, FIRE, 5 * s); }
export function banner(k, x, y, z, w, h, col, ry = 0) { k.box('cloth', w, h, 0.06, x, y - h, z, { ry, tint: col, ao: 0.4, seg: 3, rough: 0.25 }); k.box('cloth', w * 0.34, h * 0.42, 0.09, x, y - h * 0.72, z, { ry, rz: 0, tint: GOLD, ao: 0 }); k.box('wood', w + 0.7, 0.16, 0.16, x, y, z, { ry, tint: OLD }); }
function crenels(k, x0, x1, z, y, ry = 0, tint = DARK) { const n = Math.floor(Math.abs(x1 - x0) / 3.6); for (let i = 0; i <= n; i++) k.box('stone', 2, 1.7, 1.1, lerp(x0, x1, i / n), y, z, { ry, tint, ao: 0 }); }
function slits(k, x0, x1, y, z, n, h = 2.4, w = 0.65) { for (let i = 0; i < n; i++) k.box('window', w, h, 0.3, lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5), y, z, { ao: 0 }); }
/** Plataforma de aterrizaje en voladizo. */
function perch(k, x, y, z, r, up = 7) { k.cyl('stone', r * 0.34, r, up, x, y - up, z, { n: 14, tint: DARK, ao: 0.6 }); k.cyl('stone', r + 0.4, r + 0.4, 1.3, x, y - 1.1, z, { n: 20, tint: MID, floor: true, ao: 0 }); for (let i = 0; i < 3; i++) k.box('stone', 0.16, 0.12, r * 0.9, x - r * 0.3 + i * r * 0.28, y + 0.16, z, { ry: 0.2 - i * 0.16, tint: [0.3, 0.3, 0.33], ao: 0 }); }

/* ---------- Faro Mayor ---------- */
const MASON = { stone: 'mason' };
function faro(p) {
  const k = new Kit(p.x, p.y, p.z); k.alias = MASON;
  k.box('stone', 88, 46, 48, 0, -45.7, -20, { bat: 7, tint: DARK, floor: true, ao: 0.6 });
  for (const x of [-40, -24, -8, 8, 24, 40]) k.box('stone', 4.6, 40, 6.5, x, -45, -46, { bat: 2.6, tint: DARK, ao: 0.5 });
  for (const [y, z] of [[-14, -46.4], [-26, -48.2]]) slits(k, -32, 32, y, z, 5, 3, 0.9);
  crenels(k, -42, 42, -43.2, 0.3); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) k.box('stone', 1.1, 1.7, 2, s * 43.2, 0.3, -40 + i * 4, { tint: DARK, ao: 0 });
  // cuerpo principal, con una gran sala dentro
  const H = 6; k.stairs('stone', 20, 0, -9, 3.4, 0.3, H, { tint: MID, full: true });
  for (const s of [-1, 1]) { k.box('stone', 15, 50, 28, s * 19.5, 0, 17, { bat: 1.6, tint: DARK, solid: true, ao: 0.5 }); k.box('stone', 4, 24, 4, s * 12.6, 0, 2, { bat: 0.8, tint: MID }); for (const y of [16, 24, 32, 40]) slits(k, s * 15, s * 24, y, 2.6 - (50 - y) * 0.03, 3); banner(k, s * 19.5, 31, 1.4, 3, 13, RED); }
  k.box('stone', 24.5, 23, 28, 0, 27, 17, { tint: DARK, ao: 0 }); k.box('stone', 24.5, 28, 4, 0, 0, 29, { tint: DARK, solid: true }); k.box('stone', 24.5, 1, 25, 0, H - 1, 16, { tint: MID, floor: true, ao: 0 });
  k.arch('stone', 21, 21, 5, 0, H, 3.2, { tint: MID, t: 1.7 }); slits(k, -8, 8, 33, 2.7, 4, 3.4, 1); k.box('stone', 27, 1.4, 1.6, 0, 27, 2.6, { tint: MID });
  for (const s of [-1, 1]) for (const z of [9, 16, 23]) { k.cyl('stone', 1.25, 1.05, 19, s * 9.6, H, z, { n: 8, tint: MID }); if (z !== 16) brazier(k, s * 7.6, H, z, 0.9); } banner(k, 0, H + 17, 26.7, 6, 13, BLUE);
  k.box('stone', 7, 1.1, 3.4, 0, H, 20, { tint: OLD, solid: true }).box('stone', 11, 0.6, 7, 0, H - 0.1, 21, { tint: DARK });
  // remate escalonado
  k.box('stone', 56, 2, 31, 0, 50, 17, { tint: MID, floor: true, ao: 0 }); crenels(k, -27, 27, 2.2, 52); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.box('stone', 1.1, 1.7, 2, s * 27.4, 52, 5 + i * 4, { tint: DARK, ao: 0 });
  k.box('stone', 30, 18, 20, 0, 52, 20, { bat: 1.4, tint: DARK, solid: true }); slits(k, -10, 10, 58, 8.4, 5, 3); k.box('stone', 33, 1.6, 23, 0, 70, 20, { tint: MID, floor: true, ao: 0 });
  // torre de la luz
  k.cyl('stone', 9.4, 6.2, 56, 0, 71, 21, { n: 14, tint: DARK, solid: true, ao: 0.4 }); for (let i = 0; i < 12; i++) { const a = i * 1.9, y = 76 + i * 4, r = 9.2 - ((y - 71) / 56) * 3.2; k.box('window', 0.7, 2.2, 0.5, Math.sin(a) * r, y, 21 + Math.cos(a) * r, { ry: a, ao: 0 }); }
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; k.box('stone', 1.6, 44, 3.4, Math.sin(a) * 8, 70, 21 + Math.cos(a) * 8, { ry: a, bat: 1.2, tint: MID }); }
  perch(k, 0, 128, 21, 11.5, 6); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.cyl('stone', 0.75, 0.6, 9.5, Math.sin(a) * 7, 128, 21 + Math.cos(a) * 7, { n: 6, tint: MID }); }
  k.cyl('stone', 8.6, 8.2, 1.2, 0, 137.4, 21, { n: 14, tint: MID }).cyl('stone', 8.2, 0.3, 14, 0, 138.6, 21, { n: 14, tint: [0.34, 0.35, 0.4] }); k.cyl('stone', 3, 3.8, 1.6, 0, 128, 21, { n: 10, tint: DARK }); k.cyl('glow', 3, 0.2, 6, 0, 129.4, 21, { n: 9, tint: [3.4, 1.5, 0.4], ao: 0 }); k.light(0, 133, 21, [2.6, 1.5, 0.6], 60);
  // torres con terrazas de aterrizaje
  for (const [x, z, h, r] of [[-37, 10, 66, 8.6], [38, 12, 54, 9.2]]) { k.cyl('stone', r * 1.18, r * 0.86, h + 12, x, -12, z, { n: 14, tint: DARK, solid: true, ao: 0.5 }); perch(k, x, h, z, r * 1.75); for (let i = 0; i < 9; i++) { const a = 3.14 + (i % 3 - 1) * 0.8, y = 8 + Math.floor(i / 3) * 15; k.box('window', 0.7, 2.6, 0.5, x + Math.sin(a) * r, y, z + Math.cos(a) * r, { ry: a, ao: 0 }); } brazier(k, x + r, h + 0.2, z - r, 1.1); }
  k.box('stone', 12, 1.2, 5, -25.5, 49.4, 12, { tint: MID, floor: true, ao: 0 }).box('stone', 12, 1.2, 5, 27.5, 49.4, 13, { tint: MID, floor: true, ao: 0 });
  perch(k, -58, -8, -22, 15, 12); perch(k, 57, 9, -14, 13, 14); k.box('stone', 14, 1.4, 6, -45, -9.1, -22, { rz: 0, tint: MID, floor: true, ao: 0 }); k.stairs('stone', 6, -40.5, -38, -26, 0.3, -7.8, { tint: MID }); k.stairs('stone', 6, 46, -30, -17, 0.3, 9, { tint: MID });
  for (const x of [-30, -12, 12, 30]) brazier(k, x, 0.3, -38, 1.3);
  // patio: puestos, forja y dianas
  for (const [x, z, c] of [[-31, -16, RED], [-31, -26, BLUE], [31, -18, GOLD]]) stall(k, x, 0.3, z, x < 0 ? 1.57 : -1.57, c);
  k.box('wood', 2.2, 0.9, 1, 29, 0.3, -29, { tint: OLD }).cyl('stone', 1.3, 1.5, 1.3, 32, 0.3, -30, { n: 8, tint: DARK }).light(32, 2.4, -30, FIRE, 4);
  k.stations = [{ t: 'forge', x: 32, y: 0.3, z: -28.6 }, { t: 'bench', x: 29, y: 0.3, z: -28.4 }, { t: 'fire', x: -12, y: 0.3, z: -38 }];
  k.people = [[0, H, 15, 3.14, 'consejo'], [-29, 0.3, -16, 1.57, 'mercader'], [-29, 0.3, -26, 1.57, 'mercader'], [28, 0.3, -27, -1.2, 'herrero'], [9, 0.3, -34, 3.1, 'guardia'], [-9, 0.3, -34, 3.1, 'guardia'], [18, 0.3, -20, 2.2, 'jinete']];
  return k;
}
export function stall(k, x, y, z, ry, col) { const s = new Kit(...(([a, b]) => [a, k.o[1] + y, b])(k.world(x, z)), k.o[3] + ry); for (const [a, b] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) s.cyl('post', 0.09, 0.08, b < 0 ? 2.9 : 2.4, a, 0, b, { n: 6, tint: LOG }); s.box('cloth', 4.2, 0.08, 3, 0, 2.6, 0, { rx: 0.17, tint: col, ao: 0, seg: 3, rough: 0.2 }); s.box('wood', 3.6, 0.14, 1, 0, 0.92, 0.7, { tint: LOG }).box('wood', 3.4, 0.9, 0.12, 0, 0, 1.1, { tint: OLD }); for (let i = 0; i < 6; i++) s.box('solid', 0.3, 0.22, 0.3, -1.4 + i * 0.55, 1.06, 0.65 + (i % 2) * 0.12, { tint: [[0.6, 0.2, 0.08], [0.7, 0.5, 0.15], [0.2, 0.35, 0.12]][i % 3], ry: i }); merge(k, s); }
export function merge(k, s) { for (const m in s.parts) (k.parts[m] ||= []).push(...s.parts[m]); k.floors.push(...s.floors); if (s.stations) (k.stations ||= []).push(...s.stations); k.solids.push(...s.solids); k.lights.push(...s.lights); }
export const sub = (k, x, y, z, ry) => at(k, x, y, z, ry);
const at = (k, x, y, z, ry) => { const [a, b] = k.world(x, z); return new Kit(a, k.o[1] + y, b, k.o[3] + ry); };

/** Llama de lenguas cruzadas: roja por fuera, amarilla por dentro. */
export function flame(k, x, y, z, s = 1) { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i < 6 ? 0.2 : 0.07, h = (i < 6 ? 0.55 + (i % 3) * 0.2 : 0.8 + (i % 3) * 0.16) * s, X = x + Math.sin(a) * d * s, Z = z + Math.cos(a) * d * s, m = [X + Math.sin(a + 1) * 0.07 * s, y + h * 0.4, Z + Math.cos(a + 1) * 0.07 * s], c = i < 6 ? [1.5, 0.3, 0.035] : [2.3, 0.95, 0.16]; k.limb('glow', [X, y, Z], m, 0.05 * s, 0.13 * s, { n: 5, tint: c }).limb('glow', m, [x + Math.sin(a) * d * 0.35 * s, y + h, z + Math.cos(a) * d * 0.35 * s], 0.13 * s, 0.008, { n: 5, tint: c.map((v) => v * 1.15) }); } }
export function camp(k, x, y, z) { for (let i = 0; i < 9; i++) { const a = i * 0.698; k.cyl('stone', 0.3, 0.22, 0.34, x + Math.sin(a) * 1.15, y - 0.05, z + Math.cos(a) * 1.15, { n: 5, tint: MID }); } for (let i = 0; i < 5; i++) { const a = i * 1.257; k.limb('post', [x + Math.sin(a) * 0.8, y + 0.05, z + Math.cos(a) * 0.8], [x - Math.sin(a) * 0.12, y + 0.85, z - Math.cos(a) * 0.12], 0.11, 0.08, { tint: [0.3, 0.22, 0.18] }); } flame(k, x, y + 0.12, z, 1); k.light(x, y + 0.9, z, FIRE, 6); }

/* ---------- Puentes ---------- */
function bridge(b) {
  const ya = groundY(...b.a), yb = groundY(...b.b), L = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), ry = Math.atan2(b.b[0] - b.a[0], b.b[1] - b.a[1]), cx = (b.a[0] + b.b[0]) / 2, cz = (b.a[1] + b.b[1]) / 2, y = (ya + yb) / 2, k = Object.assign(new Kit(cx, y, cz, ry), { alias: MASON }), half = L / 2 + 3, up = b.kind === 'piedra' ? 3.4 : -1.5, r = seeded(cx | 0, cz | 0);
  const h = (z) => ((yb - ya) * z) / L + up * (1 - (z / half) ** 2) + 0.35; k.floors.push({ x: cx, z: cz, w: b.w, d: half, ry, y, f: (u, v) => h(v) });
  const n = Math.round(half / 2.1); for (let i = -n; i < n; i++) { const z = ((i + 0.5) / n) * half, w = b.w * 2, st = b.kind === 'piedra'; k.box(st ? 'stone' : 'wood', w + (st ? 1 : 0.1 + r() * 0.3), st ? 1.5 : 0.14, half / n - (st ? -0.08 : 0.12), 0, h(z) - (st ? 1.5 : 0.14), z, { rx: -Math.atan2(h(z + 0.5) - h(z - 0.5), 1), tint: st ? MID : LOG, ao: 0 }); if (st) for (const s of [-1, 1]) if (r() > 0.12) k.box('stone', 0.6, 1.1 + (i % 4 ? 0 : 0.7), half / n - 0.25, s * (b.w + 0.2), h(z), z, { tint: DARK, ao: 0 }); }
  if (b.kind === 'piedra') { const g = (z) => groundY(cx + Math.sin(ry) * z, cz + Math.cos(ry) * z) - y, S = half / 2.1; for (const z of [-S, 0, S]) { const lo = g(z) - 4; k.box('stone', b.w * 2 + 2.6, h(z) - 1.4 - lo, 6.4, 0, lo, z, { bat: 2.4, tint: DARK, ao: 0.5, solid: true }); }
    for (const [z0, z1] of [[-half + 1, -S], [-S, 0], [0, S], [S, half - 1]]) { const m = 7; for (let i = 0; i < m; i++) { const A = (i / m) * Math.PI, B = ((i + 1) / m) * Math.PI, R = (z1 - z0) / 2 - 2, c = (z0 + z1) / 2, za = c - Math.cos(A) * R, zb = c - Math.cos(B) * R, q = (a) => h(c) - 3 - R * 0.62 * (1 - Math.sin(a)), l = Math.hypot(zb - za, q(B) - q(A)); k.box('stone', b.w * 2 + 1.6, 2.2, l + 0.5, 0, (q(A) + q(B)) / 2, (za + zb) / 2, { rx: -Math.atan2(q(B) - q(A), zb - za), tint: DARK, ao: 0 }); } } }
  else for (const s of [-1, 1]) { for (const z of [-half + 0.6, half - 0.6]) k.cyl('post', 0.22, 0.17, 3, s * (b.w + 0.1), h(z) - 1, z, { n: 7, tint: OLD }); for (let i = 0; i < 12; i++) { const z0 = -half + (i / 12) * half * 2, z1 = -half + ((i + 1) / 12) * half * 2; k.limb('post', [s * (b.w + 0.1), h(z0) + 1.35 - (z0 / half) ** 2 * -0.4, z0], [s * (b.w + 0.1), h(z1) + 1.35 - (z1 / half) ** 2 * -0.4, z1], 0.05, 0.05, { tint: THATCH, n: 4 }); k.limb('post', [s * (b.w + 0.1), h(z0), z0], [s * (b.w + 0.1), h(z0) + 1.4, z0], 0.04, 0.04, { tint: THATCH, n: 4 }); } }
  return k;
}
function mirador(p) { const k = new Kit(p.x, p.y, p.z); k.cyl('mason', 9.4, 9, 1, 0, -0.72, 0, { n: 22, tint: MID, floor: true, ao: 0 }); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35, h = [5.2, 2.1, 4.3, 0.9, 5.2, 3.2, 1.4, 5, 2.6][i]; if (Math.abs(Math.cos(a)) > 0.86) continue; k.cyl('stone', 0.62, 0.55, h, Math.sin(a) * 7.6, 0.2, Math.cos(a) * 7.6, { n: 9, tint: PALE.map((v) => v * 0.8), solid: true }); if (h > 5) k.box('stone', 1.7, 0.5, 1.7, Math.sin(a) * 7.6, 0.2 + h, Math.cos(a) * 7.6, { tint: PALE.map((v) => v * 0.8), ry: a }); } camp(k, 0, 0.28, 0); k.stations = [{ t: 'fire', x: 0, y: 0.28, z: 0 }]; k.box('stone', 2.2, 0.55, 0.9, 3.2, 0.28, 1.4, { ry: 0.9, tint: MID }).box('stone', 2.2, 0.55, 0.9, -3, 0.28, 1.6, { ry: -0.8, tint: MID }); k.people = [[3.4, 0.28, -2, 0.4, 'guia']]; return k; }
function guarida(p) { const k = new Kit(p.x, p.y, p.z), r = seeded(3, 71); for (let i = 0; i < 26; i++) { const a = i * 0.2417, R = 8.2 + r() * 1.4; k.limb('post', [Math.sin(a) * R, -0.1 + r() * 0.5, Math.cos(a) * R], [Math.sin(a + 0.5) * (R - 1), 0.7 + r() * 0.9, Math.cos(a + 0.5) * (R - 1)], 0.3 + r() * 0.2, 0.12, { tint: OLD }); } for (let i = 0; i < 9; i++) { const a = r() * 6.28, R = 11 + r() * 8; k.box('stone', 2 + r() * 3, 1.5 + r() * 3.4, 2 + r() * 2, Math.sin(a) * R, -0.7, Math.cos(a) * R, { ry: r() * 3, bat: 0.5, rough: 0.6, seg: 2, tint: MID, solid: true }); } for (let i = 0; i < 7; i++) { const a = r() * 6.28, R = 3 + r() * 12; k.limb('solid', [Math.sin(a) * R, 0.15, Math.cos(a) * R], [Math.sin(a) * R + r() * 2 - 1, 0.25, Math.cos(a) * R + r() * 2 - 1], 0.14, 0.1, { tint: [0.72, 0.66, 0.54] }); } return k; }

const BUILD = { faro, mirador, guarida, reino, cueva };
export function createSites(scene, ctx) {
  const all = [...PLACES.filter((p) => BUILD[p.kind] && !p.tier).map((p) => ({ p, make: () => BUILD[p.kind](p), x: p.x, z: p.z, r: p.r, always: p.kind === 'faro', see: p.kind === 'faro' ? 1e9 : p.kind === 'reino' ? 900 : p.kind === 'cueva' ? 260 : 520 })), ...RUINS.map((p) => ({ p, make: () => ruina(p), x: p.x, z: p.z, r: 30, see: 200 })), ...BRIDGES.map((b) => ({ b, make: () => bridge(b), x: (b.a[0] + b.b[0]) / 2, z: (b.a[1] + b.b[1]) / 2, r: Math.hypot(b.a[0] - b.b[0], b.a[1] - b.b[1]) / 2, see: b.kind === 'piedra' ? 1500 : 400, always: b.kind === 'piedra' }))];
  const glow = new THREE.InstancedBufferGeometry(); glow.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); glow.setIndex([0, 1, 2, 0, 2, 3]);
  const LP = new THREE.InstancedBufferAttribute(new Float32Array(1400 * 4), 4), LC = new THREE.InstancedBufferAttribute(new Float32Array(1400 * 3), 3); glow.setAttribute('aP', LP); glow.setAttribute('aC', LC); glow.instanceCount = 0;
  const lights = new THREE.Mesh(glow, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time },
    vertexShader: `attribute vec4 aP; attribute vec3 aC; uniform float uTime; varying vec2 vU; varying vec3 vC; ${SKY_GLSL} void main() { vU = position.xy; vec4 m = viewMatrix * vec4(aP.xyz, 1.); float d = -m.z, big = step(30., aP.w), s = max(aP.w * mix(.8, .35, big), d * .004 * (1. + big * 3.)); vC = aC * (.25 + .85 * uNight + .3 * big) * (.88 + .12 * sin(uTime * 9. + aP.x)) * (big > .5 ? 1. : 1. - smoothstep(180., 420., d)); m.xyz *= 1. - min(.4, (.6 + big * 3.) / max(d, 1.)); m.xy += position.xy * s; gl_Position = projectionMatrix * m; }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; void main() { float d = length(vU); if (d > 1.) discard; float a = pow(1. - d, 2.6) * .5 + pow(max(0., 1. - d * 3.6), 2.) * .8; gl_FragColor = vec4(vC * a, 1.); }' }));
  lights.frustumCulled = false; lights.renderOrder = 7; scene.add(lights); let dirty = true, clock = 0;
  const open = (s) => { s.k = s.make(); s.g = s.k.build(mats); s.k.after?.(s.g); scene.add(s.g); s.st = (s.k.stations || []).map((q) => { const W = (x, y, z) => { const [a, b] = s.k.world(x, z); return { x: a, y: s.k.o[1] + y, z: b }; }; return { ...q, ...W(q.x, q.y, q.z), to: q.to && W(...q.to) }; }); for (const f of s.k.floors) { const R = f.R || f.rr || Math.hypot(f.w, f.d); s.decks ||= []; const q = { x: f.x, z: f.z, r: R, at: f.at || ((x, z) => floorAt(f, x, z)), f }; s.decks.push(q); decks.push(q); } const tops = s.k.solids.filter((q) => q.t !== undefined).map((q) => (q.r ? { x: q.x, z: q.z, rr: q.r1 ?? q.r, y: q.t, top: true, m: q.m } : { x: q.x, z: q.z, w: q.w, d: q.d, ry: q.ry, y: q.t, top: true, m: q.m })); if (tops.length) { let R = 0; for (const f of tops) R = Math.max(R, Math.hypot(f.x - s.x, f.z - s.z) + (f.rr || Math.hypot(f.w, f.d))); decks.push({ x: s.x, z: s.z, r: R, solo: true, at(x, z, y) { let b; for (const f of tops) { if (y < f.y - 0.35 || (b !== undefined && f.y < b)) continue; if (floorAt(f, x, z) !== undefined) b = f.y; } return b; }, all(x, z, add) { for (const f of tops) add(floorAt(f, x, z), f); } }); } dirty = true; };
  for (const s of all) if (s.always) open(s);
  return {
    all, lights,
    get people() { return all.filter((s) => s.k?.people && s.g.visible); },
    update(dt, p) {
      if (ctx?.fx && !env.inside) for (const f of this.fires) if (Math.abs(f.x - p.x) < 30 && Math.abs(f.z - p.z) < 30 && Math.random() < dt * 7) ctx.fx.fire(f.x + (Math.random() - 0.5) * 0.4, f.y + 0.7, f.z + (Math.random() - 0.5) * 0.4, 0.32);
      const out = !env.inside; lights.visible = out; if ((clock -= dt) > 0) { for (const s of all) if (s.g && s.g.visible && !out) s.g.visible = false; return; } clock = 0.25; let built = 0;
      for (const s of all) { const d = Math.hypot(s.x - p.x, s.z - p.z) - s.r; if (!s.k && d < 380 && !built) { open(s); built = 1; } if (s.g) { const v = out && d < s.see; if (v !== s.g.visible) { s.g.visible = v; dirty = true; } } }
      if (dirty) { dirty = false; let n = 0; for (const s of all) if (s.g?.visible) for (const l of s.k.lights) if (n < 1400) { LP.setXYZW(n, l.x, l.y, l.z, l.size); LC.setXYZ(n++, ...l.color); } glow.instanceCount = n; LP.needsUpdate = LC.needsUpdate = true; }
    },
    /** Sitios donde se puede hacer algo: dormir, forjar, cocinar, entrar en una cueva… */
    actions(add) {
      const h = ctx.hero, p = h.pos; for (const s of all) if (s.st?.length && s.g.visible && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 50) for (const q of s.st) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 3.2 || Math.abs(q.y - p.y) > 2.2) continue; const A = { water: ctx.save.water < 96 || (ctx.save.gear.skin && (ctx.save.bag.water || 0) < 6) ? [ctx.save.water < 96 ? 'Beber' : 'Llenar odre', 'drop', () => ctx.deeds.drink()] : null, fire: ['Cocinar', 'fire', () => ctx.ui.open('craft', 'fire')], bench: ['Trabajar', 'craft', () => ctx.ui.open('craft', 'bench')], forge: ['Forjar', 'craft', () => ctx.ui.open('craft', 'forge')], chest: ['Abrir baúl', 'chest', () => ctx.ui.open('chest')], bed: [env.night > 0.3 || ctx.save.sleep < 60 ? 'Dormir' : 'Descansar', 'tired', () => ctx.sleep(q)], lift: [q.label, q.to?.y > q.y ? 'up' : 'down', () => { ctx.sound('build'); ctx.fade(() => { h.pos.set(q.to.x, q.to.y + 0.05, q.to.z); h.vel.set(0, 0, 0); h.fall = 0; h.cam.snap = true; }); }], cave: ['Entrar en la cueva', 'torch', () => ctx.caves?.enter(q.id)], ark: ctx.save.done['ark' + q.id] ? null : ['Abrir el arca', 'chest', () => ctx.deeds.start('gather', 1.6, 'find', () => { ctx.save.done['ark' + q.id] = 1; ctx.life.gain({ crystal: 6, ore: 10, scale: 4, filter: 2 }); ctx.life.xp(60); ctx.signal({ pos: h.pos }, 'Quien construyó esto también volaba. La bruma llegó después.'); })] }[q.t]; if (A) add(4.7, d, A[0], A[1], A[2]); }
    },
    get fires() { const o = []; for (const s of all) if (s.st && s.g.visible) for (const q of s.st) if (q.t === 'fire' || q.t === 'forge') o.push(q); return o; },
    relight() { dirty = true; },
    /** Choques contra muros y casas. */
    collide(p, r) { let hit = false; for (const s of all) if (s.k && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 70) for (const q of s.k.solids) if (pushOut(q, p, r)) hit = true; if (ctx?.towns?.collide(p, r)) hit = true; return hit; },
  };
}
