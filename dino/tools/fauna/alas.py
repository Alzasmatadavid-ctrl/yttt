"""Alas para cuadrúpedos y humanoides: de plumas y de piel, con el pliegue calculado."""
from piezas import *
from f02_aves import ala_abierta, ala_plegada
def arco(a, b):
    """Giro más corto que lleva a hacia b."""
    a, b = np.asarray(a, float), np.asarray(b, float); a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + a @ b + 1e-9)
def euler(R): return [round(float(np.arctan2(-R[1, 2], R[2, 2])), 3), round(float(np.arcsin(np.clip(R[0, 2], -1, 1))), 3), round(float(np.arctan2(-R[0, 1], R[0, 0])), 3)]
def plegar(J, F, D=((.30, .42, -.86), (.12, .55, .82), (.05, -.30, -.95))):
    """Ángulos con los que el ala se recoge. D = hacia dónde quedan brazo, antebrazo y dedos."""
    J = [V(*p) for p in J]; g = [V(*f[-1]) - J[2] for f in F]; W = [arco(q, d) for q, d in zip((J[1] - J[0], J[2] - J[1], g[0]), D)]; L = [W[0], W[0].T @ W[1], W[1].T @ W[2]]; h = [np.arctan2(q[0], q[2]) for q in g]; return [euler(l) for l in L], [round(float((h[0] - q) * .94), 3) for q in h]
def alas_piel(A, J, F, root, col, col2, par='chest', D=None, hz=.9, amp=.55, up=.12, gl=.9, **k):
    """J = hombro, codo y muñeca; F = dedos del borde de ataque al cuerpo; root = costado de delante atrás."""
    n = [f'w{i + 1}' for i in range(len(F))]; A.pair('wa', par, J[0]); A.pair('wb', 'wa', J[1]); A.pair('wc', 'wb', J[2]); [A.pair(q, 'wc', J[2]) for q in n]; fold, ff = plegar(J, F, *([D] if D else [])); m = membrana(('wa', 'wb', 'wc', n), J, F, root, col, col2, **k); A.parts.append(lambda A, lo: m(A, lo)); A.rig['wing'] = dict(b=['wa', 'wb', 'wc'], fi=n, ff=ff, fold=fold, hz=hz, amp=amp, up=up, back=1., gl=gl); return A
def alas_pluma(A, at, b, span, chord, kind, C, body, W, U, par='chest', hz=1.5, amp=.62, up=.12, gl=1., fold=True):
    """at = origen; el hombro queda en at + (W·.62, U·.45, .30)·b. body = secciones del cuerpo (z, y, ancho, arriba, abajo) en metros."""
    R = np.eye(3, dtype=np.float32); bc = V(*at); w = lambda p: V(*p) * b + bc; S0 = (W * .62, U * .45, .30); q = {'ancha': (.30, .56, .70, -.06, .06, .04), 'puntiaguda': (.20, .42, .58, -.04, .09, .02), 'redonda': (.28, .54, .70, -.07, .04, .0), 'estrecha': (.36, .70, .82, -.05, .04, .0)}[kind]; sp = span * .5; J = [S0] + [(S0[0] + sp * q[i], S0[1] + (.03, .04, .03)[i], S0[2] + q[3 + i]) for i in range(3)]
    for n, p_, i in (('wa', par, 0), ('wb', 'wa', 1), ('wc', 'wb', 2)): A.pair(n, p_, w(J[i]))
    A.pair('wf', par, w((W * .55, U * .5, .30))); A.rig['wing'] = dict(b=['wa', 'wb', 'wc'], f='wf', hz=hz, amp=amp, up=up, back=1., gl=gl); prof = [((z - bc[2]) / b, (y - bc[1]) / b, ww / b, u / b, d / b) for z, y, ww, u, d in body]
    A.parts.append(lambda A, lo: ala_abierta(A, lo, w, R, b, J, sp + S0[0], chord, kind, C, {})); (A.parts.append(lambda A, lo: ala_plegada(A, lo, w, R, b, W, U, chord, kind, C, {}, prof)) if fold is True else None); return A

