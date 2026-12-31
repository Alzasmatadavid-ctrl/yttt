import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from './math.js';

/* Movimiento de los cuerpos que no son de cuatro patas: aves, bípedos, peces, serpientes, insectos, pulpos, medusas y humanoides.
   El archivo de cada especie dice qué huesos tiene (`rig`); aquí solo se decide cómo se mueven. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = new THREE.Euler(), TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, t1 = V(), t2 = V(), M = new THREE.Matrix4();
const set = (b, x, y = 0, z = 0) => { if (b) b.quaternion.setFromEuler(E.set(x, y, z, 'YXZ')); };

/** Alas: pliegue por cambio de pieza (aves) o por huesos (murciélagos y dragones). */
function wings(d, W) {
  const B = d.bones, L = ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, b: W.b.map((n) => B[`${n}_${s}`]), f: W.f && B[`${W.f}_${s}`], fi: (W.fi || []).map((n) => B[`${n}_${s}`]) })), S = { open: 0, ph: Math.random(), amp: 0 };
  return (dt, s, A) => {
    const air = A.air || 0, want = Math.max(air > 0.15 ? 1 : 0, s.spread || 0, A.act === 'flap' || A.act === 'rear' ? 1 : 0); S.open = damp(S.open, want, 7, dt); const glide = clamp(s.glide ?? 0.3, 0, 1) * (W.gl ?? 1), climb = clamp((s.vy || 0) * 0.25, -0.5, 1), pow = clamp(1 - glide + climb * 0.7 + (s.hover ? 1 : 0), 0.0, 1.25); S.amp = damp(S.amp, want ? (air > 0.15 ? pow : 0.7) : 0, 3, dt); S.ph = (S.ph + dt * W.hz * (0.72 + 0.5 * clamp(pow, 0, 1))) % 1; const a = S.ph * TAU, up = sin(a), dw = cos(a), am = W.amp * S.amp, o = S.open; A.beat = up * S.amp;
    for (const q of L) {
      const raise = (W.up || 0.1) + am * up, bend = Math.max(0, dw) * am;
      if (q.f) { const op = smooth(0.25, 0.75, o); q.b[0].scale.setScalar(Math.max(0.001, op)); q.f.scale.setScalar(Math.max(0.001, 1 - op)); set(q.b[0], (0.22 * dw * am) - 0.06, q.k * (0.10 + 0.25 * bend) * (W.back ?? 1), q.k * raise); set(q.b[1], 0, q.k * 0.30 * bend, -q.k * (0.16 + 0.62 * bend - 0.2 * Math.max(0, -dw) * am)); set(q.b[2], 0.12 * dw * am, q.k * 0.38 * bend, -q.k * (0.10 + 0.55 * bend - 0.35 * Math.max(0, -dw) * am)); }
      else { const F = W.fold, c = 1 - o, z = raise * o; set(q.b[0], F[0][0] * c + 0.2 * dw * am, q.k * (F[0][1] * c + 0.12 * bend), q.k * (F[0][2] * c + z)); set(q.b[1], F[1][0] * c, q.k * (F[1][1] * c + 0.25 * bend), q.k * (F[1][2] * c - (0.1 + 0.5 * bend) * o)); set(q.b[2], F[2][0] * c, q.k * (F[2][1] * c + 0.2 * bend), q.k * (F[2][2] * c - 0.35 * bend * o)); q.fi.forEach((f, i) => set(f, 0, q.k * (W.ff?.[i] || 0) * c, q.k * 0.12 * am * sin(a - 0.7 - i * 0.25) * o)); }
    }
  };
}
/** Trompa, orejas, antenas, melenas y otros colgantes comunes a cualquier cuerpo. */
export function extras(d) {
  const R = d.H.rig, B = d.bones, L = []; if (R.wing) { const w = wings(d, R.wing); L.push((dt, s, A) => { if (d.H.rig.plan === 'quad') A.air = damp(A.air || 0, s.air ? 1 : 0, 3.5, dt); w(dt, s, A); }); }
  if (R.trunk) { const T = R.trunk.map((n) => B[n]); L.push((dt, s, A, mv) => { const t = A.t, g = A.gaze || 0, c = A.act === 'call' ? sin(Math.PI * Math.min(1, A.at / A.al)) : 0; T.forEach((b, i) => set(b, 0.06 * sin(t * 0.9 - i * 0.7) + g * [0.25, -0.35, -1.1][i] * (0.75 + 0.25 * sin(t * 2.1)) - c * [0.7, 0.8, 0.5][i], 0.13 * sin(t * 0.7 - i * 0.6) * (1 - g), 0)); }); }
  if (R.ears) { const e = [B[R.ears + '_l'], B[R.ears + '_r']]; let k = 0; L.push((dt, s, A) => { k = damp(k, s.alert ? 1 : 0, 3, dt); const f = (0.12 + 0.2 * Math.max(0, sin(A.t * 0.37))) * sin(A.t * 2.6); set(e[0], 0, -k * 0.75 + f, 0); set(e[1], 0, k * 0.75 - f, 0); }); }
  if (R.tent) { const T = R.tent.map((t) => ({ b: t.b.map((n) => B[n]), a: t.a ?? 0.2, w: t.w ?? 1.2, p: t.p || 0, x: t.x ?? 1, y: t.y ?? 0.6 })); L.push((dt, s, A) => { for (const q of T) q.b.forEach((b, i) => set(b, q.x * q.a * sin(A.t * q.w + q.p - i * 0.8), q.y * q.a * sin(A.t * q.w * 0.83 + q.p * 1.7 - i * 0.7), 0)); }); }
  if (R.tailx) { const T = R.tailx.map((n) => B[n]); L.push((dt, s, A, mv) => T.forEach((b, i) => set(b, 0, sin(A.ph * TAU - 2.5 - i * 0.8) * 0.34 * mv + 0.06 * sin(A.t * 0.8 - i) * (1 - mv), 0))); }
  if (!L.length) return null; return (dt, s, A, mv = 0) => { for (const f of L) f(dt, s, A, mv); };
}

