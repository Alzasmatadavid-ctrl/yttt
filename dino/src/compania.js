import * as THREE from 'three';
import { env } from './env.js';
import { makeGear } from './gear.js';
import { lista } from './craft.js';
import * as M from './memoria.js';
import { WATER, clamp, damp, surfaceY, wrapAngle } from './util.js';

/* Quienes viajan contigo: van unos pasos detrás, pelean o se resguardan según su carácter, y echan una mano con su oficio. */
const ARMA = { guardia: 'spear', cazador: 'bow', jinete: 'sword', herrero: 'hammer', minero: 'pick', carpintero: 'axe', campesino: 'axe', aldeano: 'axe', pescador: 'spear' };
const GOLPE = { spear: ['thrust', 17, 2.2], sword: ['slash', 19, 1.7], hammer: ['chop', 16, 1.6], pick: ['chop', 15, 1.7], axe: ['chop', 15, 1.7] };
/** Lo que cada oficio recoge por el camino, cada par de minutos. */
const APORTA = { minero: { ore: 1, stone: 3 }, carpintero: { wood: 5 }, campesino: { herb: 1, berry: 3 }, aldeano: { wood: 3, fiber: 3 }, pescador: { fish: 1 }, cazador: { meat: 1 }, erudito: { herb: 2 }, monje: { herb: 1 }, guia: { berry: 3 } };
export const enCamino = (rol) => (rol === 'sanador' ? 'Te cura cuando caes por debajo de la mitad' : GOLPE[ARMA[rol]] || rol === 'cazador' ? 'Pelea a tu lado' : 'Te acompaña') + (APORTA[rol] ? ` y recoge ${lista(APORTA[rol])} de vez en cuando` : '');

