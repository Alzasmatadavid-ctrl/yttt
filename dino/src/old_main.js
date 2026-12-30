import * as THREE from 'three';
import './style.css';
import { createMaterials, loadTextures, setTextures, time as shaderTime, nearFade, mats } from './materials.js';
import { loadModels } from './models.js';
import { createInput } from './input.js';
import { createWorld, KINDS } from './world.js';
import { createFx } from './fx.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createPost } from './post.js';
import { createBuilds, PIECES } from './build.js';
import { createPlayer } from './player.js';
import { createCreatures, createFlyers, MAX_PACK, SPECIES } from './creatures.js';
import { buildTerrain } from './terrain.js';
import { createRain, env, setSky, updateEnv } from './env.js';
import { AMMO, ITEMS, RECIPES, GOALS, canPay, costOf, costText, pay } from './craft.js';
import { WATER, clamp, damp, groundY, lerp, riverDist, surfaceY, wrapAngle } from './util.js';

const $ = (s) => document.querySelector(s);
const SAVE = 'valle-rex-1';

/* ---------- Partida guardada en este móvil ---------- */
const game = {
  level: 1, xp: 0, points: 0, dist: 0, goal: 0, up: { hp: 0, stamina: 0, dmg: 0 }, gear: { teeth: 0, saddle: 0, crossbow: 0, rifle: 0 },
  bag: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, egg: 0, dart: 0, kibble: 0, mdart: 0, bullet: 0 }, flags: { rode: false, slept: false, tamed: false, floor: false, chest: false },
};
const set = { tex: true, water: true, bloom: true, rays: true, sunset: true, shadows: true, grass: true, dense: true };
let stored = {};
try {
  const s = JSON.parse(localStorage.getItem(SAVE));
  if (s && typeof s === 'object') {
    stored = s;
    for (const k of ['level', 'xp', 'points', 'dist', 'goal']) if (Number.isFinite(s[k])) game[k] = s[k];
    for (const g of ['up', 'bag', 'gear']) for (const k in game[g]) if (Number.isFinite(s[g]?.[k])) game[g][k] = s[g][k];
    for (const k in game.flags) game.flags[k] = !!s.flags?.[k];
    for (const k in set) if (typeof s.set?.[k] === 'boolean') set[k] = s.set[k];
  }
} catch { /* sin memoria disponible: se juega igual */ }
function save() {
  if (meter.run) return;
  const data = {
    ...game, set, pos: [player.pos.x, player.pos.z], builds: builds.dump(),
    pack: creatures.pack().map((c) => ({ kind: c.kind, level: c.level, hp: Math.round(c.hp), size: +c.size.toFixed(2), stay: c.stay, x: +c.pos.x.toFixed(1), z: +c.pos.z.toFixed(1) })),
  };
  try { localStorage.setItem(SAVE, JSON.stringify(data)); } catch { /* igual */ }
}
const maxHp = () => 100 + game.up.hp * 20, maxSt = () => 100 + game.up.stamina * 20;
const harvest = () => 1 + 0.25 * game.gear.teeth;
const damage = () => (player.beast ? player.beast.sp.dmg * 1.9 * (1 + 0.06 * (player.beast.level - 1)) : player.mode === 'foot' ? 13 : 26) * (1 + 0.15 * game.up.dmg) * harvest();
function usable() { return AMMO.filter((a) => !a.gear || game.gear[a.gear]); }
const needXp = () => 40 + game.level * 30;

/* ---------- Escena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.3, 6000), post = createPost(renderer);
await buildTerrain();
await loadTextures();
createMaterials();
const input = createInput(document), fx = createFx(scene), world = createWorld(scene), sky = createSky(scene), water = createWater(scene), rain = createRain(scene);
const builds = createBuilds(scene, { fx, world });
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 64 : 50; camera.updateProjectionMatrix();
  post.resize(); fx.scale.value = (h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
addEventListener('resize', resize);
resize();

/* ---------- Ajustes gráficos: cada efecto con su interruptor ---------- */
const EFFECTS = [
  ['tex', 'Texturas'], ['water', 'Reflejo en el agua'], ['bloom', 'Brillo (bloom)'], ['rays', 'Rayos de sol'], ['sunset', 'Color de atardecer'], ['shadows', 'Sombras'], ['grass', 'Hierba'], ['dense', 'Selva densa'],
];
function apply(k, on) {
  set[k] = on;
  if (k === 'tex') setTextures(on);
  if (k === 'water') water.planar = on;
  if (k in post.fx) post.fx[k] = on;
  if (k === 'shadows') sky.shadows = on;
  if (k === 'grass') world.setGrass(on);
  if (k === 'dense') world.setDense(on);
  const b = $(`#fx-${k}`); if (b) b.setAttribute('aria-pressed', on);
}
for (const [k, name] of EFFECTS) {
  const b = document.createElement('button');
  b.id = 'fx-' + k; b.className = 'toggle'; b.textContent = name;
  b.addEventListener('click', () => { apply(k, !set[k]); save(); });
  $('#fxlist').append(b);
  apply(k, set[k]);
}

