import * as THREE from 'three';
import { spawnModel } from './models.js';
import { blob } from './fx.js';
import { KINDS } from './world.js';
import { clamp, damp, groundY, wrapAngle } from './util.js';

/** Fauna: huye, se defiende o caza, según la especie. */
const SPECIES = {
  frill: { name: 'Gola', model: 'frill', h: 2.5, hp: 70, walk: 2, run: 9, r: 1.6, meat: 4, xp: 14, mood: 'huye', tint: [1.5, 1.2, 0.9], stride: { walk: 2.4, run: 6 }, blob: [1.1, 2.3] },
  neck: { name: 'Cuellolargo', model: 'neck', h: 5.6, hp: 240, walk: 1.8, run: 7.5, r: 2.6, meat: 10, xp: 40, mood: 'defiende', dmg: 14, tint: [0.8, 1.15, 1.7], stride: { walk: 3.5, run: 8 }, blob: [1.9, 4] },
  rex: { name: 'Rex salvaje', model: 'trex', h: 3.5, hp: 130, walk: 2.4, run: 8.2, r: 1.8, meat: 6, xp: 34, mood: 'caza', dmg: 9, tint: [5.2, 2.3, 1.7], stride: { walk: 3.4, run: 6.8 }, blob: [1.4, 3] },
};
const MAX = 9;

