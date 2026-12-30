"""Medidas de cada linaje. Metros; x = izquierda, y = arriba, z = hacia delante. Solo se define el lado izquierdo."""
import numpy as np
from sculpt import Cone, Blob, V

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(P, f, s=0.):
    x, y, z = (P * f + s).T
    return (np.sin(x * 1.7 + np.sin(y * 1.3 + 2.1 * np.sin(z * .7))) + np.sin(y * 2.1 + np.sin(z * 1.9 + 1.7 * np.sin(x * .9))) + np.sin(z * 1.6 + np.sin(x * 2.3 + 1.9 * np.sin(y * 1.1)))) / 6 + .5

def leg_muscles(F, k=1.):
    """Masas de la pata delantera: tríceps, bíceps, extensor y antebrazo."""
    S, E, W = V(*F['S']), V(*F['E']), V(*F['W']); d = E - S; g = W - E
    return [Cone(S + V(.05, .05, -.38 * k), E + V(0, .12, -.12), .3 * k, .17 * k, .09, 'arm'), Cone(S + d * .12 + V(.06, 0, .2 * k), E + V(0, .02, .16 * k), .22 * k, .12 * k, .07, 'arm'),
            Blob(E + g * .24 + V(.06 * k, 0, .03), (.17 * k, .36 * k, .2 * k), k=.06, bone='fore'), Blob(E + g * .2 + V(-.06 * k, 0, -.08 * k), (.13 * k, .3 * k, .16 * k), k=.05, bone='fore'), Blob(E + V(0, .02, -.1 * k), (.13 * k,) * 3, k=.05, bone='fore')]
def hind_muscles(B, k=1.):
    """Muslo en dos vientres, gemelo, rodilla y corvejón."""
    H, N, A = V(*B['H']), V(*B['N']), V(*B['A'])
    return [Blob(H + (N - H) * .34 + V(.1 * k, .05, .16 * k), (.3 * k, .74 * k, .44 * k), k=.09, bone='thigh'), Blob(H + (N - H) * .42 + V(.06 * k, -.14 * k, -.34 * k), (.28 * k, .66 * k, .4 * k), k=.08, bone='thigh'),
            Blob(N + (A - N) * .26 + V(.03 * k, .06 * k, -.08 * k), (.19 * k, .36 * k, .3 * k), k=.07, bone='shin'), Blob(N + V(.03, .02, .1 * k), (.17 * k, .2 * k, .17 * k), k=.06, bone='shin'), Blob(A + V(0, .04, -.07 * k), (.12 * k, .17 * k, .14 * k), k=.05, bone='foot')]

def lift(L, dy, wide=1.):
    """Levanta el cuerpo sobre las patas (alarga las extremidades) y ajusta el ancho del tronco."""
    up = lambda p, k=1.: (p[0], p[1] + dy * k, p[2]); g = L['g']
    for k in ('hips', 'spine1', 'chest', 'head'): g[k] = up(g[k])
    g['neck'], g['tail'] = [up(p) for p in g['neck']], [up(p, 1 - .12 * i) for i, p in enumerate(g['tail'])]
    zt = [p[2] for p in g['tail']]; kt = lambda z: 1. if z > zt[0] else float(np.interp(-z, [-q for q in zt], [1 - .12 * i for i in range(len(zt))]))
    L['body'] = [(z, y + dy * kt(z), rx * wide, a, b) for z, y, rx, a, b in L['body']]
    for m in L['muscles']:
        if isinstance(m, Cone): m.a = m.a + V(0, dy * kt(m.a[2]), 0); m.b = m.b + V(0, dy * kt(m.b[2]), 0)
        else: m.c = m.c + V(0, dy, 0)
    L['folds'] = [(up(c, min(1, c[1] / 2.4)), a, r, f, am) for c, a, r, f, am in L['folds']]; w = g['wing']
    for k in ('S', 'E', 'W'): w[k] = up(w[k])
    w['F'] = [(up(a), up(b)) for a, b in w['F']]; w['root'] = [up(p) for p in w['root']]
    for m in w['m']:
        if isinstance(m, Cone): m.a, m.b = m.a + V(0, dy, 0), m.b + V(0, dy, 0)
        else: m.c = m.c + V(0, dy, 0)
    L['seat'] = up(L['seat']); return L