/* ---------- Avisos ---------- */
const feed = $('#feed');
function say(text, cls = '') {
  const d = document.createElement('div');
  d.textContent = text; d.className = cls;
  feed.append(d);
  while (feed.children.length > 4) feed.firstChild.remove();
  setTimeout(() => d.remove(), 2400);
}
function gain(give, raw) {
  const pack = creatures.pack();
  for (const k in give) {
    let n = give[k];
    if (!raw) { n *= harvest(); if (pack.some((c) => !c.stay && c.sp.boost.includes(k))) n *= 1.5; n = Math.max(1, Math.round(n)); }
    game.bag[k] += n; say(`+${n} ${ITEMS[k]}`);
  }
  drawBag();
}
function addXp(n) {
  game.xp += n;
  while (game.xp >= needXp()) { game.xp -= needXp(); game.level++; game.points++; say(`¡Nivel ${game.level}!`, 'big'); }
  drawLevel();
}
function drawBag() {
  for (const k in ITEMS) { const e = $(`#i-${k}`); if (e) e.textContent = game.bag[k]; }
  drawAmmo();
  if (building) drawTray();
}
function drawLevel() {
  $('#lvl').textContent = 'Nv ' + game.level;
  $('#xp').style.transform = `scaleX(${game.xp / needXp()})`;
  $('#levelup').hidden = !game.points || !playing || !!building;
}
function drawGoal() {
  while (game.goal < GOALS.length && GOALS[game.goal].done(game)) { game.goal++; if (playing) { addXp(12); say('¡Conseguido!', 'big'); } }
  const g = GOALS[game.goal];
  $('#goal').hidden = !g || !!building; if (g) $('#goal').textContent = g.text;
}

/* ---------- Arranque ---------- */
let ammo = AMMO[0], playing = false, paused = false, building = null, player, creatures, shake = 0, camYaw = 0, camPitch = 0.26, idleLook = 9, target = null, targetT = 0, prey = null, aimed = null, eye = 4.4, reachCam = 14, fps = 60;
const meter = { frames: 0, t: 0, slow: 0, run: null };
await loadModels();
player = createPlayer(scene, { world, builds, fx, onStep: (p) => { shake = Math.min(1.6, shake + p * 0.55); } });
creatures = createCreatures(scene, { world, builds, fx });
const sky2 = createFlyers(scene);
builds.load(stored.builds);
if (Array.isArray(stored.pos) && stored.pos.every(Number.isFinite)) player.goto(...stored.pos);
for (const a of Array.isArray(stored.pack) ? stored.pack.slice(0, MAX_PACK) : []) if (SPECIES[a?.kind]) {
  const at = a.stay && Number.isFinite(a.x) && Number.isFinite(a.z) ? [a.x, a.z] : [player.pos.x - 8, player.pos.z - 10];
  creatures.add(a.kind, ...at, clamp(a.level | 0, 1, 999), { ally: true, stay: !!a.stay, size: clamp(+a.size || 1, 0.8, 1.2), goal: 'sigue', ...(a.hp > 0 ? { hp: +a.hp } : {}) });
}
stored = null;
player.hp = maxHp(); player.stamina = maxSt();
camYaw = player.yaw;
drawBag(); drawLevel(); drawPack(); drawGoal();
$('#play').disabled = false; $('#play').textContent = 'Montar';
$('#play').addEventListener('click', () => { playing = true; camYaw = player.yaw; $('#intro').hidden = true; document.body.classList.add('playing'); drawLevel(); drawGoal(); });
for (const b of document.querySelectorAll('[data-up]')) b.addEventListener('click', () => {
  if (!game.points) return;
  game.points--; game.up[b.dataset.up]++;
  if (b.dataset.up === 'hp') player.hp += 20;
  drawLevel(); save();
});
const eat = (k, hp, food) => {
  if (player.dead || !playing) return;
  if (!game.bag[k]) return say('No te queda ' + ITEMS[k]);
  if (player.hp >= maxHp() && player.food >= 100) return say('Está lleno');
  game.bag[k]--; player.hp = Math.min(maxHp(), player.hp + hp); player.food = Math.min(100, player.food + food);
  say(`+${hp} vida`); drawBag();
};
$('#b-meat').addEventListener('click', () => eat('meat', 25, 30));
$('#b-berry').addEventListener('click', () => eat('berry', 5, 8));
$('#again').addEventListener('click', () => {
  const home = builds.nearest('chest', player.pos);
  if (home) { player.goto(home.p.at.x, home.p.at.z + 5); camYaw = player.yaw; }
  player.revive(); player.hp = maxHp(); player.stamina = maxSt(); player.food = 100;
  creatures.clear(); $('#dead').hidden = true; drawRide(); save();
});

