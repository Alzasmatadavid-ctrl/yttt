"""Escultor de dragones. uso: python dragon.py <linaje> <carpeta salida> [calidad 0-2]
Escultura original por volúmenes (músculo a músculo) -> malla ligera -> piel horneada -> esqueleto."""
import sys, os, json, gzip, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFilter
from sculpt import *
from lineages import LINEAGES, noise
import lineages2; LINEAGES.update(lineages2.LINEAGES)

T0 = time.time(); log = lambda *a: print(f'{time.time() - T0:6.1f}s', *a, flush=True)
name, OUT = sys.argv[1], sys.argv[2]; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 1
L = LINEAGES[name](); os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(L.get('seed', 7))
H = [1.7, 1.25, 1.][Q]                     # tamaño de la rejilla
TRI = [L['tris'] // 2, L['tris'], L['tris']][Q]; TEX = [512, 1024, L.get('tex', 1536)][Q]

# ---------------------------------------------------------------- esqueleto
G = L['g']; J = {}; PARENT = {}; ORDER = []
def bone(n, parent, p): J[n] = V(*p); PARENT[n] = parent; ORDER.append(n)
bone('root', None, (0, 0, 0)); bone('hips', 'root', G['hips']); bone('spine1', 'hips', G['spine1']); bone('chest', 'spine1', G['chest'])
TW = '_l' if L.get('twin') else ''  # dos cabezas: cada una con su cuello, a un lado del cuerpo
mir = lambda p: V(-p[0], p[1], p[2])
def pair(n, parent, p, body=False):
    bone(n + '_l', parent if body else parent + '_l', p); J[n + '_r'] = mir(V(*p)); PARENT[n + '_r'] = parent if body else parent + '_r'
NN = len(G['neck']); HB = V(*G['head'])
for i, p in enumerate(G['neck']): pair(f'neck{i + 1}', 'chest' if i == 0 else f'neck{i}', p, i == 0) if TW else bone(f'neck{i + 1}', 'chest' if i == 0 else f'neck{i}', p)
pair('head', f'neck{NN}', HB) if TW else bone('head', f'neck{NN}', HB)
HP, HY = np.radians(L['head'].get('pitch', -10)), np.radians(L['head'].get('yaw', 0)); HR = (np.array([[1, 0, 0], [0, np.cos(HP), -np.sin(HP)], [0, np.sin(HP), np.cos(HP)]]) @ np.array([[np.cos(HY), 0, -np.sin(HY)], [0, 1, 0], [np.sin(HY), 0, np.cos(HY)]])).astype(np.float32)  # filas = ejes locales
HS = L['head'].get('size', 1.); hw = lambda p: V(*p) * HS @ HR + HB; HF = (HB, HR / HS)
pair('jaw', 'head', hw(L['head']['hinge'])) if TW else bone('jaw', 'head', hw(L['head']['hinge']))
for i, p in enumerate(G['tail']): bone(f'tail{i + 1}', 'hips' if i == 0 else f'tail{i}', p)
NT = len(G['tail'])
F, B, W = G['front'], G['hind'], G['wing']
if F:
    pair('arm', 'chest', F['S'], True); pair('fore', 'arm', F['E']); pair('hand', 'fore', F['W']); pair('fingers', 'hand', F['K'])
if B: pair('thigh', 'hips', B['H'], True); pair('shin', 'thigh', B['N']); pair('foot', 'shin', B['A']); pair('toes', 'foot', B['B'])
if W: pair('wing', 'chest', W['S'], True); pair('wfore', 'wing', W['E']); pair('whand', 'wfore', W['W'])
for i, (m, t) in enumerate(W['F'] if W else []): pair(f'f{i + 1}a', 'whand', W['W']); pair(f'f{i + 1}b', f'f{i + 1}a', m)
ORDER += [n[:-2] + '_r' for n in ORDER if n.endswith('_l')]; BI = {n: i for i, n in enumerate(ORDER)}

# ---------------------------------------------------------------- volúmenes
trunk, legs, wing, head, jaw = [], [], [], [], []
trunk.append(Tube(L['body'], 74, .04))
for m in L['muscles']: trunk.append(m)
def digits(P, K, dirs, r, ln, bn, k=.05, drop=.55):
    """Dedos con nudillos; devuelve la punta y la dirección de cada uno para la garra."""
    tips = []
    for a, s in dirs:
        a = np.radians(a); d = V(np.sin(a), 0, np.cos(a)); l = ln * s; g = r * .82
        p0 = V(*K); p1 = p0 + d * l * .42; p1[1] = K[1] + r * .35; p2 = p0 + d * l * .8; p2[1] = g * 1.25; p3 = p0 + d * l; p3[1] = g * .95
        P += [Cone(p0, p1, r * 1.05, r * .86, k, bn), Cone(p1, p2, r * .86, r * .74, .03, bn), Cone(p2, p3, r * .8, r * .6, .03, bn), Blob(p1 + V(0, r * .25, 0), (r * .72,) * 3, k=.04, bone=bn)]
        tips.append((p3 + d * r * .15 + V(0, r * .28, 0), d, r))
    return tips
claws = []
def limb(P, rs, names, sx=.86, k=.1):
    for i in range(len(P) - 1): legs.append(Cone(P[i], P[i + 1], rs[i][0], rs[i][1], k, names[i], sx))
if F:
    limb([F['S'], F['E'], F['W'], F['K']], F['r'], ['arm', 'fore', 'hand']); legs += F.get('m', [])
    claws += [(t, d, r, 'fingers', F['claw']) for t, d, r in digits(legs, F['K'], F['toes'], F['tr'], F['tl'], 'fingers')]
if B:
    limb([B['H'], B['N'], B['A'], B['B']], B['r'], ['thigh', 'shin', 'foot']); legs += B.get('m', [])
    claws += [(t, d, r, 'toes', B['claw']) for t, d, r in digits(legs, B['B'], B['toes'], B['tr'], B['tl'], 'toes')]
if W: wing += [Cone(W['S'], W['E'], *W['r'][0], .16, 'wing', .9), Cone(W['E'], W['W'], *W['r'][1], .1, 'wfore', .9), Blob(W['W'], (W['r'][1][1] * 1.35,) * 3, k=.08, bone='whand')] + W.get('m', [])
for th in ([W['thumb']] + W.get('thumbs', [])) if W else []:
    wing.append(Cone(W['W'], V(*W['W']) + V(*th['d']) * .5 * th['l'], th['r'], th['r'] * .62, .06, 'whand'))
    claws.append((V(*W['W']) + V(*th['d']) * .46 * th['l'], unit(th['d']), th['r'] * .8, 'whand', th['claw']))
hd = L['head']
def loc(ps):  # del espacio de la cabeza al del mundo
    out = []
    for q in ps:
        if isinstance(q, Cone): out.append(Cone(hw(q.a), hw(q.b), q.r0 * HS, q.r1 * HS, q.k * HS, 'head', q.sx))
        elif isinstance(q, Blob): out.append(Blob(hw(q.c), q.r * HS, q.ax @ HR, q.k * HS, 'head'))
        else: q.f = (HB, HR); q.p = q.p * HS; out.append(q)
    return out
if TW:  # la cabeza va entera a un lado: sus rasgos se repiten a los dos lados de su propio eje
    from copy import deepcopy
    def both(ps):
        o = []
        for q in ps:
            o.append(q); c = q.a if isinstance(q, Cone) else q.c
            if abs(c[0]) > 1e-4:
                r = deepcopy(q)
                if isinstance(q, Cone): r.a, r.b = mir(q.a), mir(q.b)
                else: r.c = mir(q.c)
                o.append(r)
        return o
    BC = [i for i, q in enumerate(hd['cut'])]; hd['add'], hd['jadd'] = both(hd['add']), both(hd['jadd']); hd['cut'] = hd['cut'] + [q for q in both(hd['cut']) if not any(q is r for r in hd['cut'])]
    m_ = lambda p: (-p[0], *p[1:]); hd['horns'] = hd['horns'] + [{**h, 'p': m_(h['p']), 'd': m_(h['d']), 'b': m_(h.get('b', (0, 0, 0)))} for h in hd['horns'] if abs(h['p'][0]) > 1e-4]
    for k_ in ('teeth', 'jteeth'): hd[k_] = hd[k_] + [(m_(a), m_(b), n, l, r, -t, u) for a, b, n, l, r, t, u in hd[k_]]
head += loc([Tube(hd['skull'], 26, .03)] + hd['add']); cuts = loc(hd['cut']); jaw += loc([Tube(hd['jaw'], 22, .03)] + hd['jadd']); jcuts = loc(hd['jcut'])

z0, z1 = min(p[0] for p in L['body']) - .15, hw((0, 0, hd['len']))[2] + .12; zh = HB[2] - .25; yt = hw((0, .5, 0))[1] + .5
xw = W['W'][0] + .45 if W else max([1.3] + [B[k_][0] + .6 for k_ in 'HNAB'] if B else [1.3]); xw = max(xw, 1.8); y0 = min(-.02, min(p[1] - p[4] for p in L['body']) - .06)
f = Field(axis([(-.06, HB[0] + .62 * HS, .017 * H), (HB[0] + .62 * HS, max(xw, HB[0] + 1), .036 * H)] if TW else [(-.06, .75, .017 * H), (.75, 1.75, .026 * H), (1.75, xw, .036 * H)]), axis([(y0, .55, .02 * H), (.55, min(HB[1] - .7, yt - 1), .03 * H), (min(HB[1] - .7, yt - 1), yt, .017 * H)]), axis([(z0, zh, .03 * H), (zh, z1, .0135 * H)]))
log('rejilla', f.D.shape, f.D.size // 10 ** 6, 'M')
f.add(*trunk); f.add(*legs); f.add(*wing); f.add(*head); f.cut(*cuts, k=.03 * HS)
log('volúmenes')
if os.environ.get('DBG'):
    m = f.D[:, :int(np.searchsorted(f.ax[1], 1.1))] < 0; ii = np.argwhere(m); ii = ii[f.ax[0][ii[:, 0]] < .6]; print('bajo el vientre', len(ii), [ (float(f.ax[a][ii[:, a].min()]), float(f.ax[a][ii[:, a].max()])) for a in range(3)] if len(ii) else '')
    for p in trunk + legs + wing + head:
        for q in (p.parts() if isinstance(p, Tube) else [p]):
            v = q(np.float32(.2), np.float32(.5), np.float32(.8))
            if v < .2: print(type(q).__name__, getattr(q, 'bone', None), float(v), q.box())
jf = Field(axis([(HB[0] - .55 * HS, HB[0] + .62 * HS, .0135 * H) if TW else (-.06, max(.55, max(q[2] for q in hd['jaw']) + .14) * HS, .0135 * H)]), axis([(hw((0, -.75, 0))[1] - .35, hw((0, .1, 0))[1] + .1, .0135 * H)]), axis([(HB[2] - .2, z1, .0135 * H)]))
jf.add(*jaw); jf.cut(*jcuts, k=.025 * HS)

# ---------------------------------------------------------------- malla ligera y despliegue (Blender)
import bpy, bmesh
bpy.ops.wm.read_factory_settings(use_empty=True)
def light(field, target, grow=0):
    v, t = field.mesh(); log('malla densa', len(t))
    me = bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.update(calc_edges=True); me.validate()
    ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bm = bmesh.new(); bm.from_mesh(me); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True)
    # solo la pieza mayor: fuera motas sueltas
    seen, best = set(), []
    for s in bm.verts:
        if s in seen: continue
        st, comp = [s], []; seen.add(s)
        while st:
            q = st.pop(); comp.append(q)
            for e in q.link_edges:
                o = e.other_vert(q)
                if o not in seen: seen.add(o); st.append(o)
        if len(comp) > len(best): best = comp
    keep = set(best); bmesh.ops.delete(bm, geom=[q for q in bm.verts if q not in keep], context='VERTS'); bm.to_mesh(me); bm.free()
    n = len(me.polygons); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / n); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); return ob
