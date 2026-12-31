"""Mitológicas con cuerpo o torso humano y las dos del mar: 270-273, 276-289."""
from persona import *
from alas import *
from f01_mamiferos import simio, CORTO, PELO, con, sc, cab, pelo, cuerno
from f02_aves import ave, gota, GANCHO
from f03_peces import pez, ANG, cefalo, lomo, caudal, plana, MO, aleta
from f04_reptiles import cres
from f06_prehistoria import plumon
from f07_miticas import coloca, esqueleto, CUERO, BARBA, NADA, haz
F = 'miticas'
def banda(a, b, r, bone, col, x=1, n=9, k=1.05):
    """Muñequera, brazalete o espinillera: tubo entre dos puntos (medidas del cuerpo)."""
    def f(A, lo, H=None): p, q = A.S(*a), A.S(*b); d = q - p; v, t, u, g = loft([p, p + d * .06, p + d * .5, p + d * .94, q], np.array([r[0], r[0] * k, (r[0] + r[1]) / 2 * k, r[1] * k, r[1]]) * A.h, n=6 if lo else n); A.put(v, t, bone, col, x, 0, mir=True)
    return f
def rabo(pts, r, col, borla=None, ns=3):
    """Cola colgante de humanoide, con sus propios huesos."""
    def prep(A):
        q = [A.S(*p) if hasattr(A, 'S') else V(*p) for p in pts]; b = [A.bone(f'tail{i + 1}', f'tail{i}' if i else 'hips', q[i]) for i in range(ns)]; A.rig['tail'] = b
        def f(A, lo, H=None):
            c = curve([tuple(p) for p in q], 6 if lo else 14); v, t, u, g = loft(c, np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(r)), r) * A.h, n=5 if lo else 7); A.put(v, t, cadena(A, u, b), col, 0, 0)
            if borla: e = V(*c[-1]); d = unit(c[-1] - c[-3]); v, t, u, g = loft([e - d * .02, e + d * borla[0] * .4, e + d * borla[0]], [borla[1] * .4, borla[1], .004], n=6); A.put(v, t, b[-1], (borla[2], dark(borla[2], .7), u), 1, 0)
        A.parts.append(f)
    return prep
def hecho(name, fn): especie(F, name, fn)
def colmillos(pts, col=('#d8c8a0', '#f0e8d0'), bone='jaw', n=6): return lambda A, lo, H: A.horn([tuple(H.w(p[:3])) + (p[3] * H.s,) for p in pts], bone, col[0], col[1], n, 5)
def llama_(c, r, col='#ff9a2a', x=5): return lambda A, lo, H: (lambda vt: A.put(vt[0], vt[1], H.bone, col, x, 0, mir=c[0] != 0))(ball(H.w(c), np.array(r) * H.s, 7, 5, H.R))
# ---- minotauro ----
TORO = dict(l=.262, pitch=-10, skull=[(-.22, .0, .20, .20, .22), (0, .07, .28, .23, .27), (.24, .05, .275, .20, .26), (.48, -.02, .225, .165, .21), (.74, -.07, .19, .14, .18), (.93, -.10, .17, .11, .145), (1.02, -.11, .09, .06, .08)], add=[((.17, .17, .22), (.10, .06, .10), .05)], eye=((.225, .08, .30), .038), ojodir=(.75, .12, .5), ear=((.25, .08, -.02), (1, .02, -.25), .32, .085, .04), nose=((0, -.06, .98), .12), narinas=(.095, -.075, .92, .034), narindir=(.4, .05, 1), lip=-.19, eyec='#a02a10', reach=1.25)
def minotauro(n):
    def cuernos(A, lo, H): A.horn([tuple(H.w(p)) + (r * H.s,) for p, r in (((.18, .20, .02), .085), ((.48, .24, -.02), .082), ((.78, .42, .10), .058), ((.86, .74, .30), .030), ((.80, .92, .42), .005))], 'head', '#c8b890', '#1c1612', 10, 8)
    def aro(A, lo, H): q = np.linspace(0, 2 * np.pi, 7 if lo else 15)[:-1]; c = [H.w((np.cos(z) * .075, -.17 + np.sin(z) * .075, 1.02)) for z in q]; v, t, u, g = loft(c + [c[0]], .014 * H.s, n=4); A.put(v, t, 'head', '#c89a34', 6, 0)
    A = coloso(n, 2.45, piel('#5a3420', ('#2c1a12', 's(.70,.86,y)*back+head*.7*s(.2,.0,lz)+leg*s(.30,.12,y)'), ('#8a5a38', 'belly*.6+g(y,.62,.10)*s(0,.06,z)*.5'), ('#1c1412', 's(.70,.86,lz)*head')), PELO(.018, ss=1.7), TORO, bulk=1.14, sh=1.16, armr=1.22, legr=1.12, leg='pezuna', hunch=.10, nk=(.090, .082), alt=.885, tris=3800, dedos=('#4a2c1c', .0, 5), shag=(.05, 12, .72, .95), parts=(cuernos, aro, banda((.30, .785, -.012), (.43, .785, -.004), (.045, .036), 'fb_l', '#6a5a44', 6), lambda A, lo, H: pelo([tuple(A.S(0, .90, -.07)), tuple(A.S(0, .82, -.13)), tuple(A.S(0, .72, -.12))], [.10, .13, .02], '#1c110c', 'chest', 7, 7)(A, lo, H)))
    h = A.h; cinto(A, .515 * h, .124 * h, .098 * h, .038 * h, '#3a2416', 'hips'); faldon(A, .505 * h, .315 * h, .118 * h, .094 * h, '#5a2a1c', '#2c1610', picos=.22); A.parts.append(lambda A, lo: A.put(*ball(A.S(0, .515, .108), np.array([.030, .026, .010]) * h, 9, 6), 'hips', '#c89a34', 6, 0)); rabo([(0, .50, -.085), (0, .42, -.15), (0, .30, -.16), (0, .17, -.13)], [.014, .011, .008, .006], '#4a2c1c', (.16, .032, '#1c110c'))(A); return A
hecho('minotauro', minotauro)
# ---- yeti ----
def yeti(n):
    A = coloso(n, 2.7, piel('#d3d8dc', ('#a8b4c0', 'back*.5+leg*s(.3,.05,y)*.5'), ('#5a6470', 's(.30,.42,lz)*head*1.2')), PELO(.050, fr=1.9, f0=0., ss=1.6), simio(.225, .66, .06, ((.36, .07, .02), (1, .2, -.3), .10, .08, .04), 1.3, '#4a8ac0'), bulk=1.22, sh=1.16, arm=1.20, armr=1.30, legr=1.25, hunch=.42, nk=(.085, .075), alt=.858, fr=1.45, mano=1.5, tris=3000, dedos=('#5a6470', .030, 5), shag=(.05, 11, .2, .9), parts=(colmillos([(.10, -.24, .70, .040), (.11, -.10, .76, .028), (.11, .0, .77, .003)]),)); return A
