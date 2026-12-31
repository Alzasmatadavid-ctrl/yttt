"""Los otros 23 linajes del dossier. Cada uno parte de los mismos músculos pero con su propio plan corporal, cráneo, alas y remates.
Medidas en metros; x = izquierda, y = arriba, z = hacia delante."""
import numpy as np
from sculpt import Cone, Blob, V, unit
from lineages import derive, head, H, fan, headfan, fur, noise, sm, leg_muscles, hind_muscles, cantilero

TAU = 6.28318
# ---------------------------------------------------------------- remodelado
def ease(pts): a = np.array(sorted(pts), float); return lambda t: float(np.interp(t, a[:, 0], a[:, 1]))
def morph(L, w=((0, 1),), u=((0, 1),), d=((0, 1),), y=((0, 0),), jw=None, jy=None, eye=(1, 0, 0)):
    """Otro cráneo: ancho (w), alto por encima (u) y por debajo (d) y caída (y) según el avance, de 0 (nuca) a 1 (hocico). jw y jy = mandíbula."""
    h = L['head']; n = h['len']; fw, fu, fd, fy = ease(w), ease(u), ease(d), ease(y); jw_, jy_ = ease(jw or w), ease(jy or y); sk = np.array(sorted((q[0], q[1]) for q in h['skull'])); y0 = lambda z: float(np.interp(z, sk[:, 0], sk[:, 1]))
    def P(p, j=False): x, y_, z = [float(q) for q in p]; t = z / n; c = y0(z); g = (jw_ if j else fw)(t); k = 1. if j else fu(t) if y_ > c else fd(t); return (x * g, (y_ if j else c + (y_ - c) * k) + (jy_ if j else fy)(t), z), (g + (1. if j else (fu(t) + fd(t)) / 2)) / 2
    h['skull'] = [(z, y_ + fy(z / n), rx * fw(z / n), a * fu(z / n), b * fd(z / n)) for z, y_, rx, a, b in h['skull']]; h['jaw'] = [(z, y_ + jy_(z / n), rx * jw_(z / n), a, b) for z, y_, rx, a, b in h['jaw']]
    for k, j in (('add', 0), ('cut', 0), ('jadd', 1), ('jcut', 1)):
        for q in h[k]:
            if isinstance(q, Cone): (a, ka), (b, kb) = P(q.a, j), P(q.b, j); q.a, q.b, q.r0, q.r1 = V(*a), V(*b), q.r0 * ka, q.r1 * kb
            else: c, kc = P(q.c, j); q.c, q.r = V(*c), q.r * kc
    for k, j in (('teeth', 0), ('jteeth', 1)): h[k] = [(P(a, j)[0], P(b, j)[0], *r) for a, b, *r in h[k]]
    h['tongue'] = [(P(a, 1)[0], P(b, 1)[0], *r) for a, b, *r in h['tongue']]; e = P(h['eye'][0])[0]; h['eye'] = ((e[0], e[1] + eye[1], e[2] + eye[2]), h['eye'][1] * eye[0], h['eye'][2]); h['horns'] = [{**q, 'p': P(q['p'], q.get('bone') == 'jaw')[0]} for q in h['horns']]; return L
def stance(L, dy=0., out=0., hind=None):
    """Baja o sube el cuerpo sobre patas más cortas o largas; out = patas abiertas hacia los lados."""
    g = L['g']; up = lambda p, k=1.: (p[0], p[1] + dy * k, p[2]); zt = [p[2] for p in g['tail']]; n = len(zt); kt = lambda z: 1. if z > zt[0] else float(np.interp(-z, [-q for q in zt], [1 - .62 * (i / (n - 1)) ** .7 if dy < 0 else 1 - .1 * i for i in range(n)]))
    for k in ('hips', 'spine1', 'chest', 'head'): g[k] = up(g[k])
    g['neck'], g['tail'] = [up(p) for p in g['neck']], [up(p, kt(p[2])) for p in g['tail']]; L['body'] = [(z, y + dy * kt(z), a, b, c) for z, y, a, b, c in L['body']]
    for m in L['muscles']:
        if isinstance(m, Cone): m.a = m.a + V(0, dy * kt(m.a[2]), 0); m.b = m.b + V(0, dy * kt(m.b[2]), 0)
        else: m.c = m.c + V(0, dy, 0)
    L['folds'] = [(up(c, min(1, c[1] / 2.6)), *r) for c, *r in L['folds']]; L['seat'] = up(L['seat']); w = g['wing']
    if w: movewing(L, V(0, dy, 0), base=True)
    for n_, ks, mus in (('front', 'SEWK', leg_muscles), ('hind', 'HNAB', hind_muscles)):
        F = g[n_]
        if not F: continue
        o = (hind if n_ == 'hind' and hind is not None else out); S = F[ks[0]]; k = max(.2, (S[1] + dy * (1.12 if dy > 0 else 1)) / S[1]); r = F['r'][0][0] / (.45 if n_ == 'front' else .58)
        for i, q in enumerate(ks): p = F[q]; F[q] = (p[0] + o * (0, 1, .82, .86)[i], p[1] * k if p[1] > .5 else p[1], S[2] + (p[2] - S[2]) * (.35 + .65 * k))
        F['m'] = mus(F, r)
    return L
def movewing(L, d, base=False, mv=None):
    """Traslada el ala entera (y su raíz)."""
    w = L['g']['wing']; q = (lambda p: tuple(V(*p) + d)) if mv is None else mv
    for k in 'SEW': w[k] = q(w[k])
    w['F'] = [(q(a), q(b)) for a, b in w['F']]; w['root'] = [q(p) for p in w['root']] if base or mv is None else w['root']
    for m in w['m']:
        if isinstance(m, Cone): m.a, m.b = V(*q(m.a)), V(*q(m.b))
        else: m.c = V(*q(m.c))
    return L
def wingplan(L, tips, scallop=None, root=None, mid=None):
    """Contorno propio del ala: por dedo, cuánto se alarga (x) y hacia atrás (z) respecto a la muñeca."""
    w = L['g']['wing']; W = V(*w['W']); o = []
    for i, k in enumerate(tips):
        m, t = w['F'][min(i, len(w['F']) - 1)]; k = tuple(k) + (0.,) * (3 - len(k)); f = lambda p, a=1.: tuple(W + (V(*p) - W) * V(k[0], 1, k[1]) + V(0, k[2] * a, 0)); o.append((f(m, .5), f(t)))
    w['F'] = o; w['scallop'] = scallop or [w['scallop'][min(i, 2)] for i in range(len(o) - 1)] + [w['scallop'][-1]]
    if root: w['root'] = [w['root'][0], (w['root'][1][0], w['root'][1][1], root)]
    return L
def wyvern(L, fwd=.45, low=.34, armr=1.25, legr=1.12, foot=1.1, stance_=.95):
    """Dos patas: las alas son las patas delanteras y pisan con la muñeca."""
    g = L['g']; g['front'] = None; movewing(L, V(.02, -low, fwd)); w = g['wing']; w['root'][1] = (w['root'][1][0], w['root'][1][1] + low * .6, w['root'][1][2] - fwd); w['r'] = [(a * armr, b * armr) for a, b in w['r']]
    for m in w['m']:
        if isinstance(m, Cone): m.r0, m.r1 = m.r0 * armr, m.r1 * armr
        else: m.r = m.r * armr
    S = V(*w['S']); w['m'] += [Blob(S + V(.08, -.12, .05), (.42 * armr, .56 * armr, .56 * armr), k=.2, bone='wing'), Cone(S + V(-.35, -.62, .35), S + (V(*w['E']) - S) * .42 + V(0, -.14, .04), .40 * armr, .17 * armr, .16, 'wing')]
    t = w['thumb']; r = t['r'] * 1.05; w['thumb'] = dict(d=(.22, .1, 1.), l=.62, r=r, claw=(.62, 1.05)); w['thumbs'] = [dict(d=(-.42, .06, .9), l=.52, r=r * .85, claw=(.5, 1.)), dict(d=(.8, .02, .72), l=.5, r=r * .85, claw=(.5, 1.))]
    B = g['hind']; B['r'] = [(a * legr, b * legr) for a, b in B['r']]; B['m'] = hind_muscles(B, B['r'][0][0] / .58); B['tl'] *= foot; B['tr'] *= foot; L['folds'] = [f for f in L['folds'] if not (f[0][2] > .5 and f[0][1] < 2.2)]; L.setdefault('info', {}).update(wrist=.26, stance=stance_); return L
def wings3(L): w = L['g']['wing']; w['F'] = [w['F'][0], w['F'][1], w['F'][3]]; w['scallop'] = [w['scallop'][0], w['scallop'][1], w['scallop'][3]]; return L
def ends(L): z = [p[0] for p in L['body']]; return min(z), max(z)
def ridge(L, z0, z1, n, h, w=.1, l=.24, lean=.7, kind='plate', prof=None, jag=0.):
    """Cresta central. h = alto (o función del avance 0-1)."""
    o = []
    for i, z in enumerate(np.linspace(z1, z0, n)): q = i / max(1, n - 1); k = (prof(q) if prof else 1 - .5 * q) * (1 - jag * (i % 2)); o.append((float(z), h * k, w * (.5 + .5 * k), l * (.5 + .5 * k), lean, kind))
    return o
# ---------------------------------------------------------------- piezas sueltas
def skin_at(c, z, a, inset=.05):
    """Punto de la piel saliendo del eje del cuerpo con ángulo a (0 = arriba, π/2 = costado)."""
    f, bz = c['f'], c['bz']; x0 = float(c['cx'](z)); cy = float(np.interp(z, bz[:, 0], bz[:, 1])); d = np.array([np.sin(a), np.cos(a), 0], np.float32); p = np.array([x0, cy, z], np.float32); t = .02
    for _ in range(46):
        e = float(f.at((p + d * t)[None])[0])
        if e > -.004: break
        t += max(.01, -e * .8)
    return p + d * (t - inset), d
def put(c, g, part, w=None, mid=False):
    P = np.asarray(g[0], np.float32); w = np.repeat(c['weights'](P[:1], np.zeros(1)), len(P), 0) if w is None else c['one'](len(P), w) if isinstance(w, str) else np.repeat(w[None], len(P), 0) if w.ndim == 1 else w; (c['mid'] if mid else c['hard']).add(P, g[1], g[2], g[3], w, part); c['L']['plumas'] = bool(c['L'].get('plumas') or FLAT[0])
def lids(c):
    """Párpados: dos cáscaras de piel sobre el globo del ojo, con el corte almendrado y el ceño inclinado hacia el morro."""
    e = c['L']['head']['eye']; A = np.linspace(-1.75, 1.75, 11 if not c['lv'] else 7); m = len(A); rows = [(0, .985), (0, 1.10), (.3, 1.14), (.65, 1.10), (1, .92)]
    for sx in (1, -1) if c['TW'] else (1,):
        EC, r, ed = V(*e[0]) * V(sx, 1, 1), e[1] * 1.06, unit(V(*e[2]) * V(sx, 1, 1)); ex = unit(np.cross(V(0, 1, 0), ed)); ey = np.cross(ed, ex); nz = -1. if (ex @ V(0, 0, 1)) < 0 else 1.
        for up in (1, -1):
            P, N, U, I = [], [], [], []
            for j, (t, k) in enumerate(rows):
                for a in A: q = max(0., np.cos(a * .86)); e0 = (.50 * q ** .7 - .16 * np.sin(a) * nz) if up > 0 else (-.62 * q ** .7); el = e0 + (up * 1.5 - e0) * t; d = (ed * np.cos(a) + ex * np.sin(a)) * np.cos(el) + ey * np.sin(el); P.append(c['hw'](EC + d * r * k)); N.append(unit(d - (ey * up * .6 if j == 0 else 0)) @ c['HR']); U.append((.5, .1 if j == 0 else .3 + .6 * t))
            for j in range(len(rows) - 1):
                for i in range(m - 1): x = j * m + i; I += [(x, x + 1, x + m), (x + 1, x + m + 1, x + m)]
            P, N = np.array(P, np.float32), np.array(N, np.float32); k = I[2 * (m - 1) + m]; f = np.cross(P[k[1]] - P[k[0]], P[k[2]] - P[k[0]]); I = I if f @ N[k[0]] > 0 else [t[::-1] for t in I]; put(c, (P, N, np.array(U, np.float32), np.array(I)), 14, 'head' + c['TW'])
