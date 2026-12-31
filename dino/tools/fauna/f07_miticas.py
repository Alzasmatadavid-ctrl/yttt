"""Criaturas mitológicas (261-290) y el murciélago grande de herradura (049). Diseños propios a partir de los mitos clásicos."""
from persona import *
from alas import *
from f01_mamiferos import felino, leon, zorro, primate, simio, CORTO, PELO, con, sc, hoofed, padded, scale, pelo, cuerno, cab, asta
from f02_aves import ave, GANCHO, RECTO, gota, cresta as mechon
from f03_peces import pez, cefalo, lomo, caudal, plana, solida
from f04_reptiles import cres
from f06_prehistoria import plumon, unas
F = 'miticas'
NADA = dict(l=.05, pitch=0, skull=[(-.5, 0, .3, .3, .3), (0, 0, .5, .5, .5), (.6, 0, .2, .2, .2)], eye=((.1, .1, .1), .01), lip=-.1, nose=None)
AVE = [(-.5, .0, .2, .2, .2), (-.3, .04, .36, .36, .36), (0, .08, .44, .42, .42), (.28, .05, .39, .34, .36), (.5, .0, .28, .24, .28), (.66, -.03, .16, .14, .17)]
def coloca(piv, dest, sc=1., pitch=0.): c, s = np.cos(pitch), np.sin(pitch); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); piv, dest = np.asarray(piv, float), np.asarray(dest, float); return lambda v: ((np.asarray(v, float) - piv) * sc) @ R.T + dest
def esqueleto(A, P, T, brazos=True):
    """Huesos del plan humanoide a partir de una persona ya colocada."""
    t = lambda n: T(P.j(n)[None])[0]; A.bone('root', None, (0, t('pelvis')[1], t('pelvis')[2])); A.bone('hips', 'root', t('pelvis')); A.bone('spine', 'hips', t('spine-3')); A.bone('chest', 'spine', t('spine-1')); A.bone('neck', 'chest', t('neck')); A.bone('head', 'neck', t('head'))
    if brazos: A.pair('fa', 'chest', t('l-shoulder')); A.pair('fb', 'fa', t('l-elbow')); A.pair('fc', 'fb', t('l-hand'))
    return t
CUERO = lambda P, dy=.052: lambda v: (v[:, 1] > P.ojo[1] + dy) | ((v[:, 2] < P.ojo[2] - .085) & (v[:, 1] > P.ojo[1] - .07))
BARBA = lambda P: lambda v: (v[:, 1] < P.j('mouth')[1] + .004) & (v[:, 1] > P.cuello[1] + .035) & (v[:, 2] > P.ojo[2] - .075)
def cola_hueso(A, pts, par='hips', n0=1): ns = [f'tail{i + n0}' for i in range(len(pts) - 1)]; [A.bone(n, ns[i - 1] if i else par, p) for i, (n, p) in enumerate(zip(ns, pts))]; return ns
def garras_ave(col='#c89a30', una='#1c1712', idx=0, k=1.):
    """Patas delanteras de águila: tres dedos largos con garra y uno atrás."""
    def f(A, lo, H):
        L = A.limbs[idx]; K, t = V(*L['pts'][3 if len(L['pts']) > 3 else -1]), V(*L['pts'][-1]); r = .024 * A.h * k; b = L['names'][-1] + '_l'
        for an, ln in ((-.50, .9), (0, 1.1), (.50, .9), (3.1, .55)):
            d = V(np.sin(an), 0, np.cos(an)); o = V(K[0], r * 1.6, K[2]); e = V(K[0], 0, K[2]) + d * .15 * A.h * k * ln; e[1] = r * .8; v, q, u, _ = loft([o, (o + e) / 2 + V(0, r * .7, 0), e], [r * 1.2, r, r * .75], n=4 if lo else 6); A.put(v, q, b, col, 1, 0, mir=True); c = .065 * A.h * k; v, q, u, _ = loft([e + V(0, r * .1, 0), e + d * c * .6 + V(0, r * .5, 0), e + d * c - V(0, r * .7, 0)], [r * .72, r * .48, .001], n=4); A.put(v, q, b, una, 1, 0, mir=True)
    return f
def cascos(idx=1, col='#2a221c', k=1., par=True):
    def f(A, lo, H): L = A.limbs[idx]; K, t = V(*L['pts'][3]), V(*L['pts'][-1]); h = A.h; v, q, u, _ = loft([(K[0], .085 * h, K[2]), (K[0], .045 * h, K[2] + .008 * h), (K[0], .0, K[2] + .022 * h)], np.array([.034, .043, .052]) * h * k, np.array([.036, .048, .058]) * h * k, None, 6 if lo else 10, ref=(0, 0, 1)); A.put(v, q, L['names'][-1] + '_l', col, 1, 0, mir=True)
    return f
def crin(n, L, w, col, col2, t0=.06, t1=.98, lado=1., vuelo=.4, flequillo=3, bones=('neck', 'neck2', 'head')):
    """Crin: mechones que nacen en lo alto del cuello, sobre la superficie real, y caen a los lados."""
    def f(A, lo, H):
        a, b, c = (A.P[q] for q in bones); m = n // 3 if lo else n; r = np.random.default_rng(4); B2 = lambda t: a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t
        for i in range(m):
            t = t0 + (t1 - t0) * i / max(1, m - 1); O = B2(t); e = unit(B2(min(1, t + .03)) - B2(max(0, t - .03))); up = V(0, e[2], -e[1]); h = A.surf(O + V(1e-4, 0, 0), up, 9.); p = O + up * (h[0] if h else .1 * A.h) * .97; s = 1 if i % 2 else -1; s = s if lado < 1 else 1; l = L * (.8 + .4 * r.random()) * (.75 + .35 * np.sin(t * 3)); g_ = A.surf(O + up * (h[0] if h else .1) * .35, V(1, 0, 0), 9.); W = (g_[0] * 1.06 if g_ else .10 * A.h) + .008; dz = (r.random() - .5) * .08 * A.h; q = [p - up * .01, p + V(s * W * .45, .022 * A.h, dz * .3), p + V(s * W * .95, -l * .35, dz + .02), p + V(s * W * 1.12, -l * .72, dz * 1.3), p + V(s * W * (1.05 + vuelo * .3), -l, dz * 1.6)]; k = w * (1.7 if lo else 1); v, g, u, _ = loft(q, np.array([.7, 1.2, 1.15, .8, .15]) * k, np.array([.7, 1.2, 1.15, .8, .15]) * k * .45, None, 4 if lo else 6, ref=(0, 0, 1)); A.put(v, g, bones[0] if t < .4 else bones[1] if t < .85 else bones[2], (col, col2, u), 1, 0)
        for i in range(flequillo): q = [H.w(z) for z in ((.012 + .02 * i, .20, -.02), (.03 + .03 * i, .235, .08), (.045 + .03 * i, .17, .2), (.05 + .025 * i, .11, .36))]; v, g, u, _ = loft(q, np.array([.02, .028, .021, .005]) * (1.4 if lo else 1), n=5); A.put(v, g, 'head', (col, col2, u), 1, 0, mir=True)
    return f