hecho('yeti', yeti)
# ---- troll ----
TROLL = dict(l=.262, pitch=-6, skull=[(-.35, .05, .25, .25, .25), (-.05, .10, .36, .29, .34), (.2, .08, .38, .25, .38), (.42, -.02, .35, .19, .36), (.6, -.10, .28, .14, .28), (.72, -.14, .15, .08, .16)], add=[((0, .015, .70), (.105, .12, .15), .05), ((.13, .175, .48), (.17, .060, .09), .05), ((0, -.29, .50), (.28, .115, .18), .06), ((.24, -.04, .46), (.10, .08, .10), .05)], eye=((.155, .085, .54), .034), ojodir=(.32, 0, 1), ear=((.36, .05, .02), (1, .10, -.35), .46, .11, .05), nose=((0, 9, 9), .01), narinas=(.05, -.06, .80, .030), narindir=(.15, -.35, 1), lip=-.17, eyec='#e0a01a', reach=1.3)
def troll(n):
    musgo = lambda A, lo, H: (plumon(110, .22, .045, '#4a5a24', lambda P, N: (P[:, 1] > .66 * A.h) & (N[:, 2] < .1), 3, (0, -.75, -.5))(A, lo), plumon(60, .16, .040, '#6a7434', lambda P, N: (P[:, 1] > .74 * A.h) & (N[:, 1] > .2), 8, (0, -.4, -.7))(A, lo))
    A = coloso(n, 3.3, piel('#7c8266', ('#56604c', 'back*.7'), ('#8a8a6c', 'belly*.7+g(y,.60,.10)*s(0,.08,z)*.6'), ('#7a5a4a', 'g(lz,.74,.12)*head*.6')), dict(s='wart', ss=.9, p='blotch', a='#3f4638', sc=4., q=.55), TROLL, bulk=1.26, sh=1.18, arm=1.22, armr=1.34, legr=1.24, belly=.085, hunch=.58, nk=(.090, .082), alt=.862, fr=1.6, mano=1.6, tris=4200, dedos=('#5a6250', .022, 4), parts=(musgo, colmillos([(.17, -.27, .62, .052), (.19, -.08, .74, .040), (.18, .07, .77, .004)]), lambda A, lo, H: A.put(*loft([A.S(.02, .86, -.06), A.S(.02, .90, -.14), A.S(.0, .80, -.20)], np.array([.05, .06, .008]) * A.h, n=7)[:2], 'head', '#2c2a1c', 1, 0), banda((.31, .785, -.012), (.40, .785, -.004), (.054, .048), 'fb_l', '#4a3a28', 1)))
    h = A.h; cinto(A, .515 * h, .142 * h, .128 * h, .045 * h, '#4a3a28', 'hips', z=.012 * h); faldon(A, .50 * h, .30 * h, .138 * h, .122 * h, '#6a5438', '#3a2c1c', picos=.35, z=.012 * h); return A
hecho('troll_montana', troll)
# ---- gigante y gólems ----
ROCA = dict(l=.190, pitch=-4, skull=[(-.4, .0, .30, .26, .30), (0, .06, .40, .30, .40), (.3, .04, .40, .28, .42), (.52, -.04, .34, .20, .36), (.62, -.06, .22, .12, .24)], add=[((.16, .18, .48), (.20, .07, .12), .03), ((0, -.02, .62), (.08, .13, .10), .03), ((0, -.30, .46), (.26, .10, .20), .03)], eye=((.16, .06, .50), .05), lip=-.18, nose=None, reach=1.2)
def gigante(n):
    G = '#77756c'; c1 = lambda P, N: (P[:, 1] > .70) if False else np.ones(len(P), bool)
    A = coloso(n, 5.6, piel(G, ('#5a5850', 'back*.5+low*.5'), ('#94907f', 'g(y,.70,.12)*s(0,.08,z)*.6'), n=(.7, .5)), dict(s='stone', ss=.8, p='crack', a='#2f2c28', sc=3.2, q=.5), ROCA, bulk=1.34, sh=1.24, arm=1.16, armr=1.55, legr=1.45, hunch=.34, nk=(.10, .09), alt=.900, fr=1.7, mano=1.7, musc=.8, blend=.55, grid=1.1, tris=3400, dedos=(G, .0, 4), eyes=False)
    h = A.h; T = [L['prims'] for L in A.limbs]
    A.parts += [lambda A, lo: rocas(46, .060, '#6a685e', '#8f8b7c', lambda P, N: (P[:, 1] > .60 * h) & (N[:, 2] < .5), 5)(A, lo), lambda A, lo: rocas(20, .048, '#6a685e', '#8f8b7c', None, 7, prims=T[0])(A, lo), lambda A, lo: rocas(16, .046, '#5f5d54', '#807c70', None, 9, prims=T[1])(A, lo), lambda A, lo: plumon(90, .30, .055, '#5a6a2c', lambda P, N: (P[:, 1] > .70 * h) & (N[:, 1] > .25), 4, (0, .55, -.3))(A, lo)]
    H = A.H; A.parts += [lambda A, lo: llama_((.16, .07, .57), (.055, .032, .05), '#ffb84a')(A, lo, H)]; return A
hecho('gigante_piedra', gigante)
def golem_barro(n):
    B = '#8a5a3c'; HD = dict(l=.165, pitch=-4, skull=[(-.45, .0, .34, .30, .30), (0, .08, .44, .40, .42), (.3, .06, .42, .36, .42), (.50, .0, .32, .24, .32), (.58, -.02, .20, .14, .20)], cut=[((.16, .06, .60), (.085, .075, .16)), ((0, -.20, .58), (.17, .030, .14))], eye=((.16, .06, .50), .05), nose=None, lip=-.2)
    def runas(A, lo, H):
        for a, b in (((-.07, .20), (.07, .20)), ((0, .20), (0, .36)), ((-.07, .36), (.07, .30)), ((-.10, .13), (.10, .13))): z = lambda p: .50 + .06 * (1 - (p[1] / .5) ** 2) - (p[0] ** 2) * .8; v, t, u, g = loft([H.w((a[0], a[1], z(a))), H.w((b[0], b[1], z(b)))], .013 * H.s, n=4); A.put(v, t, 'head', '#ffcf6a', 5, 0)
        llama_((.16, .06, .47), (.055, .05, .05), '#ffb040')(A, lo, H)
    A = coloso(n, 2.5, piel(B, ('#6a4028', 'back*.6+low*.4'), ('#a87450', 'g(y,.70,.12)*s(0,.08,z)*.6'), n=(.8, .34)), dict(s='skin', ss=.7, p='crack', a='#3f2417', sc=3.6, q=.42, r=.95), HD, bulk=1.36, sh=1.20, arm=1.12, armr=1.75, legr=1.55, hunch=.12, nk=(.11, .10), alt=.895, fr=1.6, mano=1.9, musc=.35, tris=3000, dedos=(B, .0, 3), eyes=False, parts=(runas, banda((.17, .79, -.01), (.20, .79, -.012), (.082, .080), 'fa_l', '#6a4028', 1, 11), banda((.315, .785, -.014), (.345, .785, -.012), (.076, .074), 'fb_l', '#6a4028', 1, 11)))
    h = A.h
    def paja(A, lo): plumon(40, .14, .012, '#c8a860', lambda P, N: (np.abs(P[:, 1] - .80 * h) < .035 * h), 3, (.3, .6, .1))(A, lo)
    cinto(A, .555 * h, .150 * h, .125 * h, .05 * h, '#6a4028', 'hips', z=.0); return A
