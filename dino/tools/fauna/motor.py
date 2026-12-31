"""Motor del bestiario: de medidas a criatura con esqueleto, pesos, color y dos niveles de detalle.
El cuerpo son volúmenes suaves fundidos; lo fino (plumas, aletas, patas de insecto, cuernos, dientes) son piezas aparte.
uso: python motor.py <carpeta> <especie…> · python motor.py <carpeta> familia:<n> · python motor.py <carpeta> todas"""
import sys, os, json, gzip, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.interpolate import PchipInterpolator
from sculpt import V, unit, smin, Cone, Blob, Tube, Seg, Field, axis

rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) ** 2.2
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise3(P, f, seed=0):
    p = P * f + seed * 7.13; i = np.floor(p).astype(np.int64); u = p - i; u = u * u * (3 - 2 * u); r = 0
    h = lambda a, b, c: (np.sin((i[:, 0] + a) * 127.1 + (i[:, 1] + b) * 311.7 + (i[:, 2] + c) * 74.7) * 43758.5453) % 1
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + h(a, b, c) * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
    return r
def norms(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def curve(ctrl, n):
    """Suaviza una lista de puntos (con radios u otros datos detrás) y la reparte en n pasos iguales."""
    c = np.array(ctrl, np.float64); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c[:, :3], axis=0), axis=1) + 1e-6)]; t = np.linspace(0, u[-1], n); return np.stack([PchipInterpolator(u, c[:, i])(t) for i in range(c.shape[1])], 1).astype(np.float32)

class Path(Tube):
    """Volumen ovalado por un camino (z, y, ancho, dorso, vientre) en el orden dado, no por z."""
    def __init__(s, pts, n=40, k=.05, bone=None, frame=None, scale=1.):
        c = curve([(0, p[1], p[0]) + tuple(p[2:]) for p in pts], n + 1); s.p = np.stack([c[:, 2], c[:, 1], c[:, 3], c[:, 4], c[:, 5]], 1).astype(np.float32) * scale; s.k, s.bone, s.f = k, bone, frame
segs = lambda ps: [q for p in ps for q in (p.parts() if isinstance(p, Tube) else [p])]
ev = lambda ps, P: np.min([q(P[:, 0], P[:, 1], P[:, 2]) for q in segs(ps)], 0) if ps else np.full(len(P), 9., np.float32)

# ---------- piezas finas ----------
def loft(P, W, U=None, D=None, n=10, sq=2., ref=(0, 1, 0)):
    """Tubo ovalado por un camino. Devuelve vértices, caras, avance de 0 a 1 y ángulo (0 = lado izquierdo, pi/2 = dorso)."""
    P = np.array(P, np.float32); m = len(P); W = np.broadcast_to(np.asarray(W, np.float32), m); U = W if U is None else np.broadcast_to(np.asarray(U, np.float32), m); D = U if D is None else np.broadcast_to(np.asarray(D, np.float32), m); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    if np.ptp(P[:, 0]) < 1e-6: S = np.repeat(V(1, 0, 0)[None], m, 0)
    else:
        a = np.cross(ref, T[0]); a = np.cross((0, 0, 1), T[0]) if np.linalg.norm(a) < .15 else a; S = [unit(a)]
        for i in range(1, m): S.append(unit(S[-1] - T[i] * float(S[-1] @ T[i])))
        S = np.array(S, np.float32)
    Up = np.cross(T, S); v, u, g = [], [], []
    for i in range(m):
        for j in range(n): q = 2 * np.pi * j / n; c, s = np.cos(q), np.sin(q); e = 2 / sq; c, s = np.sign(c) * abs(c) ** e, np.sign(s) * abs(s) ** e; v.append(P[i] + S[i] * W[i] * c + Up[i] * (U[i] if s > 0 else D[i]) * s); u.append(i / (m - 1)); g.append(q)
    v += [P[0] - T[0] * min(W[0], U[0]) * .35, P[-1] + T[-1] * min(W[-1], U[-1]) * .5]; u += [0, 1]; g += [0, 0]; a0, a1 = len(v) - 2, len(v) - 1; t = []
    for i in range(m - 1):
        for j in range(n): a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; t += [(a, b, c), (b, d, c)]
    for j in range(n): t += [(a0, (j + 1) % n, j), (a1, (m - 1) * n + j, (m - 1) * n + (j + 1) % n)]
    v, t = np.array(v, np.float32), np.array(t, np.int32); q = v - v.mean(0); vol = np.einsum('ij,ij->i', q[t[:, 0]], np.cross(q[t[:, 1]], q[t[:, 2]])).sum(); return v, (t if vol > 0 else t[:, ::-1]), np.array(u, np.float32), np.array(g, np.float32)
def tube(ctrl, n=10, m=8, sq=2., ref=(0, 1, 0)):
    """Como loft, desde pocos puntos (x, y, z, radio[, dorso, vientre])."""
    c = curve(ctrl, m); k = c.shape[1]; return loft(c[:, :3], c[:, 3], c[:, 4] if k > 4 else None, c[:, 5] if k > 5 else None, n, sq, ref)
def ball(c, r, n=9, m=6, ax=None):
    r = np.broadcast_to(np.asarray(r, np.float32), 3); v, t = [], []
    for i in range(m + 1):
        for j in range(n): a, b = np.pi * i / m, 2 * np.pi * j / n; v.append((np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)))
    for i in range(m):
        for j in range(n): a, b, c2, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; t += [(a, b, c2), (b, d, c2)] if 0 < i < m - 1 else [(a, d, c2)] if i == 0 else [(a, b, c2)]
    v = np.array(v, np.float32) * r; v = v if ax is None else v @ np.array(ax, np.float32); return v + V(*c), np.array(t, np.int32)