lids.lods = 1
def prism(p, d, r, l, sides=6, tip=.3, base=.8, tw=0.):
    """Cristal: prisma de caras planas acabado en punta."""
    p, d = V(*p), unit(d); a = unit(np.cross(d, V(0, 0, 1) if abs(d[2]) < .9 else V(1, 0, 0))); b = np.cross(d, a); ring = lambda t, k: [p + d * l * t + (a * np.cos(TAU * i / sides + tw) + b * np.sin(TAU * i / sides + tw)) * r * k for i in range(sides)]; A, B, T = ring(0, base), ring(1 - tip, 1.), p + d * l + (a * .2 + b * .1) * r; P, N, U, I = [], [], [], []
    for i in range(sides):
        j = (i + 1) % sides
        for q, us in (((A[i], A[j], B[j], B[i]), (0, 0, 1 - tip, 1 - tip)), ((B[i], B[j], T), (1 - tip, 1 - tip, 1.))):
            n = unit(np.cross(q[1] - q[0], q[2] - q[0])); m = sum(q) / len(q) - (p + d * float((sum(q) / len(q) - p) @ d)); k = len(P); s_ = n @ m < 0; n = -n if s_ else n; P += list(q); N += [n] * len(q); U += [(i / sides, u) for u in us]; T_ = [(k, k + 1, k + 2)] + ([(k, k + 2, k + 3)] if len(q) > 3 else []); I += [t[::-1] for t in T_] if s_ else T_
    return np.array(P), np.array(N), np.array(U), np.array(I)
