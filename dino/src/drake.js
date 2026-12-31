import * as THREE from 'three';
import { createDragon, PALETTES, loadDragons, hasDragon } from './dragon.js';
import { createDragonAnim } from './dragonAnim.js';
import { WATER, clamp, damp, groundY, lerp, smooth, surfaceY, wrapAngle } from './util.js';
import { inIsle } from './islands.js';
import { env } from './env.js';
import { BREATHS, FLY2, NATURE2, WILD2 } from './linajes.js';

/* Un dragón vivo: cuerpo, vuelo con peso, carácter y memoria. Sirve igual para los salvajes, para tu compañero y para las crías. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), G = 9.4, t1 = V(), t2 = V(), q1 = new THREE.Quaternion();
/** Cómo vuela cada linaje: velocidad mínima, de crucero y punta; giro, fuerza de aleteo, fondo y vida. */
export const FLY = {
  cantilero: { name: 'Cantilero', min: 10, cruise: 20, max: 58, turn: 0.72, push: 6.4, stam: 95, hp: 900, bite: 70, breath: 'smoke', r: 1.5, climbs: true, about: 'Macizo y paciente. Trepa paredes y despega en vertical.' },
  velo: { name: 'Velo', min: 8, cruise: 19, max: 54, turn: 1.05, push: 5.4, stam: 190, hp: 480, bite: 38, breath: 'gust', r: 1.2, about: 'Ligero, de alas larguísimas. Planea durante horas.' },
  fraguon: { name: 'Fraguón', min: 12, cruise: 22, max: 62, turn: 0.6, push: 6.8, stam: 80, hp: 1100, bite: 90, breath: 'fire', r: 1.7, about: 'Pecho enorme y placas gruesas. Escupe brasas.' },
  nival: { name: 'Nival', min: 9, cruise: 20, max: 54, turn: 0.82, push: 6.2, stam: 130, hp: 760, bite: 60, breath: 'frost', r: 1.4, about: 'Pelaje entre las escamas. Firme en la ventisca.' },
  marejo: { name: 'Marejo', min: 9, cruise: 20, max: 58, turn: 0.92, push: 6, stam: 120, hp: 660, bite: 55, breath: 'spray', r: 1.3, swims: true, about: 'Palmeado y veloz en el agua.' },
  tronal: { name: 'Tronal', min: 13, cruise: 28, max: 82, turn: 0.95, push: 9, stam: 110, hp: 600, bite: 55, breath: 'spark', r: 1.3, about: 'El más rápido. Busca la tormenta.' },
};
/** Qué valora cada linaje y cómo te pone a prueba. */
export const NATURE = {
  cantilero: { likes: 'meat', space: 30, virtue: { paciencia: 0.55, firmeza: 0.45 }, test: 'quieto', testText: 'Se acerca a juzgarte. No te muevas.', mood: ['Paciente', 'Territorial'], signs: 'Respeta a quien no se mueve cuando él se mueve.' },
  velo: { likes: 'fish', space: 24, virtue: { curiosidad: 0.7, paciencia: 0.3 }, test: 'juego', testText: 'Quiere jugar. Síguelo a donde se pose.', mood: ['Curioso', 'Esquivo'], signs: 'Huye de quien corre hacia él y sigue a quien se aleja.' },
  fraguon: { likes: 'meat', space: 40, virtue: { firmeza: 0.6, valor: 0.4 }, test: 'embestida', testText: 'Va a embestirte. Mírale y aguanta sin apartarte.', mood: ['Orgulloso', 'Provocador'], signs: 'Desprecia a quien le da la espalda.' },
  nival: { likes: 'fish', space: 26, virtue: { cuidado: 0.7, paciencia: 0.3 }, test: 'abrigo', testText: 'Tiene frío y no lo admite. Siéntate a su lado o enciende un fuego.', mood: ['Solitario', 'Protector'], signs: 'Se queda cerca de quien cuida a otros.' },
  marejo: { likes: 'fish', space: 24, virtue: { curiosidad: 0.4, valor: 0.6 }, test: 'nado', testText: 'Se mete en el agua y te mira. Nada junto a él.', mood: ['Juguetón', 'Celoso'], signs: 'Solo se fía de quien entra en su agua.' },
  tronal: { likes: 'meat', space: 34, virtue: { valor: 0.8, curiosidad: 0.2 }, test: 'salto', testText: 'Te mira y salta al vacío. Quiere ver si te atreves.', mood: ['Impaciente', 'Competitivo'], signs: 'No espera a nadie. Hay que saltar primero.' },
};
/** Dones que se heredan al nacer de un huevo. */
export const GIFTS = {
  alas: { n: 'Alas rápidas', f: (F) => { F.max *= 1.09; F.cruise *= 1.06; } }, fondo: { n: 'Mucho fondo', f: (F) => { F.stam *= 1.3; } }, fuerza: { n: 'Mordida fuerte', f: (F) => { F.bite *= 1.25; } }, coraza: { n: 'Escama dura', f: (F) => { F.hp *= 1.25; } }, giro: { n: 'Giro ágil', f: (F) => { F.turn *= 1.16; } }, brio: { n: 'Despegue potente', f: (F) => { F.push *= 1.12; } },
};
/** Los dragones adultos del mundo. Pocos, con nombre de lugar y territorio propio. */
export const WILD = [
  { id: 'pena', kind: 'cantilero', at: [-205, 566], R: 95, scar: true, size: 1, alias: 'El negro de la Peña', pal: { base: '#333236', back: '#1c1b1e', belly: '#544a42', mark: '#4a4640', wing: '#1b1614', glow: '#a8431f', eye: '#f2a21e' } },
  { id: 'cierzo', kind: 'cantilero', at: [160, 1330], y: 360, R: 150, size: 1.18, alias: 'Cierzo', old: true, pal: { base: '#6d6c6a', back: '#4a4a4c', belly: '#8f8676', mark: '#9a958a', horn: '#a89c86', wing: '#3f3a36', glow: '#a8703a' } },
  { id: 'galerna', kind: 'tronal', at: [690, 1830], y: 480, R: 170, size: 1.06, alias: 'Galerna' },
  { id: 'calima', kind: 'velo', at: [-1420, 660], R: 170, size: 1.05, alias: 'Calima', pal: { base: '#a9905e', back: '#7f6a44', belly: '#dcc698', mark: '#5a4626', wing: '#8a6c3c', glow: '#e0a24a', eye: '#8fd0c0' } },
  { id: 'fragua', kind: 'fraguon', at: [1900, 1120], R: 170, size: 1.12, alias: 'El de la Forja' },
  { id: 'ascua', kind: 'fraguon', at: [1480, 1440], R: 120, size: 0.92, alias: 'Ascua', pal: { base: '#7c4a26', back: '#46240f', belly: '#c08a52', wing: '#5a2a12', glow: '#f07a1e', eye: '#ffd040' } },
  { id: 'escarcha', kind: 'nival', at: [120, 2290], R: 150, size: 1.04, alias: 'Escarcha' },
  { id: 'percha', kind: 'nival', at: [730, 1370], y: 380, R: 120, size: 0.95, alias: 'La de la Percha', pal: { base: '#8fa0ae', back: '#5d7084', belly: '#d8dcdc', mark: '#3c4c5c', wing: '#5c7084', glow: '#8cc4e8', eye: '#ffe08a' } },
  { id: 'rompiente', kind: 'marejo', at: [2440, -560], R: 150, size: 1.02, alias: 'Rompiente' },
  { id: 'cienaga', kind: 'marejo', at: [1470, -1420], R: 120, size: 0.94, alias: 'El de la Ciénaga', pal: { base: '#4a5a34', back: '#28331d', belly: '#a8a27a', mark: '#1b2412', wing: '#3a4a28', glow: '#a0b040', eye: '#f2e24c' } },
  { id: 'aguja', kind: 'velo', at: [-130, 1500], y: 402, R: 130, size: 0.96, alias: 'La de la Aguja', pal: { base: '#6a7f8a', back: '#3f525e', belly: '#c4ccc8', mark: '#2c3a44', wing: '#4a6472', glow: '#7ab8c8', eye: '#ffd27a' } },
  { id: 'risco', kind: 'cantilero', at: [-960, -1300], R: 140, size: 1.06, alias: 'El del Risco', pal: { base: '#6b4f3a', back: '#40301f', belly: '#a08560', mark: '#2c2016', wing: '#3e2a1a', glow: '#c06a28', eye: '#9fd05a' } },
  { id: 'relampago', kind: 'tronal', at: [-2240, -1380], R: 170, size: 1, alias: 'Relámpago', pal: { base: '#3c5a60', back: '#1c3238', belly: '#8aa8a0', mark: '#9ff0e0', wing: '#1d3a40', glow: '#48c0b0', eye: '#d8fff0' } },
  { id: 'dosel', kind: 'velo', at: [540, -700], R: 130, size: 0.94, alias: 'La del Dosel', pal: { base: '#5f7a3c', back: '#37501f', belly: '#c8c088', mark: '#22341a', wing: '#4c6a2a', glow: '#a8c83c', eye: '#ff9a4a' } },
];
Object.assign(FLY, FLY2); Object.assign(NATURE, NATURE2); WILD.push(...WILD2);
/** Qué aliento sale ahora: el de dos cabezas alterna fuego y escarcha. */
export const breathOf = (D) => (D.F.breath === 'twin' ? (D.side > 0 ? 'fire' : 'frost') : D.F.breath);
export const ageName = (g) => (g < 0.34 ? 'cría' : g < 0.62 ? 'joven' : g < 1.12 ? 'adulto' : 'anciano');