def sheet(G):
    """Lámina desde una rejilla de puntos (a, b, 3)."""
    G = np.array(G, np.float32); a, b = G.shape[:2]; t = []
    for i in range(a - 1):
        for j in range(b - 1): p = i * b + j; t += [(p, p + b, p + 1), (p + 1, p + b, p + b + 1)]
    return G.reshape(-1, 3), np.array(t, np.int32), np.repeat(np.linspace(0, 1, a), b), np.tile(np.linspace(0, 1, b), a)
def rail(pts, n):
    p = np.array(pts, np.float64); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) + 1e-9)]; f = PchipInterpolator if len(p) > 2 else (lambda a, b: (lambda q: np.stack([np.interp(q, a, b[:, i]) for i in range(b.shape[1])], 1))); return np.asarray(f(u, p)(np.linspace(0, u[-1], n)), np.float32)
def finmesh(base, tip, a=8, b=4, bow=(0, 0, 0)):
    """Aleta: superficie entre la línea de la base y la del borde. bow = curva hacia un lado."""
    A, B = rail(base, a), rail(tip, a); s = np.linspace(0, 1, b)[None, :, None]; return sheet(A[:, None] * (1 - s) + B[:, None] * s + np.array(bow, np.float32) * np.sin(np.pi * s * .5) ** 2)
def plume(a, b, w, nrm, m=4, curl=0., tipw=.35):
    """Pluma: lámina estrecha con punta redondeada."""
    a, b = V(*a), V(*b); d = b - a; L = np.linalg.norm(d); d = d / (L + 1e-9); n = unit(nrm); s = np.cross(d, n); G = []
    for i in range(m): q = i / (m - 1); k = w * (.45 + .55 * min(1, q * 4)) * (1 if q < .75 else tipw + (1 - tipw) * (1 - ((q - .75) / .25) ** 2)); c = a + d * L * q + n * curl * L * q * q; G.append([c - s * k, c + n * k * .18, c + s * k])
    return sheet(G)

class Cabeza:
    """Marco propio de la cabeza: z hacia el hocico, medidas en largos de cabeza."""
    def __init__(s, hd, at, bone, jaw, yaw=0., pitch=None):
        p, y = np.radians(hd['pitch'] if pitch is None else pitch), np.radians(yaw); R = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]]); Y = np.array([[np.cos(y), 0, -np.sin(y)], [0, 1, 0], [np.sin(y), 0, np.cos(y)]]); s.R = (R @ Y).astype(np.float32); s.o, s.s, s.hd, s.bone, s.jaw = V(*at), hd['l'], hd, bone, jaw; k = np.array(sorted(hd['skull']), float); s.sk = k
    def w(s, p): return V(*p) * s.s @ s.R + s.o
    def l(s, P): return ((P - s.o) @ s.R.T) / s.s
    def wide(s, z, i=2): return float(np.interp(z, s.sk[:, 0], s.sk[:, i]))
    def mouth(s, z): m = s.hd.get('mouth'); return float(np.interp(z, [m[0], m[1]], [m[2], m[3]])) if m else s.hd.get('lip', -.12)