def cluster(c, p, d, n, l, r, spread=.6, seed=1, part=10, w=None, mid=False, sides=6):
    """Racimo de cristales con uno mayor en el centro."""
    R = np.random.default_rng(seed); w = c['spine_w'](V(*p)[None])[0] if w is None else w; n = max(1, n // (1 + 2 * c['lv'])); d = unit(d); a = unit(np.cross(d, V(.3, .1, 1))); b = np.cross(d, a)
    for i in range(n):
        an, k = i * 2.4 + R.random(), 0 if i == 0 else (.45 + .55 * R.random()); q = (a * np.cos(an) + b * np.sin(an)) * k; s = 1 if i == 0 else .38 + .42 * R.random(); put(c, prism(V(*p) + q * r * 1.7, d + q * spread, r * (.55 + .45 * s), l * s, 5 if c['lv'] else sides, .26 + .12 * R.random(), .8, R.random() * 6), part, w, mid)
def ball(p, r, n=10, m=7): u, v = np.meshgrid(np.linspace(0, TAU, n + 1), np.linspace(0, 3.14159, m)); s = np.stack([np.sin(v) * np.cos(u), np.cos(v), np.sin(v) * np.sin(u)], 2).reshape(-1, 3); return V(*p) + s * np.asarray(r, np.float32), s, np.stack([u.ravel() / TAU, 1 - v.ravel() / 3.14159], 1), np.array([(i * (n + 1) + k, i * (n + 1) + k + 1, i * (n + 1) + k + n + 1) for i in range(m - 1) for k in range(n)] + [(i * (n + 1) + k + 1, i * (n + 1) + k + n + 2, i * (n + 1) + k + n + 1) for i in range(m - 1) for k in range(n)])
FLAT = [False]  # ¿hay láminas finas? Entonces se ven por las dos caras
def blade(p, d, nr, l, w, rows=5, curl=0., tw=.25, up=.10, fat=.5):
    """Lámina con nervio central: pluma u hoja. nr = hacia dónde mira la cara."""
    p, d, nr = V(*p), unit(d), unit(nr); s = unit(np.cross(d, nr)); n = np.cross(s, d); P, N, U, I = [], [], [], []
    for i in range(rows):
        t = i / (rows - 1); k = w * (fat + (1 - fat) * min(1, t * 3.2)) * (1 if t < .66 else tw + (1 - tw) * np.sqrt(max(0, 1 - ((t - .66) / .34) ** 2))); q = p + d * l * t - n * curl * l * t * t
        for x, h in ((-1, 0), (0, up), (1, 0)): P.append(q + s * k * x + n * k * h * 2); N.append(unit(n + s * x * .35)); U.append((.5 + x * .5, t))
    for i in range(rows - 1):
        for x in (0, 1): a = i * 3 + x; I += [(a, a + 1, a + 3), (a + 1, a + 4, a + 3)]
    return np.array(P), np.array(N), np.array(U), np.array(I)
def twig(c, p, d, l, r, depth, R, w, part=11, bend=.35, fork=2, up=(0, .5, 0), mid=False, tipball=None):
    """Rama: asta, coral o raíz."""
    d = unit(d); b = V(*(R.normal(size=3) * bend * .5)) + V(*up) * bend; g = c['horn'](p, d, r, l, tuple(b), 4, 5); P = g[0]; u = g[2].copy(); u[:, 1] = u[:, 1] / (depth + 1) + (1 - 1 / (depth + 1)) * 0; put(c, (P, g[1], g[2], g[3]), part, w, mid)
    if tipball: put(c, ball(V(*p) + d * l + b * l, tipball, 6, 5), part + 1 if part == 11 else 12, w, mid)
    if depth <= 0: return
    for i in range(fork): t = .42 + .4 * (i + R.random() * .5) / fork; q = V(*p) + d * l * t + b * l * t * t; s = unit(d + V(*(R.normal(size=3) * .75)) + V(*up) * .25); twig(c, q, s, l * (.52 + .2 * R.random()), r * (1 - t) ** .8 * .92, depth - 1, R, w, part, bend, fork, up, mid, tipball)
def antlers(p, d, l, r, depth=2, seed=3, part=11, fork=2, up=(0, .6, -.1), bend=.4):
    def run(c): R = np.random.default_rng(seed); w = c['one'](1, 'head' + c['TW'])[0]; twig(c, c['hw'](p), V(*d) @ c['HR'], l * c['HS'], r * c['HS'], max(0, depth - c['lv']), R, w, part, bend, fork, up)
    run.lods = 2; return run
def lay(z0, z1, n, ln, wd, a=(0., 1.9), seed=4, part=13, lift=.25, back=1., rows=4, curl=.12, jag=.4, lods=1):
    """Plumas u hojas tumbadas sobre el cuerpo, de atrás hacia delante para que solapen."""
    def run(c):
        R = np.random.default_rng(seed); m = n // (1 + 3 * c['lv']); k = 1 + .8 * c['lv']
        for i in range(m): z = z0 + (z1 - z0) * (i + R.random()) / m; an = a[0] + (a[1] - a[0]) * ((i * .618) % 1); p, d = skin_at(c, z, an, .03); s = 1 - jag * R.random(); put(c, blade(p, d * lift + V(0, -.05, -back), d, ln * s, wd * s * k, 3 if c['lv'] else rows, curl), part)
    run.lods = lods; return run
def fringe(z0, z1, n, ln, r=.04, a=(.0, .25), seed=5, part=8, droop=.3, up=.8, jag=.4):
    """Crin: mechones finos en fila."""
    def run(c):
        R = np.random.default_rng(seed)
        for i in range(n // (1 + 2 * c['lv'])): z = z0 + (z1 - z0) * (i + R.random()) / (n // (1 + 2 * c['lv'])); an = a[0] + (a[1] - a[0]) * R.random(); p, d = skin_at(c, z, an); l = ln * (1 - jag * R.random()); g = c['horn'](p, d * up + V(R.normal() * .14, 0, -.8), r * (1 + .8 * c['lv']), l, (0, -droop * l * .6, -.2 * l), 4, 3, .45); put(c, g, part)
    run.lods = 1; return run
def spots(zs, a, r, part=12, inset=.0, lods=1):
    """Luces u ocelos en fila por el costado."""
    def run(c):
        for i, z in enumerate(zs): p, d = skin_at(c, z, a if np.isscalar(a) else a[i % len(a)], inset); put(c, ball(p, (r * .55, r, r * 1.25), 7, 5), part)
    run.lods = lods; return run
def plumed(n=(11, 13, 6), wide=1., over=1.06, under=True, swap=False):
    """Ala de plumas: remeras en los dedos, secundarias en el antebrazo, terciarias en el brazo y tres filas de coberteras."""
    def run(c):
        W, FC, cv, wm, lv = c['W'], c['FC'], c['curve'], c['wmix'], c['lv']; S, E, Q = V(*W['S']), V(*W['E']), V(*W['W']); T = [V(*t) for _, t in W['F']]; M = [V(*m) for m, _ in W['F']]; NF = len(T); r1 = V(*W['root'][1]); UPV = V(0, 1, 0); hd = c['hard']; red = 1 + lv * 1.6; R = np.random.default_rng(12)
        def feather(b, t, w0, wfun, row, dy): # row 0 = remera; 1-3 = coberteras
            b, t = V(*b), V(*t); L_ = float(np.linalg.norm(t - b)); g = blade(b + V(0, dy, 0), t - b, UPV, L_, w0, 5 if row == 0 and not lv else 3, .03 if row else .05, .3, .10); P = g[0]; hd.add(P, g[1], g[2], g[3], wfun(g[2][:, 1]), (15 if row == 0 else 16) if swap else 9 if row == 0 else 13)
        items = [] # (base, punta, pesos)
        k1 = max(4, int(n[0] / red)); k2 = max(4, int(n[1] / red)); k3 = max(2, int(n[2] / red))
        for i in range(k1): # primarias
            q = i / (k1 - 1); f = q * (NF - 1); j = min(int(f), NF - 2); e = f - j; tip = T[j] * (1 - e) + T[j + 1] * e; tip = Q + (tip - Q) * over * (1 - .06 * (i % 2) * 0); b = Q + (M[0] - Q) * (.86 * (1 - q) ** 1.2)
            u_ = FC[j][2] * (1 - e) + FC[j + 1][2] * e; items.append((b, tip, lambda t, j=j, e=e, u_=u_: (lambda h: wm(len(t), [(f'f{j + 1}a', (1 - e) * (1 - h)), (f'f{j + 1}b', (1 - e) * h), (f'f{j + 2}a', e * (1 - h)), (f'f{j + 2}b', e * h)]))(sm(u_ - .1, u_ + .2, t)), 'p', q))
        tb = r1 + V(.35, .02, -.2)
        for i in range(k2): # secundarias
            q = (i + .5) / k2; b = Q * (1 - q) + E * q; tip = T[-1] * (1 - q) + (tb * .62 + T[-1] * .38) * q; tip = b + (tip - b) * (over * (1 - .10 * np.sin(np.pi * q))); items.append((b, tip, lambda t, q=q: wm(len(t), [('wfore', np.full(len(t), .8 - .1 * q)), (f'f{NF}a', (1 - q) * .2 * np.ones(len(t))), ('wing', np.full(len(t), .3 * q))]), 's', q))
        for i in range(k3): # terciarias
            q = (i + .5) / k3; b = E * (1 - q) + (S * .9 + E * .1) * q; tip = (tb * .62 + T[-1] * .38) * (1 - q) + (r1 * .8 + S * .2 + V(.2, 0, -.2)) * q; items.append((b, tip, lambda t, q=q: (lambda w: w / w.sum(1, keepdims=True))(wm(len(t), [('wing', np.full(len(t), .75 - .3 * q))]) + c['one'](len(t), 'chest') * (.1 + .3 * q)), 't', q))
        for row, (fr, dy, wk) in enumerate(((1., 0., 1.), (.50, .055, 1.05), (.30, .10, 1.0), (.16, .14, .9)) if lv < 2 else ((1., 0., 1.4), (.5, .06, 1.4))):
            for i, (b, t, w, kd, q) in enumerate(items):
                nb = items[i + 1] if i + 1 < len(items) else items[i - 1]; gap = float(np.linalg.norm((V(*b) + V(*t)) / 2 - (V(*nb[0]) + V(*nb[1])) / 2)); wd = np.clip(gap * .82, .16, 1.1) * wide * wk; j = .96 + .08 * R.random(); feather(V(*b) + V(0, 0, .06 * row), V(*b) + (V(*t) - V(*b)) * fr * j, wd, w, row, dy + .006 * (i % 3)); 
                if under and row == 0 and not lv: feather(b, V(*b) + (V(*t) - V(*b)) * .42 * j, wd, w, 1, -.05)
    run.lods = 2; return run
def tucked(at, end, n=(10, 9, 9, 9), wd=(.30, .30, .26, .22), ln=(1., .52, .32, .18), h=1.15):
    """Ala recogida: filas de plumas sobre el costado, de la muñeca (at) a la cadera (end). Se ve solo con el ala plegada."""
    def run(c):
        lv = c['lv']; A, B = V(*at), V(*end)
        for row in range(4 if lv < 2 else 2):
            m = max(4, int(n[row] / (1 + .7 * lv)))
            for i in range(m):
                q = i / (m - 1); b = A + V(-.10 * q, -h * q, -.12 - .55 * q + .10 * row); t = b + (B + V(-.18 * q, -h * .95 * q, 1.7 * q) - b) * ln[row]; e = .030 * (3 - abs(1.5 - row)) + .012 * row + .004 * (m - i); b, t = b + V(e, 0, 0), t + V(e, 0, 0); g = blade(b, t - b, V(1, .35, 0), float(np.linalg.norm(t - b)), wd[row] * (1 + .5 * lv), 5 if row < 2 and not lv else 4, .03, .3, .1); put(c, g, 17 if row == 0 else 18, c['spine_w'](g[0]))
        if lv < 2: put(c, ball(A + V(-.06, -.32, -.12), (.17, .5, .30), 9, 7), 18)
    run.lods = 2; return run
def tailplumes(n, ln, wd, spread=.35, part=9, up=.05, seed=6, curl=.05, z=None, rows=7):
    """Plumas largas al final de la cola."""
    def run(c):
        e = c['bz'][0]; J = c['J']; k = [q for q in J if q.startswith('tail')]; last = f'tail{len(k)}'
        for i in range(n): q = 0 if n < 2 else i / (n - 1); p = V(.03 * (i > 0), e[1] + .02 * i, (e[0] if z is None else z) + .25 + .06 * i); l = ln * (1 - .16 * q); put(c, blade(p, V(np.sin(q * spread), up - .04 * i, -np.cos(q * spread)), (.2 * q, 1, .1), l, wd * (1 - .1 * i / max(1, n)), rows, curl), part, last, mid=False)
    run.lods = 2; return run
LINEAGES = {}
def linaje(f):
    def g():
        L = f(); e = L['head']['eye']; r0 = .078; L['head']['eye'] = (tuple(V(*e[0]) - unit(e[2]) * max(0., e[1] - r0) * .62), e[1], e[2]); L['extra'] = [lids] + L.get('extra', []); FLAT[0] = False; return L
    LINEAGES[f.__name__] = g; return g
def studs(z0, z1, n, angs, h, r, part=6, prof=None, lean=.9, seg=3, sides=5, out=0., lods=1, flat=.8):
    """Filas de escudos o púas sobre el cuerpo, cada una con su ángulo."""
    def run(c):
        m = max(3, n // (1 + c['lv']))
        for a in angs:
            for i in range(m): q = i / (m - 1); k = prof(q) if prof else 1.; p, d = skin_at(c, z1 + (z0 - z1) * q, a, .06); put(c, c['horn'](p, d + V(out, 0, -lean), r * k * (1 + .5 * c['lv']), h * k, (0, 0, -.15), seg, sides, flat), part, mid=a == 0)
    run.lods = lods; return run
def lure(p, d, l, r, b, bulb, part=2):
    """Antena de la cabeza con una luz en la punta."""
    def run(c):
        d_ = unit(d); w = 'head' + c['TW']; HR, HS = c['HR'], c['HS']; tip = V(*p) + (d_ + V(*b)) * l; g = c['horn'](c['hw'](p), V(*d_) @ HR, r * HS, l * HS, V(*b) @ HR, 8, 5, .9); P = np.asarray(g[0]).copy(); u = np.asarray(g[2]); ax = c['hw'](p) + (V(*d_) @ HR)[None] * (l * HS * u[:, 1:]) + (V(*b) @ HR)[None] * (l * HS * u[:, 1:] ** 2); P = ax + (P - ax) * np.maximum(1, .45 * r * HS / np.maximum(np.linalg.norm(P - ax, axis=1, keepdims=True), 1e-4)); m = p[0] == 0; put(c, (P, g[1], g[2], g[3]), part, w, m); put(c, ball(c['hw'](tip), bulb, 9, 7), 12, w, m)
    run.lods = 2; return run
def tailcurl(L, ys):
    """Levanta la punta de la cola: ys = metros que sube cada tramo final."""
    g = L['g']; n = len(g['tail']); zs = [p[2] for p in g['tail']][-len(ys):]; f = lambda z: float(np.interp(-z, [-zs[0] - 1.2] + [-q for q in zs], [0] + list(ys))); g['tail'] = [(p[0], p[1] + f(p[2]), p[2]) for p in g['tail']]; L['body'] = [(z, y + f(z), a, b, c) for z, y, a, b, c in L['body']]; return L
def rays(n, a0, a1, p0, l, r, lean=-.55, jag=.3, flat=.6, bone=None, part=2, ring=(.34, .31, .02), c=.03):
    """Corona de cuernos en abanico alrededor de la nuca (solo el lado izquierdo; el centro es a = 0)."""
    o = []
    for i in range(n): a = np.radians(a0 + (a1 - a0) * i / max(1, n - 1)); s, k = np.sin(a), np.cos(a); o.append({**H((ring[0] * s, p0 + ring[1] * k, ring[2]), (s, k, lean), r * (1 - .25 * (i % 2)), l * (1 - jag * (i % 2)) * (1 - .22 * abs(a) / 2), (0, 0, -.12), seg=6, s=7, flat=flat), 'part': part})
    return o

# ================================================================ 295 · ABISAL: guiverno de alas de manta, fauces enormes y luz propia
@linaje
def hondal():
    L = derive(neck=.84, rise=-.08, tail=1.3, trunk=1.04, girth=.98, chest=1.02, neckr=1.08, tailr=.92, legr=.74, legl=.92, span=1.02, chord=1.16, armr=.92, dy=.1, wide=1.04, foot=1.2, seed=101, tris=7600, tex=1024, skin=dict(cell=.062, bump=.05, stretch=1.2, scute=.32),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.62, .92, np.cos(P[:, 2] * TAU * .95)) * np.exp(-((N[:, 1] + .06) / .17) ** 2) * (P[:, 1] > 1.) + .9 * h * sm(.75, .95, np.cos(P[:, 2] * TAU * 2.4)) * np.exp(-((N[:, 1] - .1) / .3) ** 2), 0, 1))
    wyvern(L, .2, .3, 1.05, 1.0, 1.1); wingplan(L, [(1.0, .8), (1.03, .92), (1.04, 1.06), (1.0, 1.2)], [.07, .07, .08, .10], root=-3.9)
    head(L, 1.08, 1.08, .9, 1.34, -7, [H((.24, .2, .06), (.35, .1, -1), .06, .5, (0, .1, 0)), H((.33, .02, .02), (.55, -.05, -1), .05, .42)], 1.05, 1.2, 1.0, .7); morph(L, w=[(0, .98), (.4, 1.12), (.8, 1.42), (1, 1.5)], u=[(0, .95), (.5, .78), (1, .62)], d=[(0, 1), (1, .8)], jw=[(0, 1.02), (.5, 1.22), (1, 1.62)], jy=[(0, 0), (.6, -.03), (1, .03)])
    h = L['head']; h['teeth'] = [((.23, -.12, .78), (.17, -.14, 1.60), 11, .24, .018, .22, -1), ((.10, -.13, 1.66), (.01, -.13, 1.70), 3, .30, .020, .05, -1)]; h['jteeth'] = [((.25, -.2, .8), (.18, -.18, 1.52), 11, .28, .019, .26, 1), ((.10, -.17, 1.60), (.01, -.17, 1.64), 3, .36, .022, .05, 1)]
    b = np.array(sorted((p[0], p[1], p[3], p[4]) for p in L['body'])); top = lambda z, k=0.: float(np.interp(z, b[:, 0], b[:, 1] + b[:, 2])) + k; bot = lambda z, k=0.: float(np.interp(z, b[:, 0], b[:, 1] - b[:, 3])) - k; ze = b[0][0]; zs = np.linspace(-.6, ze + .3, 13); zv = np.linspace(-3.6, ze + .3, 9); pf = lambda q: .24 + .62 * np.sin(np.pi * min(1, .12 + q * .95)) ** .8
    L['ridge'] = []; L['side'] = []; L['extra'] = [lure((0, .27, .62), (0, 1, .25), 1.05, .036, (0, -.38, .85), .115), lure((.2, .2, .4), (.5, .9, -.3), .62, .024, (.1, -.2, .35), .05), fan('spine', [(0, top(z) - .06, z) for z in zs], [(0, top(z) + pf(i / 12), z - .5) for i, z in enumerate(zs)], n=3, m=3, sc=.1, bl=0), fan('spine', [(0, bot(z) + .05, z) for z in zv], [(0, bot(z) - .8 * pf(i / 8), z - .45) for i, z in enumerate(zv)], n=3, m=3, sc=.1, bl=0), headfan([(.3, .1, .05), (.34, -.05, .0), (.32, -.2, .02)], [(.62, .3, -.55), (.76, -.04, -.7), (.6, -.38, -.5)], n=4, m=3, sc=.16), spots(np.linspace(2.0, ze + 2.2, 15), 1.62, .062)]
    return L

# ================================================================ 296 · DEL BOSQUE: cuerpo de ciervo, astas con musgo y hojas en el lomo
@linaje
def frondal():
    L = derive(neck=1.24, rise=.14, tail=.98, trunk=.92, girth=.78, chest=1.1, neckr=.74, tailr=.74, legr=.68, legl=1.06, span=1.02, chord=1.05, armr=.8, dy=.52, wide=.85, foot=.84, seed=113, tris=8000, tex=1024, skin=dict(cell=.105, bump=.26, stretch=.42, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.45, .75, noise(P, 2.6)) * (.35 + .8 * b) + .3 * sm(.6, .8, noise(P, 7.)), 0, 1))
    head(L, 1.18, .78, .86, 1.0, -14, [H((.30, .1, .02), (.75, .12, -1), .05, .42, (0, .1, 0), flat=.35), H((.29, -.05, .04), (.8, -.2, -1), .04, .3, flat=.4)], .92, 1.12, .8, .85); morph(L, w=[(0, 1), (.5, .92), (.8, .8), (1, .95)], u=[(0, 1), (.6, .92), (1, .9)])
    h = L['head']; h['horns'] += [{**H((.10 - .02 * i, -.34 + .01 * i, .9 + .14 * i), (.12, -1, -.35), .03, .34 + .08 * i, (0, 0, -.2), bone='jaw'), 'part': 11} for i in range(4)]
    L['side'] = []; L['ridge'] = []; ze, zh = ends(L); L['g']['wing']['scallop'] = [.23, .22, .2, .3]
    L['extra'] = [antlers((.17, .27, .1), (.42, .8, -.55), 1.35, .085, 2, 5, fork=2, up=(0, .7, -.1), bend=.42), antlers((.22, .24, .42), (.5, .75, .1), .42, .04, 0, 8), lay(ze + 2.4, zh - 1.6, 120, .62, .17, (0, .95), 7, 11, .34, curl=.16), lay(-1.4, 1.5, 46, .56, .17, (.7, 1.5), 9, 11, .3, curl=.16), tailplumes(7, 1.5, .26, .95, 11, .12, rows=6, curl=.1), fringe(zh - 2.4, zh - .9, 40, .5, .035, (2.7, 3.14), 11, 11, .9, .5)]
    return L

