import { VALUE } from './corona.js';
import { cuenta, decir, lista } from './craft.js';
import { line } from './charla.js';
import { clamp, seeded } from './math.js';

/* Acciones entre personas: lo único que una conversación puede cambiar en el juego.
   Quien habla (o un texto que venga de fuera) solo PROPONE {a, ...}. Aquí se mira si vale con los datos de verdad
   —monedas, bolsa, confianza, límites del día— y se devuelve qué ocurre como una lista cerrada de efectos.
   Nada de lo que se escribe se ejecuta: lo que no está en este catálogo no existe. */

/** Cuántas veces al día cuenta cada cosa con la misma persona. */
export const LIMITES = { trato: 5, halago: 2, disculpa: 1, rebaja: 1, regalo: 3, favor: 1, promesa: 1, contratar: 4, reclutar: 4, insulto: 4, amenaza: 3 };
/** Efectos que existen. Cualquier otro se descarta al aplicarlo. */
export const EFECTOS = ['hecho', 'trato', 'monedas', 'da', 'quita', 'marca', 'abre', 'precio', 'cura', 'mejora', 'une', 'deja', 'jornal', 'fama', 'promesa', 'huye', 'saber', 'guia', 'fin'];
export const MAX_CREW = 2, REBAJA_MAX = 0.15, JORNALES = 4;
const PASADO = ['jornal'], day0 = (R, day) => { if (R.day !== day) { R.day = day; const k = {}; for (const q of PASADO) if (R.use[q]) k[q] = R.use[q]; R.use = k; } };
/** ¿Queda cupo hoy? Con `spend` lo gasta. */
export function cupo(R, a, day, spend) { day0(R, day); const n = R.use[a] || 0, max = LIMITES[a] ?? 99; if (n >= max) return false; if (spend) R.use[a] = n + 1; return true; }

/* ---------- Ventajas de llevarse bien ---------- */
export const VENTAJAS = [
  { v: 8, k: 'saluda', n: 'Te saluda al verte' }, { v: 20, k: 'cuenta', n: 'Te cuenta lo que se oye' }, { v: 35, k: 'precio', n: 'Te hace mejor precio' }, { v: 50, k: 'ayuda', n: 'Te ayuda con tus encargos' }, { v: 62, k: 'viaja', n: 'Se iría de viaje contigo' },
];
export const tiene = (rel, k) => rel.v >= (VENTAJAS.find((q) => q.k === k)?.v ?? 999);
/** Rebaja de hoy con esta persona: la de la amistad más la que se haya regateado. */
export const rebajaDe = (rel, R, day) => clamp((tiene(rel, 'precio') ? 0.06 : 0) + (R?.use?.pct && R.day === day ? R.use.pct / 100 : 0), 0, REBAJA_MAX);

/* ---------- Servicios ---------- */
/** n: botón. d: qué hace de verdad. */
export const SERVICIOS = {
  curar: { n: 'Que me cure', d: 'Cierra heridas, entablilla y quita la fiebre ahora mismo.', roles: ['sanador'], coins: 14, gratis: 3 },
  filo: { n: 'Afilar mis armas', d: 'Tus golpes y flechas hacen un 20 % más durante un día.', roles: ['herrero'], coins: 26 },
  escolta: { n: 'Escolta por un día', d: 'Va contigo y pelea a tu lado hasta mañana a esta hora.', roles: ['guardia', 'cazador', 'jinete'], coins: 48 },
  jornal: { n: 'Un día de trabajo', d: '', roles: ['campesino', 'minero', 'carpintero', 'pescador', 'cazador', 'aldeano'], coins: 26 },
  guia: { n: 'Que me enseñe el mapa', d: 'Marca en tu mapa los dos sitios más cercanos que no conoces.', roles: ['guia', 'viajero', 'pescador'], coins: 16 },
  cancion: { n: 'Una canción sobre mí', d: 'La cantará por ahí: tu fama sube en este reino.', roles: ['bardo'], coins: 30 },
  saber: { n: 'Lo que sabe de dragones', d: 'Te cuenta de un dragón salvaje cercano: dónde vive y qué respeta.', roles: ['erudito', 'jinete'], coins: 20, gratis: 2 },
  vela: { n: 'Que encienda una vela', d: 'Hasta mañana, la bruma tarda el doble en quitarte el aire.', roles: ['monje'], coins: 10 },
};
/** Lo que trae cada oficio tras un día de trabajo. El valor nunca pasa de lo que cuesta más un tercio. */
export const JORNAL = { campesino: { wheat: 10, herb: 4 }, minero: { ore: 4 }, carpintero: { wood: 32 }, pescador: { fish: 10 }, cazador: { hide: 3, meat: 4 }, aldeano: { wood: 16, fiber: 16 } };
export const valorDe = (o) => Object.entries(o).reduce((a, [k, n]) => a + (VALUE[k] || 0) * n, 0);
/** Servicios que ofrece alguien, con el precio de hoy para ti. venta(o): por cuánto se revendería aquí, para que un jornal nunca sea dinero gratis. */
export function servicios(S, rel, venta = null) { if (rel.rank <= -2) return []; const k0 = rel.rank < 0 ? 1.35 : rel.rank >= 3 ? 0.75 : rel.rank === 2 ? 0.9 : 1; return Object.entries(SERVICIOS).filter(([, q]) => q.roles.includes(S.oficio)).map(([k, q]) => ({ k, n: q.n, d: k === 'jornal' ? `Mañana te guarda ${lista(JORNAL[S.oficio])}.` : q.d, coins: q.gratis && rel.rank >= q.gratis ? 0 : k === 'jornal' ? Math.round(Math.max(q.coins, (venta?.(JORNAL[S.oficio]) || 0) * 1.08) * Math.max(0.86, k0)) : Math.round(q.coins * k0) })); }

