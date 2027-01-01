import { TRAITS } from './alma.js';
import { TOWNS } from './corona.js';
import { clamp } from './math.js';
import { TRADES } from './oficios.js';

/* Lo que se cambia en el taller: vecinos nuevos, fichas retocadas, horarios y lazos. Se guarda en la partida y,
   en un mundo compartido, llega también a la otra persona: si dos retocan a alguien, vale el cambio más reciente.
   Todo lo que entra de fuera pasa por aquí: textos cortos, números dentro de sus límites y oficios que existen. */
export const MAX_GENTE = 24, TIPOS = { amistad: ['mi amigo', 'mi amiga', 0.6], familia: ['mi primo', 'mi prima', 0.8], rivalidad: ['quien me lleva la contraria', 'quien me lleva la contraria', -0.35], trabajo: ['mi compañero', 'mi compañera', 0.3], lealtad: ['quien me cubre la espalda', 'quien me cubre la espalda', 0.6], deuda: ['quien me debe dinero', 'quien me debe dinero', 0.05] };
export const LIBRE = { '': 'Lo que surja', plaza: 'La plaza', mercado: 'El mercado', pozo: 'El pozo', santuario: 'El santuario', posada: 'La posada' };
/** Oficios que puede tener un vecino nuevo. */
export const OFICIOS = ['aldeano', 'campesino', 'mercader', 'herrero', 'carpintero', 'guardia', 'cazador', 'pescador', 'minero', 'sanador', 'monje', 'erudito', 'bardo', 'noble', 'jinete', 'guia', 'viajero', 'anciano'];
const ID = /^[\wáéíóúñ-]{1,24}:\d{1,6}$/, txt = (v, n = 160) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}[\]|]/g, '').trim().slice(0, n) : ''), num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : undefined), TEXTOS = ['meta', 'motivo', 'secreto', 'pasado', 'evita'];
/** Deja una ficha retocada en su forma válida, o null si no cambia nada. */
export function cleanEdit(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null; const o = {}, t = {};
  for (const k in TRAITS) { const v = num(e.t?.[k], 0, 1); if (v !== undefined) t[k] = Math.round(v * 100) / 100; } if (Object.keys(t).length) o.t = t;
  for (const k of TEXTOS) { const v = txt(e[k]); if (v) o[k] = v; } if (typeof e.usted === 'boolean') o.usted = e.usted; if (num(e.largo, 1, 3) !== undefined) o.largo = Math.round(clamp(e.largo, 1, 3)); if (['rounded', 'buttery', 'airy', 'glassy'].includes(e.timbre)) o.timbre = e.timbre;
  const h = num(e.h, -3, 3); if (h) o.h = Math.round(h * 2) / 2; if (e.libre && Object.hasOwn(LIBRE, e.libre)) o.libre = e.libre;
  const L = (Array.isArray(e.lazos) ? e.lazos : []).filter((q) => q && ID.test(q.id) && (q.k === null || Object.hasOwn(TIPOS, q.k))).slice(0, 8).map((q) => ({ id: q.id, k: q.k })); if (L.length) o.lazos = L;
  return Object.keys(o).length ? { ...o, at: num(e.at, 0, 1e14) || 0 } : null;
}
/** k: número propio. p: población. r: oficio. s: semilla de la que sale todo lo demás. x: 1 hombre, 0 mujer. */
export const cleanGente = (L) => { const seen = new Set(); return (Array.isArray(L) ? L : []).filter((q) => q && Number.isInteger(q.k) && q.k >= 0 && q.k < 1e4 && !seen.has(q.k) && seen.add(q.k) && TOWNS.some((t) => t.id === q.p) && OFICIOS.includes(q.r) && TRADES[q.r]).slice(0, MAX_GENTE).map((q) => ({ k: q.k, p: q.p, r: q.r, s: Math.abs(q.s | 0) % 1e9, x: q.x ? 1 : 0 })); };

export function createGente(ctx) {
  const G = { ver: 0 }, others = new Map(), S = () => ctx.save, mem = () => S()?.mem?.npc || {};
  /** Vecinos añadidos a una población, tuyos y de quien juega contigo. */
  G.extras = (pid) => { const seen = new Set(), L = []; for (const A of [S()?.gente || [], ...[...others.values()].map((o) => o.g)]) for (const q of A) if (q.p === pid && !seen.has(q.k)) { seen.add(q.k); L.push(q); } return L.sort((a, b) => a.k - b.k); };
  G.own = (pid, k) => (S()?.gente || []).some((q) => q.p === pid && q.k === k);
  /** Cambios que valen para alguien: los más recientes, sean de quien sean. */
  G.edit = (id) => { let b = mem()[id]?.edit || null; for (const o of others.values()) { const e = o.e[id]; if (e && (!b || (e.at || 0) > (b.at || 0))) b = e; } return b; };
  const changed = () => { G.ver++; ctx.trato?.X.forget(); ctx.crowd?.again(); ctx.net?.stir?.(); };
  G.set = (id, e) => { const n = S().mem.npc, c = cleanEdit({ ...e, at: Date.now() }); (n[id] ||= { n: 0, a: 0, b: 0, c: 0, said: [], notes: [], nom: undefined, day: 0, use: {} }).edit = c || { at: Date.now() }; changed(); };
  /** Vuelve a la ficha de nacimiento. Se apunta la hora, para que gane también a lo que haya cambiado la otra persona. */
  G.reset = (id) => { if (mem()[id] || G.edit(id)) G.set(id, {}); };
  G.add = (p, r, s, x, k = (Math.random() * 1e4) | 0) => { const L = (S().gente ||= []); if (L.length >= MAX_GENTE) return null; const busy = new Set([...L, ...G.extras(p)].map((q) => q.k)); while (busy.has(k)) k = (k + 1) % 1e4; const q = cleanGente([{ k, p, r, s, x }])[0]; if (!q) return null; L.push(q); changed(); return `${p}:${2000 + k}`; };
  G.del = (pid, k) => { S().gente = (S().gente || []).filter((q) => !(q.p === pid && q.k === k)); delete mem()[`${pid}:${2000 + k}`]; changed(); };
  /* ---------- Mundo compartido ---------- */
  G.mine = () => { const e = {}; let n = 0; for (const [id, q] of Object.entries(mem())) if (q.edit && n < 60) { e[id] = q.edit; n++; } return { g: S()?.gente || [], e }; };
  G.guest = (uid, w) => { const e = {}; if (w?.e && typeof w.e === 'object') for (const [id, q] of Object.entries(w.e).slice(0, 60)) if (ID.test(id)) e[id] = cleanEdit(q) || { at: num(q?.at, 0, 1e14) || 0 }; const o = { g: cleanGente(w?.g), e }, j = JSON.stringify(o); if (others.get(uid)?.j === j || (!o.g.length && !Object.keys(e).length && !others.has(uid))) return; others.set(uid, { ...o, j }); G.ver++; ctx.trato?.X.forget(); ctx.crowd?.again(); };
  G.gone = (uid) => { if (others.delete(uid)) { G.ver++; ctx.trato?.X.forget(); ctx.crowd?.again(); } };
  G.clear = () => { others.clear(); G.ver++; };
  return G;
}