def haz(root, L, w, col, col2, bone='tail1', n=7, ang=.35, ondas=.06):
    """Cola de crin: haz de mechones."""
    def f(A, lo, H):
        r = np.random.default_rng(2); R = V(*root)
        for i in range(3 if lo else n): x = .05 * np.sin(i * 2.4); l = L * (.85 + .25 * r.random()); q = [R + V(x * .2, .02, .02), R + V(x * .7, .0, -.10), R + V(x * 1.6, -l * .28, -l * ang), R + V(x * 2.2 + ondas * np.sin(i), -l * .62, -l * ang * 1.05), R + V(x * 1.6, -l, -l * ang * .75)]; k = w * (1.6 if lo else 1); v, g, u, _ = loft(q, np.array([.6, .9, 1.15, .95, .15]) * k, n=4 if lo else 6); A.put(v, g, [(bone, 1 - sm(.4, .9, u)), ('tail2' if 'tail2' in A.BI else bone, sm(.4, .9, u))], (col, col2, u), 1, 0)
    return f
def cuerpoS(S): return [(z, y, w, u, d) for z, y, w, u, d in S['body']]
def con_alas(A, S, zs, b, span, chord, kind, C, **k):
    """Alas de pluma en el lomo de un cuadrúpedo: zs = altura del hombro del ala en z."""
    y, w, u, d = media(S, zs); L = k.pop('L', .86 * S['h']); alto = k.pop('alto', 1.); alas_pluma(A, (0, y, zs - .30 * b), b, span, chord, kind, {**C, 'ns': 12, 'np': 11}, cuerpoS(S), w / b, u / b, fold=False, **k); return ala_recogida(A, S, zs + .02 * S['h'], L, C, alto)
def alas_lomo(A, S, zs, sp, col, col2, n=4, largo=1., arm='#3a2a22', r=1., back=1., **k):
    """Alas de piel en el lomo. sp = envergadura en metros."""
    y, w, u, d = media(S, zs); s = sp / 2; o = V(w * .72, y + u * .70, zs); q = lambda x, y_, z: o + V(x * s, y_ * s, z * s * back); J = [o, q(.24, .10, -.10), q(.42, .10, .16)]; tips = [(1.0, .02, -.18), (.90, .0, -.52), (.68, -.02, -.70), (.44, -.03, -.72), (.24, -.03, -.62)][:n]; Fg = [[J[2], V(*(J[2] * .5 + q(*t) * .5)) + V(0, .05 * s, .06 * s), q(*t)] for t in tips]; zb = zs - .62 * s * back * largo; rt = [V(w * .75, y + u * .62, zs - .04)] + [V(media(S, z)[1] * .55, media(S, z)[0] + media(S, z)[2] * .72, z) for z in (zs - .25 * s * largo, zb)]; R = np.array([.052, .042, .030, .006]) * s * r; return alas_piel(A, J, Fg, rt, col, col2, arm=arm, armr=tuple(R), claw=(.03 * s, .02 * s, .10 * s), **k)
# ---- águila y león / águila y caballo ----
CAB_AG = lambda l, eyec='#e0a820', ears=True: dict(l=l, pitch=-10, skull=AVE, eye=((.36, .12, .26), .085), lip=-.05, nose=None, eyec=eyec, reach=1.3, hinge=(0, -.08, .3), **(dict(ear=((.17, .33, -.10), (.28, 1, -.42), .50, .10, .07)) if ears else {}))
from f02_aves import pico
def grifo(n):
    h = 1.38; S = padded(h, bulk=1.16, deep=1.1, long=1.08, legr=1.22, neck=(.14, .24, .27, .44), nr=1.22, head=CAB_AG(.40), tail=.95, paw=1.3, droop=.85); pt = lambda A, lo, H: pico(**GANCHO('#d8a82a', '#8a6a1a', 1.1))(A, lo, H)
    A = cuad(n, S, piel('#a87c40', ('#4a3320', 's(.16,.40,z)*(1-head)*(1-leg*s(.44,.36,y))'), ('#e9dfca', 'head*1.2'), ('#d6c6a4', 's(.36,.50,z)*s(.80,1.0,y)*(1-head)'), ('#c89a30', 'leg*s(.02,.12,z)*s(.42,.34,y)'), ('#d8c49a', 'belly*.6')), dict(s='short'), tris=3400, parts=[pt, garras_ave(), plumon(150, .20, .036, '#4a3320', lambda P, N: (P[:, 2] > .22 * h) & (P[:, 1] > .60 * h) & (P[:, 1] < 1.12 * h), lean=(0, -.55, -.8)), plumon(70, .16, .030, '#e4d8c0', lambda P, N: (P[:, 2] > .50 * h) & (P[:, 1] > 1.0 * h) & (P[:, 1] < 1.34 * h), 9, (0, -.7, -.6)), lambda A, lo, H: (lambda T, D: pelo([T - D * .06, T + D * .08, T + D * .20], [.03, .07, .01], '#3a2415', 'tail3')(A, lo, H))(V(*S['tailtip']), unit(V(*S['tailtip']) - V(*S['j']['tail3'])))])
    return con_alas(A, S, .34, 1.95, 3.0, .44, 'ancha', dict(c='#5a3f28', c2='#3a2818', s='#3f2c1c', p='#1f1610', win='#8a7454'), hz=1.3)
especie(F, 'grifo', grifo)
def hipogrifo(n):
    S = viejo.SPECIES['caballo'](); h = S['h']; S.pop('extra'); S['head'] = CAB_AG(.44, '#d86a1a', False); S['neck'] = [tuple(x * .92 for x in S['neck'][0]), tuple(x * .86 for x in S['neck'][1]), .8]; S['foot'] = 'pad'; S['footy'] = -1; tr = S['j']['tail1']
    A = cuad(n, S, piel('#8d8f94', ('#5c5f66', 'back*.5+low*.6'), ('#d9d8d2', 'head*1.2'), ('#c2c3c4', 's(.20,.45,z)*(1-head)*(1-leg)'), ('#a8861e', 'leg*s(.02,.12,z)*s(.40,.32,y)'), ('#e4e2dc', 'belly*.7')), dict(s='short', p='speck', a='#c4c6ca', sc=9., q=.60), tris=3400, parts=[lambda A, lo, H: pico(**GANCHO('#3a3a3e', '#1c1c20', 1.1))(A, lo, H), garras_ave('#a8861e'), cascos(1, '#26221f'), plumon(130, .22, .036, '#74777e', lambda P, N: (P[:, 2] > .20 * h) & (P[:, 1] > .62 * h) & (P[:, 1] < 1.2 * h), lean=(0, -.6, -.75)), mechon([((0, .42, -.1), (0, .85, -.62)), ((.10, .40, -.1), (.16, .76, -.60)), ((.18, .34, -.12), (.30, .60, -.56)), ((0, .36, .1), (0, .80, -.30))], .10, ('#d9d8d2', '#74777e')), haz(tr, 1.05, .050, '#3a3c42', '#1f2024', n=8)])
    return con_alas(A, S, .42, 2.2, 3.1, .42, 'ancha', dict(c='#9a9ca2', c2='#6a6d74', s='#54575e', p='#26282c', cw='#d9d8d2'), hz=1.3)
