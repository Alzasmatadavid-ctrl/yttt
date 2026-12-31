import { clamp, damp } from './math.js';
import { muscles, part } from './cuerpo.js';

/* La cara: mezcla de músculos para cada gesto, parpadeo, mirada y boca al hablar. Solo se recalcula lo que cambia. */
export const MOODS = {
  normal: ['Normal', { arch: 0.22, browIn: 0.12, smile: 0.06, squint: 0.2 }],
  feliz: ['Feliz', { arch: 0.4, smile: 0.85, squint: 0.35, grin: 0.25, browOut: 0.15, part: 0.35 }],
  enfadado: ['Enfadado', { arch: -0.25, browDn: 1, squint: 0.4, sneer: 0.45, press: 0.45, frown: 0.35, flare: 0.5 }],
  triste: ['Triste', { arch: 0.4, browIn: 1.4, frown: 0.65, sad: 0.35, squint: 0.15 }],
  sorprendido: ['Sorprendido', { arch: 1.1, browUpL: 0.9, browUpR: 0.9, browIn: 1.2, browOut: 0.7, wide: 0.9, open: 0.42, round: 0.2 }],
  asustado: ['Asustado', { arch: 0.9, browIn: 1.4, browUpL: 0.6, browUpR: 0.6, wide: 1, stretch: 0.7, part: 0.5, neck: 0.6 }],
  receloso: ['Receloso', { browDn: 0.45, browUpR: 0.6, squint: 0.65, press: 0.35, sneer: 0.15 }],
  cansado: ['Cansado', { blinkL: 0.42, blinkR: 0.42, browIn: 0.35, frown: 0.25, part: 0.2 }],
};
const VOWELS = [{ open: 0.55, stretch: 0.15 }, { open: 0.25, stretch: 0.5 }, { open: 0.3, round: 0.75 }, { open: 0.1, press: 0.35 }, { open: 0.18, round: 0.9, pucker: 0.4 }, { open: 0.4 }];

