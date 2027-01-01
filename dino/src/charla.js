import { tone } from './alma.js';
import { FRASES, HECHO, LE, MIO } from './frases.js';
import { FACTS } from './memoria.js';
import { clamp } from './math.js';

/* Conversación: entiende lo que se escribe y compone la respuesta con la ficha de quien habla, su humor,
   lo que sabe de verdad y cómo le caes. No necesita conexión ni ningún servicio de fuera.
   Aquí no se cambia nada del juego: las acciones salen como propuestas (`do`) y actos.js decide si valen.
   C: { S ficha, rel relación, mood ánimo, K lo que sabe, R registro, hour, day, me {name, sex, mate, armed, hurt}, W mundo, r azar, T charla en curso } */
export const plain = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9? ]/g, ' ').replace(/\s+/g, ' ').trim();
const safe = (t, n = 24) => String(t || '').replace(/[<>{}[\]|%\u0000-\u001f]/g, '').trim().slice(0, n), cap = (t) => t.replace(/^([¿¡«“"\s]*)(\p{L})/u, (_, a, b) => a + b.toUpperCase()), low = (t) => t.replace(/^(\p{L})/u, (a) => a.toLowerCase());

/* ---------- Entender ---------- */
const MALO = '(?:idiota|imbecil|estupid[oa]|gilipollas|cabron|cabrona|capull[oa]|subnormal|desgraciad[oa]|malnacid[oa])', FLOJO = '(?:tont[oa]|payas[oa]|inutil|fe[oa]|rata|cerd[oa]|ladron|ladrona|mentiros[oa]|cobarde|viej[oa]|pesad[oa]|ridicul[oa]|asqueros[oa]|basura)';
/** [intención, peso, patrón]. Gana la de más peso; el saludo se combina con las demás. */
const INTENT = [
  ['amenaza', 7, /\b(te voy a (matar|pegar|romper|partir|rajar|reventar)|voy a (matarte|pegarte|partirte|reventarte)|te (mato|rajo|reviento)|te parto|moriras|esto es un (atraco|robo)|(dame|suelta) (todo )?(el dinero|las monedas|la bolsa)|date por muert|te vas a enterar|o te (mato|pego|arrepentiras))/],
  ['grosero', 6, /\b(sexo|follar|desnud[ao]te?|polla|tetas|culo|puta|puto|zorra|cono)\b/],
  ['insulto', 5.5, new RegExp(`\\b${MALO}\\b|\\b(eres|que|vaya|menudo|menuda|so) (un |una |muy |tan |mas )?${FLOJO}\\b|\\bme das asco|\\bdas (asco|pena)|\\bcalla(te)?\\b|cierra (la boca|el pico)|vete a (paseo|la porra|la mierda|freir)|\\bmierda\\b|^${FLOJO}$`)],
  ['disculpa', 4, /\b(perdon|perdona|perdoname|perdone|lo siento|disculpa|disculpame|disculpe|mis disculpas|me equivoque|no queria ofender)\b/],
  ['raro', 4, /inteligencia artificial|\bia\b|\bbot\b|robot|videojuego|\bnpc\b|programad|eres real|simulacion|internet|\bmovil\b|ordenador|\bconsciente/],
  ['reclutar', 4, /\b(ven(te)? conmigo|unete|acompana(me|rme)|vienes conmigo|quieres venir|te vienes|sigueme|se mi compan|vamos juntos|viaj(ar|amos|as|a) conmigo|ven con(migo| nosotros))/],
  ['contratar', 3.6, /\b(te contrato|contratar(te|me)?|contrato\b|tus servicios|que servicios|cuanto cobras|trabaj(ar|as|a|arias|aria|ad) para mi|necesito (un|una) (guardia|escolta|guia|curander[oa]|carpinter[oa]))/],
  ['irse', 4.2, /\b(ya puedes (irte|marcharte)|vuelve a (tu )?casa|vete a casa|te puedes ir)\b/],
  ['promesa', 3.6, /\b(te (lo )?prometo|prometo|te doy mi palabra|te traere|volvere|vuelvo (manana|pronto)|te lo juro)\b/],
  ['rebaja', 3.7, /\b(rebaja\w*|descuento|mas barat[oa]|muy car[oa]|demasiado car[oa]|hazme (un )?(buen )?precio|haces precio|regate\w+|por menos)\b/],
  ['regalo', 3.3, /\b(te (regalo|doy|he traido|traigo)|es para ti|un regalo|aqui tienes|quedatel[oa])\b/],
  ['vender', 3.2, /\b(vender(te|lo|la)?|vendo|me compras|te vendo|compras)\b/],
  ['comprar', 3.1, /\b(comprar(te|lo|la)?|que vendes|vendes|en venta|a la venta|ver (el )?(genero|mercancia|puesto)|que tienes( hoy)?\??$)/],
  ['precio', 2.8, /\b(cuanto (vale|cuesta|es|pides)|que precio|a cuanto)\b/],
  ['recuerdo', 3.5, /\b(te acuerdas( de mi)?|me recuerdas|me conoces|sabes quien soy|nos conocemos|que sabes de mi|que (piensas|opinas) de mi|te caigo|somos amig[oa]s|confias en mi|te fias de mi)\b/],
  ['ayuda', 3.2, /\b(necesitas? (algo|ayuda|una mano)|(te|os|le) (puedo )?ayud(o|ar|amos)|puedo ayudar(te|os|le)?|trabajo para mi|hay (algun )?(trabajo|encargo|faena)|tienes (algun )?(trabajo|encargo|mision)|encargos?|mision(es)?|que puedo hacer por)\b/],
  ['ayudame', 3.1, /\b(necesito (tu |de tu |vuestra )?ayuda|me (puedes )?ayud(as|ar)|ayudame|echame una mano|socorro|estoy herid[oa]|me duele|curame)\b/],
  ['pide', 3, /\b(me das|dame|regalame|prestame|me (dejas|prestas)|necesito (dinero|monedas|comida|agua|madera|hierro|flechas|vendas)|tienes algo para mi)\b/],
  ['secreto', 3.2, /secreto|que ocultas|que escondes|confiesa|que nadie sep/],
  ['miedo', 3.1, /(que|a que|de que).{0,14}(miedo|temes|asusta)|tienes miedo|te da miedo|tus miedos/],
  ['familia', 3.2, /\btus? (familia|madre|padre|padres|herman[oa]s?|hij[oa]s?|marido|mujer|pareja|espos[oa]|abuel[oa]s?|ti[oa]s?)\b|tienes (hijos|hermanos|familia|pareja|hijas|hermanas)|estas casad[oa]|vives sol[oa]/],
  ['amor', 3.3, /\b(te (quiero|amo)|me gustas|casate|casarme contigo|un beso|besame|mi amor|salir conmigo|tienes novi[oa])\b/],
  ['meta', 3, /que es lo que (mas )?(quieres|deseas|buscas|te gustaria)|que (quieres|te gustaria|deseas|esperas) (de la vida|hacer|ser|conseguir|lograr)|^(y )?que (quieres|buscas|deseas)\??$|\btus? (suenos?|metas?|objetivos?|planes?|deseos?|ilusion(es)?)\b/],
  ['pasado', 3, /de donde (eres|vienes|sales)|donde naciste|\btu (historia|pasado|vida|infancia)\b|hablame de ti|cuentame (algo )?(de|sobre) ti|llevas mucho|siempre has vivido|naciste aqui/],
  ['nombre', 3, /como te llamas|\btu nombre\b|quien eres|con quien hablo/],
  ['oficio', 2.9, /a que te dedicas|en que trabajas|de que trabajas|\btu (trabajo|oficio)\b|que haces( aqui| por aqui)?\??$|que haces (tu )?(todo el dia|normalmente)/],
  ['estado', 2.7, /como (estas|te va|andas|te encuentras|va (eso|todo|el dia|la cosa))|que tal|estas bien|que te pasa|te pasa algo|por que estas/],
  ['manda', 3.1, /quien (manda|gobierna|reina|es el rey|es la reina|dirige)|\bel rey\b|\bla reina\b|el trono/],
  ['guerra', 3, /\bguerra\b|ejercito|batalla|frontera|hay paz/],
  ['noticias', 2.95, /que (mas )?se (cuenta|dice|comenta|oye)|novedad|noticia|rumor|que ha pasado|que (pasa|ocurre|sucede)\b|(algo|que hay)( de)? nuevo|cotilleo|chisme|que has oido/],
  ['hora', 3, /que hora|que dia es|es tarde\?/],
  ['comida', 3, /donde (puedo |se puede |se )?(comer|come|cenar|dormir|duerme|beber|descansar)|\bposada\b|\btaberna\b|tengo (mucha |mucho )?(hambre|sed|sueno)|algo de comer|una cama/],
  ['lugar', 2.8, /donde (esta|queda|hay|puedo|encuentro|vive)|como (llego|se llega|voy)|por donde|que hay (cerca|por aqui|alrededor)|esta lejos|camino (a|de|hacia) /],
  ['dragones', 2.6, /dragon|escama/], ['bruma', 2.6, /\bbruma\b|\bniebla\b/], ['fieras', 2.6, /\blobos?\b|\bfieras?\b|\bbestias?\b|\bosos?\b|animales|monstruo|peligro/], ['clima', 2.3, /que tiempo|va a llover|llueve|lluvia|tormenta|\bnieve\b|\bfrio\b|\bcalor\b/],
  ['broma', 2.9, /\bchiste|una broma|hazme reir|algo (gracioso|divertido)/], ['halago', 2.8, /\beres (muy |tan |un |una |el |la )?(guap|genial|mejor|increible|maj[oa]|amable|buen|fantastic|encantador|valiente|list[oa])|me caes (muy )?bien|buen trabajo|te admiro|me gusta tu |que bien (lo|te)|eres de fiar/], ['risa', 1.7, /\b(ja(ja)+\w*|je(je)+|jaj\w*|que risa|me parto)\b/],
  ['gracias', 2.4, /\bgracias\b|te lo agradezco|muy amable/], ['porque', 2.2, /^(y )?(eso )?por ?que\b|^y eso\??$/], ['mas', 2.2, /cuentame mas|que mas|^sigue|y (luego|entonces|despues)\??$|algo mas/], ['tambien', 2.2, /^y (tu|usted)\??$|^y a ti\??$/],
  ['despedida', 2.6, /\b(adios|hasta (luego|pronto|manana|otra|la vista)|nos vemos|me (voy|marcho|tengo que ir)|chao|chau|cuidate|que te vaya bien)\b/], ['saludo', 1, /\b(hola|holi|buenas|buenos dias|buen dia|saludos|ey|hey)\b/],
  ['si', 1.5, /^(si|claro|vale|ok|okey|por supuesto|de acuerdo|venga|bueno|perfecto|genial|exacto|cierto|asi es|trato hecho|hecho)\b/], ['no', 1.5, /^(no|nunca|jamas|para nada|que va|ni hablar|mejor no|todavia no|ahora no|prefiero no)\b/],
];
const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20 };
/** Palabras con las que se nombra cada género. */
const ITEM = { wood: 'madera|lena|troncos?', stone: 'piedras?', fiber: 'fibras?', ore: 'hierros?|mineral(es)?', hide: 'cueros?|pieles|piel', scale: 'escamas?', crystal: 'cristal(es)?', herb: 'hierbas?', brick: 'ladrillos?', tile: 'tejas?', glass: 'vidrios?', steel: 'acero', wheat: 'trigo', spice: 'especias?', bread: 'pan(es)?', berry: 'bayas?', cooked: 'carne asada', meat: 'carne', fishc: 'pescado asado', fish: 'pescados?|peces', stew: 'guisos?', egg: 'huevos?', water: 'agua', bandage: 'vendas?', antidote: 'antidotos?', arrow: 'flechas?', filter: 'filtros?' }, ITEMRE = Object.entries(ITEM).map(([k, p]) => [k, new RegExp(`\\b(${p})\\b`)]);
/** Sitios del pueblo por su nombre corriente. */
const SITIO = [['posada', /posada|taberna|dormir|cenar|comer|beber|cama|descansar/], ['herreria', /herrer|forja|fragua/], ['mercado', /mercado|puesto|tienda|comprar|mercader/], ['santuario', /santuario|templo|iglesia|monje/], ['concejo', /concejo|ayuntamiento|escritura/], ['pozo', /pozo|fuente/], ['puerta', /puerta|salida|entrada/], ['establo', /establo|cuadra/], ['molino', /molino/], ['castillo', /castillo|palacio|alcazar/]];
const STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'aldea', 'ciudad', 'paso', 'cueva', 'pena', 'puerto', 'villa', 'san', 'gran']);
/** Qué ha querido decir. W aporta los nombres que existen en este mundo. */
export function understand(text, W = {}) {
  const raw = String(text).slice(0, 160), p = plain(raw), q = raw.includes('?') || /^(que|quien|como|donde|cuando|cuanto|por que|cual)\b/.test(p), t = p.replace(/\?/g, '').trim(), hit = []; for (const [id, w, re] of INTENT) { const m = p.match(re); if (m) hit.push([id, w + Math.min(0.4, m[0].length * 0.012)]); } hit.sort((a, b) => b[1] - a[1]);
  const u = { raw, p: t, q, hello: hit.some((h) => h[0] === 'saludo'), who: null, place: null, item: null, n: null, site: null }; for (const [k, re] of ITEMRE) if (re.test(t)) { u.item = k; break; } { const m = t.match(/\b(\d{1,4})\b/); if (m) u.n = clamp(+m[1], 1, 999); else for (const w of t.split(' ')) if (NUM[w] > 1) { u.n = NUM[w]; break; } }
  const words = new Set(t.split(' ')); for (const g of W.people || []) if (words.has(plain(g.name).split(' ')[0]) && plain(g.name).length > 2) { u.who = g.id; break; } if (!u.who) for (const l of W.ties || []) { const w = plain(l.d).replace(/^mi /, ''); if (w.length > 3 && !w.includes(' ') && new RegExp(`\\btus? ${w}s?\\b`).test(t)) { u.who = l.id; break; } }
  let best = 0; for (const g of W.places || []) { const key = plain(g.name).split(' ').filter((w) => w.length > 3 && !STOP.has(w)); if (!key.length) continue; const n = key.filter((w) => words.has(w)).length / key.length; if (n > best && n >= 0.6) { best = n; u.place = g.id; } } for (const [k, re] of SITIO) if (re.test(t)) { u.site = k; break; }
  let L = hit.filter((h) => h[0] !== 'saludo'); if (L[0]?.[0] === 'disculpa' && L.length > 1 && q) L.shift(); if (L[0]?.[0] === 'si' && L.length > 1) L.shift(); if (L[0]?.[0] === 'no' && L.length > 1) L.shift(); u.i = L[0]?.[0] || (u.hello ? 'saludo' : null); u.k = L[0]?.[1] || (u.hello ? 1 : 0);
  if (u.who && (!u.i || u.k < 3 || ['lugar', 'noticias', 'familia'].includes(u.i))) u.i = 'gente'; else if (u.place && (!u.i || u.k < 2.9)) u.i = 'lugar'; else if (u.item && !u.i) u.i = 'cosa'; if (!u.i && /quien es|conoces a|que (opinas|piensas) de|hablame de|que sabes de/.test(p)) u.i = 'nadie'; u.i ||= 'nada'; return u;
}