especie(F, 'hipogrifo', hipogrifo)
def corcel(n, S, p, crc, look=None, parts=(), alas=None):
    tr = S['j']['tail1']; S.pop('extra', None); A = cuad(n, S, p, look or dict(s='short'), tris=3600, parts=[crin(22, .52, .040, *crc), haz(tr, 1.15, .052, *crc, n=8)] + list(parts)); return A
def pegaso(n):
    S = viejo.SPECIES['caballo'](); S['footc'] = '#c8b890'; S['head'].update(nosec='#8a7a76', narinas=(.056, -.045, .95, .024)); A = corcel(n, S, piel('#cfcac0', ('#e8e4da', 'back*.6'), ('#b0a8a0', 'low*.5'), ('#a08c88', 'muzzle*.6'), n=(.86, .26)), ('#e8e4d8', '#bdb6a8')); return con_alas(A, S, .40, 2.35, 3.2, .42, 'ancha', dict(c='#e8e4da', c2='#d0cabd', s='#dcd7ca', p='#c2bbac', cw='#f4f1ea'), hz=1.25)
especie(F, 'pegaso', pegaso)
def unicornio(n):
    k = 1.45; hd = cab('caballo', l=.54, pitch=-40, eyec='#2a3a5a', nosec='#8a8a9a', narinas=(.056, -.045, .95, .024)); S = hoofed(k, bulk=.92, deep=.96, long=.90, legr=.92, neck=(.16, .30, .30, .54), nr=1.0, head=hd, tail=.1); S['neck'][2] = .70; S['footc'] = '#b8a468'; S['footy'] = .05 * k; Sj = S['j']; Sj.update(tail1=(0, .90 * k, -.60 * k), tail2=(0, .72 * k, -.78 * k), tail3=(0, .46 * k, -.84 * k)); S['tailtip'] = (0, .24 * k, -.80 * k); S['tail'] = sc([(.030, .022), (.022, .018), (.018, .014)], k)
    def cuer(A, lo, H):
        a, b = H.w((0, .19, .27)), H.w((0, 1.32, .92)); L = np.linalg.norm(b - a); u_ = unit(b - a); s_ = V(1, 0, 0); w_ = np.cross(u_, s_); v, t, u, _ = loft([a, (a + b) / 2, b], [.034, .020, .003], n=5 if lo else 8); A.put(v, t, 'head', ('#c8b890', '#f2ead2', u), 6, 0)
        if not lo:
            for p0 in (0, np.pi): q = np.linspace(0, .94, 30); c = [a + u_ * L * z + (s_ * np.cos(p0 + z * 26) + w_ * np.sin(p0 + z * 26)) * (.034 * (1 - z) + .003) * .92 for z in q]; v, t, u, _ = loft(c, .010 * (1 - q) + .0025, n=4); A.put(v, t, 'head', ('#e8dcb4', '#fff8e4', u), 6, 0)
    A = cuad(n, S, piel('#dcdde2', ('#f0f0f2', 'back*.5'), ('#b6bccc', 'low*.6+belly*.3'), ('#a8a4b4', 'muzzle*.5'), n=(.88, .22)), dict(s='short', ir=.10), tris=3600, parts=[crin(26, .62, .034, '#f2f3f8', '#a8b8d8', vuelo=1.), cuer, pelo([(0, .28 * k, -.80 * k), (0, .20 * k, -.83 * k), (0, .08 * k, -.80 * k)], [.03, .062, .01], '#e4e8f2', 'tail3', col2='#a8b8d8'), lambda A, lo, H: [A.put(*loft([H.w((x, -.17, .72)), H.w((x * 1.5, -.34, .72)), H.w((x * .6, -.52, .66))], [.018, .020, .002], n=5)[:2], 'jaw', '#eceef4', 1, 0) for x in (-.03, 0, .03)]]); return A
