import * as THREE from 'three';
import { spawnModel } from './models.js';
import { blob } from './fx.js';
import { KINDS } from './world.js';
import { clamp, damp, riverDist, surfaceY, wrapAngle } from './util.js';

/** Fauna: huye, se defiende o caza. Toda se puede dormir y domesticar, o calmar para montarla. */
export const SPECIES = {
  frill: { seat: 'spine_front', back: 0.3, name: 'Gola', model: 'frill', h: 2.5, hp: 70, walk: 2, run: 9, r: 1.6, meat: 4, xp: 14, mood: 'huye', dmg: 7, skin: { tint: [1.3, 0.85, 0.5], stripe: 1 }, stride: { walk: 2.4, run: 6 }, blob: [1.1, 2.3], eats: 'berry', feeds: 4, sleep: 0.7, perk: '+50 % de bayas y fibra', boost: ['berry', 'fiber'] },
  trike: { seat: 'torso', back: 0.5, name: 'Tricornio', model: 'trike', h: 3.6, hp: 210, walk: 1.6, run: 7, r: 2.4, meat: 9, xp: 36, mood: 'defiende', dmg: 13, skin: { tint: [2.1, 1.75, 1.3], stripe: 0, sat: 0.7 }, stride: { walk: 2.6, run: 5 }, blob: [1.8, 3.4], eats: 'berry', feeds: 7, sleep: 1.3, perk: '+50 % de piedra', boost: ['stone'] },
  neck: { seat: 'spine', back: 0.3, name: 'Cuellolargo', model: 'neck', h: 6.4, hp: 260, walk: 1.8, run: 7.5, r: 2.8, meat: 10, xp: 40, mood: 'defiende', dmg: 14, skin: { tint: [1.5, 0.95, 0.85], stripe: 0.6, sat: 0.3 }, stride: { walk: 3.9, run: 8.8 }, blob: [2, 4.4], eats: 'berry', feeds: 8, sleep: 1.5, perk: '+50 % de madera', boost: ['wood'] },
  rex: { seat: 'Torso', back: 0.15, name: 'Rex salvaje', model: 'trex', h: 3.5, hp: 130, walk: 2.4, run: 8.2, r: 1.8, meat: 6, xp: 34, mood: 'caza', dmg: 9, skin: { tint: [3.4, 1.7, 1.05], stripe: 1 }, stride: { walk: 3.4, run: 6.8 }, blob: [1.4, 3], eats: 'meat', feeds: 7, sleep: 1.2, perk: 'Pelea a tu lado con mucha fuerza', boost: [] },
  ptero: { seat: 'torso', back: 0.1, fly: true, name: 'Pterodáctilo', model: 'ptero', h: 1.9, hp: 80, walk: 2, run: 11.5, r: 1.2, meat: 4, xp: 30, mood: 'huye', dmg: 8, skin: { tint: [0.95, 0.62, 0.42], stripe: 0 }, blob: [1.4, 1.6], eats: 'meat', feeds: 5, sleep: 0.65, perk: 'Móntalo para volar', boost: [] },
};
const MAX = 9;
export const MAX_PACK = 3;