/* ---------- Paneles: fabricar, manada y gráficos ---------- */
function openPanel(id) {
  if (player.dead || meter.run) return;
  if (building) setBuild(null);
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== id;
  paused = !!id;
  if (id === 'craft') drawCraft();
  if (id === 'pack') drawPackPanel();
}
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => openPanel(b.dataset.open));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => openPanel(null));
function row(title, info, action, enabled, fn) {
  const li = document.createElement('li'), d = document.createElement('div'), t = document.createElement('b'), s = document.createElement('span');
  t.textContent = title; s.textContent = info; d.append(t, s); li.append(d);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.disabled = !enabled; b.addEventListener('click', fn); li.append(b); }
  return li;
}
function drawCraft() {
  $('#recipes').replaceChildren(...RECIPES.map((r) => {
    const n = game.gear[r.id] || 0, cost = costOf(r, game.gear), max = r.gear && n >= r.gear;
    const lock = r.need && !game.gear[r.need];
    return row(r.name + (r.gear > 1 ? ` · ${n}/${r.gear}` : ''), `${r.info}\n${max ? (r.gear > 1 ? 'Al máximo' : 'Ya la tienes') : lock ? `Antes necesitas: ${RECIPES.find((q) => q.id === r.need).name.toLowerCase()}` : costText(cost)}`, max ? '' : 'Fabricar', !lock && canPay(game.bag, cost), () => {
      if (!canPay(game.bag, cost)) return;
      pay(game.bag, cost);
      if (r.gear) { game.gear[r.id]++; say(r.name + ' ✓', 'big'); } else gain(r.give, true);
      addXp(6); drawBag(); drawCraft(); drawGoal(); save();
    });
  }));
  $('#stock').textContent = Object.keys(ITEMS).map((k) => `${game.bag[k]} ${ITEMS[k]}`).join(' · ');
}
function drawPack() { const n = creatures.pack().length; $('#b-pack').hidden = !n; $('#npack').textContent = n; }
function drawPackPanel() {
  $('#allies').replaceChildren(...creatures.pack().map((c) => row(`${c.sp.name.replace(' salvaje', '')} · Nv ${c.level}`, `${c.sp.perk}\nVida ${Math.round((c.hp / c.maxHp) * 100)} %`, c.stay ? 'Que me siga' : 'Que se quede', true, () => { c.stay = !c.stay; drawPackPanel(); save(); })));
}

/* ---------- Construir ---------- */
function setBuild(t) {
  building = t;
  document.body.classList.toggle('building', !!t);
  $('#attack span').textContent = t ? 'Colocar' : 'Atacar'; $('#dart span').textContent = t ? 'Quitar' : ammo.label;
  builds.ghost(t, player.pos, player.yaw, true);
  drawLevel(); drawGoal(); drawBag(); drawRide();
}
$('#b-build').addEventListener('click', () => { if (!player.dead && !meter.run) setBuild(building ? null : 'floor'); });
$('#b-done').addEventListener('click', () => setBuild(null));
const tray = {};
for (const [t, p] of Object.entries(PIECES)) {
  const b = document.createElement('button'), n = document.createElement('b'), c = document.createElement('span');
  n.textContent = p.name; c.textContent = costText(p.cost).replace(' · ', '\n'); b.append(n, c);
  b.addEventListener('click', () => setBuild(t));
  $('#pieces').append(b); tray[t] = b;
}
function drawTray() { for (const t in tray) { tray[t].setAttribute('aria-pressed', t === building); tray[t].classList.toggle('poor', !canPay(game.bag, PIECES[t].cost)); } }
function placePiece() {
  const cost = PIECES[building].cost, p = builds.aim(building, player.pos, player.yaw), bad = builds.why(p);
  if (bad) return say(bad);
  if (!canPay(game.bag, cost)) return say('Te falta material');
  pay(game.bag, cost); builds.place(p); shake += 0.4; addXp(3);
  if (building === 'floor' || building === 'chest') game.flags[building] = true;
  drawBag(); drawGoal(); save();
}
$('#attack').addEventListener('pointerdown', () => { if (building && !player.dead) placePiece(); });
$('#dart').addEventListener('pointerdown', () => {
  if (player.dead || !playing || meter.run) return;
  if (!building) { firing = ammo.id === 'bullet'; return shoot(); }
  const p = builds.removeNear(player.pos, player.yaw);
  if (!p) return say('No hay ninguna pieza cerca');
  const back = {}; for (const k in PIECES[p.t].cost) back[k] = Math.ceil(PIECES[p.t].cost[k] / 2);
  gain(back, true); save();
});

