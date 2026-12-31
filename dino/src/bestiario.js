import { COLS, LAMINAS } from './retratos.js';
import { BIOMES } from './places.js';
import { DIETA, FAM, HORA, SEASONS, TRATO, season } from './fauna.js';
import { BREATHS, FLY, GIFTS, NATURE } from './drake.js';
import { DONES } from './dones.js';
import { ITEMS } from './craft.js';
import { WEATHER, clock, env, setSky } from './env.js';
import { ALTAS } from './places.js';
import { biomeAt } from './util.js';
import { seaAt } from './wild.js';
import { libre } from './modo.js';
import { icon } from './icons.js';

/* Libro del bestiario y panel del modo creativo: comparten láminas, familias y retratos. */
const SHEETS = import.meta.glob('../textures/ret_*.webp', { eager: true, query: '?url', import: 'default' }), LAM = Object.fromEntries(Object.entries(LAMINAS).map(([f, s]) => [f, s.split(' ')]));
const GROUPS = [['dra', 'Dragones'], ...FAM], PLACE = { mar: 'mar abierto', costa: 'costa' }, low = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} y ${L[L.length - 1]}`), n1 = (v) => (v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1) : v.toFixed(2)).toString().replace('.', ','), size = (v) => (v < 1 ? `${Math.round(v * 100)} cm` : `${n1(v)} m`);
/** Retrato de una especie: una ventana sobre la lámina de su familia. */
export function portrait(f, k, cls = '') { const L = LAM[f], i = L?.indexOf(k) ?? -1; if (i < 0) return `<i class="bp ${cls}"></i>`; const R = Math.ceil(L.length / COLS), c = i % COLS, r = (i / COLS) | 0; return `<i class="bp ${cls}" style="background-image:url(${SHEETS[`../textures/ret_${f}.webp`]});background-size:${COLS * 100}% ${R * 100}%;background-position:${(c / (COLS - 1)) * 100}% ${R > 1 ? (r / (R - 1)) * 100 : 0}%"></i>`; }

export function createBook(ctx, U, { on, esc, sld, opt }) {
  let homes = null; const S = () => ctx.save, st = { fam: 'mam', q: '', near: false, one: null, wild: false, tab: 'fauna' };
  const T = () => ctx.beasts.table, all = (f) => (f === 'dra' ? LAM.dra : Object.keys(T()).filter((k) => T()[k].fam === f || (!T()[k].fam && LAM[f].includes(k))).sort((a, b) => LAM[f].indexOf(a) - LAM[f].indexOf(b)));
  /** Zonas donde sale cada especie, tal como las usa el mapa. */
  const zones = (k) => { if (!homes) { homes = {}; for (const P of Object.values(ctx.beasts.wild.POOL)) for (const z in P) for (const q in P[z]) (homes[q] ||= new Set()).add(z); } return [...(homes[k] || [])]; }, zn = (z) => PLACE[z] || BIOMES.find((b) => b.id === z)?.name || z;
  const here = () => { const p = ctx.hero.pos; return seaAt(p.x, p.z) ? 'mar' : BIOMES[biomeAt(p.x, p.z)]?.id || 'costa'; };
  const drg = (f, k) => f === 'dra' && !!FLY[k], seen = (f, k) => (drg(f, k) ? (S().mate?.spec.kind === k ? 2 : ctx.minds.wild.some((w) => w.kind === k && S().bonds[w.id]?.known) ? 1 : 0) : S().fauna[k] || 0), name = (f, k) => (drg(f, k) ? FLY[k].name : T()[k].n);
  const chips = (cur, count) => `<div class="opts fams">${GROUPS.map(([f, n]) => `<button data-fam="${f}" class="${f === cur ? 'sel' : ''}">${n}${count ? ` <small>${all(f).filter((k) => seen(f, k)).length}/${all(f).length}</small>` : ''}</button>`).join('')}</div>`;
  const cell = (f, k, open) => { const s = seen(f, k), v = open || s; return `<button class="cell sp ${v ? '' : 'unk'}" data-sp="${k}" aria-label="${v ? esc(name(f, k)) : 'Especie sin descubrir'}">${portrait(f, k)}<b>${v ? esc(name(f, k)) : 'Sin descubrir'}</b>${!open && s > 1 ? icon('paw') : ''}</button>`; };

  function facts(f, k) {
    if (drg(f, k)) { const F = FLY[k], N = NATURE[k], W = ctx.minds.wild.filter((w) => w.kind === k); return [['Cómo es', F.about], ['Qué respeta', N?.signs], ['Aliento', `${BREATHS[F.breath].n}. ${BREATHS[F.breath].t}`], ['En libertad', W.length === 1 ? 'Hay uno en el mapa' : `Hay ${W.length} en el mapa`], ['Vínculo', 'No se captura: te observa, te juzga y puede decir que no']]; }
    const K = T()[k], fl = K.fl || '', z = zones(k), food = [...new Set((K.eat || []).map((q) => ITEMS[q]?.n.toLowerCase()).filter(Boolean))], H = K.herd || [1, 1], now = season();
    const year = fl.includes('M') ? 'En invierno emigra y casi no se ve' : fl.includes('H') ? 'En invierno hiberna y casi no se ve' : K.small ? 'En invierno apenas hay' : '';
    return [['Vive en', z.length ? list(z.map(zn)) : ''], ['Come', DIETA[K.diet]], ['Activo', HORA[K.act]], ['Carácter', TRATO[K.t] + (fl.includes('V') ? '. Tiene veneno' : '')], ['Tamaño', K.len ? `${size(K.len)} de largo y ${size(K.tall)} de alto${K.small ? '. En el juego está ampliado para que se distinga' : ''}` : ''], ['Grupo', H[1] < 2 ? 'Va solo' : `De ${H[0]} a ${H[1]}`], ['Época', year && `${year}${now === 3 ? '. Ahora es invierno' : ''}`], ...(DONES[k] ? [['Don', `${DONES[k].n}. ${DONES[k].t}`], ['Punto débil', DONES[k].lim]] : []), ['Confianza', K.need ? `Agáchate y ofrécele ${list(food)}. Se fía en ${K.need} comidas` : 'No se deja domesticar'], ['Condición', K.need && DONES[k]?.ask], ['Con jinete', K.need && K.ride && DONES[k]?.cost && `Mantén pulsado atacar: ${DONES[k].n.toLowerCase()}`], ['Montar', K.ride && K.need ? (fl.includes('F') ? 'Sí, y vuela contigo' : K.sea ? 'Sí, y nada contigo' : 'Sí') : 'No']].filter((q) => q[1]);
  }
  function one(b, f, k, god) {
    const s = seen(f, k), v = god || s; b.innerHTML = `<div class="btns"><button class="btn" data-back>Volver</button></div><div class="spec"><div>${portrait(f, k, v ? 'big' : 'big unk')}</div><div><h2>${v ? esc(name(f, k)) : 'Sin descubrir'}</h2>${v ? `${!drg(f, k) && T()[k].say ? `<p>${esc(T()[k].say)}</p>` : ''}<dl>${facts(f, k).map(([a, q]) => `<dt>${a}</dt><dd>${esc(q)}</dd>`).join('')}</dl>${s > 1 ? '<p>Ya has domesticado uno.</p>' : ''}` : `<p>Todavía no te has cruzado con esta especie.</p><dl>${drg(f, k) ? '' : facts(f, k).filter(([a]) => a === 'Vive en' || a === 'Activo').map(([a, q]) => `<dt>${a}</dt><dd>${esc(q)}</dd>`).join('')}</dl>`}${libre(S()) ? `<div class="btns">${drg(f, k) ? '<button class="btn main" data-get="1">Traerlo de compañero</button>' : `<button class="btn main" data-get="1">${T()[k].small ? 'Traer aquí' : 'Traer domado'}</button>${T()[k].small ? '' : '<button class="btn" data-get="0">Traer salvaje</button>'}`}</div>` : ''}</div></div>`;
    b.scrollTop = 0; on(b, '[data-back]', () => { st.one = null; (god ? A.god : A.book)(b); b.scrollTop = st.y || 0; }); on(b, '[data-get]', (e) => bring(f, k, e.dataset.get === '0'));
  }
  const bring = (f, k, wild) => { U.close(); if (drg(f, k)) ctx.giveDragon(k, U.dsize || 1); else ctx.beasts.summon(k, wild); };
  const wire = (b, again, tap) => { on(b, '[data-fam]', (e) => { st.fam = e.dataset.fam; st.q = ''; again(b); b.scrollTop = 0; }); const F = b.querySelector('.fams'), s = F?.querySelector('.sel'); if (s) F.scrollLeft = s.offsetLeft - F.offsetLeft - F.clientWidth / 2 + s.clientWidth / 2; on(b, '[data-sp]', (e) => { st.y = b.scrollTop; tap(e.dataset.sp); }); };

  const A = {
    portrait,
    book(b) {
      if (st.one) return one(b, st.fam, st.one, false); let tot = 0, got = 0, pet = 0; for (const [f] of GROUPS) for (const k of all(f)) { tot++; const s = seen(f, k); got += s > 0; pet += s > 1; }
      const f = st.fam, z = here(), L = all(f).filter((k) => !st.near || drg(f, k) || zones(k).includes(z)); b.innerHTML = `<h2>Bestiario</h2><p>Has descubierto ${got} de ${tot} especies${pet ? ` y domesticado ${pet}` : ''}. Estamos en ${SEASONS[season()]}.</p>${chips(f, true)}<div class="btns"><button class="btn ${st.near ? 'sel' : ''}" data-near>Solo las de esta zona</button></div>${L.length ? `<div class="grid sps">${L.map((k) => cell(f, k)).join('')}</div>` : `<p>Ninguna de esta familia vive aquí (${esc(zn(z))}).</p>`}`;
      on(b, '[data-near]', () => { st.near = !st.near; A.book(b); }); wire(b, A.book, (k) => { st.one = k; one(b, st.fam, k, false); });
    },
    god(b) {
      if (st.one) return one(b, st.fam, st.one, true); const net = ctx.net.on, t = st.tab, tabs = `<div class="opts">${[['fauna', 'Criaturas'], ['cielo', 'Hora y clima'], ['ir', 'Moverse']].map(([k, n]) => `<button data-tb="${k}" class="${k === t ? 'sel' : ''}">${n}</button>`).join('')}</div>`; let h = `<h2>Modo creativo</h2>${tabs}`;
      if (t === 'fauna') { const f = st.fam; h += `<div class="find"><input type="search" placeholder="Buscar una criatura" value="${esc(st.q)}" autocomplete="off" spellcheck="false" aria-label="Buscar una criatura"><button class="btn ${st.wild ? '' : 'sel'}" data-wild>${st.wild ? 'Salvajes' : 'Domadas'}</button></div>${chips(f, false)}${f === 'dra' ? sld('size', 'Tamaño', U.dsize || 1, 0.2, 1.6) : ''}<div class="grid sps"></div>`; }
      else if (t === 'cielo') h += `${net ? '<p>La hora y el clima cambian para quienes estéis en este mundo.</p>' : ''}${sld('hour', clock(), env.hour, 0, 24)}<h3>Clima</h3>${opt('w', Object.entries(WEATHER).map(([k, v]) => [k, v.name]), env.weather)}`;
      else h += `<div class="btns"><button class="btn ${ctx.hero.free ? 'sel' : ''}" data-f>Volar libremente</button><button class="btn" data-altas>Ir a Las Altas</button><button class="btn" data-fondo>Ir a El Fondo</button></div><p>Para ir a cualquier otro sitio, abre el mapa, toca un lugar y pulsa Ir ahí.</p>`;
      b.innerHTML = h; on(b, '[data-tb]', (e) => { st.tab = e.dataset.tb; A.god(b); });
      if (t === 'fauna') {
        const G = b.querySelector('.sps'), fill = () => { const q = low(st.q.trim()), L = q ? GROUPS.flatMap(([f]) => all(f).filter((k) => low(name(f, k)).includes(q) || (f === 'dra' && 'dragones'.startsWith(q))).map((k) => [f, k])) : all(st.fam).map((k) => [st.fam, k]); if (!q && st.fam === 'mam') L.sort((a, c) => (c[1] === 'caballo') - (a[1] === 'caballo')); G.innerHTML = L.length ? L.map(([f, k]) => cell(f, k, true).replace('data-sp="', `data-f="${f}" data-sp="`)).join('') : '<p>No hay ninguna con ese nombre.</p>'; on(G, '[data-sp]', (e) => bring(e.dataset.f, e.dataset.sp, st.wild)); };
        fill(); b.querySelector('input[type=search]').addEventListener('input', (e) => { st.q = e.target.value; fill(); }); on(b, '[data-wild]', () => { st.wild = !st.wild; A.god(b); }); wire(b, A.god, () => {}); b.querySelector('[data-s="size"]')?.addEventListener('input', (e) => { U.dsize = +e.target.value; });
      }
      b.querySelector('[data-s="hour"]')?.addEventListener('input', (e) => { if (net) ctx.net.setSky({ hour: +e.target.value }); else setSky(+e.target.value); e.target.previousSibling.textContent = clock(); }); on(b, '[data-o]', (e) => { if (net) ctx.net.setSky({ weather: e.dataset.v }); setSky(NaN, e.dataset.v); A.god(b); }); on(b, '[data-f]:not([data-sp])', () => { ctx.hero.free = !ctx.hero.free; U.close(); }); on(b, '[data-altas]', () => { U.close(); ctx.warp(ALTAS[0].x, ALTAS[0].z, ALTAS[0].y); }); on(b, '[data-fondo]', () => { U.close(); ctx.warp(-200, 752); });
    },
  }; void GIFTS; return A;
}
