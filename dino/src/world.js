import * as THREE from 'three';
import * as shapes from './shapes.js';
import { COVER_R, GRASS_R, bloomy, coverMaterial, flowerMaterial, lush, mats, tex, tufted } from './materials.js';
import { biomeAt, cellKey, dirtAt, floors, groundY, riverDist, seeded, slopeAt, trailDist, wrapAngle, WATER } from './util.js';
import { fondoDist } from './terrain.js';
import { cragCells } from './crags.js';
import { BIOMES, PLACES, START } from './places.js';
import { PATIO } from './patio.js';

const CHUNK = 32;
const VIEW = 4; // trozos visibles en cada dirección (~130 m)
const RESPAWN = 150; // segundos hasta que un recurso vuelve a salir

/** Tabla de recursos: qué da cada cosa, cuánto aguanta y a qué distancia mínima del río nace. */
export const KINDS = {
  pine: { make: shapes.pine, max: 200, solid: 0.8, hp: 70, name: 'Pino', give: { wood: 9 }, chip: 0x6b4a2c, bank: 20, tree: true },
  kapok: { make: shapes.kapok, max: 60, far: 110, solid: 1.9, hp: 170, name: 'Ceiba gigante', give: { wood: 24, fiber: 6 }, chip: 0x8d806a, bank: 28 },
  jungle: { make: shapes.jungle, max: 360, far: 700, solid: 0.7, hp: 75, name: 'Árbol de la selva', give: { wood: 9, fiber: 2 }, chip: 0x6b4a2c, bank: 23 },
  palm: { make: shapes.palm, max: 150, far: 300, solid: 0.7, hp: 50, name: 'Palmera', give: { wood: 5, fiber: 8 }, chip: 0x7a6038, bank: 15 },
  oak: { make: shapes.oak, max: 200, far: 420, solid: 0.8, hp: 80, name: 'Roble', give: { wood: 11, fiber: 1 }, chip: 0x6b4a2c, bank: 21 },
  acacia: { make: shapes.acacia, max: 70, far: 140, solid: 0.55, hp: 60, name: 'Acacia', give: { wood: 7, fiber: 3 }, chip: 0x7a6038, bank: 20 },
  baobab: { make: shapes.baobab, max: 20, far: 40, solid: 3.1, hp: 220, name: 'Baobab', give: { wood: 32, fiber: 6 }, chip: 0x8d7a5e, bank: 26 },
  mangrove: { make: shapes.mangrove, max: 180, far: 380, solid: 1.1, hp: 65, name: 'Mangle', give: { wood: 8, fiber: 3 }, chip: 0x5a4a32, bank: 0 },
  dead: { make: shapes.dead, max: 80, far: 160, solid: 0.6, hp: 45, name: 'Árbol seco', give: { wood: 6 }, chip: 0x4a4038, bank: 14 },
  cactus: { make: shapes.cactus, max: 160, solid: 0.6, hp: 45, name: 'Cactus', give: { fiber: 6, berry: 3 }, chip: 0x3f6b34, bank: 20 },
  termite: { make: shapes.termite, max: 50, solid: 1, hp: 60, name: 'Termitero', give: { stone: 6 }, chip: 0xa5552c, bank: 22 },
  bones: { make: shapes.bones, max: 24, solid: 1.5, hp: 90, name: 'Huesos gigantes', give: { stone: 9 }, chip: 0xcbb98f, bank: 24 },
  crystal: { make: shapes.crystal, max: 40, solid: 1, hp: 110, name: 'Cristal de hielo', give: { stone: 14 }, chip: 0x9fe0f0, bank: 20 },
  ember: { make: shapes.ember, max: 50, solid: 1, hp: 110, name: 'Cristal de lava', give: { stone: 14 }, chip: 0xff7a3a, bank: 20 },
  rock: { make: shapes.rock, max: 260, solid: 1.5, hp: 110, name: 'Roca', give: { stone: 10 }, chip: 0x77746c, bank: 0 },
  log: { make: shapes.log, max: 120, slow: 2.4, hp: 40, name: 'Tronco', give: { wood: 7 }, chip: 0x6b4a2c, bank: 18 },
  crag: { solid: 3.1, tall: 5.4, name: 'Risco' }, // los dibuja crags.js
  boulder: { make: shapes.boulder, max: 70, solid: 4.2, tall: 2.6, hp: 320, name: 'Peñasco', give: { stone: 26 }, chip: 0x77746c, bank: 0 },
  pebble: { make: shapes.pebble, max: 260, bank: 0, decor: true, ring: 1 },
  bush: { make: shapes.bush, max: 260, touch: 1.6, give: { berry: 4, fiber: 2 }, chip: 0x8a1420, bank: 20 },
  mushroom: { make: shapes.mushroom, max: 160, touch: 1.4, give: { berry: 2 }, chip: 0xb02818, bank: 14 },
  egg: { make: shapes.egg, max: 60, touch: 2.2, give: { egg: 1 }, chip: 0xd8c79c, bank: 24 },
  banana: { make: shapes.banana, max: 420, bank: 17, decor: true, ring: 2 },
  fern: { make: shapes.fern, max: 700, bank: 17, decor: true, ring: 2 },
  reed: { make: shapes.reed, max: 420, bank: 0, decor: true, ring: 2 },
  shell: { make: shapes.shell, max: 120, bank: 0, decor: true, ring: 1 },
  lily: { make: shapes.lily, max: 160, bank: 0, decor: true, water: true },
};
/** Qué crece en cada zona, por trozo de 32 m: [cosa, cuántas como poco, cuántas más al azar]. */
const FLORA = {
  selva: [['pebble', 1, 2], ['kapok', 0.9, 0.7], ['jungle', 9, 11, true], ['palm', 3, 3], ['lily', 3, 0], ['rock', 0, 1.6], ['log', 0, 1], ['bush', 0, 3], ['egg', 0, 0.35], ['mushroom', 0, 1], ['banana', 7, 7], ['fern', 9, 8]],
  bosque: [['boulder', 0, 0.75], ['pebble', 2, 3], ['oak', 5, 6, true], ['pine', 3, 4], ['rock', 0, 2], ['log', 0, 1.6], ['bush', 0, 3], ['mushroom', 1, 3], ['egg', 0, 0.35], ['fern', 8, 6]],
  sabana: [['boulder', 0, 0.6], ['pebble', 2, 3], ['acacia', 0.4, 2.2], ['baobab', 0, 0.62], ['termite', 0, 1.1], ['bush', 0, 2], ['rock', 0, 1.3], ['log', 0, 0.7], ['egg', 0, 0.4], ['fern', 0, 2]],
  desierto: [['boulder', 0, 0.75], ['pebble', 3, 4], ['cactus', 1, 3], ['dead', 0, 0.8], ['bones', 0, 0.62], ['rock', 0, 2.2], ['egg', 0, 0.3]],
  pantano: [['mangrove', 5, 6, true], ['dead', 0, 1.6], ['kapok', 0, 0.7], ['lily', 6, 4], ['reed', 7, 6], ['fern', 4, 5], ['banana', 1, 4], ['mushroom', 0, 3], ['log', 0, 1.3], ['bush', 0, 2], ['egg', 0, 0.3]],
  nieve: [['boulder', 0, 1.3], ['pebble', 1, 3], ['pine', 5, 8, true], ['rock', 0, 2.4], ['dead', 0, 0.9], ['crystal', 0, 0.66], ['log', 0, 0.8], ['egg', 0, 0.3]],
  volcan: [['boulder', 0, 1.3], ['pebble', 4, 5], ['dead', 1, 3], ['rock', 1, 3], ['ember', 0, 1.1], ['log', 0, 0.8], ['egg', 0, 0.3]],
  laderas: [['boulder', 0.2, 1.1], ['pebble', 3, 4], ['pine', 2, 7, true], ['oak', 0.5, 3.4, true], ['rock', 0, 2.2], ['bush', 0, 2.2], ['log', 0, 0.6], ['mushroom', 0, 0.8], ['egg', 0, 0.3], ['fern', 1, 3]],
  fondo: [['dead', 1, 2.6], ['mushroom', 3, 6], ['rock', 1, 3], ['ember', 0.2, 1.4], ['crystal', 0.4, 1.4], ['fern', 5, 6], ['bones', 0, 0.8]],
  costa: [['boulder', 0, 0.7], ['pebble', 2, 3], ['palm', 1, 3], ['rock', 0, 1.3], ['log', 0, 1], ['bush', 0, 1.6], ['shell', 0, 4], ['egg', 0, 0.5]],
};

