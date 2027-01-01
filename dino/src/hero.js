import * as THREE from 'three';
import { createHuman } from './human.js';
import { SUAVES, createHumanAnim } from './humanAnim.js';
import { makeGear } from './gear.js';
import { KINDS } from './world.js';
import { WATER, clamp, damp, groundY, lerp, smooth, surfaceY, wrapAngle } from './util.js';
import { env } from './env.js';
import { createClimb } from './climb.js';
import { createBoarding } from './subir.js';

/* La persona que juega: moverse, saltar, nadar, caer, montar y la cámara que la sigue. */
const SOLID = new Set(['crag', 'rock', 'boulder', 'termite', 'bones', 'crystal', 'ember']); // chocan por su forma real (holds.js)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();
const STILL = { x: 0, y: 0, sprint: false, up: false, down: false };
export const VIEWS = ['Tercera persona', 'Primera persona', 'Segunda persona'];

export function createHero(ctx, look) {
  const { scene, fx } = ctx, H = createHuman(look, { q: ctx.q?.hero ?? 2, cloth: true, now: true }), A = createHumanAnim(H); scene.add(H.root);
  const h = { H, A, pos: V(), vel: V(), yaw: 0, speed: 0, mode: 'foot', ground: true, crouch: false, aim: 0, draw: 0, ride: null, roll: 0, rollYaw: 0, safe: 0, fall: 0, weapon: 'none', heldTwo: false, coyote: 0, slide: 0, step: 0, swimming: false, free: false, sit: false, lie: false, stand: 0, still: 0, mounting: 0, from: V(), indoor: null, wet: 0, look: null, side: 1 };
  const cam = (h.cam = { yaw: 0, pitch: 0.12, dist: 4, off: 0, offP: 0, idle: 9, view: 0, fov: 52, shake: 0, pos: V(), at: V(), roll: 0, pivot: V(), snap: true, talk: null });
  const C = (h.climb = createClimb(ctx, h)), B = (h.board = createBoarding(ctx, h));
  h.equip = (n) => { h.ammo = n === 'darts' ? 'dart' : 'arrow'; if (n === 'darts') n = 'bow'; if (h.weapon === n) return; h.weapon = n; H.sheath(n === 'sword'); A.equip('r', null); A.equip('l', null); if (n === 'none') return; const g = makeGear(n); if (g) A.equip(n === 'bow' ? 'l' : 'r', g); };
  A.step = (k, sp) => { if (h.swimming) return; const s = Math.sin(h.yaw), c = Math.cos(h.yaw); fx.dust(h.pos.x + c * k * 0.1, h.pos.z - s * k * 0.1, sp > 4.5 ? 0.22 : 0.04); ctx.foot?.(sp); };
  h.place = (x, z, yaw = 0, y) => { C.stop(); B.stop(); h.skid = 0; h.pos.set(x, y ?? surfaceY(x, z, 1e4), z); h.vel.set(0, 0, 0); h.yaw = cam.yaw = yaw; h.ground = true; h.fall = 0; cam.snap = true; };
  h.stun = (yaw, f) => { if (C.mode) C.drop(); h.vel.x += Math.sin(yaw) * f; h.vel.z += Math.cos(yaw) * f; h.vel.y = Math.max(h.vel.y, 2.4); h.ground = false; if (!A.playing()) A.play('hit', 0.5); cam.shake = Math.max(cam.shake, 0.6); };
  h.armed = () => h.weapon !== 'none' && h.weapon !== 'torch';

  /* ---------- Equilibrio ---------- */
  /** Viga, tapia o cresta: si alrededor casi todo es vacío, guarda el eje por el que se puede andar, el ancho y cuánto se aparta el cuerpo del centro. */
  const E = (h.thin = { on: false, x: 0, z: 1, off: 0, w: 9, t: 0, keep: 0 });
  function thin(dt, p, terr) {
    if (!h.ground || h.swimming || terr || env.inside) { E.on = false; E.keep = 0; return; } E.keep -= dt; if ((E.t -= dt) > 0) return; E.t = 0.07;
    const at = (X, Z, y) => { const ok = (x, z) => surfaceY(X + x, Z + z, y + 0.3) > y - 0.62; let c = 0, s = 0, n = 0; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; if (ok(Math.sin(a) * 0.62, Math.cos(a) * 0.62)) { c += Math.cos(2 * a); s += Math.sin(2 * a); n++; } } if (!n || n > 7 || Math.hypot(c, s) < n * 0.45) return false;
      const a = Math.atan2(s, c) / 2, x = Math.sin(a), z = Math.cos(a); let l = 0, r = 0; while (r < 0.6 && ok(z * (r + 0.05), -x * (r + 0.05))) r += 0.05; while (l < 0.6 && ok(-z * (l + 0.05), x * (l + 0.05))) l += 0.05; if (l + r > 0.78 || !(E.keep > 0 || (ok(x * 0.34, z * 0.34) && ok(-x * 0.34, -z * 0.34)))) return false; E.x = x; E.z = z; E.cx = X + z * ((r - l) / 2); E.cz = Z - x * ((r - l) / 2); E.w = l + r; E.keep = 0.3; return true; };
    let on = at(p.x, p.z, p.y); E.near = !on; /* corriendo hacia una viga se busca su centro antes de pisarla */
    if (!on && h.speed > 1) for (const k of [0.75, 1.25, 1.8]) { const vx = h.vel.x / h.speed, vz = h.vel.z / h.speed; for (const s of [0, 0.22, -0.22]) { const X = p.x + vx * k + vz * s, Z = p.z + vz * k - vx * s, y = surfaceY(X, Z, p.y + 0.3); if (Math.abs(y - p.y) < 0.3 && at(X, Z, y) && Math.abs(E.x * vx + E.z * vz) > 0.8) { on = true; break; } } if (on) break; }
    E.on = on || E.keep > 0;
  }

  /* ---------- A pie ---------- */
  function foot(dt, I, S) {
    if (B.off) { h.vel.set(0, 0, 0); h.ground = true; h.swimming = false; return; }
    const p = h.pos, v = h.vel, mag = Math.min(1, Math.hypot(I.x, I.y)), busy = A.playing() && !SUAVES.has(A.playing()), weak = (S.slow || 1) * (h.slowT > 0 ? 0.5 : 1) * (h.rootT > 0 ? 0.03 : 1);
    if (h.free) { C.update(dt, I); return fly(dt, I); } p.tall = h.crouch || h.skid > 0 || h.roll > 0 ? 1.02 : 1.6; if (C.update(dt, I)) return;
    let heading = cam.yaw - Math.atan2(I.x, I.y); const run = I.sprint && mag > 0.6 && S.stam > 1 && !h.crouch && h.aim < 0.3, top = h.swimming ? (run ? 2.9 : 1.9) : h.crouch ? 1.9 : h.aim > 0.3 ? 2 : run ? 6.9 : lerp(1.3, 4.4, mag ** 1.4); let want = mag < 0.06 ? 0 : (h.crouch || h.swimming || h.aim > 0.3 ? top * mag : top) * weak; if (busy) want *= 0.25; if (h.sit || h.lie) { if (mag > 0.3) h.sit = h.lie = false; want = 0; }
    h.running = run && want > 0; h.beam = E.on && h.roll <= 0 && !(h.skid > 0);
    let mid = 0; if (h.beam) { /* se anda por el eje y hacia el centro; empujando de lado a propósito, se baja */ const d = Math.sin(heading) * E.x + Math.cos(heading) * E.z, k = smooth(0.35, 0.75, E.w); if (want > 0 && Math.abs(d) > 0.62) { if (!E.near) heading = Math.atan2(E.x * Math.sign(d), E.z * Math.sign(d)); want = Math.min(want, run ? lerp(3.5, 6.9, k) : lerp(2.3, 4.4, k)); mid = 8; } else if (want > 0) h.beam = false; else if (!E.near) mid = 3; }
    if (h.skid > 0) { h.skid -= dt; const k = lerp(3, 8.2, Math.min(1, h.skid / 0.7)); v.x = Math.sin(h.rollYaw) * k; v.z = Math.cos(h.rollYaw) * k; if (h.skid <= 0) h.crouch = ctx.holds.room(p.x, p.y, p.z) < 2; }
    else if (h.roll > 0) { h.roll -= dt; const k = 7.6 * smooth(0, 0.16, h.roll); v.x = Math.sin(h.rollYaw) * k; v.z = Math.cos(h.rollYaw) * k; }
    else { const k = h.ground || h.swimming ? 10 : 1.3; v.x = damp(v.x, Math.sin(heading) * want, k, dt); v.z = damp(v.z, Math.cos(heading) * want, k, dt); }
    if (mid && h.ground) { const o = clamp(((E.cx - p.x) * E.z - (E.cz - p.z) * E.x) * mid, -1.6, 1.6) * dt; p.x += E.z * o; p.z -= E.x * o; } if (E.near) h.beam = false;
    const face = h.face != null ? h.face : h.aim > 0.2 || busy || cam.view === 1 ? cam.yaw : mag > 0.06 ? heading : null; if (face !== null && h.roll <= 0) { const d = wrapAngle(face - h.yaw); h.yaw = wrapAngle(h.yaw + clamp(d * 11, -13, 13) * dt); h.turn = clamp(d, -1, 1); } else h.turn = 0;
    /* Cuestas: por encima de unos 50 grados se resbala. */
    const e = 0.55, terr = Math.abs(surfaceY(p.x, p.z, p.y + 0.1) - groundY(p.x, p.z)) < 0.05; thin(dt, p, terr); if (h.ground && terr && !h.swimming) { const gx = (groundY(p.x + e, p.z) - groundY(p.x - e, p.z)) / (2 * e), gz = (groundY(p.x, p.z + e) - groundY(p.x, p.z - e)) / (2 * e), g = Math.hypot(gx, gz); h.steep = g; if (g > 1.22) { h.slide = Math.min(1, h.slide + dt * 4); const k = 15 * dt * h.slide; v.x -= (gx / g) * k * 2.2; v.z -= (gz / g) * k * 2.2; const up = (v.x * gx + v.z * gz) / g; if (up > 0) { v.x -= (gx / g) * up; v.z -= (gz / g) * up; } } else { h.slide = Math.max(0, h.slide - dt * 5); const up = (v.x * gx + v.z * gz) / Math.max(g, 0.01); if (up > 0 && g > 0.45) { const k = 1 - 0.42 * smooth(0.45, 1.2, g) * Math.min(1, dt * 60) * 0.35; v.x *= k; v.z *= k; } } } else h.slide = 0;
    const ox = p.x, oz = p.z; p.x += v.x * dt; p.z += v.z * dt; collide(p, 0.32);
    let fl = surfaceY(p.x, p.z, p.y + 0.12); if (h.ground && fl - p.y > 0.62) { p.x = ox; p.z = oz; fl = surfaceY(p.x, p.z, p.y + 0.12); v.x *= 0.3; v.z *= 0.3; }
    if (!h.ground && !h.swimming) fl = surfaceY(p.x, p.z, p.y - 0.6); /* en el aire solo se aterriza en lo que queda a la altura de los pies: nada de subir de golpe a una repisa */
    const sink = WATER - fl; h.swimming = sink > 1.3 && p.y < WATER - 1.05; h.wading = !h.swimming && sink > 0.25 && p.y < WATER - 0.2; h.deep = h.swimming && p.y < WATER - 1.95;
    if (h.swimming) { const top = WATER - 1.42, low = p.y < top - 0.3; v.y = damp(v.y, I.down ? -2.7 : I.up && low ? 2.9 : low ? 0.12 : (top - p.y) * 4, 6, dt); p.y += v.y * dt; if (p.y < fl + 0.25) { p.y = fl + 0.25; v.y = Math.max(0, v.y); } h.ground = false; h.fall = 0; }
    else if (h.ground && v.y <= 0 && fl > p.y - (h.speed > 0.5 ? 0.55 : 0.3)) { const up = fl - p.y, lim = h.speed * dt * 1.1 + 0.05; if (Math.abs(up) > lim) h.step = clamp(h.step + up - Math.sign(up) * lim, -0.6, 0.65); /* escalón: el cuerpo lo sube poco a poco */ p.y = fl; v.y = 0; h.coyote = 0.1; }
    else { h.ground = false; h.coyote -= dt; v.y -= 16.5 * dt; v.y = Math.max(v.y, -58); if (v.y > 0 && !env.inside) { /* techo o saliente: la cabeza topa */ const Hd = ctx.holds; Hd.gather(p.x, p.y + 1, p.z, 4.6); const up = 0.72 + v.y * dt, c = Hd.cast(p.x, p.y + 1.05, p.z, 0, 1, 0, up, false); if ((c && c.ny < -0.2) || Hd.tops(p.x, p.z, p.y + 1.25, p.y + 1.05 + up).length) v.y = -0.4; } p.y += v.y * dt; if (v.y < 0) h.fall += dt; if (p.y <= fl) { let hit = -v.y; if (hit > 6 && ctx.course?.soft(p)) { if (hit > 11) ctx.leap?.(hit); hit = 5; h.crouch = true; fx.hay?.(p.x, p.y, p.z); ctx.sound?.('hay'); } p.y = fl; v.y = 0; h.ground = true; h.fall = 0; h.coyote = 0.1; if (h.plunge) hit = ctx.plunge?.(hit) ?? hit; if (hit > 7) { h.din = Math.max(h.din || 0, Math.min(1.7, hit * 0.1)); ctx.note?.('caida'); fx.dust(p.x, p.z, hit * 0.05); ctx.foot?.(hit); } const tuck = hit > 7.6 && (mag > 0.55 || I.down) && h.roll <= 0 && !env.inside; if (tuck) { h.rollYaw = h.speed > 1 ? Math.atan2(v.x, v.z) : h.yaw; h.roll = 0.5; h.back = false; h.yaw = h.rollYaw; ctx.sound?.('swing'); } if (hit > (tuck ? 17 : 14)) ctx.fell?.(tuck ? hit * 0.8 : hit); } }
    h.step = h.ground ? damp(h.step, 0, 11, dt) : 0; if (h.wading) { v.x *= 1 - 1.6 * dt; v.z *= 1 - 1.6 * dt; }
    { /* ruido: correr, rodar y caer se oye; la lluvia, la nieve y la hierba lo tapan */ const k = h.skid > 0 || h.roll > 0 ? 1.1 : h.crouch ? (h.speed > 0.4 ? 0.3 : 0.24) : h.running ? 1.25 : h.speed > 2 ? 0.85 : h.speed > 0.4 ? 0.6 : 0.42, soft = (1 - 0.35 * (env.roof ? 0 : env.rain || 0)) * (terr ? 0.92 : 1.08) * (env.snow > 0.3 ? 0.82 : 1); h.din = damp(h.din || 0, 0, 1.4, dt); h.loud = Math.max(k * soft, h.din); }
    h.speed = Math.hypot(v.x, v.z); h.moved = (h.moved || 0) + h.speed * dt; h.still = h.speed < 0.25 && h.ground ? h.still + dt : 0;
  }
  /** Vuelo libre del modo creativo. */
  function fly(dt, I) { h.deep = false; const mag = Math.min(1, Math.hypot(I.x, I.y)), hd = cam.yaw - Math.atan2(I.x, I.y), top = I.sprint ? 60 : 16, k = 5; h.vel.x = damp(h.vel.x, Math.sin(hd) * top * mag, k, dt); h.vel.z = damp(h.vel.z, Math.cos(hd) * top * mag, k, dt); h.vel.y = damp(h.vel.y, ((I.up ? 1 : 0) - (I.down ? 1 : 0)) * top * 0.7, k, dt); h.pos.addScaledVector(h.vel, dt); h.pos.y = Math.max(h.pos.y, surfaceY(h.pos.x, h.pos.z, h.pos.y + 0.5)); if (mag > 0.05) h.yaw = wrapAngle(h.yaw + wrapAngle(hd - h.yaw) * Math.min(1, dt * 8)); h.speed = Math.hypot(h.vel.x, h.vel.z); h.ground = false; h.fall = 0; h.swimming = false; h.still = 0; }
  function collide(p, r) {
    if (!env.inside) ctx.world.near(p.x, p.z, 5, (o, d) => { const K = KINDS[o.kind]; if (!K.solid || SOLID.has(o.kind) || p.y > o.y + (o.kind === 'rock' ? 1.5 * o.s : K.tall ? K.tall * o.s : 40)) return; const m = K.solid * o.s * (o.kind === 'rock' ? 0.8 : 0.62) + r; if (d < m && d > 1e-3) { p.x = o.x + ((p.x - o.x) / d) * m; p.z = o.z + ((p.z - o.z) / d) * m; } });
    if (!env.inside) ctx.holds.push(p, r, p.tall); ctx.push(p, r);
  }
  h.jump = () => { if (h.sit || h.lie) { h.sit = h.lie = false; return false; } if ((h.ground || h.coyote > 0) && h.roll <= 0 && h.slide < 0.5) { h.vel.y = 6.3; h.ground = false; h.coyote = 0; return true; } return false; };
  h.dodge = (I) => { if (!h.ground || h.roll > 0) return false; const m = Math.hypot(I.x, I.y); h.rollYaw = m > 0.2 ? cam.yaw - Math.atan2(I.x, I.y) : h.yaw + Math.PI; h.roll = 0.5; h.safe = 0.34; h.crouch = false; if (m > 0.2) h.yaw = h.rollYaw; h.back = m <= 0.2; return true; };

  /* ---------- Montar ---------- */
  /** Deslizarse por el suelo a la carrera: pasa por debajo de barras y ramas. */
  h.slip = () => { if (!h.ground || h.speed < 5 || h.roll > 0 || h.skid > 0) return false; h.skid = 0.75; h.rollYaw = Math.atan2(h.vel.x, h.vel.z); h.yaw = h.rollYaw; h.crouch = false; ctx.sound?.('slip'); fx.dust(h.pos.x, h.pos.z, 0.3); return true; };
  h.mount = (D, quick) => { C.stop(); h.skid = h.roll = 0; h.from.copy(h.pos); const real = !quick && h.ground && B.start(D); if (!real) B.stop(); h.ride = D; D.rider = h; h.mode = 'ride'; h.mounting = real ? 0 : 0.55; h.crouch = false; h.sit = false; h.ground = false; h.vel.set(0, 0, 0); cam.off = wrapAngle(cam.yaw - D.yaw); cam.offP = 0; cam.settle = 2.6; };
  h.dismount = (thrown) => { const D = h.ride; if (!D) return; if (B.on && D.mode !== 'fly') { B.stop(); h.ride = null; D.rider = null; h.mode = 'foot'; h.ground = h.pos.y < surfaceY(h.pos.x, h.pos.z, h.pos.y + 0.3) + 0.3; h.vel.set(0, 0, 0); h.fall = 0; H.root.quaternion.identity(); D.wantV = 0; return; } B.stop(); const slide = !thrown && B.leave(D); h.ride = null; D.rider = null; h.mode = 'foot'; if (slide) { cam.yaw = D.yaw + cam.off; cam.pitch = 0.12; h.vel.set(0, 0, 0); h.ground = true; h.fall = 0; D.effort = 0; D.up = 0; D.turn = 0; D.wantV = 0; return; } const s = D.yaw + Math.PI / 2, r = 2.4 * D.size; cam.yaw = D.yaw + cam.off; cam.pitch = 0.12; if (thrown || D.mode === 'fly') { h.vel.set(Math.sin(D.yaw) * D.v * 0.7, 2, Math.cos(D.yaw) * D.v * 0.7); h.pos.y += 0.6; h.ground = false; } else { h.pos.set(D.pos.x + Math.sin(s) * r, 0, D.pos.z + Math.cos(s) * r); h.pos.y = surfaceY(h.pos.x, h.pos.z, D.pos.y + 2); if (D.mode === 'swim') h.pos.y = Math.max(h.pos.y, Math.min(D.pos.y, WATER - 1.42)); h.vel.set(0, 0, 0); h.ground = true; } h.yaw = D.yaw; h.fall = 0; H.root.quaternion.identity(); D.effort = 0; D.up = 0; D.turn = 0; D.wantV = 0; };
  /** Órdenes del mando al dragón montado. */
  h.pilot = (I, dt) => {
    const D = h.ride; if (!D) return; if (B.on) { D.wantV = 0; D.up = 0; D.asleep = false; if (D.F) { D.posture = 'sit'; D.look = (h.eye ||= V()).copy(h.pos).setY(h.pos.y + 1.5); } if (D.steer) D.steer(STILL, cam); return; } h.deep = D.mode === 'swim' && h.pos.y + 0.9 < WATER - 0.15; h.swimming = false; if (D.steer) { D.steer(I, cam); return; } const mag = Math.min(1, Math.hypot(I.x, I.y));
    if (D.mode === 'ground') { D.asleep = false; D.posture = I.brake ? 'alert' : 'calm'; if (mag > 0.12) { D.wantYaw = D.yaw + cam.off - Math.atan2(I.x, I.y); D.wantV = lerp(2.2, 6.4, mag) * (I.sprint ? 1.9 : 1) * Math.sqrt(D.size); } else D.wantV = 0; if (I.up) D.takeoff(); }
    else { D.turn = damp(D.turn, clamp(I.x * 1.15, -1, 1), 5, dt); D.effort = damp(D.effort, I.sprint ? 1 : Math.abs(I.y) > 0.25 ? I.y : 0, 4, dt); D.up = (I.up ? 1 : 0) - (I.down ? 1 : 0); if (D.landing && (I.up || I.sprint)) D.landing = 0; }
  };

  /* ---------- Pose y cámara ---------- */
  const pose = { ground: (x, z) => surfaceY(x, z, h.pos.y + 0.4), hands: null }, hp = { l: V(), r: V() };
  function draw(dt) {
    const D = h.ride, r = H.root; if (h.aim > 0 || h.wantAim) h.aim = damp(h.aim, h.wantAim ? 1 : 0, 9, dt); if (h.aim < 0.01 && !h.wantAim) h.aim = 0;
    if ((D && B.on) || B.off) {
      for (const k of ['l', 'r']) if (A.hold[k]) A.hold[k].visible = false; h.stowed = true; const s = B.on ? B.step(dt, r) : B.slide(dt, r); A.update(dt, { ...pose, mode: 'foot', speed: 0, vy: 0, turn: 0, armed: null, look: null, pitch: 0, bank: 0, gallop: 0, width: (D?.girth ?? 0.4 * Math.min(1.2, D?.size || 1)) + 0.03, first: cam.view === 1, headX: 0, x: h.pos.x, y: h.pos.y, z: h.pos.z, yaw: h.yaw, ...s });
    } else if (D) {
      D.seat(t1, q1); h.mounting = Math.max(0, h.mounting - dt); const k = 1 - h.mounting / 0.55, f = k * k * (3 - 2 * k); q2.setFromEuler(e1.set(0, h.yaw, 0)); r.quaternion.copy(q2).slerp(q1, f); t2.copy(t1).addScaledVector(t3.set(0, 1, 0).applyQuaternion(q1), -0.06 + (D.tackUp || 0)); r.position.copy(h.from).lerp(t2, f); r.position.y += Math.sin(f * Math.PI) * 1.1; h.pos.copy(r.position); if (f >= 1) h.yaw = D.yaw; h.speed = 0; h.vel.set(0, 0, 0);
      const fly = D.mode === 'fly'; let hands = null; if (D.rein && f >= 1) { D.rein(hp); hands = hp; } A.update(dt, { mode: f > 0.5 ? 'ride' : 'air', vy: 2, pitch: D.pitch, bank: D.bank, gallop: fly ? clamp((D.v - 18) / 36, 0, 1) : clamp(D.speed / 12, 0, 0.5), width: (D.girth ?? 0.4 * Math.min(1.2, D.size)) + (D.tackUp ? 0.03 : 0), armed: null, look: h.look, x: h.pos.x, y: h.pos.y, z: h.pos.z, yaw: h.yaw, first: cam.view === 1, hands });
    } else if (C.mode) {
      r.position.copy(h.pos); C.pose(r.quaternion); const L = C.limbs; for (const k of ['l', 'r']) if (A.hold[k]) A.hold[k].visible = false; h.stowed = true;
      A.update(dt, { mode: 'climb', climb: L, hands: { l: L.hl, r: L.hr }, speed: 0, vy: 0, turn: 0, armed: null, look: null, first: cam.view === 1, headX: 0, x: h.pos.x, y: h.pos.y, z: h.pos.z, yaw: h.yaw });
    } else {
      if (h.stowed) { h.stowed = false; for (const k of ['l', 'r']) if (A.hold[k]) A.hold[k].visible = true; }
      r.position.copy(h.pos); r.position.y -= h.step; r.rotation.set(0, h.yaw, 0); if (h.roll > 0) { const u = 1 - h.roll / 0.5, a = u * Math.PI * 2 * (h.back ? -1 : 1); r.quaternion.multiply(q1.setFromAxisAngle(t1.set(1, 0, 0), a)); t2.set(0, -0.55, 0).applyQuaternion(r.quaternion); r.position.add(t2); r.position.y += 0.55; }
      const back = h.aim > 0.3 && Math.cos(Math.atan2(h.vel.x, h.vel.z) - h.yaw) < -0.3;
      A.update(dt, { ...pose, skid: h.skid > 0, beam: h.beam, mode: h.lie ? 'lie' : h.sit ? 'sit' : h.swimming ? 'swim' : h.ground || h.fall + (h.vel.y > 0 ? 0.2 : 0) < 0.12 ? 'foot' : 'air', speed: h.speed, vy: h.vel.y, turn: h.turn, crouch: h.crouch || h.roll > 0, aim: h.aim, aimPitch: clamp(-cam.pitch, -0.9, 0.9), draw: h.draw, armed: h.weapon === 'none' ? null : h.weapon, guard: h.guard, look: h.look, back: back ? 1 : 0, first: cam.view === 1, headX: cam.view === 1 ? cam.pitch * 0.5 : 0, x: h.pos.x, y: h.pos.y, z: h.pos.z, yaw: h.yaw });
    }
    if (H.cape) H.cape.update(dt, { ride: D ? (D.girth ?? 0.45 * Math.min(1.2, D.size)) + 0.12 : 0, ground: D ? undefined : surfaceY(h.pos.x, h.pos.z, h.pos.y + 0.4), indoor: !!ctx.towns?.indoor });
    const hide = cam.view === 1 && !cam.talk; if (hide !== h.hidden) { h.hidden = hide; H.bones.head.scale.setScalar(hide ? 0.001 : 1); } if (hide) for (const k of ['hair', 'fur', 'face', 'eyes', 'brow']) { if (H.meshes[k]?.visible) (h.veiled ||= new Set()).add(k), H.meshes[k].visible = false; } else if (h.veiled) { for (const k of h.veiled) if (H.meshes[k]) H.meshes[k].visible = true; h.veiled = null; }
    { const f = H.face, L = ctx.save?.life, hurt = L && L.hp < 26, a = A.playing(); f.mood = h.mood || (hurt ? 'asustado' : a && ['slash', 'back', 'heavy', 'thrust', 'chop'].includes(a) ? 'enfadado' : h.fall > 0.7 && !D ? 'asustado' : L && L.stam < 8 ? 'cansado' : 'normal'); if (!hide && (cam.view === 2 || cam.talk || ctx.maker || (cam.k ?? 1) < 0.6 || ctx.film)) f.update(dt); }
    const st = A.hold.l?.userData.string; if (st) { const p = st.attributes.position, a = h.aim > 0.5 ? h.draw : 0; if (a > 0.02) { H.bones.index_01_r.getWorldPosition(t1); A.hold.l.worldToLocal(t1); p.setXYZ(1, t1.x, t1.y, t1.z); } else p.setXYZ(1, 0, 0, -0.1); p.needsUpdate = true; }
  }
  const want = V(), dirv = V();
  function camera(dt, I, camera) {
    const D = h.ride, sens = 0.0052 * (ctx.set.sens || 1), lx = I.lookX * sens, ly = I.lookY * sens * (ctx.set.invert ? -1 : 1); I.lookX = I.lookY = 0; const act = lx || ly || I.looking; cam.idle = act ? 0 : cam.idle + dt;
    let fov = 52, dist, py, sx = 0, yaw, pitch; const snap = cam.snap; cam.snap = false;
    if (D) { // montado: la cámara acompaña al dragón y se puede mirar alrededor
      cam.off = wrapAngle(cam.off - lx); cam.offP = clamp(cam.offP + ly, -1.15, 1.15); const fly = D.mode === 'fly'; if (act) cam.settle = 0; else cam.settle = Math.max(0, (cam.settle || 0) - dt); const rate = fly ? 1.5 : cam.settle > 0 ? 1.9 : D.speed > 1 ? 0.8 : 0; if ((cam.idle > 1.1 || cam.settle > 0) && rate) { cam.off = damp(cam.off, 0, rate, dt); cam.offP = damp(cam.offP, 0, rate, dt); }
      cam.yawD = snap ? D.yaw : cam.yawD + wrapAngle(D.yaw - cam.yawD) * (1 - Math.exp(-dt * (fly ? 3.4 : 3))); yaw = cam.yawD + cam.off; pitch = clamp((fly ? 0.16 + D.pitch * 0.55 : 0.22) + cam.offP, -1.2, 1.35); cam.yaw = yaw; dist = (fly ? 12.5 + D.v * 0.1 : 10.5) * lerp(0.5, 1, Math.min(1, D.size)); py = 1.7; fov = fly ? 54 + 20 * smooth(16, 60, D.v) : 52; cam.roll = damp(cam.roll, fly ? -D.bank * 0.22 : 0, 3, dt);
    } else { if (C.mode && cam.idle > 0.7 && C.mode !== 'rope') { const to = wrapAngle(h.yaw - cam.yaw); if (Math.abs(to) < 2.2 || C.mode === 'zip') cam.yaw += to * (1 - Math.exp(-(C.mode === 'zip' ? 3 : Math.hypot(C.vx, C.vy) > 0.15 ? 1.5 : 0.5) * dt)); cam.pitch = damp(cam.pitch, C.mode === 'zip' ? 0.16 : 0.02 - clamp(C.vy, -1, 1) * 0.16, 1, dt); } cam.yaw = yaw = wrapAngle(cam.yaw - lx); cam.pitch = pitch = clamp(cam.pitch + ly, -1.25, 1.35); dist = h.aim > 0 ? lerp(3.7, 1.75, h.aim) : h.running ? 4.3 : h.sit ? 3 : 3.7; py = (h.crouch ? 1.12 : h.sit ? 0.95 : h.lie ? 0.6 : 1.55) * (H.height / 1.75); sx = lerp(0.42, 0.62, h.aim); fov = h.aim > 0 ? lerp(52, 38, h.aim) : h.running ? 57 : 52; if (h.free) { dist = 5; fov = 56; } if (C.mode) { dist = C.mode === 'zip' ? 5 : 4.1; py = 1.25; sx = 0.3; fov = C.mode === 'zip' ? 62 : 54; } cam.roll = damp(cam.roll, 0, 5, dt); cam.yawD = yaw; }
    const room = !D && ctx.towns?.indoor; cam.room = damp(cam.room || 0, room ? 1 : 0, 5, dt); if (cam.room > 0.01 && !D) { dist = lerp(dist, Math.min(dist, h.aim > 0 ? 1.5 : 2.3), cam.room); if (cam.view !== 1) pitch = lerp(pitch, clamp(pitch, -0.5, 0.42), cam.room); fov = lerp(fov, fov + 6, cam.room); }
    cam.shake = Math.max(0, cam.shake - dt * 1.7); const sh = cam.shake * cam.shake * 0.11, T = A.t * 31;
    if (cam.talk) { const k = cam.talk; want.copy(k.pos); camera.position.lerp(want, snap ? 1 : 1 - Math.exp(-dt * 5)); cam.at.lerp(k.at, snap ? 1 : 1 - Math.exp(-dt * 6)); camera.up.set(0, 1, 0); camera.lookAt(cam.at); fov = k.fov || 34; }
    else if (cam.view === 1) {
      dirv.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); H.bones.neck_01.getWorldPosition(want); if (D) { D.seat(t1, q1); t2.set(0, 1, 0).applyQuaternion(q1); want.addScaledVector(t2, 0.2); want.addScaledVector(dirv, 0.12); camera.up.copy(t2).lerp(t3.set(0, 1, 0), 0.45).normalize(); fov += 8; } else { want.y = lerp(want.y + 0.17, h.pos.y + H.eyeY, h.ground && h.roll <= 0 ? 0.65 : 0); want.x += Math.sin(yaw) * 0.09; want.z += Math.cos(yaw) * 0.09; camera.up.set(0, 1, 0); fov += h.aim > 0 ? 0 : 12; }
      camera.position.copy(want); t1.copy(want).add(dirv); camera.lookAt(t1);
    } else {
      const flip = cam.view === 2 ? Math.PI : 0, y2 = (D ? yaw : cam.view === 2 ? yaw : yaw) + flip; if (cam.view === 2) { dist *= D ? 0.75 : 0.72; sx = 0; pitch = clamp(pitch, -0.35, 0.9); }
      t1.copy(h.pos); t1.y += py; if (D) { cam.pivot.copy(t1); } else { cam.pivot.x = t1.x; cam.pivot.z = t1.z; cam.pivot.y = snap ? t1.y : damp(cam.pivot.y, t1.y, h.ground ? 14 : 30, dt); }
      dirv.set(Math.sin(y2) * Math.cos(pitch), -Math.sin(pitch), Math.cos(y2) * Math.cos(pitch)); t2.copy(cam.pivot); if (sx) { t2.x -= Math.cos(y2) * sx; t2.z += Math.sin(y2) * sx; }
      let k = 1; const steps = 7; for (let i = 1; i <= steps; i++) { const u = i / steps; t3.copy(t2).addScaledVector(dirv, -dist * u); if (ctx.solidAt(t3)) { k = Math.max(0.14, u - 1.2 / steps); break; } } cam.k = snap ? k : k < (cam.k ?? 1) ? k : damp(cam.k, k, 3, dt);
      want.copy(t2).addScaledVector(dirv, -dist * cam.k); const gy = Math.max(surfaceY(want.x, want.z, room ? h.pos.y + 0.7 : want.y + 1), env.inside || h.deep ? -1e9 : WATER) + 0.4; if (want.y < gy) want.y = gy; if (h.deep) want.y = Math.min(want.y, WATER - 0.35); if (room) want.y = Math.min(want.y, ctx.towns.ceil - 0.35); camera.position.copy(want); cam.at.copy(t2).addScaledVector(dirv, 6); if (want.y === gy) cam.at.lerp(t2, 0.35); camera.up.set(0, 1, 0); camera.lookAt(cam.at);
    }
    if (cam.roll && cam.view !== 1) camera.rotateZ(cam.roll); if (sh > 1e-4) { camera.position.x += Math.sin(T * 1.7) * sh; camera.position.y += Math.sin(T * 2.3) * sh; camera.rotateZ(Math.sin(T * 1.3) * sh * 0.12); }
    cam.fov = snap ? fov : damp(cam.fov, fov, 4, dt); const near = cam.view === 1 && !cam.talk ? 0.07 : 0.25; if (Math.abs(camera.fov - cam.fov) > 0.02 || camera.near !== near) { camera.fov = cam.fov; camera.near = near; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
  h.update = (dt, I, S) => { h.safe = Math.max(0, h.safe - dt); if (h.ride) h.pilot(I, dt); else foot(dt, I, S); };
  h.present = draw; h.camera = camera; h.dispose = () => H.dispose();
  return h;
}
