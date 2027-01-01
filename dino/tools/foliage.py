"""Follaje: modela ramas hoja a hoja y las retrata con luz suave. uso: python foliage.py <salida> [nombres…]"""
import bpy, sys, math, os
import numpy as np
OUT = sys.argv[1]; WANT = sys.argv[2:]
R = np.random.default_rng(4)
unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))
class Mesh:
    def __init__(s): s.v, s.f, s.c = [], [], []
    def leaf(s, p, d, n, l, w, col, fold=.25, droop=.2, k=4, shape=lambda t: math.sin(math.pi * t ** .8) ** .8):
        """Hoja con nervio: nace en p, crece hacia d, mira hacia n."""
        d = unit(d); n = unit(n - d * np.dot(n, d)); sd = np.cross(d, n); b = len(s.v)
        for i in range(k + 1):
            t = i / k; c = p + d * l * t - n * l * droop * t * t; ww = w * shape(t) * .5
            s.v += [c - sd * ww + n * ww * fold * 2, c, c + sd * ww + n * ww * fold * 2]; q = col * (.82 + .3 * t); s.c += [q, q * 1.12, q]
        for i in range(k): a = b + i * 3; s.f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    def stick(s, pts, r0, r1, col):
        for i in range(len(pts) - 1):
            a, b = np.asarray(pts[i], float), np.asarray(pts[i + 1], float); d = unit(b - a); u = unit(np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0])); w = np.cross(d, u); t0, t1 = i / (len(pts) - 1), (i + 1) / (len(pts) - 1); k = len(s.v)
            for c, r in ((a, r0 + (r1 - r0) * t0), (b, r0 + (r1 - r0) * t1)):
                for j in range(5): an = j * 1.2566; s.v.append(c + (u * math.cos(an) + w * math.sin(an)) * r); s.c.append(col)
            s.f += [(k + j, k + (j + 1) % 5, k + 5 + (j + 1) % 5, k + 5 + j) for j in range(5)]
G = lambda h, s, v: np.array(__import__('colorsys').hsv_to_rgb(h, s, v)) ** 2.2
def green(h, s, v, dh=.025, dv=.22): return G(h + R.normal() * dh, min(1, s * (1 + R.normal() * .1)), v * (1 + R.normal() * dv))
WOOD = G(.07, .45, .32)