# ------------------------------------------------------------------ CANTILERO: macizo, de roca
def cantilero():
    front = dict(S=(.86, 2.86, 1.6), E=(1.14, 1.86, .88), W=(1.1, .8, 1.36), K=(1.12, .25, 1.68), r=[(.45, .28), (.285, .17), (.18, .165)], toes=[(-46, .9), (-15, 1.05), (14, 1.1), (44, .95), (176, .55)], tr=.135, tl=.66, claw=(.42, 1.)); front['m'] = leg_muscles(front, 1.05)
    hind = dict(H=(.72, 2.7, -1.7), N=(1.18, 1.96, -.82), A=(1.12, 1.0, -2.16), B=(1.14, .26, -1.7), r=[(.58, .37), (.35, .17), (.185, .17)], toes=[(-36, .92), (-8, 1.08), (20, 1.08), (48, .9), (178, .5)], tr=.14, tl=.7, claw=(.4, 1.)); hind['m'] = hind_muscles(hind, 1.)
    wing = dict(S=(.86, 3.46, .95), E=(2.6, 3.86, -.3), W=(5., 4.06, 1.08), r=[(.42, .26), (.27, .17)], thumb=dict(d=(.3, .66, .7), l=.6, r=.15, claw=(1.05, 1.2)),
        m=[Cone((1., 3.74, 1.05), (2.15, 4.02, .16), .29, .16, .08, 'wing'), Cone((1.15, 3.38, .52), (2.35, 3.66, -.3), .29, .15, .08, 'wing'), Cone((2.62, 4.07, -.1), (3.95, 4.2, .62), .21, .11, .06, 'wfore'), Cone((2.75, 3.7, -.24), (4.1, 3.86, .5), .19, .1, .06, 'wfore'), Blob((2.62, 3.9, -.4), (.26, .24, .28), k=.07, bone='wfore')],
        F=[((7.9, 4.24, .62), (10.6, 3.96, -1.25)), ((7.35, 4.18, -.95), (9.35, 3.8, -3.6)), ((6.45, 4.1, -1.75), (7.5, 3.7, -4.75)), ((5.3, 4.0, -1.95), (5.35, 3.6, -5.0))], fr=(.115, .036), tipclaw=.3, scallop=[.2, .19, .17, .3], billow=.34, root=[(.74, 3.22, .62), (.62, 2.92, -2.15)], front=(-.05, 0, .62))
    return dict(seed=11, tris=8200, tex=1536, skin=dict(cell=.118, bump=.17, stretch=.8, scute=.27), seat=(0, 3.86, 1.5),
        g=dict(hips=(0, 2.52, -1.5), spine1=(0, 2.64, -.45), chest=(0, 2.8, .72), neck=[(0, 3.18, 2.05), (0, 3.52, 2.78), (0, 3.86, 3.46), (0, 4.12, 4.1)], head=(0, 4.26, 4.66), tail=[(0, 2.42, -2.5), (0, 2.24, -3.6), (0, 2.06, -4.75), (0, 1.9, -5.9), (0, 1.79, -7.0), (0, 1.7, -8.1), (0, 1.63, -9.1)], front=front, hind=hind, wing=wing),
        body=[(-10.1, 1.6, .04, .045, .045), (-9.1, 1.63, .095, .1, .095), (-8.0, 1.7, .15, .165, .15), (-6.8, 1.8, .2, .23, .2), (-5.6, 1.93, .27, .31, .27), (-4.4, 2.09, .36, .41, .37), (-3.3, 2.27, .49, .53, .49), (-2.4, 2.44, .65, .64, .62), (-1.6, 2.55, .8, .72, .78), (-.7, 2.62, .82, .74, .88), (.2, 2.7, .97, .8, 1.02), (1., 2.82, 1.08, .92, 1.14), (1.7, 3.0, 1.0, .92, 1.08), (2.3, 3.28, .8, .78, .88), (2.9, 3.58, .62, .62, .68), (3.5, 3.88, .52, .53, .57), (4.1, 4.12, .46, .47, .5), (4.7, 4.27, .4, .4, .42)],
        muscles=[Blob((.42, 2.42, 1.9), (.44, .7, .52), k=.12, bone='chest'), Cone((.26, 2.2, 1.7), (.28, 2.05, .4), .38, .32, .14, 'chest'), Blob((.82, 2.86, 1.38), (.32, .76, .5), k=.09, bone='chest'), Blob((.86, 2.98, .72), (.34, .56, .42), k=.09, bone='chest'), Cone((.7, 2.75, .7), (.5, 2.45, -.9), .5, .36, .12, 'spine1'),
            Cone((.36, 3.5, 1.3), (.8, 3.56, .9), .42, .38, .13, 'chest'), Cone((.2, 3.62, 1.9), (.5, 3.62, 1.1), .4, .38, .12, 'chest'), Cone((.26, 3.42, .5), (.28, 3.12, -1.4), .3, .26, .12, 'spine1'), Cone((.42, 2.35, -2.1), (.3, 2.2, -3.9), .42, .24, .1, 'tail1'), Cone((.2, 2.75, -2.1), (.12, 2.34, -4.6), .3, .18, .08, 'tail1'),
            Cone((.4, 3.05, 2.2), (.27, 4.02, 4.2), .3, .19, .07, 'neck2'), Cone((.24, 3.72, 2.3), (.17, 4.42, 4.2), .3, .19, .07, 'neck2'), Cone((.1, 2.75, 2.35), (.08, 3.82, 4.45), .34, .2, .08, 'neck2'), Blob((.62, 2.5, -1.9), (.3, .5, .5), k=.12, bone='hips')],
        folds=[((1.3, 1.62, .98), (.1, .8, .6), .3, 34, .006), ((1.36, .74, 1.36), (0, 1, .2), .2, 46, .005), ((1.18, 1.62, -1.05), (0, .8, -.6), .34, 30, .007), ((1.14, .9, -2.05), (0, 1, 0), .2, 44, .005), ((.62, 3.3, 2.3), (0, .5, .86), .7, 20, .011), ((.55, 3.7, 3.3), (0, .4, .9), .6, 22, .008), ((2.6, 3.85, -.3), (.8, 0, -.5), .35, 34, .006), ((.8, 2.0, -.2), (0, .2, 1), .8, 13, .012)],
        ridge=[(z, h, w, l, .7, 'plate') for z, h, w, l in [(4.35, .2, .075, .17), (3.95, .27, .09, .2), (3.5, .32, .1, .23), (3.05, .36, .11, .26), (2.55, .38, .12, .28), (.55, .34, .12, .28), (.1, .33, .12, .28), (-.35, .32, .12, .28), (-.8, .33, .12, .28), (-1.25, .35, .12, .28), (-1.7, .36, .12, .29), (-2.2, .37, .12, .29), (-2.7, .36, .115, .28), (-3.2, .35, .11, .27), (-3.7, .33, .105, .26), (-4.25, .31, .1, .25), (-4.8, .29, .09, .24), (-5.35, .27, .085, .22), (-5.9, .25, .08, .2), (-6.5, .22, .07, .19), (-7.1, .2, .06, .17), (-7.7, .18, .055, .16)]],
        side=[(-8.35, .5, .5, .06, .7), (-8.85, .5, .52, .055, .8), (-9.3, .4, .46, .05, .9), (-9.7, .3, .36, .04, 1.1)],
        pattern=lambda P, N, u, b, h, t: .55 * sm(.35, .8, noise(P, 1.5)) + .5 * b * sm(.3, .75, noise(P, 3.1, 4)) + .15 * t,
        head=dict(size=1.1, pitch=-13, len=1.62, hinge=(0, -.1, .27),
            skull=[(-.25, .02, .36, .36, .36), (.1, .07, .385, .31, .3), (.4, .075, .355, .25, .26), (.62, .05, .3, .2, .225), (.9, .0, .235, .155, .17), (1.2, -.035, .195, .135, .13), (1.42, -.045, .175, .135, .115), (1.55, -.06, .13, .11, .09), (1.61, -.07, .07, .06, .06)],
            add=[Cone((.21, .275, .42), (.265, .215, .74), .095, .062, .04), Cone((.2, .29, .42), (.25, .33, .08), .1, .13, .06), Blob((.3, .03, .5), (.085, .1, .2), k=.05), Cone((.29, -.02, .8), (.35, -.06, .34), .062, .12, .05), Blob((.31, -.1, .2), (.14, .24, .25), k=.06), Cone((0, .235, .6), (0, .12, 1.3), .06, .045, .05), Cone((.09, .17, .8), (.085, .095, 1.36), .045, .05, .04), Blob((.095, .055, 1.44), (.072, .062, .1), k=.03), Cone((.205, -.115, .72), (.15, -.145, 1.38), .055, .05, .035), Blob((0, -.02, 1.56), (.075, .09, .06), k=.04), Cone((.17, .06, .84), (.16, .0, 1.2), .05, .045, .04), Cone((.33, .12, .1), (.34, -.05, -.12), .1, .12, .07)],
            cut=[Blob((0, -.3, 1.0), (.155, .16, .72), k=.03), Blob((.305, .142, .62), (.075, .062, .088), k=.03), Blob((.145, .062, 1.5), (.034, .024, .05), k=.02), Blob((0, -.42, .55), (.2, .2, .5), k=.03)],
            jaw=[(.02, -.2, .27, .14, .16), (.3, -.235, .285, .1, .15), (.6, -.25, .25, .07, .125), (.95, -.255, .2, .055, .105), (1.25, -.25, .17, .055, .1), (1.42, -.245, .13, .055, .09), (1.5, -.245, .07, .04, .05)],
            jadd=[Cone((.255, -.24, .35), (.2, -.25, .9), .07, .05, .04), Cone((0, -.33, .5), (0, -.33, 1.35), .07, .06, .05), Blob((.0, -.3, 1.38), (.09, .09, .1), k=.04), Blob((.27, -.2, .16), (.09, .15, .17), k=.05)],
            jcut=[Blob((0, -.12, .95), (.125, .1, .58), k=.03)],
            eye=((.266, .148, .615), .092, (.88, .1, .34)), lip=.012,
            teeth=[((.196, -.14, .74), (.125, -.158, 1.46), 12, .098, .023, .14, -1), ((.05, -.15, 1.545), (.012, -.15, 1.57), 2, .1, .02, .02, -1)], jteeth=[((.168, -.21, .8), (.098, -.205, 1.4), 9, .085, .02, .1, 1), ((.045, -.2, 1.45), (.012, -.2, 1.465), 2, .1, .02, .0, 1)],
            tongue=[((0, -.235, .42), (0, -.225, 1.25), .1, .034)],
            horns=[dict(p=(.225, .3, .1), d=(.24, .3, -1), r=.125, l=1.35, b=(.02, -.02, 0), seg=9, s=9), dict(p=(.33, .16, .02), d=(.5, .16, -1), r=.085, l=.72, b=(0, .06, 0)), dict(p=(.37, -.02, .02), d=(.62, -.02, -1), r=.065, l=.5, b=(0, .05, 0)), dict(p=(.36, -.2, .08), d=(.58, -.3, -1), r=.05, l=.36, b=(0, .04, 0)), dict(p=(.25, .24, .76), d=(.35, .75, -.5), r=.04, l=.15), dict(p=(.24, .31, .52), d=(.35, .8, -.55), r=.05, l=.2), dict(p=(.09, .12, 1.34), d=(.1, .9, -.35), r=.035, l=.1), dict(p=(0.0, .17, 1.05), d=(0, 1, -.4), r=.04, l=.1), dict(p=(.18, -.3, .5), d=(.4, -.7, -.5), r=.035, l=.17, bone='jaw'), dict(p=(.13, -.33, .85), d=(.3, -.8, -.4), r=.03, l=.13, bone='jaw'), dict(p=(.05, -.37, 1.33), d=(.15, -.9, .1), r=.035, l=.17, bone='jaw')]))