/** Árboles que siempre están en el mismo sitio. */
const FIJOS = (() => { const f = PLACES.find((p) => p.kind === 'faro'), [x, z, s] = PATIO.arbol; return [{ id: 'fijo-roble', kind: 'oak', x: f.x - x, z: f.z - z, y: f.y, s }]; })();
export function createWorld(scene) {
  const meshes = {}, distant = {}; // cerca, modelo completo; lejos, uno muy ligero
  for (const [k, def] of Object.entries(KINDS)) { if (!def.make) continue;
    const set = (lod, max) => { let shared; return def.make(lod).map(([mat, geo]) => {
      const m = new THREE.InstancedMesh(geo, mats[mat], max);
      if (shared) m.instanceMatrix = shared; else { shared = m.instanceMatrix; shared.setUsage(THREE.DynamicDrawUsage); }
      m.frustumCulled = false; m.count = 0;
      m.castShadow = !def.decor && !lod; m.receiveShadow = true;
      if (!def.decor) m.layers.enable(1);
      scene.add(m);
      return m;
    }); };
    meshes[k] = set(undefined, def.max);
    if (def.far) distant[k] = set(true, def.far);
  }

  /* ---------- Suelo: rejillas anidadas, finas cerca y anchas lejos, hasta el borde del mundo ---------- */
  const floor = new THREE.Group(); scene.add(floor);
  const tile = (geo, mat, cell, snap) => { const m = new THREE.Mesh(geo, mat); m.scale.set(cell, 1, cell); m.userData.snap = snap; m.layers.enable(1); m.receiveShadow = mat === mats.ground; floor.add(m); return m; };
  const grid = (x0, z0, x1, z1) => {
    const P = [], I = [], w = x1 - x0 + 1; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) P.push(x, 0, z);
    for (let z = 0; z < z1 - z0; z++) for (let x = 0; x < x1 - x0; x++) { const v = z * w + x; if ((x + z + x0 + z0) & 1) I.push(v, v + w, v + 1, v + 1, v + w, v + w + 1); else I.push(v, v + w, v + w + 1, v, v + w + 1, v + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 200); return g;
  };
  const ground = tile(grid(-45, -45, 45, 45), mats.ground, 3, 12); ground.frustumCulled = false;
  for (const [n, h, cell, snap, mat] of [[42, 9, 12, 36, mats.ground1], [48, 12, 36, 72, mats.ground1]])
    for (const q of [[-n, h, 0, n], [0, h, n, n], [-n, -n, 0, -h], [0, -n, n, -h], [-n, -h, -h, h], [h, -h, n, h]]) tile(grid(...q), mat, cell, snap);
  for (const q of [[-33, -33, 0, 0], [0, -33, 33, 0], [-33, 0, 0, 33], [0, 0, 33, 33]]) tile(grid(...q), mats.ground2, 96, 0);
  const moveGround = (x, z) => { for (const m of floor.children) { const s = m.userData.snap; if (s) m.position.set(Math.round(x / s) * s, 0, Math.round(z / s) * s); } };
  const grass = new THREE.Mesh(shapes.grassField(11500, GRASS_R), mats.grass);
  grass.frustumCulled = false; grass.receiveShadow = true;
  scene.add(grass);
  const cover = [['fern', 900, 1, 0.05], ['banana', 420, 4.2, 0.03]].map(([k, n, id, sway]) => { const m = new THREE.Mesh(shapes.coverField(k, n, COVER_R, id * 7), coverMaterial(tex[k], id, sway)); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; });
  const flowers = new THREE.Mesh(shapes.flowerField(620, 62), flowerMaterial()); flowers.frustumCulled = false; scene.add(flowers); cover.push(flowers);
  const PETAL = { laderas: 1, bosque: 0.5, sabana: 0.24, costa: 0.5, selva: 0.3, pantano: 0.34 };
  const LUSH = { selva: 1, pantano: 0.85, bosque: 0.72, laderas: 0.26, costa: 0.2, sabana: 0.04, desierto: 0, nieve: 0, volcan: 0 };

  /* ---------- Trozos de valle, generados sin fin ---------- */
  const chunks = new Map();
  const gone = new Map(); // recursos ya recogidos -> instante en que vuelven
  const moving = new Set(), cleared = [];
  let shown = true, sky = false, clock = 0, pcx = NaN, pcz = NaN, dirty = true, dense = true, pyaw = 0, half = 0.5, X = 0, Z = 0;

  function build(cx, cz) {
    const rnd = seeded(cx, cz), list = [], X0 = cx * CHUNK, Z0 = cz * CHUNK;
    const zones = new Set([[0.5, 0.5], [0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95]].map(([a, b]) => biomeAt(X0 + a * CHUNK, Z0 + b * CHUNK)));
    const keep = PLACES.filter((p) => Math.hypot(p.x - X0 - 16, p.z - Z0 - 16) < (p.plan ? p.plan.R : p.r) + 40);
    for (const c of cragCells.get(cx + ',' + cz) || []) list.push({ id: `crag${c.x | 0},${c.z | 0}`, kind: 'crag', x: c.x, z: c.z, y: c.y, s: c.s, tilt: 0, fall: 0, slot: -1, ghost: true });
    const thick = 0.5 + 0.25 * (Math.sin(cx * 0.9 + 1.3) + Math.cos(cz * 0.8 - cx * 0.35)); // 0 claro, 1 espesura
    if (fondoDist(X0 + 16, Z0 + 16) < 90) zones.add(-1);
    for (const zone of zones) for (const [kind, min, more, clump] of FLORA[zone < 0 ? 'fondo' : BIOMES[zone].id]) {
      const K = KINDS[kind], tree = K.far || K.tree, n = Math.round(min + more * (clump ? thick : rnd()));
      const warm = ['palm', 'jungle', 'kapok', 'banana', 'vine'].includes(kind);
      for (let i = 0; i < n; i++) {
        const x = X0 + rnd() * CHUNK, z = Z0 + rnd() * CHUNK, s = kind === 'egg' ? 1 : tree ? 0.85 + rnd() * 0.4 : 0.75 + rnd() * 0.6, ry = rnd() * 6.283;
        const y = groundY(x, z), river = riverDist(x, z), low = zone < 0;
        if (low ? y > -30 || slopeAt(x, z) > 0.7 : biomeAt(x, z) !== zone || Math.hypot(x - START[0], z - START[1]) < 22) continue;
        if (!low) { if (kind === 'lily' ? y > WATER - 0.35 || y < -4 : kind === 'reed' ? y > 0.5 || y < -1.9 : kind === 'mangrove' ? y < -2.6 : y < (kind === 'shell' ? -0.8 : -0.35) || river < K.bank) continue;
        if (kind === 'palm' && BIOMES[zone].id === 'desierto' && river > 45) continue; }
        const td = trailDist(x, z);
        if (tree ? td < 4.6 + K.solid || dirtAt(x, z) > (zone === 0 ? 0.55 : 1.1) || y > (kind === 'pine' ? 215 : 150) || slopeAt(x, z) > 0.85 : kind !== 'egg' && td < 2.6) continue;
        if (cleared.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2])) continue;
        if (keep.some((p) => { const q = Math.hypot(p.x - x, p.z - z), o = p.plan; if (!o) return q < p.r * (p.kind === 'cueva' ? 0.95 : p.kind === 'faro' ? 1.42 : K.decor ? 0.85 : 1.02); if (q > o.R) return false; if (tree && p.tier !== 'aldea' && (((x * 3.77 + z * 9.13) % 1) + 1) % 1 > 0.5) return true; if (o.at(x, z) || (warm && ['faro', 'bosque', 'colmillo', 'ceniza'].includes(p.style))) return true; const e = tree ? 2.6 : K.solid ? 1.5 : 0; if (e && (o.at(x + e, z) || o.at(x - e, z) || o.at(x, z + e) || o.at(x, z - e))) return true; return q < p.r && (((x * 7.31 + z * 3.17) % 1) + 1) % 1 > (tree ? 0.8 : 0.3); })) continue;
        // Entre tronco y tronco siempre cabe un rex.
        if (K.solid && list.some((o) => KINDS[o.kind].solid && Math.hypot(o.x - x, o.z - z) < 3.7 + K.solid + KINDS[o.kind].solid)) continue;
        list.push({ id: `${cx},${cz},${kind}${i}`, kind, x, z, y: K.water ? WATER : y - (kind === 'rock' ? 0.15 : kind === 'boulder' ? 0.9 : 0), extra: K.decor ? !K.water && i % 2 : tree && i % 2, s, ry, hp: K.hp, tilt: 0, dir: 0, fall: 0, slot: -1, lod: false });
      }
    }
    for (const f of FIJOS) if (Math.floor(f.x / CHUNK) === cx && Math.floor(f.z / CHUNK) === cz && !cleared.some((c) => Math.hypot(c[0] - f.x, c[1] - f.z) < c[2])) list.push({ extra: false, ry: 1.1, tilt: 0, dir: 0, fall: 0, slot: -1, lod: false, ...f, y: f.y ?? groundY(f.x, f.z), hp: KINDS[f.kind].hp });
    return list;
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function place(o) {
    Q.setFromAxisAngle(UP, o.ry);
    if (o.tilt) Q.premultiply(Q2.setFromAxisAngle(AX.set(Math.cos(o.dir), 0, -Math.sin(o.dir)), o.tilt));
    const s = o.s * (o.fall > 0.75 ? Math.max(0.001, (1 - o.fall) * 4) : 1);
    M.compose(P.set(o.x, o.y, o.z), Q, S.set(s, s, s));
    const mesh = (o.lod ? distant : meshes)[o.kind][0];
    mesh.setMatrixAt(o.slot, M);
    mesh.instanceMatrix.needsUpdate = true;
  }
  function refill() {
    dirty = false;
    const n = {}, f = {}, ex = X - Math.sin(pyaw) * 22, ez = Z - Math.cos(pyaw) * 22;
    for (const k in meshes) n[k] = f[k] = 0;
    for (const [key, list] of chunks) {
      const [a, b] = key.split(',').map(Number), ring = Math.max(Math.abs(a - pcx), Math.abs(b - pcz));
      // Lo que queda a la espalda no se dibuja (salvo lo cercano, que da sombra).
      const dx = (a + 0.5) * CHUNK - ex, dz = (b + 0.5) * CHUNK - ez, d = Math.hypot(dx, dz);
      const seen = ring < 2 || Math.abs(wrapAngle(Math.atan2(dx, dz) - pyaw)) < half + 0.3 + Math.asin(Math.min(1, 30 / d));
      for (const o of list) {
      o.slot = -1; const K = KINDS[o.kind]; if (o.ghost) continue;
      if (!seen || (o.extra && !dense) || ring > (K.ring ?? 9)) continue;
      if (gone.has(o.id) && !o.fall) continue;
      if (o.fall >= 1) continue;
      o.lod = !!K.far && ring > 1 && !o.fall;
      const c = o.lod ? f : n;
      if (c[o.kind] >= (o.lod ? K.far : K.max) || floors.has(cellKey(o.x, o.z))) continue;
      o.slot = c[o.kind]++;
      place(o);
      }
    }
    for (const k in meshes) { for (const m of meshes[k]) { m.count = n[k]; m.visible = shown && !sky && n[k] > 0; } for (const m of distant[k] || []) { m.count = f[k]; m.visible = shown && !sky && f[k] > 0; } }
  }

  return {
    meshes, grass,
    refresh() { dirty = true; },
    /** Quita la vegetación de un círculo mientras dure la partida (obras y aldeas que crecen). */
    clear(x, z, r) { if (cleared.some((c) => c[0] === x && c[1] === z && c[2] >= r)) return; cleared.push([x, z, r]); for (let a = Math.floor((x - r) / CHUNK); a <= Math.floor((x + r) / CHUNK); a++) for (let b = Math.floor((z - r) / CHUNK); b <= Math.floor((z + r) / CHUNK); b++) chunks.delete(a + ',' + b); dirty = true; },
    unclear() { for (const [x, z, r] of cleared.splice(0)) for (let a = Math.floor((x - r) / CHUNK); a <= Math.floor((x + r) / CHUNK); a++) for (let b = Math.floor((z - r) / CHUNK); b <= Math.floor((z + r) / CHUNK); b++) chunks.delete(a + ',' + b); dirty = true; },
    /** Dentro de una cueva el exterior no se dibuja. */
    show(on) { shown = on; floor.visible = on; grass.visible = on && this.grassOn; for (const m of cover) m.visible = grass.visible; dirty = true; }, grassOn: true,
    setGrass(on) { this.grassOn = on; grass.visible = on && shown; for (const m of cover) m.visible = grass.visible; },
    setDense(on) { dense = on; dirty = true; },
    /** `yaw` y `fov`: hacia dónde mira la cámara y su semiángulo horizontal. */
    update(dt, px, pz, yaw, fov, high = 0) {
      clock += dt; X = px; Z = pz; tufted.value = grass.visible ? 1 : 0; const up = high > 126; if (up !== sky) { sky = up; dirty = true; } grass.visible = shown && this.grassOn && high < 40; mats.grassAt.value.set(px, pz); lush.value += (LUSH[BIOMES[biomeAt(px, pz)]?.id] ?? 0.1) * Math.min(1, dt * 1.4) - lush.value * Math.min(1, dt * 1.4); const zoneId = BIOMES[biomeAt(px, pz)]?.id; bloomy.value += ((PETAL[zoneId] ?? 0) - bloomy.value) * Math.min(1, dt * 1.4); for (const m of cover) m.visible = grass.visible && (m === flowers ? bloomy.value : lush.value) > 0.03;
      if (Math.abs(wrapAngle(yaw - pyaw)) > 0.25 || Math.abs(fov - half) > 0.02) { pyaw = yaw; half = fov; dirty = true; }
      moveGround(px, pz);
      const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK);
      if (cx !== pcx || cz !== pcz) {
        pcx = cx; pcz = cz; dirty = true;
        for (const [id, t] of gone) if (t < clock) gone.delete(id);
        for (const key of chunks.keys()) {
          const [a, b] = key.split(',').map(Number);
          if (Math.abs(a - cx) > VIEW || Math.abs(b - cz) > VIEW) chunks.delete(key);
        }
        for (let a = cx - VIEW; a <= cx + VIEW; a++) for (let b = cz - VIEW; b <= cz + VIEW; b++) {
          const key = a + ',' + b;
          if (!chunks.has(key)) chunks.set(key, build(a, b));
        }
      }
      for (const o of moving) {
        if (o.fall) {
          o.fall += dt / 1.1;
          o.tilt = Math.min(1.5, 1.5 * (o.fall / 0.7) ** 2);
          if (o.fall >= 1) { moving.delete(o); dirty = true; continue; }
        } else {
          o.wob -= dt * 3.2;
          o.tilt = o.wob > 0 ? Math.sin(o.wob * 18) * 0.09 * o.wob : 0;
          if (o.wob <= 0) moving.delete(o);
        }
        if (o.slot >= 0) place(o);
      }
      if (dirty) refill();
    },
    /** Recorre los objetos vivos cerca de un punto. */
    near(x, z, r, fn) {
      const x0 = Math.floor((x - r) / CHUNK), x1 = Math.floor((x + r) / CHUNK), z0 = Math.floor((z - r) / CHUNK), z1 = Math.floor((z + r) / CHUNK);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
        const list = chunks.get(a + ',' + b);
        if (list) for (const o of list) {
          if (KINDS[o.kind].decor || (o.extra && !dense) || o.fall || gone.has(o.id) || floors.has(cellKey(o.x, o.z))) continue;
          const d = Math.hypot(o.x - x, o.z - z);
          if (d < r + (o.ghost ? 2.2 * o.s : o.kind === 'boulder' ? 2 : 0)) fn(o, d);
        }
      }
    },
    /** Golpea un recurso. Devuelve true si se rompe. */
    hit(o, dmg, fromX, fromZ) {
      o.hp -= dmg;
      o.dir = wrapAngle(Math.atan2(o.x - fromX, o.z - fromZ));
      if (o.hp > 0) { o.wob = 1; moving.add(o); return false; }
      gone.set(o.id, clock + RESPAWN);
      o.fall = 0.01; moving.add(o);
      return true;
    },
    take(o) { gone.set(o.id, clock + RESPAWN); dirty = true; },
  };
}