/* ---------- Dardos y doma ---------- */
const darts = [], dartGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5).rotateX(Math.PI / 2), shotMats = Object.fromEntries(AMMO.map((a) => [a.id, new THREE.MeshBasicMaterial({ color: a.color })]));
let firing = false, reload = 0;
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('#dart').addEventListener(t, () => { firing = false; });
function drawAmmo() {
  $('#dart b').textContent = game.bag[ammo.id];
  if (!building) $('#dart span').textContent = ammo.label;
  $('#dart').classList.toggle('empty', !game.bag[ammo.id] && !building);
  $('#dart').dataset.ammo = ammo.id;
  $('#swap').hidden = usable().length < 2 || !!building;
  if (player) player.gun = ammo.gear || (game.gear.rifle ? 'rifle' : game.gear.crossbow ? 'crossbow' : null);
}
$('#swap').addEventListener('click', () => { const l = usable(); ammo = l[(l.indexOf(ammo) + 1) % l.length]; drawAmmo(); });
function pickAim() {
  let best = null, bs = 1e9;
  for (const c of [...creatures.all, ...sky2.list]) {
    if (c.ally || c.dead || c.ridden || c.wait > 0 || (c.docile > 0 && ammo.id === 'mdart')) continue;
    const dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), a = Math.min(Math.abs(wrapAngle(to - player.yaw)), Math.abs(wrapAngle(to - camYaw)));
    if (d > (c.flyer ? 75 : 50) || a > 0.75) continue;
    const s = d + a * 28 + (c.out ? 25 : 0) + (c.flyer ? 20 : 0); if (s < bs) { bs = s; best = c; }
  }
  return best;
}
function shoot() {
  if (!game.bag[ammo.id]) { firing = false; return say(`Sin ${ITEMS[ammo.id]}: fabrícalos`.replace('balas: fabrícalos', 'balas: fabrícalas')); }
  if (reload > 0) return;
  if (!aimed) return say('Ningún animal a tiro');
  game.bag[ammo.id]--; reload = ammo.wait; drawBag();
  if (player.mode === 'foot') { player.yaw = Math.atan2(aimed.pos.x - player.pos.x, aimed.pos.z - player.pos.z); player.recoil(); }
  const m = new THREE.Mesh(dartGeo, shotMats[ammo.id]), k = player.mode === 'foot' ? 1.1 : 0.6;
  m.position.set(player.pos.x + Math.sin(player.yaw) * k, player.pos.y + (player.mode === 'foot' ? 1.4 : player.form.eye + 0.9), player.pos.z + Math.cos(player.yaw) * k);
  if (ammo.id === 'bullet') { fx.burst(m.position.x, m.position.y, m.position.z, 0xffc060, 4); shake += 0.35; }
  scene.add(m); darts.push({ m, c: aimed, t: 2.5, ammo });
}
const V = new THREE.Vector3();
function flyDarts(dt) {
  reload -= dt;
  if (firing && reload <= 0 && !player.dead && !building) { if (aimed) shoot(); else firing = false; }
  for (const d of [...darts]) {
    V.copy(d.c.pos); V.y += d.c.sp.h * 0.55;
    const left = V.distanceTo(d.m.position), go = d.ammo.speed * dt; d.t -= dt;
    d.m.lookAt(V);
    if (left > go && d.t > 0) { d.m.translateZ(go); continue; }
    scene.remove(d.m); darts.splice(darts.indexOf(d), 1);
    if (d.t <= 0 || d.c.dead) continue;
    let c = d.c;
    if (c.flyer) {
      if (c.wait > 0) continue;
      sky2.take(c); // pasa de adorno del cielo a animal del valle
      const f = c; c = creatures.add('ptero', f.pos.x, f.pos.z, Math.max(1, game.level), { goal: 'huye', scare: 12 });
      c.alt = Math.max(0, f.pos.y - c.gy); for (const o of darts) if (o.c === f) o.c = c;
    }
    if (!creatures.all.includes(c)) continue;
    target = c; targetT = 5;
    if (d.ammo.id === 'bullet') {
      const r = creatures.shot(c, 30 * (1 + 0.15 * game.up.dmg)); prey = c;
      fx.burst(V.x, V.y, V.z, 0x8e1f16, 6);
      if (r === 'muerte') downed(c);
      if (r === 'manso') calmed(c, 'se rinde');
      continue;
    }
    fx.burst(V.x, V.y, V.z, d.ammo.color, 5);
    if (d.ammo.id === 'mdart') { if (creatures.soothe(c) === 'manso') calmed(c, 'calmado'); continue; }
    if (creatures.dart(c) === 'cae') { say(`${c.sp.name} dormido`, 'big'); game.flags.slept = true; addXp(8); drawGoal(); }
  }
}
function calmed(c, how) { say(`${c.sp.name} ${how}: móntalo`, 'big'); addXp(8); fx.heart(c.pos.x, c.pos.y + c.sp.h * 0.7, c.pos.z); }

