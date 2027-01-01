import { TRAITS, sheet, tone } from './alma.js';
import { VENTAJAS, decide, rebajaDe, sanea, servicios, tiene } from './actos.js';
import * as Ch from './charla.js';
import { EVENTS, TOWNS, eventAt, goodsOf, price, realmAt } from './corona.js';
import { ITEMS, cuenta } from './craft.js';
import { clamp, seeded } from './math.js';
import * as M from './memoria.js';
import { REALMS } from './realms.js';
import { MAPA, nearest, society, spotOf } from './vecinos.js';

/* Une a las personas con el juego: qué sabe cada cual, qué piensa de ti, cómo está hoy, qué contesta y qué ocurre.
   No toca la pantalla ni la red: todo lo de fuera entra por J. Así las pruebas usan el mismo código que el juego.
   J: { mem(), now(), day(), hour(), sky(), me(), people(pid), spot(n), fame(r), addFame(r,n), coins(), spend(n,why), bag(), gain(o), take(o),
        mark(o), open(k,n), job(), crew(), join(n,until), leave(n), hires(), boost(k,until), heal(), ill(), unseen(), guide(n), lore(n), flee(n), witness(n), others(), done(key), free(), notice(t) } */
const pidOf = (id) => id.split(':')[0], mapa = new Map(MAPA.map((q) => [q.id, q]));
/** Rasgo → cómo se le nota. [alto, bajo] */
const RASGO = { sociabilidad: ['Social', 'De pocas palabras'], paciencia: ['Paciente', 'Impaciente'], curiosidad: ['Curios{o|a}', 'A lo suyo'], valentia: ['Valiente', 'Asustadiz{o|a}'], prudencia: ['Prudente', 'Impulsiv{o|a}'], humor: ['Alegre', 'Seri{o|a}'], generosidad: ['Generos{o|a}', 'Agarrad{o|a}'], ambicion: ['Ambicios{o|a}', 'Se conforma'], desconfianza: ['Desconfiad{o|a}', 'Confiad{o|a}'], disciplina: ['Trabajador{|a}', 'Desordenad{o|a}'] };
export const RASGOS = Object.keys(TRAITS);