export function createDrake(ctx, spec) {
  const { scene, fx } = ctx, F = { ...FLY[spec.kind] }, N = NATURE[spec.kind]; for (const g of spec.gifts || []) GIFTS[g]?.f(F); const d = createDragon(spec.kind, { size: spec.size || 1, pal: spec.pal, scar: spec.scar }), anim = createDragonAnim(d, F.beat ? { beat: F.beat } : spec.kind === 'velo' || spec.kind === 'tronal' ? { beat: 0.74 } : {});
  scene.add(d.root); const D = { spec, kind: spec.kind, F, N, d, anim, pos: V(), yaw: 0, pitch: 0, bank: 0, v: 0, gam: 0, mode: 'ground', speed: 0, wantYaw: 0, wantV: 0, turn: 0, effort: 0.4, brake: 0, up: 0, stam: F.stam, hp: F.hp * (spec.size || 1), max: F.hp * (spec.size || 1), heat: 0, breath: 0, posture: 'calm', look: null, launch: 0, landing: 0, rider: null, wind: 0, dt: 0, alive: true, near: 1e9, lodN: 0, asleep: false, size: spec.size || 1, hot: 0, shake: 0 };
  const S = { ground: (x, z) => surfaceY(x, z, D.pos.y + 2.5) };
  anim.step = (l, front) => { if (D.near < 80 && D.speed > 1) { const k = D.size, c = Math.cos(D.yaw), s = Math.sin(D.yaw), x = D.pos.x + (l.foot?.x || 0) * k * c, z = D.pos.z; fx.dust(D.pos.x + s * (front ? 2 : -1.6) * k + c * l.k * 0.9 * k, D.pos.z + c * (front ? 2 : -1.6) * k - s * l.k * 0.9 * k, 0.45 * k + D.speed * 0.03); void x; void z; ctx.stepped?.(D, front); } };
  const base = D.size;
  D.grow = (g) => { D.size = g; d.size = g; d.body.scale.setScalar(g); const y = clamp((0.62 - g) / 0.46, 0, 1); for (const n of ['head', 'head_r']) d.bones[n]?.scale.setScalar(1 + 0.5 * y); D.max = F.hp * (0.15 + 0.85 * Math.min(1, g)); }; if (base < 0.62) D.grow(base);
  D.place = (x, z, yaw = 0, y) => { D.pos.set(x, y ?? surfaceY(x, z, 1e4), z); D.yaw = D.wantYaw = yaw; D.mode = 'ground'; D.v = D.speed = 0; sync(0.016); };
  /** Punto del asiento y giro del lomo, en el mundo. */
  const seatOff = V(...d.H.seat).sub(d.rest.chest);
  D.seat = (outP, outQ) => { d.bones.chest.updateWorldMatrix(true, false); outP.copy(seatOff).applyMatrix4(d.bones.chest.matrixWorld); d.bones.chest.getWorldQuaternion(outQ); return outP; };
  const bone = (side) => (side < 0 && d.bones.head_r) || d.bones.head; D.side = 1;
  D.head = (out, side = D.side) => { const b = bone(side); b.updateWorldMatrix(true, false); return out.set(0, 0.1, 0.9).applyMatrix4(b.matrixWorld); };
  D.dirHead = (out, side = D.side) => { bone(side).getWorldQuaternion(q1); return out.set(0, -0.12, 1).applyQuaternion(q1).normalize(); };
  D.above = () => D.pos.y - Math.max(surfaceY(D.pos.x, D.pos.z, D.pos.y), F.swims ? WATER - 1.5 : WATER);
  D.takeoff = () => { if (D.mode !== 'ground' || D.launch > 0 || D.size < 0.34) return false; D.launch = 0.001; return true; };
  D.land = () => { if (D.mode !== 'fly') return; D.landing = D.landing ? 0 : 1; };
  D.say = (n, s) => { if (!anim.playing()) { anim.play(n, s); return true; } return false; };

  function ground(dt) {
    const k = D.size, max = 11.5 * Math.sqrt(k) * (D.slowT > 0 ? 0.45 : 1); D.launch && (D.launch += dt);
    if (D.launch > 0.42) { D.launch = 0; D.mode = 'fly'; D.v = Math.max(F.min * 1.02, D.speed + 5); D.gam = F.climbs ? 1.05 : 0.72; D.boost = 1.5; D.pos.y += 0.4; for (let i = 0; i < 9; i++) fx.dust(D.pos.x + (Math.random() - 0.5) * 7 * k, D.pos.z + (Math.random() - 0.5) * 7 * k, 1.3); D.shake = 0.7; ctx.flap?.(D, 1.2); return; }
    const want = D.launch ? 0 : clamp(D.wantV, 0, max), sp = (D.speed = damp(D.speed, want, want > D.speed ? 1.5 : 2.6, dt)), dy = wrapAngle(D.wantYaw - D.yaw), rate = lerp(1.7, 0.95, smooth(2, 9, sp)) / Math.sqrt(k); D.turn = damp(D.turn, clamp(dy * 1.6, -1, 1), 6, dt); D.yaw = wrapAngle(D.yaw + clamp(dy * 3, -rate, rate) * dt);
    if (sp < 0.4 && Math.abs(dy) > 0.25 && !D.asleep) D.speed = Math.max(sp, 0.9); // para girar hay que dar pasos
    const x = D.pos.x + Math.sin(D.yaw) * D.speed * dt, z = D.pos.z + Math.cos(D.yaw) * D.speed * dt, y = surfaceY(x, z, D.pos.y + 1.2), sea = y < WATER - 1.6 * k;
    if (y - D.pos.y < Math.max(0.8, D.speed * dt * (F.climbs ? 3.2 : 1.6)) && (!sea || F.swims)) { D.pos.x = x; D.pos.z = z; } else { D.speed *= 0.6; D.stuck = (D.stuck || 0) + dt; }
    D.floor = F.swims && y < WATER - 0.9 * k ? WATER - 1.05 * k : y; if (D.floor < D.pos.y - 3.2) { D.mode = 'fly'; D.v = Math.max(D.speed, F.min * 0.8); D.gam = -0.4; D.boost = 0.6; return; }
    D.pos.y = damp(D.pos.y, D.floor, 13, dt); ctx.push?.(D.pos, F.r * k, D); if (k > 0.4 && D.speed > 0.3 && D.near < 90) ctx.trunks?.(D.pos, 0.85 * k);
    const L = 2.3 * k, s = Math.sin(D.yaw), c = Math.cos(D.yaw), hf = surfaceY(D.pos.x + s * L, D.pos.z + c * L, D.pos.y + 1.6), hb = surfaceY(D.pos.x - s * L, D.pos.z - c * L, D.pos.y + 1.6), sl = clamp((hf - hb) / (2 * L), -0.75, 0.75); D.slope = damp(D.slope || 0, sl, 6, dt); D.pitch = damp(D.pitch, -Math.atan(D.slope) * 0.85, 7, dt); D.bank = damp(D.bank, 0, 5, dt); D.stam = Math.min(F.stam, D.stam + dt * 9); D.gam = 0;
  }
  function air(dt) {
    const k = D.size, floor = surfaceY(D.pos.x, D.pos.z, D.pos.y), wet = floor < WATER, h = D.pos.y - Math.max(floor, WATER) , land = D.landing; let gT = 0, eff = clamp(0.45 + D.effort * 0.55, 0, 1) * (D.slowT > 0 ? 0.6 : 1), flare = 0, dive = 0;
    D.boost = Math.max(0, (D.boost || 0) - dt); const boost = D.boost > 0 ? 1 : 0; if (D.stam < 4) D.tired = true; if (D.stam > F.stam * 0.3) D.tired = false;
    if (D.up > 0) { gT = 0.7 * D.up; eff = 1.16; } else if (D.up < 0) { gT = -1.05 * -D.up * (D.effort > 0.3 ? 1.15 : 0.8); dive = clamp(-D.gam * 1.4 - 0.3, 0, 1) * (D.effort > -0.2 ? 1 : 0.4); eff = 0.1; } else gT = eff < 0.2 ? -0.09 : 0;
    if (boost) { gT = Math.max(gT, F.climbs ? 0.85 : 0.6); eff = 1; } if (D.tired && !boost) { eff = Math.min(eff, 0.25); gT = Math.min(gT, -0.06); }
    flare = clamp(-D.effort - 0.35, 0, 1) * 1.4;
    if (land) { const vs = -Math.min(13, 2.2 + h * 0.42), near = smooth(26, 5, h); D.v = damp(D.v, lerp(F.min * 1.15, F.min * 0.55, near), 1.3, dt); D.gam = damp(D.gam, clamp(vs / Math.max(D.v, 4), -0.95, 0), 2.4, dt); flare = near; eff = 0.35 + near * 0.6; dive = 0; if (wet && !F.swims && h < 9) { D.landing = 0; ctx.note?.(D, 'Aquí no puede posarse: es agua'); } }
    else {
      /* Si hay montaña delante, tira hacia arriba por instinto. */
      const T = 1.5, ax = D.pos.x + Math.sin(D.yaw) * D.v * T, az = D.pos.z + Math.cos(D.yaw) * D.v * T, rise = Math.max(groundY(ax, az), WATER) + 6 - (D.pos.y + Math.sin(D.gam) * D.v * T); if (rise > 0 && !(D.up < 0 && h > 14)) gT = Math.max(gT, clamp(rise / (D.v * T), 0, 1.1)); else if (rise > 0) gT = Math.max(gT, clamp(rise / (D.v * T) - 0.5, -0.4, 0.9));
      if (D.v < F.min) gT = Math.min(gT, -0.25 * (F.min - D.v)); D.gam = damp(D.gam, clamp(gT, -1.2, 1.1), D.up < 0 ? 1.5 : 1.9, dt);
      const drag = (F.push * 0.45) / (F.cruise * F.cruise) * (1 - 0.62 * dive) * (1 + flare * 3.2) * (1 + Math.abs(D.bank) * 0.35); D.v += (F.push * eff - drag * D.v * D.v - G * 0.92 * Math.sin(D.gam)) * dt; D.v = clamp(D.v, 3.5, F.max * (dive > 0.4 ? 1.12 : 1));
    }
    const tb = clamp(-D.turn, -1, 1) * lerp(0.85, 1.12, clamp(D.v / F.max, 0, 1)); D.bank = damp(D.bank, tb, 2.6 / Math.sqrt(k), dt); D.yaw = wrapAngle(D.yaw + D.bank * F.turn * lerp(1.25, 0.8, clamp((D.v - F.min) / (F.max - F.min), 0, 1)) * dt); D.pitch = damp(D.pitch, -D.gam * 0.92 - flare * (land ? 0.42 : 0.28), 4, dt);
    const cg = Math.cos(D.gam); D.pos.x += Math.sin(D.yaw) * cg * D.v * dt; D.pos.z += Math.cos(D.yaw) * cg * D.v * dt; D.pos.y += Math.sin(D.gam) * D.v * dt;
    if (env.weather === 'storm' && D.kind !== 'nival' && D.kind !== 'tronal' && !F.storm && !env.inside) { const w = Math.sin(anim.t * 0.9) + Math.sin(anim.t * 2.3); D.pos.x += w * dt * 2.2; D.bank += w * dt * 0.12; }
    const isle = inIsle(D.pos, 1.5), roof = isle ? surfaceY(D.pos.x, D.pos.z, 1e4) : 0; if (isle && (D.pos.y < roof - 1 || roof < isle.y - 25)) { /* dentro de la roca de la isla, no sobre su hierba */ const dx = D.pos.x - isle.x, dz = D.pos.z - isle.z, l = Math.hypot(dx, dz) || 1; if (D.pos.y > isle.y - 7) D.pos.y = damp(D.pos.y, isle.y + 3, 8, dt); else { D.pos.x += (dx / l) * dt * 34; D.pos.z += (dz / l) * dt * 34; } D.v *= 1 - dt; }
    D.pos.x = clamp(D.pos.x, -3050, 3050); D.pos.z = clamp(D.pos.z, -3050, 3050); D.pos.y = Math.min(D.pos.y, 760);
    const use = (Math.max(0, eff - 0.5) * 2 * (D.up > 0 ? 0.62 : 0.85) + (boost ? 0.6 : 0)) * (D.saddle ? 0.8 : 1) * (D.ease || 1); D.stam = clamp(D.stam + dt * (use > 0.05 ? -use * 6 : dive > 0.2 || eff < 0.3 ? 9 : 2.2), 0, F.stam);
    D.anim2 = { thrust: D.up < 0 ? 0 : clamp((eff - 0.25) * 1.35, 0.06, 1) * (land ? 0.8 : 1), dive, flare: Math.max(flare, 0) };
    const f2 = Math.max(surfaceY(D.pos.x, D.pos.z, D.pos.y), F.swims ? WATER - 1.05 * k : WATER - 0.4), hit = D.pos.y - f2; ctx.push?.(D.pos, F.r * k, D);
    if (hit < 0.35) { const vs = Math.sin(D.gam) * D.v, hard = !land && (vs < -9 || D.v > F.cruise * 1.15); D.pos.y = f2; if (wet && !F.swims) { D.gam = 0.5; D.v = Math.max(D.v, F.min); D.boost = 0.8; for (let i = 0; i < 10; i++) fx.dust(D.pos.x, D.pos.z, 1); return; } D.mode = 'ground'; D.speed = Math.min(9, D.v * 0.42); D.floor = f2; D.landing = 0; D.shake = hard ? 1.2 : 0.5; for (let i = 0; i < 8; i++) fx.dust(D.pos.x + (Math.random() - 0.5) * 6 * k, D.pos.z + (Math.random() - 0.5) * 6 * k, hard ? 1.5 : 1); if (hard) { D.hurt(D.v * 2.2, null, 'golpe'); ctx.crash?.(D, D.v); } ctx.landed?.(D, hard); }
  }
  D.hurt = (n, by, how) => { if (!D.alive) return; if (D.net) { ctx.net.hitDragon(D, n, how, by); return; } D.hp -= n; d.u.uHurt.value = 0.55; if (n > 12 && !anim.playing()) anim.play('shake', 0.6); D.onHurt?.(n, by, how); if (D.hp <= 0) { D.hp = 1; D.onDown?.(by); } };

  function sync(dt) {
    d.root.position.copy(D.pos); d.root.rotation.y = D.yaw; d.body.rotation.set(D.pitch, 0, -D.bank); const fly = D.mode === 'fly', a2 = D.anim2 || {};
    Object.assign(S, { speed: fly ? D.v : D.speed, turn: fly ? 0 : D.turn, yaw: D.yaw, pitch: D.pitch, bank: D.bank, fly: fly ? 1 : 0, thrust: a2.thrust ?? 0.5, dive: a2.dive || 0, flare: a2.flare || 0, look: D.look, posture: fly ? 'calm' : D.posture, heat: Math.max(D.heat, D.breath), jaw: D.breath * 0.6, crouch: D.launch ? 1 : 0, spread: D.launch ? 1 : D.spread || 0, x: D.pos.x, y: D.pos.y, z: D.pos.z, slope: D.slope || 0 });
    const was = anim.down; anim.update(dt, S); if (fly && was === false && anim.down && (a2.thrust ?? 0) > 0.25) { ctx.flap?.(D, a2.thrust); if (D.above() < 9) fx.dust(D.pos.x + (Math.random() - 0.5) * 8, D.pos.z + (Math.random() - 0.5) * 8, 0.8); }
    d.u.uHurt.value = Math.max(0, d.u.uHurt.value - dt * 1.6);
  }
  /* Para la conexión: los gestos llevan número, así quien mira sabe cuál es nuevo. */
  const play = anim.play; anim.play = (n, s) => { D.act = [((D.act?.[0] || 0) % 9999) + 1, n, s || 1]; play(n, s); }; D.gesture = play;
  const see = (cam) => {
    D.near = D.pos.distanceTo(cam); const n = D.near < 55 + 30 * D.size ? 0 : D.near < 170 ? 1 : 2, lod = ctx.lodBias ? Math.min(2, n + ctx.lodBias) : n; if (lod !== D.lodN) { D.lodN = lod; d.lod(lod); }
    for (const k in d.meshes) d.meshes[k].castShadow = D.near < 90;
  }, show = (dt) => { // de lejos basta con moverlo menos veces por segundo
    D.acc = (D.acc || 0) + dt; const every = D.near < 130 || D.rider ? 0 : D.near < 420 ? 0.05 : 0.12; if (D.acc >= every) { sync(D.acc); D.acc = 0; } else { d.root.position.copy(D.pos); d.root.rotation.y = D.yaw; }
  };
  /* El espectral casi desaparece con luz y se enciende de noche. */
  const veil = spec.kind === 'fatuo' ? (dt) => { const g = d.u.uFx.value; g.w = damp(g.w, lerp(0.97, 0.74, env.night), 1.2, dt); d.u.uLum.value.setRGB(0.22, 0.86, 0.7).multiplyScalar(lerp(0.35, 1.25, env.night)); } : null;
  D.update = (dt, cam) => { see(cam); veil?.(dt); if (D.slowT > 0) D.slowT -= dt; D.shake = Math.max(0, D.shake - dt * 2); D.breath = Math.max(0, D.breath - dt * 2.5); (D.mode === 'fly' ? air : ground)(dt); show(dt); };
  /** Solo colocarlo y animarlo: lo mueve otra persona. */
  D.pose = (dt, cam) => { see(cam); veil?.(dt); D.breath = Math.max(0, D.breath - dt * 2.5); show(dt); };
  D.dispose = () => { D.alive = false; d.dispose(); };
  return D;
}
export { BREATHS, PALETTES, loadDragons, hasDragon };
void t1; void t2;
