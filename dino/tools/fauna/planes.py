"""Plantillas por tipo de cuerpo. Cada una devuelve un Animal listo para esculpir; las especies solo cambian medidas, piezas y piel."""
import copy
from motor import *
import species as viejo

NS = dict(np=np, g=lambda v, c, w: np.exp(-((v - c) / w) ** 2), s=sm, abs=np.abs, sin=np.sin, max=np.maximum, min=np.minimum, sign=np.sign)
def mask(q, e):
    if not isinstance(e, str): return np.asarray(e(q), np.float32)
    P = q['P']; L = q['lz']; return np.clip(eval(e, NS, dict(q, x=np.abs(P[:, 0]), y=P[:, 1], z=P[:, 2], lx=np.abs(L[:, 0]), ly=L[:, 1], lz=L[:, 2])) * np.ones(len(P)), 0, 1)
def piel(base, *capas, n=(.82, .36), f='n1', m=None):
    """Color por capas: (color, zona[, fuerza]). Las zonas son expresiones: 'belly+chin', 's(.2,.4,y)', 'g(z,.3,.1)*back'. m = dónde se ve el dibujo (rayas, manchas)."""
    def p(q):
        q.setdefault('tail', sm(q.get('tz', -.6), q.get('tz', -.6) - .06, q['P'][:, 2])); q['tip'] = sm(.10, .05, q['u']) * (1 - q['head']); c = np.repeat(rgb(base)[None], len(q['P']), 0)
        for L in capas: t = (mask(q, L[1]) * (L[2] if len(L) > 2 else 1.))[:, None]; c = c * (1 - t) + rgb(L[0]) * t
        return (c * (n[0] + n[1] * q[f])[:, None]).astype(np.float32), (mask(q, m) if m else np.ones(len(c), np.float32))
    return p
def cab(k, **o):
    """Cabeza de una especie ya hecha, con cambios."""
    h = copy.deepcopy(viejo.SPECIES[k]()['head']); h.update(o); return h

