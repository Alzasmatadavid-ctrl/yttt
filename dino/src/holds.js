import { clamp } from './math.js';
import { decks, floors, cellKey, groundY } from './util.js';
import { floorAt } from './kit.js';

/* Dónde se puede agarrar, apoyar y trepar. Todo lo sólido se consulta como cajas, torres, troncos, triángulos y cuestas:
   lo que se ve es lo que se toca. Ninguna regla depende de un sitio concreto. */

/** Superficies: ok = se trepa libremente; cost = cuánto cansa; v = a qué ritmo se sube; s = sonido. Lo que no se trepa se puede agarrar solo por su borde. */
export const SURF = [
  { n: 'sillar', ok: true, cost: 1, v: 1, s: 'stone' }, { n: 'piedra de campo', ok: true, cost: 0.85, v: 1.06, s: 'stone' }, { n: 'pared encalada', ok: false, cost: 1.4, v: 0.8, s: 'stone' }, { n: 'ladrillo', ok: true, cost: 1.08, v: 0.95, s: 'stone' },
  { n: 'teja', ok: false, cost: 1.3, v: 0.8, s: 'stone' }, { n: 'pizarra', ok: false, cost: 1.4, v: 0.8, s: 'stone' }, { n: 'paja', ok: true, cost: 1.3, v: 0.85, s: 'cloth' }, { n: 'tabla', ok: true, cost: 1.12, v: 0.95, s: 'wood' },
  { n: 'viga', ok: true, cost: 0.95, v: 1, s: 'wood' }, { n: 'suelo', ok: true, cost: 1, v: 1, s: 'stone' }, { n: 'entramado', ok: true, cost: 1.1, v: 0.95, s: 'wood' }, { n: 'tronco', ok: true, cost: 0.92, v: 1.05, s: 'wood' },
  { n: 'cristal', ok: false, cost: 2, v: 0.6, s: 'stone' }, { n: 'hierro', ok: false, cost: 1.6, v: 0.8, s: 'metal' }, { n: 'tela', ok: false, cost: 1.4, v: 0.8, s: 'cloth' }, { n: 'pared lisa', ok: false, cost: 1.6, v: 0.7, s: 'stone' },
  { n: 'roca', ok: true, cost: 0.9, v: 1, s: 'stone' }, { n: 'corteza', ok: true, cost: 1, v: 1, s: 'wood' }, { n: 'ladera', ok: true, cost: 1.1, v: 0.9, s: 'earth' }, { n: 'hielo', ok: true, cost: 2, v: 0.6, s: 'stone' }, { n: 'cristal vivo', ok: false, cost: 2, v: 0.6, s: 'stone' },
];
export const ROCA = 16, CORTEZA = 17, LADERA = 18, HIELO = 19, VIVO = 20;
/** Troncos: radio abajo, radio arriba, alto y cuánto se tuerce. */
const TRUNK = { pine: [0.42, 0.05, 17.5, 0], palm: [0.38, 0.2, 9.5, 1.1], jungle: [0.55, 0.26, 13.4, 0.5], kapok: [1.25, 0.62, 25, 0], oak: [0.6, 0.3, 7.6, 0.3], acacia: [0.38, 0.22, 4, 0.5], dead: [0.42, 0.13, 7.4, 0.5], baobab: [3, 1.5, 11.6, 0], mangrove: [0.34, 0.16, 8.4, 0, 2.2] };
const MESH = { rock: ROCA, boulder: ROCA, log: CORTEZA, termite: LADERA, bones: ROCA, crystal: VIVO, ember: VIVO };