export function createFace(me) {
  const F = { mood: 'normal', k: 1, talk: 0, look: [0, 0], on: true }, cur = {}, goal = {}; let sets = [], blink = 1 + Math.random() * 3, bt = 0, vow = VOWELS[0], vt = 0, wait = 0, dirty = true, saccade = 1, gx = 0, gy = 0, sx = 0, sy = 0;
  /** Se llama al cambiar el cuerpo: guarda la cara en reposo. */
  F.bind = (r) => {
    sets = []; const put = (mesh, src, base, from, n) => { if (!mesh) return; const M = muscles(base), g = mesh.geometry, back = new Map(); for (let i = from; i < from + n; i++) { const v = src[i]; let l = back.get(v); if (!l) back.set(v, (l = [])); l.push(i); } const U = {}; for (const k in M) { const V = [], D = []; M[k].v.forEach((v, j) => { for (const i of back.get(v) || []) { V.push(i); D.push(M[k].d[j * 3], M[k].d[j * 3 + 1], M[k].d[j * 3 + 2]); } }); if (V.length) U[k] = [Uint16Array.from(V), Float32Array.from(D)]; } sets.push({ g, U, P0: g.attributes.position.array.slice(), skin: from === 0 && mesh === me.meshes.face }); };
    const m = me.meshes; put(m.face, r.face.src, part(r.bk), 0, r.face.src.length); { const c = r.brow.cuts; put(m.brow, r.brow.src, part(r.browK), 0, c[0]); const s = sets[sets.length - 1], two = part('lashes'); put(m.brow, r.brow.src, two, c[0], c[1]); const l = sets.pop(), gp = m.brow.geometry.attributes.position, V = [], D = []; for (let i = 0; i < c[0]; i++) { V.push(i); D.push(0, 0.0045 + 0.0055 * clamp(1 - Math.abs(gp.getX(i)) / 0.052, 0, 1), 0.0008); } s.U.arch = [Uint16Array.from(V), Float32Array.from(D)]; for (const k in l.U) { const a = s.U[k], b = l.U[k]; s.U[k] = a ? [Uint16Array.from([...a[0], ...b[0]]), Float32Array.from([...a[1], ...b[1]])] : b; } }
    if (r.fur && m.fur) put(m.fur, r.fur.src, part(r.bk), 0, r.fur.src.length);
    if (r.eyes.cuts[1]) { put(m.eyes, r.eyes.src, part('teeth'), r.eyes.cuts[0], r.eyes.cuts[1]); }
    for (const s of sets) s.V = Uint16Array.from(new Set(Object.values(s.U).flatMap((u) => [...u[0]]))); const f = sets[0]; if (f) { const mark = new Uint8Array(f.P0.length / 3); for (const v of f.V) mark[v] = 1; const I = f.g.index.array, T = []; for (let i = 0; i < I.length; i += 3) if (mark[I[i]] || mark[I[i + 1]] || mark[I[i + 2]]) T.push(I[i], I[i + 1], I[i + 2]); f.T = Uint16Array.from(T); f.N0 = f.g.attributes.normal.array.slice(); f.B0 = bumps(f, f.P0); f.mark = mark; }
    for (const k in cur) cur[k] = 0; dirty = true;
  };
  const bumps = (s, P) => { const N = new Float32Array(P.length), T = s.T; for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } } for (const v of s.V) { const k = v * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; } return N; };
  function pose() {
    for (const s of sets) {
      const A = s.g.attributes.position, P = A.array, P0 = s.P0; for (const v of s.V) { const k = v * 3; P[k] = P0[k]; P[k + 1] = P0[k + 1]; P[k + 2] = P0[k + 2]; }
      for (const u in cur) { const w = cur[u], q = s.U[u]; if (!q || Math.abs(w) < 0.004) continue; const [V, D] = q; for (let i = 0, j = 0; i < V.length; i++, j += 3) { const k = V[i] * 3; P[k] += D[j] * w; P[k + 1] += D[j + 1] * w; P[k + 2] += D[j + 2] * w; } } A.needsUpdate = true;
      if (s.T) { const B = bumps(s, P), Nn = s.g.attributes.normal, N = Nn.array; for (const v of s.V) { const k = v * 3; for (let c = 0; c < 3; c++) N[k + c] = s.N0[k + c] + B[k + c] - s.B0[k + c]; } Nn.needsUpdate = true; }
    }
  }
  /** Pone un gesto de golpe (para el creador y las fotos). */
  F.set = (mood, k = 1) => { F.mood = MOODS[mood] ? mood : 'normal'; F.k = k; };
  F.update = (dt) => {
    if (!F.on || !sets.length) return; for (const u in goal) goal[u] = 0; const M = MOODS[F.mood]?.[1] || {}; for (const u in M) goal[u] = M[u] * F.k;
    if (F.talk > 0) { F.talk -= dt; if ((vt -= dt) < 0) { vt = 0.07 + Math.random() * 0.11; vow = Math.random() < 0.16 ? {} : VOWELS[(Math.random() * VOWELS.length) | 0]; } for (const u in vow) goal[u] = Math.max(goal[u] || 0, vow[u] * 0.6); }
    if ((blink -= dt) < 0) { blink = 1.6 + Math.random() * 4.2; bt = 0.17; } if (bt > 0) { bt -= dt; const c = Math.sin(clamp(bt / 0.17, 0, 1) * Math.PI); goal.blinkL = Math.max(goal.blinkL || 0, c); goal.blinkR = Math.max(goal.blinkR || 0, c); }
    if ((saccade -= dt) < 0) { saccade = 0.5 + Math.random() * 2.2; sx = (Math.random() - 0.5) * 0.35; sy = (Math.random() - 0.5) * 0.18; } gx = damp(gx, clamp(F.look[0] + sx, -1, 1), 22, dt); gy = damp(gy, clamp(F.look[1] + sy, -1, 1), 22, dt); me.gaze?.(gx, gy);
    let ch = dirty; for (const u in goal) { const a = cur[u] || 0, fast = u[0] === 'b' && u[1] === 'l' ? 45 : F.talk > 0 ? 22 : 9; let b = damp(a, goal[u], fast, dt); if (Math.abs(b - goal[u]) < 0.004) b = goal[u]; if (Math.abs(b - a) > 0.0025) ch = true; cur[u] = b; }
    if ((wait -= dt) > 0 && !dirty) return; if (ch) { pose(); dirty = false; wait = F.slow || 0; }
  };
  /** Lleva la cara al gesto sin esperar. */
  F.snap = () => { for (const u in goal) goal[u] = 0; const M = MOODS[F.mood]?.[1] || {}; for (const u in M) goal[u] = M[u] * F.k; for (const u in cur) cur[u] = 0; for (const u in goal) cur[u] = goal[u]; pose(); };
  return F;
}