especie(F, 'unicornio', unicornio)
# ---- leones imposibles ----
CABRA = lambda l: dict(l=l, pitch=-16, skull=[(-.2, .0, .13, .13, .14), (0, .05, .19, .18, .19), (.22, .04, .19, .17, .20), (.46, -.0, .14, .125, .16), (.72, -.04, .105, .09, .115), (.93, -.06, .085, .07, .08), (1., -.07, .05, .045, .05)], eye=((.165, .08, .30), .034), ear=((.16, .10, .02), (1, .05, -.35), .34, .07, .045), nose=((0, -.03, .98), .06), lip=-.10, eyec='#c8a23a', reach=1.2)
def quimera(n):
    S = leon(); k = S['h']; A = cuad(n, S, piel('#8a5a2c', ('#6a3f1c', 'back*.5'), ('#b08a58', 'belly+chin+inner*.5'), ('#2e1a10', '(1-leg)*s(.40,.52,y)*s(.28,.42,z)*(1-head*s(.16,.36,lz))'), ('#4a4a34', 's(-.40,-.56,z)*(1-leg)')), PELO(.03), tris=3400); A.bone('cn', 'spine', (0, 1.06 * k, -.12)); at = (0, 1.42 * k, .06); A.core.append(Cone((0, .92 * k, -.16), at, .15, .085, .10)); H2 = A.head(CABRA(.36), at, bone='cab', jaw='cabj', par='cn'); A.sp.insert(4, ('cn', V(0, 1.22 * k, -.03))); A.sp = [q for q in A.sp if q[0] != 'cn']
    w0 = A.weights
    def pes(P):
        w = w0(P); g = sm(.98 * k, 1.16 * k, P[:, 1]) * sm(.34, .22, P[:, 2]) * sm(-.6, -.45, P[:, 2]); g = g * (1 - w[:, A.BI['cab']] - w[:, A.BI['cabj']]); w = w * (1 - g[:, None]); w[:, A.BI['cn']] += g; return w
    A.weights = pes; A.parts += [lambda A, lo: A.eye(H2, lo, bone='cab'), lambda A, lo: A.horn([tuple(H2.w(p)) + (r * .36,) for p, r in (((.09, .20, .10), .062), ((.17, .50, -.04), .056), ((.28, .68, -.34), .046), ((.38, .60, -.66), .032), ((.42, .38, -.78), .006))], 'cab', '#3a3226', '#8a7a5c', 10, 7), lambda A, lo: A.put(*loft([H2.w((0, -.17, .80)), H2.w((0, -.40, .80)), H2.w((0, -.62, .70))], [.022, .026, .002], n=6)[:2], 'cabj', '#4a3420', 1, 0)]
    q = [(0, .86 * k, -.66), (0, .92 * k, -.98), (0, 1.20 * k, -1.18), (0, 1.52 * k, -1.06), (0, 1.66 * k, -.84), (0, 1.66 * k, -.66)]; A.bone('tail4', 'tail3', q[3]); A.bone('tail5', 'tail4', q[4]); [A.P.__setitem__(f'tail{i + 1}', V(*q[i])) for i in range(3)]; A.core = [c for c in A.core if not (isinstance(c, Cone) and min(np.asarray(c.a)[2], np.asarray(c.b)[2]) < -.72)]
    def serp(A, lo):
        c = curve([p + (r,) for p, r in zip(q, (.085, .070, .062, .056, .050, .048))], 12 if lo else 30); v, t, u, g = loft(c[:, :3], c[:, 3], n=5 if lo else 10); up = np.sin(g); co = rgb('#4a5a2c') * (.8 + .4 * noise3(v, 30, 3))[:, None]; b_ = (np.abs(np.sin(u * 34)) < .35)[:, None]; co = np.where(b_, rgb('#1f2614'), co); A.put(v, t, cadena(A, u, [f'tail{i + 1}' for i in range(5)]), co, 7, 0); e = V(*q[-1]); v, t, u, g = loft([e, e + V(0, .012, .06), e + V(0, .006, .15), e + V(0, -.012, .22)], [.050, .078, .058, .018], [.045, .052, .036, .014], [.04, .036, .024, .010], 6 if lo else 10); A.put(v, t, 'tail5', '#4a5a2c', 7, 0); v, t = ball(e + V(.052, .030, .10), .016, 8, 6); A.put(v, t, 'tail5', '#e0b020', 2, np.clip((v - v.mean(0)) @ unit((1, .1, .3)) / .016, 0, 1), mir=True); [A.put(*loft([e + V(.024, -.01, .19), e + V(.024, -.06, .185)], [.008, .001], n=4)[:2], 'tail5', '#efe8d4', 1, 0, mir=True) for _ in (0,)]
    A.parts.append(serp); A.rig['tailx'] = ['tail4', 'tail5']; return A
especie(F, 'quimera', quimera)
def manticora(n):
    k = 1.42; S = felino(k, .9, l=.3, bulk=1.14, legr=1.22, long=1.08, paw=1.35, droop=.4, head=NADA); S['mane'] = sc([Blob((0, .93, .60), (.20, .26, .17), k=.08), Blob((0, .74, .50), (.17, .25, .17), k=.08)], k); S['shag'] = (.10, 13, .5, .72, .28); S['tail'] = sc([(.05, .045), (.045, .04), (.04, .035)], k); P = Persona('m', 'max', 'average', aj={'head/head-age-incr': .7, 'head/head-square': .5, 'chin/chin-bones-incr': .5}); T = coloca(P.j('head'), (0, S['j']['head'][1] + .05, S['j']['head'][2] + .10), 1.95, .06)
    A = cuad(n, S, piel('#8f3a22', ('#6a2616', 'back*.5'), ('#b87050', 'belly+inner*.5'), ('#2a120c', '(1-leg)*s(.44,.56,y)*s(.26,.40,z)')), PELO(.028), tris=3200, eyes=False); poner(A, P, T, lambda v: v[:, 1] > P.cuello[1] - .02, dict(neck_01='neck2', head='head', spine_03='neck2', clavicle='neck2', upperarm='neck2'), '#9a5a40', (1100, 220), '#d8a01a', '#1c0e0a', pelo='#2a120c', sc=1.95); melena(A, P, T, 54, .22, .017, '#2a120c', '#6a2c1a', CUERO(P, .05), dict(head='head', spine_03='neck2'), (0, -.75, -1.), sc=1.95, alza=.55, rizo=.08); melena(A, P, T, 36, .13, .0085, '#2a120c', '#6a2c1a', BARBA(P), dict(head='head', spine_03='neck2'), (0, -1, .05), 4, sc=1.95, seed=8, alza=.3)
    q = [(0, .80 * k, -.62 * k), (0, .90 * k, -.92 * k), (0, 1.16 * k, -1.12 * k), (0, 1.46 * k, -1.06 * k), (0, 1.62 * k, -.84 * k)]; [A.P.__setitem__(f'tail{i + 1}', V(*q[i])) for i in range(3)]; A.bone('tail4', 'tail3', q[3]); A.core = [c for c in A.core if not (isinstance(c, Cone) and min(np.asarray(c.a)[2], np.asarray(c.b)[2]) < -.66 * k)]
    def cola(A, lo):
        c = curve([p + (0,) for p in q], 11)[:, :3]
        for i in range(10): r = (.090 - .003 * i); a, b = c[i], c[i + 1]; v, t, u, g = loft([a, (a + b) / 2, b], [r * .72, r * 1.08, r * .72], n=5 if lo else 9); A.put(v, t, f'tail{min(4, 1 + i * 4 // 10)}', '#5a2014', 1, 0); (not lo) and [A.horn([tuple((a + b) / 2 + unit(d) * r * .8) + (.012,), tuple((a + b) / 2 + unit(d) * r * 2.1) + (.0015,)], f'tail{min(4, 1 + i * 4 // 10)}', '#2a120c', '#c8a878', 4, 3, mir=False) for d in ((.9, .3, 0), (-.9, .3, 0), (.0, .5, -.9))]
        e = c[-1]; v, t = ball(e + V(0, .03, .05), (.115, .12, .13), 7 if lo else 12, 5 if lo else 8); A.put(v, t, 'tail4', '#6a2616', 7, 0); A.horn([tuple(e + V(0, .05, .13)) + (.050,), tuple(e + V(0, .02, .27)) + (.030,), tuple(e + V(0, -.12, .36)) + (.002,)], 'tail4', '#1a0c08', '#3a1a10', 8, 7, mir=False)
    A.parts.append(cola); A.rig['tailx'] = ['tail4']; return alas_lomo(A, S, .30 * k, 5.4, '#6a2a1c', '#b05a34', 4, arm='#4a1a10', r=.55)