hecho('golem_barro', golem_barro)
def golem_hierro(n):
    M = '#6c7076'; HD = dict(l=.17, pitch=0, skull=[(-.45, .02, .30, .32, .28), (0, .06, .38, .36, .36), (.3, .04, .37, .30, .38), (.46, .0, .30, .22, .34), (.52, .0, .22, .16, .26)], cut=[((0, .07, .56), (.27, .035, .16)), ((0, -.16, .56), (.020, .10, .12)), ((.09, -.16, .54), (.020, .085, .12))], eye=((.16, .06, .50), .05), nose=None, lip=-.2)
    def horno(A, lo, H):
        h = A.h; g_ = A.surf(A.S(0, .715, 0), V(0, 0, 1), 9.); c = A.S(0, .715, 0) + V(0, 0, (g_[0] if g_ else .09 * h) - .012 * h); v, t = ball(c, np.array([.048, .048, .030]) * h, 14, 8); A.put(v, t, 'chest', '#ff8a2a', 5, 0); q = np.linspace(0, 2 * np.pi, 9 if lo else 19); ring = [c + V(np.sin(z) * .054, np.cos(z) * .054, .018) * h for z in q]; v, t, u, g = loft(ring, .011 * h, n=5); A.put(v, t, 'chest', '#8a7a58', 6, 0)
        for x in (-.03, 0, .03): e = .046 * np.sqrt(1 - (x / .054) ** 2); v, t, u, g = loft([c + V(x, -e, .032) * h, c + V(x, e, .032) * h], .0055 * h, n=5); A.put(v, t, 'chest', '#3a3a3c', 6, 0)
        v, t = ball(H.w((0, .07, .42)), np.array([.24, .030, .06]) * H.s, 10, 5); A.put(v, t, 'head', '#ffb040', 5, 0)
        o = A.S(.175, .812, -.005); v, t = ball(o, np.array([.088, .066, .088]) * h, 9 if lo else 16, 5 if lo else 9); A.put(v, t, 'fa_l', '#6e7278', 6, .3, mir=True); A.horn([tuple(o + V(.02, .05, 0) * h) + (.018 * h,), tuple(o + V(.05, .115, 0) * h) + (.001,)], 'fa_l', '#8a7a58', '#c8b480', 5, 6, x=6)
        if not lo:
            for z in np.linspace(0, 2 * np.pi, 13)[:-1]: v, t = ball(c + V(np.sin(z) * .070, np.cos(z) * .070, .014) * h, .0075 * h, 6, 4); A.put(v, t, 'chest', '#a89a78', 6, 0)
            for k in range(8): z = k * np.pi / 4; v, t = ball(o + V(.052, np.sin(z) * .052, np.cos(z) * .068) * h, .008 * h, 6, 4); A.put(v, t, 'fa_l', '#a89a78', 6, 0, mir=True)
            for y in (.60, .565, .53): v, t, u, g = loft([A.S(np.sin(z) * .122, y, np.cos(z) * .098) for z in np.linspace(0, 2 * np.pi, 21)], .009 * h, n=5); A.put(v, t, 'spine', '#44474c', 6, 0)
    P_ = lambda a, b, r, bn: banda(a, b, r, bn, '#6e7278', 6, 11, 1.06)
    A = coloso(n, 3.1, piel(M, ('#3f4246', 'back*.4+low*.5'), ('#6a5244', 'low*.35'), n=(.9, .16)), dict(s='metal', ss=.7, r=.55), HD, bulk=1.24, sh=1.26, arm=1.10, armr=1.35, legr=1.35, hunch=.06, nk=(.075, .070), alt=.895, fr=1.5, mano=1.75, musc=.5, blend=.6, tris=3000, dedos=('#4a4d52', .0, 4), eyes=False, parts=(horno, P_((.315, .785, -.014), (.46, .785, -.004), (.056, .066), 'fb_l'), P_((.076, .25, -.002), (.080, .08, -.020), (.060, .070), 'hb_l'), P_((.068, .43, .01), (.075, .31, .02), (.092, .078), 'ha_l')))
    A.parts.append(lambda A, lo: A.horn([tuple(A.S(.055, .86, -.10)) + (.024 * A.h,), tuple(A.S(.065, .95, -.13)) + (.022 * A.h,), tuple(A.S(.068, .985, -.135)) + (.026 * A.h,)], 'chest', '#4a4d52', '#2c2e31', 4, 8, x=6)); return A
hecho('golem_hierro', golem_hierro)
# ---- hombre lobo y vampiro ----
def hombre_lobo(n):
    H = cab('lobo', l=.215, pitch=-10, eyec='#e8b81a', add=[((.15, -.05, .22), (.11, .11, .14)), ((.10, .17, .30), (.13, .05, .08), .05)], mouth=(.34, 1.02, -.11, -.10, .045)); dt = lambda A, lo, H: (A.teeth(H, .46, .95, 4 if lo else 8, .070, True, r=.018, inset=.80), A.teeth(H, .46, .93, 3 if lo else 7, .06, False, r=.016, inset=.76))
    A = coloso(n, 2.2, piel('#3f3a38', ('#1f1c1c', 'back*.8+head*crown*.5'), ('#7a6a5c', 'belly*.7+chin*.8+g(y,.66,.09)*s(0,.06,z)*.5'), ('#17141a', 'leg*s(.14,.02,y)')), PELO(.032, ss=1.5), H, bulk=1.02, sh=1.14, arm=1.14, armr=1.10, legr=1.08, leg='garra', hunch=.46, nk=(.078, .070), alt=.856, fr=1.25, mano=1.25, tris=3400, dedos=('#1f1a1a', .032, 5), shag=(.06, 12, .66, .95), parts=(dt, lambda A, lo, H: plumon(90, .16, .026, '#1f1c1c', lambda P, N: (P[:, 1] > .70 * A.h) & (N[:, 2] < .3), 5, (0, -.6, -.7))(A, lo)))
    h = A.h; faldon(A, .525 * h, .30 * h, .112 * h, .092 * h, '#33404a', '#1c2228', picos=.42, abre=1.12); cinto(A, .522 * h, .116 * h, .094 * h, .022 * h, '#2c1f16', 'hips'); rabo([(0, .50, -.08), (0, .44, -.16), (0, .35, -.21), (0, .24, -.22)], [.020, .036, .040, .008], '#2f2b2a')(A); return A
