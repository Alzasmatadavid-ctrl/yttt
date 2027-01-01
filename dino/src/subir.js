import * as THREE from 'three';
import { WATER, clamp, lerp, smooth, surfaceY, wrapAngle } from './util.js';
import { createClimber } from './climb.js';
import { env } from './env.js';

/* Subir a una montura y bajar de ella. El contorno se mide sobre el cuerpo tal y como está en ese momento (patas, alas plegadas, postura),
   así que se trepa por donde de verdad hay sitio. Lo usan dragones y animales. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CELL = 0.2, UP = V(0, 1), m1 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();
const E = new Float32Array(16);
let buf = new Float32Array(0);

/** Vértices del cuerpo, ya posados, en [a lo largo, hacia fuera, altura]. side: 1 izquierda, -1 derecha. */
function posed(D, side) {
  const M = D.d || D.M, root = M.root, out = []; root.updateWorldMatrix(true, true); const s = Math.sin(D.yaw), c = Math.cos(D.yaw), zs = (M.H.seat || [0, 0, 0])[2], k = D.size || 1, low = Object.keys(M.meshes).filter((n) => /1$|^lo$/.test(n)), names = low.length ? low : Object.keys(M.meshes).filter((n) => n !== 'fur');
  for (const n of names) {
    const mesh = M.meshes[n], G = mesh.geometry, P = G.attributes.position, I = G.attributes.skinIndex, W = G.attributes.skinWeight, sk = mesh.skeleton, B = sk.bones, L = []; for (let i = 0; i < B.length; i++) { m1.multiplyMatrices(B[i].matrixWorld, sk.boneInverses[i]); L.push(m1.elements.slice()); } const body = /^(body|lo|hi)/.test(n);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (body && Math.abs(z - zs) * k > 2.6) continue; let X = 0, Y = 0, Z = 0; for (let j = 0; j < 4; j++) { const w = W.getComponent(i, j); if (w < 0.01) continue; const e = L[I.getComponent(i, j)]; if (!e) continue; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } X -= D.pos.x; Z -= D.pos.z; out.push(X * s + Z * c, (X * c - Z * s) * side, Y); }
  }
  void E; void buf; return out;
}
/** Elige el corte más fácil cerca de la silla y devuelve cuánto sobresale el cuerpo a cada altura. */
function outline(D, side, along, y0, top) {
  const P = posed(D, side), n = Math.max(2, Math.ceil((top - y0) / CELL) + 2); let best = null;
  for (const o of [0, 0.35, 0.7, 1.1, -0.35, -0.7]) { const z = along + o * Math.min(1.3, D.size || 1), X = new Float32Array(n).fill(-9); for (let i = 0; i < P.length; i += 3) { if (Math.abs(P[i] - z) > 0.36) continue; const b = Math.floor((P[i + 2] - y0) / CELL); if (b >= 0 && b < n && P[i + 1] > X[b]) X[b] = P[i + 1]; } let cost = Math.abs(o) * 0.22, m = 0; for (let b = 1; b < n - 1; b++) m = Math.max(m, X[b]); cost += m; if (!best || cost < best.cost) best = { cost, z, X }; }
  const X = best.X; let last = 0.25; for (let b = n - 1; b >= 0; b--) { if (X[b] < 0.05) X[b] = Math.max(0.05, last * (b < n / 2 ? 1 : 0.9)); last = X[b]; } return { z: best.z, X, y0, n, at(y) { const t = clamp((y - y0) / CELL - 0.5, 0, n - 1.001), i = Math.floor(t); return lerp(X[i], X[i + 1], t - i); }, max(a, b) { let m = 0; for (let i = Math.max(0, Math.floor((a - y0) / CELL)); i <= Math.min(n - 1, Math.floor((b - y0) / CELL)); i++) m = Math.max(m, X[i]); return m; } };
}

