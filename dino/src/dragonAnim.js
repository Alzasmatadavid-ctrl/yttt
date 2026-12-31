import * as THREE from 'three';
import { clamp, damp, lerp, wrapAngle } from './math.js';

/* Movimiento del dragón, calculado paso a paso: patas que buscan el suelo, alas que se pliegan
   y baten, cuello que mira y cola que arrastra. No hay clips: todo responde a lo que ocurre. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = new THREE.Euler();
const a1 = V(), a2 = V(), a3 = V();
/** Giro que lleva el par (dirección, normal) de reposo al deseado. */
function frame(out, d0, n0, d1, n1) {
  a1.copy(d0).normalize(); a3.crossVectors(a1, n0).normalize(); a2.crossVectors(a3, a1); m1.makeBasis(a1, a2, a3);
  a1.copy(d1).normalize(); a3.crossVectors(a1, n1).normalize(); a2.crossVectors(a3, a1); m2.makeBasis(a1, a2, a3);
  return out.setFromRotationMatrix(m2.multiply(m1.transpose()));
}
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SIDES = [['_l', 1], ['_r', -1]], TAU = Math.PI * 2;

export function createDragonAnim(d, o = {}) {
  const { bones: B, rest: R, H } = d, nn = H.necks, nt = H.tails, nw = H.wings, G = {}, P = {}; // giros y posiciones globales
  for (const n of ['hips', 'spine1', 'chest']) { G[n] = Q(); P[n] = V(); }
  const off = (a, b) => R[a].clone().sub(R[b]);
  const oSp = off('spine1', 'hips'), oCh = off('chest', 'spine1');
  /* Patas: datos de reposo. */
  const legs = [];
  const mkLeg = (key, names, parent, pole, phase) => {
    for (const [s, k] of SIDES) {
      const [a, b, c, e] = names.map((n) => R[n + s]), L1 = a.distanceTo(b), L2 = b.distanceTo(c), L3 = c.distanceTo(e);
      legs.push({ key, k, parent, bones: names.map((n) => B[n + s]), off: a.clone().sub(R[parent]), L1, L2, L3, d1: b.clone().sub(a), d2: c.clone().sub(b), d3: e.clone().sub(c), pole: V(k * 0.16, 0.05, pole), rest: e.clone(), meta: c.clone().sub(e).normalize(), phase: phase[k > 0 ? 0 : 1], y: 0, foot: e.clone(), down: true });
    }
  };
  if (H.front) mkLeg('front', ['arm', 'fore', 'hand', 'fingers'], 'chest', -1, [0.25, 0.75]);
  if (H.hindlegs !== false) mkLeg('hind', ['thigh', 'shin', 'foot', 'toes'], 'hips', 1, [0, 0.5]);
  /* Cuerpos distintos: guiverno (dos patas, camina sobre las alas), sin patas, sin alas, dos cabezas. */
  const wyvern = !H.front && H.hindlegs !== false && nw > 0, legless = !H.front && H.hindlegs === false, wingless = !nw, heads = H.twin ? [['_l', 1], ['_r', -1]] : [['', 0]], thumb = V(...(H.thumb || [0.3, 0.2, 1]));
  const paws = wyvern ? SIDES.map(([s, k]) => ({ k, L1: R['wing' + s].distanceTo(R['wfore' + s]), L2: R['wfore' + s].distanceTo(R['whand' + s]), rest: V(k * (Math.abs(R['wing' + s].x) + (H.stance || 0.95)), H.wrist || 0.24, R['wing' + s].z + 0.75), phase: k > 0 ? 0.25 : 0.75, y: 0, down: true, foot: V(), x: V(), yv: V() })) : null;
  /* Alas: cada postura fija hacia dónde apunta cada hueso y hacia dónde mira la membrana. */
  const wings = (nw ? SIDES : []).map(([s, k]) => {
    const S = R['wing' + s], E = R['wfore' + s], W = R['whand' + s], F = [];
    for (let i = 1; i <= nw; i++) { const m = R[`f${i}b${s}`]; const T = H.tips ? new THREE.Vector3(...H.tips[i - 1]) : m; if (H.tips && k < 0) T.x *= -1; F.push({ a: B[`f${i}a${s}`], b: B[`f${i}b${s}`], d: m.clone().sub(W), e: H.tips ? T.sub(m) : m.clone().sub(W) }); }
    return { s, k, S, bones: [B['wing' + s], B['wfore' + s], B['whand' + s]], d: [E.clone().sub(S), W.clone().sub(E)], F, off: S.clone().sub(R.chest), g: Array.from({ length: 3 + nw * 2 }, Q) };
  });
  const fold = o.fold || H.fold || { arm: [0.42, 0.16, -0.9], fore: [0.1, 0.02, 1], f: [[0.1, 0, -1], [0.1, -0.1, -1], [0.08, -0.21, -1], [0.05, -0.33, -1], [0.02, -0.45, -1]] };
  const A = { t: Math.random() * 20, ph: 0, flapT: Math.random(), fold: 1, air: 0, tuck: 0, flare: 0, flap: 0, wave: 0, sleep: 0, sit: 0, threat: 0, alert: 0, crouch: 0, yaw: 0, look: { x: 0, y: 0 }, jaw: 0, act: null, actT: 0, blink: 3, bankS: 0, pitchS: 0, swim: 0, step: null, spread: 0 };
  const tail = Array.from({ length: nt }, () => ({ y: 0, x: 0 })); let lastYaw = null, lastPitch = 0, yawVel = 0;
  const local = (b, parentQ, g) => b.quaternion.copy(q3.copy(parentQ).invert()).multiply(g);
  const rot = (out, x, y, z) => out.setFromEuler(e1.set(x, y, z, 'YXZ'));
  const act = (n) => (A.act === n ? A.actT : -1);

  /** s: speed, turn, fly (0-1), vy, pitch, bank, thrust, dive, flare, look (punto del mundo), posture, jaw, ground(x,z), heat, trot */
  function update(dt, s) {
    A.t += dt; const t = A.t, speed = s.speed || 0, post = s.posture || 'calm', near = (k, v, r) => (A[k] = damp(A[k], v, r, dt));
    if (A.act) { A.actT += dt / A.actL; if (A.actT >= 1) { A.act = null; } }
    const air = near('air', s.fly ? 1 : 0, s.fly ? 5 : 3.2), sleep = near('sleep', post === 'sleep' ? 1 : 0, 1.1), sit = Math.max(sleep, near('sit', post === 'sit' ? 1 : 0, 1.3)), threat = near('threat', post === 'threat' ? 1 : 0, 3), alert = near('alert', post === 'alert' ? 1 : 0, 2.5);
    const tuck = near('tuck', s.fly ? s.dive || 0 : 0, 4), flare = near('flare', s.fly ? s.flare || 0 : 0, 5), flap = near('flap', s.fly ? s.thrust ?? 0.5 : 0, 3.5), crouch = near('crouch', s.crouch || 0, 9);
    const roar = act('roar') >= 0 ? Math.sin(Math.min(1, A.actT * 1.25) * Math.PI) ** 0.6 : 0, bite = act('bite') >= 0 ? Math.sin(A.actT * Math.PI) : 0, claw = act('claw') >= 0 ? A.actT : -1, swat = act('tail') >= 0 ? Math.sin(A.actT * TAU) * (1 - A.actT) : 0, nod = act('nod') >= 0 ? Math.sin(A.actT * TAU * 1.5) * (1 - A.actT) : 0, shake = act('shake') >= 0 ? Math.sin(A.actT * TAU * 5) * Math.sin(A.actT * Math.PI) : 0;
    const spread = near('spread', s.fly ? 1 : Math.max(threat * 0.9, roar * 0.55, s.spread || 0), s.fly ? 6 : 2.6);
    const breath = Math.sin(t * (1.1 + speed * 0.12 + threat * 0.7) * (1 - sleep * 0.45)), ground = 1 - air;

    /* Paso: cada pata lleva su compás; al trote van en diagonal. */
    const trot = smooth(2.6, 4.6, speed), run = smooth(7.5, 10.5, speed), len = lerp(lerp(2.5, 4.4, trot), 7.4, run) * (o.leg || 1), duty = lerp(lerp(0.68, 0.5, trot), 0.36, run);
    A.ph = (A.ph + (dt * speed) / len) % 1; const move = clamp(speed / 0.9, 0, 1) * ground, c1 = A.ph * TAU;

    /* Ondas del cuerpo: los que no tienen patas reptan; los que no tienen alas nadan en el aire. */
    A.wave = (A.wave + dt * (0.35 + speed * (air > 0.5 ? 0.028 : 0.2))) % 1; const wv = wingless ? air : legless ? ground * move : 0, und = (i, k = 1) => Math.sin(A.wave * TAU - i * 0.52) * 0.17 * wv * k, rise = wyvern ? ground * (0.13 + 0.3 * spread) * (1 - sit) : 0;
    /* Tronco. */
    const lie = sit * (o.lie ?? (legless ? 0 : H.lie ?? 1.62)), hx = Math.sin(c1 * 2) * 0.035 * move * (1 + run), bob = Math.cos(c1 * 2) * 0.06 * move * (1 + trot * 0.6) + breath * 0.018 * (1 - move), roll = Math.sin(c1) * 0.045 * move * (1 - run * 0.7), sway = Math.sin(c1) * 0.07 * move * (1 - trot * 0.6);
    const flapB = Math.cos(A.flapT * TAU), lift = air * flap * -flapB * 0.22;
    P.hips.copy(R.hips); P.hips.y += (bob - lie - crouch * 0.62 - threat * 0.12) * ground + lift; P.hips.x += Math.sin(c1) * 0.07 * move;
    rot(G.hips, hx + sit * 0.05 - run * Math.sin(c1 + 0.6) * 0.13 * ground - roar * 0.03 + air * 0.02 - rise, sway + und(3), -roll);
    P.spine1.copy(oSp).applyQuaternion(G.hips).add(P.hips); G.spine1.copy(G.hips).multiply(rot(q1, breath * 0.006 + run * Math.sin(c1) * 0.16 * ground - air * flap * flapB * 0.035, -sway * 0.8 + clamp(s.turn || 0, -1, 1) * 0.1 + und(2, 1.2), roll * 0.7));
    P.chest.copy(oCh).applyQuaternion(G.spine1).add(P.spine1); G.chest.copy(G.spine1).multiply(rot(q1, -breath * 0.008 + run * Math.sin(c1 - 0.7) * 0.12 * ground - threat * 0.05 - roar * 0.06, -sway * 0.7 + clamp(s.turn || 0, -1, 1) * 0.12 + und(1, 1.2), roll * 0.8));
    B.hips.position.copy(P.hips); B.hips.quaternion.copy(G.hips); local(B.spine1, G.hips, G.spine1); local(B.chest, G.spine1, G.chest);

    /* Patas: apoyo, vuelo del paso y articulaciones resueltas hasta el suelo. */
    const cy = Math.cos(s.yaw || 0), sy = Math.sin(s.yaw || 0), size = d.size, slope = s.slope || 0; let n = 0;
    for (const l of legs) {
      const front = l.key === 'front', ph = (A.ph + lerp(l.phase, front ? (l.k > 0 ? 0.5 : 0) : l.phase, trot) + (run > 0.5 && !front ? 0 : 0)) % 1; let z = 0, y = 0, liftA = 0;
      if (move > 0.02) {
        const st = len * duty * 0.5 * move;
        if (ph < duty) z = st - (ph / duty) * 2 * st; else { const w = (ph - duty) / (1 - duty), e = w * w * (3 - 2 * w); z = -st + 2 * st * e; y = Math.sin(w * Math.PI) * lerp(0.42, 0.72, trot) * move; liftA = Math.sin(w * Math.PI * 0.95) * move; }
        const down = ph < duty; if (down && !l.down && speed > 0.6 && ground > 0.6) A.step?.(l, front); l.down = down;
      }
      const hit = front && l.k > 0 && claw >= 0 ? claw : -1, F = t1.copy(l.rest);
      F.z += z; F.y += y; F.x += sway * 0.4;
      if (sit > 0.01) { F.z = lerp(F.z, l.rest.z + (front ? 0.95 : 0.55), sit); F.x = lerp(F.x, l.rest.x * (front ? 0.95 : 1.22), sit); F.y = lerp(F.y, l.rest.y * 0.8, sit); }
      if (hit >= 0) { const e = Math.sin(Math.min(1, hit * 1.15) * Math.PI); F.z += e * 1.9 - (hit < 0.3 ? 0.4 : 0); F.y += e * 1.7; F.x -= Math.sin(hit * Math.PI * 1.4) * 0.9; liftA = Math.max(liftA, e); }
      if (s.ground && ground > 0.05) { // altura real del terreno bajo esta pata
        const lx = F.x * size, lz = F.z * size, gy = s.ground((s.x || 0) + lx * cy + lz * sy, (s.z || 0) - lx * sy + lz * cy) - (s.y || 0) - slope * lz; l.y = damp(l.y, clamp(gy / size, -0.9, 0.9), 14, dt);
      } else l.y = damp(l.y, 0, 6, dt);
      F.y += l.y * (1 - liftA * 0.4); if (l.y > 0.5) n++;
      /* En el aire: las delanteras se recogen bajo el pecho y las traseras se estiran hacia atrás. */
      if (air > 0.01) {
        const land = flare, ls = clamp((l.L1 + l.L2 + l.L3) / 3.4, 0.3, 1.4), tx = l.rest.x * (front ? 0.82 : 0.8), ty = front ? lerp(R.arm_l.y - 1.02 * ls, 0.5, land) : lerp(R.thigh_l.y - 0.42 * ls, 0.15, land), tz = front ? lerp(R.arm_l.z - 0.62 * ls, l.rest.z + 0.5, land) : lerp(R.thigh_l.z - 2.75 * ls, l.rest.z + 0.9, land);
        F.lerp(t2.set(tx, ty + lift + Math.sin(t * 2.3 + l.k) * 0.03, tz), smooth(0, 1, air)); liftA = lerp(liftA, front ? 2.15 * (1 - land) : 2.4 * (1 - land), air);
      }
      const S = t2.copy(l.off).applyQuaternion(G[l.parent]).add(P[l.parent]), meta = t3.copy(l.meta).applyAxisAngle(X, liftA * (front ? 0.95 : 0.85) + sit * (front ? 1.15 : 1.0) * (1 - air)), W = t4.copy(F).addScaledVector(meta, l.L3);
      const dir = W.sub(S); let D = dir.length(); dir.divideScalar(D); const maxD = (l.L1 + l.L2) * 0.995; D = clamp(D, Math.abs(l.L1 - l.L2) + 0.05, maxD);
      const ca = clamp((l.L1 * l.L1 + D * D - l.L2 * l.L2) / (2 * l.L1 * D), -1, 1), pole = a2.copy(l.pole).addScaledVector(dir, -l.pole.dot(dir)).normalize(), px = pole.x, py = pole.y, pz = pole.z, sa = Math.sqrt(1 - ca * ca);
      const ex = dir.x * ca + px * sa, ey = dir.y * ca + py * sa, ez = dir.z * ca + pz * sa, up = V.p1 ||= V(), lo = V.p2 ||= V(), pl = V.p3 ||= V(), g1 = V.g1 ||= Q(), g2 = V.g2 ||= Q(), g3 = V.g3 ||= Q(), g4 = V.g4 ||= Q();
      pl.set(px, py, pz); up.set(ex, ey, ez); lo.copy(dir).multiplyScalar(D).addScaledVector(up, -l.L1);
      frame(g1, l.d1, l.pole, up, pl); frame(g2, l.d2, l.pole, lo, pl); frame(g3, l.d3, Z, meta.negate(), Z); rot(g4, liftA * (front ? 0.85 : 0.72), 0, 0);
      local(l.bones[0], G[l.parent], g1); local(l.bones[1], g1, g2); local(l.bones[2], g2, g3); local(l.bones[3], g3, g4);
    }

    /* Guiverno: la muñeca del ala pisa como una mano. */
    if (paws) for (const p of paws) {
      const ph = (A.ph + lerp(p.phase, p.k > 0 ? 0.5 : 0, trot)) % 1; let z = 0, y = 0; if (move > 0.02) { const st = len * duty * 0.46 * move; if (ph < duty) z = st - (ph / duty) * 2 * st; else { const w = (ph - duty) / (1 - duty), e = w * w * (3 - 2 * w); z = -st + 2 * st * e; y = Math.sin(w * Math.PI) * lerp(0.4, 0.7, trot) * move; } const down = ph < duty; if (down && !p.down && speed > 0.6 && ground > 0.6) A.step?.(p, true); p.down = down; }
      const F = p.foot.copy(p.rest); F.z += z + sit * 1.1; F.y += y; F.x += sway * 0.4 + p.k * sit * 0.3; if (p.k > 0 && claw >= 0) { const e = Math.sin(Math.min(1, claw * 1.15) * Math.PI); F.z += e * 2.1; F.y += e * 1.9; F.x -= Math.sin(claw * Math.PI * 1.4) * 1.1; }
      if (s.ground && ground > 0.05) { const lx = F.x * size, lz = F.z * size, gy = s.ground((s.x || 0) + lx * cy + lz * sy, (s.z || 0) - lx * sy + lz * cy) - (s.y || 0) - slope * lz; p.y = damp(p.y, clamp(gy / size, -0.9, 0.9), 14, dt); } else p.y = damp(p.y, 0, 6, dt); F.y += p.y;
    }

    /* Cuello y cabeza: postura base + mirada repartida por las vértebras. */
    let lx = 0, ly = 0;
    if (s.look) { const w = t1.copy(s.look); d.body.worldToLocal(w); w.sub(t2.copy(R.head).add(t3.set(0, P.chest.y - R.chest.y, 0))); ly = clamp(Math.atan2(w.x, w.z), -1.75, 1.75); lx = clamp(-Math.atan2(w.y, Math.hypot(w.x, w.z)), -0.9, 0.95); if (Math.abs(Math.atan2(w.x, w.z)) > 2.5) { ly = 0; lx = 0; } }
    A.look.y = damp(A.look.y, ly * (1 - sleep), 3.4, dt); A.look.x = damp(A.look.x, lx * (1 - sleep), 3.4, dt);
    const idle = Math.sin(t * 0.37) * 0.05 + Math.sin(t * 0.83) * 0.03, raise = ground * (0.3 + 0.2 * alert - 0.42 * threat + 0.12 * Math.min(1, speed / 6) * -1) * (1 - sleep) + roar * 0.32 * ground + air * (0.02 + 0.12 * flare - 0.02 * tuck), low = sleep * 0.3, curl = sleep * 0.52 * (o.side || 1);
    const bow = raise * (1 - 0.95 * clamp(A.look.x * 1.25, 0, 1) * ground); // si mira hacia abajo, arquea el cuello y baja la cabeza
    function swayN(i) { return Math.cos(c1 * 2 + i * 0.5) * 0.02 * move * (1 + run); }
    let jaw = 0; for (const [hs, hk] of heads) { let hp = 0, wy = 0; const tw = hk * 1.9; // giro acumulado, para compensarlo en la cabeza
    for (let i = 1; i <= nn; i++) {
      const f = (i - 0.5) / nn, up = -bow * lerp(1.4, -0.75, smooth(0.22, 0.92, f)) * (4 / nn), pit = up + low * (f < 0.4 ? 1.5 : 0.35) * (4 / nn) + (A.look.x * 0.42) / nn - bite * 0.1 * (f < 0.5 ? -2.6 : 1.4) + Math.sin(t * 1.3 - i * 0.6 + tw) * (hk ? 0.03 : 0.012) + swayN(i) + air * flap * flapB * 0.03 * (f - 0.5), yaw = (A.look.y * 0.62) / nn + (curl * 4) / nn + (idle * (1 - sleep) * 2.4) / nn - (s.turn || 0) * 0.07 * -1 + shake * 0.09 + (hk ? Math.sin(t * 0.61 + tw + i * 0.4) * 0.035 - hk * A.look.y * 0.03 : 0) + und(-i, 1 - 0.7 * f);
      hp += pit; wy += und(-i, 1 - 0.7 * f); rot(q1, pit, yaw, shake * 0.12); B['neck' + i + hs].quaternion.copy(q1);
    }
    rot(q1, -hp * 0.86 + A.look.x * 0.55 + sleep * 0.05 + 0.1 * ground * (1 - sleep) - roar * 0.42 + nod * 0.3 + threat * 0.12 + air * 0.06, A.look.y * 0.34 + curl * 0.6 + shake * 0.2 - wy * 0.85 + (hk ? Math.sin(t * 0.47 + tw) * 0.12 : 0), Math.sin(t * 0.5) * 0.02 + A.look.y * 0.1 + shake * 0.35); B['head' + hs].quaternion.copy(q1);
    jaw = damp(hk < 0 ? A.jaw2 || 0 : A.jaw, Math.max(s.jaw || 0, roar * 0.62, bite * 0.55, threat * (0.16 + 0.05 * Math.sin(t * 9)), 0.015 + 0.02 * Math.max(0, breath)), 16, dt); if (hk < 0) A.jaw2 = jaw; else A.jaw = jaw; rot(q1, jaw, 0, 0); B['jaw' + hs].quaternion.copy(q1); }
    if ((A.blink -= dt) < 0) A.blink = 2 + Math.random() * 5; const bl = clamp(1 - Math.abs(A.blink - 0.09) / 0.09, 0, 1); d.u.uBlink.value = Math.max(sleep, bl, threat * 0.22); d.u.uHeat.value = damp(d.u.uHeat.value, s.heat || 0, 6, dt); d.u.uT.value = t;

    /* Cola: cada tramo sigue con retraso al anterior. */
    const yawN = s.yaw || 0; if (lastYaw === null) lastYaw = yawN; yawVel = damp(yawVel, clamp(wrapAngle(yawN - lastYaw) / Math.max(dt, 0.004), -3, 3), 6, dt); lastYaw = yawN; const pv = clamp(((s.pitch || 0) - lastPitch) / Math.max(dt, 0.004), -2, 2); lastPitch = s.pitch || 0;
    let py = -yawVel * 0.2, px = pv * 0.12; const wag = (0.055 + 0.05 * alert + 0.13 * threat) * (1 - sleep) * (1 + move * 0.7);
    for (let i = 0; i < nt; i++) {
      const T = tail[i], f = i / (nt - 1); T.y = damp(T.y, py, 9 - 4 * f, dt); T.x = damp(T.x, px, 9 - 4 * f, dt); py = T.y; px = T.x;
      const w = Math.sin(t * (1.05 + threat * 2.4) - i * 0.62) * wag * (0.35 + f) + Math.sin(c1 - i * 0.7) * 0.05 * move + swat * (0.42 - f * 0.12) + sleep * 0.42 * (o.side || 1) * -1 + und(4 + i, 1.35), dn = ground * (1 - f) * -0.02 + (i === 0 ? 0.04 : 0) * ground + sit * (i < 2 ? 0.1 : -0.05) + lie * (i < 3 ? 0.16 : -0.12) * 0.55 * ground - threat * 0.06 * (1 - f) + air * (Math.sin(t * 1.7 - i * 0.55) * 0.028 * (1 + flap) + (i < 2 ? -0.02 : 0)) + air * flap * Math.cos(A.flapT * TAU - i * 0.5) * 0.02;
      rot(q1, dn + T.x, T.y + w, T.y * 0.4 + (s.bank || 0) * -0.06); B['tail' + (i + 1)].quaternion.copy(q1);
    }

    /* Alas. */
    const f0 = 1 - spread, rate = o.beat || 0.62; A.fold = f0;
    if (s.fly) A.flapT = (A.flapT + dt * rate * (0.55 + 0.75 * flap + 0.35 * flare)) % 1; else A.flapT = damp(A.flapT, A.flapT > 0.5 ? 1 : 0, 3, dt);
    const ft = A.flapT, down = ft < 0.56 ? ft / 1.12 : 0.5 + (ft - 0.56) / 0.88, ca = down * TAU, amp = (flap * 0.86 + flare * 0.55) * (1 - tuck), S0 = Math.cos(ca), S1 = Math.cos(ca - 0.75), S2 = Math.cos(ca - 1.35), upS = Math.max(0, -Math.sin(ca)), bank = A.bankS = damp(A.bankS, s.bank || 0, 4, dt);
    for (const w of wings) {
      const k = w.k, inner = clamp(bank * k, -1, 1), gl = 0.1 + Math.sin(t * 0.9 + k) * 0.015, thr = threat * ground, g = w.g, sweep = tuck * 0.95 + upS * amp * 0.34 + Math.max(0, -inner) * 0.16 + thr * 0.12, a0 = gl + S0 * amp * 0.72 - tuck * 0.06 + thr * 0.42 + flare * 0.16 + inner * 0.05, a1b = S1 * amp * 0.42 - tuck * 0.12 + thr * 0.2 - 0.06, a2b = S2 * amp * 0.36 - thr * 0.35 - 0.05, tw = -Math.sin(ca) * amp * 0.3 - flare * 0.42 + tuck * 0.06;
      // postura abierta: giro sobre el hombro + codo + muñeca, en ese orden
      const open = (out, up, sw, twist) => rot(out, 0, sw * k, up * k).multiply(q1.setFromAxisAngle(X, twist));
      const flex = upS * amp * 0.5 + tuck * 0.62 + thr * 0.1;
      open(q2, a0, sweep, tw); g[0].copy(G.chest).multiply(q2); // húmero
      rot(q2, 0, -flex * 0.9 * k, a1b * k); g[1].copy(g[0]).multiply(q2); rot(q2, 0, flex * 1.25 * k + tuck * 0.35 * k, a2b * k); g[2].copy(g[1]).multiply(q2);
      for (let i = 0; i < nw; i++) { const c = (nw - 1 - i) / (nw - 1); rot(q2, 0, (flex * 0.55 + tuck * 0.55) * c * k, a2b * 0.35 * k); g[3 + i].copy(g[2]).multiply(q2); rot(q2, 0, tuck * 0.12 * c * k, (a2b * 0.55 - Math.sin(ca) * amp * 0.22) * k); g[3 + nw + i].copy(g[3 + i]).multiply(q2); }
      if (f0 > 0.002) { // plegada: el brazo sube hacia atrás, el antebrazo vuelve delante y los dedos cuelgan junto al cuerpo
        const e = f0 * f0 * (3 - 2 * f0), br = breath * 0.012, F = (v, dy = 0) => t1.set(v[0] * k, v[1] + dy, v[2]), nr = t2.set(0.92 * k, 0.36, 0.08);
        if (paws) { // la muñeca en el suelo, el codo arriba y atrás, los dedos recogidos contra el antebrazo
          const p = paws[k > 0 ? 0 : 1], S = t2.copy(w.off).applyQuaternion(G.chest).add(P.chest), dir = t3.copy(p.foot).sub(S); let D = dir.length(); dir.divideScalar(D); D = clamp(D, Math.abs(p.L1 - p.L2) + 0.05, (p.L1 + p.L2) * 0.992); const ca2 = clamp((p.L1 * p.L1 + D * D - p.L2 * p.L2) / (2 * p.L1 * D), -1, 1), sa2 = Math.sqrt(1 - ca2 * ca2), pl = t4.set(0.62 * k, 0.55, -0.72).normalize(); pl.addScaledVector(dir, -pl.dot(dir)).normalize();
          const up = p.x.copy(dir).multiplyScalar(ca2).addScaledVector(pl, sa2), lo = p.yv.copy(dir).multiplyScalar(D).addScaledVector(up, -p.L1).normalize(), out3 = t2.set(0.95 * k, 0.24, 0.1); const go = (out, d0, n0, d1, n1) => { frame(q2, d0, n0, d1, n1); out.slerp(q2, e); };
          go(g[0], w.d[0], UP, up, t1.set(0.7 * k, 0.6, 0.38)); go(g[1], w.d[1], UP, lo, out3); go(g[2], t1.copy(thumb).multiply(t4.set(k, 1, 1)), UP, t3.set(0.1 * k, -0.6, 0.8), out3);
          for (let i = 0; i < nw; i++) { const c = i / Math.max(1, nw - 1), v = t3.copy(lo).multiplyScalar(-0.86 + 0.42 * c); v.z -= 0.5 + 0.35 * c; v.y -= 0.16 * c; v.x += 0.1 * k; go(g[3 + i], w.F[i].d, UP, v.normalize(), out3); v.y -= 0.2 + 0.1 * c; v.z -= 0.12; v.x -= 0.1 * k; go(g[3 + nw + i], w.F[i].e, UP, v.normalize(), out3); }
        } else {
        const go = (out, d0, n1, v, dy) => { frame(q2, d0, UP, F(v, dy), n1); q2.premultiply(G.chest); out.slerp(q2, e); };
        go(g[0], w.d[0], t2.set(0.75 * k, 0.66, 0.3), fold.arm, br); go(g[1], w.d[1], nr.set(0.9 * k, 0.42, 0.05), fold.fore, br);
        go(g[2], w.F[1].d, nr.set(0.95 * k, 0.3, 0.1), fold.f[1], 0); for (let i = 0; i < nw; i++) { const v = fold.f[i]; go(g[3 + i], w.F[i].d, nr.set(0.96 * k, 0.26, 0.06), v, br); go(g[3 + nw + i], w.F[i].e, nr.set(0.98 * k, 0.16, 0.02), [v[0] - 0.11, v[1] - 0.05, v[2]], 0); }
        }
      }
      local(w.bones[0], G.chest, g[0]); local(w.bones[1], g[0], g[1]); local(w.bones[2], g[1], g[2]);
      for (let i = 0; i < nw; i++) { local(w.F[i].a, g[2], g[3 + i]); local(w.F[i].b, g[3 + i], g[3 + nw + i]); }
    }
    A.beat = ft; A.down = ft < 0.5; d.u.uFold.value = f0;
  }
  return Object.assign(A, { update, G, P, legs, play(n, secs = 1) { A.act = n; A.actT = 0; A.actL = secs; }, playing: () => A.act });
}