hecho('hombre_lobo', hombre_lobo)
VAMP = dict(l=.165, pitch=-8, skull=[(-.4, .02, .26, .26, .26), (0, .10, .36, .32, .34), (.25, .07, .34, .25, .33), (.48, -.02, .25, .16, .24), (.68, -.08, .18, .11, .16), (.78, -.10, .10, .06, .09)], add=[((.15, .17, .40), (.15, .05, .09), .05), ((.23, -.05, .34), (.07, .10, .10), .05)], eye=((.165, .09, .48), .040), ojodir=(.4, .02, 1), ear=((.27, .24, -.04), (.45, 1, -.25), .62, .15, .045), nose=((0, 9, 9), .01), narinas=(.045, -.03, .74, .030), narindir=(.2, .25, 1), lip=-.16, mouth=(.30, .84, -.16, -.15, .035), gum='#4a0f12', eyec='#d81f1a', reach=1.3)
def vampiro(n):
    dt = lambda A, lo, H: ([A.put(*loft([H.w((x, -.12, z)), H.w((x, -.12 - l, z + .01))], [.022 * H.s, .002], n=5)[:2], 'head', '#efe6d0', 1, 0, mir=True) for x, z, l in ((.085, .66, .15), (.045, .72, .06))], None)[1]
    A = coloso(n, 2.05, piel('#7a7478', ('#4a4448', 'back*.8+crown*head*.5'), ('#94888a', 'belly*.5'), ('#8a4a4a', 'inner*.8')), dict(s='skin', ss=1.1, p='line', a='#5a4a52', sc=5., q=.35, r=.6), VAMP, bulk=.82, sh=.96, arm=1.16, armr=.80, legr=.86, leg='garra', hunch=.40, nk=(.044, .038), alt=.850, fr=1.05, mano=1.35, musc=1.1, fat=.86, tris=3400, dedos=('#5a5258', .045, 5), parts=(dt, lambda A, lo, H: plumon(110, .13, .020, '#2c2628', lambda P, N: (P[:, 1] > .74 * A.h), 5, (0, -.7, -.5))(A, lo)))
    h = A.h; S = A.S; faldon(A, .52 * h, .22 * h, .094 * h, .074 * h, '#3a1418', '#1a0a0c', picos=.38, abre=1.25); cinto(A, .518 * h, .096 * h, .076 * h, .020 * h, '#1c1214', 'hips'); J = [S(.055, .80, -.060), S(.30, .95, -.16), S(.55, .98, -.03)]; q = lambda x, y, z: S(x, y, z); Fg = [[J[2], q(.84, .99, -.05), q(1.12, .80, -.20)], [J[2], q(.80, .80, -.16), q(.98, .46, -.34)], [J[2], q(.64, .70, -.18), q(.70, .28, -.36)], [J[2], q(.46, .66, -.18), q(.42, .24, -.30)]]
    return alas_piel(A, J, Fg, [S(.05, .78, -.075), S(.045, .64, -.085), S(.05, .52, -.080)], '#2a1a20', '#6a2a30', arm='#3a3036', armr=(.020 * h, .015 * h, .010 * h, .003 * h), claw=(.01 * h, .05 * h, .02 * h), D=((.40, .30, -.86), (.10, .97, -.20), (.10, -.98, -.16)), hz=1.5, amp=.6, up=.15)
hecho('vampiro_bestial', vampiro)
# ---- medio humanos de tierra ----
def medio(n, h, P, pi, look, skin, legr=1., sp_=None, **kw):
    """Torso humano sobre patas de cabra o ciervo, cubiertas de pelo."""
    k = h / 1.70; T = lambda v: np.asarray(v, float) * k; A = Animal(n, h); A.tris, A.lo = 2000, .24; t = esqueleto(A, P, T); q = lambda x, y, z: V(x, y, z) * k
    A.core = [Blob(q(0, .955, .0), V(.158, .120, .118) * k, k=.03 * k), Blob(q(.062, .92, -.055), V(.075, .085, .075) * k, k=.05 * k), Cone(q(0, .96, .002), q(0, 1.07, -.004), .140 * k, .118 * k, .05 * k)]; A.sp = [('hips', q(0, .92, 0)), ('spine', q(0, 1.12, 0))]
    A.limb('h', 'hips', [q(.092, .90, .005), q(.125, .555, .115), q(.118, .275, -.095), q(.118, .055, .010)], [(.108 * k * legr, .066 * k * legr), (.060 * k * legr, .034 * k * legr), (.031 * k * legr, .029 * k * legr)], h, tip=q(.118, .0, .055), blend=(.07, .035, .02), sx=(1, 1, 1), extra=[Blob(q(.105, .74, .045), V(.082 * legr, .15, .085 * legr) * k, k=.04 * k, bone='ha'), Blob(q(.120, .45, .040), V(.050, .10, .058) * k, k=.03 * k, bone='hb'), Cone(q(.118, .07, .008), q(.118, .02, .024), .040 * k, .050 * k, .02 * k, 'hc')])
    A.foot = (.055 * k, '#1c1613', 1); A.look = look; A.paint = pi; A.rig = dict(plan='human', leg=round(.9 * k, 4), down=.36, elbow=.25); A.seat = q(0, 1.45, -.05); A.T = T; A.k = k; poner(A, P, T, lambda v: v[:, 1] > .985, **skin); return A
def cuernos_h(A, P, T, pts, col, tip, n=10, m=7): E = P.ojo; A.parts.append(lambda A, lo: A.horn([tuple(T(np.array([[x, E[1] + y, E[2] + z]]))[0]) + (r,) for x, y, z, r in pts], 'head', col, tip, n, m))
def orejas_h(A, P, T, d, l, w, col, inn):
    E = P.ojo; o = np.array([.078, E[1] + .010, E[2] - .085]); d = unit(V(*d))
    def f(A, lo): a, b = T(o[None])[0], T((o + d * l)[None])[0]; nn = unit(np.cross(d, V(0, 1, 0))); nn = nn if nn[2] > 0 else -nn; v, t, u, s = plume(a, b, w, nn, 3 if lo else 7, .0, .10); s_ = np.sin(np.pi * s); v = v - nn * (s_ * w * .5)[:, None]; A.put(v, t, 'head', (inn, col, 1 - s_), 3, 0, mir=True, two=True)
    A.parts.append(f)
