import * as THREE from 'three';
import { spawnModel, subClip } from './models.js';
import { blob } from './fx.js';
import { KINDS } from './world.js';
import { WATER, clamp, damp, surfaceY, wrapAngle } from './util.js';
import { createSeat, createWalker, strap } from './rider.js';

const STRIDE = { walk: 5.2, run: 10.5 }; // velocidad a la que cada animación no patina
const LOWER = /^(root|Body|Hips|Back|Tail)/;

/* Cómo se mueve cada forma de ir: velocidades en m/s, tamaños en metros. */
const REX = { walk: 5.5, run: 12, rate: 2.6, acc: 6.5, body: 1.25, wall: 1.5, ahead: [0, 2.6], r: 2, mouth: 5, my: 2.4, reach: 3, eye: 4.4, dist: 14, h: 5.4, near: 1, heavy: 1, bite: 0.8, hit: 0.42 };
const FOOT = { walk: 2.8, run: 6.4, rate: 8, acc: 18, body: 0.35, wall: 0.45, ahead: [0], r: 0.5, mouth: 1.1, my: 1.1, reach: 1.7, eye: 1.75, dist: 5.8, h: 1.9, near: 0.3, heavy: 0, bite: 0.55, hit: 0.3 };
const beastForm = (c) => {
  const sp = c.sp, h = sp.h * c.size;
  return { walk: sp.walk * 1.9, run: sp.run * 1.25, rate: sp.fly ? 2.2 : 2.8, acc: 8, body: sp.r * 0.65, wall: sp.r * 0.7, ahead: [0], r: sp.r * 0.9, mouth: sp.r + 1.4, my: h * 0.5, reach: 2.6, eye: h * 0.7 + 1.1, dist: 6 + h * 1.5, h, near: clamp(h / 5.4, 0.4, 1), heavy: clamp((h - 2) / 4, 0, 1) * 0.7, bite: 0.8, hit: 0.42, fly: !!sp.fly };
};
const MAX_ALT = 34;