export function createCrew(ctx) {
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), E = new THREE.Vector3(), eye = (h) => E.set(h.pos.x, h.pos.y + 1.62, h.pos.z);
  const C = { list: [], guests: new Map() }, S = () => ctx.save, T = () => ctx.trato, pidOf = (id) => id.split(':')[0]; let slow = 0;
  C.of = (n) => C.list.find((c) => c.n === n);
  function add(n, q) {
    const v = T().X.sheet(n).t.valentia, c = { n, q, id: n.id, stay: !!q.stay, max: 90 + Math.round(v * 60), hp: 0, brave: v > 0.42 || ['guardia', 'cazador', 'jinete'].includes(n.role), foe: null, cd: 1, think: 0, say: 50 + Math.random() * 50, work: 90 + Math.random() * 50, stuck: 0, side: 1, draw: 0, bye: 0, down: 0 }; c.hp = c.max; n.crew = c; n.away = true; n.tame = true; n.alive = true; n.r = 0.35; n.h = 1.75; n.greet = 1e9; if (n.c) { n.c.away = true; n.c.ov = null; } n.hurt = (d, by) => hurt(c, d, by); C.list.push(c); return c;
  }
  /** Alguien se une. `until`: hasta cuándo, si es un contrato. */
  C.join = (n, until) => { if (S().crew.some((q) => q.id === n.id)) return; const q = { id: n.id, until: until || null, stay: false }; S().crew.push(q); add(n, q); ctx.ui.signal(`${n.name} va contigo`, 'good'); ctx.sound('find'); ctx.persist(); };
  /** Alguien vuelve a casa: porque se lo pides, porque acaba el contrato o porque está mal. */
  C.leave = (n, how) => { const c = C.of(n); S().crew = S().crew.filter((q) => q.id !== n.id); if (!c || c.bye) return; c.foe = null; c.bye = how === 'herida' ? 0.01 : 6.5; if (how === 'fin') T().bubble(n, T().X.line(n, 'vuelve')); if (how !== 'casa') ctx.ui.toast(how === 'herida' ? `${n.name} no puede más y vuelve a casa a curarse` : `${n.name} ha cumplido su día y vuelve a casa`, how === 'herida' ? 'bad' : ''); ctx.persist(); };
  function gone(c) { const n = c.n; C.list.splice(C.list.indexOf(c), 1); n.crew = null; n.away = n.tame = false; n.hurt = null; n.greet = 30; n.held = undefined; n.A?.equip('r', null); n.A?.equip('l', null); if (n.c) { n.c.away = false; n.c.pos.copy(n.pos); n.c.fresh = Math.hypot(n.pos.x - n.c.T.p.x, n.pos.z - n.c.T.p.z) > n.c.T.p.r + 10; } if (!n.c || n.c.fresh) ctx.folk.rest(n); }
  C.stay = (n, v) => { const c = C.of(n); if (!c) return; c.stay = v; c.q.stay = v; ctx.ui.toast(v ? `${n.name} espera aquí` : `${n.name} te sigue`); };
  C.clear = () => { for (const g of C.guests.values()) { g.n.guest = null; g.n.away = g.n.tame = false; if (g.n.c) g.n.c.away = false; } C.guests.clear(); for (const c of [...C.list]) { const n = c.n; n.crew = null; n.away = n.tame = false; if (n.c) n.c.away = false; if (n.H) ctx.folk.rest(n); } C.list.length = 0; };
  /** Al cargar la partida: aparecen a tu lado. */
  C.begin = () => { C.clear(); for (const q of [...S().crew]) { const W = ctx.towns.get(pidOf(q.id)), n = W && ctx.crowd.folk(W).find((o) => o.id === q.id); if (!n) { S().crew = S().crew.filter((o) => o !== q); continue; } const c = add(n, q); bring(c, 5.5, true); } };
  /** Reaparece detrás de ti, fuera de la vista. */
  function bring(c, r, any) { const h = ctx.hero, n = c.n; for (let i = 0; i < 14; i++) { const a = h.cam.yaw + Math.PI + (Math.random() - 0.5) * (any ? 2.4 : 1.4), x = h.pos.x + Math.sin(a) * r, z = h.pos.z + Math.cos(a) * r, y = surfaceY(x, z, h.pos.y + 6); if (y < WATER - 0.4 || Math.abs(y - h.pos.y) > (any ? 3 : 14)) continue; n.pos.set(x, y, z); n.yaw = a + Math.PI; c.stuck = 0; return true; } if (any) n.pos.copy(h.pos); return false; }
  function hurt(c, d, by) { if (c.down || c.bye) return; const n = c.n; c.hp -= d * 0.8; n.A?.play('hit', 0.45); ctx.fx.blood(n.pos.x, n.pos.y + 1.1, n.pos.z, 4); n.mood = 'enfadado'; n.moodT = 2; if (by?.pos && c.brave && !by.F) c.foe = by; if (c.hp <= 0) { c.down = 4.5; c.foe = null; T().bubble(n, '¡Me ha dado!'); M.rec(S().mem, n.id).use.herido = T().now() + 1; } }
  /** A quién hay que pararle los pies. */
  function enemy(c) {
    const n = c.n, h = ctx.hero, f = ctx.foe(), near = (o, r) => o && !o.F && !o.remote && !o.tame && o.alive !== false && Math.hypot(o.pos.x - n.pos.x, o.pos.z - n.pos.z) < r; if (near(f, 28) && f.K) return f; let b = null, bd = 26;
    for (const q of ctx.beasts.list) { if (!q.alive || q.tame || q.K.small || q.st !== 'fight' || q.sky) continue; const w = q.foe, us = w === h || w === h.ride || w?.crew || w?.tame; if (!us) continue; const d = Math.hypot(q.pos.x - n.pos.x, q.pos.z - n.pos.z); if (d < bd) { bd = d; b = q; } } return b;
  }

  /* ---------- Un paso de cada cual ---------- */
  function step(c, dt, i) {
    const n = c.n, p = n.pos, h = ctx.hero, D = h.ride, up = D?.mode === 'fly' || h.free; n.d = Math.hypot(p.x - h.pos.x, p.z - h.pos.z) + Math.abs(p.y - h.pos.y) * 0.5; if (!n.H) return; let yaw = n.yaw, sp = 0, aim = 0, crouch = false, look = null, mode = 'foot'; const to = (x, z) => Math.atan2(x - p.x, z - p.z), talk = T().who() === n;
    c.cd -= dt; if ((c.think -= dt) < 0) { c.think = 0.3; const e = c.bye || c.down || talk ? null : enemy(c); c.foe = c.brave ? e : null; c.fear = !c.brave && e ? e : null; } const f = c.foe && c.foe.alive !== false ? c.foe : null;
    if (c.down > 0) { c.down -= dt; mode = 'lie'; if (c.down <= 0) { c.down = 0; C.leave(n, 'herida'); } }
    else if (c.bye > 0) { c.bye -= dt; const W = n.c?.T.p; yaw = W ? to(W.x, W.z) : h.yaw + Math.PI; sp = 2.4; if (c.bye <= 0) return gone(c); }
    else if (talk) yaw = to(h.pos.x, h.pos.z);
    else if (f) { // pelear
      const d = Math.hypot(f.pos.x - p.x, f.pos.z - p.z), bow = ARMA[n.role] === 'bow', G = GOLPE[ARMA[n.role]] || GOLPE.axe, R = G[2] + (f.r || 0.8); yaw = to(f.pos.x, f.pos.z); look = f.pos; n.mood = 'enfadado'; n.moodT = 1;
      if (bow) { aim = 1; if (d > 24) { sp = 5.5; aim = 0; } else if (d < 6.5) { yaw += Math.PI; sp = 5; aim = 0; } c.draw = aim ? Math.min(1, c.draw + dt / 0.9) : 0; if (aim && c.draw >= 1 && c.cd < 0) { c.cd = 1.9; c.draw = 0; const o = n.H.bones.hand_l.getWorldPosition(v), t = v2.set(f.pos.x, f.pos.y + (f.h || 1) * 0.55, f.pos.z).sub(o), l = t.length(); t.y += l * l * 0.0028; ctx.deeds.shoot(o, t.normalize(), 42, { dmg: 15, by: n }); ctx.sound('shoot', { k: 0.6 }); } }
      else if (d > R) sp = Math.min(6.4, 2.5 + d); else if (c.cd < 0) { c.cd = 1.35 + Math.random() * 0.5; c.hit = 0.36; n.A.play(Math.random() < 0.3 && G[0] === 'slash' ? 'back' : G[0], 0.8); ctx.sound('swing', { k: 0.6 }); }
      if (c.hit > 0 && (c.hit -= dt) <= 0 && d < R + 0.8) ctx.damage(f, G[1] * (0.85 + Math.random() * 0.3), n, 'golpe');
    } else if (c.fear) { const d = Math.hypot(c.fear.pos.x - p.x, c.fear.pos.z - p.z); n.mood = 'asustado'; n.moodT = 1; if (d < 13) { yaw = to(c.fear.pos.x, c.fear.pos.z) + Math.PI; sp = 5.6; } else { yaw = to(c.fear.pos.x, c.fear.pos.z); crouch = true; if (!n.A.playing()) n.A.play('cower', 1.6); } }
    else if (!c.stay && !up && !env.inside) { // seguir, a más de cinco metros
      const base = D ? D.yaw : h.yaw, a = base + Math.PI + (i % 2 ? -0.55 : 0.55), R = 5.6 + i * 0.8 + (D ? 1.5 + (D.h || 2 * (D.size || 1)) * 0.6 : 0), x = h.pos.x + Math.sin(a) * R, z = h.pos.z + Math.cos(a) * R, d = Math.hypot(x - p.x, z - p.z), v0 = D ? D.speed : h.speed, facing = Math.abs(wrapAngle(Math.atan2(p.x - h.pos.x, p.z - h.pos.z) - h.yaw)) < 0.7;
      if ((facing && n.d < 9.5 && !D) || d < 1.3 || (n.d < 7.5 && v0 < 0.5 && n.d > 3)) { if (n.d < 9) look = eye(h); if (n.d < 4 && v0 < 0.4) yaw = to(h.pos.x, h.pos.z); } else { yaw = to(x, z) + (c.dodge > 0 ? c.side * 1.1 : 0); sp = d > 10 ? 7.2 : d > 4 ? Math.max(v0 * 1.12, 3.4) : Math.min(5, Math.max(v0, 1.5)); }
      c.dodge = (c.dodge || 0) - dt; if (sp > 1) { c.gone = (c.gone || 0) + dt; if (c.gone > 1.3) { const m = Math.hypot(p.x - (c.ox ?? p.x + 9), p.z - (c.oz ?? p.z)); c.gone = 0; c.ox = p.x; c.oz = p.z; if (m < 0.8) { c.stuck++; c.dodge = 0.9; c.side = -c.side; } else c.stuck = Math.max(0, c.stuck - 1); } } if ((n.d > 72 || c.stuck > 4) && (c.lost = (c.lost || 0) + dt) > 0.8) { c.lost = 0; bring(c, 19); }
    } else if (n.d < 9) look = eye(h);
    /* moverse */
    const t = wrapAngle(yaw - n.yaw), Tn = clamp(t, -dt * 7, dt * 7); n.yaw = wrapAngle(n.yaw + Tn); const fl0 = surfaceY(p.x, p.z, p.y + 0.9), wet = WATER - fl0 > 1.35; if (wet) sp = Math.min(sp, 2.3); n.sp = damp(n.sp, Math.abs(t) > 1.6 ? 0 : sp, 7, dt); if (n.sp > 0.03) { p.x += Math.sin(n.yaw) * n.sp * dt; p.z += Math.cos(n.yaw) * n.sp * dt; if (!env.inside) { ctx.trunks(p, 0.34); ctx.push(p, 0.34); } } const fl = surfaceY(p.x, p.z, p.y + 0.9); if (wet && mode === 'foot') { mode = 'swim'; p.y = damp(p.y, WATER - 1.42, 6, dt); } else if (fl > p.y - 0.8) { p.y = damp(p.y, fl, 16, dt); n.vy = 0; } else { n.vy = (n.vy || 0) - 16 * dt; p.y = Math.max(fl, p.y + n.vy * dt); }
    /* armas a la vista solo si hacen falta */
    const w = (f || c.fear || c.armT > 0) && ARMA[n.role] ? ARMA[n.role] : ['guardia', 'pescador'].includes(n.role) ? 'spear' : null; c.armT = f ? 5 : (c.armT || 0) - dt; if (w !== n.held) { n.held = w; n.A.equip('r', null); n.A.equip('l', null); const g = w && makeGear(w); if (g) n.A.equip(w === 'bow' ? 'l' : 'r', g); }
    n.H.root.position.copy(p); n.H.root.rotation.y = n.yaw; n.H.root.visible = !env.inside; if (env.inside) return; n.A.update(dt, { mode, crouch, speed: n.sp, turn: clamp(Tn / Math.max(dt, 1e-3) / 4, -1, 1), look, aim, draw: c.draw, armed: w, vy: n.vy || 0, x: p.x, y: p.y, z: p.z, yaw: n.yaw, ground: n.d < 14 && mode === 'foot' ? (x, z) => surfaceY(x, z, p.y + 0.5) : null }); ctx.folk.face(n, dt);
    if (!f && !c.fear) c.hp = Math.min(c.max, c.hp + dt * 2.2);
  }
  /** Ayudas del oficio, comentarios y fin de los contratos. */
  function chores(dt) {
    const s = S(), h = ctx.hero, now = T().now(); for (const c of [...C.list]) {
      const n = c.n; if (c.bye || c.down) continue; if (c.q.until && c.q.until <= now) { C.leave(n, 'fin'); continue; } if (env.inside || c.stay || n.d > 25 || c.foe || c.fear || T().busy()) continue;
      if (n.role === 'sanador' && s.hp < ctx.life.maxHp() * 0.5 && (c.cure || 0) < now) { c.cure = now + 0.12; s.hp = Math.min(ctx.life.maxHp(), s.hp + 28); s.ill.bleed = 0; T().bubble(n, 'Quieto. Aprieta aquí.'); n.A?.play('offer'); ctx.toast(`${n.name} te ha curado`, 'good'); ctx.sound('craft'); }
      if ((c.work -= dt) < 0) { c.work = 130 + Math.random() * 60; const g = APORTA[n.role]; if (g && !(n.role === 'pescador' && Math.abs(n.pos.y - WATER) > 6)) { n.A?.play('gather', 1.2); setTimeout(() => { if (S() !== s) return; ctx.life.gain(g, 1, true); ctx.toast(`${n.name} ha recogido ${lista(g)}`); }, 900); } }
      if ((c.say -= dt) < 0) { c.say = 85 + Math.random() * 80; if (n.d < 14 && !h.ride) T().bubble(n, T().X.line(n, 'comp')); }
    }
  }
  /* ---------- Quienes viajan con otras personas ---------- */
  const HAND = ['', 'spear', 'bow', 'sword', 'hammer', 'pick', 'axe'], HECHO = ['thrust', 'slash', 'back', 'chop', 'gather', 'offer', 'hit', 'wave', 'talk', 'cower'];
  C.pack = () => C.list.filter((c) => !c.bye && c.n.H).map((c) => { const n = c.n, p = n.pos, r = (v) => Math.round(v * 100) / 100, k = HECHO.indexOf(n.A.act); if (k >= 0 && n.A.actT < (c.at ?? 1e9)) c.seq = ((c.seq || 0) % 999) + 1; c.at = k >= 0 ? n.A.actT : 1e9; return [n.id, r(p.x), r(p.y), r(p.z), r(n.yaw), r(n.sp), c.down ? 4 : 0, Math.max(0, HAND.indexOf(n.held || '')), r(c.draw), c.seq || 0, Math.max(0, k)]; });
  function away(dt) {
    const seen = new Set(); ctx.net.mates((R, id, s) => {
      if (C.list.some((c) => c.id === id)) return; let g = C.guests.get(id); if (!g) { const W = ctx.towns.get(pidOf(id)), n = W && ctx.crowd.folk(W).find((q) => q.id === id); if (!n) return; if (T().who() === n) T().end(); g = { n, R, act: s[9] }; n.guest = R; n.away = n.tame = true; if (n.c) { n.c.away = true; n.c.ov = null; } C.guests.set(id, g); }
      seen.add(id); const n = g.n, p = n.pos, sw = n.yaw; n.guest = g.R = R; p.set(s[1], s[2], s[3]); n.yaw = s[4]; n.sp = clamp(s[5], 0, 9); if (!n.H) return; if (n.d < 60) p.y += (surfaceY(p.x, p.z, p.y + 0.6) - p.y) * 0.75; n.d = Math.hypot(p.x - ctx.hero.pos.x, p.z - ctx.hero.pos.z); n.H.root.visible = !env.inside; if (env.inside) return; const w = HAND[s[7]] || null; if (w !== n.held) { n.held = w; n.A.equip('r', null); n.A.equip('l', null); const q = w && makeGear(w); if (q) n.A.equip(w === 'bow' ? 'l' : 'r', q); } if (s[9] !== g.act) { g.act = s[9]; if (HECHO[s[10]]) n.A.play(HECHO[s[10]]); }
      n.H.root.position.copy(p); n.H.root.rotation.y = n.yaw; n.A.update(dt, { mode: s[6] === 4 ? 'lie' : WATER - surfaceY(p.x, p.z, p.y + 0.9) > 1.35 ? 'swim' : 'foot', speed: n.sp, turn: clamp(wrapAngle(n.yaw - sw) / Math.max(dt, 1e-3) / 4, -1, 1), look: null, aim: s[8] > 0 ? 1 : 0, draw: clamp(s[8], 0, 1), armed: w, vy: 0, x: p.x, y: p.y, z: p.z, yaw: n.yaw }); ctx.folk.face(n, dt);
    }); for (const [id, g] of C.guests) if (!seen.has(id)) { const n = g.n; C.guests.delete(id); n.guest = null; n.away = n.tame = false; n.held = undefined; n.A?.equip('r', null); n.A?.equip('l', null); if (n.c) { n.c.away = false; n.c.fresh = true; } ctx.folk.rest(n); }
  }
  C.update = (dt) => { if (ctx.net.on || C.guests.size) away(dt); if (!C.list.length) return; C.list.slice().forEach((c, i) => step(c, dt, i)); if ((slow -= dt) < 0) { chores(1 - slow); slow = 1; } };
  return C;
}
