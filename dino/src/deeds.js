import { libre } from './modo.js';
import * as THREE from 'three';
import { KINDS } from './world.js';
import { ITEMS, TOOLS, nameOf } from './craft.js';
import { arrowGeo, gearMat, makeGear } from './gear.js';
import { FLY, NATURE } from './drake.js';
import { WATER, clamp, groundY, lerp, riverDist, surfaceY, wrapAngle } from './util.js';
import { env } from './env.js';

/* Lo que hacen las manos: golpear, talar, disparar, recoger, ofrecer comida, pescar y beber. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V(), t3 = V(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = V(1, 1, 1), FW = V(0, 0, 1);
const GIVE = { rock: { stone: 5 }, crystal: { crystal: 3, stone: 4 }, ember: { crystal: 3, stone: 4 }, termite: { stone: 4, fiber: 1 }, bones: { stone: 4, hide: 1 } };
export function createDeeds(ctx) {
  const { scene, fx, world } = ctx, S = () => ctx.save, props = [], shots = [], arrows = new THREE.InstancedMesh(arrowGeo(), gearMat(), 24); arrows.count = 0; arrows.frustumCulled = false; scene.add(arrows); const D = { act: null, target: null, props, combo: 0, busy: 0 }; let press = 0, holding = false, heavy = false, swing = null, think = 0, job = null, breathT = 0;

  /* ---------- Cosas en el suelo ---------- */
  D.prop = (item, x, z, o = {}) => { const g = makeGear(o.model || item) || makeGear('bundle'), y = o.y ?? surfaceY(x, z, ctx.hero.pos.y + 1.5); g.position.set(x, y + (o.lift || 0.03), z); g.rotation.set(o.flat === false ? 0 : 1.2, Math.random() * 6, 0); g.scale.setScalar(o.scale || 1.5); scene.add(g); const p = { item, x, y, z, g, gone: false, t: 0, ...o }; props.push(p); return p; };
  ctx.unprop = D.unprop = (p) => { p.gone = true; p.g.removeFromParent(); const i = props.indexOf(p); if (i >= 0) props.splice(i, 1); };

  /* ---------- Daño ---------- */
  ctx.damage = (o, n, by, how) => {
    if (!o) return; if (o === ctx.hero) { ctx.life.hurt(o.ride ? n * 0.35 : n, by, how); if (o.ride && by !== o.ride) o.ride.hurt(n * 0.65, by, how); return; } if (o.remote) { ctx.net?.hit(o, n, how, by); return; } const mine = by === ctx.hero || by === ctx.hero.ride || by?.role === 'mate'; if (mine) { ctx.lastFoe = o; ctx.lastFoeT = 14; }
    o.hurt(n, by, how); const p = o.pos; if (by === ctx.hero || by === ctx.hero.ride) { ctx.sound('hit'); if (o.F) fx.burst(t1.set(p.x, p.y + 2 * o.size, p.z).x, t1.y, t1.z, 0x6b5a48, 4); else fx.blood(p.x, p.y + (o.h || 1) * 0.6, p.z, 7); }
  };
  /** Todo lo que se puede golpear cerca de un punto. */
  const foes = (fn) => { for (const d of ctx.minds.list) if (d.alive) fn(d, 1.9 * d.size, 1.6 * d.size); ctx.beasts?.each((b) => fn(b, b.r, b.h * 0.5)); ctx.net?.each?.((r) => fn(r, 0.5, 1)); };
  D.nearestFoe = (p, r, yaw, arc = 9) => { let best = null, bd = 1e9; foes((o, rad) => { if (o === ctx.hero.ride || o.role === 'mate' || o.role === 'young' || o.tame || (o.remote && !ctx.net.can(o))) return; const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz) - rad; if (d > r || Math.abs(o.pos.y - p.y) > 5 + rad || Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) > arc) return; if (d < bd) { bd = d; best = o; } }); return best && { o: best, d: bd }; };

  /* ---------- Golpes a pie ---------- */
  function strike(big) {
    const h = ctx.hero, w = TOOLS[h.weapon] || TOOLS.none; if (swing || h.roll > 0 || h.swimming || h.free || h.climb.mode) return; if (!ctx.life.spend(big ? 15 : 7)) { ctx.sound('no'); return; } const n = w === TOOLS.spear ? 'thrust' : h.weapon === 'axe' || h.weapon === 'pick' ? (big ? 'heavy' : 'chop') : big ? 'heavy' : D.combo++ % 2 ? 'back' : 'slash', T = w.t * (big ? 1.45 : 1); h.sit = h.lie = false; h.A.play(n, T); ctx.sound('swing'); swing = { t: T * 0.46, w, big }; D.busy = T;
    const f = D.nearestFoe(h.pos, w.reach + 1.6, h.cam.yaw, 1.3), r = f ? null : D.res(w.reach + 1.2, 1.2); h.face = f ? Math.atan2(f.o.pos.x - h.pos.x, f.o.pos.z - h.pos.z) : r ? Math.atan2(r.x - h.pos.x, r.z - h.pos.z) : h.cam.view === 1 ? null : Math.hypot(ctx.input.x, ctx.input.y) > 0.3 ? h.yaw : h.cam.yaw;
  }
  D.drink = () => start('gather', 1.1, 'drink', () => { const s = ctx.save; s.water = Math.min(100, s.water + 45); if (s.gear.skin) { s.bag.water = 6; ctx.ui.bag(); } });
  D.res = (r, arc = 1.4) => { const h = ctx.hero; let best = null, bd = 1e9; if (env.inside) return ctx.caves?.ore?.(h.pos, r) || null; world.near(h.pos.x, h.pos.z, r + 4, (o, d) => { const K = KINDS[o.kind]; if (!K.hp) return; const e = d - (K.solid || 0.6) * o.s * 0.62; if (e > r || Math.abs(wrapAngle(Math.atan2(o.x - h.pos.x, o.z - h.pos.z) - h.yaw)) > arc + (d < 1.5 ? 2 : 0) || h.pos.y > o.y + 6) return; if (e < bd) { bd = e; best = o; } }); return best; };
  function land() {
    const h = ctx.hero, { w, big } = swing, pw = ctx.life.power() * (big ? 1.9 : 1), f = D.nearestFoe(h.pos, w.reach, h.yaw, 1.25); swing = null; if (f) { ctx.damage(f.o, w.dmg * pw * (0.9 + Math.random() * 0.2), h, 'golpe'); h.cam.shake = Math.max(h.cam.shake, big ? 0.6 : 0.35); return; } const o = D.res(w.reach); if (!o) return;
    const K = KINDS[o.kind], wood = K.tree || K.far || o.kind === 'log' || o.kind === 'cactus', m = wood ? w.wood : w.stone, x = lerp(h.pos.x, o.x, 0.75), z = lerp(h.pos.z, o.z, 0.75); ctx.sound(wood ? 'chop' : 'pick'); fx.burst(x, h.pos.y + 1.1, z, K.chip, big ? 9 : 6); h.cam.shake = Math.max(h.cam.shake, 0.28); const g = GIVE[o.kind] || K.give, q = {}, part = (18 * m * pw) / K.hp;
    if (o.mine) { o.mine(18 * m * pw); return; } for (const k in g) { const v = g[k] * part * 1.25; o.acc ||= {}; o.acc[k] = (o.acc[k] || 0) + v; const whole = Math.floor(o.acc[k]); if (whole > 0) { q[k] = whole; o.acc[k] -= whole; } } if (o.kind === 'rock' && h.weapon === 'pick' && Math.random() < 0.42) q.ore = 1 + (Math.random() < 0.3 ? 1 : 0);
    if (Object.keys(q).length) ctx.life.gain(q); if (world.hit(o, 18 * m * pw, h.pos.x, h.pos.z)) { ctx.sound(wood && !K.slow ? 'fall' : 'pick'); fx.burst(o.x, o.y + 1.5, o.z, K.chip, 14); ctx.life.xp(4); const s = {}; for (const k in g) s[k] = Math.max(1, Math.round(g[k] * 0.4)); ctx.life.gain(s); }
  }

  /* ---------- Arco ---------- */
  D.shoot = (from, dir, v, o) => { shots.push({ p: from.clone(), v: dir.clone().multiplyScalar(v), t: 0, ...o }); if (shots.length > 24) shots.shift(); };
  function loose() { const h = ctx.hero, k = h.draw; if (k < 0.32) return; const am = h.ammo || 'arrow'; if (!ctx.life.has(am)) return; ctx.life.take(am); const c = ctx.camera; c.getWorldDirection(t1); t2.copy(c.position).addScaledVector(t1, 60); h.H.bones.hand_l.getWorldPosition(t3); t3.addScaledVector(t1, 0.4); t2.sub(t3).normalize(); D.shoot(t3, t2, lerp(24, 56, k), { dmg: am === 'dart' ? 1 : TOOLS.bow.dmg * lerp(0.4, 1.25, k) * ctx.life.power(), by: h, dart: am === 'dart' }); ctx.net?.shot(t3, t2, lerp(24, 56, k)); ctx.sound('shoot'); h.cam.shake = Math.max(h.cam.shake, 0.2); }
  function fly(dt) {
    for (const s of shots) { s.t += dt; if (s.stuck) continue; s.v.y -= 9.8 * dt; const n = Math.max(1, Math.ceil((s.v.length() * dt) / 0.7)); for (let i = 0; i < n && !s.stuck; i++) { s.p.addScaledVector(s.v, dt / n); if (s.p.y < surfaceY(s.p.x, s.p.z, s.p.y + 0.4) || ctx.builds.solid(s.p)) { s.stuck = true; s.t = 0; s.pick = !s.show && Math.random() < 0.6; if (s.p.y < WATER) { fx.splash(s.p.x, WATER, s.p.z, 0.5); s.t = 99; } else ctx.sound('arrow'); break; } if (s.t < 0.04) continue; foes((o, r, hh) => { if (s.stuck || s.show || o === s.by || o === ctx.hero.ride || (o.remote && !ctx.net.can(o))) return; const c = o.F ? t1.set(o.pos.x, o.pos.y + 2 * o.size, o.pos.z) : t1.set(o.pos.x, o.pos.y + hh, o.pos.z); if (Math.hypot(s.p.x - c.x, s.p.z - c.z) < r + 0.15 && Math.abs(s.p.y - c.y) < (o.F ? 2.3 * o.size : hh + 0.25)) { if (s.dart) { if (o.K && ctx.beasts) ctx.beasts.calm(o); else if (o.F) { ctx.damage(o, 1, s.by, 'flecha'); ctx.signal(o, 'A un dragón no lo duerme nada. Y no le ha gustado.', 'bad'); } } else ctx.damage(o, s.dmg, s.by, 'flecha'); s.stuck = true; s.t = 99; } }); } }
    for (let i = shots.length - 1; i >= 0; i--) if (shots[i].t > (shots[i].stuck ? 40 : 7)) shots.splice(i, 1); arrows.count = shots.length; shots.forEach((s, i) => { M.compose(s.p, Q.setFromUnitVectors(FW, t1.copy(s.v).normalize()), ONE); arrows.setMatrixAt(i, M); }); arrows.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Aliento ---------- */
  const GLOW = { fire: [1, 0.42, 0.12], smoke: [1, 0.36, 0.1], spark: [0.45, 0.72, 1], frost: [0.6, 0.8, 1] }; ctx.flash = { t: 0, near: 0, k: 0, c: GLOW.fire, p: new THREE.Vector3() };
  ctx.breath = (d, foe, k = 1) => { if (d.jet > 0) return; d.jet = 1.15 * k; d.jetFoe = foe; d.breath = 1; ctx.sound(d.F.breath === 'spark' ? 'zap' : 'breath', { k: clamp(1 - d.near / 160, 0, 1) }); };
  function jets(dt) {
    for (const d of ctx.minds.list) if (d.jet > 0) { d.jet -= dt; d.breath = 1; if (d.near > 260) continue; d.head(t1); d.dirHead(t2); if (d.jetFoe && !d.rider) { t3.copy(d.jetFoe.pos).setY(d.jetFoe.pos.y + 1).sub(t1).normalize(); if (t3.dot(t2) > 0.2) t2.copy(t3); } else if (d.rider === ctx.hero && d.mode === 'fly') { ctx.camera.getWorldDirection(t3); if (t3.dot(t2) > 0.45) t2.lerp(t3, 0.7).normalize(); } fx.breath(d.F.breath, t1, t2, d.size, Math.round(clamp(dt * 140, 1, 9))); if (d.F.breath === 'spark' && (d.boltT = (d.boltT || 0) - dt) < 0) { d.boltT = 0.045; fx.bolt(t1, t2, 25 * d.size, d.size); } const G = GLOW[d.F.breath]; if (G && (!(ctx.flash.t > 0.05) || d.near < ctx.flash.near + 1)) { ctx.flash.near = d.near; ctx.flash.t = 0.16; ctx.flash.p.copy(t1).addScaledVector(t2, 5 * d.size); ctx.flash.c = G; ctx.flash.k = (d.F.breath === 'spark' ? 120 + Math.random() * 260 : 210) * d.size; } if (d.net) continue;
      if ((d.jetT = (d.jetT || 0) - dt) < 0) { d.jetT = 0.14; const R = 27 * d.size, mine = d.rider === ctx.hero || d.role === 'mate', go = (o, y) => { t3.set(o.pos.x, o.pos.y + y, o.pos.z).sub(t1); const l = t3.length(); if (l < R && t3.normalize().dot(t2) > 0.95 - 0.5 / Math.max(3, l)) ctx.damage(o, d.F.bite * (o === ctx.hero || o.role === 'person' ? 0.07 : 0.115) * d.size, d, 'aliento'); }; foes((o, r, hh) => { if (o !== d && !(mine && (o.role === 'mate' || o.role === 'young' || o.tame))) go(o, hh); }); if (!mine) { go(ctx.hero, 1); ctx.net?.each((r) => go(r, 1)); } } } else d.jetFoe = null;
  }

  /* ---------- Botón de atacar ---------- */
  function attack(dt, I) {
    const h = ctx.hero, d = h.ride; if (I.hit.attack) { press = 0; holding = true; heavy = false; } if (holding && I.down.attack) press += dt; const up = holding && !I.down.attack; if (up) holding = false;
    if (d) { if (!d.F) { if (up || (holding && press > 0.3 && !heavy)) { heavy = true; ctx.beasts?.bite?.(d); } return; } if (up && press < 0.32 && !d.anim.playing()) { const n = d.mode === 'fly' ? 'claw' : D.combo++ % 3 === 2 ? 'tail' : D.combo % 2 ? 'bite' : 'claw'; d.anim.play(n, 0.8); ctx.sound('swing'); swing = { t: 0.34, d, n }; D.busy = 0.8; } if (holding && press > 0.32 && !heavy) { heavy = true; if (d.stam > 14 && !(d.cool > 0)) { d.stam -= 14; d.cool = 2.4; ctx.breath(d, null, 1.1); h.cam.shake = 0.5; } else ctx.sound('no'); } return; }
    if (h.weapon === 'bow') { if (I.hit.attack && !ctx.life.has(h.ammo || 'arrow')) { ctx.toast(h.ammo === 'dart' ? 'No te quedan flechas calmantes. Se fabrican con hierbas' : 'No te quedan flechas. Se fabrican con madera, piedra y fibra', 'bad'); holding = false; } h.wantAim = holding; if (holding && press > 0.12) { if (h.draw === 0) ctx.sound('draw'); h.draw = Math.min(1, h.draw + dt / 0.75); if (!libre(S())) ctx.life.rest = 0.4; } if (up) { loose(); h.draw = 0; } if (!holding) h.draw = 0; return; }
    h.wantAim = false; h.draw = 0; if (holding && press > 0.38 && !heavy) { heavy = true; strike(true); } if (up && !heavy) strike(false);
  }
  function mounted() { const { d, n } = swing, k = d.size; swing = null; const r = (n === 'tail' ? 6.5 : 5.2) * k + (d.mode === 'fly' ? 3 : 0), f = D.nearestFoe(d.pos, r, n === 'tail' ? d.yaw + Math.PI : d.yaw, n === 'tail' ? 1.6 : 1.1); if (f) { ctx.damage(f.o, d.F.bite * k * (n === 'bite' ? 1 : 0.75), d, n === 'bite' ? 'mordisco' : 'zarpazo'); ctx.hero.cam.shake = 0.5; } else if (d.mode === 'ground') { let n2 = 0; world.near(d.pos.x + Math.sin(d.yaw) * 4 * k, d.pos.z + Math.cos(d.yaw) * 4 * k, 3.2 * k, (o) => { const K = KINDS[o.kind]; if (!K.hp || n2 > 2) return; n2++; fx.burst(o.x, o.y + 1.6, o.z, K.chip, 8); if (world.hit(o, 60 * k, d.pos.x, d.pos.z)) { ctx.life.gain(GIVE[o.kind] || K.give, 1); ctx.sound('fall'); } }); if (n2) { ctx.sound('chop'); ctx.hero.cam.shake = 0.6; } } }

  /* ---------- Acción según lo que tengas delante ---------- */
  const start = (name, secs, sound, done) => { const h = ctx.hero; if (job) return; h.sit = h.lie = false; h.A.play(name, secs); D.busy = secs; job = { t: secs, done, x: h.pos.x, z: h.pos.z }; if (sound) ctx.sound(sound); };
  D.start = start;
  function look() {
    const h = ctx.hero, p = h.pos, L = []; if (!ctx.alive || h.climb.mode) return null; if (h.ride) { const a = ctx.site?.rideAction?.(h.ride); return a || null; } const add = (w, d, label, icon, fn) => L.push([w - d * 0.4, { label, icon, fn }]), s = S();
    for (const d of ctx.minds.list) { const a = ctx.minds.action(d); if (a) add(10, 0, a.label, a.icon, a.fn); } ctx.beasts?.actions(add); ctx.folk?.actions(add); ctx.caves?.actions(add); ctx.nests?.actions(add); ctx.net?.actions(add);
    for (const q of props) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 2.4 && Math.abs(q.y - p.y) < 2 && !q.offer) add(7, d, q.label || 'Coger', q.icon || 'hand', () => { h.face = Math.atan2(q.x - p.x, q.z - p.z); start('gather', 0.8, 'pickup', () => { if (q.gone) return; ctx.unprop(q); if (q.take) q.take(); else ctx.life.gain({ [q.item]: q.n || 1 }); }); }); }
    if (!env.inside) {
      for (const t of ctx.minds.traces) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < 2.6 && Math.abs(t.y - p.y) < 3 && !(s.bonds[t.id]?.traces || []).includes(t.i)) add(8, d, 'Examinar', 'trace', () => { h.face = Math.atan2(t.x - p.x, t.z - p.z); start('gather', 1.3, 'find', () => { const b = ctx.minds.bondOf(t.id); if (b.traces.includes(t.i)) return; b.traces.push(t.i); b.respect = Math.min(1, b.respect + 0.05); if (b.stage < 1) b.stage = 1; ctx.virtue('curiosidad', 0.05); ctx.life.xp(12); ctx.discover('Rastro', t.text); }); }); }
      world.near(p.x, p.z, 2.6, (o, d) => { const K = KINDS[o.kind]; if (!K.touch || Math.abs(o.y - p.y) > 2) return; add(5, d, 'Recoger', 'hand', () => { h.face = Math.atan2(o.x - p.x, o.z - p.z); start('gather', 0.7, 'pickup', () => { world.take(o); const g = { ...K.give }; if (o.kind === 'bush') { g.fiber = 3; if (Math.random() < 0.5) g.herb = 1 + ((Math.random() * 2) | 0); } if (o.kind === 'mushroom') { delete g.berry; g.herb = 2; } ctx.life.gain(g); ctx.life.xp(1); }); }); });
      const x = p.x + Math.sin(h.yaw) * 1.6, z = p.z + Math.cos(h.yaw) * 1.6, wet = Math.min(groundY(x, z), groundY(p.x, p.z)) < WATER - 0.12 && surfaceY(p.x, p.z, p.y) < WATER + 2 && Math.abs(p.y - WATER) < 2.2;
      if (wet) { const salt = riverDist(p.x, p.z) > 90 && Math.max(Math.abs(p.x), Math.abs(p.z)) > 2300; if (!salt && (s.water < 92 || (s.gear.skin && (s.bag.water || 0) < 6))) add(4, 0, s.water < 92 ? 'Beber' : 'Llenar odre', 'drop', () => start('gather', 1.1, 'drink', () => { s.water = Math.min(100, s.water + 45); if (s.gear.skin) { s.bag.water = 6; ctx.ui.bag(); } })); else if (h.weapon === 'spear') add(3, 0, 'Pescar', 'fish', () => start('thrust', 1.3, 'splash', () => { fx.splash(x, WATER, z, 1.2); if (Math.random() < 0.6) ctx.life.gain({ fish: 1 }); else ctx.toast('Se ha escapado'); })); else if (salt) add(1, 0, 'Agua salada', 'drop', () => ctx.toast('Es agua de mar. No se puede beber', 'bad')); }
    }
    const B = ctx.builds, near = (t, r) => { const q = B.near(t, p); return q && q.d < r ? q : null; }; let q;
    if ((q = near('fire', 2.7))) add(4.5, q.d, 'Cocinar', 'fire', () => ctx.ui.open('craft', 'fire')); if ((q = near('bench', 2.7))) add(4.5, q.d, 'Trabajar', 'craft', () => ctx.ui.open('craft', 'bench')); if ((q = near('forge', 3))) add(4.5, q.d, 'Forjar', 'craft', () => ctx.ui.open('craft', 'forge')); if ((q = near('chest', 2.4))) { const own = !q.p.o; if (own || ctx.net?.friend(q.p.o)) add(4.6, q.d, own ? 'Abrir baúl' : 'Baúl del clan', 'chest', () => (own ? ctx.ui.open('chest') : ctx.net.chest())); } if ((q = near('bed', 2.5)) && (!q.p.o || ctx.net?.friend(q.p.o))) { const at = q.at; add(4.6, q.d, env.night > 0.3 || s.sleep < 60 ? 'Dormir' : 'Descansar', 'tired', () => ctx.sleep(at)); }
    if ((q = near('perch', 4.6))) { const at = q.at, top = p.y > at.y + 6; add(4, q.d, top ? 'Bajar' : 'Subir a la percha', top ? 'down' : 'up', () => { ctx.fade(() => { const a = at.r; if (top) { h.pos.set(at.x + Math.sin(a) * 4.2, 0, at.z + Math.cos(a) * 4.2); h.pos.y = groundY(h.pos.x, h.pos.z); } else h.pos.set(at.x + Math.sin(a) * 1.6, at.y + 9.05, at.z + Math.cos(a) * 1.6); h.vel.set(0, 0, 0); h.cam.snap = true; }); }); }
    ctx.sites.actions?.(add); ctx.crown?.actions(add); h.climb.actions(add); if (!L.length) { // comida para un dragón que te está mirando
      for (const d of ctx.minds.list) if (d.role === 'wild' && d.ai.st === 'watch' && !d.ai.wait && !s.mate) { const b = ctx.minds.bondOf(d.id), dist = d.pos.distanceTo(p), like = NATURE[d.kind].likes, have = s.bag[like] ? like : s.bag.fish ? 'fish' : s.bag.meat ? 'meat' : null; if (dist < 50 && b.fed !== ctx.day() && have) add(2, dist * 0.02, `Dejar ${nameOf(have).toLowerCase()}`, ITEMS[have].i, () => { h.face = Math.atan2(d.pos.x - p.x, d.pos.z - p.z); start('offer', 1.2, null, () => { ctx.life.take(have); const f = D.prop(have, p.x + Math.sin(h.yaw) * 1, p.z + Math.cos(h.yaw) * 1, { offer: true, scale: 2.6 }); ctx.minds.offer(f); ctx.signal(d, 'Déjala y apártate. No comerá contigo encima.'); }); }); } }
    L.sort((a, b) => b[0] - a[0]); return L[0]?.[1] || null;
  }
  void FLY;
  D.update = (dt, I) => {
    const h = ctx.hero; ctx.lastFoeT = (ctx.lastFoeT || 0) - dt; D.busy = Math.max(0, D.busy - dt); if (!D.busy) h.face = null; if (h.ride?.cool > 0) h.ride.cool -= dt; if (ctx.alive && !ctx.ui.busy) attack(dt, I); else { holding = false; h.wantAim = false; } if (swing && (swing.t -= dt) <= 0) swing.d ? mounted() : land(); if (job && (job.t -= dt) <= 0) { const j = job; job = null; if (ctx.alive) j.done(); }
    if ((think -= dt) < 0) { think = 0.12; D.act = job ? null : look(); } if (I.hit.act && D.act && ctx.alive) { const a = D.act; D.act = null; think = 0.25; ctx.sound('tap'); a.fn(); } fly(dt); jets(dt);
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i]; if (s.stuck && s.pick && s.t > 0.6 && s.p.distanceTo(h.pos) < 1.9) { shots.splice(i, 1); ctx.life.gain({ [s.dart ? 'dart' : 'arrow']: 1 }); ctx.sound('pickup'); } } for (const q of [...props]) { q.t += dt; if (q.life && q.t > q.life) ctx.unprop(q); }
  };
  void breathT; return D;
}
