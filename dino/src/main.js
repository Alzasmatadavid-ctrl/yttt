import * as THREE from 'three';
import './style.css';
import { loadModels } from './models.js';
import { createInput } from './input.js';
import { createWorld, KINDS } from './world.js';
import { createFx, createSky } from './fx.js';
import { createPlayer } from './player.js';
import { createCreatures } from './creatures.js';
import { clamp, damp, groundY, lerp, wrapAngle } from './util.js';

const $ = (s) => document.querySelector(s);
const ITEMS = { wood: 'madera', stone: 'piedra', fiber: 'fibra', berry: 'bayas', meat: 'carne', egg: 'huevos' };
const SAVE = 'valle-rex-1';

/* ---------- Partida guardada en este móvil ---------- */
const game = { level: 1, xp: 0, points: 0, up: { hp: 0, stamina: 0, dmg: 0 }, bag: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, egg: 0 }, dist: 0 };
try {
  const s = JSON.parse(localStorage.getItem(SAVE));
  if (s) {
    for (const k of ['level', 'xp', 'points', 'dist']) if (Number.isFinite(s[k])) game[k] = s[k];
    for (const g of ['up', 'bag']) for (const k in game[g]) if (Number.isFinite(s[g]?.[k])) game[g][k] = s[g][k];
  }
} catch { /* sin memoria disponible: se juega igual */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(game)); } catch { /* igual */ } };
const maxHp = () => 100 + game.up.hp * 20, maxSt = () => 100 + game.up.stamina * 20, damage = () => 26 * (1 + 0.15 * game.up.dmg);
const needXp = () => 40 + game.level * 30;

/* ---------- Escena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcbe6dd, 55, 128);
scene.background = new THREE.Color(0xcbe6dd);
scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x7d9a55, 1.9));
const sun = new THREE.DirectionalLight(0xffedc4, 2.4);
sun.position.set(20, 26, 30);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 700);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 64 : 50;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const input = createInput(document);
const world = createWorld(scene), fx = createFx(scene), sky = createSky(scene);

/* ---------- Avisos ---------- */
const feed = $('#feed');
function say(text, cls = '') {
  const d = document.createElement('div');
  d.textContent = text; d.className = cls;
  feed.append(d);
  while (feed.children.length > 4) feed.firstChild.remove();
  setTimeout(() => d.remove(), 2200);
}
function gain(give) {
  for (const k in give) { game.bag[k] += give[k]; say(`+${give[k]} ${ITEMS[k]}`); }
  drawBag();
}
function addXp(n) {
  game.xp += n;
  while (game.xp >= needXp()) { game.xp -= needXp(); game.level++; game.points++; say(`¡Nivel ${game.level}!`, 'big'); }
  drawLevel();
}
function drawBag() { for (const k in ITEMS) $(`#i-${k}`).textContent = game.bag[k]; }
function drawLevel() {
  $('#lvl').textContent = 'Nv ' + game.level;
  $('#xp').style.transform = `scaleX(${game.xp / needXp()})`;
  $('#levelup').hidden = !game.points || !playing;
}

/* ---------- Arranque ---------- */
let playing = false, player, creatures, shake = 0, camYaw = 0, camPitch = 0.3, idleLook = 9, target = null, targetT = 0;
await loadModels();
player = createPlayer(scene, { world, fx, onStep: (p) => { shake = Math.min(1.6, shake + p * 0.55); } });
creatures = createCreatures(scene, { world, fx });
player.hp = maxHp(); player.stamina = maxSt();
drawBag(); drawLevel();
$('#play').disabled = false; $('#play').textContent = 'Montar';
$('#play').addEventListener('click', () => { playing = true; $('#intro').hidden = true; document.body.classList.add('playing'); drawLevel(); });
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
  player.revive(); player.hp = maxHp(); player.stamina = maxSt(); player.food = 100;
  creatures.clear(); $('#dead').hidden = true;
});

