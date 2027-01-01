import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, surfaceY } from './util.js';
import { env } from './env.js';

/* Gancho con cuerda. Desde abajo se lanza al canto que tengas delante; desde arriba se fija en el borde para bajar.
   La cuerda se queda puesta, la pueden usar los dos móviles y al recogerla el gancho vuelve a la mochila. */
const ALTO = 14.5, BAJO = 3.2, ALCANCE = 7.5, MAX = 3, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V();
export function createHook(ctx) {
  const G = { list: [], see: null }, h = ctx.hero, H = ctx.holds, save = () => ctx.save; let fly = null, scan = 0, seq = 1, say = 0, geo = null;
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a3a3d, roughness: 0.45, metalness: 0.75 });
  const iron = () => { if (geo) return geo; const P = [new THREE.CylinderGeometry(0.02, 0.024, 0.24, 7).translate(0, -0.02, 0), new THREE.TorusGeometry(0.035, 0.011, 5, 10).translate(0, 0.13, 0)]; for (let i = 0; i < 3; i++) P.push(new THREE.TorusGeometry(0.1, 0.014, 5, 9, 2.5).rotateZ(-Math.PI * 0.86).translate(0.1, -0.1, 0).rotateY((i * Math.PI * 2) / 3)); return (geo = mergeGeometries(P.map((g) => g.toNonIndexed()))); };
  const put = (o) => { const R = ctx.ropes.add({ id: 'g' + o.id, kind: 'cuerda', a: [o.x + o.nx * o.out, o.y + 0.03, o.z + o.nz * o.out], len: o.len, top: [o.x - o.nx * 0.44, o.y, o.z - o.nz * 0.44], hook: o }); const m = (o.m = new THREE.Mesh(iron(), mat)); m.position.set(o.x - o.nx * 0.08, o.y + 0.06, o.z - o.nz * 0.08); m.rotation.set(0, Math.atan2(o.nx, o.nz), 1.35); m.layers.enable(1); ctx.scene.add(m); o.R = R; G.list.push(o); return o; };
  const cut = (o) => { if (h.climb.rope === o.R) h.climb.drop(); ctx.ropes.remove((r) => r === o.R); o.m.removeFromParent(); G.list.splice(G.list.indexOf(o), 1); };
  const pack = (o) => [o.id, +o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2), +o.nx.toFixed(3), +o.nz.toFixed(3), +o.len.toFixed(2), +o.out.toFixed(2)];
  const own = () => G.list.filter((o) => !o.peer), keep = () => { save().hooks = own().map(pack); };

  /** Canto alcanzable hacia donde miras, con sitio para ponerse en pie y la cuerda colgando libre. */
  function above() {
    const p = h.pos; H.gather(p.x + Math.sin(h.yaw) * 3, p.y + 7, p.z + Math.cos(h.yaw) * 3, 10.5, true); let best = null, top = -1e9;
    for (const a of [0, 0.13, -0.13, 0.27, -0.27]) { // entre almena y almena también hay hueco: se prueba un poco a los lados
      const y = h.yaw + a, dx = Math.sin(y), dz = Math.cos(y); for (const L of H.ledges(p.x, p.y, p.z, dx, dz, ALCANCE, p.y + BAJO, p.y + ALTO)) {
        if (L.room < 2 || L.y - Math.abs(a) * 2 < top + 0.3) continue; let out = 0, len = 0; for (const o of [0.12, 0.34, 0.56]) { const X = L.x + L.nx * (o + 0.2), Z = L.z + L.nz * (o + 0.2), fl = H.under(X, Z, L.y - 0.8); if (fl > p.y + 1.7 || H.inside(X, L.y - 0.5, Z) || H.inside(X, fl + 1.2, Z)) continue; out = o; len = L.y - fl - 0.25; break; } if (!out || len < 2.4 || len > 16) continue;
        t1.set(L.x + L.nx * (out + 0.2), L.y + 0.35, L.z + L.nz * (out + 0.2)).sub(t2.set(p.x, p.y + 1.7, p.z)); const d = t1.length(); t1.multiplyScalar(1 / d); if (H.cast(t2.x, t2.y, t2.z, t1.x, t1.y, t1.z, d - 0.2, false)) continue; best = { ...L, out, len }; top = L.y - Math.abs(a) * 2;
      } } return best;
  }
  /** Borde bajo los pies con una caída que merezca cuerda. */
  function below() { const L = h.climb.edge; if (!L) return null; const X = L.x + L.nx * 0.34, Z = L.z + L.nz * 0.34; H.gather(X, h.pos.y - 5, Z, 9, true); const fl = H.under(X, Z, L.y - 1.2), d = L.y - fl; return d > BAJO ? { ...L, len: Math.min(16, d - 0.25) } : null; }
  function fix(L) { const s = save(); if (!s || !(s.bag.hook > 0)) return; if (own().length >= MAX) { const o = own()[0]; ctx.net?.hook?.('h', o.id); cut(o); s.bag.hook++; } s.bag.hook--; const o = put({ id: Math.random().toString(36).slice(2, 7) + seq++, x: L.x, y: L.y, z: L.z, nx: L.nx, nz: L.nz, len: L.len, out: L.out || 0.12 }); keep(); ctx.net?.hook?.('g', ...pack(o)); ctx.ui?.bag?.(); ctx.life.xp(2); return o; }
  G.cast = (L) => { h.face = Math.atan2(L.x - h.pos.x, L.z - h.pos.z); h.A.play('throw', 0.9); ctx.sound('swing'); fly = { L, t: -0.28, T: 0.34 + Math.hypot(L.x - h.pos.x, L.y - h.pos.y, L.z - h.pos.z) * 0.035, from: V(h.pos.x + Math.sin(h.yaw) * 0.4, h.pos.y + 1.9, h.pos.z + Math.cos(h.yaw) * 0.4), m: new THREE.Mesh(iron(), mat), R: null }; fly.m.visible = false; ctx.scene.add(fly.m); };
  G.actions = (add) => {
    const p = h.pos; if (env.inside || h.swimming || !h.ground) return; for (const o of G.list) if (!o.peer) { const d = Math.hypot(o.x - p.x, o.z - p.z), lo = o.y - o.len; if (d < 1.7 && (Math.abs(p.y - o.y) < 1 || Math.abs(p.y - lo) < 1.6)) add(3.2, d, 'Recoger gancho', 'rope', () => { ctx.net?.hook?.('h', o.id); cut(o); save().bag.hook = (save().bag.hook || 0) + 1; keep(); ctx.sound('pickup'); ctx.ui?.bag?.(); }); }
    if (!(save().bag.hook > 0) || fly) return; const e = G.see; if (!e) return; if (e.down) add(5.2, 0, `Fijar cuerda (${Math.round(e.down.len)} m)`, 'rope', () => { const L = below(); if (!L) return; h.A.play('gather', 0.7); ctx.sound('grab', { k: 0.9 }); fix(L); ctx.toast('Salta hacia la cuerda y baja con el mando'); }); else if (e.up) add(3, 0, `Lanzar gancho (${Math.round(e.up.y - p.y)} m)`, 'rope', () => { const L = above(); if (L) G.cast(L); });
  };
  /** Llega del otro móvil: se valida antes de ponerla. */
  G.remote = (peer, type, a) => {
    if (type === 'h') { const o = G.list.find((q) => q.peer === peer && q.id === a[0]); if (o) cut(o); return; } const [id, x, y, z, nx, nz, len] = a, out = clamp(+a[7] || 0.12, 0.1, 0.6); if (typeof id !== 'string' || id.length > 12 || ![x, y, z, nx, nz, len].every(Number.isFinite) || Math.abs(x) > 3100 || Math.abs(z) > 3100 || len < 2 || len > 16.5 || Math.abs(Math.hypot(nx, nz) - 1) > 0.05) return; if (G.list.some((q) => q.peer === peer && q.id === id)) return; const L = G.list.filter((q) => q.peer === peer); if (L.length >= MAX) cut(L[0]); if (y < surfaceY(x, z, -1e4) - 1 || y > surfaceY(x, z, 1e4) + 3) return; put({ id, x, y, z, nx, nz, len, out, peer });
  };
  G.part = (peer) => { for (const o of G.list.filter((q) => q.peer === peer)) cut(o); };
  G.clear = () => { for (const o of [...G.list]) cut(o); if (fly) { fly.m.removeFromParent(); fly = null; } };
  /** Al entrar en la partida se vuelven a poner las que dejaste. */
  G.load = () => { G.clear(); for (const a of save().hooks || []) { const [id, x, y, z, nx, nz, len, out = 0.12] = a; if ([x, y, z, nx, nz, len].every(Number.isFinite) && own().length < MAX) put({ id, x, y, z, nx, nz, len, out }); } };
  G.update = (dt) => {
    if (!save()) return; if ((say -= dt) < 0) { say = 9; if (ctx.net?.on) for (const o of own()) ctx.net.hook?.('g', ...pack(o)); }
    if ((scan -= dt) < 0) { scan = 0.3; G.see = null; if (save().bag.hook > 0 && !env.inside && h.ground && !h.ride && !h.climb.mode && h.still > 0.12 && !fly) { const down = below(), up = down ? null : above(); if (down || up) G.see = { down, up }; } }
    if (!fly) return; const f = fly; f.t += dt; if (f.t < 0) return; const k = clamp(f.t / f.T, 0, 1), L = f.L, x = L.x + L.nx * L.out, z = L.z + L.nz * L.out; f.m.visible = true; f.m.position.set(lerp(f.from.x, x, k), lerp(f.from.y, L.y + 0.1, k) + Math.sin(k * Math.PI) * 1.3, lerp(f.from.z, z, k)); f.m.rotation.set(f.t * 9, 0, f.t * 7); if (!f.R) f.R = ctx.ropes.add({ id: 'vuelo', kind: 'cuerda', a: f.from.toArray(), b: [x, L.y, z] }); ctx.ropes.trail(f.R, f.from, f.m.position);
    if (k >= 1) { ctx.ropes.remove((r) => r === f.R); f.m.removeFromParent(); fly = null; ctx.sound('anvil', { k: 0.5 }); ctx.sound('grab', { k: 1 }); if (fix(L)) ctx.toast('Enganchado. Acércate y salta a la cuerda'); }
  };
  return G;
}
