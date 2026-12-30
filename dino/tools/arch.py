"""Texturas de arquitectura en 16 capas (color y relieve). uso: python arch.py <carpeta de texturas>
Todo se genera aquí: no usa imágenes de nadie. En el relieve, el azul marca lo que se enciende de noche."""
import sys, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
O = sys.argv[1]; S = 512; R = np.random.default_rng(77)
v, u = (np.mgrid[0:S, 0:S] + 0.5) / S; v = 1 - v  # u derecha, v arriba
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def field(beta, lo=1, hi=1e9, ax=1, ay=1):
    f = np.fft.fftfreq(S) * S; fx, fy = np.meshgrid(f * ay, f * ax); k = np.hypot(fx, fy); w = np.where((k >= lo) & (k <= hi), np.maximum(k, 1e-6) ** -beta, 0)
    n = np.fft.ifft2(np.fft.fft2(R.standard_normal((S, S))) * w).real; return n / n.std()
def blur(a, s):
    f = np.fft.fftfreq(S); fx, fy = np.meshgrid(f, f); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))).real
def normal(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 0.5
    n = np.stack([-gx * k, -gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def cavity(h, s=7, a=0.6): return np.clip(1 + a * (h - blur(h, s)), 0.45, 1.25)
def rgb(l, r=1, g=1, b=1): return np.stack([l * r, l * g, l * b], -1)
L = []
def put(col, h, k, glow=None): L.append((np.clip(col, 0, 1), normal(h, k), np.zeros((S, S)) if glow is None else glow))
def cells(n, asp=1.0, relax=4, seed=0):
    """Piedras: Voronoi que encaja por los bordes. Devuelve celda, distancia al borde y centro."""
    r = np.random.default_rng(seed); P = r.random((n, 2)); q = np.stack([u, v], -1).reshape(-1, 2); sc = np.array([1 / asp, 1.0]) if asp >= 1 else np.array([1, asp])
    def tile(P): return np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    for _ in range(relax):
        t = cKDTree(tile(P) * sc); g = r.random((n * 60, 2)); i = t.query(g * sc)[1]; T = tile(P)
        for c in range(n):
            m = (i % n) == c
            if m.any(): d = g[m] - T[i[m]]; P[c] = (P[c] + d.mean(0)) % 1
    w = np.stack([field(1.8, 4, 40), field(1.8, 4, 40)], -1).reshape(-1, 2) * 0.0042; t = cKDTree(tile(P) * sc); d, i = t.query((q + w) * sc, k=2); return (i[:, 0] % n).reshape(S, S), (d[:, 1] - d[:, 0]).reshape(S, S), d[:, 0].reshape(S, S)

def hiladas(rows, cols, jit, seed):
    """Hiladas de bloques de largo desigual. Devuelve fila, bloque, distancia a la junta (en fracción de fila) y posición dentro."""
    k = np.random.default_rng(seed); r = np.floor(v * rows).astype(int); off = k.random(rows); q = np.zeros((S, S), int); fu = np.zeros((S, S)); W = np.zeros((S, S))
    for n in range(rows):
        x = np.sort(np.r_[0, (np.arange(1, cols) + k.uniform(-jit, jit, cols - 1)) / cols, 1]); m = r == n; t = (u[m] + off[n]) % 1; j = np.clip(np.searchsorted(x, t, 'right') - 1, 0, cols - 1); q[m] = j; fu[m] = t - x[j]; W[m] = x[j + 1] - x[j]
    fv = (v * rows) % 1; return r, q, np.minimum(np.minimum(fu, W - fu) * rows, np.minimum(fv, 1 - fv)), fv
# 0 sillar: caliza clara en hiladas de unos 40 cm
rows, cols = 10, 6; r, q, e, fv = hiladas(rows, cols, 0.3, 41); T = R.uniform(0.76, 1.14, (rows, cols))[r, q]; H = R.uniform(-1, 1, (rows, cols))[r, q]; n1, n2, n3 = field(1.2, 5, 220), field(1.8, 1, 9), field(0.8, 40); st = sm(0.018, 0.085, e + 0.012 * n1); pit = sm(1.5, 2.6, field(1.1, 14, 120)); h = st * (0.8 + 0.28 * T) + 0.09 * n1 * st + 0.02 * n3 - 0.22 * pit * st
l = 0.56 * T * (1 + 0.07 * n1 + 0.05 * n2 + 0.025 * n3) * (0.56 + 0.44 * st) * (1 - 0.22 * pit); run = 1 - 0.16 * sm(0.6, 2.0, field(1.6, 2, 40, 1, 0.16)); moss = (sm(1.35, 2.7, n2 + 0.45 * n1) * 0.5)[..., None]; c = rgb(l * run, 1.05 + 0.045 * H, 1.0, 0.885 - 0.05 * H); put(c * (1 - moss) + rgb(l, 0.8, 0.88, 0.58) * moss, h, 7)
# 1 mampostería de campo
i, e, _ = cells(74, 1.55, 5, 3); tone = R.uniform(0.62, 1.18, 74)[i]; hue = R.uniform(-1, 1, 74)[i]; n1, n2 = field(1.2, 5, 200), field(1.8, 1, 20); st = sm(0.004, 0.034, e + 0.0022 * n1); h = st * (0.7 + 0.4 * tone + 1.6 * np.minimum(e, 0.1)) + 0.075 * n1 * st + 0.02 * field(0.7, 40)
l = 0.55 * tone * (1 + 0.08 * n1 + 0.05 * n2) * cavity(h, 8, 0.5); l = np.where(st < 0.4, 0.3 + 0.03 * n1, l); moss = (sm(1.0, 2.3, n2 + 0.5 * n1) * 0.55)[..., None]; c = rgb(l, 1.05 + 0.07 * hue, 1.0, 0.9 - 0.07 * hue); put(c * (1 - moss) + rgb(l, 0.75, 0.88, 0.5) * moss, h, 7)
# 2 encalado
n1, n2, n3 = field(1.5, 2, 60), field(1.9, 1, 9), field(0.8, 30); crack = sm(0.035, 0.0, np.abs(field(1.7, 3, 60))) * sm(0.6, 1.4, field(1.8, 1, 8)); h = 0.18 * n1 + 0.05 * n3 - 0.5 * crack + 0.06 * field(1.0, 14, 90); stain = 1 - 0.2 * sm(0.5, 2.0, field(1.6, 2, 40, 1, 0.14)); l = 0.8 * (1 + 0.035 * n2 + 0.02 * n1 + 0.015 * n3) * stain * (1 - 0.35 * crack); put(rgb(l, 1.0, 0.965, 0.9), h, 2.6)
# 3 ladrillo
rows, cols = 12, 6; r = np.floor(v * rows); U = (u * cols + 0.5 * (r % 2)) % cols; q = np.floor(U).astype(int); T = R.uniform(0.7, 1.2, (rows, cols))[r.astype(int), q]; H = R.uniform(-1, 1, (rows, cols))[r.astype(int), q]; fu, fv = U % 1, (v * rows) % 1; e = np.minimum(np.minimum(fu, 1 - fu) / cols, np.minimum(fv, 1 - fv) / rows); n1 = field(1.1, 6, 250); st = sm(0.004, 0.013, e + 0.0016 * n1); h = st * (0.8 + 0.2 * T) + 0.08 * n1; l = 0.5 * T * (1 + 0.09 * n1) * cavity(h, 5, 0.6); m = 0.5 + 0.03 * n1; c = np.where(st[..., None] > 0.5, rgb(l, 1.2 + 0.08 * H, 0.72, 0.55 - 0.05 * H), rgb(m, 1, 0.96, 0.88)); put(c, h, 7)
# 4 teja curva
rows, cols = 7, 10; U = u * cols; q = np.floor(U).astype(int); r = np.floor(v * rows + 0.12 * R.random(cols)[q]).astype(int) % rows; fv = (v * rows + 0.12 * R.random(cols)[q]) % 1; fv = (v * rows) % 1; r = np.floor(v * rows).astype(int); T = R.uniform(0.62, 1.2, (rows, cols))[r, q]; H = R.uniform(-1, 1, (rows, cols))[r, q]; x = (U % 1) * 2 - 1; arch = np.sqrt(np.clip(1 - (x * 0.98) ** 2, 0, 1)); n1 = field(1.2, 5, 200); lip = 1 - fv; h = arch * 1.15 + 0.5 * lip + 0.05 * n1; dark = sm(0.0, 0.1, 1 - fv) * 0.45 + 0.55; l = 0.56 * T * (0.42 + 0.58 * arch) * dark * (1 + 0.08 * n1); lich = (sm(1.3, 2.4, field(1.6, 3, 60)) * 0.5)[..., None]; put(rgb(l, 1.1 + 0.05 * H, 0.99, 0.9 - 0.04 * H) * (1 - lich) + rgb(l, 0.95, 1.0, 0.72) * lich, h, 9)
# 5 teja plana, pizarra o tablilla (gris, se tiñe)
rows, cols = 10, 11; r = np.floor(v * rows).astype(int); off = R.random(rows); xs = [np.sort(np.r_[0, (np.arange(1, cols) + R.uniform(-0.27, 0.27, cols - 1)) / cols, 1]) for _ in range(rows)]; q = np.zeros((S, S), int); fu = np.zeros((S, S)); W = np.zeros((S, S))
for k in range(rows):
    m = r == k; t = (u[m] + off[k]) % 1; j = np.clip(np.searchsorted(xs[k], t, 'right') - 1, 0, cols - 1); q[m] = j; fu[m] = t - xs[k][j]; W[m] = xs[k][j + 1] - xs[k][j]
drop = R.uniform(-0.14, 0.14, (rows, cols)); fv = (v * rows) % 1 + drop[r, q] * 0.5; T = R.uniform(0.7, 1.16, (rows, cols))[r, q]; H = R.uniform(-1, 1, (rows, cols))[r, q]; e = np.minimum(fu, W - fu); n1, g = field(1.2, 5, 200), field(1.3, 8, 200, 1, 0.12); gap = sm(0.0, 0.006, e); lip = np.clip(1 - fv, 0, 1); h = gap * (0.35 + 0.95 * lip) + 0.25 * T * gap + 0.05 * n1 + 0.04 * g; dark = 0.5 + 0.5 * sm(0.02, 0.2, 1 - np.clip(fv, 0, 1)); l = 0.56 * T * dark * (0.35 + 0.65 * gap) * (1 + 0.09 * n1 + 0.06 * g); lich = (sm(1.2, 2.3, field(1.6, 3, 50)) * 0.45)[..., None]; put(rgb(l, 1.02 + 0.045 * H, 1.0, 0.98 - 0.045 * H) * (1 - lich) + rgb(l * 1.05, 0.88, 1.02, 0.66) * lich, h, 8)
# 6 paja
g1, g2, n2 = field(0.9, 20, 400, 1, 0.045), field(0.6, 60, 400, 1, 0.06), field(1.7, 1, 12); rows = 4; edge = (v * rows + 0.12 * field(1.2, 6, 80, 1, 0.3)) % 1; lip = 1 - edge; tuft = field(1.1, 9, 90, 1, 0.12); h = 0.6 * lip + 0.12 * g1 + 0.06 * g2 + 0.16 * tuft; wet = (sm(0.9, 2.2, field(1.6, 2, 30, 1, 0.5)) * 0.45)[..., None]; l = 0.56 * (0.55 + 0.45 * sm(0.0, 0.3, lip)) * (1 + 0.15 * g1 + 0.1 * g2 + 0.09 * n2 + 0.15 * tuft); put(rgb(l, 1.08, 0.94, 0.68) * (1 - wet) + rgb(l * 0.82, 0.96, 0.98, 0.7) * wet, h, 9)
# 7 tablas a lo largo de u
rows = 8; r = np.floor(v * rows).astype(int); fv = (v * rows) % 1; T = R.uniform(0.72, 1.18, rows)[r]; H = R.uniform(-1, 1, rows)[r]; sh = R.random(rows)[r]; g = field(1.0, 6, 400, 0.06, 1); g2 = field(0.7, 40, 400, 0.05, 1); joint = sm(0.0025, 0.0, np.abs(((u + sh) % 0.5) - 0.25)); e = np.minimum(fv, 1 - fv); gap = sm(0.02, 0.085, e + 0.012 * g); knot = sm(2.6, 3.4, field(1.6, 8, 60, 0.6, 1)); h = gap * (0.8 + 0.2 * T) + 0.07 * g + 0.04 * g2 - 0.4 * joint - 0.2 * knot; l = 0.44 * T * (0.3 + 0.7 * gap) * (1 + 0.14 * g + 0.08 * g2) * (1 - 0.6 * joint) * (1 - 0.45 * knot); put(rgb(l, 1.16 + 0.06 * H, 0.95, 0.74 - 0.05 * H), h, 6)
# 8 viga
g, g2 = field(1.0, 5, 400, 0.05, 1), field(0.7, 30, 400, 0.05, 1); crack = sm(0.05, 0.0, np.abs(field(1.2, 4, 90, 0.05, 1))) * sm(0.2, 1.2, field(1.5, 1, 14, 0.3, 1)); h = 0.14 * g + 0.07 * g2 - 0.6 * crack; l = 0.4 * (1 + 0.15 * g + 0.09 * g2 + 0.06 * field(1.8, 1, 9)) * (1 - 0.6 * crack); put(rgb(l, 1.14, 0.95, 0.76), h, 5)
# 9 empedrado
i, e, d = cells(330, 1.15, 5, 9); T = R.uniform(0.68, 1.18, 330)[i]; H = R.uniform(-1, 1, 330)[i]; n1, n2 = field(1.2, 6, 250), field(1.8, 1, 10); st = sm(0.0025, 0.017, e + 0.0009 * n1); h = st * (0.7 + 0.45 * np.clip(1 - (d / 0.034) ** 2, 0, 1)) + 0.05 * n1; l = 0.42 * T * (1 + 0.08 * n1 + 0.07 * n2) * (0.42 + 0.58 * st); put(rgb(l, 1.05 + 0.05 * H, 1.0, 0.91 - 0.05 * H), h, 8)
# 10 entramado para casas lejanas (panel de 3 × 3 m con ventana)
P = L[2][0]; beam = np.zeros((S, S)); X, Y = u * 3, v * 3
def bar(x0, y0, x1, y1, w):
    global beam; dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / l2, 0, 1); beam = np.maximum(beam, sm(w, w * 0.82, np.hypot(X - x0 - t * dx, Y - y0 - t * dy)))
for x in (0, 3, 0.98, 2.02): bar(x, 0, x, 3, 0.1)
for y in (0, 3): bar(0, y, 3, y, 0.12)
bar(0, 0.92, 3, 0.92, 0.08); bar(0, 2.28, 3, 2.28, 0.07); bar(0.1, 0.1, 0.9, 0.85, 0.07); bar(2.9, 0.1, 2.1, 0.85, 0.07); g = field(1.0, 5, 300, 0.2, 1); W = ((X > 1.1) & (X < 1.9) & (Y > 1.02) & (Y < 2.18)) * 1.; lead = sm(0.028, 0.012, np.minimum(np.abs(((X + Y) * 3.4) % 1 - 0.5), np.abs(((X - Y) * 3.4) % 1 - 0.5)) / 3.4 * 1) ; cross = ((np.abs(X - 1.5) < 0.03) | (np.abs(Y - 1.62) < 0.025)) * 1.; pane = W * (1 - cross); wd = rgb(0.2 * (1 + 0.15 * g), 1.12, 0.86, 0.66); c = P * (1 - beam[..., None]) + wd * beam[..., None]; c = np.where(W[..., None] > 0, rgb(0.09 + 0.05 * lead, 0.9, 1.0, 1.2), c); c = np.where((W * cross)[..., None] > 0, wd * 0.9, c); put(c, beam * 1.0 - W * 0.8, 6, pane * (1 - 0.7 * lead))
# 11 troncos apilados
rows = 4; r = np.floor(v * rows).astype(int); y = ((v * rows) % 1) * 2 - 1; T = R.uniform(0.76, 1.14, rows)[r]; H = R.uniform(-1, 1, rows)[r]; g, g2 = field(1.0, 5, 400, 0.05, 1), field(0.7, 30, 400, 0.06, 1); crack = sm(0.04, 0.0, np.abs(field(1.2, 4, 90, 0.05, 1))) * sm(0.3, 1.3, field(1.5, 1, 14, 0.3, 1)); round_ = np.sqrt(np.clip(1 - (y * 0.97) ** 2, 0, 1)); h = 1.5 * round_ + 0.07 * g + 0.04 * g2 - 0.35 * crack; l = 0.44 * T * (0.18 + 0.82 * round_ ** 0.8) * (1 + 0.13 * g + 0.08 * g2) * (1 - 0.5 * crack); put(rgb(l, 1.16 + 0.05 * H, 0.94, 0.72 - 0.05 * H), h, 14)
# 12 vidriera emplomada (0..1 = una ventana)
fr = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); frame = sm(0.075, 0.06, fr); A, B = (u * 5 + v * 7) % 1, (u * 5 - v * 7) % 1; lead = np.maximum(sm(0.1, 0.05, np.minimum(A, 1 - A)), sm(0.1, 0.05, np.minimum(B, 1 - B))); mull = sm(0.036, 0.026, np.abs(u - 0.5)); fr2 = np.maximum(frame, mull); k = ((np.floor(u * 5 + v * 7) * 3 + np.floor(u * 5 - v * 7) * 5) % 7) / 7; gl = 0.1 + 0.07 * k; c = np.where(fr2[..., None] > 0.5, rgb(0.24 * (1 + 0.12 * field(1, 5, 300)), 1.12, 0.9, 0.72), rgb(gl * (1 - 0.6 * lead), 0.78, 0.98, 1.2)); put(c, fr2 * 1.2 + lead * 0.35 + 0.1 * k, 5, (1 - fr2) * (1 - 0.85 * lead) * (0.72 + 0.28 * k))
# 13 hierro
n1, n2 = field(1.4, 4, 250), field(1.8, 1, 16); rust = (sm(0.5, 1.9, n2 + 0.4 * n1) * 0.7)[..., None]; l = 0.25 * (1 + 0.1 * n1); put(rgb(l, 0.96, 1.0, 1.06) * (1 - rust) + rgb(l * 1.15, 1.35, 0.78, 0.48) * rust, 0.12 * n1, 3)
# 14 tela
w1, w2 = np.sin(u * 2 * np.pi * 64), np.sin(v * 2 * np.pi * 64); n2 = field(1.8, 1, 12); fold = field(1.7, 1, 7, 1, 0.3); h = 0.1 * (w1 * (w2 > 0) + w2 * (w1 > 0)) + 0.35 * fold; l = 0.78 * (1 + 0.05 * n2 + 0.07 * fold + 0.03 * w1 * w2); put(rgb(l), h, 3)
# 15 liso
n1, n2 = field(1.4, 4, 200), field(1.8, 1, 10); put(rgb(0.8 * (1 + 0.025 * n1 + 0.03 * n2)), 0.08 * n1, 2)

C = np.concatenate([(np.clip(c, 0, 1) * 255).round().astype('uint8') for c, _, _ in L]); N = np.concatenate([np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, g], -1) for _, n, g in L])
Image.fromarray(C).save(f'{O}/arch.webp', quality=78, method=6); Image.fromarray((np.clip(N, 0, 1) * 255).round().astype('uint8')).save(f'{O}/arch_n.webp', quality=80, method=6)
if len(sys.argv) > 2:
    w = Image.new('RGB', (4 * 330, 4 * 330))
    for k in range(16):
        c, n, _ = L[k]; sh = np.clip(0.35 + 0.8 * (n @ (np.array([-0.45, 0.55, 0.7]))), 0, 1.4)[..., None]; w.paste(Image.fromarray((np.clip((c ** 0.95) * sh, 0, 1) * 255).astype('uint8')).resize((326, 326)), ((k % 4) * 330, (k // 4) * 330))
    w.save(sys.argv[2], quality=88)