# ================================================================ 297 · DE CENIZA: carroñero enjuto, cuello de buitre, pico y gorguera de cañones
@linaje
def cenizal():
    L = derive(neck=1.36, rise=.08, tail=.84, trunk=.86, girth=.74, chest=1.02, neckr=.5, tailr=.62, legr=.76, legl=1.0, span=1.24, chord=1.0, armr=.86, dy=.26, wide=.84, foot=1.06, seed=127, tris=7400, tex=1024, skin=dict(cell=.1, bump=.2, stretch=.9, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.5, .8, noise(P, 1.7, 2)) * .8 + .3 * b, 0, 1))
    wings3(L); wyvern(L, .42, .32, 1.18, 1.12, 1.12); L['g']['wing']['scallop'] = [.34, .32, .36]
    head(L, 1.12, .82, .9, 1.02, -26, [H((.2, .27, .08), (.3, .3, -1), .07, .7, (0, -.18, 0), seg=8), H((.29, .1, .0), (.6, .05, -1), .05, .4)], .8, 1.0, .55, .95); morph(L, w=[(0, 1), (.45, .95), (.75, .62), (1, .38)], u=[(0, 1), (.5, .95), (.8, 1.0), (1, .7)], d=[(0, 1), (.7, .8), (1, 1.25)], y=[(0, 0), (.6, .02), (.86, -.01), (1, -.14)], jw=[(0, 1), (.6, .62), (1, .3)], jy=[(0, 0), (.7, .02), (1, .05)])
    zn = L['g']['neck'][0][2]; c = L['g']['chest']; L['folds'] += [((.72, c[1] - .2, .35), (0, .12, 1), 1.0, 17, .034), ((.6, c[1] - .1, -.9), (0, .1, 1), .7, 17, .026)]; L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + 1.2, 1.2, 13, .2, .07, .16, 1.1, 'horn')
    L['extra'] = [lay(zn - .55, zn + .55, 170, .78, .045, (0, 3.0), 3, 13, .75, rows=4, curl=.2), lay(zn - .9, zn - .1, 60, .6, .05, (0, 1.9), 6, 13, .55, curl=.2), fringe(ze + .2, ze + 1.5, 30, .55, .03, (0, 3.1), 7, 13, .3, .6)]
    return L

# ================================================================ 298 · CRISTALINO: racimos de cuarzo en el lomo, corona y maza de cristal
@linaje
def prismal():
    L = derive(neck=1.06, rise=.03, tail=1.02, trunk=.98, girth=.92, chest=1.08, neckr=.88, tailr=.84, legr=.94, legl=1.0, span=1.06, chord=1.0, armr=.94, dy=.36, wide=.9, foot=1., seed=131, tris=8000, tex=1536, skin=dict(cell=.15, bump=.3, stretch=.72, scute=.26),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.55, .85, noise(P, 1.2, 3)) + .4 * (t > .8), 0, 1))
    head(L, 1.0, .9, .88, 1.06, -12, [], .96, 1.0, .85, 1.1); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); b = np.array(sorted(L['body'])); top = lambda z: float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3]))
    def grow(c):
        zs = [(2.5, .5, 3), (1.75, .72, 4), (1.0, .95, 5), (.2, .9, 5), (-.6, .72, 4), (-1.4, .62, 4), (-2.3, .55, 3), (-3.3, .48, 3), (-4.4, .42, 3), (-5.6, .36, 2)]
        for i, (z, l, n) in enumerate(zs): cluster(c, (0, top(z) - .1, z), (0, 1, -.55), n, l * 1.25, .13 * l + .03, .55, 20 + i, mid=True)
        for i, (z, a, l) in enumerate([(1.35, .62, .8), (.75, .85, .62), (-1.7, .7, .55), (2.9, .75, .4)]): p, d = skin_at(c, z, a); cluster(c, p, d + V(0, .3, -.5), 4, l * 1.15, .12 * l + .02, .6, 40 + i)
        cluster(c, (0, b[0][1] + .02, ze + .35), (0, .15, -1), 9, 1.0, .12, 1.05, 60, w=c['one'](1, f"tail{len(c['J']) and sum(k.startswith('tail') for k in c['J'])}")[0], mid=True)
        W = c['one'](1, 'head')[0]
        for q, d, l, r in (((.17, .3, .12), (.22, .55, -1), 1.0, .085), ((.28, .22, .06), (.5, .4, -1), .72, .07), ((.33, .08, .02), (.75, .2, -1), .5, .055), ((.08, .32, .2), (.1, .9, -.8), .6, .06), ((.35, -.1, .06), (.8, -.2, -1), .36, .045), ((.0, .2, .95), (0, 1, -.5), .16, .04)): put(c, prism(c['hw'](q) - (V(*unit(d)) @ c['HR']) * .06, V(*d) @ c['HR'], r * c['HS'], l * c['HS'], 6, .3), 10, W)
    grow.lods = 2; L['extra'] = [grow]; return L

# ================================================================ 299 · VENENOSO: capucha de cobra, cabeza de víbora y aguijón en la cola
@linaje
def ponzal():
    L = derive(neck=1.3, rise=.2, tail=1.2, trunk=.92, girth=.72, chest=.98, neckr=.76, tailr=.76, legr=.78, legl=1.0, span=1.04, chord=.92, armr=.82, dy=.2, wide=.85, foot=1., seed=139, tris=7600, tex=1024, skin=dict(cell=.085, bump=.16, stretch=.62, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.1, .5, np.sin(P[:, 2] * 3.1 + .7 * np.abs(P[:, 0]))) * (1 - .3 * u) * (1 - h) + h * sm(.05, .2, P[:, 1] * 0 + N[:, 1] - .55), 0, 1))
    wyvern(L, .42, .3, 1.12, 1.05, 1.05); head(L, .98, 1.02, .8, 1.06, -16, [H((.27, .22, .42), (.55, .75, -.6), .06, .26), H((.3, .2, .2), (.6, .55, -.9), .06, .34), H((.36, .06, .0), (.85, .1, -1), .06, .4), H((.11, -.12, 1.3), (.03, -1, -.1), .034, .42, (0, .06, -.3))], .95, 1.0, .85, .35); L['head']['horns'][3]['part'] = 3
    morph(L, w=[(-.1, 1.0), (.12, 1.5), (.3, 1.32), (.55, .95), (1, .92)], u=[(0, .85), (.5, .8), (1, .85)], jw=[(0, 1.35), (.35, 1.15), (1, .85)]); tailcurl(L, [.25, .95, 1.9]); L['side'] = []; ze, zh = ends(L); N_ = L['g']['neck']; h = L['g']['head']; L['ridge'] = ridge(L, ze + 1.6, 1.6, 20, .16, .06, .17, 1.2)
    b = np.array(sorted(L['body'])); cy = lambda z: float(np.interp(z, b[:, 0], b[:, 1])); rx = lambda z: float(np.interp(z, b[:, 0], b[:, 2])); zs = np.linspace(N_[1][2] - .5, h[2] - .1, 8); w_ = [.35, .95, 1.42, 1.62, 1.55, 1.25, .8, .3]
    def sting(c): w = f"tail{sum(k.startswith('tail') for k in c['J'])}"; e = V(0, b[0][1], ze); put(c, ball(e + V(0, .06, .1), (.2, .24, .34), 12, 8), 2, w, True); put(c, c['horn'](e + V(0, .12, -.1), (0, .75, -.8), .13, 1.0, (0, -.15, .95), 8, 8), 1, w, True)
    sting.lods = 2; L['extra'] = [fan('spine', [(rx(z) * .7, cy(z), z) for z in zs], [(rx(z) + w, cy(z) + .1 + .1 * w, z - .1 - .16 * w) for z, w in zip(zs, w_)], n=3, m=4, sc=.06, bl=-.05), sting]
    return L

# ================================================================ 300 · SOLAR: pecho de león, corona de rayos y cola en abanico
@linaje
def solano():
    L = derive(neck=1.02, rise=.06, tail=1.0, trunk=.98, girth=1.0, chest=1.24, neckr=1.1, tailr=.88, legr=1.04, legl=1.05, span=1.16, chord=1.1, armr=1.04, dy=.48, wide=.92, foot=1.06, seed=149, tris=8400, tex=1536, skin=dict(cell=.125, bump=.19, stretch=.7, scute=.26),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.55, .95, np.sin(np.arctan2(P[:, 1] - 3.2, P[:, 2] - 1.4) * 15 + noise(P, 1.2) * 2.)) * (1 - u) * (1 - h) * .8 + .5 * b, 0, 1))
    head(L, .96, 1.04, 1.04, 1.16, -13, rays(8, 0, 122, .06, 1.35, .085) + rays(6, 12, 108, .05, .7, .06, lean=-.2, ring=(.35, .33, .14)) + [H((0, .27, .5), (0, .8, -.8), .05, .34, flat=.5)], 1.04, .95, 1.05, 1.0)
    L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + 1.8, 1.6, 24, .34, .08, .24, .95, 'plate', jag=.4); z = L['g']['tail']; y6, z6 = z[5][1], z[5][2]; ye = z[6][1]
    L['extra'] = [fan('spine', [(.04, y6 + .02, z6 - .1), (.05, y6, z6 - .4), (.05, ye, z[6][2]), (.03, ye, z[6][2] - .35), (0, ye, ze + .1)], [(1.0, y6 + .3, z6 + .1), (1.65, y6 + .16, z6 - .95), (1.6, ye + .08, z[6][2] - 1.6), (.95, ye + .03, ze - 1.6), (0, ye, ze - 1.95)], n=5, m=5, sc=.16)]
    return L

# ================================================================ 301 · LUNAR: galgo nocturno, cuernos de media luna y dos cintas en la cola
@linaje
def lunero():
    L = derive(neck=1.22, rise=.12, tail=1.16, trunk=.98, girth=.7, chest=1.18, neckr=.66, tailr=.6, legr=.62, legl=1.08, span=1.3, chord=.92, armr=.76, dy=.58, wide=.81, foot=.82, seed=151, tris=7600, tex=1024, skin=dict(cell=.07, bump=.09, stretch=.9, scute=.18),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.80, .9, noise(P, 8.5)) * (1 - u) + sm(.8, .95, np.sin(P[:, 2] * 5.2)) * np.exp(-((N[:, 1] - .3) / .16) ** 2) * (1 - h) * .9, 0, 1))
    head(L, 1.2, .74, .8, .98, -10, [H((.18, .26, .08), (.78, .62, -.35), .1, 1.35, (-.80, .52, .12), seg=11, s=9), H((.27, .08, .0), (.45, .1, -1), .045, .5, (0, .12, 0)), H((.27, -.04, .02), (.6, -.05, -1), .035, .34)], .88, 1.45, .7, .7); L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + 2, zh - 1.4, 26, .11, .045, .16, 1.4); L['g']['wing']['scallop'] = [.14, .13, .13, .22]
    L['extra'] = [tailplumes(3, 4.6, .15, .26, 13, .05, rows=9, curl=.03), fringe(zh - 2.6, zh - .8, 70, .55, .028, (0, .5), 5, 13, .6, .55), headfan([(.24, .14, .04), (.27, .0, .0)], [(.55, .5, -.6), (.68, .1, -.75)], n=4, m=3, sc=.2)]
    return L