def grab(ob):
    me = ob.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); v[np.abs(v[:, 0]) < .004, 0] = 0
    lt = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    return v, vi[lt].reshape(-1, 3), uv[lt].reshape(-1, 3, 2)
a = light(f, TRI); b = light(jf, TRI // 9); me = b.data; tag = a.data.attributes.new('jaw', 'FLOAT', 'POINT'); tb = b.data.attributes.new('jaw', 'FLOAT', 'POINT'); tb.data.foreach_set('value', np.ones(len(b.data.vertices), np.float32))
# la cabeza recibe más textura: se agranda un momento antes de desplegar
a.select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join()
co = np.empty(len(a.data.vertices) * 3, np.float32); a.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); jt = np.empty(len(co), np.float32); a.data.attributes['jaw'].data.foreach_get('value', jt); real = co.copy()
c0 = HB + V(0, 0, .2); d = np.linalg.norm(co - c0, axis=1); boost = 1 + 1.1 * np.clip(1 - (d - 1.0 * HS) / (1.6 * HS), 0, 1) ** 1.5 * (co[:, 2] > HB[2] - 1.2); co = c0 + (co - c0) * boost[:, None]; a.data.vertices.foreach_set('co', co.ravel()); a.data.update()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=.0035, area_weight=.4, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0035, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
a.data.vertices.foreach_set('co', real.ravel()); a.data.update(); log('desplegado', len(a.data.polygons))

