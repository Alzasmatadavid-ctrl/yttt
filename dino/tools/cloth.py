"""Telas, cueros y metales para la ropa: ocho láminas de 256 px que se repiten sin costura.
uso: python cloth.py <carpeta de texturas> [hoja de prueba.jpg]
Deja cloth.webp (R: claro/oscuro, G: rugosidad, B: hueco) y cloth_n.webp (relieve en R y G)."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
S = 256; O = sys.argv[1]; R = np.random.RandomState(11); yy, xx = np.mgrid[0:S, 0:S].astype(float); L = []; TAU = 2 * np.pi
blur = lambda a, s: gaussian_filter(a, s, mode='wrap')
def field(beta, lo=1, hi=1e9, ax=1, ay=1, seed=None):
    r = np.random.RandomState(seed) if seed is not None else R; f = np.fft.fft2(r.randn(S, S)); kx = np.fft.fftfreq(S) * S; k = np.hypot(kx[None] * ax, kx[:, None] * ay); m = np.where((k >= lo) & (k <= hi), np.maximum(k, 1e-6) ** -beta, 0); a = np.real(np.fft.ifft2(f * m)); return a / (a.std() + 1e-9)
def normal(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.stack([-gx / l, gy / l], -1) * 0.5 + 0.5
full = lambda a: np.broadcast_to(np.asarray(a, float), (S, S))
def put(alb, rough, h, k, ao=None): L.append((np.clip(full(alb), 0, 1), np.clip(full(rough), 0, 1), np.clip(ao if ao is not None else 0.5 + (h - blur(h, 6)) * 0.5, 0, 1), normal(h, k)))
warp = lambda a, dx, dy: map_coordinates(a, [(yy + dy) % S, (xx + dx) % S], order=1, mode='wrap')
def cells(n, seed, relax=2):
    r = np.random.RandomState(seed); P = r.rand(n, 2) * S; g = np.stack([xx.ravel() + .5, yy.ravel() + .5], 1); tile = lambda P: np.concatenate([P + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    for _ in range(relax): i = cKDTree(tile(P)).query(g)[1] % n; q = tile(P)[cKDTree(tile(P)).query(g)[1]]; d = g - q; P = np.stack([(P[k] + d[i == k].mean(0)) % S if (i == k).any() else P[k] for k in range(n)])
    d, i = cKDTree(tile(P)).query(g, k=2); return (d[:, 1] - d[:, 0]).reshape(S, S), (i[:, 0] % n).reshape(S, S), d[:, 0].reshape(S, S)

# 0 lino: hilos cruzados de grosor desigual
def weave(n, slub, wob, seed):
    a = field(1.2, 1, 14, seed=seed) * wob; b = field(1.2, 1, 14, seed=seed + 1) * wob; u = (xx + a) * n / S; v = (yy + b) * n / S; iu, iv = np.floor(u).astype(int) % n, np.floor(v).astype(int) % n; r = np.random.RandomState(seed + 2); tu, tv = r.randn(n) * slub, r.randn(n) * slub
    hu = np.abs(np.sin(np.pi * u)) ** .6 * (1 + tu[iu]); hv = np.abs(np.sin(np.pi * v)) ** .6 * (1 + tv[iv]); over = (iu + iv) % 2 == 0; top = np.where(over, hu, hv); low = np.where(over, hv, hu) * .55; wave = np.where(over, np.abs(np.sin(np.pi * v)), np.abs(np.sin(np.pi * u))) ** .5; h = np.maximum(top * wave, low * (1 - wave) + .1); return h, tu[iu] * over + tv[iv] * ~over
h, t = weave(48, .13, .9, 21); f = field(1.6, 1, 9); put(.47 + (h - .6) * .22 + t * .16 + f * .022 + field(0, 30, 120) * .012, .9 - h * .06, h, 1.5)
# 1 paño de lana: afieltrado, con pelusa
h = field(.7, 6, 90, 1, 1.5) * .22 + field(.7, 6, 90, 1.5, 1) * .2 + weave(30, .1, 1.6, 31)[0] * .35; put(.48 + h * .07 + field(1.5, 1, 7) * .03, .95 - h * .02, h, .85)
# 2 cuero: poro, arrugas finas cortas y roce en lo alto
e, c, d = cells(1500, 41); g = np.clip(e / 3.4, 0, 1) ** .6; wr = np.clip(np.abs(warp(field(1.1, 7, 26, 1.2, .55, seed=44), field(1.6, 2, 8, seed=45) * 3, 0)) * 2.4, 0, 1) ** .6; big = field(1.7, 1, 7, seed=46); h = blur(g, .8) * .34 + blur(wr, .6) * .30; put(.46 + (blur(g, .9) - .7) * .10 + (wr - .8) * .10 + np.clip(big, -1.8, 2.2) * .032 + np.clip(field(1.2, 4, 40, seed=47) - 1.7, 0, 2) * .07, .58 + (1 - g) * .10 - np.clip(big, 0, 2) * .06 + (1 - wr) * .08, h, 1.6)
# 3 metal: martillado suave y arañazos finos
e, c, d = cells(70, 51); ham = np.clip(1 - (d / 20) ** 2, 0, 1); sc = np.zeros((S, S)); r = np.random.RandomState(52)
for _ in range(110):
    x, y, a, l = r.rand() * S, r.rand() * S, r.randn() * .35 + (r.rand() < .25) * 1.5, r.randint(8, 46); s = np.arange(l); f = np.sin(np.pi * s / l) * (r.rand() * .7 + .1); sc[(y + np.sin(a) * s).astype(int) % S, (x + np.cos(a) * s).astype(int) % S] = f
sc = blur(sc, .55); put(.5 + field(1.4, 1, 20, seed=53) * .02 - sc * .03 + ham * .02, .36 + field(1.1, 2, 60, seed=54) * .045 + sc * .16 + np.clip(field(1.8, 1, 9, seed=55) - .6, 0, 2) * .10, -blur(ham, 2) * .5 - sc * .13 + field(1.4, 2, 30, seed=56) * .02, 1.2)
# 4 piel: mechones
fl = field(1.2, 2, 14, seed=61) * 7; st = warp(field(.35, 8, 128, 1.3, .12, seed=62), fl, 0); cl = field(1.3, 3, 14, 1, .45, seed=63); h = st * .24 + cl * .34; put(.42 + st * .085 + cl * .085, .96, h, 1.6)
# 5 cota de malla: anillas entrelazadas
n = 16; q = S / n; h = np.zeros((S, S)); H2 = np.zeros((S, S))
for row in (0, 1):
    X, Y = (xx + row * q / 2) % q - q / 2, (yy * 1.0 + row * q / 2) % q - q / 2; rr = np.hypot(X, Y * 1.12); ring = np.clip(1 - (np.abs(rr - q * .37) / (q * .15)) ** 2, 0, 1) ** .5; tilt = .5 + .5 * np.sin(np.arctan2(Y, X) + (0 if row else np.pi)); h = np.maximum(h, ring * (.55 + .45 * tilt))
put(.08 + h * .5, .62 - h * .22, h, 1.6, np.clip(h, 0, 1))
# 6 acolchado: canales cosidos
n = 6; u = (xx / S * n) % 1; ch = np.sin(np.pi * u) ** .55; pk = np.abs(np.sin(np.pi * yy / S * 11 + np.floor(xx / S * n) * 1.7)); seam = np.clip(1 - np.abs(((u + .5) % 1) - .5) * n * 3.4, 0, 1); lw = weave(56, .1, .6, 71)[0]; h = ch * 1.9 + pk * (1 - ch) * .7 + lw * .16; put(.46 + (ch - .7) * .14 + (lw - .6) * .1 - seam * .1 * (np.floor(yy / 5) % 2), .93, h, 1.35, np.clip(.25 + ch * .4, 0, 1))
# 7 pliegues: arrugas blandas de tela gruesa, más largas a lo alto, que se abren y se juntan
def ridge(lo, hi, ax, ay, seed, wob):
    q = warp(field(1.7, lo, hi, ax, ay, seed=seed), field(2, 1, 5, seed=seed + 1) * wob, field(2, 1, 5, seed=seed + 2) * wob); return 1 - np.sqrt(np.clip(q, -1.6, 1.6) ** 2 + .05) / 1.62
h = blur(ridge(2, 7, .75, 1.7, 82, 9) * 3.4 + ridge(3, 12, .8, 1.5, 86, 6) * 1.5, 2.2) + field(1.8, 1, 8, seed=88) * .3; m = (h - h.mean()) / h.std(); put(.5 + np.clip(m, -2, 2) * .055, .5, h, 2.3, np.clip(.5 + m * .17, 0, 1))
A = np.concatenate([np.stack([a, r, o], -1) for a, r, o, _ in L]); N = np.concatenate([np.concatenate([n, np.full((S, S, 1), .5)], -1) for *_, n in L])
Image.fromarray((A * 255).round().astype('uint8')).save(f'{O}/cloth.webp', quality=82, method=6); Image.fromarray((np.clip(N, 0, 1) * 255).round().astype('uint8')).save(f'{O}/cloth_n.webp', quality=84, method=6)
if len(sys.argv) > 2:
    w = Image.new('RGB', (S * 8, S * 2)); l = np.array([.45, .5, .74]); 
    for i, (a, r, o, n) in enumerate(L):
        nn = np.concatenate([n * 2 - 1, np.zeros((S, S, 1))], -1); nn[..., 2] = np.sqrt(np.clip(1 - (nn[..., :2] ** 2).sum(-1), 0, 1)); sh = np.clip((nn * l).sum(-1), 0, 1); w.paste(Image.fromarray((np.clip(a * 2 * .62 * (sh * 1.1 + .12), 0, 1) * 255).astype('uint8')), (i * S, 0)); w.paste(Image.fromarray((a * 255).astype('uint8')), (i * S, S))
    w.save(sys.argv[2], quality=88)