# ================================================================ 302 · DE PANTANO: cocodriliano, ancho y bajo, hocico largo y escudos óseos
@linaje
def cienal():
    L = derive(neck=.72, rise=-.2, tail=1.06, trunk=1.12, girth=1.08, chest=.96, neckr=1.24, tailr=1.32, legr=1.0, legl=.94, span=.74, chord=.84, armr=.92, dy=.0, wide=1.2, foot=1.12, seed=157, tris=8000, tex=1536, skin=dict(cell=.17, bump=.26, stretch=.82, scute=.3),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.4, .7, noise(P * V(1, .7, 1.), 1.5)) * (.4 + .8 * b) + .4 * sm(.3, .8, np.sin(P[:, 2] * 2.6)) * (1 - u), 0, 1))
    stance(L, -1.25, .52); head(L, 1.5, 1.0, .66, 1.24, -4, [H((.26, .24, .02), (.4, .5, -1), .08, .3), H((.35, .06, -.02), (.8, .2, -1), .07, .3)], 1.12, .85, .9, .95); morph(L, w=[(0, 1.18), (.35, .98), (.62, .72), (.85, .74), (1, 1.1)], u=[(0, .9), (.4, .85), (.7, .62), (1, .95)], jw=[(0, 1.18), (.4, .9), (.7, .7), (1, .95)], eye=(1., .05, 0))
    ze, zh = ends(L); L['side'] = []; L['ridge'] = ridge(L, ze + .5, -2.2, 17, .36, .07, .34, .7, prof=lambda q: .55 + .5 * np.sin(np.pi * min(1, .25 + q * .7))); L['info'] = dict(lie=.55)
    L['extra'] = [studs(-2.2, zh - 1.9, 13, (.26, .62, .98), .17, .15, 6, lean=1.1), studs(ze + 3.2, -2.4, 9, (.32,), .24, .13, 6, prof=lambda q: 1 - .55 * q, lean=1.), fringe(-1.6, 1.4, 26, .34, .03, (.2, 1.1), 9, 11, 1.2, .3)]
    return L

# ================================================================ 305 · ACORAZADO: placas solapadas de lado a lado, casco y maza en la cola
@linaje
def broquel():
    L = derive(neck=.70, rise=-.1, tail=.82, trunk=1.02, girth=1.2, chest=1.02, neckr=1.34, tailr=1.4, legr=1.34, legl=.95, span=.78, chord=.86, armr=1.3, dy=.0, wide=1.14, foot=1.2, seed=163, tris=8200, tex=1536, skin=dict(cell=.19, bump=.24, stretch=.8, scute=.34),
        pattern=lambda P, N, u, b, h, t: np.clip(.5 * b + .5 * sm(.5, .8, noise(P, 1.4)), 0, 1))
    stance(L, -.55, .14); head(L, .84, 1.2, 1.16, 1.24, -10, [H((.34, .2, .02), (.85, .25, -.7), .16, .62, (.1, .25, 0), seg=8, s=9), H((.4, -.06, .06), (1, -.15, -.6), .12, .42), H((0, .22, 1.15), (0, 1, .1), .13, .42, (0, 0, -.1), s=8), H((.17, .3, .6), (.35, .9, -.4), .08, .22), H((.24, -.3, .5), (.6, -.8, -.3), .07, .24, bone='jaw')], 1.18, .82, .7, 1.25); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); b = np.array(sorted(L['body'])); L['info'] = dict(lie=1.1)
    def plates(c):
        R = np.random.default_rng(5); rows = [z for z in np.arange(zh - 1.35, ze + 1.3, -.46 * (1 + .6 * c['lv']))]
        for i, z in enumerate(rows):
            tz = sm(-2.4, ze + 1., z); m = int(round(5 - 2 * tz)); k = 1 - .42 * tz
            for j in range(-m, m + 1):
                a = (j + .5 * (i % 2)) * (1.62 / (m + .5))
                if a < -1e-6 or a > 1.75: continue
                p, d = skin_at(c, z, a, .02); wg = c['weights'](p[None], np.zeros(1))[0]
                if wg[c['BI']['wing_l']] + wg[c['BI']['wfore_l']] > .22: continue
                w_ = .33 * k * (1 + .6 * c['lv']); l = .74 * k; f = V(0, .02, -1); f = unit(f - d * float(f @ d) + d * .20); s = unit(np.cross(d, f)); T = [(-1, .0), (-1.06, .45), (-.62, .86), (0, 1.0), (.62, .86), (1.06, .45), (1, .0)]; P = [p + s * w_ * x + f * l * y + d * (.05 - .05 * abs(x)) for x, y in T] + [p + d * .13 * k + f * l * .42, p + d * .07 * k]; C = 7; n_ = [unit(d + s * x * .5 + f * (y - .5) * .7) for x, y in T] + [d, unit(d - f * .4)]; U = [(.5 + x * .5, y) for x, y in T] + [(.5, .5), (.5, .1)]; I = [(q, C, q + 1) for q in range(6)] + [(6, C, 8), (8, C, 0)]; fn = np.cross(P[I[1][1]] - P[I[1][0]], P[I[1][2]] - P[I[1][0]]); I = I if fn @ d > 0 else [t[::-1] for t in I]; I2 = I + [t[::-1] for t in I[1:5]]
                put(c, (P, n_, U, I2), 6, mid=a < 1e-6)
        w = f"tail{sum(k_.startswith('tail') for k_ in c['J'])}"; e = V(0, b[0][1] + .02, ze + .2); put(c, ball(e, (.52, .40, .56), 12, 8), 6, w, True); put(c, ball(e + V(.34, 0, -.1), (.34, .30, .40), 9, 7), 6, w)
        for q, d in (((.5, .1, -.2), (1, .3, -.3)), ((.2, .3, -.2), (.3, 1, -.2)), ((.3, .02, -.5), (.6, .1, -1)), ((.62, -.05, .15), (1, -.1, .3))): put(c, c['horn'](e + V(*q), d, .13, .34, (0, 0, 0), 3, 6), 2, w)
    plates.lods = 2; L['extra'] = [plates, studs(-1.9, 1.7, 6, (1.62,), .55, .13, 2, lean=.35, seg=4, sides=6, flat=1.)]
    return L

# ================================================================ 306 · BICÉFALO: dos cuellos y dos cabezas con voluntad propia
@linaje
def gemelar():
    L = derive(neck=1.02, rise=.04, tail=1.06, trunk=1.0, girth=1.0, chest=1.18, neckr=.8, tailr=.9, legr=1.0, legl=1.02, span=1.1, chord=1.0, armr=1.0, dy=.42, wide=1.04, foot=1.04, seed=167, tris=9800, tex=1536, skin=dict(cell=.11, bump=.18, stretch=.8, scute=.26),
        pattern=lambda P, N, u, b, h, t: np.clip(.7 * b * sm(.35, .7, noise(P, 2.4)) + .4 * h, 0, 1))
    head(L, 1.0, .9, .92, .96, -14, [H((.19, .3, .08), (.3, .32, -1), .095, .95, (.1, .05, .05), seg=8), H((.31, .12, .02), (.55, .15, -1), .065, .52, (0, .08, 0)), H((.33, -.08, .04), (.6, -.12, -1), .05, .34)], 1.0, 1.0, 1.0, 1.0)
    g = L['g']; ch = g['chest']; b = [p for p in L['body'] if p[0] < ch[2] + 1.35]; zc = max(p[0] for p in b); yc = [p for p in b if p[0] == zc][0]; L['body'] = b + [(zc + .5, yc[1] + .12, yc[2] * .66, yc[3] * .62, yc[4] * .66), (zc + .78, yc[1] + .18, yc[2] * .3, yc[3] * .28, yc[4] * .3)]
    N = [(.36, ch[1] + .55, ch[2] + 1.22), (.70, ch[1] + 1.12, ch[2] + 1.86), (.98, ch[1] + 1.72, ch[2] + 2.42), (1.16, ch[1] + 2.26, ch[2] + 3.02)]; g['neck'] = N; g['head'] = (1.28, ch[1] + 2.58, ch[2] + 3.62); r = [.60, .47, .40, .355, .335]; pts = N + [g['head']]
    L['necks'] = [Cone((.22, ch[1] + .2, ch[2] + .7), N[0], .72, r[0], .3, 'neck1')] + [Cone(pts[i], pts[i + 1], r[i], r[i + 1], .1, f'neck{i + 1}') for i in range(4)]; L['muscles'] = [m for m in L['muscles'] if (max(m.a[2], m.b[2]) if isinstance(m, Cone) else m.c[2]) < ch[2] + 1.45] + L['necks']
    L['folds'] = [f for f in L['folds'] if f[0][2] < ch[2] + 1.2]; L['head']['yaw'] = 13; L['twin'] = True; ze = min(p[0] for p in L['body']); L['side'] = []; L['ridge'] = [(z, .2, .07, .16, .9, 'horn') for z in np.linspace(N[0][2] + .1, N[3][2] + .2, 8)] + ridge(L, ze + 1., ch[2] + .7, 20, .32, .1, .26, .8); return L

# ================================================================ 307 · DE MAGMA: costra negra agrietada con lava, patas como columnas y conos en el lomo
@linaje
def caldero():
    L = derive(neck=.76, rise=-.04, tail=.78, trunk=1.0, girth=1.3, chest=1.08, neckr=1.42, tailr=1.4, legr=1.42, legl=.95, span=.92, chord=.98, armr=1.3, dy=.02, wide=1.06, foot=1.26, seed=173, tris=8200, tex=1536, skin=dict(cell=.27, bump=.30, stretch=.85, scute=.42),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.55, .8, noise(P, 1.3)), 0, 1))
    stance(L, -.35, .1); head(L, .8, 1.26, 1.18, 1.26, -12, [H((.26, .3, .1), (.55, .6, -.8), .17, .5, seg=6, s=8), H((.36, .14, .04), (.95, .2, -.6), .15, .42, seg=6, s=8), H((.38, -.1, .1), (1, -.2, -.5), .11, .3, s=7), H((.12, .34, .05), (.15, 1, -.7), .13, .36, s=7), H((.26, -.3, .55), (.6, -.8, -.2), .08, .22, bone='jaw')], 1.22, .85, .85, 1.3); morph(L, u=[(0, 1.05), (.6, 1.1), (1, 1.2)], w=[(0, 1), (.7, 1.12), (1, 1.2)])
    L['side'] = []; ze, zh = ends(L); L['ridge'] = [q for q in ridge(L, ze + .8, -2.4, 9, .30, .16, .3, .6)]; b = np.array(sorted(L['body'])); top = lambda z: float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3])); L['info'] = dict(lie=1.25)
    def vents(c):
        for i, (z, a, r, l) in enumerate([(1.7, 0, .34, .62), (.75, 0, .44, .85), (-.3, 0, .38, .70), (-1.35, 0, .30, .52), (1.2, .62, .27, .46), (.1, .66, .30, .52), (-.9, .62, .22, .40), (2.5, 0, .22, .36)]):
            p, d = skin_at(c, z, a, .12); d = unit(d + V(0, .25, -.35)); m = a == 0; n = 9 if not c['lv'] else 6; e1 = unit(np.cross(d, V(0, .2, 1))); e2 = np.cross(d, e1); prof = [(0, 1.25), (.35, .86), (.75, .62), (1., .56), (1.02, .44), (.80, .36)]; P, N, U, I = [], [], [], []
            for j, (t, k) in enumerate(prof):
                for s in range(n): an = TAU * s / n; q = e1 * np.cos(an) + e2 * np.sin(an); w = 1 + .16 * np.sin(s * 2.3 + i) * (j < 4); P.append(p + d * l * t + q * r * k * w); N.append(unit(q * (1 if j < 4 else -1) + d * .5)); U.append((s / n, t * .55))
            for j in range(len(prof) - 1):
                for s in range(n): x, y = j * n + s, j * n + (s + 1) % n; I += [(x, y, x + n), (y, y + n, x + n)]
            fn = np.cross(P[I[0][1]] - P[I[0][0]], P[I[0][2]] - P[I[0][0]]); I = I if fn @ N[0] > 0 else [t_[::-1] for t_ in I]; put(c, (np.array(P), np.array(N), np.array(U), np.array(I)), 6, mid=m); put(c, ball(p + d * l * .84, (r * .40, r * .40, r * .40), 7, 5), 12, mid=m)
    vents.lods = 2; L['extra'] = [vents]; return L