def pluma(p, w, nrm, m=5, tw=.3):
    """Pluma curva: p = 4 puntos del eje, con el borde redondeado."""
    c = curve([tuple(q) for q in p], m)[:, :3]; d = np.gradient(c, axis=0); n = unit(nrm); G = []
    for i in range(m): q = i / (m - 1); k = w * (.5 + .5 * min(1, q * 4)) * (1 if q < .72 else tw + (1 - tw) * (1 - ((q - .72) / .28) ** 2)); s = unit(np.cross(d[i], n)); G.append([c[i] - s * k, c[i] + n * k * .16, c[i] + s * k])
    return sheet(G)
def ala_recogida(A, S, zs, L, C, alto=1., n=(9, 9, 11, 12), bone='wf_l'):
    """Ala plegada sobre el costado, pluma a pluma: remeras largas, secundarias y dos filas de coberteras."""
    h = A.h; M = lambda z: media(S, z); zr = zs - L
    def side(z, y, e=0.): c, w, u, d = M(max(z, zr * .92 + .0)); t = np.clip((y - c) / (u * 1.55), -.6, 1.); return w * np.sqrt(max(.05, 1 - t * t)) * 1.03 + .012 * h + e
    pt = lambda z, f, e=0.: (lambda c, w, u, d: V(side(z, c + u * f, e), c + u * f, z))(*M(max(z, zr * .92)))
    W1 = pt(zs + .07 * h, 1.05 * alto, .02 * h); E1 = pt(zs - .30 * L, -.15, .015 * h); O = pt(zs, .1, .01 * h)
    cs = [rgb(C.get(k, C['c'])) for k in ('p', 's', 'c2', 'c')]
    def f(A, lo):
        r = np.random.default_rng(6); filas = [(0, .02, .42, L * 1.16, L * .92, (1.02, .30), .052), (1, .30, 1., L * .84, L * .62, (.78, -.30), .058), (2, .0, 1., L * .46, L * .36, (.70, -.34), .052), (3, .0, 1., L * .26, L * .20, (.82, -.24), .044)]
        for k, a, b, l0, l1, (f0, f1), wd in filas:
            m = max(4, n[k] // 3) if lo else n[k]
            for i in range(m):
                q = i / (m - 1); g = a + (b - a) * q; o = W1 * (1 - g) + E1 * g; l = l0 + (l1 - l0) * q; e = (.004 + .010 * k + .0012 * (m - i)) * h; z = o[2] - l; fl = f0 + (f1 - f0) * q; tp = pt(z, fl, e + (.0 if k else .004 * h)); m1, m2 = o * .66 + tp * .34, o * .33 + tp * .67
                for p_, fr in ((m1, .34), (m2, .67)): p_[0] = max(p_[0], side(p_[2], p_[1], e))
                o2 = o + V(e, 0, 0); nr = unit(V(1, .45, 0)); v, t, u, s = pluma([o2, m1, m2, tp], wd * h * (2. if lo else 1) * (1 - .2 * q * (k == 0)), nr, 3 if lo else 5 if k < 2 else 4); c = cs[k] * (.84 + .28 * r.random()); c = c[None] * (.66 + .42 * np.sin(np.pi * s))[:, None] * (1.08 - .30 * sm(.55, 1., u))[:, None]
                if C.get('cw') and k == 2: c = c * .5 + rgb(C['cw']) * .5 * (.7 + .4 * np.sin(np.pi * s))[:, None]
                if C.get('win') and k == 0: c = c * (1 - .5 * sm(.3, .0, u))[:, None] + rgb(C['win']) * (.5 * sm(.3, .0, u))[:, None]
                A.put(v, t, bone, c, 3, .8, mir=True, two=True)
        v, t, u, g = loft([O, W1 * .55 + O * .45 + V(.012, 0, .035) * h, W1 + V(.004, .01, .0) * h, W1 * .5 + E1 * .5 + V(.022, .0, .01) * h, E1 + V(.006, 0, 0) * h], np.array([.030, .044, .046, .040, .012]) * h, np.array([.020, .030, .030, .026, .010]) * h, None, 5 if lo else 8, ref=(1, 0, 0)); A.put(v, t, bone, cs[3] * .95, 3, .5, mir=True)
    A.parts.append(f); return A
def media(S, z): B = np.array(sorted(S['body'])); return [float(np.interp(z, B[:, 0], B[:, i])) for i in range(1, 5)]
