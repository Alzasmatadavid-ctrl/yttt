import { enCamino } from './compania.js';
import * as THREE from 'three';
import { racion, regalable } from './actos.js';
import { ITEMS } from './craft.js';
import { env } from './env.js';
import { GESTOS } from './humanAnim.js';
import { icon } from './icons.js';
import { clamp } from './math.js';
import { FACTS } from './memoria.js';
import { createMentes } from './mentes.js';
import { libre } from './modo.js';
import { PLACES } from './places.js';
import { spotOf } from './vecinos.js';

/* Hablar con la gente: une la mente de cada vecino (mentes.js) con el mundo, la pantalla y la red.
   Lo que se dice no cambia nada por sí solo: propone, y mentes.js solo aplica efectos conocidos y comprobados. */
const CARA = { calma: 'normal', alegria: 'feliz', preocupacion: 'receloso', miedo: 'asustado', enfado: 'enfadado', sorpresa: 'sorprendido', tristeza: 'triste', cansancio: 'cansado', alivio: 'feliz' };
const VERBOS = [['saludar', 'Saludar', 'wave'], ['conversar', 'Conversar', 'talk'], ['preguntar', 'Preguntar', 'ask'], ['comercio', 'Comprar y vender', 'coin'], ['regalo', 'Dar objeto', 'gift'], ['contratar', 'Contratar', 'deal'], ['reclutar', 'Reclutar', 'pals'], ['adios', 'Despedirse', 'bye']];
const CHARLA = ['¿Cómo estás?', '¿A qué te dedicas?', '¿Tienes familia?', '¿De dónde eres?', '¿Qué es lo que quieres?', '¿Te acuerdas de mí?', '¿Qué piensas de mí?', 'Haces un buen trabajo', 'Cuéntame un chiste'], DUDAS = ['¿Qué se cuenta?', '¿Qué hay cerca?', '¿Dónde se come?', '¿Dónde está el mercado?', '¿Quién manda aquí?', '¿Hay fieras cerca?', '¿Has visto algún dragón?', '¿Qué es la bruma?', '¿Estáis en guerra?'];
const SOLO = ['gobernante', 'tabernero', 'consejo', 'soldado', 'anciano'], cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), DIRT = /[\u0000-\u001f<>]/g;

