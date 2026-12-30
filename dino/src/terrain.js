import { plan } from './villa.js';
import * as THREE from 'three';
import { clamp, lerp, seeded, smooth } from './math.js';
import { BIOMES, FONDO, LAKES, PLACES, RANGES, RIVERS, TRAILS, VOLCANO, inFort } from './places.js';

/* El mundo entero se calcula una vez al cargar y se guarda en una cuadrícula: altura, zona, ríos y sendas.
   Los pies (JS) y los dibujos (GLSL) leen la misma cuadrícula, así que siempre coinciden. */
export const SIZE = 6144, N = 1536, STEP = SIZE / N, HALF = SIZE / 2, WATER = -0.9;
export const height = new Float32Array(N * N);
export const biome = new Uint8Array(N * N);
export const river = new Uint8Array(N * N).fill(255); // metros hasta el centro del río más cercano
export const trail = new Uint8Array(N * N).fill(255); // decímetros hasta la senda más cercana
export const look = new Uint8Array(N * N * 4); // R tierra o arena · G nieve · B sequedad · A ceniza o barro

/* ---------- Ruido suave ---------- */
const LAT = new Float32Array(65536);
{ const r = seeded(77, 13); for (let i = 0; i < LAT.length; i++) LAT[i] = r(); }
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  let fx = x - xi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const a = (zi & 255) << 8, b = ((zi + 1) & 255) << 8, i = xi & 255, j = (xi + 1) & 255;
  const p = LAT[a | i], q = LAT[a | j], s = LAT[b | i], t = LAT[b | j];
  const u = p + (q - p) * fx, v = s + (t - s) * fx;
  return u + (v - u) * fz;
}
const ridge = (n) => 1 - Math.abs(2 * n - 1);

/* ---------- Curvas de ríos y sendas ---------- */
function curve(pts, step, wiggle) {
  const out = [], P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      const x = f(0), z = f(1), dx = c[0] - b[0], dz = c[1] - b[1], l = Math.hypot(dx, dz) || 1;
      const w = wiggle * Math.sin(Math.PI * t) * (noise(x / (wiggle * 2.6) + 40, z / (wiggle * 2.6)) - 0.5) * 2;
      out.push([x - (dz / l) * w, z + (dx / l) * w]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** Apunta en `grid` la distancia a cada punto de la curva. */
function stamp(grid, pts, reach, scale, minus = 0) {
  const R = Math.ceil(reach / STEP);
  for (const [x, z] of pts) {
    const ci = Math.round((x + HALF) / STEP), cj = Math.round((z + HALF) / STEP);
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) {
      const dz = j * STEP - HALF - z;
      for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
        const dx = i * STEP - HALF - x, d = Math.max(0, Math.sqrt(dx * dx + dz * dz) - minus) * scale, k = j * N + i;
        if (d < grid[k]) grid[k] = d;
      }
    }
  }
}
export const paths = { rivers: [], trails: [], fondo: [] };
export const fondo = new Uint8Array(N * N).fill(255); // metros hasta el eje del cañón más cercano
export const VEG = 512, veg = new Uint8Array(VEG * VEG * 4); // bosque lejano: R espesura · G zona · B tono · A cañón