export function createBoarding(ctx, h) {
  const B = { on: false, off: false, mode: 0, vy: 0, tilt: 0, k: 0 }; let D = null, O = null, f = V(), u = V(), side = 1;
  /* La «pared» que ven manos y pies es el costado del animal. */
  const wall = { tops: () => [], cast(x, y, z, dx, dy, dz, max) { if (!O || !D) return null; const b = (x - D.pos.x) * u.x + (z - D.pos.z) * u.z, db = dx * u.x + dz * u.z; if (db > -0.15 || y > O.y0 + O.n * CELL) return null; const w = O.at(y), d = (b - w) / -db; if (d < 0 || d > max) return null; const g = clamp((O.at(y + 0.2) - O.at(y - 0.2)) / 0.4, -0.9, 0.9), l = Math.hypot(1, g); return { d, x: x + dx * d, y: y + dy * d, z: z + dz * d, nx: u.x / l, ny: -g / l, nz: u.z / l, m: 17 }; } };
  const G = createClimber(wall), axes = () => { f.set(Math.sin(D.yaw), 0, Math.cos(D.yaw)); u.set(Math.cos(D.yaw), 0, -Math.sin(D.yaw)).multiplyScalar(side); }, place = (a, b, y, out) => out.set(D.pos.x + f.x * a + u.x * b, y, D.pos.z + f.z * a + u.z * b), local = (p) => { const x = p.x - D.pos.x, z = p.z - D.pos.z; return [x * f.x + z * f.z, x * u.x + z * u.z]; };
  const measure = () => { D.seat(a1, q1); const [a] = local(a1); B.seat = a1.y; O = outline(D, side, a, B.floor, Math.max(B.floor + 0.8, a1.y + 0.9)); };
  /** Cerca del animal y con los pies en el suelo: se sube de verdad. Si no, el salto corto de siempre. */
  B.start = (d) => {
    D = d; B.on = B.off = false; if (D.mode === 'fly' || D.mode === 'swim' || D.swim || h.swimming || env.inside || !(D.d || D.M)?.meshes) return false; side = 1; axes(); side = local(h.pos)[1] >= 0 ? 1 : -1; axes(); B.floor = surfaceY(h.pos.x, h.pos.z, h.pos.y + 0.5); if (Math.abs(B.floor - D.pos.y) > 2.2) return false; D.seat(a1, q1); if (h.pos.distanceTo(a1) < 1.5 || h.pos.y > a1.y - 0.5) return false;
    try { measure(); } catch (e) { console.warn('subir', e.message); return false; } const [a, b] = local(h.pos), out = O.max(B.floor, B.floor + 1.7) + 0.42; B.pts = [[a, Math.max(b, Math.abs(a - O.z) > 0.9 ? out + 0.25 : b)], [O.z, out]]; let L = 0, x = a, z = b; for (const p of B.pts) { L += Math.hypot(p[0] - x, p[1] - z); [x, z] = p; } B.v = clamp(L / 1.5, 3.2, 7.5); B.on = true; B.st = 'walk'; B.t = 0; B.m = 0.6; B.y = h.pos.y; G.limbs.reset(); G.mode = 0; return true;
  };
  B.stop = () => { B.on = B.off = false; B.mode = 0; };
  const face = (rate, dt, yaw) => { h.yaw = wrapAngle(h.yaw + clamp(wrapAngle(yaw - h.yaw) * rate, -14, 14) * dt); }, climbY = () => Math.atan2(-u.x, -u.z);
  /** Un paso de la subida. Deja h.pos en su sitio y devuelve cómo hay que dibujar el cuerpo. */
  B.step = (dt, root) => {
    const p = h.pos; axes(); B.t += dt; B.mode = 0; D.seat(a1, q1); a3.copy(a1).addScaledVector(a2.set(0, 1, 0).applyQuaternion(q1), -0.06 + (D.tackUp || 0));
    if (B.st === 'walk') {
      const [tx, tz] = B.pts[0]; place(tx, tz, 0, a2); const dx = a2.x - p.x, dz = a2.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, B.v * dt); if (d > 1e-3) { p.x += (dx / d) * s; p.z += (dz / d) * s; } p.y = surfaceY(p.x, p.z, p.y + 0.6); h.speed = d > 0.05 ? B.v : 0; face(14, dt, B.pts.length > 1 || d > 0.5 ? Math.atan2(dx, dz) : climbY()); root.position.copy(p); root.rotation.set(0, h.yaw, 0);
      if (d - s < 0.12) { B.pts.shift(); if (!B.pts.length) { B.floor = p.y; measure(); B.y = p.y; B.t = 0; B.top = B.seat - (B.seat - B.floor > 2.1 ? 0.8 : 0.95); B.st = B.top > B.floor + 0.2 ? 'climb' : 'swing'; h.speed = 0; if (B.st === 'swing') swing(root); else ctx.sound?.('grab', { k: 0.8, m: 'cloth' }); } } if (B.t > 4) { B.on = false; }
      return { mode: 'foot', speed: h.speed };
    }
    if (B.st === 'climb') {
      if ((B.m -= dt) < 0) { B.m = 0.45; measure(); B.top = B.seat - (B.seat - B.floor > 2.1 ? 0.8 : 0.95); } const v = (B.top - B.floor > 2.5 ? 2.3 : 1.7) * smooth(0, 0.25, B.t); B.y = Math.min(B.top, B.y + v * dt); const w = O.max(B.y + 0.15, B.y + 1.35), out = Math.max(w + 0.3, O.at(B.y + 1.2) + 0.3); B.b = B.b === undefined || B.t < dt * 1.5 ? local(p)[1] : lerp(B.b, out, 1 - Math.exp(-7 * dt)); const [a] = local(p); place(lerp(a, O.z, 1 - Math.exp(-6 * dt)), B.b, B.y, p); face(12, dt, climbY()); const g = clamp(-(O.at(B.y + 1.5) - O.at(B.y + 0.2)) / 1.3, -0.25, 0.55);
      B.mode = 6; B.vy = v; B.tilt = g / Math.hypot(1, g); G.update(dt, p, h.yaw, 6, { vy: v, tilt: B.tilt }, root.quaternion); root.position.copy(p); if ((B.snd = (B.snd || 0) - dt) < 0) { B.snd = 0.34; ctx.sound?.('grab', { k: 0.45, m: 'cloth' }); } if (B.y >= B.top - 0.02 || B.t > 6) swing(root); return { mode: 'climb', climb: G.limbs, hands: { l: G.limbs.hl, r: G.limbs.hr } };
    }
    /* pasar la pierna y sentarse */
    const k = Math.min(1, B.t / B.T), e = smooth(0, 1, k); root.position.lerpVectors(B.p0, a3, e); root.position.y += Math.sin(e * Math.PI) * 0.34; root.quaternion.copy(B.q0).slerp(q1, smooth(0.05, 0.9, k)); p.copy(root.position); h.yaw = wrapAngle(B.y0 + wrapAngle(D.yaw - B.y0) * e); if (k >= 1) { B.on = false; h.yaw = D.yaw; h.seated?.(D); } return k < 0.3 && B.hi ? { mode: 'climb', climb: G.limbs, hands: { l: G.limbs.hl, r: G.limbs.hr } } : { mode: 'ride', soft: true };
  };
  function swing(root) { B.hi = B.st === 'climb'; B.st = 'swing'; B.t = 0; B.T = B.hi ? 0.55 : 0.6; B.p0 = root.position.clone(); B.q0 = root.quaternion.clone(); B.y0 = h.yaw; }

  /* ---------- Bajar ---------- */
  /** Se desliza por el costado que tenga sitio. Devuelve false si no hay suelo cerca. */
  B.leave = (d) => {
    D = d; B.on = B.off = false; if (D.mode === 'fly' || D.mode === 'swim' || D.swim || env.inside || !(D.d || D.M)?.meshes) return false; D.seat(a1, q1); const seat = a1.clone(); let ok = null;
    for (const s of h.side2 === -1 ? [-1, 1] : [1, -1]) { side = s; axes(); const [a] = local(seat); try { O = outline(D, side, a, D.pos.y, seat.y + 0.9); } catch { return false; } const b = O.max(D.pos.y, D.pos.y + 1.7) + 0.5, p = place(O.z, b, 0, V()); p.y = surfaceY(p.x, p.z, seat.y); if (p.y > seat.y - 0.3 || seat.y - p.y > 9 || p.y < WATER - 1) continue; ctx.holds.gather(p.x, p.y + 1, p.z, 3, true); if (ctx.holds.inside(p.x, p.y + 1, p.z)) continue; ok = { p, b }; break; } if (!ok) return false;
    B.floor = ok.p.y; B.to = ok.p; B.off = true; B.t = 0; B.p0 = seat; B.q0 = q1.clone(); B.H = seat.y - ok.p.y; B.T1 = 0.34; B.T2 = clamp(Math.sqrt(Math.max(0.1, B.H - 0.6) / 4.2), 0.16, 1.1); B.out = Math.max(O.max(seat.y - 1, seat.y + 0.3) + 0.3, 0.5); B.T1 = clamp(B.out / 3.6, 0.34, 0.75); B.yaw = climbY(); return true;
  };
  B.slide = (dt, root) => {
    const p = h.pos; B.t += dt; const k = clamp(B.t / B.T1, 0, 1), j = clamp((B.t - B.T1) / B.T2, 0, 1); q2.setFromEuler(e1.set(0, B.yaw, 0)); place(lerp(local(B.p0)[0], O.z, 0.5), B.out, B.p0.y - 0.5, a2); let mode = 'ride';
    if (j <= 0) { root.position.lerpVectors(B.p0, a2, smooth(0, 1, k)); root.position.y += Math.sin(k * Math.PI) * 0.22; root.quaternion.copy(B.q0).slerp(q2, smooth(0, 1, k)); mode = k > 0.45 ? 'air' : 'ride'; B.a = root.position.clone(); }
    else { const e = j * j, y = lerp(B.a.y, B.to.y, e), b = Math.max(O.max(y + 0.1, y + 1.4) + 0.3, lerp(B.out, 0, 0)); const [a] = local(B.a); place(lerp(a, O.z, j), lerp(local(root.position)[1], b, 1 - Math.exp(-12 * dt)), y, root.position); root.quaternion.copy(q2); mode = 'air'; }
    p.copy(root.position); h.yaw = B.yaw; h.speed = 0; B.mode = j > 0 ? 1 : 0; if (j >= 1) { B.off = false; p.y = surfaceY(p.x, p.z, p.y + 0.4); h.ground = true; h.vel.set(0, 0, 0); h.fall = 0; ctx.foot?.(4); ctx.fx?.dust?.(p.x, p.z, 0.12); } return { mode, vy: -3 };
  };
  B.tell = () => [6, 0, B.vy, B.tilt, 0, 0]; void a3; void UP; return B;
}