/** Patas con apoyo: lista de { b, P, toe, l } a partir de los nombres del rig. */
function legsOf(d, ids) {
  const { bones: B, rest: R, H } = d, out = []; ids.forEach(([id, ph = 0, ph2 = ph], i) => { for (const [s, k] of [['l', 1], ['r', -1]]) { const n = ['a', 'b', 'c', 't'].map((q) => `${id}${q}_${s}`), P = n.map((q) => R[q]); if (!P[0]) return; const toe = H.rig.toes?.[id] || [P[3].x * k, 0, P[3].z]; out.push({ id, i, s, k, b: n.map((q) => B[q]), P, toe: V(toe[0] * k, toe[1], toe[2]), l: [P[0].distanceTo(P[1]), P[1].distanceTo(P[2]), P[2].distanceTo(P[3])], ph: k > 0 ? ph : (ph + 0.5) % 1, ph2: k > 0 ? ph2 : (ph2 + 0.5) % 1, q: 0, air: false, lim: 0, top: 0, tp: clamp(((P[0].y - P[1].y) / P[0].distanceTo(P[1])) * 0.75, 0.05, 0.44) }); } }); return out;
}
/** Un paso de cada pata: apoyo clavado en el suelo y vuelo en arco. Devuelve el objetivo de cada una. */
function gait(d, A, L, s, o) {
  const h = d.H.h, size = d.body.scale.x, c = (A.ph + lerp(L.ph, L.ph2, o.run)) % 1, stn = c < o.duty, u = stn ? c / o.duty : (c - o.duty) / (1 - o.duty), Z = Math.min(o.stride * o.duty * 0.5, o.max), z = stn ? lerp(Z, -Z, u) : lerp(-Z, Z, u * u * (3 - 2 * u)), up = stn ? 0 : sin(Math.PI * u) * o.lift; if (stn && L.air && o.mv > 0.5) { L.air = false; A.step?.(L, s.speed); } if (!stn) L.air = true; const cs = cos(o.dir || 0), sn = sin(o.dir || 0), p = V(L.P[3].x + z * sn * o.mv, L.P[3].y + up * o.mv, L.P[3].z + z * cs * o.mv);
  if (s.ground && !s.dead && !A.air) { const y = s.yaw, wx = s.x + (p.x * cos(y) + p.z * sin(y)) * size, wz = s.z + (-p.x * sin(y) + p.z * cos(y)) * size, g = (s.ground(wx, wz) - s.y) / size; L.q = damp(L.q, clamp(g, -0.4 * h, 0.4 * h), 14, o.dt); p.y += L.q; } return { p, u, stn };
}
/** Mirada: reparte el giro de la cabeza por el cuello. */
function gazer(d, neck, head) {
  const S = { y: 0, p: 0 }; return (dt, s, k = 1) => { let ly = 0, lp = 0; if (s.look) { t1.copy(s.look).applyMatrix4(M.copy(d.body.matrixWorld).invert()).sub(d.rest[neck[0]] || d.rest[head]); const a = Math.atan2(t1.x, t1.z); if (Math.abs(a) < 2.3) { ly = clamp(a, -1.3, 1.3); lp = clamp(Math.atan2(t1.y - 0.2 * d.H.h, Math.hypot(t1.x, t1.z)), -0.6, 0.7); } } S.y = damp(S.y, ly * k, 4, dt); S.p = damp(S.p, lp * k, 4, dt); return S; };
}