export function createTrato(ctx) {
  const T = { n: null, mood: 0 }, S = () => ctx.save, U = ctx.ui, esc = (t) => U.esc(t), F = () => ctx.folk, far = new Map(); let lejos = [], quiet = 0, slow = 0, turn = 0;

  /* ---------- Lo que la mente puede ver y tocar del juego ---------- */
  const nuevos = () => { const p = ctx.hero.pos, s = S(); return PLACES.filter((q) => q.name && !s.seen[q.id]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); };
  const J = {
    mem: () => S()?.mem, edit: (id) => ctx.gente.edit(id), now: () => (ctx.net?.on ? Date.now() / 960000 : S().day + env.hour / 24), day: () => ctx.crown.day(), hour: () => env.hour, sky: () => ({ w: env.weather, rain: env.rain }),
    me: () => { const h = ctx.hero, s = S(), m = ctx.minds.mate; return { name: s.name, sex: s.look.sex >= 0.5 ? 1 : 0, pos: h.pos, armed: h.armed(), hurt: !!(s.ill.bleed || s.ill.leg) || s.hp < ctx.life.maxHp() * 0.45, dragon: m ? m.pos.distanceTo(h.pos) : 999 }; },
    people: (pid) => { const W = ctx.towns.get(pid); return W ? ctx.crowd.folk(W) : null; },
    spot: (n) => { const c = n.c; if (!c) return 'por aquí'; const p = c.T.p; if (c.away) return 'de camino'; if (c.in) return Math.hypot(c.tx - p.x, c.tz - p.z) > p.r + 30 ? 'fuera, en el monte' : 'en casa'; return spotOf(p, c.tx ?? c.pos.x, c.tz ?? c.pos.z); },
    fame: (r) => ctx.crown.fame(r || 'faro'), addFame: (r, n) => ctx.crown.fame(r || 'faro', n), ruler: (r) => ctx.crown.rulerOf(r || 'faro')?.n, coins: () => S().coins || 0, spend: (n, why) => ctx.crown.coins(-n, why), bag: () => S().bag, gain: (o) => ctx.life.gain(o), take: (o) => { for (const k in o) ctx.life.take(k, o[k]); },
    mark: (o) => { const s = S(); s.mark = [o.x, o.z]; if (o.id) s.seen[o.id] ||= 1; U.toast(`Marcado en tu brújula${o.n ? `: ${o.n}` : ''}`, 'good'); },
    job: () => F().jobNeed(), crew: () => S().crew, join: (n, until) => ctx.crew.join(n, until), leave: (n) => ctx.crew.leave(n, 'casa'), hires: () => S().hires, free: () => libre(S()), done: (k) => !!S().done[k], notice: (t, c) => U.toast(t, c), unseen: () => nuevos().length, others: () => lejos,
    boost: (k, until) => { S().buff[k] = until; U.toast({ filo: 'Armas afiladas: un 20 % más de daño hasta mañana', vela: 'La vela arde: hasta mañana la bruma tarda el doble en ahogarte' }[k] || '', 'good'); ctx.sound(k === 'filo' ? 'anvil' : 'find', { k: 0.8 }); },
    ill: () => { const s = S(), i = s.ill; return { any: !!(i.bleed || i.leg || i.sick > 0.04) || s.hp < ctx.life.maxHp() * 0.75 }; }, heal: () => { const s = S(); s.ill = { bleed: 0, leg: 0, sick: 0 }; s.hp = Math.min(ctx.life.maxHp(), s.hp + 50); ctx.sound('craft'); },
    guide: () => { const L = nuevos().slice(0, 2), s = S(); for (const q of L) s.seen[q.id] = 1; if (L[0]) s.mark = [L[0].x, L[0].z]; if (L.length) U.toast(`En tu mapa: ${L.map((q) => q.name).join(' y ')}`, 'good'); }, lore: (n) => F().lore(n), flee: (n) => ctx.alarm.scare(n, ctx.hero.pos),
    witness: (n) => { const W = n?.c?.T; return W ? ctx.crowd.people(W).filter((q) => q !== n && q.c && Math.hypot(q.c.pos.x - ctx.hero.pos.x, q.c.pos.z - ctx.hero.pos.z) < 17).slice(0, 10).map((q) => q.id) : []; },
  };
  const X = (T.X = createMentes(J)); T.J = J; T.now = J.now;
  /** Apunta un hecho donde está quien juega. Si pasa en una población, lo ven quienes estén cerca. */
  T.fact = (t, o = {}) => { if (!S()?.mem) return null; const p = o.x === undefined ? ctx.hero.pos : o, W = o.p ? ctx.towns.get(o.p) : ctx.towns.townAt?.(p.x, p.z, 24), w = o.w || (W ? ctx.crowd.people(W).filter((q) => q.c && q.id !== o.s).map((q) => [q.id, Math.hypot(q.c.pos.x - p.x, q.c.pos.z - p.z)]).filter((q) => q[1] < 19).sort((a, b) => a[1] - b[1]).slice(0, 10).map((q) => q[0]) : []); return X.note(t, { x: p.x, z: p.z, ...o, p: o.p || W?.p.id || null, w }); };

  /* ---------- Panel ---------- */
  const P = { on: false, n: null, r: null, v: 0, tm: 0, why: false, kind: '' }, el = (q) => P.r.querySelector(q), alive = () => P.on && P.r?.isConnected;
  const inCrew = (n) => S().crew.some((c) => c.id === n.id), role = (n) => (n.title?.includes(', ') ? cap(n.title.split(', ')[1]) : '');
  function frame(n) {
    P.n = n; P.on = true; P.r = U.show(`<section class="who"></section><section class="say"><p class="you"></p><p class="txt" aria-live="polite"></p><p class="hint"></p><div class="opts"></div><form><input type="text" maxlength="120" placeholder="Escribe lo que quieras decir" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-label="Escribe lo que quieras decir"><button aria-label="Decir">${icon('send')}</button></form></section><section class="verbs"><h3>Interacciones</h3><div></div></section>`, 'trato'); document.querySelector('#hud').hidden = true;
    const f = el('form'), i = el('input'); f.addEventListener('submit', (e) => { e.preventDefault(); const t = i.value.replace(DIRT, '').trim(); i.value = ''; if (matchMedia('(pointer: coarse)').matches) i.blur(); if (t) said(t); }); i.addEventListener('focus', () => { P.r.classList.add('typing'); fit(); }); i.addEventListener('blur', () => setTimeout(() => { if (!alive()) return; P.r.classList.remove('typing'); fit(); }, 120)); fit();
  }
  /** Con el teclado del móvil abierto, el texto y la casilla suben por encima de él. */
  function fit() { if (!alive()) return; const v = window.visualViewport, k = P.r.classList.contains('typing') && v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0; P.r.style.setProperty('--kb', `${Math.round(k)}px`); }
  window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
  /** Ficha de la persona: quién es, cómo os lleváis y por qué. */
  function card() {
    const n = P.n, c = X.card(n), s = S(), d = Math.round(c.v - P.v), town = n.site?.p?.name || ''; P.v = c.v;
    el('.who').innerHTML = `<div class="pj"><h2>${esc(n.name)}</h2><p class="rol">${esc([role(n), town].filter(Boolean).join(' · '))}</p><p class="des">${esc(c.desc)}</p><ul>${c.traits.map((q) => `<li>${esc(q.n)}</li>`).join('')}</ul></div><button class="rel ${c.bad ? 'bad' : ''}" data-why aria-label="Por qué te ve así"><span class="top">${icon('bond')}<b>${esc(c.level)}</b><i>${d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : ''}${c.bad ? '−' : ''}${c.pct} %</i></span><span class="meter"><i style="width:${c.pct}%"></i></span>${P.why ? razones(c) : c.perks.map((q) => `<span class="pk ${q.on ? 'on' : ''}">${icon(q.on ? 'check' : 'lock')}${esc(q.n)}</span>`).join('')}</button>`;
    void s; U.on(P.r, '[data-why]', () => { P.why = !P.why; card(); });
  }
  const razones = (c) => { const L = [...c.prom.map((q) => `<span class="pk on">${icon('check')}${esc(q.t)}</span>`), ...c.parts.slice(0, 5 - Math.min(2, c.prom.length)).map(([t, v]) => `<span class="pk why"><b class="${v > 0 ? 'up' : 'dn'}">${v > 0 ? '+' : '−'}${Math.abs(Math.round(v))}</b>${esc(t)}</span>`)]; return L.join('') || '<span class="pk">Todavía no se ha formado una opinión</span>'; };
  function verbs() {
    const n = P.n, me = inCrew(n), can = { comercio: ['mercader', 'herrero'].includes(n.role), contratar: !me && X.offers(n).length > 0, reclutar: !SOLO.includes(n.role) && !!n.c }, L = VERBOS.filter(([k]) => can[k] !== false).map((q) => (q[0] === 'reclutar' && me ? ['despedir', 'Que vuelva a casa', 'home'] : q)); if (me) L.splice(3, 0, ['espera', ctx.crew.of(n)?.stay ? 'Sígueme' : 'Espera aquí', 'sit']);
    el('.verbs > div').innerHTML = L.map(([k, t, i]) => `<button data-v="${k}" class="${k === 'adios' ? 'bye' : ''}">${icon(i)}<span>${t}</span></button>`).join(''); U.on(el('.verbs'), '[data-v]', (e) => verb(e.dataset.v));
  }
  function verb(k) {
    const n = P.n, h = ctx.hero; if (!alive()) return; if (k === 'adios') return T.bye(); if (k === 'saludar') { h.A.play('wave'); feel('feliz', 2); return said('¡Hola!', true); } if (k === 'conversar') return topics(CHARLA); if (k === 'preguntar') return topics(DUDAS, [['Un consejo', () => T.home(n, F().tip(n))]]); if (k === 'regalo') return gifts(); if (k === 'espera') { const c = ctx.crew.of(n); ctx.crew.stay(n, !c?.stay); return T.home(n, X.line(n, c?.stay ? 'promete' : 'viene')); } show(X.act({ a: k }));
  }
  /** Cuántas respuestas caben sin tapar la cara. */
  const cabe = () => (innerHeight < 460 ? 4 : 7);
  /** Pone lo que dice la otra persona; los textos largos van con letra algo menor. */
  const put = (x) => { const t = el('.txt'); t.textContent = x; t.classList.toggle('lg', x.length > 92); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; };
  const chip = (t, i, c = '') => `<button class="chip ${c}" data-i="${i}">${t}</button>`;
  /** Botones de respuesta: [texto, función o frase, clase]. El lápiz abre la casilla para escribir. */
  function chips(L, back) { P.kind = ''; const o = el('.opts'), A = back ? [...L, ['Volver', () => T.home(P.n), 'soft']] : L; o.className = 'opts'; o.innerHTML = `${back ? '' : `<button class="chip pen" data-pen aria-label="Escribir">${icon('pen')}</button>`}${A.map(([t, , c], i) => chip(esc(t), i, c || '')).join('')}`; o.scrollTop = 0; U.on(o, '[data-pen]', () => { P.r.classList.add('typing'); el('input').focus(); }); U.on(o, '[data-i]', (e) => { const f = A[+e.dataset.i][1]; typeof f === 'function' ? f() : said(f || A[+e.dataset.i][0]); }); }
  const topics = (L, more = []) => { const used = X.talk?.T.used || [], A = L.filter((q) => !used.includes(q)); chips([...(A.length ? A : L).slice(0, cabe() - more.length).map((q) => [q, q]), ...more], true); };
  /** Elegir qué regalar: lo que más vale, primero. */
  function gifts() { const s = S(), L = regalable(libre(s) ? Object.fromEntries(Object.keys(ITEMS).map((k) => [k, 99])) : s.bag); if (!L.length) { el('.hint').textContent = 'No llevas nada que regalar.'; return; } el('.hint').textContent = 'Toca lo que quieras darle.'; const o = el('.opts'); o.className = 'opts grid2'; o.innerHTML = L.map((k) => `<button class="it" data-k="${k}">${icon(ITEMS[k].i)}<span>${esc(ITEMS[k].n)}</span><i>${libre(s) ? '' : `${racion(k, s.bag[k])} de ${s.bag[k]}`}</i></button>`).join('') + '<button class="it soft" data-back><span>Volver</span></button>'; U.on(o, '[data-k]', (e) => { ctx.hero.A.play('offer'); show(X.act({ a: 'regalo', item: e.dataset.k })); }); U.on(o, '[data-back]', () => T.home(P.n)); }
  function offers(L) { const o = el('.opts'); o.className = 'opts list'; o.innerHTML = L.map((q) => `<button class="srv" data-k="${q.k}"><b>${esc(q.n)}</b><small>${esc(q.d)}</small><i>${q.coins ? `${icon('coin')}${q.coins}` : 'Gratis'}</i></button>`).join('') + '<button class="chip soft" data-back>Volver</button>'; U.on(o, '[data-k]', (e) => show(X.act({ a: 'contratar', k: e.dataset.k }))); U.on(o, '[data-back]', () => T.home(P.n)); }
  /** Quien juega dice algo: se ve, mueve la boca y espera la respuesta. */
  function said(t, silent) { if (!alive() || !X.talk) return; el('.you').textContent = `— ${t}`; const h = ctx.hero; if (!silent) { h.A.play(/\?/.test(t) ? 'talk' : 'nod', 1.4); h.H.face.talk = clamp(t.length * 0.04, 0.5, 3); } show(X.say(t), true); }
  function voice(n, a) { if (n.H?.face) n.H.face.talk = clamp(a.text.length * 0.042, 0.8, 6); n.A?.play(a.act || 'talk'); n.mood = a.mood || null; n.moodT = a.mood ? 5 : 0; if (ctx.set.voice) T.aloud(n, a.text); }
  /** Enseña una respuesta y lo que haya cambiado con ella. */
  function show(a, keep) {
    const n = P.n; if (!a || !alive()) return; clearTimeout(P.tm); if (!keep) el('.you').textContent = ''; put(a.text || '…'); el('.hint').textContent = a.hint || (n.crew && !P.crew ? `${enCamino(n.role)}.` : ''); P.crew = n.crew; voice(n, a); card(); verbs(); if (a.ok) ctx.sound(a.open || a.hint ? 'find' : 'tap', { k: 0.5 }); if (a.offers) return offers(a.offers); if (a.ask === 'regalo') return gifts(); chips([...(F().specials(n) || []).map(([q, f]) => [q, f, 'gold']), ...(a.chips || []).map((q) => [q, q])].slice(0, cabe()));
    if (a.open === 'mercado') P.tm = setTimeout(() => alive() && T.market(n), a.text ? 650 : 0); else if (a.open === 'encargo') P.tm = setTimeout(() => alive() && F().offer(n), 450); else if (a.open === 'suceso') P.tm = setTimeout(() => alive() && F().event(n), 650); else if (a.end) P.tm = setTimeout(() => P.n === n && P.on && T.end(), 1900);
  }
  /* ---------- Abrir, volver y cerrar ---------- */
  T.open = (n) => { const o = ctx.net?.talker?.(n.id); if (o) { U.toast(`${o.name} está hablando con ${n.name}. Espera un momento`); return false; } P.why = false; P.crew = n.crew; P.v = X.mind(n).rel.v; frame(n); show(X.start(n)); return true; };
  T.home = (n, text) => { if (!alive() || P.n !== n) frame(n); show({ ...X.idle(n), ...(text ? { text } : {}) }); };
  /** Texto preparado por otra parte del juego, con sus propias respuestas. */
  T.script = (n, text, opts) => { if (!alive() || P.n !== n) { P.v = X.mind(n).rel.v; frame(n); } clearTimeout(P.tm); el('.you').textContent = ''; put(text); el('.hint').textContent = ''; voice(n, { text, act: Math.random() < 0.5 ? 'talk' : 'offer' }); card(); verbs(); chips(opts.map(([q, f], i) => [q, f, i ? 'soft' : 'gold'])); el('.opts [data-pen]')?.remove(); };
  T.bye = () => { const n = P.n, a = X.bye(); if (!a || !alive()) return T.end(); clearTimeout(P.tm); el('.you').textContent = ''; el('.txt').textContent = a.text; el('.hint').textContent = ''; el('.opts').innerHTML = ''; ctx.hero.A.play('wave', 1.3); voice(n, { ...a, act: a.act || 'wave' }); P.tm = setTimeout(() => P.n === n && P.on && T.end(), 1050); };
  T.end = () => { clearTimeout(P.tm); const n = P.n; P.on = false; P.n = null; P.r = null; if (n) { n.greet = 60; n.moodT = 2; } X.end(); F().close(); };
  T.busy = () => P.on; T.who = () => (P.on ? P.n : null);
  T.market = (n) => { const d = X.discount(n), rel = X.mind(n).rel; if (rel.rank <= -2) return T.script(n, X.line(n, 'insulto') || 'A ti no te vendo.', [['Volver', () => T.home(n)]]); P.on = false; ctx.crown.market(n.title, n.site.p, () => { P.on = true; T.home(n); }, { d, note: (t, k, q) => X.note(t, { p: n.site.p.id, s: n.id, n: ITEMS[k]?.n || '', q, x: n.pos.x, z: n.pos.z }) }); };

  /* ---------- Bocadillos y saludos al pasar ---------- */
  const box = document.createElement('div'); box.id = 'bocas'; document.body.append(box); const B = [], v = new THREE.Vector3();
  /** Una frase sobre la cabeza de alguien. */
  T.bubble = (n, text, secs) => { if (!text) return; let b = B.find((q) => q.n === n) || (B.length < 3 ? null : B.shift()); if (b && b.n !== n) { b.e.remove(); b = null; } if (!b) { b = { n, e: document.createElement('div') }; box.append(b.e); B.push(b); } b.t = secs || 2.2 + text.length * 0.045; const known = S().mem.npc[n.id]?.n > 0; b.e.innerHTML = `${known ? `<b>${esc(n.name)}</b>` : ''}${esc(text)}`; b.e.hidden = true; if (n.H?.face) n.H.face.talk = clamp(text.length * 0.045, 0.5, 3); };
  T.draw = (cam) => { for (const b of B) { const n = b.n, p = n.H ? n.pos : n.c?.pos || n.pos, h = n.H?.height || 1.75; v.set(p.x, p.y + (n.sit ? h - 0.45 : h) + 0.24, p.z).project(cam); const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 || P.on; b.e.hidden = off; if (!off) b.e.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px) translate(-50%,-100%)`; } };
  /** ¿Saluda, disimula o se aparta? Depende de lo que recuerda y de su carácter. */
  T.pass = (n) => {
    if (quiet > 0 || P.on || n.greet > 0 || !n.H?.ready || ctx.hero.ride?.mode === 'fly' || n.away) return; const q = X.mind(n), r = q.rel, s = q.S.t; n.greet = 45 + Math.random() * 40; n.rank = r.rank; const want = r.rank <= -2 ? 0.85 : r.rank < 0 ? 0.4 : r.met && r.v >= 8 ? 0.96 : r.met ? 0.45 : s.sociabilidad > 0.62 ? 0.42 : 0.1; if (Math.random() > want) return;
    const b = X.bark(n); quiet = 3.6; T.bubble(n, b.text); if (b.act) n.A.play(r.rank >= 2 ? 'wave' : r.rank === 1 || s.sociabilidad < 0.5 ? 'nod' : b.act); else if (r.rank <= -2 && s.valentia < 0.4) n.A.play('cower', 1.6); else if (r.rank < 0) n.A.play('shake'); n.mood = r.rank >= 2 ? 'feliz' : r.rank < 0 ? (s.valentia < 0.4 ? 'asustado' : 'enfadado') : null; n.moodT = 3.2;
  };

  /* ---------- Gestos de quien juega ---------- */
  const feel = (T.feel = (m, secs) => { ctx.hero.mood = m === 'normal' ? null : m; T.mood = secs; });
  T.gesture = (id) => {
    const h = ctx.hero, G = GESTOS.find((q) => q[0] === id); if (!G || !ctx.alive || h.swimming || h.climb.mode) return; if (h.ride && ['bow', 'dance', 'cheer'].includes(id)) return U.toast('Eso, mejor con los pies en el suelo'); h.sit = h.lie = false; h.A.play(id); feel(G[2], 3);
    let i = 0; for (const n of [...F().live.values()].sort((a, b) => a.d - b.d)) { if (n.d > 9.5 || i > 3 || n.away || n.c?.ov || !n.H?.ready) continue; i++; setTimeout(() => reply(n, id), 500 + i * 260 + Math.random() * 400); }
  };
  /** Cada cual responde a su manera a un gesto. */
  function reply(n, id) {
    if (!n.H || P.on) return; const q = X.mind(n), t = q.S.t, r = q.rel.rank, go = (a, m) => { n.A.play(a); n.mood = m || null; n.moodT = 3; n.face2 = 3; }; if (r <= -2) return go('shake', 'enfadado'); const nice = ['wave', 'bow', 'clap', 'cheer'].includes(id); if (nice) X.nice(n);
    if (id === 'wave') { go(r >= 0 && t.sociabilidad > 0.3 ? 'wave' : 'nod', r > 0 ? 'feliz' : null); if (quiet <= 0 && r >= 0) { quiet = 2.5; T.bubble(n, X.bark(n).text); } } else if (id === 'bow') go(['noble', 'guardia', 'monje'].includes(n.role) ? 'bow' : t.humor > 0.6 ? 'laugh' : 'nod', 'feliz'); else if (id === 'laugh') go(t.humor > 0.5 ? 'laugh' : 'shrug', t.humor > 0.5 ? 'feliz' : 'receloso'); else if (id === 'dance') go(t.humor > 0.62 ? 'dance' : t.sociabilidad > 0.45 ? 'clap' : 'shake', t.humor > 0.4 ? 'feliz' : 'receloso'); else if (id === 'cheer' || id === 'clap') go(t.sociabilidad > 0.5 ? 'cheer' : 'nod', 'feliz'); else if (id === 'sad') go(t.generosidad > 0.45 ? 'sad' : 'shrug', t.generosidad > 0.45 ? 'triste' : null); else if (id === 'think' || id === 'shrug') go('shrug'); else if (id === 'shake') go('shrug', 'receloso'); else if (id === 'nod') go('nod');
  }

  /* ---------- Lo que comparten quienes juegan en línea ---------- */
  /** Mis hechos más sonados, para que en la partida de los demás también se hable de ellos. */
  T.share = () => { const m = S()?.mem; if (!m) return []; const t = J.now(); return m.facts.filter((f) => !f.by && FACTS[f.t].imp >= 0.3).map((f) => [f, FACTS[f.t].imp * 0.5 ** ((t - f.at) / FACTS[f.t].vida)]).filter((q) => q[1] > 0.12).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([f]) => [f.t, Math.round(f.at * 100) / 100, f.p || 0, f.s || 0, (f.n || '').slice(0, 24), f.q, f.x, f.z, f.i]); };
  T.heard = (id, name, L) => { if (!Array.isArray(L)) return; const o = []; for (const a of L.slice(0, 7)) { if (!Array.isArray(a) || typeof a[0] !== 'string' || !FACTS[a[0]] || !Number.isFinite(a[1])) continue; const f = X.heard({ t: a[0], at: a[1], p: a[2] || null, s: a[3] || null, n: String(a[4] || ''), q: a[5], x: a[6], z: a[7], i: a[8] | 0 }, String(name || 'Alguien').replace(DIRT, '')); if (f) { f.at = Math.min(J.now(), a[1]); o.push(f); } } far.set(id, o); lejos = [...far.values()].flat().slice(0, 40); X.touch(); };
  T.gone = () => { far.clear(); lejos = []; };

  /** Leer en voz alta, si se pide en Ajustes. Usa la voz del propio móvil. */
  T.aloud = (n, text) => { try { const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(text), V = s.getVoices().filter((q) => q.lang?.toLowerCase().startsWith('es')); u.lang = 'es-ES'; if (V.length) u.voice = V[(n.sex ? 1 : 0) % V.length]; u.pitch = clamp((n.sex ? 0.8 : 1.15) + (((n.seed || 0) % 100) / 100 - 0.5) * 0.35, 0.5, 1.6); u.rate = 1.04; u.volume = clamp(ctx.set.vol ?? 0.8, 0, 1); s.speak(u); } catch { /* este navegador no tiene voces */ } };

  /* ---------- Cada paso ---------- */
  T.begin = () => { X.forget(); T.gone(); for (const b of B.splice(0)) b.e.remove(); quiet = 4; slow = 2; };
  T.update = (dt) => {
    quiet -= dt; for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; if ((b.t -= dt) < 0 || (!b.n.H && !b.n.c)) { b.e.remove(); B.splice(i, 1); } } if (T.mood > 0 && (T.mood -= dt) <= 0) ctx.hero.mood = null; if (P.on && (!ctx.alive || ctx.life.hurtT > 0.25 || !P.n?.H || P.n.pos.distanceTo(ctx.hero.pos) > 7)) T.end();
    if ((slow -= dt) < 0) { slow = 0.45; X.tick(); if (P.on) { const o = ctx.net.talker(P.n.id); if (o && o.peer < ctx.net.me2()) { U.toast(`${o.name} ha llegado antes. Espera un momento`); T.end(); } } const L = [...F().live.values()].filter((n) => n.H?.ready && n.d < 26); if (L.length) { const n = L[turn++ % L.length], q = X.mind(n); n.rank = q.rel.rank; n.humor = q.mood.v > 0.45 ? CARA[q.mood.id] : 'normal'; n.felt = q.mood.id; } }
  };
  return T;
}
