/* Pruebas de las ciudades. uso (desde dino/): node --import ./tests/_url.mjs tests/villas.mjs */
import * as T from '../src/terrain.js';
import { PLACES } from '../src/places.js';
import { Geo, newPhys } from '../src/arch.js';
import * as C from '../src/casas.js';
import * as O from '../src/obras.js';
import { interior, ventanas } from '../src/interior.js';
import { seeded } from '../src/math.js';
import { route } from '../src/villa.js';
let bad = 0, innT = 0; const inn = {}, none = {}; const ok = (c, t) => { if (!c) { bad++; console.log('  MAL', t); } };
await T.buildTerrain(); const F = { ...C, ...O };
for (const p of PLACES) if (p.tier) {
  const o = p.plan, t0 = performance.now(); let far = 0, near = 0, nan = new Set(), stack = 0, slow = [0, ''], doors = 0;
  /* ninguna casa pisa a otra ni a una calle */
  const B = (l, m = 0) => ({ x: l.cx, z: l.cz, w: l.w / 2 - m, d: l.d / 2 - m, c: Math.cos(l.ry), s: Math.sin(l.ry) }), cor = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + u * b.w * b.c + v * b.d * b.s, b.z - u * b.w * b.s + v * b.d * b.c]), inside = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.w && Math.abs(dx * b.s + dz * b.c) < b.d; };
  let over = 0; for (let i = 0; i < o.lots.length; i++) for (let j = 0; j < o.lots.length; j++) if (i !== j) { const a = B(o.lots[i], 0.15), b = B(o.lots[j], 0.15); if (Math.hypot(a.x - b.x, a.z - b.z) < 60 && cor(a).some(([x, z]) => inside(b, x, z))) over++; } ok(!over, `${p.id}: ${over} solapes`);
  /* se puede llegar andando a cada puerta */
  const start = o.near(p.x, p.z); let lost = 0; for (const l of o.lots) { const r = route(o, start, l.node); for (let i = 1; i < r.length; i++) if (!o.links[r[i - 1]].includes(r[i])) { lost++; break; } } ok(lost <= o.lots.length * 0.25, `${p.id}: ${lost} de ${o.lots.length} casas sin calle hasta la plaza`);
  /* geometría sana, de cerca y de lejos */
  for (const l of [...o.lots, ...o.walls, ...o.props]) { const f = F[l.fn]; if (!f || ['farol', 'barril', 'caja', 'banco', 'lena', 'heno', 'carro', 'fuente', 'puesto', 'muelle', 'barco', 'bote', 'lienzo', 'torre', 'puerta', 'empalizada', 'atalaya', 'calle', 'pozo'].includes(l.fn)) { if (!f) ok(false, p.id + ': no existe ' + l.fn); continue; } for (const lod of [1, 0]) { const ph = newPhys(), g = new Geo(2048, ph), q = performance.now(); g.at(l.x, l.y, l.z, l.ry); const info = f(g, { ...l.o, c1: [1, 0, 0], c2: [1, 1, 0], sym: 'faro', r: seeded(l.seed || 1, 7), id: 'x' }, lod); g.end(); if (!lod && l.kind) { const h = new Geo(2048, newPhys()), hut = ['ronda', 'maloca', 'palafito'].includes(l.fn); if (hut) h.at(l.x, l.y, l.z, l.ry); interior(h, l.fn, { ...info, c1: [1, 0, 0], c2: [1, 1, 0], sym: 'faro' }, seeded(l.seed, 23), []); if (hut) h.end(); if (h.st.length) stack++; for (let i = 0; i < h.n * 3; i++) if (!Number.isFinite(h.P[i])) { nan.add('dentro de ' + l.fn); break; } if (h.m) { inn[l.fn] = (inn[l.fn] || 0) + 1; innT = Math.max(innT, h.m / 3); } else none[l.fn] = 1; } const ms = performance.now() - q; if (ms > slow[0]) slow = [ms, l.fn + lod]; if (g.st.length) stack++; for (let i = 0; i < g.n * 3; i++) if (!Number.isFinite(g.P[i])) { nan.add(l.fn + lod); break; } if (lod) far += g.m / 3; else { near += g.m / 3; doors += ph.spots.filter((s) => s.t === 'door').length; } } }
  ok(!nan.size, `${p.id}: vértices rotos en ${[...nan]}`); ok(!stack, `${p.id}: ${stack} piezas dejan el sistema de ejes abierto`);
  console.log(`${p.id.padEnd(11)} ${String(o.lots.length).padStart(3)} edificios, ${doors} puertas, triángulos lejos ${far | 0}, cerca ${near | 0}, más lenta ${slow[1]} ${slow[0].toFixed(1)} ms, total ${(performance.now() - t0) | 0} ms`);
}
console.log('interiores', JSON.stringify(inn), 'máx', innT | 0, 'triángulos; sin interior:', Object.keys(none).join(' ')); console.log(bad ? `${bad} fallos` : 'todo bien'); process.exit(bad ? 1 : 0);
