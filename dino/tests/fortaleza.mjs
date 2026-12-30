/* Prueba de Faro Mayor: geometría sana, ejes cerrados y peso. uso (desde dino/): node --import ./tests/_url.mjs tests/fortaleza.mjs */
import { Geo, newPhys } from '../src/arch.js';
import * as F from '../src/fortaleza.js';
import * as C from '../src/casas.js';
import * as O from '../src/obras.js';
import { seeded } from '../src/math.js';
let bad = 0, far = 0, near = 0; const FN = { ...C, ...O, ...F };
for (const [k, items] of F.fortaleza({ x: 150, y: 109, z: 775 })) for (const it of items) for (const lod of [1, 0]) {
  const f = FN[it.fn]; if (!f || (it.fn.length < 9 && !it.fn.startsWith('fm_') && !['herreria', 'establo'].includes(it.fn))) continue; const ph = newPhys(), g = new Geo(4096, ph), t = performance.now(); g.base = it.y - 0.1; g.dim = 0.62; g.at(it.x, it.y, it.z, it.ry); const q = f(g, { ...it.o, r: seeded(it.seed || 3, 7), id: it.id }, lod); g.end(); const ms = performance.now() - t;
  let nan = 0; for (let i = 0; i < g.n * 3; i++) if (!Number.isFinite(g.P[i])) nan++; for (const s of [...ph.solids, ...ph.floors]) for (const v of ['x', 'z', 'y', 'b', 't', 'w', 'd', 'r', 'r0', 'r1']) if (s[v] !== undefined && !Number.isFinite(s[v])) nan++;
  if (nan || g.st.length || !q) { bad++; console.log('  MAL', it.fn, lod, 'nan', nan, 'ejes', g.st.length); } if (lod) far += g.m / 3; else near += g.m / 3; console.log(`${it.fn.padEnd(12)} ${lod ? 'lejos' : 'cerca'} ${String((g.m / 3) | 0).padStart(6)} triángulos, ${ph.solids.length} muros, ${ph.floors.length} suelos, ${ph.lights.length} luces, ${ms.toFixed(1)} ms`);
}
console.log(`total lejos ${far | 0}, cerca ${near | 0}`); console.log(bad ? `${bad} fallos` : 'todo bien'); process.exit(bad ? 1 : 0);