export function animatePlan(d, reach) {
  const R = d.H.rig, B = d.bones, h = d.H.h, A = { t: Math.random() * 20, ph: Math.random(), act: null, at: 0, al: 1, step: null, gaze: 0, air: 0 }, more = extras(d), P = PLANS[R.plan](d, reach, A); A.play = (n, l = 1) => { A.act = n; A.at = 0; A.al = l; };
  A.update = (dt, s) => {
    A.t += dt; let act = 0, u = 0; if (A.act) { A.at += dt; u = A.at / A.al; if (u >= 1) A.act = null; else act = sin(Math.PI * u); } A.k = act; A.u = u; A.is = (n) => (A.act === n ? act : 0); const size = d.body.scale.x, v = s.speed || 0, sp = v / Math.sqrt(Math.max(0.02, (R.leg || h) * size) * 9.8); A.dead = s.dead || 0; A.lie = damp(A.lie || 0, s.lie ? 1 : 0, 2.4, dt); A.gaze = damp(A.gaze, s.graze && v < 0.4 ? 1 : 0, 2.6, dt); A.air = damp(A.air, s.air ? 1 : 0, 4, dt); if (A.air < 0.01) A.air = 0; A.turn = damp(A.turn || 0, clamp(s.turn || 0, -1, 1), 5, dt); P(dt, s, { v, sp, size, mv: smooth(0.02, 0.12, sp) });
  };
  return A;
}

