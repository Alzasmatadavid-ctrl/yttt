"""Criaturas originales de Empíreo (dossier 321-350) y el dragoncito de compañía (319).
Cada una tiene cuerpo propio: ninguna es otra especie del bestiario con otro color."""
from piezas import *
from alas import *
from f01_mamiferos import felino, oso, cervido, CORTO, PELO, con, sc, hoofed, padded, scale, pelo, cuerno, cab
from f02_aves import ave, buho, corvido, rapaz, GANCHO, RECTO, gota, cresta as mechon
from f03_peces import pez, tiburon, TIB, cetaceo, medusa, lomo, caudal, plana, solida, PEC, PEL, AL, BAL, ANG, dientes_tib, RED
from f04_reptiles import lagarto, con_pata, sierpe, rana, tortu, cres
from f05_bichos import bicho, escara, mariposa, volador, arana, escorpion, cangrejo, pinza, PZ, pat8, mez, ven, CUERNO, AV, AD, MAC_H, ball_
from f06_prehistoria import biped, cuatro, plumon, unas, alita, CUEN
from f07_miticas import alas_lomo
F = 'originales'
# ---------- piezas propias ----------
def prisma(a, b, r, n=6, hombro=.72, giro=0., base=.8):
    """Cristal de caras planas: cada cara lleva sus propios vértices para que la arista corte la luz."""
    a, b = V(*a), V(*b); L = float(np.linalg.norm(b - a)); d = (b - a) / (L + 1e-9); s = unit(np.cross(d, V(0, 0, 1) if abs(d[2]) < .9 else V(1, 0, 0))); w = np.cross(d, s); an = giro + np.arange(n) * 2 * np.pi / n
    ring = lambda q, k: [a + d * L * q + (s * np.cos(x) + w * np.sin(x)) * r * k * (1 + .14 * np.sin(x * 2 + giro)) for x in an]; P, Q = ring(0, base), ring(hombro, 1.); v, t, u = [], [], []
    for i in range(n): j = (i + 1) % n; c = len(v); v += [P[i], P[j], Q[j], Q[i], Q[i], Q[j], b]; t += [(c, c + 1, c + 2), (c, c + 2, c + 3), (c + 4, c + 5, c + 6)]; u += [0, 0, .62, .62, .62, .62, 1]
    v, t = np.array(v, np.float32), np.array(t, np.int32); f = v[t].mean(1) - a; f = f - d * (f @ d)[:, None]; nn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); return v, (t if (nn * f).sum() > 0 else t[:, ::-1]), np.array(u, np.float32)
