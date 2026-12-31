"""Escultor de animales de cuatro patas. uso: python beast.py <carpeta salida> <especie…>
Volúmenes suaves -> malla ligera con color, sombra propia y esqueleto. Un archivo por especie."""
import sys, os, json, gzip, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
from species import SPECIES
import bpy, bmesh

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); T0 = time.time()
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) ** 2.2
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise3(P, f, seed=0):
    p = P * f + seed * 7.13; i = np.floor(p).astype(np.int64); u = p - i; u = u * u * (3 - 2 * u); h = lambda a, b, c: (np.sin((i[:, 0] + a) * 127.1 + (i[:, 1] + b) * 311.7 + (i[:, 2] + c) * 74.7) * 43758.5453) % 1; r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + h(a, b, c) * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
    return r
def sweep(path, rad, n=7, flat=1.):
    """Cuerno o colmillo: tubo a lo largo de un camino."""
    P = np.array(path, np.float32); m = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; up = V(0, 0, 1) if abs(T[0][2]) < .8 else V(1, 0, 0); v, t = [], []
    for i in range(m):
        a = np.cross(T[i], up); a /= np.linalg.norm(a) + 1e-9; b = np.cross(a, T[i])
        for j in range(n): q = 2 * np.pi * j / n; v.append(P[i] + (a * np.cos(q) + b * np.sin(q) * flat) * rad[i])
    v.append(P[-1] + T[-1] * rad[-1]); e = len(v) - 1
    for i in range(m - 1):
        for j in range(n): a, b, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; t += [(a, c, b), (b, c, d)]
    for j in range(n): t.append(((m - 1) * n + j, e, (m - 1) * n + (j + 1) % n))
    return np.array(v, np.float32), np.array(t, np.int32)
def ball(c, r, n=8, m=6):
    v, t = [], []
    for i in range(m + 1):
        for j in range(n): a, b = np.pi * i / m, 2 * np.pi * j / n; v.append((c[0] + r * np.sin(a) * np.cos(b), c[1] + r * np.cos(a), c[2] + r * np.sin(a) * np.sin(b)))
    for i in range(m):
        for j in range(n): a, b, c2, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; t += [(a, b, c2), (b, d, c2)]
    return np.array(v, np.float32), np.array(t, np.int32)
def vnormals(v, t):
    n = np.zeros_like(v); f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