def satiro(n):
    P = Persona('m', 'average', 'max', aj={'head/head-age-incr': .5, 'nose/nose-width1-incr': .5}); A = medio(n, 1.78, P, piel('#4a3222', ('#2c1d14', 'low*.6+back*.4'), ('#6a4a30', 's(.3,.5,y)*belly*.5')), PELO(.050), dict(piel='#a8704c', iris='#6a4a1a', ceja='#1c120c', pelo='#24160e')); T = A.T; k = A.k
    cuernos_h(A, P, T, [(.035, .070, -.02, .022), (.075, .125, -.045, .024), (.125, .125, -.100, .022), (.150, .060, -.115, .018), (.140, .005, -.070, .012), (.150, .0, -.030, .002)], '#6a5a40', '#c8b48a', 16, 7); orejas_h(A, P, T, (1, .10, -.35), .115, .024, '#4a3222', '#b07a5c'); melena(A, P, T, 46, .13, .017, '#24160e', '#4a2e1c', CUERO(P, .040), alza=.7, rizo=.35, grosor=.6); melena(A, P, T, 34, .11, .0085, '#24160e', '#5a3a24', BARBA(P), caida=(0, -1, .10), alza=.25, seed=8, rizo=.12, grosor=.6)
    rabo([(0, 1.0 * k, -.12 * k), (0, .97 * k, -.24 * k), (0, .82 * k, -.30 * k), (0, .62 * k, -.28 * k)], [.012, .020, .022, .004], '#24160e')(A) if False else None; A.S = lambda x, y, z: V(x, y, z) * A.h; rabo([(0, .565, -.055), (0, .555, -.13), (0, .47, -.17), (0, .35, -.16)], [.010, .018, .022, .003], '#24160e')(A); return A
hecho('satiro', satiro)
def fauno(n):
    P = Persona('m', 'min', 'min', aj={'head/head-oval': .5, 'eyes/*-eye-scale-incr': .3}); A = medio(n, 1.62, P, piel('#9a6838', ('#6a4424', 'back*.6'), ('#e0c8a0', 'belly*.6'), ('#3a2818', 'leg*s(.14,.04,y)')), PELO(.020, p='spots', a='#e8d8b8', sc=13., q=.22), dict(piel='#c89a74', iris='#3a6a3a', ceja='#5a381c', pelo='#6a4422'), legr=.86); T = A.T
    cuernos_h(A, P, T, [(.034, .078, -.02, .012), (.045, .125, -.030, .0105), (.060, .165, -.022, .007), (.064, .190, -.008, .001)], '#8a7450', '#e0d0a8', 8, 6); orejas_h(A, P, T, (1, .28, -.30), .135, .030, '#9a6838', '#d8a888'); melena(A, P, T, 50, .13, .016, '#6a4422', '#a87440', CUERO(P, .036), alza=.55, rizo=.55, grosor=.7); A.S = lambda x, y, z: V(x, y, z) * A.h; rabo([(0, .565, -.055), (0, .59, -.095), (0, .58, -.125), (0, .55, -.14)], [.012, .022, .020, .004], '#d8c09a')(A)
    prenda(A, P, T, lambda v: (v[:, 1] > 1.20) & (v[:, 1] < 1.47) & (v[:, 0] < .20 + (v[:, 1] - 1.2) * .1), .014, '#5a6a2c', n=(260, 60), pinta=lambda v, c: c * (.7 + .6 * (np.sin(v[:, 1] * 60 + np.sin(v[:, 0] * 50) * 2) * .5 + .5))[:, None]); A.parts.append(lambda A, lo: None); return A
hecho('fauno', fauno)
def centauro(n):
    S = viejo.SPECIES['caballo'](); h0 = S['h']; S.pop('extra'); k = h0; P = Persona('m', 'max', 'average', brazo=.42, aj={'head/head-square': .4}); sk = 1.12; T = lambda v: (np.asarray(v, float) - (0, 1.02, .0)) * sk + (0, .93 * k, .455 * k); t = lambda m: T(P.j(m)[None])[0]; J = S['j']; tr = J['tail1']; J['neck'] = (0, .84 * k, .40 * k); J['neck2'] = tuple(t('spine-1')); J['head'] = tuple(t('head')); S['head'] = NADA; S['neck'] = [(.15, .10), (.05, .03), .85]; S['muscle'] = S['muscle'][:2] + [Blob((0, .90 * k, .45 * k), (.165, .16, .150), k=.12), Cone((0, .88 * k, .45 * k), T(np.array([[0, 1.10, -.005]]))[0], .150, .125, .06)]
    A = cuad(n, S, piel('#5a3a24', ('#3a2416', 'back*.4+low*.8'), ('#7a5236', 'belly*.5')), dict(s='short'), tris=3000, eyes=False, parts=[haz(tr, 1.05, .05, '#17110d', '#2c1f16', n=8), lambda A, lo, H: None]); A.pair('ma', 'neck2', t('l-shoulder')); A.pair('mb', 'ma', t('l-elbow')); A.pair('mc', 'mb', t('l-hand')); m = dict(pelvis='neck', spine_01='neck', spine_02='neck', spine_03='neck2', neck_01='neck2', head='head', clavicle='neck2', upperarm='ma', lowerarm='mb', hand='mc', thumb_01='mc', index_01='mc', thigh='neck')
    poner(A, P, T, lambda v: v[:, 1] > 1.035, m, '#a87a58', iris='#4a3018', ceja='#17110d', pelo='#17110d', sc=sk); melena(A, P, T, 46, .34, .017, '#17110d', '#33241a', CUERO(P, .044), dict(head='head', spine_03='neck2'), (0, -1, -.35), alza=.35, rizo=.05, sc=sk, grosor=.5); melena(A, P, T, 30, .065, .0080, '#17110d', '#33241a', BARBA(P), dict(head='head', spine_03='neck2'), (0, -1, .10), 4, alza=.2, seed=8, sc=sk, grosor=.6)
    CU = '#4a2c1a'; correa(A, P, T, [(.125, 1.43, 1), (.055, 1.32, 1), (-.035, 1.21, 1), (-.115, 1.12, 1), (-.115, 1.12, -1), (-.03, 1.22, -1), (.06, 1.33, -1), (.125, 1.43, -1)], .030, CU, m); cinto(A, float(T(np.array([[0, 1.085, 0]]))[0][1]), .152, .125, .055, CU, 'neck', z=float(T(np.array([[0, 1.085, -.01]]))[0][2])); A.rig['tent'] = [dict(b=[f'm{c}_{s}' for c in 'abc'], a=.045, w=1.1 + i * .13, p=i * 1.7, x=1, y=.4) for i, s in enumerate('lr')]; A.rig['nograze'] = 1; A.seat = (0, S['seat'][1] - .02, -.12 * k); return A
