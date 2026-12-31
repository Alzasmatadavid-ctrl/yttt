"""Torsos, brazos y rostros humanos para las criaturas que los llevan, y colosos esculpidos con cuerpo de persona.
Malla, formas y pesos: MakeHuman / MPFB2 (CC0), los mismos que usa el personaje del juego."""
from piezas import *
import gzip, json
MH = os.environ.get('MH', '/tmp/claude-0/s/648292233790/scratchpad/mh/'); DAT = MH + 'anny/anny/data/mpfb2/'; _c = {}
BN = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'] + [b + s for s in ('_l', '_r') for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thumb_01', 'index_01', 'thigh', 'calf', 'foot', 'ball')]
HU = dict(pelvis='hips', spine_01='spine', spine_02='spine', spine_03='chest', neck_01='neck', head='head', clavicle='chest', upperarm='fa', lowerarm='fb', hand='fc', thumb_01='fc', index_01='fc', thigh='ha', calf='hb', foot='hc', ball='ht')
def datos():
    if 'V' not in _c: z = np.load(MH + 'base.npz'); _c.update(V=z['V'], F=z['F'], W=z['wt'].astype(np.float32), G=json.load(open(DAT + 'mesh_metadata/basemesh_vertex_groups.json')))
    return _c
def blanco(p):
    """Forma guardada como desplazamiento de cada punto."""
    if 't:' + p not in _c:
        d = np.zeros((len(datos()['V']), 3))
        with gzip.open(DAT + 'targets/' + p + '.target.gz', 'rt') as f:
            for l in f:
                s = l.split()
                if len(s) == 4 and s[0][0] != '#': d[int(s[0])] = [float(x) for x in s[1:]]
        _c['t:' + p] = d
    return _c['t:' + p]
def cerca(a, b):
    """Índice del punto de b más próximo a cada punto de a."""
    o = np.zeros(len(a), int)
    for i in range(0, len(a), 400): o[i:i + 400] = ((a[i:i + 400, None] - b[None]) ** 2).sum(2).argmin(1)
    return o
class Persona:
    def __init__(s, sexo='m', musc='average', peso='average', raza='caucasian', brazo=0., aj=None):
        d = datos(); g = 'male' if sexo == 'm' else 'female'; v = d['V'] + blanco(f'macrodetails/universal-{g}-young-{musc}muscle-{peso}weight') + blanco(f'macrodetails/{raza}-{g}-young')
        for k, q in (aj or {}).items():
            for kk in ([k.replace('*', 'l'), k.replace('*', 'r')] if '*' in k else [k]): v = v + blanco(kk) * q
        s.F = d['F']; s.W = d['W']; u = np.unique(s.F); v = v / 10; v = v - np.array([0, v[u][:, 1].min(), 0]); s.v = v; s.g = {}; v = v * (1.64 / s.j('l-eye')[1]); s.v = v # todas con los ojos a la misma altura
        if brazo: # baja o sube el brazo izquierdo (el derecho sale en espejo)
            S = s.j('l-shoulder'); c, n = np.cos(-brazo), np.sin(-brazo); R = np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]]); w = np.clip(s.W[:, [BN.index(b + '_l') for b in ('upperarm', 'lowerarm', 'hand', 'thumb_01', 'index_01')]].sum(1), 0, 1)[:, None]; r = lambda p: (p - S) @ R.T + S
            for n_ in ('l-elbow', 'l-hand', 'l-finger-3-4'): s.g[n_] = r(s.j(n_))
            s.v = v * (1 - w) + r(v) * w
        s.ojo = s.j('l-eye'); s.cuello = s.j('neck')
    def j(s, n):
        if n in s.g: return s.g[n]
        a, b = datos()['G']['joint-' + n][0]; return s.v[a:b + 1].mean(0)
    def lado(s, corte):
        """Caras de la mitad izquierda que cumplen el corte."""
        k = corte(s.v) & (s.v[:, 0] > -1e-5); f = s.F[k[s.F].all(1)]; return np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    def reduce(s, t, ns, k=2.1):
        """Reduce la malla dando más detalle a la cabeza (se agranda antes de reducir y se deshace después)."""
        import bpy
        u, inv = np.unique(t, return_inverse=True); v = s.v[u].copy(); t = inv.reshape(-1, 3); N = s.cuello; g = lambda y: sm(N[1] + .0, N[1] + .07, y); f = lambda y: y + (k - 1) * g(y) * (y - N[1]); y = v[:, 1].copy(); q = 1 + (k - 1) * g(y); v[:, 1] = f(y); v[:, 0] *= q; v[:, 2] = N[2] + (v[:, 2] - N[2]) * q; ys = np.linspace(-.2, 2.6, 6000); out = []
        bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('p'); me.from_pydata(v.tolist(), [], t.tolist()); ob = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(ob)
        for n in ns:
            o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(t)); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); d = o.data; d.calc_loop_triangles(); w = np.empty(len(d.vertices) * 3, np.float32); d.vertices.foreach_get('co', w); w = w.reshape(-1, 3).astype(np.float64); r = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('vertices', r); r = r.reshape(-1, 3); w[:, 1] = np.interp(w[:, 1], f(ys), ys); q = 1 + (k - 1) * g(w[:, 1]); w[:, 0] /= q; w[:, 2] = N[2] + (w[:, 2] - N[2]) / q; w[np.abs(w[:, 0]) < .0035, 0] = 0; i = u[cerca(w, s.v[u])]; nn = np.cross(w[r[:, 1]] - w[r[:, 0]], w[r[:, 2]] - w[r[:, 0]]); c = w[r].mean(1); r = r if (nn * (c - np.c_[c[:, 0] * .5, c[:, 1], c[:, 2] * 0])).sum() > 0 else r[:, ::-1]; out.append((w, r, i))
        return out