# ------------------------------------------------------------------ los demás linajes parten de la misma anatomía, estirada y con cabeza, alas y remates propios
from copy import deepcopy
def derive(neck=1., rise=0., tail=1., trunk=1., girth=1., chest=1., neckr=1., tailr=1., legr=1., legl=1., span=1., chord=1., armr=1., wingup=0., dy=.34, wide=.93, foot=1., **over):
    L = cantilero(); g = L['g']; b = np.array(sorted(p[:2] for p in L['body'])); cy = lambda z: float(np.interp(z, b[:, 0], b[:, 1])); Z0, Z1 = -2.3, 1.95
    mz = lambda z: Z1 * trunk + (z - Z1) * neck if z > Z1 else Z0 * trunk + (z - Z0) * tail if z < Z0 else z * trunk
    def k(z): a, c = float(sm(Z1 - .5, Z1 + .9, z)), float(sm(0, 1.4, Z0 + .5 - z)); return (girth * (1 - a - c) + neckr * a + tailr * c) * (1 + (chest - 1) * float(np.exp(-((z - 1.15) / 1.15) ** 2)))
    my = lambda z: rise * max(0., z - Z1)
    def m(p, r=None): x, y, z = [float(q) for q in p]; q = k(z); c = cy(z); return (x * q, c + (y - c) * q + my(z), mz(z))
    for n in ('hips', 'spine1', 'chest', 'head'): g[n] = m(g[n])
    g['neck'], g['tail'] = [m(p) for p in g['neck']], [m(p) for p in g['tail']]
    L['body'] = [(mz(z), y + my(z), rx * k(z), t * k(z), bb * k(z)) for z, y, rx, t, bb in L['body']]
    for q in L['muscles']:
        if isinstance(q, Cone): ka, kb = k(q.a[2]), k(q.b[2]); q.a, q.b, q.r0, q.r1 = V(*m(q.a)), V(*m(q.b)), q.r0 * ka, q.r1 * kb
        else: kk = k(q.c[2]); q.c, q.r = V(*m(q.c)), q.r * kk
    L['folds'] = [(m(c) if c[1] > 1.9 else (c[0] * girth, c[1], mz(c[2])), a, r, f, am) for c, a, r, f, am in L['folds']]
    L['ridge'] = [(mz(z), h, w, l, ln, kd) for z, h, w, l, ln, kd in L['ridge']]; L['side'] = [(mz(z), x, h, r, o) for z, x, h, r, o in L['side']]; L['seat'] = m(L['seat'])
    for n, ks, mus in (('front', ('S', 'E', 'W', 'K'), leg_muscles), ('hind', ('H', 'N', 'A', 'B'), hind_muscles)):
        F = g[n]; S = F[ks[0]]; S2 = m(S); kl = S2[1] / S[1] * legl; S2 = (S2[0], S2[1] * 1., S2[2]); lx = S2[0] - S[0]
        P = {q: (F[q][0] + lx, F[q][1] * (kl if F[q][1] > .5 else 1), S2[2] + (F[q][2] - S[2]) * (1 + (kl - 1) * .6)) for q in ks[1:]}; F.update(P); F[ks[0]] = S2
        F['r'] = [(a * legr, c * legr) for a, c in F['r']]; F['tr'] *= foot * legr ** .5; F['tl'] *= foot; F['claw'] = (F['claw'][0] * foot, F['claw'][1]); F['m'] = mus(F, (1.05 if n == 'front' else 1.) * legr)
    w = g['wing']; S = V(*w['S']); S2 = V(*m(S)) + V(0, wingup, 0); q = lambda p: tuple(S2 + (V(*p) - S) * V(span, 1., chord))
    for a in ('E', 'W'): w[a] = q(w[a])
    w['F'] = [(q(a), q(c)) for a, c in w['F']]; w['root'] = [m(p) for p in w['root']]
    for c in w['m']:
        if isinstance(c, Cone): c.a, c.b, c.r0, c.r1 = V(*q(c.a)), V(*q(c.b)), c.r0 * armr, c.r1 * armr
        else: c.c, c.r = V(*q(c.c)), c.r * armr
    w['S'] = tuple(S2); w['r'] = [(a * armr, c * armr) for a, c in w['r']]; w['fr'] = tuple(a * armr for a in w['fr'])
    for a in over: L[a] = over[a]
    return lift(L, dy, wide)