/** Genera el mundo por tandas para no congelar la pantalla. `tick(0..1)` avisa del avance. */
export async function buildTerrain(tick = () => {}) {
  for (const r of RIVERS) { const c = curve(r, 9, 46); paths.rivers.push(c); stamp(river, c, 250, 1); }
  for (const l of LAKES) stamp(river, [[l.x, l.z]], 250 + l.r, 1, Math.max(0, l.r - 8));
  for (const t of TRAILS) { const c = curve(t, 4, 16); paths.trails.push(c); stamp(trail, c, 25, 10); }

  const rise = new Float32Array(N * N), deep = new Float32Array(N * N);
  for (const g of RANGES) for (const [x, z] of curve(g.pts, 14, 60)) {
    const R = Math.ceil(g.w / STEP), ci = Math.round((x + HALF) / STEP), cj = Math.round((z + HALF) / STEP);
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
      const u = 1 - Math.hypot(i * STEP - HALF - x, j * STEP - HALF - z) / g.w, k = j * N + i; if (u <= 0) continue;
      const v = g.h * u * u * (1.7 - 0.7 * u); if (v > rise[k]) rise[k] = v;
    }
  }
  for (const f of FONDO) {
    const c = curve(f, 7, 34); paths.fondo.push(c);
    c.forEach(([x, z], n) => {
      const dep = smooth(0, 1, Math.min(n, c.length - 1 - n) / 26), R = Math.ceil(170 / STEP), ci = Math.round((x + HALF) / STEP), cj = Math.round((z + HALF) / STEP);
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) { const d = Math.hypot(i * STEP - HALF - x, j * STEP - HALF - z), k = j * N + i; if (d < fondo[k]) { fondo[k] = d; deep[k] = dep; } }
    });
  }

  const B = BIOMES.length - 1, W = new Float32Array(BIOMES.length), COSTA = B;
  let t0 = performance.now();
  for (let j = 0; j < N; j++) {
    const z = j * STEP - HALF;
    for (let i = 0; i < N; i++) {
      const x = i * STEP - HALF, k = j * N + i;
      const rr = Math.sqrt(x * x + z * z), wob = noise(x / 520 + 9, z / 520) - 0.5, edge = rr + wob * 760 + (noise(x / 130, z / 130 + 5) - 0.5) * 130;
      if (edge > 3150) { height[k] = -14; biome[k] = COSTA; look[k * 4] = 255; continue; }

      /* A qué zona pertenece: la del centro más cercano, con la frontera retorcida. */
      const qx = x + (noise(x / 430 + 31, z / 430) - 0.5) * 620, qz = z + (noise(x / 430, z / 430 + 67) - 0.5) * 620;
      let sum = 0, top = 0, best = 0;
      for (let b = 0; b < B; b++) {
        const c = BIOMES[b], dx = (qx - c.x) / c.r, dz = (qz - c.z) / c.r;
        let w = 1 / (dx * dx + dz * dz + 0.02); w *= w; w *= w; w *= w * w;
        W[b] = w; sum += w; if (w > top) { top = w; best = b; }
      }
      for (let b = 0; b < B; b++) W[b] /= sum;

      const n1 = noise(x / 210, z / 210), n2 = noise(x / 83 + 7, z / 83), n3 = noise(x / 29, z / 29 + 3);
      let h = 0;
      if (W[0] > 0.004) h += W[0] * (3.2 + 4.6 * n1 + 2.4 * n2 + 0.5 * n3);
      if (W[1] > 0.004) h += W[1] * (4.2 + 4.2 * n1 + 1.1 * n2 + 24 * smooth(0.74, 0.86, noise(x / 150 + 3, z / 150)));
      if (W[2] > 0.004) h += W[2] * (4.5 + 3 * n1 + 6.5 * ridge(noise((x * 0.8 + z * 0.4) / 62, (z * 0.8 - x * 0.4) / 170)) ** 2 + 34 * smooth(0.66, 0.735, noise(x / 240 + 17, z / 240)));
      if (W[3] > 0.004) h += W[3] * (-2.3 + 3.1 * n2 + 1.1 * n3 + 1.4 * n1);
      if (W[4] > 0.004) { const r1 = ridge(noise(x / 520 + 2, z / 520)), r2 = ridge(noise(x / 190, z / 190 + 8)); h += W[4] * (14 + 235 * r1 * r1 * r1 * (0.45 + 0.55 * r2) + 16 * n2 + 3 * n3); }
      if (W[5] > 0.004) h += W[5] * (9 + 7 * n1 + 9 * ridge(n2) ** 3 + 1.5 * n3);
      if (W[6] > 0.004) h += W[6] * (6 + 15 * n1 + 4 * n2 + 0.7 * n3);
      if (W[7] > 0.004) h += W[7] * (9 + 11 * n1 + 4 * n2 + 0.8 * n3);
      if (rise[k] > 0) { const r1 = ridge(noise(x / 155 + 5, z / 155)), r2 = ridge(noise(x / 63, z / 63 + 9)); const wx = x + 26 * n3, wz = z - 26 * n2, r3 = ridge(noise(wx / 41 + 3, wz / 41)), s = smooth(14, 95, rise[k]); h += rise[k] * (0.55 + 0.4 * r1 * r1 + 0.24 * r2 * r2 * r1) + s * (15 * r3 * r3 * r2 + 7 * n3 + 4 * ridge(noise(x / 17, z / 17 + 40)) ** 2); }
      const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
      if (vd < VOLCANO.r) { const u = 1 - vd / VOLCANO.r; h += VOLCANO.h * u ** 1.75 * (0.94 + 0.12 * n2) - (vd < VOLCANO.crater ? 46 * smooth(VOLCANO.crater, VOLCANO.crater * 0.45, vd) : 0); }

      /* Orilla del mar y riberas. */
      const land = 1 - smooth(2480, 3080, edge), d = river[k];
      h = lerp(-13, h, land);
      if (d < 240) { const wide = Math.min(238, 58 + Math.max(0, h - 8) * 1.1); h = h * smooth(11, wide, d) + 0.25 * (1 - smooth(200, 240, d)) - 3.1 * (1 - smooth(7, 18, d)); }
      if (fondo[k] < 140 && deep[k] > 0) { // paredes del cañón, con repisas
        const wi = 27 + 26 * noise(x / 140 + 70, z / 140), u = clamp((fondo[k] + 11 * (n3 - 0.5) - wi) / 38, 0, 1), st = Math.floor(u * 3) / 3, w = lerp(u, st + smooth(0.45, 1, (u - st) * 3) / 3, 0.75), bed = -58 - 34 * noise(x / 260, z / 260) + 7 * n2 + 2 * n3;
        h = lerp(h, lerp(bed, h, w), deep[k] * (1 - smooth(110, 140, fondo[k])));
      }

      /* Aspecto: arena, nieve, sequedad y ceniza. */
      const td = trail[k] / 10, beach = smooth(0.62, 0.45, land) , patch = 0.85 * smooth(0.66, 0.82, noise(x / 37 + 90, z / 37));
      const alt = Math.max((W[4] + W[6] * 0.6) * smooth(26, 60, h + 14 * n2), (1 - W[5]) * (1 - W[2]) * smooth(168, 235, h + 46 * n2)), bank = W[4] > 0.5 ? 0 : 1 - smooth(14, 21, d);
      const sand = Math.max(W[2], beach, bank * (1 - 0.6 * W[3]), 0.86 * (1 - smooth(1.6, 5, td)), patch * W[0], 0.32 * W[1] * n2 * 2);
      const snow = Math.max(W[4] * smooth(0.18, 0.62, W[4] + 0.25 * n2), alt) * (1 - 0.35 * (1 - smooth(1.6, 4, td)));
      look[k * 4] = 255 * clamp(sand, 0, 1); look[k * 4 + 1] = 255 * clamp(snow, 0, 1);
      look[k * 4 + 2] = 255 * clamp(W[1] * 0.95 + W[2] + W[6] * 0.22 + beach * 0.6 + W[4] * 0.3, 0, 1);
      look[k * 4 + 3] = 255 * clamp(Math.max(W[5] * smooth(0.25, 0.8, W[5] + 0.4 * n2), W[3] * 0.42), 0, 1);
      biome[k] = land < 0.6 ? COSTA : best;
      height[k] = h;
    }
    if (performance.now() - t0 > 60) { tick((j / N) * 0.94); await new Promise((r) => setTimeout(r)); t0 = performance.now(); }
  }

  /* Terreno llano para ciudades, aldeas, reino y bocas de cueva. Los ríos y lagos conservan su cauce. */
  for (const p of PLACES) {
    const y = p.kind === 'guarida' ? groundY(p.x, p.z) + 46 : Math.max(groundY(p.x, p.z), 1.3); p.y = p.kind === 'cueva' ? y : +y.toFixed(2); if (p.port) continue;
    const H = p.hill, hx = H ? p.x - Math.sin(p.face) * H.d : 0, hz = H ? p.z - Math.cos(p.face) * H.d : 0, out = H ? Math.max(p.r * 1.9, H.d + H.r1) : p.r * 1.9;
    const R = Math.ceil(out / STEP), ci = Math.round((p.x + HALF) / STEP), cj = Math.round((p.z + HALF) / STEP);
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
      const x = i * STEP - HALF, z = j * STEP - HALF, d = Math.hypot(x - p.x, z - p.z), k = j * N + i; let t = smooth(p.r, p.r * 1.85, d + (p.kind === 'guarida' ? 16 * (noise(i * 0.12, j * 0.12) - 0.5) : 0)); if (p.tier) t = Math.max(t, smooth(34, 12, river[k]));
      height[k] = lerp(p.y, height[k], t); if (H && Math.hypot(x - hx, z - hz) < H.r1) height[k] = Math.max(height[k], lerp(p.y + H.h * (1 - smooth(H.r0, H.r1, Math.hypot(x - hx, z - hz))), height[k], smooth(46, 14, river[k]))); if (p.tier && d < p.r * 0.93) { trail[k] = 255; look[k * 4] *= 0.4; } if (p.kind === 'faro') { look[k * 4 + 1] *= smooth(0.55, 1, t); if (inFort(p.x - x, p.z - z)) look[k * 4] = 255; } if (p.kind === 'guarida' || p.kind === 'faro' || p.tier) continue;
      if (p.kind !== 'cueva') look[k * 4] = Math.max(look[k * 4], 255 * 0.8 * (1 - smooth(p.r * 0.5, p.r * 0.95, d + 6 * (noise(i * 0.7, j * 0.7) - 0.5))));
    }
  }
  grade();
  /* Trazado de cada asentamiento, pintado en el suelo: calles de tierra, trigales y huertos. */
  for (const p of PLACES) if (p.tier) {
    const o = (p.plan = plan(p, { groundY, riverDist, trailDist, trails: paths.trails })), R = Math.ceil(o.R / STEP) + 1, ci = Math.round((p.x + HALF) / STEP), cj = Math.round((p.z + HALF) / STEP);
    for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) {
      const x = i * STEP - HALF, z = j * STEP - HALF, k = (j * N + i) * 4; let road = 0, gold = 0, soil = 0; for (const [u, v] of [[0, 0], [-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) { const c = o.at(x + u, z + v); if (c === 1 || c === 2) road += 0.2; else if (c === 4 || c === 7) gold += 0.2; else if (c === 5 || c === 6) soil += 0.2; }
      if (road) { look[k] = Math.max(look[k], 255 * (0.35 + 0.55 * road)); look[k + 1] *= 1 - 0.7 * road; } if (gold) { look[k] = lerp(look[k], 30, gold); look[k + 2] = lerp(look[k + 2], 250, gold); } if (soil) look[k] = lerp(look[k], 215, soil);
    }
    if (performance.now() - t0 > 60) { tick(0.96); await new Promise((r) => setTimeout(r)); t0 = performance.now(); }
  }
  forest();
  upload();
  tick(1);
}