# ================================================================ 308 · ESPECTRAL: osamenta velada, sin patas delanteras, jirones que flotan
@linaje
def fatuo():
    L = derive(neck=1.3, rise=.1, tail=1.34, trunk=.94, girth=.70, chest=1.12, neckr=.54, tailr=.5, legr=.52, legl=1.04, span=1.3, chord=1.12, armr=.66, dy=.34, wide=.78, foot=1.0, seed=179, tris=7600, tex=1024, skin=dict(cell=.12, bump=.14, stretch=.5, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.5, .8, noise(P * V(1, 1, .4), 3.2)), 0, 1))
    wyvern(L, .32, .3, 1.0, .95, 1.12); L['g']['wing']['scallop'] = [.36, .34, .36, .42]; head(L, 1.08, .86, .92, 1.06, -12, [H((.2, .28, .06), (.3, .5, -1), .07, 1.3, (.1, -.35, 0), seg=9), H((.28, .1, .0), (.6, .2, -1), .05, .9, (0, -.2, 0), seg=7), H((.3, -.06, .02), (.7, -.1, -1), .04, .5)], .86, 1.3, 1.3, 1.1); morph(L, w=[(0, 1), (.45, .82), (.7, .9), (1, .85)], u=[(0, 1), (.5, .86), (1, .8)])
    c = L['g']['chest']; L['folds'] += [((.7, c[1] - .25, .4), (0, .16, 1), 1.05, 15, .05), ((.6, c[1] - .1, -.9), (0, .12, 1), .75, 15, .038)]; L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + 1.2, zh - 1.5, 34, .24, .045, .1, 1.1, 'horn', jag=.3); b = np.array(sorted(L['body'])); y = lambda z, k: float(np.interp(z, b[:, 0], b[:, 1])) + k; zs = np.linspace(-2.2, ze + .4, 11)
    L['extra'] = [fan('spine', [(.05, y(z, -.05), z) for z in zs], [(.42 + .2 * np.sin(i * 1.7), y(z, -.9 - .5 * np.sin(i * 1.3 + 1)), z - 1.3) for i, z in enumerate(zs)], n=2, m=4, sc=.3, bl=.1), fringe(zh - 3.2, zh - .8, 46, 1.1, .03, (0, .7), 5, 13, .5, .4), tailplumes(5, 2.6, .16, .5, 13, .02, rows=7, curl=.08)]
    return L

# ================================================================ 309 · ELÉCTRICO: vencejo de alas en guadaña, cola ahorquillada y antenas
@linaje
def chispero():
    L = derive(neck=.98, rise=.02, tail=.96, trunk=.92, girth=.78, chest=1.2, neckr=.7, tailr=.6, legr=.66, legl=.92, span=1.34, chord=.74, armr=.86, dy=.12, wide=.82, foot=.92, seed=181, tris=7400, tex=1024, skin=dict(cell=.072, bump=.10, stretch=1.0, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.9, .97, np.sin(P[:, 2] * 3.4 + 2.4 * np.abs(P[:, 0]) + 1.2 * P[:, 1])) * (1 - u), 0, 1))
    wyvern(L, .36, .28, 1.05, 1.0, .95); wingplan(L, [(1.16, .5), (1.0, .72), (.86, .78), (.8, .74)], [.30, .26, .2, .3]); head(L, 1.06, .78, .78, .98, -10, [H((.25, .12, .02), (.45, .1, -1), .055, .62, flat=.45), H((.27, -.02, .04), (.6, -.05, -1), .045, .42, flat=.45)], .86, 1.12, .8, .8)
    L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + 1.5, 1.2, 15, .26, .05, .24, 1.25, prof=lambda q: 1.1 * np.exp(-((q - .12) / .3) ** 2) + .35); t = L['g']['tail'][6]
    L['extra'] = [lure((.13, .29, .2), (.35, 1, -.4), 1.05, .03, (.15, -.3, -1.0), .055), lure((.19, .24, .06), (.6, .8, -.7), .7, .024, (.1, -.2, -.9), .042), headfan([(0, .22, .72), (0, .27, .45), (0, .27, .15)], [(0, .42, .52), (0, .74, -.05), (0, .56, -.62)], n=4, m=3, sc=.14, bl=0), fan('spine', [(.04, t[1], t[2] + .2), (.03, t[1], ze + .1)], [(1.15, t[1] + .06, ze - 2.9), (.20, t[1], ze - .55)], n=5, m=5, sc=.55), spots(np.linspace(1.9, ze + 1.4, 10), 1.35, .05)]
    return L

# ================================================================ 310 · DE ARENA: lagarto cornudo, plano y ancho, erizado de espinas
@linaje
def dunar():
    L = derive(neck=.60, rise=-.16, tail=.74, trunk=.98, girth=1.12, chest=.96, neckr=1.16, tailr=1.12, legr=.96, legl=.92, span=.94, chord=.9, armr=.95, dy=.0, wide=1.34, foot=1.1, seed=191, tris=8000, tex=1536, skin=dict(cell=.13, bump=.24, stretch=.85, scute=.26),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.45, .7, noise(P, 1.9, 2)) * (.3 + .7 * b) + .3 * (t > .72), 0, 1))
    stance(L, -1.3, .66); head(L, .82, 1.36, .82, 1.16, -8, rays(6, 24, 118, .02, .62, .10, lean=-.5, jag=.25, flat=1., ring=(.40, .26, .02)) + [H((.24, .26, .4), (.5, .9, -.3), .08, .26), H((.3, -.26, .4), (.8, -.6, -.4), .06, .24, bone='jaw')], 1.3, 1.0, .5, 1.05); morph(L, w=[(0, 1.02), (.6, 1.05), (.85, 1.22), (1, 1.5)], u=[(0, 1), (.6, .75), (1, .5)], jw=[(0, 1), (.8, 1.1), (1, 1.5)])
    L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + .6, 1.4, 15, .26, .09, .17, .6, 'horn'); L['info'] = dict(lie=.5)
    L['extra'] = [studs(-2.6, 1.5, 11, (1.46,), .62, .12, 2, prof=lambda q: .62 + .5 * np.sin(np.pi * q), lean=.45, seg=4, sides=6, flat=1.), studs(-2.4, 1.6, 9, (.44, .92), .24, .09, 2, lean=.5, flat=1.), studs(ze + .7, -2.8, 9, (1.35,), .42, .085, 2, prof=lambda q: 1 - .5 * q, lean=.6, flat=1.), studs(ze + 1.2, -2.8, 7, (.6,), .2, .07, 2, prof=lambda q: 1 - .5 * q, lean=.6)]
    return L

# ================================================================ 311 · DE LAS NIEVES: felino peludo, orejas de lince y alas de búho nival
@linaje
def ventisco():
    L = derive(neck=.90, rise=.06, tail=.94, trunk=.96, girth=1.04, chest=1.1, neckr=1.16, tailr=1.12, legr=1.12, legl=1.0, span=1.08, chord=1.0, armr=1.05, dy=.34, wide=.92, foot=1.3, seed=193, tris=8200, tex=1024, skin=dict(cell=.12, bump=.16, stretch=.4, scute=.2, fur=1),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.62, .74, noise(P, 3.1, 5)) * (.35 + .75 * b) * (1 - u), 0, 1))
    head(L, .72, 1.14, 1.08, 1.2, -12, [], 1.0, 1.25, .62, .0); L['head']['horns'] = [H((.3, .1, .02), (.6, .2, -1), .06, .3)]; morph(L, w=[(0, 1.05), (.5, 1.0), (.8, .95), (1, 1.05)], u=[(0, 1.08), (.5, 1.05), (.75, .86), (1, .95)]); g = L['g']; g['wing']['plumas'] = True; g['wing']['fr'] = tuple(a * .7 for a in g['wing']['fr']); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); zn = g['neck'][0][2]
    def ears(c):
        HR, HS, w = c['HR'], c['HS'], 'head'
        for i in range(3 if not c['lv'] else 1): put(c, blade(c['hw']((.20 + .035 * i, .28 - .02 * i, .0 - .03 * i)), V(.38 + .12 * i, 1, -.38) @ HR, V(.35, .1, 1) @ HR, (.56 - .1 * i) * HS, .17 * HS, 5, .1, .1), 13, w)
        put(c, c['horn'](c['hw']((.38, .74, -.18)), V(.15, 1, -.2) @ HR, .03, .34, (0, .1, -.1), 4, 4), 8, w)
        R = np.random.default_rng(4)
        for i in range(46 // (1 + 2 * c['lv'])): a = .5 + 2.3 * R.random(); q = V(.36 * np.sin(a), .02 + .33 * np.cos(a), .16 + .14 * R.random()); put(c, c['horn'](c['hw'](q), V(np.sin(a), np.cos(a) - .25, -.75) @ HR, .05, (.4 + .22 * R.random()) * HS, V(0, -.12, -.05), 3, 3, .45), 8, w)
    ears.lods = 2; L['info'] = dict(fold=dict(arm=[.16, .10, -.97], fore=[-.05, .0, 1], f=[[.0, -.02, -1], [.0, -.05, -1], [-.01, -.08, -1], [-.02, -.11, -1], [-.02, -.12, -1]])); L['extra'] = [plumed((11, 12, 6), swap=True), tucked((1.36, 4.12, 1.75), (.98, 3.30, -3.9)), ears, fur(zn - 1.0, zh - .3, 260, .55, (.0, 3.0), 5, .062), fur(-2.2, zn - .8, 150, .36, (.0, 1.5), 6, .055), fringe(ze - .0, ze + 4.2, 190, .8, .055, (0, 3.14), 7, 8, .25, .45), fringe(-1.6, 1.5, 60, .5, .05, (2.5, 3.14), 8, 8, .7, .5)]
    return L

# ================================================================ 312 · DE OBSIDIANA: cuchillas de vidrio volcánico, cráneo en cuña y guadaña en la cola
@linaje
def azabache():
    L = derive(neck=1.08, rise=.02, tail=1.08, trunk=.96, girth=.86, chest=1.12, neckr=.82, tailr=.72, legr=.86, legl=1.02, span=1.14, chord=.94, armr=.96, dy=.38, wide=.86, foot=.96, seed=197, tris=8000, tex=1536, skin=dict(cell=.165, bump=.34, stretch=.6, scute=.26),
        pattern=lambda P, N, u, b, h, t: np.clip((t > .84) * .9 + .3 * b, 0, 1))
    wings3(L); L['g']['wing']['scallop'] = [.42, .4, .44]; head(L, 1.12, .8, .84, 1.06, -10, [], .9, .85, 1.0, .0); L['head']['horns'] = []; morph(L, w=[(0, 1.08), (.5, .92), (.8, .72), (1, .5)], u=[(0, 1.1), (.5, .9), (1, .55)], jw=[(0, 1.05), (.6, .85), (1, .5)]); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); b = np.array(sorted(L['body'])); top = lambda z: float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3]))
    def shard(p, d, nr, l, w, th): # hoja de vidrio de cuatro caras
        p, d = V(*p), unit(d); s = unit(np.cross(d, unit(nr))); n = np.cross(s, d); A = [p - s * w, p + n * th, p + s * w * .8, p - n * th]; M = [p + d * l * .45 - s * w * .9, p + d * l * .45 + n * th * .8, p + d * l * .45 + s * w * .62, p + d * l * .45 - n * th * .8]; T = p + d * l - s * w * .5; P, N, U, I = [], [], [], []
        for i in range(4):
            j = (i + 1) % 4
            for q, us in (((A[i], A[j], M[j], M[i]), (0, 0, .45, .45)), ((M[i], M[j], T), (.45, .45, 1))):
                f = unit(np.cross(q[1] - q[0], q[2] - q[0])); c_ = sum(q) / len(q); m = c_ - (p + d * float((c_ - p) @ d)); k = len(P); fl = f @ m < 0; f = -f if fl else f; P += list(q); N += [f] * len(q); U += [(i / 4, u) for u in us]; t_ = [(k, k + 1, k + 2)] + ([(k, k + 2, k + 3)] if len(q) > 3 else []); I += [x[::-1] for x in t_] if fl else t_
        return np.array(P), np.array(N), np.array(U), np.array(I)
    def blades(c):
        zs = np.linspace(zh - 1.5, ze + .9, 24 // (1 + c['lv']))
        for i, z in enumerate(zs): q = i / (len(zs) - 1); h_ = (.42 + .5 * np.exp(-((z - 1.0) / 1.7) ** 2)) * (1 - .45 * sm(.55, 1, q)) * (.75 + .25 * (i % 2)) * (1 + .25 * c['lv']); put(c, shard((0, top(z) - .1, z), (0, 1, -.95), (1, 0, 0), h_ * 1.35, .17, .055), 10, mid=True)
        for z, a, l in ((1.45, .72, .6), (.95, .9, .5), (.45, .75, .44), (-1.6, .8, .42), (-2.0, .6, .36)): p, d = skin_at(c, z, a, .06); put(c, shard(p, d + V(0, .2, -1.1), np.cross(d, V(0, 0, 1)), l * 1.3, .14, .05), 10)
        W = 'head'; HR, HS = c['HR'], c['HS']
        for q, d, l, w_ in (((.18, .28, .1), (.24, .32, -1), 1.15, .12), ((.3, .14, .02), (.55, .16, -1), .82, .1), ((.33, -.06, .04), (.7, -.1, -1), .5, .08), ((.27, -.24, .3), (.5, -.6, -.9), .36, .06)): put(c, shard(c['hw'](q), V(*d) @ HR, V(0, 1, .2) @ HR, l * HS, w_ * HS, .04 * HS), 10, W)
        put(c, shard(c['hw']((0, .2, .75)), V(0, .5, -1) @ HR, V(1, 0, 0) @ HR, .95 * HS, .14 * HS, .035 * HS), 10, W, True); F_, B_ = c['L']['g']['front'], c['L']['g']['hind']; E, W_ = V(*F_['E']), V(*F_['W']); put(c, shard(E + (W_ - E) * .2 + V(.08, 0, -.14), (.25, .25, -1), (1, 0, 0), .75, .13, .04), 10, 'fore_l'); put(c, shard(V(*B_['A']) + V(.05, .1, -.1), (.2, .4, -1), (1, 0, 0), .6, .11, .04), 10, 'shin_l')
        t = f"tail{sum(k.startswith('tail') for k in c['J'])}"; e = V(0, b[0][1], ze + .25); put(c, shard(e, (0, .55, -1), (1, 0, 0), 1.9, .30, .05), 10, t, True); put(c, shard(e + V(0, -.02, .35), (0, -.5, -1), (1, 0, 0), .9, .18, .04), 10, t, True); put(c, shard(e + V(.05, 0, .5), (.9, .1, -1), (0, 1, 0), .7, .14, .04), 10, t)
    blades.lods = 2; L['extra'] = [blades]; return L

# ================================================================ 313 · EMPLUMADO: alas y cuerpo de plumas, cresta y cola de quetzal
@linaje
def penacho():
    L = derive(neck=1.2, rise=.16, tail=.86, trunk=.9, girth=.86, chest=1.16, neckr=.84, tailr=.76, legr=.84, legl=1.0, span=1.14, chord=1.02, armr=.94, dy=.22, wide=.86, foot=1.02, seed=199, tris=7800, tex=1024, skin=dict(cell=.15, bump=.13, stretch=.45, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.5, .8, np.sin(P[:, 2] * 7.) * .3 + noise(P, 2.)) * (1 - h) * .8, 0, 1))
    wyvern(L, .40, .3, 1.08, 1.12, 1.1); w = L['g']['wing']; w['plumas'] = True; w['fr'] = tuple(a * .7 for a in w['fr']); head(L, 1.06, .8, .84, 1.0, -14, [], .84, 1.15, .7, .0); L['head']['horns'] = []; morph(L, w=[(0, 1), (.5, .9), (.8, .7), (1, .55)], u=[(0, 1), (.6, .9), (1, .75)], y=[(0, 0), (.8, 0), (1, -.05)], jw=[(0, 1), (.6, .75), (1, .5)]); L['side'] = []; L['ridge'] = []; ze, zh = ends(L)
    def crest(c):
        HR, HS = c['HR'], c['HS']; n = 9 if not c['lv'] else 4
        for i in range(n): q = i / (n - 1); put(c, blade(c['hw']((.03 + .05 * q, .30 - .06 * q, .42 - .5 * q)), V(.06 + .34 * q, 1.05 - .5 * q, -.55 - .7 * q) @ HR, V(1, .1, .1) @ HR, (.62 + .55 * np.sin(np.pi * (.25 + .7 * q))) * HS, .085 * HS, 6, -.12, .25), 9, 'head')
        for i in range(6 if not c['lv'] else 0): q = i / 5; put(c, blade(c['hw']((.33, .10 - .28 * q, .04 + .05 * q)), V(.8, .25 - .8 * q, -1) @ HR, V(1, 0, 1) @ HR, .42 * HS, .07 * HS, 4, .1, .25), 13, 'head')
    crest.lods = 2; L['extra'] = [plumed((12, 13, 6)), crest, lay(-1.9, zh - .75, 230, .56, .125, (0, 2.2), 5, 13, .22, curl=.14), lay(ze + .3, -1.9, 110, .56, .12, (0, 2.6), 6, 13, .2, curl=.12), tailplumes(4, 5.2, .20, .22, 9, .02, rows=10, curl=.04), tailplumes(6, 1.9, .24, .95, 9, .06, seed=8, rows=6, z=ze + .5)]
    return L