def head(L, len_=1., wid=1., hei=1., size=1.1, pitch=-13, horns=(), jawk=1., eye=1., teeth=1., brow=1.):
    """Cambia las proporciones de la cabeza y le pone sus propios cuernos."""
    h = L['head']; s = V(wid, hei, len_); p3 = lambda p: tuple(float(a) for a in V(*p) * s); rk = (wid + hei) / 2
    h['skull'] = [(z * len_, y * hei, rx * wid, a * hei, b * hei) for z, y, rx, a, b in h['skull']]; h['jaw'] = [(z * len_, y * hei, rx * wid * jawk, a * hei * jawk, b * hei * jawk) for z, y, rx, a, b in h['jaw']]
    for n in ('add', 'cut', 'jadd', 'jcut'):
        for q in h[n]:
            if isinstance(q, Cone): q.a, q.b, q.r0, q.r1 = q.a * s, q.b * s, q.r0 * rk * (brow if n == 'add' else 1), q.r1 * rk * (brow if n == 'add' else 1)
            else: q.c, q.r = q.c * s, q.r * s
    for n in ('teeth', 'jteeth'): h[n] = [(p3(a), p3(b), c, d * teeth, e * teeth ** .5, f, o) for a, b, c, d, e, f, o in h[n]]
    h['tongue'] = [(p3(a), p3(b), r * wid, q) for a, b, r, q in h['tongue']]; e = h['eye']; h['eye'] = (p3(e[0]), e[1] * eye, e[2]); h['hinge'] = p3(h['hinge']); h['len'] *= len_; h['size'], h['pitch'] = size, pitch
    keep = [q for q in h['horns'] if q['l'] < .3 and q.get('bone') is None]; h['horns'] = [{**q, 'p': p3(q['p'])} for q in list(horns) + (keep if brow >= 1 else [])]; return L