especie(F, 'manticora', manticora)
def esfinge(n):
    k = 1.55; S = felino(k, .86, l=.3, bulk=1.06, legr=1.12, long=1.12, paw=1.25, head=NADA); J = S['j']; J['neck2'] = (0, .90 * k, .46 * k); J['head'] = (0, 1.10 * k, .50 * k); S['neck'][1] = (.05 * k, .03 * k); S['neck'][0] = (S['neck'][0][0], .10 * k); P = Persona('f', 'average', 'average', 'african', aj={'eyes/*-eye-scale-incr': .4, 'cheek/*-cheek-bones-incr': .5, 'mouth/mouth-upperlip-volume-incr': .4}); T = coloca(P.j('head'), (0, J['head'][1], J['head'][2] + .02), 1.6)
    A = cuad(n, S, piel('#b08a50', ('#94703c', 'back*.5'), ('#dcc8a0', 'belly+inner*.5'), ('#4a3018', 'tip*1.4')), CORTO(), tris=3200, eyes=False); m = dict(neck_01='neck2', head='head', spine_03='neck', clavicle='neck', upperarm='neck'); poner(A, P, T, lambda v: v[:, 1] > P.cuello[1] - .10, m, '#a87a4c', (1200, 240), '#c89a2a', '#17100c', '#8a4a3a', sc=1.6)
    raya = lambda v, c: np.where((np.sin((v[:, 1] * 1.6 + np.abs(v[:, 2]) * .9) * 150) > 0)[:, None], rgb('#c89a34'), rgb('#1f3a6a')) * (.85 + .2 * noise3(v.astype(np.float32), 20, 2))[:, None]; E = P.ojo; prenda(A, P, T, lambda v: ((v[:, 1] > E[1] + .045) | (v[:, 2] < E[2] - .072)) & (v[:, 1] > P.cuello[1] + .01), lambda v: .012 + .020 * sm(E[1] + .05, E[1] - .05, v[:, 1]), '#c89a34', m, (700, 160), 1, raya)
    def lapp(A, lo):
        G = [[T(np.array([[.088 + .020 * q + .006 * np.sin(np.pi * s), E[1] + .02 - .30 * q, E[2] - .085 + .085 * s + .055 * q]]))[0] for s in np.linspace(0, 1, 3 if lo else 6)] for q in np.linspace(0, 1, 5 if lo else 16)]; v, t, u, s = sheet(G); c = np.where((np.sin(u * 60) > 0)[:, None], rgb('#c89a34'), rgb('#1f3a6a')); A.put(v, t, [('head', 1 - sm(.3, .8, u)), ('neck2', sm(.3, .8, u))], c, 1, 0, mir=True, two=True); v, t, u, g = loft(T(np.array([[0, E[1] + .085, E[2] - .01], [0, E[1] + .115, E[2] + .012], [0, E[1] + .135, E[2] + .002], [0, E[1] + .128, E[2] + .022]])), [.014, .016, .013, .004], n=6); A.put(v, t, 'head', '#d8a83a', 6, 0)
    A.parts.append(lapp); A.parts.append(lambda A, lo: collar(A, lo, S, k)); return con_alas(A, S, .30 * k, 2.1, 3.0, .42, 'ancha', dict(c='#c89a50', c2='#a87a3a', s='#2a4a7a', p='#1a2a4a', cw='#e8d8b0'), hz=1.25)
def collar(A, lo, S, k):
    a, b = A.P['neck2'], A.P['neck']; up = unit(a - b); s = V(1, 0, 0); f = np.cross(s, up); c = a * .55 + b * .45
    for j, (r, h_, co) in enumerate(((.30, .0, '#d8a83a'), (.335, -.045, '#1f6a6a'), (.37, -.09, '#d8a83a'))): q = np.linspace(0, 2 * np.pi, 11 if lo else 25); v, t, u, g = sheet([[c + up * (h_ + dy) + (s * np.sin(z) * .86 + f * np.cos(z) * 1.05) * (r * k / 1.55 + dr) for z in q] for dy, dr in ((.024, .0), (.02, .012), (-.02, .016), (-.026, .002))]); nn = norms(v, t); t = t if (nn * (v - c)).sum() > 0 else t[:, ::-1]; A.put(v, t, 'neck', co, 6, 0, two=True)
especie(F, 'esfinge', esfinge)
# ---- varias cabezas ----
def cerbero(n):
    k = 1.34; H = cab('lobo', l=.60, eyec='#e8501a', skull=[(-.2, .0, .20, .20, .20), (.02, .07, .29, .24, .26), (.2, .06, .30, .22, .27), (.4, -.0, .22, .155, .20), (.62, -.04, .17, .115, .15), (.86, -.06, .145, .09, .12), (.97, -.07, .08, .05, .06)], ear=((.17, .20, .02), (.5, 1, -.35), .26, .09, .05), mouth=(.30, 1.02, -.11, -.10, .05), add=[((.16, -.05, .22), (.13, .13, .16))]); S = padded(k, bulk=1.24, deep=1.1, long=1.02, legr=1.32, neck=(.15, .12, .30, .24), nr=1.2, head=H, tail=.9, paw=1.45, droop=.5); S['tail'] = sc([(.055, .04), (.04, .03), (.03, .008)], k); S['shag'] = (.05, 14, .4, .8)
    A = cuad(n, S, piel('#1f1c1d', ('#141213', 'back*.5'), ('#3a2a26', 'belly+chin*.7'), ('#4a2018', 'muzzle*.35')), PELO(.022), tris=3600, chest=1.); A.limb('k', 'chest', [(.09 * k, .80 * k, .34 * k), (.22 * k, .92 * k, .52 * k)], [(.155 * k, .115 * k), (.115 * k, .095 * k)], k, keys='ab', tip=(.315 * k, 1.02 * k, .66 * k), blend=(.10, .05), sx=(1., 1.)); H2 = A.head(dict(H, pitch=-8), (.315 * k, 1.02 * k, .66 * k), bone='kh', jaw='kj', par='kb', yaw=26, side=True); A.rig['tent'] = [dict(b=['ka_l', 'kb_l', 'kh_l'], a=.075, w=1.1, p=0, x=.8, y=1), dict(b=['ka_r', 'kb_r', 'kh_r'], a=.075, w=1.25, p=2.2, x=.8, y=1)]
    H1 = A.heads[0]; dt = lambda H: lambda A, lo: (A.teeth(H, .42, .95, 4 if lo else 9, .085, True, r=.020, inset=.80), A.teeth(H, .44, .93, 3 if lo else 8, .070, False, r=.018, inset=.76)); A.parts += [dt(H1), dt(H2), lambda A, lo: A.eye(H2, lo)]
    def nariz(H):
        def f(A, lo): b = H.bone if H.bone in A.BI else H.bone + '_l'; v, t = ball((0, 0, 0), np.array([.085, .06, .05]) * H.s, 8, 6); o = H.w((0, .01, .96)); A.put(v @ H.R + o, t, b, '#0c0a0a', 7, 0, mir=H.bone != 'head')
        return f
    A.parts += [nariz(H1), nariz(H2)]
    def pinchos(A, lo):
        for a, b, r, bn, mir in ((A.P['neck'], A.P['neck2'], .235, 'neck', False), (A.P['ka_l'], A.P['kb_l'], .185, 'ka_l', True)):
            c = a * .25 + b * .75; up = unit(b - a); s = unit(np.cross(up, V(0, 0, 1) if abs(up[2]) < .9 else V(0, 1, 0))); f = np.cross(up, s); q = np.linspace(0, 2 * np.pi, 9 if lo else 21); v, t, u, g = sheet([[c + up * dy + (s * np.cos(z) + f * np.sin(z)) * (r * k / 1.34 + dr) for z in q] for dy, dr in ((-.04, .0), (-.035, .014), (.035, .014), (.04, .0))]); nn = norms(v, t); t = t if (nn * (v - c)).sum() > 0 else t[:, ::-1]; A.put(v, t, bn, '#3a3432', 6, 0, mir=mir, two=True)
            for z in np.linspace(0, 2 * np.pi, 5 if lo else 11)[:-1]: d = s * np.cos(z) + f * np.sin(z); A.horn([tuple(c + d * r * k / 1.34) + (.020,), tuple(c + d * (r * k / 1.34 + .11)) + (.002,)], bn, '#6a6460', '#c8c0b4', 5, 3, mir=mir, x=6)
    A.parts.append(pinchos); return A