/* ---------- Bajar y montar ---------- */
let mountable = null; // 'rex' o el animal que tienes al lado
function drawRide() {
  const foot = player.mode === 'foot';
  $('#sprint').textContent = player.form.fly ? 'Subir' : 'Correr';
  $('#attack span').textContent = building ? 'Colocar' : foot ? 'Golpear' : 'Atacar';
  $('#ride').textContent = !foot ? 'Bajar' : mountable === 'rex' ? 'Montar tu rex' : mountable ? `Montar ${mountable.sp.name}` : '';
  $('#ride').hidden = !!building || player.dead || (foot && !mountable);
}
function findMount() {
  if (player.mode !== 'foot') return null;
  let best = null, bd = 99;
  // Con dos al alcance, tu rex cede el turno al otro animal.
  const near = (c, pos, r) => { const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) - r, w = d + (c === 'rex' ? 6 : 0); if (d < (c === 'rex' ? 4 : 3) && w < bd) { bd = w; best = c; } };
  near('rex', player.rex.pos, 1.2);
  for (const c of creatures.all) if (creatures.rideable(c)) near(c, c.pos, c.sp.r);
  return best;
}
$('#ride').addEventListener('click', () => {
  if (player.dead || meter.run) return;
  if (player.mode !== 'foot') {
    if (player.alt > 1.5) return say('Suelta «Subir» y espera a tocar suelo');
    const c = player.beast;
    player.dismount(); if (c) creatures.release(c);
  } else {
    const to = findMount();
    if (!to) return;
    if (to === 'rex') player.rideRex();
    else {
      player.ride(to); game.flags.rode = true;
      say(to.sp.fly ? 'Mantén «Subir» para volar' : `Montas un ${to.sp.name}`, 'big'); drawGoal();
    }
  }
  camYaw = player.yaw; mountable = null; drawAmmo(); drawRide(); save();
});
let food = null; // animal dormido al alcance
$('#feedit').addEventListener('click', () => {
  if (!food || food.fed > 0) return;
  if (creatures.pack().length >= MAX_PACK) return say(`Tu manada ya tiene ${MAX_PACK}`);
  const kib = game.bag.kibble > 0, k = kib ? 'kibble' : food.sp.eats, n = kib ? 1 : 2;
  if (game.bag[k] < n) return say(`Necesitas ${n} ${ITEMS[k]}`);
  game.bag[k] -= n; drawBag(); target = food; targetT = 5;
  if (creatures.feed(food, kib ? 3 : 1)) {
    say(`¡${food.sp.name.replace(' salvaje', '')} es tuyo!`, 'big'); fx.heart(food.pos.x, food.pos.y + food.sp.h * 0.7, food.pos.z);
    game.flags.tamed = true; addXp(food.sp.xp * 2); drawPack(); drawGoal(); save(); food = null;
  }
});

/* ---------- Mordisco: animales primero, luego recursos ---------- */
const mouth = new THREE.Vector3();
function onBite() {
  player.mouth(mouth);
  let best = null, bd = 99;
  for (const c of creatures.all) {
    if (c.sink || c.ally) continue;
    const d = Math.hypot(c.pos.x - mouth.x, c.pos.z - mouth.z) - c.sp.r, w = d + (c.dead ? 2 : 0) + (c.out ? 3 : 0);
    if (c !== player.beast && d < player.form.reach && (c.alt || 0) < player.alt + 3.5 && w < bd) { bd = w; best = c; }
  }
  if (best) {
    const r = creatures.bite(best, damage());
    fx.burst(lerp(best.pos.x, mouth.x, 0.5), best.pos.y + 1.6, lerp(best.pos.z, mouth.z, 0.5), 0x8e1f16, 8);
    shake += 0.5 * player.form.heavy; target = best; targetT = 4; prey = best;
    if (r === 'carne') { gain({ meat: Math.ceil(best.sp.meat / 2) }); addXp(4); }
    if (r === 'muerte') downed(best);
    return;
  }
  let obj = null; bd = 99;
  world.near(mouth.x, mouth.z, 5, (o, d) => { const e = d - (KINDS[o.kind].solid || 1.5) * o.s; if (KINDS[o.kind].hp && e < player.form.reach && e < bd) { bd = e; obj = o; } });
  if (!obj || player.alt > 4) return;
  const k = KINDS[obj.kind], broke = world.hit(obj, damage(), player.pos.x, player.pos.z);
  fx.burst(obj.x, obj.y + 1.6, obj.z, k.chip, broke ? 14 : 7);
  shake += (broke ? 0.9 : 0.4) * Math.max(0.2, player.form.heavy);
  const part = {};
  for (const r in k.give) part[r] = broke ? k.give[r] : Math.ceil(k.give[r] / 4);
  gain(part); addXp(broke ? 6 : 2); drawGoal();
}
function downed(c) { say(`${c.sp.name} abatido`, 'big'); addXp(c.sp.xp * (1 + 0.1 * c.level)); }
function onHurt(d, c) {
  if (!d) { // baja causada por la pelea entre animales
    if (c.ally) { say(`Has perdido a tu ${c.sp.name.replace(' salvaje', '')}`, 'big'); drawPack(); save(); } else downed(c);
    return;
  }
  shake += 0.4 + 0.6 * player.form.heavy;
  if (player.beast) {
    // Los golpes los recibe tu montura; si cae, sales despedido.
    const b = player.beast, mine = b.ally;
    if (creatures.bite(b, d * (1 - 0.15 * game.gear.saddle)) === 'muerte') { player.dismount(); drawRide(); say(`Tu ${b.sp.name} ha caído`, 'big'); if (mine) { drawPack(); save(); } }
  } else player.hurt(d * (player.mode === 'foot' ? 1.4 : 1 - 0.15 * game.gear.saddle));
  if (navigator.vibrate) try { navigator.vibrate(30); } catch { /* no disponible */ }
}