H = lambda p, d, r, l, b=(0, 0, 0), **k: dict(p=p, d=d, r=r, l=l, b=b, **k)

# --- remates de membrana: abanico de cola, aletas y golas -------------------------------------------
def fan(bones, base, tips, uv=(.003, .003, .497, .997), n=6, m=4, sc=.14, bl=.05, both=True):
    """Membrana entre varillas: `base` y `tips` son listas de puntos emparejados."""
    def run(c):
        V_, B, T = c['V'], np.array(base, np.float32), np.array(tips, np.float32); K = len(B) - 1
        for i in range(K):
            def Pf(s, t, i=i): k = sc * np.sin(np.pi * s); a = B[i] * (1 - s)[:, None] + B[i + 1] * s[:, None]; b = T[i] * (1 - s)[:, None] + T[i + 1] * s[:, None]; p = a + (b - a) * (t * (1 - k))[:, None]; p[:, 1] -= bl * np.sin(np.pi * s) * np.sin(np.pi * t); return p
            wf = (lambda s, t, i=i: c['spine_w'](Pf(s, t * .0, i))) if bones == 'spine' else (lambda s, t: c['one'](len(s), bones))
            c['sheet'](Pf, wf, n, m, False, uv)
        for i in range(K + 1):  # varillas
            d = T[i] - B[i]; l = float(np.linalg.norm(d)); q = c['horn'](B[i], d, .03 + .012 * l, l * 1.03, (0, 0, 0), 4, 4); w = c['spine_w'](np.repeat(B[i][None], len(q[0]), 0)) if bones == 'spine' else c['one'](len(q[0]), bones); c['hard'].add(q[0], q[1], q[2], q[3], w, 7)
    return run