especie(F, 'cerbero', cerbero)
SIERPE = lambda l, eyec='#e8c020': dict(l=l, pitch=-14, skull=[(-.25, .0, .17, .17, .17), (0, .05, .26, .22, .22), (.2, .06, .29, .21, .23), (.42, .02, .22, .16, .19), (.65, -.01, .165, .12, .15), (.86, -.03, .14, .09, .11), (.98, -.05, .08, .05, .06)], eye=((.235, .15, .32), .045), mouth=(.18, 1.02, -.07, -.08, .055), eyec=eyec, gum='#6a1f1c', lid=.6, nose=None, reach=1.25)
def hidra(n):
    k = 1.75; S = hoofed(1., low=.18, bulk=1.75, deep=1.15, long=1.0, legr=1.7, neck=(.16, .34, .40, .74), nr=.92, head=SIERPE(.62), tail=.2); S['j'].update(tail1=(0, .60, -.62), tail2=(0, .34, -1.15), tail3=(0, .13, -1.80)); S['tailtip'] = (0, .06, -2.55); S['tail'] = [(.20, .14), (.14, .075), (.075, .010)]; S['neck'] = [(.145, .098), (.098, .072), .95]; S['foot'] = 'pad'; S['footy'] = -1; S['front']['fr'] *= 1.5; S['hind']['fr'] *= 1.5; S = scale(S, k)
    pi = piel('#3a5a4a', ('#24392f', 'back*.7'), ('#a8a878', 'belly+chin*.9'), ('#2a4a4a', 'head*crown*.6')); A = cuad(n, S, pi, dict(s='scale', ss=2.2, p='band', a='#1c2e28', sc=5.5, q=.72), tris=4200, blend=(.12, .06, .03)); hs = [A.heads[0]]; T = []
    for id_, pts, yaw, l in (('k', [(.13, .66, .36), (.30, .92, .56), (.40, 1.22, .62), (.46, 1.40, .78)], 18, .56), ('m', [(.17, .60, .30), (.46, .70, .50), (.72, .92, .56), (.84, 1.04, .72)], 38, .50)):
        q = [tuple(np.array(p) * k) for p in pts]; A.limb(id_, 'chest', q[:3], [(.125 * k, .088 * k), (.088 * k, .070 * k), (.070 * k, .060 * k)], k, keys='abc', tip=q[3], blend=(.09, .04, .03), sx=(1, 1, 1)); H = A.head(dict(SIERPE(l)), q[3], bone=id_ + 'h', jaw=id_ + 'j', par=id_ + 'c', yaw=yaw, side=True); hs.append(H); T += [dict(b=[f'{id_}{c}_{s}' for c in 'abch'], a=.11, w=1.0 + i * .2, p=i * 2.1 + (id_ == 'm') * 1.1, x=1, y=1) for i, s in enumerate('lr')]
    A.rig['tent'] = T
    def cab_(H):
        def f(A, lo):
            A.teeth(H, .34, .96, 4 if lo else 8, .075, True, r=.017, inset=.84); A.teeth(H, .36, .94, 3 if lo else 7, .06, False, r=.015, inset=.80); b = H.bone if H.bone in A.BI else H.bone + '_l'; off = b.endswith('_l')
            for x, y, z, a in ((.16, .22, .02, .30), (.24, .12, -.02, .26), (.08, .27, .06, .30)):
                for s in ((1, -1) if off else (1,)): A.horn([tuple(H.w((x * s, y, z))) + (.036 * H.s,), tuple(H.w((x * 1.5 * s, y + a * .45, z - a * .8))) + (.022 * H.s,), tuple(H.w((x * 1.8 * s, y + a * .6, z - a * 1.7))) + (.002 * H.s,)], b, '#1c2e28', '#8a9a7a', 6, 5)
        return f
    A.parts += [cab_(H) for H in hs] + [(lambda A, lo, H=H: A.eye(H, lo)) for H in hs[1:]] + [lambda A, lo: cres(k, 34, .50, -2.3, .055, '#1c2e28', .012, -.5)(A, lo)]; return A