export function createCreatures(scene, { world, builds, fx }) {
  const all = [], pool = { frill: [], neck: [], rex: [], trike: [], ptero: [] };

  /* El tricornio trae esqueleto pero no animaciones: la marcha se calcula. */
  function gait(m) {
    const head = m.bones.head.getWorldPosition(new THREE.Vector3()), tail = m.bones.tail3.getWorldPosition(new THREE.Vector3());
    m.body.rotation.y -= Math.atan2(head.x - tail.x, head.z - tail.z);
    m.root.updateMatrixWorld(true);
    const side = new THREE.Vector3(1, 0, 0), pq = new THREE.Quaternion();
    const axis = (b) => side.clone().applyQuaternion(b.parent.getWorldQuaternion(pq).invert());
    const legs = [['thighl', 0], ['thighr', Math.PI], ['arm_upperl', Math.PI], ['arm_upperr', 0]].map(([n, ph]) => { const b = m.bones[n]; return { b, ph, q: b.quaternion.clone(), ax: axis(b) }; });
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(m.bones.tail0.parent.getWorldQuaternion(pq).invert());
    const tq = m.bones.tail0.quaternion.clone(), hq = m.bones.neck1.quaternion.clone(), hx = axis(m.bones.neck1), q = new THREE.Quaternion();
    let ph = Math.random() * 6, t = 0;
    return (dt, speed) => {
      ph += dt * speed * 1.5; t += dt;
      const amp = Math.min(0.55, speed * 0.16);
      for (const l of legs) l.b.quaternion.copy(l.q).premultiply(q.setFromAxisAngle(l.ax, Math.sin(ph + l.ph) * amp));
      m.bones.tail0.quaternion.copy(tq).premultiply(q.setFromAxisAngle(up, Math.sin(t * 1.3 + ph * 0.5) * 0.18));
      m.bones.neck1.quaternion.copy(hq).premultiply(q.setFromAxisAngle(hx, Math.sin(t * 0.9) * 0.07 + 0.05));
    };
  }
  function make(kind) {
    const sp = SPECIES[kind], m = spawnModel(sp.model, sp.h, sp.skin);
    m.root.updateMatrixWorld(true);
    const walk = kind === 'trike' ? gait(m) : null;
    m.root.add(blob(...sp.blob));
    const ring = new THREE.Mesh(new THREE.RingGeometry(sp.r * 1.25, sp.r * 1.25 + 0.16, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fe0a0, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
    ring.position.y = 0.2; ring.visible = false; m.root.add(ring);
    const mixer = new THREE.AnimationMixer(m.body), act = {};
    for (const n in m.clips) act[n] = mixer.clipAction(m.clips[n]);
    for (const n of ['attack', 'death']) if (act[n]) { act[n].setLoop(THREE.LoopOnce); act[n].clampWhenFinished = true; }
    return { kind, sp, m, mixer, act, walk, ring, pos: m.root.position };
  }
  function play(c, name, fade = 0.2) {
    if (c.cur === name || !c.act[name]) return;
    const prev = c.act[c.cur];
    c.act[name].reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev) prev.fadeOut(fade);
    c.cur = name;
  }
  function add(kind, x, z, level, o = {}) {
    const c = pool[kind].pop() || make(kind);
    Object.assign(c, {
      level, maxHp: c.sp.hp * (1 + 0.12 * (level - 1)), yaw: Math.random() * 6.28, speed: 0, goal: 'pasea', timer: 0, cool: 0,
      dead: false, meat: 0, sink: 0, flash: 0, scare: 0, tired: 0, cur: null, want: 0, strike: 0, lunge: 0,
      sleep: 0, out: false, tame: 0, fed: 0, ally: false, stay: false, foe: null, drowsy: 0, calm: 0, docile: 0, ridden: false, swing: false, alt: 0, climb: false, turn: 0, size: 0.92 + Math.random() * 0.2, ...o,
    });
    c.hp = o.hp ?? c.maxHp; c.gy = surfaceY(x, z); ringOf(c);
    c.mixer.stopAllAction();
    c.pos.set(x, c.gy + c.alt, z);
    c.m.root.rotation.set(0, c.yaw, 0, 'YXZ');
    c.m.root.scale.setScalar(c.size);
    play(c, 'idle', 0);
    scene.add(c.m.root); all.push(c);
    return c;
  }
  function spawn(px, pz, level, fwd) {
    const roll = Math.random(), kind = roll < 0.36 ? 'frill' : roll < 0.58 ? 'trike' : roll < 0.77 ? 'neck' : 'rex';
    // Mejor delante del jugador que a su espalda.
    const a = fwd + (Math.random() - 0.5) * (Math.random() < 0.7 ? 2.4 : 6.28), d = 75 + Math.random() * 40, x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
    if (riverDist(x, z) < 20) return;
    add(kind, x, z, Math.max(1, Math.round(level * (0.6 + Math.random() * 0.8))));
  }
  const ringOf = (c) => { c.ring.visible = !c.ridden && !c.dead && (c.ally || c.docile > 0); c.ring.material.color.set(c.docile > 0 && !c.ally ? 0xffc83d : 0x6fe0a0); };
  /** Se rinde: durante un rato se deja montar. */
  function yieldTo(c, secs) { Object.assign(c, { docile: secs, calm: 100, goal: 'pasea', foe: null, scare: 0, strike: 0 }); ringOf(c); }
  function pose(c, dt, d) {
    const sp = c.sp;
    if (c.swing) { c.swing = false; c.cool = 1.9; c.lunge = 1; c.cur = null; play(c, 'attack', 0.1); }
    c.lunge = Math.max(0, c.lunge - dt * 2);
    const s = Math.sin(c.yaw) * 1.5, k = Math.cos(c.yaw) * 1.5, up = c.alt > 0.6;
    c.lean = damp(c.lean || 0, up ? (c.climb ? 0.3 : -0.08) : clamp(Math.atan2(surfaceY(c.pos.x + s, c.pos.z + k) - surfaceY(c.pos.x - s, c.pos.z - k), 3), -0.4, 0.4), 6, dt);
    c.bank = damp(c.bank || 0, up ? -c.turn * 0.35 : 0, 4, dt);
    c.m.root.rotation.set(-c.lean + (c.act.attack ? 0 : Math.sin(c.lunge * Math.PI) * 0.22), c.yaw, c.bank, 'YXZ');
    if (c.walk) return c.walk(dt, c.speed);
    if (sp.fly) {
      const n = up && !c.climb && c.speed > 6 ? 'glide' : 'fly';
      play(c, n, 0.35); c.act[n].timeScale = up ? (c.climb ? 1.5 : 1) : 0.12 + c.speed * 0.2;
    } else if (!(c.cur === 'attack' && c.cool > 1)) {
      const n = c.speed < 0.4 ? 'idle' : c.speed < (sp.walk + sp.run) / 2 ? 'walk' : 'run';
      play(c, n);
      if (n !== 'idle' && c.act[n]) c.act[n].timeScale = c.speed / sp.stride[n];
    }
    // De lejos basta con animar a la mitad de ritmo.
    c.acc = (c.acc || 0) + dt;
    if (d < 50 || (c.skip = !c.skip)) { c.mixer.update(c.acc); c.acc = 0; }
  }
  function remove(c) {
    scene.remove(c.m.root); all.splice(all.indexOf(c), 1); pool[c.kind].push(c);
  }
  function kill(c) {
    c.dead = true; c.meat = 3; c.rot = 45; c.speed = 0; c.docile = 0; c.ring.visible = false;
    if (c.act.death && !c.out) { play(c, 'death', 0.1); }
    c.out = false;
  }

  const sp0 = (c) => c.sp.fly;
  return {
    all, add,
    pack: () => all.filter((c) => c.ally && !c.dead),
    clear() { for (const c of [...all]) if (!c.ally) remove(c); },
    /** Daño a un animal vivo, o bocado a un cadáver. Devuelve qué ha pasado. */
    bite(c, dmg, by) {
      c.flash = 1;
      if (c.dead) {
        c.meat--; if (c.meat <= 0) c.sink = 0.01;
        return 'carne';
      }
      c.hp -= dmg;
      if (c.hp > 0) {
        if (!c.out && !c.ally && !c.ridden) {
          c.docile = 0; c.calm = 0; ringOf(c); c.scare = 9; c.goal = c.sp.mood === 'huye' ? 'huye' : 'caza'; if (by) c.foe = by; }
        return 'golpe';
      }
      kill(c);
      return 'muerte';
    },
    /** Dardo de monta: calma al animal hasta que se deja montar. */
    soothe(c) {
      c.flash = 0.5; c.drowsy = 7;
      if (c.out) return 'dormido';
      c.calm = Math.min(100, c.calm + 40 / c.sp.sleep / (1 + 0.05 * (c.level - 1)));
      if (c.calm >= 100) { yieldTo(c, 75); return 'manso'; }
      c.scare = 12; c.goal = c.sp.mood === 'huye' ? 'huye' : 'caza';
      return 'dardo';
    },
    /** Bala: hace daño; si el animal queda muy débil, se rinde. */
    shot(c, dmg) {
      const tame = c.docile > 0, r = this.bite(c, dmg);
      if (r === 'golpe' && !c.out && c.hp < c.maxHp * 0.35) { yieldTo(c, 60); return tame ? 'golpe' : 'manso'; }
      return r;
    },
    release(c) { if (!c.ally && !c.dead) yieldTo(c, 60); ringOf(c); },
    rideable: (c) => !c.dead && !c.out && !c.ridden && (c.ally || c.docile > 0) && c.alt < 1.2,
    /** Impacto de un dardo somnífero. */
    dart(c) {
      c.flash = 0.6;
      c.sleep = Math.min(100, c.sleep + 36 / c.sp.sleep / (1 + 0.05 * (c.level - 1))); c.drowsy = 7;
      if (c.out) return 'dormido';
      if (c.sleep >= 100) { c.out = true; c.goal = 'pasea'; c.speed = 0; c.strike = 0; c.foe = null; c.fed = 0; c.docile = 0; ringOf(c); if (c.act.death) play(c, 'death', 0.15); return 'cae'; }
      c.scare = 12; c.goal = c.sp.mood === 'huye' ? 'huye' : 'caza';
      return 'dardo';
    },
    /** Da de comer a un animal dormido. Devuelve true cuando ya es tuyo. */
    feed(c, bites) {
      c.fed = 1.1; c.tame = Math.min(1, c.tame + bites / (c.sp.feeds * (1 + 0.04 * (c.level - 1))));
      if (c.tame < 0.999) return false;
      Object.assign(c, { ally: true, out: false, sleep: 0, hp: c.maxHp, goal: 'sigue', foe: null, scare: 0 });
      ringOf(c); c.cur = null; c.mixer.stopAllAction(); play(c, 'idle', 0); c.m.root.rotation.z = 0;
      return true;
    },
    update(dt, player, level, onHurt, prey) {
      const { x: px, z: pz } = player.pos;
      const near = player.form.r, high = player.alt > 3, wild = all.reduce((n, c) => n + (!c.ally && !c.ridden), 0), pack = all.filter((c) => c.ally && !c.dead);
      if (wild < MAX && Math.random() < dt * 1.6) spawn(px, pz, level, player.yaw);
      for (const c of [...all]) {
        let dx = px - c.pos.x, dz = pz - c.pos.z, d = Math.hypot(dx, dz);
        if (d > (sp0(c) ? 85 : 150) && !c.ally && !c.ridden) { remove(c); continue; }
        if (c.ally && c.stay && d > 140) continue;
        c.flash = Math.max(0, c.flash - dt * 5);
        c.m.material.emissive.setRGB(c.flash * 0.35, c.flash * 0.12, c.flash * 0.06);
        const sp = c.sp;

        if (c.ridden && !c.dead) { c.cool -= dt; c.ring.visible = false; c.gy = c.pos.y - c.alt; pose(c, dt, 0); if (c.speed > 6 && c.alt < 1 && Math.random() < dt * 6) fx.dust(c.pos.x, c.pos.z, 0.4); continue; }
        if (c.dead || c.out) {
          if (c.alt > 0) { c.alt = Math.max(0, c.alt - dt * 11); c.pos.y = c.gy + c.alt; }
          // Los que no traen animación de caída se tumban de lado.
          if (sp.fly) c.m.root.rotation.z = damp(c.m.root.rotation.z, 0.5, 5, dt);
          else if (!c.act.death) c.m.root.rotation.z = damp(c.m.root.rotation.z, 1.3, 5, dt);
          else c.mixer.update(dt);
          if (c.dead) {
            c.rot -= dt;
            if (c.rot < 0 && !c.sink) c.sink = 0.01;
            if (c.sink) { c.sink += dt; c.pos.y -= dt * 2.2; if (c.sink > 2) remove(c); }
          } else {
            c.fed -= dt; c.sleep -= dt * 1.1;
            if (Math.random() < dt * 1.6) fx.sleep(c.pos.x, c.pos.y + 1.8, c.pos.z);
            if (c.sleep <= 0) { c.calm = 0; c.out = false; c.sleep = 0; c.tame = 0; c.cur = null; c.mixer.stopAllAction(); play(c, 'idle', 0.1); c.scare = 10; c.goal = sp.mood === 'huye' ? 'huye' : 'caza'; }
          }
          continue;
        }
        if (!c.act.death && c.m.root.rotation.z) c.m.root.rotation.z = 0;
        c.drowsy -= dt; if (c.drowsy < 0) { c.sleep = Math.max(0, c.sleep - dt * 5); if (c.docile <= 0) c.calm = Math.max(0, c.calm - dt * 5); }
        c.timer -= dt; c.cool -= dt; c.scare -= dt;
        if (c.foe && (c.foe.dead || c.foe.out || !all.includes(c.foe) || Math.hypot(c.foe.pos.x - c.pos.x, c.foe.pos.z - c.pos.z) > 45)) c.foe = null;

        let target = 0, face = c.yaw, victim = null, reach = sp.r + near + 1.6;
        if (c.docile > 0 && !c.ally) {
          /* Manso: espera quieto a que lo monten. */
          c.docile -= dt; c.hp = Math.min(c.maxHp * 0.6 > c.hp ? c.maxHp * 0.6 : c.hp, c.hp + dt * 2);
          if (c.docile <= 0) { c.calm = 0; c.scare = 6; c.goal = sp.mood === 'huye' ? 'huye' : 'pasea'; ringOf(c); }
        } else if (c.ally) {
          /* Manada: defiende al jinete, ayuda en la caza y si no, le sigue. */
          if (!c.foe && !player.dead) c.foe = prey && !prey.dead && !prey.out && !prey.ally && !prey.ridden && !(prey.docile > 0) && d < 40 ? prey : all.find((o) => !o.ally && !o.dead && !o.out && o.goal === 'caza' && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) < 26) || null;
          if (c.foe) victim = c.foe;
          else if (!c.stay) {
            if (d > 95) { c.pos.set(px - Math.sin(player.yaw) * 16, 0, pz - Math.cos(player.yaw) * 16); }
            const i = pack.indexOf(c), a = player.yaw + Math.PI + (i - 1) * 0.95, tx = px + Math.sin(a) * 10, tz = pz + Math.cos(a) * 10, td = Math.hypot(tx - c.pos.x, tz - c.pos.z);
            c.go = c.go ? td > 2.5 : td > 7;
            if (c.go) { face = Math.atan2(tx - c.pos.x, tz - c.pos.z); target = clamp(td * 0.9, sp.walk, Math.max(sp.run, 10) * 1.25); }
          }
          c.hp = Math.min(c.maxHp, c.hp + dt * 1.5);
        } else {
          if (c.goal === 'caza' && (player.dead || high || d > 60 || (sp.mood === 'defiende' && c.scare < 0))) c.goal = 'pasea';
          if (c.goal === 'huye' && c.scare < 0 && d > 45) c.goal = 'pasea';
          if (c.goal === 'pasea' && !player.dead) {
            if (sp.mood === 'caza' && d < 34 && !player.safe && !high) c.goal = 'caza';
            if (sp.mood === 'huye' && (d < near + 8 || sp.fly)) { c.goal = 'huye'; c.scare = 4; }
          }
          if (c.goal === 'caza' && player.safe && sp.mood === 'caza' && c.scare < 0) c.goal = 'pasea';
          if (c.goal === 'huye') { face = Math.atan2(-dx, -dz) + Math.sin(c.scare * 2) * 0.35; c.tired = Math.min(1, c.tired + dt / 9); target = sp.run * (1 - 0.45 * c.tired); }
          else if (c.goal === 'caza') victim = c.foe || player;
          else {
            if (c.timer < 0) { c.timer = 2 + Math.random() * 5; c.want = Math.random() < 0.55 ? sp.walk : 0; c.wander = c.yaw + (Math.random() - 0.5) * 2.4; }
            c.tired = Math.max(0, c.tired - dt / 12);
            target = c.want; face = c.wander ?? c.yaw;
          }
        }
        let vd = 0;
        if (victim) {
          const vx = victim.pos.x - c.pos.x, vz = victim.pos.z - c.pos.z;
          vd = Math.hypot(vx, vz); face = Math.atan2(vx, vz);
          if (victim.sp) reach = sp.r + victim.sp.r + 1.6;
          target = vd > reach ? sp.run : 0;
          if (vd < reach + 0.6 && c.cool < 0) { c.cool = 1.9; c.strike = 0.45; c.lunge = 1; c.cur = null; play(c, 'attack', 0.1); }
        }
        target *= 1 - 0.5 * clamp(c.sleep / 100, 0, 1); // el somnífero los va frenando
        if (c.strike > 0) {
          c.strike -= dt; target = 0;
          if (c.strike <= 0 && victim && vd < reach + 1.6 && !victim.dead) {
            const dmg = sp.dmg * (1 + 0.06 * (c.level - 1));
            if (victim === player) onHurt(dmg, c);
            else { const r = this.bite(victim, c.ally ? dmg * 1.6 : dmg, c); if (victim.ally && r === 'golpe') victim.foe = c; if (r === 'muerte') onHurt(0, victim); }
          }
        }
        c.yaw = wrapAngle(c.yaw + clamp(wrapAngle(face - c.yaw) * 4, -2.4, 2.4) * dt);
        c.speed += clamp(target - c.speed, -14 * dt, 9 * dt);
        c.pos.x += Math.sin(c.yaw) * c.speed * dt;
        c.pos.z += Math.cos(c.yaw) * c.speed * dt;
        const push = (nx, nz, k) => { c.pos.x += nx * k; c.pos.z += nz * k; };
        if (c.alt < 6) world.near(c.pos.x, c.pos.z, 5, (o, od) => {
          const k = KINDS[o.kind].solid, r = k ? k * o.s + sp.r * 0.6 : 0;
          if (od < r && od > 0.01) push((c.pos.x - o.x) / od, (c.pos.z - o.z) / od, r - od);
        });
        if (c.alt < 9) builds.collide(c.pos.x, c.pos.z, sp.r * 0.7, push);
        dx = px - c.pos.x; dz = pz - c.pos.z; d = Math.hypot(dx, dz);
        const gap = sp.r * (near < 1 ? 0.7 : 1) + near;
        if (Math.abs(player.alt - c.alt) < 4 && d < gap && d > 0.01) push(-dx / d, -dz / d, gap - d);
        if (c.ally) for (const o of pack) if (o !== c) { const ox = c.pos.x - o.pos.x, oz = c.pos.z - o.pos.z, od = Math.hypot(ox, oz) || 1, g = (sp.r + o.sp.r) * 0.9; if (od < g) push(ox / od, oz / od, (g - od) * 0.5); }
        const gy = surfaceY(c.pos.x, c.pos.z);
        c.gy = Math.abs(c.gy - gy) > 3 ? gy : damp(c.gy, gy, 14, dt);
        if (sp.fly) { const want = c.docile > 0 ? 0 : c.ally ? (c.go || c.foe ? 6 : 0) : 13; c.climb = want > c.alt + 0.5; c.alt += clamp(want - c.alt, -6 * dt, 4 * dt); }
        c.pos.y = c.gy + c.alt;
        c.turn = wrapAngle(face - c.yaw);
        pose(c, dt, d);
        c.ring.visible = c.ring.visible && c.alt < 1;
        if (c.alt < 1 && (c.ally || c.docile > 0)) ringOf(c);
        if (c.speed > 6 && c.alt < 1 && d < 60 && Math.random() < dt * 5) fx.dust(c.pos.x, c.pos.z, 0.35);
      }
    },
  };
}