export function createMentes(J) {
  const X = { talk: null }, soc = new Map(), solo = new Map(), seen = new Map(); let ver = 0;

  /* ---------- Fichas ---------- */
  /** Cambios hechos en el taller. */
  X.edit = (id) => (J.edit ? J.edit(id) : J.mem()?.npc[id]?.edit);
  /** Vecindario de una población: se calcula la primera vez que hace falta. */
  X.town = (pid) => { const p = TOWNS.find((q) => q.id === pid); if (!p) return null; let o = soc.get(pid); const L = J.people(pid); if (!L?.length) return o || null; if (!o || o.n !== L.length) { o = { p, n: L.length, ...society(p, L, (id) => X.edit(id)) }; soc.set(pid, o); } return o; };
  /** Ficha de una persona cualquiera: vecinos, quien gobierna, taberneros y gente de paso. */
  X.sheet = (n) => { const t = X.town(pidOf(n.id))?.S.get(n.id); if (t) return t; let s = solo.get(n.id); if (!s) { const p = n.site?.p || mapa.get(pidOf(n.id)) || {}; s = sheet({ id: n.id, key: n.key, role: n.role, sex: n.sex, name: n.name, casa: n.casa, realm: p.realm || 'faro', place: p.name || 'casa', age: n.look?.age }, X.edit(n.id)); solo.set(n.id, s); if (solo.size > 60) solo.delete(solo.keys().next().value); } return s; };
  X.forget = () => { soc.clear(); solo.clear(); seen.clear(); ver++; };
  const W0 = { ties: (id) => X.town(pidOf(id))?.ties.get(id) || [], person: (id) => X.town(pidOf(id))?.S.get(id), place: (id) => mapa.get(id), fame: (r) => J.fame(r) };
  X.ties = W0.ties;
  /** Lo que sabe, lo que piensa de ti y cómo está. Se recalcula cada dos segundos o cuando pasa algo. */
  X.mind = (n, fresh) => { const m = J.mem(), t = J.now(), o = seen.get(n.id); if (!fresh && o && o.ver === ver && Math.abs(t - o.t) < 0.0022) return o; const S = X.sheet(n), K = M.known(S, m, W0, t, J.others()), rel = M.relation(S, m, W0, t, K), sky = J.sky(), me = J.me(), e = eventAt(pidOf(n.id), J.day()), on = e && !J.done('ev' + e.key) ? e : null, q = { S, K, rel, ver, t, mood: M.mood(S, K, { hour: J.hour(), weather: sky.w, event: on?.id, solved: !!e && !on, dragon: n.near < 30 ? me.dragon : 999, alarm: !!n.alarm, armed: n.near < 6 && me.armed }, t) }; seen.set(n.id, q); if (seen.size > 160) seen.delete(seen.keys().next().value); return q; };
  X.touch = () => { ver++; };

  /* ---------- Hechos ---------- */
  /** Apunta algo que ha pasado. o: {p, x, z, s, n, q, w}. */
  X.note = (t, o = {}) => { const m = J.mem(); if (!m) return null; const f = M.note(m, { t, at: J.now(), ...o }); ver++; if (f && (M.FACTS[t].imp >= 0.28)) J.tell?.(f); return f; };
  /** Hechos de otra persona de la partida en línea, ya limpios. */
  X.heard = (f, by) => { if (!f || !M.FACTS[f.t]) return null; const c = M.clean({ facts: [{ ...f, by: String(by).slice(0, 18) }] }).facts[0]; if (c) { c.i = 1e6 + ((f.i | 0) % 1e6); c.at = J.now(); ver++; } return c || null; };

  /* ---------- Escena de una conversación ---------- */
  const rumor = (S, r) => { const o = mapa.get(pidOf(S.id)) || { x: 0, z: 0 }, L = TOWNS.filter((q) => q.id !== o.id && Math.hypot(q.x - o.x, q.z - o.z) < S.radio * 1.2).map((q) => [q, eventAt(q.id, J.day())]).filter((q) => q[1] && !J.done('ev' + q[1].key)); if (!L.length) return null; const [q, e] = L[(r() * L.length) | 0]; return { id: q.id, name: q.name, n: e.n, say: e.say }; };
  function scene(n) {
    const { S, K, rel, mood } = X.mind(n, true), m = J.mem(), R = M.rec(m, n.id), pid = pidOf(n.id), p = TOWNS.find((q) => q.id === pid), now = J.now(), day = J.day(), hour = J.hour(), sky = J.sky(), me = J.me(), L = p ? J.people(pid) || [] : [], e = p && eventAt(pid, day), realm = p?.realm || n.site?.p?.realm, rs = realm && realmAt(realm, day), near = (k) => { if (!p) return null; const s = nearest(p, k, me.pos); return s && { ...s, dir: Ch.compass(s.x - me.pos.x, s.z - me.pos.z) }; };
    const T = X.talk?.n === n ? X.talk.T : {}, by = new Map(L.map((q) => [q.id, q])), W = { people: L.map((q) => ({ id: q.id, name: q.name })), ties: W0.ties(n.id), places: MAPA, pos: me.pos, town: p, home: !!p, event: e && !J.done('ev' + e.key) ? { ...EVENTS[e.id], ...e } : null, ruler: J.ruler?.(realm) || rs?.ruler, now: REALMS[realm]?.now, war: rs?.war ? REALMS[rs.war].art : null, rumor, near, where: (id) => { const q = by.get(id); return q ? J.spot(q) || (q.pos ? spotOf(p, q.pos.x, q.pos.z) : '') : ''; }, nameOf: (id) => by.get(id)?.name || X.town(pidOf(id))?.S.get(id)?.nombre, placeName: (id) => mapa.get(id)?.name, trades: ['mercader', 'herrero'].includes(S.oficio), goods: realm ? goodsOf(realm) : null, itemName: (k) => ITEMS[k]?.n || k };
    return { S, K, rel, mood, R, now, day, hour, gone: R.n ? now - R.b : 0, today: R.n > 0 && Math.floor(R.b) === Math.floor(now), night: hour > 20.5 || hour < 6, rain: sky.rain, storm: sky.w === 'storm', me: { name: me.name, sex: me.sex, mate: me.dragon < 45, armed: me.armed, hurt: me.hurt }, known: !!R.nom, ties: W.ties, W, r: T.r || (T.r = seeded((now * 997) | 0, R.n * 31 + S.edad)), T };
  }
  /** Lo que se sacaría vendiendo aquí mismo un lote de género. */
  const venta = (n) => (o) => Object.entries(o || {}).reduce((a, [k, q]) => a + price(pidOf(n.id), k, J.day(), J.fame(X.sheet(n).reino)).sell * q, 0);
  const G = (n) => { const m = J.mem(), e = eventAt(pidOf(n.id), J.day()); return { day: Math.floor(J.now()), now: J.now(), coins: J.coins(), bag: J.bag(), free: J.free(), job: J.job(), event: e && !J.done('ev' + e.key) ? e : null, crew: J.crew(), hires: J.hires(), ill: J.ill(), unseen: J.unseen(), prom: m.prom.filter((q) => q.to === n.id), venta: venta(n), name: (k) => ITEMS[k]?.n || k }; };

  /** Aplica efectos ya comprobados. Devuelve lo que la pantalla necesita saber. */
  function apply(n, C, fx) {
    const out = {}, R = C.R, p = pidOf(n.id), m = J.mem(), at = { p, x: n.pos?.x, z: n.pos?.z };
    for (const e of sanea(fx)) switch (e.t) {
      case 'hecho': if (M.FACTS[e.f]) X.note(e.f, { ...at, s: n.id, n: e.n, w: J.witness(n) }); break; case 'trato': R.c = clamp(R.c + e.v, -30, 30); break; case 'monedas': J.spend(-e.n, e.why); break; case 'da': J.gain(e.o); break; case 'quita': J.take(e.o); break; case 'fama': J.addFame(C.S.reino, e.n); break;
      case 'marca': { const q = e.place ? mapa.get(e.place) : e.person ? (J.people(p) || []).find((g) => g.id === e.person)?.pos : e; if (q && Number.isFinite(q.x) && Number.isFinite(q.z)) J.mark({ x: q.x, z: q.z, id: e.place, n: e.place ? q.name : e.person ? C.W.nameOf(e.person) : e.n }); break; }
      case 'abre': out.open = e.k; break; case 'precio': R.use.pct = clamp((R.use.pct || 0) + e.pct, 0, 12); break; case 'cura': J.heal(); break; case 'mejora': J.boost(e.k, e.until); break; case 'une': J.join(n, e.until); break; case 'deja': J.leave(n); break; case 'jornal': J.hires().push({ id: n.id, n: n.name, o: e.o, at: e.at }); break;
      case 'promesa': if (e.add) { m.prom.push({ to: n.id, k: e.add.k, n: e.add.n, at: C.now, end: e.add.end }); m.prom = m.prom.slice(-12); } else if (e.done) { m.prom = m.prom.filter((q) => q !== e.done); X.note('promesa', { ...at, s: n.id, w: J.witness(n) }); } break; case 'huye': J.flee(n); break; case 'saber': out.lore = J.lore(n); break; case 'guia': J.guide(n); break; case 'fin': out.end = true; break;
    } ver++; if (fx.length) { m.log.push({ x: `${n.name}: ${fx.map((q) => q.t).join(', ')}`.slice(0, 80), at: C.now }); if (m.log.length > 40) m.log.shift(); } return out;
  }
  const finish = (n, C, a) => { X.talk.last = a; const q = X.mind(n, true); return { ...a, rel: q.rel, mood2: q.mood }; };

  /* ---------- Hablar ---------- */
  /** Empieza una conversación y devuelve el saludo. */
  X.start = (n) => {
    X.talk = { n, T: {}, t0: J.now(), said: 0 }; const C = scene(n), m = J.mem(), first = !C.R.n; let a = Ch.greet(C); const mine = m.prom.filter((q) => q.to === n.id && q.k === 'volver'), pr = mine.find((q) => C.now - q.at > 0.25 && C.now <= q.end);
    if (pr) { apply(n, C, [{ t: 'promesa', done: pr }]); a = { ...a, text: tone(C.S.voz.usted ? 'Dijo que volvería. Y aquí está. Eso no lo hace todo el mundo.' : 'Dijiste que volverías. Y aquí estás. Eso no lo hace todo el mundo.', C.S.sex, C.me.sex), act: 'wave', mood: 'feliz' }; }
    const H = J.hires(), h = H.find((q) => q.id === n.id && q.at <= C.now); if (h) { H.splice(H.indexOf(h), 1); J.gain(h.o); a = { ...a, text: `${a.text.split(/(?<=[.!?])\s/)[0]} ${C.S.voz.usted ? 'Aquí tiene lo de ayer. Cuéntelo si quiere.' : 'Aquí tienes lo de ayer. Cuéntalo si quieres.'}`, act: 'offer' }; }
    C.R.n++; if (first) C.R.a = C.now; C.R.b = C.now; if (!first && !C.R.nom) C.R.nom = String(J.me().name || '').slice(0, 18); ver++; return finish(n, C, a);
  };
  /** Algo dicho por quien juega: escrito a mano o elegido de las sugerencias. */
  X.say = (text) => { const { n, T } = X.talk || {}; if (!n) return null; const C = scene(n), clean = String(text).slice(0, 160); (T.used ||= []).push(clean); if (T.used.length > 12) T.used.shift(); X.talk.said++; const u = Ch.understand(clean, C.W); return answer(n, C, Ch.reply(u, C), u); };
  /** Una acción del menú: {a, ...}. */
  X.act = (p) => { const { n } = X.talk || {}; if (!n) return null; const C = scene(n); return answer(n, C, { text: '', act: null, mood: null, do: [p], chips: Ch.chips(C) }); };
  function answer(n, C, a, u) {
    const g = G(n), hints = [], extra = {}; for (const p of a.do || []) { const d = decide(p, C, g); if (d.text) a.text = a.text && !['regalo', 'favor'].includes(p.a) ? a.text : a.text ? `${a.text} ${d.text}` : d.text; if (d.act && !(u && p.a === 'marca')) a.act = d.act; if (d.mood) a.mood = d.mood; if (d.hint) hints.push(d.hint); if (d.offers) extra.offers = d.offers; if (d.ask) extra.ask = d.ask; extra.ok = d.ok; Object.assign(extra, apply(n, C, d.fx || [])); }
    if (extra.lore) a.text = extra.lore; if (C.known && !C.R.nom) { C.R.nom = String(J.me().name || '').slice(0, 18); ver++; } if (a.text) a.text = tone(a.text, C.S.sex, C.me.sex); if (a.end || extra.end) { C.R.nom ||= String(J.me().name || '').slice(0, 18); extra.end = true; } return finish(n, C, { ...a, ...extra, hint: hints[0] || '', u: u?.i });
  }
  /** Volver al hilo sin decir nada nuevo. */
  X.idle = (n) => { if (X.talk?.n !== n) X.talk = { n, T: {}, t0: J.now(), said: 0 }; const C = scene(n); return { text: (C.S.voz.usted ? ['¿Algo más?', 'Dígame.', 'Le escucho.'] : ['¿Algo más?', 'Dime.', 'Te escucho.'])[(C.r() * 3) | 0], chips: Ch.chips(C), act: 'nod' }; };
  /** Un detalle amable de pasada: cuenta un poco, y solo unas veces al día. */
  X.nice = (n) => { const C = scene(n); apply(n, C, decide({ a: 'trato', v: 0.6 }, C, G(n)).fx); };
  X.bye = () => { const { n } = X.talk || {}; if (!n) return null; const C = scene(n), a = Ch.bye(C); C.R.nom ||= String(J.me().name || '').slice(0, 18); return a; };
  X.end = () => { X.talk = null; };
  /** Lo que se le escapa a alguien al verte pasar. */
  X.bark = (n) => { const C = scene(n); C.T = {}; const a = Ch.bark(C); return { ...a, text: tone(a.text, C.S.sex, C.me.sex), rel: C.rel }; };
  /** Una frase suelta de un repertorio, con la voz de esa persona. */
  X.line = (n, k, V) => { const C = scene(n); return tone(Ch.line(k, C, V), C.S.sex, C.me.sex); };

  /* ---------- Paso del tiempo ---------- */
  /** Promesas vencidas y contratos que acaban. Se llama de vez en cuando. */
  X.tick = () => { const m = J.mem(); if (!m) return; const t = J.now(); M.rebase(m, t); for (const q of m.prom.filter((q) => q.end < t)) { m.prom = m.prom.filter((x) => x !== q); const s = W0.person(q.to); X.note('falta', { p: pidOf(q.to), s: q.to, w: [] }); J.notice(`No cumpliste lo que prometiste${s ? ' a ' + s.nombre : ''}`, 'bad'); } if (m.facts.length > M.MAX) M.prune(m, t); };

  /* ---------- Lo que enseña la pantalla ---------- */
  /** Ficha para la tarjeta: rasgos, relación, ventajas y razones. */
  X.card = (n) => {
    const { S, rel, mood, K } = X.mind(n), top = Object.entries(S.t).map(([k, v]) => [k, v, Math.abs(v - 0.5)]).sort((a, b) => b[2] - a[2]).slice(0, 3).map(([k, v]) => ({ k, n: tone(RASGO[k][v >= 0.5 ? 0 : 1], S.sex), v })), pct = Math.round(Math.abs(rel.v)), prom = J.mem().prom.filter((q) => q.to === n.id).map((q) => ({ t: q.k === 'volver' ? 'Le prometiste volver' : `Le prometiste ${cuenta(q.k, q.n)}`, left: Math.max(0, q.end - J.now()) }));
    return { name: S.nombre, casa: S.casa, role: n.title?.includes(',') ? n.title.split(', ')[1] : '', desc: describe(S), traits: top, level: tone(M.NIVELES[rel.level], S.sex), rank: rel.rank, v: rel.v, pct, bad: rel.v < 0, mood: M.ANIMO[mood.id], why: mood.why, perks: VENTAJAS.map((q) => ({ ...q, on: rel.v >= q.v })), parts: rel.parts.slice(0, 5), prom, met: rel.met, facts: K.filter((k) => !k.f.by && !M.FACTS[k.f.t].mundo).slice(0, 5).map((k) => ({ t: M.FACTS[k.f.t].n, n: k.f.n, how: M.SOURCE[k.how], ago: Math.max(0, J.now() - k.f.at) })) };
  };
  X.offers = (n) => { const { S, rel } = X.mind(n); return servicios(S, rel, venta(n)); };
  X.discount = (n) => { const { rel } = X.mind(n); return rebajaDe(rel, M.rec(J.mem(), n.id), Math.floor(J.now())); };
  X.helps = (n, k) => tiene(X.mind(n).rel, k);
  /** Explicación completa de por qué alguien actúa así: para el taller y la depuración. */
  X.why = (n) => { const { S, K, rel, mood } = X.mind(n, true); return { ficha: S, relacion: { nivel: rel.level, valor: Math.round(rel.v), razones: rel.parts }, animo: { domina: mood.id, porque: mood.why, todo: mood.all }, sabe: K.map((k) => ({ hecho: k.f.t, como: k.how, seguridad: +k.conf.toFixed(2), hace: +(J.now() - k.f.at).toFixed(2), de: k.f.by || 'ti' })), lazos: W0.ties(n.id), cupos: M.rec(J.mem(), n.id).use }; };
  return X;
}
/** Una línea que resume a alguien, sacada de sus rasgos más marcados. */
export function describe(S) {
  const a = [], t = S.t, F = { sociabilidad: ['Habla con cualquiera', 'Habla lo justo'], paciencia: ['espera lo que haga falta', 'no aguanta esperas'], curiosidad: ['quiere saberlo todo', 'no se mete en lo ajeno'], valentia: ['no se arruga ante nada', 'se asusta con facilidad'], prudencia: ['mide cada paso', 'primero actúa y luego piensa'], humor: ['encuentra la gracia a todo', 'no suele bromear'], generosidad: ['da más de lo que tiene', 'cuenta cada moneda'], ambicion: ['aspira a más', 'con poco le basta'], desconfianza: ['no se fía de cualquiera', 'se fía de todo el mundo'], disciplina: ['cumple siempre', 'llega tarde a casi todo'] };
  for (const [k, v] of Object.entries(t).sort((x, y) => Math.abs(y[1] - 0.5) - Math.abs(x[1] - 0.5)).slice(0, 2)) a.push(F[k][v >= 0.5 ? 0 : 1].toLowerCase()); const s = a.join(' y ').replace(' y i', ' e i'); return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}