def pesos26(A, W, mapa):
    o = np.zeros((len(W), len(A.B)), np.float32)
    for i, b in enumerate(BN):
        n, sd = (b[:-2], b[-2:]) if b[-2:] in ('_l', '_r') else (b, ''); m = mapa.get(n)
        if m: k = m + sd if m + sd in A.BI else m if m in A.BI else 'hips' if 'hips' in A.BI else 'root'; o[:, A.BI[k]] += W[:, i]
    return o / np.maximum(o.sum(1, keepdims=True), 1e-6)
def pega(A, v, t, w, c, x, m=0.):
    """Añade media malla y su espejo, cosidos por el centro."""
    v = np.asarray(v, np.float32); N = norms(v, t); e = np.abs(v[:, 0]) < 1e-5; v[e, 0] = 0; N[e, 0] = 0; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); w[e] = (w[e] + w[e][:, A.MX]) / 2; nv = len(v); o = ~e; mp = np.where(e, np.arange(nv), 0); mp[o] = nv + np.arange(o.sum()); X = V(-1, 1, 1); c = c * (.80 + .20 * sm(-1, .5, N[:, 1]))[:, None]; m = np.broadcast_to(np.asarray(m, np.float32), nv)
    A.acc.append((np.r_[v, (v * X)[o]], np.r_[N, (N * X)[o]], np.r_[w, w[:, A.MX][o]], np.r_[c, c[o]], np.full(nv + o.sum(), x), np.r_[m, m[o]], np.r_[t, mp[t][:, ::-1]] + A.cnt)); A.cnt += nv + int(o.sum())