# ================================================================ 314 · SERPENTINO: río de escamas sin alas, bigotes, crin y cuatro patas cortas
@linaje
def meandro():
    L = derive(neck=1.9, rise=.02, tail=1.62, trunk=1.62, girth=.64, chest=1.0, neckr=.98, tailr=.96, legr=.62, legl=.9, span=1, chord=1, armr=1, dy=.0, wide=.95, foot=.78, seed=211, tris=9400, tex=1536, skin=dict(cell=.12, bump=.2, stretch=.72, scute=.3),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.35, .7, np.sin(P[:, 2] * 1.6 + noise(P, .8) * 3.)) * (1 - u) * .8 + .5 * b, 0, 1))
    g = L['g']; g['wing'] = None; stance(L, -1.25, .16); f = lambda z: 1.75 * float(sm(3.0, 9.0, z)); g['neck'] = [(p[0], p[1] + f(p[2]), p[2]) for p in g['neck']]; g['head'] = (0, g['head'][1] + f(g['head'][2]), g['head'][2]); L['body'] = [(z, y + f(z), a, b, c) for z, y, a, b, c in L['body']]
    for m in L['muscles']:
        if isinstance(m, Cone): m.a = m.a + V(0, f(m.a[2]), 0); m.b = m.b + V(0, f(m.b[2]), 0)
        else: m.c = m.c + V(0, f(m.c[2]), 0)
    L['folds'] = [f_ for f_ in L['folds'] if f_[0][1] < 1.6 and f_[0][0] > .9]; n = g['neck']; h = g['head']; g['neck'] = [n[0], tuple((V(*n[0]) + V(*n[1])) / 2 * V(1, 1, 1)), n[1], tuple((V(*n[1]) + V(*n[2])) / 2), n[2], n[3]]; t = g['tail']; g['tail'] = [t[0], t[1], tuple((V(*t[1]) + V(*t[2])) / 2), t[2], t[3], tuple((V(*t[3]) + V(*t[4])) / 2), t[4], t[5], t[6]]
    head(L, 1.08, .98, .96, 1.0, -10, [H((.36, .02, .06), (.8, .1, -1), .06, .42, (0, .1, 0), flat=.4), H((.35, -.12, .1), (.8, -.25, -1), .05, .34, flat=.4)], .98, 1.1, .9, 1.05); morph(L, w=[(0, 1), (.7, .95), (.9, 1.12), (1, 1.1)], u=[(0, 1), (.7, .9), (.92, 1.2), (1, 1.1)]); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); L['info'] = dict(lie=.75)
    L['extra'] = [antlers((.16, .3, .12), (.34, .7, -.75), 1.0, .07, 1, 9, 2, fork=2, up=(0, .8, 0), bend=.4), lure((.14, .02, 1.42), (1, .15, .35), 1.25, .03, (-.1, -.25, -1.5), .02, 11), lure((.12, -.02, 1.35), (.9, -.5, .2), .8, .022, (-.1, -.3, -1.2), .015, 11), fringe(ze + .4, zh - 1.0, 300, .95, .062, (0, .22), 5, 8, .75, .62, jag=.55), fringe(ze - .1, ze + .9, 50, 1.2, .05, (0, 3.1), 7, 8, .1, .4), fringe(zh - 1.6, zh - 1.0, 40, .8, .05, (.2, 2.8), 8, 8, .3, .7)]
    return L

# ================================================================ 315 · CAVERNARIO: ciego y pálido, orejas y hoja nasal de murciélago, alas anchísimas
@linaje
def grutero():
    L = derive(neck=.62, rise=.0, tail=.62, trunk=.86, girth=.92, chest=1.2, neckr=1.0, tailr=.62, legr=.7, legl=.88, span=1.24, chord=1.12, armr=1.05, dy=-.1, wide=.92, foot=1.24, seed=223, tris=7400, tex=1024, skin=dict(cell=.07, bump=.10, stretch=.8, scute=.18),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.5, .85, noise(P, 2.2, 7)) * .8, 0, 1))
    wyvern(L, .34, .26, 1.16, 1.05, 1.3); wingplan(L, [(1, .95), (1, 1.05), (1, 1.12), (.96, 1.1)], [.2, .18, .17, .2], root=-3.0); head(L, .74, 1.16, 1.1, 1.2, -8, [], 1.0, .42, .7, .0); L['head']['horns'] = []; morph(L, w=[(0, 1.05), (.6, .95), (.85, 1.0), (1, 1.12)], u=[(0, 1.1), (.6, .95), (1, 1.2)], jy=[(0, 0), (1, .03)]); L['side'] = []; ze, zh = ends(L); L['ridge'] = ridge(L, ze + .6, .6, 11, .15, .06, .13, 1.0)
    h = L['head']; h['teeth'] = h['teeth'][:0] + [((.15, -.13, .72), (.13, -.14, 1.02), 6, .15, .024, .1, -1)]; h['horns'] = [{**H((.09, -.1, 1.1), (.04, -1, .05), .034, .24, (0, 0, -.1)), 'part': 3}]
    def face(c):
        HR, HS = c['HR'], c['HS']; w = 'head'; q = lambda p, d, l, wd, r=5: put(c, blade(c['hw'](p), V(*d) @ HR, V(0, .15, 1) @ HR, l * HS, wd * HS, r, .12, .1, .16), 7, w)
        q((.0, .06, 1.17), (0, 1, .1), .34, .10); q((.09, .02, 1.16), (.6, .7, .1), .2, .07); q((.13, -.04, 1.12), (1, .1, .1), .15, .06)
    face.lods = 1; L['extra'] = [face, headfan([(.16, .32, .22), (.3, .2, .16), (.36, .04, .1), (.34, -.12, .08)], [(.30, 1.32, -.10), (.72, 1.18, -.30), (.98, .72, -.38), (.72, .08, -.24)], n=4, m=5, sc=.05, bl=-.1), fur(zh - 2.4, zh - 1.0, 70, .3, (0, 2.9), 5, .035)]
    return L

