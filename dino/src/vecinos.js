import { CULTURE, FIJOS, naming, sheet, weave } from './alma.js';
import { cleanLook, randomLook } from './aspecto.js';
import { hashOf } from './corona.js';
import { TIPOS } from './gente.js';
import { TRADES, attire } from './oficios.js';
import { BIOMES, PLACES } from './places.js';
import { REALMS } from './realms.js';
import { biomeAt } from './terrain.js';

/* Quién vive en cada población y qué hay en ella. Solo datos y sorteos repetibles, sin pantalla:
   lo usan igual el juego, el taller de personajes y las pruebas. */
const TONE = { faro: ['#eec1a2', '#dba382', '#dba382', '#c98d66', '#a96d48'], arbol: ['#c98d66', '#a96d48', '#83502f', '#5d3621', '#dba382'], siroco: ['#c98d66', '#a96d48', '#a96d48', '#83502f', '#5d3621'], colmillo: ['#eec1a2', '#eec1a2', '#dba382', '#c98d66'], ceniza: ['#dba382', '#c98d66', '#a96d48', '#83502f'], concha: ['#dba382', '#c98d66', '#c98d66', '#a96d48', '#5d3621'] };
export const regionOf = (p) => (p.kind === 'faro' ? 'faro' : BIOMES[biomeAt(p.x, p.z)]?.id || 'laderas');
/** Nombre, oficio y aspecto de alguien. Siempre sale igual para el mismo número. `key` es su puesto en la población. */
export function persona(p, role, r, id, key, sx) {
  const T = TRADES[role] || TRADES.aldeano, F = FIJOS[key], s0 = r() < 0.5 ? 0 : 1, sex = F ? F.sex : sx ?? s0; let L = attire(randomLook(r, sex), role, r, { cold: regionOf(p) === 'nieve', color: REALMS[p.realm]?.hex }); const S0 = TONE[p.realm] || TONE.faro; L.skin = S0[(r() * S0.length) | 0];
  if (!['#9aa0a6', '#c9c9c4', '#f1f1ee'].includes(L.hairc)) L.hairc = ['#17110e', '#3a2417', '#3a2417', '#6b4426', '#6b4426', '#a8733c', '#8c4a26'][(r() * 7) | 0]; const [name, casa] = naming(p.realm, sex, r, F);
  if (F?.look) { const { head, back, ...o } = F.look; Object.assign(L, o); if (head) L.wear.head = head; if (back) L.wear.back = back; L = cleanLook(L); } return { id, key, role, sex, name, casa, title: T.n ? `${name}, ${T.n.toLowerCase()}` : name, look: L, tool: T.tool };
}
const MOTES = [['el Rubio', 'la Rubia'], ['el Largo', 'la Larga'], ['el Zurdo', 'la Zurda'], ['el de Abajo', 'la de Abajo'], ['el Moreno', 'la Morena'], ['el Callado', 'la Callada'], ['el del Pozo', 'la del Pozo'], ['Buenasmanos', 'Buenasmanos'], ['el Joven', 'la Joven'], ['Tresdedos', 'Tresdedos'], ['el Risas', 'la Risas'], ['el del Puente', 'la del Puente'], ['Madrugada', 'Madrugada'], ['el Pecas', 'la Pecas']];
/** Nadie se llama igual que otra persona de su población: primero se cambia de nombre y, si no quedan, se le conoce por un mote. */
export function bautiza(p, L) {
  const C = CULTURE[p.realm] || CULTURE.faro, used = new Set(L.filter((n) => FIJOS[n.key]).map((n) => n.name)); for (const n of L) { if (FIJOS[n.key]) continue; if (used.has(n.name)) { const A = n.sex ? C.ellos : C.ellas, k = hashOf(n.id) % A.length; for (let i = 0; i < A.length; i++) { const q = A[(k + i) % A.length]; if (!used.has(q)) { n.title = n.title.replace(n.name, q); n.name = q; break; } } if (used.has(n.name)) for (let i = 0, h = hashOf(n.id + 'mote'); i < MOTES.length; i++) { const q = `${n.name} ${MOTES[(h + i) % MOTES.length][n.sex ? 0 : 1]}`; if (!used.has(q)) { n.title = n.title.replace(n.name, q); n.name = q; break; } } } used.add(n.name); } return L;
}
/** Fichas y parentescos de una población. L: [{id, key, lot, ...persona}]. `edit(id)` son los cambios del taller. */
export function society(p, L, edit = () => null) {
  const R = L.map((n) => ({ id: n.id, key: n.key, lot: n.lot, S: sheet({ id: n.id, key: n.key, role: n.role, sex: n.sex, name: n.name, casa: n.casa, realm: p.realm, place: p.name || 'casa', age: n.look.age }, edit(n.id)) })), ties = weave(R); retoca(R, ties, edit); return { S: new Map(R.map((q) => [q.id, q.S])), ties };
}