def poner(A, P, T, corte, mapa=HU, piel='#b88a68', ns=(1500, 260), iris='#4a2f18', ceja='#2a1c12', labio=None, pelo=None, pinta=None, x=3, sc=1., frente=.052):
    """Piel humana sobre los huesos de la criatura. T = de metros de la persona al mundo."""
    L = P.reduce(P.lado(corte), ns); E = P.ojo; lm = np.linalg.norm(blanco('mouth/mouth-upperlip-volume-incr') + blanco('mouth/mouth-lowerlip-volume-incr'), axis=1); lm = lm / lm.max(); G = datos()['G']
    def f(A, lo):
        v, t, i = L[1 if lo else 0]; c = np.repeat(rgb(piel)[None], len(v), 0) * (.86 + .26 * noise3(v.astype(np.float32), 7, 2))[:, None]; g = sm(.25, .6, lm[i])[:, None]; c = c * (1 - g) + rgb(labio or dark(piel, .72)) * V(1.05, .88, .86) * g; d = np.hypot((np.abs(v[:, 0]) - E[0]) / 1.5, v[:, 1] - E[1]); g = (np.exp(-(d / .013) ** 2) * sm(E[2] - .05, E[2] - .02, v[:, 2]) * .45)[:, None]; c = c * (1 - g)
        if pelo: h = P.W[i, 5] * np.maximum(sm(E[1] + frente, E[1] + frente + .012, v[:, 1]), sm(E[2] - .075, E[2] - .095, v[:, 2]) * sm(E[1] - .085, E[1] - .06, v[:, 1])); c = c * (1 - h[:, None]) + rgb(pelo) * h[:, None]
        if pinta: c = pinta(v, c, P.W[i])
        pega(A, T(v), t, pesos26(A, P.W[i], mapa), c.astype(np.float32), x)
        r = .0146 * sc; o = T(E[None])[0]; q, k = ball(o, r, 6 if lo else 12, 4 if lo else 8); fw = unit(T((E + (0, 0, .1))[None])[0] - o); A.put(q, k, mapa['head'], iris, 2, np.clip((q - o) @ fw / r, 0, 1), mir=True)
        if ceja and not lo:
            b = []; fr = P.v[(np.abs(P.v[:, 0] - E[0]) < .05) & (np.abs(P.v[:, 1] - E[1] - .02) < .03) & (P.v[:, 2] > E[2] - .01) & (P.W[:, 5] > .5)]
            for dx, dy in ((-.017, .017), (-.004, .0225), (.010, .0245), (.022, .020), (.030, .013)): p = np.array([E[0] + dx, E[1] + dy]); k = np.argsort(((fr[:, :2] - p) ** 2).sum(1))[:4]; b.append((p[0], p[1], fr[k][:, 2].max() + .0008))
            q, k, u, _ = loft([tuple(z) for z in T(np.array(b))], np.array([.0022, .0036, .0036, .0028, .0012]) * sc, np.array([.0016] * 5) * sc, None, 5, ref=(0, 0, 1)); A.put(q, k, mapa['head'], ceja, 1, 0, mir=True)
    A.parts.append(f)
def prenda(A, P, T, corte, off, col, mapa=HU, n=(420, 90), x=1, pinta=None):
    """Pieza que cubre una zona siguiendo el cuerpo a cierta distancia."""
    t = P.lado(corte); N = norms(P.v.astype(np.float32), P.lado(lambda v: v[:, 1] > 0)); vv = P.v; P2 = copy.copy(P); P2.v = vv + N * (off(vv)[:, None] if callable(off) else off); L = P2.reduce(t, n)
    def f(A, lo): v, t, i = L[1 if lo else 0]; c = np.repeat(rgb(col)[None], len(v), 0) * (.8 + .4 * noise3(v.astype(np.float32), 22, 6))[:, None]; c = pinta(v, c) if pinta else c; pega(A, T(v), t, pesos26(A, P.W[i], mapa), c.astype(np.float32), x)
    A.parts.append(f)
def mechon(c, C, w, th, m):
    """Mechón aplastado contra la cabeza: ancho a lo largo de la piel y fino hacia fuera."""
    d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; o = c - C; o = o - d * (o * d).sum(1)[:, None]; o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9; s = np.cross(d, o); a = np.linspace(0, 2 * np.pi, m + 1)[:-1] + np.pi / 2; G = c[:, None] + s[:, None] * (np.cos(a)[None, :, None] * w[:, None, None]) + o[:, None] * (np.sin(a)[None, :, None] * th[:, None, None]); n = len(c); v = G.reshape(-1, 3).astype(np.float32); t = []
    for i in range(n - 1):
        for j in range(m): k = (j + 1) % m; x, y, z, q = i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j; t += [(x, y, z), (x, z, q)]
    t = np.array(t); nn = norms(v, t); t = t if (nn * (v - np.repeat(c, m, 0))).sum() > 0 else t[:, ::-1]; return v, t, np.repeat(np.linspace(0, 1, n), m), None