# ================================================================ 316 · DE CORAL: arrecife vivo a la espalda, hocico de caballito de mar y abanicos
@linaje
def coralino():
    L = derive(neck=1.08, rise=.1, tail=1.06, trunk=.96, girth=.92, chest=1.02, neckr=.86, tailr=.94, legr=.82, legl=.92, span=.98, chord=1.02, armr=.92, dy=.2, wide=.94, foot=1.12, seed=227, tris=8000, tex=1024, skin=dict(cell=.095, bump=.2, stretch=.9, scute=.24),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.55, .7, noise(P, 4.4, 2)) + .4 * sm(.6, .9, np.sin(P[:, 2] * 4.)) * b, 0, 1))
    head(L, 1.12, .82, .84, 1.02, -14, [], .8, 1.2, .6, .0); L['head']['horns'] = []; morph(L, w=[(0, 1.05), (.42, 1.0), (.62, .62), (.9, .6), (1, .85)], u=[(0, 1.05), (.42, 1.0), (.62, .72), (1, .8)], d=[(0, 1), (.6, .85), (1, .9)], jw=[(0, 1), (.5, .8), (.7, .6), (1, .75)]); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); b = np.array(sorted(L['body'])); t = L['g']['tail']
    def reef(c):
        R = np.random.default_rng(31); dp = max(0, 2 - c['lv'])
        for z, a, l, r in ((1.7, 0, 1.0, .11), (1.0, .3, 1.15, .12), (.3, 0, 1.2, .13), (-.4, .34, .95, .10), (-1.1, 0, .9, .10), (-1.9, .2, .7, .085), (-2.9, 0, .55, .07), (2.4, .35, .6, .07), (1.35, .75, .6, .075), (-.05, .8, .55, .07)):
            p, d = skin_at(c, z, a, .08); twig(c, p, d + V(0, .3, -.25), l * .62, r, dp, R, c['spine_w'](p[None])[0], 11, .28, 2 if c['lv'] else 3, (0, .35, 0), a == 0)
        W = c['one'](1, 'head')[0]
        for q, d, l, r in (((.15, .3, .15), (.3, .8, -.7), .62, .07), ((.27, .18, .1), (.75, .5, -.7), .5, .06), ((0, .3, .42), (0, 1, -.3), .34, .05)): twig(c, c['hw'](q), V(*d) @ c['HR'], l * c['HS'], r * c['HS'], dp, R, W, 11, .3, 2, (0, .35, 0), q[0] == 0)
        for i in range(26 if not c['lv'] else 0): # anémonas y percebes
            z = -2.4 + 4.6 * R.random(); a = .5 + 1.1 * R.random(); p, d = skin_at(c, z, a, .03); put(c, c['horn'](p, d, .085, .13, (0, 0, 0), 2, 6), 6)
    reef.lods = 2; z5, y5 = t[5][2], t[5][1]; ye = t[6][1]
    L['extra'] = [reef, fan('spine', [(.04, y5, z5), (.04, y5, z5 - .5), (.03, ye, t[6][2] - .1), (0, ye, ze + .05)], [(.95, y5 + .3, z5 - .7), (1.5, y5 + .12, z5 - 1.6), (1.15, ye + .02, ze - .9), (0, ye, ze - 1.25)], n=5, m=5, sc=.12), headfan([(.27, .14, .06), (.31, .0, .02), (.29, -.14, .04)], [(.7, .55, -.45), (.92, .05, -.62), (.66, -.4, -.4)], n=4, m=3, sc=.16), fan('spine', [(0, float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3])) - .05, z) for z in np.linspace(zh - 1.2, 2.7, 6)], [(0, float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3])) + k, z - .35) for z, k in zip(np.linspace(zh - 1.2, 2.7, 6), (.2, .5, .62, .58, .42, .2))], n=3, m=3, sc=.14, bl=0)]
    return L

# ================================================================ 317 · DE NIEBLA: serpiente alada sin patas, antenas de polilla
@linaje
def brumal():
    L = derive(neck=1.3, rise=.0, tail=1.45, trunk=1.05, girth=.62, chest=1.1, neckr=.72, tailr=.78, legr=1, legl=1, span=1.06, chord=1.2, armr=.74, dy=.0, wide=.92, foot=1, seed=229, tris=7600, tex=1024, skin=dict(cell=.075, bump=.08, stretch=.8, scute=.24),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.35, .75, np.sin(P[:, 2] * 2.2 + noise(P, 1.1) * 3.)) * (.3 + .6 * b), 0, 1))
    g = L['g']; g['front'] = g['hind'] = None; b = np.array(sorted(L['body'])); bot = lambda z: float(np.interp(z, b[:, 0], b[:, 1] - b[:, 4])); up = lambda z: 1.35 * float(sm(2.2, 6.6, z)); f = lambda z: -bot(min(z, 2.2)) + .03 + up(z); sh = lambda p: (p[0], p[1] + f(p[2]), p[2])
    for k in ('hips', 'spine1', 'chest', 'head'): g[k] = sh(g[k])
    g['neck'], g['tail'] = [sh(p) for p in g['neck']], [sh(p) for p in g['tail']]; L['body'] = [(z, y + f(z), a, c, d) for z, y, a, c, d in L['body']]; L['seat'] = sh(L['seat'])
    for m in L['muscles']:
        if isinstance(m, Cone): m.a = V(*sh(m.a)); m.b = V(*sh(m.b))
        else: m.c = V(*sh(m.c))
    L['muscles'] = [m for m in L['muscles'] if not isinstance(m, Blob)]; L['folds'] = []; dz = g['wing']['S']; movewing(L, V(-.12, f(dz[2]) - .05, 0), base=True); wingplan(L, [(.95, .9), (.98, 1.05), (.98, 1.16), (.95, 1.16)], [.10, .10, .10, .14])
    head(L, .88, .96, .9, 1.0, -8, [], .84, 1.7, .5, .0); L['head']['horns'] = []; morph(L, w=[(0, 1), (.7, .95), (1, 1.05)], u=[(0, 1.05), (.6, .95), (1, .9)]); L['side'] = []; L['ridge'] = []; ze, zh = ends(L); L['info'] = dict(lie=0)
    def feelers(c):
        HR, HS = c['HR'], c['HS']; p = V(.13, .27, .4); d = unit((.5, 1, .25)); n = 10 if not c['lv'] else 5
        for i in range(n):
            q = (i + 1) / n; o = p + d * 1.15 * q + V(.25, -.1, .25) * q * q; l = .34 * np.sin(np.pi * min(1, .18 + q * .8))
            for s in (1, -1): put(c, blade(c['hw'](o), V(s * .9, .35, -.35 * s) @ HR, V(0, -.3, 1) @ HR, l * HS, .035 * HS, 3, .15, .3), 13, 'head')
        put(c, c['horn'](c['hw'](p), d @ HR, .035 * HS, 1.35 * HS, V(.2, -.08, .2) @ HR, 7, 4), 2, 'head')
    feelers.lods = 1; L['extra'] = [feelers, fringe(zh - 2.6, zh - .9, 90, .5, .04, (0, 1.5), 5, 8, .4, .6), fan('spine', [(.05, g['tail'][5][1], g['tail'][5][2]), (.04, g['tail'][6][1], g['tail'][6][2]), (0, g['tail'][6][1], ze + .1)], [(1.25, g['tail'][5][1] + .1, g['tail'][5][2] - 1.4), (1.2, g['tail'][6][1] + .05, ze - 1.3), (0, g['tail'][6][1], ze - 1.0)], n=6, m=5, sc=.12)]
    return L

# ================================================================ 318 · ANCESTRAL: enorme y gastado, barba de púas, papada, musgo y diez cuernos
@linaje
def arcano():
    L = derive(neck=1.24, rise=.1, tail=1.18, trunk=1.06, girth=1.2, chest=1.1, neckr=1.16, tailr=1.14, legr=1.18, legl=1.0, span=1.16, chord=1.12, armr=1.12, dy=.34, wide=.98, foot=1.14, seed=233, tris=9000, tex=1536, skin=dict(cell=.15, bump=.26, stretch=.7, scute=.3),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.45, .7, noise(P, 1.1, 9)) * (.3 + .8 * b) + .5 * (t > .88), 0, 1))
    head(L, 1.06, 1.12, 1.1, 1.24, -16, [H((.17, .34, .12), (.24, .5, -1), .14, 1.55, (.25, -.35, .15), seg=11, s=9), H((.29, .26, .06), (.6, .42, -1), .11, 1.2, (.1, -.1, .3), seg=9, s=8), H((.36, .1, .02), (.85, .1, -1), .09, .9, (0, .1, .3), seg=8), H((.38, -.08, .03), (.9, -.2, -1), .075, .66, (0, .1, .2)), H((.33, -.26, .1), (.7, -.6, -.8), .06, .5, bone='jaw'), H((0, .33, .3), (0, .9, -.9), .08, .5), H((.25, .32, .55), (.45, .85, -.55), .07, .34)] + [H((.06 + .05 * (i % 2), -.36, .5 + .17 * i), (.15 + .1 * (i % 2), -1, -.4), .045, .42 + .13 * (i % 3), (0, 0, -.15), bone='jaw') for i in range(6)], 1.12, .9, 1.0, 1.2)
    L['folds'] += [((.0, L['g']['neck'][1][1] - .7, L['g']['neck'][1][2] + .2), (0, .5, .86), 1.1, 11, .035), ((0, L['g']['neck'][2][1] - .6, L['g']['neck'][2][2] + .2), (0, .5, .86), .9, 12, .03), ((.8, L['g']['chest'][1], 1.5), (0, .3, 1), .8, 12, .018)]; n = L['g']['neck']; L['muscles'] += [Cone((0, n[0][1] - .55, n[0][2] + .1), (0, n[2][1] - .5, n[2][2] + .3), .34, .22, .18, 'neck2'), Cone((0, n[2][1] - .5, n[2][2] + .3), (0, n[3][1] - .42, n[3][2] + .3), .22, .14, .14, 'neck4')]; L['g']['wing']['scallop'] = [.28, .3, .26, .36]
    ze, zh = ends(L); L['side'] = []; L['ridge'] = ridge(L, ze + 1.2, zh - 1.2, 34, .44, .1, .28, .75, jag=.35); L['extra'] = [fringe(-2.6, 2.6, 150, .24, .035, (.1, 1.0), 5, 11, .5, .8), studs(ze + 1.4, -2.6, 9, (1.15,), .4, .1, 2, prof=lambda q: 1 - .5 * q, lean=.8), tailplumes(1, .01, .01)] ; L['extra'].pop(); return L

# ================================================================ 320 · COLOSAL: una montaña que camina; cuello larguísimo y peñascos en el lomo
@linaje
def cordal():
    L = derive(neck=1.55, rise=.16, tail=1.2, trunk=1.06, girth=1.42, chest=1.0, neckr=1.0, tailr=1.4, legr=1.5, legl=1.04, span=1.42, chord=1.3, armr=1.3, dy=.52, wide=1.02, foot=1.06, seed=239, tris=9400, tex=1536, skin=dict(cell=.22, bump=.32, stretch=.75, scute=.42),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.4, .7, noise(P, .9, 4)) * (.35 + .7 * b), 0, 1))
    head(L, .92, 1.16, 1.04, 1.06, -12, [H((.24, .3, .1), (.45, .55, -1), .12, .55, s=8), H((.35, .12, .04), (.85, .2, -.8), .1, .4), H((0, .24, 1.0), (0, 1, -.1), .1, .22, s=7)], 1.14, .7, .7, 1.25); g = L['g']
    for F in (g['front'], g['hind']): F['toes'] = [(a * .8, .62) for a, s in F['toes'] if abs(a) < 90]; F['tr'] *= 1.25; F['claw'] = (F['claw'][0] * .7, 1.2)
    ze, zh = ends(L); L['side'] = []; L['ridge'] = ridge(L, ze + 1.4, -3.0, 13, .5, .2, .4, .5); b = np.array(sorted(L['body'])); top = lambda z: float(np.interp(z, b[:, 0], b[:, 1] + b[:, 3]))
    def crags(c):
        R = np.random.default_rng(17)
        for i, (z, a, l, r) in enumerate([(2.5, 0, .7, .3), (1.7, 0, 1.25, .46), (.7, 0, 1.75, .58), (-.4, 0, 1.45, .52), (-1.5, 0, 1.1, .44), (-2.4, 0, .75, .34), (1.3, .5, 1.0, .40), (.2, .55, 1.2, .44), (-.9, .5, .95, .38), (-1.9, .5, .6, .3), (.8, .95, .6, .3), (-.4, .98, .62, .3)]): p, d = skin_at(c, z, a, .3); w = c['spine_w'](p[None])[0]; g_ = prism(p, d + V(R.normal() * .12 * (a > 0), .5, -.22 + R.normal() * .1), r, l + .3, 6 if not c['lv'] else 5, .34, 1.35, R.random() * 6); put(c, g_, 6, w, a == 0); (not c['lv']) and put(c, prism(p + V(.18 * (a > 0), 0, .4), d + V(0, .3, .2), r * .55, l * .5 + .2, 5, .4, 1.3, 1.), 6, w, a == 0)
    crags.lods = 2; L['extra'] = [crags, fringe(-3.4, 3.4, 230, .34, .045, (.0, 1.15), 5, 11, .5, .9)]
    return L