/* ---------- Reclutar ---------- */
export const QUIETO = ['gobernante', 'tabernero', 'consejo', 'soldado', 'anciano'];
/** Confianza que hace falta para que alguien lo deje todo y se vaya contigo. */
export const pideConfianza = (S) => Math.round(clamp(54 + (0.5 - S.t.valentia) * 26 + (S.t.prudencia - 0.5) * 14 - (S.t.curiosidad - 0.5) * 18 + (S.oficio === 'guardia' ? S.t.disciplina * 14 : 0), 40, 84));

/* ---------- Regalos ---------- */
/** Cuánto se da de una vez: algo que valga la pena, sin vaciar la bolsa. */
export const racion = (k, have) => clamp(Math.ceil(8 / Math.max(0.5, VALUE[k] || 1)), 1, Math.max(1, have));
export const regalable = (bag) => Object.keys(bag).filter((k) => (bag[k] || 0) > 0 && VALUE[k]).sort((a, b) => VALUE[b] - VALUE[a]);
/** Lo que una amistad comparte de su despensa, según oficio. */
const FAVOR = { sanador: { bandage: 1 }, herrero: { arrow: 6 }, cazador: { arrow: 6 }, guardia: { bandage: 1 }, pescador: { fish: 2 }, campesino: { wheat: 4, berry: 4 }, tabernero: { stew: 1 }, minero: { stone: 10 }, carpintero: { wood: 12 }, monje: { bread: 1 }, jinete: { cooked: 2 } };

