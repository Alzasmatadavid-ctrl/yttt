import { hashOf } from './corona.js';
import { clamp, seeded } from './math.js';

/* Memoria del mundo. Aquí no hay pantalla ni red: solo hechos, quién los vio y cuándo llega la noticia.
   Un hecho se apunta una vez. Quién lo sabe se calcula: quien estaba lo vio, su familia se entera pronto,
   el pueblo tarda horas, y a otra población llega tarde, cambiado, o no llega. Nadie sabe lo que no pudo saber. */
export const VERSION = 1, MAX = 90;
/** imp: importancia. vida: días que pesa la mitad. w: cuánto mueve la confianza. cerca: solo quien estaba delante. */
export const FACTS = {
  encargo: { n: 'Cumpliste un encargo', imp: 0.45, vida: 14, w: 15 }, pueblo: { n: 'Resolviste un problema del pueblo', imp: 0.85, vida: 40, w: 26 }, defensa: { n: 'Defendiste el pueblo', imp: 0.95, vida: 45, w: 32 }, fieras: { n: 'Abatiste fieras', imp: 0.5, vida: 10, w: 9 },
  regalo: { n: 'Hiciste un regalo', imp: 0.3, vida: 12, w: 10 }, promesa: { n: 'Cumpliste una promesa', imp: 0.38, vida: 22, w: 13 }, falta: { n: 'Faltaste a una promesa', imp: 0.36, vida: 14, w: -18 }, disculpa: { n: 'Pediste perdón', imp: 0.1, vida: 8, w: 7, cerca: 1 },
  compra: { n: 'Le compraste género', imp: 0.06, vida: 6, w: 2.5, cerca: 1 }, venta: { n: 'Le vendiste género', imp: 0.06, vida: 6, w: 2, cerca: 1 }, insulto: { n: 'Insultaste a alguien', imp: 0.28, vida: 6, w: -12 }, amenaza: { n: 'Amenazaste a alguien', imp: 0.5, vida: 9, w: -21 }, golpe: { n: 'Golpeaste a alguien', imp: 0.75, vida: 20, w: -40 },
  dragon: { n: 'Te eligió un dragón', imp: 0.92, vida: 60, w: 5 }, casa: { n: 'Compraste una propiedad', imp: 0.35, vida: 40, w: 5 }, poblacion: { n: 'Compraste una población', imp: 1, vida: 80, w: 7 }, corona: { n: 'Ocupaste un trono', imp: 1, vida: 120, w: 9 }, cueva: { n: 'Llegaste al fondo de una cueva', imp: 0.55, vida: 20, w: 5 }, circuito: { n: 'Acabaste el circuito de Faro', imp: 0.34, vida: 12, w: 4 },
  caida: { n: 'Te vieron caer', imp: 0.26, vida: 3, w: 1 }, ataque: { n: 'Atacaron el pueblo', imp: 0.9, vida: 12, w: 0, mundo: 1 },
};
/** Cada carácter pesa los hechos a su manera. */
const PESO = {
  encargo: (t) => 0.8 + t.disciplina * 0.4, fieras: (t) => 0.4 + t.valentia * 0.9, regalo: (t) => 1.3 - t.ambicion * 0.6, compra: (t) => 0.5 + t.ambicion, venta: (t) => 0.5 + t.ambicion * 0.8, promesa: (t) => 0.6 + t.disciplina * 0.7, falta: (t) => 0.5 + t.disciplina * 0.5 + t.desconfianza * 0.4, disculpa: (t) => 0.5 + t.paciencia * 0.8,
  insulto: (t) => 1.5 - t.paciencia * 0.7 - t.humor * 0.5, amenaza: (t) => 1.3 - t.valentia * 0.5, dragon: (t) => (t.curiosidad - 0.5) * 4 + (t.valentia - 0.5) * 3, casa: (t) => 0.6 + t.sociabilidad * 0.7, circuito: (t) => 0.5 + t.valentia, cueva: (t) => 0.4 + t.curiosidad,
};
export const NIVELES = { hostil: 'Enemig{o|a}', rival: 'Rival', desconfiado: 'Desconfía de ti', desconocido: 'Desconocid{o|a}', conocido: 'Conocid{o|a}', cordial: 'Amistos{o|a}', amistoso: 'Amig{o|a}', aliado: 'Aliad{o|a}' };
export const RANGO = { hostil: -3, rival: -2, desconfiado: -1, desconocido: 0, conocido: 1, cordial: 2, amistoso: 3, aliado: 4 };