class Animal:
    def __init__(s, name, h=1.):
        s.name, s.h = name, float(h); s.B, s.par, s.P = [], {}, {}; s.core, s.limbs, s.cuts, s.sp, s.heads, s.parts, s.earp = [], [], [], [], [], [], []
        s.rig = dict(plan='quad'); s.look = dict(s='short'); s.tris, s.lo, s.grid, s.shag, s.paint, s.seat, s.foot, s.raw, s.pads = 3000, .2, 1., None, None, None, None, False, {}
    def bone(s, n, par=None, p=(0, 0, 0)): s.B.append(n); s.par[n] = par; s.P[n] = V(*p); return n
    def pair(s, n, par, p):
        for q, k in (('_l', 1), ('_r', -1)): s.bone(n + q, par + q if par and par + q in s.par else par, (p[0] * k, p[1], p[2]))
    def limb(s, id, par, pts, r, k, sx=(.66, .84, .94), extra=(), tip=None, soft=.055, keys='abct', blend=(.2, .08, .04)):
        """Pata, brazo o aleta: huesos en cadena y volumen. pts = articulaciones; tip = punta."""
        q = [V(*p) for p in pts]; names = [id + keys[i] for i in range(len(q))]
        for i, n in enumerate(names): s.pair(n, names[i - 1] if i else par, q[i])
        end = q + [V(*tip)] if tip is not None else q; pr = [Cone(end[i], end[i + 1], r[i][0], r[i][1], blend[min(i, len(blend) - 1)] * k, names[i], sx[min(i, len(sx) - 1)]) for i in range(len(r))] + list(extra); L = dict(id=id, names=names, pts=end, prims=pr, soft=soft * k, k=k, r0=float(r[0][0])); s.limbs.append(L); return L
    def head(s, hd, at, bone='head', jaw='jaw', par='neck2', yaw=0., side=False, pitch=None):
        """Cráneo, orejas, boca y mandíbula. side = cabeza lateral que se repite al otro lado."""
        H = Cabeza(hd, at, bone, jaw, yaw, pitch); mk = s.pair if side else s.bone; mk(bone, par, H.o); mk(jaw, bone, H.w(hd.get('hinge', (0, -.08, .12)))); q = Tube(hd['skull'], 22, .05 * H.s, (H.o, H.R)); q.p = q.p * H.s; pr = [q]
        for c in hd.get('add', []): pr.append(Blob(H.w(c[0]), V(*c[1]) * H.s, H.R, (c[2] if len(c) > 2 else .1) * H.s) if len(c) < 4 else Cone(H.w(c[0]), H.w(c[1]), c[2] * H.s, c[3] * H.s, .06 * H.s, sx=c[4] if len(c) > 4 else 1.))
        H.ears = []
        for e in ([hd['ear']] if hd.get('ear') else []) + list(hd.get('ears', [])): a, d, l, w, th = e; d = unit(d); n = unit(np.cross(d, V(0, 0, 1) if e[0][0] else V(1, 0, 0))); f = np.cross(n, d); H.ears.append(Blob(H.w(np.array(a) + d * l * .5), V(w, l * .56, th) * H.s, np.stack([V(*n), d, V(*f)]) @ H.R, .03 * H.s))
        for c in hd.get('cut', []): s.cuts.append((Blob(H.w(c[0]), V(*c[1]) * H.s, H.R), .03 * H.s))
        if hd.get('mouth'): z0, z1, y0, y1, g = hd['mouth']; s.cuts.append((Path([(z0, y0, .9, g * .25, g * .25), ((z0 + z1) / 2, (y0 + y1) / 2 + hd.get('smile', 0), .9, g * .5, g * .5), (z1, y1, .9, g * .6, g * .6)], 10, 0, frame=(H.o, H.R), scale=H.s), .012 * H.s))
        H.pr = pr; s.heads.append(H); return H
    # ---- pesos ----
    def ready(s): s.BI = {n: i for i, n in enumerate(s.B)}; s.MX = np.array([s.BI[n[:-2] + ('_r' if n.endswith('_l') else '_l')] if n[-2:] in ('_l', '_r') else s.BI[n] for n in s.B])
    def spw(s, P, sp=None):
        """Reparto por posición a lo largo de la columna."""
        sp = sp or s.sp; o = np.zeros((len(P), len(s.B)), np.float32)
        if len(sp) == 1: o[:, s.BI[sp[0][0]]] = 1; return o
        g = np.array([V(*p) for _, p in sp]); c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=1))]; best = np.full(len(P), 1e9); u = np.zeros(len(P)); Q = P.copy(); Q[:, 0] = np.where(np.ptp(g[:, 0]) < 1e-6, g[0, 0], P[:, 0])
        for i in range(len(g) - 1): ba = g[i + 1] - g[i]; t = np.clip((Q - g[i]) @ ba / (ba @ ba + 1e-12), 0, 1); d = np.linalg.norm(Q - g[i] - ba * t[:, None], axis=1); m = d < best; best[m] = d[m]; u[m] = (c[i] + t * np.linalg.norm(ba))[m]
        i = np.clip(np.searchsorted(c, u) - 1, 0, len(c) - 2); t = (u - c[i]) / (c[i + 1] - c[i] + 1e-9); t = t * t * (3 - 2 * t); ids = np.array([s.BI[n] for n, _ in sp]); np.add.at(o, (np.arange(len(P)), ids[i]), 1 - t); np.add.at(o, (np.arange(len(P)), ids[i + 1]), t); s.u = u / c[-1]; return o
    def chain(s, P, L, side='_l'):
        names, pts, soft = L['names'], L['pts'], L['soft']; n = min(len(names), len(pts) - 1); D = np.full((len(P), n), 9., np.float32); U = np.zeros((len(P), n), np.float32); ln = []
        for i in range(n): ba = pts[i + 1] - pts[i]; l = np.linalg.norm(ba) + 1e-9; ln.append(l); u = (P - pts[i]) @ ba / l ** 2; D[:, i] = np.linalg.norm(P - pts[i] - ba * np.clip(u, 0, 1)[:, None], axis=1); U[:, i] = u * l
        w = np.exp(-((D - D.min(1, keepdims=True)) / soft) ** 2)
        for i in range(n - 1): near = np.exp(-(np.linalg.norm(P - pts[i + 1], axis=1) / (soft * 2.2)) ** 2); q = np.clip((U[:, i] - ln[i]) / (soft * 1.8) + .5, 0, 1); a, b = w[:, i].copy(), w[:, i + 1].copy(); tt = a + b; w[:, i] = a * (1 - near) + tt * (1 - q) * near; w[:, i + 1] = b * (1 - near) + tt * q * near
        o = np.zeros((len(P), len(s.B)), np.float32)
        for i in range(n): o[:, s.BI[names[i] + side]] += w[:, i]
        j = D.argmin(1); L['a'] = np.r_[0, np.cumsum(ln)][j] + np.clip(np.take_along_axis(U, j[:, None], 1)[:, 0], 0, np.array(ln)[j]); L['ln'] = ln; return o / np.maximum(o.sum(1, keepdims=True), 1e-9)
    def ownhead(s, H, P, dl=None):
        """1 donde manda la cabeza; 0 donde lo más cercano es una pata u otra extremidad (un pie bajo el hocico no es cabeza)."""
        if not s.limbs: return np.ones(len(P), np.float32)
        dl = np.min([ev(L['prims'], P) for L in s.limbs], 0) if dl is None else dl; return sm(-.05, .05, (dl - ev([q for q in H.pr] + list(H.ears), P)) / H.s)
    def root(s, L, P):
        """La masa que rodea la articulación se queda con el tronco: así el muslo no asoma por encima del lomo al correr."""
        a, b = L['pts'][0], L['pts'][1]; l = float(np.linalg.norm(b - a)) + 1e-9; q = min(max(L['r0'] / l, .04), .6); return sm(-.55 * q, .95 * q, (P - a) @ (b - a) / l ** 2)
    def weights(s, P):
        """Cada punto sigue a la extremidad que tiene más cerca, y dentro de ella reparte con el tronco."""
        dt = ev(s.core, P); tot = s.spw(P); s.leg = np.zeros(len(P), np.float32); dl = None
        if s.limbs:
            DL = np.array([ev(L['prims'], P) for L in s.limbs]); dl = DL.min(0); K = np.array([L['k'] for L in s.limbs])[:, None]; sh = np.exp(-((DL - dl) / (.05 * K)) ** 2); sh /= sh.sum(0, keepdims=True); out = np.zeros_like(tot)
            for L, d, h in zip(s.limbs, DL, sh): c = s.chain(P, L); g = sm(-.5, .5, (dt - d) / (.17 * L['k'])); g = np.maximum(g, sm(.55 * L['ln'][0], .95 * L['ln'][0], L['a']) * (d < .05 * L['k']) * (d < dt + .03 * L['k'])); s.leg += h * g; g = g * s.root(L, P); out += h[:, None] * (tot * (1 - g[:, None]) + c * g[:, None])
            tot = out
        for H in s.heads:
            z = H.l(P); hd = H.hd; inh = sm(-.12, .16, z[:, 2]) * (np.linalg.norm(P - H.w((0, 0, .4)), axis=1) < H.s * hd.get('reach', 1.3)) * s.ownhead(H, P, dl); g = inh[:, None]; hh = np.zeros_like(tot); sd = '_l' if H.bone + '_l' in s.BI else ''
            if hd.get('mouth'): m = hd['mouth']; y = np.interp(z[:, 2], [m[0], (m[0] + m[1]) / 2, m[1]], [m[2], (m[2] + m[3]) / 2 + hd.get('smile', 0), m[3]]); jw = sm(.012, -.012, z[:, 1] - y) * sm(m[0] - .1, m[0] + .1, z[:, 2])
            else: jw = sm(-.02, -.09, z[:, 1] - np.interp(z[:, 2], [.1, 1], [-.1, hd.get('lip', -.12)])) * sm(.1, .3, z[:, 2])
            hh[:, s.BI[H.bone + sd]] = 1 - jw; hh[:, s.BI[H.jaw + sd]] = jw; tot = tot * (1 - g) + hh * g
        return tot
    # ---- color ----
    def ctx(s, P, N):
        k = s.h; dt = ev(s.core, P); head = np.zeros(len(P), np.float32); lz = np.full((len(P), 3), 9., np.float32); ear = np.zeros(len(P), np.float32)
        for H in s.heads: z = H.l(P); i = sm(-.1, .12, z[:, 2]) * (np.linalg.norm(P - H.w((0, 0, .4)), axis=1) < H.s * H.hd.get('reach', 1.4)) * s.ownhead(H, P); b = i > head; lz[b] = z[b]; head = np.maximum(head, i); ear = np.maximum(ear, sm(.03, -.0, ev(H.ears, P) / H.s) * sm(.0, .06, ev(H.pr, P) / H.s)) if H.ears else ear
        leg = np.clip(s.leg * 1.15 - .1, 0, 1) * (1 - head) if len(s.limbs) else head * 0; up = N[:, 1]; s.spw(P); z = P[:, 2]; o = (1 - leg) * (1 - head); y0 = P[:, 1].min()
        return dict(P=P / k, N=N, lz=lz, head=head, ear=ear, leg=leg, up=up, u=s.u, all=np.ones(len(P)), belly=sm(-.2, -.75, up) * o, under=sm(.1, -.45, up) * o, back=sm(.35, .95, up) * o, side=sm(.75, .2, np.abs(up)) * o, feet=leg * sm(.3, .12, (P[:, 1] - y0) / k), low=leg * sm(.5, .2, (P[:, 1] - y0) / k), muzzle=head * sm(.55, .85, lz[:, 2]), chin=head * sm(.0, -.12, lz[:, 1]), crown=head * sm(.08, .2, lz[:, 1]), face=head * sm(.1, .4, lz[:, 2]), ridge=np.exp(-(P[:, 0] / k / .035) ** 2) * sm(.2, .7, up) * o, inner=leg * sm(.05, -.3, np.sign(P[:, 0]) * N[:, 0]), n1=noise3(P / k, 9, 1), n2=noise3(P / k, 26, 2), sm=sm, rgb=rgb, k=k)
    def shade(s, P, N, f):
        q = s.ctx(P, N); r = s.paint(q); c, m = r if isinstance(r, tuple) else (r, np.ones(len(P))); x = np.zeros(len(P), int); k = s.h; ao = np.zeros(len(P))
        if s.foot: y, col, kind = s.foot; g = sm(y * 1.25, y * .9, P[:, 1]) * q['leg']; c = c * (1 - g[:, None]) + rgb(col) * g[:, None]; x[g > .5] = kind; m = m * (1 - g)
        for H in s.heads:
            hd = H.hd; z = H.l(P); nz = hd.get('nose'); e = hd.get('eye'); az = np.c_[np.abs(z[:, 0]), z[:, 1:]] if s.P[H.bone if H.bone in s.P else H.bone + '_l'][0] == 0 else z
            if nz: g = np.exp(-(np.linalg.norm(z - V(*nz[0]), axis=1) / nz[1]) ** 4)[:, None]; c = c * (1 - g) + rgb(hd.get('nosec', '#15110f')) * g; m = m * (1 - g[:, 0])
            if hd.get('mouth'): a = hd['mouth']; y = np.interp(z[:, 2], [a[0], (a[0] + a[1]) / 2, a[1]], [a[2], (a[2] + a[3]) / 2 + hd.get('smile', 0), a[3]]); g = (sm(a[4] * 1.1 + .012, a[4] * .3, np.abs(z[:, 1] - y)) * sm(a[0] - .08, a[0] + .04, z[:, 2]) * (np.abs(z[:, 0]) < np.interp(z[:, 2], H.sk[:, 0], H.sk[:, 2]) * .9) * (np.linalg.norm(z, axis=1) < 1.6))[:, None]; c = c * (1 - g) + rgb(hd.get('gum', '#3a1512')) * g; m = m * (1 - g[:, 0])
            if e: g = np.exp(-(np.linalg.norm(az - V(*e[0]), axis=1) / (e[1] * 1.7)) ** 2) * hd.get('lid', .75); c = c * (1 - g)[:, None]; m = m * (1 - np.clip(g * 1.6, 0, 1))
        if s.look['s'] in ('fur', 'short') and not s.raw: g = c.mean(1, keepdims=True); c = np.clip(g + (c - g) * .84, 0, 1) * .93 + .01 * np.array([1.1, 1., .88], np.float32)
        if f is None: sh = .72 + .28 * sm(-1, .6, N[:, 1])
        else:
            for d in (.02, .05, .1): ao = ao + np.clip(f.at(np.c_[np.abs(P[:, 0]), P[:, 1:]] + N * d * k) / (d * k), 0, 1) / 3
            sh = .34 + .66 * ao
        if s.raw: c[:, 0] *= sh
        else: c = c * sh[:, None]
        return c, np.clip(m, 0, 1), x
    # ---- piezas ----
    def W(s, b, v):
        if isinstance(b, str):
            if b == 'spine': return s.spw(v)
            o = np.zeros((len(v), len(s.B)), np.float32); o[:, s.BI[b]] = 1; return o
        if callable(b): return b(v)
        if isinstance(b, (list, tuple)): # [(hueso, peso por vértice), …]
            o = np.zeros((len(v), len(s.B)), np.float32)
            for n, w in b: o[:, s.BI[n]] += w
            return o / np.maximum(o.sum(1, keepdims=True), 1e-9)
        return b
    def col(s, c, v):
        if isinstance(c, str): return np.repeat(rgb(c)[None], len(v), 0)
        if isinstance(c, tuple): t = np.clip(np.asarray(c[2], np.float32), 0, 1)[:, None]; return rgb(c[0]) * (1 - t) + rgb(c[1]) * t
        return np.asarray(c, np.float32)
    def put(s, v, t, bone, col, x=1, m=0., mir=False, two=False, ao=True):
        """Añade una pieza. x: 0 piel · 1 duro · 2 ojo · 3 lámina · 4 ala transparente · 5 luz · 6 metal o cristal · 7 mojado."""
        n = norms(v, t); w = s.W(bone, v); c = s.col(col, v); m = np.broadcast_to(np.asarray(m, np.float32), len(v)); c = c * (.78 + .22 * sm(-1, .5, n[:, 1]))[:, None] if ao and x not in (2, 5) else c
        for k in ((1, -1) if mir else (1,)):
            V2, N2, W2, T2 = (v, n, w, t) if k > 0 else (v * V(-1, 1, 1), n * V(-1, 1, 1), w[:, s.MX], t[:, ::-1])
            for d in ((1, -1) if two else (1,)): b = s.cnt; s.acc.append((V2, N2 * d, W2, c, np.full(len(v), x), m, (T2 if d > 0 else T2[:, ::-1]) + b)); s.cnt += len(v)
    def surf(s, O, d, far=1e9):
        """Punto de la malla ya reducida donde sale un rayo que parte de dentro: (distancia, normal)."""
        if getattr(s, 'mesh', None) is None: return None
        v, t = s.mesh; O = np.array(O, np.float64) + (1e-5, 0, 0); a = v[t[:, 0]].astype(np.float64); e1, e2 = v[t[:, 1]] - a, v[t[:, 2]] - a; p = np.cross(d, e2); det = (e1 * p).sum(1); ok = np.abs(det) > 1e-14; f = 1 / np.where(ok, det, 1); T = O - a; u = (T * p).sum(1) * f; q = np.cross(T, e1); w = (q @ np.asarray(d, np.float64)) * f; r = (e2 * q).sum(1) * f; ok &= (u >= -1e-6) & (w >= -1e-6) & (u + w <= 1 + 1e-6) & (r > 1e-6) & (r < far)
        if not ok.any(): return None
        i = np.where(ok)[0][np.argmax(r[ok])]; n = np.cross(e1[i], e2[i]); n /= np.linalg.norm(n) + 1e-12; return float(r[i]), (n if n @ d > 0 else -n).astype(np.float32)
    def eye(s, H, lo=False, dir=(1, .12, .4), r=None, col=None, at=None, bone=None, bulge=1.25):
        """Ojo apoyado en la superficie real de la cabeza, con párpados del color de la piel que lo rodea."""
        hd = H.hd; e = hd['eye']; p = V(*(at or e[0])) * V(1.04, 1.02, 1); q = (r or e[1]) * H.s * bulge; off = s.P[H.bone if H.bone in s.P else H.bone + '_l'][0] != 0; b = bone or (H.bone if H.bone in s.BI else H.bone + '_l'); cl = col or hd.get('eyec', '#2a1608')
        for k in ((1, -1) if off else (1,)):
            pk = p * V(k, 1, 1); O = H.w((0, float(np.interp(p[2], H.sk[:, 0], H.sk[:, 1])), p[2])); W = H.w(pk); L = float(np.linalg.norm(W - O)); d = (W - O) / (L + 1e-9)
            if hd.get('ojodir'): d = unit(V(hd['ojodir'][0] * k, *hd['ojodir'][1:])) @ H.R; O = W - d * .32 * H.s; L = .32 * H.s
            g = unit(V(dir[0] * k, dir[1], dir[2])) @ H.R; h = s.surf(O, d, L * 1.6 + q) if L > 1e-4 else None; n = d; saca = True
            if h: n = unit(d * .4 + h[1]); C = O + d * float(np.clip(L, h[0] - .40 * q, h[0] + .30 * q)); saca = L < h[0] + .12 * q; g = unit(g * .45 + n * .75) if not hd.get('mira') else g
            else: C = W
            v, t = ball(C, q, *((6, 4) if lo else hd.get('ojon', (10, 7)))); s.put(v, t, b, cl, 2, np.clip((v - C) @ g / q, 0, 1), mir=True)
            if hd.get('lids', s.rig['plan'] in ('quad', 'bird', 'biped', 'human')) and h and saca and not lo: # párpados
                up = V(0, 1, 0) @ H.R; ax = unit(n * .5 + g * .5); u = unit(up - ax * float(up @ ax)); w = unit(np.cross(u, ax)); w = w if w @ (V(0, 0, 1) @ H.R) > 0 else -w; oh, ou, od = hd.get('raja', (1.15, .66, .78)); G = []; sk = s.piel_en(C)
                for tt in (0, .45, 1.):
                    row = []
                    for i in range(13): ph = 2 * np.pi * i / 12; c_, s_ = np.cos(ph), np.sin(ph); th0 = 1 / np.sqrt((c_ / oh) ** 2 + (s_ / (ou if s_ > 0 else od)) ** 2); th = th0 + (1.85 - th0) * tt; row.append(C + (ax * np.cos(th) + (w * c_ + u * s_) * np.sin(th)) * q * (1.10 if tt < 1 else 1.02))
                    G.append(row)
                v, t, uu, _ = sheet(G); nn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); t = t if (nn * (v[t[:, 0]] - C)).sum() > 0 else t[:, ::-1]; rr = np.repeat(np.array([0, .45, 1.]), 13); c = rgb(hd.get('rimel', '#17110d')) * (1 - sm(.0, .45, rr))[:, None] + sk * sm(.0, .45, rr)[:, None]; s.put(v, t, b, c, 0 if s.look['s'] not in ('fur', 'short', 'horse') else 1, 0, mir=True, ao=False)
    def piel_en(s, C):
        v, c = s.acc[0][0], s.acc[0][3]; d = ((v - C) ** 2).sum(1); i = np.argsort(d)[:5]; return c[i].mean(0) * .9
    def hocico(s, H, lo):
        """Nariz húmeda y línea de la boca de los mamíferos, también apoyadas en la superficie."""
        hd = H.hd; nz = hd.get('nose')
        if hd.get('narinas'): # orificios nasales: (x, y, z, radio[, color])
            x, y, z, r = hd['narinas'][:4]; b = H.bone if H.bone in s.BI else H.bone + '_l'; dn = unit(V(*hd.get('narindir', (.55, .1, 1)))) @ H.R; O = H.w((x * .3, y, z - .35)); h = s.surf(O, dn, H.s)
            if h: n = h[1]; u = unit(np.cross(V(0, 1, 0) @ H.R, n)); w = np.cross(n, u); v, t = ball((0, 0, 0), np.array([1.25, .8, .5]) * r * H.s, 5 if lo else 8, 3 if lo else 5); s.put(v @ np.stack([u, w, n]).astype(np.float32) + (O + dn * h[0] - n * r * .22 * H.s), t, b, hd.get('narinac', '#0f0b0a'), 1, 0, mir=True, ao=False)
        if s.look['s'] not in ('fur', 'short', 'horse') or hd.get('mouth') or not nz: return
        b = H.bone if H.bone in s.BI else H.bone + '_l'; f = V(0, 0, 1) @ H.R; y, r = (nz[0][1] if abs(nz[0][1]) < .4 else hd.get('lip', -.1) * .5), nz[1]; O = H.w((0, y, .5)); h = s.surf(O, f, H.s * 1.2)
        if not h: return
        if hd.get('narinas') or nz[1] < .03 or abs(nz[0][1]) > .4: P = None
        else: P = O + f * (h[0] - r * .28 * H.s); v, t = (None, None) if P is None else ball((0, 0, 0), np.array(hd.get('narizr', (1.12, .74, .60))) * r * H.s * .92, 7 if lo else 11, 4 if lo else 7); 
        if P is not None: v = v @ H.R + P; s.put(v, t, b, hd.get('nosec', '#15110f'), 7, 0)
        if lo or hd.get('sinboca'): return
        lip = lambda z: float(np.interp(z, [.1, 1], [-.1, hd.get('lip', -.12)])); q = []; g0 = s.surf(H.w((0, lip(1.) * .9, .5)), f, H.s * 1.2)
        if not g0: return
        z1 = .5 + g0[0] / H.s; q.append(H.w((0, lip(1.) * .9, z1 - .004)))
        for z in np.linspace(z1 - .07, z1 - .52, 6):
            yc = float(np.interp(z, H.sk[:, 0], H.sk[:, 1])); O = H.w((0, yc * .5 + lip(z) * .5, z)); W = H.w((H.wide(z), lip(z), z)); d = unit(W - O); h = s.surf(O, d, H.s * .8)
            if h: q.append(O + d * (h[0] - .002 * H.s))
        rr = .0105 * H.s; v, t, u, _ = tube([tuple(p) + (rr * (1.25 if i < 3 else .8 if i < 6 else .3),) for i, p in enumerate(q)], 4, 9); s.put(v, t, b, '#1a1210', 1, 0, mir=True, ao=False); 
        if P is not None: v, t, u, _ = loft([P - f * 0, (P + q[0]) / 2 + f * .004 * H.s, q[0]], [rr, rr, rr], n=4); s.put(v, t, b, '#1a1210', 1, 0, ao=False)
    def horn(s, ctrl, bone, a='#8a7050', b='#d8c8a0', n=7, m=7, mir=True, x=1, sq=2., m_=0.): v, t, u, g = tube(ctrl, n, m, sq); s.put(v, t, bone, (a, b, u ** 1.4), x, m_, mir); return u
    def teeth(s, H, z0, z1, n, ln, up=True, col='#e6dcc0', r=.018, inset=.86, lean=0., jag=.35):
        """Hilera de dientes a lo largo de la boca."""
        jaw = H.bone if up else H.jaw; b = jaw if jaw in s.BI else jaw + '_l'; off = b.endswith('_l')
        for i in range(n):
            z = z0 + (z1 - z0) * i / max(1, n - 1); l = ln * (1 - jag + jag * abs(np.sin(i * 2.4 + 1))); y = H.mouth(z) + (.012 if up else -.012); x = H.wide(z) * inset
            for k in ((1, -1) if off else (1,)): p = [(x * k, y + (.03 if up else -.03), z), (x * k * .97, y + (-l * .5 if up else l * .5), z + lean * .5), (x * k * .93, y + (-l if up else l), z + lean)]; w = [H.w(q) for q in p]; v, t, u, g = loft(w, np.array([r, r * .75, r * .12]) * H.s, n=4); s.put(v, t, b, col, 1, 0, mir=not off, ao=False)