def headfan(base, tips, bone='head', **k):
    def run(c): fan(bone, [c['hw'](p) for p in base], [c['hw'](p) for p in tips], **k)(c)
    return run
def fur(z0, z1, n, ln, spread=(.15, 2.9), seed=5, r=.05, back=1.):
    """Mechones finos sobre cuello, hombros o cola."""
    def run(c):
        R = np.random.default_rng(seed); f, bz = c['f'], c['bz']
        for _ in range(n):
            z = z0 + (z1 - z0) * R.random(); a = spread[0] + (spread[1] - spread[0]) * R.random(); cy = np.interp(z, bz[:, 0], bz[:, 1]); d = np.array([np.sin(a), np.cos(a), 0], np.float32); p = np.array([0, cy, z], np.float32); t = .1
            for _ in range(26):
                e = f.at((p + d * t)[None])[0]
                if e > -.004: break
                t += max(.012, -e * .8)
            q = p + d * (t - .05); l = ln * (.6 + .7 * R.random()); g = c['horn'](q, d * .55 + np.array([R.normal() * .12, -.12 - .25 * R.random(), -1.05 * back], np.float32), r * (.7 + .6 * R.random()), l, (0, -.35 * l, 0), 2, 3, .45); c['hard'].add(g[0], g[1], g[2], g[3], c['spine_w'](np.repeat(q[None], len(g[0]), 0)), 8)
    return run

# --- VELO: ligero, alas muy largas, cola en abanico ---------------------------------------------------
def velo():
    L = derive(neck=1.42, rise=.1, tail=1.12, trunk=.94, girth=.76, chest=1.06, neckr=.68, tailr=.68, legr=.7, legl=1.04, span=1.42, chord=1.12, armr=.8, dy=.42, wide=.86, foot=.86, seed=23, tris=7800, tex=1536, skin=dict(cell=.084, bump=.12, stretch=.9, scute=.2),
        pattern=lambda P, N, u, b, h, t: np.clip(b * (.5 + .6 * np.sin(P[:, 2] * 4.2 + noise(P, 1.4) * 5.) ** 3) + .7 * h * sm(.5, .8, noise(P, 5.)), 0, 1))
    L['ridge'] = [(z, h * .5, w * .7, l * .9, 1.1, 'plate') for z, h, w, l, a, kd in L['ridge']]; L['side'] = []
    head(L, 1.1, .8, .86, 1.0, -10, [H((.16, .27, .06), (.12, .2, -1), .075, 1.25, (0, .3, 0), seg=9), H((.27, .1, .0), (.4, .05, -1), .05, .62, (0, .1, 0)), H((.02, .3, .3), (0, .8, -.9), .035, .3)], .92, 1.18, .8, .85)
    z = L['g']['tail']; y6, z6 = z[5][1], z[5][2]; ye, ze = z[6][1], L['body'][0][0] if L['body'][0][0] < 0 else L['body'][-1][0]; y6 = float(y6)
    L['extra'] = [fan('spine', [(.05, y6, z6 + .1), (.05, y6 - .02, z6 - .5), (.04, ye, z[6][2] - .1), (.0, ye, ze + .1)], [(1.1, y6 + .12, z6 - 1.0), (1.35, y6 + .06, z6 - 1.9), (.95, ye + .03, ze - 1.0), (.0, ye, ze - 1.45)], n=5, m=5, sc=.1), headfan([(.26, .12, .05), (.3, -.02, .0), (.28, -.16, .02)], [(.62, .42, -.62), (.74, .02, -.78), (.55, -.32, -.6)], n=4, m=3, sc=.22)]
    L['g']['wing']['scallop'] = [.16, .15, .15, .26]; return L

