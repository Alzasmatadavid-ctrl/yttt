import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from './math.js';

/* Movimiento de las personas, calculado al vuelo: los pies buscan el suelo, los brazos alcanzan un punto
   y el tronco reparte el giro. Con las mismas piezas se anda, se nada, se pelea y se monta. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), Y = V(0, 1), TAU = Math.PI * 2;
const a1 = V(), a2 = V(), a3 = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), e1 = new THREE.Euler(), qi = Q(), q1 = Q(), q2 = Q(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), up = V(), lo = V(), dir = V(), pol = V(), gU = Q(), gL = Q(), gH = Q();
function frame(out, d0, n0, d1, n1) {
  a1.copy(d0).normalize(); a3.crossVectors(a1, n0).normalize(); a2.crossVectors(a3, a1); m1.makeBasis(a1, a2, a3);
  a1.copy(d1).normalize(); a3.crossVectors(a1, n1).normalize(); a2.crossVectors(a3, a1); m2.makeBasis(a1, a2, a3);
  return out.setFromRotationMatrix(m2.multiply(m1.transpose()));
}
const rot = (out, x, y, z) => out.setFromEuler(e1.set(x, y, z, 'YXZ')), ease = (t) => t * t * (3 - 2 * t);

/* Golpes y gestos: [momento, mano dcha (x fuera, y arriba, z delante, en brazos), hoja, giro del tronco, inclinación]. */
const K = {
  slash: [[0, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0], [0.28, [0.62, 0.38, -0.25], [0.5, 0.7, -0.6], -0.75, -0.06], [0.5, [-0.25, -0.1, 0.86], [-0.55, 0.1, 0.8], 0.35, 0.16], [0.68, [-0.72, -0.5, 0.42], [-0.9, -0.35, 0.1], 0.72, 0.2], [1, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0]],
  back: [[0, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0], [0.26, [-0.72, 0.12, 0.25], [-0.8, 0.5, -0.3], 0.7, 0], [0.5, [0.1, -0.05, 0.92], [0.5, 0.15, 0.85], -0.2, 0.14], [0.7, [0.85, -0.3, 0.3], [0.95, -0.1, -0.1], -0.66, 0.1], [1, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0]],
  heavy: [[0, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0], [0.42, [0.12, 0.92, -0.1], [0, 0.35, -0.95], -0.3, -0.2], [0.6, [0, 0.02, 0.95], [0, 0.1, 1], 0.12, 0.32], [0.74, [-0.05, -0.62, 0.6], [0, -0.75, 0.66], 0.2, 0.52], [1, [0.3, -0.35, 0.45], [0.2, 0.9, 0.4], 0, 0]],
  thrust: [[0, [0.28, -0.42, 0.28], [0, 0.25, 0.97], -0.3, 0], [0.3, [0.42, -0.2, -0.32], [0, 0.04, 1], -0.85, -0.04], [0.52, [0.02, -0.06, 0.96], [0, 0.02, 1], 0.4, 0.2], [1, [0.28, -0.42, 0.28], [0, 0.25, 0.97], -0.3, 0]],
  chop: [[0, [0.3, -0.45, 0.4], [0.2, 0.8, 0.5], 0, 0], [0.38, [0.45, 0.62, -0.1], [0.3, 0.75, -0.6], -0.55, -0.08], [0.58, [-0.1, -0.12, 0.88], [-0.4, 0.05, 0.9], 0.38, 0.26], [0.7, [-0.18, -0.28, 0.8], [-0.5, -0.05, 0.85], 0.45, 0.3], [1, [0.3, -0.45, 0.4], [0.2, 0.8, 0.5], 0, 0]],
  gather: [[0, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0], [0.4, [0.1, -0.86, 0.72], [0, -0.3, 1], 0.12, 0.95], [0.7, [0.05, -0.8, 0.78], [0, -0.3, 1], 0.05, 1], [1, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0]],
  throw: [[0, [0.3, -0.3, 0.3], [0, 1, 0], 0, 0], [0.4, [0.5, 0.45, -0.5], [0, 0.4, -0.9], -0.8, -0.1], [0.6, [0, 0.3, 0.95], [0, 0.4, 0.9], 0.5, 0.2], [1, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0]],
  eat: [[0, [0.25, -0.8, 0.2], [0, 1, 0], 0, 0], [0.25, [-0.36, 0.3, 0.36], [0, 1, 0], 0, 0], [0.8, [-0.36, 0.32, 0.34], [0, 1, 0], 0, -0.06], [1, [0.25, -0.8, 0.2], [0, 1, 0], 0, 0]],
  whistle: [[0, [0.25, -0.8, 0.2], [0, 1, 0], 0, 0], [0.22, [-0.33, 0.36, 0.42], [0, 1, 0.2], 0, 0], [0.82, [-0.33, 0.36, 0.42], [0, 1, 0.2], 0, -0.06], [1, [0.25, -0.8, 0.2], [0, 1, 0], 0, 0]],
  offer: [[0, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0], [0.35, [0.05, -0.12, 0.92], [0, 0.2, 1], 0.1, 0.12], [0.8, [0.05, -0.1, 0.94], [0, 0.2, 1], 0.1, 0.14], [1, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0]],
  point: [[0, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0], [0.25, [0.1, 0.08, 0.98], [0, 0, 1], 0.15, 0], [0.75, [0.1, 0.08, 0.98], [0, 0, 1], 0.15, 0], [1, [0.25, -0.8, 0.2], [0, 0, 1], 0, 0]],
  hit: [[0, [0.25, -0.75, 0.2], [0, 1, 0], 0, 0], [0.25, [0.5, -0.35, 0.35], [0, 1, 0], -0.35, -0.28], [1, [0.25, -0.75, 0.2], [0, 1, 0], 0, 0]],
};
/* Gestos sociales. s: segundos desde que empieza; u: avance de 0 a 1. Escriben en Z la mano que manda (r), la otra (l),
   la cabeza (hx asiente, hy niega, hz ladea), el tronco y cuánto pesa cada brazo (a, b). Las manos, en brazos desde el hombro. */