def bloque(c, s, yaw=0.):
    """Sillar de piedra de caras planas."""
    X, Y, Z = np.array(s) / 2; v, t = [], []; cs, sn = np.cos(yaw), np.sin(yaw)
    for n_, a, b in (((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (0, 0, 1), (1, 0, 0)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (0, 1, 0), (1, 0, 0))): n_, a, b = V(*n_), V(*a), V(*b); i = len(v); v += [(n_ - a - b), (n_ + a - b), (n_ + a + b), (n_ - a + b)]; t += [(i, i + 1, i + 2), (i, i + 2, i + 3)]
    v = np.array(v, np.float32) * V(X, Y, Z); v = np.stack([v[:, 0] * cs + v[:, 2] * sn, v[:, 1], -v[:, 0] * sn + v[:, 2] * cs], 1) + V(*c); return v.astype(np.float32), np.array(t, np.int32), np.full(len(v), .5, np.float32)
def junta(A, L, W, col, x=1, m=0., mir=True, two=False):
    """Une piezas sueltas [(vértices, caras, avance)] en una sola. W = peso de cada pieza, o un hueso para todas."""
    if not L: return
    c, vs, ts, us, ws = 0, [], [], [], []
    for i, (v, t, u) in enumerate(L):
        vs.append(v); ts.append(t + c); us.append(u); c += len(v)
        if not isinstance(W, str): ws.append(np.repeat(W[i][None], len(v), 0))
    u = np.concatenate(us); A.put(np.concatenate(vs), np.concatenate(ts), W if isinstance(W, str) else np.concatenate(ws), (col[0], col[1], u), x, np.concatenate(m) if isinstance(m, list) else m(u) if callable(m) else m, mir=mir, two=two)
def cristales(n, l, r, a, b, cond=None, lean=(0, .5, -.4), seed=4, x=6, jag=.55, caras=5):
    """Cristales que brotan de la piel."""
    def f(A, lo, H=None):
        P, N = siembra(A, max(3, n // 3) if lo else n, cond, seed); L = []
        for i in range(len(P)): k = 1 - jag * ((i * .618) % 1); d = unit(N[i] + V(*lean)); L.append(prisma(P[i] - N[i] * r * .7, P[i] + d * l * k, r * k ** .5 * (1.5 if lo else 1), 4 if lo else caras, giro=i * 1.3))
        if len(P): junta(A, L, pesos(A, P), (a, b), x)
    return f
def luces(n, r, col, cond=None, seed=5):
    """Puntos de luz propia sobre la piel."""
    def f(A, lo, H=None):
        P, N = siembra(A, n // 2 if lo else n, cond, seed); L = []
        for i in range(len(P)): v, t = ball(P[i], r * (.6 + .8 * ((i * .618) % 1)), 5 if lo else 7, 3 if lo else 4); L.append((v, t, np.zeros(len(v), np.float32)))
        if len(P): junta(A, L, pesos(A, P), (col, col), 5)
    return f
def jirones(n, l, w, a, b, cond=None, lean=(0, .35, -1.), seed=8, onda=.22, x=4, m0=.85, cae=0., prims=None):
    """Cintas que se deshacen hacia la punta: bruma, ceniza, líquenes, raíces."""
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed, prims(A) if prims else None); L, M = [], []; q = np.linspace(0, 1, 3 if lo else 5, dtype=np.float32)
        for i in range(len(P)):
            k = .65 + .7 * ((i * .618) % 1); d = unit(V(*lean) + N[i] * .5); s = unit(np.cross(d, N[i]) + V(1e-4, 0, 0)); c = P[i] - N[i] * .01 * A.h + d * (l * k * q)[:, None] + N[i] * (np.sin(q * np.pi * 1.3 + i) * onda * l * k * q)[:, None] + s * (np.sin(q * 4.2 + i * 2.1) * onda * .8 * l * k * q)[:, None] - V(0, 1, 0) * (cae * l * k * q ** 2)[:, None]
            g = (w * (1.6 if lo else 1) * k * np.maximum(0, np.sin(np.pi * np.clip(.16 + q * .82, 0, 1))) ** .7)[:, None]; v, t, u, z = sheet(np.stack([c - s * g, c + s * g] if x != 4 else [c - s * g, c, c + s * g], 1)); L.append((v, t, u)); M.append((m0 * (1 - u) ** 1.1 * (1 - np.abs(z * 2 - 1)) if x == 4 else u * 0 + .6).astype(np.float32))
        if len(P): junta(A, L, pesos(A, P), (a, b), x, M, two=True)
    return f
def setas(n, r, tallo, copa, cond=None, seed=7):
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed); T, C = [], []
        for i in range(len(P)): R = r * (.6 + .8 * ((i * .618) % 1)); d = unit(N[i] + V(0, .8, 0)); e = P[i] + d * R * 2.; T.append(loft([P[i] - N[i] * R * .4, (P[i] + e) / 2, e], np.array([.32, .26, .24]) * R, n=4 if lo else 6)[:3]); C.append(loft([e - d * R * .15, e + d * R * .12, e + d * R * .5, e + d * R * .72], np.array([.95, 1., .66, .08]) * R, n=5 if lo else 9)[:3])
        if len(P): W = pesos(A, P); junta(A, T, W, (tallo, tallo), 0); junta(A, C, W, (dark(copa, .7), copa), 7)
    return f
def coraza(Z, ang, a, b, alto=.035, onda=.0, esc=6):
    """Arcos de placa ósea apoyados en la superficie real; cada uno monta sobre el de detrás y se parte en escudos. Z = [(z delante, z detrás), …] en metros."""
    def f(A, lo, H=None):
        n = esc * (2 if lo else 4) + 1
        for j, (z0, z1) in enumerate(Z):
            G, K = [], []
            for q, k in ((0, .15), (.10, .55), (.45, .85), (.86, 1.35), (1., 1.20), (.96, .0)):
                row = []
                for i, t in enumerate(np.linspace(-ang, ang, n)): r = np.radians(t); g = .5 - .5 * np.cos(2 * np.pi * i * esc / (n - 1)); z = z0 + (z1 - z0) * (q + onda * g * (q > .4)); O = V(0, A.P['spine'][1], z); d = V(np.sin(r), np.cos(r), 0); h = A.surf(O + V(1e-4, 0, 0), V(abs(d[0]), d[1], 0), 9.); row.append(O + d * ((h[0] if h else .2 * A.h) + alto * A.h * k * (.60 + .40 * np.cos(r)) * (.45 + .55 * g ** .5))); K.append(g ** .6 * (.35 + .65 * min(1, k)))
                G.append(row)
            v, t, u, k = sheet(G); nn = norms(v, t); t = t if (nn[:, 1] * (v[:, 1] - A.P['spine'][1])).sum() > 0 else t[:, ::-1]; A.put(v, t, pesos(A, v), (a, b, np.clip(np.array(K) * (.55 + .7 * noise3(v / A.h, 12, j)), 0, 1)), 1, 0)
    return f
def filo(P, w, g=.12): return loft(P, np.array(w), np.array(w) * g, None, 6)[:3]
def sube(A, z, k=1.): """Altura del lomo real en z (metros)."""; O = V(0, A.P['spine'][1], z); h = A.surf(O + V(1e-4, 0, 0), V(0, 1, 0), 9.); return O + V(0, (h[0] if h else .2 * A.h) * k, 0)
# ---------- 321 · Ciervo de cristal ----------
def ciervo_cristal(n):
    h = 1.36; S = cervido(h, l=.37, bulk=.84, nr=.86, neck=(.15, .24, .26, .48), legr=.80, tail=.16); S['footc'] = '#bfe6f6'; a, b = '#5fa4cc', '#eafaff'
    RM = [((.06, .17, .02), (.30, .78, -.30), .052), ((.28, .74, -.28), (.62, 1.42, -.22), .046), ((.60, 1.38, -.22), (.60, 2.05, .16), .036), ((.20, .52, -.18), (.22, .80, .42), .032), ((.36, .92, -.28), (.34, 1.34, .30), .034), ((.50, 1.18, -.25), (.96, 1.62, -.30), .030), ((.62, 1.55, -.14), (.90, 1.98, .02), .026), ((.42, 1.04, -.27), (.72, 1.16, -.70), .026)]
    def astas(A, lo, H): junta(A, [prisma(H.w(p), H.w(q), r * H.s * 1.3, 4 if lo else 6, .80, i) for i, (p, q, r) in enumerate(RM[:6] if lo else RM)], 'head', (a, b), 6)
    return cuad(n, S, piel('#7f94ab', ('#c3d3df', 'belly+chin*.8+tip*1.2'), ('#4f6a86', 'back*.8+crown*.5'), ('#33485f', 'low*1.0+face*.35'), ('#f2f8fb', 's(.42,.55,z)*under*.8')), dict(s='short', p='spots', a='#e8f6ff', sc=9., q=.26), tris=3200, parts=[astas, cristales(24, .22, .036, a, b, lambda P, N: (P[:, 1] > .92 * h) & (P[:, 2] > -.60 * h) & (P[:, 2] < .42 * h) & (N[:, 1] > .45), (0, .9, -.55)), cristales(10, .13, .024, a, b, lambda P, N: (P[:, 2] > .44 * h) & (P[:, 1] > .78 * h) & (P[:, 1] < 1.15 * h) & (N[:, 2] > .1), (0, -.1, .8), 9)])
especie(F, 'ciervo_cristal', ciervo_cristal)
# ---------- 322 · Lobo de bruma ----------
def lobo_bruma(n):
    h = 1.06; HD = cab('lobo', l=.50, eyec='#dff6ff', ear=((.13, .20, .02), (.24, 1, -.22), .46, .10, .045), skull=[(-.16, .02, .17, .15, .16), (.02, .06, .225, .19, .19), (.2, .04, .23, .165, .185), (.4, -.02, .15, .11, .135), (.62, -.05, .10, .078, .10), (.86, -.07, .078, .055, .07), (.97, -.07, .042, .036, .044)]); S = padded(h, bulk=.74, deep=1.04, long=1.10, legr=.78, neck=(.17, .16, .30, .27), nr=1.25, head=HD, tail=.98, droop=.42); S['tail'] = sc([(.06, .10), (.11, .10), (.10, .02)], h); S['shag'] = (.07, 13, .45, .8); pata = lambda A: [p for L in A.limbs for p in L['prims']]
    return cuad(n, S, piel('#6e7b88', ('#3c4753', 'back*.8+crown*.5'), ('#c9d6df', 'belly+chin+low*.8+tip*1.2')), dict(s='fur', len=.07, op=.999), tris=2800, parts=[jirones(44, .52, .085, '#6d7f8e', '#cfdce5', lambda P, N: (P[:, 1] > .66 * h) & (P[:, 2] < .72 * h)), jirones(22, .34, .060, '#a9bcc9', '#e6f0f5', lambda P, N: P[:, 1] < .55 * h, (0, .5, -1.), 12, prims=pata), jirones(16, .62, .085, '#8499a8', '#dce8ef', None, (0, .15, -1.), 14, prims=lambda A: A.core[-2:])])
especie(F, 'lobo_bruma', lobo_bruma)
# ---------- 323 · Oso musgoso ----------
def oso_musgoso(n):
    h = 1.72; S = oso(h, 1.0, (.18, .03, .31, .05), .14, .5, shag=.09); up = lambda P, N: (N[:, 1] > .30) & (P[:, 1] > .84 * h) & (P[:, 2] < .60 * h); lado = lambda P, N: (np.abs(N[:, 1]) < .45) & (P[:, 1] > .62 * h) & (P[:, 2] < .50 * h)
    def brote(A, lo, H):
        o = sube(A, .20 * h, .97); cor, hoj = '#4a3a26', '#7fa03c'; R = [((0, 0, 0), (.02, .20, -.03), (.05, .42, -.10), (.04, .62, -.12)), ((.02, .22, -.03), (.12, .34, .02), (.22, .46, .05)), ((.03, .34, -.07), (-.08, .46, -.12), (-.18, .56, -.16)), ((.04, .46, -.10), (.13, .58, -.20), (.18, .68, -.26))]
        for i, r in enumerate(R):
            c = [tuple(o + V(*q)) + ((.030 if i == 0 else .015) * (1 - .75 * j / (len(r) - 1)),) for j, q in enumerate(r)]; v, t, u, g = tube(c, 4 if lo else 6, 4 if lo else 6); A.put(v, t, 'chest', (cor, '#6a563a', u), 1, 0); e = o + V(*r[-1]); L = []
            for j in range(3 if lo else 9): an = j * 2.4; d = V(np.cos(an) * .8, .5 - .09 * j, np.sin(an) * .8); v, t, u, s = plume(e - V(0, .02 * j, 0), e - V(0, .02 * j, 0) + unit(d) * .13, .032 * (1.6 if lo else 1), V(0, 1, .2), 3 if lo else 4, -.2, .2); L.append((v, t, u))
            junta(A, L, 'chest', (dark(hoj, .8), hoj), 3, .4, mir=False, two=True)
    return cuad(n, S, piel('#4b3b2a', ('#5d7a2c', 'back*1.3*s(.30,.55,n1)+crown*.5'), ('#34291d', 'leg*.6+belly*.6'), ('#6f8c3a', 's(.55,.75,n2)*side*.8'), ('#7d6547', 's(.45,.8,lz)*head*.7')), PELO(.05), tris=3600, parts=[plumon(120, .14, .021, '#7f9f3e', up, 5, (0, .7, -.6)), plumon(46, .12, .018, '#9ab456', up, 11, (0, 1., -.2)), jirones(64, .50, .015, '#5f7a3a', '#93a862', lado, (0, -1., -.1), 6, .16, 3, cae=.25), setas(16, .055, '#d8cdb0', '#a8502c', lambda P, N: lado(P, N) & (P[:, 1] > .80 * h), 7), brote])
especie(F, 'oso_musgoso', oso_musgoso)
# ---------- 324 · Felino de espinas ----------
def felino_espinas(n):
    h = .98; S = felino(h, .98, l=.35, bulk=.90, legr=1.02, long=1.16, paw=1.2, droop=.5); a, b = '#17150e', '#e6dfb8'
    A = cuad(n, S, piel('#4a4a30', ('#2c2d1c', 'back*.8+crown*.6'), ('#a39c70', 'belly+chin+inner*.5'), ('#1a190f', 'feet*.8+tip')), CORTO(p='stripe', a='#1a190f', sc=9., q=.52), tris=2900, parts=[puas(100, .31, .0100, a, b, lambda P, N: (N[:, 1] > .30) & (P[:, 2] < .36 * h) & (P[:, 1] > .6 * h), (0, .50, -1.0), 2, 1, 3), puas(54, .19, .0095, a, b, lambda P, N: (P[:, 2] > .30 * h) & (P[:, 2] < .72 * h) & (P[:, 1] > .72 * h), (0, .10, -.9), 6, 1, 3), lambda A, lo, H: (A.teeth(H, .74, .80, 1, .42, True, r=.036, inset=.72), puas(34, .13, .0095, a, b, lambda P, N: P[:, 2] < -1.15 * h, (0, .1, -.7), 9, 1, 3, prims=A.core[-2:])(A, lo))]); A.H.hd['eyec'] = '#d8e03a'; return A
especie(F, 'felino_espinas', felino_espinas)
# ---------- 325 · Jabalí acorazado ----------
def jabali_acorazado(n):
    h = 1.20; S = hoofed(h, low=.15, bulk=1.55, deep=1.14, long=1.02, legr=1.45, neck=(.12, -.02, .27, -.06), nr=1.55, head=cab('jabali', l=.66, eyec='#c8521a'), hump=.11, tail=.34); S['foot'] = 'hoof'; hue, cl = '#2e2820', '#93856a'
    def frente(A, lo, H):
        for z0, z1, w, y0, y1 in ((-.10, .30, .24, .25, .27), (.20, .56, .20, .25, .19), (.48, .84, .15, .175, .10)): v, t, u, g = loft([H.w((0, y0 - .05, z0)), H.w((0, y0 + .02, z0 + .05)), H.w((0, (y0 + y1) / 2 + .035, (z0 + z1) / 2)), H.w((0, y1, z1))], np.array([.7, 1., .92, .30]) * w * H.s, np.array([.05, .07, .06, .02]) * H.s, None, 6 if lo else 12); A.put(v, t, 'head', (hue, cl, u), 1, 0)
        cuerno([(.11, -.13, .78), (.24, -.02, .92), (.28, .20, .94), (.20, .44, .82)], [.050, .046, .034, .006], '#a08c64', '#efe4c4', 8, 7)(A, lo, H); cuerno([(.12, -.05, .62), (.27, -.02, .66), (.34, .14, .60), (.30, .34, .46)], [.046, .042, .030, .006], '#a08c64', '#efe4c4', 7, 6)(A, lo, H)
    return cuad(n, S, piel('#4a4036', ('#2a231d', 'low+belly*.5'), ('#665848', 'side*.4')), dict(s='skin', ss=1.8, wr=.7, r=.8), tris=3000, parts=[coraza([(z * h, (z - .20) * h) for z in (.60, .44, .28, .12, -.04, -.20, -.36, -.50)], 104, hue, cl, .055, .12), lambda A, lo, H: junta(A, [prisma(sube(A, z * h) - V(0, .02 * h, 0), sube(A, z * h) + V(0, a * h, -a * .55 * h), .034 * h, 5, .25, z * 9) for z, a in ((.42, .13), (.26, .15), (.09, .14), (-.08, .12), (-.24, .10), (-.40, .08))][:: 2 if lo else 1], 'spine', (hue, cl), 1, mir=False), frente])
especie(F, 'jabali_acorazado', jabali_acorazado)
# ---------- 326 · Cabra de risco luminosa ----------
def cabra_luminosa(n):
    h = 1.04; S = hoofed(h, bulk=1.16, deep=1.08, long=.86, legr=1.06, neck=(.14, .20, .25, .42), nr=1.25, head=cab('cabra', l=.36, eyec='#ffd86a'), tail=.16); S.pop('extra', None); S['footc'] = '#e8c86a'; q = np.linspace(0, 1, 13); an = q * 2 * np.pi * 1.75; rr = .17 * (1 - q * .55) * np.minimum(1, q * 5); C = [(.09 + .52 * t + np.cos(a) * r, .20 + 1.62 * t, -.04 - .55 * t + np.sin(a) * r) for t, a, r in zip(q, an, rr)]
    def luz(A, lo, H):
        cuerno(C, list(.085 * (1 - q) ** .8 + .006), '#5a4630', '#d8b870', 16, 7)(A, lo, H); rh = .085 * (1 - q) ** .8 + .006; v, t, u, g = tube([(tuple(H.w((c[0] + np.cos(a) * r * .98, c[1], c[2] + np.sin(a) * r * .98))) + ((.026 * (1 - .6 * k)) * H.s,)) for c, a, r, k in zip(C, an, rh, q)], 4 if lo else 6, 12 if lo else 26); A.put(v, t, 'head', '#d88a18', 5, 0, mir=True)
    return cuad(n, S, piel('#c9c1b0', ('#8c8272', 'back*.6'), ('#efeade', 'belly+chin'), ('#4d453a', 'low*.9+face*.5')), PELO(.05, fr=1.3), tris=2900, parts=[luz, jirones(96, .36, .016, '#b9b09f', '#e4ddcf', lambda P, N: (np.abs(N[:, 1]) < .55) & (P[:, 1] > .58 * h) & (P[:, 2] < .5 * h), (0, -1., -.05), 6, .14, 3, cae=.15), lambda A, lo, H: junta(A, [tube([tuple(H.w((x, -.12, z))) + (.035 * H.s,), tuple(H.w((x * 1.3, -.40, z - .02))) + (.050 * H.s,), tuple(H.w((x * 1.2, -.75, z - .08))) + (.034 * H.s,), tuple(H.w((x, -1.05 - z * .3, z - .10))) + (.004 * H.s,)], 4 if lo else 5, 4 if lo else 6)[:3] for x, z in ((.0, .72), (.05, .62), (-.05, .62), (.0, .52))], 'jaw', ('#d8d0c0', '#f2ede2'), 1, mir=False), luces(16, .010, '#c87e14', lambda P, N: (N[:, 1] > .1) & (P[:, 1] > .85 * h))])
especie(F, 'cabra_luminosa', cabra_luminosa)
# ---------- 347 · Coloso cornudo ----------
COL = dict(l=.42, pitch=-20, skull=[(-.3, .0, .30, .28, .30), (0, .05, .37, .31, .35), (.25, .04, .35, .25, .34), (.5, -.02, .29, .18, .30), (.74, -.07, .24, .13, .25), (.93, -.11, .17, .09, .17), (1., -.12, .07, .04, .07)], eye=((.315, .06, .42), .026), ear=((.34, .10, -.04), (1, .1, -.3), .20, .09, .04), nose=((0, -.05, .97), .11), mouth=(.45, 1.0, -.18, -.19, .035), eyec='#e0901a', gum='#5a241c', lid=.6, hinge=(0, -.16, .34), reach=1.25, add=[((.17, .22, .42), (.12, .07, .14), .06)])
def testuz(A, lo, H):
    v, t, u, g = loft([H.w((0, .24, -.16)), H.w((0, .37, .02)), H.w((0, .34, .24)), H.w((0, .20, .44))], np.array([.24, .36, .33, .16]) * H.s, np.array([.05, .10, .09, .03]) * H.s, None, 8 if lo else 14); A.put(v, t, 'head', ('#4a4036', '#8a7c66', noise3(v / A.h, 9, 2)), 1, 0)
    cuerno([(.24, .30, .08), (.72, .42, -.04), (1.16, .30, .30), (1.24, .22, .86), (1.02, .46, 1.36)], [.17, .165, .135, .090, .010], '#3f362c', '#d8c69c', 14, 11)(A, lo, H); cuerno([(.30, .10, -.02), (.58, -.02, .02), (.72, -.10, .30), (.66, -.02, .56)], [.085, .078, .054, .008], '#3f362c', '#c8b68c', 9, 7)(A, lo, H)
cuatro('coloso_cornudo', 3.7, piel('#5b5145', ('#3a332b', 'back*.7+low*.5'), ('#8a7c68', 'belly*.6+chin*.5'), ('#6f7a44', 'back*s(.55,.7,n2)*.8'), n=(.66, .60)), dict(s='skin', wr=.6, ss=2.6), (.62, .12, .34), COL, (.17, .02, .31, -.02), 1.75, 1.62, 1.26, .86, 2.0, .0, .24, -.12, [testuz, placas(46, .30, .36, '#4f473c', '#8f836e', lambda P, N: (N[:, 1] > .25) & (P[:, 1] > 2.7) & (P[:, 2] < 1.9), .25, 3, 1, th=.30), jirones(90, 1.0, .034, '#33281e', '#5f4d38', lambda P, N: (P[:, 2] > .9) & (P[:, 2] < 2.6) & (P[:, 1] > 1.8) & (N[:, 1] < .3), (0, -1., .05), 6, .10, 3, cae=.2), unas('#8a7c62', .34)], front=1.30, fam=F, tris=4200)
# ---------- 348 · Bestia de seis patas ----------
def seis_patas(n):
    h = 1.50; HD = dict(l=.56, pitch=-14, skull=[(-.28, .0, .20, .20, .21), (0, .06, .26, .22, .24), (.24, .05, .25, .18, .22), (.48, .0, .19, .13, .17), (.72, -.03, .14, .095, .13), (.90, -.05, .115, .075, .10), (1., -.06, .055, .035, .05)], eye=((.225, .11, .34), .040), ear=((.16, .20, -.08), (.35, .75, -.75), .44, .085, .04), nose=((0, -.03, .97), .07), mouth=(.40, 1.02, -.10, -.10, .045), lip=-.1, eyec='#3ad0c0', gum='#4a2028', reach=1.3, hinge=(0, -.10, .26), add=[((.20, .19, .32), (.07, .04, .13), .05)]); S = padded(h, bulk=1.0, deep=.98, long=1.46, legr=1.02, neck=(.17, .20, .30, .36), nr=1.22, head=HD, tail=1.35, paw=.98, droop=.30); HN, FR = S['hind'], S['front']; dz = (FR['p'][0][2] - HN['p'][0][2]) * .50; m = [(x * 1.14, y - (.02 * h if i == 0 else 0), z + dz) for i, (x, y, z) in enumerate(HN['p'])]; tp = V(*HN['toe']) * V(1.14, 1, 1) + V(0, 0, dz); fr = HN['fr']
    A = cuad(n, S, piel('#54606a', ('#2c353d', 'back*.9+crown*.7'), ('#b8c2c4', 'belly+chin'), ('#1f262c', 'low*.9+tip')  , m='s(.55,.85,y)*(1-head*.6)*(1-leg)'), CORTO(p='stripe', a='#20282f', sc=5.2, q=.60), tris=3800, parts=[espinazo([(z * h, y * h, a * h, .13 * h) for z, y, a in ((.60, .98, .14), (.44, .96, .17), (.24, .93, .17), (.02, .91, .16), (-.20, .91, .15), (-.42, .92, .13), (-.62, .90, .10), (-.80, .86, .07))], '#1c2228', '#4fb0a8', .012, 3), lambda A, lo, H: (A.teeth(H, .52, .96, 4 if lo else 8, .075, True, r=.017, inset=.80), A.teeth(H, .52, .94, 3 if lo else 7, .06, False, r=.015, inset=.76)), cuerno([(.10, .24, .10), (.16, .44, -.14), (.18, .56, -.48)], [.055, .044, .006], '#1c2228', '#7fd8cc', 7, 6)])
    A.limb('m', 'spine', m, HN['r'], h, sx=(.66, .84, .94), extra=[Cone(V(*m[3]), tp + V(0, fr * .35, -fr * .2), HN['r'][2][1], fr * .95, .05 * h), Blob(V(m[0][0], m[0][1] - .06 * h, m[0][2]), V(.078, .17, .13) * h, k=.16 * h)], tip=tuple(tp), blend=(.10, .055, .03)); A.toes = (*A.toes, tuple(float(q) for q in tp)); A.rig['mid'] = 1; return A
especie(F, 'seis_patas', seis_patas)
# ---------- 349 · Acechador subterráneo ----------
def acechador(n):
    h = 1.20; HD = dict(l=.46, pitch=0, skull=[(-.5, .0, .46, .46, .46), (0, .0, .52, .47, .46), (.45, .0, .45, .40, .39), (.70, .0, .34, .31, .30)], eye=((.1, .1, .1), .01), lip=-.1, nose=None, reach=1.5, hinge=(0, -.10, .30)); S = padded(h, low=.32, bulk=1.62, deep=1.04, long=1.42, legr=1.7, neck=(.17, -.04, .33, -.08), nr=1.75, head=HD, tail=1.45, paw=1.5, droop=.46); S['tail'] = sc([(.13, .09), (.09, .055), (.055, .008)], h)
    def boca(A, lo, H):
        v, t = ball(H.w((0, 0, .60)), np.array([.26, .25, .10]) * H.s, 8 if lo else 14, 5 if lo else 7); A.put(v, t, 'head', '#5a161a', 7, 0)
        for i in range(6):
            an = i * np.pi / 3 + np.pi / 6; r = V(np.cos(an), np.sin(an), 0); bn_ = 'jaw' if r[1] < -.3 else 'head'; q = [V(0, 0, .52) + r * .30, V(0, 0, .74) + r * .42, V(0, 0, 1.00) + r * .40, V(0, 0, 1.24) + r * .22]; s = np.cross(r, V(0, 0, 1)); G_ = [[p - s * w, p + r * w * .30, p + s * w] for p, w in zip(curve([tuple(z) for z in q], 4 if lo else 7)[:, :3], np.interp(np.linspace(0, 1, 4 if lo else 7), [0, .4, .8, 1], [.17, .20, .14, .015]))]
            for sg, c, c2, dr in ((1, '#a88a80', '#c4a294', .028), (-1, '#7a2428', '#b04a46', -.0)): v, t, u, k = sheet(np.array([[H.w(z + r * dr) for z in g] for g in G_])); nn = norms(v, t).mean(0); t = t if (nn @ (H.w(r) - H.w((0, 0, 0)))) * sg > 0 else t[:, ::-1]; A.put(v, t, bn_, (c, c2, u), 0 if sg > 0 else 7, 0)
            L = []
            for j in range(2 if lo else 4): z = V(0, 0, .74 + j * .13) + r * (.40 - .045 * j); L.append(loft([H.w(z), H.w(z - r * .07 + V(0, 0, .05)), H.w(z - r * .13 + V(0, 0, .11))], np.array([.026, .018, .002]) * H.s, n=4)[:3])
            junta(A, L, bn_, ('#d8ccae', '#f2ead4'), 1, mir=False)
    def palas(A, lo, H):
        for idx, k in ((0, 1.), (1, .55)):
            Lm = A.limbs[idx]; K, tp = V(*Lm['pts'][3]), V(*Lm['pts'][-1]); b = Lm['names'][-1] + '_l'
            for a in (-.42, 0, .42) if idx == 0 else (-.35, .1, .5): d = V(np.sin(a), 0, np.cos(a)); o = V(tp[0], .055 * h, tp[2]); v, t, u = filo([o - d * .05 * h, o + d * .10 * h * k + V(0, .045 * h * k, 0), o + d * .22 * h * k + V(0, .02 * h * k, 0), V(o[0], .004, o[2]) + d * .31 * h * k], np.array([.030, .040, .030, .004]) * h * (k ** .6), .42); A.put(v, t, b, ('#4a4036', '#d8cdb4', u), 1, 0, mir=True)
    A = cuad(n, S, piel('#a48a80', ('#6f5a54', 'back*.8'), ('#c8aca0', 'belly*.8'), ('#8a5a56', 's(.55,.72,n2)*.5'), n=(.74, .44)), dict(s='skin', wr=.7, ss=1.8, wet=1), tris=3000, crawl=True, eyes=False, parts=[boca, palas, puas(34, .34, .0055, '#3a2e2a', '#c8b4a4', lambda P, N: (N[:, 1] > -.1) & (P[:, 1] > .45 * h), (0, .7, -.5), 4, 1, 3), espinazo([(z * h, .60 * h, .10 * h, .16 * h) for z in np.linspace(.55, -.80, 11)], '#5a4640', '#a88c80', .050, 0)]); return A
especie(F, 'acechador', acechador)
# ---------- 350 · Devorador de raíces ----------
def devorador(n):
    h = 2.15; HD = dict(l=.86, pitch=-26, skull=[(-.3, .0, .26, .25, .27), (0, .05, .31, .28, .30), (.25, .04, .29, .23, .29), (.48, -.02, .23, .16, .25), (.66, -.08, .18, .11, .19), (.76, -.11, .10, .06, .10)], eye=((.265, .10, .30), .030), ear=((.26, .16, -.04), (.8, .5, -.4), .22, .12, .04), nose=None, mouth=None, lip=-.18, eyec='#8a5a1a', reach=1.5, hinge=(0, -.18, .30)); S = hoofed(h, low=.12, bulk=1.72, deep=1.24, long=.90, legr=2.0, neck=(.14, -.05, .27, -.10), nr=1.7, head=HD, hump=.02, rump=.10, tail=.62); S['foot'] = 'pad'; S['footy'] = -1; S['tail'] = sc([(.12, .09), (.09, .06), (.06, .02)], h); cor, cl = '#40321f', '#8a7148'
    A = cuad(n, S, piel('#5a4932', ('#3b2e1e', 'back*.8+low*.4'), ('#8c7650', 'belly*.6'), ('#5f7434', 'back*s(.5,.68,n2)*.9')), dict(s='bark', r=.95), tris=3400, parts=[placas(58, .16, .25, cor, cl, lambda P, N: (N[:, 1] > .05) & (P[:, 1] > .70 * h) & (P[:, 2] < .60 * h), .30, 3, 1, th=.26), jirones(40, .62, .030, '#5a452c', '#8a7048', lambda P, N: (P[:, 1] > .60 * h) & (N[:, 1] < .5), (0, -1., -.2), 6, .28, 3, cae=.2), plumon(36, .18, .036, '#84a23e', lambda P, N: (N[:, 1] > .55) & (P[:, 1] > .8 * h), 9, (0, .8, -.3)), unas('#b8a884', .40)]); H = A.H; C = [(0, -.06, .52, .150), (0, -.26, .80, .150), (0, -.62, .98, .125), (0, -1.02, .98, .112), (0, -1.32, 1.06, .130), (0, -1.46, 1.16, .165)]
    for i, nm in enumerate(('tr1', 'tr2', 'tr3')): A.bone(nm, f'tr{i}' if i else 'head', H.w(C[i * 2][:3]))
    A.rig['trunk'] = ['tr1', 'tr2', 'tr3']
    def tr(A, lo):
        v, t, u, g = tube([tuple(H.w(p[:3])) + (p[3] * H.s,) for p in C], 8 if lo else 14, 8 if lo else 18); w = cadena(A, u, ['tr1', 'tr2', 'tr3'], [.12, .48, .82]); q = (1 - sm(0, .18, u))[:, None]; hh = np.zeros_like(w); hh[:, A.BI['head']] = 1; A.put(v, t, w * (1 - q) + hh * q, ('#6a5638', '#8f7a54', .5 + .5 * np.sin(u * 60)), 0, 0); e, d = H.w(C[-1][:3]), unit(H.w(C[-1][:3]) - H.w(C[-2][:3])); r = .165 * H.s; v, t = ball(e - d * r * .10, r * .86, 8 if lo else 14, 5 if lo else 7); A.put(v, t, 'tr3', '#4a1a16', 7, 0); s = V(1, 0, 0); w_ = np.cross(d, s); L = []
        for k, m in ((1., 8), (.62, 5)):
            for i in range(m // 2 if lo else m): an = 2 * np.pi * i / (m // 2 if lo else m) + k; x = s * np.cos(an) + w_ * np.sin(an); o = e + x * r * .92 * k + d * r * (.05 + (1 - k) * .5); L.append(loft([o, o + d * r * .32 - x * r * .10, o + d * r * .60 - x * r * .34], np.array([.15, .11, .01]) * r, n=4 if lo else 5)[:3])
        junta(A, L, 'tr3', ('#b8a880', '#efe6cc'), 1, mir=False)
        for p, wd in (([(.17, -.16, .50), (.27, -.48, .74), (.31, -.84, .98), (.27, -1.12, 1.30)], [.06, .10, .15, .11]), ): c = curve([tuple(H.w(q)) for q in p], 5 if lo else 9); q = np.linspace(0, 1, len(c)); v, t, u, g = loft(c, np.interp(q, [0, .4, .8, 1], wd) * H.s, np.interp(q, [0, .5, 1], [.055, .040, .008]) * H.s, None, 6 if lo else 10, ref=(0, 0, 1)); A.put(v, t, 'head', ('#8a7448', '#e8dcb8', u), 1, 0, mir=True)
    A.parts.append(tr); return A
especie(F, 'devorador_raices', devorador)
# ---------- 319 · Dragón pequeño de compañía ----------
def pizco(n):
    h = .40; HD = dict(l=.265, pitch=-4, skull=[(-.3, .0, .26, .26, .26), (0, .09, .40, .36, .36), (.22, .10, .42, .35, .36), (.42, .03, .34, .24, .29), (.62, -.03, .25, .15, .20), (.80, -.05, .18, .10, .13), (.90, -.06, .09, .05, .06)], eye=((.335, .13, .42), .118), nose=None, narinas=(.07, -.0, .84, .024), mouth=(.40, .95, -.13, -.12, .035), smile=-.03, lip=-.12, eyec='#f2a82a', gum='#c86a6a', reach=1.3, hinge=(0, -.14, .20), lid=.12, add=[((.27, .27, .34), (.10, .055, .15), .06)]); S = padded(h, bulk=1.10, deep=1.04, long=1.0, legr=1.05, neck=(.13, .18, .23, .38), nr=.92, head=HD, tail=1.45, paw=1.05, droop=.36); c1, c2 = '#2f8f82', '#e9d9a4'; tp, t3 = V(*S['tailtip']), V(*S['j']['tail3']); d = unit(tp - t3)
    A = cuad(n, S, piel(c1, ('#1d5f63', 'back*.8+crown*.5'), (c2, 'belly*1.1+chin*1.1+under*.6'), ('#f08a4a', 'tip*.9+feet*.5')), dict(s='scale', ss=2.2, p='spots', a='#17494f', sc=9., q=.30), tris=2600, parts=[cuerno([(.17, .38, .02), (.25, .60, -.14), (.27, .74, -.36)], [.062, .046, .008], '#c8743a', '#ffe0a0', 7, 7), cuerno([(.36, .10, -.02), (.52, .14, -.20), (.60, .20, -.36)], [.050, .034, .006], '#c8743a', '#ffe0a0', 5, 6), espinazo([(z * h, y * h, a * h, .10 * h) for z, y, a in ((.50, 1.02, .10), (.36, .98, .13), (.18, .945, .14), (-.02, .93, .13), (-.22, .93, .12), (-.42, .94, .10), (-.58, .92, .08))], '#d87a3a', '#ffc46a', .012, 0), aleta([tuple(tp - d * .10 * h), tuple(tp + d * .02 * h), tuple(tp + d * .10 * h)], [tuple(tp - d * .06 * h + V(.17, .01, 0) * h), tuple(tp + d * .16 * h + V(.13, 0, 0) * h), tuple(tp + d * .34 * h)], 'tail3', '#d87a3a', '#ffc46a', 9, 4, mir=True)]); alas_lomo(A, S, .17 * h, 1.35, '#e8975a', '#ffd08a', 4, arm='#2a7a72', r=1.25, back=.92, hz=2.6); return A
especie('dragones', 'pizco', pizco)
# ---------- 327 · Ave cuchilla ----------
AC1, AC2 = '#4d5863', '#a3b0bb'
def filos(A, lo, w, b, R):
    D = lambda *q: V(*q) @ R; E, W_ = A.P['wb_l'], A.P['wc_l']; L = []
    for i in range(3 if lo else 6): q = i / (2 if lo else 5); o = E * (1 - q) + W_ * q; d = unit(D(.25 + 1.0 * q ** 1.4, .02, -1.0 + .45 * q)); l = b * (.52 + .62 * q); L.append(filo([o, o + d * l * .35 + D(0, .012, .02) * b, o + d * l * .75, o + d * l], np.array([.026, .056, .042, .002]) * b, .10))
    junta(A, L, 'wc_l', (AC1, AC2), 6); v, t, u = filo([W_, W_ + D(.10, .01, .20) * b, W_ + D(.26, .0, .34) * b, W_ + D(.46, -.02, .34) * b], np.array([.040, .050, .034, .002]) * b, .22); A.put(v, t, 'wc_l', (AC1, AC2, u), 6, 0, mir=True)
    F0 = A.P['wf_l']; L = [filo([F0 + D(.050, .02 - .05 * i, -.20) * b, F0 + D(.085, .0 - .055 * i, -.55) * b, F0 + D(.060, .02 - .055 * i, -.90 - .06 * i) * b, F0 + D(.0, .05 - .05 * i, -1.16 - .07 * i) * b], np.array([.016, .044, .036, .002]) * b, .16) for i in range(2 if lo else 4)]; junta(A, L, 'wf_l', (AC1, AC2), 6)
def cresta_filo(A, lo, H):
    for y, z, l, k in ((.30, .16, 1.55, 1.), (.40, -.08, 1.15, .8)): v, t, u, g = loft([H.w((0, y, z)), H.w((0, y + .26 * k, z - l * .30)), H.w((0, y + .34 * k, z - l * .70)), H.w((0, y + .24 * k, z - l))], np.array([.030, .034, .024, .002]) * H.s, np.array([.10, .20, .15, .004]) * H.s, None, 5 if lo else 8); A.put(v, t, 'head', (AC1, AC2, u), 6, 0)
def cola_filo(A, lo, w, b, R): o = w((.03, .03, -.44)); v, t, u = filo([o, o + V(.05, .0, -.45) * b, o + V(.13, .02, -.95) * b, o + V(.08, .08, -1.45) * b], np.array([.030, .062, .050, .002]) * b, .12); A.put(v, t, 'tail1', (AC1, AC2, u), 6, 0, mir=True)
kwf = rapaz(.58, piel('#69747f', ('#29313a', 'bak*1.1+crown*.9+face*.3'), ('#c6ced4', 'breast*.8+chin*.8+bel*.5')), dict(c='#59636e', c2='#3f4852', s='#6f7a86', p='#97a3ae', tip='#dfe8ee'), 3.0, dict(l=.70, wd=.06, n=6, spread=.60, shape='horquilla', col='#5d6873', tip='#c6d0d8'), beak=dict(up=[(.44, .05, .15, .17), (.72, .06, .11, .13), (1.02, -.02, .07, .09), (1.26, -.20, .035, .05), (1.36, -.42, .004, .005)], low=[(.46, -.10, .11, .07), (.80, -.10, .07, .05), (1.06, -.16, .02, .015)], a='#5d6974', b='#20262d'), eyec='#e03a2a', wing='puntiaguda', chord=.44, legc='#4a545e', head=.24, claw=1.7, hz=2.7, look=dict(r=.45), crest=(cresta_filo,), extra=(cola_filo, filos))
especie(F, 'ave_cuchilla', lambda n: ave(n, **kwf))
# ---------- 328 · Búho de ojos ámbar ----------
kwb = buho(.56, piel('#5d4630', ('#3a2a1c', 'bak*1.0+crown*.8'), ('#8a6a42', 'face*.7+bel*.5')), dict(c='#5f4830', c2='#3c2c1e', s='#6b5236', p='#4f3b28', bars=('#c98a2e', 4)), eye=((.225, .055, .44), .165), bulto=1.18, eyec='#ff9a12', head=.38, lid=.05, cara=dict(c1='#c8862e', c2='#6b4824', borde='#1c120a', ceja='#e0a044', r=.40, cx=.225), look=dict(p='speck', a='#d8963a', sc=13., q=.68, ss=1.4), tail=dict(l=.62, wd=.10, n=9, spread=.40, shape='redonda', col='#5a432c', tip='#d8963a', band=('#2a1d12', .5, .08)), crest=(mechon([((.24, .42, .16), (.62, 1.18, -.10)), ((.30, .36, .10), (.86, .92, -.24)), ((.34, .28, .04), (.98, .58, -.40)), ((.10, .46, .16), (.22, 1.02, -.16))], .085, ('#4a3420', '#d8963a')),), span=2.6)
def buho_ambar(n): A = ave(n, **kwb); b = .56; y = A.P['chest'][1]; A.parts.append(lambda A, lo: plumon(84, .13, .024, '#b87a2c', lambda P, N: (N[:, 2] > .25) & (P[:, 1] > y - .30 * b), 9, (0, -1., .15))(A, lo)); return A
especie(F, 'buho_ambar', buho_ambar)
# ---------- 329 · Cuervo de ceniza ----------
def picos_ceniza(A, lo, w, b, R):
    for i in range(3 if lo else 5): q = (i / (2 if lo else 4) - .5) * 2; o = w((q * .03, .03, -.46)); d = unit(V(q * .42, -.05 - .1 * abs(q), -1.)); v, t, u, s = plume(o, o + d * b * (1.75 - .45 * abs(q)), .045 * b, V(0, 1, 0) @ R, 3 if lo else 7, -.12, .15); A.put(v, t, 'tail1', mez('#2b2a2c', ('#5d5b5a', sm(.2, .6, u)), ('#ff7a2a', sm(.86, .97, u))), 3, .5, two=True)
kwc = corvido(.42, piel('#4c4b4d', ('#262528', 'bak*.9+crown*.7'), ('#8d8a88', 'bel*.5+breast*.45'), n=(.62, .7), m='s(.50,.66,n2)*(bak+breast*.7+neck*.6)'), dict(c='#56555a', c2='#38373a', s='#2d2c2f', p='#232225', tip='#c8541e'), look=dict(p='crack', a='#ff7a2a', gl='#ff5a14', ge=.7, sc=15., q=.05, op=.999), tail=dict(l=.55, wd=.08, n=7, spread=.40, shape='recta', col='#353437', tip='#5d5b5a'), beak=RECTO(.86, .19, dn=-.16), eyec='#ff7a1e', legc='#2a2829', leg=.48, extra=(picos_ceniza,), crest=(mechon([((0, .34, .10), (0, .72, -.62)), ((.10, .32, .06), (.22, .62, -.66)), ((.16, .22, .0), (.38, .40, -.62)), ((0, -.24, .40), (0, -.72, .22)), ((.09, -.22, .34), (.16, -.62, .12))], .08, ('#2f2e31', '#8d8a88')),))
def cuervo_ceniza(n): A = ave(n, **kwc); b = .42; A.parts.append(lambda A, lo: jirones(12, .34, .045, '#5f5c5a', '#2f2d2d', lambda P, N: (N[:, 1] > .1) & (P[:, 2] < -.05 * b), (0, -.15, -1.), 8, .3, m0=.6)(A, lo)); return A
especie(F, 'cuervo_ceniza', cuervo_ceniza)
# ---------- 330 · Serpiente de raíces ----------
def peso_z(A, v, zb, nb): i = np.clip(np.searchsorted(zb, v[:, 2]) - 1, 0, nb - 2); q = sm(0, 1, np.clip((v[:, 2] - zb[i]) / (zb[1] - zb[0]), 0, 1)); W = np.zeros((len(v), len(A.B)), np.float32); W[np.arange(len(v)), 1 + i] += 1 - q; W[np.arange(len(v)), 2 + i] += q; return W
def trenza(A, lo, q):
    r, L, rad = q['r'], q['L'], q['rad']; z = np.linspace(q['z0'] * .95, q['hz'], 14 if lo else 40); R_ = np.array([float(rad(i)) for i in z]); rg = np.random.default_rng(5)
    for k in range(3 if lo else 5):
        an = k * 2 * np.pi / (3 if lo else 5) + (z / L) * 2 * np.pi * 2.6 + .35 * np.sin(z * 5 / L * 6 + k); P = np.stack([np.cos(an) * R_ * 1.02, np.maximum(R_ * .25, R_ + np.sin(an) * R_ * .92), z], 1); v, t, u, g = loft(P, np.maximum(.012, R_ * (.36 - .03 * k)), n=4 if lo else 6); A.put(v, t, peso_z(A, v, q['zb'], q['nb']), ('#4a3822', '#7d6644', .5 + .5 * np.sin(u * 40 + k)), 0, 0)
    T, H_ = [], []
    for i in range(12 if lo else 34):
        zz = q['z0'] * .8 + (q['hz'] - q['z0'] * .8) * ((i * .618) % 1); a = rg.uniform(.05, .95) * np.pi; rr = float(rad(zz)); o = V(np.cos(a) * rr, rr + np.sin(a) * rr, zz); d = unit(V(np.cos(a), np.sin(a) * .9 + .2, rg.uniform(-.9, .2))); l = r * rg.uniform(1.0, 2.4); T.append(loft([o - d * rr * .3, o + d * l * .5, o + d * l + V(0, l * .25 * rg.uniform(-1, 1), -l * .3)], np.array([.17, .10, .015]) * r, n=4 if lo else 5)[:3])
        if i % 2 == 0: e = o + d * l * .8; [H_.append(plume(e, e + unit(d + V(*rg.uniform(-.8, .8, 3))) * r * 1.1, r * .30, V(0, 1, .2), 3 if lo else 4, -.2, .2)[:3]) for _ in range(1 if lo else 2)]
    pz = lambda L_: np.stack([peso_z(A, x[0][:1], q['zb'], q['nb'])[0] for x in L_]); junta(A, T, pz(T), ('#4a3822', '#8a7450'), 0, mir=False); junta(A, H_, pz(H_), ('#4f7a26', '#96b84a'), 3, .4, mir=False, two=True); hz, hl, hr = q['hz'], q['hl'], q['hr']
    for P, w in (([(.55, 1.9, .30), (1.3, 3.1, -.05), (1.5, 4.3, -.55), (2.3, 5.3, -.75)], (.42, .32, .20, .02)), ([(.9, 1.5, .22), (2.1, 2.0, -.25), (3.0, 2.9, -.40)], (.34, .22, .02)), ([(1.35, 3.4, -.15), (.9, 4.2, .20), (1.0, 5.0, .40)], (.20, .14, .015))): v, t, u, g = tube([(x * hr, y * hr, hz + z_ * hl, k * hr) for (x, y, z_), k in zip(P, w)], 4 if lo else 6, 5 if lo else 9); A.put(v, t, 'head', ('#4a3822', '#8a7450', u), 0, 0, mir=True)
especie(F, 'serpiente_raices', lambda n: sierpe(n, 4.6, .105, piel('#54412a', ('#33271a', 'back*.6'), ('#84704c', 'belly')), dict(s='bark', r=.92, ss=.8), 'vibora', eyec='#a8f04a', waves=1.4, colm=True, taper=.72, tongue='#3a5a1a', extra=(trenza,)))
# ---------- 331 · Rana luminiscente ----------
def saco_luz(A, lo, H):
    v, t = ball(H.w((0, -.36, .26)), np.array([.40, .24, .36]) * H.s, 9 if lo else 14, 5 if lo else 7); A.put(v, t, 'head', '#0c7f78', 5, 0)
    for P, bn_ in (([(.34, .44, .30), (.52, .95, .10), (.62, 1.30, .34), (.60, 1.36, .62)], 'head'),): v, t, u, g = tube([tuple(H.w(q)) + (.028 * H.s * (1 - .5 * i / 3),) for i, q in enumerate(P)], 4 if lo else 6, 5 if lo else 8); A.put(v, t, bn_, ('#123640', '#2aa8a0', u), 0, .5, mir=True); v, t = ball(H.w(P[-1]), .085 * H.s, 6 if lo else 9, 4 if lo else 6); A.put(v, t, bn_, '#12a894', 5, 0, mir=True)
especie(F, 'rana_luminiscente', lambda n: rana(n, .12, piel('#15343f', ('#0c1e27', 'back*.8'), ('#2f8f94', 'belly*.7+chin*.8')), dict(p='net', a='#1f7f86', sc=7., q=.55, r=.2), eye=.155, eyec='#c8fff4', w=.84, leg=1.3, disc=True, skin='#1a4653', eyeh=1.25, extra=[saco_luz, luces(30, .0030, '#0fa08c', lambda P, N: N[:, 1] > -.35)]))
# ---------- 332 · Sapo de pantano tóxico ----------
def bolsas(A, lo, H):
    k = .50; B, T = [], []
    for x, y, z, r in ((.10, .455, -.02, .085), (.0, .47, .10, .060), (.19, .385, -.12, .078), (.07, .395, -.20, .070), (.22, .40, .06, .058), (.14, .33, -.30, .055), (.02, .35, -.31, .050)): o = V(x, y, z) * k; B.append((*ball(o, np.array([r, r * 1.05, r]) * k, 7 if lo else 11, 4 if lo else 6), None)); T.append((*ball(o + V(x * .3, r * .80, 0) * k, r * .42 * k, 5 if lo else 8, 3 if lo else 5), None))
    for L_, c, x in ((B, ('#7f9a2c', '#c4d84a'), 7), (T, ('#8aa80c', '#8aa80c'), 5)): junta(A, [(v, t, np.clip((v[:, 1] - v[:, 1].min()) / max(1e-6, np.ptp(v[:, 1])), 0, 1)) for v, t, _ in L_], 'root', c, x)
    cuerno([(.50, .36, .40), (.66, .62, .30), (.68, .78, .12)], [.085, .060, .010], '#33301a', '#8a8248', 6, 5)(A, lo, H); L = [tube([tuple(H.w((x, -.10, z))) + (.022 * H.s,), tuple(H.w((x * 1.02, -.26 - l * .4, z + .02))) + (.012 * H.s,), tuple(H.w((x, -.30 - l, z + .02))) + (.020 * H.s,)], 4, 4)[:3] for x, z, l in ((.38, .60, .10), (.28, .82, .22), (.46, .40, .05))]; junta(A, L, 'jaw', ('#b8d83a', '#e4ff5a'), 7)
especie(F, 'sapo_toxico', lambda n: rana(n, .50, piel('#4a4826', ('#2f301a', 'back*.7'), ('#a3965a', 'belly+chin*.9')), dict(p='blotch', a='#23250f', sc=6., q=.5, r=.32), eyec='#f0c02a', eye=.12, w=1.22, fat=1.38, leg=.82, wart=80, skin='#57542c', web='#6a6a2c', tris=1900, extra=[bolsas]))
# ---------- 333 · Tortuga fortaleza ----------
def tortuga_fortaleza(n):
    L = 4.6; dm, w = .33, .44; A = tortu(n, L, piel('#5a5446', ('#3e3a31', 'back*.6+low*.4'), ('#8a8068', 'belly+chin*.6')), ('#6e685b', '#3c3830', '#97907e'), dome=dm, w=w, hs=.20, skin='#5a5446', tail=.15, neck=.15, leg=1.22, rough=True, sc=1, borde='#8f8774', look=dict(s='wart', ss=2.4)); yb = .16 * 1.22 + .085; alto = lambda x, z: yb + dm * max(0, 1 - np.hypot(x / w, z / .5) ** 2.4) ** .62; a, b = '#5f594d', '#b3ab98'
    for Lm in A.limbs:
        for q in Lm['prims']:
            for k_ in ('r0', 'r1', 'r'):
                if hasattr(q, k_): setattr(q, k_, getattr(q, k_) * 1.55)
    def torres(A, lo):
        P, M = [], []
        for x, z, r, h in ((0, -.02, .092, .235), (.205, .150, .058, .165), (.215, -.175, .062, .180), (0, .285, .050, .120), (0, -.330, .052, .125)):
            y = alto(x, z); o = V(x, y - .05, z); e = V(x * 1.02, y + h, z); P.append((x, prisma(o * L, e * L, r * L, 6 if lo else 9, .985, x * 3, 1.22))); m = 4 if lo else 7
            for i in range(m): q = 2 * np.pi * i / m; M.append((x, bloque((e + V(np.cos(q) * r * .92, .012, np.sin(q) * r * .92)) * L, np.array([.036, .046, .026]) * L * (r / .07), -q + np.pi / 2)))
            if not lo: M.append((x, prisma((o + V(r * .7, .02, r * .5)) * L, (o + V(r * 1.3, h * .55, r * .9)) * L, r * .42 * L, 5, .6, 2.)))
        for i in range(9 if lo else 17): q = np.pi * (i + .5) / (9 if lo else 17); x, z = np.sin(q) * w * .90, np.cos(q) * .5 * .90; M.append((x, bloque(V(x, alto(x, z) + .012, z) * L, np.array([.050, .060, .032]) * L, q + 0)))
        for side in (0, 1): junta(A, [p for x, p in P + M if (x > 0) == bool(side)], 'spine', (a, b), 1, mir=bool(side))
        v = []
        for i in range(10 if lo else 44): rg = (i * .618) % 1, (i * .414) % 1; x, z = (rg[0]) * w * .8, (rg[1] - .5) * .82; o = V(x, alto(x, z) - .004, z) * L; v.append(plume(o, o + V(.05 * np.sin(i), .035 + .03 * rg[0], .05 * np.cos(i)) * L, .012 * L, V(0, 1, .3), 3, -.1, .2)[:3])
        junta(A, v, 'spine', ('#4f6a2c', '#93a852'), 3, .4, two=True)
    A.parts.append(torres); A.parts.append(lambda A, lo: cuerno([(.20, .22, -.05), (.34, .34, -.34), (.36, .36, -.62)], [.10, .070, .010], '#5a5446', '#a89c80', 6, 5)(A, lo, A.H)); A.seat = tuple(np.array((0, alto(0, .16) + .03, .165)) * L); A.tris = 2800; return A
especie(F, 'tortuga_fortaleza', tortuga_fortaleza)
# ---------- 334 · Lagarto de obsidiana ----------
def lagarto_obsidiana(n):
    h = .68; a, b = '#07070a', '#5c5a6c'
    def cab_(A, lo, H): junta(A, [prisma(H.w(p), H.w(q), r * H.s, 4 if lo else 5, .55, i) for i, (p, q, r) in enumerate((((.17, .17, .02), (.34, .42, -.42), .060), ((.21, .08, -.02), (.50, .16, -.44), .052), ((.08, .20, .18), (.13, .46, -.02), .042), ((.17, -.10, .10), (.40, -.18, -.26), .040), ((.05, .10, .88), (.07, .24, .80), .026)))], 'head', (a, b), 6)
    def cola_(A, lo, H):
        L, W = [], []; P = [A.P[f'tail{i}'] for i in (1, 2, 3, 4, 5)]
        for i in range(6 if lo else 15): q = i / (5 if lo else 14) * 3.9; k = int(q); o = P[k] + (P[k + 1] - P[k]) * (q - k); r = .13 * h * (1 - q / 5.2); L.append(prisma(o + V(0, r * .4, 0), o + V((i % 3 - 1) * .05 * h, r + .22 * h * (1 - .10 * q), -.13 * h), .040 * h, 4 if lo else 5, .5, i)); w = np.zeros(len(A.B), np.float32); w[A.BI[f'tail{k + 1}']] = 1; W.append(w)
        junta(A, L, np.array(W), (a, b), 6, mir=False)
    return lagarto(n, h, con_pata(piel('#1f1c21', ('#0f0e12', 'back*.8'), ('#4a3a36', 'belly*.7')), '#17151a'), look=dict(p='crack', a='#ff7a2a', gl='#ff4f10', ge=.75, sc=6., q=.08, r=.4), l=.82, bulk=1.28, tail=2.3, th=1.45, legr=1.42, fr=.085, claw=1.5, eyec='#ffb02a', neck=.30, nup=.13, tris=2600, parts=[cristales(56, .40, .056, a, b, lambda P, N: (N[:, 1] > .35) & (P[:, 2] > -.95 * h), (0, .9, -.75), 4), cristales(20, .20, .040, a, b, lambda P, N: (np.abs(N[:, 1]) < .4), (0, .3, -.9), 9), cab_, cola_])
especie(F, 'lagarto_obsidiana', lagarto_obsidiana)
# ---------- 346 · Raptor de ceniza ----------
RPC = [(-.22, .0, .22, .22, .22), (.0, .06, .27, .27, .25), (.2, .07, .245, .24, .24), (.42, .04, .165, .18, .18), (.65, .01, .115, .14, .13), (.86, -.05, .085, .10, .10), (1.00, -.13, .045, .06, .06), (1.06, -.19, .015, .02, .02)]
def raptor_ceniza(n):
    h = 1.12; c1, c2 = '#5f5c5b', '#252427'
    def cresta_(A, lo, H):
        for x, y, z, X, Y, Z, w in ((0, .26, .22, 0, .92, -.52, .10), (0, .28, .06, 0, .78, -.92, .10), (.08, .25, .10, .20, .72, -.74, .09), (.14, .20, .02, .38, .50, -.80, .08), (.18, .10, -.04, .44, .22, -.74, .07)): p, q = H.w((x, y, z)), H.w((X, Y, Z)); v, t, u, s = plume(p, q, w * H.s, unit(np.cross(q - p, V(1, 0, 0))) if x == 0 else V(0, 0, 1), 3 if lo else 6, .06, .2); A.put(v, t, 'head', mez(c2, (c1, sm(.1, .5, u)), ('#ff7a2a', sm(.74, .94, u))), 3, .5, mir=x != 0, two=True)
    return biped(n, h, piel(c1, (c2, 'back*1.0+crown*.6'), ('#aba6a1', 'belly+chin*.7'), ('#3a3738', 'low*.8'), n=(.6, .7), m='s(.48,.64,n2)*(back+side*.6)*(1-head)'), dict(s='feather', ss=1.0, p='crack', a='#ff7a2a', gl='#ff4f10', ge=.7, sc=9., q=.05, op=.999), body=CUEN, sk=RPC, l=.47, nr=(.115, .082), tail=2.15, tr=.145, arm=((.12, .88, .62), (.22, .64, .52), (.20, .58, .82), .040, 3, .19), legr=.84, teeth=(10, .038, .010), neck=[(0, 1.28, .82), (0, 1.52, .90), (0, 1.62, .98)], sickle=True, toel=.95, claw=1.4, foot='#3a3738', eyec='#ff7a1e', eye=((.92, .4, .40), .058), tris=2700, parts=[alita(c2, c1, 11, .85), plumon(56, .19 * h, .040 * h, c2, lambda P, N: (N[:, 1] > .0) & (P[:, 2] > -.3 * h)), plumon(34, .26 * h, .034 * h, '#8a8582', lambda P, N: (P[:, 1] > 1.1 * h) & (P[:, 2] > .55 * h), 9, (0, -.4, -1.)), cresta_, jirones(18, .55, .070, '#5d5a59', '#29282a', lambda P, N: P[:, 2] < -.9 * h, (0, .05, -1.), 8, .28, m0=.6)])
especie(F, 'raptor_ceniza', raptor_ceniza)
# ---------- 335 · Anguila relámpago ----------
def rayo_lat(A, lo):
    z = np.linspace(.40, -.44, 14 if lo else 30); L = []
    for dy, r, ph in ((.18, .0030, 0), (-.30, .0022, 1)):
        P = [A.w(A.prof(q, 2) * 1.0 * np.sqrt(max(.1, 1 - (dy + (.26 if (i + ph) % 2 else -.26)) ** 2)), A.prof(q, 1) + (dy + (.26 if (i + ph) % 2 else -.26)) * A.prof(q, 3), q) for i, q in enumerate(z)]; v, t, u, g = loft(P, r * A.L * np.interp(z, [-.44, -.2, .4], [.4, 1, 1]), n=3 if lo else 4); A.put(v, t, A.spw(v), '#1c74e0', 5, 0, mir=True)
def hilos_an(A, lo):
    H = A.H
    for P, b_ in (([(.10, .20, .80), (.26, .55, 1.0), (.50, .72, .70), (.62, .62, .05)], 'head'), ([(.10, -.16, .92), (.24, -.42, 1.06), (.44, -.60, .80), (.52, -.66, .30)], 'jaw')): v, t, u, g = tube([tuple(H.w(p)) + (.030 * H.s * (1 - .75 * i / 3),) for i, p in enumerate(P)], 4, 5 if lo else 9); A.put(v, t, b_, ('#16294a', '#3f8fe0', u), 0, 0, mir=True); v, t = ball(H.w(P[-1]), .040 * H.s, 6, 4); A.put(v, t, b_, '#2a84ea', 5, 0, mir=True)
especie(F, 'anguila_relampago', lambda n: pez(n, 3.6, ANG(.033, .044), piel('#1d2f4c', ('#101a30', 'top*.8'), ('#7f9ab0', 'bot*.9'), m='s(-.6,.1,v)'), (.34, 1.02, -.02, -.02, .07), hl=.13, eye=((.88, .5, .58), .065), look=dict(s='smooth', wet=1, r=.25, p='band', a='#0c1428', sc=5., q=.70), pec=PEC(.35, -.1, .075, '#2a4a7a', .024), fins=[lomo(.32, -.49, [(.32, .004), (.25, .070), (.20, .038), (.12, .078), (.06, .040), (-.02, .074), (-.08, .038), (-.17, .068), (-.23, .034), (-.32, .058), (-.38, .028), (-.50, .006)], ('#1a2c50', '#5aa8f0'), na=34, rays=.5), lomo(.0, -.49, [(0, .004), (-.08, .045), (-.14, .022), (-.24, .042), (-.30, .020), (-.40, .034), (-.50, .004)], ('#1a2c50', '#5aa8f0'), True, na=24, rays=.5)], bones=9, rig=dict(amp=.34, k=.78, pw=.6, hz=1.0), k=.18, eyec='#8fd0ff', parts=[rayo_lat, hilos_an, lambda A, lo: (A.teeth(A.H, .46, .96, 4 if lo else 9, .13, False, r=.022, inset=.78), A.teeth(A.H, .46, .96, 4 if lo else 9, .12, True, r=.022, inset=.80))], tris=1700, smile=-.02))
# ---------- 336 · Pez farol abisal ----------
FAR = [(-.5, 0, .006, .018, .018), (-.4, .0, .014, .030, .028), (-.2, .0, .032, .056, .054), (0, .0, .050, .082, .088), (.16, .0, .064, .100, .122), (.28, .0, .072, .102, .148), (.38, -.006, .070, .080, .142), (.46, -.024, .050, .044, .100), (.5, -.045, .022, .016, .036)]
def senuelos(A, lo):
    w, L = A.w, A.L
    for P, r, b_, R in (([(0, .085, .30), (0, .185, .32), (0, .260, .42), (0, .245, .56), (0, .175, .64)], .0060, 'head', .026), ([(0, -.150, .36), (0, -.225, .40), (0, -.275, .48), (0, -.255, .56)], .0042, 'jaw', .015)):
        v, t, u, g = tube([tuple(w(*p)) + (r * L * (1 - .55 * i / (len(P) - 1)),) for i, p in enumerate(P)], 4 if lo else 6, 6 if lo else 12); A.put(v, t, b_, ('#1d1822', '#5a5468', u), 0, 0); e = w(*P[-1]); v, t = ball(e, R * L, 7 if lo else 12, 5 if lo else 8); A.put(v, t, b_, '#18b48c', 5, 0)
        for i in range(2 if lo else 5): q = i * 2 * np.pi / (2 if lo else 5); d = unit(V(np.cos(q) * .6, np.sin(q) * .6 - .2, .6)); v, t, u, g = loft([e + d * R * L * .8, e + d * R * L * 1.9, e + d * R * L * 3.0 - V(0, R * L * .8, 0)], np.array([.16, .10, .01]) * R * L, n=3); A.put(v, t, b_, '#18b48c', 5, 0)
def fotoforos(A, lo): L, W = [], []; [(L.append((*ball(A.w(A.prof(z, 2) * .80, A.prof(z, 1) - A.prof(z, 4) * .62, z), .0062 * A.L * k, 5 if lo else 7, 3 if lo else 4), np.zeros(1)))) for z, k in [(q, 1.) for q in np.linspace(.24, -.40, 6 if lo else 13)]]; [(L.append((*ball(A.w(A.prof(z, 2) * .985, A.prof(z, 1) + A.prof(z, 3) * .12, z), .0040 * A.L, 5, 3), np.zeros(1)))) for z in np.linspace(.20, -.36, 4 if lo else 8)]; L = [(v, t, np.zeros(len(v), np.float32)) for v, t, _ in L]; junta(A, L, np.stack([A.spw(v[:1])[0] for v, _, _ in L]), ('#1a8fd0', '#1a8fd0'), 5)
def colmillos_f(A, lo):
    H = A.H; L, M = [], []
    for z, l, x in ((.96, .34, .50), (.86, .52, .62), (.72, .30, .72), (.58, .40, .78), (.44, .22, .82)): y = H.mouth(z) - .03; k = H.wide(z) * x * 1.15; L.append(loft([H.w((k, y, z)), H.w((k * 1.08, y + l * .55, z + .05)), H.w((k * 1.02, y + l, z - .02))], np.array([.028, .018, .002]) * H.s, n=4)[:3]); y = H.mouth(z) + .03; M.append(loft([H.w((k * .95, y, z - .06)), H.w((k * .98, y - l * .42, z - .02)), H.w((k * .92, y - l * .74, z - .08))], np.array([.024, .016, .002]) * H.s, n=4)[:3])
    junta(A, L, 'jaw', ('#b8c4c0', '#eef6f2'), 6); junta(A, M, 'head', ('#b8c4c0', '#eef6f2'), 6)
especie(F, 'pez_farol', lambda n: pez(n, 1.7, FAR, piel('#1d1a26', ('#0f0d16', 'top*.8'), ('#38304a', 'bot*.7')), (.14, 1.03, -.10, .02, .10), hl=.30, eye=((.90, .66, .42), .080), look=dict(s='smooth', wet=1, r=.28, p='blotch', a='#0d0b13', sc=16., q=.55, op=.999), pec=PEC(.12, -.2, .16, '#3a3450', .030), pel=PEL(-.10, .10, '#3a3450'), fins=[lomo(-.06, -.40, [(-.06, .02), (-.10, .13), (-.18, .07), (-.24, .15), (-.32, .06), (-.38, .10), (-.42, .02)], ('#2a2438', '#6a5f8a'), na=16, x=4, mk=.75), lomo(-.14, -.42, [(-.14, .02), (-.20, .11), (-.28, .05), (-.36, .09), (-.43, .02)], ('#2a2438', '#6a5f8a'), True, na=13, x=4, mk=.75), caudal(-.47, .03, [(-.68, .13), (-.57, .05), (-.63, .0), (-.57, -.05), (-.68, -.13)], ('#2a2438', '#6a5f8a'), x=4, mk=.75)], eyec='#c8fff0', gum='#4a1828', parts=[senuelos, fotoforos, colmillos_f], rig=dict(hz=.9, amp=.26, gape=.9), k=.34, tris=1700, smile=-.05))
# ---------- 337 · Tiburón de arrecife negro ----------
def corales(n, l, r, cols, cond, seed=6):
    def f(A, lo, H=None):
        P, N = siembra(A, n // 3 if lo else n, cond, seed); G = [[] for _ in cols]; W = [[] for _ in cols]; Q = pesos(A, P)
        for i in range(len(P)):
            j = i % len(cols); k = .6 + .7 * ((i * .618) % 1); d = unit(N[i] + V(.25 * np.sin(i), .5, .25 * np.cos(i * 2))); o = P[i] - N[i] * r; e = o + d * l * k; m = o + d * l * k * .45; R_ = [([o, m, e], (1., .85, .55))] + ([] if lo else [([m, m + unit(d + V(.8 * np.cos(i), .1, .8 * np.sin(i))) * l * k * .55], (.7, .45)), ([o + d * l * k * .65, o + d * l * k * .65 + unit(d + V(-.9 * np.sin(i), .1, .7 * np.cos(i))) * l * k * .42], (.6, .4))])
            for c, z in R_: v, t, u, g = loft(c, np.array(z) * r * k, n=4 if lo else 5); G[j].append((v, t, u)); W[j].append(Q[i])
        for g, w_, c in zip(G, W, cols):
            if g: junta(A, g, np.array(w_), (dark(c, .7), c), 0)
    return f
def dos_aletas(A, lo): solida((0, .088, .13, .060), [(0, .165, .085, .046), (0, .245, .020, .020), (0, .270, -.035, .004)], .1, 'root', '#17191d', mir=False, ref=(1, 0, 0), flat=.14)(A, lo); solida((0, .070, -.13, .050), [(0, .125, -.175, .036), (0, .175, -.235, .006)], 0, 's1', '#17191d', mir=False, ref=(1, 0, 0), flat=.14)(A, lo)
def cola_hoz(A, lo): solida((0, .01, -.47, .034), [(0, .08, -.54, .032), (0, .20, -.66, .024), (0, .33, -.83, .005)], 0, 's4', '#17191d', '#2f8f96', mir=False, ref=(1, 0, 0), flat=.16)(A, lo); solida((0, -.008, -.47, .028), [(0, -.075, -.525, .022), (0, -.150, -.585, .004)], 0, 's4', '#17191d', mir=False, ref=(1, 0, 0), flat=.16)(A, lo)
def barbillas(A, lo): H = A.H; [A.put(*tube([tuple(H.w((x, y, z))) + (.022 * H.s,), tuple(H.w((x * 1.5, y - .12, z + .06))) + (.016 * H.s,), tuple(H.w((x * 1.7, y - .26, z - .02))) + (.003 * H.s,)], 4, 4 if lo else 7)[:2], 'head', '#23272d', 0, 0, mir=True) for x, y, z in ((.10, -.06, .92), (.17, -.08, .84), (.23, -.10, .74))[:1 if lo else 3]]
especie(F, 'tiburon_negro', lambda n: tiburon(n, 4.4, TIB(.098, .100, 1.45), piel('#1a1d22', ('#0e1013', 'top*.7'), ('#59636a', 's(-.35,-.7,v)*.9'), m='s(-.5,.1,v)'), dict(p='speck', a='#2f9aa4', sc=26., q=.70), dor=dos_aletas, cola=cola_hoz, c='#17191d', pect=solida((.07, -.045, .13, .052), [(.16, -.075, .06, .044), (.27, -.115, -.05, .006)], 0, 'pec_l', '#17191d', '#2f8f96', flat=.14), parts=[corales(40, .20, .024, ('#8a2f48', '#b8643a', '#2f7f86', '#9a8a5a'), lambda P, N: (N[:, 1] > .35) & (P[:, 2] < 1.1) & (P[:, 2] > -1.1)), barbillas]))
# ---------- 338 · Ballena de cristal ----------
def ballena_cristal(n):
    L = 15.; a, b = '#4f93ba', '#d8f2ff'
    zs = .045 # hueco entre los cristales para quien monta
    def cresta_c(A, lo):
        K, W = [], []
        for i in range(8 if lo else 25):
            z = .31 - .72 * i / (7 if lo else 24); g = 1 - np.exp(-((z - zs) / .075) ** 2)
            if g < .55: continue
            j, e = (i * .618) % 1, (i * .377 + .2) % 1; k = np.exp(-((z - .02) / .27) ** 2) * (.62 + .62 * j) * g; o = A.w(0, A.prof(z, 1) + A.prof(z, 3) * .84, z)
            for s_, m in ((0, 1.), (1, .42 + .45 * e)) if not lo else ((0, 1.),): K.append(prisma(o + V(s_ * .27 + (e - .5) * .1, 0, (j - .5) * .12 * s_), o + V(s_ * (.7 + .5 * j) + (e - .5) * .35, (.5 + 1.95 * k) * m, -.35 - .75 * e - .35 * k), (.13 + .20 * k) * m ** .5 * (.8 + .4 * e), 4 if lo else 6, .60 + .2 * j, i * 1.7)); W.append(A.spw(o[None])[0])
        junta(A, K, np.array(W), (a, b), 6)
    def alas_c(A, lo): K = [prisma(A.w(x0, y0, z0), A.w(x1, y1, z1), r * L, 4 if lo else 6, .70, i) for i, (x0, y0, z0, x1, y1, z1, r) in enumerate(((.05, -.035, .20, .205, -.085, .115, .016), (.10, -.05, .165, .275, -.105, .015, .013), (.08, -.045, .165, .215, -.095, .025, .012), (.07, -.04, .155, .160, -.075, .045, .011)))]; junta(A, K, 'pec_l', (a, b), 6)
    def cola_c(A, lo): K = [prisma(A.w(x0, 0, z0), A.w(x1, .004, z1), r * L, 4 if lo else 6, .70, i) for i, (x0, z0, x1, z1, r) in enumerate(((.02, -.475, .185, -.565, .015), (.02, -.480, .130, -.610, .012), (.01, -.485, .065, -.600, .010)))]; junta(A, K, 's4', (a, b), 6)
    pf = BAL(.074, .064, .068); A = cetaceo(n, L, pf, piel('#5f93b2', ('#2f6286', 'top*.75'), ('#cfe6f0', 'bot*.95'), m='s(.0,-.35,v)*s(-.05,.1,z)'), dict(p='line', a='#3a6e90', sc=26., q=.5, r=.14, ir=.30), dor=cresta_c, flip=alas_c, fluke=.145, c='#4a84a6', fk='#4a84a6', mouth=(.02, 1.0, -.10, -.01, .018), eye=((.98, -.18, .06), .016), eyec='#d8f4ff', smile=.05, hl=.28, rig=dict(hz=.19, amp=.14), parts=[cola_c, cristales(30, .85, .16, a, b, lambda P, N: (P[:, 2] > .27 * L) & (N[:, 1] > .15), (0, .8, -.6), 5, jag=.72), luces(26, .050, '#1c8ac8', lambda P, N: (np.abs(N[:, 1] + .2) < .35) & (P[:, 2] > -.30 * L), 9)]); q = A.w(0, A.prof(zs, 1) + A.prof(zs, 3) * .97, zs); A.seat = (0, float(q[1]), float(q[2])); return A
especie(F, 'ballena_cristal', ballena_cristal)
# ---------- 339 · Medusa de luz azul ----------
def medusa_azul(n):
    L = 1.15; A = medusa(n, L, '#123f9e', '#6fb4f4', n=14, tl=1.9, arms=6, al=1.25, dome=.80, glow='#2f86ff', frill='#cfe8ff', lob=14, dots='#1c78d8', tr=.008, op=.62)
    def nucleo(A, lo):
        G = [[V(np.sin(h) * np.cos(q) * .74, np.cos(h) * .80 * .80 - .02, np.sin(h) * np.sin(q) * .74) * L * .5 for q in np.linspace(0, 2 * np.pi, 11 if lo else 25)] for h in np.linspace(0, 1.72, 5 if lo else 10)]; v, t, u, k = sheet(G); nn = norms(v, t); t = t if (nn * v).sum() > 0 else t[:, ::-1]; A.put(v, t, 'bell', ('#0a2a86', '#1f7cf0', np.clip(u ** 2 * 1.1 + .22 * (np.cos(k * 2 * np.pi * 14) > .55) * u, 0, 1)), 5, 0, two=True)
        v, t = ball((0, .15 * L, 0), np.array([.19, .15, .19]) * L, 9 if lo else 16, 6 if lo else 9); A.put(v, t, 'bell', '#1a6ae0', 5, 0); K = []
        for i in range(10 if lo else 28): q = 2 * np.pi * i / (10 if lo else 28); K.append((*ball((np.cos(q) * .497 * L, -.050 * L, np.sin(q) * .497 * L), .015 * L, 5, 4), None))
        for i in range(0 if lo else 14): q = 2 * np.pi * i / 14; P = [V(np.cos(q) * np.sin(h) * .505, np.cos(h) * .80 * .505, np.sin(q) * np.sin(h) * .505) * L for h in np.linspace(.28, 1.62, 6)]; v, t, u, g = loft(P, .0055 * L, n=3); A.put(v, t, 'bell', '#1c78d8', 5, 0)
        junta(A, [(v, t, np.zeros(len(v), np.float32)) for v, t, _ in K], 'bell', ('#1c78d8', '#1c78d8'), 5, mir=False)
    A.parts.insert(0, nucleo); A.look.update(r=.62, wet=0); return A
especie(F, 'medusa_azul', medusa_azul)
# ---------- 340 · Cangrejo volcánico ----------
def volcan(A, lo):
    L = A.L; m = 8 if lo else 17; prof = [(.40, .02), (.365, .10), (.300, .19), (.225, .29), (.165, .375), (.135, .42), (.118, .405), (.100, .36)]; G = []
    for j, (r, y) in enumerate(prof):
        row = []
        for i in range(m + 1): q = 2 * np.pi * (i % m) / m; k = 1 + (.13 * np.sin(q * 5 + 1) + .07 * np.sin(q * 9 + j)) * (1 if j < 6 else .4); row.append(A.w((np.sin(q) * r * k * 1.10, y + .05 + .018 * np.sin(q * 4 + j), np.cos(q) * r * k * .84 - .02)))
        G.append(row)
    v, t, u, s = sheet(G); nn = norms(v, t); t = t if (nn[:, 1] * (u < .7)).sum() > 0 else t[:, ::-1]; n1 = noise3(v / L, 16, 3); A.put(v, t, 'root', mez('#352b28', ('#5a4a42', sm(.45, .7, n1)), ('#1a1413', sm(.55, .72, u) * .8)), 0, .9); v, t = ball(A.w((0, .415, -.02)), np.array([.112, .022, .088]) * L, 8 if lo else 14, 4); A.put(v, t, 'root', '#e0480a', 5, 0)
    for q0, l in ((.5, 1.), (2.1, .75), (3.7, .95), (5.2, .6)): z = np.linspace(0, l, 4 if lo else 9); P = [A.w((np.sin(q0 + .25 * np.sin(k * 7)) * np.interp(k, [0, .3, .6, 1], [.135, .20, .28, .385]) * 1.12, np.interp(k, [0, .3, .6, 1], [.425, .335, .235, .085]) + .055, np.cos(q0 + .25 * np.sin(k * 7)) * np.interp(k, [0, .3, .6, 1], [.135, .20, .28, .385]) * .86 - .02)) for k in z]; v, t, u, g = loft(P, np.interp(z, [0, 1], [.022, .010]) * L, n=3 if lo else 5); A.put(v, t, 'root', '#d03c08', 5, 0)
cangrejo('cangrejo_volcanico', 1.05, piel('#352a27', ('#1c1615', 'n1*.6'), ('#6a4a3a', 'belly')), '#352a27', PZ(.52, .36, '#3a2e2a', '#9a4422', (.44, .20, .18), (.50, .60), asim=.60), look=dict(s='wart', p='crack', a='#ff6a1e', gl='#ff4a10', ge=.7, sc=5., q=.08, r=.85), legr=.042, legc='#2a211f', parts=[volcan], fam=F, tris=1500, k=.7)
# ---------- 341 · Escarabajo de hierro ----------
def martillo_e(A, lo):
    v, t, u, g = tube([tuple(A.w((0, .02, .42))) + (.060 * A.L,), tuple(A.w((0, .13, .56))) + (.046 * A.L,), tuple(A.w((0, .27, .66))) + (.040 * A.L,), tuple(A.w((0, .36, .69))) + (.044 * A.L,)], 6 if lo else 9, 5 if lo else 9); A.put(v, t, 'head', ('#3a3e44', '#7c848c', u), 6, 0); v, t, u, g = loft([A.w((-.20, .36, .69)), A.w((-.185, .36, .69)), A.w((0, .37, .70)), A.w((.185, .36, .69)), A.w((.20, .36, .69))], np.array([.058, .074, .050, .074, .058]) * A.L, n=6 if lo else 10, ref=(0, 1, 0)); A.put(v, t, 'head', ('#6a727a', '#9aa2aa', np.abs(u * 2 - 1)), 6, 0); K = []
    for i in range(3 if lo else 7):
        for sx in (.30, .62, .92): q = (i + .6) / (3.4 if lo else 7.4); z = .16 - (.33 + .30) * q; r = np.sin(np.pi * np.clip(.16 + .84 * q, 0, 1)) ** .55; th = np.pi * .5 * sx * 1.08; K.append((*ball(A.w((.004 + .28 * 1.06 * r * np.sin(th), .25 * 1.11 * r * np.cos(th), z)), .0125 * A.L, 5, 3), None))
    junta(A, [(v, t, np.zeros(len(v), np.float32)) for v, t, _ in K], 'el_l', ('#a8b0b8', '#a8b0b8'), 6); CUERNO([(.13, .08, .30), (.24, .14, .40), (.28, .16, .54)], [.050, .036, .005], '#5a626a', 'root', x=6)(A, lo)
escara('escarabajo_hierro', 1.25, piel('#33373d', ('#1f2226', 'head*.5+n1*.4')), '#4a5058', .28, .25, head=(.17, .12, .11), pron=(.25, .19, .16), look=dict(s='metal', r=.38), elx=6, parts=[martillo_e], legr=.040, legc='#2c3036', fam=F, fly=False, tris=1400, k=.6, y=.23)
# ---------- 342 · Mariposa espectral ----------
def esp(q): return lambda u, s: mez('#8fb8d8', ('#dff2ff', ven(u, s, 8, .16) * .9), ('#1b2438', np.exp(-((u - q[0]) / .115) ** 2 - ((s - q[1]) / .17) ** 2) * 1.5), ('#e8fbff', np.exp(-((u - q[0] - .01) / .045) ** 2 - ((s - q[1] - .02) / .07) ** 2) * 1.8), ('#f4fcff', sm(.90, .97, s)))
esa = lambda q: lambda u, s: np.clip(.30 + ven(u, s, 8, .16) * .55 + sm(.88, .97, s) * .5 + np.exp(-((u - q[0]) / .13) ** 2 - ((s - q[1]) / .19) ** 2) * .9, 0, 1)
HV = [(.10, .02), (.52, .06), (.86, -.08), (.98, -.34), (.80, -.60), (.92, -1.10), (.74, -1.62), (.66, -1.05), (.50, -.72), (.36, -1.00), (.22, -.62), (.06, -.10)]
def polvo_luz(A, lo):
    for b_, c in (('w1', (.66, .33)), ('w2', (.64, -.33))): v, t = ball(A.w((c[0] * 1.75, .052, c[1] * 1.75)), np.array([.055, .010, .055]) * A.L, 7 if lo else 10, 4); A.put(v, t, b_ + '_l', '#3a9ad8', 5, 0, mir=True)
def mariposa_espectral(n):
    from f05_bichos import ala, pat6
    s = 1.75; sc_ = lambda P: [(a * s, b * s) for a, b in P]; FV = [(.10, .12), (.50, .66), (.92, 1.02), (1.18, .96), (1.06, .56), (.98, .16), (.56, -.04), (.10, -.06)]; A_ = [(.03, .06, .40), (.10, .18, .60), (.22, .30, .78), (.28, .36, .86)]
    return bicho(n, .34, [('root', (0, 0, .12), (.07, .075, .16)), ('abd', (0, -.02, -.20), (.052, .056, .27)), ('head', (0, .01, .33), (.062, .06, .06))], piel('#a8c8dc', ('#e8f6ff', 's(.02,.05,X)')), pat6(.05, .15, .22, .20, .20, (.18, .10, .02), (.32, .06, -.16)), y=.26, cabeza=(0, 0, .34), ojo=((.045, .02, .35), (.035, .04, .04), '#0c1420'), look=dict(s='feather', ss=1.6, op=.999, r=.4), ant=(A_, [.007, .006, .006, .040], '#c8e4f4'), legr=.010, legc='#7a98ac', wings=[ala('w1', (.04, .05, .16), sc_(FV), '#fff', [0, 0, 1.15], .85, esp((.40, .60)), 4, esa((.40, .60)), .18, 0, -.8), ala('w2', (.04, .045, .06), sc_(HV), '#fff', [0, 0, 1.15], .80, esp((.42, .52)), 4, esa((.42, .52)), .18, -.35, -.8, y=-.004)], rig=dict(hz=1.5, idle=.22, fp=.15), tris=700, k=.8, parts=[polvo_luz])
especie(F, 'mariposa_espectral', mariposa_espectral)
# ---------- 343 · Avispa de cristal ----------
def abdomen_c(A, lo):
    w, L = A.w, A.L; a, b = '#3f7fa4', '#d8f4ff'; K = [prisma(w((x0, y0, z0)), w((x1, y1, z1)), r * L, 4 if lo else 6, .66, i) for i, (x0, y0, z0, x1, y1, z1, r) in enumerate(((0, .0, -.06, 0, -.03, -.66, .088), (.05, .05, -.08, .12, .12, -.50, .052), (.06, -.04, -.10, .15, -.12, -.46, .048), (0, .08, -.06, 0, .20, -.40, .050)))]
    junta(A, [K[0], K[3]], 'abd', (a, b), 6, mir=False); junta(A, K[1:3], 'abd', (a, b), 6); v, t, u = prisma(w((0, -.02, -.58)), w((0, -.10, -1.08)), .020 * L, 4 if lo else 5, .30); A.put(v, t, 'abd', ('#8fd0ec', '#ffffff', u), 6, 0); junta(A, [prisma(w((.04, .10, z)), w((.10, .22, z - .06)), .026 * L, 4 if lo else 5, .6, z * 9) for z in (.24, .12)], 'root', (a, b), 6)
volador('avispa_cristal', .36, [('root', (0, .03, .16), (.115, .125, .15)), ('abd', (0, .0, -.12), (.07, .07, .10), .012), ('x', (0, .0, .0), (.03, .03, .10), .02), ('head', (0, -.01, .39), (.12, .11, .06), .015)], piel('#2f4c60', ('#1c2f3e', 'n1*.4'), ('#8fd0ec', 's(.05,.09,Y)*.6')), 1.05, (0, 1.30, .05), legc='#3f7fa4', legc2='#a8dcf4', parts=[abdomen_c], wc='#d0ecfa', look=dict(r=.18, op=.999), eye=((.10, .03, .42), (.045, .08, .06), '#0c6a9a'), wmk=.25, fam=F)
# ---------- 344 · Araña de seda negra ----------
def arana_seda(n):
    L = .66; Q = [('l1', 0, [(.08, .40, .14), (.24, .98, .46), (.30, .34, .92), (.30, 0, 1.12)]), ('l2', .5, [(.09, .40, .08), (.42, 1.02, .22), (.68, .36, .46), (.78, 0, .56)]), ('l3', 0, [(.09, .40, .02), (.42, .96, -.14), (.68, .32, -.36), (.76, 0, -.46)]), ('l4', .5, [(.08, .40, -.04), (.26, 1.00, -.46), (.34, .36, -.96), (.36, 0, -1.18)])]; cond = lambda P, N: (P[:, 2] < -.18 * L) & (N[:, 1] < .5)
    def velos(A, lo):
        m = 4 if lo else 8; q = np.linspace(0, 1, m); J = {i: [V(*p) * L for p in P] for i, _, P in Q}
        for a, b in (('l1', 'l2'), ('l2', 'l3'), ('l3', 'l4')):
            p0 = [J[a][1] * (1 - k) + J[a][2] * k for k in np.linspace(-.0, .72, m)]; p1 = [J[b][1] * (1 - k) + J[b][2] * k for k in np.linspace(-.0, .72, m)]; G = [[u0 * (1 - k) + u1 * k - V(0, .16 * L * np.sin(np.pi * k) * (1 - .3 * i / m), 0) * 1. for k in np.linspace(0, 1, 4 if lo else 7)] for i, (u0, u1) in enumerate(zip(p0, p1))]; v, t, u, k = sheet(G); W = np.zeros((len(v), len(A.B)), np.float32); W[:, A.BI[a + 'b_l']] = 1 - k; W[:, A.BI[b + 'b_l']] = k; al = np.clip((.34 + .5 * (np.abs(((u * 7) % 1) - .5) > .40) + .5 * (np.abs(((k * 6) % 1) - .5) > .40)) * (1 - .55 * u), 0, 1); A.put(v, t, W, ('#0f0d14', '#4a3f66', np.clip(u * .8, 0, 1)), 4, al, mir=True, two=True)
    def hileras(A, lo): [A.put(*tube([tuple(A.w((x, .06, -.66))) + (.030 * L,), tuple(A.w((x * 2.2, .02, -.84))) + (.018 * L,), tuple(A.w((x * 3.2, .06, -1.02))) + (.002 * L,)], 4 if lo else 5, 4 if lo else 6)[:2], 'abd', '#1c1822', 0, 0, mir=x > 0) for x in (.0, .045)]
    ojos = [((.026, .085, .30), .024, '#7a3ae0'), ((.060, .075, .28), .016, '#7a3ae0'), ((.022, .125, .265), .013, '#7a3ae0'), ((.072, .11, .235), .012, '#7a3ae0')]; from f05_bichos import COLMILLO
    return bicho(n, L, [('root', (0, .0, .10), (.12, .10, .18), .03), ('abd', (0, .09, -.40), (.18, .19, .33), .02), ('x', (0, .02, -.10), (.032, .032, .06), .02)], piel('#0f0d13', ('#2c2440', 'n1*.5'), ('#6a5a92', 'g(X,0,.022)*s(.10,.16,Y)*s(-.10,-.2,Z)')), Q, y=.40, cabeza=(0, 0, .30), abd=(0, .0, -.10), ojo=ojos, look=dict(r=.14, op=.999), parts=[COLMILLO('#17141c', 1.15), velos, hileras, lambda A, lo: jirones(18, .55, .026, '#17131e', '#4f4470', cond, (0, -1., -.35), 6, .16)(A, lo)], legc='#100e14', legc2='#4a3f66', legr=.019, tris=1300, k=.8)
especie(F, 'arana_seda', arana_seda)
# ---------- 345 · Escorpión de dunas ----------
def lomos_duna(A, lo):
    w, L = A.w, A.L
    for z, x, y in ((.24, .15, .075), (.10, .185, .085), (-.04, .195, .090), (-.18, .180, .085), (-.31, .150, .075)): G = [[w((np.sin(q) * x, .0 + np.cos(q) * y + h, z + dz)) for q in np.linspace(-1.35, 1.35, 5 if lo else 11)] for dz, h in ((.055, .0), (.0, .030), (-.050, .052), (-.085, .030))]; v, t, u, s = sheet(G); nn = norms(v, t); t = t if nn[:, 1].sum() > 0 else t[:, ::-1]; A.put(v, t, [('root', sm(-.10, .05, v[:, 2] / L)), ('abd', 1 - sm(-.10, .05, v[:, 2] / L))], ('#7a5a34', '#d8b47a', np.clip(u * 1.1, 0, 1)), 1, 0, two=True)
    P = [w(q) for q in ((.0, .82, -.52), (.0, .90, -.40), (.0, .82, -.26))]; [A.put(*tube([tuple(P[0] + V(x, 0, 0) * L) + (.042 * L,), tuple(P[1] + V(x * 2.4, .0, 0) * L) + (.030 * L,), tuple(P[2] + V(x * 2.8, -.02, .02) * L) + (.002 * L,)], 5, 5 if lo else 8)[:2], 'q5', '#24120a', 1, 0, mir=True) for x in (.035,)]
escorpion('escorpion_dunas', 1.9, piel('#b48c58', ('#8a6638', 's(.4,.6,(Z*7+20)%1)*.5'), ('#d8b884', 'n1*.5')), '#b48c58', pinza([(.11, .0, .28), (.34, .06, .42), (.30, .02, .62), (.27, .0, .84)], (.050, .058, .052), (.42, .17, .075), (.46, .56), '#b48c58', '#6a4a26'), dict(r=.6, ss=1.6), legc='#8a6638', cr=(.082, .078, .074, .074, .072, .092), body=1.12, fam=F, parts=[lomos_duna], sting='#24120a')
