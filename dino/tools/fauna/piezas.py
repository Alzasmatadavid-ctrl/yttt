"""Piezas que comparten varias familias: siembra sobre la piel, púas, placas, alas de membrana, plumas y tentáculos."""
from planes import *

def siembra(A, n, cond=None, seed=1, prims=None, lift=0.):
    """n puntos repartidos sobre la piel (solo lado izquierdo, x >= 0) con su normal. cond(P, N) elige la zona."""
    ps = segs(prims or A.core); r = np.random.default_rng(seed); lo = np.min([p.box()[0] for p in ps], 0); hi = np.max([p.box()[1] for p in ps], 0); lo[0] = 0; m = n * 14; P = (lo + (hi - lo) * r.random((m, 3))).astype(np.float32); e = .004 * A.h
    def grad(P): return np.stack([ev(ps, P + d) - ev(ps, P - d) for d in np.eye(3, dtype=np.float32) * e], 1) / (2 * e)
    for _ in range(4): d = ev(ps, P); g = grad(P); P = P - g * (d / np.maximum((g * g).sum(1), .2))[:, None]
    N = grad(P); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; ok = (np.abs(ev(ps, P)) < .02 * A.h) & (P[:, 0] > 0); P, N = P[ok], N[ok]
    if cond: k = cond(P, N); P, N = P[k], N[k]
    out = []; near = .72 * np.sqrt(max(1e-9, len(P) and np.ptp(P[:, 1]) * np.ptp(P[:, 2])) / max(1, n)); d2 = near
    for _ in range(6): # separa los puntos entre sí
        out = []
        for i in range(len(P)):
            if len(out) >= n: break
            if all(((P[i] - P[j]) ** 2).sum() > d2 * d2 for j in out): out.append(i)
        if len(out) >= n * .9: break
        d2 *= .8
    P, N = P[out], N[out]; return P + N * lift, N
def pesos(A, P):
    """Pesos de la piel en puntos sueltos."""
    return A.weights(P.astype(np.float32))
def puas(n, ln, r, a, b, cond=None, lean=(0, .2, -.7), seed=2, x=1, sides=3, jag=.35, prims=None, bone=None):
    """Púas o pinchos sembrados sobre la piel."""
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed, prims); W = pesos(A, P) if bone is None else None; L = V(*lean); vs, ts, us, ws, c = [], [], [], [], 0
        for i in range(len(P)): d = unit(N[i] + L); l = ln * (1 - jag * ((i * 0.618) % 1)) * (1.5 if lo else 1); v, t, u, g = loft([P[i] - N[i] * r, P[i] + d * l * .55, P[i] + d * l], np.array([1, .72, .08]) * r * (1.6 if lo else 1), n=sides); vs.append(v); ts.append(t + c); us.append(u); c += len(v); ws.append(np.repeat(W[i][None], len(v), 0) if W is not None else None)
        if vs: v = np.concatenate(vs); A.put(v, np.concatenate(ts), np.concatenate(ws) if W is not None else bone, (a, b, np.concatenate(us)), x, 0, mir=True)
    return f
def placas(n, w, l, a, b, cond=None, lean=.35, seed=3, x=1, two=False, th=.12, jag=.2, point=.4, prims=None):
    """Escamas grandes o placas solapadas hacia la cola."""
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed, prims); W = pesos(A, P); vs, ts, us, ws, c = [], [], [], [], 0; k = 1.6 if lo else 1
        for i in range(len(P)):
            z = V(0, -.15, -1); z = unit(z - N[i] * float(z @ N[i]) + N[i] * lean); s = unit(np.cross(N[i], z)); q = k * (1 - jag * ((i * .618) % 1)); W2, L2 = w * q, l * q; G = [P[i] - s * W2 * .7 - z * L2 * .25, P[i] + s * W2 * .7 - z * L2 * .25, P[i] - s * W2 + z * L2 * .35, P[i] + s * W2 + z * L2 * .35, P[i] + z * L2 + N[i] * L2 * .05, P[i] + N[i] * W2 * th * 2.4 + z * L2 * .25]
            vs.append(np.array(G, np.float32)); ts.append(np.array([(0, 1, 5), (1, 3, 5), (3, 4, 5), (4, 2, 5), (2, 0, 5)]) + c); us.append(np.array([0, 0, .5, .5, 1, .3])); ws.append(np.repeat(W[i][None], 6, 0)); c += 6
        if not vs: return
        v, t = np.concatenate(vs), np.concatenate(ts); n_ = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); fl = (n_ * np.repeat(N, 5, 0)).sum(1) < 0; t[fl] = t[fl][:, ::-1]; A.put(v, t, np.concatenate(ws), (a, b, np.concatenate(us)), x, 0, mir=True, two=two)
    return f
