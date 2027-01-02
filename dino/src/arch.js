import * as THREE from 'three';
import archUrl from '../textures/arch.webp?url';
import archNUrl from '../textures/arch_n.webp?url';

/* Albañilería: escribe casas, murallas y castillos directamente en la memoria de la tarjeta gráfica.
   Todo comparte un solo material con 16 texturas en capas, así un barrio entero se dibuja de una vez. */
export const L = { sillar: 0, campo: 1, cal: 2, ladrillo: 3, curva: 4, teja: 5, paja: 6, tabla: 7, viga: 8, suelo: 9, panel: 10, tronco: 11, vidrio: 12, hierro: 13, tela: 14, liso: 15 };
/** Metros que cubre cada textura. */
export const TILE = [4, 3, 3, 1.5, 2, 2, 2, 2, 1, 3, 3, 1.6, 1, 1, 1, 2];
export const DIA = 16, FUEGO = 32, VUELA = 48; // marcas: ventana por dentro, brasa y tela que ondea
export const archTex = { uArch: { value: null }, uArchN: { value: null } };
export async function loadArch() {
  const one = async (url, space) => {
    const im = new Image(); im.src = url; await im.decode(); const S = im.width, n = Math.round(im.height / S), c = document.createElement('canvas'); c.width = S; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, S, S * n).data, out = new Uint8Array(d.length), row = S * 4; for (let l = 0; l < n; l++) for (let y = 0; y < S; y++) out.set(d.subarray((l * S + S - 1 - y) * row, (l * S + S - y) * row), (l * S + y) * row); c.width = c.height = 0;
    const t = new THREE.DataArrayTexture(out, S, S, n); t.format = THREE.RGBAFormat; t.colorSpace = space; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t;
  };
  [archTex.uArch.value, archTex.uArchN.value] = await Promise.all([one(archUrl, THREE.SRGBColorSpace), one(archNUrl, THREE.NoColorSpace)]);
}