# --- FRAGUÓN: pecho enorme, placas gruesas, corona de cuernos -----------------------------------------
def fraguon():
    L = derive(neck=.94, rise=-.02, tail=.9, trunk=1.03, girth=1.12, chest=1.13, neckr=1.2, tailr=1.12, legr=1.16, legl=.98, span=.96, chord=1.06, armr=1.2, dy=.36, wide=.95, foot=1.12, seed=37, tris=8400, tex=1536, skin=dict(cell=.16, bump=.24, stretch=.6, scute=.34),
        pattern=lambda P, N, u, b, h, t: np.clip(.85 * b * sm(.3, .7, noise(P, 2.2)) + .3 * h, 0, 1))
    L['ridge'] = [(z, h * 1.55, w * 1.35, l * 1.25, .5, 'plate') for z, h, w, l, a, kd in L['ridge']]; L['side'] = [(z, .5, .7, .1, .55) for z in (-3.0, -3.7, -4.4, -5.1, -5.8, -6.5)] + [(z, .4, .55, .085, .9) for z in (-7.2, -7.8, -8.3)]
    head(L, .92, 1.16, 1.14, 1.2, -16, [H((.2, .33, .12), (.3, .62, -1), .15, 1.15, (0, .12, .16), seg=9, s=9), H((.32, .24, .06), (.62, .42, -1), .125, .95, (0, .12, .1), s=8), H((.38, .06, .02), (.85, .14, -1), .105, .78, (0, .1, .06)), H((.38, -.1, .04), (.92, -.12, -.95), .085, .6, (0, .06, 0)), H((.34, -.26, .1), (.8, -.42, -.9), .07, .46), H((0, .34, .1), (0, .85, -1), .11, .72, (0, .05, .1)), H((0, .3, .42), (0, 1, -.6), .075, .34), H((0, .14, 1.36), (0, 1, .12), .075, .36, (0, 0, -.12)), H((.24, .3, .56), (.4, .9, -.5), .07, .3), H((.24, -.32, .62), (.5, -.8, -.4), .055, .28, bone='jaw'), H((.19, -.34, .95), (.4, -.9, -.3), .05, .24, bone='jaw'), H((.08, -.37, 1.32), (.2, -.95, .15), .05, .26, bone='jaw')], 1.12, .95, 1.15, 1.2)
    return L

# --- NIVAL: pelaje entre escamas, patas anchas, cuernos de carnero ------------------------------------
def nival():
    L = derive(neck=1.06, rise=.06, tail=1.02, trunk=1., girth=1.02, chest=1.06, neckr=1.04, tailr=1.05, legr=1.12, legl=1.02, span=1.08, chord=1.04, armr=1.02, dy=.36, wide=.94, foot=1.26, seed=41, tris=8200, tex=1536, skin=dict(cell=.1, bump=.1, stretch=.8, scute=.22),
        pattern=lambda P, N, u, b, h, t: np.clip(.8 * b * sm(.35, .65, noise(P, 1.8, 3)) + .35 * sm(.55, .8, noise(P, 6.)), 0, 1))
    L['ridge'] = [(z, h * .42, w * .8, l, 1.2, 'plate') for z, h, w, l, a, kd in L['ridge'] if z < .5]; L['side'] = []
    head(L, .86, 1.08, 1.04, 1.14, -14, [H((.24, .27, .12), (.95, .5, -.75), .15, .62, (.05, -.35, -.55), seg=8, s=9), H((.62, .3, -.5), (.5, -.75, -.55), .1, .62, (0, -.1, .62), seg=8, s=8), H((.35, -.05, .02), (.6, -.1, -1), .055, .36)], 1.02, 1.02, .9, .9)
    z = L['g']['neck'][0][2]; zh = L['g']['head'][2]; L['extra'] = [fur(z - .9, zh - .2, 190, .62, (.05, 2.6), 5, .062), fur(-1.6, z - .7, 60, .4, (.0, .8), 6, .05), fur(L['g']['tail'][5][2] - .9, L['g']['tail'][3][2], 60, .5, (.0, 3.1), 7, .05)]
    return L

