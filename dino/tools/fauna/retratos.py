"""Corta las fotos de retratos.cjs en una lámina por familia y escribe src/retratos.js.
uso: python retratos.py <ancho de celda> <orden.txt> <carpeta con r0..r3.png> [<orden2.txt> <carpeta2> …]   (la última lista gana si una especie se repite)"""
import json, subprocess, sys
from PIL import Image
CW = int(sys.argv[1]); CH = round(CW * 286 / 400); C = 8; order, cells = [], {}
for f, D in zip(sys.argv[2::2], sys.argv[3::2]):
    L = open(f).read().split(); n = (len(L) + 3) // 4
    for p in range(4):
        im = Image.open(f'{D}/r{p}.png').convert('RGBA')
        for i, k in enumerate(L[p * n:(p + 1) * n]): x, y = i % 10 * 400, i // 10 * 286; cells[k] = im.crop((x, y, x + 400, y + 286)); order += [] if k in order else [k]
fam = json.loads(subprocess.run(['node', '--input-type=module', '-e', """
import { enlarge } from './src/fauna.js'; const B = {}; for (const k of 'lobo jaguar oso jabali ciervo bufalo caballo cabra camello carpincho cocodrilo tortuga mamut tapir gacela yak varano'.split(' ')) B[k] = {}; enlarge(B); console.log(JSON.stringify(Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v.fam || (k === 'varano' ? 'rep' : 'mam')]))))"""], capture_output=True, text=True, check=True).stdout)
sheets = {}
for k in order: sheets.setdefault('dra' if k.startswith('dragon:') else fam[k], []).append(k)
total = 0
import os
for f, L in sheets.items():
    R = (len(L) + C - 1) // C; S = Image.new('RGBA', (C * CW, R * CH))
    for i, k in enumerate(L):
        # reducir con el alfa multiplicado, para que no queden cercos
        a = cells[k].convert('RGBa').resize((CW, CH), Image.LANCZOS).convert('RGBA'); S.paste(a, (i % C * CW, i // C * CH))
    p = f'textures/ret_{f}.webp'; S.save(p, quality=74, method=6, alpha_quality=80); total += os.path.getsize(p); print(f, len(L), S.size, os.path.getsize(p) // 1024, 'KB')
open('src/retratos.js', 'w').write("/* Generado por tools/fauna/retratos.py: qué especie hay en cada casilla de las láminas. */\nexport const COLS = %d, LAMINAS = {\n%s\n};\n" % (C, '\n'.join(f"  {f}: '{' '.join(k.replace('dragon:', '') for k in L)}'," for f, L in sheets.items())))
print('total', total // 1024, 'KB')