especie(F, 'hidra', hidra)
def kitsune(n):
    k = .82; S = zorro(k, .5, 1.12); S['tail'] = []; A = cuad(n, S, piel('#e9e2d4', ('#f6f2ea', 'belly+chin+head*.5'), ('#c85a2a', 'low*.9+ear*.6+g(ly,.17,.04)*g(lx,.0,.05)*head*1.2+g(ly,.02,.05)*g(lx,.19,.05)*head'), n=(.88, .24)), PELO(.045), tris=2800); R = V(0, .80 * k, -.60 * k); Q = []; T = []; idx = [(0, .55), (.32, .50), (.64, .42), (.98, .30), (1.34, .14)]
    for i, (a, lift) in enumerate(idx):
        d = unit(V(np.sin(a), .35 + lift, -np.cos(a) * .9)); L = k * (1.25 - .07 * i); P_ = [R + V(np.sin(a) * .03, 0, 0), R + d * L * .28 + V(0, .02, 0), R + d * L * .58 + V(0, .10 * L, 0), R + d * L * .84 + V(0, .24 * L, .02), R + d * L * .98 + V(0, .42 * L, .10 * L)]
        if i == 0: b = [A.bone(f'c0{q}', f'c0{"abc"["abc".index(q) - 1]}' if q != 'a' else 'hips', P_[j]) for j, q in enumerate('abc')]; T.append(dict(b=b, a=.10, w=1.3, p=0, x=.7, y=1)); w = b
        else: [A.pair(f'c{i}{q}', f'c{i}{"abc"["abc".index(q) - 1]}' if q != 'a' else 'hips', P_[j]) for j, q in enumerate('abc')]; T += [dict(b=[f'c{i}{q}_{s}' for q in 'abc'], a=.10, w=1.3 + .07 * i, p=i * .9 + (s == 'r') * .5, x=.7, y=1) for s in 'lr']; w = [f'c{i}{q}_l' for q in 'abc']
        Q.append((P_, w, i))
    def colas(A, lo):
        for P_, w, i in Q: v, t, u, g = loft(curve([tuple(p) for p in P_], 6 if lo else 14), np.interp(np.linspace(0, 1, 6 if lo else 14), [0, .25, .6, .85, 1], [.030, .060, .088, .060, .004]) * k / .82, n=5 if lo else 9); e = sm(.72, .86, u)[:, None]; c = rgb('#efe8dc') * (1 - e) + rgb('#c85a2a') * e; A.put(v, t, cadena(A, u, w), c, 0, .9, mir=i > 0)
    def fuegos(A, lo):
        for P_, w, i in Q[::2 if lo else 1]: e = P_[-1] + V(0, .12, .02); v, t, u, g = loft([e - V(0, .05, 0), e, e + V(0, .06, .01), e + V(0, .13, -.01)], [.012, .030, .018, .001], n=6); A.put(v, t, w[-1], ('#4aa8e8', '#bfe6ff', u), 5, 0, mir=i > 0)
    A.parts += [colas, fuegos]; A.rig['tent'] = T; return A
especie(F, 'kitsune', kitsune)
# ---- aves del mito ----
def fenix(n):
    C = dict(c='#b8341a', c2='#8a1f12', s='#d8701e', p='#e8a82a', tip='#f8d860', cw='#f0b83a')
    def colas(A, lo, w, b, R):
        A.bone if False else None
        for i, (a, l) in enumerate(((0, 2.9), (.16, 2.6), (.32, 2.1))):
            p = [w((np.sin(a) * .1, .02, -.46)), w((np.sin(a) * .6, .06, -.46 - l * .35)), w((np.sin(a) * 1.0, .02, -.46 - l * .7)), w((np.sin(a) * 1.25, .10, -.46 - l))]; c = curve([tuple(q) for q in p], 6 if lo else 16); v, t, u, g = loft(c, np.interp(np.linspace(0, 1, len(c)), [0, .7, 1], [.030, .018, .010]) * b, n=4); A.put(v, t, [('tail1', 1 - sm(.2, .6, u)), ('tail2', sm(.2, .6, u))], ('#d8501a', '#f0b030', u), 3, .6, mir=i > 0); e = c[-1]; d = unit(c[-1] - c[-3])
            for j, (r, co, x) in enumerate(((.17, '#e8881e', 3), (.10, '#f8d860', 5), (.045, '#2a6ab0', 5))): v, t, u, s = plume(e - d * r * b * .9, e + d * r * b * 1.1, r * b * .8, V(0, 1, 0) @ R + V(0, .0, 0), 3 if lo else 6, 0, .7); A.put(v + (V(0, 1, 0) @ R) * .004 * j, t, 'tail2', co, x, 1, mir=i > 0, two=True)
    A = ave(n, b=.95, p=piel('#b8341a', ('#e88a24', 'breast*1.1+neck*.5'), ('#f0b83a', 'head*.7+bel*.4'), ('#8a1f12', 'bak*.6')), tilt=32, body=(.17, .18), leg=.62, lr=.028, legc='#d8a02a', neck=[(0, .36, .50), (0, .60, .52)], nn=3, nr=(.088, .062), head=.20, beak=GANCHO('#e8b83a', '#b87a1a', .9, .8), eyec='#f8e060', span=3.1, chord=.46, wing='ancha', wc=C, tail=dict(l=.8, wd=.11, n=9, spread=.35, col='#d8701e', tip='#f8d860', shape='larga', n2=True), hz=1.7, amp=.7, crest=[mechon([((0, .42, -.05), (0, 1.15, -.5)), ((.08, .40, -.05), (.18, 1.05, -.55)), ((.16, .36, -.08), (.36, .86, -.60)), ((0, .40, .12), (0, 1.05, -.16))], .11, ('#e8881e', '#f8e060'), x=5)], extra=[colas], look=dict(gl='#ff8a2a', ge=.5), tris=1900); A.rig['tailx'] = ['tail2']; return A
especie(F, 'fenix', fenix)
def roc(n):
    A = ave(n, b=5.2, p=piel('#5a4a3a', ('#3a2e24', 'bak*.7'), ('#8a7454', 'breast*.7+neck*.6'), ('#c8b48a', 'head*.6')), tilt=34, body=(.19, .20), leg=.52, lr=.042, legc='#8a7a4a', neck=[(0, .36, .48), (0, .54, .54)], nn=3, nr=(.115, .092), head=.25, beak=GANCHO('#4a4030', '#2a241c', 1.35, 1.3), eyec='#e86a1a', span=3.0, chord=.50, wing='ancha', wc=dict(c='#5a4836', c2='#3f3226', s='#33281e', p='#1c1610', win='#a89470', bars=('#4a3a2a', 3)), tail=dict(l=.75, wd=.13, n=9, spread=.42, col='#4a3a2a', band=('#a89470', .8, .06)), hz=.55, amp=.5, gl=1.1, toel=.21, claw=1.5, thigh=1.35, crest=[lambda A, lo, H: [A.horn([tuple(H.w(p)) + (r * H.s,) for p, r in (((x, .36, z), .075), ((x * 1.5, .62, z - .28), .05), ((x * 1.7, .70, z - .66), .004))], 'head', '#3a3024', '#a8946a', 7, 6) for x, z in ((.18, .02), (.30, -.12))]], tris=2200, look=dict(ss=1.5)); A.parts.append(lambda A, lo: plumon(90, .75, .12, '#4a3a2a', lambda P, N: (P[:, 1] > .62 * A.h), 4, (0, -.6, -.8))(A, lo)); return A