def build(A, out, quick=False):
    """Esculpe, reduce, pesa, pinta y guarda una criatura."""
    t0 = time.time(); A.ready(); k = A.h; f = None; lods = []
    if A.core or A.limbs:
        groups = [(A.core, .3)] + [(L['prims'], .34) for L in A.limbs] + [(H.pr, .2) for H in A.heads] + [(H.ears, .1) for H in A.heads]; al = segs([p for g, _ in groups for p in g]); lo = np.min([p.box()[0] for p in al], 0) - .06 * k; hi = np.max([p.box()[1] for p in al], 0) + .06 * k; st = .0135 * k * A.grid * (1.5 if quick else 1)
        zs = [(lo[2], hi[2], st * 1.1)]
        if len(A.heads) == 1 and A.heads[0].R[2, 2] > .5: zh = A.heads[0].o[2] - .1 * A.heads[0].s; zs = [(lo[2], zh, st * 1.15), (zh, hi[2], st * .72)] if lo[2] + st * 4 < zh < hi[2] - st * 4 else zs
        f = Field(axis([(-.04 * k, max(hi[0], .05 * k), st)]), axis([(lo[1], hi[1], st)]), axis(zs))
        for g, pad in groups: f.add(*g, pad=pad * k)
        for c, r in A.cuts: f.cut(*segs([c]), k=r, pad=.1 * k)
        if A.shag: a, fr, y0, y1 = A.shag[:4]; X, Y, Z = np.meshgrid(*f.ax, indexing='ij'); m = np.abs(f.D) < .1 * k; g = sm(y0, y1, Y[m] / k); Q = np.stack([X[m] / k, Y[m] / k * (A.shag[4] if len(A.shag) > 4 else .35), Z[m] / k], 1); f.D[m] -= ((noise3(Q, fr * .8, 3) - .35) * a * .5 * k * g).astype(np.float32)
        lods = half(f.mesh(), [A.tris // 2, max(60, int(A.tris * A.lo) // 2)], k)
    LO = HI = None; H = dict(v=2, name=A.name, bones=A.B, parent=[A.BI[A.par[n]] if A.par[n] else -1 for n in A.B], rest=[[round(float(x), 5) for x in A.P[n]] for n in A.B], h=k, rig=A.rig, look=A.look, mesh={}); blob, off = [], 0
    if getattr(A, 'toes', None): H['toes'] = [[round(float(x), 5) for x in t] for t in A.toes]
    if A.seat is not None: H['seat'] = [round(float(x), 4) for x in A.seat]
    if A.heads: h0 = A.heads[0]; H['eye'] = [round(float(x), 4) for x in h0.w(h0.hd['eye'][0])] if h0.hd.get('eye') else [0, 0, 0]; H['hs'] = h0.s
    def pack(a):
        nonlocal off; b = a.tobytes(); pad = (-len(b)) % 4; blob.append(b + b'\0' * pad); o = off; off += len(b) + pad; return [o, int(a.size)]
    info = {}
    for li, key in enumerate(('hi', 'lo')):
        A.acc, A.cnt = [], 0; low = key == 'lo'
        if lods:
            v, t = lods[li]; N = norms(v, t); m = v[:, 0] == 0; N[m, 0] = 0; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); w = A.weights(v); w[m] = (w[m] + w[m][:, A.MX]) / 2; c, a, x = A.shade(v, N, f); nv = len(v); o = ~m; mp = np.where(m, np.arange(nv), 0); mp[o] = nv + np.arange(o.sum()); X = V(-1, 1, 1)
            A.acc.append((np.r_[v, (v * X)[o]], np.r_[N, (N * X)[o]], np.r_[w, w[:, A.MX][o]], np.r_[c, c[o]], np.r_[x, x[o]], np.r_[a, a[o]], np.r_[t, mp[t][:, ::-1]])); A.cnt = len(A.acc[0][0])
        A.mesh = lods[li] if lods else None
        for fn in A.parts: fn(A, low)
        for H_ in A.heads: A.hocico(H_, low)
        VV, NN, WW, CC, XX, MM, TT = (np.concatenate([a[i] for a in A.acc]) for i in range(7)); MM = MM.astype(np.float32)
        if key == 'hi': LO, HI = VV.min(0) - 1e-3 * k, VV.max(0) + 1e-3 * k
        i4 = np.argsort(-WW, 1)[:, :4]; x4 = np.take_along_axis(WW, i4, 1); x4 /= np.maximum(x4.sum(1, keepdims=True), 1e-9); q = np.round(x4 * 255).astype(int); q[:, 0] += 255 - q.sum(1); CM = np.c_[np.clip(CC, 0, 1) ** (1 / 2.2), np.clip(MM, 0, 1)]; assert len(VV) < 65535, 'demasiados vértices'
        H['mesh'][key] = dict(p=pack(np.clip(np.round((VV - LO) / (HI - LO) * 65535), 0, 65535).astype(np.uint16).ravel()), n=pack(np.round(np.clip(NN, -1, 1) * 127).astype(np.int8).ravel()), c=pack(np.round(CM * 255).astype(np.uint8).ravel()), x=pack(XX.astype(np.uint8)), i=pack(i4.astype(np.uint8).ravel()), w=pack(q.astype(np.uint8).ravel()), t=pack(TT.astype(np.uint16).ravel())); fn_ = np.cross(VV[TT[:, 1]] - VV[TT[:, 0]], VV[TT[:, 2]] - VV[TT[:, 0]]); info[key] = (len(TT), len(VV), int(((fn_ * NN[TT[:, 0]]).sum(1) < 0).sum()))
    H['lo'], H['hi'] = [float(x) for x in LO], [float(x) for x in HI]; j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * ((-len(j) - 4) % 4); fn = f'{out}/{A.name}.bin'; open(fn, 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + b''.join(blob), 9)); D = HI - LO
    print(f'{A.name:26s} {time.time() - t0:4.1f}s tri {info["hi"][0]:5d}/{info["lo"][0]:4d} huesos {len(A.B):2d} inv {info["hi"][2]:3d} {D[0]:.2f}x{D[1]:.2f}x{D[2]:.2f} m {os.path.getsize(fn) // 1024} KB', flush=True)