def sub_lod(ratio):
    o = a.copy(); o.data = a.data.copy(); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); jt2 = np.empty(len(o.data.vertices), np.float32); o.data.attributes['jaw'].data.foreach_get('value', jt2); return (*grab(o), jt2)
LODS = [(*grab(a), jt), sub_lod(.26), sub_lod(.065)]

# ---------------------------------------------------------------- pesos del esqueleto
def chain(P, names, pts, soft):
    """Reparte cada punto a lo largo de una cadena de huesos con transición suave en las articulaciones."""
    P = np.asarray(P); pts = [V(*p) for p in pts]; n = len(names); D = np.full((len(P), n), 9., np.float32); U = np.zeros((len(P), n), np.float32)
    for i in range(n):
        ba = pts[i + 1] - pts[i]; l = np.linalg.norm(ba); u = (P - pts[i]) @ ba / l ** 2; q = np.clip(u, 0, 1); D[:, i] = np.linalg.norm(P - pts[i] - ba * q[:, None], axis=1); U[:, i] = u * l
    w = np.exp(-((D - D.min(1, keepdims=True)) / soft) ** 2)
    for i in range(n - 1):  # en cada articulación, mezcla por distancia al plano de la junta
        near = np.exp(-(np.linalg.norm(P - pts[i + 1], axis=1) / (soft * 2.4)) ** 2)
        l = np.linalg.norm(pts[i + 1] - pts[i]); s = np.clip((U[:, i] - l) / (soft * 2.) + .5, 0, 1); s = s * s * (3 - 2 * s); a, b = w[:, i].copy(), w[:, i + 1].copy(); t = a + b
        w[:, i] = a * (1 - near) + t * (1 - s) * near; w[:, i + 1] = b * (1 - near) + t * s * near
    out = np.zeros((len(P), len(ORDER)), np.float32)
    for i, nm in enumerate(names): out[:, BI[nm]] += w[:, i]
    return out / np.maximum(out.sum(1, keepdims=True), 1e-9)
ev = lambda ps, P: np.min([q(P[:, 0], P[:, 1], P[:, 2]) for p in ps for q in (p.parts() if isinstance(p, Tube) else [p])], 0)
tail_end = V(0, L['body'][0][1], min(p[0] for p in L['body']))
def spine_w(P):
    """El lomo se mezcla por su posición a lo largo del cuerpo."""
    pts = [tail_end] + [J[f'tail{i}'] for i in range(NT, 0, -1)] + [J['hips'], J['spine1'], J['chest']] + [J[f'neck{i + 1}{TW}'] for i in range(NN)] + [HB]
    names = [f'tail{i}' for i in range(NT, 0, -1)] + ['hips', 'hips', 'spine1', 'chest'] + [f'neck{i + 1}{TW}' for i in range(NN)]
    mid = []  # centro de influencia de cada hueso
    for i in range(len(names)): mid.append((pts[i] + pts[i + 1]) / 2)
    seg = np.array([[p[1], p[2]] for p in mid]); c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(seg, axis=0), axis=1))]
    q = P[:, 1:]; best = np.full(len(P), 1e9); u = np.zeros(len(P))
    for i in range(len(seg) - 1):
        ba = seg[i + 1] - seg[i]; t = np.clip((q - seg[i]) @ ba / (ba @ ba), 0, 1); d = np.linalg.norm(q - seg[i] - ba * t[:, None], axis=1); m = d < best; best[m] = d[m]; u[m] = (c[i] + t * np.linalg.norm(ba))[m]
    out = np.zeros((len(P), len(ORDER)), np.float32); k = np.clip(np.searchsorted(c, u) - 1, 0, len(c) - 2); t = (u - c[k]) / (c[k + 1] - c[k]); t = t * t * (3 - 2 * t)
    ids = np.array([BI[n] for n in names]); np.add.at(out, (np.arange(len(P)), ids[k]), 1 - t); np.add.at(out, (np.arange(len(P)), ids[k + 1]), t); return out
NEAR = lambda P: (np.linalg.norm(P - HB - V(0, 0, .6) * HS, axis=1) < 1.9 * HS).astype(np.float32)[:, None]  # solo lo que está junto a esta cabeza
def weights(P, isjaw):
    dt = ev(trunk, P); W0 = spine_w(P); tot = W0; fin = lambda ps: ev(ps, P) if ps else np.full(len(P), 99., np.float32)
    D_ = dict(f=fin([q for q in legs if q.bone in ('arm', 'fore', 'hand', 'fingers')] if F else []), b=fin([q for q in legs if q.bone in ('thigh', 'shin', 'foot', 'toes')] if B else []), w=fin(wing if W else []))  # cada miembro compite con el tronco y con los otros miembros
    def mix(tot, ps, names, pts, soft, m):
        me = 'w' if names[0].startswith('wing') else 'f' if names[0].startswith('arm') else 'b'; d = D_[me]; o = np.minimum(dt, np.minimum(*[D_[k] for k in 'fbw' if k != me])); g = np.clip((o - d) / m * .5 + .5, 0, 1); g = g * g * (3 - 2 * g); return tot * (1 - g[:, None]) + chain(P, names, pts, soft) * g[:, None]
    if F: tot = mix(tot, [q for q in legs if q.bone in ('arm', 'fore', 'hand', 'fingers')], ['arm_l', 'fore_l', 'hand_l', 'fingers_l'], [F['S'], F['E'], F['W'], F['K'], V(*F['K']) + V(0, -.05, .7)], .2, .34)
    if B: tot = mix(tot, [q for q in legs if q.bone in ('thigh', 'shin', 'foot', 'toes')], ['thigh_l', 'shin_l', 'foot_l', 'toes_l'], [B['H'], B['N'], B['A'], B['B'], V(*B['B']) + V(0, -.05, .7)], .22, .4)
    if W: tot = mix(tot, wing, ['wing_l', 'wfore_l', 'whand_l'], [W['S'], W['E'], W['W'], V(*W['W']) + V(*W['thumb']['d'])], .2, .34)
    lz = ((P - HB) @ HR.T)[:, 2] / HS; g = np.clip((lz + .16) / .3, 0, 1); g = (g * g * (3 - 2 * g))[:, None] * (NEAR(P) if TW else 1); hh = np.zeros_like(tot); hh[:, BI['head' + TW]] = 1; tot = tot * (1 - g) + hh * g
    jj = np.zeros_like(tot); jj[:, BI['jaw' + TW]] = 1; q = isjaw > .5; tot[q] = jj[q]; return tot