/* ---------- Mordisco: animales primero, luego recursos ---------- */
const mouth = new THREE.Vector3();
function onBite() {
  player.mouth(mouth);
  let best = null, bd = 99;
  for (const c of creatures.all) {
    if (c.sink) continue;
    const d = Math.hypot(c.pos.x - mouth.x, c.pos.z - mouth.z) - c.sp.r;
    if (d < 3 && d + (c.dead ? 2 : 0) < bd) { bd = d + (c.dead ? 2 : 0); best = c; }
  }
  if (best) {
    const r = creatures.bite(best, damage());
    fx.burst(lerp(best.pos.x, mouth.x, 0.5), best.pos.y + 1.6, lerp(best.pos.z, mouth.z, 0.5), 0xf2694c, 8);
    shake += 0.5; target = best; targetT = 4;
    if (r === 'carne') { gain({ meat: Math.ceil(best.sp.meat / 2) }); addXp(4); }
    if (r === 'muerte') { say(`${best.sp.name} abatido`, 'big'); addXp(best.sp.xp * (1 + 0.1 * best.level)); }
    return;
  }
  let obj = null; bd = 99;
  world.near(mouth.x, mouth.z, 5, (o, d) => { const e = d - (KINDS[o.kind].solid || 1.5) * o.s; if (KINDS[o.kind].hp && e < 2.6 && e < bd) { bd = e; obj = o; } });
  if (!obj) return;
  const k = KINDS[obj.kind], broke = world.hit(obj, damage(), player.pos.x, player.pos.z);
  fx.burst(obj.x, obj.y + 1.6, obj.z, k.chip, broke ? 14 : 7);
  shake += broke ? 0.9 : 0.4;
  const part = {};
  for (const r in k.give) part[r] = broke ? k.give[r] : Math.ceil(k.give[r] / 4);
  gain(part); addXp(broke ? 6 : 2);
}
function onHurt(d) {
  player.hurt(d); shake += 1;
  if (navigator.vibrate) try { navigator.vibrate(30); } catch { /* no disponible */ }
}

/* ---------- Medidor de fps ---------- */
const meter = { frames: 0, t: 0, slow: 0, fps: 0, run: null };
function measure(ms) {
  meter.frames++; meter.t += ms;
  if (meter.t >= 500) {
    meter.fps = (meter.frames * 1000) / meter.t; meter.frames = meter.t = 0;
    $('#fps').textContent = Math.round(meter.fps);
    $('#perf').classList.toggle('bad', meter.fps < 30);
    // Si va justo, baja un poco la nitidez antes de perder fluidez.
    if (playing && !document.hidden) {
      meter.slow = meter.fps < 42 ? meter.slow + 1 : 0;
      if (meter.slow >= 5 && ratio > 1) { ratio = Math.max(1, ratio - 0.25); meter.slow = 0; resize(); }
    }
  }
  const r = meter.run;
  if (!r) return;
  r.left -= ms;
  if (r.left < 20000) r.times.push(ms);
  $('#mtext').textContent = `Midiendo… ${Math.max(0, Math.ceil(r.left / 1000))} s`;
  if (r.left > 0) return;
  meter.run = null;
  const total = r.times.reduce((a, b) => a + b, 0), avg = (r.times.length * 1000) / total;
  const worst = [...r.times].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(r.times.length / 20)));
  const low = 1000 / (worst.reduce((a, b) => a + b, 0) / worst.length);
  const ok = avg >= 30 && low >= 28;
  $('#mtext').textContent = `${ok ? 'Aprobado' : 'Por debajo de 30'}`;
  $('#mdata').textContent = `Media ${avg.toFixed(1)} fps · peores momentos ${low.toFixed(1)} fps\nNitidez ×${ratio.toFixed(2)} · ${Math.round(info.tris / 1000)} mil triángulos · ${info.calls} dibujos\nPaso 1 · ${innerWidth}×${innerHeight}`;
  $('#mclose').hidden = false;
  window.__result = { avg, low, ratio, ...info };
}
const info = { tris: 0, calls: 0 };
$('#perf').addEventListener('click', () => {
  if (!playing || meter.run || player.dead) return;
  meter.run = { left: 22000, times: [] };
  $('#mdata').textContent = 'El dino corre solo por el valle. No toques la pantalla.';
  $('#mclose').hidden = true; $('#mbox').hidden = false;
});
$('#mclose').addEventListener('click', () => { $('#mbox').hidden = true; });
const auto = { x: 0, y: 1, sprint: true, attack: false, lookX: 0, lookY: 0, looking: false };

