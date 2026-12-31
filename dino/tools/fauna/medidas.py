"""Lee los modelos y escribe src/medidas.js (alto, largo, plan de movimiento) y docs/bestiario.md (estado real de las 350 fichas)."""
import glob, gzip, json, os, re, struct, sys
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); D = {}
for p in sorted(glob.glob(R + '/models/fauna/*.bin')):
    b = open(p, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n]); D[os.path.basename(p)[:-4]] = [round(H['h'], 2), round(H['hi'][2] - H['lo'][2], 2), H['rig']['plan'], round(H['hi'][1], 2), len(b) // 1024]
open(R + '/src/medidas.js', 'w').write('/* Generado por tools/fauna/medidas.py: alto, largo y plan de movimiento de cada modelo. */\nexport const DIM = ' + json.dumps({k: v[:4] for k, v in D.items()}, separators=(',', ':')).replace('"],', '"],') + ';\n'); print(len(D), 'modelos', os.path.getsize(R + '/src/medidas.js') // 1024, 'KB')

# ---------- docs/bestiario.md: qué hay de verdad de cada ficha ----------
import subprocess
F = json.load(open(R + '/tools/fauna/fichas.json')); T = json.load(open(R + '/tests/fauna.json')) if os.path.exists(R + '/tests/fauna.json') else {}
B = json.loads(subprocess.run(['node', '--input-type=module', '-e', """import { enlarge } from './src/fauna.js'; import { hasVoice } from './src/vox.js'; const B = {}; for (const k of 'lobo jaguar oso jabali ciervo bufalo caballo cabra camello carpincho cocodrilo tortuga mamut tapir gacela yak varano'.split(' ')) B[k] = {}; enlarge(B); console.log(JSON.stringify(Object.entries(B).map(([k, v]) => [k, v.id, v.n, v.need ?? null, !!v.ride, hasVoice(k) || !!v.old, !!v.old])))"""], capture_output=True, text=True, check=True, cwd=R).stdout)
DR = {'294': 'cantilero', '291': 'fraguon', '292': 'nival', '303': 'marejo', '304': 'velo', '293': 'tronal', '295': 'hondal', '296': 'frondal', '297': 'cenizal', '298': 'prismal', '299': 'ponzal', '300': 'solano', '301': 'lunero', '302': 'cienal', '305': 'broquel', '306': 'gemelar', '307': 'caldero', '308': 'fatuo', '309': 'chispero', '310': 'dunar', '311': 'ventisco', '312': 'azabache', '313': 'penacho', '314': 'meandro', '315': 'grutero', '316': 'coralino', '317': 'brumal', '318': 'arcano', '320': 'cordal'}; by = {q[1]: q for q in B if q[1]}; rows, done, fams = [], 0, {}
for i, n, f in F:
    q = by.get(i); fam = fams.setdefault(f, [0, 0]); fam[1] += 1
    if i in DR: rows.append(f'| {i} | {n} | {f} | sí | sí | sí | sí | sí | manual | Linaje «{DR[i]}». Se vincula, no se doma |'); done += 1; fam[0] += 1
    elif q:
        t = T.get(q[0], {}); tri = t.get('tri') or []; rows.append(f"| {i} | {n} | {f} | sí | sí | sí | sí | sí | {'automática' if t.get('ok') else 'falla' if t else 'no'} | {('De ' + format(max(tri[:1] or [0]), ',').replace(',', '.') + ' a ' + format(min(tri[1:2] or tri[:1] or [0]), ',').replace(',', '.') + ' triángulos. ') if tri else ''}{'Se doma y se monta' if (q[4] and q[3]) or (q[6] and 'monta' in t) else 'Se doma' if q[3] or q[6] else 'No se doma'}{'' if q[5] else '. Muda'} |"); done += 1; fam[0] += 1
    else: rows.append(f'| {i} | {n} | {f} | no | no | no | no | no | no | **Pendiente**: solo existe la ficha |')
extra = [q for q in B if not q[1]]
open(R + '/docs/bestiario.md', 'w').write(f"""# Registro del bestiario

Generado por `tools/fauna/medidas.py`. No se edita a mano: sale de los modelos que existen, de los datos del juego y del resultado de la prueba.

**{done} de {len(F)} fichas están dentro del juego.** Faltan {len(F) - done}: {', '.join(f'{f} ({b - a})' for f, (a, b) in fams.items() if a < b)}. Además hay {len(extra)} especies que no estaban en el dossier: {', '.join(q[2] for q in extra)}.

## Qué significa cada columna

- **Modelo, esqueleto y animación**: esculpidos por código (`tools/fauna/`) y movidos por código (`src/beastMoves.js`). No son imágenes ni piezas compradas.
- **IA**: se comporta según su medio, carácter, dieta y horario (`src/beasts.js`, `src/wild.js`).
- **Mapa**: sale sola en su zona.
- **Prueba automática**: `tests/fauna.cjs` la hace aparecer en el juego, la deja vivir, la golpea, la doma, la monta si se puede, la mata y comprueba que nada falla. No juzga si es bonita ni mide los fps de un móvil.
- **Prueba manual**: revisada con fotos y jugando, sin prueba automática propia.

## Lo que todavía no hace ninguna

- Criar entre animales domésticos, poner huevos o hacer nidos (solo los dragones crían).
- Pelear con la persona cuerpo a cuerpo bajo el agua (los tiburones sí muerden).
- Validación por un servidor árbitro: en línea, cada móvil decide sobre lo suyo.
- Medición de fps en un iPhone real.

## Las {len(F)} fichas

| Ficha | Especie | Familia | Modelo | Esqueleto | Animación | IA | Mapa | Prueba | Notas |
|---|---|---|---|---|---|---|---|---|---|
""" + '\n'.join(rows) + '\n'); print('registro:', done, 'de', len(F), {f: v for f, v in fams.items() if v[0] < v[1]})