def relax(w, tri, n, it, lock):
    e = np.r_[tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]; e = np.r_[e, e[:, ::-1]]; deg = np.bincount(e[:, 0], minlength=n)[:, None] + 1e-6
    for _ in range(it): s = np.zeros_like(w); np.add.at(s, e[:, 0], w[e[:, 1]]); w = np.where(lock[:, None], w, .5 * w + .5 * s / deg)
    return w
def top4(w):
    i = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, i, 1); v /= np.maximum(v.sum(1, keepdims=True), 1e-9); q = np.round(v * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)

# ---------------------------------------------------------------- piel horneada
def raster(tri, uv, attrs, S):
    """Rasteriza triángulos en el espacio de la textura; devuelve los atributos por píxel."""
    n = sum(a.shape[-1] for a in attrs); buf = np.zeros((S, S, n), np.float32); hit = np.zeros((S, S), bool); at = np.concatenate([a.reshape(len(tri), 3, -1) for a in attrs], 2)
    p = uv * S - .5
    for i in range(len(tri)):
        q = p[i]; lo = np.maximum(np.floor(q.min(0) - 1.5).astype(int), 0); hi = np.minimum(np.ceil(q.max(0) + 1.5).astype(int), S - 1)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); (ax, ay), (bx, by), (cx, cy) = q; den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        w0 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den; w1 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den; w2 = 1 - w0 - w1
        e = 1.2 / np.sqrt(abs(den)) + .001; ins = (w0 >= -e) & (w1 >= -e) & (w2 >= -e); core = (w0 >= 0) & (w1 >= 0) & (w2 >= 0); yy, xx = y[ins], x[ins]; new = core[ins] | ~hit[yy, xx]; yy, xx = yy[new], xx[new]
        w = np.stack([w0[ins][new], w1[ins][new], w2[ins][new]], 1); buf[yy, xx] = w @ at[i]; hit[yy, xx] |= True
    return buf, hit
def vnormals(v, t):
    n = np.zeros_like(v); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], fn)
    n[v[:, 0] == 0, 0] = 0; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
SK = L['skin']; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
CZ = np.array([[0, -99.]] + [[p[0], p[2]] for p in ([J['chest']] + [J[f'neck{i + 1}{TW}'] for i in range(NN)] + [HB])]) if TW else None; cx = lambda z: np.interp(z, CZ[:, 1], CZ[:, 0]) if TW else 0 * np.asarray(z)  # eje del cuello
bz = np.array(sorted(L['body'])); top_y = lambda z: np.interp(z, bz[:, 0], bz[:, 1])
def region(P, N):
    """Qué hay en cada punto: vientre, lomo, cabeza, extremidad."""
    lz = ((P - HB) @ HR.T); hz = sm(-.25, .15, lz[:, 2] / HS) * (NEAR(P)[:, 0] if TW else 1); ax_ = np.abs(P[:, 0] - cx(P[:, 2])); mid = 1 - sm(.25, .8, ax_ / np.maximum(np.interp(P[:, 2], bz[:, 0], bz[:, 2]), .05))
    trunkish = sm(.22, -.02, ev(trunk[:1] + L.get('necks', []), P)); under = sm(.05, -.45, N[:, 1]) * trunkish * sm(.5, .78, 1 - ax_ / np.maximum(np.interp(P[:, 2], bz[:, 0], bz[:, 2]) * 1.5, .05) + .35) * (1 - hz)
    back = sm(.25, .8, N[:, 1]) * trunkish * mid * (1 - hz); return under, back, hz
