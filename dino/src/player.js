import * as THREE from 'three';
import { spawnModel, subClip } from './models.js';
import { blob } from './fx.js';
import { KINDS } from './world.js';
import { WATER, clamp, damp, surfaceY, wrapAngle } from './util.js';
import { mats } from './materials.js';
import { boxUV, paint } from './shapes.js';

const WALK = 5.5, SPRINT = 12; // m/s: 20 y 43 km/h
const STRIDE = { walk: 5.2, run: 10.5 }; // velocidad a la que cada animación no patina
const LOWER = /^(root|Body|Hips|Back|Tail)/;

export function createPlayer(scene, { world, builds, fx, onStep }) {
  const m = spawnModel('trex', 5.4, { tint: [2.9, 2.5, 1.6], stripe: 0.75 });
  m.root.add(blob(1.5, 3.9));
  scene.add(m.root);

  /* ---------- Jinete sentado en el lomo ---------- */
  m.root.updateMatrixWorld(true);
  const rider = spawnModel('human', 1.9);
  rider.body.rotation.y -= Math.PI / 2;
  const seat = new THREE.Group();
  const arch = (a, b, l, tint) => {
    const g = paint(boxUV(new THREE.CylinderGeometry(a, b, l, 14, 3, false, 0, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.55, 1), 0.7), () => 1, tint);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, leather); m.castShadow = m.receiveShadow = true; return m;
  };
  const leather = mats.leather;
  const saddle = arch(0.42, 0.5, 0.95, [0.5, 0.22, 0.09]), cloth = arch(0.72, 0.8, 0.75, [0.42, 0.06, 0.035]);
  cloth.position.y = -0.24; saddle.position.y = -0.02;
  rider.root.position.y = -0.86;
  seat.add(saddle, cloth, rider.root);
  seat.updateMatrixWorld(true);
  const q = new THREE.Quaternion(), pq = new THREE.Quaternion();
  const bend = (name, x, y, z, angle) => {
    const b = rider.bones[name];
    b.parent.getWorldQuaternion(pq);
    q.setFromAxisAngle(new THREE.Vector3(x, y, z).normalize(), angle);
    b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
    b.updateWorldMatrix(true, true);
  };
  for (const [side, k] of [['Left', 1], ['Right', -1]]) {
    bend(side + 'UpLeg', 1, 0, 0, -1.15); bend(side + 'UpLeg', 0, 1, 0, 0.65 * k);
    bend(side + 'Leg', 1, 0, 0, 1.25);
    bend(side + 'Arm', 0, 0, 1, -1.15 * k); bend(side + 'Arm', 1, 0, 0, -0.75);
    bend(side + 'ForeArm', 1, 0, 0, -0.55);
  }
  // Punto del lomo: justo encima del torso, medido sobre la propia malla.
  const torso = m.bones.Torso;
  const tp = torso.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 20, tp.z - 0.2), new THREE.Vector3(0, -1, 0));
  const hitY = ray.intersectObject(m.body, true)[0]?.point.y ?? tp.y + 1;
  seat.position.set(0, hitY - 0.22, tp.z - 0.2);
  scene.add(seat);
  seat.updateMatrixWorld(true);
  torso.attach(seat);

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
    pos: new THREE.Vector3(0, surfaceY(0, 0), 0), yaw: 0, speed: 0, dead: false,
    hp: 100, stamina: 100, food: 100, attacking: 0, slowed: 0, root: m.root, turn: 0,
  };
  let wBite = 0, struck = false, phase = 0, flash = 0, roll = 0, lean = 0;
  const feet = [{ b: m.bones.BackFootL, y: 0, down: false }, { b: m.bones.BackFootR, y: 0, down: false }];
  const v = new THREE.Vector3();

  p.hurt = (d) => { p.hp = Math.max(0, p.hp - d); flash = 1; };
  p.goto = (x, z) => { p.pos.set(x, surfaceY(x, z), z); p.speed = 0; };
  p.die = () => { p.dead = true; p.speed = 0; for (const n in lower) { lower[n].stop(); upper[n].stop(); } bite.stop(); die.reset().play(); };
  p.revive = () => { p.dead = false; die.stop(); for (const n in lower) { lower[n].play(); upper[n].play(); } };
  /** Punto donde cierran las mandíbulas. */
  p.mouth = (out) => out.set(p.pos.x + Math.sin(p.yaw) * 5, p.pos.y + 2.4, p.pos.z + Math.cos(p.yaw) * 5);

  p.update = (dt, input, camYaw, maxStamina, onBite) => {
    const mag = p.dead ? 0 : Math.min(1, Math.hypot(input.x, input.y));
    const sprint = input.sprint && mag > 0.3 && p.stamina > 1 && !p.tired;
    if (p.stamina <= 1) p.tired = true;
    if (p.stamina > 20) p.tired = false;
    p.stamina = clamp(p.stamina + (sprint ? -9 : p.attacking > 0 ? 0 : 13) * dt, 0, maxStamina);

    /* Giro y arranque con inercia: pesa varias toneladas. */
    let turn = 0;
    if (mag > 0.02) {
      const want = camYaw - Math.atan2(input.x, input.y);
      const diff = wrapAngle(want - p.yaw);
      const rate = 2.6 - 1.1 * clamp(p.speed / SPRINT, 0, 1);
      turn = clamp(diff * 3.2, -rate, rate);
      p.yaw = wrapAngle(p.yaw + turn * dt);
    }
    p.turn = damp(p.turn, turn, 6, dt);
    let target = mag * (sprint ? SPRINT : WALK);
    p.slowed = Math.max(0, p.slowed - dt);
    if (p.slowed > 0) target *= 0.35;
    p.wet = surfaceY(p.pos.x, p.pos.z) < WATER - 0.4;
    if (p.wet) target *= 0.62;
    if (p.attacking > 0) target *= sprint ? 0.9 : 0.75;
    const acc = target > p.speed ? 6.5 : p.slowed > 0 ? 26 : 11;
    p.speed += clamp(target - p.speed, -acc * dt, acc * dt);

    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x += Math.sin(p.yaw) * p.speed * dt;
    p.pos.z += Math.cos(p.yaw) * p.speed * dt;

    /* Choques: rocas y árboles frenan en seco; los troncos se pisan, pero cuestan. */
    for (const ahead of [0, 2.6]) {
      const x = p.pos.x + Math.sin(p.yaw) * ahead, z = p.pos.z + Math.cos(p.yaw) * ahead;
      world.near(x, z, 6, (o, d) => {
        const k = KINDS[o.kind];
        if (k.slow && d < k.slow * o.s) {
          if (p.slowed <= 0 && p.speed > 3) fx.burst(o.x, o.y + 0.6, o.z, k.chip, 6);
          p.slowed = 0.25;
        }
        if (!k.solid) return;
        const r = k.solid * o.s + 1.25;
        if (d < r) {
          const push = r - d, nx = d > 0.01 ? (x - o.x) / d : 1, nz = d > 0.01 ? (z - o.z) / d : 0;
          p.pos.x += nx * push; p.pos.z += nz * push;
          if (p.speed > 7) { onStep(1.6); fx.dust(o.x, o.z, 1); }
          const frontal = Math.max(0, -(nx * Math.sin(p.yaw) + nz * Math.cos(p.yaw)));
          p.speed = Math.min(p.speed, 12 - 10 * frontal);
        }
      });
    }
    builds.collide(p.pos.x, p.pos.z, 1.5, (nx, nz, push) => {
      p.pos.x += nx * push; p.pos.z += nz * push;
      const frontal = Math.max(0, -(nx * Math.sin(p.yaw) + nz * Math.cos(p.yaw)));
      p.speed = Math.min(p.speed, 12 - 10 * frontal);
    });
    p.pos.y = damp(p.pos.y, surfaceY(p.pos.x, p.pos.z), 14, dt);
    p.moved = Math.hypot(p.pos.x - ox, p.pos.z - oz);

    /* Ataque: mantener pulsado encadena mordiscos. */
    if (p.attacking > 0) {
      p.attacking -= dt;
      if (!struck && p.attacking < 0.42) { struck = true; onBite(); }
    } else if (input.attack && !p.dead && p.stamina > 5) {
      p.attacking = 0.8; struck = false; p.stamina -= 4;
      bite.reset().play(); bite.timeScale = 1.45;
    }
    wBite = damp(wBite, p.attacking > 0.12 ? 1 : 0, 16, dt);

    if (!p.dead) {
      const run = clamp((p.speed - 6) / 3.5, 0, 1), move = clamp(p.speed / 1.6, 0, 1);
      const w = { idle: 1 - move, walk: move * (1 - run), run: move * run };
      // Las dos marchas comparten fase para que la zancada no se rompa al acelerar.
      const cycle = m.clips.walk.duration * (1 - run) + m.clips.run.duration * run;
      phase = (phase + (dt * p.speed) / (STRIDE.walk * (1 - run) + STRIDE.run * run) / cycle) % 1;
      for (const n of ['idle', 'walk', 'run']) {
        lower[n].setEffectiveWeight(w[n]);
        upper[n].setEffectiveWeight(w[n] * (1 - wBite));
        if (n !== 'idle') { lower[n].time = upper[n].time = phase * m.clips[n].duration; lower[n].timeScale = upper[n].timeScale = 0; }
      }
      bite.setEffectiveWeight(wBite);
    }
    mixer.update(dt);

    m.root.position.copy(p.pos);
    const slope = clamp(Math.atan2(surfaceY(p.pos.x + Math.sin(p.yaw) * 2, p.pos.z + Math.cos(p.yaw) * 2) - surfaceY(p.pos.x - Math.sin(p.yaw) * 2, p.pos.z - Math.cos(p.yaw) * 2), 4), -0.35, 0.35);
    roll = damp(roll, -p.turn * p.speed * 0.012, 5, dt);
    lean = damp(lean, slope, 9, dt);
    m.root.rotation.set(-lean, p.yaw, roll, 'YXZ');
    m.root.updateMatrixWorld(true);

    /* Pisadas: cuando el pie deja de bajar y toca suelo. */
    if (p.speed > 1.2) for (const f of feet) {
      f.b.getWorldPosition(v);
      const h = v.y - p.pos.y, falling = h < f.y - 0.004;
      if (f.down && !falling && h < 0.95) {
        const power = clamp(p.speed / SPRINT, 0.25, 1);
        fx.dust(v.x, v.z, power); onStep(power);
      }
      f.down = falling; f.y = h;
    }
    flash = Math.max(0, flash - dt * 4);
    m.material.emissive.setRGB(flash * 0.7, 0, 0);
  };
  return p;
}
