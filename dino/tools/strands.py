"""Mechones de pelo: cuatro tiras (fino, en punta, suelto y rizado). R claro/oscuro, G forma, B desorden del brillo.
uso: python strands.py <carpeta de texturas>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S = 512; W = S // 4; K = 3; r = np.random.RandomState(5); out = np.zeros((S, S, 3))
def card(n, spread, tip, thick, wob, curl, tmin):
    h, w = S * 2, W * K; A = np.zeros((h, w)); B = np.full((h, w), .5); C = np.zeros((h, w)); t = np.linspace(0, 1, h)
    for i in np.argsort(r.rand(n)):
        u = (i + r.rand()) / n * 2 - 1; end = tmin + (1 - tmin) * r.rand() * (1 - .45 * abs(u) ** 2); f = 1 - (1 - tip) * t ** 1.7
        x = u * spread * f + wob * (np.sin(t * (3 + 3 * r.rand()) + r.rand() * 6.28) * t) * .5 + curl * np.sin(t * (22 + 10 * r.rand()) + r.rand() * 6.28) * (.3 + .7 * t); br = .5 + .42 * (r.rand() - .5); c = r.rand(); wd = thick * (.7 + .6 * r.rand()) * w
        for y in range(h):
            if t[y] > end: break
            ww = wd * (1 if t[y] < end * .7 else max(.15, 1 - (t[y] / end - .7) / .3 * .85)); cx = (x[y] * .5 + .5) * w; a, b = int(max(0, cx - ww)), int(min(w, cx + ww + 1))
            if b > a: q = (np.arange(a, b) - cx) / ww; m = np.clip(1.25 - np.abs(q) * 1.25, 0, 1); k = m > .12; A[y, a:b] = np.maximum(A[y, a:b], m); B[y, a:b] = np.where(k, br * (1.06 - .35 * q * q), B[y, a:b]); C[y, a:b] = np.where(k, c, C[y, a:b])
    q = np.stack([B, A, C], -1).reshape(S, 2, W, K, 3).mean((1, 3)); return q
for i, a in enumerate([(46, .93, .72, .017, .10, 0, .72), (40, .92, .34, .021, .16, 0, .66), (17, .95, .85, .012, .35, .02, .45), (52, .88, .8, .014, .25, .11, .6)]):
    c = card(*a); g = gaussian_filter(c[..., 0], (14, 0)); c[..., 0] = np.clip(c[..., 0] * .8 + g * .2, 0, 1); c[..., 1] = np.clip(c[..., 1] * 1.5, 0, 1); c[:6, :, 1] = np.maximum(c[:6, :, 1], .8); c[:, :2, 1] = 0; c[:, -2:, 1] = 0; out[:, i * W:(i + 1) * W] = c
im = Image.fromarray((np.clip(out, 0, 1) * 255).round().astype('uint8')); im.save(sys.argv[1] + '/strands.webp', quality=86, method=6)
if len(sys.argv) > 2: im.save(sys.argv[2])