/* ---------- Libro de hechos ---------- */
export const blank = () => ({ v: VERSION, now: 0, seq: 1, facts: [], npc: {}, prom: [], log: [] });
const num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d), str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').slice(0, n) : undefined);
/** Repara una memoria leída del disco o de otro móvil: tamaños, tipos y versión. */
export function clean(m) {
  const d = blank(); if (!m || typeof m !== 'object' || Array.isArray(m)) return d; d.now = num(m.now, 0, 1e9, 0); d.seq = num(m.seq, 1, 1e9, 1) | 0;
  for (const f of Array.isArray(m.facts) ? m.facts.slice(-MAX) : []) if (f && FACTS[f.t] && Number.isFinite(f.at)) d.facts.push({ i: num(f.i, 1, 1e9, d.seq++), t: f.t, at: f.at, p: str(f.p, 24) || null, x: num(f.x, -9e3, 9e3, 0), z: num(f.z, -9e3, 9e3, 0), q: num(f.q, 0, 1e6, 1), s: str(f.s, 40) || null, n: str(f.n, 60) || '', w: (Array.isArray(f.w) ? f.w : []).filter((q) => typeof q === 'string').slice(0, 12), ...(f.by ? { by: str(f.by, 18) } : {}) });
  if (m.npc && typeof m.npc === 'object') for (const k of Object.keys(m.npc).slice(0, 260)) { const r = m.npc[k]; if (r && typeof r === 'object') d.npc[k.slice(0, 40)] = { n: num(r.n, 0, 1e5, 0) | 0, a: num(r.a, -1, 1e9, 0), b: num(r.b, -1, 1e9, 0), c: num(r.c, -30, 30, 0), said: (Array.isArray(r.said) ? r.said : []).filter(Number.isFinite).slice(-24), notes: (Array.isArray(r.notes) ? r.notes : []).filter((q) => q && typeof q.x === 'string').slice(-5).map((q) => ({ x: str(q.x, 90), at: num(q.at, 0, 1e9, 0) })), nom: str(r.nom, 18), day: num(r.day, 0, 1e9, 0), use: r.use && typeof r.use === 'object' ? Object.fromEntries(Object.entries(r.use).filter(([, v]) => Number.isFinite(v)).slice(0, 24)) : {}, edit: r.edit && typeof r.edit === 'object' && !Array.isArray(r.edit) ? r.edit : undefined }; }
  d.prom = (Array.isArray(m.prom) ? m.prom : []).filter((q) => q && typeof q.to === 'string' && Number.isFinite(q.end)).slice(-12).map((q) => ({ to: q.to.slice(0, 40), k: str(q.k, 16) || 'volver', n: num(q.n, 1, 9999, 1) | 0, at: num(q.at, 0, 1e9, 0), end: q.end })); d.log = (Array.isArray(m.log) ? m.log : []).slice(-40).filter((q) => q && typeof q.x === 'string'); return d;
}
/** Si el reloj cambia de golpe (partida en línea o en solitario), los recuerdos se mueven con él. */
export function rebase(M, now) { const d = now - M.now; if (M.now > 0 && (d < -0.5 || d > 500)) { for (const f of M.facts) f.at += d; for (const k in M.npc) { M.npc[k].a += d; M.npc[k].b += d; } for (const p of M.prom) { p.at += d; p.end += d; } } M.now = now; }
export const rec = (M, id) => (M.npc[id] ||= { n: 0, a: 0, b: 0, c: 0, said: [], notes: [], nom: undefined, day: 0, use: {} });
/** Apunta un hecho. Los repetidos del mismo rato se suman en vez de llenar el libro. */
export function note(M, f) {
  if (!FACTS[f.t]) return null; const near = M.facts.find((g) => g.t === f.t && g.s === (f.s || null) && g.p === (f.p || null) && f.at - g.at < 0.35 && ['fieras', 'compra', 'venta', 'insulto', 'ataque'].includes(f.t)); if (near) { near.q += f.q || 1; for (const w of f.w || []) if (!near.w.includes(w) && near.w.length < 12) near.w.push(w); return near; }
  const g = { i: M.seq++, t: f.t, at: f.at, p: f.p || null, x: Math.round(f.x || 0), z: Math.round(f.z || 0), q: f.q || 1, s: f.s || null, n: String(f.n || '').slice(0, 60), w: (f.w || []).slice(0, 12), ...(f.by ? { by: f.by } : {}) }; M.facts.push(g); prune(M, f.at); return g;
}
/** Se olvida antes lo pequeño y viejo. Nunca pasan de MAX hechos. */
export function prune(M, now) {
  const keep = (f) => FACTS[f.t].imp * 0.5 ** ((now - f.at) / (FACTS[f.t].vida * 1.6)); M.facts = M.facts.filter((f) => keep(f) > 0.012); while (M.facts.length > MAX) { let j = 0; for (let i = 1; i < M.facts.length; i++) if (keep(M.facts[i]) < keep(M.facts[j])) j = i; M.facts.splice(j, 1); }
  const K = Object.keys(M.npc); if (K.length > 220) for (const k of K.filter((q) => !M.npc[q].edit).sort((a, b) => M.npc[a].b + M.npc[a].n * 2 - M.npc[b].b - M.npc[b].n * 2).slice(0, K.length - 200)) delete M.npc[k];
}