/* ---------- Medidor de fps y prueba efecto a efecto ---------- */
const DROP = ['rays', 'water', 'grass', 'bloom', 'shadows', 'dense'];
function measure(ms) {
  meter.frames++; meter.t += ms;
  if (meter.t >= 500) {
    fps = (meter.frames * 1000) / meter.t; meter.frames = meter.t = 0;
    $('#fps').textContent = Math.round(fps);
    $('#perf').classList.toggle('bad', fps < 30);
    // Si va justo: primero baja la nitidez, después apaga el efecto más caro.
    if (playing && !paused && !meter.run && !document.hidden) {
      meter.slow = fps < 33 ? meter.slow + 1 : 0;
      if (meter.slow >= 6) {
        meter.slow = 0;
        const k = DROP.find((e) => set[e]);
        if (ratio > 1.25) { ratio = Math.max(1.25, ratio - 0.25); resize(); } else if (k) { apply(k, false); say(`${EFFECTS.find((e) => e[0] === k)[1]}: apagado para ir fluido`); }
      }
    }
  }
  const r = meter.run;
  if (!r) return;
  r.left -= ms;
  if (r.left < r.keep) r.times.push(ms);
  const total = Math.max(0, r.left) + (r.plan.length - 1 - r.i) * 4200;
  $('#mtext').textContent = `Midiendo… ${Math.ceil(total / 1000)} s`;
  if (r.left > 0) return;
  const avg = (r.times.length * 1000) / r.times.reduce((a, b) => a + b, 0), worst = [...r.times].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(r.times.length / 20)));
  const low = (1000 * worst.length) / worst.reduce((a, b) => a + b, 0), k = r.plan[r.i];
  const kept = !k || avg >= 30; r.rows.push({ k, avg, low, kept });
  if (k && !kept) apply(k, false); // por debajo de 30: descartado
  if (++r.i < r.plan.length) { apply(r.plan[r.i], true); r.left = 4200; r.times = []; return; }
  finish(r);
}
function finish(r) {
  meter.run = null;
  player.goto(...r.home); camYaw = player.yaw;
  let prev = r.rows[0].avg;
  const lines = r.rows.map(({ k, avg, kept }) => {
    if (!k) return `Sin efectos: ${avg.toFixed(0)} fps`;
    const t = `${EFFECTS.find((e) => e[0] === k)[1]}: ${prev.toFixed(0)} → ${avg.toFixed(0)} ${kept ? '✓' : '✗ descartado'}`;
    if (kept) prev = avg;
    return t;
  });
  const ok = prev >= 30, low = Math.min(...r.rows.filter((x) => x.kept).map((x) => x.low));
  $('#mtext').textContent = ok ? 'Aprobado' : 'Por debajo de 30';
  $('#mdata').textContent = lines.join('\n') + `\nPeor momento: ${low.toFixed(0)} fps · nitidez ×${ratio.toFixed(2)}\n${Math.round(info.tris / 1000)} mil triángulos · ${info.calls} dibujos · ${innerWidth}×${innerHeight}`;
  $('#mclose').hidden = false; save();
  window.__result = { ok, rows: r.rows, ratio, ...info };
}
const info = { tris: 0, calls: 0 };
$('#perf').addEventListener('click', () => {
  if (!playing || meter.run || player.dead) return;
  openPanel(null); if (building) setBuild(null);
  if (player.mode !== 'rex') { const b = player.beast; if (b) { player.dismount(); creatures.release(b); } player.rideRex(); drawRide(); }
  save();
  const home = [player.pos.x, player.pos.z];
  // La prueba se corre junto al río: es donde más trabaja el móvil.
  let z = player.pos.z; while (Math.abs(riverDist(player.pos.x, z) - 18) > 1.5) z += 1;
  player.goto(player.pos.x, z); player.yaw = camYaw = Math.PI / 2;
  meter.run = { i: 0, plan: [null, 'dense', 'shadows', 'grass', 'tex', 'water', 'bloom', 'rays', 'sunset'], left: 5200, keep: 3000, times: [], rows: [], home };
  for (const [k] of EFFECTS) apply(k, false);
  $('#mdata').textContent = 'El dino corre solo junto al río mientras enciendo los efectos de uno en uno. No toques la pantalla.';
  $('#mclose').hidden = true; $('#mbox').hidden = false;
});
$('#mclose').addEventListener('click', () => { $('#mbox').hidden = true; });
const auto = { x: 0, y: 1, sprint: true, attack: false }, still = { x: 0, y: 0 }, ctl = { x: 0, y: 0, sprint: false, attack: false };