hecho('centauro', centauro)
def harpia(n):
    PL = '#5a4438'; b = .86; A = ave(n, b=b, p=piel(PL, ('#3a2a24', 'bak*.7'), ('#a88a6c', 'bel*.7+breast*.5')), tilt=52, body=(.17, .165), leg=.62, lr=.036, foot='garra', legc='#a8843a', toel=.21, claw=1.7, neck=[(0, .28, .42), (0, .38, .40)], nn=2, nr=(.13, .085), head=.05, hs=NADA['skull'], eye=NADA['eye'], beak=None, span=3.0, chord=.50, wing='ancha', wc=dict(c=PL, c2='#3a2a24', s='#33241f', p='#1a1210', win='#94785a'), tail=dict(l=.5, wd=.10, n=7, spread=.4, col='#4a362c', tip='#1a1210'), hz=1.8, amp=.7, thigh=1.35, tris=1900); m = A.rig['neck'][-1]; hp = A.P['head']; P = Persona('f', 'average', 'min', aj={'cheek/*-cheek-bones-incr': .7, 'head/head-triangular': .4}); k = 1.02; T = coloca(P.j('head'), tuple(hp + V(0, .02, .02)), k); mp = dict(neck_01=m, head='head', spine_03=m, clavicle=m, upperarm=m)
    poner(A, P, T, lambda v: (v[:, 1] > P.cuello[1] - .055) & (v[:, 0] < .10), mp, '#b08a70', (1100, 200), '#e0a81a', '#2a1c16', labio='#6a3a34', pelo='#2a1c18', sc=k); C = CUERO(P, .040); melena(A, P, T, 50, .30, .017, '#2a1c18', '#6a4c3a', C, dict(head='head', spine_03=m), (0, -.8, -.7), alza=.6, sc=k, baja=m, grosor=.22)
    A.parts.append(lambda A, lo: plumon(120, .15, .030, '#7a5c48', lambda P_, N: (P_[:, 1] > .80 * A.h * .9) & (P_[:, 2] > -.10), 4, (0, -.7, .1))(A, lo)); return A
hecho('harpia', harpia)
# ---- medio humanos de agua y serpiente ----
def acuatico(n, h, P, pi, look, skin, cola, aletas, dy=.42, k=1., r=1.):
    T = lambda v: np.asarray(v, float) * k + (0, dy * k, 0); A = Animal(n, h); A.tris, A.lo = 2000, .24; A.grid = .75; t = esqueleto(A, P, T); q = lambda x, y, z: V(x, y + dy, z) * k; R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)
    A.core = [Tube([((y + dy) * k, -z * k, w * k * r, u * k * r, u * k * r) for y, z, w, u in cola], 34, .02 * k, (V(0, 0, 0), R))]; ys = [.70, .42, .14, -.14]; b = [A.bone(f'sw{i + 1}', f'sw{i}' if i else 'hips', q(0, y, float(np.interp(-y, [-c[0] for c in cola[::-1]], [c[1] for c in cola[::-1]])) if False else 0)) for i, y in enumerate(ys)]; A.sp = [('sw4', q(0, -.26, 0)), ('sw3', q(0, .0, 0)), ('sw2', q(0, .28, 0)), ('sw1', q(0, .56, 0)), ('hips', q(0, .90, 0)), ('spine', q(0, 1.10, 0))]
    A.rig = dict(plan='human', leg=round(.9 * k, 4), down=.36, elbow=.2, nolegs=1, swim=b, curl=[.42, .56, .64, .66], sit=round(.62 * k, 3)); A.look = look; A.paint = pi; A.seat = q(0, 1.4, -.06); A.T = T; A.k = k; A.q = q; poner(A, P, T, lambda v: v[:, 1] > .955, **skin); A.parts += aletas(A, q, k); return A
def cola_pez(c, c2, l=.40, w=.40, ex=()):
    """Aleta final horizontal y aletas de la cadera."""
    def g(A, q, k):
        y0 = -.28; return [aleta([q(x, y0 - .01, 0) for x in (-.030, 0, .030)], [q(-w, y0 - l * .82, -.10), q(-w * .62, y0 - l, -.05), q(0, y0 - l * .52, .0), q(w * .62, y0 - l, -.05), q(w, y0 - l * .82, -.10)], 'sw4', c, c2, 17, 6, (0, 0, .02), rays=.12), aleta([q(.135, .86, .0), q(.14, .76, .0), q(.13, .68, .0)], [q(.30, .74, -.04), q(.32, .60, -.06), q(.22, .52, -.04)], [('hips', 1.)] if False else 'hips', c, c2, 7, 3, mir=True, rays=.12)] + [f for f in ex]
    return g