const Z = { r: V(), rd: V(), l: V(), ld: V(), hx: 0, hy: 0, hz: 0, tw: 0, bend: 0, up: 0, sx: 0, a: 0, b: 0, open: 1 }, S = Math.sin, both = () => { Z.l.copy(Z.r); Z.ld.copy(Z.rd); Z.a = Z.b = 1; };
const GEST = {
  wave: (s) => { Z.r.set(0.26 + 0.17 * S(s * 9.5), 0.56, 0.3); Z.rd.set(-1, 0.05 + 0.3 * S(s * 9.5), 0.05); Z.a = 1; Z.hz = 0.08; Z.hx = -0.05; },
  nod: (s) => { Z.hx = 0.1 + 0.2 * S(s * 8.5); }, shake: (s) => { Z.hy = 0.36 * S(s * 8); Z.hx = 0.06; },
  laugh: (s) => { const j = Math.abs(S(s * 11)); Z.r.set(-0.34, -0.42, 0.36); Z.rd.set(0, 1, 0.2); Z.a = 1; Z.hx = -0.2 + 0.07 * j; Z.hz = 0.05 * S(s * 5); Z.bend = -0.05 + 0.06 * j; Z.up = 0.012 * j; },
  bow: (s, u) => { const k = S(Math.min(1, u * 1.15) * Math.PI) ** 0.6; Z.r.set(-0.3, -0.18, 0.32); Z.rd.set(-0.2, 1, 0); Z.a = 1; Z.bend = 0.46 * k; Z.hx = 0.36 * k; },
  shrug: (s, u) => { const k = S(u * Math.PI) ** 0.5; Z.r.set(0.34, -0.5 + 0.16 * k, 0.42); Z.rd.set(0.75, 0.2, -0.7); both(); Z.hz = 0.17 * k; Z.hx = -0.03; Z.up = 0.008 * k; },
  clap: (s) => { const j = Math.max(0, S(s * 13)); Z.r.set(-0.3 + 0.2 * j, -0.2, 0.58); Z.rd.set(0, 1, -0.35); both(); Z.hx = -0.04; Z.up = 0.006 * j; },
  cheer: (s) => { const j = Math.abs(S(s * 6.5)); Z.r.set(0.16, 0.66 + 0.18 * j, 0.14); Z.rd.set(-0.1, 0.2, 1); both(); Z.l.x += 0.08; Z.hx = -0.22; Z.up = 0.05 * j; Z.bend = -0.06; },
  cower: (s) => { Z.r.set(-0.12 + 0.012 * S(s * 31), 0.18, 0.46); Z.rd.set(-1, 0.25, 0.1); both(); Z.l.y -= 0.09; Z.bend = 0.36; Z.hx = 0.34; Z.hy = 0.12 * S(s * 2.2); Z.up = -0.05; },
  think: (s) => { Z.r.set(-0.3, 0.13, 0.36); Z.rd.set(-0.3, 1, 0.1); Z.l.set(-0.4, -0.42, 0.34); Z.ld.set(0, 0.6, 0.8); Z.a = Z.b = 1; Z.hz = 0.1; Z.hx = 0.1; Z.hy = 0.16 * S(s * 1.1); Z.open = 0.5; },
  sad: (s) => { Z.hx = 0.42; Z.hy = 0.05 * S(s * 1.7); Z.bend = 0.16; Z.up = -0.012; },
  talk: (s) => { const p = S(s * 3.1), q = S(s * 2.3 + 1.2); Z.r.set(0.02 + 0.1 * p, -0.36 + 0.13 * q, 0.56 + 0.06 * p); Z.rd.set(0.75, 0.55 + 0.3 * q, -0.2); Z.l.set(0.04 + 0.08 * q, -0.46 + 0.09 * p, 0.5); Z.ld.set(0.75, 0.6, -0.2); Z.a = 1; Z.b = 0.45 + 0.4 * S(s * 0.9); Z.hx = 0.05 * S(s * 4.3); Z.hy = 0.07 * q; Z.hz = 0.04 * p; Z.open = 0.8; },
  take: (s, u) => { const k = smooth(0.35, 0.75, u); Z.r.set(lerp(-0.12, -0.24, k), lerp(-0.26, -0.3, k), lerp(0.84, 0.42, k)); Z.rd.set(0.8, 0.4, -0.2); both(); Z.hx = 0.2 * k; Z.bend = 0.1 * (1 - k); },
  salute: () => { Z.r.set(0.02, 0.36, 0.3); Z.rd.set(-0.4, 0.3, 0.9); Z.a = 1; Z.hx = -0.03; Z.bend = -0.03; },
  dance: (s) => { const p = S(s * 5.6), q = S(s * 2.8); Z.r.set(0.3 + 0.12 * p, 0.12 + 0.5 * q, 0.42); Z.rd.set(-0.4, 0.8, 0.4); Z.l.set(0.3 - 0.12 * p, 0.12 - 0.5 * q, 0.42); Z.ld.set(-0.4, 0.8, 0.4); Z.a = Z.b = 1; Z.hz = 0.12 * p; Z.tw = 0.34 * q; Z.up = 0.035 * Math.abs(p); Z.sx = 0.055 * q; },
};
const DUR = { wave: 1.8, nod: 1.1, shake: 1.3, laugh: 2.1, bow: 1.9, shrug: 1.5, clap: 2.4, cheer: 2.2, cower: 3, think: 2.8, sad: 2.6, talk: 2.7, take: 1.5, salute: 1.7, dance: 7, offer: 1.5, point: 1.6 };
/** Lo que se puede hacer sin dejar de andar. */
export const SUAVES = new Set(['whistle', 'eat', 'hit', 'point', 'offer', ...Object.keys(GEST).filter((k) => !['bow', 'cower', 'dance'].includes(k))]);
/** Gestos que puede hacer quien juega: [id, nombre, cara]. */
export const GESTOS = [['wave', 'Saludar', 'feliz'], ['nod', 'Decir que sí', 'feliz'], ['shake', 'Decir que no', 'normal'], ['laugh', 'Reír', 'feliz'], ['point', 'Señalar', 'normal'], ['clap', 'Aplaudir', 'feliz'], ['cheer', 'Celebrar', 'feliz'], ['bow', 'Reverencia', 'normal'], ['shrug', 'Ni idea', 'receloso'], ['think', 'Pensar', 'receloso'], ['sad', 'Pena', 'triste'], ['dance', 'Bailar', 'feliz']];
/** Interpola una serie de momentos clave. */
function key(list, t, hand, blade) {
  let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const A = list[i], B = list[i + 1], f = ease(clamp((t - A[0]) / (B[0] - A[0]), 0, 1)); hand.set(...A[1]).lerp(t4.set(...B[1]), f); blade.set(...A[2]).lerp(t4.set(...B[2]), f).normalize(); return [lerp(A[3], B[3], f), lerp(A[4], B[4], f)];
}
const NAMES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'];