/* ---------- Quién lo sabe ---------- */
/** Cuándo y cómo se entera alguien de un hecho; null si no se entera nunca.
    W.ties(id) → lazos; W.person(id) → ficha; W.place(id) → {x, z, name, realm}. */
export function arrival(S, f, W) {
  const F = FACTS[f.t], id = S.id, town = id.split(':')[0]; if (f.s === id) return { at: f.at, conf: 1, how: 'mio' }; if (f.w.includes(id)) return { at: f.at, conf: 1, how: 'vio' };
  const r = seeded(hashOf(`${id}|${f.t}|${Math.round(f.at * 50)}|${f.s || f.p}`), 13), a = r(), b = r(), c = r(), ties = W.ties(id), src = [f.s, ...f.w].filter(Boolean), near = ties.filter((q) => src.includes(q.id)), fam = near.find((q) => q.k === 'familia'), ami = near.find((q) => ['amistad', 'lealtad'].includes(q.k)); if (F.cerca) return null;
  if (fam) return { at: f.at + 0.06 + a * 0.12, conf: 0.94, how: 'familia', via: fam.id }; if (ami) return { at: f.at + 0.15 + a * 0.35, conf: 0.84, how: 'amistad', via: ami.id };
  if (f.p === town) { const p = clamp(F.imp * 1.3 + (S.t.sociabilidad + S.t.curiosidad - 1) * 0.35 - 0.12, 0, 0.98); if (b > p) return null; const v = src.length ? src[(c * src.length) | 0] : null; return { at: f.at + 0.25 + (1 - F.imp) * 1.5 * a + (1 - S.t.sociabilidad) * 0.4, conf: 0.55 + F.imp * 0.25, how: 'pueblo', via: v }; }
  if (F.imp < 0.5) return null; const A = W.place(f.p) || f, B = W.place(town); if (!B) return null; const d = Math.hypot(A.x - B.x, A.z - B.z), same = A.realm && A.realm === B.realm, p = F.imp * (same ? 0.95 : 0.62) + (S.t.curiosidad - 0.5) * 0.3 + (S.oficio === 'tabernero' || S.oficio === 'mercader' || S.oficio === 'viajero' ? 0.15 : 0); if (b > p) return null;
  return { at: f.at + 0.4 + d / (900 * (0.6 + F.imp)) + a * 0.6, conf: clamp(0.62 - d / 9500, 0.22, 0.62), how: 'lejos' };
}
/** Lo que una persona cree de un hecho: con poca certeza, las cantidades crecen y los nombres bailan. */
export function belief(S, f, k) {
  const r = seeded(hashOf(`${S.id}~${f.i}~${f.t}`), 17), e = 1 - k.conf, up = r(), q = f.q > 1 || ['fieras'].includes(f.t) ? Math.max(1, Math.round(f.q * (1 + e * (up * 2.4 - 0.3)))) : f.q; return { q, exact: q === f.q, sure: k.conf > 0.5 };
}
/** Todo lo que sabe alguien ahora mismo, de lo más vivo a lo más apagado. */
export function known(S, M, W, now, others = []) {
  const L = []; for (const f of others.length ? [...M.facts, ...others] : M.facts) { const k = arrival(S, f, W); if (!k || k.at > now) continue; const F = FACTS[f.t], age = now - f.at, live = 0.5 ** (age / F.vida); if (live < 0.04) continue; L.push({ f, ...k, ...belief(S, f, k), live, sal: F.imp * live * (0.4 + k.conf * 0.6) * (k.how === 'mio' ? 2.4 : k.how === 'familia' ? 1.5 : k.how === 'vio' ? 1.3 : 1) }); } return L.sort((a, b) => b.sal - a.sal);
}