# --- MAREJO: hidrodinámico, membranas entre los dedos, aletas -----------------------------------------
def marejo():
    L = derive(neck=1.2, rise=-.05, tail=1.2, trunk=1.06, girth=.92, chest=.98, neckr=.86, tailr=.98, legr=.84, legl=.9, span=1.05, chord=.98, armr=.95, dy=.26, wide=.9, foot=1.16, seed=53, tris=8000, tex=1536, skin=dict(cell=.078, bump=.09, stretch=1.1, scute=.24),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.35, .75, noise(P * V(1, 1, .5), 2.4)) * (b + .3) + .4 * t, 0, 1))
    zt = L['g']['tail']; L['ridge'] = [(z, .1, .07, .14, 1.2, 'plate') for z in (zt[5][2], zt[5][2] - .3)]; L['side'] = []
    head(L, 1.22, .92, .74, 1.12, -8, [H((.22, .22, .1), (.2, .12, -1), .07, .6, (0, .08, 0)), H((.33, .02, .0), (.5, -.05, -1), .05, .42)], .95, .95, .95, .8)
    b = np.array(sorted((p[0], p[1] + p[3]) for p in L['body'])); top = lambda z: float(np.interp(z, b[:, 0], b[:, 1])); y5, z5 = zt[5][1], zt[5][2]; ze = b[0][0]
    zs = [zt[6][2] + 1.2 + i * 1.02 for i in range(6)]
    L['extra'] = [fan('spine', [(0, top(z) - .06, z) for z in (1.0, .4, -.3, -1.0, -1.7, -2.4, -3.2, -4.0, -4.8)], [(0, top(z) + h, z - .55) for z, h in ((1.0, .2), (.4, .62), (-.3, .8), (-1.0, .78), (-1.7, .66), (-2.4, .56), (-3.2, .46), (-4.0, .36), (-4.8, .22))], n=3, m=3, sc=.2, bl=0), fan('spine', [(.05, y5, z5 + .1), (.05, y5, z5 - .55), (.03, zt[6][1], zt[6][2] - .2), (0, zt[6][1], ze + .05)], [(1.0, y5 + .05, z5 - 1.1), (1.55, y5 + .02, z5 - 2.0), (1.0, zt[6][1], ze - .35), (0, zt[6][1], ze - .3)], n=5, m=4, sc=.12), headfan([(.27, .17, .06), (.33, .05, .0), (.33, -.08, .0), (.27, -.2, .06)], [(.6, .62, -.55), (.86, .24, -.82), (.84, -.18, -.8), (.55, -.5, -.5)], n=4, m=3, sc=.2), headfan([(0, .2, .55), (0, .22, .25), (0, .24, -.1)], [(0, .5, .3), (0, .68, -.2), (0, .52, -.62)], n=3, m=3, sc=.2, bl=0)]
    return L

# --- TRONAL: crestas que cargan electricidad, alas estrechas, el más rápido ---------------------------
def tronal():
    L = derive(neck=1.16, rise=.02, tail=1.24, trunk=.98, girth=.84, chest=1.1, neckr=.78, tailr=.72, legr=.8, legl=1., span=1.24, chord=.74, armr=.95, dy=.4, wide=.88, foot=.92, seed=67, tris=8000, tex=1536, skin=dict(cell=.092, bump=.16, stretch=1.0, scute=.24),
        pattern=lambda P, N, u, b, h, t: np.clip(sm(.62, .8, np.abs(np.sin(P[:, 2] * 2.3 + P[:, 1] * 3.1 + noise(P, 1.1) * 4.))) * (.25 + .9 * b), 0, 1))
    L['ridge'] = [(z, (.45 + .55 * float(np.exp(-((z - 1.2) / 2.6) ** 2))) * (1.15 if i % 2 else .72), .07, .3, .75, 'plate') for i, z in enumerate(np.linspace(max(p[0] for p in L['body']) - .55, L['g']['tail'][5][2], 26))]; L['side'] = [(z, .3, .5, .05, 1.1) for z in (L['g']['tail'][6][2] + .3, L['g']['tail'][6][2] - .1, L['g']['tail'][6][2] - .5)]
    head(L, 1.08, .84, .92, 1.04, -9, [H((.17, .28, .1), (.16, .42, -1), .085, 1.15, (0, -.05, 0), seg=8, flat=.55), H((.23, .46, -.32), (.25, 1, -.75), .05, .5, (0, 0, -.1), flat=.6), H((.3, .14, .02), (.42, .22, -1), .07, .8, (0, .05, 0), flat=.6), H((.32, -.04, .02), (.55, -.06, -1), .055, .56, flat=.6), H((0, .29, .32), (0, .7, -1), .06, .62, (0, .1, 0), flat=.35), H((0, .24, .62), (0, .8, -1), .05, .36, flat=.35), H((0, -.36, 1.3), (0, -.8, -.5), .045, .3, bone='jaw')], .9, 1.05, 1.05, .9)
    L['g']['wing']['scallop'] = [.24, .22, .2, .34]; return L

LINEAGES = dict(cantilero=lambda: lift(cantilero(), .34, .93), velo=velo, fraguon=fraguon, nival=nival, marejo=marejo, tronal=tronal)