/* ---------- Bucle ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3(0, -99, 0);
let last = performance.now(), time = 0, saveT = 0, barT = 0;
function step(dt) {
  time += dt; shaderTime.value = time % 3600;
  const testing = !!meter.run, live = playing && !paused;
  world.update(dt, player.pos.x, player.pos.z, camYaw, Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
  if (live) {
    let inp = ctl;
    if (testing) {
      // Sigue la orilla a la misma distancia del agua.
      const ahead = (a) => Math.abs(riverDist(player.pos.x + Math.sin(a) * 14, player.pos.z + Math.cos(a) * 14) - 18);
      camYaw = player.yaw; auto.x = ahead(player.yaw - 0.35) < ahead(player.yaw + 0.35) ? 0.3 : -0.3;
      inp = auto; player.stamina = maxSt(); player.hp = maxHp();
    } else Object.assign(ctl, { x: input.x, y: input.y, sprint: input.sprint, attack: input.attack && !building });
    player.update(dt, inp, camYaw, maxSt(), onBite);
    game.dist += testing ? 0 : player.moved;
    if (player.wet && player.speed > 1 && Math.random() < dt * 9) fx.dust(player.pos.x + (Math.random() - 0.5) * 2, player.pos.z + (Math.random() - 0.5) * 2, 0.4);
    const fire = builds.nearest('fire', player.pos); player.safe = !!fire && fire.d < 16;
    if (prey && (prey.dead || prey.out || prey.docile > 0)) prey = null;
    creatures.update(dt, player, game.level, onHurt, prey);
    flyDarts(dt);
    if (!player.dead && !testing) {
      player.food = Math.max(0, player.food - dt * 0.28);
      if (player.food <= 0) player.hp -= dt * 1.5; else if (player.hp < maxHp()) player.hp = Math.min(maxHp(), player.hp + dt * (player.safe ? 5 : 0.5));
      if (player.alt < 2) for (const f of player.mode === 'rex' ? [0, 3.5] : [0]) world.near(player.pos.x + Math.sin(player.yaw) * f, player.pos.z + Math.cos(player.yaw) * f, 3, (o, d) => {
        const k = KINDS[o.kind];
        if (k.touch && d < k.touch + (player.mode === 'foot' ? 0 : 0.8)) { world.take(o); fx.burst(o.x, o.y + 0.8, o.z, k.chip, 7); gain(k.give); addXp(o.kind === 'egg' ? 15 : 2); drawGoal(); }
      });
      if (player.hp <= 0) {
        if (building) setBuild(null);
        player.die(); firing = false; shake += 1.5; drawRide();
        const home = builds.nearest('chest', player.pos);
        if (!home) for (const k in game.bag) game.bag[k] -= Math.floor(game.bag[k] / 3);
        $('#deadtext').textContent = home ? 'Tu baúl lo ha guardado todo. Vuelves a tu base.' : 'Pierdes un tercio de lo que llevabas. Con un baúl en tu base no perderías nada.';
        drawBag(); save(); setTimeout(() => { $('#dead').hidden = false; }, 1500);
      }
    }
    if (building) builds.ghost(building, player.pos, player.yaw, canPay(game.bag, PIECES[building].cost));
  } else if (!playing) player.update(dt, still, camYaw, maxSt(), () => {});
  builds.update(dt, player.pos);
  sky2.update(dt, player.pos.x, player.pos.z, camYaw);
  fx.update(dt);

  /* Cámara: sigue por detrás, se mece con el peso y tiembla en cada pisada. */
  if (!playing) camYaw = player.yaw + 2.6 + Math.sin(time * 0.15) * 0.25;
  camYaw -= input.lookX * 0.0065; camPitch = clamp(camPitch + input.lookY * 0.004, 0.04, 0.95);
  if (input.looking) idleLook = 0; else idleLook += dt;
  input.lookX = input.lookY = 0;
  if (live && idleLook > 1.2 && player.speed > 0.5) {
    const diff = wrapAngle(player.yaw - camYaw);
    camYaw = wrapAngle(camYaw + diff * (1 - Math.exp(-1.5 * (0.35 + 0.65 * Math.max(0, Math.cos(diff))) * dt)));
    camPitch = damp(camPitch, 0.24, 0.6, dt);
  }
  const fast = clamp(player.speed / 12, 0, 1), dist = playing ? (reachCam = damp(reachCam, player.form.dist, 4, dt)) * (1 + fast * 0.18) + (building ? 5 : 0) : 11;
  eye = damp(eye, player.form.eye, 5, dt); nearFade.value = damp(nearFade.value, building ? 1 : player.form.near, 4, dt);
  shake = Math.max(0, shake - dt * 5.5 * (0.3 + shake));
  const sway = Math.sin(time * 5.2) * 0.12 * fast * player.form.heavy, bob = shake * 0.2 * Math.sin(time * 42);
  const ly = player.pos.y + eye;
  look.set(player.pos.x + Math.sin(player.yaw) * 1.5 * fast, Math.abs(look.y - ly) > 8 ? ly : damp(look.y, ly, 8, dt), player.pos.z + Math.cos(player.yaw) * 1.5 * fast);
  camPos.set(look.x - Math.sin(camYaw) * Math.cos(camPitch) * dist, look.y + Math.sin(camPitch) * dist, look.z - Math.cos(camYaw) * Math.cos(camPitch) * dist);
  camPos.y = Math.max(camPos.y, groundY(camPos.x, camPos.z) + 0.6 + 0.7 * player.form.near, WATER + 0.6);
  camera.position.copy(camPos);
  camera.lookAt(look);
  camera.translateX(sway); camera.translateY(bob);
  camera.rotateZ(sway * 0.05 - player.turn * fast * 0.022 + bob * 0.02);
  camera.updateMatrixWorld();
  mats.grassAt.value.set(camera.position.x - Math.sin(camYaw) * -30, camera.position.z + Math.cos(camYaw) * 30);
  updateEnv(dt); rain.update(dt, camera, fx.scale.value);
  sky.update(dt, camera, player.pos, camYaw);
  water.update(camera.position.x, camera.position.z);

  if ((saveT += dt) > 5) { saveT = 0; if (live) save(); }
  if ((barT += dt) > 0.08) { barT = 0; hud(); }
  targetT -= dt;
}
const SP = new THREE.Vector3();
function hud() {
  const kmh = player.speed * 3.6;
  $('#kmh').textContent = Math.round(kmh);
  $('#speed').style.transform = `scaleX(${clamp(kmh / 44, 0, 1)})`;
  $('#dist').textContent = Math.floor(game.dist).toLocaleString('es-ES') + ' m';
  const b = player.beast; $('#hp').style.transform = `scaleX(${clamp(b ? b.hp / b.maxHp : player.hp / maxHp(), 0, 1)})`;
  $('#st').style.transform = `scaleX(${clamp(player.stamina / maxSt(), 0, 1)})`;
  $('#fd').style.transform = `scaleX(${player.food / 100})`;
  const live = playing && !paused && !building && !player.dead && !meter.run;
  /* Animal dormido al alcance: botón de alimentar. */
  food = null;
  if (live) for (const c of creatures.all) if (c.out && Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z) < c.sp.r + (player.mode === 'rex' ? 7.5 : 4.5)) food = c;
  const near = live ? findMount() : null; if (near !== mountable) { mountable = near; } if (playing) drawRide();
  $('#feedit').hidden = !food;
  if (food) {
    const kib = game.bag.kibble > 0;
    $('#feedit').textContent = food.fed > 0 ? 'Comiendo…' : kib ? 'Dar pienso' : `Dar 2 ${ITEMS[food.sp.eats]}`;
    $('#feedit').disabled = food.fed > 0; target = food; targetT = 1;
  }
  /* Mira del dardo. */
  aimed = live && !food && game.bag[ammo.id] ? pickAim() : null;
  let seen = false;
  if (aimed) { SP.copy(aimed.pos); SP.y += aimed.sp.h * 0.55; SP.project(camera); seen = SP.z < 1 && Math.abs(SP.x) < 1 && Math.abs(SP.y) < 1; }
  $('#aim').hidden = !seen;
  if (seen) $('#aim').style.transform = `translate(${((SP.x + 1) / 2) * innerWidth}px,${((1 - SP.y) / 2) * innerHeight}px)`;

  const t = target, on = t && targetT > 0 && !t.sink && !building && !t.ally && !t.ridden;
  $('#target').hidden = !on;
  if (on) {
    const tame = t.out;
    $('#tname').textContent = t.dead ? `${t.sp.name} · muerde para sacar carne` : tame ? `${t.sp.name} · doma ${Math.round(t.tame * 100)} %` : t.docile > 0 ? `${t.sp.name} · manso ${Math.ceil(t.docile)} s` : `${t.sp.name} · Nv ${t.level}`;
    $('#thp').style.transform = `scaleX(${clamp(tame ? t.tame : t.hp / t.maxHp, 0, 1)})`;
    $('#thp').classList.toggle('tame', tame);
    $('#tsleep').style.transform = `scaleX(${t.dead ? 0 : Math.max(t.sleep, t.calm) / 100})`;
    $('#tsleep').classList.toggle('calm', t.calm > t.sleep);
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last; last = now;
  if (ms > 0 && ms < 1000) measure(ms);
  step(Math.min(ms / 1000, 0.05));
  water.render(renderer, camera);
  post.render(scene, camera);
  info.tris = renderer.info.render.triangles; info.calls = renderer.info.render.calls;
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && playing) save(); });
if (import.meta.env.DEV) window.__g = { THREE, sky2, setAmmo: (i) => { ammo = AMMO[i]; drawAmmo(); }, aimedNow: () => aimed, meter, feedNow: () => { barT = 1; step(1 / 60); return food; }, game, set, player, creatures, world, builds, input, step, camera, scene, info, fx, apply, save, shoot, setBuild, placePiece, drawBag, surfaceY, riverDist, sky, env, setSky, post, setYaw: (y) => { camYaw = y; }, setPitch: (y) => { camPitch = y; } };
requestAnimationFrame(frame);
