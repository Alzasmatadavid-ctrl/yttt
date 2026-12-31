import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from './materials.js';
import { clamp, lerp, smooth } from './math.js';
import { libre } from './modo.js';

/* Monturas: manta, silla de cuero, cinchas, petral, estribos y riendas cortadas a la medida de cada cuerpo.
   El patrón se apoya en el contorno real de la piel y hereda sus huesos, así que se mueve con el animal. */
export const CLOTHS = ['#7c2519', '#b47a2b', '#30543a', '#27426f', '#4c3161', '#2c2c30', '#c8b891', '#1f5d61'];
const N = 30, HIDE = [0.098, 0.05, 0.027], DARK = [0.036, 0.02, 0.013], TAN = [0.17, 0.09, 0.044], IRON = [0.3, 0.29, 0.28];
/* Cuerpos erguidos o sin cuello: un collar les quedaría como una banda. */
const UPRIGHT = new Set(['pinguino_emperador', 'frailecillo', 'buho_real', 'lechuza_comun', 'gorila', 'chimpance', 'medusa_luna', 'pulpo_comun', 'pulpo_gigante', 'sepia']); let mat = null;

/** Cuero con costuras (mitad izquierda) y manta tejida (mitad derecha), dibujados aquí mismo. */
function material() {
  if (mat) return mat; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const v = 170 + Math.random() * 85; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.fillRect(Math.random() * 128, Math.random() * S, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  for (const [x, w] of [[0, 9], [119, 9]]) { const e = g.createLinearGradient(x, 0, x + w, 0); e.addColorStop(x ? 1 : 0, 'rgba(0,0,0,.6)'); e.addColorStop(x ? 0 : 1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(x, 0, w, S); }
  for (const x of [15, 111]) for (let y = 0; y < S; y += 10) { g.fillStyle = 'rgba(30,20,10,.55)'; g.fillRect(x - 1, y + 1, 3, 7); g.fillStyle = '#fffbe8'; g.fillRect(x, y, 2, 6); }
  g.fillStyle = '#c9c9c9'; g.fillRect(128, 0, 128, S); for (let y = 0; y < S; y += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.08 * Math.random()})`; g.fillRect(128, y, 128, 1); } for (let x = 128; x < S; x += 3) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 1, S); }
  const band = (y, h, col) => { g.fillStyle = col; g.fillRect(128, y, 128, h); g.fillRect(128, S - y - h, 128, h); }; band(0, 9, '#6a6a6a'); band(14, 6, '#ffffff'); band(24, 3, '#5a5a5a'); band(56, 3, '#5a5a5a'); band(62, 5, '#ffffff');
  for (const y0 of [41, S - 41]) for (let i = 0; i < 8; i++) { const x = 136 + i * 16; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y0 - 11); g.lineTo(x + 8, y0); g.lineTo(x, y0 + 11); g.lineTo(x - 8, y0); g.fill(); g.fillStyle = '#4c4c4c'; g.beginPath(); g.moveTo(x, y0 - 5); g.lineTo(x + 4, y0); g.lineTo(x, y0 + 5); g.lineTo(x - 4, y0); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; const grain = tex.barkN.clone(); grain.channel = 1; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.needsUpdate = true;
  return (mat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, normalMap: grain, normalScale: new THREE.Vector2(0.3, 0.3) }));
}

/** Prepara cortes rápidos de la malla: para cada z, el contorno desde el lomo hasta el vientre. */
function pattern(G) {
  const P = G.attributes.position.array, I = G.index.array, B = 0.06, bins = new Map(), cache = new Map();
  for (let i = 0; i < I.length; i += 3) { const a = P[I[i] * 3 + 2], b = P[I[i + 1] * 3 + 2], c = P[I[i + 2] * 3 + 2]; for (let k = Math.floor(Math.min(a, b, c) / B); k <= Math.floor(Math.max(a, b, c) / B); k++) { let l = bins.get(k); if (!l) bins.set(k, (l = [])); l.push(i); } }
  function cut(z0) {
    const S = []; for (const i of bins.get(Math.floor(z0 / B)) || []) { const o = []; for (let e = 0; e < 3; e++) { const a = I[i + e], b = I[i + ((e + 1) % 3)], za = P[a * 3 + 2] - z0, zb = P[b * 3 + 2] - z0; if (za > 0 === zb > 0) continue; const t = za / (za - zb); o.push(lerp(P[a * 3], P[b * 3], t), lerp(P[a * 3 + 1], P[b * 3 + 1], t), t < 0.5 ? a : b); } if (o.length === 6) S.push(o); } return S;
  }
  /** Contorno de un lado: puntos con su longitud de arco `s` desde el lomo. */
  function side(z, k) {
    z = Math.round(z * 250) / 250; const key = z + '|' + k; let R = cache.get(key); if (R) return R; const S = cut(z); let top = -1e9, bot = 1e9; for (const [x1, y1, , x2, y2] of S) if (x1 > 0 !== x2 > 0) { const y = y1 + ((y2 - y1) * x1) / (x1 - x2); if (y > top) top = y; if (y < bot) bot = y; }
    if (top < -1e8) return null; const yc = (top + bot) / 2, r = [], v = []; let last = 0;
    for (let i = 0; i <= N; i++) { const th = Math.max(0.002, (i / N) * Math.PI - (i === N ? 0.002 : 0)) * k, dx = Math.sin(th), dy = Math.cos(th); let best = 1e9, bv = last; for (const [x1, y1, v1, x2, y2, v2] of S) { const ex = x2 - x1, ey = y2 - y1, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-10) continue; const ay = y1 - yc, q = (x1 * ey - ay * ex) / d; if (q < 0.01 || q > best) continue; const u = (x1 * dy - ay * dx) / d; if (u < -1e-3 || u > 1.001) continue; best = q; bv = u < 0.5 ? v1 : v2; } r.push(best > 1e8 ? (r[i - 1] ?? 0.1) : best); v.push(bv); last = bv; }
    // Donde nace una pata o un ala, la correa sigue el tronco y pasa por debajo.
    for (let i = 1; i <= N; i++) if (r[i] > r[i - 1] * 1.055) { r[i] = r[i - 1] * 1.055; v[i] = v[i - 1]; } for (let i = N - 1; i >= 0; i--) if (r[i] > r[i + 1] * 1.055) { r[i] = r[i + 1] * 1.055; v[i] = v[i + 1]; }
    R = []; let s = 0; for (let i = 0; i <= N; i++) { const th = (i / N) * Math.PI * k, x = Math.sin(th) * r[i], y = yc + Math.cos(th) * r[i]; if (i) s += Math.hypot(x - R[i - 1].x, y - R[i - 1].y); R.push({ x, y, v: v[i], s }); } cache.set(key, R); return R;
  }
  return {
    half: (z) => side(z, 1)?.[N].s ?? 0.5,
    /** Punto de la piel a distancia `s` del lomo, separado `off`. */
    at(z, s, off = 0) { const k = s < 0 ? -1 : 1, R = side(z, k); if (!R) return null; const a = Math.min(Math.abs(s), R[N].s * 0.9995); let i = 1; while (i < N && R[i].s < a) i++; const p = R[i - 1], q = R[i], t = (a - p.s) / Math.max(1e-6, q.s - p.s), dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * k, ny = (dx / l) * k; return { x: lerp(p.x, q.x, t) + nx * off, y: lerp(p.y, q.y, t) + ny * off, z, nx, ny, v: t < 0.5 ? p.v : q.v }; },
  };
}

export function createTack(d, { size = 1, dragon = false, fine = false, cloth = 0, collar = false }) {
  const body = d.meshes.hi || d.meshes.body0, G = body.geometry, pat = pattern(G), k = 1 / size, lift = dragon ? 0 : (d.H.look?.len || 0) * d.H.h * 0.66, parts = [], SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, hdr = d.H, plan = hdr.rig?.plan || 'quad', sea = plan === 'fish' || plan === 'ceph', seat = hdr.seat || [0, 0, 0.04 * (hdr.hi[2] - hdr.lo[2])], zs = seat[2], R0 = d.rest, NK = (hdr.rig?.neck || ['neck', 'neck2']).map((n) => R0[n]).filter(Boolean), LZ = hdr.hi ? hdr.hi[2] - hdr.lo[2] : 1, Rh = R0.head || { z: hdr.hi?.[2] * 0.8 }, R = dragon ? R0 : { ...R0, head: Rh, chest: !sea && R0.chest && R0.chest.z > zs ? R0.chest : { z: zs + Math.min(0.62 / size, (Rh.z - zs) * 0.42) }, neck: !sea && NK[0] && NK[0].z > zs ? NK[0] : { z: zs + Math.min(0.8 / size, (Rh.z - zs) * 0.55) }, neck2: !sea && NK.length > 1 ? NK[NK.length - 1] : { z: lerp(zs, Rh.z, 0.72) } }, wool = new THREE.Color(CLOTHS[((cloth % 8) + 8) % 8]), W = [wool.r * 1.35, wool.g * 1.35, wool.b * 1.35], half = pat.half(zs);
  const finish = (g, own) => { const n = g.attributes.position.count, i4 = new SI.array.constructor(n * 4), w4 = new SW.array.constructor(n * 4); for (let i = 0; i < n; i++) { const v = own[i] ?? own[0]; for (let c = 0; c < 4; c++) { i4[i * 4 + c] = SI.array[v * 4 + c]; w4[i * 4 + c] = SW.array[v * 4 + c]; } } g.setAttribute('skinIndex', new THREE.BufferAttribute(i4, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w4, 4, SW.normalized)); if (!g.attributes.uv1) { const p = g.attributes.position, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = (p.getX(i) + p.getY(i)) * 2.2; u[i * 2 + 1] = p.getZ(i) * 2.2; } g.setAttribute('uv1', new THREE.BufferAttribute(u, 2)); } parts.push(g.index ? g.toNonIndexed() : g); };
  /** Malla de nu × nv puntos: `f(u, v)` devuelve [z, s, separación, color, uv]. */
  function sheet(nu, nv, f) {
    const P = [], U = [], C = [], own = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [z, s, off, col, uv] = f(i / nu, j / nv, i, j), p = pat.at(z, s, off + lift); if (!p) return; P.push(p.x, p.y, p.z); U.push(...uv); C.push(...col); own.push(p.v); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); finish(g, own);
  }
  /** Correa gruesa que sigue un camino de puntos [z, s]. */
  function strap(path, w, off, col = HIDE, seg = 0) {
    const pts = []; for (let i = 0; i < path.length - 1; i++) { const n = seg || Math.max(2, Math.ceil(Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) / (0.16 * Math.max(1, half * 0.6)))); for (let j = 0; j < n; j++) pts.push([lerp(path[i][0], path[i + 1][0], j / n), lerp(path[i][1], path[i + 1][1], j / n)]); } pts.push(path[path.length - 1]); let L = 0; const len = pts.map((p, i) => (L += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
    const E = [[-1, 0.1], [-0.94, 1], [0.94, 1], [1, 0.1]]; sheet(pts.length - 1, 3, (u, v, i, j) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dz = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dz, ds) || 1, [e, h] = E[j]; return [pts[i][0] + (-ds / l) * e * w * 0.5, pts[i][1] + (dz / l) * e * w * 0.5, off * h, j % 3 ? col : DARK, [0.25 + e * 0.23, (len[i] * size) / 0.42]]; });
  }
  const ring = (z, w, off, col, tilt = 0) => { for (const s of [1, -1]) { const h = pat.half(z), p = []; for (let i = 0; i <= 14; i++) p.push([z - tilt * Math.cos((i / 14) * Math.PI), (s * h * i) / 14]); strap(p, w, off, col, 1); } };
  /** Pieza rígida apoyada en la piel. Eje x = a lo largo del lomo, y = hacia fuera, z = hacia abajo. */
  function piece(g, z, s, off, col, spin = 0) { const p = pat.at(z, s, off + lift); if (!p) return; const e = s < 0 ? -1 : 1, m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(p.nx, p.ny, 0), new THREE.Vector3(p.ny * e, -p.nx * e, 0)).setPosition(p.x, p.y, p.z); if (spin) g.rotateY(spin); g.scale(k, k, k).applyMatrix4(m); const n = g.attributes.position.count, C = new Float32Array(n * 3), U = g.attributes.uv; for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) C[i * 3 + c] = col[c]; U.setXY(i, 0.17 + U.getX(i) * 0.16, U.getY(i) * 0.5); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (m.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } g.computeVertexNormals(); finish(g, [p.v]); }

  /* Los que no se montan llevan solo un collar con su medalla. */
  if (collar) { const zc = lerp(R.neck.z, R.head.z, plan === 'bird' ? 0.45 : 0.32), hc = pat.half(zc), w = clamp(hc * 0.2, 0.012, 0.09); ring(zc, w, 0.006 + w * 0.12, W, plan === 'quad' ? hdr.h * 0.06 : 0); const g = new THREE.CylinderGeometry(1, 1, 0.3, 12).scale(w * 0.62, w * 0.5, w * 0.62).scale(size, size, size); piece(g, zc + (plan === 'quad' ? hdr.h * 0.06 : 0), hc * 0.999, 0.012 + w * 0.2, [0.55, 0.38, 0.12]); return done(); }
  /* Medidas: la persona siempre mide lo mismo, así que la silla no crece con el animal. */
  const lim = half * (dragon ? 0.42 : 0.72), zb = zs - 0.44 * k, zf = zs + 0.4 * k, wb = Math.min(lim, 0.72 * k), wf = Math.min(lim * 0.92, 0.6 * k), t0 = 0.014 * k + 0.006;
  sheet(16, 10, (u, v) => { const s = (u * 2 - 1) * wb, e = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)); return [lerp(zb - 0.07 * k, zf + 0.07 * k, v), s, t0 * (e > 0.99 ? 0.3 : 1) + 0.004 * k * Math.sin(u * 23 + v * 9), W, [0.51 + 0.48 * v, u]]; });
  sheet(18, 16, (u, v) => { // silla: faldones, asiento hundido, arzón delante y respaldo detrás
    const zn = v * 2 - 1, un = u * 2 - 1, w = wf * lerp(0.52, 1, smooth(0.98, 0.34, Math.abs(zn + 0.06))), s = un * w, m = (s * size) / 0.2, edge = Math.abs(un) > 0.99 || Math.abs(zn) > 0.99, bell = Math.max(0, 1 - m * m), back = smooth(0.42, 0.9, -zn) * (1 - 0.35 * smooth(0.93, 1, -zn)), front = smooth(0.52, 0.86, zn) * (1 - 0.5 * smooth(0.92, 1, zn));
    const h = 0.012 + 0.028 * bell + back * 0.17 * Math.max(0, 1 - (m * 0.86) ** 4) + front * 0.13 * Math.max(0, 1 - (m * 1.35) ** 2), col = edge ? DARK : bell > 0.04 && zn > -0.85 && zn < 0.8 ? HIDE.map((c) => c * 0.82) : HIDE.map((c) => c * (1.05 + 0.25 * (back + front))); return [lerp(zb + 0.03 * k, zf, v), s, edge ? t0 * 1.1 : t0 + h * k, col, [0.02 + 0.46 * u, v * 1.7]];
  });
  /* cinchas y petral */
  const zg = dragon ? Math.min(0.24, R.chest.z - 0.5) : zs - 0.1 * d.H.h * 0.6, zn = dragon ? R.neck1.z + 0.16 : lerp(R.chest.z, R.neck.z, 1.05), sw = (dragon ? 0.13 : 0.085) * Math.max(k, 0.5) * (dragon ? 1.1 : 1), to = 0.016 * k + 0.008; ring(zg, sw, to, HIDE); ring(zn, sw * 0.9, to, HIDE, dragon ? 0.16 : d.H.h * 0.04);
  for (const s of [1, -1]) {
    if (dragon) { strap([[zb + 0.08 * k, s * wb * 0.55], [zg, s * wb * 0.72]], sw * 0.7, to * 0.9); }
    strap([[zf - 0.06 * k, s * wf * 0.62], [zn, s * pat.half(zn) * 0.36]], sw * 0.62, to * 0.9);
    /* estribo */ const z = zs + 0.19 * k, s0 = wf * 0.7, s1 = Math.min(half * 0.8, (dragon ? 1.02 : 0.88) * k); strap([[z, s * s0], [z, s * s1]], 0.04 * k, to * 1.6, TAN); piece(new THREE.TorusGeometry(0.075, 0.012, 5, 12).scale(0.92, 1.12, 1).rotateX(Math.PI / 2).translate(0, 0.012, 0.07), z, s * s1, to * 1.6, IRON); piece(new THREE.BoxGeometry(0.13, 0.02, 0.05).translate(0, 0.012, 0.145), z, s * s1, to * 1.6, IRON);
    piece(new THREE.TorusGeometry(0.034, 0.0095, 5, 10).rotateX(Math.PI / 2).scale(1.1, 1, 1), zg, s * pat.half(zg) * (dragon ? 0.3 : 0.5), to * 1.5, IRON); piece(new THREE.TorusGeometry(0.036, 0.01, 5, 10).rotateX(Math.PI / 2), zn, s * pat.half(zn) * 0.36, to * 1.5, IRON);
  }
  strap([[zn, 0.999 * pat.half(zn)], [lerp(zn, zg, 0.34), pat.half(lerp(zn, zg, 0.34)) * 0.999], [lerp(zn, zg, 0.67), pat.half(lerp(zn, zg, 0.67)) * 0.999], [zg, pat.half(zg) * 0.999]], sw * 0.8, to * 0.9, HIDE, 3);
  /* asas y riendas */
  for (const s of [1, -1]) piece(new THREE.TorusGeometry(0.052, 0.012, 5, 9, Math.PI).rotateY(Math.PI / 2 - s * 0.25), zf - 0.05 * k, s * 0.09 * k, t0 + 0.085 * k, DARK);
  const zh = dragon ? lerp(R.neck4.z, R.head.z, 0.35) : lerp(R.neck2.z, R.head.z, 0.45), flat = sea || ['cocodrilo', 'tortuga', 'varano', 'cocodrilo_marino', 'aligator', 'sarcosuchus', 'dimetrodon', 'ankylosaurus', 'spinosaurus'].includes(d.kind);
  if (!flat) { ring(zh, sw * 0.62, to * 0.8, HIDE, dragon ? 0.2 : d.H.h * 0.05); const n = dragon ? 9 : 7; for (const s of [1, -1]) { const p = [[zf - 0.03 * k, s * 0.1 * k]]; for (let i = 1; i <= n; i++) { const z = lerp(zf, zh, i / n); p.push([z, s * lerp(0.13 * k, pat.half(z) * 0.42, Math.min(1, i / n + 0.12))]); } strap(p, 0.028 * k, to * 1.5, TAN, 2); } }
  if (fine) { // equipo completo: alforjas, manta enrollada y medallón
    for (const s of [1, -1]) { const z = zb + 0.02 * k, q = Math.min(lim * 0.95, 0.42 * k); const bag = new THREE.BoxGeometry(0.34, 0.15, 0.3, 3, 2, 3), p = bag.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.17, y = p.getY(i) / 0.075, w = p.getZ(i) / 0.15, e = 1 - 0.1 * (Math.abs(x) ** 3 * Math.abs(w) ** 3) - 0.06 * Math.abs(y) * (Math.abs(x) ** 4 + Math.abs(w) ** 4); p.setXYZ(i, p.getX(i) * e, p.getY(i) * (y > 0 ? 1 + 0.25 * (1 - x * x) * (1 - w * w) : 1) + 0.07, p.getZ(i) * e); } piece(bag, z, s * q, to, HIDE.map((c) => c * 0.9)); piece(new THREE.BoxGeometry(0.36, 0.02, 0.17).translate(0, 0.155, -0.07), z, s * q, to, TAN); for (const u of [-0.09, 0.09]) piece(new THREE.BoxGeometry(0.03, 0.014, 0.2).translate(u, 0.165, 0), z, s * q, to, DARK); }
    const roll = new THREE.CylinderGeometry(0.085, 0.085, 0.56, 10, 1).rotateX(Math.PI / 2); piece(roll, zb - 0.02 * k, 0, t0 + 0.12 * k, W.map((c) => c * 0.8)); for (const u of [-0.17, 0.17]) piece(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, u), zb - 0.02 * k, 0, t0 + 0.12 * k, DARK);
    piece(new THREE.CylinderGeometry(0.075, 0.085, 0.02, 14), zn, 0, to * 1.4, [0.5, 0.34, 0.1]);
  }
  return done();
  function done() {
  const geo = mergeGeometries(parts.map((g) => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'color', 'skinIndex', 'skinWeight'].includes(n)) g.deleteAttribute(n); return g; })), m = new THREE.SkinnedMesh(geo, material()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.layers.enable(1); m.bind(body.skeleton, new THREE.Matrix4()); d.body.add(m);
  return { m, fine, cloth, collar, up: collar ? 0 : 0.05 + lift * size, dispose() { m.removeFromParent(); geo.dispose(); } };
  }
}

/** Pone la montura a todo lo domesticado que esté cerca y la retira cuando deja de estarlo. */
export function createTackRoom(ctx) {
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 8; }; let t = 0;
  function dress(o, d, size, dragon, fine, cloth, collar = false) { if (o.tack && o.tack.fine === fine && o.tack.cloth === cloth && !!o.tack.collar === collar && Math.abs(o.tack.size - size) < 0.06) return false; o.tack?.dispose(); try { o.tack = createTack(d, { size, dragon, fine, cloth, collar }); o.tack.size = size; o.tackUp = o.tack.up; } catch (e) { o.tack = { m: { visible: false }, fine, cloth, size, collar, dispose() {} }; console.warn('montura', d.kind, e.message); } return true; }
  const strip = (o) => { if (o.tack) { o.tack.dispose(); o.tack = null; o.tackUp = 0; } };
  return {
    hash,
    update(dt, all) {
      if ((t -= dt) > 0 && !all) return; t = 0.2; const s = ctx.save; if (!s) return;
      for (const D of ctx.minds.list) { const own = D.role === 'mate', yes = (own || D.role === 'guest') && D.size >= 0.6 && D.near < 260; if (!yes) { if (!own && D.role !== 'guest') strip(D); continue; } const m = own ? s.mate : null, sp = (own ? D.spec : D.owner?.spec?.[D.key]) || {}; if (dress(D, D.d, D.size, true, own ? !!(m?.saddle || s.gear.saddle) : !!sp.fine, own ? (m?.cloth ?? hash(m?.id)) : (sp.cloth ?? hash(D.id))) && !all) return; }
      for (const b of ctx.beasts.list) { if (!b.tame || !b.alive || b.near > 90 || b.h < 0.2 || b.K.small || UPRIGHT.has(b.kind)) { if (!b.tame) strip(b); continue; } const ride = b.h > 0.72 && (b.K.ride || libre(s)) && b.M.H.rig?.plan !== 'human'; if (dress(b, b.M, b.bs, false, b.net ? !!(b.tk & 8) : !!s.gear.saddle, b.net ? b.tk & 7 : b.pet?.cloth ?? hash(b.name + b.kind), !ride) && !all) return; }
    },
  };
}