def make(name):
    S = SPECIES[name](); J, F, H, B = S['j'], S['front'], S['hind'], S['body']; k = S['h']
    ORDER = ['root', 'hips', 'spine', 'chest', 'neck', 'neck2', 'head', 'jaw', 'tail1', 'tail2', 'tail3'] + [a + b + '_l' for a in 'fh' for b in 'abct'] + [a + b + '_r' for a in 'fh' for b in 'abct']; BI = {n: i for i, n in enumerate(ORDER)}
    PAR = dict(root=None, hips='root', spine='hips', chest='spine', neck='chest', neck2='neck', head='neck2', jaw='head', tail1='hips', tail2='tail1', tail3='tail2')
    for s in 'lr':
        for a, p in (('f', 'chest'), ('h', 'hips')): PAR[f'{a}a_{s}'] = p; PAR[f'{a}b_{s}'] = f'{a}a_{s}'; PAR[f'{a}c_{s}'] = f'{a}b_{s}'; PAR[f'{a}t_{s}'] = f'{a}c_{s}'
    R = {n: V(*J[n]) for n in J}
    for a, L in (('f', F), ('h', H)):
        for i, b in enumerate('abct'): p = V(*L['p'][i]); R[f'{a}{b}_l'] = p; R[f'{a}{b}_r'] = p * V(-1, 1, 1)
    # cabeza: espacio propio, z hacia el hocico
    hd = S['head']; hp = np.radians(hd['pitch']); Rh = np.array([[1, 0, 0], [0, np.cos(hp), -np.sin(hp)], [0, np.sin(hp), np.cos(hp)]], np.float32); HB = R['head']; hs = hd['l']; hw = lambda p: V(*p) * hs @ Rh + HB; R['jaw'] = hw(hd.get('hinge', (0, -.08, .12)))
    trunk = [Tube(B, 44, .05 * k)] + S.get('muscle', []); neck = [Cone(R['neck'], R['neck2'], *S['neck'][0], .16 * k, sx=S['neck'][2]), Cone(R['neck2'], R['head'], *S['neck'][1], .12 * k, sx=S['neck'][2])] + S.get('mane', [])
    head = []
    q = Tube([(z, y, w, u, d) for z, y, w, u, d in hd['skull']], 22, .03); q.f = (HB, Rh); q.p = q.p * hs; q.k = .05 * hs; head.append(q)
    for c in hd.get('add', []):
        if len(c) == 2: head.append(Blob(hw(c[0]), V(*c[1]) * hs, Rh, .1 * hs))
        else: head.append(Cone(hw(c[0]), hw(c[1]), c[2] * hs, c[3] * hs, .06 * hs, sx=c[4] if len(c) > 4 else 1.))
    e = hd['ear']; ears = []
    if e: a, d, l, w, th = e; d = unit(d); n = unit(np.cross(d, V(0, 0, 1) if e[0][0] else V(1, 0, 0))); f = np.cross(n, d); ears = [Blob(hw(np.array(a) + d * l * .5), V(w, l * .56, th) * hs, np.stack([V(*n), d, V(*f)]) @ Rh, .03 * hs)]
    legs = []
    for a, L in (('f', F), ('h', H)):
        P = [V(*p) for p in L['p']]; r = L['r']
        for i in range(3): legs.append(Cone(P[i], P[i + 1], r[i][0], r[i][1], [.2, .08, .04][i] * k, a + 'abc'[i], (.66, .84, .94)[i] if S['foot'] != 'claw' else .92))
        legs += L.get('m', []); K, T = P[3], V(*L['toe'])
        if S['foot'] == 'hoof': legs += [Cone(K, T + V(0, L['fr'] * .5, 0), r[2][1], L['fr'] * .8, .03 * k, a + 't'), Cone(T + V(0, L['fr'] * .55, -L['fr'] * .3), T + V(0, L['fr'] * .3, L['fr'] * .5), L['fr'] * .72, L['fr'] * .66, .02 * k, a + 't')]
        else:
            for u in (-1.3, -.45, .45, 1.3): o = V(u * L['fr'] * .62, 0, 0); legs += [Cone(K + o * .6, T + o * 1.12 + V(0, L['fr'] * .5, -abs(u) * L['fr'] * .35), L['fr'] * .62, L['fr'] * .5, .025 * k, a + 't')]
    ps = []; t0 = [Cone(R['tail1'], R['tail2'], *S['tail'][0], .05 * k), Cone(R['tail2'], R['tail3'], *S['tail'][1], .02 * k), Cone(R['tail3'], V(*S['tailtip']), *S['tail'][2], .02 * k)]
    allp = trunk + neck + head + ears + legs + t0; lo = np.min([p.box()[0] if not isinstance(p, Tube) else np.min([g.box()[0] for g in p.parts()], 0) for p in allp], 0) - .06 * k; hi = np.max([p.box()[1] if not isinstance(p, Tube) else np.max([g.box()[1] for g in p.parts()], 0) for p in allp], 0) + .06 * k
    st = .0135 * k * S.get('grid', 1); zh = HB[2] - .1 * hs if S.get('fine', True) else 1e9; zs = [(lo[2], min(zh, hi[2]), st * 1.15)] + ([(zh, hi[2], st * .72)] if zh < hi[2] else []); f = Field(axis([(-.04 * k, hi[0], st)]), axis([(min(lo[1], -.02), hi[1], st)]), axis(zs))
    f.add(*trunk, pad=.3 * k); f.add(*neck, pad=.3 * k); f.add(*legs, pad=.34 * k); f.add(*t0, pad=.2 * k); f.add(*head, pad=.2 * k); f.add(*ears, pad=.1 * k)
    for c in hd.get('cut', []): f.cut(Blob(hw(c[0]), V(*c[1]) * hs, Rh), k=.03 * hs, pad=.1 * k)
    if S.get('shag'): # mechones: ruido que hincha la superficie
        a, fr, y0, y1 = S['shag']; X, Y, Z = np.meshgrid(*f.ax, indexing='ij'); m = np.abs(f.D) < .1 * k; P = np.stack([X[m] / k, Y[m] / k * .35, Z[m] / k], 1); g = sm(y0, y1, Y[m] / k); f.D[m] -= ((noise3(P, fr * .8, 3) - .35) * a * .5 * k * g).astype(np.float32)
    v, t = f.mesh(); bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.update(calc_edges=True); me.validate(); ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True); seen, best = set(), []
    for s in bm.verts:
        if s in seen: continue
        stk, comp = [s], []; seen.add(s)
        while stk:
            q = stk.pop(); comp.append(q)
            for ed in q.link_edges:
                o = ed.other_vert(q)
                if o not in seen: seen.add(o); stk.append(o)
        if len(comp) > len(best): best = comp
    keep = set(best); bmesh.ops.delete(bm, geom=[q for q in bm.verts if q not in keep], context='VERTS'); bm.to_mesh(me); bm.free()
    def lod(n):
        o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(o.data.polygons)); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); d = o.data; d.calc_loop_triangles(); v = np.empty(len(d.vertices) * 3, np.float32); d.vertices.foreach_get('co', v); v = v.reshape(-1, 3); v[np.abs(v[:, 0]) < .004 * k, 0] = 0; t = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('vertices', t); return v, t.reshape(-1, 3)[:, ::-1]
    ev = lambda ps, P: np.min([q(P[:, 0], P[:, 1], P[:, 2]) for p in ps for q in (p.parts() if isinstance(p, Tube) else [p])], 0)
    # columna: reparte por posición entre cola, cadera, lomo, pecho, cuello y cabeza
    tip = V(*S['tailtip']); SP = [('tail3', (R['tail3'] + tip) / 2), ('tail2', (R['tail2'] + R['tail3']) / 2), ('tail1', (R['tail1'] + R['tail2']) / 2), ('hips', (R['tail1'] + R['hips'] * 2) / 3), ('spine', R['spine']), ('chest', (R['chest'] * 2 + R['neck']) / 3), ('neck', (R['neck'] + R['neck2']) / 2), ('neck2', (R['neck2'] * .6 + R['head'] * .4)), ('head', hw((0, 0, .32)))]
    def spine(P):
        seg = np.array([[p[1], p[2]] for _, p in SP]); c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seg, axis=0), axis=1))]; q = P[:, 1:]; best = np.full(len(P), 1e9); u = np.zeros(len(P))
        for i in range(len(seg) - 1): ba = seg[i + 1] - seg[i]; t = np.clip((q - seg[i]) @ ba / (ba @ ba), 0, 1); d = np.linalg.norm(q - seg[i] - ba * t[:, None], axis=1); m = d < best; best[m] = d[m]; u[m] = (c[i] + t * np.linalg.norm(ba))[m]
        o = np.zeros((len(P), len(ORDER)), np.float32); i = np.clip(np.searchsorted(c, u) - 1, 0, len(c) - 2); t = (u - c[i]) / (c[i + 1] - c[i]); t = t * t * (3 - 2 * t); ids = np.array([BI[n] for n, _ in SP]); np.add.at(o, (np.arange(len(P)), ids[i]), 1 - t); np.add.at(o, (np.arange(len(P)), ids[i + 1]), t); return o
    def chain(P, names, pts, soft):
        n = len(names); D = np.full((len(P), n), 9., np.float32); U = np.zeros((len(P), n), np.float32); ln = []
        for i in range(n): ba = pts[i + 1] - pts[i]; l = np.linalg.norm(ba); ln.append(l); u = (P - pts[i]) @ ba / l ** 2; D[:, i] = np.linalg.norm(P - pts[i] - ba * np.clip(u, 0, 1)[:, None], axis=1); U[:, i] = u * l
        w = np.exp(-((D - D.min(1, keepdims=True)) / soft) ** 2)
        for i in range(n - 1): near = np.exp(-(np.linalg.norm(P - pts[i + 1], axis=1) / (soft * 2.2)) ** 2); s = np.clip((U[:, i] - ln[i]) / (soft * 1.8) + .5, 0, 1); a, b = w[:, i].copy(), w[:, i + 1].copy(); tt = a + b; w[:, i] = a * (1 - near) + tt * (1 - s) * near; w[:, i + 1] = b * (1 - near) + tt * s * near
        o = np.zeros((len(P), len(ORDER)), np.float32)
        for i, nm in enumerate(names): o[:, BI[nm]] += w[:, i]
        return o / np.maximum(o.sum(1, keepdims=True), 1e-9)
    def weights(P):
        dt = ev(trunk, P); tot = spine(P); DL = np.array([ev([q for q in legs if q.bone and q.bone[0] == a], P) for a in 'fh']); dl = DL.min(0); sh = np.exp(-((DL - dl) / (.05 * k)) ** 2); sh /= sh.sum(0, keepdims=True); out = np.zeros_like(tot)
        for a, L, d, w in (('f', F, DL[0], sh[0]), ('h', H, DL[1], sh[1])): # cada punto sigue a la pata que tiene más cerca
            pts = [V(*p) for p in L['p']] + [V(*L['toe'])]; g = sm(-.5, .5, (dt - d) / (.17 * k)); g = np.maximum(g, sm(pts[1][1] + .06 * k, pts[1][1] - .04 * k, P[:, 1]) * (np.abs(P[:, 2] - pts[1][2]) < .32 * k) * (d < .05 * k)); ab = pts[1] - pts[0]; lb = float(np.linalg.norm(ab)); rq = min(L['r'][0][0] / lb, .6); g = g * sm(-.55 * rq, .95 * rq, (P - pts[0]) @ ab / lb ** 2); out += w[:, None] * (tot * (1 - g[:, None]) + chain(P, [f'{a}{b}_l' for b in 'abct'], pts, .055 * k) * g[:, None])
        tot = out
        lz = ((P - HB) @ Rh.T) / hs; inh = sm(-.12, .16, lz[:, 2]) * (np.linalg.norm(P - hw((0, 0, .4)), axis=1) < hs * 1.3) * sm(-.05, .05, (dl - ev(head + ears, P)) / hs); g = inh[:, None]; hh = np.zeros_like(tot); jw = sm(-.02, -.09, lz[:, 1] - np.interp(lz[:, 2], [.1, 1], [-.1, hd.get('lip', -.12)])) * sm(.1, .3, lz[:, 2]); hh[:, BI['head']] = 1 - jw; hh[:, BI['jaw']] = jw; return tot * (1 - g) + hh * g
    def paint(P, N, part):
        lz = ((P - HB) @ Rh.T) / hs; inh = sm(-.1, .12, lz[:, 2]) * (np.linalg.norm(P - hw((0, 0, .4)), axis=1) < hs * 1.4) * sm(-.05, .05, (ev(legs, P) - ev(head + ears, P)) / hs); up = N[:, 1]; dt = ev(trunk + neck, P); leg = sm(-.03 * k, .13 * k, dt) * sm(.74 * k, .5 * k, P[:, 1]) * (1 - inh); q = dict(P=P / k, N=N, lz=lz, head=inh, leg=leg, up=up, belly=sm(-.25, -.8, up) * (1 - leg) * (1 - inh), back=sm(.35, .95, up) * (1 - leg) * (1 - inh), n1=noise3(P / k, 9, 1), n2=noise3(P / k, 26, 2), sm=sm, rgb=rgb)
        c = S['paint'](q); foot = sm(S['footy'] * 1.25, S['footy'] * .9, P[:, 1]) if S['footy'] > 0 else np.zeros(len(P), np.float32); nose = np.exp(-(np.linalg.norm(lz - V(*hd['nose'][0]), axis=1) / hd['nose'][1]) ** 4); ao = 0
        if S.get('raw'): c[:, 0] *= 1 - .6 * nose
        else: c = np.clip(c, 0, 1) ** .93 * 1.06; c = c + .014 * (1 - c) * np.array([1.12, 1., .86], np.float32); c = c * (1 - foot[:, None]) + rgb(S['footc']) * foot[:, None]; c = c * (1 - nose[:, None]) + rgb(hd.get('nosec', '#15110f')) * nose[:, None]
        for d in (.02, .05, .1): ao = ao + np.clip(f.at(np.c_[np.abs(P[:, 0]), P[:, 1:]] + N * d * k) / (d * k), 0, 1) / 3
        eye = np.exp(-(np.linalg.norm(np.c_[np.abs(lz[:, 0]), lz[:, 1:]] - V(*hd['eye'][0]), axis=1) / (hd['eye'][1] * 1.7)) ** 2) * .75; sh = (.34 + .66 * ao) * (1 - eye)
        if S.get('raw'): c[:, 0] *= sh; c[foot > .5] = (.2, 0, 0); return c, np.where(foot > .5, 1, 0)
        return c * sh[:, None], np.where(foot > .5, 1, 0)
    def top4(w): i = np.argsort(-w, 1)[:, :4]; x = np.take_along_axis(w, i, 1); x /= np.maximum(x.sum(1, keepdims=True), 1e-9); q = np.round(x * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)
    MX = np.array([BI[n[:-2] + ('_r' if n.endswith('_l') else '_l')] if n[-2:] in ('_l', '_r') else BI[n] for n in ORDER]); blob, head_ = [], dict(name=name, bones=ORDER, parent=[BI[PAR[n]] if PAR[n] else -1 for n in ORDER], rest=[[round(float(x), 4) for x in R[n]] for n in ORDER], h=k, tip=[round(float(x), 4) for x in tip], toes=[[round(float(x), 4) for x in L['toe']] for L in (F, H)], seat=S['seat'], eye=[round(float(x), 4) for x in hw(hd['eye'][0])], mesh={}); off = 0
    def put(a): nonlocal off; b = a.tobytes(); pad = (-len(b)) % 4; blob.append(b + b'\0' * pad); o = off; off += len(b) + pad; return [o, int(a.size)]
    LO, HI = None, None
    for key, n in (('hi', S.get('tris', 3000)), ('lo', S.get('tris', 3000) // 5)):
        v, t = lod(n // 2); N = vnormals(v, t); m = v[:, 0] == 0; N[m, 0] = 0; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); w = weights(v); w[m] = (w[m] + w[m][:, MX]) / 2; C, X = paint(v, N, None); nv = len(v)
        v2 = v * V(-1, 1, 1); mp = np.where(m, np.arange(nv), 0); mp[~m] = nv + np.arange((~m).sum()); VV = np.r_[v, v2[~m]]; NN = np.r_[N, (N * V(-1, 1, 1))[~m]]; WW = np.r_[w, w[:, MX][~m]]; CC = np.r_[C, C[~m]]; XX = np.r_[X, X[~m]]; TT = np.r_[t, mp[t][:, ::-1]]
        def extra(V2, T2, bone, col, part, hair=False):
            nonlocal VV, NN, WW, CC, XX, TT
            b = len(VV); n2 = vnormals(V2, T2); w2 = np.zeros((len(V2), len(ORDER)), np.float32); w2[:, BI[bone]] = 1
            if hair and bone != 'head': w2 = spine(V2) # el pelo largo se dobla con el cuello y la cola
            VV = np.r_[VV, V2]; NN = np.r_[NN, n2]; WW = np.r_[WW, w2]; CC = np.r_[CC, col if np.ndim(col) == 2 else np.repeat(np.array(col, np.float32)[None], len(V2), 0)]; XX = np.r_[XX, np.full(len(V2), part)]; TT = np.r_[TT, T2 + b]
        if S.get('extra'):
            for kind, a, r, col, bone in S['extra'](hw, hs, R, key == 'lo'):
                for s in ((1, -1) if a[0][0] != 0 or a[-1][0] != 0 else (1,)): p = np.array(a, np.float32) * V(s, 1, 1); q, t2 = sweep(p, r, 5 if key == 'lo' else 7); t2 = t2 if s > 0 else t2; c2 = rgb(col) * (.55 + .6 * np.repeat(np.linspace(0, 1, len(p)), (len(q) - 1) // len(p))[:, None]); c2 = np.r_[c2, c2[-1:]]; extra(q, t2, bone, np.stack([.34 + .4 * noise3(q / k, 40, 5), np.ones(len(q)), np.zeros(len(q))], 1) if kind == 'm' else c2, 0 if kind == 'm' else 1, kind == 'm')
        for s in (1, -1): q, t2 = ball(hw(np.array(hd['eye'][0]) * V(s * 1.04, 1.02, 1)), hd['eye'][1] * hs * 1.25, *((6, 4) if key == 'lo' else (9, 6))); extra(q, t2[:, ::-1], 'head', np.array([.02, 0, 0]) if S.get('raw') else rgb(hd.get('eyec', '#0d0806')), 2)
        fn = np.cross(VV[TT[:, 1]] - VV[TT[:, 0]], VV[TT[:, 2]] - VV[TT[:, 0]]); bad = (fn * NN[TT[:, 0]]).sum(1) < 0
        if key == 'hi': LO, HI = VV.min(0) - 1e-3, VV.max(0) + 1e-3
        P16 = np.clip(np.round((VV - LO) / (HI - LO) * 65535), 0, 65535).astype(np.uint16); i4, w4 = top4(WW); head_['mesh'][key] = dict(p=put(P16.ravel()), n=put(np.round(np.clip(NN, -1, 1) * 127).astype(np.int8).ravel()), c=put(np.round(np.clip(CC, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8).ravel()), x=put(XX.astype(np.uint8)), i=put(i4.ravel()), w=put(w4.ravel()), t=put(TT.astype(np.uint16).ravel()))
        if key == 'hi': print(f'{name:10s} {time.time() - T0:5.1f}s rejilla {f.D.size / 1e6:.1f}M tri {len(TT)} vert {len(VV)} invertidos {int(bad.sum())}', flush=True)
    head_['lo'] = [float(x) for x in LO]; head_['hi'] = [float(x) for x in HI]; j = json.dumps(head_, separators=(',', ':')).encode(); j += b' ' * ((-len(j) - 4) % 4)
    open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + b''.join(blob), 9)); return os.path.getsize(f'{OUT}/{name}.bin') // 1024
for n in sys.argv[2:] or SPECIES: print(n, make(n), 'KB', flush=True)
