import { MINE, libre } from './modo.js';
import * as THREE from 'three';
import { cleanLook, createHuman, defaultLook } from './human.js';
import { MOODS } from './rostro.js';
import { createHumanAnim } from './humanAnim.js';
import { makeGear } from './gear.js';
import { FLY, GIFTS, WILD, createDrake, hasDragon, loadDragons } from './drake.js';
import { BEASTS } from './beasts.js';
import { TOOLS } from './craft.js';
import { PLACES } from './places.js';
import { clamp, damp, lerp, seeded, surfaceY, wrapAngle } from './util.js';
import { WEATHER, env, setSky } from './env.js';
import { createLink, limit } from './link.js';
import { createClimber } from './climb.js';
import { createSocial } from './social.js';

/* Jugar con otras personas. No hay un ordenador central que mande: cada móvil mueve a su persona, a su dragón y a los
   animales que tiene más cerca, y comprueba por su cuenta lo que le llega de los demás antes de creérselo. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V(), q1 = new THREE.Quaternion(), now = () => performance.now();
const r1 = (v) => Math.round((v || 0) * 10) / 10, r2 = (v) => Math.round((v || 0) * 100) / 100, num = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d), txt = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').slice(0, n) : '');
const FACES = Object.keys(MOODS); /* gesto de la cara: viaja como número */
const ARMS = ['none', ...Object.keys(TOOLS).filter((k) => k !== 'none')], KIN = Object.keys(BEASTS), POSE = ['calm', 'alert', 'threat', 'sit', 'sleep'], MOVES = ['roar', 'nod', 'bite', 'claw', 'tail', 'shake'], HANDS = ['slash', 'back', 'heavy', 'thrust', 'chop', 'gather', 'offer', 'point', 'whistle', 'hit', 'drink', 'eat', 'wave', 'nod', 'shake', 'laugh', 'bow', 'shrug', 'clap', 'cheer', 'cower', 'think', 'sad', 'talk', 'take', 'salute', 'dance'], CRY = ['call', 'ram', 'bite', 'claw', 'rear', 'don'];
export const WORLDS = { valle: { n: 'Valle de todos', pvp: false, d: 'Cooperativo. Nadie puede hacer daño a otra persona.' }, frontera: { n: 'La Frontera', pvp: true, d: 'Hay combate entre personas, menos en las aldeas y entre aliados.' } };
export const worldInfo = (code, name) => WORLDS[code] || { n: txt(name, 18) || `Mundo ${code}`, pvp: code[0] === 'P', own: true, d: { P: 'Privado, con combate entre personas.', K: 'Creativo y privado: sin límites y sin daño entre personas.' }[code[0]] || 'Privado y cooperativo.' };
/** Reloj y cielo iguales para todo el mundo, sin tener que enviarlos. */
const hourAt = (t) => { const u = t % 960; return u < 660 ? 5.5 + (u * 13.2) / 660 : (18.7 + ((u - 660) * 10.8) / 300) % 24; }, skyAt = (t) => { const r = seeded(Math.floor(t / 130), 911)(), h = hourAt(t); return r < 0.42 ? 'clear' : r < 0.6 ? 'cloudy' : r < (h > 4.5 && h < 9 ? 0.86 : 0.7) ? 'mist' : r < 0.91 ? 'rain' : 'storm'; };
/** El aspecto viaja resumido: solo lo que cambia respecto al cuerpo de partida. */
export function packLook(L) { const d = defaultLook(L.sex), o = { sex: L.sex }; for (const k in L) { if (k === 's') { const s = {}; for (const q in L.s) if (Math.abs(L.s[q]) > 0.01) s[q] = r2(L.s[q]); if (Object.keys(s).length) o.s = s; } else if (JSON.stringify(L[k]) !== JSON.stringify(d[k])) o[k] = typeof L[k] === 'number' ? r2(L[k]) : L[k]; } return o; }
const openLook = (q) => { if (!q || typeof q !== 'object') return defaultLook(1); const d = defaultLook(num(q.sex, 0, 1, 1)); return cleanLook({ ...d, ...q, s: q.s || {}, wear: q.wear || d.wear }); };
const cleanPal = (p) => { const o = {}; if (p && typeof p === 'object') for (const k of ['base', 'back', 'belly', 'mark', 'horn', 'wing', 'glow', 'eye']) if (/^#[0-9a-f]{6}$/i.test(p[k])) o[k] = p[k]; return Object.keys(o).length ? o : undefined; };

/* ---------- Suavizado: guarda los últimos avisos y dibuja un instante por detrás ---------- */
const push = (b, T, a) => { const l = b[b.length - 1]; if (l && T <= l[0]) return; b.push([T, a]); if (b.length > 7) b.shift(); };
/** Valor intermedio: `lin` se mezclan, `ang` se mezclan como ángulos y el resto se toma del último. */
function sample(b, T, lin, ang, out) {
  let i = b.length - 1; while (i > 0 && b[i - 1][0] > T) i--; const B = b[i], A = b[Math.max(0, i - 1)], w = B[0] - A[0]; let u = w > 0 ? (T - A[0]) / w : 1; if (i === b.length - 1 && T > B[0]) u = 1 + Math.min(w > 0 && w < 900 ? (T - B[0]) / w : 0, 320 / Math.max(w, 1)); const jump = Math.hypot(B[1][lin[0]] - A[1][lin[0]], B[1][lin[2]] - A[1][lin[2]]) > 90; if (jump) u = u < 1 ? 0 : 1; const S = u < 0.5 ? A[1] : B[1]; for (let k = 0; k < B[1].length; k++) out[k] = S[k];
  for (const k of lin) out[k] = lerp(A[1][k], B[1][k], u); for (const k of ang) out[k] = A[1][k] + wrapAngle(B[1][k] - A[1][k]) * Math.min(u, 1.6); return out;
}

export function createNet(ctx) {
  const L = createLink(), N = { L, on: false, code: '', info: null, people: new Map(), lost: false, owners: new Map(), clans: new Map(), up: false }, me = () => L.me(), S = () => ctx.save, tag = Math.random().toString(36).slice(2, 6), box = document.createElement('div'); box.id = 'names'; document.querySelector('#hud').prepend(box);
  let fast = null, slow = null, since = 0, token = 0, seq = 1, sendT = 0, slowT = 0, thinkT = 0, skyT = 0, slowS = '', act = [0, '', 0], evs = [], offs = [], lostT = 0, pool = {}; const claims = new Map(), out = [];
  let pingT = 3; const emit = (type, ...a) => { evs.push({ t: now(), a: [++seq, type, ...a] }); if (evs.length > 16) evs.shift(); };

  /* ---------- Quién es quién ---------- */
  function person(p) { const R = { remote: true, role: 'person', peer: p.peer, by: p.by, guest: p.guest, tgt: 'p', name: 'Alguien', pos: V(0, -500, 0), vel: V(), yaw: 0, hp: 1, alive: true, ground: true, r: 0.4, h: 1.8, size: 1, see: false, buf: [], d: new Map(), f: new Map(), c: new Map(), talk: '', gap: 120, off: null, ev: -1, st: [], act: 0, spec: {}, clan: '', duel: false, lvl: 1, heat: 0, t: now(), d2: 1e9, H: null, A: null, wep: '', say: '', sayT: 0, in: 0 }; N.people.set(p.peer, R); return R; }
  function wake(R) { R.H = createHuman(R.look || defaultLook(1), { q: ctx.q.hero ?? 1, cloth: true }); R.A = createHumanAnim(R.H); R.wep = ''; ctx.scene.add(R.H.root); }
  function rest(R) { if (!R.H) return; R.H.root.removeFromParent(); R.H.dispose(); R.H = R.A = null; }
  N.hook = (type, ...a) => { if (N.on) emit(type, ...a); };
  function part(R, bye) { rest(R); ctx.hook?.part(R.peer); R.el?.remove(); for (const D of [...ctx.minds.list]) if (D.net === R) { if (D.role === 'guest') ctx.minds.drop(D); else take(D); } for (const b of [...ctx.beasts.list]) if (b.net === R) { if (b.tame || !b.alive) ctx.beasts.drop(b); else adopt(b); } if (R.home) ctx.builds.guest('p:' + R.peer, []); N.people.delete(R.peer); if (bye && R.hi) ctx.toast(`${R.name} se ha ido`); }
  function profile(R, w) {
    if (!w || typeof w !== 'object') return; R.name = txt(w.n, 16) || 'Alguien'; const look = openLook(w.l), j = JSON.stringify(look); if (j !== R.lj) { R.lj = j; R.look = look; R.H?.set(look); } R.lvl = num(w.v, 1, 200, 1) | 0; if (N.info?.own && !S().wname && w.y) { S().wname = txt(w.y, 18); N.info = worldInfo(N.code, S().wname); } if (libre(S()) && w.k && num(w.k.t, 0, 1e15) > (N.sky?.t || 0)) { N.sky = { o: num(w.k.o, -24, 24), w: WEATHER[w.k.w] ? w.k.w : null, t: w.k.t }; skyT = 0; } R.clan = txt(w.c, 24); R.duel = !!w.u; R.spec = {}; if (w.d && typeof w.d === 'object') for (const k of Object.keys(w.d).slice(0, 4)) { const s = w.d[k]; if (s && Object.hasOwn(FLY, s.k)) R.spec[k] = { kind: s.k, size: num(s.s, 0.1, 1.6, 1), pal: cleanPal(s.p), scar: !!s.c, name: txt(s.n, 14), id: txt(s.i, 24), cloth: num(s.t, 0, 7, 0) | 0, fine: !!s.e, gifts: Array.isArray(s.g) ? s.g.filter((g) => Object.hasOwn(GIFTS, g)).slice(0, 3) : [] }; }
    ctx.trato.heard(R.by || R.peer, R.name, w.h);
    if (typeof w.b === 'string') { R.home = true; ctx.builds.guest('p:' + R.peer, w.b.slice(0, 3600).split(';').map((q) => { const a = q.split(','); return [a[0], +a[1], +a[2], +a[3], +a[4], +a[5]]; })); } if (!R.hi && w.n) { R.hi = true; if (now() - since > 9000) ctx.toast(`${R.name} ha entrado en este mundo`, 'good'); }
  }

  /* ---------- Lo que llega ---------- */
  function hear(R, q) {
    const t = now(), T = num(q.T, 0, 1e12, 0); if (!T) return; const o = t - T; if (R.off === null || Math.abs(o - R.off) > 2500) { R.off = o; R.buf.length = 0; for (const b of [...R.d.values(), ...R.f.values(), ...R.c.values()]) b.length = 0; } else R.off = Math.min(R.off + 0.4, o); if (R.T) R.gap = lerp(R.gap, clamp(T - R.T, 30, 900), 0.15); R.T = T; R.t = t; R.in = q.i ? txt(String(q.i), 24) : 0;
    const p = q.p; if (Array.isArray(p) && p.length > 12 && p.slice(0, 13).every(Number.isFinite)) push(R.buf, T, [clamp(p[0], -3200, 3200), clamp(p[1], -500, 1200), clamp(p[2], -3200, 3200), p[3], ...p.slice(4, 15)]); R.act2 = Array.isArray(q.a) ? q.a : null; R.ridek = q.r ? txt(String(q.r), 30) : '';
    const dn = new Set(), fn = new Set(); if (Array.isArray(q.d)) for (const a of q.d.slice(0, 9)) if (Array.isArray(a) && typeof a[0] === 'string' && a.slice(1, 9).every(Number.isFinite)) { const k = a[0].slice(0, 30); dn.add(k); if (!R.d.has(k)) R.d.set(k, []); push(R.d.get(k), T, a); if (WILD.some((w) => w.id === k)) claims.set(k, { R, busy: !!a[18], t }); }
    if (Array.isArray(q.f)) for (const a of q.f.slice(0, 14)) if (Array.isArray(a) && typeof a[0] === 'string' && a.slice(1, 9).every(Number.isFinite) && KIN[a[1] % 1000]) { const k = a[0].slice(0, 16); fn.add(k); if (!R.f.has(k)) R.f.set(k, []); push(R.f.get(k), T, a); }
    R.talk = typeof q.t === 'string' ? q.t.slice(0, 40) : ''; const cn = new Set(); if (Array.isArray(q.c)) for (const a of q.c.slice(0, 2)) if (Array.isArray(a) && typeof a[0] === 'string' && a.slice(1, 7).every(Number.isFinite)) { const k = a[0].slice(0, 40); cn.add(k); if (!R.c.has(k)) R.c.set(k, []); push(R.c.get(k), T, a); }
    for (const [M, s] of [[R.d, dn], [R.f, fn], [R.c, cn]]) for (const [k, b] of M) if (!s.has(k)) { b.miss = (b.miss || 0) + 1; if (b.miss > 6) M.delete(k); } else b.miss = 0;
    const E = Array.isArray(q.e) ? q.e.filter((e) => Array.isArray(e) && Number.isFinite(e[0])) : []; let top = R.ev; for (const e of E) { if (e[0] <= R.ev) continue; top = Math.max(top, e[0]); if (R.ev >= 0) event(R, e); } if (R.ev < 0) top = Math.max(0, top); R.ev = top;
  }
  function event(R, [, type, ...a]) {
    if (type === 'g' || type === 'h') { ctx.hook?.remote(R.peer, type, a); return; }
    if (type === 'p') { if (a[0] === me() && Number.isFinite(a[1]) && now() - (R.pinged || 0) > 1500) { R.pinged = now(); emit('q', R.peer, a[1]); } return; } if (type === 'q') { if (a[0] === me() && Number.isFinite(a[1])) ctx.medida?.pong((now() - a[1]) / 2); return; } // ida y vuelta, para medir el retraso
    if (type === 'h') return struck(R, a); if (type === 's') { const t = txt(a[0], 80); if (t) { R.say = t; R.sayT = 4 + t.length * 0.07; if (!(R.see && R.d2 < 45)) ctx.toast(`${R.name}: ${t}`); ctx.sound('tap'); } return; }
    if (type === 'c' && a.slice(0, 2).every(Number.isFinite)) { ctx.world.near(a[0], a[1], 1.2, (o, d) => { if (d < 0.5) a[2] ? pool.take(o) : pool.hit(o, 1e6, R.pos.x, R.pos.z); }); return; }
    if (type === 'x' && a.slice(0, 6).every(Number.isFinite) && R.pos.distanceTo(ctx.hero.pos) < 220) { const v = Math.hypot(a[3], a[4], a[5]); if (v > 1 && v < 90) { ctx.deeds.shoot(t1.set(a[0], a[1], a[2]), t2.set(a[3] / v, a[4] / v, a[5] / v), v, { show: true, dmg: 0 }); ctx.sound('shoot', { k: 0.4 }); } }
  }
  /** Un golpe de otra persona, o de un animal que mueve ella. Aquí se decide si vale. */
  function struck(R, [to, tgt, n, how, src]) {
    if (to !== me() || typeof tgt !== 'string') return; n = num(n, 0, 170); const t = now(); R.heat = Math.max(0, R.heat - ((t - (R.heatT || t)) / 1000) * 130); R.heatT = t; if (R.heat + n > 210) { ctx.note?.('rechazo'); return; } R.heat += n; how = txt(how, 12); const wild = typeof src === 'string' && src && (claims.get(src)?.R === R || R.f.has(src)); if (R.pos.distanceTo(ctx.hero.pos) > (wild ? 420 : 170)) return;
    if (tgt === 'p') { if (!ctx.alive || ctx.hero.safe > 0 || (!wild && !fight(R))) return; const at = wild ? { pos: V(...near(R, src)) } : R; ctx.life.hurt(n * (wild ? 1 : 0.42), at, how); if (!wild) { ctx.lastFoe = R; ctx.lastFoeT = 14; ctx.hero.stun?.(Math.atan2(ctx.hero.pos.x - R.pos.x, ctx.hero.pos.z - R.pos.z), 1.6); } return; }
    if (tgt[0] === 'd') { const D = mine(tgt.slice(1)); if (D && (D.role === 'wild' || wild || fight(R))) D.hurt(n * (D.role === 'wild' ? 1 : 0.6), R, how); return; }
    if (tgt[0] === 'b') { const b = ctx.beasts.list.find((q) => q.id === tgt.slice(1)); if (!b || b.net || (b.tame && !wild && !fight(R))) return; if (how === 'calma') ctx.beasts.calm(b); else b.hurt(n, R, how); }
  }
  const near = (R, k) => { const b = R.d.get(k) || R.f.get(k), a = b?.[b.length - 1]?.[1]; if (!a) return R.pos.toArray(); return R.d.has(k) ? a.slice(1, 4) : a.slice(2, 5); }, keyOf = (D) => (D.role === 'mate' ? 'm' : D.role === 'young' ? 'y' + D.data?.id : D.id), mine = (k) => ctx.minds.list.find((D) => !D.net && keyOf(D) === k);

  /* ---------- ¿Se puede pelear? ---------- */
  const haven = (p) => PLACES.some((q) => ['aldea', 'faro', 'reino', 'mirador'].includes(q.kind) && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 25);
  const fight = (R) => N.on && !N.friend(R.by) && !haven(R.pos) && !haven(ctx.hero.pos) && (N.info.pvp || (ctx.set.pvp && R.duel));
  N.can = (o) => fight(o.owner || o); N.friend = (id) => !!id && (id === L.id || N.social.ally(id)); N.taken = (id) => { if (!N.on) return false; for (const R of N.people.values()) if (R.spec.m?.id === id) return true; for (const o of N.owners.values()) if (o.m === id) return true; return false; };

  /* ---------- Lo que hago yo a los demás ---------- */
  function send(R, tgt, n, how, src) { if (!R || !N.on) return; const l = evs.find((e) => !e.out && e.a[1] === 'h' && e.a[2] === R.peer && e.a[3] === tgt && e.a[5] === how); if (l) l.a[4] = r1(l.a[4] + n); else emit('h', R.peer, tgt, r1(n), how, src || 0); }
  const felt = (o, by) => { if (by !== ctx.hero && by !== ctx.hero.ride) return; ctx.sound('hit'); ctx.fx.blood(o.pos.x, o.pos.y + (o.F ? 2 * o.size : (o.h || 1.8) * 0.6), o.pos.z, 6); };
  const wildBy = (by) => (by?.role === 'wild' ? by.id : by?.K && !by.tame ? by.id : 0);
  N.hit = (o, n, how, by) => { const R = o.owner || o, w = wildBy(by); if (!w && !fight(R)) return; send(R, o.tgt, n, how, w); felt(o, by); if (!w) { ctx.lastFoe = o; ctx.lastFoeT = 14; } };
  N.hitDragon = (D, n, how, by) => { if (D.role === 'guest' && !wildBy(by) && !fight(D.owner)) return; send(D.net, D.role === 'guest' ? D.tgt : 'd' + D.id, n, how, wildBy(by)); D.d.u.uHurt.value = 0.5; felt(D, by); }; N.hitBeast = (b, n, how, by) => { if (b.tame && !wildBy(by) && !fight(b.net)) return; send(b.net, 'b' + b.id, n, how, wildBy(by)); };
  N.shot = (p, d, v) => { if (N.on) emit('x', r1(p.x), r1(p.y), r1(p.z), r1(d.x * v), r1(d.y * v), r1(d.z * v)); };
  /** Quién está hablando ahora con un vecino, si hay alguien. */
  N.talker = (id) => { if (!N.on) return null; for (const R of N.people.values()) if (R.talk === id && now() - R.t < 4000) return R; return null; };
  /** Quienes viajan con otras personas, con la posición ya suavizada. */
  N.mates = (fn) => { if (N.on) for (const R of N.people.values()) if (R.off !== null) for (const [id, b] of R.c) if (b.length) fn(R, id, sample(b, t0(R), [1, 2, 3, 5], [4], (b.o ||= []))); };
  N.me2 = me;
  N.say = (t) => { t = txt(t, 80).trim(); if (!t) return; emit('s', t); N.mySay = t; ctx.toast(`${S().name}: ${t}`); if (!ctx.hero.ride) ctx.hero.A.play('point', 1.3); };

  /* ---------- Dragones: los mueve quien está más cerca ---------- */
  const busy = (D) => ['judge', 'first', 'accept', 'eat'].includes(D.ai.st);
  function take(D) { D.net = null; ctx.minds.go(D, D.mode === 'fly' ? 'fly' : 'rest'); D.ai.seed = Math.random() * 6; D.ai.tension = 0; D.gam = 0; D.wantYaw = D.yaw; D.launch = 0; }
  function yield_(D, R) { if (D.rider) return; D.net = R; D.told = false; }
  function dragons() {
    const h = ctx.hero.pos, t = now(); for (const [k, c] of claims) if (t - c.t > 1800 || !N.people.has(c.R.peer)) claims.delete(k);
    for (const D of [...ctx.minds.list]) if (D.role === 'wild') { if (N.taken(D.id) && !busy(D)) { ctx.minds.drop(D); continue; } const c = claims.get(D.id), my = D.pos.distanceTo(h); if (D.net) { if (!c) take(D); else { D.net = c.R; if (!c.busy && my < D.pos.distanceTo(c.R.pos) * 0.72 - 8) take(D); } } else if (c) { const his = D.pos.distanceTo(c.R.pos), b = busy(D); if (b !== c.busy ? c.busy : Math.abs(his - my) < 3 ? c.R.peer < me() : his < my) yield_(D, c.R); } }
    /* Compañeros y crías de otras personas. */
    let n = ctx.minds.list.filter((D) => D.role === 'guest').length; const L2 = []; for (const R of N.people.values()) for (const [k, b] of R.d) { const s = R.spec[k], a = b[b.length - 1]?.[1]; if (!s || !a) continue; const d = Math.hypot(a[1] - h.x, a[3] - h.z), id = `g:${R.peer}:${k}`, D = ctx.minds.list.find((q) => q.id === id); if (D) { if (d > ctx.q.dragonSee * 1.2 || D.kind !== s.kind || env.inside) ctx.minds.drop(D); else if (Math.abs(D.size - s.size) > 0.02) D.grow(s.size); } else if (d < ctx.q.dragonSee && !env.inside) L2.push([d, R, k, s, a, id]); } L2.sort((a, b) => a[0] - b[0]);
    for (const [, R, k, s, a, id] of L2.slice(0, 1)) { if (n >= (ctx.q.dragons || 3)) break; if (!hasDragon(s.kind)) { loadDragons([s.kind]).catch(() => {}); continue; } const D = createDrake(ctx, { id, kind: s.kind, size: s.size, pal: s.pal, scar: s.scar, gifts: s.gifts, alias: s.name || FLY[s.kind].name }); Object.assign(D, { role: 'guest', id, remote: true, owner: R, net: R, tgt: 'd' + k, key: k, ai: { st: 'guest', t: 0 } }); D.place(a[1], a[3], a[4], a[2]); ctx.minds.list.push(D); ctx.minds.live.set(id, D); n++; }
    for (const D of [...ctx.minds.list]) if (D.role === 'guest' && !D.owner.d.has(D.key)) ctx.minds.drop(D);
  }
  /** Coloca un dragón que mueve otra persona. Lo llama minds.js en cada paso. */
  N.move = (D, dt, cam) => {
    const R = D.net, b = R?.d.get(D.key || D.id); if (!b?.length || R.off === null) { D.pose(dt, cam); return; } const s = sample(b, now() - R.off - delay(R), [1, 2, 3, 6, 7, 8, 11, 12, 13], [4, 5], (D.smp ||= [])), fly = s[9] === 1;
    if (!fly && D.near < 120) s[2] = lerp(s[2], surfaceY(s[1], s[3], s[2] + 1.4), 0.7); D.pos.set(s[1], s[2], s[3]); D.yaw = D.wantYaw = s[4]; D.pitch = clamp(s[5], -1.6, 1.6); D.bank = clamp(s[6], -1.6, 1.6); D.v = num(s[7], 0, 110); D.speed = fly ? 0 : Math.min(14, D.v); D.turn = clamp(s[8], -1, 1); D.mode = fly ? 'fly' : 'ground'; D.posture = POSE[s[10]] || 'calm'; D.asleep = D.posture === 'sleep'; D.anim2 = { thrust: num(s[11], 0, 1), flare: num(s[12], 0, 1.6), dive: num(s[13], 0, 1) }; if (s[14] && !(D.jet > 0)) { D.jet = 0.3; ctx.sound(D.F.breath === 'spark' ? 'zap' : 'breath', { k: clamp(1 - D.near / 160, 0, 1) }); } else if (s[14]) D.jet = 0.3; D.hp = D.max * num(s[15], 0, 1, 1); D.launch = s[16] ? 0.2 : 0;
    const g = b[b.length - 1][1][17]; if (!g && D.seen === undefined) D.seen = 0; if (Array.isArray(g) && Number.isFinite(g[0]) && g[0] !== D.seen) { if (D.seen !== undefined && MOVES[g[1]]) { D.gesture(MOVES[g[1]], num(g[2], 0.3, 3, 1)); if (MOVES[g[1]] === 'roar') ctx.roar(D); } D.seen = g[0]; } D.look = D.posture !== 'sleep' && !fly && R.pos.distanceTo(D.pos) < 40 ? t1.copy(R.pos).setY(R.pos.y + 1.4).clone() : null; D.shake = 0; D.pose(dt, cam);
    if (D.role === 'wild' && !D.told && D.near < 45) { D.told = true; ctx.signal(D, `Ahora mira a ${R.name}. Un dragón solo atiende a quien tiene más cerca.`); }
  };
  const delay = (R) => clamp(55 + R.gap * 1.3, 110, 520);

  /* ---------- Animales ---------- */
  function adopt(b) { b.net = null; b.t = 3; if (b.alive && b.st !== 'dead') { if (b.sky) { b.fm = 'go'; b.ft = 12; b.goal = null; b.st = 'fly'; } else if (b.pool === 'sea') { b.st = 'swim'; b.ft = 0; } else ctx.beasts.set(b, 'graze', 3); } b.wantYaw = b.yaw; b.home.copy(b.pos); b.foe = null; b.give = null; }
  function fauna() {
    const h = ctx.hero.pos, list = ctx.beasts.list, id = me(); for (const R of N.people.values()) for (const [k, buf] of R.f) {
      const a = buf[buf.length - 1]?.[1]; if (!a) continue; const K = KIN[a[1] % 1000], tame = !!(a[7] & 1), b = list.find((q) => q.id === k); if (b) { if (b.net === R && b.tame) b.tk = num(a[15], 0, 15, 0) | 0; if (!b.net) { if (b.give === R.peer || (R.peer < id && !b.rider && !b.pet)) { b.net = R; b.give = null; } } else if (b.net !== R) b.net = R; else if (a[12] === id && b.alive) { adopt(b); b.trust = num(a[13], 0, 1); b.hp = b.max * num(a[8], 0, 1, 1); } continue; }
      if (env.inside || Math.hypot(a[2] - h.x, a[4] - h.z) > 175 || a[7] & 2 || list.length > 44) continue; if (!ctx.beasts.wild.ready(K)) { ctx.beasts.wild.prep(K).catch(() => {}); continue; } const g = ctx.beasts.make(K, a[2], a[4], { id: k, size: num(a[9], 0.4, 1.5, 1), yaw: a[5], coat: Math.floor(a[1] / 1000) }); g.net = R; g.pos.y = a[3]; g.tame = tame; g.remote = tame; g.owner = R; g.tgt = 'b' + k; g.name = tame ? txt(a[14], 14) : ''; g.tk = num(a[15], 0, 15, 0) | 0; if (!tame) g.remote = false;
    }
    for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; if (b.net && !b.net.f.has(b.id) && b.alive) ctx.beasts.drop(b); else if (!b.net && !b.tame && b.alive && !b.rider) { b.give = null; let bd = b.near * 0.7 - 8; if (bd > 0) for (const R of N.people.values()) { const d = R.pos.distanceTo(b.pos); if (d < 60 && d < bd) { bd = d; b.give = R.peer; } } } }
  }
  N.beast = (b, dt) => {
    const R = b.net, q = R.f.get(b.id); if (!q?.length || R.off === null) return; const s = sample(q, now() - R.off - delay(R), [2, 3, 4, 6], [5], (b.smp ||= [])), f = s[7] | 0; b.tw = clamp(wrapAngle(s[5] - b.yaw) / Math.max(dt, 0.01) * 0.3, -1, 1); const y0 = b.pos.y, wet = b.pool === 'sea'; b.pos.set(s[2], b.near < 60 && !(f & 192) && !wet ? lerp(s[3], surfaceY(s[2], s[4], s[3] + 1), 0.7) : s[3], s[4]); b.yaw = b.wantYaw = s[5]; b.speed = b.v = num(s[6], 0, 60); b.sky = !!(f & 128); if (b.sky || wet) { const vy = clamp((b.pos.y - y0) / Math.max(dt, 0.01), -20, 20); b.vz = lerp(b.vz || 0, vy, 0.25); b.pitch = lerp(b.pitch, clamp(-Math.atan2(b.vz, Math.max(1.2, b.speed)) * 0.85, -1, 1), 0.2); b.bank = lerp(b.bank, clamp(b.tw * 0.7, -0.8, 0.8), 0.15); b.glide = b.vz < -0.6 ? 1 : 0.3; b.mode = b.sky ? 'fly' : wet ? 'swim' : 'ground'; } else b.mode = 'ground'; b.lie = !!(f & 4); b.st = f & 8 ? 'fight' : f & 16 ? 'sleep' : f & 32 ? 'graze' : 'walk'; b.swim = !!(f & 64); b.sink = damp(b.sink || 0, f & 256 ? 1 : 0, 3, dt); b.hp = b.max * num(s[8], 0, 1, 1); b.look = null;
    const g = q[q.length - 1][1][10]; if (!g && b.seen === undefined) b.seen = 0; if (Array.isArray(g) && Number.isFinite(g[0]) && g[0] !== b.seen) { if (b.seen !== undefined && CRY[g[1]]) b.gesture(CRY[g[1]], num(g[2], 0.3, 2, 0.8)); b.seen = g[0]; }
    if (f & 2 && b.alive) { b.alive = false; b.st = 'dead'; b.gone = 75; b.speed = 0; const k = q[q.length - 1][1][11]; if (k && k === me()) { b.mine = true; ctx.life.xp(8 + b.max * 0.05); S().stats.kills++; } }
  };

  /* ---------- Lo que envío ---------- */
  const climbing = (h) => (!ctx.alive ? null : h.board.on ? (h.board.mode === 6 ? h.board.tell() : null) : !h.ride && h.climb?.mode ? h.climb.tell() : null);
  function mode(h) { return !ctx.alive || h.lie ? 4 : h.board.on ? 0 : h.board.off ? 1 : h.ride ? 5 : h.sit ? 3 : h.swimming ? 2 : h.ground ? 0 : 1; }
  function pack() {
    const h = ctx.hero, D = h.board.on ? null : h.ride, t = now(), P = [...N.people.values()].filter((R) => R.buf.length), close = (p, r) => P.some((R) => R.pos.distanceTo(p) < r), K = climbing(h), q = { T: Math.round(t), p: [r2(h.pos.x), r2(h.pos.y), r2(h.pos.z), r2(h.yaw), K ? K[0] : mode(h), r1(h.speed), K ? r2(K[2]) : r1(h.vel.y), (h.skid > 0 ? 32 : 0) | (h.beam ? 64 : 0) | (h.crouch ? 1 : 0) | (!ctx.alive ? 2 : 0) | (h.guard ? 4 : 0) | (h.roll > 0 ? 8 : 0) | (h.wantAim ? 16 : 0), Math.max(0, ARMS.indexOf(h.weapon)), r2(K ? K[4] : h.aim), r2(K ? K[3] : clamp(-h.cam.pitch, -0.9, 0.9)), r2(K ? K[5] : h.draw), r2(S().hp / ctx.life.maxHp()), r2(K ? K[1] : h.turn), Math.max(0, FACES.indexOf(h.H.face.mood))] };
    if (env.inside) q.i = ctx.caves?.now?.id || ctx.caves?.now?.p?.id || 1; if (act[0]) q.a = act; if (ctx.folk.talk?.c) q.t = ctx.folk.talk.id; if (!env.inside && P.length) { const c = ctx.crew.pack(); if (c.length) q.c = c; } if (D) q.r = D.F ? keyOf(D) : D.id;
    const d = []; for (const o of ctx.minds.list) { if (o.net || !o.alive || (o !== D && !close(o.pos, 1100))) continue; const a = o.anim2 || {}, fly = o.mode === 'fly', g = o.act; d.push([keyOf(o), r1(o.pos.x), r1(o.pos.y), r1(o.pos.z), r2(o.yaw), r2(o.pitch), r2(o.bank), r1(fly ? o.v : o.speed), r2(o.turn), fly ? 1 : 0, Math.max(0, POSE.indexOf(o.asleep ? 'sleep' : o.posture)), r1(a.thrust ?? 0.5), r1(a.flare), r1(a.dive), o.jet > 0 ? 1 : 0, r2(o.hp / o.max), o.launch ? 1 : 0, g && MOVES.includes(g[1]) ? [g[0], MOVES.indexOf(g[1]), r1(g[2])] : 0, o.role === 'wild' && busy(o) ? 1 : 0]); } if (d.length) q.d = d.slice(0, 8);
    const f = []; for (const b of ctx.beasts.list) if (!b.net && (b.rider || (!b.K.small && (b.tame || b.h > 0.24) && close(b.pos, b.sky ? 210 : 170)))) { let k = 1e9; for (const R of P) k = Math.min(k, R.pos.distanceTo(b.pos)); f.push([b.rider ? -1 : k, b]); } f.sort((a, b) => a[0] - b[0]);
    if (f.length) q.f = f.slice(0, 13).map(([, b]) => { const g = b.act, a = [b.id.startsWith('b') && /^b\d+$/.test(b.id) ? (b.id = tag + b.id.slice(1)) : b.id, KIN.indexOf(b.kind) + 1000 * (b.coat || 0), r1(b.pos.x), r1(b.pos.y), r1(b.pos.z), r2(b.yaw), r1(b.speed), (b.tame ? 1 : 0) | (b.alive ? 0 : 2) | (b.lie ? 4 : 0) | (b.st === 'fight' || b.st === 'flee' ? 8 : 0) | (b.st === 'sleep' ? 16 : 0) | (b.st === 'graze' || b.eatT > 0 ? 32 : 0) | (b.swim ? 64 : 0) | (b.sky ? 128 : 0) | (b.sink > 0.5 ? 256 : 0), r2(b.hp / b.max), r2(b.bs / (b.K.size || 1)), g && CRY.includes(g[1]) ? [g[0], CRY.indexOf(g[1]), r1(g[2])] : 0]; if (b.loot || b.give || b.tame) a.push(b.loot || 0, b.give || 0, r2(b.trust), b.tame ? b.name : 0, b.tame ? (b.pet?.cloth ?? ctx.tack.hash(b.name + b.kind)) + (S().gear.saddle ? 8 : 0) : 0); return a; });
    evs = evs.filter((e) => t - e.t < 2600); if (evs.length) q.e = evs.map((e) => ((e.out = true), e.a)); let j = JSON.stringify(q).length; while (j > 3700 && q.f?.length) { q.f.pop(); j = JSON.stringify(q).length; } while (j > 3700 && q.d?.length > 1) { q.d.pop(); j = JSON.stringify(q).length; } return q;
  }
  function profileOut() {
    const s = S(), m = s.mate, d = {}, sp = (x, n, id) => ({ k: x.kind, s: r2(x.size || 1), p: x.pal, c: x.scar ? 1 : undefined, n, g: x.gifts?.length ? x.gifts : undefined, i: id, t: x.t, e: x.e }); if (m) d.m = sp({ ...m.spec, t: m.cloth ?? ctx.tack.hash(m.id), e: m.saddle || s.gear.saddle ? 1 : undefined }, m.name, m.id); for (const y of s.young) if (y.hatch && Object.keys(d).length < 4) d['y' + y.id] = sp({ kind: y.kind, size: ctx.nests.size(y.age, y.adult), pal: y.pal, gifts: y.gifts }, y.name);
    const w = { n: s.name, l: packLook(s.look), v: s.lvl, y: s.wname || undefined, k: N.sky || undefined, u: ctx.set.pvp ? 1 : 0, c: N.social.clanId() || undefined, d }, H = ctx.trato.share(); if (H.length) w.h = H; if (!L.write || !L.id) { let b = '', left = 3700 - JSON.stringify(w).length; for (const p of ctx.builds.dump()) { const x = p.join(','); if (b.length + x.length + 1 > left) break; b += (b ? ';' : '') + x; } if (b) w.b = b; } return w;
  }

  /* ---------- Mi casa y mi partida, guardadas ---------- */
  let base = null, landT = 0, landS = '', bagT = 0; const landPath = () => 'land/' + L.id, mineLand = () => ({ n: S().name, v: S().lvl, at: Date.now(), b: ctx.builds.dump(), m: S().mate ? { i: S().mate.id, k: S().mate.spec.kind, n: S().mate.name } : null, c: N.social.clanId() || null, ...(ctx.crown?.share?.() || {}), ...(libre(S()) ? { g: ctx.gente.mine() } : {}) });
  /** Algo que se comparte ha cambiado: se manda sin esperar al siguiente turno. */
  N.stir = () => { landT = Math.min(landT, 1.2); };
  async function settle(s, at0, tk) {
    const g = await L.get(landPath()); if (tk !== token || !g) return; base = g.exists ? structuredClone(g.data()) : { codes: [], w: {} }; base.w ||= {}; const q = base.w[N.code]; if (Array.isArray(q?.b) && q.b.length && (!s.builds.length || (q.at || 0) > (at0 || 0) + 4000)) { const others = [...N.owners.keys()]; void others; const keep = [...ctx.builds.list].filter((p) => p.o); ctx.builds.load(q.b); for (const o of new Set(keep.map((p) => p.o))) ctx.builds.guest(o, N.owners.get(o)?.b || []); } landS = ''; landT = 2;
  }
  function saveLand(force) { if (!base || !N.on || !L.id || L.write === false) return; const w = mineLand(), { at, ...x } = w, j = JSON.stringify(x); void at; if (j === landS && !force) return; landS = j; base.w[N.code] = w; base.codes = Object.keys(base.w).slice(-12); for (const k of Object.keys(base.w)) if (!base.codes.includes(k)) delete base.w[k]; L.put(landPath(), structuredClone(base)); }
  N.built = N.unbuilt = () => { landT = Math.min(landT, 1.5); slowT = 0; }; N.claim = () => { landT = Math.min(landT, 1.5); };
  const holder = (f) => { let best = null; for (const [id, o] of N.owners) { const at = f(o); if (at && (!best || at.at < best.at)) best = { id, n: o.n, ...at }; } return best; };
  N.lotOwner = (id) => holder((o) => o.lots?.[id]); N.townOwner = (id) => holder((o) => o.towns?.[id]); N.crownOwner = (id) => holder((o) => o.crowns?.[id]); N.plotAt = (x, z, m = 0) => holder((o) => o.plots?.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + m)); N.me = () => L.id;
  /** Copia de la partida en tu espacio privado: sirve para seguir en otro móvil. */
  const cloud = (s) => (L.id && L.db ? `data/users/${L.id}/${s.mode === 'online' ? 'w-' + s.world : 'p-' + s.id}` : ''); let cloudS = '', cloudAt = -1e9;
  N.keep = (s, force) => { const p = cloud(s); if (!p || L.write === false || (!force && now() - cloudAt < 45000)) return; const { at, ...x } = s, j = JSON.stringify(x).length + x.time + '' + x.xp; void at; if (j === cloudS) return; cloudS = j; cloudAt = now(); L.put(p, { at: s.at || Date.now(), s: JSON.parse(JSON.stringify(s)) }); };
  N.fetch = async (code) => { await limit(L.dbReady, 5000); if (!L.id) return null; const g = await L.get(`data/users/${L.id}/w-${code}`, 7000); return g?.exists ? g.data() : null; };
  N.erased = (s) => { const p = cloud(s); if (p) L.try(() => L.db.doc(p).delete()); };
  /** Al abrir: trae las partidas guardadas desde otro móvil. */
  L.dbReady.then(async () => { if (!L.id || !L.db) return; const r = await limit(L.try(() => L.db.collection('data/users/' + L.id).get()), 9000); if (r?.ok) ctx.import?.(r.v.docs.filter((d) => d.exists).map((d) => d.data()).filter((d) => d?.s && typeof d.s === 'object').map((d) => ({ at: num(d.at, 0, 1e15), s: structuredClone(d.s) }))); });

  /* ---------- Entrar y salir ---------- */
  N.enter = async (s) => {
    N.leave(true); if (s.mode !== 'online') return; const tk = ++token, at0 = s.at0 || 0, code = (s.world = /^[a-z0-9]{3,12}$/i.test(s.world || '') ? s.world : 'valle'); N.on = true; since = now(); N.code = code; N.sky = null; N.info = worldInfo(code, s.wname); env.auto = false; const t = Date.now() / 1000; setSky(hourAt(t), skyAt(t), true); ctx.builds.allow = (o) => N.friend(o); landS = slowS = ''; base = null; evs = []; box.innerHTML = ''; N.social.enter(code);
    pool.hit ||= ctx.world.hit; pool.take ||= ctx.world.take; ctx.world.hit = (o, ...a) => { const r = pool.hit(o, ...a); if (r && N.on && !o.mine) emit('c', r1(o.x), r1(o.z), 0); return r; }; ctx.world.take = (o) => { pool.take(o); if (N.on) emit('c', r1(o.x), r1(o.z), 1); };
    if (s.host && !s.told) { s.told = 1; setTimeout(() => { if (tk === token && !ctx.ui.busy) N.social.showCode(); }, 1500); } await limit(L.roomReady, 15000); if (tk !== token) return; if (!L.room) { ctx.ui.signal('Sin conexión con otras personas. Puedes jugar igual y se guarda en tu móvil.', 'bad'); } else { const [a, b] = await Promise.all([L.chan('v-' + code.toLowerCase(), code), L.chan('c-' + code.toLowerCase(), code)]); if (tk !== token) { a.leave(); b.leave(); return; } fast = a; slow = b; N.up = true; L.room.presence({ z: code }).catch(() => {}); }
    await limit(L.dbReady, 20000); if (tk !== token || !L.db || !L.id) return; await settle(s, at0, tk); if (tk !== token) return;
    offs.push(L.watch(L.db.collection('land').where('codes', 'array-contains', code), (snap) => { if (tk !== token) return; const seen = new Set(); for (const d of snap.docs) { if (d.id === L.id || !d.exists) continue; const w = d.data()?.w?.[code]; if (!w) continue; seen.add(d.id); const o = N.owners.get(d.id); if (o && o.at === w.at) continue; N.owners.set(d.id, { at: w.at, n: txt(w.n, 16) || 'Alguien', v: num(w.v, 1, 200, 1), m: txt(w.m?.i, 24), c: txt(w.c, 24), b: w.b, mate: w.m && Object.hasOwn(FLY, w.m.k) ? { k: w.m.k, n: txt(w.m.n, 14) } : null, ...ctx.crown.parse(w) }); ctx.builds.guest(d.id, w.b); ctx.crown.guest(d.id); if (libre(s)) ctx.gente.guest(d.id, w.g); } for (const k of [...N.owners.keys()]) if (!seen.has(k)) { N.owners.delete(k); ctx.builds.guest(k, []); ctx.crown.guest(k); ctx.gente.gone(k); } ctx.crown.settleClaims(); })); N.social.data();
  };
  N.leave = (quiet) => { if (N.on && !quiet) { saveLand(); if (S()) N.keep(S(), true); } token++; const was = N.on; N.on = N.up = N.lost = false; for (const f of offs) f(); offs = []; if (was) for (const R of [...N.people.values()]) part(R); N.people.clear(); claims.clear(); for (const k of N.owners.keys()) ctx.builds.guest(k, []); { const K = [...N.owners.keys()]; N.owners.clear(); for (const k of K) ctx.crown?.guest(k); } fast?.leave(); slow?.leave(); fast = slow = null; base = null; box.innerHTML = ''; ctx.builds.allow = () => true; if (pool.hit) { ctx.world.hit = pool.hit; ctx.world.take = pool.take; } L.room?.presence({ z: null }).catch(() => {}); N.social.leave(); };
  addEventListener('pagehide', () => { if (N.on) { saveLand(); N.keep(S(), true); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && N.on) { saveLand(); N.keep(S(), true); } });

  /** Hora y clima de un mundo creativo compartido: vale lo último que alguien elija. */
  N.setSky = ({ hour, weather }) => { const base0 = hourAt(Date.now() / 1000); N.sky = { o: hour === undefined ? N.sky?.o || 0 : r2(hour - base0), w: weather === undefined ? N.sky?.w || null : weather, t: Date.now() }; skyT = 0; slowT = 0; if (hour !== undefined) setSky(hour); };
  void MINE;

  /* ---------- Cada paso ---------- */
  N.each = (fn) => { if (N.on) for (const R of N.people.values()) if (R.buf.length && R.alive) fn(R); };
  N.update = (dt) => {
    if (!N.on) return; const t = now(), h = ctx.hero, wt = Date.now() / 1000; if ((pingT -= dt) < 0) { pingT = 5; for (const R of N.people.values()) if (R.buf.length) { emit('p', R.peer, Math.round(t)); break; } } if (!ctx.film3?.on) env.hour = (hourAt(wt) + (N.sky?.o || 0) + 24) % 24; if ((skyT -= dt) < 0 && !ctx.film3?.on) { skyT = 2; const w = N.sky?.w || skyAt(wt); if (w !== env.weather && WEATHER[w]) setSky(NaN, w); } if (h.A.act && h.A.actT === 0 && HANDS.includes(h.A.act)) act = [(act[0] % 9999) + 1, HANDS.indexOf(h.A.act), r1(h.A.actL)];
    if (fast) {
      const down = !L.up || !fast.R; if (down) { if ((lostT += dt) > 2.5 && !N.lost) { N.lost = true; ctx.toast('Conexión perdida. Sigues jugando y vuelvo a conectar', 'bad'); } } else { if (N.lost) ctx.toast('Conectado otra vez', 'good'); lostT = 0; N.lost = false; }
      const seen = new Set(); for (const p of fast.peers()) { seen.add(p.peer); const R = N.people.get(p.peer) || person(p); R.by = p.by; R.bye = 0; const q = p.presence.q; if (q && q !== R.q && typeof q === 'object') { R.q = q; hear(R, q); } } for (const p of slow.peers()) { const R = N.people.get(p.peer), w = p.presence.w; if (R && w && w !== R.w) { R.w = w; profile(R, w); } } for (const R of [...N.people.values()]) if (!seen.has(R.peer) && !N.lost && (R.bye += dt) > 3.5) part(R, true);
      let cl = 1e9; for (const R of N.people.values()) cl = Math.min(cl, R.pos.distanceTo(h.pos)); const urgent = evs.some((e) => !e.out); if ((sendT -= dt) < 0 || (urgent && sendT < 0.06)) { sendT = cl < 170 ? 0.095 : cl < 600 ? 0.2 : N.people.size ? 0.6 : 1.5; fast.set({ q: pack() }); }
      if ((slowT -= dt) < 0) { slowT = 3; const w = profileOut(), j = JSON.stringify(w); if (j !== slowS) { slowS = j; slow.set({ w }); } }
    }
    if ((thinkT -= dt) < 0) { thinkT = 0.25; dragons(); fauna(); crowd(); } if ((landT -= dt) < 0) { landT = 12; saveLand(); } if ((bagT -= dt) < 0) { bagT = 50; } for (const R of N.people.values()) walk(R, dt);
  };
  /** Solo se dibujan las personas más cercanas; las demás salen en el mapa. */
  function crowd() { const h = ctx.hero.pos, id = env.inside ? String(ctx.caves?.now?.id || ctx.caves?.now?.p?.id || 1) : 0, A = [...N.people.values()].filter((R) => R.buf.length); for (const R of A) R.d2 = R.pos.distanceTo(h) + (R.in !== id ? 1e6 : 0); A.sort((a, b) => a.d2 - b.d2); let n = 0, made = false; for (const R of A) { R.see = R.d2 < 190 && n < (ctx.q.people || 3) + 1; if (R.see) { n++; if (!R.H && !made && R.look) { made = true; wake(R); } } else if (R.H && (R.d2 > 230 || n > 6)) rest(R); if (R.H) R.H.root.visible = R.see; } }
  const hp = { l: V(), r: V() }, ground = { y: 0, f: (x, z) => surfaceY(x, z, ground.y + 0.4) };
  function walk(R, dt) {
    if (!R.buf.length || R.off === null) return; const s = sample(R.buf, t0(R), [0, 1, 2, 5, 6, 9, 10, 11, 13], [3], R.st), m = s[4] | 0, f = s[7] | 0; R.vel.set((s[0] - R.pos.x) / Math.max(dt, 1e-3), 0, (s[2] - R.pos.z) / Math.max(dt, 1e-3)); R.pos.set(s[0], s[1], s[2]); R.yaw = s[3]; R.hp = num(s[12], 0, 1, 1); R.alive = !(f & 2); R.ground = m === 0; R.mode = m; if (R.sayT > 0) R.sayT -= dt; if (!R.H || !R.see) return;
    const r = R.H.root, D = m === 5 && R.ridek ? ctx.minds.list.find((q) => q.net === R && (q.key || q.id) === R.ridek) || ctx.beasts.list.find((q) => q.net === R && q.id === R.ridek) : null, w = ARMS[s[8] | 0] || 'none'; if (w !== R.wep) { R.wep = w; R.A.equip('r', null); R.A.equip('l', null); const n = w === 'darts' ? 'bow' : w, g = n === 'none' ? null : makeGear(n); if (g) R.A.equip(n === 'bow' ? 'l' : 'r', g); }
    if (R.d2 < 15 && R.H.ready) { const F = R.H.face; F.mood = FACES[R.buf[R.buf.length - 1][1][14]] || 'normal'; F.k = 1; if (R.sayT > 0.6 && R.sayT > (R.say?.length || 0) * 0.02) F.talk = 0.2; F.update(dt); } R.H.detail(R.d2 < 22);
    const a = R.act2; if (!a && R.act === undefined && R.buf.length) R.act = 0; if (a && Number.isFinite(a[0]) && a[0] !== R.act) { if (R.act !== undefined && HANDS[a[1]]) R.A.play(HANDS[a[1]], num(a[2], 0.2, 9, 0.7)); R.act = a[0]; } if (R.d2 > 55 && (R.skip = !R.skip)) { R.late = dt; return; } dt += R.late || 0; R.late = 0; const p = R.pos;
    if (D) { D.seat(t1, q1); r.quaternion.copy(q1); r.position.copy(t1).addScaledVector(t2.set(0, 1, 0).applyQuaternion(q1), -0.06 + (D.tackUp || 0)); p.copy(r.position); R.yaw = D.yaw; const fly = D.mode === 'fly'; let hands = null; if (D.rein) { D.rein(hp); hands = hp; } R.A.update(dt, { mode: 'ride', vy: 0, pitch: D.pitch, bank: D.bank, gallop: fly ? clamp((D.v - 18) / 36, 0, 1) : clamp(D.speed / 12, 0, 0.5), width: D.girth ?? 0.4 * Math.min(1.2, D.size), armed: null, look: null, x: p.x, y: p.y, z: p.z, yaw: R.yaw, hands }); return; }
    if (m >= 6) { // trepando, colgado, en una cuerda o en la tirolina
      const G = (R.climb ||= createClimber()), L = G.update(dt, p, R.yaw, m, { vx: num(s[13], -1.8, 1.8), vy: num(s[6], -4, 4), tilt: num(s[10], -0.7, 0.8), edge: num(s[9], -1.5, 3), k: num(s[11], 0, 1) }, r.quaternion); r.position.copy(p); for (const k of ['l', 'r']) if (R.A.hold[k]) R.A.hold[k].visible = false; R.stow = true;
      R.A.update(dt, { mode: 'climb', climb: L, hands: { l: L.hl, r: L.hr }, speed: 0, vy: 0, turn: 0, armed: null, look: null, x: p.x, y: p.y, z: p.z, yaw: R.yaw }); return;
    }
    if (R.stow) { R.stow = false; if (R.climb) R.climb.mode = 0; for (const k of ['l', 'r']) if (R.A.hold[k]) R.A.hold[k].visible = true; }
    ground.y = p.y; if (m === 0) p.y = lerp(p.y, surfaceY(p.x, p.z, p.y + 0.6), 0.75); r.position.copy(p); r.rotation.set(0, R.yaw, 0); if (f & 8) { R.roll = (R.roll || 0) + dt / 0.5; r.quaternion.multiply(q1.setFromAxisAngle(t1.set(1, 0, 0), Math.min(1, R.roll) * Math.PI * 2)); r.position.y += 0.55; r.position.add(t2.set(0, -0.55, 0).applyQuaternion(r.quaternion)); } else R.roll = 0;
    const n = R.wep === 'darts' ? 'bow' : R.wep; R.A.update(dt, { ground: ground.f, mode: ['foot', 'air', 'swim', 'sit', 'lie', 'foot'][m] || 'foot', speed: num(s[5], 0, 9), vy: num(s[6], -60, 20), turn: num(s[13], -1, 1), skid: !!(f & 32), beam: !!(f & 64), crouch: !!(f & 9), aim: num(s[9], 0, 1), aimPitch: num(s[10], -1, 1), draw: num(s[11], 0, 1), armed: n === 'none' ? null : n, guard: !!(f & 4), look: R.d2 < 7 ? t1.copy(ctx.hero.pos).setY(ctx.hero.pos.y + 1.6) : null, x: p.x, y: p.y, z: p.z, yaw: R.yaw });
  }
  const t0 = (R) => now() - R.off - delay(R);
  /** Nombres sobre la cabeza. Se colocan con la cámara ya puesta. */
  N.draw = (cam) => {
    if (!N.on) return; for (const R of N.people.values()) { const on = R.see && R.H && R.d2 < 75 && R.hi; let e = R.el; if (!on) { if (e) e.hidden = true; continue; } if (!e) { e = R.el = document.createElement('div'); e.innerHTML = '<q></q><b></b><i></i>'; box.append(e); } t1.copy(R.pos); t1.y += (R.mode === 3 ? 1.35 : R.mode === 4 ? 0.7 : R.H.height || 1.8) + 0.32; t1.project(cam); if (t1.z > 1 || Math.abs(t1.x) > 1.1 || Math.abs(t1.y) > 1.1) { e.hidden = true; continue; } e.hidden = false; const C = N.social.tag(R.clan), k = clamp(1.15 - R.d2 / 110, 0.6, 1.1), j = R.name + C + (R.sayT > 0 ? R.say : '') + Math.round(R.hp * 20) + fight(R); if (e.j !== j) { e.j = j; e.children[1].textContent = (C ? `[${C}] ` : '') + R.name; e.children[0].textContent = R.say; e.children[0].hidden = !(R.sayT > 0); e.children[2].style.setProperty('--h', R.hp); e.children[2].hidden = R.hp > 0.98; e.className = fight(R) ? 'foe' : N.friend(R.by) ? 'ally' : ''; } e.style.transform = `translate(${((t1.x + 1) / 2) * innerWidth}px,${((1 - t1.y) / 2) * innerHeight}px) translate(-50%,-100%) scale(${k})`; }
  };
  N.actions = (add) => { if (!N.on || env.inside) return; for (const R of N.people.values()) if (R.see && R.hi && R.d2 < 3.2 && R.alive && !fight(R)) add(3.6, R.d2, `Hablar con ${R.name}`, 'net', () => N.social.meet(R)); };
  N.social = createSocial(ctx, N); void damp; return N;
}