def espinazo(pts, a, b, w=.02, x=1, lean=-.35, bone='spine'):
    """Fila de placas o púas por el lomo: (z, y base, alto[, largo])."""
    def f(A, lo, H=None):
        for i, p in enumerate(pts):
            if lo and i % 2: continue
            z, y, h = p[:3]; l = p[3] if len(p) > 3 else h * .7; v, t, u, g = loft([(0, y - h * .2, z), (0, y + h * .45, z + lean * h * .4), (0, y + h, z + lean * h)], [w, w * .7, w * .1], [l * .5, l * .36, l * .05], n=6); A.put(v, t, bone, (a, b, u), x, 0)
    return f
def membrana(names, J, F, root, col, col2, thick=.02, ends=None, claw=None, sag=.12, x=3, m=.8, arm='#3a2a22', armr=(.06, .04, .03, .008), two=True, edge=.10):
    """Ala de piel: huesos del brazo J=[hombro, codo, muñeca], dedos F=[[muñeca, medio, punta], …] del borde de ataque al cuerpo, root = puntos del costado de delante atrás.
    names = (brazo, antebrazo, mano, [dedos])."""
    wa, wb, wc, fi = names
    def f(A, lo, H=None):
        n = 4 if lo else 8; b = 3 if lo else 6; s = '_l'
        for i, (q, r) in enumerate((((J[0], J[1]), (armr[0], armr[1])), ((J[1], J[2]), (armr[1], armr[2])))): v, t, u, g = loft([V(*q[0]), (V(*q[0]) + V(*q[1])) / 2, V(*q[1])], [r[0], (r[0] + r[1]) / 2 * 1.1, r[1]], n=5 if lo else 8); A.put(v, t, (wa if i == 0 else wb) + s, arm, 0, .3, mir=True)
        rails = []
        for i, d in enumerate(F):
            c = curve([tuple(p) for p in d], n); rails.append(c); r = np.linspace(armr[2], armr[3], n); v, t, u, g = loft(c, r, n=4 if lo else 6); A.put(v, t, (fi[i] if i < len(fi) else wc) + s, (arm, col2, u * .6), 0, .2, mir=True)
        side = rail(root, n); arml = rail([J[0], J[1], J[2]], n)
        def panel(P0, P1, b0, b1, sg, scal):
            q = np.linspace(0, 1, b); G = P0[:, None] * (1 - q[None, :, None]) + P1[:, None] * q[None, :, None]; w = np.sin(np.pi * q)[None, :, None]; L = np.linalg.norm(P1 - P0, axis=1)[:, None, None]; tt = np.linspace(0, 1, n)[:, None, None]; mid = (P0[-1] + P1[-1]) / 2; back = (P0[0] + P1[0]) / 2 - mid; G = G + V(0, 1, 0) * w * L * sg * (.3 + .7 * tt) + unit(back) * w * L * scal * tt ** 3; v, t, u, k = sheet(G); wt = np.zeros((len(v), len(A.B)), np.float32)
            for nm, c in ((b0, 1 - k), (b1, k)):
                if callable(nm): wt += nm(v) * c[:, None]
                else: wt[:, A.BI[nm + s]] += c
            cr = .5 + .5 * noise3(v / A.h, 14, 4); A.put(v, t, wt, (col, col2, np.clip(u * .65 + (np.sin(np.pi * k) - .5) * .25 + (cr - .5) * .35, 0, 1)), x, m, mir=True, two=two)
        for i in range(len(F) - 1): panel(rails[i], rails[i + 1], fi[i] if i < len(fi) else wc, fi[i + 1] if i + 1 < len(fi) else wc, sag, edge)
        aw = lambda v: arm_w(A, v, J, (wa, wb)); last = rails[-1]; lastn = fi[len(F) - 1] if len(F) - 1 < len(fi) else wc; body = lambda v: A.spw(v)
        P0 = last; q = np.linspace(0, 1, n); P1 = np.stack([rail([J[2], J[1], J[0]], n)[i] * (1 - q[i]) * 0 for i in range(n)]) # panel del antebrazo al costado, en abanico desde el codo
        tr = rail([last[-1], (V(*last[-1]) + V(*root[-1])) / 2 + unit((V(*J[1]) - (V(*last[-1]) + V(*root[-1])) / 2)) * np.linalg.norm(V(*last[-1]) - V(*root[-1])) * edge * 1.5, V(*root[-1])], n); top = rail([J[2], J[1], J[0]], n); nn = b + 1; qq = np.linspace(0, 1, nn); G = top[:, None] * (1 - qq[None, :, None]) + tr[:, None] * qq[None, :, None]; G[0] = rail(last, nn); G[-1] = rail([J[0]] + list(root), nn); G = G + V(0, 1, 0) * (np.sin(np.pi * qq)[None, :, None] * np.sin(np.pi * np.linspace(0, 1, n))[:, None, None] * sag * np.linalg.norm(V(*J[2]) - V(*J[0])) * .5); v, t, u, k = sheet(G); wl = np.zeros((len(v), len(A.B)), np.float32); wl[:, A.BI[lastn + s]] = 1; a_ = aw(v); bd = body(v); wt = a_ * ((1 - sm(.55, 1, u)) * (1 - k * .5) * sm(0, .3, u + (1 - k) * .5))[:, None]; wt += wl * ((1 - sm(.0, .45, u)) * (.25 + .75 * k))[:, None] + bd * (sm(.45, 1., u) * (.3 + .7 * k) + 1e-3)[:, None]; wt /= wt.sum(1, keepdims=True); cr = .5 + .5 * noise3(v / A.h, 14, 4); A.put(v, t, wt, (col, col2, np.clip(k * .7 + (cr - .5) * .35, 0, 1)), x, m, mir=True, two=two)
        if claw: c = V(*J[2]); v, t, u, g = loft([c, c + V(*claw) * .6, c + V(*claw) + V(0, -.3, .2) * np.linalg.norm(claw)], [armr[2] * .8, armr[2] * .55, .002], n=5); A.put(v, t, wb + s, '#1a1410', 1, 0, mir=True)
    return f