/** Rayo contra una caja girada en vertical. Devuelve la distancia o -1 y deja la normal en N. */
const N = [0, 0, 0];
function rayBox(q, ox, oy, oz, dx, dy, dz, max) {
  const X = ox - q.x, Z = oz - q.z, u = X * q.c - Z * q.s, v = X * q.s + Z * q.c, du = dx * q.c - dz * q.s, dv = dx * q.s + dz * q.c; let t0 = -1e9, t1 = max, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) { const o = i === 0 ? u : i === 1 ? oy : v, d = i === 0 ? du : i === 1 ? dy : dv, lo = i === 0 ? -q.w : i === 1 ? q.b : -q.d, hi = i === 0 ? q.w : i === 1 ? q.t : q.d; if (Math.abs(d) < 1e-7) { if (o < lo || o > hi) return -1; continue; } let a = (lo - o) / d, b = (hi - o) / d, s = -1; if (a > b) { const c = a; a = b; b = c; s = 1; } if (a > t0) { t0 = a; ax = i; sg = s; } if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (t0 < 0 || t0 > max || ax < 0) return -1; if (ax === 1) { N[0] = 0; N[1] = sg; N[2] = 0; } else { const a = ax === 0 ? sg : 0, b = ax === 2 ? sg : 0; N[0] = a * q.c + b * q.s; N[1] = 0; N[2] = -a * q.s + b * q.c; } return t0;
}
/** Rayo contra un tronco de cono vertical. */
function rayCone(q, ox, oy, oz, dx, dy, dz, max) {
  const k = (q.r1 - q.r0) / Math.max(0.01, q.t - q.b), X = ox - q.x, Z = oz - q.z, A = q.r0 + k * (oy - q.b), K = k * dy, a = dx * dx + dz * dz - K * K, b = X * dx + Z * dz - A * K, c = X * X + Z * Z - A * A; let t = -1;
  if (Math.abs(a) > 1e-9) { const D = b * b - a * c; if (D >= 0) { const s = Math.sqrt(D), t0 = (-b - s) / a, t1 = (-b + s) / a; t = Math.min(t0, t1); if (t < 0) t = -1; } } if (t >= 0 && t <= max) { const y = oy + dy * t; if (y >= q.b && y <= q.t) { const x = X + dx * t, z = Z + dz * t, l = Math.hypot(x, z) || 1, m = Math.hypot(1, k); N[0] = x / l / m; N[1] = -k / m; N[2] = z / l / m; return t; } }
  if (dy < -1e-6) { const s = (q.t - oy) / dy; if (s >= 0 && s <= max && (X + dx * s) ** 2 + (Z + dz * s) ** 2 <= q.r1 * q.r1) { N[0] = 0; N[1] = 1; N[2] = 0; return s; } } return -1;
}
/** Rayo contra una malla de triángulos sueltos. */
function rayTris(q, ox, oy, oz, dx, dy, dz, max) {
  const T = q.T; let lo = 0, hi = max; for (let i = 0; i < 3; i++) { const o = i === 0 ? ox : i === 1 ? oy : oz, d = i === 0 ? dx : i === 1 ? dy : dz, a = q.B[i], b = q.B[i + 3]; if (Math.abs(d) < 1e-7) { if (o < a || o > b) return -1; continue; } let s = (a - o) / d, e = (b - o) / d; if (s > e) { const c = s; s = e; e = c; } if (s > lo) lo = s; if (e < hi) hi = e; if (lo > hi) return -1; }
  let best = max, id = -1; for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3], uy = T[i + 4], uz = T[i + 5], vx = T[i + 6], vy = T[i + 7], vz = T[i + 8], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det < 1e-9) continue; // solo caras que miran al rayo
    const sx = ox - ax, sy = oy - ay, sz = oz - az, u = sx * px + sy * py + sz * pz; if (u < 0 || u > det) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = dx * qx + dy * qy + dz * qz; if (v < 0 || u + v > det) continue; const t = (vx * qx + vy * qy + vz * qz) / det; if (t >= 0 && t < best) { best = t; id = i; }
  }
  if (id < 0) return -1; const nx = T[id + 4] * T[id + 8] - T[id + 5] * T[id + 7], ny = T[id + 5] * T[id + 6] - T[id + 3] * T[id + 8], nz = T[id + 3] * T[id + 7] - T[id + 4] * T[id + 6], l = Math.hypot(nx, ny, nz) || 1; N[0] = nx / l; N[1] = ny / l; N[2] = nz / l; return best;
}
/** Malla colocada en el mundo: triángulos (vértice y dos lados), caja y mapa de alturas para poder pisarla. */
export function soup(geo, m, mat) {
  const p = geo.attributes.position, I = geo.index, n = I ? I.count : p.count, T = new Float32Array(n * 3), e = m.elements, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], W = (i, o) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; for (let k = 0; k < 3; k++) { if (o[k] < B[k]) B[k] = o[k]; if (o[k] > B[k + 3]) B[k + 3] = o[k]; } }, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < n; i += 3) { W(I ? I.getX(i) : i, a); W(I ? I.getX(i + 1) : i + 1, b); W(I ? I.getX(i + 2) : i + 2, c); T.set([a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]], i * 3); }
  /* Alturas: para cada casilla, la cara más alta que mira hacia arriba. */
  const cell = Math.max(0.12, Math.max(B[3] - B[0], B[5] - B[2]) / 72), w = Math.ceil((B[3] - B[0]) / cell) + 1, d = Math.ceil((B[5] - B[2]) / cell) + 1, H = new Float32Array(w * d).fill(-1e9);
  for (let i = 0; i < T.length; i += 9) { const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3], uy = T[i + 4], uz = T[i + 5], vx = T[i + 6], vy = T[i + 7], vz = T[i + 8], D = uz * vx - ux * vz; if (D <= 1e-6) continue; const x0 = Math.floor((Math.min(ax, ax + ux, ax + vx) - B[0]) / cell), x1 = Math.ceil((Math.max(ax, ax + ux, ax + vx) - B[0]) / cell), z0 = Math.floor((Math.min(az, az + uz, az + vz) - B[2]) / cell), z1 = Math.ceil((Math.max(az, az + uz, az + vz) - B[2]) / cell); for (let j = Math.max(0, z0); j <= z1 && j < d; j++) for (let k = Math.max(0, x0); k <= x1 && k < w; k++) { const X = B[0] + k * cell - ax, Z = B[2] + j * cell - az, s = (Z * vx - X * vz) / D, t = (X * uz - Z * ux) / D; if (s < -0.02 || t < -0.02 || s + t > 1.04) continue; const y = ay + uy * s + vy * t, q = j * w + k; if (y > H[q]) H[q] = y; } }
  return { k: 2, T, B, m: mat, H, w, dd: d, cell, x: (B[0] + B[3]) / 2, z: (B[2] + B[5]) / 2, R: Math.hypot(B[3] - B[0], B[5] - B[2]) / 2,
    at(x, z) { const u = (x - B[0]) / cell, v = (z - B[2]) / cell, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= d - 1) return undefined; const q = j * w + i, a0 = H[q], a1 = H[q + 1], a2 = H[q + w], a3 = H[q + w + 1], M = Math.max(a0, a1, a2, a3); if (M < -1e8) return undefined; const g = (h) => (h < M - 1.4 ? M : h), f = u - i, r = v - j; return (g(a0) * (1 - f) + g(a1) * f) * (1 - r) + (g(a2) * (1 - f) + g(a3) * f) * r; } };
}

