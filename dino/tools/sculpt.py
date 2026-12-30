"""Herramientas de escultura: volúmenes suaves (SDF) en una malla de puntos no uniforme."""
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, np.float32)

def unit(v):
    v = np.asarray(v, np.float32); return v / max(1e-9, np.linalg.norm(v))

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25

class Cone:
    """Cápsula de radio variable entre dos puntos, con sección ovalada opcional (sx achata en x)."""
    def __init__(s, a, b, r0, r1, k=.12, bone=None, sx=1.):
        s.a, s.b, s.r0, s.r1, s.k, s.bone, s.sx = V(*a), V(*b), r0, r1, k, bone, sx
    def box(s):
        r = max(s.r0, s.r1); return np.minimum(s.a, s.b) - r, np.maximum(s.a, s.b) + r
    def __call__(s, X, Y, Z):
        ba = s.b - s.a; l2 = float(ba @ ba) + 1e-9
        px, py, pz = X - s.a[0], Y - s.a[1], Z - s.a[2]
        t = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / l2, 0, 1)
        dx, dy, dz = (px - ba[0] * t) / s.sx, py - ba[1] * t, pz - ba[2] * t
        return (np.sqrt(dx * dx + dy * dy + dz * dz) - (s.r0 + (s.r1 - s.r0) * t)) * min(1., s.sx)

class Blob:
    """Elipsoide orientado. `ax` = ejes (filas) en el mundo."""
    def __init__(s, c, r, ax=None, k=.12, bone=None):
        s.c, s.r, s.k, s.bone = V(*c), V(*r), k, bone
        s.ax = np.eye(3, dtype=np.float32) if ax is None else np.array(ax, np.float32)
    def box(s):
        e = np.sqrt(((s.ax * s.r[:, None]) ** 2).sum(0)); return s.c - e, s.c + e
    def __call__(s, X, Y, Z):
        p = [X - s.c[0], Y - s.c[1], Z - s.c[2]]; k0 = 0; k1 = 0
        for i in range(3):
            q = (p[0] * s.ax[i, 0] + p[1] * s.ax[i, 1] + p[2] * s.ax[i, 2]) / s.r[i]
            k0 = k0 + q * q; k1 = k1 + (q / s.r[i]) ** 2
        k0 = np.sqrt(k0); return k0 * (k0 - 1) / np.maximum(np.sqrt(k1), 1e-6)

class Tube:
    """Tronco ovalado: lista de (z, y, ancho, alto arriba, alto abajo) en el plano del lomo."""
    def __init__(s, pts, n=60, k=.05, frame=None, bone=None):
        from scipy.interpolate import PchipInterpolator
        p = np.array(sorted(pts), np.float64); u = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
        t = np.linspace(0, u[-1], n + 1); s.p = np.stack([PchipInterpolator(u, p[:, i])(t) for i in range(5)], 1).astype(np.float32)
        s.k, s.bone, s.f = k, bone, frame
    def local(s, X, Y, Z):
        if s.f is None: return X, Y, Z
        o, R = s.f; x, y, z = X - o[0], Y - o[1], Z - o[2]
        return tuple(R[i, 0] * x + R[i, 1] * y + R[i, 2] * z for i in range(3))
    def parts(s): return [Seg(s, i) for i in range(len(s.p) - 1)]

class Seg:
    def __init__(s, t, i): s.t, s.i, s.k, s.bone = t, i, t.k, t.bone
    def box(s):
        a, b = s.t.p[s.i], s.t.p[s.i + 1]; r = max(a[2:].max(), b[2:].max())
        c = np.array([[0, a[1], a[0]], [0, b[1], b[0]]], np.float32)
        if s.t.f is not None: o, R = s.t.f; c = c @ R + o
        return c.min(0) - r, c.max(0) + r
    def __call__(s, X, Y, Z):
        X, Y, Z = s.t.local(X, Y, Z); a, b = s.t.p[s.i], s.t.p[s.i + 1]
        dz, dy = b[0] - a[0], b[1] - a[1]; l = np.hypot(dz, dy); dz, dy = dz / l, dy / l
        qz, qy = Z - a[0], Y - a[1]; u = qz * dz + qy * dy; t = np.clip(u / l, 0, 1); n = qy * dz - qz * dy
        rx = a[2] + (b[2] - a[2]) * t; rn = np.where(n > 0, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t)
        gx, gn = X / rx, n / rn; rho = np.sqrt(gx * gx + gn * gn)
        d = np.where(rho < 1e-3, -np.minimum(rx, rn), rho * (rho - 1) / np.maximum(np.sqrt((gx / rx) ** 2 + (gn / rn) ** 2), 1e-4))
        e = u - t * l; return np.where(d > 0, np.sqrt(d * d + e * e), np.maximum(d, np.abs(e) - 1e-3) if False else d + np.abs(e))

def axis(parts):
    """Coordenadas no uniformes: [(desde, hasta, paso), …]."""
    out = []
    for a, b, h in parts: out.append(np.arange(a, b - h * .5, h))
    out.append([parts[-1][1]]); return np.concatenate(out).astype(np.float32)

class Field:
    def __init__(s, xs, ys, zs): s.ax = [xs, ys, zs]; s.D = np.full((len(xs), len(ys), len(zs)), 4., np.float32)
    def sub(s, lo, hi, m):
        r = []
        for a, l, h in zip(s.ax, lo, hi):
            i, j = np.searchsorted(a, l - m), np.searchsorted(a, h + m); r.append(slice(max(0, i - 1), min(len(a), j + 1)))
        return tuple(r)
    def grid(s, r): return (s.ax[0][r[0]][:, None, None], s.ax[1][r[1]][None, :, None], s.ax[2][r[2]][None, None, :])
    def add(s, *ps, pad=.55):
        for p in ps:
            for q in (p.parts() if isinstance(p, Tube) else [p]):
                r = s.sub(*q.box(), pad)
                if min(x.stop - x.start for x in r) < 1: continue
                s.D[r] = smin(s.D[r], q(*s.grid(r)).astype(np.float32), q.k)
        return s
    def cut(s, *ps, k=.03, pad=.3):
        for p in ps:
            r = s.sub(*p.box(), pad); s.D[r] = -smin(-s.D[r], p(*s.grid(r)).astype(np.float32), k)
        return s
    def mesh(s):
        v, f, _, _ = marching_cubes(s.D, 0.); return np.stack([np.interp(v[:, i], np.arange(len(s.ax[i])), s.ax[i]) for i in range(3)], 1).astype(np.float32), f[:, ::-1].astype(np.int32)
    def at(s, P):
        c = [np.interp(P[:, i], s.ax[i], np.arange(len(s.ax[i]))) for i in range(3)]
        return map_coordinates(s.D, c, order=1, mode='nearest')
    def grad(s, P, e=.02):
        g = np.stack([s.at(P + V(*(e if i == j else 0 for j in range(3)))) - s.at(P - V(*(e if i == j else 0 for j in range(3)))) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