/* ---------- Relación con quien juega ---------- */
/** Confianza de −100 a 100, con las razones por escrito para poder explicarla. */
export function relation(S, M, W, now, K = known(S, M, W, now)) {
  const R = M.npc[S.id], P = [], add = (n, v) => { if (Math.abs(v) >= 0.5) P.push([n, Math.round(v * 10) / 10]); return v; }; let v = add(S.t.desconfianza > 0.5 ? 'Es de desconfiar' : 'Es de confiar', (S.t.sociabilidad - 0.5) * 9 - (S.t.desconfianza - 0.5) * 14); v += add('Tu fama en el reino', (W.fame?.(S.reino) || 0) * 0.16);
  for (const k of K) { if (k.f.by || FACTS[k.f.t].mundo) continue; const F = FACTS[k.f.t], own = k.how === 'mio' ? 1.35 : k.how === 'familia' ? 1.15 : 1; v += add(`${F.n}${k.f.q > 1 && k.f.t === 'fieras' ? ` (${k.f.q})` : ''} · ${SOURCE[k.how]}`, F.w * (PESO[k.f.t]?.(S.t) ?? 1) * k.conf * k.live * own * (k.f.t === 'fieras' ? Math.min(2, 0.7 + k.f.q * 0.3) : ['compra', 'venta'].includes(k.f.t) ? Math.min(3, k.f.q ** 0.5) : 1)); }
  if (R) { v += add(`Habéis hablado ${R.n} ${R.n === 1 ? 'vez' : 'veces'}`, Math.min(13, R.n * 1.3 * (0.6 + S.t.sociabilidad))); v += add('Cómo le hablas', R.c); } v = clamp(v, -100, 100); const met = R?.n > 0, about = K.some((k) => !k.f.by && !FACTS[k.f.t].mundo);
  const level = v <= -55 ? 'hostil' : v <= -25 ? 'rival' : v <= -9 ? 'desconfiado' : !met && !about ? 'desconocido' : v < 12 ? 'conocido' : v < 32 ? 'cordial' : v < 58 ? 'amistoso' : 'aliado'; return { v, level, rank: RANGO[level], parts: P.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), met, about };
}
export const SOURCE = { mio: 'le pasó', vio: 'lo vio', familia: 'se lo contó su familia', amistad: 'se lo contó una amistad', pueblo: 'se comenta en el pueblo', lejos: 'le llegó un rumor' };

