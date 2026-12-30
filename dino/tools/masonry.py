"""Sillares de piedra (color y relieve) y nubecillas con textura para humo, fuego y niebla.
uso: python masonry.py <carpeta de texturas>. Todo se genera aquí: no usa imágenes de nadie."""
import sys, numpy as np
from PIL import Image
O = sys.argv[1]; R = np.random.default_rng(41)

def field(S, beta, lo=1, hi=1e9, aniso=(1, 1)):
    """Ruido que encaja por los cuatro lados."""
    f = np.fft.fftfreq(S) * S; fx, fy = np.meshgrid(f * aniso[0], f * aniso[1]); k = np.hypot(fx, fy); w = np.where((k >= lo) & (k <= hi), np.maximum(k, 1e-6) ** -beta, 0)
    n = np.fft.ifft2(np.fft.fft2(R.standard_normal((S, S))) * w).real; return n / n.std()
def blur(a, s):
    S = a.shape[0]; f = np.fft.fftfreq(S); fx, fy = np.meshgrid(f, f); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))).real
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def masonry(S=1024, M=4.0):
    px = M / S; y, x = np.mgrid[0:S, 0:S] * px; wx, wy = field(S, 1.7, 3, 60) * 0.011, field(S, 1.7, 3, 60) * 0.009; X, Y = (x + wx) % M, (y + wy) % M
    rows = np.array([0.52, 0.44, 0.56, 0.48, 0.5, 0.42, 0.58, 0.5]); rows *= M / rows.sum(); ys = np.r_[0, np.cumsum(rows)]; ys[-1] = M + 1e-6
    d = np.full((S, S), 9.0); tone = np.ones((S, S)); hue = np.zeros((S, S)); tilt = np.zeros((S, S)); lift = np.zeros((S, S)); off = 0
    for r in range(len(rows)):
        m = (Y >= ys[r]) & (Y < ys[r + 1]); L = []
        while sum(L) < M - 0.5: L.append(R.uniform(0.62, 1.35))
        L = np.array(L) * (M / sum(L)); off = (off + 0.4 + R.uniform(0, 0.35)) % M; xs = np.r_[0, np.cumsum(L)]; U = (X - off) % M
        for i in range(len(L)):
            q = m & (U >= xs[i]) & (U < xs[i + 1] + 1e-6); a = np.minimum(U[q] - xs[i], xs[i + 1] - U[q]); b = np.minimum(Y[q] - ys[r], ys[r + 1] - Y[q]); c = 0.05
            dd = np.where((a < c) & (b < c), c - np.hypot(c - a, c - b), np.minimum(a, b)); d[q] = dd; tone[q] = R.uniform(0.8, 1.2); hue[q] = R.uniform(-1, 1); lift[q] = R.uniform(-1, 1); gx, gy = R.uniform(-1, 1, 2); tilt[q] = gx * (U[q] - (xs[i] + xs[i + 1]) / 2) + gy * (Y[q] - (ys[r] + ys[r + 1]) / 2)
    n1, n2, n3 = field(S, 1.1, 6, 300), field(S, 1.9, 1, 24), field(S, 0.6, 40, 400); chip = sm(1.5, 2.4, field(S, 1.3, 14, 120)); edge = sm(0.004, 0.034, d - 0.006 * n1.clip(-1, 1) - 0.012 * chip)
    h = edge * (1 + 0.1 * lift + 0.22 * tilt) + 0.055 * n1 * edge + 0.02 * n3 * edge - 0.22 * chip * edge + 0.05 * n1 * (1 - edge)
    gy, gx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5; k = 5.2; N = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    ao = np.clip(0.62 + 0.5 * (h - blur(h, 9)) + 0.38 * edge, 0.35, 1.15); stain = 1 - 0.2 * sm(0.4, 2, field(S, 1.6, 2, 60, (1, 0.12))); v = 86 * tone * (1 + 0.07 * n1 + 0.05 * n2 + 0.05 * n3) * ao * stain; v = np.where(edge < 0.5, v * 0.62 + 6, v)
    col = np.stack([v * (1.03 + 0.035 * hue), v * (1 + 0.005 * hue), v * (0.93 - 0.04 * hue)], -1); moss = (sm(0.9, 2.2, n2 + 0.6 * n1) * 0.5)[..., None]; col = col * (1 - moss) + np.stack([v * 0.8, v * 0.92, v * 0.55], -1) * moss
    Image.fromarray(np.clip(col, 0, 255).astype('uint8')).save(f'{O}/brick.webp', quality=74, method=6); Image.fromarray(((N * 0.5 + 0.5) * 255).round().astype('uint8')).save(f'{O}/brick_n.webp', quality=78, method=6)

def smoke(S=256):
    A = np.zeros((S * 2, S * 2)); y, x = (np.mgrid[0:S, 0:S] + 0.5) / S * 2 - 1; r = np.hypot(x, y)
    for i in range(4):
        a, b = field(S, 1.55, 1.5, 90), field(S, 1.9, 1, 9); ridge = 1 - np.abs(field(S, 1.5, 2, 60)).clip(0, 2) / 2; rr = r + 0.13 * b; body = 1 - sm(0.12, 0.86, rr); q = body * (0.55 + 0.32 * a + 0.35 * (ridge - 0.6)); q = np.clip(q, 0, None) * (1 - sm(0.8, 0.97, r)); q /= np.percentile(q, 99.3); A[(i // 2) * S:(i // 2 + 1) * S, (i % 2) * S:(i % 2 + 1) * S] = q
    Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save(f'{O}/smoke.webp', quality=80, method=6)
masonry(); smoke()