/** Lazos puestos o quitados en el taller. Valen para los dos lados: quien tiene una amiga es amigo suyo. */
function retoca(R, ties, edit) {
  const by = new Map(R.map((q) => [q.id, q])); for (const q of R) for (const z of edit(q.id)?.lazos || []) {
    const o = by.get(z.id); if (!o || o === q) continue; for (const [a, b] of [[q, o], [o, q]]) { const L = ties.get(a.id).filter((t) => t.id !== b.id); if (z.k && TIPOS[z.k]) L.push({ id: b.id, k: z.k, v: TIPOS[z.k][2], d: z.k === 'deuda' && a !== q ? 'quien me fio dinero' : TIPOS[z.k][b.S.sex ? 0 : 1] }); ties.set(a.id, L); }
  }
}

/* ---------- Sitios del pueblo ---------- */
const LOTS = { posada: ['posada', 'la posada', 'en'], herreria: ['herreria', 'la herrería', 'en'], fraguaMayor: ['herreria', 'la Gran Fragua', 'en'], taller: ['taller', 'el taller', 'en'], santuario: ['santuario', 'el santuario', 'en'], concejo: ['concejo', 'la casa del concejo', 'en'], castillo: ['castillo', 'el castillo', 'en'], alcazar: ['castillo', 'el alcázar', 'en'], salon: ['castillo', 'el salón de los clanes', 'en'], establo: ['establo', 'el establo', 'en'], molino: ['molino', 'el molino', 'en'], granero: ['granero', 'el granero', 'en'], casona: ['posada', 'la casona', 'en'], mansion: ['mansion', 'la mansión', 'junto a'] };
const seats = new Map();
/** Lo que se puede señalar con el dedo: [{k, n, prep, x, z}]. */
export function sites(p) {
  if (seats.has(p.id)) return seats.get(p.id); const o = p.plan, L = []; if (!o) return L; const add = (k, n, prep, x, z) => L.push({ k, n, prep, x, z }), q = o.square; if (q) add('plaza', 'la plaza', 'por', q.x, q.z); for (const l of o.lots) if (LOTS[l.fn]) add(LOTS[l.fn][0], LOTS[l.fn][1], LOTS[l.fn][2], l.front[0], l.front[1]);
  const S = o.props.filter((s) => s.fn === 'puesto'); if (S.length) add('mercado', S.length > 1 ? 'el mercado' : 'el puesto', 'en', S.reduce((a, s) => a + s.x, 0) / S.length, S.reduce((a, s) => a + s.z, 0) / S.length); for (const s of o.props) if (s.fn === 'pozo' || s.fn === 'fuente') add('pozo', s.fn === 'pozo' ? 'el pozo' : 'la fuente', 'junto a', s.x, s.z); for (const w of o.walls) if (w.fn === 'puerta' || w.fn === 'dintel') add('puerta', 'la puerta', 'en', w.x, w.z); for (const f of o.fields) add('campo', 'los campos', 'en', f.x, f.z); seats.set(p.id, L); return L;
}
/** El más cercano de un tipo. La posada y la casona se turnan: si no hay posada, se come en la casona. */
export function nearest(p, k, at) { let b = null, m = 1e9; for (const s of sites(p)) if (s.k === k) { const d = Math.hypot(s.x - at.x, s.z - at.z) + (s.n === 'la casona' ? 500 : 0); if (d < m) { m = d; b = s; } } return b && { ...b, d: Math.hypot(b.x - at.x, b.z - at.z) }; }
/** «en la herrería», «por la plaza»… según dónde esté alguien. */
export function spotOf(p, x, z) { let b = null, m = 1e9; for (const s of sites(p)) { const d = Math.hypot(s.x - x, s.z - z) * (s.k === 'plaza' ? 0.55 : s.k === 'mansion' ? 1.5 : 1); if (d < m) { m = d; b = s; } } return b && m < 26 ? `${b.prep} ${b.n}` : 'por las calles'; }
export const TIP = { aldea: 'Allí hay fuego y gente.', cueva: 'Con antorcha, y mejor en compañía.', guarida: 'Es casa de dragón. Con respeto.', faro: 'La luz se ve desde lejos.', reino: 'Un árbol más alto que una torre.', mirador: 'Buena vista y poca sombra.' };
export const MAPA = PLACES.filter((p) => p.name).map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, realm: p.realm, kind: p.kind, tip: p.tier === 'ciudad' ? 'Una ciudad de verdad, con mercado y murallas.' : TIP[p.kind] || '' }));