COLA = [(-.33, 0, .030, .020), (-.28, 0, .046, .032), (-.05, .0, .066, .054), (.18, .005, .088, .078), (.42, .008, .122, .108), (.66, .008, .150, .130), (.84, .0, .162, .138), (.95, -.004, .150, .124), (1.04, -.004, .128, .104), (1.10, -.004, .08, .06)]
def sirena(n):
    P = Persona('f', 'average', 'average', aj={'eyes/*-eye-scale-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .3}); C1, C2 = '#1f7a7a', '#7ad0b8'
    A = acuatico(n, 2.05, P, piel(C1, ('#155058', 'back*.7'), ('#8ad0b0', 'belly*.55'), ('#c8a04a', 'g(y,.62,.05)*.5')), dict(s='fish', ss=1.5, wet=1, ir=.6), dict(piel='#c8967a', iris='#2a8a8a', ceja='#5a2414', labio='#a04a44', pelo='#7a2c18'), COLA, cola_pez(('#1f7a7a'), '#9ae0d0', .42, .42)); T = A.T
    prenda(A, P, T, lambda v: (v[:, 1] > 1.115) & (v[:, 1] < 1.335) & (v[:, 0] < .175), .010, C1, n=(420, 90), x=0, pinta=lambda v, c: c * .4 + rgb('#d8b060') * (.55 * (np.sin(v[:, 0] * 90) * np.sin(v[:, 1] * 90) * .5 + .5))[:, None]); melena(A, P, T, 56, .60, .019, '#6a2414', '#b0502a', CUERO(P, .040), alza=.4, rizo=.10, grosor=.45, seg=6); A.parts.append(lambda A, lo: [A.put(*ball(T(np.array([[x, P.ojo[1] + .062, P.ojo[2] - .004 - x * x * 5]]))[0], .0085, 6, 4)[:2], 'head', '#f0e6d8', 6, 0, mir=x > 0) for x in ((0,) if lo else (0, .022, .043, .060))]); return A
hecho('sirena', sirena)
def triton(n):
    P = Persona('m', 'max', 'average', aj={'head/head-square': .5}); C1 = '#2c5a4a'
    def ex(A, q, k): return [aleta([q(0, y, z) for y, z in ((.98, -.10), (.70, -.125), (.40, -.105), (.10, -.06))], [q(0, .92, -.22), q(0, .70, -.30), q(0, .42, -.24), q(0, .10, -.14)], lambda A, v, u, s: A.spw(v), '#1f4a3a', '#6ab08a', 13, 3, rays=.14)]
    base = cola_pez('#1f4a3a', '#6ab08a', .46, .46); A = acuatico(n, 2.35, P, piel(C1, ('#1a3a30', 'back*.8'), ('#a8b07a', 'belly*.7')), dict(s='scale', ss=3.6, wet=1, p='band', a='#16302a', sc=5., q=.68), dict(piel='#6f8a74', iris='#d8c04a', ceja='#1a2a24', labio='#4a6a5a', pelo='#23403a'), COLA, lambda A, q, k: base(A, q, k) + ex(A, q, k), k=1.14, r=1.08); T = A.T; E = P.ojo
    melena(A, P, T, 46, .34, .018, '#23403a', '#5a8a70', CUERO(P, .044), alza=.45, rizo=.10, sc=1.14, grosor=.4); melena(A, P, T, 36, .18, .0095, '#23403a', '#5a8a70', BARBA(P), caida=(0, -1, .12), alza=.2, seed=8, sc=1.14, grosor=.5)
    A.parts += [aleta([T(np.array([[.078, E[1] + y, E[2] - .085]]))[0] for y in (.03, 0, -.03)], [T(np.array([[.15, E[1] + y, E[2] - .14]]))[0] for y in (.075, .01, -.05)], 'head', '#1f4a3a', '#6ab08a', 7, 3, mir=True, rays=.2)] + [(lambda A, lo, x=x, l=l: A.horn([tuple(T(np.array([[x, E[1] + .055, E[2] - .02 - abs(x) * .6]]))[0]) + (.013,), tuple(T(np.array([[x * 1.25, E[1] + .055 + l * .6, E[2] - .025 - abs(x) * .7]]))[0]) + (.010,), tuple(T(np.array([[x * 1.6, E[1] + .055 + l, E[2] - .02 - abs(x) * .7]]))[0]) + (.002,)], 'head', '#b0452a', '#e88a5a', 5, 5, mir=x > 0)) for x, l in ((0, .13), (.032, .10), (.060, .075))]
    fa, fb = T(P.j('l-elbow')[None])[0], T(P.j('l-hand')[None])[0]; d = fb - fa; up = unit(np.cross(d, V(0, 0, 1))); up = up if up[0] > 0 else -up; A.parts.append(aleta([fa + d * .1 + up * .03, fa + d * .5 + up * .03, fa + d * .85 + up * .02], [fa - d * .15 + up * .16, fa + d * .3 + up * .13, fa + d * .8 + up * .05], 'fb_l', '#1f4a3a', '#6ab08a', 7, 3, mir=True, rays=.2)); return A
hecho('triton', triton)
def naga(n):
    k = 1.10; dy = .22; P = Persona('f', 'max', 'average', 'asian', aj={'cheek/*-cheek-bones-incr': .5}); T = lambda v: np.asarray(v, float) * k + (0, dy, 0); A = Animal(n, 2.2); A.tris, A.lo = 2600, .24; esqueleto(A, P, T); C = [(0, 1.44, -.005, .135), (0, 1.30, .0, .165), (0, 1.02, .06, .180), (0, .66, .06, .190), (.02, .30, -.12, .200), (.14, .17, -.52, .190), (.20, .15, -.98, .172), (.02, .13, -1.42, .148), (-.24, .11, -1.80, .120), (-.26, .085, -2.24, .090), (-.04, .06, -2.62, .058), (.14, .04, -2.96, .030), (.16, .025, -3.25, .006)]
    ns = [A.bone(f'tail{i + 1}', f'tail{i}' if i else 'hips', p) for i, p in enumerate([C[3][:3], C[4][:3], C[5][:3], C[6][:3], C[7][:3], C[8][:3], C[9][:3], C[10][:3]])]; A.rig = dict(plan='human', leg=1., down=.36, elbow=.2, nolegs=1, tail=ns)
    def cuerpo(A, lo):
        c = curve(C, 16 if lo else 56); m = 7 if lo else 14; v, t, u, g = loft(c[:, :3], c[:, 3], c[:, 3] * .92, c[:, 3] * .80, m, ref=(0, 0, 1)); up = np.sin(g); f = (v - np.repeat(c[:, :3], m, 0) if len(v) == len(c) * m else None); n_ = norms(v, t); low = sm(.15, .55, np.where(v[:, 1] > .55, n_[:, 2], -n_[:, 1])); co = rgb('#5a3a5a') * (.75 + .45 * noise3(v, 9, 3))[:, None]; L = u * 3.9; z = np.abs(((L * 3.2) % 1) - .5) * 2; d = (z > .55)[:, None]; co = np.where(d, rgb('#2a1a30') * 1., co); co = co * (1 - low[:, None]) + rgb('#d0b080') * low[:, None] * (.8 + .2 * (np.sin(L * 60) > 0))[:, None]; w = np.zeros((len(v), len(A.B)), np.float32); wt = cadena(A, np.clip((u - .22) / .78, 0, 1), ns); h_ = sm(.26, .12, u)[:, None]; w = wt * (1 - h_); w[:, A.BI['hips']] += h_[:, 0]; A.put(v, t, w, co, 0, 0)
    A.parts.append(cuerpo); A.look = dict(s='scale', ss=4.5, wet=.4); A.paint = piel('#5a3a5a'); A.seat = V(0, 1.5, -.1); A.T = T; E = P.ojo; poner(A, P, T, lambda v: v[:, 1] > 1.005, piel='#a87c6a', iris='#e0b01a', ceja='#1a1018', labio='#5a2a3a', pelo='#17101a', sc=k)
    prenda(A, P, T, lambda v: (v[:, 1] > 1.06) & (v[:, 1] < 1.36) & (v[:, 0] < .185), .013, '#b8903c', n=(460, 100), x=6, pinta=lambda v, c: c * (.62 + .5 * (np.abs(np.sin(v[:, 1] * 55 + np.where(np.sin(v[:, 0] * 70) > 0, 0, 1.57))) > .35))[:, None])
    H_ = lambda x, y, z: T(np.array([[x, y, z]]))[0]; cp = [H_(.03, E[1] + .13, E[2] - .10), H_(.05, E[1] + .04, E[2] - .14), H_(.045, E[1] - .10, E[2] - .15), H_(.05, E[1] - .24, E[2] - .16)]; out = [H_(.05, E[1] + .24, E[2] - .10), H_(.24, E[1] + .14, E[2] - .10), H_(.27, E[1] - .06, E[2] - .11), H_(.11, E[1] - .30, E[2] - .14)]
    def capucha(A, lo): v, t, u, s = finmesh([H_(0, E[1] + .13, E[2] - .11), H_(0, E[1] + .04, E[2] - .155), H_(0, E[1] - .10, E[2] - .165), H_(0, E[1] - .24, E[2] - .175)], out, 5 if lo else 13, 3 if lo else 7, (0, 0, -.03)); c = rgb('#4a2c4a')[None] * (1 - s[:, None] * .3); oj = np.exp(-(((u - .52) / .12) ** 2 + ((s - .62) / .16) ** 2))[:, None]; c = c * (1 - oj) + rgb('#e0b04a') * oj; oj = np.exp(-(((u - .52) / .06) ** 2 + ((s - .62) / .08) ** 2))[:, None]; c = c * (1 - oj) + rgb('#1a1018') * oj; A.put(v, t, [('head', 1 - sm(.4, .9, u)), ('chest', sm(.4, .9, u))], c, 3, 0, mir=True, two=True)
    A.parts.append(capucha); A.parts.append(lambda A, lo: A.put(*loft([H_(0, E[1] + .062, E[2] + .004), H_(0, E[1] + .10, E[2] + .004), H_(0, E[1] + .15, E[2] - .02)], [.016, .022, .003], n=6)[:2], 'head', '#d8a83a', 6, 0)); return A
hecho('naga', naga)
# ---- monstruos del mar ----
KR = [(-1.05, .02, .02, .02, .02), (-.98, .03, .07, .07, .07), (-.72, .06, .17, .16, .15), (-.42, .07, .225, .20, .19), (-.16, .05, .20, .18, .17), (.0, .02, .165, .15, .14), (.10, .0, .16, .13, .11), (.18, -.02, .12, .09, .08)]
def kraken(n):
    C = ('#4a2230', '#c08a7a'); A = cefalo(n, 5.2, piel(C[0], ('#2a121c', 'back*.7'), ('#a86a5e', 'belly*.7')), crawl=False, mantle=KR, al=1.55, ar=.080, eye=.12, tent=(2.6, .055), fin=(.03, -.75, (-.40, -1.02), [(.18, -.36), (.52, -.62), (.44, -.98), (.05, -1.14)]), c=C, look=dict(p='net', a='#1f0d16', sc=4.5, q=.55, s='wart', wet=1), nb=5, flare=2.2, tris=2200); L = A.L if hasattr(A, 'L') else 5.2; L = 5.2
    A.parts += [lambda A, lo: placas(34, .085 * L, .17 * L, '#33202c', '#8a6a5a', lambda P, N: (N[:, 1] > .25) & (P[:, 2] < -.12 * L), lean=.45, x=1)(A, lo), lambda A, lo: [A.horn([(.07 * L * s, .20 * L, -.30 * L, .036 * L), (.13 * L * s, .30 * L, -.44 * L, .026 * L), (.17 * L * s, .34 * L, -.66 * L, .002)], 'mantle', '#33202c', '#c8a88a', 7, 6) for s in (1, 1.9)][0]]
    def ganchos(A, lo):
        for q in A.rig['arms'][:8 if not lo else 0]:
            for j in range(1, 5): a, b = A.P[q['b'][j - 1]], A.P[q['b'][j]] if j < len(q['b']) else A.P[q['b'][-1]] * 2 - A.P[q['b'][-2]]; p = (a + b) / 2; d = unit(p * V(1, 1, 0) + V(0, 1e-3, 0)); r = .080 * L * (1 - (j - .5) / 5) ** .8; e = p - d * r * .6; v, t, u, g = loft([e, e - d * .035 * L, e - d * .045 * L + V(0, 0, .03 * L)], [.012 * L, .008 * L, .001], n=4); A.put(v, t, q['b'][j - 1], '#e0c8a0', 1, 0)
    A.parts.append(ganchos); return A
hecho('kraken', kraken)
def leviatan(n):
    L = 15.; W = [(-.5, 0, .001, .003, .003), (-.38, 0, .012, .016, .016), (-.18, 0, .026, .030, .030), (.05, 0, .034, .040, .040), (.24, 0, .036, .042, .042), (.345, 0, .029, .033, .035), (.39, .002, .032, .032, .036), (.44, .003, .031, .026, .034), (.475, 0, .022, .015, .025), (.5, -.002, .009, .006, .010)]; C = ('#1c3a44', '#5a9a94')
    A = pez(n, L, W, piel('#1f3f48', ('#12262e', 'top*.9'), ('#b0b494', 'bot*1.1')), (.40, 1.02, -.07, -.04, .06), eye=((.93, .55, .42), .036), hl=.125, eyec='#e8c81a', look=dict(s='scale', ss=2.6, wet=1, p='hband', a='#12262e', sc=16., q=.62), pec=(.27, -.2, .05, [(.10, -.02, .20), (.16, -.045, .12), (.13, -.05, .06), (.06, -.04, .13)], C), pel=(-.12, -.4, .03, [(.05, -.03, -.15), (.07, -.04, -.20), (.03, -.03, -.18)], C), fins=[lomo(.30, -.40, [(.30, .008), (.22, .040), (.05, .048), (-.15, .040), (-.34, .026), (-.42, .006)], C, na=30, rays=.25)], bones=9, tris=2400, k=.12, rig=dict(hz=.32, amp=.42, k=1.15, pw=1.05)); H = A.H
    def cab_(A, lo):
        A.teeth(H, .46, .98, 5 if lo else 11, .085, True, r=.020, inset=.84); A.teeth(H, .46, .95, 4 if lo else 10, .075, False, r=.018, inset=.80)
        for p in (((.14, .24, .10), (.24, .46, -.18), (.30, .54, -.60), (.28, .50, -.95)), ((.22, .10, .02), (.42, .16, -.24), (.52, .14, -.56), (.54, .08, -.76))): A.horn([tuple(H.w(q)) + (r * H.s,) for q, r in zip(p, (.050, .040, .026, .003))], 'head', '#12262e', '#8ab0a0', 8, 6)
        A.put(*finmesh([H.w((.24, .10, -.02)), H.w((.24, -.08, .0))], [H.w((.52, .36, -.36)), H.w((.60, .06, -.42)), H.w((.44, -.24, -.30))], 9, 4)[:2], 'head', '#2c6a6a', 3, 0, mir=True, two=True)
    def espinas(A, lo):
        for i, z in enumerate(np.linspace(.29, -.38, 10 if lo else 24)): h_ = .050 * (1 - abs(z - .02) * 1.5); y = A.prof(z, 1) + A.prof(z, 3) - .003; v, t, u, g = loft([A.w(0, y, z), A.w(0, y + h_ * .6, z - h_ * .18), A.w(0, y + h_ * 1.12, z - h_ * .62)], np.array([.0042, .0028, .0004]) * L, n=5); A.put(v, t, A.spw(v), ('#0f2028', '#a8c8b8', u), 1, 0)
    A.parts += [cab_, espinas, lambda A, lo: placas(150, .0125 * L, .024 * L, '#0f2028', '#2f5c60', lambda P, N: (N[:, 1] > .10) & (P[:, 2] < .33 * L), lean=.42, x=1)(A, lo), caudal(-.47, .010, [(-.60, .060), (-.55, .020), (-.52, .0), (-.55, -.018), (-.58, -.045)], C)]; return A
hecho('leviatan', leviatan)