def bake(v, t, uv, jt, S):
    n = vnormals(v, t); buf, hit = raster(t, uv, [v[t], n[t], np.repeat(jt[t].max(1)[:, None, None], 3, 1)], S); y, x = np.nonzero(hit); q = buf[y, x]; P, N, jw = q[:, :3], q[:, 3:6], q[:, 6] > .5; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); P[:, 0] = np.maximum(P[:, 0], 0); log('píxeles', len(P))
    # marco tangente por triángulo, igual al que calcula la tarjeta gráfica
    e1, e2 = v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]; u1, u2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; r = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r); Tt = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / r[:, None]
    tb, _ = raster(t, uv, [np.repeat(Tt[:, None], 3, 1)], S); T = tb[y, x]; T -= N * (T * N).sum(1, keepdims=True); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); Bt = np.cross(N, T); sgn = np.sign(((np.cross(e1, e2) * 0 + 1).sum(1))); fl = np.where(r > 0, 1., -1.); fb, _ = raster(t, uv, [np.repeat(fl[:, None, None], 3, 1)], S); Bt *= np.sign(fb[y, x])
    def on(field, P, N, m):  # baja a la superficie esculpida
        for _ in range(3): P = P - N * np.clip(field.at(P), -m, m)[:, None] * .9
        return P
    R = np.where(jw[:, None], on(jf, P, N, .03), on(f, P, N, .05)); Ns = np.where(jw[:, None], jf.grad(R, .016), f.grad(R, .022)); under, back, hz = region(R, Ns)
    # escamas: puntos repartidos sobre la piel con tamaño según la zona
    k = rng.permutation(len(R))[:min(len(R), 420000 if Q else 90000)]; C = R[k]; cu, cb, ch = under[k], back[k], hz[k]; low = sm(1.1, .2, C[:, 1]); far = sm(z0 + 5.5, z0, C[:, 2])
    size = SK['cell'] * (1 + .7 * cb - .66 * ch - .3 * low - .4 * far) * np.where(ch > .5, 1 + .8 * sm(.5, -.1, ((C - HB) @ HR.T)[:, 2] / HS), 1) * (.8 + .4 * noise(C, .9, 3)); order = rng.permutation(len(C)); C, size = C[order], size[order]
    tree = cKDTree(C); alive = np.ones(len(C), bool); pick = []
    for i in range(len(C)):
        if not alive[i]: continue
        pick.append(i); alive[tree.query_ball_point(C[i], size[i] * .92)] = False
    C, size = C[pick], size[pick]; log('escamas', len(C)); tree = cKDTree(C); tone = rng.random(len(C)).astype(np.float32)
    ST = SK['stretch']
    def height(P):
        d, i = tree.query(P, k=4, workers=-1); s = size[i]; g = P[:, None] - C[i]; g = g * V(1, 1, ST); e = np.linalg.norm(g, axis=2) / s; o = np.argsort(e, 1)[:, :2]; F1, F2 = np.take_along_axis(e, o[:, :1], 1)[:, 0], np.take_along_axis(e, o[:, 1:2], 1)[:, 0]; j = np.take_along_axis(i, o[:, :1], 1)[:, 0]
        if SK.get('fur'):  # pelo corto peinado hacia la cola
            a_ = P * V(26, 20, 5.2); w_ = noise(P, 2.1, 5) * 3.; h_ = noise(a_ + w_[:, None], 1.) * .6 + noise(a_ * 2.1 + w_[:, None] * 1.4, 1., 3) * .4; h_ = np.clip(h_ * 1.4 - .2, 0, 1); return .42 + .58 * h_, h_ * 0, j
        gap = F2 - F1; q = np.clip(gap / .95, 0, 1); dome = (.3 + .7 * q * (2 - q)) * sm(0, .13, gap); keel = np.exp(-(np.take_along_axis(g[:, :, 0], o[:, :1], 1)[:, 0] / size[j] * 4) ** 2) * dome; return dome, keel, j
    def disp(P):
        u, bk, hz = region_fast(P); dome, keel, j = height(P); a = size[j] * SK['bump'] * (1 + .5 * bk) * (1 - .35 * hz); h = a * dome * (.8 + .4 * tone[j]) + a * .55 * keel * bk
        z = P[:, 2]; w = np.abs(((z / SK['scute'] + .16 * np.abs(P[:, 0])) % 1) - .5) * 2; sc = SK['scute'] * .16 * (1 - w ** 6) * (.9 + .1 * np.sin(z * 31)); h = h * (1 - u) + sc * u  # vientre en láminas
        return h + folds(P) * (1 - u), dome, j
    kd = cKDTree(R[::7]); un7, bk7, hz7 = under[::7], back[::7], hz[::7]
    def region_fast(P): _, i = kd.query(P, k=1, workers=-1); return un7[i], bk7[i], hz7[i]
    def folds(P):
        """Pliegues de piel en codos, corvejones, cuello y base del ala."""
        h = 0
        for c, ax, rad, fr, am in FOLDS: g = P - c; d2 = (g * g).sum(1); h = h + am * np.exp(-d2 / rad ** 2) * np.sin((g @ ax) * fr + 1.3 * np.sin((g @ np.roll(ax, 1)) * fr * .35))
        return h
    FOLDS = [(V(*c), unit(a), r, fr, am) for c, a, r, fr, am in L.get('folds', [])]
    e = .0055 * (1.4 if Q < 2 else 1); h0, dome, j = disp(R); hu, _, _ = disp(R + T * e); hv, _, _ = disp(R + Bt * e); log('relieve')
    nt = np.stack([(Ns * T).sum(1), (Ns * Bt).sum(1), np.maximum((Ns * N).sum(1), .25)], 1); nx = nt[:, 0] - np.clip((hu - h0) / e, -1.3, 1.3); ny = nt[:, 1] - np.clip((hv - h0) / e, -1.3, 1.3); l = np.sqrt(nx * nx + ny * ny + nt[:, 2] ** 2); nx, ny = nx / l, ny / l
    ao = np.ones(len(R), np.float32); fld = [(f, ~jw)]
    for s, w in ((.05, .9), (.12, .8), (.28, .7), (.6, .55), (1.1, .4)): ao *= 1 - w * np.clip(1 - np.where(jw, f.at(R + Ns * s), f.at(R + Ns * s)) / s, 0, 1) * np.where(jw, .45, 1)
    ao = np.clip(ao, 0, 1) ** .8; cav = np.clip(dome * (.75 + .25 * tone[j]), 0, 1) * (1 - under) + under * np.clip(1 - np.abs(((R[:, 2] / SK['scute'] + .16 * np.abs(R[:, 0])) % 1) - .5) * 2, 0, .3) / .3
    pat = np.clip(L['pattern'](R, Ns, under, back, hz, tone[j]), 0, 1)
    A = np.zeros((S, S, 3), np.float32); A[..., 0] = A[..., 1] = .5; M = np.zeros((S, S, 3), np.float32); A[y, x] = np.stack([nx * .5 + .5, ny * .5 + .5, cav], 1); mo = np.where(jw, np.exp(-(jcuts[0](R[:, 0], R[:, 1], R[:, 2]) / (.02 * HS)) ** 2), np.exp(-(np.minimum(cuts[0](R[:, 0], R[:, 1], R[:, 2]), cuts[3](R[:, 0], R[:, 1], R[:, 2])) / (.02 * HS)) ** 2) * hz * sm(.2, -.3, Ns[:, 1])); M[y, x] = np.stack([ao, np.maximum(under * .45, mo), pat], 1)
    from scipy.ndimage import distance_transform_edt
    _, (iy, ix) = distance_transform_edt(~hit, return_indices=True); A, M = A[iy, ix], M[iy, ix]; return A, M