def arm_w(A, v, J, names):
    a, b, c = (V(*p) for p in J); u = np.clip(((v - a) @ (c - a)) / ((c - a) @ (c - a)), 0, 1); m = float(np.linalg.norm(b - a) / (np.linalg.norm(b - a) + np.linalg.norm(c - b))); q = sm(m - .12, m + .12, u); w = np.zeros((len(v), len(A.B)), np.float32); w[:, A.BI[names[0] + '_l']] = 1 - q; w[:, A.BI[names[1] + '_l']] = q; return w
def tubo(ctrl, bone, a, b=None, n=8, m=8, x=0, mk=0., mir=None, sq=2., ln=None):
    """Tubo suelto pegado a un hueso (o a varios repartidos por su largo)."""
    def f(A, lo, H=None):
        v, t, u, g = tube(ctrl, max(4, n * 2 // 3) if lo else n, max(3, m // 2) if lo else m, sq); w = bone
        if isinstance(bone, list) and isinstance(bone[0], str): w = cadena(A, u, bone)
        A.put(v, t, w, (a, b or a, u), x, mk, mir=ctrl[0][0] != 0 if mir is None else mir)
    return f
def cadena(A, u, bones, stops=None):
    """Pesos repartidos a lo largo de una cadena de huesos según el avance u."""
    n = len(bones); s = np.linspace(0, 1, n + 1)[:-1] + .5 / n if stops is None else np.array(stops); w = np.zeros((len(u), len(A.B)), np.float32); i = np.clip(np.searchsorted(s, u) - 1, 0, max(0, n - 2)); t = sm(0, 1, (u - s[i]) / (s[min(1, n - 1)] - s[0] + 1e-9)) if n > 1 else u * 0
    np.add.at(w, (np.arange(len(u)), np.array([A.BI[b] for b in bones])[i]), 1 - t)
    if n > 1: np.add.at(w, (np.arange(len(u)), np.array([A.BI[b] for b in bones])[i + 1]), t)
    return w
def bola(c, r, bone, col, x=0, mk=0., mir=None, ax=None, n=9, m=6):
    def f(A, lo, H=None): v, t = ball(c, r, 6 if lo else n, 4 if lo else m, ax); A.put(v, t, bone, col, x, mk, mir=c[0] != 0 if mir is None else mir)
    return f
def aleta(base, tip, bone, a, b=None, na=8, nb=4, bow=(0, 0, 0), x=3, mk=0., mir=False, band=0, two=True, rays=0.):
    """Aleta o cresta plana entre dos bordes."""
    def f(A, lo, H=None):
        v, t, u, s = finmesh(base, tip, max(3, na // 2) if lo else na, max(2, nb // 2) if lo else nb, bow); w = bone(A, v, u, s) if callable(bone) else bone; c = np.clip(s, 0, 1) + (rays * np.sin(u * na * 3.1416 * 1.5) if rays else 0); A.put(v, t, w, (a, b or a, c), x, mk, mir=mir, two=two)
    return f