/** Pterodáctilos que planean en círculos sobre el valle. Si les das con un dardo, bajan a tu altura. */
export function createFlyers(scene) {
  const sp = SPECIES.ptero;
  const list = Array.from({ length: 4 }, (_, i) => {
    const m = spawnModel('ptero', sp.h, sp.skin), mixer = new THREE.AnimationMixer(m.body);
    const fly = mixer.clipAction(m.clips.fly).play(), glide = mixer.clipAction(m.clips.glide).play();
    m.body.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    scene.add(m.root);
    return { flyer: true, sp, pos: m.root.position, wait: 0, m, mixer, fly, glide, a: i * 1.7, r: 24 + i * 11, h: 15 + i * 5, w: (i % 2 ? -1 : 1) * (0.24 - i * 0.02), cx: 0, cz: 0 };
  });
  let t = 0;
  return {
    list,
    /** Sale de la bandada para convertirse en animal del valle. */
    take(f) { f.wait = 40; f.m.root.visible = false; },
    update(dt, x, z, yaw) {
      t += dt;
      for (const [i, f] of list.entries()) {
        f.cx = damp(f.cx, x + Math.sin(yaw) * 45, 0.25, dt); f.cz = damp(f.cz, z + Math.cos(yaw) * 45, 0.25, dt);
        f.a += f.w * dt; f.wait -= dt; f.m.root.visible = f.wait <= 0;
        f.pos.set(f.cx + Math.cos(f.a) * f.r, f.h + Math.sin(t * 0.4 + i) * 3, f.cz + Math.sin(f.a) * f.r);
        f.m.root.rotation.set(0, f.w > 0 ? -f.a : Math.PI - f.a, f.w > 0 ? -0.4 : 0.4, 'YXZ');
        const g = 0.5 + 0.5 * Math.sin(t * 0.5 + i * 2);
        f.fly.setEffectiveWeight(1 - g); f.glide.setEffectiveWeight(g);
        if (f.wait <= 0) f.mixer.update(dt);
      }
    },
  };
}
