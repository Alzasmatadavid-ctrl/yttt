/* Pruebas de las personas: todos los oficios, cuerpos extremos, prendas y peinados en las tres calidades.
   uso (desde dino/): node --import ./tests/_url.mjs tests/personas.mjs [parte de 0 a 3] */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { openBody } from '../src/cuerpo.js';
import { build } from '../src/persona.js';
import { BARE, HAIRS, BEARDS, SLOTS, SLIDERS, SUITS, cleanLook, defaultLook, randomLook } from '../src/aspecto.js';
import { TRADES, attire } from '../src/oficios.js';
import { seeded } from '../src/math.js';
let bad = 0, n = 0; const ok = (c, t) => { if (!c && bad++ < 30) console.log('  MAL', t); }, only = process.argv[2] === undefined ? -1 : +process.argv[2];
const raw = fs.readFileSync(new URL('../models/body.bin', import.meta.url)), bin = raw[0] === 0x1f ? zlib.gunzipSync(raw) : raw; openBody(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const top = [7500, 24000, 95000], sum = [[], [], []], ms = [[], [], []];
function check(L, q, name, cloth = false) {
  n++; let r; const t0 = performance.now(); try { r = build(cleanLook(L), q, cloth); } catch (e) { ok(false, `${name} q${q}: ${e.message.slice(0, 90)}`); return null; } ms[q].push(performance.now() - t0); try { structuredClone(r); } catch (e) { ok(false, `${name} q${q}: no puede viajar desde el segundo hilo (${e.message.slice(0, 60)})`); } let tri = 0;
  for (const k of ['face', 'body', 'eyes', 'brow', 'hair', 'fur', 'wear', 'suit', 'shoes']) { const g = r[k]; if (!g || !g.idx?.length) continue; const v = g.pos.length / 3; tri += g.idx.length / 3;
    let f = true; for (let i = 0; i < g.pos.length; i++) if (!Number.isFinite(g.pos[i]) || Math.abs(g.pos[i]) > 3) { f = false; break; } ok(f, `${name} q${q}: ${k} con puntos rotos`); let e = true; for (let i = 0; i < g.idx.length; i++) if (g.idx[i] >= v) { e = false; break; } ok(e, `${name} q${q}: ${k} con triángulos fuera`);
    if (g.sw) { let w = true, b = true; for (let i = 0; i < v; i++) { const s = g.sw[i * 4] + g.sw[i * 4 + 1] + g.sw[i * 4 + 2] + g.sw[i * 4 + 3]; if (!(Math.abs(s - 1) < 0.03)) w = false; for (let c = 0; c < 4; c++) if (g.si[i * 4 + c] > 25) b = false; } ok(w, `${name} q${q}: ${k} con pesos que no suman 1`); ok(b, `${name} q${q}: ${k} con huesos que no existen`); } }
  ok(tri <= top[q], `${name} q${q}: ${Math.round(tri)} triángulos, el máximo es ${top[q]}`); sum[q].push(tri); ok(r.J.every(Number.isFinite), `${name}: articulaciones rotas`); return r;
}
if (only < 0 || only === 0) for (const k in TRADES) for (const sex of [0, 1]) for (const q of [0, 1]) for (const cold of [false, true]) { const r = seeded(q * 7 + sex + 3, k.length * 31); check(attire(randomLook(r, sex), k, r, { cold, color: '#7a2f2a' }), q, `${k} ${sex ? 'hombre' : 'mujer'}${cold ? ' con frío' : ''}`); }
if (only < 0 || only === 1) { for (const s in SLOTS) for (const [v, name] of SLOTS[s][1]) for (const sex of [0, 1]) check({ ...defaultLook(sex), wear: { ...BARE, torso: 'cloth', legs: 'cloth', [s]: v } }, s === 'over' || s === 'torso' ? 2 : 1, `${s} ${name}`, s === 'back'); for (const k in SUITS) check({ ...defaultLook(1), wear: { ...BARE, suit: k, shoes: true } }, 1, `época ${k}`); }
if (only < 0 || only === 2) for (const [h, name] of HAIRS) for (const sex of [0, 1]) for (const [b] of sex ? BEARDS : [['none']]) check({ ...defaultLook(sex), hair: h, beard: b }, b === 'none' ? 2 : 1, `pelo ${name}, barba ${b}`);
if (only < 0 || only === 3) { for (const v of [0, 1]) for (const sex of [0, 0.5, 1]) for (const k of ['height', 'muscle', 'weight', 'age']) check({ ...defaultLook(sex), [k]: v }, 1, `${k} al ${v * 100} %`); for (const g of Object.values(SLIDERS)) for (const [k, name] of g) for (const v of [-1, 1]) { const L = defaultLook(v > 0 ? 1 : 0); L.s[k] = v; check(L, 0, `${name} ${v}`); }
  for (let i = 0; i < 40; i++) check(randomLook(seeded(i, 5)), i % 3, `azar ${i}`, i % 2 === 0); for (const q of [null, 'x', 7, [], { sex: 9, race: ['a', 2], s: { jaw: 99 }, wear: 7 }, { hair: '__proto__', wear: { torso: 'constructor', suit: 'toString' } }, { sex: 1, hair: 'short02', wear: { torso: 'leather', back: 'cape' } }, { sex: 0, hair: 'long01', wear: { torso: 'leaves', legs: 'leaves', back: 'quiver' } }]) { const L = cleanLook(q); for (const s in SLOTS) ok(SLOTS[s][1].some(([k]) => k === L.wear[s]), `prenda no válida ${s}: ${L.wear[s]}`); ok(HAIRS.some(([k]) => k === L.hair), `pelo no válido ${L.hair}`); check(L, 1, 'aspecto de fuera'); } }
const mid = (l) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0), max = (l) => (l.length ? Math.round(Math.max(...l)) : 0); console.log(`personas${only < 0 ? '' : ' ' + only}: ${n - bad > 0 ? n : 0} comprobadas, ${bad} fallos · triángulos medios/máximos ${sum.map((l) => mid(l) + '/' + max(l)).join(' · ')} · ms ${ms.map(mid).join(' / ')}`); process.exit(bad ? 1 : 0);