v, t, uv, jj = LODS[0]; A, M = bake(v, t, uv, jj, TEX)
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1])
img(A).save(f'{OUT}/{name}_n.webp', quality=86, method=6); img(M).resize((TEX * 2 // 3,) * 2, Image.LANCZOS).save(f'{OUT}/{name}_m.webp', quality=82, method=6); log('texturas')

# ---------------------------------------------------------------- cuernos, púas, garras, dientes y ojos
LV = 0; SD = lambda: 6 if not LV else max(3, 6 // (1 + LV) + 1)
class Bag:
    def __init__(s): s.v, s.n, s.uv, s.w, s.t, s.p = [], [], [], [], [], []; s.c = 0
    def add(s, v, n, uv, t, w, part):
        s.v.append(np.asarray(v, np.float32)); s.n.append(np.asarray(n, np.float32)); s.uv.append(np.asarray(uv, np.float32)); s.t.append(np.asarray(t, np.int32) + s.c); s.w.append(w); s.p.append(np.full(len(v), part, np.uint8)); s.c += len(v)
one = lambda n, b: (lambda w: (w.__setitem__((slice(None), BI[b]), 1), w)[1])(np.zeros((n, len(ORDER)), np.float32))
def horn(p, d, r, l, bend=(0, 0, 0), seg=5, sides=6, flat=1., up=(0, 1, 0), twist=0):
    if LV: seg, sides = max(2, seg // (2 * LV)), max(3, sides // (1 + LV) + 1)
    """Cuerno curvo: base en p, dirección d, curvatura bend."""
    p, d, bend = V(*p), unit(d), V(*bend); P, N, U, I = [], [], [], []; side = unit(np.cross(up, d)) if abs(unit(up) @ d) < .98 else V(1, 0, 0); u2 = np.cross(d, side)
    for i in range(seg + 1):
        t = i / seg; c = p + d * l * t + bend * l * t * t; rr = r * (1 - t) ** .8 * (1 if t < 1 else 0) + r * .02
        for k in range(sides): a = 6.28318 * k / sides + twist * t; q = side * np.cos(a) * flat + u2 * np.sin(a); P.append(c + q * rr); N.append(unit(side * np.cos(a) / flat + u2 * np.sin(a) + d * .25)); U.append((k / sides, t))
    for i in range(seg):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; I += [(a, b, a + sides), (b, b + sides, a + sides)]
    return np.array(P), np.array(N), np.array(U), np.array(I)
def build_hard(lv):
    global LV, hard, mid, EC
    LV = lv
    hard = Bag()
    def put(g, b, part, w=None): hard.add(g[0], g[1], g[2], g[3], one(len(g[0]), b) if w is None else w(g[0]), part)
    for p, d, r, bn, (cl, cr) in claws if lv < 2 else []: put(horn(p - d * cl * .12, d + V(0, .12, 0), r * cr, cl, (0, -.5, 0), 5, 6, .8), bn + '_l', 1)
    HO = V(0, 0, 0) @ HR
    for h in hd['horns'][:99 if lv < 1 else 4 if lv < 2 else 2]: put(horn(hw(h['p']), V(*h['d']) @ HR, h['r'] * HS, h['l'] * HS, V(*h.get('b', (0, 0, 0))) @ HR, h.get('seg', 7), h.get('s', 8), h.get('flat', 1)), h.get('bone', 'head') + TW, h.get('part', 2))
    for bn, lst in () if lv else (('head' + TW, hd['teeth']), ('jaw' + TW, hd['jteeth'])):
        for (x0, y0_, z0_), (x1, y1, z1_), n, ln, r, tilt, up_ in lst:
            for i in range(n):
                t = i / max(1, n - 1); q = (1 - t) * V(x0, y0_, z0_) + t * V(x1, y1, z1_); q[0] += hd.get('lip', .012) * np.sin(3.14 * t); s = ln * (.62 + .55 * abs(np.sin(i * 2.1 + .8)) + (.35 if i in (n - 2, n - 3) else 0)); put(horn(hw(q), V(tilt, up_, -.1) @ HR, r * HS, s * HS, V(0, 0, -.22) @ HR, 3, 5), bn, 3)
    EC, r = V(*hd['eye'][0]), hd['eye'][1]; uu, vv = np.meshgrid(np.linspace(0, 6.28318, 15), np.linspace(0, 3.14159, 10)); sp = np.stack([np.sin(vv) * np.cos(uu), np.cos(vv), np.sin(vv) * np.sin(uu)], 2).reshape(-1, 3); ei = np.array([(i * 15 + k, i * 15 + k + 1, i * 15 + k + 15) for i in range(9) for k in range(14)] + [(i * 15 + k + 1, i * 15 + k + 16, i * 15 + k + 15) for i in range(9) for k in range(14)])
    for k_ in (1, -1) if TW else (1,):  # ojos
        ed = unit(hd['eye'][2]) * V(k_, 1, 1); ez = np.cross(ed, V(0, 1, 0)); ez = unit(ez); ey = np.cross(ez, ed); put((np.array([hw(EC * V(k_, 1, 1) + q * r) for q in sp]), sp @ HR, np.stack([sp @ ez, sp @ ey], 1) * .5 + .5 + np.where((sp @ ed < 0)[:, None], 4., 0), ei), 'head' + TW, 4)
    for a_, b_, rx, ry in [] if lv else hd.get('tongue', []):
        a_, b_ = V(*a_), V(*b_); n, m = 7, 8; P, N, U, I = [], [], [], []
        for i in range(n):
            t = i / (n - 1); q = a_ + (b_ - a_) * t; g = (1 - t ** 3) * .98 + .02
            for k in range(m): an = 6.28318 * k / m; P.append(hw(q + V(np.cos(an) * rx * g, np.sin(an) * ry * g + (.0 if t < .8 else .01), 0))); N.append(V(np.cos(an), np.sin(an), 0) @ HR); U.append((k / m, t))
        for i in range(n - 1):
            for k in range(m): x_, y_ = i * m + k, i * m + (k + 1) % m; I += [(x_, y_, x_ + m), (y_, y_ + m, x_ + m)]
        put((np.array(P), np.array(N), np.array(U), np.array(I)), 'jaw' + TW, 5)
    mid = Bag()  # piezas centrales: no se duplican al reflejar
    for z, h_, w_, l_, lean, kind in L['ridge'][::1 if lv < 2 else 2]:
        nk = bool(TW) and z > J['neck1_l'][2] - .1; zz = np.interp(z, CZ[1:, 1], [J[q][1] for q in ['chest'] + [f'neck{i + 1}_l' for i in range(NN)]] + [HB[1]]) + .5 if nk else np.interp(z, bz[:, 0], bz[:, 1]) + np.interp(z, bz[:, 0], bz[:, 3]); p = V(float(cx(z)) if nk else 0, zz - .06, z)
        g = 1.
        for _ in range(12):
            dd = f.at(p[None])[0]
            if abs(dd) < .004: break
            p[1] -= dd
        sl = (np.interp(z + .1, bz[:, 0], bz[:, 1] + bz[:, 3]) - np.interp(z - .1, bz[:, 0], bz[:, 1] + bz[:, 3])) / .2; d = unit(V(0, 1, -lean - sl * .6)); q = horn(p - d * h_ * .22, d, w_, h_ * 1.22, (0, 0, -.28), 4, 6, .42, (0, 0, 1)); g = q[0].copy(); base = np.repeat(np.linspace(1, 0, len(g) // SD()), SD()); g[:, 2] += (g[:, 2] - p[2]) * (l_ / w_ - 1) * base; (hard if nk else mid).add(g, q[1], q[2], q[3], spine_w(g), {'plate': 6, 'crystal': 10, 'tint': 11}.get(kind, 2))
    for z, x_, h_, r_, out_ in L.get('side', []):  # púas a los lados
        p = V(x_, np.interp(z, bz[:, 0], bz[:, 1]), z)
        for _ in range(14): p[0] -= f.at(p[None])[0]
        q = horn(p - V(.05, 0, 0), V(1, .25, -out_), r_, h_, (0, .1, -.3), 4, 6); hard.add(q[0], q[1], q[2], q[3], spine_w(q[0]), 2)
    if lv < 2: fingers(lv)
    return hard, mid

# ---------------------------------------------------------------- alas
def curve(P, n):
    from scipy.interpolate import CubicSpline
    P = np.array(P, np.float64); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u /= u[-1]; return CubicSpline(u, P, bc_type='natural')(np.linspace(0, 1, n)).astype(np.float32), u
def wmix(n, parts):
    w = np.zeros((n, len(ORDER)), np.float32)
    for b, x in parts: w[:, BI[b + '_l']] += x
    return w
def two(t, um, soft=.12): s = sm(um - soft, um + soft, t); return 1 - s, s
WW = V(*W['W']) if W else None; FC = [(V(*m), V(*t_), curve([WW, m, t_], 3)[1][1]) for m, t_ in W['F']] if W else []
def fingers(lv):
    NK = 10 if not lv else 4
    for i, (m, tip) in enumerate(W['F'] if W else []):
        m, tip = V(*m), V(*tip); c, u = curve([WW, m, tip], NK + 1); P, N, U, I = [], [], [], []; S_ = 7 if not lv else 4; r0, r1 = W['fr']
        for k in range(NK + 1):
            t = k / NK; q = c[k]; d = unit(c[min(k + 1, NK)] - c[max(k - 1, 0)]); sd = unit(np.cross(V(0, 1, 0), d)); upv = np.cross(d, sd); rr = (r0 + (r1 - r0) * t ** .7) * (1 + .5 * np.exp(-((t - u[1]) / .05) ** 2) + .16 * np.sin(k * 2.2)) * (1 - .25 * i / 4)
            for s in range(S_): a = 6.28318 * s / S_; P.append(q + (sd * np.cos(a) + upv * (np.sin(a) * 1.1 + .25)) * rr); N.append(unit(sd * np.cos(a) + upv * np.sin(a))); U.append((s / S_, t))
        for k in range(NK):
            for s in range(S_): a, b = k * S_ + s, k * S_ + (s + 1) % S_; I += [(a, a + S_, b), (b, a + S_, b + S_)]
        tt = np.array(U)[:, 1]; wa, wb = two(tt, u[1]); e = sm(.1, 0, tt); hard.add(P, N, U, np.array(I)[:, ::-1], wmix(len(P), [(f'f{i + 1}a', wa * (1 - e)), (f'f{i + 1}b', wb), ('whand', wa * e)]), 7)
        d = unit(tip - m); q = horn(tip - d * .1, d + V(0, .1, 0), r1 * 1.25, W['tipclaw'], (0, -.45, 0), 4, 5); hard.add(q[0], q[1], q[2], q[3], wmix(len(q[0]), [(f'f{i + 1}b', 1.)]), 1)
HARD = [build_hard(l) for l in range(3)]; hard, mid = HARD[0]
skin = Bag(); GS, GT = W.get('grid', (9, 11)) if W else (9, 11); MEM = bool(W) and not W.get('plumas')
def sheet(Pf, wf, ns, nt, flip, uvbox, bag=skin):
    s, t = np.meshgrid(np.linspace(0, 1, ns + 1), np.linspace(0, 1, nt + 1)); s, t = s.ravel(), t.ravel(); P = Pf(s, t); e = 1e-3; ds = Pf(np.clip(s + e, 0, 1), t) - Pf(np.clip(s - e, 0, 1), t); dt = Pf(s, np.clip(t + e, 0, 1)) - Pf(s, np.clip(t - e, 0, 1)); n = np.cross(ds, dt); ln = np.linalg.norm(n, axis=1, keepdims=True); n = np.where(ln < 1e-7, V(0, 1, 0), n / np.maximum(ln, 1e-12)); n *= np.where(n[:, 1:2] < 0, -1, 1)
    I = [(k * (ns + 1) + i, k * (ns + 1) + i + 1, (k + 1) * (ns + 1) + i) for k in range(nt) for i in range(ns)] + [(k * (ns + 1) + i + 1, (k + 1) * (ns + 1) + i + 1, (k + 1) * (ns + 1) + i) for k in range(nt) for i in range(ns)]; I = np.array(I)
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])[:, 1].sum(); I = I if fn > 0 else I[:, ::-1]; x0, y0, x1, y1 = uvbox; bag.add(P, n, np.stack([x0 + (x1 - x0) * s, y0 + (y1 - y0) * t], 1), I, wf(s, t), 0)
FCU = [curve([WW, m, tip], 41)[0] for m, tip, _ in FC]; samp = lambda C, t: np.stack([np.interp(t * 40, np.arange(41), C[:, k]) for k in range(3)], 1)
SC, BL = (W['scallop'], W['billow']) if W else (0, 0)
for i in range(len(FC) - 1 if MEM else 0):
    ma, mb = FC[i][2], FC[i + 1][2]
    def Pf(s, t, i=i):
        k = SC[i] * np.sin(np.pi * s) ** .85; tt = t * (1 - k); p = samp(FCU[i], tt) * (1 - s)[:, None] + samp(FCU[i + 1], tt) * s[:, None]; p[:, 1] += -BL * np.sin(np.pi * s) * np.sin(np.pi * np.clip(t * .9 + .05, 0, 1)) - .03; return p
    def wf(s, t, i=i):
        sa = 1 - s; k = SC[i] * np.sin(np.pi * s) ** .85; tt = t * (1 - k); a0, a1 = two(tt, ma); b0, b1 = two(tt, mb); return wmix(len(s), [(f'f{i + 1}a', sa * a0), (f'f{i + 1}b', sa * a1), (f'f{i + 2}a', s * b0), (f'f{i + 2}b', s * b1)])
    sheet(Pf, wf, GS, GT, False, (.003, .003, .497, .997))
NF = len(FC)
if W: WS, WE = V(*W['S']), V(*W['E'])
if MEM:
    root0, root1 = V(*W['root'][0]), V(*W['root'][1]); arm = curve([WW, WE + V(0, -.02, -.12), root0], 41)[0]
    def Pi(s, t):
        A_, B_, T_ = samp(FCU[-1], t), root0 + (root1 - root0) * t[:, None], samp(arm, s); tip = FCU[-1][-1]; k = SC[-1] * np.sin(np.pi * s) ** .9
        bot = tip * (1 - s)[:, None] + root1 * s[:, None]; cor = ((1 - s) * (1 - t))[:, None] * WW + (s * (1 - t))[:, None] * root0 + ((1 - s) * t)[:, None] * tip + (s * t)[:, None] * root1; p = T_ * (1 - t)[:, None] + bot * t[:, None] + A_ * (1 - s)[:, None] + B_ * s[:, None] - cor
        p = p + (T_ - p) * (k * t)[:, None]; p[:, 1] -= BL * 1.3 * np.sin(np.pi * s) * np.sin(np.pi * np.clip(t, 0, 1)); return p
    def wi(s, t):
        m = FC[-1][2]; f0, f1 = two(t, m); top = sm(.34, 0, t); wA = 1 - sm(0, .95, s); h = sm(.42, .62, s); w = wmix(len(s), [(f'f{NF}a', wA * f0 * (1 - top * .4)), (f'f{NF}b', wA * f1), ('whand', wA * top * .4), ('wfore', (1 - wA) * (1 - h) * top), ('wing', (1 - wA) * h * (1 - sm(.8, 1, s)) * top)])
        b = np.maximum(1 - w.sum(1), 0); sp = spine_w(np.stack([s * 0, s * 0 + 2.7, root0[2] + (root1[2] - root0[2]) * t], 1)); w += sp * b[:, None]; return w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    sheet(Pi, wi, GS + 6, GT, False, (.503, .003, .997, .997))
    fr = V(*W['front']); arm2 = curve([WS + V(-.1, .05, .1), WE + V(0, .02, .1), WW], 41)[0]
    def Pp(s, t): a_ = samp(arm2, s); b_ = arm2[0] * (1 - s)[:, None] + arm2[-1] * s[:, None] + fr * (np.sin(np.pi * s ** 1.5) ** 1.2)[:, None]; return a_ + (b_ - a_) * t[:, None]
    def wp(s, t): h = sm(.3, .62, s); e = sm(.82, 1, s) * .8; c_ = sm(.2, 0, s) * .7; return wmix(len(s), [('wing', (1 - h) * (1 - c_)), ('wfore', h * (1 - e)), ('whand', e)]) + (lambda q: (q.__setitem__((slice(None), BI['chest']), (1 - h) * c_), q)[1])(np.zeros((len(s), len(ORDER)), np.float32))
    sheet(Pp, wp, 9, 3, False, (.6, .02, .9, .3))
for lv_ in range(3):
  hard, mid = HARD[lv_]; LV = lv_
  for fn in L.get('extra', []) if lv_ < 1 else [q for q in L.get('extra', []) if getattr(q, 'lods', 0) >= lv_]: fn(dict(lv=lv_, V=V, sheet=sheet if lv_ < 1 else (lambda *a, **k: None), wmix=wmix, spine_w=spine_w, one=one, BI=BI, J=J, f=f, bz=bz, hw=hw, hard=hard, mid=mid, horn=horn, curve=curve, sm=sm, skin=skin, unit=unit, ORDER=ORDER, HR=HR, HS=HS, samp=samp, L=L, W=W, FC=FC, FCU=FCU, TW=TW, HB=HB, cx=cx, HARD=HARD, rng=rng, pair=pair, EC=EC, weights=weights, one_=one))
hard, mid = HARD[0]; LV = 0; log('alas y piezas duras', skin.c, hard.c)

# ---------------------------------------------------------------- reflejo y guardado
RI = np.array([BI[n[:-2] + '_r'] if n.endswith('_l') else BI[n[:-2] + '_l'] if n.endswith('_r') else BI[n] for n in ORDER])
def cat(b): return np.concatenate(b.v), np.concatenate(b.n), np.concatenate(b.uv), np.concatenate(b.t), np.concatenate(b.w), np.concatenate(b.p)
def twin(v, n, uv, t, w, p):
    m = v.copy(); m[:, 0] *= -1; q = n.copy(); q[:, 0] *= -1; w2 = np.zeros_like(w); w2[:, RI] = w; return np.r_[v, m], np.r_[n, q], np.r_[uv, uv], np.r_[t, t[:, ::-1] + len(v)], np.r_[w, w2], np.r_[p, p]
ex = np.concatenate([np.concatenate(b.v) for b in (hard, mid, skin) if b.v]); lo, hi = np.minimum(real.min(0), ex.min(0)), np.maximum(real.max(0), ex.max(0)); lo[0] = -hi[0]; blob, meta = [], {}; size_ = 0
def store(k, a):
    global size_; b = a.tobytes(); pad = -len(b) % 4; blob.append(b + b'\0' * pad); r = [size_, a.size]; size_ += len(b) + pad; return r
def pack(k, v, n, uv, t, w, p, big=False):
    i4, w4 = top4(w); q = np.round(np.clip((v - lo) / (hi - lo), 0, 1) * 65535).astype(np.uint16); n = np.where(np.linalg.norm(n, axis=1, keepdims=True) < .5, V(0, 1, 0), n); n8 = np.round(n * 127).astype(np.int8); u16 = np.round(np.clip(uv, 0, 8) / 8 * 65535).astype(np.uint16) if big else np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
    meta[k] = dict(p=store(k, q), n=store(k, n8), u=store(k, u16), i=store(k, i4), w=store(k, w4), x=store(k, p.astype(np.uint8)), t=store(k, t.astype(np.uint16)), uk=8 if big else 1)
for li, (v, t, uv, jj) in enumerate(LODS):
    w = weights(v, jj); w = relax(w, t, len(v), 7 if li == 0 else 3 if li == 1 else 1, jj > .5); c = np.abs(v[:, 0]) < 1e-6; w[c] = (w[c] + w[c][:, RI]) / 2; n = vnormals(v, t)
    key = np.c_[t.ravel(), np.round(uv.reshape(-1, 2) * 8192).astype(int)]; _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = t.ravel()[fi]; g = (v[vi], n[vi], uv.reshape(-1, 2)[fi], inv.reshape(-1, 3), w[vi], np.where(jj[vi] > .5, 8, 0).astype(np.uint8)); g = twin(*g); pack(f'body{li}', *g)
    print('  lod', li, 'triángulos', len(g[3]), 'vértices', len(g[0]))
for li, (hb, mb) in enumerate(HARD):
    hv = twin(*cat(hb)); mv = cat(mb) if mb.v else tuple(a[:0] for a in hv); al = tuple(np.concatenate([hv[i], mv[i] + (len(hv[0]) if i == 3 else 0)]) for i in range(6)); pack(f'hard{li}', *al, big=True); print('  duro', li, len(al[3]))
if skin.v: sv = twin(*cat(skin)); pack('skin', *sv); print('  membrana', len(sv[3]))
info = dict(name=name, bones=ORDER, parent=[-1 if PARENT[n] is None else BI[PARENT[n]] for n in ORDER], joints=[[round(float(x), 4) for x in J[n]] for n in ORDER], lo=[float(x) for x in lo], hi=[float(x) for x in hi], mesh=meta, necks=NN, tails=NT, wings=NF, front=bool(F), seat=L['seat'], eye=[float(x) for x in hw(EC)], mouth=[float(x) for x in hw((0, -.1, hd['len'] - .1))], tips=[[float(x) for x in t] for _, t in W['F']] if W else None, twin=bool(TW), hindlegs=bool(B), plumas=bool(L.get('plumas') or (W and W.get('plumas'))), **({'thumb': [float(x) for x in W['thumb']['d']]} if W else {}), **L.get('info', {}), ground=dict(front=[float(x) for x in F['K']] if F else None, hind=[float(x) for x in B['B']] if B else None))
hj = json.dumps(info, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4); raw = len(hj).to_bytes(4, 'little') + hj + b''.join(blob); open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(raw, 9)); log('guardado', os.path.getsize(f'{OUT}/{name}.bin') // 1024, 'KB', [os.path.getsize(f'{OUT}/{name}_{k}.webp') // 1024 for k in 'nm'])