def melena(A, P, T, n, largo, ancho, a, b, zona, mapa=HU, caida=(0, -1, -.22), seg=5, grosor=.35, alza=.6, sc=1., seed=3, baja='chest', lados=5, x=1, rizo=0., frente=True):
    """Mechones que nacen repartidos por una zona de la cabeza y caen rodeándola."""
    E = P.ojo; u = np.where(zona(P.v) & (P.W[:, 5] > .4) & (P.v[:, 0] >= -1e-6))[0]; N = norms(P.v.astype(np.float32), P.lado(lambda v: v[:, 1] > 0)); r = np.random.default_rng(seed); s = [int(u[r.integers(len(u))])]; d = np.linalg.norm(P.v[u] - P.v[s[0]], axis=1)
    while len(s) < min(n, len(u)): k = int(d.argmax()); s.append(int(u[k])); d = np.minimum(d, np.linalg.norm(P.v[u] - P.v[u[k]], axis=1))
    C = np.array([0, E[1] + .022, E[2] - .078]); Q = np.array([.084, .118, .104]); g = V(*caida)
    def f(A, lo):
        vs, ts, us, c0 = [], [], [], 0
        for j, i in enumerate(s[:max(4, len(s) // 3)] if lo else s):
            p = P.v[i].copy(); nn = N[i]; de = float(sm(E[2] - .075, E[2] - .02, p[2])); pe = V(.45, -.30 + 1.1 * de, -.85) if g[2] <= .02 else V(.06, -1, .10); d = unit(pe - nn * (pe @ nn) + nn * alza * .22); L = largo * (.75 + .5 * ((j * .618) % 1)); pts = [p - nn * .006]
            for k in range(seg):
                q = (k + 1) / seg; d = unit(d * (1 - .55 * q) + unit(g) * (.55 * q + .10) + V(np.sin(j * 2.4 + k * 2.1), .3 * np.sin(j * 3.1 + k), np.cos(j * 1.7 + k * 2.3)) * rizo); p = p + d * L / seg; e = (p - C) / Q; m = np.linalg.norm(e); lim = 1.0 + .10 * ((j * .382) % 1)
                if m < lim: p = C + e / m * lim * Q
                if p[1] < P.cuello[1] + .02: p[2] = min(p[2], P.cuello[2] - .075 - .05 * sm(P.cuello[1], P.cuello[1] - .2, p[1])) if g[2] <= 0 else p[2]
                pts.append(p.copy())
            w = ancho * (1.7 if lo else 1) * np.interp(np.linspace(0, 1, seg + 1), [0, .3, .7, 1], [.8, 1.1, .85, .12]) * sc; v, t, q, _ = mechon(T(np.array(pts)), T(C[None])[0], w, w * grosor, 3 if lo else lados); vs.append(v); ts.append(t + c0); us.append(q); c0 += len(v)
        v, q = np.concatenate(vs), np.concatenate(us); wt = np.zeros((len(v), len(A.B)), np.float32); k = sm(.45, 1., q) * (largo > .25) * .75; wt[:, A.BI[mapa['head']]] = 1 - k; wt[:, A.BI[mapa['spine_03'] if baja == 'chest' else baja]] += k; A.put(v, np.concatenate(ts), wt, (a, b, q), x, 0, mir=True)
    A.parts.append(f)
def cinto(A, y, rx, rz, alto, col, bone, z=0., x=1, n=20, cae=0.):
    """Cinturón o aro alrededor del cuerpo."""
    def f(A, lo): a = np.linspace(0, 2 * np.pi, 9 if lo else n + 1); v, t, u, s = sheet([[(np.sin(q) * rx * k, y + dy - cae * (1 + np.cos(q)) * .5, z + np.cos(q) * rz * k) for q in a] for dy, k in ((-alto / 2, 1.), (-alto * .3, 1.035), (alto * .3, 1.035), (alto / 2, 1.))]); nn = norms(v, t); t = t if (nn * (v - V(0, y, z))).sum() > 0 else t[:, ::-1]; A.put(v, t, bone, col, x, 0, two=True)
    A.parts.append(f)
def faldon(A, y0, y1, rx, rz, col, col2, bones=('hips', 'ha'), n=26, z=0., abre=1.25, x=3, picos=.0):
    """Faldón o taparrabos: cae del cinturón y acompaña a las piernas."""
    def f(A, lo):
        a = np.linspace(0, 2 * np.pi, 11 if lo else n + 1); h = np.linspace(0, 1, 3 if lo else 6); G = [[(np.sin(q) * rx * (1 + (abre - 1) * k + .05 * np.sin(q * 9) * k), y0 + (y1 - y0) * k * (1 - picos * abs(np.sin(q * 3.5))), z + np.cos(q) * rz * (1 + (abre - 1) * k * 1.2 + .06 * np.sin(q * 9) * k)) for q in a] for k in h]; v, t, u, s = sheet(G); w = np.zeros((len(v), len(A.B)), np.float32); k = np.clip((y0 - v[:, 1]) / (y0 - y1), 0, 1) * .72; sd = sm(-.04, .04, v[:, 0]); w[:, A.BI[bones[0]]] = 1 - k; w[:, A.BI[bones[1] + '_l']] = k * sd; w[:, A.BI[bones[1] + '_r']] = k * (1 - sd); q = np.clip((y0 - v[:, 1]) / (y0 - y1), 0, 1); A.put(v, t, w, (col, col2, q * .8 + .2 * noise3(v, 14, 3)), x, 0, two=True)
    A.parts.append(f)
# ---------- colosos: humanoides esculpidos ----------
def coloso(name, h, p, look, head, bulk=1., sh=1., arm=1., armr=1., leg='planta', legr=1., hunch=0., belly=0., tris=3600, dedos=('#2a221c', .0, 5), nk=(.055, .050), alt=.86, parts=(), fr=1., musc=1., blend=1., rig=None, tail=None, mano=1., grid=1., fat=1., foot=None, eyes=True, shag=None, chest=1., ncuello=None):
    """Medidas en alturas del cuerpo. Brazos en cruz (el juego los baja). leg = planta, garra o pezuna."""
    A = Animal(name, h); A.tris, A.lo, A.grid, A.shag = tris, .2, grid, shag; b = bulk; cz = lambda y: hunch * max(0., y - .52) ** 1.35 * 2.2; S = lambda x, y, z=0.: V(x, y, z + cz(y)) * h; R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32); s = sh; A.S = S
    rows = [(.445, .070 * b, .060, .060), (.485, .102 * b, .088 * fat, .078 * fat), (.535, .100 * b, .074 * fat, .078 * fat + belly * .55), (.590, .094 * b * (1 + belly), .068 * fat, .080 * fat + belly), (.650, .104 * b * (1 + belly * .5), .072 * fat, .084 * fat + belly * .55), (.715, .128 * (b + s) / 2, .086, .092 * chest), (.770, .142 * (b + s) / 2, .084, .088 * chest), (.812, .122 * s, .066, .060), (.842, .066 * s, .050, .044)]
    A.core = [Tube([(y * h, -cz(y) * h, w * h, u * h, d * h) for y, w, u, d in rows], 36, .03 * h, (V(0, 0, 0), R))]; m = musc
    B_ = lambda c, r, k=.03, **q: Blob(S(*c), V(*r) * h, k=k * h * blend, **q)
    A.core += [B_((.058 * s, .752, .072 * chest), (.060 * s, .040 * m, .034 * m)), B_((.108 * b, .690, -.028), (.040, .085, .048 * m)), B_((.045, .800, -.045), (.055 * s, .050, .040 * m)), B_((.052, .492, -.050), (.056, .056, .050 * fat)), Cone(S(0, .80, -.01), S(0, alt, .012), nk[0] * 1.35 * h, nk[1] * h, .05 * h)]
    if belly < .03: A.core += [B_((.020, y, .066), (.017, .014 * m, .012 * m), .012) for y in (.655, .618, .580)]
    for n, q, c in (('root', None, (0, .50)), ('hips', 'root', (0, .515)), ('spine', 'hips', (0, .600)), ('chest', 'spine', (0, .715)), ('neck', 'chest', (0, .820))): A.bone(n, q, S(*c))
    hd = {**head, 'l': head['l'] * h}; H = A.head(hd, S(0, alt, .015), par='neck'); A.H = H; a0, a1, a2 = .128 * s, .128 * s + .165 * arm, .128 * s + .312 * arm; r = armr
    A.limb('f', 'chest', [S(a0, .792, -.006), S(a1, .785, -.018), S(a2, .785, .0)], [(.050 * r * h, .040 * r * h), (.042 * r * h, .027 * r * h)], h, keys='abc', tip=S(a2 + .035 * mano, .783, .002), blend=(.06, .03), sx=(1., 1.), extra=[B_((a0 + .018, .802, -.004), (.056 * r, .050 * r, .056 * r), .05, bone='fa'), B_((a0 + .085 * arm, .795, .020), (.052 * arm, .028 * r * m, .026 * r * m), .02, bone='fa'), B_((a0 + .090 * arm, .785, -.038), (.055 * arm, .028 * r, .024 * r * m), .02, bone='fa'), B_((a1 + .045 * arm, .788, .006), (.050 * arm, .034 * r, .036 * r * m), .02, bone='fb'), B_((a2 + .030 * mano, .783, .002), (.040 * mano, .016 * mano * r ** .5, .032 * mano), .015, bone='fc')])
    if leg == 'planta': L = [(.060 * b, .490, .0), (.076 * b, .270, .016), (.074 * b, .048, -.022)]; tip = (.080 * b, .012, .050); rr = [(.076, .050), (.048, .029)]; ex = [B_((.070 * b, .395, .022), (.054 * legr, .100, .054 * legr), .05, bone='ha'), B_((.074 * b, .195, -.022), (.036 * legr, .062, .038 * legr), .03, bone='hb'), B_((.080 * b, .016, .022), (.034 * fr, .022 * fr, .064 * fr), .02, bone='hc')]
    else: L = [(.064 * b, .495, .0), (.086 * b, .325, .078), (.080 * b, .165, -.066), (.080 * b, .035, .002)]; tip = (.080 * b, .0, .045); rr = [(.080, .052), (.048, .028), (.027, .026)]; ex = [B_((.074 * b, .420, .036), (.060 * legr, .090, .060 * legr), .05, bone='ha'), B_((.083 * b, .262, .028), (.036 * legr, .058, .040 * legr), .03, bone='hb')] + ([Cone(S(.080 * b, .055, .0), S(.080 * b, .016, .014), .030 * legr * h, .038 * legr * h, .015 * h, 'hc')] if leg == 'pezuna' else [B_((.080 * b, .020, .022), (.034 * fr, .020 * fr, .050 * fr), .02, bone='hc')])
    A.limb('h', 'hips', [S(*q) for q in L], [(x * legr * h, y * legr * h) for x, y in rr], h, tip=S(*tip), blend=(.10, .04, .02), extra=ex)
    if leg == 'planta': A.pair('ht', 'hc', S(.080 * b, .012, .045))
    if leg == 'pezuna': A.foot = (.050 * h, foot or '#1c1613', 1)
    cd, uña, nd = dedos
    def manos(A, lo): # dedos con volumen y, si toca, garras
        W_ = S(a2 + .062 * mano, .783, .002); f = mano * h; xd = 3 if look['s'] in ('fur', 'short') else 0
        for i in range(nd if not lo else 2):
            pul = i == 0; q = (i - 1) / max(1, nd - 2) - .5 if nd > 2 else 0; o = W_ + (V(-.034, -.004, .030) if pul else V(-.004 - .010 * abs(q), 0, -q * .052)) * f; d = unit(V(.55, -.10, .80) if pul else V(1, -.10, -q * .5)); l = (.036 if pul else .050 - .012 * abs(q)) * f; r_ = (.0115 if pul else .0100) * f * (2.2 if lo else 1) * max(.9, r ** .7); v, t, u, g = loft([o - d * l * .3, o + d * l * .45, o + d * l * .8 + V(0, -l * .12, 0), o + d * l + V(0, -l * .30, 0)], [r_ * 1.05, r_, r_ * .92, r_ * .66], n=4 if lo else 6); A.put(v, t, 'fc_l', cd, xd, .4, mir=True)
            if uña: e = o + d * l + V(0, -l * .30, 0); v, t, u, g = loft([e - d * r_, e + d * uña * h * .55 - V(0, uña * h * .12, 0), e + d * uña * h * .85 - V(0, uña * h * .5, 0)], [r_ * .62, r_ * .46, .001], n=4); A.put(v, t, 'fc_l', '#1a1512', 1, 0, mir=True)
        if leg != 'pezuna':
            bn = 'ht_l'; o = S(*tip)
            for i in range(2 if lo else 5 if leg == 'planta' else 4): q = (i / (4 if leg == 'planta' else 3) - .5); e = o + V(q * .058 * fr, .002, .020 - .016 * abs(q) - (.010 * q if leg == 'planta' else 0)) * h; v, t, u, g = loft([e - V(0, 0, .025 * h), e + V(0, .004 * h, 0), e + V(0, 0, .014 * h)], np.array([.0125, .0125, .008]) * fr * h, n=5); A.put(v, t, bn, cd, xd, .4, mir=True); \
                (uña or leg == 'garra') and A.put(*loft([e + V(0, .003 * h, .008 * h), e + V(0, .003 * h, .030 * h), e + V(0, -.008 * h, .044 * h)], np.array([.008, .006, .0008]) * fr * h, n=4)[:2], bn, '#1a1512', 1, 0, mir=True)
    A.parts = [manos] + ([lambda A, lo: A.eye(H, lo)] if eyes else []); A.sp = [('hips', S(0, .52)), ('spine', S(0, .62)), ('chest', S(0, .75)), ('neck', S(0, .835)), ('head', H.w((0, 0, .15)))]
    A.rig = dict(plan='human', leg=round(.5 * h, 4), down=1.2, elbow=.12, **(rig or {})); A.look = look; A.paint = p; A.seat = S(0, .86, -.05); A.pt = lambda i: A.limbs[0]['pts'][i]
    for q in parts: A.parts.append(lambda A, lo, q=q: q(A, lo, H))
    return A
def rocas(n, r, a, b, cond=None, seed=5, x=0, hund=.35, lados=6, prims=None, plano=True):
    """Bloques irregulares encajados en el cuerpo."""
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed, prims); W = pesos(A, P); g = np.random.default_rng(seed); vs, ts, us, ws, c = [], [], [], [], 0
        for i in range(len(P)): q = r * A.h * (.65 + .7 * g.random()) * (1.5 if lo else 1); v, t = ball((0, 0, 0), q * (.8 + .4 * g.random(3)), lados, 4); v = v * (.82 + .36 * noise3(v / A.h + i, 3 / max(r, .01) * .3, i))[:, None]; v = v + P[i] - N[i] * q * hund; vs.append(v[t].reshape(-1, 3) if plano else v); ts.append((np.arange(len(t) * 3).reshape(-1, 3) if plano else t) + c); k = len(vs[-1]); us.append(np.full(k, g.random())); ws.append(np.repeat(W[i][None], k, 0)); c += k
        if vs: A.put(np.concatenate(vs), np.concatenate(ts), np.concatenate(ws), (a, b, np.concatenate(us)), x, .5, mir=True)
    return f

def correa(A, P, T, pts, w, col, mapa=HU, x=1, off=.010, n=34):
    """Correa o banda que rodea el torso apoyada en la piel: pts = (x, y, 1 delante / -1 detrás)."""
    R = P.v[np.unique(P.F)]; I = np.unique(P.F); q = []
    for a, b, f in pts: k = np.where((np.abs(R[:, 1] - b) < .035) & (np.abs(np.abs(R[:, 0]) - abs(a)) < .035) & (P.W[I][:, [BN.index(z + s_) for z in ('lowerarm', 'hand', 'upperarm') for s_ in ('_l', '_r')]].sum(1) < .5))[0]; z = (R[k, 2] * f).max() * f; q.append((a, b, z + off * f))
    c = curve([tuple(z) for z in q + [q[0]]], n + 1)[:, :3]; m = P.v[I].mean(0); d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); o = c - np.c_[c[:, 0] * 0, c[:, 1], c[:, 0] * 0 + m[2] - .01]; o /= np.linalg.norm(o, axis=1, keepdims=True); s_ = np.cross(d, o)
    ab = c * V(1, 1, 1); ab[:, 0] = np.abs(ab[:, 0]); i = I[cerca(ab, R)]; W0 = P.W[i]
    def f(A, lo):
        st = 3 if lo else 1; c2, s2, o2 = c[::st], s_[::st], o[::st]; G = [[a - b * w, a - b * w * .8 + e * .005, a + b * w * .8 + e * .005, a + b * w] for a, b, e in zip(c2, s2, o2)]; v, t, u, k = sheet([[tuple(z) for z in r] for r in G]); wt = np.repeat(pesos26(A, W0[::st], mapa), 4, 0); neg = v[:, 0] < 0; wt[neg] = wt[neg][:, A.MX]; v = T(v).astype(np.float32); A.put(v, t, wt, col, x, 0, two=True)
    A.parts.append(f)