export function createHumanAnim(h) {
  const B = h.bones, G = {}, P = {}, R = {}; for (const n of NAMES) { G[n] = Q(); P[n] = V(); }
  const legs = [], arms = [], order = Object.keys(B), hold = { r: null, l: null };
  function measure() { // se repite cuando cambia el cuerpo
    order.forEach((n, i) => { R[n] = h.joints[i].clone(); }); legs.length = arms.length = 0;
    for (const [s, k] of [['_l', 1], ['_r', -1]]) {
      const T = R['thigh' + s], C = R['calf' + s], F = R['foot' + s], b = R['ball' + s]; legs.push({ k, b: ['thigh', 'calf', 'foot', 'ball'].map((n) => B[n + s]), off: T.clone().sub(R.pelvis), d1: C.clone().sub(T), d2: F.clone().sub(C), L1: T.distanceTo(C), L2: C.distanceTo(F), rest: F.clone(), toe: b.clone().sub(F), y: 0, pitch: 0, down: true, foot: F.clone() });
      const S = R['upperarm' + s], E = R['lowerarm' + s], W = R['hand' + s], I = R['index_01' + s], H = R['thumb_01' + s], sw = W.clone().sub(S), pole = E.clone().sub(S); pole.addScaledVector(sw, -pole.dot(sw) / sw.lengthSq()).normalize();
      const f = I.clone().sub(W).normalize(), blade = H.clone().sub(I); blade.addScaledVector(f, -blade.dot(f)).normalize(); const palm = V().crossVectors(f, blade).normalize().multiplyScalar(-k);
      arms.push({ s: s[1], k, b: [B['upperarm' + s], B['lowerarm' + s], B['hand' + s]], cl: B['clavicle' + s], fin: B['index_01' + s], th: B['thumb_01' + s], clOff: R['clavicle' + s].clone().sub(R.spine_03), off: S.clone().sub(R['clavicle' + s]), d1: E.clone().sub(S), d2: W.clone().sub(E), L1: S.distanceTo(E), L2: E.distanceTo(W), pole, f, blade, palm, curl: blade.clone().multiplyScalar(-k), pos: V(), grip: 0 });
    }
    A.arm = arms[0].L1 + arms[0].L2; A.leg = legs[0].L1 + legs[0].L2; A.sh = R.upperarm_l.clone().setX(0).sub(R.spine_03);
  }
  const A = { t: Math.random() * 9, ph: 0, act: null, actT: 0, actL: 1, air: 0, run: 0, swim: 0, ride: 0, sit: 0, lie: 0, crouch: 0, aim: 0, arm2: 0, lean: 0, look: { x: 0, y: 0 }, turn: 0, tw: 0, pitch: 0, grip: 0, step: null, hold, arm: 0.5, leg: 0.86, rideP: 0, rideB: 0, spread: 0, climb: 0, skid: 0, cm: null, busy: 0, drop: 0 };
  const local = (b, pq, g) => b.quaternion.copy(qi.copy(pq).invert()).multiply(g), handT = [V(), V()], bladeT = [V(), V()], ch = V(), cb = V();

  /** s: speed, side, vy, ground(x,z), x,y,z,yaw, mode (foot|air|swim|ride|sit|lie), crouch, aim 0-1, aimPitch, look, bank, pitch, armed, first */
  function update(dt, s) {
    const t = (A.t += dt), sp = s.speed || 0, near = (k, v, r) => (A[k] = damp(A[k], v, r, dt)), mode = s.mode || 'foot';
    if (A.act) { A.actT += dt / A.actL; if (A.actT >= 1) A.act = null; }
    const air = near('air', mode === 'air' ? 1 : 0, mode === 'air' ? 9 : 14), swim = near('swim', mode === 'swim' ? 1 : 0, 4), ride = mode === 'ride' ? (A.ride = 1) : near('ride', 0, 12), sit = near('sit', mode === 'sit' ? 1 : 0, 4), lie = near('lie', mode === 'lie' ? 1 : 0, 3), cr = near('crouch', s.crouch ? 1 : 0, 8), aim = near('aim', s.aim || 0, 10), cl = near('climb', mode === 'climb' ? 1 : 0, mode === 'climb' ? 15 : 11), sk = near('skid', s.skid ? 1 : 0, 12), bal = near('spread', s.beam ? 1 : 0, 6), cm = (A.cm = s.climb || A.cm), free = (1 - swim) * (1 - ride) * (1 - sit) * (1 - lie) * (1 - cl) * (1 - sk), foot = free * (1 - air);
    const run = near('run', smooth(2.3, 4.2, sp), 9), move = clamp(sp / 0.7, 0, 1) * foot, H = A.leg / 0.86, len = lerp(1.05 + Math.min(sp, 2.4) * 0.3, 1.55 + sp * 0.29, run) * H, duty = lerp(0.62, 0.35, run), back = (s.back || 0) > 0.5 ? -1 : 1;
    A.ph = (A.ph + (dt * sp * back) / len + 1) % 1; const c = A.ph * TAU, br = Math.sin(t * 1.35), idle = (1 - move) * foot;
    let tw = 0, bend = 0, KA = null, kg = 0; Z.hx = Z.hy = Z.hz = Z.tw = Z.bend = Z.up = Z.sx = Z.a = Z.b = 0; Z.open = 1; if (A.act && GEST[A.act]) { const sec = A.actT * A.actL; GEST[A.act](sec, A.actT); kg = smooth(0, 0.28, sec) * smooth(A.actL, A.actL - 0.32, sec) * (1 - swim) * (1 - cl) * (1 - sk) * (1 - air * 0.6); } A.kg = kg; if (A.act && K[A.act]) { KA = key(K[A.act], A.actT, ch, cb); tw = KA[0]; bend = KA[1]; }
    const kact = A.act ? smooth(0, 0.12, A.actT) * smooth(1, 0.86, A.actT) : 0; tw = A.tw = damp(A.tw, tw * kact + Z.tw * kg - aim * 0.95, 20, dt); bend = bend * kact + Z.bend * kg * (1 - ride * 0.6);

    /* Pelvis y columna. */
    const bob = lerp(-0.018 + 0.018 * Math.cos(c * 2), 0.035 * Math.cos(c * 2 + 0.6) - 0.045, run) * move, gather = A.act === 'gather' ? Math.sin(Math.min(1, A.actT * 1.3) * Math.PI) ** 0.7 : 0;
    const py = P.pelvis.copy(R.pelvis); py.y += (bob + br * 0.002 - cr * 0.2 - gather * 0.34 - Math.abs(bend) * 0.05 * free) * H; py.x += Math.sin(c) * 0.022 * move * (1 - run) + Math.sin(t * 0.45) * 0.012 * idle + Z.sx * kg * foot; py.y += Z.up * kg * foot * H;
    if (sit > 0.01) { py.y = lerp(py.y, 0.17 * H, sit); py.z -= 0.05 * sit; } if (lie > 0.01) py.y = lerp(py.y, 0.14, lie); if (ride > 0.01) py.y = lerp(py.y, 0.1, ride); if (swim > 0.01) py.y = lerp(py.y, R.pelvis.y * 0.86, swim); if (cl > 0.01) { py.y = lerp(py.y, R.pelvis.y * 0.965 - cm.dy * H, cl); py.x = lerp(py.x, cm.sx, cl); py.z -= 0.02 * cl; } if (sk > 0.01) { py.y = lerp(py.y, 0.24 * H, sk); py.z -= 0.12 * sk; } if (bal > 0.01) py.x += Math.sin(t * 2.3) * 0.02 * bal;
    const lean = near('lean', (sp > 0.4 ? lerp(0.03, 0.17, run) : 0) * foot * back + cr * 0.34 + gather * 0.62 + (s.lean || 0), 7), sw = Math.sin(c) * lerp(0.13, 0.2, run) * move, turn = near('turn', clamp(s.turn || 0, -1, 1), 6), rp = near('rideP', ride * clamp(s.pitch || 0, -1, 1), 5), rb = near('rideB', ride * clamp(s.bank || 0, -1, 1), 5);
    const sp0 = swim * (1.12 - clamp(s.vy || 0, -1, 1) * 0.3) * (sp > 0.3 ? 1 : 0.25) - lie * 1.5 + ride * (0.1 + 0.32 * (s.gallop || 0) - rp * 0.5) + (cl > 0.01 ? cl * (cm.lean * 0.55 - 0.05) : 0) - sk * 0.62;
    const cL = cl > 0.01 ? cm.lean * 0.2 * cl : 0, cT = cl > 0.01 ? cm.tw * cl : 0; rot(G.pelvis, lean * 0.4 + sp0 + bend * 0.3 * foot, sw + tw * 0.22 + cT * 0.3 + sk * 0.35, -Math.sin(c) * 0.045 * move * (1 - run * 0.4) - turn * 0.1 * run * foot + rb * 0.12); if (lie > 0.01) G.pelvis.premultiply(q1.setFromAxisAngle(Y, 0));
    let pq = G.pelvis, pp = P.pelvis, pn = 'pelvis'; const cx = [bend * 0.16 + lean * 0.22 + br * 0.006, bend * 0.2 + lean * 0.2 + br * 0.008, bend * 0.2 + lean * 0.16 + br * 0.012 + aim * 0.03], ax = clamp(s.aimPitch || 0, -1, 1);
    ['spine_01', 'spine_02', 'spine_03'].forEach((n, i) => { P[n].copy(R[n]).sub(R[pn]).applyQuaternion(pq).add(pp); G[n].copy(pq).multiply(rot(q1, cx[i] - ax * aim * 0.2 - swim * 0.1 + sit * (i ? 0.08 : -0.1) + lie * 0.02 + cL + sk * 0.13, -sw * lerp(0.55, 0.62, run) + tw * 0.26 + turn * 0.05 + cT * 0.3 - sk * 0.1, Math.sin(c) * 0.02 * move - rb * 0.1)); pq = G[n]; pp = P[n]; pn = n; });

    /* Cabeza: mira a donde se le pide y compensa el tronco. */
    let lx = 0, ly = 0; if (s.look) { t1.copy(s.look); h.root.worldToLocal(t1).sub(R.head); ly = Math.atan2(t1.x, t1.z); lx = -Math.atan2(t1.y, Math.hypot(t1.x, t1.z)); if (Math.abs(ly) > 2) ly = lx = 0; } else if (!s.first) ly = Math.sin(t * 0.31) * 0.16 * idle; if (cl > 0.3 && !s.first) lx = -cm.look * 0.7;
    A.look.y = damp(A.look.y, clamp(ly, -1.2, 1.2), 5, dt); A.look.x = damp(A.look.x, clamp(lx + (s.headX || 0), -0.75, 0.75), 5, dt); const sum = lean * 0.98 + bend * 0.86 + sp0 * 0.92 - swim * 0.25 + cL * 3 + sk * 0.36;
    for (const [n, k] of [['neck_01', 0.4], ['head', 0.6]]) { P[n].copy(R[n]).sub(R[pn]).applyQuaternion(pq).add(pp); G[n].copy(pq).multiply(rot(q1, -sum * k * (1 - lie) + A.look.x * k + 0.02 + (Z.hx + Z.bend * 0.5) * kg * k, A.look.y * k - (tw * 0.98) * k * 0.9 + Z.hy * kg * k, -rb * 0.12 * k + Z.hz * kg * k)); local(B[n], pq, G[n]); pq = G[n]; pp = P[n]; pn = n; }
    B.pelvis.position.copy(P.pelvis); B.pelvis.quaternion.copy(G.pelvis); local(B.spine_01, G.pelvis, G.spine_01); local(B.spine_02, G.spine_01, G.spine_02); local(B.spine_03, G.spine_02, G.spine_03);

    /* Piernas. */
    const cy = Math.cos(s.yaw || 0), sy = Math.sin(s.yaw || 0); let dropN = 0;
    for (const l of legs) {
      const ph = (A.ph + (l.k > 0 ? 0 : 0.5)) % 1, st = len * duty * 0.5 * move; let z = 0, y = 0, pit = 0, toe = 0; const F = t1.copy(l.rest); F.x = lerp(F.x, F.x * lerp(0.62, 0.35, run), move);
      if (move > 0.02) {
        if (ph < duty) { const u = ph / duty; z = lerp(st, -st, u); pit = lerp(-0.32, 0, smooth(0, 0.18, u)) * (1 - run * 0.6) + smooth(0.55, 1, u) * lerp(0.62, 0.8, run); toe = smooth(0.6, 1, u) * 0.6; }
        else { const w = (ph - duty) / (1 - duty), e = ease(w); z = lerp(-st, st, e) - run * Math.sin(w * Math.PI) * 0.12; y = Math.sin(Math.min(1, w * 1.15) * Math.PI) ** 1.1 * lerp(0.09, 0.32, run) * H; pit = lerp(lerp(0.7, 1.25, run) * (1 - w), -0.3 * (1 - run * 0.6), smooth(0.35, 1, w)); }
        const down = ph < duty; if (down && !l.down && foot > 0.6) A.step?.(l.k, sp); l.down = down;
      } else if (A.act && ['slash', 'back', 'heavy', 'thrust', 'chop'].includes(A.act)) { F.z += (l.k > 0 ? 0.24 : -0.2) * kact; F.x += l.k * 0.05 * kact; } else { F.z += (l.k > 0 ? 0.03 : -0.04); if (aim > 0.02) { F.z += aim * (l.k > 0 ? 0.2 : -0.16); F.x += l.k * 0.06 * aim; } }
      F.z += z * back; F.y += (y + Math.max(0, Math.sin(pit)) * l.toe.length() * 0.72) * move + (cr * 0.02 + gather * 0.06) * (l.k < 0 ? 1 : 0); pit *= move;
      if (s.ground && foot > 0.1) { const gy = clamp(s.ground((s.x || 0) + F.x * cy + F.z * sy, (s.z || 0) - F.x * sy + F.z * cy) - (s.y || 0), -0.5, 0.5); l.y = damp(l.y, gy, 18, dt); dropN = Math.min(dropN, l.y); F.y += l.y * foot; }
      if (air > 0.01) { const rise = clamp((s.vy || 0) * 0.12, -1, 1); F.lerp(t2.set(l.rest.x * 0.9, P.pelvis.y - A.leg * (l.k > 0 ? 0.66 + rise * 0.14 : 0.86), l.rest.z + (l.k > 0 ? 0.26 : -0.22)), air); pit = lerp(pit, l.k > 0 ? 0.35 : 0.8, air); }
      let kn = pol.set(l.k * 0.12, 0.05, 1), wide = 0;
      if (swim > 0.01) { const f = sp > 0.3 ? Math.sin(t * 9 + (l.k > 0 ? 0 : Math.PI)) * 0.13 : Math.sin(t * 3.2 + (l.k > 0 ? 0 : Math.PI)) * 0.24; t2.copy(l.off).add(t3.set(l.k * 0.02, -A.leg * 0.96, f)).applyQuaternion(G.pelvis).add(P.pelvis); F.lerp(t2, swim); pit = lerp(pit, 1.1 + sp0, swim); kn.applyQuaternion(G.pelvis); }
      if (ride > 0.01) { const w = s.width || 0.42; t2.set(l.k * (w + 0.06), P.pelvis.y - A.leg * 0.72, 0.16 - (s.gallop || 0) * 0.24); F.lerp(t2, ride); kn.lerp(t3.set(l.k * 0.85, 0.35, 1), ride); pit = lerp(pit, -0.12, ride); wide = ride; }
      if (sit > 0.01) { F.lerp(t2.set(-l.k * 0.1, 0.09, 0.34 + (l.k > 0 ? 0.06 : -0.04)), sit); kn.lerp(t3.set(l.k * 1.1, 0.5, 0.45), sit); pit = lerp(pit, 0.5, sit); } if (lie > 0.01) { F.lerp(t2.set(l.k * 0.12, 0.09, P.pelvis.z + A.leg * 0.97), lie); pit = lerp(pit, -1.35, lie); kn.lerp(t3.set(0, 1, 0), lie); }
      if (cl > 0.01) { h.root.worldToLocal(t2.copy(l.k > 0 ? cm.fl : cm.fr)); t3.set(l.k * 0.1, P.pelvis.y - A.leg * (l.k > 0 ? 0.93 : 0.97), -0.07 + Math.sin(t * 1.9 + l.k) * 0.035); t2.lerp(t3, cm.free); F.lerp(t2, cl); pit = lerp(pit, lerp(-0.3, 0.8, cm.free), cl); kn.lerp(t3.set(l.k * lerp(0.95, 0.2, cm.free), 0.3, 0.7), cl); }
      if (sk > 0.01) { F.lerp(t2.set(l.k * 0.13, l.k > 0 ? 0.13 : 0.16, l.k > 0 ? 0.74 : 0.42), sk); kn.lerp(t3.set(l.k * 0.25, 1, 0.2), sk); pit = lerp(pit, l.k > 0 ? -0.95 : -0.35, sk); }
      l.pitch = damp(l.pitch, pit, 24, dt); l.goal ||= V(); l.goal.copy(F); l.pole ||= V(); l.pole.copy(kn).normalize(); l.wide = wide;
    }
    A.drop = damp(A.drop, dropN * foot, 12, dt); P.pelvis.y += A.drop; B.pelvis.position.y += A.drop; for (const n of NAMES.slice(1)) P[n].y += A.drop;
    for (const l of legs) {
      const S = t2.copy(l.off).applyQuaternion(G.pelvis).add(P.pelvis); two(l, S, l.goal, l.pole); local(l.b[0], G.pelvis, gU); local(l.b[1], gU, gL);
      const yw = l.k * (0.1 + 0.22 * l.wide); rot(gH, l.pitch, yw, 0); local(l.b[2], gL, gH); rot(q1, -Math.max(0, l.pitch) * 0.7 * move, 0, 0); l.b[3].quaternion.copy(q1); l.foot.copy(l.goal);
    }

    /* Brazos: posición de la mano respecto a los hombros. */
    const Lz = A.arm, armed = s.armed || null, grip = near('grip', armed || ride > 0.5 || aim > 0.3 ? 1 : 0.36, 9);
    for (let i = 0; i < 2; i++) {
      const a = arms[i], k = a.k, T = handT[i], D = bladeT[i], swg = -Math.sin(c) * k * move, right = k < 0; let g = grip;
      T.set((h.wide || 0.07) + 0.02 * idle, -0.952 + br * 0.006, 0.07 + swg * 0.36); D.set(0, 0.15, 1);
      if (run > 0.01) T.lerp(t1.set(lerp(0.1, -0.16, clamp(swg, 0, 1)), -0.5 + swg * 0.24, 0.3 + swg * 0.44), run * move);
      if (cr > 0.01) T.lerp(t1.set(0.12, -0.72, 0.42 + swg * 0.2), cr * 0.8);
      if (right && armed && armed !== 'bow') { D.set(armed === 'spear' ? 0.05 : 0.12, armed === 'spear' ? 0.92 : 0.45, armed === 'spear' ? 0.3 : 0.85); T.lerp(t1.set(0.2, -0.78, 0.26 + swg * 0.15), 0.75); if (s.guard) { T.set(0.18, -0.35, 0.52); D.set(-0.1, 0.8, 0.55); } }
      if (!right && armed === 'bow') { D.set(0.1, 0.55, 0.8); T.lerp(t1.set(0.16, -0.82, 0.22 + swg * 0.15), 0.75); }
      if (air > 0.01) { T.lerp(t1.set(0.5 + (s.vy < -6 ? 0.25 : 0), -0.3 + clamp(-(s.vy || 0) * 0.05, -0.2, 0.55) + Math.sin(t * 9 + i) * 0.03, 0.16), air * (KA ? 0.4 : 1)); }
      if (swim > 0.01) { const f = t * (sp > 0.3 ? 4.6 : 2.2) + (k > 0 ? 0 : Math.PI); if (sp > 0.3) T.lerp(t1.set(0.12 + 0.2 * Math.max(0, Math.sin(f)), Math.cos(f) * 0.92, 0.12 + Math.sin(f) * -0.5), swim); else T.lerp(t1.set(0.55 + 0.25 * Math.sin(f), -0.3, 0.4 + 0.25 * Math.cos(f)), swim); g = lerp(g, 0, swim); }
      if (ride > 0.01) { T.lerp(t1.set(-0.12 - (s.rein || 0) * 0.1, -0.42 - rp * 0.08, 0.66 + rp * 0.08), ride); D.lerp(t1.set(0, 0.8, 0.5), ride); if (right && armed && armed !== 'bow' && s.ready) { T.set(0.35, -0.25, 0.35); D.set(0.2, 0.8, 0.4); } }
      if (sit > 0.01) T.lerp(t1.set(-0.05, -0.72, 0.62), sit); if (lie > 0.01) T.lerp(t1.set(0.24, -0.93, 0.03), lie);
      if (aim > 0.01) { if (!right) { T.lerp(t1.set(-0.18, 0.02 + ax * 0.35, 0.985), aim); D.lerp(t1.set(0, 1, -ax * 0.4), aim); } else { const dr = s.draw ?? 1; T.lerp(t1.set(lerp(-0.62, -0.02, dr), 0.1 + ax * 0.22, lerp(0.86, 0.2, dr)), aim); D.lerp(t1.set(0.2, 0.1, 1), aim); } }
      if (cl > 0.01) { T.lerp(t1.set(0.1, lerp(0.3, 0.62, 1 - Math.min(1, cm.lean)), 0.45), cl); D.lerp(t1.set(-0.85, 0.35, 0.12), cl); g = lerp(g, cm.grip, cl); }
      if (sk > 0.01) T.lerp(right ? t1.set(0.35, -0.72, -0.35) : t1.set(0.3, -0.1, 0.55), sk); if (bal > 0.01) T.lerp(t1.set(0.86, 0.02 + Math.sin(t * 2.3) * 0.12 * k, 0.12), bal * 0.9);
      if (KA && kact > 0.001) { const two2 = A.act === 'heavy' || A.act === 'chop' || A.act === 'gather' || (A.act === 'thrust' && armed === 'spear'); if (right) { T.lerp(ch, kact); D.lerp(cb, kact); } else if (two2) { t1.copy(ch); if (A.act === 'thrust') t1.set(-0.1 - ch.x, ch.y + 0.02, ch.z + 0.38); else if (A.act !== 'gather') { t1.x = -ch.x - 0.12; t1.addScaledVector(t3.set(-cb.x, cb.y, cb.z), -0.2); } T.lerp(t1, kact); D.lerp(t3.set(-cb.x, cb.y, cb.z), kact); } else T.lerp(t1.set(0.3, -0.5, 0.36), kact * 0.8); if (A.act === 'gather') g = lerp(g, A.actT > 0.5 ? 0.9 : 0, kact); if (A.act === 'offer' || A.act === 'point') g = lerp(g, A.act === 'point' ? 0.8 : 0, kact); }
      const mk = kg > 0.001 ? kg * ((armed && armed !== 'bow' ? !right : right) ? Z.a : armed ? 0 : Z.b) : 0; if (mk > 0.001) { const m = (armed && armed !== 'bow' ? !right : right); T.lerp(m ? Z.r : Z.l, mk); D.lerp(m ? Z.rd : Z.ld, mk); g = lerp(g, 0.36 * (1 - Z.open), mk); }
      if (s.hands) { const q = s.hands[right ? 'r' : 'l']; if (q) { t1.copy(q); h.root.worldToLocal(t1); a.world = t1.clone(); } else a.world = null; } else a.world = null;
      // clavícula y hombro
      const cq = q2.copy(G.spine_03).multiply(rot(q1, 0, k * (-swg * 0.1 - Math.max(0, T.z - 0.6) * 0.25), k * clamp((T.y + 0.1) * 0.35, 0, 0.42))); local(a.cl, G.spine_03, cq); G['clavicle_' + a.s].copy(cq);
      const S = t2.copy(a.off).applyQuaternion(cq).add(t3.copy(a.clOff).applyQuaternion(G.spine_03).add(P.spine_03)), base = t3.copy(A.sh).applyQuaternion(G.spine_03).add(P.spine_03), goal = t1.set((T.x * Lz + R.upperarm_l.x) * k, T.y * Lz, T.z * Lz).applyQuaternion(G.spine_03).add(base); if (a.world) goal.lerp(a.world, cl > 0.01 && mode !== 'ride' ? cl : 1);
      if (cl > 0.4) pol.set(k * 0.95, -0.55, -0.3); else pol.set(k * (0.35 + 0.5 * Math.max(0, T.y)), -0.35 - 0.5 * Math.max(0, T.z), -1 + Math.max(0, T.z) * 0.6); pol.applyQuaternion(G.spine_03).normalize(); two(a, S, goal, pol); local(a.b[0], cq, gU); local(a.b[1], gU, gL);
      D.x *= k; D.applyQuaternion(G.spine_03).normalize(); const w = armed || aim > 0.05 || ride > 0.4 || cl > 0.3 || KA || mk > 0.15 ? 1 : 0; a.wh = damp(a.wh || 0, w, 9, dt); gH.copy(gL); if (a.wh > 0.01) { frame(q1, a.blade, a.f, D, lo); gH.slerp(q1, a.wh * 0.92); } local(a.b[2], gL, gH);
      a.grip = damp(a.grip, g, 14, dt); a.fin.quaternion.setFromAxisAngle(a.curl, a.grip * 1.5); a.th.quaternion.setFromAxisAngle(a.curl, a.grip * 0.55); a.pos.copy(goal);
    }
  }
  /** Dos huesos hasta un punto, doblando hacia `pole`. Deja los giros en gU y gL. */
  function two(l, S, goal, pole) {
    dir.copy(goal).sub(S); let D = dir.length() || 1e-4; dir.divideScalar(D); D = clamp(D, Math.abs(l.L1 - l.L2) + 0.02, (l.L1 + l.L2) * 0.998);
    const ca = clamp((l.L1 * l.L1 + D * D - l.L2 * l.L2) / (2 * l.L1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), pl = pol.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1); pl.normalize();
    up.copy(dir).multiplyScalar(ca).addScaledVector(pl, sa).multiplyScalar(l.L1); lo.copy(dir).multiplyScalar(D).sub(up); const n0 = l.pole && l.off && l.d1 && l.f ? l.pole : V.z1 ||= V(0, 0, 1); if (l.f) { frame(gU, l.d1, l.rp || (l.rp = l.pole.clone()), up, pl); frame(gL, l.d2, l.rp, lo, pl); } else { frame(gU, l.d1, n0, up, pl); frame(gL, l.d2, n0, lo, pl); }
  }
  /** Pone un objeto en la mano. El objeto se modela con el filo hacia +Y y la palma en el origen. */
  function equip(side, obj) {
    const a = arms[side === 'l' ? 0 : 1]; if (hold[side]) hold[side].removeFromParent(); hold[side] = obj || null; if (!obj) return; const y = a.blade, z = a.f, x = t1.crossVectors(y, z).normalize(); m1.makeBasis(x, y, z); obj.quaternion.setFromRotationMatrix(m1); obj.position.copy(a.f).multiplyScalar(0.085).addScaledVector(a.palm, 0.028); a.b[2].add(obj); obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.layers.enable(1); o.frustumCulled = false; } });
  }
  A.update = update; A.equip = equip; A.arms = arms; A.legs = legs; A.G = G; A.P = P; A.R = R; A.play = (n, secs) => { if (!K[n] && !GEST[n]) return; A.act = n; A.actT = 0; A.actL = secs || DUR[n] || 0.7; }; A.playing = () => A.act; h.rest = () => { const old = { ...hold }; measure(); for (const k in old) if (old[k]) equip(k, old[k]); };
  measure(); return A;
}