def spray(n, leaf, asp, hue, sat, val, limbs=7, gap=.16, droop=.1):
    """Ramo de copa: unas pocas ramas que se abren, cada una con ramillas y hojas a los lados. Quedan huecos por donde se ve el cielo."""
    m = Mesh(); tips = []
    for i in range(limbs):
        a = (i + .5) / limbs * 6.283 + R.normal() * .16; r = .56 + .27 * R.random(); e = np.array([math.cos(a) * r, math.sin(a) * r, .05 + .3 * R.random()]); b0 = np.array([0, 0, -.35]); mid = e * .48 + R.normal(size=3) * .05 + np.array([0, 0, -.06]); m.stick([b0, mid, e], .02, .007, WOOD)
        for q in range(7):
            t = .22 + .78 * q / 6; p = (b0 * (1 - 2 * t) + mid * 2 * t) if t < .5 else (mid * (2 - 2 * t) + e * (2 * t - 1)); ax = unit(e - b0); sd = unit(np.cross([0, 0, 1.], ax)) * (1 if q % 2 else -1); d = unit(ax * .75 + sd * (.85 if q < 6 else 0) + R.normal(size=3) * .14 + np.array([0, 0, .18])); L = (.36 - .16 * t) * (.8 + .5 * R.random()); g = p + d * L; m.stick([p, (p + g) / 2 + np.array([0, 0, -.01]), g], .006, .003, WOOD * 1.1); tips.append((p, g, d))
    for i in range(int(limbs * 1.6)):  # brotes que miran hacia fuera y tapan el arranque de las ramas
        a = i * 2.4 + R.normal() * .3; r = .07 + .22 * (i / (limbs * 1.6)) ** .7; p = np.array([math.cos(a) * r * .6, math.sin(a) * r * .6, -.02]); d = unit(np.array([math.cos(a) * .9, math.sin(a) * .9, .7]) + R.normal(size=3) * .2); g = p + d * (.2 + .12 * R.random()); m.stick([p, g], .006, .003, WOOD); tips.append((p, g, d))
    per = max(4, n // len(tips))
    for p, g, d in tips:
        dark = .72 + .5 * R.random(); sd = unit(np.cross(d, [0, 0, 1.])); top = R.random() < .3
        for q in range(per):
            u = (q + .6 * R.random()) / per; c = p + (g - p) * (u * 1.08); z = 1 if q % 2 else -1; o = unit(d * (.55 + .5 * u) + sd * z * .85 + R.normal(size=3) * .22 - np.array([0, droop, 0])); nn = unit(np.array([0, .35, 1.]) + R.normal(size=3) * .38); dep = np.clip((c[2] + .25) / .6, 0, 1); c = c + R.normal(size=3) * [gap * .18, gap * .18, .03]
            m.leaf(c, o, nn, leaf * (.7 + .55 * R.random()), leaf * asp, green(hue - .02 * dep - (.018 if top else 0), sat * (.9 if top else 1), val * dark * (.55 + .62 * dep) * (1.18 if top else 1), .018, .16), .22, .3, 3)
    return m, (1, 1), (512, 512)
def pine():
    """Rama de abeto vista desde arriba: eje, ramas laterales alternas y desiguales, y en cada una ramillas con agujas cortas."""
    m = Mesh(); X = lambda t: np.array([.05 * math.sin(t * 5), -1.45 + 2.85 * t, .04 * math.sin(t * 3.1)]); m.stick([X(i / 8) for i in range(9)], .03, .007, WOOD)
    def needles(a, b, n, ln, c0):
        ax = unit(b - a); r1 = unit(np.cross(ax, [0, 0, 1.])); r2 = np.cross(ax, r1)
        for q in range(n):
            u = q / n; an = R.random() * 6.283; d = unit(ax * .95 + (r1 * math.cos(an) + r2 * math.sin(an)) * .8); tip = u > .7
            m.leaf(a + (b - a) * u, d, unit(np.array([0, .2, 1.]) + R.normal(size=3) * .3), ln * (.75 + .45 * R.random()), .0135, green(.285 if not tip else .225, .4 if not tip else .4, c0 * (.8 if not tip else 1.16), .016, .2), 0, .1, 1, lambda t: 1 - .7 * t)
    N = 15
    for s in (-1, 1):
        for i in range(N):
            t = (i + (.25 if s > 0 else .7) + R.normal() * .14) / N; t = min(.985, max(.02, t)); L = .95 * (min(1, (t + .12) / .34) ** .7) * (1 - .84 * max(0, (t - .25) / .75) ** 1.25) * (.62 + .46 * R.random()); b = X(t); e = b + np.array([s * L, L * (.42 + .16 * R.random()), -.05 + .18 * R.random()]); mid = (b + e) / 2 + np.array([0, -.05 * L, .03]); m.stick([b, mid, e], .012, .004, WOOD * 1.1); c0 = .5 * (.76 + .44 * R.random())
            needles(b, mid, int(70 * L + 8), .085, c0); needles(mid, e, int(80 * L + 8), .08, c0 * 1.12); M = int(2 + L * 7)
            for q in range(M):
                u = .2 + .72 * (q + .5) / M; p = (b * (1 - 2 * u) + mid * 2 * u) if u < .5 else (mid * (2 - 2 * u) + e * (2 * u - 1)); w = 1 if q % 2 else -1; l = .34 * L * (1 - .55 * u) * (.7 + .5 * R.random()); g = p + unit(np.array([s * .8, .5 + w * .78, -.08 + .2 * R.random()])) * l; m.stick([p, g], .005, .003, WOOD); needles(p, g, int(95 * l + 9), .072, c0 * (.9 + .3 * R.random()))
    needles(X(.0), X(.55), 120, .075, .36); needles(X(.55), X(1), 110, .085, .5)
    return m, (1, 1.5), (384, 576)
def palm():
    m = Mesh(); P = lambda t: np.array([.03 * math.sin(t * 3), -1.95 + 3.8 * t, .12 * math.sin(math.pi * t)]); m.stick([P(i / 10) for i in range(11)], .034, .006, G(.16, .45, .5)); N = 74
    for i in range(N):
        t = .05 + .95 * i / (N - 1); L = (.98 * math.sin(math.pi * (.12 + .8 * t)) ** .55) * (1 - .35 * t) * (.88 + .2 * R.random())
        for s in (-1, 1):
            if R.random() < .05: continue
            d = np.array([s * .85, .62 + .5 * t, -.1 + .25 * R.random()]); m.leaf(P(t), d, unit(np.array([-s * .25, .1, 1.]) + R.normal(size=3) * .16), L, .058, green(.245, .66, .42 * (.72 + .5 * R.random())), .35, .32 + .2 * R.random(), 6, lambda q: min(1, q * 7) * (1 - q ** 3))
    return m, (1, 2), (256, 512)
def fern():
    m = Mesh(); P = lambda t: np.array([.02 * math.sin(t * 4), -1.95 + 3.85 * t, .1 * math.sin(math.pi * t)]); m.stick([P(i / 8) for i in range(9)], .02, .005, G(.12, .5, .35)); N = 34
    for i in range(N):
        t = .07 + .93 * i / (N - 1); L = .93 * math.sin(math.pi * (.14 + .8 * t)) ** .7 * (1 - .25 * t) * (.9 + .15 * R.random())
        for s in (-1, 1):
            b = P(t); e = b + np.array([s * L, L * .36, -.12 * L]); m.stick([b, e], .007, .003, G(.2, .5, .35)); k = max(4, int(L * 24)); c0 = .36 * (.75 + .45 * R.random())
            for q in range(k):
                u = (q + .5) / k; p = b + (e - b) * u; w = .17 * (1 - .8 * u) * (.5 + .6 * L)
                for z in (-1, 1): m.leaf(p, np.array([s * .55, z * .9, .05]), unit(np.array([0, .1, 1.]) + R.normal(size=3) * .2), w, .05, green(.255, .68, c0, .012, .1), .15, .2, 2)
    return m, (1, 2), (256, 512)
def vine():
    m = Mesh()
    for s in range(7):
        x = -.8 + 1.6 * s / 6 + R.normal() * .05; L = 2.2 + 3.4 * R.random(); pts = [np.array([x + .07 * math.sin(i * .9 + s), 2.95 - L * i / 14, .1 * math.sin(i + s)]) for i in range(15)]; m.stick(pts, .011, .006, WOOD * .8)
        for i in range(int(L * 17)):
            u = R.random(); k = min(13, int(u * 14)); p = pts[k] + (pts[k + 1] - pts[k]) * (u * 14 - k); a = R.random() * 6.28; m.leaf(p, np.array([math.cos(a), -.6, math.sin(a)]), unit(np.array([0, .4, 1.]) + R.normal(size=3) * .4), .2 * (.7 + .5 * R.random()), .13, green(.26, .66, .36), .2, .3, 3)
    return m, (1, 3), (192, 576)
def banana():
    m = Mesh(); N = 90; P = lambda t: np.array([0, -1.95 + 3.85 * t, .05]); m.stick([P(0), P(.5), P(1)], .035, .01, G(.2, .4, .6))
    for i in range(N):
        t = (i + .5) / N; L = .92 * math.sin(math.pi * (.06 + .88 * t)) ** .62
        for s in (-1, 1): m.leaf(P(t), np.array([s, .34, 0]), unit(np.array([-s * .12, 0, 1.]) + R.normal(size=3) * .05), L * (.93 + .1 * R.random()), .072 if R.random() > .12 else .035, green(.245, .7, .43 * (.86 + .14 * math.sin(t * 60)), .008, .07), .1, .1, 5, lambda q: min(1, 3 - 3 * q))
    return m, (1, 2), (256, 512)
def tuft():
    """Mata de hierba: el pie es redondeado e irregular (las briznas de los lados nacen más atrás) y hay alguna seca."""
    m = Mesh()
    for i in range(120):
        x = np.clip(R.normal() * .3, -.72, .72); back = R.random(); y0 = -1 + .3 * (x / .7) ** 2 + .2 * back; h = 1.72 * (.4 + .62 * R.random()) * (1 - .25 * abs(x)); dry = R.random() < .14
        m.leaf(np.array([x, y0, -.3 * back]), np.array([x * 1.0 + R.normal() * .22, 1, .1]), unit(np.array([R.normal() * .4, .2, 1.])), h, .036 + .028 * R.random(), green(.15 if dry else .205, .46 if dry else .54, (.5 if dry else .42) * (1 - .25 * back), .02, .2), .15, .14 + .3 * R.random(), 7, lambda t: min(1, .1 + t * 5) * (1 - t) ** .6)
    return m, (1, 1), (256, 256)
SETS = dict(crown=lambda: spray(1450, .14, .44, .258, .55, .47, 8, .2, .2), leafy=lambda: spray(2700, .08, .6, .236, .5, .5, 9), pine=pine, palm=palm, fern=fern, vine=vine, banana=banana, tuft=tuft)

def render(name):
    global R; R = np.random.default_rng(hash(name) % 1000 if False else sum(map(ord, name))); m, (hx, hy), size = SETS[name]()
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; me = bpy.data.meshes.new('f'); me.from_pydata([tuple(p) for p in m.v], [], m.f); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[np.clip(np.array(m.c), 0, 1), np.ones(len(m.c))].astype(np.float32).ravel())
    ob = bpy.data.objects.new('f', me); sc.collection.objects.link(ob); mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); mix = nt.nodes.new('ShaderNodeMixShader'); df = nt.nodes.new('ShaderNodeBsdfDiffuse'); tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    mix.inputs[0].default_value = .3; nt.links.new(vc.outputs[0], df.inputs[0]); nt.links.new(vc.outputs[0], tr.inputs[0]); nt.links.new(df.outputs[0], mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], o.inputs[0]); me.materials.append(mt)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .85
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.2; l.angle = .6; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (-.75, .3, 0); sc.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2.1 * max(hx, hy); co = bpy.data.objects.new('c', c); co.location = (0, 0, 10); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; p = os.path.join(OUT, name + '_raw.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    im = Image.open(p).convert('RGBA'); a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255
    rgb = a[..., :3]; bg = rgb * (al > .5); wt = (al > .5).astype(np.float32)  # rellena los bordes con el color de las hojas cercanas
    for s in (2, 5, 12, 40):
        f = lambda q: gaussian_filter(q, (s, s, 0)); bl = f(bg) / np.maximum(f(wt), 1e-4); m2 = (wt < .5) & (f(wt) > .003); bg = np.where(m2, bl, bg); wt = np.where(m2, 1., wt).astype(np.float32); bg = bg.astype(np.float32)
    Image.fromarray(np.dstack([np.clip(bg, 0, 255), a[..., 3]]).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name + '.webp'), quality=82, method=6, exact=True); os.remove(p); print(name, len(m.v), os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB', 'cubre', round(float((al > .5).mean()), 2))
for n in WANT or SETS: render(n)