def cuad(name, S, piel_=None, look=None, tris=3000, crawl=False, parts=(), eyes=True, **kw):
    """Cuatro patas: parte de hoofed, padded o crawler."""
    k = S['h']; A = Animal(name, k); J = S['j']; A.tris = tris; bl = kw.get('blend', (.10, .055, .03)); dp = kw.get('chest', .88)
    for L in (S['front'], S['hind']):
        for q in L.get('m', []): q.k = min(q.k, .085 * k)
        L['r'] = [tuple(np.array(L['r'][0]) * (.9, .95))] + list(L['r'][1:])
    S['body'] = [(z, y, w, u, d * (dp if d > .16 * k else 1)) for z, y, w, u, d in S['body']]
    A.grid = S.get('grid', 1) * kw.get('grid', 1); A.shag = S.get('shag')
    for n, p in (('root', None), ('hips', 'root'), ('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('neck2', 'neck')): A.bone(n, p, J[n])
    for n, p in (('tail1', 'hips'), ('tail2', 'tail1'), ('tail3', 'tail2')): A.bone(n, p, J[n])
    R, tip = A.P, V(*S['tailtip']); N = S['neck']; A.core = [Tube(S['body'], 44, .05 * k)] + S.get('muscle', []) + [Cone(R['neck'], R['neck2'], *N[0], .11 * k, sx=N[2]), Cone(R['neck2'], V(*J['head']), *N[1], .09 * k, sx=N[2])] + S.get('mane', []); T = S['tail']
    if T: A.core += [Cone(R['tail1'], R['tail2'], *T[0], .05 * k), Cone(R['tail2'], R['tail3'], *T[1], .02 * k), Cone(R['tail3'], tip, *T[2], .02 * k)]
    H = A.head(S['head'], J['head'])
    for a, par, L in (('f', 'chest', S['front']), ('h', 'hips', S['hind'])):
        if S.get('foot') == 'paw': # las zarpas anchas no se tocan en el centro
            dx = max(0., 1.5 * L['fr'] + .016 * k - L['toe'][0]); L['toe'] = (L['toe'][0] + dx, *L['toe'][1:]); L['p'] = [(p[0] + dx * u, *p[1:]) for p, u in zip(L['p'], (0, .45, 1, 1))]
        K, t, fr, r = V(*L['p'][3]), V(*L['toe']), L['fr'], L['r']; ex = list(L.get('m', []))
        if S['foot'] == 'hoof': ex += [Cone(K, t + V(0, fr * .5, 0), r[2][1], fr * .8, .03 * k), Cone(t + V(0, fr * .55, -fr * .3), t + V(0, fr * .3, fr * .5), fr * .72, fr * .66, .02 * k)]
        elif S['foot'] == 'pad': ex += [Cone(K, t + V(0, fr * .35, -fr * .2), r[2][1], fr * .95, .05 * k)]
        else:
            for u in (-1.3, -.45, .45, 1.3): o = V(u * fr * .62, 0, 0); ex.append(Cone(K + o * .6, t + o * 1.12 + V(0, fr * .5, -abs(u) * fr * .35), fr * .62, fr * .5, .025 * k))
        A.limb(a, par, L['p'], r, k, sx=(.92,) * 3 if S['foot'] == 'claw' else (.66, .84, .94), extra=ex, tip=t, blend=bl)
    A.sp = [('tail3', (R['tail3'] + tip) / 2), ('tail2', (R['tail2'] + R['tail3']) / 2), ('tail1', (R['tail1'] + R['tail2']) / 2), ('hips', (R['tail1'] + R['hips'] * 2) / 3), ('spine', R['spine']), ('chest', (R['chest'] * 2 + R['neck']) / 3), ('neck', (R['neck'] + R['neck2']) / 2), ('neck2', R['neck2'] * .6 + V(*J['head']) * .4), ('head', H.w((0, 0, .32)))]
    A.seat = S['seat']; A.toes = (S['front']['toe'], S['hind']['toe']); A.foot = (S['footy'], S['footc'], 1) if S['footy'] > 0 else None; A.rig = dict(plan='quad', crawl=crawl); A.look = dict(s='short', **{}) if look is None else look; pz = piel_ or S['paint']; tz = float(R['tail1'][2]) / k - .02
    def paint(q): q['tz'] = tz; return pz(q)
    A.paint = paint
    if eyes: A.parts.append(lambda a, lo: a.eye(H, lo))
    if S.get('extra'):
        def ex(a, lo):
            for kind, p, r, c, b in S['extra'](H.w, H.s, R, lo): v, t, u, g = loft(p, r, n=5 if lo else 7); a.put(v, t, b if kind != 'm' or b == 'head' else 'spine', (c, c, u) if kind == 'm' else (dark(c), c, u), 0 if kind == 'm' else 1, 0, mir=p[0][0] != 0 or p[-1][0] != 0)
        A.parts.append(ex)
    for p in parts: A.parts.append(lambda a, lo, p=p: p(a, lo, H))
    A.H = H; return A
def dark(c, k=.62): return '#' + ''.join(f'{int(int(c[i:i + 2], 16) * k):02x}' for i in (1, 3, 5))
def cuerno(pts, r, a='#8a7050', b='#d8c8a0', n=7, m=8, sq=2.):
    """Cuerno en medidas de cabeza; r = radios en largos de cabeza."""
    return lambda A, lo, H: A.horn([tuple(H.w(p)) + (r[i] * H.s,) for i, p in enumerate(pts)], H.bone, a, b, 5 if lo else n, max(3, m // 2) if lo else m, mir=pts[0][0] != 0, sq=sq)
def pelo(pts, r, col, bone='spine', n=6, m=6, col2=None, mir=None):
    """Mechón, crin o cola de pelo largo, en metros."""
    def f(A, lo, H): v, t, u, g = tube([tuple(p) + tuple(np.atleast_1d(q)) for p, q in zip(pts, r)], 5 if lo else n, max(3, m // 2) if lo else m); A.put(v, t, bone, (col, col2 or dark(col, .8), u), 0, 0, mir=pts[0][0] != 0 if mir is None else mir)
    return f
TODO = {}
def especie(fam, name, S=None, **kw):
    """Apunta una especie en el catálogo. S = función que devuelve el Animal."""
    TODO[name] = (fam, S)
