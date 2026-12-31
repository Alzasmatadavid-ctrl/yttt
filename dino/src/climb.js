import { libre } from './modo.js';
import * as THREE from 'three';
import { SURF } from './holds.js';
import { WATER, clamp, damp, lerp, smooth, surfaceY, wrapAngle } from './util.js';
import { env } from './env.js';

/* Trepar, colgarse, subirse, pasar por encima, cuerdas y tirolinas.
   Estados: null (a pie o en el aire), wall (trepando), hang (colgado de un borde), move (gesto con principio y fin), rope y zip.
   Si hay un agarre válido al alcance, se agarra. Si no, la caída sigue: nunca se teletransporta. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1), GAP = 0.31, CH = 1.12, HANG = 1.86;
export const JUMPS = { climb: 'Trepar', mantle: 'Subirse', vault: 'Pasar', leap: 'Alcanzar', rope: 'Cuerda', zip: 'Tirolina' };
const ease = (t) => t * t * (3 - 2 * t), a1 = V(), a2 = V(), a3 = V(), a4 = V(), m1 = new THREE.Matrix4();

/* ---------- Manos y pies: puntos fijos en la pared que se sueltan de dos en dos ---------- */
export function createLimbs(H) {
  const L = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([k, hand]) => ({ k, hand, w: V(), f: V(), t: V(), a: -1, T: 0.25, on: false })), D = { hl: L[0].w, hr: L[1].w, fl: L[2].w, fr: L[3].w, lean: 0, dy: 0, sx: 0, tw: 0, free: 0, grip: 0.8, look: 0 };
  const find = (l, c, n, u, r, out) => { // punto de la pared más cercano al sitio natural de esa mano o pie
    a1.copy(c).addScaledVector(n, 0.62); const q = H.cast(a1.x, a1.y, a1.z, -n.x, -n.y, -n.z, 1.35); if (q && q.nx * n.x + q.ny * n.y + q.nz * n.z > 0.1) out.set(q.x + q.nx * (l.hand ? 0.045 : 0.13), q.y + q.ny * 0.03, q.z + q.nz * (l.hand ? 0.045 : 0.13)); else out.copy(c).addScaledVector(n, l.hand ? -GAP + 0.05 : -GAP + 0.13); return out;
  };
  D.reset = () => { for (const l of L) l.on = false; }; D.L = L;
  /** p pies, n normal, u arriba, r derecha, (vx, vy) velocidad en la pared. E: borde del que se cuelga. */
  D.update = (dt, p, n, u, r, vx, vy, E, grab) => {
    const sp = Math.hypot(vx, vy); let moving = 0; for (const l of L) if (l.a >= 0) moving++;
    const home = (l, lead) => { const s = -l.k; if (E && l.hand) { const b = Math.min(0.24, 0.24); a2.copy(E).addScaledVector(r, s * b + vx * lead * 1.2); const T = H.tops(a2.x - n.x * 0.1, a2.z - n.z * 0.1, E.y - 0.45, E.y + 0.45), h = T.length ? T[T.length - 1] : E.y; return a2.addScaledVector(n, -0.07).setY(h + 0.02); } const lat = l.hand ? 0.25 : 0.15, hi = l.hand ? 1.7 + l.k * 0.07 : 0.27 - l.k * 0.09; return a2.copy(p).addScaledVector(r, s * lat + vx * lead).addScaledVector(u, hi + vy * lead); };
    let worst = null, wv = 1; for (const l of L) { const c = home(l, 0), set = E && l.hand; if (!l.on) { if (set) l.w.copy(c); else find(l, c, n, u, r, l.w); l.on = true; l.a = -1; continue; } if (l.a >= 0) continue; a3.copy(l.w).sub(c); a3.addScaledVector(n, -a3.dot(n) * 0.8); const e = a3.length() / (set ? 0.17 : l.hand ? 0.27 : 0.25); if (e > wv) { wv = e; worst = l; } }
    if (worst && moving < 2) { const pair = L.find((q) => q.hand === worst.hand && q !== worst); if (pair.a < 0 || wv > 2) { const c = home(worst, 0.2); worst.f.copy(worst.w); if (E && worst.hand) worst.t.copy(c); else find(worst, c, n, u, r, worst.t); worst.a = 0; worst.T = clamp(0.3 - sp * 0.075, 0.15, 0.3); } }
    let sway = 0; for (const l of L) if (l.a >= 0) { l.a += dt / l.T; const k = Math.min(1, l.a); l.w.lerpVectors(l.f, l.t, ease(k)).addScaledVector(n, Math.sin(k * Math.PI) * (l.hand ? 0.09 : 0.07)); if (l.hand) sway += l.k * Math.sin(k * Math.PI); if (k >= 1) { l.a = -1; grab?.(l); } }
    D.sx = damp(D.sx, sway * 0.05, 9, dt); D.tw = damp(D.tw, -sway * 0.16 - clamp(vx, -1, 1) * 0.12, 7, dt); D.look = damp(D.look, clamp(vy, -1, 1) * 0.5, 5, dt); return D;
  };
  return D;
}