const PLANS = {
  /* ---------- Aves: andan, picotean, nadan y vuelan ---------- */
  bird(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, h = H.h, neck = R.neck, legs = legsOf(d, [['h', 0]]), look = gazer(d, neck, 'head'), fly = R.wing && extrasWing(d), base = R.pitch || 0; let bobz = 0;
    return (dt, s, { v, sp, size, mv }) => {
      const air = A.air, gr = 1 - air, run = smooth(0.9, 1.5, sp), freq = v < 0.05 ? 0 : lerp(lerp(1.1, 2.2, clamp(sp, 0, 1)), 2.7, run) / Math.sqrt(Math.max(0.02, R.leg * size) / 0.9), stride = freq ? v / freq / size : 0; A.ph = (A.ph + freq * dt) % 1; const S = look(dt, s, 1 - 0.6 * air), sw = s.swim ? 1 : 0, hop = R.hop && !sw ? mv * gr : 0, peck = A.gaze * (0.55 + 0.45 * smooth(-0.2, 0.6, sin(A.t * 2.3 + sin(A.t * 0.7) * 2))), dead = A.dead, is = A.is, br = sin(A.t * 2.1) * 0.012;
      B.root.position.set(0, P.root.y + (hop ? Math.abs(sin(A.ph * TAU * 0.5)) * 0.18 * h : mv * gr * Math.abs(sin(A.ph * TAU)) * 0.03 * h) - A.lie * R.leg * 0.75 * gr - air * (A.beat || 0) * 0.05 * h - dead * 0.3 * h - sw * R.leg * 0.92 + sw * sin(A.t * 1.7) * 0.012 * h, 0); const tilt = base * air * 0.92 - A.lie * base * 0.3 + run * gr * base * 0.35; set(B.root, tilt + (s.pitch || 0) * air + br * gr + is('peck') * 0.5, 0, dead * 1.5 + (s.bank || 0) * air + (1 - hop) * mv * gr * sin(A.ph * TAU) * (R.waddle || 0.03));
      const pk = Math.max(peck, is('peck')), n = neck.length, ext = air * (R.tuck ? 0 : 1), hb = mv * gr * (1 - run) * (R.nod ?? 1) * sin(A.ph * 2 * TAU) * 0.1, call = is('call'); neck.forEach((q, i) => { const w = 1 / n, r = R.ny?.[i] || 0; set(B[q], pk * (R.peck?.[i] ?? 1.6 * w) - tilt * w * (1 - ext * 0.55) - S.p * w * 0.7 + hb * (i ? -0.5 : 1) - call * 0.35 * w + ext * r + dead * 0.3, S.y * w * 0.75 + A.turn * 0.2 * w + sin(A.t * 0.43 + i) * 0.05 * (1 - mv)); }); set(B.head, -pk * 0.35 - S.p * 0.4 - hb * 0.6 - ext * 0.1 - call * 0.2, S.y * 0.35 + (1 - pk) * gr * (sin(A.t * 0.9) > 0.86 ? 0.5 : sin(A.t * 0.63 + 2) > 0.9 ? -0.5 : 0) * (1 - mv), 0); set(B.jaw, Math.max(call * 0.45 * (0.6 + 0.4 * sin(A.t * 31)), pk * 0.14, is('bite') * 0.5)); set(B.tail1, 0.06 * sin(A.t * 1.3) + air * (s.glide ? 0 : 0.05) - (s.vy || 0) * 0.04 * air, A.turn * 0.25 * air, A.turn * 0.35 * air); if (B.tail2) set(B.tail2, 0.1 * sin(A.t * 1.1 - 0.8), 0, 0); bobz = 0; void bobz;
      fly?.(dt, s, A); d.body.updateMatrixWorld(true);
      for (const L of legs) { const g = gait(d, A, L, s, { dt, run, mv: mv * gr * (1 - sw), stride, duty: lerp(0.6, 0.38, run), lift: lerp(0.22, 0.4, run) * R.leg, max: 0.75 * R.leg }), p = g.p, gd = !(air > 0.02 || sw); L.lim = gd ? 0.95 : 0; L.top = gd ? L.tp : 0; if (hop) { p.y = lerp(p.y, L.P[3].y + Math.abs(sin(A.ph * TAU * 0.5)) * 0.18 * h, 1); p.z = L.P[3].z; } if (sw) { p.y = L.P[3].y - R.leg * 0.35; p.z = L.P[3].z - R.leg * 0.35 + sin(A.t * 5 + L.k * 1.57) * R.leg * 0.3 * (0.2 + mv); } if (air) { const back = R.trail ? -1 : 0.1; { const LL = L.l[0] + L.l[1] + L.l[2]; if (R.trail) p.lerp(t2.set(L.P[3].x * 0.7, L.P[0].y - 0.04 * LL, L.P[0].z - 0.97 * LL), air); else p.lerp(t2.set(L.P[3].x * 0.7, L.P[0].y - 0.42 * LL, L.P[0].z + 0.12 * LL), air); void back; } if (A.act === 'claw') { p.z += A.k * R.leg * 0.9; p.y -= A.k * R.leg * 0.4; } } if (A.lie) p.y += A.lie * 0.02; reach(d, L, p, (g.stn ? 0 : 0.8 * sin(Math.PI * g.u) * mv * gr) + air * (R.trail ? 1.55 : 0.5)); }
    };
  },
  /* ---------- Bípedos de cola larga: dinosaurios cazadores y parientes ---------- */
  biped(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, h = H.h, legs = legsOf(d, [['h', 0]]), arms = R.arms ? ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, b: ['a', 'b', 'c'].map((q) => B[`f${q}_${s}`]) })) : [], look = gazer(d, R.neck, 'head'), more = extras(d), nt = R.tail.length;
    return (dt, s, { v, sp, size, mv }) => {
      const run = smooth(0.8, 1.5, sp), freq = v < 0.05 ? 0 : lerp(lerp(0.75, 1.5, clamp(sp, 0, 1)), 1.9, run) / Math.sqrt(R.leg * size / 1.1), stride = freq ? v / freq / size : 0; A.ph = (A.ph + freq * dt) % 1; const S = look(dt, s), a = A.ph * TAU, b2 = sin(a), is = A.is, dead = A.dead, lie = A.lie, bite = A.act === 'bite' ? sin(Math.min(1, A.u * 1.5) * Math.PI) : 0, lunge = A.act === 'bite' ? sin(A.u * Math.PI) : 0, call = is('call'), br = sin(A.t * 1.5) * 0.012, g1 = A.gaze;
      B.root.position.set(0, P.root.y + mv * Math.abs(cos(a)) * 0.022 * h - run * 0.05 * h - lie * R.leg * 0.62 - dead * R.leg * 0.55, 0); set(B.root, run * 0.05 + g1 * 0.22 + lunge * 0.12 - call * 0.18, 0, dead * 1.4 + mv * b2 * 0.035); set(B.hips, 0, mv * b2 * 0.05); set(B.spine, br - call * 0.06, -mv * b2 * 0.05 + A.turn * 0.12); set(B.chest, br - call * 0.1, -mv * b2 * 0.05 + A.turn * 0.14);
      R.neck.forEach((q, i) => { const w = 1 / R.neck.length; set(B[q], g1 * 0.55 * w * 2 - S.p * 0.5 * w + lunge * (i ? 0.25 : 0.3) - call * 0.45 * w - run * 0.1 * w + mv * sin(a * 2) * 0.02 + lie * 0.2, S.y * w * 0.7 + A.turn * 0.25 * w + sin(A.t * 0.4 + i) * 0.06 * (1 - mv)); }); set(B.head, -g1 * 0.35 - S.p * 0.35 - lunge * 0.35 - call * 0.1 - mv * sin(a * 2) * 0.03, S.y * 0.35, sin(A.t * 0.33) * 0.05 * (1 - mv)); set(B.jaw, Math.max(bite * 0.75, call * 0.62 * (0.85 + 0.15 * sin(A.t * 24)), (s.pant || 0) * 0.12, g1 * Math.max(0, sin(A.t * 5)) * 0.2));
      R.tail.forEach((q, i) => { const f = (i + 1) / nt; set(B[q], (0.03 + 0.03 * sin(A.t * 0.9 - i * 0.5)) - run * 0.02 + dead * 0.1 + call * 0.05, (0.05 + 0.06 * mv) * sin(mv > 0.2 ? a - i * 0.7 - 1 : A.t * 0.8 - i * 0.6) * (0.6 + f) - A.turn * 0.16 - S.y * 0.06); });
      for (const q of arms) { set(q.b[0], (R.arm0 || 0) + 0.12 * sin(a + (q.k > 0 ? 0 : 3.14)) * mv + is('claw') * -1.0 + 0.04 * sin(A.t * 1.2), 0, 0); set(q.b[1], -0.1 * mv - is('claw') * 0.5, 0, 0); set(q.b[2], 0.1 * sin(A.t * 0.9 + q.k), 0, 0); }
      more?.(dt, s, A, mv); d.body.updateMatrixWorld(true);
      for (const L of legs) { const g = gait(d, A, L, s, { dt, run, mv, stride, duty: lerp(0.62, 0.36, run), lift: lerp(0.16, 0.34, run) * R.leg, max: 0.62 * R.leg }), p = g.p, gd = !(lie > 0.02 || dead || (A.act === 'claw' && L.k > 0)); L.lim = gd ? 0.9 : 0; L.top = gd ? L.tp : 0; if (lie) { p.z += lie * 0.12 * R.leg; p.x += lie * L.k * 0.03 * h; } if (A.act === 'claw' && L.k > 0 && !arms.length) { p.y += A.k * 0.5 * R.leg; p.z += A.k * 0.5 * R.leg; } if (dead) p.x += dead * L.k * 0.05; reach(d, L, p, g.stn ? 0 : 0.85 * sin(Math.PI * g.u) * mv); }
    };
  },
  /* ---------- Peces, tiburones, cetáceos y otros nadadores ---------- */
  fish(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, S = R.spine.map((n) => B[n]), n = S.length, vert = R.ax === 'x', fins = (R.fins || []).flatMap((f) => ['l', 'r'].map((s) => ({ ...f, k: s === 'l' ? 1 : -1, o: B[`${f.b}_${s}`] })).filter((q) => q.o)), more = extras(d); let w = Math.random() * 6;
    return (dt, s, { v }) => {
      const L = H.hi[2] - H.lo[2], out = s.ground && !s.air ? 1 : 0, hz = R.hz * (0.45 + 0.9 * clamp(v / (R.cr || L * 1.2), 0, 1.6)) * (out ? 1.5 : 1), am = R.amp * (0.4 + 0.75 * clamp(v / (R.cr || L * 1.2), 0, 1.3)) * (1 - A.dead) * (out ? 1.3 : 1); w += dt * hz * TAU; const bite = A.act === 'bite' ? sin(Math.min(1, A.u * 1.6) * Math.PI) : 0; A.ph = (w / TAU) % 1;
      B.root.position.copy(P.root); set(B.root, (s.pitch || 0) * 0, vert ? 0 : -am * 0.35 * sin(w + 0.6), (s.bank || 0) + A.dead * 2.9 + (vert ? 0 : A.turn * 0.12)); if (vert) B.root.position.y += am * 0.25 * L * 0.12 * sin(w);
      S.forEach((b, i) => { const f = (i + 1) / n, a = am * f ** (R.pw || 1.4) * sin(w - i * (R.k || 0.85)), tr = -A.turn * 0.22 * f; vert ? set(b, a, tr, 0) : set(b, 0, a + tr, 0); }); if (B.head) set(B.head, vert ? -am * 0.2 * sin(w + 0.9) : 0, vert ? A.turn * 0.15 : am * 0.18 * sin(w + 1.2) + A.turn * 0.1, 0); if (B.jaw) set(B.jaw, Math.max(bite * (R.gape || 0.6), 0.05 + 0.05 * sin(A.t * 2.4)));
      for (const f of fins) { const r = f.a * sin(A.t * (f.w || 2.2) * (0.6 + hz * 0.35) + (f.p || 0) + (f.alt ? f.k * 1.57 : 0)); set(f.o, (f.x || 0) * r, f.k * ((f.y || 0) * r + (f.back || 0) * clamp(v / (L * 1.5), 0, 1)), f.k * (f.z || 0) * r); } more?.(dt, s, A, 1);
    };
  },
  /* ---------- Serpientes, anguilas de tierra, lombrices y milpiés: la onda viaja hacia atrás a la velocidad del suelo ---------- */
  snake(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, S = R.spine.map((n) => B[n]), n = S.length, more = extras(d), legs = R.legs ? legsOf(d, R.legs) : []; let w = Math.random() * 6; const up = { v: 0 };
    return (dt, s, { v, size, mv }) => {
      const L = (H.hi[2] - H.lo[2]) * size, lam = L / (R.waves || 1.6), swim = s.air ? 1 : 0; w += dt * (v / lam) * TAU * (swim ? 0.8 : 1) + dt * (swim ? 1.2 : 0.25); up.v = damp(up.v, Math.max(s.alert ? 1 : 0, A.act === 'call' || A.act === 'bite' ? 1 : 0) * (R.rear || 0), 5, dt); const am = (R.amp || 0.34) * (0.35 + 0.65 * Math.max(mv, swim)) * (1 - A.dead * 0.7), nr = R.nr || 3, st = A.act === 'bite' ? sin(Math.min(1, A.u * 1.8) * Math.PI) : 0;
      B.root.position.copy(P.root); set(B.root, 0, 0, A.dead * (R.legs ? 1.2 : 2.6)); for (let i = 0; i < n; i++) { const wave = am * sin(w + i * TAU * (R.waves || 1.6) / n), lift = i >= n - nr ? -up.v * [1.15, -0.1, -0.2, -0.85, 0][i - (n - nr)] : 0; set(S[i], (lift || 0) * (1 - st * 0.7) + (R.wx || 0) * sin(w * 0.7 + i * 0.9), wave * (1 - up.v * (i >= n - nr ? 0.7 : 0)) + A.turn * 0.12 * (i > n * 0.6 ? 1 : 0.3), 0); }
      if (B.head) set(B.head, st * 0.3 - up.v * 0.1, sin(A.t * 0.6) * 0.15 * up.v, 0); if (B.jaw) set(B.jaw, Math.max(st * 1.0, A.is('call') * 0.35)); if (B.tongue) { const f = sin(A.t * 0.9) > 0.55 ? 1 : 0.001; B.tongue.scale.set(1, 1, f); set(B.tongue, 0.25 * sin(A.t * 22), 0, 0); } more?.(dt, s, A, mv);
      if (legs.length) { d.body.updateMatrixWorld(true); const fr = v < 0.02 ? 0 : 1.6 * Math.max(1, v / (0.5 * H.h * size) * 0.2); A.ph = (A.ph + fr * dt) % 1; for (const q of legs) { const g = gait(d, A, q, s, { dt, run: 0, mv, stride: fr ? v / fr / size : 0, duty: 0.6, lift: R.lift || 0.2 * H.h, max: R.step || 0.3 * H.h }); reach(d, q, g.p); } }
    };
  },
  /* ---------- Insectos, arañas, escorpiones y cangrejos ---------- */
  bug(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, h = H.h, legs = legsOf(d, R.legs || []), W = (R.wings || []).flatMap((w) => ['l', 'r'].map((s) => ({ ...w, k: s === 'l' ? 1 : -1, o: B[`${w.b}_${s}`] }))), ant = R.ant ? ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, b: [B[`${R.ant}_${s}`], B[`${R.ant}2_${s}`]] })) : [], claw = R.claw ? ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, b: ['a', 'b', 'c'].map((q) => B[`${R.claw}${q}_${s}`]) })) : [], more = extras(d); let wp = Math.random() * 6;
    return (dt, s, { v, size, mv }) => {
      const air = A.air, gr = 1 - air, leg = R.leg * size, freq = v < 0.01 ? 0 : clamp(v / (leg * 1.1), 0.8, 7), stride = freq ? v / freq / size : 0; A.ph = (A.ph + freq * dt) % 1; const st = A.act === 'bite' || A.act === 'claw' || A.act === 'sting' ? sin(Math.PI * Math.min(1, A.u * 1.3)) : 0, jmp = A.act === 'jump' ? sin(Math.PI * A.u) : 0;
      B.root.position.set(0, P.root.y + sin(A.t * 1.9) * 0.008 * h - A.lie * R.leg * 0.25 + jmp * R.leg * 2.2 - A.dead * R.leg * 0.35, 0); set(B.root, -(R.fp || 0) * air - jmp * 0.3 + (s.pitch || 0) * air, 0, A.dead * 3.0 + (s.bank || 0) * air + mv * gr * sin(A.ph * TAU) * 0.03); if (B.abd) set(B.abd, 0.03 * sin(A.t * 2.7) + air * (R.droop || 0), 0, 0); if (B.head) set(B.head, 0.06 * sin(A.t * 1.3), 0.1 * sin(A.t * 0.8) + A.turn * 0.2, 0); if (B.jaw) set(B.jaw, 0, 0.1 * sin(A.t * 3) + st * 0.4, 0);
      wp += dt * (air > 0.1 ? R.hz || 9 : R.idle || 0.35) * TAU; for (const w of W) { const a = air > 0.05 || A.act === 'flap' ? w.a * sin(wp + (w.p || 0)) + (w.up || 0) : 0, f = 1 - Math.max(air, A.act === 'flap' ? A.k : 0), id = R.idle ? 0.5 + 0.5 * sin(wp) : 0; set(w.o, (w.fold?.[0] || 0) * f, w.k * ((w.fold?.[1] || 0) * f), w.k * (a + ((w.fold?.[2] || 0) + id * (w.id || 0)) * f)); }
      for (const q of ant) { set(q.b[0], 0.12 * sin(A.t * 2.1 + q.k), q.k * 0.15 * sin(A.t * 1.7 + q.k * 2), 0); set(q.b[1], 0.15 * sin(A.t * 2.6 + q.k), 0, 0); } for (const q of claw) { const w = R.wave && q.k > 0 ? Math.max(0, sin(A.t * 1.9)) * (1 - mv) : 0; set(q.b[0], -st * 0.7 - w * 0.6 + 0.03 * sin(A.t * 1.4 + q.k), -q.k * st * 0.35, 0); set(q.b[1], -st * 0.5 - w * 0.4, -q.k * st * 0.2, 0); set(q.b[2], 0, q.k * (0.12 + 0.1 * sin(A.t * 1.1 + q.k)) * (1 - st) + q.k * st * 0.5 * cos(A.u * 9), 0); }
      if (B.ball) B.ball.rotateX((v * dt) / Math.max(0.01, size * R.ball));
      if (R.tail) R.tail.forEach((n, i) => set(B[n], (st * (i < 2 ? 0.35 : -0.5)) + 0.03 * sin(A.t * 1.3 - i * 0.5), 0.05 * sin(A.t * 0.9 - i * 0.6), 0)); more?.(dt, s, A, mv); d.body.updateMatrixWorld(true);
      for (const L of legs) { const g = gait(d, A, L, s, { dt, run: 0, mv: mv * gr, stride, duty: 0.58, lift: (R.lift || 0.3) * R.leg, max: (R.step || 0.55) * R.leg, dir: R.side ? 1.5708 : 0 }), p = g.p; if (air) { p.y += air * R.leg * (0.35 + 0.05 * sin(A.t * 9 + L.i)); p.x *= 1 - air * 0.3; p.z = lerp(p.z, p.z - R.leg * 0.35, air); } if (A.dead) { p.y += A.dead * R.leg * 0.2; p.x *= 1 - A.dead * 0.55; } if (A.act === 'claw' && L.i === 0) { p.y += st * R.leg * 0.7; p.z += st * R.leg * 0.35; } reach(d, L, p); }
    };
  },
  /* ---------- Pulpos, calamares y sepias ---------- */
  ceph(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, h = H.h, arms = R.arms.map((a) => ({ ...a, b: a.b.map((n) => B[n]) })), fins = ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, o: B[`fin_${s}`] })).filter((q) => q.o); let jet = 0;
    return (dt, s, { v, mv }) => {
      const sw = s.air ? 1 : 0; jet += dt * (0.5 + 0.9 * clamp(v / (h * 2), 0, 1)) * TAU; const pu = 0.5 + 0.5 * sin(jet), gr = A.is('bite') || A.is('claw'); B.root.position.copy(P.root); set(B.root, 0, 0, (s.bank || 0) + A.dead * 1.2); B.root.position.y += sin(A.t * 0.9) * 0.03 * h * sw - A.dead * 0.1 * h; if (B.mantle) { const k = 1 + 0.06 * sin(jet) * (sw ? 1 : 0.4); B.mantle.scale.set(k, k, 1 - (k - 1) * 0.6); }
      for (const a of arms) { const n = a.b.length; a.b.forEach((b, i) => { const f = (i + 1) / n, c = cos(a.r), q = sin(a.r), wv = (R.crawl && !sw ? 0.16 + 0.22 * mv : 0.14) * (0.4 + f) * sin(A.t * (1.1 + mv) - i * 0.75 + a.r * 2.3), cl = -(a.c?.[i] || 0) * (sw && mv > 0.3 ? 1 - 0.65 * pu * mv : 1) * (sw ? mv : 0) + gr * (i ? -0.3 : 0.7); set(b, wv * 0.7 * c + cl * c, wv * q * 0.8 + cl * q * 0, wv * 0.5 * q); }); } for (const f of fins) set(f.o, 0, 0, f.k * 0.35 * sin(A.t * 5));
    };
  },
  /* ---------- Medusas ---------- */
  jelly(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, T = R.tents.map((t) => ({ ...t, b: t.b.map((n) => B[n]) })); let w = Math.random() * 6;
    return (dt, s, { v }) => { w += dt * (R.hz || 0.55) * TAU * (0.8 + clamp(v, 0, 1) * 0.6); const p = sin(w), c = p > 0 ? p : p * 0.35; B.root.position.copy(P.root); B.root.position.y += c * 0.05 * H.h; set(B.root, 0.08 * sin(A.t * 0.5), A.t * 0.05, 0.08 * cos(A.t * 0.43) + A.dead * 1.2); B.bell.scale.set(1 - 0.12 * c, 1 + 0.10 * c, 1 - 0.12 * c); for (const t of T) t.b.forEach((b, i) => { const k = 0.16 * (0.5 + i * 0.35); set(b, k * sin(w * 0.5 - i * 0.7 + t.r * 3) * sin(t.r) + 0.06 * c * cos(t.r), 0, k * cos(w * 0.46 - i * 0.6 + t.r * 2)); }); };
  },
  /* ---------- Humanoides: dos piernas y dos brazos ---------- */
  human(d, reach, A) {
    const { bones: B, rest: P, H } = d, R = H.rig, h = H.h, legs = R.nolegs ? [] : legsOf(d, [['h', 0]]), arms = ['l', 'r'].map((s) => ({ k: s === 'l' ? 1 : -1, b: ['a', 'b', 'c'].map((q) => B[`f${q}_${s}`]) })), look = gazer(d, ['neck'], 'head'), more = extras(d), D = R.down ?? 1.15, sw = R.swim ? R.swim.map((n) => B[n]) : null;
    return (dt, s, { v, sp, size, mv }) => {
      const run = smooth(0.7, 1.3, sp), freq = v < 0.05 ? 0 : lerp(lerp(0.7, 1.15, clamp(sp, 0, 1)), 1.55, run) / Math.sqrt(R.leg * size / 0.9), stride = freq ? v / freq / size : 0; A.ph = (A.ph + freq * dt) % 1; const S = look(dt, s), a = A.ph * TAU, b2 = sin(a), is = A.is, dead = A.dead, lie = A.lie, slam = A.act === 'claw' || A.act === 'ram' ? A.u : 0, up = slam ? (slam < 0.45 ? smooth(0, 0.45, slam) : 1 - smooth(0.45, 0.62, slam)) : 0, dn = slam > 0.45 ? 1 - smooth(0.62, 1, slam) : 0, call = is('call'), br = sin(A.t * 1.4) * 0.015, fly = A.air, wet = (A.sw = damp(A.sw || 0, s.swim ? 1 : 0, 3, dt)), dry = (R.sit || 0) * (1 - Math.max(wet, fly));
      B.root.position.set(0, P.root.y + mv * (1 - fly) * Math.abs(cos(a)) * 0.02 * h - lie * R.leg * 0.55 - dead * R.leg * 0.85 - fly * (A.beat || 0) * 0.04 * h - dry, 0); set(B.root, run * 0.12 * (1 - wet) - dead * 1.35 + dn * 0.12 + fly * 0.5 + wet * (sw || R.tail ? 0.2 + 1.05 * mv : 0.9 * mv), 0, mv * b2 * 0.02); if (sw) { sw.forEach((b, i) => set(b, (0.12 + 0.2 * mv) * sin(A.t * (2 + 2.5 * mv) - i * 0.8) * (0.4 + i * 0.3) + (R.curl?.[i] || 0) * (1 - Math.max(wet, fly)), 0, 0)); }
      set(B.hips, 0, mv * b2 * 0.07); set(B.spine, br + (R.hunch || 0) * 0 + dn * 0.3 - up * 0.12 - call * 0.12 + A.gaze * 0.3 + lie * 0.35, -mv * b2 * 0.08 + A.turn * 0.12); set(B.chest, br - call * 0.14 - up * 0.1 + dn * 0.22, -mv * b2 * 0.1 + A.turn * 0.12); set(B.neck, -S.p * 0.3 + A.gaze * 0.25 - call * 0.1, S.y * 0.4); set(B.head, -S.p * 0.4 - call * 0.3 - run * 0.08 - fly * 0.35, S.y * 0.45 + sin(A.t * 0.4) * 0.12 * (1 - mv), 0); if (B.jaw) set(B.jaw, Math.max(call * 0.6, is('bite') * 0.6));
      for (const q of arms) { const w = b2 * q.k; set(q.b[0], w * (0.3 + 0.35 * run) * mv - up * 2.5 - dn * 0.7 - call * 0.35 + 0.02 * sin(A.t * 1.4 + q.k) + fly * 0.5, 0, -q.k * (D - 0.12 * run - (up + dn) * 0.25 - call * 0.4)); set(q.b[1], -0.22 - 0.95 * run * mv - up * 0.5 - call * 0.4 - (R.elbow || 0), 0, 0); set(q.b[2], 0, 0, 0); } if (R.tail) R.tail.forEach((n, i) => set(B[n], 0.05 * sin(A.t - i * 0.6), 0.16 * sin(A.t * 1.1 - i * 0.7), 0)); more?.(dt, s, A, mv); d.body.updateMatrixWorld(true);
      for (const L of legs) { const g = gait(d, A, L, s, { dt, run, mv: mv * (1 - fly), stride, duty: lerp(0.62, 0.38, run), lift: lerp(0.1, 0.24, run) * R.leg, max: 0.55 * R.leg }), p = g.p, gd = !(fly || dead); L.lim = gd ? 0.9 : 0; L.top = gd ? L.tp : 0; if (fly) p.lerp(t2.set(L.P[3].x, P.hips.y - R.leg * 0.8, P.hips.z - R.leg * 0.4), fly); if (dead) { p.z += dead * R.leg * 0.7; p.y += dead * 0.1 * R.leg; } reach(d, L, p, (g.stn ? 0 : 0.7 * sin(Math.PI * g.u) * mv) + fly * 0.5); }
    };
  },
};
/** Las aves mueven las alas dentro de su propio plan, para que el cuerpo suba y baje con el aleteo. */
function extrasWing(d) { return wings(d, d.H.rig.wing); }