/** Sendas transitables: se rebaja y se rellena el monte para que ninguna cuesta pase de unos 27 grados. */
export const GRADE = { max: 0.5, dig: 13 };
function grade() {
  const near = new Float32Array(N * N).fill(99), to = new Float32Array(N * N), R = 3;
  for (const c of paths.trails) {
    const n = c.length, y = c.map(([x, z]) => groundY(x, z)), d = [0], held = c.map(([x, z], i) => i === 0 || i === n - 1 || riverDist(x, z) < 16 || PLACES.some((p) => !p.port && Math.hypot(p.x - x, p.z - z) < p.r * 1.02)); for (let i = 1; i < n; i++) d.push(d[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    let a = 0; const P = y.slice(); for (let b = 1; b < n; b++) if (held[b]) { if (b - a > 1) {
      const L = d[b] - d[a], S = Math.max(GRADE.max, Math.abs(y[b] - y[a]) / L + 0.02), up = y.slice(a, b + 1), lo = up.slice(), m = b - a; for (let i = 1; i <= m; i++) { const q = S * (d[a + i] - d[a + i - 1]); up[i] = Math.max(up[i], up[i - 1] - q); lo[i] = Math.min(lo[i], lo[i - 1] + q); } for (let i = m - 1; i >= 0; i--) { const q = S * (d[a + i + 1] - d[a + i]); up[i] = Math.max(up[i], up[i + 1] - q); lo[i] = Math.min(lo[i], lo[i + 1] + q); }
      const Q = up.map((u, i) => clamp((u + lo[i]) / 2, y[a + i] - GRADE.dig, y[a + i] + GRADE.dig)), e0 = y[a] - Q[0], e1 = y[b] - Q[m], l0 = Math.min(L * 0.5, Math.abs(e0) / 0.16 + 1), l1 = Math.min(L * 0.5, Math.abs(e1) / 0.16 + 1); for (let i = 0; i <= m; i++) P[a + i] = Q[i] + e0 * (1 - smooth(0, l0, d[a + i] - d[a])) + e1 * (1 - smooth(0, l1, d[b] - d[a + i]));
    } a = b; }
    for (let i = 0; i < n; i++) { if (held[i]) continue; const [x, z] = c[i], ci = Math.round((x + HALF) / STEP), cj = Math.round((z + HALF) / STEP); for (let v = Math.max(0, cj - R); v <= Math.min(N - 1, cj + R); v++) for (let u = Math.max(0, ci - R); u <= Math.min(N - 1, ci + R); u++) { const e = Math.hypot(u * STEP - HALF - x, v * STEP - HALF - z), k = v * N + u; if (e < near[k]) { near[k] = e; to[k] = P[i]; } } }
  }
  for (let k = 0; k < near.length; k++) if (near[k] < 12) { const w = 1 - smooth(3.4, 11.5, near[k]); height[k] += (to[k] - height[k]) * w; }
}

/** Bosque lejano en pequeño: cuánto arbolado hay y de qué zona, para pintarlo a kilómetros. */
const WOODS = { selva: 0.98, bosque: 0.8, pantano: 0.62, nieve: 0.5, laderas: 0.62, sabana: 0.14, costa: 0.24, volcan: 0.12, desierto: 0 };
function forest() {
  const S = SIZE / VEG;
  for (let j = 0; j < VEG; j++) for (let i = 0; i < VEG; i++) {
    const x = (i + 0.5) * S - HALF, z = (j + 0.5) * S - HALF, k = (j * VEG + i) * 4, y = groundY(x, z), b = biomeAt(x, z), sl = Math.hypot(groundY(x + 6, z) - groundY(x - 6, z), groundY(x, z + 6) - groundY(x, z - 6)) / 12;
    let w = WOODS[BIOMES[b].id] * (0.35 + 0.9 * smooth(0.25, 0.7, noise(x / 95 + 4, z / 95))) * (1 - smooth(0.62, 0.95, sl)) * (1 - smooth(165, 215, y)) * (y < 0.5 ? 0 : 1) * smooth(12, 26, riverDist(x, z));
    if (trailDist(x, z) < 6) w *= 0.3; for (const p of PLACES) { const q = Math.hypot(p.x - x, p.z - z); if (p.plan) { if (q < p.r) w *= 0.12; else if (q < p.plan.R && p.plan.at(x, z)) w = 0; } else if (q < p.r * 1.3) w = 0; }
    veg[k] = 255 * clamp(w, 0, 1); veg[k + 1] = b * 25; veg[k + 2] = 255 * noise(x / 60 + 8, z / 60); veg[k + 3] = fondoDist(x, z) < 138 ? 255 : 0;
  }
}

/* ---------- Lecturas ---------- */
const cell = (x, z) => clamp(Math.round((z + HALF) / STEP), 0, N - 1) * N + clamp(Math.round((x + HALF) / STEP), 0, N - 1);
function bil(grid, x, z) {
  const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * N + i;
  const a = grid[k] + (grid[k + 1] - grid[k]) * fx, b = grid[k + N] + (grid[k + N + 1] - grid[k + N]) * fx;
  return a + (b - a) * fz;
}
export const groundY = (x, z) => bil(height, x, z);
/** Distancia al centro del río o a la orilla de un lago (hasta 255 m). */
export const riverDist = (x, z) => bil(river, x, z);
/** Distancia a la senda más cercana (hasta 25 m). */
export const trailDist = (x, z) => bil(trail, x, z) / 10;
export const biomeAt = (x, z) => biome[cell(x, z)];
/** 0 = hierba, 1 = tierra o arena. */
export const dirtAt = (x, z) => look[cell(x, z) * 4] / 255;
export const lookAt = (x, z, c) => look[cell(x, z) * 4 + c] / 255;
export const fondoDist = (x, z) => fondo[cell(x, z)];
export const slopeAt = (x, z) => Math.hypot(groundY(x + 2, z) - groundY(x - 2, z), groundY(x, z + 2) - groundY(x, z - 2)) / 4;

/* ---------- Las mismas lecturas en la tarjeta gráfica ---------- */
export const MAP = { uH: { value: null }, uLook: { value: null }, uVeg: { value: null } };
function upload() {
  const half = new Uint16Array(N * N);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(height[i]);
  const h = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType), l = new THREE.DataTexture(look, N, N, THREE.RGBAFormat);
  for (const t of [h, l]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  const v = new THREE.DataTexture(veg, VEG, VEG, THREE.RGBAFormat); v.magFilter = v.minFilter = THREE.NearestFilter; v.needsUpdate = true;
  MAP.uH.value = h; MAP.uLook.value = l; MAP.uVeg.value = v;
}
export const TERRAIN_GLSL = /* glsl */ `
  uniform highp sampler2D uH; uniform sampler2D uLook;
  highp vec2 mapUV(highp vec2 p) { return (p + ${HALF.toFixed(1)}) / ${SIZE.toFixed(1)} + ${(0.5 / N).toFixed(8)}; }
  highp float groundY(highp vec2 p) { return texture2D(uH, mapUV(p)).r; }
  vec4 lookAt(highp vec2 p) { return texture2D(uLook, mapUV(p)); }`;