/* ---------- Componer ---------- */
const H12 = ['doce', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once'];
export function hourWords(h) { let i = Math.floor(h), m = (h - i) * 60, t = ''; if (m >= 52) i++; else if (m >= 38) { i++; t = ' menos cuarto'; } else if (m >= 22) t = ' y media'; else if (m >= 8) t = ' y cuarto'; i %= 24; return `${i % 12 === 1 ? 'la' : 'las'} ${H12[i % 12]}${t} de la ${i < 6 ? 'madrugada' : i < 13 ? 'mañana' : i < 21 ? 'tarde' : 'noche'}`; }
export const hello = (h) => (h >= 6 && h < 13.5 ? 'Buenos días' : h >= 13.5 && h < 20.5 ? 'Buenas tardes' : 'Buenas noches');
const NUMW = ['ninguna', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'], many = (n) => (n === 1 ? 'una fiera' : `${NUMW[n] || (n < 20 ? 'una docena larga de' : 'un sinfín de')} fieras`), hashK = (k, i) => { let h = 5; for (const c of k) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs((h * 64 + i) | 0) % 1e8; };
/** Condición de una frase. */
function meets(c, C) {
  const m = c.match(/^([a-z]+)(>=|<=|>|<|=)?(.*)$/i); if (!m) return false; const [, k, op, v] = m, t = C.S.t; let x; if (t[k] !== undefined) x = t[k]; else if (k === 'rel') x = C.rel.rank; else if (k === 'dias') x = C.gone; else if (op === '=') return { rol: C.S.oficio, clase: C.S.clase, reino: C.S.reino, animo: C.mood?.id }[k] === v; else return !!{ noche: C.night, lluvia: C.rain > 0.3 && !C.storm, tormenta: C.storm, armado: C.me.armed, herido: C.me.hurt, dragon: C.me.mate, nombre: C.known, met: C.rel.met, hoy: C.today }[k];
  const n = +v; return op === '>' ? x > n : op === '<' ? x < n : op === '>=' ? x >= n : op === '<=' ? x <= n : x === n;
}
/** Elige una frase que encaje y que esa persona no haya dicho hace poco. Las más concretas pesan más. */
export function choose(k, C) {
  const L = (FRASES[k] || []).filter((f) => f.c.every((c) => meets(c, C))); if (!L.length) return null; const said = C.R.said, fresh = L.filter((f) => !said.includes(hashK(k, f.i))), pool = fresh.length ? fresh : [...L].sort((a, b) => said.lastIndexOf(hashK(k, a.i)) - said.lastIndexOf(hashK(k, b.i))).slice(0, 1); let s = 0; const w = pool.map((f) => (s += 1 + 1.8 * f.c.length)), x = C.r() * s, f = pool[w.findIndex((q) => x < q)] || pool[0]; said.push(hashK(k, f.i)); while (said.length > 24) said.shift(); return f.t;
}
const swap = (t, C) => tone(t, C.S.sex, C.me.sex).replace(/<([^<>|]*)\|([^<>|]*)>/g, (_, a, b) => (C.S.voz.usted ? b : a));
const VALUES = {
  h: (C) => hello(C.hour), n: (C) => safe(C.me.name, 18), y: (C) => C.S.nombre, Y: (C) => `${C.S.nombre}${C.S.casa ? ' ' + C.S.casa : ''}`, p: (C) => C.S.hogar, b: (C) => C.S.pasado, m: (C) => low(C.S.meta), M: (C) => cap(C.S.meta), v: (C) => low(C.S.motivo), V: (C) => cap(C.S.motivo), s: (C) => C.S.secreto, w: (C) => C.mood?.why || 'el día', W: (C) => cap(C.mood?.why || 'el día'), A: (C) => C.S.voz.adios[(C.r() * C.S.voz.adios.length) | 0], g: (C) => Math.round(C.gone), k: (C) => hourWords(C.hour), K: (C) => cap(hourWords(C.hour)), R: (C) => C.W.ruler || 'el concejo', Q: (C) => C.W.now || '', E: (C) => C.W.war || 'los vecinos',
};
/** Sustituye las marcas de una frase. X: valores propios de esta respuesta. */
export function fill(t, C, X = {}) {
  t = t.replace(/%d1/g, () => C.S.miedo[0]).replace(/%D1/g, () => cap(C.S.miedo[0])).replace(/%D2/g, () => cap(C.S.miedo[1])).replace(/%([A-Za-z])/g, (_, k) => (X[k] !== undefined ? X[k] : VALUES[k] ? VALUES[k](C) : '')); return cap(swap(t, C).replace(/\s+/g, ' ').replace(/ ([.,?!])/g, '$1').trim());
}
/** Quien habla poco se queda en la primera frase; quien habla mucho, no. */
function cut(t, S) { const L = t.match(/[^.!?…]+[.!?…]+[»)]?\s*/g); if (!L) return t; const max = [78, 135, 240][clamp(S.voz.largo, 1, 3) - 1]; let o = '', full = 0; for (const s of L) { if (full && (o + s).trim().length > max) break; o += s; if (s.trim().length > 14) full++; } return o.trim(); }
export const line = (k, C, X) => { const f = choose(k, C); return f ? fill(f, C, X) : ''; };

/* ---------- Hechos ---------- */
const artOf = (n) => (n ? low(n) : 'eso');
/** Cuenta un hecho desde el punto de vista de quien habla y de cómo se enteró. */
export function tell(k, C) {
  const f = k.f, own = !f.by, W = C.W; if (k.how === 'mio') { const L = MIO[f.t]; if (!L) return ''; return fill(L[(C.r() * L.length) | 0], C, { N: artOf(f.n) }); }
  const T = (['familia', 'amistad'].includes(k.how) && k.via === f.s && LE[f.t]) || HECHO[f.t]; if (!T) return ''; const sub = f.s ? W.nameOf?.(f.s) || 'alguien' : 'alguien', X = { s: sub, N: ['casa', 'pueblo', 'corona', 'cueva', 'poblacion'].includes(f.t) ? f.n : artOf(f.n), l: W.placeName?.(f.p) || 'estas tierras', q: many(k.q || 1) }, c = low(own ? fill(T, C, X) : fill(T.replace(/<([^<>|]*)\|([^<>|]*)>/g, '$2'), C, X)), who = own ? '' : `${safe(f.by, 18)} `, world = FACTS[f.t].mundo, body = world ? c : own ? c : who + c, tie = (C.ties || []).find((t) => t.id === k.via), pick = (...L) => L[(C.r() * L.length) | 0];
  if (k.how === 'vio') return cap(pick(`Vi cómo ${body}.`, `Estaba delante cuando ${body}.`)); if (k.how === 'familia' || k.how === 'amistad') return cap(pick(`Me contó ${tie?.d || 'alguien de casa'} que ${body}.`, `Dice ${tie?.d || 'mi gente'} que ${body}.`)); if (k.how === 'pueblo') return cap(pick(`Se comenta en el pueblo que ${body}.`, `Aquí se dice que ${body}.`)); return cap(pick(`Llegó un rumor: que ${body}. Vete a saber.`, `De lejos cuentan que ${body}. Lo creo a medias.`));
}
const fresh = (C) => C.K.filter((k) => !C.R.said.includes(hashK('f', k.f.i)) && (k.f.by || !FACTS[k.f.t].mundo || C.W.town?.id === k.f.p)), mark = (C, k) => { C.R.said.push(hashK('f', k.f.i)); while (C.R.said.length > 24) C.R.said.shift(); };

/* ---------- Saludar y despedirse ---------- */
const asks = (t, T) => { T.asked = /De dónde|de lejos\?|Barco o camino/.test(t) ? 'origen' : /¿Y (tú|usted)\?|¿Nombre y|(Dime|Dígame) un nombre/.test(t) ? 'nombre' : null; };
export function greet(C) {
  const { R, rel, T } = C, about = fresh(C).filter((k) => !k.f.by && !FACTS[k.f.t].mundo); let t, act = 'wave', mood = null; const malo = about.find((q) => (q.f.t === 'golpe' || q.f.t === 'amenaza') && q.how !== 'lejos' && q.sal > 0.1);
  if (malo && !(rel.met && rel.rank < 0)) { mark(C, malo); t = line('infamia', C, { f: tell(malo, C) }); C.known = C.known || malo.how !== 'pueblo'; act = C.S.t.valentia < 0.4 ? 'cower' : 'shake'; mood = C.S.t.valentia < 0.4 ? 'asustado' : 'enfadado'; asks(t, T); return { text: t, act, mood, do: [], chips: chips(C) }; }
  if (!rel.met) { const k = about.find((q) => ['vio', 'familia', 'amistad', 'pueblo'].includes(q.how) && q.sal > 0.12); if (k) { mark(C, k); t = line('fama', { ...C, me: C.me }, { f: tell(k, C) }); C.known = k.how !== 'pueblo' || k.f.t !== 'caida'; } else t = line('hola0', C); }
  else { t = line('hola1', C); const k = about.find((q) => q.sal > 0.16); if (k && !(rel.rank < 0 && FACTS[k.f.t].w > 0)) { mark(C, k); t += ' ' + tell(k, C); } else if (R.notes.length && C.r() < 0.4 && rel.rank >= 0) t += ` ${fill('¿Qué tal por %x?', C, { x: safe(R.notes[R.notes.length - 1].x, 40) })}`; }
  const e = C.W.event; if (e && !e.good && C.W.home && C.r() < 0.45 && !R.said.includes(hashK('e', e.key ? e.key.length + e.id.length : 1))) { R.said.push(hashK('e', e.key ? e.key.length + e.id.length : 1)); t = `${t.split(/(?<=[.!?])\s/)[0]} ${e.say}`; mood = 'triste'; }
  asks(t, T); if (rel.rank <= -2) { act = C.S.t.valentia < 0.4 ? 'cower' : 'shake'; mood = C.S.t.valentia < 0.4 ? 'asustado' : 'enfadado'; } else if (rel.rank < 0) { act = 'talk'; mood = 'receloso'; } else if (rel.rank >= 3) { act = 'wave'; mood = 'feliz'; } else if (C.S.t.sociabilidad < 0.38) act = 'nod'; else if (C.S.clase === 'noble') act = 'bow'; else if (C.S.t.desconfianza > 0.62 && rel.rank < 2) { act = 'nod'; mood = 'receloso'; }
  return { text: t, act, mood, do: [], chips: chips(C) };
}
export const bye = (C) => ({ text: line('adios', C), act: C.rel.rank < 0 ? 'talk' : 'wave', mood: C.rel.rank >= 2 ? 'feliz' : null, do: [], end: true });
/** Lo que se le oye al pasar, sin pararse. */
export const bark = (C) => { const t = line(C.rel.met ? 'paso1' : 'paso0', C); return { text: t.length > 64 ? t.slice(0, 62) + '…' : t, act: C.rel.rank < 0 ? null : 'wave' }; };

/* ---------- Contestar ---------- */
const GEST = { gracias: 'bow', risa: 'laugh', broma: 'laugh', si: 'nod', no: 'shake', insulto: 'shake', amenaza: 'cower', lugar: 'point', comida: 'point', manda: 'point', nada: 'shrug', raro: 'shrug', nadie: 'shake', secreto: 'think', pasado: 'talk', promesa: 'nod', despedida: 'wave' }, MOOD = { insulto: 'enfadado', amenaza: 'asustado', risa: 'feliz', broma: 'feliz', halago: 'feliz', gracias: 'feliz', bruma: 'receloso', fieras: 'receloso', guerra: 'triste', secreto: 'receloso', dragones: 'sorprendido', promesa: 'feliz', disculpa: 'normal', amor: 'sorprendido' };
const where = (C, id) => { const z = C.W.where?.(id); return z ? `A estas horas andará ${z}.` : ''; };
export function compass(dx, dz) { const a = (Math.atan2(-dx, dz) * 180) / Math.PI, i = Math.round(((a + 360) % 360) / 45) % 8; return ['al norte', 'al nordeste', 'al este', 'al sudeste', 'al sur', 'al sudoeste', 'al oeste', 'al noroeste'][i]; }
export const far = (d) => (d < 90 ? 'aquí al lado' : d < 950 ? `a unos ${Math.round(d / 50) * 50} metros` : `a unos ${(Math.round(d / 500) / 2).toString().replace('.', ',')} km`);
/** Responde a lo que se ha dicho. Devuelve texto, gesto, cara, propuestas y sugerencias. */
export function reply(u, C) {
  const { S, rel, W, R, T } = C, out = { act: GEST[u.i] || 'talk', mood: MOOD[u.i] || null, do: [], text: '' }, say = (k, X) => line(k, C, X), prop = (a, o = {}) => out.do.push({ a, ...o }), here = W.pos || { x: 0, z: 0 }; let i = u.i;
  /* Lo que se contesta a una pregunta suya. */
  if (T.asked && ['nada', 'si', 'no', 'lugar', 'saludo', 'cosa', 'pasado'].includes(i) && !(u.q && i === 'lugar')) {
    const a = T.asked; T.asked = null; if (/prefiero no|no te (importa|lo digo)|que mas da|es cosa mia/.test(u.p)) { out.text = say('r-callado'); out.chips = chips(C); return out; }
    if (a === 'origen' && i !== 'saludo') { const m = u.raw.match(/(?:vengo|soy|vivo|llego)?\s*\b(del?|la|las|los|el|en)\b\s+([\p{L} ]{3,28})/iu), x = u.place ? W.placeName?.(u.place) : m ? safe(m[2], 28).trim() : ''; if (x) { R.notes.push({ x, at: C.now || 0 }); while (R.notes.length > 5) R.notes.shift(); } out.text = say('r-origen'); out.act = 'nod'; prop('trato', { v: 0.6 }); out.chips = chips(C); return out; }
    if (a === 'nombre' && i !== 'saludo') { C.known = true; out.text = say('r-nombre'); out.act = 'nod'; prop('trato', { v: 0.6 }); out.chips = chips(C); return out; }
  }
  T.asked = null; T.n = (T.n || 0) + 1; if (i === T.last && ['estado', 'nombre', 'oficio', 'hora'].includes(i) && S.t.paciencia < 0.4) { out.text = 'Eso ya te lo he dicho.'; out.text = S.voz.usted ? 'Eso ya se lo he dicho.' : out.text; out.mood = 'enfadado'; out.chips = chips(C); return out; }
  if (i === 'porque') i = T.last === 'meta' || T.last === 'motivo' ? 'motivo' : T.last === 'miedo' ? 'miedo' : T.last === 'estado' ? 'estado' : 'mas'; if (i === 'mas') i = { meta: 'motivo', pasado: 'meta', oficio: 'pasado', nombre: 'oficio', noticias: 'noticias', familia: 'pasado' }[T.last] || 'mas'; if (i === 'tambien') i = { estado: 'estado', nombre: 'nombre', pasado: 'pasado', meta: 'meta', miedo: 'miedo' }[T.last] || 'estado';
  switch (i) {
    case 'saludo': { const k = fresh(C)[0]; out.text = T.n < 2 ? say('hola2') : !k ? say('hola1') : `${hello(C.hour)}. ${tell(k, C)}`; if (k && T.n >= 2) mark(C, k); out.act = 'wave'; asks(out.text, T); break; }
    case 'nombre': case 'oficio': case 'motivo': case 'secreto': case 'miedo': case 'halago': case 'gracias': case 'amor': case 'grosero': case 'raro': case 'si': case 'no': case 'mas': case 'clima': case 'hora': case 'bruma': case 'fieras': case 'dragones': case 'manda': out.text = say(i); if (i === 'nombre') asks(out.text, T); if (i === 'halago' && rel.rank >= 0) prop('halago'); if (i === 'grosero') prop('trato', { v: -1.5 }); if (i === 'secreto' && rel.rank >= 3) out.act = 'talk'; if (i === 'dragones' && !C.me.mate) out.mood = S.t.curiosidad > 0.6 ? 'sorprendido' : S.t.valentia < 0.4 ? 'asustado' : 'receloso'; break;
    case 'pasado': case 'meta': out.text = say(i); prop('trato', { v: 0.5 }); break;
    case 'estado': out.text = say('animo-' + (C.mood?.id || 'calma')) || say('animo-calma'); out.mood = { alegria: 'feliz', alivio: 'feliz', preocupacion: 'triste', tristeza: 'triste', miedo: 'asustado', enfado: 'enfadado', sorpresa: 'sorprendido', cansancio: 'cansado' }[C.mood?.id] || 'normal'; prop('trato', { v: 0.5 }); break;
    case 'broma': out.text = S.t.humor < 0.36 && C.r() < 0.6 ? say('serio') : say('chiste'); if (S.t.humor < 0.36) { out.act = 'shake'; out.mood = 'normal'; } break;
    case 'risa': out.text = say('risa'); if (S.t.humor < 0.36) out.act = 'shrug'; break;
    case 'insulto': out.text = say('insulto'); prop('insulto'); if (S.t.humor > 0.66 && S.t.paciencia > 0.5) out.mood = 'receloso'; if (S.t.valentia < 0.36) out.mood = 'triste'; break;
    case 'amenaza': out.text = say('amenaza'); prop('amenaza'); if (S.t.valentia > 0.6) { out.act = 'point'; out.mood = 'enfadado'; } break;
    case 'disculpa': { const bad = C.K.some((k) => k.how === 'mio' && FACTS[k.f.t].w < 0); out.text = say(bad ? 'perdon' : 'perdon0'); out.act = 'nod'; if (bad) prop('disculpa'); break; }
    case 'familia': { const L = (C.ties || []).filter((t) => t.k === 'familia'); if (!L.length) out.text = say('sin-familia'); else if (S.t.desconfianza > 0.66 && rel.rank < 1) out.text = fill('¿Por qué <preguntas|pregunta> por mi familia?', C); else { const n = L.slice(0, 3).map((t) => `${t.d.replace(/^mi /, '')} ${W.nameOf?.(t.id) || ''}`.trim()), list = n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0]; out.text = `Están mi ${list}. ${where(C, L[0].id).replace('A estas horas andará', `A estas horas ${W.nameOf?.(L[0].id)} andará`)}`.replace(/^Están mi ([^,y]+)\./, 'Tengo a mi $1.'); prop('trato', { v: 0.6 }); } break; }
    case 'gente': { const g = (W.people || []).find((q) => q.id === u.who), t = (C.ties || []).find((q) => q.id === u.who); if (!g) { out.text = say('nadie'); break; } if (g.id === S.id) { out.text = say('nombre'); break; } const X = { u: g.name, t: t?.d || '', z: where(C, g.id) }; out.text = say('lazo-' + (t?.k || 'nada'), X); if (/dónde|donde/.test(u.p) || u.q) prop('marca', { person: g.id }); break; }
    case 'nadie': out.text = say('nadie'); break;
    case 'recuerdo': {
      if (!rel.met && !rel.about) { out.text = fill(C.r() < 0.5 ? 'No, lo siento. ¿Debería?' : 'Es la primera vez que hablamos, que yo sepa.', C); break; } const L = C.K.filter((k) => !k.f.by && !FACTS[k.f.t].mundo).slice(0, Math.min(2, S.voz.largo)), a = rel.met ? fill(C.known ? 'Claro. <Eres|Es> %n.' : 'La cara sí. El nombre no me lo <has|ha> dicho.', C) : fill('Hablar no hemos hablado, pero algo sé.', C); for (const k of L) mark(C, k);
      out.text = [a, ...L.map((k) => tell(k, C)), L.length > 1 ? '' : fill(rel.rank >= 4 ? 'Pondría la mano en el fuego por <ti|usted>.' : rel.rank === 3 ? 'Me <caes|cae> bien. De verdad.' : rel.rank === 2 ? 'Me <caes|cae> bien.' : rel.rank < 0 ? 'Y no me fío de <ti|usted>.' : 'Aún nos estamos conociendo.', C)].filter(Boolean).join(' '); out.act = rel.rank < 0 ? 'shake' : 'nod'; out.mood = rel.rank >= 2 ? 'feliz' : rel.rank < 0 ? 'receloso' : 'normal'; out.whole = true; break;
    }
    case 'noticias': {
      const e = W.event, L = fresh(C).filter((k) => k.f.by || FACTS[k.f.t].mundo || k.how !== 'mio'), o = []; if (e && W.home) o.push(['e', e.say]); if (L[0]) o.push(['f', L[0]]); const q = W.rumor?.(S, C.r); if (q) o.push(['r', q]); if (W.war) o.push(['g']); const s = o.length ? o[Math.floor(C.r() * Math.min(o.length, 1 + (T.news || 0) + (o[0][0] === 'e' ? 0 : 1)))] : null; T.news = (T.news || 0) + 1;
      if (!s) out.text = say('tranquilo'); else if (s[0] === 'e') { out.text = s[1]; if (!e.good) prop('suceso'); } else if (s[0] === 'f') { mark(C, s[1]); out.text = tell(s[1], C); } else if (s[0] === 'g') out.text = say('guerra1'); else { out.text = `${C.S.radio > 2500 ? 'Lo he visto con mis ojos' : 'Lo contó un viajero'}: en ${q.name}, ${low(q.n)}. ${q.say}`; prop('marca', { place: q.id }); } out.act = 'talk'; break;
    }
    case 'guerra': out.text = say(W.war ? 'guerra1' : 'guerra'); break;
    case 'comida': { const n = W.near?.('posada'); out.text = n ? fill(`En ${n.n || 'la posada'}, ${n.dir}, ${far(n.d)}. <Di|Diga> que <vas|va> de mi parte.`, C) : 'Posada no hay. Junto al fuego siempre queda algo caliente.'; if (n) prop('marca', { x: n.x, z: n.z, n: n.n || 'La posada' }); if (rel.rank >= 3) prop('favor', { quiet: true }); break; }
    case 'lugar': {
      const g = u.place && (W.places || []).find((q) => q.id === u.place), s = !g && u.site && W.near?.(u.site); if (g) { const d = Math.hypot(g.x - here.x, g.z - here.z); if (d > S.radio) { out.text = say('lejos', { N: g.name }); out.act = 'shrug'; } else { out.text = `${g.name} queda ${compass(g.x - here.x, g.z - here.z)}, ${far(d)}. ${g.tip || ''}`.trim(); prop('marca', { place: g.id }); } }
      else if (s) { out.text = `${cap(s.n)}: ${compass(s.x - here.x, s.z - here.z)}, ${far(s.d)}.`; prop('marca', { x: s.x, z: s.z, n: s.n }); }
      else { const L = (W.places || []).map((q) => [q, Math.hypot(q.x - here.x, q.z - here.z)]).filter(([q, d]) => d > 60 && d < S.radio && q.id !== W.town?.id).sort((a, b) => a[1] - b[1]), q = L[(T.n + S.edad) % Math.min(3, L.length || 1)]; if (!q) out.text = say('lejos', { N: 'eso' }); else { out.text = `Cerca <tienes|tiene> ${q[0].name}: ${compass(q[0].x - here.x, q[0].z - here.z)}, ${far(q[1])}. ${q[0].tip || ''}`; out.text = fill(out.text, C); prop('marca', { place: q[0].id }); } } break;
    }
    case 'cosa': { const G = W.goods, N = W.itemName?.(u.item) || u.item; out.text = say(G?.makes?.includes(u.item) ? 'sobra' : G?.needs?.includes(u.item) ? 'falta' : 'cosa', { N: low(N) }); break; }
    case 'comprar': case 'vender': case 'precio': if (W.trades) { out.text = fill(i === 'vender' ? '<Enséñame|Enséñeme> qué <traes|trae>.' : i === 'precio' ? 'Depende del día. <Míralo|Mírelo>.' : 'Esto es lo que hay hoy.', C); prop('comercio'); } else { const n = W.near?.('mercado'); out.text = say('novende', { T: n ? `${cap(n.n)} está ${compass(n.x - here.x, n.z - here.z)}.` : '' }); out.act = n ? 'point' : 'shrug'; } break;
    case 'rebaja': prop('rebaja'); break;
    case 'regalo': prop('regalo', { item: u.item }); break;
    case 'pide': out.text = ''; prop('favor', { item: u.item }); break;
    case 'ayudame': if (C.me.hurt && S.oficio === 'sanador') prop('contratar', { k: 'curar' }); else if (rel.rank >= 3) prop('favor'); out.text = say('ayuda1'); break;
    case 'ayuda': prop('encargo'); break; case 'reclutar': prop('reclutar'); break; case 'irse': prop('despedir'); break; case 'contratar': prop('contratar', {}); break;
    case 'promesa': prop('promesa', { item: u.item, n: u.n }); break;
    case 'despedida': return { ...bye(C) };
    default: out.text = say('nada');
  }
  T.last = i; if (out.text && !out.whole) out.text = cut(out.text, S); if (out.text && C.r() < 0.12 && T.n > 1 && !out.whole && S.voz.mul.length && !['insulto', 'amenaza', 'despedida', 'hora'].includes(i)) out.text = `${S.voz.mul[(C.r() * S.voz.mul.length) | 0]}… ${/^[¿¡]/.test(out.text) || out.text.startsWith(S.nombre) ? out.text : low(out.text)}`;
  if (['sorprendido'].includes(out.mood) && C.r() < 0.12) out.text = `¡${S.voz.jura[(C.r() * S.voz.jura.length) | 0]}! ${out.text}`; out.chips = chips(C); return out;
}
/** Sugerencias para tocar en vez de escribir. */
export function chips(C) {
  const { T, rel, W, S } = C, L = []; if (T.asked === 'origen') return ['De muy lejos', 'De la costa', 'Prefiero no decirlo']; if (T.asked === 'nombre') return [`Me llamo ${safe(C.me.name, 16)}`, 'Prefiero no decirlo']; if (T.last === 'meta') L.push('¿Por qué?'); if (T.last === 'insulto' || C.K.some((k) => k.how === 'mio' && FACTS[k.f.t].w < 0 && k.live > 0.3)) L.push('Lo siento'); if (W.event && !W.event.good && T.last !== 'noticias') L.push('¿Qué ocurre aquí?');
  const pool = rel.met ? ['¿Cómo estás?', '¿Qué se cuenta?', '¿Te acuerdas de mí?', '¿Qué es lo que quieres?', '¿Tienes familia?', 'Cuéntame un chiste'] : ['¿Cómo te llamas?', '¿A qué te dedicas?', '¿Qué hay cerca?', '¿De dónde eres?']; if (rel.rank >= 3) pool.push('Cuéntame un secreto'); pool.push('¿Has visto algún dragón?', '¿Quién manda aquí?'); const off = ((T.n || 0) * 2 + S.edad) % pool.length; for (let i = 0; i < pool.length && L.length < 4; i++) { const q = pool[(off + i) % pool.length]; if (!(T.used || []).includes(q)) L.push(q); } return L;
}