const no = (text, o = {}) => ({ ok: false, text, act: 'shake', mood: 'normal', fx: [], ...o }), si = (text, fx, o = {}) => ({ ok: true, text, act: 'nod', mood: 'feliz', fx, ...o }), T = (C, u, t) => (C.S.voz.usted ? u : t);
/** Decide una propuesta. G: {day, now, coins, bag, free, job, event, crew, hires, ill, name(k)}. Devuelve {ok, text, act, mood, fx, hint}. */
export function decide(p, C, G) {
  const { S, rel, R } = C, t = S.t, H = { r: seeded(G.day * 31 + S.edad, S.nombre.length * 97 + (R.n | 0)) }, day = G.day, pay = (n) => G.free || G.coins >= n, spend = (n, why) => (G.free || !n ? [] : [{ t: 'monedas', n: -n, why }]); switch (p.a) {
    case 'trato': return si('', cupo(R, 'trato', day, true) ? [{ t: 'trato', v: clamp(+p.v || 0, -3, 1.5) }] : [], { act: null, mood: null });
    case 'halago': { const v = 1.8 - Math.max(0, t.desconfianza - 0.55) * 7; return si('', cupo(R, 'halago', day, true) ? [{ t: 'trato', v }] : [], { act: null, mood: null }); }
    case 'insulto': return si('', cupo(R, 'insulto', day, true) ? [{ t: 'trato', v: -2 }, { t: 'hecho', f: 'insulto' }] : [], { act: null, mood: null });
    case 'amenaza': return si('', cupo(R, 'amenaza', day, true) ? [{ t: 'trato', v: -4 }, { t: 'hecho', f: 'amenaza' }, { t: 'fama', n: -2 }, ...(t.valentia < 0.5 ? [{ t: 'huye' }] : []), { t: 'fin' }] : [{ t: 'fin' }], { act: null, mood: null });
    case 'disculpa': return si('', cupo(R, 'disculpa', day, true) ? [{ t: 'trato', v: 2.5 + t.paciencia * 3 }, { t: 'hecho', f: 'disculpa' }] : [], { act: null, mood: null });
    case 'marca': return si('', [{ t: 'marca', place: p.place, person: p.person, x: p.x, z: p.z, n: p.n }], { act: null, mood: null });
    case 'comercio': return C.W.trades ? si('', [{ t: 'abre', k: 'mercado' }]) : no(line('novende', C, { T: '' }));
    case 'encargo': return rel.rank <= -2 ? no(T(C, 'De usted no quiero nada.', 'De ti no quiero nada.'), { mood: 'enfadado' }) : si('', [{ t: 'abre', k: 'encargo' }]);
    case 'suceso': return G.event ? si('', [{ t: 'abre', k: 'suceso' }], { act: null, mood: null }) : no('');
    case 'rebaja': {
      if (!C.W.trades) return no('Yo no vendo nada.', { act: 'shrug' }); if (rel.rank < 0) return no(T(C, '¿Rebaja? A usted le subiría el precio.', '¿Rebaja? A ti te subiría el precio.'), { mood: 'enfadado' }); if (!cupo(R, 'rebaja', day, true)) return no(R.use.pct ? 'Ya te he bajado el precio. No tires más de la cuerda.' : 'He dicho que no. Mañana será otro día.'.replace('He', 'Ya he'), { mood: 'receloso' });
      const k = 0.42 + rel.v * 0.006 + (t.generosidad - 0.5) * 0.7 - (t.ambicion - 0.5) * 0.5 + (t.humor - 0.5) * 0.2 - (t.desconfianza - 0.5) * 0.25, x = H.r(); if (x > k) return no(T(C, 'El precio es el que es. Y me quedo corta.', 'El precio es el que es. Y ya pierdo dinero.').replace('corta', S.sex ? 'corto' : 'corta'), { mood: t.humor > 0.6 ? 'normal' : 'receloso' });
      const pct = clamp(Math.round(4 + (k - x) * 10 + t.generosidad * 4), 3, 12); return si(t.humor > 0.62 ? `Me arruinas. Un ${pct} % menos, y no se lo digas a nadie.` : `Un ${pct} % menos. Solo hoy.`, [{ t: 'precio', pct }, { t: 'trato', v: 0.5 }]);
    }
    case 'regalo': {
      const k = p.item, have = G.bag[k] || 0; if (!k || !VALUE[k]) return no(T(C, '¿Qué es?', '¿Qué es?'), { act: 'think', ask: 'regalo' }); if (!have && !G.free) return no(T(C, 'No veo que lleve nada de eso.', 'No veo que lleves nada de eso.'), { act: 'shrug' }); if (rel.rank <= -2 && (VALUE[k] || 0) < 9) return no(T(C, 'No quiero nada suyo.', 'No quiero nada tuyo.'), { mood: 'enfadado' });
      const n = racion(k, G.free ? 999 : have), val = VALUE[k] * n, N = decir(k), before = R.use?.regalo && R.day === day ? R.use.regalo : 0; if (!cupo(R, 'regalo', day, true)) return no(T(C, 'Ya basta por hoy. De verdad. Guárdeselo.', 'Ya basta por hoy. De verdad. Guárdatelo.')); const take = G.free ? [] : [{ t: 'quita', o: { [k]: n } }], pr = (G.prom || []).find((q) => q.k === k && q.n <= n + (q.got || 0));
      if (S.no.includes(k)) return si(`¿${G.name(k)}? …${T(C, 'Muy amable. Ya veré qué hago con esto.', 'Gracias. Ya veré qué hago con esto.')}`, [...take, { t: 'trato', v: 0.3 }], { act: 'shrug', mood: 'normal' }); const love = S.gusta.includes(k), fx = [...take]; if (pr) fx.push({ t: 'promesa', done: pr }); if (before) fx.push({ t: 'trato', v: love ? 1.6 : 1 }); else if (val < 3) fx.push({ t: 'trato', v: 1 }); else fx.push({ t: 'hecho', f: 'regalo', n: N }, { t: 'trato', v: love ? 5 : 1.5 });
      return si(pr ? T(C, `Lo ha traído. Dijo que lo haría, y aquí está.`, `Lo has traído. Dijiste que lo harías, y aquí está.`) : love ? [`¡${G.name(k)}! ${T(C, '¿Cómo lo ha sabido?', '¿Cómo lo sabías?')}`, `${G.name(k)}… ${T(C, 'No sabe la falta que me hacía.', 'No sabes la falta que me hacía.')}`][H.r() < 0.5 ? 0 : 1] : t.sociabilidad < 0.4 ? 'Gracias.' : `Para mí? ${T(C, 'No tenía por qué. Gracias.', 'No tenías por qué. Gracias.')}`.replace(/^Para/, '¿Para'), fx, { act: 'take', mood: love || pr ? 'feliz' : 'normal' });
    }
    case 'favor': {
      if (p.quiet && !(rel.rank >= 3 && cupo(R, 'favor', day))) return no(''); if (rel.rank < 2) return no(line('pide0', C)); if (!cupo(R, 'favor', day, true)) return no(T(C, 'Hoy ya le he dado lo que tenía.', 'Hoy ya te he dado lo que tenía.'), { act: 'shrug' });
      let o = rel.rank >= 3 ? FAVOR[S.oficio] || { bread: 1 } : { berry: 4 }; const need = tiene(rel, 'ayuda') && G.job?.need ? Object.entries(G.job.need).find(([k, n]) => (G.bag[k] || 0) < n) : null; if (need) { const [k, n] = need, v = VALUE[k] || 1; o = { [k]: clamp(Math.floor((rel.rank >= 4 ? 24 : 14) / v), 1, Math.ceil(n / 3)) }; return si(T(C, `He oído lo de su encargo. Tenga: ${lista(o)}.`, `He oído lo de tu encargo. Ten: ${lista(o)}.`), [{ t: 'da', o }], { act: 'offer' }); }
      return si(p.quiet ? T(C, `Y llévese esto: ${lista(o)}.`, `Y llévate esto: ${lista(o)}.`) : T(C, `Tenga: ${lista(o)}. No es mucho.`, `Ten: ${lista(o)}. No es mucho.`), [{ t: 'da', o }], { act: 'offer' });
    }
    case 'promesa': { if (!cupo(R, 'promesa', day, true) || (G.prom || []).length > 2) return si(line('promete', C), [], { mood: 'normal' }); const k = p.item && VALUE[p.item] ? p.item : 'volver', n = k === 'volver' ? 1 : clamp(p.n || racion(k, 99), 1, 40); return si(line('promete', C), [{ t: 'promesa', add: { k, n, end: G.now + 2 } }], { hint: k === 'volver' ? 'Has prometido volver antes de dos días. Se acordará.' : `Has prometido traer ${cuenta(k, n)} antes de dos días. Se acordará.` }); }
    case 'reclutar': {
      if (G.crew.some((c) => c.id === S.id)) return no(T(C, '¡Pero si ya voy con usted!', '¡Pero si ya voy contigo!'), { act: 'laugh', mood: 'feliz' }); if (QUIETO.includes(S.oficio)) return no({ gobernante: '¿Y quién gobierna mientras tanto?', tabernero: '¿Y quién sirve las cenas?', consejo: 'El concejo no se cierra. Aunque a veces lo piense.', anciano: 'Mis piernas ya viajaron lo suyo. Yo te cuento el camino y tú lo andas.', soldado: 'Ni lo sueñes.' }[S.oficio]); if (G.crew.length >= MAX_CREW) return no(T(C, 'Ya va bien acompañado. Tres son multitud en un camino.', 'Ya vas con dos. Más gente llama a las fieras.')); if (R.use?.herido > G.now) return no(T(C, 'Aún me duele la última vez. Deme un día.', 'Aún me duele la última vez. Dame un día.'), { mood: 'triste' });
      const need = pideConfianza(S); if (!G.free && rel.v < need) return no(line('noviene', C), { hint: rel.v < 0 ? 'No se fía de ti.' : `Necesita más confianza: ${Math.round(rel.v)} de ${need}.` }); return si(line('viene', C), [{ t: 'une', until: null }], { act: 'cheer' });
    }
    case 'despedir': return G.crew.some((c) => c.id === S.id) ? si(line('vuelve', C), [{ t: 'deja' }], { act: 'wave' }) : no(T(C, 'Esta es mi casa.', 'Esta es mi casa.'), { act: 'shrug' });
    case 'contratar': {
      const L = servicios(S, rel, G.venta); if (!L.length) return no(rel.rank <= -2 ? T(C, 'Con usted no trabajo.', 'Contigo no trabajo.') : 'No soy de alquiler.', { act: 'shrug' }); if (!p.k) return si(L.length > 1 ? 'Esto es lo que sé hacer.' : 'Se puede hablar.', [], { offers: L, act: 'talk', mood: 'normal' }); const s = L.find((q) => q.k === p.k); if (!s) return no('De eso no sé.', { act: 'shrug' }); if (!pay(s.coins)) return no(T(C, `Son ${s.coins} monedas. Vuelva cuando las tenga.`, `Son ${s.coins} monedas. Vuelve cuando las tengas.`)); const cost = spend(s.coins, s.n);
      if (s.k === 'curar') { const i = G.ill; if (!i.any) return no(T(C, 'Está usted como una rosa. Guarde las monedas.', 'Estás como una rosa. Guarda las monedas.'), { act: 'laugh', mood: 'feliz' }); return si(s.coins ? T(C, 'Quieto un momento. Esto escuece… Ya está.', 'Quieto un momento. Esto escuece… Ya está.').replace('Quieto', C.me.sex ? 'Quieto' : 'Quieta') : T(C, 'A usted no le cobro. Ya está.', 'A ti no te cobro. Ya está.'), [...cost, { t: 'cura' }], { act: 'offer' }); }
      if (s.k === 'escolta') { if (G.crew.length >= MAX_CREW) return no('Ya hay bastante gente contigo.'); if (G.crew.some((c) => c.id === S.id)) return no('Ya estoy en ello.', { act: 'laugh' }); if (R.use?.herido > G.now) return no('Hoy no puedo ni con la lanza. Mañana.', { mood: 'triste' }); return si(T(C, 'Hasta mañana a esta hora. Usted delante, yo miro atrás.', 'Hasta mañana a esta hora. Tú delante, yo miro atrás.'), [...cost, { t: 'une', until: G.now + 1 }], { mood: 'normal' }); }
      if (s.k === 'jornal') { if (G.hires.some((h) => h.id === S.id)) return no(T(C, 'Aún estoy con lo suyo.', 'Aún estoy con lo tuyo.')); if (G.hires.length >= JORNALES) return no(T(C, 'Tiene a medio pueblo trabajando. Acabe eso primero.', 'Tienes a medio pueblo trabajando. Acaba eso primero.')); return si('Hecho. Mañana, aquí mismo.', [...cost, { t: 'jornal', o: { ...JORNAL[S.oficio] }, at: G.now + 1 }]); }
      if (s.k === 'filo') return si('Dame… Así. Cuidado, que ahora corta de verdad.', [...cost, { t: 'mejora', k: 'filo', until: G.now + 1 }], { act: 'offer' }); if (s.k === 'vela') return si('Arderá toda la noche. Que te dure el aliento.', [...cost, { t: 'mejora', k: 'vela', until: G.now + 1 }], { act: 'bow' });
      if (s.k === 'cancion') { if (!cupo(R, 'cancion', day) || R.use.cancion) return no('Una al día. Si no, pierde gracia.'); R.use.cancion = 1; return si(`♪ …y bajó del monte ${C.me.name}, con la noche en las botas… ♪ Mañana la sabrán hasta los gatos.`, [...cost, { t: 'fama', n: 2 }], { act: 'cheer' }); }
      if (s.k === 'saber') return si('', [...cost, { t: 'saber' }], { act: 'talk', mood: 'normal' }); if (s.k === 'guia') return G.unseen ? si('Fíjate bien. Aquí… y aquí.', [...cost, { t: 'guia' }], { act: 'point' }) : no('No queda sitio que no conozcas. Tendrías que cobrarme tú a mí.', { act: 'laugh', mood: 'feliz' }); return no('');
    }
    default: return no('', { act: null, mood: null });
  }
}
/** Deja solo efectos conocidos y con números sanos. Es la última puerta antes de tocar la partida. */
export function sanea(fx) {
  const n = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : 0), items = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => VALUE[k] && Number.isFinite(v) && v > 0).map(([k, v]) => [k, clamp(Math.round(v), 1, 40)])); return (Array.isArray(fx) ? fx : []).filter((e) => e && EFECTOS.includes(e.t)).slice(0, 8).map((e) => ({ ...e, ...(e.t === 'trato' ? { v: n(e.v, -5, 6) } : {}), ...(e.t === 'monedas' ? { n: n(e.n, -500, 0) } : {}), ...(e.t === 'fama' ? { n: n(e.n, -3, 2) } : {}), ...(e.t === 'precio' ? { pct: n(e.pct, 0, 12) } : {}), ...(['da', 'quita', 'jornal'].includes(e.t) ? { o: items(e.o) } : {}) }));
}
