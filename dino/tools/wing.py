"""Membrana del ala: venas ramificadas, pliegues y borde gastado. uso: python wing.py <salida.webp>"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
S = 1024; K = 2; rng = np.random.default_rng(5); W, H = S * K // 2, S * K
def fbm(h, w, base, oct=4):
    o = np.zeros((h, w), np.float32); a = 1.; t = 0
    for i in range(oct): n = base * 2 ** i; g = rng.random((n + 3, max(2, n * w // h) + 3)).astype(np.float32); z = zoom(g, (h / (g.shape[0] - 3), w / (g.shape[1] - 3)), order=1)[:h, :w]; o += a * z; t += a; a *= .5
    return o / t
def panel(inner):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); layers = []
    def branch(x, y, ang, w, depth):
        n = rng.integers(7, 15); pts = [(x, y)]
        for i in range(n):
            l = (26 - depth * 4) * K; ang += rng.normal(0, .13) + (1.57 - ang) * .05; x += np.cos(ang) * l * .8; y += np.sin(ang) * l; pts.append((x, y))
            if depth < 4 and rng.random() < .34: branch(x, y, ang + rng.choice([-1, 1]) * rng.uniform(.35, .8), w * .62, depth + 1)
            if not (-9 < x < W + 9) or y > H: break
        d.line(pts, fill=int(np.clip(90 + w * 26, 0, 255)), width=max(1, int(w * K)), joint='curve')
    for t in np.linspace(.03, .86, 13): branch(-2, t * H + rng.normal(0, 14), rng.uniform(.75, 1.05), 3.6, 0); branch(W + 2, t * H + rng.normal(0, 14), np.pi - rng.uniform(.75, 1.05), 3.6, 0)
    for s in (.3, .5, .7): branch(s * W, 0, 1.57 + rng.normal(0, .06), 3.2, 1)
    v = np.asarray(im, np.float32) / 255; v = np.maximum(gaussian_filter(v, 1.1 * K) * 1.25, gaussian_filter(v, 5 * K) * 1.1)
    s, t = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H); n1 = fbm(H, W, 5); n2 = fbm(H, W, 24, 3)
    side = np.exp(-s / .05) + np.exp(-(1 - s) / .05) * (1 if not inner else 1.6); thick = np.clip(v * .8 + side * .75 + np.exp(-t / .07) * .8 + (n1 - .5) * .5 + .12, 0, 1)
    wob = s + (n1 - .5) * .07; fold = .5 + .2 * np.sin(wob * 74 + n1 * 5) * (1 - .3 * t) + .13 * np.sin(wob * 171 + n2 * 4) + .14 * np.sin(t * 120 + s * 22 + n1 * 16) * np.clip(t * 1.5 - .6, 0, 1) + (n2 - .5) * .34 - v * .18
    edge = .986 - .02 * fbm(1, W, 1, 1)[0] * 0 - .03 * np.interp(np.arange(W), np.linspace(0, W, 60), rng.random(60) ** 2)
    for _ in range(6): c, dp, w = rng.uniform(.08, .92), rng.uniform(.03, .13), rng.uniform(.006, .02); x = np.arange(W) / W; edge = np.minimum(edge, 1 - dp * np.clip(1 - np.abs(x - c - .01 * np.sin(x * 50)) / w, 0, 1))
    b = (t < edge[None]).astype(np.float32)
    for _ in range(3): cx, cy, r = rng.uniform(.15, .85), rng.uniform(.72, .93), rng.uniform(.004, .009); b *= ((s - cx) ** 2 * .3 + (t - cy) ** 2 * (1 + 1.2 * n2) > r * r * (.6 + n1)).astype(np.float32)
    worn = gaussian_filter(1 - b, 9 * K); thick = np.clip(thick + worn * 1.4, 0, 1); return np.stack([thick, np.clip(fold, 0, 1), gaussian_filter(b, .7 * K)], 2)
a = np.concatenate([panel(False), panel(True)], 1); im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)[::-1]).resize((S, S), Image.LANCZOS); im.save(sys.argv[1], quality=84, method=6); print('ok')