def half(mesh, ns, k):
    """Media malla (se repite en espejo), pieza mayor y dos reducciones."""
    import bpy, bmesh
    v, t = mesh; bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.update(calc_edges=True); me.validate(); ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); seen, comps = set(), []
    for s in bm.verts:
        if s in seen: continue
        stk, comp = [s], []; seen.add(s)
        while stk:
            q = stk.pop(); comp.append(q)
            for ed in q.link_edges:
                o = ed.other_vert(q)
                if o not in seen: seen.add(o); stk.append(o)
        comps.append(comp)
    big = max(len(c) for c in comps); drop = [q for c in comps if len(c) < big * .02 for q in c]; bmesh.ops.delete(bm, geom=drop, context='VERTS'); bm.to_mesh(me); bm.free(); r = []
    for n in ns:
        o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / max(1, len(o.data.polygons))); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); d = o.data; d.calc_loop_triangles(); w = np.empty(len(d.vertices) * 3, np.float32); d.vertices.foreach_get('co', w); w = w.reshape(-1, 3); w[np.abs(w[:, 0]) < .004 * k, 0] = 0; u = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('vertices', u); r.append((w, u.reshape(-1, 3)[:, ::-1]))
    return r

if __name__ == '__main__':
    import catalogo; out = sys.argv[1]; os.makedirs(out, exist_ok=True); q = '--rapido' in sys.argv; ids = [a for a in sys.argv[2:] if not a.startswith('--')]; T = catalogo.TODO; L = []
    for a in ids: L += list(T) if a == 'todas' else [n for n in T if T[n][0] == a[8:]] if a.startswith('familia:') else [a]
    for n in L:
        try: build(T[n][1](n), out, q)
        except Exception as e: import traceback; print('FALLO', n, type(e).__name__, e, traceback.format_exc().splitlines()[-3].strip()[:160], flush=True)