export function createCreatures(scene, { world, fx }) {
  const all = [], pool = { frill: [], neck: [], rex: [] };

  function make(kind) {
    const sp = SPECIES[kind], m = spawnModel(sp.model, sp.h, sp.tint);
    m.root.add(blob(...sp.blob));
    const mixer = new THREE.AnimationMixer(m.body), act = {};
    for (const n in m.clips) act[n] = mixer.clipAction(m.clips[n]);
    for (const n of ['attack', 'death']) if (act[n]) { act[n].setLoop(THREE.LoopOnce); act[n].clampWhenFinished = true; }
    return { kind, sp, m, mixer, act, pos: m.root.position };
  }
  function play(c, name, fade = 0.2) {
    if (c.cur === name || !c.act[name]) return;
    const prev = c.act[c.cur];
    c.act[name].reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev) prev.fadeOut(fade);
    c.cur = name;
  }
  function spawn(px, pz, level, fwd) {
    const roll = Math.random(), kind = roll < 0.45 ? 'frill' : roll < 0.7 ? 'neck' : 'rex';
    const c = pool[kind].pop() || make(kind);
    // Mejor delante del jugador que a su espalda.
    const a = fwd + (Math.random() - 0.5) * (Math.random() < 0.7 ? 2.4 : 6.28), d = 75 + Math.random() * 40;
    const lvl = Math.max(1, Math.round(level * (0.6 + Math.random() * 0.8)));
    Object.assign(c, {
      level: lvl, maxHp: c.sp.hp * (1 + 0.12 * (lvl - 1)), yaw: Math.random() * 6.28, speed: 0, goal: 'pasea', timer: 0, cool: 0,
      dead: false, meat: 0, sink: 0, flash: 0, scare: 0, tired: 0, cur: null, mode: 'stand', want: 0, strike: 0,
    });
    c.hp = c.maxHp;
    c.mixer.stopAllAction();
    c.pos.set(px + Math.sin(a) * d, 0, pz + Math.cos(a) * d);
    c.pos.y = groundY(c.pos.x, c.pos.z);
    c.m.root.rotation.set(0, c.yaw, 0, 'YXZ');
    c.m.root.scale.setScalar(0.92 + Math.random() * 0.2);
    play(c, 'idle', 0);
    scene.add(c.m.root);
    all.push(c);
  }
  function remove(c) {
    scene.remove(c.m.root); all.splice(all.indexOf(c), 1); pool[c.kind].push(c);
  }

  return {
    all,
    clear() { for (const c of [...all]) remove(c); },
    /** Daño a un animal vivo, o bocado a un cadáver. Devuelve qué ha pasado. */
    bite(c, dmg) {
      c.flash = 1;
      if (c.dead) {
        c.meat--; if (c.meat <= 0) c.sink = 0.01;
        return 'carne';
      }
      c.hp -= dmg;
      if (c.hp > 0) { c.scare = 9; c.goal = c.sp.mood === 'huye' ? 'huye' : 'caza'; return 'golpe'; }
      c.dead = true; c.meat = 3; c.rot = 45; c.speed = 0;
      if (c.act.death) play(c, 'death', 0.1);
      return 'muerte';
    },
    update(dt, player, level, onHurt) {
      const { x: px, z: pz } = player.pos;
      if (all.length < MAX && Math.random() < dt * 1.6) spawn(px, pz, level, player.yaw);
      for (const c of [...all]) {
        const dx = px - c.pos.x, dz = pz - c.pos.z, d = Math.hypot(dx, dz);
        if (d > 150) { remove(c); continue; }
        c.flash = Math.max(0, c.flash - dt * 5);
        c.m.material.emissive.setRGB(c.flash * 0.6, c.flash * 0.35, c.flash * 0.2);

        if (c.dead) {
          c.rot -= dt;
          if (c.rot < 0 && !c.sink) c.sink = 0.01;
          // Los que no traen animación de muerte se tumban de lado.
          if (!c.act.death) c.m.root.rotation.z = damp(c.m.root.rotation.z, 1.45, 5, dt);
          if (c.act.death || c.m.root.rotation.z < 0.5) c.mixer.update(dt);
          if (c.sink) { c.sink += dt; c.pos.y -= dt * 2.2; if (c.sink > 2) remove(c); }
          continue;
        }
        const sp = c.sp;
        c.timer -= dt; c.cool -= dt; c.scare -= dt;
        if (c.goal === 'caza' && (player.dead || d > 60 || (sp.mood === 'defiende' && c.scare < 0))) c.goal = 'pasea';
        if (c.goal === 'huye' && c.scare < 0 && d > 45) c.goal = 'pasea';
        if (c.goal === 'pasea' && !player.dead) {
          if (sp.mood === 'caza' && d < 34) c.goal = 'caza';
          if (sp.mood === 'huye' && d < 15) { c.goal = 'huye'; c.scare = 4; }
        }

        let target = 0, face = c.yaw;
        const reach = sp.r + 3.6;
        if (c.goal === 'huye') { face = Math.atan2(-dx, -dz) + Math.sin(c.scare * 2) * 0.35; c.tired = Math.min(1, c.tired + dt / 9); target = sp.run * (1 - 0.45 * c.tired); }
        else if (c.goal === 'caza') {
          face = Math.atan2(dx, dz);
          target = d > reach ? sp.run : 0;
          if (d < reach + 0.6 && c.cool < 0) { c.cool = 1.9; c.strike = 0.45; c.cur = null; play(c, 'attack', 0.1); }
        } else {
          if (c.timer < 0) { c.timer = 2 + Math.random() * 5; c.want = Math.random() < 0.55 ? sp.walk : 0; c.wander = c.yaw + (Math.random() - 0.5) * 2.4; }
          c.tired = Math.max(0, c.tired - dt / 12);
          target = c.want; face = c.wander ?? c.yaw;
        }
        if (c.strike > 0) {
          c.strike -= dt; target = 0;
          if (c.strike <= 0 && d < reach + 1.6 && !player.dead) onHurt(sp.dmg * (1 + 0.06 * (c.level - 1)), c);
        }
        c.yaw = wrapAngle(c.yaw + clamp(wrapAngle(face - c.yaw) * 4, -2.4, 2.4) * dt);
        c.speed += clamp(target - c.speed, -14 * dt, 9 * dt);
        c.pos.x += Math.sin(c.yaw) * c.speed * dt;
        c.pos.z += Math.cos(c.yaw) * c.speed * dt;
        world.near(c.pos.x, c.pos.z, 5, (o, od) => {
          const k = KINDS[o.kind].solid;
          const r = k ? k * o.s + sp.r * 0.6 : 0;
          if (od < r && od > 0.01) { c.pos.x += ((c.pos.x - o.x) / od) * (r - od); c.pos.z += ((c.pos.z - o.z) / od) * (r - od); }
        });
        const gap = sp.r + 2;
        if (d < gap && d > 0.01) { c.pos.x -= (dx / d) * (gap - d); c.pos.z -= (dz / d) * (gap - d); }
        c.pos.y = groundY(c.pos.x, c.pos.z);
        c.m.root.rotation.set(0, c.yaw, 0, 'YXZ');

        if (!(c.cur === 'attack' && c.cool > 1)) {
          const n = c.speed < 0.4 ? 'idle' : c.speed < (sp.walk + sp.run) / 2 ? 'walk' : 'run';
          play(c, n);
          if (n !== 'idle') c.act[n].timeScale = c.speed / sp.stride[n];
        }
        // De lejos basta con animar a la mitad de ritmo.
        c.acc = (c.acc || 0) + dt;
        if (d < 50 || (c.skip = !c.skip)) { c.mixer.update(c.acc); c.acc = 0; }
        if (c.goal === 'huye' && c.speed > 6 && Math.random() < dt * 5) fx.dust(c.pos.x, c.pos.z, 0.3);
      }
    },
  };
}