/* ---------- Bucle ---------- */
const camPos = new THREE.Vector3(), look = new THREE.Vector3();
let last = performance.now(), time = 0, saveT = 0, barT = 0;
function step(dt) {
  time += dt;
  const testing = !!meter.run, inp = testing ? auto : input;
  if (testing) { auto.x = Math.sin(time * 0.6) * 0.45; player.stamina = maxSt(); player.hp = maxHp(); }
  world.update(dt, player.pos.x, player.pos.z);
  if (playing) {
    player.update(dt, inp, camYaw, maxSt(), onBite);
    game.dist += player.moved;
    creatures.update(dt, player, game.level, onHurt);
    if (!player.dead) {
      player.food = Math.max(0, player.food - dt * 0.28);
      if (player.food <= 0) player.hp -= dt * 1.5; else if (player.hp < maxHp()) player.hp = Math.min(maxHp(), player.hp + dt * 0.5);
      for (const f of [0, 3.5]) world.near(player.pos.x + Math.sin(player.yaw) * f, player.pos.z + Math.cos(player.yaw) * f, 3, (o, d) => {
        const k = KINDS[o.kind];
        if (k.touch && d < k.touch + 0.8) { world.take(o); fx.burst(o.x, o.y + 0.8, o.z, k.chip, 7); gain(k.give); addXp(o.kind === 'egg' ? 15 : 2); }
      });
      if (player.hp <= 0) {
        player.die(); shake += 1.5;
        for (const k in game.bag) game.bag[k] -= Math.floor(game.bag[k] / 3);
        drawBag(); save(); setTimeout(() => { $('#dead').hidden = false; }, 1500);
      }
    }
  } else player.update(dt, { x: 0, y: 0 }, camYaw, maxSt(), () => {});
  fx.update(dt);

  /* Cámara: sigue por detrás, se mece con el peso y tiembla en cada pisada. */
  if (!playing) camYaw = player.yaw + 2.6 + Math.sin(time * 0.15) * 0.25;
  camYaw -= input.lookX * 0.0065; camPitch = clamp(camPitch + input.lookY * 0.004, 0.08, 0.95);
  if (input.looking) idleLook = 0; else idleLook += dt;
  input.lookX = input.lookY = 0;
  if (playing && idleLook > 1.2 && player.speed > 0.5) {
    const diff = wrapAngle(player.yaw - camYaw);
    camYaw = wrapAngle(camYaw + diff * (1 - Math.exp(-1.5 * (0.35 + 0.65 * Math.max(0, Math.cos(diff))) * dt)));
    camPitch = damp(camPitch, 0.3, 0.6, dt);
  }
  const fast = clamp(player.speed / 12, 0, 1), dist = playing ? 14 + fast * 2.5 : 11;
  shake = Math.max(0, shake - dt * 5.5 * (0.3 + shake));
  const sway = Math.sin(time * 5.2) * 0.12 * fast, bob = shake * 0.2 * Math.sin(time * 42);
  look.set(player.pos.x + Math.sin(player.yaw) * 1.5 * fast, damp(look.y || 4, player.pos.y + 4.2, 8, dt), player.pos.z + Math.cos(player.yaw) * 1.5 * fast);
  camPos.set(look.x - Math.sin(camYaw) * Math.cos(camPitch) * dist, look.y + Math.sin(camPitch) * dist, look.z - Math.cos(camYaw) * Math.cos(camPitch) * dist);
  camPos.y = Math.max(camPos.y, groundY(camPos.x, camPos.z) + 1.2);
  camera.position.copy(camPos);
  camera.lookAt(look);
  camera.translateX(sway); camera.translateY(bob);
  camera.rotateZ(sway * 0.05 - player.turn * fast * 0.022 + bob * 0.02);
  sky.position.set(camera.position.x, 0, camera.position.z);

  if ((saveT += dt) > 5) { saveT = 0; if (playing) save(); }
  if ((barT += dt) > 0.08) { barT = 0; hud(); }
  targetT -= dt;
}
function hud() {
  const kmh = player.speed * 3.6;
  $('#kmh').textContent = Math.round(kmh);
  $('#speed').style.transform = `scaleX(${clamp(kmh / 44, 0, 1)})`;
  $('#dist').textContent = Math.floor(game.dist).toLocaleString('es-ES') + ' m';
  $('#hp').style.transform = `scaleX(${clamp(player.hp / maxHp(), 0, 1)})`;
  $('#st').style.transform = `scaleX(${clamp(player.stamina / maxSt(), 0, 1)})`;
  $('#fd').style.transform = `scaleX(${player.food / 100})`;
  const on = target && targetT > 0 && !target.sink;
  $('#target').hidden = !on;
  if (on) {
    $('#tname').textContent = target.dead ? `${target.sp.name} · muerde para sacar carne` : `${target.sp.name} · Nv ${target.level}`;
    $('#thp').style.transform = `scaleX(${clamp(target.hp / target.maxHp, 0, 1)})`;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last; last = now;
  if (ms > 0 && ms < 1000) measure(ms);
  step(Math.min(ms / 1000, 0.05));
  renderer.render(scene, camera);
  info.tris = renderer.info.render.triangles; info.calls = renderer.info.render.calls;
}
document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && playing) save(); });
requestAnimationFrame(frame);
if (import.meta.env.DEV) window.__g = { game, player, creatures, world, input, step, camera, scene, info, setYaw: (y) => { camYaw = y; } };