export function createPlayer(scene, { world, builds, fx, onStep }) {
  const m = spawnModel('trex', 5.4, { tint: [2.9, 2.5, 1.6], stripe: 0.75 });
  m.root.add(blob(1.5, 3.9));
  scene.add(m.root);
  const own = createSeat(), other = createSeat(), walker = createWalker(scene);
  strap(scene, own.seat, m, 'Torso', 0, 0.2);

  /* ---------- Animaciones: piernas y tronco por separado ---------- */
  const mixer = new THREE.AnimationMixer(m.body);
  const lower = {}, upper = {};
  for (const n of ['idle', 'walk', 'run']) {
    lower[n] = mixer.clipAction(subClip(m.clips[n], '_l', (b) => LOWER.test(b)));
    upper[n] = mixer.clipAction(subClip(m.clips[n], '_u', (b) => !LOWER.test(b)));
    lower[n].play(); upper[n].play();
  }
  const bite = mixer.clipAction(subClip(m.clips.attack, '_u', (b) => !LOWER.test(b)));
  const die = mixer.clipAction(m.clips.death);
  for (const a of [bite, die]) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }

  const p = {
    pos: new THREE.Vector3(0, surfaceY(0, 0), 0), yaw: 0, speed: 0, dead: false, alt: 0,
    hp: 100, stamina: 100, food: 100, attacking: 0, slowed: 0, turn: 0, mode: 'rex', beast: null, form: REX, gun: null,
    /** Tu T-Rex: cuando no lo montas, te sigue. */
    rex: { pos: m.root.position, yaw: 0, speed: 0 },
  };
  const rex = p.rex;
  let gy = p.pos.y, wBite = 0, struck = false, phase = 0, flash = 0, roll = 0, lean = 0;
  rex.pos.copy(p.pos);
  const feet = [{ b: m.bones.BackFootL, y: 0, down: false }, { b: m.bones.BackFootR, y: 0, down: false }];
  const v = new THREE.Vector3();

  function setMode(mode, beast = null) {
    if (p.beast) { p.beast.ridden = false; other.seat.removeFromParent(); }
    p.mode = mode; p.beast = beast; p.form = mode === 'rex' ? REX : mode === 'foot' ? FOOT : beastForm(beast);
    own.rider.visible = mode === 'rex'; walker.root.visible = mode === 'foot';
    p.attacking = 0; p.alt = beast?.alt || 0; p.slowed = 0;
  }
  p.rideRex = () => { setMode('rex'); p.pos.copy(rex.pos); gy = p.pos.y; p.yaw = rex.yaw; p.speed = 0; };
  p.ride = (c) => {
    setMode('beast', c); c.ridden = true;
    p.pos.copy(c.pos); gy = p.pos.y - p.alt; p.yaw = c.yaw; p.speed = 0;
    c.m.root.rotation.set(0, c.yaw, 0, 'YXZ');
    strap(scene, other.seat, c.m, c.sp.seat, c.yaw, c.sp.back || 0);
  };
  /** Baja por el lado izquierdo del animal. */
  p.dismount = () => {
    const side = p.form.r + 1.1, a = p.yaw + Math.PI / 2;
    setMode('foot'); p.alt = 0;
    p.pos.x += Math.sin(a) * side; p.pos.z += Math.cos(a) * side;
    gy = p.pos.y = surfaceY(p.pos.x, p.pos.z); p.speed = 0;
    rex.speed = 0;
  };
  p.hurt = (d) => { p.hp = Math.max(0, p.hp - d); flash = 1; };
  p.goto = (x, z) => { p.pos.set(x, surfaceY(x, z), z); gy = p.pos.y; p.alt = 0; p.speed = 0; };
  p.die = () => {
    p.dead = true; p.speed = 0;
    if (p.mode !== 'rex') return;
    for (const n in lower) { lower[n].stop(); upper[n].stop(); } bite.stop(); die.reset().play();
  };
  p.revive = () => {
    p.dead = false; die.stop(); for (const n in lower) { lower[n].play(); upper[n].play(); }
    if (p.mode !== 'rex') { rex.pos.copy(p.pos); setMode('rex'); }
  };
  p.recoil = () => walker.recoil();
  /** Punto donde llega el mordisco o el golpe. */
  p.mouth = (out) => out.set(p.pos.x + Math.sin(p.yaw) * p.form.mouth, p.pos.y + p.form.my, p.pos.z + Math.cos(p.yaw) * p.form.mouth);

  p.update = (dt, input, camYaw, maxStamina, onBite) => {
    const f = p.form, air = f.fly && p.alt > 0.6;
    const mag = p.dead ? 0 : Math.min(1, Math.hypot(input.x, input.y));
    if (p.stamina <= 1) p.tired = true;
    if (p.stamina > 20) p.tired = false;
    const push = input.sprint && p.stamina > 1 && !p.tired && !p.dead, sprint = push && mag > 0.3 && !f.fly, climb = push && f.fly;
    p.stamina = clamp(p.stamina + (sprint || climb ? -9 : p.attacking > 0 ? 0 : air ? 5 : 13) * dt, 0, maxStamina);
    if (f.fly) p.alt = clamp(p.alt + (climb ? 5.5 : -2) * dt, 0, MAX_ALT);

    /* Giro y arranque con inercia: el rex pesa varias toneladas; a pie se gira al momento. */
    let turn = 0;
    if (mag > 0.02) {
      const diff = wrapAngle(camYaw - Math.atan2(input.x, input.y) - p.yaw);
      const rate = f.rate * (1 - 0.42 * clamp(p.speed / f.run, 0, 1));
      turn = clamp(diff * (f === FOOT ? 9 : 3.2), -rate, rate);
      p.yaw = wrapAngle(p.yaw + turn * dt);
    }
    p.turn = damp(p.turn, turn, 6, dt);
    let target = mag * (sprint || air ? f.run : f.walk);
    p.slowed = Math.max(0, p.slowed - dt);
    if (p.slowed > 0) target *= 0.35;
    const floor = surfaceY(p.pos.x, p.pos.z);
    p.wet = p.alt < 0.5 && floor < WATER - 0.4;
    p.swim = p.wet && f.h < 3;
    if (p.wet) target *= p.swim ? 0.5 : 0.62;
    if (p.attacking > 0) target *= sprint ? 0.9 : 0.75;
    const acc = target > p.speed ? f.acc : p.slowed > 0 ? 26 : Math.max(11, f.acc);
    p.speed += clamp(target - p.speed, -acc * dt, acc * dt);

    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x += Math.sin(p.yaw) * p.speed * dt;
    p.pos.z += Math.cos(p.yaw) * p.speed * dt;
    const brake = (nx, nz) => { p.speed = Math.min(p.speed, 12 - 10 * Math.max(0, -(nx * Math.sin(p.yaw) + nz * Math.cos(p.yaw)))); };

    /* Choques: rocas y árboles frenan en seco; los troncos se pisan, pero cuestan. */
    if (p.alt < 7) for (const ahead of f.ahead) {
      const x = p.pos.x + Math.sin(p.yaw) * ahead, z = p.pos.z + Math.cos(p.yaw) * ahead;
      world.near(x, z, 6, (o, d) => {
        const k = KINDS[o.kind];
        if (k.slow && p.alt < 1 && d < (f === FOOT ? 1.1 : k.slow) * o.s) {
          if (p.slowed <= 0 && p.speed > 3) fx.burst(o.x, o.y + 0.6, o.z, k.chip, 6);
          p.slowed = 0.25;
        }
        if (!k.solid) return;
        const r = k.solid * o.s * (f === FOOT ? 0.8 : 1) + f.body;
        if (d < r) {
          const nx = d > 0.01 ? (x - o.x) / d : 1, nz = d > 0.01 ? (z - o.z) / d : 0;
          p.pos.x += nx * (r - d); p.pos.z += nz * (r - d);
          if (p.speed > 7 && f.heavy) { onStep(1.6 * f.heavy); fx.dust(o.x, o.z, 1); }
          brake(nx, nz);
        }
      });
    }
    if (p.alt < 9.5) builds.collide(p.pos.x, p.pos.z, f.wall, (nx, nz, d) => { p.pos.x += nx * d; p.pos.z += nz * d; brake(nx, nz); });
    // A pie no se atraviesa al rex.
    if (p.mode === 'foot') { const dx = p.pos.x - rex.pos.x, dz = p.pos.z - rex.pos.z, d = Math.hypot(dx, dz) || 1; if (d < 1.9) { p.pos.x += (dx / d) * (1.9 - d); p.pos.z += (dz / d) * (1.9 - d); } }
    const base = surfaceY(p.pos.x, p.pos.z);
    gy = damp(gy, f.h < 3 ? Math.max(base, WATER - f.h * 0.66) : base, 14, dt);
    p.pos.y = gy + p.alt;
    p.moved = Math.hypot(p.pos.x - ox, p.pos.z - oz);

    /* Ataque: mantener pulsado encadena golpes. */
    if (p.attacking > 0) {
      p.attacking -= dt;
      if (!struck && p.attacking < f.hit) { struck = true; onBite(); }
    } else if (input.attack && !p.dead && p.stamina > 5) {
      p.attacking = f.bite; struck = false; p.stamina -= 4;
      if (p.mode === 'rex') { bite.reset().play(); bite.timeScale = 1.45; }
      if (p.beast) p.beast.swing = true;
    }

    flash = Math.max(0, flash - dt * 4);
    const red = (mat, on) => mat.emissive.setRGB(on ? flash * 0.5 : 0, 0, 0);
    red(m.material, p.mode === 'rex'); red(walker.material, p.mode === 'foot');

    if (p.mode === 'rex') { rex.pos.copy(p.pos); rex.yaw = p.yaw; rex.speed = p.speed; } else follow(dt);
    if (p.mode === 'foot') {
      walker.root.position.copy(p.pos); walker.root.rotation.y = p.yaw; walker.root.rotation.order = 'YXZ';
      walker.update(dt, p.speed, p.swim, p.attacking > 0 ? Math.sin((1 - p.attacking / f.bite) * Math.PI) : 0, p.gun, p.dead);
    }
    if (p.beast) { const c = p.beast; c.pos.copy(p.pos); c.yaw = p.yaw; c.speed = p.speed; c.alt = p.alt; c.climb = climb; c.turn = p.turn; }
    animateRex(dt);
  };

  function follow(dt) {
    let dx = p.pos.x - rex.pos.x, dz = p.pos.z - rex.pos.z, d = Math.hypot(dx, dz), target = 0;
    if (d > 110) { rex.pos.x = p.pos.x - Math.sin(p.yaw) * 14; rex.pos.z = p.pos.z - Math.cos(p.yaw) * 14; d = 14; }
    rex.go = rex.go ? d > 9 : d > 17;
    if (rex.go) { target = clamp((d - 6) * 0.9, 2, 13); rex.yaw = wrapAngle(rex.yaw + clamp(wrapAngle(Math.atan2(dx, dz) - rex.yaw) * 3, -2.4, 2.4) * dt); }
    rex.speed += clamp(target - rex.speed, -11 * dt, 6.5 * dt);
    rex.pos.x += Math.sin(rex.yaw) * rex.speed * dt; rex.pos.z += Math.cos(rex.yaw) * rex.speed * dt;
    const out = (nx, nz, k) => { rex.pos.x += nx * k; rex.pos.z += nz * k; };
    world.near(rex.pos.x, rex.pos.z, 6, (o, od) => { const k = KINDS[o.kind].solid, r = k ? k * o.s + 1.25 : 0; if (od < r && od > 0.01) out((rex.pos.x - o.x) / od, (rex.pos.z - o.z) / od, r - od); });
    builds.collide(rex.pos.x, rex.pos.z, 1.5, out);
    rex.pos.y = damp(rex.pos.y, surfaceY(rex.pos.x, rex.pos.z), 14, dt);
  }

  function animateRex(dt) {
    const mine = p.mode === 'rex', speed = rex.speed, turn = mine ? p.turn : 0;
    wBite = damp(wBite, mine && p.attacking > 0.12 ? 1 : 0, 16, dt);
    if (!(p.dead && mine)) {
      const run = clamp((speed - 6) / 3.5, 0, 1), move = clamp(speed / 1.6, 0, 1);
      const w = { idle: 1 - move, walk: move * (1 - run), run: move * run };
      // Las dos marchas comparten fase para que la zancada no se rompa al acelerar.
      const cycle = m.clips.walk.duration * (1 - run) + m.clips.run.duration * run;
      phase = (phase + (dt * speed) / (STRIDE.walk * (1 - run) + STRIDE.run * run) / cycle) % 1;
      for (const n of ['idle', 'walk', 'run']) {
        lower[n].setEffectiveWeight(w[n]);
        upper[n].setEffectiveWeight(w[n] * (1 - wBite));
        if (n !== 'idle') { lower[n].time = upper[n].time = phase * m.clips[n].duration; lower[n].timeScale = upper[n].timeScale = 0; }
      }
      bite.setEffectiveWeight(wBite);
    }
    mixer.update(dt);

    const s = Math.sin(rex.yaw) * 2, c = Math.cos(rex.yaw) * 2, { x, z } = rex.pos;
    lean = damp(lean, clamp(Math.atan2(surfaceY(x + s, z + c) - surfaceY(x - s, z - c), 4), -0.35, 0.35), 9, dt);
    roll = damp(roll, -turn * speed * 0.012, 5, dt);
    m.root.rotation.set(-lean, rex.yaw, roll, 'YXZ');
    m.root.updateMatrixWorld(true);

    /* Pisadas: cuando el pie deja de bajar y toca suelo. */
    if (speed > 1.2) for (const f of feet) {
      f.b.getWorldPosition(v);
      const h = v.y - rex.pos.y, falling = h < f.y - 0.004;
      if (f.down && !falling && h < 0.95) {
        const power = clamp(speed / 12, 0.25, 1);
        fx.dust(v.x, v.z, power); onStep(mine ? power : power * 0.4);
      }
      f.down = falling; f.y = h;
    }
  }
  return p;
}