export function createClimb(ctx, h) {
  const H = ctx.holds, p = h.pos, cam = h.cam, limbs = createLimbs(H), C = { mode: null, grip: 100, lock: 0, cool: 0, hint: null, n: V(0, 0, 1), u: V(0, 1), r: V(1), vx: 0, vy: 0, m: 0, E: V(), limbs, rope: null, zip: null, free: 0, tired: 0, move: null, low: 0, braced: false };
  const S = () => ctx.save, creative = () => libre(S()), say = (t, c) => ctx.toast(t, c), sound = (n, o) => ctx.sound(n, o);
  const basis = () => { const n = C.n; C.u.copy(UP).addScaledVector(n, -n.y); if (C.u.lengthSq() < 0.02) C.u.set(0, 1, 0); C.u.normalize(); const l = Math.hypot(n.x, n.z) || 1; C.r.set(n.z / l, 0, -n.x / l); }, face = () => Math.atan2(-C.n.x, -C.n.z);
  const spend = (k) => { if (creative()) { C.grip = 100; return true; } const s = S(), wet = env.roof || env.inside ? 0 : env.rain, f = (1 - 0.07 * Math.min(6, s.skills.aguante || 0)) * (1 + 0.45 * wet) * (s.gear.grips ? 0.7 : 1) * (s.ill.bleed ? 1.3 : 1) * (s.heat < -0.7 ? 1.25 : 1); C.grip = Math.max(0, C.grip - k * f); C.idle = 0; if (C.grip < 25 && !C.warned) { C.warned = true; say('Te quedan pocas fuerzas. Busca una repisa', 'bad'); } return C.grip > 0; };
  const off = (vx = 0, vy = 0, vz = 0) => { const n = C.mode; C.mode = null; C.move = null; C.rope = null; C.zip = null; C.cool = 0.35; limbs.reset(); h.vel.set(vx, vy, vz); h.ground = false; h.fall = 0; if (n) h.yaw = face(); }, land = (y) => { p.y = y; C.mode = null; C.move = null; limbs.reset(); h.vel.set(0, 0, 0); h.ground = true; h.fall = 0; h.yaw = face(); };
  C.busy = () => !!C.mode; C.stop = () => { if (C.mode) { off(); C.cool = 0; } C.grip = 100; C.lock = 0; }; C.off = off;
  C.drop = (why) => { a1.copy(C.n); const w = C.mode; off(a1.x * 0.7, -0.4, a1.z * 0.7); if (w !== 'rope') p.addScaledVector(a1, 0.06); if (why) { C.lock = 1.5; say(why, 'bad'); sound('slip'); } };

  /* ---------- Gestos con principio y fin ---------- */
  /** kind, destino, normal final, duración, camino(k, p), final(), pose(k). */
  function go(kind, T, n1, path, end, pose) { C.mode = 'move'; C.move = { kind, t: 0, T, p0: p.clone(), n0: C.n.clone(), n1: n1.clone(), path, end, pose }; h.ground = false; h.vel.set(0, 0, 0); h.sit = h.lie = false; h.roll = 0; }
  const start = (n) => { if (!C.mode) C.n.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); void n; }, arc = (to, bulge) => { const a = p.clone(), b = to.clone(), c = a.clone().add(b).multiplyScalar(0.5).add(bulge); return (k, q) => { const i = 1 - k; q.set(a.x * i * i + c.x * 2 * i * k + b.x * k * k, a.y * i * i + c.y * 2 * i * k + b.y * k * k, a.z * i * i + c.z * 2 * i * k + b.z * k * k); }; };
  /** ¿Quedaría el cuerpo en el aire al colgarse de ese borde? Si toca suelo, lo suyo es subirse. */
  const hangs = (L) => { const x = L.x + L.nx * GAP, z = L.z + L.nz * GAP, y = L.y - HANG; return surfaceY(x, z, y + 1.2) < y + 0.12 && !H.inside(x, y + 1.1, z); };
  const hangAt = (L, o = V()) => o.set(L.x + L.nx * GAP, L.y - HANG, L.z + L.nz * GAP);
  /** Agarrarse a un borde desde donde se esté. */
  function toLedge(L, T, bulge = V(), snap) { const n = V(L.nx, 0, L.nz), to = hangAt(L), e = V(L.x, L.y, L.z); start(); limbs.reset(); go('grab', T, n, arc(to, bulge), () => { C.mode = 'hang'; C.E.copy(e); C.vx = C.vy = 0; C.n.copy(n); basis(); C.held = 0; sound('grab', { k: 1 }); }, (k) => { const s = smooth(snap ? 0 : 0.35, 0.95, k); hands(e, n, s); limbs.free = 1; }); }
  const hands = (e, n, s) => { const l = Math.hypot(n.x, n.z) || 1, rx = n.z / l, rz = -n.x / l; for (const q of limbs.L) if (q.hand) { a1.set(e.x - q.k * rx * 0.24 - n.x * 0.07, e.y + 0.02, e.z - q.k * rz * 0.24 - n.z * 0.07); if (!q.on || s <= 0) { q.w.copy(p).addScaledVector(UP, 1.75).addScaledVector(n, -0.12); q.w.x -= q.k * rx * 0.24; q.w.z -= q.k * rz * 0.24; q.on = true; } if (s > 0) q.w.lerp(a1, Math.min(1, s * s + 0.12)); q.a = -1; } };
  /** Subirse a un borde: las manos aprietan, sube el pecho y luego las piernas. */
  function mantle(L, fast) {
    const n = V(L.nx, 0, L.nz), e = V(L.x, L.y, L.z), rise = L.y - p.y, T = (rise < 0.95 ? 0.46 : rise < 1.5 ? 0.6 : 0.86) * (fast ? 0.8 : 1), B = L.back ?? 0.44, to = V(L.x - n.x * B, L.y, L.z - n.z * B), p0 = p.clone(), edge = V(L.x + n.x * 0.33, 0, L.z + n.z * 0.33), low = L.room < 2; start(); basis(); if (!C.mode) limbs.reset(); const y0 = p0.y; to.y = surfaceY(to.x, to.z, L.y + 0.3); if (Math.abs(to.y - L.y) > 0.9) to.y = L.y; sound('grab', { k: 0.8 });
    go('mantle', T, n, (k, q) => { const a = smooth(0, 0.4, k), b = smooth(0.46, 0.98, k), y = lerp(lerp(y0, Math.max(y0, L.y - 0.98), a), to.y, smooth(0.34, 0.86, k)); q.set(lerp(lerp(p0.x, edge.x, a), to.x, b), y, lerp(lerp(p0.z, edge.z, a), to.z, b)); }, () => { land(to.y); h.crouch = low; ctx.foot?.(2); }, (k) => {
      hands(e, n, k < 0.8 ? 1 : 0.0001); limbs.free = 0; limbs.lean = 0.95 * Math.sin(clamp(k * 1.05, 0, 1) * Math.PI) ** 1.4; limbs.dy = 0.16 * Math.sin(k * Math.PI); const s = Math.hypot(n.x, n.z) || 1, rx = n.z / s, rz = -n.x / s;
      for (const q of limbs.L) if (!q.hand) { const late = q.k > 0 ? 0.42 : 0.62, u = smooth(late, late + 0.3, k); a1.set(p.x - n.x * 0.12 - q.k * rx * 0.13, p.y + 0.24 + (q.k > 0 ? 0.12 : 0), p.z - n.z * 0.12 - q.k * rz * 0.13); a2.set(to.x - q.k * rx * 0.13 + n.x * (q.k > 0 ? 0.02 : 0.16), to.y + 0.1, to.z - q.k * rz * 0.13 + n.z * (q.k > 0 ? 0.02 : 0.16)); if (!q.on) { q.w.copy(a1); q.on = true; } q.w.lerpVectors(a1, a2, u); q.w.y += Math.sin(u * Math.PI) * 0.22; q.a = -1; }
    });
  }
  /** Pasar por encima de algo bajo y estrecho sin perder la carrera. */
  function vault(L, depth, yaw) {
    const dx = Math.sin(yaw), dz = Math.cos(yaw), v = Math.max(3.8, h.speed), far = L.k + depth + 0.62, to = V(p.x + dx * far, 0, p.z + dz * far); to.y = surfaceY(to.x, to.z, L.y); const drop = p.y - to.y, fall = drop > 0.7; if (fall) to.y = p.y - 0.25; const y0 = p.y, top = L.y - 0.36, T = clamp(far / v, 0.36, 0.62), e = V(L.x, L.y, L.z), n = V(-dx, 0, -dz), x0 = p.x, z0 = p.z, mid = (L.k + depth / 2) / far; start(); h.yaw = yaw; C.n.copy(n); basis(); limbs.reset(); sound('grab', { k: 0.7 });
    go('vault', T, n, (k, q) => { const y = k < mid ? lerp(y0, top, Math.sin((k / mid) * Math.PI * 0.5)) : lerp(to.y, top, Math.cos(((k - mid) / (1 - mid)) * Math.PI * 0.5)); q.set(lerp(x0, to.x, k), Math.max(y, lerp(y0, to.y, k)), lerp(z0, to.z, k)); }, () => { C.mode = null; C.move = null; limbs.reset(); h.vel.set(dx * v * 0.92, fall ? -1.5 : 0, dz * v * 0.92); h.ground = !fall; h.fall = 0; h.yaw = yaw; if (!fall) { p.y = to.y; ctx.foot?.(5); fxd(0.12); } }, (k) => {
      const w = Math.sin(clamp(k * 1.1, 0, 1) * Math.PI), rx = n.z, rz = -n.x; limbs.lean = 0.62 * w; limbs.dy = 0.1 * w; limbs.free = 0; for (const q of limbs.L) { q.on = true; q.a = -1; if (q.hand) { if (q.k > 0 && k < 0.72) q.w.set(e.x + dx * Math.min(0.22, depth * 0.5) + rx * -0.2, e.y + 0.03, e.z + dz * Math.min(0.22, depth * 0.5) + rz * -0.2); else q.w.copy(p).addScaledVector(UP, 1.02).add(a1.set(-q.k * rx * 0.42 + dx * 0.22, 0.12 * w, -q.k * rz * 0.42 + dz * 0.22)); } else q.w.set(p.x - q.k * rx * (0.13 + 0.1 * w) + dx * (0.16 * w + (q.k > 0 ? 0.1 : -0.2) * (1 - w)), p.y + 0.09 + 0.36 * w, p.z - q.k * rz * (0.13 + 0.1 * w) + dz * (0.16 * w + (q.k > 0 ? 0.1 : -0.2) * (1 - w))); }
    });
  }
  /** Pegarse a una pared trepable. */
  function toWall(c, T, lift = 0) { const n = V(c.nx, c.ny, c.nz), q = V(c.x, c.y, c.z), m = c.m; start(); const u = V(0, 1).addScaledVector(n, -n.y).normalize(), to = q.addScaledVector(n, GAP).addScaledVector(u, -CH + lift), fl = surfaceY(to.x, to.z, to.y + 0.6); if (to.y < fl + 0.02) to.y = fl + 0.02; limbs.reset(); go('grab', T, n, arc(to, V()), () => { C.mode = 'wall'; C.m = m; C.vx = C.vy = 0; C.n.copy(n); basis(); C.held = 0; sound('grab', { k: 0.9, m: SURF[m].s }); }, (k) => { limbs.free = 1 - k; limbs.update(0.016, p, C.n, C.u, C.r, 0, 0, null); }); }
  const fxd = (k) => ctx.fx?.dust?.(p.x, p.z, k);

  /* ---------- Mirar qué hay delante ---------- */
  const heading = (J) => (Math.hypot(J.x, J.y) > 0.2 ? cam.yaw - Math.atan2(J.x, J.y) : h.yaw);
  /** Decide qué haría el botón de saltar aquí. Nunca mueve nada. */
  C.look = (J) => {
    if (env.inside || h.free || h.swimming || h.ride || C.lock > 0) return null; const yaw = heading(J), dx = Math.sin(yaw), dz = Math.cos(yaw), run = h.speed; H.gather(p.x, p.y + 1, p.z, 4.6);
    const R = ropeNear(1.25); if (R) return R; const reach = 0.86 + Math.min(0.5, run * 0.09); let hit = null; for (const y of [0.3, 0.62, 1.12, 1.6]) { const c = H.cast(p.x, p.y + y, p.z, dx, 0, dz, reach + 0.7); if (c && c.nx * dx + c.nz * dz < -0.35 && c.ny < 0.72 && c.d < reach + Math.max(0, c.ny) * 1.1) { hit = { ...c, at: y }; if (y >= 1.1) break; } }
    const L = H.ledges(p.x, p.y, p.z, dx, dz, reach + 0.3, p.y + 0.42, p.y + 3.5); let far = null;
    for (const q of L) { const y = q.y - p.y; if (H.cast(p.x, p.y + Math.min(y + 0.5, 2.6), p.z, dx, 0, dz, q.k + 0.2, false) && !q.room) continue; if (y <= 1.36 && run > 2.6) { let k = q.k + 0.1, d = -1; for (; k < q.k + 1.35; k += 0.1) if (!H.tops(p.x + dx * k, p.z + dz * k, q.y - 0.3, q.y + 0.3).length) { d = k - q.k; break; } if (d > 0 && d <= 1.15 && !H.inside(p.x + dx * (k + 0.5), q.y + 0.4, p.z + dz * (k + 0.5)) && !H.tops(p.x + dx * q.k, p.z + dz * q.k, q.y + 0.4, q.y + 1.3).length) return { t: 'vault', L: q, d, yaw }; } if (y > 0.62 && y <= 2.5 && q.room) return { t: 'mantle', L: q }; if (y > 1.5 && !far && hangs(q)) far = q; }
    if (far && far.y - p.y <= 3.42 && !H.tops(p.x, p.z, p.y + 1.9, far.y + 0.4).length) return { t: 'leap', L: far };
    if (hit && hit.at >= 1.1 && SURF[hit.m].ok && !(L[0] && L[0].y - p.y < 1.3)) return { t: 'climb', c: hit }; const eave = !far && under(p.y + 1.9, p.y + 3.42); if (eave) return { t: 'leap', L: eave, out: true }; return null;
  };
  /** Alero o balcón por encima de la cabeza: busca su borde hacia fuera. */
  function under(y0, y1, n) { const t = H.tops(p.x, p.z, y0, y1); if (!t.length) return null; const y = t[0], dirs = n ? [[n.x, n.z]] : [[Math.sin(h.yaw + Math.PI), Math.cos(h.yaw + Math.PI)], [Math.sin(h.yaw), Math.cos(h.yaw)], [Math.cos(h.yaw), -Math.sin(h.yaw)], [-Math.cos(h.yaw), Math.sin(h.yaw)]]; for (const [x, z] of dirs) for (let k = 0.1; k < 1.5; k += 0.1) { if (H.tops(p.x + x * k, p.z + z * k, y - 0.9, y + 0.6).length) continue; const L = H.ledges(p.x + x * (k + 0.05), p.y, p.z + z * (k + 0.05), -x, -z, 0.35, y - 0.9, y + 0.6)[0]; if (L && L.room) { L.o = [x, z]; return L; } break; } return null; }
  C.press = (J) => { // botón de saltar
    if (C.mode === 'move') return true; if (C.mode === 'wall' || C.mode === 'hang') { spring(J); return true; } if (C.mode === 'rope') { const R = C.rope, yaw = heading(J); off(R.vx * 1.15 + Math.sin(yaw) * 3.2, 4.6, R.vz * 1.15 + Math.cos(yaw) * 3.2); h.yaw = yaw; spend(4); sound('swing'); return true; } if (C.mode === 'zip') { const Z = C.zip; off(Z.dx * Z.v * 0.8, 2.6, Z.dz * Z.v * 0.8); return true; }
    if (C.lock > 0 || (!h.ground && h.coyote <= 0) || h.roll > 0) return false; const w = C.look(J); if (!w) return false; if (C.grip < 8 && w.t !== 'vault' && w.t !== 'mantle') { say('Necesitas recuperar fuerzas', 'bad'); return false; }
    if (w.t === 'vault') { spend(1.5); vault(w.L, w.d, w.yaw); } else if (w.t === 'mantle') { spend(w.L.y - p.y > 1.5 ? 7 : 2); mantle(w.L); } else if (w.t === 'leap') { spend(9); const b = w.out ? V(w.L.o[0] * 0.5, 0.35, w.L.o[1] * 0.5) : V(0, 0.4, 0); toLedge(w.L, 0.34 + 0.09 * (w.L.y - p.y - 2), b); sound('swing'); } else if (w.t === 'climb') { spend(4); toWall(w.c, 0.24, 0.35); } else if (w.t === 'rope') take(w.R); else ride(w.Z); return true;
  };

  /* ---------- Impulso desde la pared ---------- */
  function spring(J) {
    const wall = C.mode === 'wall', a = wrapAngle(cam.yaw - face()), flip = Math.cos(a) < -0.25 ? -1 : 1, x = J.x * flip, y = J.y; if (C.grip < 6) { say('No te quedan fuerzas para saltar', 'bad'); return; }
    if (Math.cos(a) < -0.35 || y < -0.55) { spend(9); const yaw = Math.cos(a) < -0.35 ? cam.yaw : Math.atan2(C.n.x, C.n.z); off(Math.sin(yaw) * 5, 5.6, Math.cos(yaw) * 5); h.yaw = yaw; sound('swing'); fxd(0.1); return; }
    if (Math.abs(x) > 0.55 && Math.abs(x) > y) { const s = Math.sign(x); // de lado: hasta otro agarre
      for (let d = wall ? 1.35 : 1; d <= 2.7; d += 0.2) { const X = p.x + C.r.x * s * d + C.n.x * 0.2, Z = p.z + C.r.z * s * d + C.n.z * 0.2; let best = null; for (const L of H.ledges(X, p.y, Z, -C.n.x, -C.n.z, 0.95, p.y + 1.15, p.y + 2.5)) if (!best || Math.abs(L.y - p.y - HANG) < Math.abs(best.y - p.y - HANG)) best = L; if (best && !H.inside(best.x + best.nx * 0.34, best.y - 1, best.z + best.nz * 0.34)) { spend(10); toLedge({ ...best }, 0.3 + d * 0.07, a4.set(C.n.x * 0.3, 0.25, C.n.z * 0.3).clone()); sound('swing'); return; } if (wall && d < 1.9) { const c = H.cast(X + C.n.x * 0.5, p.y + CH, Z + C.n.z * 0.5, -C.n.x, 0, -C.n.z, 1.3); if (c && SURF[c.m].ok && c.nx * C.n.x + c.nz * C.n.z > 0.5) { spend(9); lunge({ ...c }); return; } } } if (!wall) return; }
    const L = up(p.y + 2, p.y + 3.4); if (L) { spend(10); toLedge(L, 0.42, V(C.n.x * 0.24, 0.1, C.n.z * 0.24)); sound('swing'); return; } if (wall) { const c = H.cast(p.x + C.n.x * 0.6, p.y + CH + 1.1, p.z + C.n.z * 0.6, -C.n.x, 0, -C.n.z, 1.5); if (c && SURF[c.m].ok && !H.tops(p.x, p.z, p.y + 1.7, p.y + 3).length) { spend(9); lunge({ ...c }); } }
  }
  function lunge(c) { const n = V(c.nx, c.ny, c.nz), u = V(0, 1).addScaledVector(n, -n.y).normalize(), to = V(c.x, c.y, c.z).addScaledVector(n, GAP).addScaledVector(u, -CH), m = c.m; limbs.reset(); sound('swing'); go('lunge', 0.34, n, arc(to, V(C.n.x * 0.22, 0.08, C.n.z * 0.22)), () => { C.mode = 'wall'; C.m = m; C.n.copy(n); basis(); C.vx = C.vy = 0; sound('grab', { k: 1 }); }, (k) => { limbs.free = Math.sin(k * Math.PI); if (k > 0.55) limbs.update(0.016, p, C.n, C.u, C.r, 0, 0, null); else limbs.reset(); }); }
  const up = (y0, y1) => { let b = null; for (const L of H.ledges(p.x + C.n.x * 0.1, p.y, p.z + C.n.z * 0.1, -C.n.x, -C.n.z, 1.05, y0, y1)) if (!b || L.y < b.y) b = L; return b; };

  /** Lomo de roca sin canto recto: el punto en que la cara deja de ser pared y ya se puede pisar. */
  function crest() {
    const l = Math.hypot(C.n.x, C.n.z) || 1, nx = C.n.x / l, nz = C.n.z / l, at = (k) => { const t = H.tops(p.x - nx * k, p.z - nz * k, p.y + 0.2, p.y + 2.15); return t.length ? t[t.length - 1] : null; }; let was = null;
    for (let k = 0; k <= 1.5; k += 0.1) { const y = at(k); if (y !== null && was !== null && y - was < 0.105) { const x = p.x - nx * (k - 0.1), z = p.z - nz * (k - 0.1), b = at(k + 0.36), back = b !== null && b > was - 0.45 && b < was + 0.5 ? 0.44 : 0.12, room = H.room(x - nx * back, was, z - nz * back); return room ? { x, y: was, z, nx, nz, room, back } : null; } was = y; } return null;
  }
  /** Saliente sobre la cabeza: se sale hacia fuera, se sube y se vuelve a agarrar por encima. */
  function around(x, y, z) {
    const l = Math.hypot(C.n.x, C.n.z) || 1, nx = C.n.x / l, nz = C.n.z / l; for (const e of [0.55, 0.85, 1.15]) { if (H.cast(x, y, z, nx, 0, nz, e + 0.25)) return null; for (const k of [0.95, 1.35, 1.75]) { if (H.cast(x + nx * e, y, z + nz * e, 0, 1, 0, k + 0.3, false)) break; const q = H.cast(x + nx * e, y + k, z + nz * e, -nx, 0, -nz, e + 0.55); if (q && q.d > GAP - 0.02 && SURF[q.m].ok && q.ny > -0.35 && q.nx * nx + q.nz * nz > 0.3) return q; } } return null;
  }

  /* ---------- Trepar ---------- */
  function wall(dt, J) {
    const f = SURF[C.m], a = wrapAngle(cam.yaw - face()), flip = Math.cos(a) < -0.25 ? -1 : 1, run = J.sprint && C.grip > 12, k = f.v * (run ? 1.6 : 1) * (ctx.life.slow || 1), ix = Math.abs(J.x) < 0.16 ? 0 : J.x * flip, iy = Math.abs(J.y) < 0.16 ? 0 : J.y; C.vx = damp(C.vx, ix * 0.95 * k, 9, dt); C.vy = damp(C.vy, iy * (iy > 0 ? 1.02 : 1.35) * k, 9, dt); const sp = Math.hypot(C.vx, C.vy), n = C.n, u = C.u, r = C.r;
    if (!spend(dt * (sp < 0.12 ? 1.1 : run ? 6.5 : 3.1) * f.cost * (n.y < -0.1 ? 1.6 : n.y > 0.35 ? 0.55 : 1))) { C.drop('Te has soltado: no te quedaban fuerzas'); return; }
    H.gather(p.x, p.y + 1, p.z, 4.6); a4.copy(p).addScaledVector(u, CH); const c0 = a4;
    if (Math.abs(C.vx) > 0.03) { const s = Math.sign(C.vx), q = H.cast(c0.x, c0.y, c0.z, r.x * s, 0, r.z * s, 0.3 + Math.abs(C.vx) * dt); if (q && q.nx * r.x * s + q.nz * r.z * s < -0.3) { if (SURF[q.m].ok && q.ny < 0.7) { turn({ ...q }, true); return; } C.vx = 0; } }
    if (C.vy > 0.02) { // hacia arriba: borde, alero o techo
      if ((C.tick = !C.tick)) { const L = up(p.y + 1.15, p.y + 2.1); if (L && L.y - p.y < 2) { if (L.room) { spend(5); mantle(L); } else if (L.y - p.y < HANG + 0.06) { C.E.set(L.x, L.y, L.z); C.n.set(L.nx, 0, L.nz); basis(); C.mode = 'hang'; } return; } }
      const roof = H.tops(p.x, p.z, p.y + 1.45, p.y + 2.12), solid = H.cast(c0.x, c0.y + 0.4, c0.z, 0, 1, 0, 0.42, false); if (roof.length || (solid && solid.ny < -0.3)) { const L = roof.length ? under(p.y + 1.3, p.y + 2.3, n) : null; if (L) { spend(8); toLedge(L, 0.5, V(n.x * 0.55, -0.1, n.z * 0.55)); return; } const q = C.grip > 9 && around(c0.x, c0.y, c0.z); if (q) { spend(7); lunge({ ...q }); return; } C.vy = Math.min(0, C.vy); }
    }
    a1.copy(p).addScaledVector(r, C.vx * dt).addScaledVector(u, C.vy * dt); const q = probe(a1, n, u, r);
    if (!q || !SURF[C.pm].ok) { if (Math.abs(C.vx) > 0.03 && Math.abs(C.vx) >= Math.abs(C.vy) * 0.6 && corner(Math.sign(C.vx))) return; if (C.vy > 0.02) { const L = up(p.y + 0.6, p.y + 2.2), K = L?.room ? L : crest(); if (K) { spend(3); mantle(K); return; } } const only = (vx, vy) => { a1.copy(p).addScaledVector(r, vx * dt).addScaledVector(u, vy * dt); const t = probe(a1, n, u, r); if (!t || !SURF[C.pm].ok) return false; C.vx = vx; C.vy = vy; p.copy(a1); n.lerp(t, 0.12).normalize(); basis(); return true; }; if (!(Math.abs(C.vx) > 0.03 && Math.abs(C.vy) > 0.03 && (only(C.vx, 0) || only(0, C.vy)))) C.vx = C.vy = 0; }
    else { p.copy(a1); const w = 1 - Math.exp(-(C.soft ? 7 : 11) * dt); n.lerp(q, w).normalize(); C.m = C.pm; basis(); p.addScaledVector(n, clamp(GAP - C.gap, -1.6 * dt, 1.6 * dt) + (C.gap < 0.2 ? 0.2 - C.gap : 0)); }
    const fl = surfaceY(p.x, p.z, p.y + 0.35); if (p.y <= fl + 0.02) { if (C.vy < -0.05 || p.y < fl - 0.05) { land(fl); p.addScaledVector(n, 0.05); return; } p.y = fl + 0.02; } if (n.y > 0.74) { land(surfaceY(p.x, p.z, p.y + 0.8)); return; }
    limbs.free = damp(limbs.free, 0, 8, dt); limbs.lean = damp(limbs.lean, 0, 8, dt); limbs.dy = damp(limbs.dy, 0.05, 8, dt); limbs.update(dt, p, n, u, r, C.vx, C.vy, null, touch);
  }
  const touch = (l) => { if (l.hand) { sound('grab', { k: 0.35, m: SURF[C.m].s, soft: true }); if (Math.random() < 0.3) ctx.fx?.chips?.(l.w.x, l.w.y, l.w.z, 0x8a857a, 2); } };
  /** Normal media de la pared alrededor del pecho. Deja en C.gap la distancia y en C.pm el material. */
  const nn = V(); function probe(q, n, u, r) { nn.set(0, 0, 0); let c = 0, g = 0; C.soft = false; for (const [x, y, w] of [[0, CH, 2], [-0.2, CH + 0.25, 1], [0.2, CH + 0.25, 1], [0, 0.55, 1]]) { a2.copy(q).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(n, 0.55); const t = H.cast(a2.x, a2.y, a2.z, -n.x, -n.y, -n.z, 1.35); if (!t || t.nx * n.x + t.ny * n.y + t.nz * n.z < 0.35) { if (y === CH) return null; continue; } if (t.q.k >= 2) C.soft = true; if (y === CH) { C.pm = t.m; C.gap = t.d - 0.55; } nn.x += t.nx * w; nn.y += t.ny * w; nn.z += t.nz * w; c += w; g += t.d * w; } if (!c) return null; if (C.soft) C.gap = g / c - 0.55; nn.normalize(); if (nn.y < -0.5) return null; return nn; }
  /** Esquina hacia dentro (gira en el sitio) o hacia fuera (rodea el canto). */
  function turn(q, inner) { const n = V(q.nx, q.ny, q.nz), u = V(0, 1).addScaledVector(n, -n.y).normalize(), to = V(q.x, q.y, q.z).addScaledVector(n, GAP).addScaledVector(u, -CH), m = q.m; if (inner) to.addScaledVector(C.n, Math.max(0, 0.02)); const o = V().copy(C.n).add(n).normalize().multiplyScalar(inner ? 0 : 0.34), mode = C.mode, E = q.E; go('turn', inner ? 0.3 : 0.46, n, arc(E ? hangAt(E) : to, o), () => { C.mode = mode; C.n.copy(n); basis(); if (E) C.E.set(E.x, E.y, E.z); else C.m = m; }, () => { limbs.update(1 / 60, p, C.n, C.u, C.r, 0, 0, E && C.move.t > 0.5 ? a3.set(E.x, E.y, E.z).clone() : null, null); }); }
  function corner(s) { const X = p.x + C.u.x * CH + C.r.x * s * 0.62 - C.n.x * (GAP + 0.32), Y = p.y + C.u.y * CH, Z = p.z + C.u.z * CH + C.r.z * s * 0.62 - C.n.z * (GAP + 0.32), q = H.cast(X, Y, Z, -C.r.x * s, 0, -C.r.z * s, 1.1); if (!q || !SURF[q.m].ok || q.nx * C.r.x * s + q.nz * C.r.z * s < 0.25 || H.inside(q.x + q.nx * GAP, q.y, q.z + q.nz * GAP)) return false; spend(1.5); turn({ ...q }, false); return true; }

  /* ---------- Colgado de un borde ---------- */
  function hang(dt, J) {
    const a = wrapAngle(cam.yaw - face()), flip = Math.cos(a) < -0.25 ? -1 : 1, run = J.sprint && C.grip > 12, ix = Math.abs(J.x) < 0.2 ? 0 : J.x * flip; C.vx = damp(C.vx, ix * (run ? 1.45 : 0.9), 10, dt); C.vy = 0; const n = C.n, r = C.r, E = C.E; H.gather(p.x, p.y + 1, p.z, 4.6);
    const w = H.cast(p.x + n.x * 0.2, p.y + 0.4, p.z + n.z * 0.2, -n.x, 0, -n.z, 0.95); C.braced = !!w; if (!spend(dt * (Math.abs(C.vx) < 0.1 ? (w ? 1.1 : 1.7) : run ? 5.2 : w ? 2.7 : 3.4))) { C.drop('Te has soltado: no te quedaban fuerzas'); return; }
    if (Math.abs(C.vx) > 0.03) { const s = Math.sign(C.vx), X = p.x + r.x * C.vx * dt, Z = p.z + r.z * C.vx * dt, side = H.cast(p.x, p.y + 1.25, p.z, r.x * s, 0, r.z * s, 0.32); let L = null; if (!side) { for (const q of H.ledges(X, p.y, Z, -n.x, -n.z, GAP + 0.45, E.y - 0.36, E.y + 0.36)) if (!L || Math.abs(q.y - E.y) < Math.abs(L.y - E.y)) L = q; }
      if (L && L.nx * n.x + L.nz * n.z > 0.5) { E.set(L.x, L.y, L.z); n.lerp(a1.set(L.nx, 0, L.nz), 1 - Math.exp(-12 * dt)).normalize(); basis(); }
      else { const q = side && side.nx * r.x * s + side.nz * r.z * s < -0.4 ? H.ledges(p.x, p.y, p.z, -side.nx, -side.nz, 0.9, E.y - 0.36, E.y + 0.36)[0] : !side && H.ledges(E.x + r.x * s * 0.52 - n.x * 0.34, p.y, E.z + r.z * s * 0.52 - n.z * 0.34, -r.x * s, -r.z * s, 0.95, E.y - 0.36, E.y + 0.36)[0]; if (q && q.nx * n.x + q.nz * n.z < 0.8) { turn({ nx: q.nx, ny: 0, nz: q.nz, x: q.x, y: q.y - 0.74, z: q.z, m: C.m, E: { ...q } }, !!side); return; } C.vx = 0; } }
    a1.set(E.x + n.x * GAP, E.y - HANG, E.z + n.z * GAP); a2.copy(r).multiplyScalar(C.vx * dt); p.add(a2); a2.copy(a1).sub(p); const along = a2.dot(r); a2.addScaledVector(r, -along); p.addScaledVector(a2, 1 - Math.exp(-14 * dt)); a3.copy(p).sub(E).dot(r); E.addScaledVector(r, a3.copy(p).sub(E).dot(r));
    C.held = J.y > 0.5 || J.y < -0.5 ? (C.held || 0) + dt : 0; if (C.held > 0.14) { if (J.y > 0) { const L = up(E.y - 0.3, E.y + 0.3); if (L?.room) { if (spend(6)) mantle(L); return; } C.held = -0.6; } else { const c = H.cast(p.x + n.x * 0.4, p.y + CH - 0.2, p.z + n.z * 0.4, -n.x, 0, -n.z, 1.3); if (c && SURF[c.m].ok) { C.mode = 'wall'; C.m = c.m; C.held = 0; limbs.reset(); return; } const fl = surfaceY(p.x, p.z, p.y + 0.3); if (p.y - fl < 1.2) { off(0, -0.5, 0); return; } if (!C.toldDrop) { C.toldDrop = true; say('Para soltarte, pulsa esquivar'); } C.held = -0.6; } }
    limbs.free = damp(limbs.free, C.braced ? 0 : 1, 7, dt); limbs.lean = damp(limbs.lean, 0, 8, dt); limbs.dy = damp(limbs.dy, 0, 8, dt); limbs.update(dt, p, n, C.u, r, C.vx, 0, E, touch);
  }
  /** Descolgarse por un borde: se pisa arriba y se acaba colgado, de cara a la pared. */
  function edgeAhead() { const yaw = h.yaw, dx = Math.sin(yaw), dz = Math.cos(yaw); for (let k = 0.1; k < 0.95; k += 0.09) { if (H.tops(p.x + dx * k, p.z + dz * k, p.y - 1.6, p.y + 0.6).length) continue; const L = H.ledges(p.x + dx * (k + 0.05), p.y, p.z + dz * (k + 0.05), -dx, -dz, 0.4, p.y - 0.6, p.y + 0.5)[0]; if (!L || H.inside(L.x + L.nx * 0.36, L.y - 1, L.z + L.nz * 0.36) || surfaceY(L.x + L.nx * 0.4, L.z + L.nz * 0.4, L.y - 1.7) > L.y - 1.75) return null; return { ...L }; } return null; }
  function lower(L) { const n = V(L.nx, 0, L.nz), e = V(L.x, L.y, L.z), p0 = p.clone(), to = hangAt(L), y = p.y; C.n.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); basis(); limbs.reset(); go('lower', 0.85, n, (k, q) => { const a = smooth(0, 0.55, k), b = smooth(0.35, 1, k); q.set(lerp(p0.x, to.x, a), lerp(y, to.y, b), lerp(p0.z, to.z, a)); }, () => { C.mode = 'hang'; C.E.copy(e); C.n.copy(n); basis(); C.vx = 0; sound('grab', { k: 1 }); }, (k) => { hands(e, n, smooth(0.15, 0.5, k)); limbs.lean = 0.9 * Math.sin(k * Math.PI); limbs.free = smooth(0.4, 0.8, k); limbs.dy = 0.2 * Math.sin(k * Math.PI); }); }

  /* ---------- Cuerdas, cadenas y tirolinas ---------- */
  const ropes = () => ctx.ropes?.list || [];
  function ropeNear(d) { let b = null, bd = d; for (const R of ropes()) { if (R.b) { const e = Math.hypot(R.a[0] - p.x, R.a[2] - p.z); if (e < bd + 0.6 && Math.abs(R.a[1] - 2 - p.y) < 1.5) { bd = e; b = { t: 'zip', Z: R }; } continue; } const top = R.a[1], bot = top - R.len, e = Math.hypot(R.a[0] - p.x, R.a[2] - p.z); if (e < bd && p.y + 2 > bot && p.y + 1 < top) { bd = e; b = { t: 'rope', R }; } } return b; }
  function take(R) { const s = clamp(R.a[1] - p.y - 1.72, 0.4, R.len - 0.2); C.rope = R; R.s = s; R.wx = p.x - R.a[0]; R.wz = p.z - R.a[2]; const l = Math.hypot(R.wx, R.wz), m = Math.min(1, 0.4 / (l || 1)); R.wx *= m; R.wz *= m; R.vx = h.vel.x * 0.8; R.vz = h.vel.z * 0.8; C.mode = 'rope'; C.vy = 0; C.n.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); basis(); limbs.reset(); h.ground = false; sound('grab', { k: 0.9 }); }
  function rope(dt, J) {
    const R = C.rope, L = R.s + 1.2, yaw = heading(J), mag = Math.hypot(J.x, J.y), up2 = J.y; C.vy = damp(C.vy, (Math.abs(up2) > 0.3 && Math.abs(up2) > Math.abs(J.x) ? up2 : 0) * (up2 < 0 ? 2.8 : 1.35) * (J.sprint ? 1.5 : 1), 8, dt); if (!spend(dt * (Math.abs(C.vy) < 0.1 ? 1.1 : C.vy > 0 ? 3.6 : 0.8))) { C.drop('Se te ha escapado la cuerda'); return; }
    const side = Math.abs(J.x) > 0.35 ? J.x : 0, rx = -Math.cos(cam.yaw) * side, rz = Math.sin(cam.yaw) * side, g = 9.8 / L; R.vx += (-g * R.wx - 0.32 * R.vx + rx * 2.6) * dt; R.vz += (-g * R.wz - 0.32 * R.vz + rz * 2.6) * dt; R.wx += R.vx * dt; R.wz += R.vz * dt; const w = Math.hypot(R.wx, R.wz), mx = L * 0.62; if (w > mx) { R.wx *= mx / w; R.wz *= mx / w; R.vx *= 0.7; R.vz *= 0.7; }
    R.s = clamp(R.s - C.vy * dt, 0.3, R.len - 0.15); const q = Math.hypot(R.wx, R.wz) / L, c = Math.sqrt(Math.max(0.1, 1 - q * q)), D = R.s + 1.72, X = R.a[0] + (R.wx / L) * D, Z = R.a[2] + (R.wz / L) * D; p.set(X, R.a[1] - c * D, Z); R.used = 0.4;
    if (mag > 0.3 && Math.abs(up2) > 0.3) C.n.lerp(a1.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)), 1 - Math.exp(-4 * dt)).normalize(); basis(); void yaw; const fl = surfaceY(p.x, p.z, p.y + 0.4); if (p.y < fl) { p.y = fl; if (C.vy < -0.1) { land(fl); return; } } if (R.s <= 0.42 && C.vy > 0.05 && R.top) { H.gather(p.x, p.y + 1, p.z, 4.6, true); const [x, y, z] = R.top, l = Math.hypot(x - p.x, z - p.z) || 1, nx = -(x - p.x) / l, nz = -(z - p.z) / l; C.n.set(nx, 0, nz); mantle({ x: x + nx * 0.44, y, z: z + nz * 0.44, nx, nz, room: 2 }); return; }
    a2.set(R.a[0], R.a[1], R.a[2]).sub(p).normalize(); C.cyc = (C.cyc || 0) + C.vy * dt * 1.5; for (const l of limbs.L) { const f = ((C.cyc + (l.k > 0 ? 0 : 0.5)) % 1 + 1) % 1, slide = f < 0.5 ? f * 2 : 2 - f * 2, y = l.hand ? 1.62 + 0.3 * slide : 0.34 + 0.3 * slide; l.w.copy(p).addScaledVector(a2, y).addScaledVector(C.n, -0.03).addScaledVector(C.r, -l.k * (l.hand ? 0.02 : 0.05)); l.on = true; l.a = -1; } limbs.free = 0; limbs.lean = damp(limbs.lean, 0.05, 6, dt); limbs.dy = 0.16; limbs.sx = 0; limbs.tw = 0;
  }
  function ride(Z) { const [x, y, z] = Z.a, [X, Y, W] = Z.b, l = Math.hypot(X - x, Y - y, W - z); Z.l = l; Z.dx = (X - x) / l; Z.dy = (Y - y) / l; Z.dz = (W - z) / l; Z.v = 2.5; Z.k = 0.02; C.zip = Z; C.n.set(-Z.dx, 0, -Z.dz).normalize(); basis(); limbs.reset(); const to = V(x + Z.dx * 0.6, y + Z.dy * 0.6 - 2.02, z + Z.dz * 0.6); go('grab', 0.3, C.n.clone(), arc(to, V(0, 0.3, 0)), () => { C.mode = 'zip'; sound('grab', { k: 1 }); }, (k) => { zipHands(Z, k); }); }
  const zipHands = (Z, s) => { for (const l of limbs.L) { if (l.hand) { a1.set(p.x - l.k * C.r.x * 0.12, p.y + 2.0, p.z - l.k * C.r.z * 0.12); if (!l.on) l.w.copy(a1); l.w.lerp(a1, s < 1 ? 0.4 : 1); } l.on = true; l.a = -1; } limbs.free = 1; limbs.lean = 0.12; limbs.dy = 0; void Z; };
  function zip(dt) { const Z = C.zip, sag = (k) => -Math.sin(k * Math.PI) * Z.l * 0.022; Z.v = clamp(Z.v + (-Z.dy * 9.8 * 0.72 - 0.012 * Z.v * Z.v - 0.25) * dt, 1.5, 17); Z.k += (Z.v * dt) / Z.l; const k = Math.min(1, Z.k), d = k * Z.l; p.set(Z.a[0] + Z.dx * d, Z.a[1] + Z.dy * d + sag(k) - 2.02, Z.a[2] + Z.dz * d); Z.on = k; zipHands(Z, 1); limbs.lean = 0.12 + Z.v * 0.02; if ((C.whir = (C.whir || 0) - dt) < 0) { C.whir = 0.16; sound('zip', { k: Z.v / 17 }); } const fl = surfaceY(p.x, p.z, p.y + 0.6); if (k >= 0.985 || p.y < fl + 0.05) { const v = Z.v; off(Z.dx * v * 0.45, 0.5, Z.dz * v * 0.45); if (p.y < fl) p.y = fl; } }

  /* ---------- Cada paso ---------- */
  /** Devuelve true si la escalada se ocupa del cuerpo en este paso. */
  C.update = (dt, J) => {
    C.lock = Math.max(0, C.lock - dt); C.cool = Math.max(0, C.cool - dt); C.idle = (C.idle || 0) + dt; if (h.ride || h.free) { if (C.mode) off(); C.hint = null; C.grip = 100; return false; } C.tired = C.grip < 8 ? 3 : C.grip < 25 ? 2 : C.grip < 55 ? 1 : 0; if (C.grip > 45) C.warned = false;
    if (C.mode) { C.hint = null; h.crouch = false; h.speed = Math.hypot(C.vx, C.vy); h.vel.set(0, 0, 0); h.ground = false; h.fall = 0; h.swimming = false; h.running = false; h.turn = 0; h.still = 0; h.slide = 0; if (C.mode === 'move') { const M = C.move; M.t = Math.min(1, M.t + dt / M.T); const k = M.t; M.path(M.kind === 'mantle' || M.kind === 'vault' || M.kind === 'lower' ? k : ease(k), p); C.n.lerpVectors(M.n0, M.n1, ease(k)); if (C.n.lengthSq() < 0.05) C.n.set(M.n1.z, 0, -M.n1.x); C.n.normalize(); basis(); M.pose?.(k); if (k >= 1) M.end(); } else if (C.mode === 'wall') wall(dt, J); else if (C.mode === 'hang') hang(dt, J); else if (C.mode === 'rope') rope(dt, J); else if (C.mode === 'zip') zip(dt); if (C.mode) h.yaw = face(); if (p.y < WATER - 1.1 && C.mode) off(); return true; }
    if (h.ground) { if (C.idle > 0.5) C.grip = Math.min(100, C.grip + dt * (h.still > 0.3 ? 30 : 20)); const mag = Math.hypot(J.x, J.y); if ((C.scan = (C.scan || 0) - dt) < 0) { C.scan = mag > 0.2 ? 0.1 : 0.22; C.hint = h.roll > 0 || h.sit || h.lie ? null : C.look(J); C.edge = h.speed < 1.2 && !h.roll && !env.inside && !h.swimming ? edgeAhead() : null; } if (J.sprint && mag > 0.6 && C.hint && h.speed > 4.6 && ctx.set?.parkour !== false && (C.hint.t === 'vault' || (C.hint.t === 'mantle' && C.hint.L.y - p.y < 1.4)) && C.hint.L.k < 0.62) { C.press(J); return !!C.mode; } return false; }
    C.hint = C.edge = null; if (C.cool > 0 || C.lock > 0 || h.swimming || env.inside || C.grip < 6 || h.roll > 0) return false; return grabAir(dt, J);
  };
  /** En el aire: un borde o una pared al alcance se intenta agarrar si se empuja hacia allí o se mantiene saltar. */
  function grabAir(dt, J) {
    const mag = Math.hypot(J.x, J.y); if (mag < 0.25 && !J.up) return false; const yaw = heading(J), dx = Math.sin(yaw), dz = Math.cos(yaw), v = h.vel.y; H.gather(p.x, p.y + 1, p.z, 4.6); const R = ropeNear(0.62); if (R?.t === 'rope' && R.R !== C.lastRope) { take(R.R); return true; }
    if (v < 3.2) for (const L of H.ledges(p.x, p.y, p.z, dx, dz, 0.8, p.y + 0.5, p.y + 2.25)) { const y = L.y - p.y; if (y < 1.35) { if (v < 1.5 && L.room && L.k < 0.55) { spend(3); mantle(L, true); return true; } continue; } if (y > HANG + 0.32) continue; if (!hangs(L)) { if (L.room && v < 2 && L.k < 0.6) { spend(4); mantle(L, true); return true; } continue; } if (!hold(v)) return false; toLedge(L, 0.17, V(), true); return true; }
    if (mag > 0.45) { const c = H.cast(p.x, p.y + CH, p.z, dx, 0, dz, 0.72); if (c && SURF[c.m].ok && c.nx * dx + c.nz * dz < -0.5 && c.ny < 0.7 && hold(v)) { toWall({ ...c }, 0.17); return true; } } void dt; return false;
  }
  /** Frenar una caída con las manos cansa; por encima de cierta velocidad es imposible. */
  const hold = (v) => { if (v > -9) return true; const k = (-v - 9) * 4.2; if (C.grip < k + 8) { C.lock = 0.4; return false; } spend(k); h.cam.shake = Math.max(h.cam.shake, 0.5); sound('slip'); return true; };
  C.actions = (add) => { if (C.edge && !C.mode && h.ground) add(5.5, 0, 'Descolgarse', 'down', () => { const L = edgeAhead(); if (L) lower(L); }); };
  /** Deja en q el giro del cuerpo pegado a la pared. */
  C.pose = (q) => { a1.copy(C.u).lerp(UP, 0.25).normalize(); a2.copy(C.r).negate(); a3.crossVectors(a2, a1).normalize(); if (C.mode === 'rope') { const R = C.rope, L = R.s + 1.2; a1.set(-R.wx / L, 1, -R.wz / L).normalize(); a3.crossVectors(a2, a1).normalize(); a2.crossVectors(a1, a3); } m1.makeBasis(a2, a1, a3); return q.setFromRotationMatrix(m1); };
  return C;
}