especie(F, 'roc', roc)
def basilisco(n):
    b = .85; A = ave(n, b=b, p=piel('#5a5a2a', ('#8a3a1c', 'neck*.8+breast*.6'), ('#2a3a24', 'bak*.7'), ('#c89a2a', 'g(nz,.6,.25)*neck*.5'), ('#b83a24', 'head*.9')), tilt=26, body=(.17, .18), leg=.72, lr=.040, legc='#8a7a34', toel=.20, claw=1.4, neck=[(0, .36, .44), (0, .60, .46)], nn=3, nr=(.10, .075), head=.24, beak=dict(up=[(.42, .02, .15, .16), (.72, .0, .10, .12), (.98, -.10, .02, .02)], low=[(.42, -.10, .12, .08), (.84, -.12, .03, .03)], a='#c8a040', b='#8a6a1a'), eyec='#f0d020', wing=None, tail=None, tris=2200, thigh=1.3, crest=[lambda A, lo, H: aleta([H.w((0, .34, z)) for z in (.42, .2, -.02, -.25)], [H.w((0, y, z)) for y, z in ((.44, .50), (.72, .42), (.56, .28), (.86, .14), (.62, .02), (.88, -.16), (.58, -.28), (.66, -.46))], 'head', '#a81f1c', '#d8402a', 16, 4, x=0)(A, lo), gota((.10, -.36, .42), (.07, .20, .10), '#b8281f')]); a = np.radians(26); R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]], np.float32); hy = .72 * b; bc = V(0, hy + .18 * b * .62 + np.sin(a) * .16 * b, 0); w = lambda p: V(*p) * b @ R + bc
    q = [w((0, .0, -.44)), V(0, .42 * b, -.95 * b), V(0, .16 * b, -1.45 * b), V(0, .09 * b, -2.0 * b), V(0, .07 * b, -2.6 * b), V(0, .10 * b, -3.2 * b)]; A.P['tail1'] = q[0]; ns = ['tail1'] + [A.bone(f'tail{i + 1}', f'tail{i}', q[i]) for i in range(1, 5)]
    def cola(A, lo):
        c = curve([tuple(p) for p in q], 12 if lo else 32); r = np.interp(np.linspace(0, 1, len(c)), [0, .12, .5, 1], [.13, .125, .08, .006]) * b; v, t, u, g = loft(c, r, n=5 if lo else 10); up = np.sin(g); co = rgb('#3a4a2a') * (.75 + .45 * noise3(v, 16, 3))[:, None]; e = sm(-.3, -.7, up)[:, None]; co = co * (1 - e) + rgb('#b0a468') * e; z = ((np.abs(np.sin(u * 30)) < .3) & (up > -.4))[:, None]; co = np.where(z, rgb('#6a2a1c'), co); A.put(v, t, cadena(A, u, ns), co, 0, 0)
        for i in range(1, len(c) - 3, 3 if lo else 1): p = c[i]; h_ = r[i] * .9; v, t, u, g = loft([p + V(0, r[i] * .8, 0), p + V(0, r[i] + h_, -h_ * .6)], [r[i] * .22, .001], [r[i] * .4, .002], None, 4); A.put(v, t, ns[min(4, int(i / len(c) * 5))], '#6a2a1c', 1, 0)
    A.parts.append(cola); A.rig['tailx'] = ns[1:]; x = 1.7; J = [w((.11, .10, .28)), w((x * .30, .20, .10)), w((x * .52, .18, .40))]; Fg = [[J[2], w((x * .78, .22, .30)), w((x, .10, -.05))], [J[2], w((x * .68, .20, .02)), w((x * .80, .06, -.42))], [J[2], w((x * .52, .16, .0)), w((x * .52, .04, -.60))]]; return alas_piel(A, J, Fg, [w((.12, .08, .16)), w((.12, .06, -.10)), w((.10, .04, -.34))], '#6a2a1c', '#c87a3a', arm='#4a3a20', armr=(.040 * b, .032 * b, .022 * b, .005 * b), claw=(.02 * b, .02 * b, .08 * b), hz=2.2, amp=.7)
especie(F, 'basilisco', basilisco)
def murcielago(n):
    b = .062 * 2.6; A = ave(n, b=b, p=piel('#6a4c34', ('#4a3424', 'bak*.6'), ('#a88a68', 'bel+breast*.6'), ('#3a2a20', 'ear')), tilt=8, body=(.26, .25), leg=.34, lr=.022, foot='garra', legc='#33241c', toel=.14, neck=[(0, .16, .48), (0, .20, .54)], nn=2, nr=(.17, .16), head=.42, hs=[(-.4, .02, .26, .26, .26), (-.1, .08, .36, .34, .34), (.15, .08, .34, .30, .32), (.4, -.0, .24, .19, .22), (.6, -.05, .17, .13, .15), (.74, -.07, .10, .08, .09)], eye=((.24, .10, .34), .040), eyec='#0c0a0a', beak=None, wing=None, tail=None, tris=1500, look=dict(s='fur', len=.05), crest=[lambda A, lo, H: aleta([H.w((x, .02, .66)) for x in (-.13, 0, .13)], [H.w((x, y, .74)) for x, y in ((-.19, -.06), (-.17, .12), (-.06, .20), (0, .34), (.06, .20), (.17, .12), (.19, -.06))], 'head', '#7a5a4a', '#a07a66', 12, 3)(A, lo), lambda A, lo, H: aleta([H.w(p) for p in ((.10, .32, .16), (.22, .30, .02), (.28, .18, -.08))], [H.w(p) for p in ((.10, .70, .20), (.22, 1.02, .10), (.38, .86, -.02), (.42, .52, -.10), (.34, .24, -.10))], 'head', '#3a2a22', '#6a4c3c', 10, 4, mir=True)(A, lo)]); a = np.radians(8); R = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]], np.float32); bc = V(0, .34 * b + .25 * b * .62 + np.sin(a) * .16 * b, 0); w = lambda p: V(*p) * b @ R + bc; x = 2.9
    J = [w((.20, .10, .30)), w((x * .24, .12, .02)), w((x * .46, .12, .42))]; Fg = [[J[2], w((x * .74, .14, .46)), w((x, .08, .10))], [J[2], w((x * .74, .12, .10)), w((x * .84, .02, -.42))], [J[2], w((x * .54, .10, -.02)), w((x * .54, .0, -.62))]]; return alas_piel(A, J, Fg, [w((.22, .06, .18)), w((.20, .02, -.14)), w((.10, -.04, -.50))], '#2a1f1a', '#5a4236', arm='#2a1f1a', armr=(.050 * b, .036 * b, .022 * b, .008 * b), claw=(.0, .02 * b, .10 * b), hz=5.5, amp=.95, up=.05, gl=.35)
especie('mamiferos', 'murcielago_herradura', murcielago)