const W1 = [1, 1, 1];
export class Geo {
  constructor(n = 2048, phys = null) {
    this.cap = n; this.icap = n * 2; this.n = this.m = 0; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.I = new Uint32Array(this.icap);
    this.ox = this.oy = this.oz = this.s = this.a = 0; this.c = 1; this.st = []; this.base = -1e9; this.dim = 0.6; this.k = 1; this.phys = phys;
  }
  room(v, i) {
    if (this.n + v > this.cap) { while (this.n + v > this.cap) this.cap *= 2; const g = (A, k) => { const b = new A.constructor(this.cap * k); b.set(A); return b; }; this.P = g(this.P, 3); this.N = g(this.N, 4); this.U = g(this.U, 2); this.C = g(this.C, 4); }
    if (this.m + i > this.icap) { while (this.m + i > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.I); this.I = b; }
  }
  /** Entra en un sistema de coordenadas girado y desplazado respecto al actual. */
  at(x, y, z, ry = 0) { this.st.push(this.ox, this.oy, this.oz, this.a); const X = this.ox + x * this.c + z * this.s, Z = this.oz - x * this.s + z * this.c; this.ox = X; this.oy += y; this.oz = Z; this.a += ry; this.c = Math.cos(this.a); this.s = Math.sin(this.a); return this; }
  end() { const t = this.st; this.a = t.pop(); this.oz = t.pop(); this.oy = t.pop(); this.ox = t.pop(); this.c = Math.cos(this.a); this.s = Math.sin(this.a); return this; }
  wx(x, z) { return this.ox + x * this.c + z * this.s; }
  wz(x, z) { return this.oz - x * this.s + z * this.c; }
  /** Vértice: posición y normal locales, textura ya en mosaicos, capa y tinte. */
  v(x, y, z, nx, ny, nz, u, w, l, t) {
    const i = this.n++, p = i * 3, q = i * 4, Y = this.oy + y; this.P[p] = this.ox + x * this.c + z * this.s; this.P[p + 1] = Y; this.P[p + 2] = this.oz - x * this.s + z * this.c;
    this.N[q] = (nx * this.c + nz * this.s) * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = (-nx * this.s + nz * this.c) * 127; this.U[i * 2] = u; this.U[i * 2 + 1] = w;
    const h = (Y - this.base) / 1.8, k = (h >= 1 ? 1 : this.dim + (1 - this.dim) * (h > 0 ? h : 0)) * this.k * 0.5; this.C[q] = Math.sqrt(Math.min(1, t[0] * k)) * 255; this.C[q + 1] = Math.sqrt(Math.min(1, t[1] * k)) * 255; this.C[q + 2] = Math.sqrt(Math.min(1, t[2] * k)) * 255; this.C[q + 3] = l; return i;
  }
  tri3(a, b, c) { this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  /** Cuadrilátero (a, b, c, d en sentido antihorario visto de frente). `uv` = [u,v] por esquina. */
  quad(a, b, c, d, l, uv, t = W1, n) {
    this.room(4, 6); if (!n) { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const q = Math.hypot(nx, ny, nz) || 1; n = [nx / q, ny / q, nz / q]; }
    const i = this.n; this.v(...a, ...n, ...uv[0], l, t); this.v(...b, ...n, ...uv[1], l, t); this.v(...c, ...n, ...uv[2], l, t); this.v(...d, ...n, ...uv[3], l, t); this.tri3(i, i + 1, i + 2); this.tri3(i, i + 2, i + 3); return this;
  }
  tri(a, b, c, l, uv, t = W1) { this.room(3, 3); const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, q = Math.hypot(nx, ny, nz) || 1, n = [nx / q, ny / q, nz / q], i = this.n; this.v(...a, ...n, ...uv[0], l, t); this.v(...b, ...n, ...uv[1], l, t); this.v(...c, ...n, ...uv[2], l, t); this.tri3(i, i + 1, i + 2); return this; }
  /** Caja con base en y. `no` = caras que no se dibujan (1 +x, 2 −x, 4 arriba, 8 abajo, 16 +z, 32 −z). `up` = veta vertical. */
  box(l, w, h, d, x, y, z, { ry = 0, rx = 0, rz = 0, t = W1, no = 8, up = false, bat = 0, top = 0, solid = false, floor = false, m } = {}) {
    const L0 = l & 15, T = TILE[L0], X = w / 2, Z = d / 2, B = bat, r = ry || rx || rz, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz); this.room(24, 36);
    const put = (px, py, pz, nx, ny, nz, u, v) => { if (r) { let a = py * cx - pz * sx, b = py * sx + pz * cx; py = a; pz = b; a = px * cz - py * sz; b = px * sz + py * cz; px = a; py = b; a = px * cy + pz * sy; b = -px * sy + pz * cy; px = a; pz = b; a = ny * cx - nz * sx; b = ny * sx + nz * cx; ny = a; nz = b; a = nx * cz - ny * sz; b = nx * sz + ny * cz; nx = a; ny = b; a = nx * cy + nz * sy; b = -nx * sy + nz * cy; nx = a; nz = b; } this.v(px + x, py + y, pz + z, nx, ny, nz, up ? v / T : u / T, up ? u / T : v / T, l, t); };
    const f = () => { const i = this.n; this.tri3(i - 4, i - 3, i - 2); this.tri3(i - 4, i - 2, i - 1); }, q = r ? 0 : 1, ux = x * q, uy = y * q, uz = z * q, tx = X - top, tz = Z - top;
    if (!(no & 1)) { put(X + B, 0, Z + B, 1, 0, 0, -Z + -uz, uy); put(X + B, 0, -Z - B, 1, 0, 0, Z - uz, uy); put(tx, h, -tz, 1, 0, 0, Z - uz, uy + h); put(tx, h, tz, 1, 0, 0, -Z - uz, uy + h); f(); }
    if (!(no & 2)) { put(-X - B, 0, -Z - B, -1, 0, 0, -Z + uz, uy); put(-X - B, 0, Z + B, -1, 0, 0, Z + uz, uy); put(-tx, h, tz, -1, 0, 0, Z + uz, uy + h); put(-tx, h, -tz, -1, 0, 0, -Z + uz, uy + h); f(); }
    if (!(no & 4)) { put(-tx, h, tz, 0, 1, 0, -X + ux, -Z - uz); put(tx, h, tz, 0, 1, 0, X + ux, -Z - uz); put(tx, h, -tz, 0, 1, 0, X + ux, Z - uz); put(-tx, h, -tz, 0, 1, 0, -X + ux, Z - uz); f(); }
    if (!(no & 8)) { put(-X - B, 0, -Z - B, 0, -1, 0, -X + ux, -Z + uz); put(X + B, 0, -Z - B, 0, -1, 0, X + ux, -Z + uz); put(X + B, 0, Z + B, 0, -1, 0, X + ux, Z + uz); put(-X - B, 0, Z + B, 0, -1, 0, -X + ux, Z + uz); f(); }
    if (!(no & 16)) { put(-X - B, 0, Z + B, 0, 0, 1, -X + ux, uy); put(X + B, 0, Z + B, 0, 0, 1, X + ux, uy); put(tx, h, tz, 0, 0, 1, X + ux, uy + h); put(-tx, h, tz, 0, 0, 1, -X + ux, uy + h); f(); }
    if (!(no & 32)) { put(X + B, 0, -Z - B, 0, 0, -1, -X - ux, uy); put(-X - B, 0, -Z - B, 0, 0, -1, X - ux, uy); put(-tx, h, -tz, 0, 0, -1, X - ux, uy + h); put(tx, h, -tz, 0, 0, -1, -X - ux, uy + h); f(); }
    if (solid) this.wall(x, y, z, w + bat, h, d + bat, ry, m ?? L0); if (floor) this.deck(x, y + h, z, w, d, ry); return this;
  }
  /** Listón en el plano de la fachada (x, y), con cara delantera en z1. */
  bar(x0, y0, x1, y1, w, z0, z1, t = W1, l = L.viga) {
    const dx = x1 - x0, dy = y1 - y0, q = Math.hypot(dx, dy) || 1, ex = (-dy / q) * w * 0.5, ey = (dx / q) * w * 0.5, T = TILE[l], o = (x0 * 0.37 + y0 * 0.71) % 1, a = q / T, b = w / T; const A = [x0 - ex, y0 - ey, z1], B = [x1 - ex, y1 - ey, z1], C = [x1 + ex, y1 + ey, z1], D = [x0 + ex, y0 + ey, z1];
    this.quad(A, B, C, D, l, [[0, o], [a, o], [a, o + b], [0, o + b]], t, [0, 0, 1]); const e = (z1 - z0) / T; this.quad([A[0], A[1], z0], [B[0], B[1], z0], B, A, l, [[0, o], [a, o], [a, o + e], [0, o + e]], t); this.quad(D, C, [C[0], C[1], z0], [D[0], D[1], z0], l, [[0, o], [a, o], [a, o + e], [0, o + e]], t); return this;
  }
  /** Palo redondo entre dos puntos. */
  pole(l, a, b, r0, r1 = r0, { n = 6, t = W1, cap = false } = {}) {
    const L0 = l & 15, T = TILE[L0], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = Math.hypot(dx, dy, dz) || 1, D = [dx / q, dy / q, dz / q], h = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let X = [D[1] * h[2] - D[2] * h[1], D[2] * h[0] - D[0] * h[2], D[0] * h[1] - D[1] * h[0]]; const m = Math.hypot(...X); X = X.map((v) => v / m); const Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]];
    this.room((n + 1) * 2 + n + 1, n * 9); const s = this.n, o = (a[0] * 0.3 + a[2] * 0.7) % 1; for (let i = 0; i <= n; i++) { const k = (i / n) * 6.2832, c = Math.cos(k), e = Math.sin(k), nx = X[0] * c + Y[0] * e, ny = X[1] * c + Y[1] * e, nz = X[2] * c + Y[2] * e, w = (i / n) * Math.max(1, Math.round((6.28 * r0) / T)) + o; this.v(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, 0, w, l, t); this.v(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, q / T, w, l, t); }
    for (let i = 0; i < n; i++) { const k = s + i * 2; this.tri3(k, k + 2, k + 1); this.tri3(k + 1, k + 2, k + 3); }
    if (cap) { const c0 = this.v(...b, ...D, 0.5, 0.5, l, t), s2 = this.n; for (let i = 0; i < n; i++) { const k = (i / n) * 6.2832, c = Math.cos(k), e = Math.sin(k); this.v(b[0] + (X[0] * c + Y[0] * e) * r1, b[1] + (X[1] * c + Y[1] * e) * r1, b[2] + (X[2] * c + Y[2] * e) * r1, ...D, 0.5 + (c * r1) / T, 0.5 + (e * r1) / T, l, t); } this.room(0, n * 3); for (let i = 0; i < n; i++) this.tri3(c0, s2 + i, s2 + ((i + 1) % n)); } return this;
  }
  /** Superficie de revolución: perfil [[radio, altura], …] de abajo arriba. */
  lathe(l, prof, x, y, z, { n = 14, t = W1, cap = false, rep, a0 = 0, a1 = 6.28319, solid = false, floor = false, m } = {}) {
    const L0 = l & 15, T = TILE[L0]; let R = 0; for (const p of prof) R = Math.max(R, p[0]); const U = rep || Math.max(1, Math.round(((a1 - a0) * R) / T)); let w = 0;
    for (let j = 0; j < prof.length - 1; j++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], q = Math.hypot(r1 - r0, h1 - h0), ny = (r0 - r1) / (q || 1), nr = (h1 - h0) / (q || 1), w1 = w + q / T, s = this.n; this.room((n + 1) * 2, n * 6); for (let i = 0; i <= n; i++) { const k = a0 + (i / n) * (a1 - a0), c = Math.sin(k), e = Math.cos(k), u = (i / n) * U; this.v(x + c * r0, y + h0, z + e * r0, c * nr, ny, e * nr, u, w, l, t); this.v(x + c * r1, y + h1, z + e * r1, c * nr, ny, e * nr, u, w1, l, t); } for (let i = 0; i < n; i++) { const k = s + i * 2; this.tri3(k, k + 2, k + 1); this.tri3(k + 1, k + 2, k + 3); } w = w1; }
    const [r, h] = prof[prof.length - 1]; if (cap && r > 0.02) { this.room(n + 1, n * 3); const c0 = this.v(x, y + h, z, 0, 1, 0, x / T, -z / T, l, t); for (let i = 0; i < n; i++) { const k = (i / n) * 6.2832; this.v(x + Math.sin(k) * r, y + h, z + Math.cos(k) * r, 0, 1, 0, (x + Math.sin(k) * r) / T, -(z + Math.cos(k) * r) / T, l, t); } for (let i = 0; i < n; i++) this.tri3(c0, c0 + 1 + i, c0 + 1 + ((i + 1) % n)); }
    if (solid) this.round(x, y + prof[0][1], z, prof[0][0], r, h - prof[0][1], m ?? L0); if (floor) this.disc(x, y + h, z, r); return this;
  }
  cyl(l, r0, r1, h, x, y, z, o) { return this.lathe(l, [[r0, 0], [r1, h]], x, y, z, o); }

  /** Tejado a dos aguas: cumbrera a lo largo de z, luz w en x. */
  roof(w, l, y, h, { ov = 0.5, og = 0.4, layer = L.teja, t = W1, sag = 0.14, flare = 0.3, lod = 0, wood = [0.55, 0.5, 0.48], thick = 0.13, seg, walk = true } = {}) {
    const X = w / 2, m = h / X, T = TILE[layer], Z0 = -l / 2 - og, len = l + og * 2, nz = lod ? 1 : seg || Math.max(2, Math.round(len / 2.6)), low = y - ov * m * (1 - flare), P = lod ? [[X + ov, low], [0, y + h]] : flare > 0.05 ? [[X + ov, low], [X * 0.72, y + h * 0.28], [0, y + h]] : [[X + ov, y - ov * m], [0, y + h]];
    const dip = (k, q) => (lod ? 0 : sag * (1 - (2 * k - 1) ** 2) * ((P[q][1] - low) / (h + 0.01)));
    for (const s of [-1, 1]) { let w0 = 0; for (let q = 0; q < P.length - 1; q++) { const [xa, ya] = P[q], [xb, yb] = P[q + 1], d = Math.hypot(xb - xa, yb - ya), w1 = w0 + d / T; for (let i = 0; i < nz; i++) { const a = i / nz, b = (i + 1) / nz, za = Z0 + a * len, zb = Z0 + b * len, A = [s * xa, ya - dip(a, q), za], B = [s * xa, ya - dip(b, q), zb], C = [s * xb, yb - dip(b, q + 1), zb], D = [s * xb, yb - dip(a, q + 1), za], u0 = za / T, u1 = zb / T; if (s > 0) this.quad(B, A, D, C, layer, [[u1, w0], [u0, w0], [u0, w1], [u1, w1]], t); else this.quad(A, B, C, D, layer, [[-u0, w0], [-u1, w0], [-u1, w1], [-u0, w1]], t);
          if (!lod) { const k = thick, n = [s * -0.6, -0.8, 0], lu = layer === L.paja ? L.paja : L.tabla, tu = layer === L.paja ? t.map((v) => v * 0.45) : wood.map((v) => v * 0.7), E = (p) => [p[0], p[1] - k, p[2]], uv = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]]; if (s > 0) this.quad(E(A), E(B), E(C), E(D), lu, uv, tu, n); else this.quad(E(B), E(A), E(D), E(C), lu, uv, tu, n); if (q === 0) { const f = layer === L.paja ? t : wood, lf = layer === L.paja ? L.paja : L.viga; if (s > 0) this.quad(E(B), E(A), A, B, lf, [[u1, 0], [u0, 0], [u0, k], [u1, k]], f); else this.quad(E(A), E(B), B, A, lf, [[u0, 0], [u1, 0], [u1, k], [u0, k]], f); } } }
        if (!lod) for (const e of [0, 1]) { const z = Z0 + e * len, dn = layer === L.paja ? 0.34 : 0.26, lb = layer === L.paja ? L.paja : L.viga, tb = layer === L.paja ? t.map((v) => v * 0.8) : wood, f = e ? 1 : -1, zo = z + f * 0.05, A = [s * xa, ya + 0.02, zo], B = [s * xb, yb + 0.02, zo], c = d / TILE[lb]; const F = [[A[0], A[1] - dn, zo], A, B, [B[0], B[1] - dn, zo]], uv = [[0, 0], [0, dn], [c, dn], [c, 0]]; if (s * f > 0) this.quad(F[0], F[1], F[2], F[3], lb, uv, tb, [0, 0, f]); else this.quad(F[3], F[2], F[1], F[0], lb, [uv[3], uv[2], uv[1], uv[0]], tb, [0, 0, f]); }
        w0 = w1; } }
    if (!lod) { const nr = nz, tl = layer === L.paja ? t.map((v) => v * 0.82) : t.map((v) => v * 0.8); for (let i = 0; i < nr; i++) { const a = i / nr, b = (i + 1) / nr, za = Z0 + a * len, zb = Z0 + b * len, q = P.length - 1, ya = y + h - dip(a, q), yb = y + h - dip(b, q), W = layer === L.paja ? 0.34 : 0.17, u = layer === L.paja ? 0.12 : 0.07; for (const s of [-1, 1]) { const A = [s * W, ya - W * m * 0.8 + u, za], B = [s * W, yb - W * m * 0.8 + u, zb], C = [0, yb + u + 0.04, zb], D = [0, ya + u + 0.04, za]; if (s > 0) this.quad(B, A, D, C, layer, [[zb / T, 0], [za / T, 0], [za / T, W / T], [zb / T, W / T]], tl); else this.quad(A, B, C, D, layer, [[za / T, 0], [zb / T, 0], [zb / T, W / T], [za / T, W / T]], tl); } } }
    if (this.phys && walk) this.phys.floors.push({ x: this.wx(0, 0), z: this.wz(0, 0), w: X + ov, d: len / 2, ry: this.a, y: this.oy + y, f: (u) => h - Math.abs(u) * m * (Math.abs(u) > X ? 1 - flare * 0.5 : 1) + 0.03, roof: true, m: layer });
    return this;
  }
  /** Tejado a cuatro aguas o en punta. `rl` = largo de la cumbrera. */
  hip(w, d, y, h, { ov = 0.5, layer = L.teja, t = W1, rl = 0, lod = 0, wood = [0.55, 0.5, 0.48], flare = 0 } = {}) {
    const T = TILE[layer], X = w / 2 + ov, Z = d / 2 + ov, m = h / (w / 2), lo = y - ov * m * (flare ? 0.55 : 1), R = rl / 2, steps = flare && !lod ? [[1, lo], [0.68, y + h * 0.27], [0, y + h]] : [[1, lo], [0, y + h]];
    for (let q = 0; q < steps.length - 1; q++) { const [a, ya] = steps[q], [b, yb] = steps[q + 1], P = (k, yy) => [[-X * k, yy, R + (Z - R) * k], [X * k, yy, R + (Z - R) * k], [X * k, yy, -R - (Z - R) * k], [-X * k, yy, -R - (Z - R) * k]], A = P(a, ya), B = P(b, yb); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, p0 = A[i], p1 = A[j], p2 = B[j], p3 = B[i], L1 = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), L2 = Math.hypot(p2[0] - p3[0], p2[2] - p3[2]), mid = Math.hypot((p2[0] + p3[0] - p0[0] - p1[0]) / 2, yb - ya, (p2[2] + p3[2] - p0[2] - p1[2]) / 2); if (L2 < 0.02) this.tri(p0, p1, p2, layer, [[-L1 / 2 / T, 0], [L1 / 2 / T, 0], [0, mid / T]], t); else this.quad(p0, p1, p2, p3, layer, [[-L1 / 2 / T, q * 0.4], [L1 / 2 / T, q * 0.4], [L2 / 2 / T, q * 0.4 + mid / T], [-L2 / 2 / T, q * 0.4 + mid / T]], t); if (!lod && q === 0) { const e = 0.14; this.quad([p0[0], ya - e, p0[2]], [p1[0], ya - e, p1[2]], p1, p0, L.viga, [[0, 0], [L1, 0], [L1, e], [0, e]], wood); } } }
    if (!lod) this.quad([-X, lo - 0.14, -Z], [X, lo - 0.14, -Z], [X, lo - 0.14, Z], [-X, lo - 0.14, Z], L.tabla, [[0, 0], [w / 2, 0], [w / 2, d / 2], [0, d / 2]], wood.map((v) => v * 0.6), [0, -1, 0]);
    if (this.phys) this.phys.floors.push({ x: this.wx(0, 0), z: this.wz(0, 0), w: X, d: Z, ry: this.a, y: this.oy + lo, f: (u, v) => (h + y - lo) * Math.min(1, Math.min(1 - Math.abs(u) / X, Math.max(0, (Z - Math.abs(v)) / Math.max(0.1, Z - R)))) + 0.03, roof: true, m: layer }); return this;
  }

  /** Pináculo: remate en punta de base cuadrada. */
  hipAt(x, y, z, w, h, t) { const a = w / 2; for (let i = 0; i < 4; i++) { this.at(x, y, z, i * Math.PI / 2); this.tri([-a, 0, a], [a, 0, a], [0, h, 0], L.sillar, [[0, 0], [w / 4, 0], [w / 8, h / 4]], t); this.end(); } return this; }

  /* ---------- Lo que se pisa, contra lo que se choca y lo que alumbra ---------- */
  wall(x, y, z, w, h, d, ry = 0, m = 0) { this.phys?.solids.push({ x: this.wx(x, z), z: this.wz(x, z), w: w / 2, d: d / 2, ry: this.a + ry, y0: this.oy + y - (y > 0.9 ? 0.02 : 0.6), y1: this.oy + y + h - 0.4, b: this.oy + y, t: this.oy + y + h, m }); return this; }
  round(x, y, z, r0, r1, h, m = 0) { this.phys?.solids.push({ x: this.wx(x, z), z: this.wz(x, z), r: Math.max(r0, r1) * 0.97, r0, r1, y0: this.oy + y - 0.6, y1: this.oy + y + h - 0.4, b: this.oy + y, t: this.oy + y + h, m }); return this; }
  deck(x, y, z, w, d, ry = 0) { this.phys?.floors.push({ x: this.wx(x, z), z: this.wz(x, z), w: w / 2, d: d / 2, ry: this.a + ry, y: this.oy + y }); return this; }
  disc(x, y, z, r) { this.phys?.floors.push({ x: this.wx(x, z), z: this.wz(x, z), rr: r, y: this.oy + y }); return this; }
  /** Rampa pisable a lo largo de z, de (z0, y0) a (z1, y1). */
  ramp(x, z0, z1, w, y0, y1) { this.phys?.floors.push({ x: this.wx(x, (z0 + z1) / 2), z: this.wz(x, (z0 + z1) / 2), w: w / 2, d: Math.abs(z1 - z0) / 2, ry: this.a, y: this.oy + (y0 + y1) / 2, k: (y1 - y0) / (z1 - z0) }); return this; }
  light(x, y, z, color, size) { this.phys?.lights.push({ x: this.wx(x, z), y: this.oy + y, z: this.wz(x, z), color, size }); return this; }
  /** Llama de k metros de alto y w de ancho relativo. Se dibuja en llamas.js. */
  flame(x, y, z, k = 1, w = 1) { return this.spot('flame', x, y, z, { k, w }); }
  spot(t, x, y, z, o) { this.phys?.spots.push({ t, x: this.wx(x, z), y: this.oy + y, z: this.wz(x, z), a: this.a, ...o }); return this; }

  geometry(old) {
    const g = old || new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.n * 4), 4, true)); g.setAttribute('aU', new THREE.BufferAttribute(this.U.slice(0, this.n * 2), 2)); g.setAttribute('aC', new THREE.BufferAttribute(this.C.slice(0, this.n * 4), 4));
    const I = this.I.subarray(0, this.m); g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? Uint16Array.from(I) : I.slice(), 1)); g.computeBoundingSphere(); return g;
  }
}
export const newPhys = () => ({ solids: [], floors: [], lights: [], spots: [], ropes: [] });