export function createHolds(ctx) {
  const S = [], H = { S, x: 1e9, y: 0, z: 0, r: 0, t: 0 }, cache = new Map(), pool = []; let used = 0; const slot = () => pool[used] || (pool[used] = {}), take = () => { S.push(pool[used++]); };
  const box = (x, z, w, d, ry, b, t, m) => { const q = slot(); q.k = 0; q.x = x; q.z = z; q.w = w; q.d = d; q.c = Math.cos(ry); q.s = Math.sin(ry); q.b = b; q.t = t; q.m = m; take(); }, cone = (x, z, r0, r1, b, t, m) => { const q = slot(); q.k = 1; q.x = x; q.z = z; q.r0 = r0; q.r1 = r1; q.b = b; q.t = t; q.m = m; take(); };
  const solid = (q) => { const b = q.b ?? q.y0, t = q.t ?? q.y1 + 0.4; if (q.r) cone(q.x, q.z, q.r0 ?? q.r, q.r1 ?? q.r, b, t, q.m ?? ROCA); else box(q.x, q.z, q.w, q.d, q.ry, b, t, q.m ?? 0); };
  const mesh = (o, geo, m, mat) => { let q = cache.get(o); if (!q) { q = soup(geo, m, mat); cache.set(o, q); if (cache.size > 36) cache.delete(cache.keys().next().value); } return q; };
  const M4 = { elements: new Float32Array(16) }, put = (o) => { const c = Math.cos(o.ry) * o.s, s = Math.sin(o.ry) * o.s, e = M4.elements; e.fill(0); e[0] = c; e[2] = -s; e[5] = o.s; e[8] = s; e[10] = c; e[12] = o.x; e[13] = o.y; e[14] = o.z; e[15] = 1; return M4; };
  const thing = (o) => { const K = MESH[o.kind]; if (K === undefined || o.fall || o.ghost) return null; const g = ctx.world.meshes[o.kind]?.[0]?.geometry; return g ? mesh(o, g, put(o), K) : null; }, crag = (o) => mesh(o, ctx.crags.near[o.id].geometry, o.m, ROCA);
  H.crags = (x, z, r, f) => { const C = ctx.cragCells; if (!C) return; for (let a = Math.floor((x - r - 16) / 32); a <= Math.floor((x + r + 16) / 32); a++) for (let b = Math.floor((z - r - 16) / 32); b <= Math.floor((z + r + 16) / 32); b++) for (const o of C.get(a + ',' + b) || []) if (Math.hypot(o.x - x, o.z - z) < r + o.s * 4.4) f(o); };

  /** Reúne lo sólido alrededor de un punto. Solo se rehace al moverse un metro o cada medio segundo. */
  H.gather = (x, y, z, r = 5, force) => {
    const now = performance.now(); if (!force && Math.abs(x - H.x) + Math.abs(z - H.z) < 1 && Math.abs(y - H.y) < 1.5 && r <= H.r && now - H.t < 500) return H; H.x = x; H.y = y; H.z = z; H.r = r; H.t = now; S.length = 0; used = 0;
    ctx.towns?.near(x, z, r, solid); for (const s of ctx.sites?.all || []) if (s.k && Math.hypot(s.x - x, s.z - z) < s.r + r + 30) for (const q of s.k.solids) if (Math.hypot(q.x - x, q.z - z) < r + (q.r || Math.hypot(q.w, q.d))) solid(q);
    ctx.builds?.shapes?.(x, z, r, box); H.crags(x, z, r, (o) => S.push(crag(o)));
    ctx.world?.near(x, z, r + 3, (o) => { const t = TRUNK[o.kind]; if (t) { const [r0, r1, h, bend, from = 0] = t, s = o.s, y0 = o.y + from * s, R = (u) => lerpR(r0, r1, u, h * u) * s, bx = (u) => bend * u * u * s; let a = 0; for (const u of bend ? [0.06, 0.3, 0.55, 0.8, 1] : [0.05, 0.25, 1]) { const A = bx(a) * 0.5 + bx(u) * 0.5, c = Math.cos(o.ry), n = Math.sin(o.ry); cone(o.x + c * A, o.z - n * A, R(a), R(u), y0 + h * a * s, y0 + h * u * s, CORTEZA); a = u; } } else { const q = thing(o); if (q) S.push(q); } }); return H;
  };
  const lerpR = (a, b, u, y) => (a + (b - a) * u) * (1 + 0.7 * Math.exp(-1.6 * y));

  const out = { d: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, m: 0, q: null }; H.hit = out;
  /** Primer sólido en una dirección. Devuelve `H.hit` o null. La ladera cuenta como pared solo si está muy empinada. */
  H.cast = (ox, oy, oz, dx, dy, dz, max, land = true) => {
    let best = max, got = null; for (const q of S) { const t = q.k === 0 ? rayBox(q, ox, oy, oz, dx, dy, dz, best) : q.k === 1 ? rayCone(q, ox, oy, oz, dx, dy, dz, best) : rayTris(q, ox, oy, oz, dx, dy, dz, best); if (t >= 0 && t <= best) { best = t; got = q; out.nx = N[0]; out.ny = N[1]; out.nz = N[2]; } }
    if (land && oy > groundY(ox, oz)) { let a = 0; for (let t = 0.12; t <= best + 0.12; t += 0.12) { const u = Math.min(t, best); if (oy + dy * u < groundY(ox + dx * u, oz + dz * u)) { let b = u; for (let i = 0; i < 6; i++) { const c = (a + b) / 2; if (oy + dy * c < groundY(ox + dx * c, oz + dz * c)) b = c; else a = c; } best = b; const x = ox + dx * b, z = oz + dz * b, e = 0.4, gx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e), gz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); out.nx = -gx / l; out.ny = 1 / l; out.nz = -gz / l; got = H.land; got.m = ctx.biomeId?.(x, z) === 'nieve' ? HIELO : LADERA; break; } a = u; if (u >= best) break; } }
    if (!got) return null; out.d = best; out.x = ox + dx * best; out.y = oy + dy * best; out.z = oz + dz * best; out.m = got.m; out.q = got; return out;
  };
  H.land = { k: 3, m: LADERA };
  /** ¿Está ese punto dentro de la roca? Se cuentan las caras que tiene encima: bajo un saliente, entran y salen por igual. */
  const within = (q, x, y, z) => { const A = q.T; let w = 0; for (let i = 0; i < A.length; i += 9) { const ux = A[i + 3], uz = A[i + 5], vx = A[i + 6], vz = A[i + 8], D = uz * vx - ux * vz; if (Math.abs(D) < 1e-9) continue; const X = x - A[i], Z = z - A[i + 2], a = (Z * vx - X * vz) / D, b = (X * uz - Z * ux) / D; if (a >= 0 && b >= 0 && a + b <= 1 && A[i + 1] + A[i + 4] * a + A[i + 7] * b > y) w += D > 0 ? 1 : -1; } return w > 0; };
  H.inside = (x, y, z) => { for (const q of S) { if (q.k === 2) { if (x > q.B[0] && x < q.B[3] && z > q.B[2] && z < q.B[5] && y > q.B[1] && y < q.B[4]) { const h = q.at(x, z); if (h !== undefined && y < h - 0.25 && within(q, x, y, z)) return true; } continue; } if (y < q.b || y > q.t) continue; const X = x - q.x, Z = z - q.z; if (q.k === 1) { const r = q.r0 + ((q.r1 - q.r0) * (y - q.b)) / Math.max(0.01, q.t - q.b); if (X * X + Z * Z < r * r) return true; } else if (Math.abs(X * q.c - Z * q.s) < q.w && Math.abs(X * q.s + Z * q.c) < q.d) return true; } return y < groundY(x, z) - 0.05; };

  /* ---------- Cimas: todo lo que se puede pisar en un punto ---------- */
  const T = [], F = [];
  /** Alturas pisables en (x, z), de abajo arriba. H.of[i] guarda de qué suelo sale cada una. */
  H.of = F; H.tops = (x, z, y0, y1) => {
    T.length = F.length = 0; const add = (h, f) => { if (h === undefined || h < y0 || h > y1) return; let i = T.length; while (i > 0 && T[i - 1] > h) i--; T.splice(i, 0, h); F.splice(i, 0, f); };
    add(floors.get(cellKey(x, z)) ?? groundY(x, z), null); ctx.towns?.floorsAt(x, z, add); for (const d of decks) { if (d.town || Math.abs(x - d.x) > d.r || Math.abs(z - d.z) > d.r) continue; if (d.all) d.all(x, z, add); else add(d.at(x, z, y1), d.f || null); } return T;
  };
  /** El suelo más alto que no pase de `top`. */
  H.under = (x, z, top) => { const g = floors.get(cellKey(x, z)) ?? groundY(x, z), t = H.tops(x, z, -1e9, top); return t.length ? Math.max(g, t[t.length - 1]) : g; };
  /** Altura de la roca natural en un punto, o -1e9 si no la hay. */
  H.rock = (x, z) => { let b = -1e9; H.crags(x, z, 0, (o) => { const h = crag(o).at(x, z); if (h > b) b = h; }); ctx.world?.near(x, z, 4, (o) => { const q = thing(o), h = q ? q.at(x, z) : undefined; if (h > b) b = h; }); return b; };
  /** Hacia dónde mira el borde de un suelo en el punto en que se cruza. */
  H.rim = (f, x, z, o) => { if (!f || (!f.rr && !f.w)) return false; const X = x - f.x, Z = z - f.z; if (f.rr) { const l = Math.hypot(X, Z) || 1; o[0] = X / l; o[1] = Z / l; return true; } const c = Math.cos(f.ry), s = Math.sin(f.ry), u = X * c - Z * s, v = X * s + Z * c, a = f.w - Math.abs(u) < f.d - Math.abs(v); const p = a ? Math.sign(u) : 0, q = a ? 0 : Math.sign(v); o[0] = p * c + q * s; o[1] = -p * s + q * c; return true; };
  const rim = [0, 0], L = [];
  /** Bordes agarrables hacia (dx, dz): cada uno con su altura, su canto y si arriba cabe un cuerpo. De más bajo a más alto. */
  H.ledges = (x, y, z, dx, dz, reach, y0, y1) => {
    L.length = 0; const step = 0.09; let prev = [...H.tops(x, z, y0 - 0.7, y1)];
    for (let k = step; k <= reach + 1e-6; k += step) {
      const X = x + dx * k, Z = z + dz * k, t = [...H.tops(X, Z, y0 - 0.7, y1)], of = [...F];
      for (let i = 0; i < t.length; i++) { const h = t[i]; if (h < y0 || prev.some((p) => Math.abs(p - h) < 0.36) || L.some((q) => Math.abs(q.y - h) < 0.34)) continue; let a = k - step, b = k; for (let j = 0; j < 5; j++) { const c = (a + b) / 2, u = H.tops(x + dx * c, z + dz * c, h - 0.34, h + 0.34); if (u.length) b = c; else a = c; } const ex = x + dx * b, ez = z + dz * b; let nx = -dx, nz = -dz; const f = of[i]; if (f && H.rim(f, ex, ez, rim)) { nx = rim[0]; nz = rim[1]; } else { const c = H.cast(ex - dx * 0.5, h - 0.14, ez - dz * 0.5, dx, 0, dz, 0.9); if (c && Math.hypot(c.nx, c.nz) > 0.2) { const l = Math.hypot(c.nx, c.nz); nx = c.nx / l; nz = c.nz / l; } } if (nx * dx + nz * dz > -0.15) { nx = -dx; nz = -dz; } L.push({ x: ex, y: h, z: ez, nx, nz, k: b, f, room: H.entry(ex, h, ez, nx, nz) }); }
      prev = t;
    }
    return L.sort((a, b) => a.y - b.y);
  };
  /** Lo mismo, pero contando además lo que estorbe al pasar por encima del canto. */
  H.entry = (x, y, z, nx, nz) => { let r = H.room(x - nx * 0.42, y, z - nz * 0.42); if (!r) return 0; for (const h of [0.5, 0.95, 1.4]) { const X = x + nx * 0.36, Z = z + nz * 0.36, Y = y + h; if (H.inside(X, Y, Z) || H.cast(X, Y, Z, -nx, 0, -nz, 0.84, false)) { if (h < 1) return 0; r = 1; } } return r; };
  /** Cuánto cuerpo cabe de pie en un punto: 2 erguido, 1 agachado, 0 nada. */
  H.room = (x, y, z) => { const c = H.tops(x, z, y + 0.35, y + 1.78), top = c.length ? c[0] - y : 9; if (top < 1.05) return 0; for (const h of [0.55, 0.95]) if (H.inside(x, y + h, z)) return 0; if (top < 1.78) return 1; for (const h of [1.3, 1.65]) if (H.inside(x, y + h, z)) return 1; return 2; };

  /* ---------- Pisar y chocar con la roca de verdad ---------- */
  const rocks = { x: 0, z: 0, r: 1e9, solo: true, at(x, z, y) { let b; H.crags(x, z, 0, (o) => { const h = crag(o).at(x, z); if (h !== undefined && y > h - 1.1 && (b === undefined || h > b)) b = h; }); return b; }, all(x, z, add) { H.crags(x, z, 0, (o) => add(crag(o).at(x, z), null)); ctx.world?.near(x, z, 4, (o) => { const q = thing(o); if (q) add(q.at(x, z), null); }); } };
  const small = { x: 0, z: 0, r: 0, solo: true, at(x, z, y) { let b; ctx.world.near(x, z, 4, (o) => { const q = thing(o); if (!q) return; const h = q.at(x, z); if (h !== undefined && y > h - 1.1 && (b === undefined || h > b)) b = h; }); return b; } }; decks.push(rocks, small);
  /** El mapa de piedras sueltas solo se consulta cerca de quien juega. */
  H.follow = (p) => { small.x = p.x; small.z = p.z; small.r = 9; };
  /** Aparta un cuerpo de radio r de riscos y piedras, por la cara que toca. */
  H.push = (p, r, tall = 1.6) => {
    let hit = false; const one = (q) => {
      if (p.x > q.B[0] && p.x < q.B[3] && p.z > q.B[2] && p.z < q.B[5] && p.y + 0.95 > q.B[1] && p.y + 0.95 < q.B[4] && within(q, p.x, p.y + 0.95, p.z)) { // se ha colado: sale por la cara más cercana, sin saltos
        const A = q.T; let bd = 1.6, bx = 0, bz = 0; for (let i = 0; i < A.length; i += 9) { const d = near3(p.x, p.y + 0.95, p.z, A, i); if (d < bd && Math.hypot(C3[0], C3[2]) > 0.35 * d) { bd = d; bx = C3[0]; bz = C3[2]; } } if (bd < 1.6) { const l = Math.hypot(bx, bz) || 1, k = Math.min(bd + r, 0.16); p.x -= (bx / l) * k; p.z -= (bz / l) * k; hit = true; } return;
      }
      if (p.x < q.B[0] - r || p.x > q.B[3] + r || p.z < q.B[2] - r || p.z > q.B[5] + r || p.y > q.B[4] - 0.1 || p.y + tall < q.B[1]) return; const A = q.T; let bx = 0, bz = 0, bd = r; for (const h of [0.75, 1.25]) { if (h > tall) break; const y = p.y + h; for (let i = 0; i < A.length; i += 9) { const ay = A[i + 1], uy = A[i + 4], vy = A[i + 7]; if (Math.min(ay, ay + uy, ay + vy) > y + r || Math.max(ay, ay + uy, ay + vy) < y - r) continue; const d = near3(p.x, y, p.z, A, i); if (d < bd && Math.hypot(C3[0], C3[2]) > 1e-4) { bd = d; bx = C3[0]; bz = C3[2]; } } } if (bd < r) { const l = Math.hypot(bx, bz); p.x += (bx / l) * (r - bd); p.z += (bz / l) * (r - bd); hit = true; } };
    H.crags(p.x, p.z, r, (o) => one(crag(o))); ctx.world?.near(p.x, p.z, 4 + r, (o) => { const q = thing(o); if (q) one(q); }); return hit;
  };
  const C3 = [0, 0, 0];
  /** Distancia de un punto a un triángulo; deja en C3 el vector desde el triángulo al punto. */
  function near3(x, y, z, A, i) {
    const ax = x - A[i], ay = y - A[i + 1], az = z - A[i + 2], ux = A[i + 3], uy = A[i + 4], uz = A[i + 5], vx = A[i + 6], vy = A[i + 7], vz = A[i + 8], uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = ax * ux + ay * uy + az * uz, wv = ax * vx + ay * vy + az * vz, D = uu * vv - uv * uv || 1e-9; let s = (vv * wu - uv * wv) / D, t = (uu * wv - uv * wu) / D;
    if (s < 0) { s = 0; t = clamp(wv / (vv || 1e-9), 0, 1); } else if (t < 0) { t = 0; s = clamp(wu / (uu || 1e-9), 0, 1); } else if (s + t > 1) { const e = uu - 2 * uv + vv || 1e-9; s = clamp((vv - uv + wu - wv) / e, 0, 1); t = 1 - s; } C3[0] = ax - ux * s - vx * t; C3[1] = ay - uy * s - vy * t; C3[2] = az - uz * s - vz * t; return Math.hypot(C3[0], C3[1], C3[2]);
  }
  return H;
}