/* ---------- Estado de ánimo: variables temporales de la simulación ---------- */
export const ANIMO = { calma: 'En calma', alegria: 'Alegría', preocupacion: 'Preocupación', miedo: 'Miedo', enfado: 'Enfado', sorpresa: 'Sorpresa', tristeza: 'Tristeza', cansancio: 'Cansancio', alivio: 'Alivio' };
/** E: {hour, weather, event (id o null), solved, dragon (m), alarm, armed}. Devuelve el que domina, su fuerza y el porqué. */
export function mood(S, K, E, now) {
  const t = S.t, m = Object.fromEntries(Object.keys(ANIMO).map((k) => [k, 0])), why = {}, up = (k, v, w) => { if (v > m[k]) { m[k] = v; why[k] = w; } }; m.calma = 0.26 + t.paciencia * 0.14;
  const ev = { fiesta: ['alegria', 0.45 + t.sociabilidad * 0.4], mercado: ['alegria', 0.3 + t.ambicion * 0.3], forastero: ['sorpresa', 0.2 + t.curiosidad * 0.4], obras: ['cansancio', 0.3], bestias: ['miedo', 0.85 - t.valentia * 0.6], peste: ['preocupacion', 0.72], hambre: ['preocupacion', 0.7], incendio: ['tristeza', 0.68], asedio: [t.valentia > 0.6 ? 'enfado' : 'miedo', 0.8], disputa: ['enfado', 0.3 + (1 - t.paciencia) * 0.3] }[E.event]; if (ev && !E.solved) up(ev[0], ev[1], 'por lo que pasa en el pueblo'); if (E.solved) up('alivio', 0.6, 'porque el problema del pueblo ya pasó');
  if (E.alarm) up(t.valentia > 0.66 ? 'enfado' : 'miedo', 1, 'hay peligro ahora mismo'); if (E.dragon < 26) up(t.valentia + t.curiosidad > 1.25 ? 'sorpresa' : 'miedo', 0.9 - t.valentia * 0.4, 'por el dragón que tiene delante'); if (E.armed && t.valentia < 0.5) up('preocupacion', 0.5 + t.desconfianza * 0.2, 'llevas un arma en la mano');
  if (E.hour > 20.4 || E.hour < 5.5) up('cansancio', 0.34 + (1 - t.disciplina) * 0.3, 'por la hora'); if (E.weather === 'storm') up('preocupacion', S.oficio === 'campesino' ? 0.62 : 0.4, 'por la tormenta'); if (E.weather === 'rain' && S.oficio === 'campesino') up('alegria', 0.42, 'la lluvia viene bien al campo');
  for (const k of K) { const d = now - k.at; if (d > 0.9 || k.f.by) continue; const v = (1 - d / 0.9) * (k.how === 'mio' ? 1 : 0.6); if (['regalo', 'promesa', 'encargo'].includes(k.f.t)) up('alegria', 0.75 * v, 'por lo que hiciste'); if (['pueblo', 'defensa'].includes(k.f.t)) up('alivio', 0.9 * v, 'porque ayudaste al pueblo'); if (['insulto', 'falta'].includes(k.f.t)) up('enfado', (0.95 - t.paciencia * 0.4) * v, 'por lo que hiciste'); if (['amenaza', 'golpe'].includes(k.f.t)) up(t.valentia > 0.6 ? 'enfado' : 'miedo', v, 'por lo que hiciste'); if (k.f.t === 'ataque') up(t.valentia > 0.7 ? 'preocupacion' : 'miedo', 0.7 * v, 'por el ataque'); }
  const id = Object.keys(m).reduce((a, b) => (m[b] > m[a] ? b : a)); return { id, v: Math.min(1, m[id]), why: why[id] || 'nada fuera de lo normal', all: m };
}
