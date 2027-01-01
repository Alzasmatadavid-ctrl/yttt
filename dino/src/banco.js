/* Un juego de mentira, sin pantalla, para hablar con los vecinos de verdad sin tocar la partida.
   Lo usan el taller de personajes y las pruebas: las mismas reglas que el juego, con la mochila y el reloj aparte. */
import * as K from './corona.js';
import { census } from './crowd.js';
import { seeded } from './math.js';
import * as M from './memoria.js';
import { createMentes } from './mentes.js';
import { bautiza, persona, spotOf } from './vecinos.js';
const cache = new Map();
export function pueblo(pid) { if (cache.has(pid)) return cache.get(pid); const p = K.townOf(pid); if (!p) return null; const q = census({ p }), L = q.L.map((c) => { const n = { ...persona(p, c.role, seeded(c.i * 97 + 3, (p.x * 3 + p.z * 7) | 0), `${p.id}:${c.i}`, c.fk), lot: c.lot, c, site: { p }, near: 3 }; n.pos = c.pos; return n; }); bautiza(p, L); const o = { p, L, q }; cache.set(pid, o); return o; }
export const por = (key) => pueblo(key.split(':')[0]).L.find((n) => n.key === key);
/** Partida de mentira. o: valores de partida. `gente(pid)` cambia de dónde salen los vecinos. */
export function juego(o = {}, gente = (pid) => pueblo(pid)?.L) {
  const s = { mem: M.blank(), t: 100.45, w: 'clear', coins: 60, bag: { bread: 6, herb: 4, wood: 40, ore: 3 }, name: 'Dani', sex: 1, fame: {}, crew: [], hires: [], boosts: {}, done: {}, marks: [], opens: [], fled: [], notices: [], ill: { any: false }, dragon: 999, armed: false, event: undefined, near: new Set(), ...o };
  const J = { mem: () => s.mem, now: () => s.t, day: () => Math.floor(s.t), hour: () => (s.hour ?? (s.t % 1) * 24), sky: () => ({ w: s.w, rain: s.w === 'rain' || s.w === 'storm' ? 1 : 0 }), me: () => ({ name: s.name, sex: s.sex, pos: s.pos || { x: 262, z: 420 }, armed: s.armed, hurt: s.ill.any, dragon: s.dragon }), people: gente, edit: (id) => s.mem?.npc[id]?.edit, spot: (n) => spotOf(n.site.p, n.pos.x, n.pos.z), fame: (r) => s.fame[r] || 0, addFame: (r, n) => { s.fame[r] = Math.max(0, Math.min(100, (s.fame[r] || 0) + n)); }, coins: () => s.coins, spend: (n) => { s.coins -= n; }, bag: () => s.bag, gain: (g) => { for (const k in g) s.bag[k] = (s.bag[k] || 0) + g[k]; s.got = (s.got || 0) + Object.entries(g).reduce((a, [k, v]) => a + (K.VALUE[k] || 0) * v, 0); }, take: (g) => { for (const k in g) s.bag[k] = (s.bag[k] || 0) - g[k]; }, mark: (m) => s.marks.push(m), open: (k) => s.opens.push(k), job: () => s.job || null, crew: () => s.crew, join: (n, until) => s.crew.push({ id: n.id, until }), leave: (n) => { s.crew = s.crew.filter((c) => c.id !== n.id); }, hires: () => s.hires, boost: (k, u) => { s.boosts[k] = u; }, heal: () => { s.ill = { any: false }; }, ill: () => s.ill, unseen: () => 5, guide: () => {}, lore: () => 'Por las laderas vive uno que no baja la mirada.', flee: (n) => s.fled.push(n.id), witness: () => [...s.near], others: () => s.others || [], done: (k) => !!s.done[k] || s.calm !== false, free: () => !!s.free, notice: (t) => s.notices.push(t) };
  return { s, J, X: createMentes(J) };
}
