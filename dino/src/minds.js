import { libre } from './modo.js';
import * as THREE from 'three';
import { BREATHS, FLY, NATURE, WILD, createDrake, hasDragon, loadDragons } from './drake.js';
import { dragonKinds, restDragons } from './dragon.js';
import { WATER, clamp, damp, groundY, lerp, seeded, smooth, surfaceY, wrapAngle } from './util.js';
import { env } from './env.js';
import { ALTAS } from './places.js';

/* Cómo piensan los dragones y cómo nace el vínculo. Nada se consigue con un botón:
   primero te toleran, luego te juzgan, y pueden decir que no. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), t1 = V(), t2 = V(), TAU = Math.PI * 2;
export const VIRTUES = { paciencia: 'paciencia', valor: 'valor', cuidado: 'cuidado', curiosidad: 'curiosidad', firmeza: 'firmeza' };
export const STAGES = ['Desconocido', 'Rastro', 'Respeto', 'Juicio', 'Primer vuelo', 'Compañero'];
const FOODNAME = { meat: 'carne', fish: 'pescado' };

export function createMinds(ctx) {
  const { scene, fx } = ctx, live = new Map(), list = []; let slow = 0, tidy = 12; const say = (...a) => ctx.toast(...a), sv = () => ctx.save;
  const bondOf = (id) => (sv().bonds[id] ||= { respect: 0, hostile: 0, traces: [], fed: -9, tried: -9, stage: 0, known: false }), homeOf = (s) => (s.at3 ||= V(s.at[0], s.y ? surfaceY(s.at[0], s.at[1], 1e4) : groundY(...s.at), s.at[1]));
  /** Huellas que cuentan cómo es cada dragón: dónde están. */
  const traces = []; for (const s of WILD) { const r = seeded(s.at[0] | 0, s.at[1] | 0); for (let i = 0; i < 3; i++) { let x, z, y, n = 0; do { const a = (i / 3) * TAU + r() * 1.4, d = (s.y ? 14 : 34) + r() * (s.y ? 26 : 46); x = s.at[0] + Math.sin(a) * d; z = s.at[1] + Math.cos(a) * d; y = surfaceY(x, z, 1e4); } while ((y < WATER + 0.2 || (s.y && y < s.y - 30)) && n++ < 20); traces.push({ id: s.id, i, kind: s.kind, x, z, y, text: [`Escamas ${s.old ? 'gastadas' : 'sueltas'} de ${FLY[s.kind].name.toLowerCase()}. ${FLY[s.kind].about}`, `Marcas de garras en la roca. Es ${NATURE[s.kind].mood[0].toLowerCase()} y ${NATURE[s.kind].mood[1].toLowerCase()}.`, `Restos de ${FOODNAME[NATURE[s.kind].likes]}. ${NATURE[s.kind].signs}`][i] }); } }

  function spawn(spec, kindOf = 'wild') {
    const D = createDrake(ctx, spec); D.role = kindOf; D.ai = { st: 'rest', t: 0, next: 20 + Math.random() * 30, tension: 0, cool: 0, hit: 0, wp: 0 }; D.id = spec.id; list.push(D); live.set(spec.id, D);
    D.onHurt = (n, by) => { const a = D.ai; if (D.role === 'wild') { a.tension = 1.2; if (by === ctx.hero) { const b = bondOf(D.id); b.hostile = Math.min(1, b.hostile + (n / D.max) * 3); b.respect = Math.max(0, b.respect - 0.25); } if (D.hp < D.max * 0.3 && a.st !== 'flee') go(D, 'flee'); else if (a.st !== 'flee') go(D, 'attack'); a.foe = by; } else if (by && by !== ctx.hero && D.role === 'mate') { a.foe = by; } };
    D.onDown = () => { if (D.role === 'wild') go(D, 'flee'); else { if (ctx.hero.ride === D) { D.landing = 1; ctx.hero.dismount(D.mode === 'fly'); } go(D, 'flee'); say(`${nameOf(D)} está malherido y se retira. Volverá cuando se cure.`, 'bad'); sv().mate && (sv().mate.away = sv().time + 240); } };
    return D;
  }
  function drop(D) { live.delete(D.id); list.splice(list.indexOf(D), 1); D.dispose(); }
  const nameOf = (D) => (D.role === 'mate' ? sv().mate?.name || 'Tu dragón' : D.role === 'young' ? D.data.name || 'La cría' : D.spec.alias);
  const go = (D, st) => { const a = D.ai; a.st = st; a.t = 0; a.n = 0; a.flag = 0; if (st !== 'judge' && st !== 'first') D.look = null; D.spread = 0; };

  /* ---------- Movimiento a voluntad ---------- */
  function walk(D, x, z, v, stop = 3) { const dx = x - D.pos.x, dz = z - D.pos.z, d = Math.hypot(dx, dz); if (d > stop) { D.wantYaw = Math.atan2(dx, dz); D.wantV = v * Math.sqrt(D.size) * smooth(0, 5, d - stop + 1.5); return false; } D.wantV = 0; return true; }
  function steer(D, x, y, z, eff = 0) { const dx = x - D.pos.x, dz = z - D.pos.z, d = Math.hypot(dx, dz), dy = wrapAngle(Math.atan2(dx, dz) - D.yaw), h = y - D.pos.y; D.turn = clamp(-dy * 1.5, -1, 1); D.up = h > 8 ? 1 : h > 3 ? 0.5 : h < -26 ? -0.8 : h < -8 ? -0.4 : 0; D.effort = eff; return d; }
  /** Va hasta un punto como pueda: andando si está cerca, volando si no. Devuelve true al llegar. */
  function reach(D, x, z, stop = 6, fast) {
    const d = Math.hypot(x - D.pos.x, z - D.pos.z), y = surfaceY(x, z, 1e4), far = d > 46 || Math.abs(y - D.pos.y) > 12;
    if (D.mode === 'fly' && d < 6 && Math.abs(D.pos.y - y) < 2.6) { D.pos.y = surfaceY(D.pos.x, D.pos.z, 1e4) + 0.1; D.landing = 1; D.gam = Math.min(D.gam, -0.12); return false; } // ya está encima: toca suelo
    if (D.mode === 'fly' && d > 5 && D.pos.y < y + 1.5) { steer(D, x, y + 30, z, 0.5); D.landing = 0; return false; } // se ha pasado del borde: remonta y vuelve a entrar
    if (D.mode === 'fly') { const h = D.pos.y - y, dn = Math.max(20, h * 1.35 + 12); steer(D, x, d > dn ? Math.max(y + 24, D.pos.y > y + 60 ? y + 40 : y + 24) : y + 4, z, fast && d > 90 ? 0.8 : d < 60 ? -0.2 : 0); D.landing = d < dn && Math.abs(wrapAngle(Math.atan2(x - D.pos.x, z - D.pos.z) - D.yaw)) < 1.3 ? 1 : 0; if (d < dn * 0.35) D.landing = 1; return false; }
    if (far && D.size > 0.34 && D.ai.t > 0.6) { if (Math.abs(wrapAngle(Math.atan2(x - D.pos.x, z - D.pos.z) - D.yaw)) > 0.8) { D.wantYaw = Math.atan2(x - D.pos.x, z - D.pos.z); D.wantV = 1; } else D.takeoff(); return false; }
    return walk(D, x, z, fast || d > 22 ? 7 : 3.4, stop);
  }
  /** Rondas en el aire alrededor de su casa. */
  function circuit(D, c, R, alt) { const a = D.ai; if (D.mode !== 'fly') { if (a.t > 0.5) D.takeoff(); return; } const an = a.wp * 1.7 + a.seed, r = R * (0.55 + 0.45 * Math.sin(a.wp * 2.3 + a.seed)), x = c.x + Math.sin(an) * r, z = c.z + Math.cos(an) * r, y = Math.max(c.y + alt * (0.7 + 0.5 * Math.sin(a.wp * 1.3)), surfaceY(x, z, 1e4) + 26); if (steer(D, x, y, z, Math.sin(a.wp) * 0.3) < 40) a.wp++; }

  /* ---------- Dragón salvaje ---------- */
  function wild(D, dt) {
    const a = D.ai, h = ctx.hero, b = bondOf(D.id), home = homeOf(D.spec), N = D.N, d = D.pos.distanceTo(h.pos), hidden = env.inside || libre(ctx.save) && h.free, r = b.respect, space = N.space * D.size * lerp(1, 0.22, r), sense = (N.space * 2.3 + 18) * (ctx.veil > 0 ? 0.4 : 1), night = (env.night > 0.6) !== !!N.nocturno || (N.duerme && d > sense * 0.8);
    a.t += dt; a.cool -= dt; let up = 0; const armed = h.armed(), busy = ['judge', 'first', 'flee', 'eat', 'accept'].includes(a.st);
    if (!hidden && ctx.alive && D.mode === 'ground') {
      if (d < space) up += 0.16 + 0.55 * (1 - d / space); if (d < sense) { if (h.speed > 4.6) up += 0.2 * (1 - d / sense) + 0.06; if (armed) up += 0.14; if (h.crouch) up -= 0.16; if (h.still > 1.5) up -= 0.08; if (h.ride && h.ride !== D) up += 0.2; }
      if (N.ciego && !armed && !h.ride && (h.speed < 1.3 || (h.crouch && h.speed < 2.6))) up = 0; // no ve: sin ruido no hay nadie
    }
    a.tension = clamp(a.tension + (up > 0 ? up * 0.6 : -0.11) * dt, 0, 1.25); D.look = d < sense && !hidden && !D.asleep && !busy ? t1.copy(h.pos).setY(h.pos.y + 1.4).clone() : busy ? D.look : null;
    if (!busy && d < sense * 1.25 && !b.known) { b.known = true; b.stage = Math.max(b.stage, 0); ctx.discover(`Has visto a ${D.spec.alias}`, `${D.F.name}. ${D.F.about}`); }
    if (!busy && a.st !== 'attack' && a.tension > 0.62 && a.st !== 'warn') { go(D, 'warn'); D.say('roar', 1.9) && ctx.roar(D); }
    switch (a.st) {
      case 'rest': {
        D.wantV = 0; D.asleep = night && a.tension < 0.25 && !(sv().mate?.id === D.id); D.posture = D.asleep ? 'sleep' : a.sit ? 'sit' : 'calm'; if (D.mode === 'fly') { if (reach(D, home.x, home.z, 6)) a.t = 0; break; }
        if (Math.hypot(home.x - D.pos.x, home.z - D.pos.z) > 30) { reach(D, home.x, home.z, 6); break; }
        if (d < sense && !hidden && a.tension > 0.12 && !D.asleep) { go(D, 'watch'); break; } if (a.t > a.next && !night && !(N.duerme && Math.random() < 0.985)) { a.next = 24 + Math.random() * 46; const q = Math.random(); a.seed = Math.random() * 6; a.wp = 0; a.sit = Math.random() < 0.6; go(D, q < 0.45 ? 'patrol' : q < 0.8 && d > 26 ? 'fly' : 'rest'); if (a.st === 'patrol') { const an = Math.random() * 6.28, R = (D.spec.y ? 0.2 : 0.4) * D.spec.R * Math.random(); a.x = home.x + Math.sin(an) * R; a.z = home.z + Math.cos(an) * R; if (surfaceY(a.x, a.z, 1e4) < WATER || Math.abs(surfaceY(a.x, a.z, 1e4) - home.y) > 26) { a.x = home.x; a.z = home.z; } } } break;
      }
      case 'patrol': D.posture = 'calm'; D.asleep = false; if (walk(D, a.x, a.z, 2.6, 5) || a.t > 26) go(D, 'rest'); if (d < sense && a.tension > 0.12) go(D, 'watch'); break;
      case 'fly': circuit(D, home, D.spec.R, 46); if (a.t > 55 + 30 * Math.sin(a.seed) || (N.nocturno ? env.night < 0.3 : env.night > 0.7)) go(D, 'rest'); break;
      case 'watch': {
        D.asleep = false; D.posture = 'alert'; D.wantV = 0; if (d > 9) D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z);
        /* El respeto crece cuando te comportas: quieto o agachado, sin armas y sin invadir su espacio. */
        const fit = (h.crouch || h.still > 1 ? 1 : h.speed < 2.2 ? 0.25 : -0.8) * (armed ? 0 : 1); if (d < sense * 0.9 && d > space * 0.75 && b.stage < 5 && !sv().mate) { const g = fit * dt * 0.0135 * (1 - b.hostile) * (1 + 0.25 * b.traces.length); b.respect = clamp(r + g, 0, 1); if (fit > 0.8) ctx.virtue('paciencia', dt * 0.004); if (fit > 0.8 && d < space * 1.5) ctx.virtue('firmeza', dt * 0.003); if (b.stage < 2 && b.respect > 0.12) b.stage = 2; }
        if (b.respect > 0.33 * (a.nods || 0) + 0.3 && fit > 0) { a.nods = (a.nods || 0) + 1; D.anim.play('nod', 1.6); ctx.signal(D, ['Baja un poco la cabeza. Te tolera.', 'Deja de enseñar los dientes. Puedes acercarte más.', 'Te sostiene la mirada. Está listo para juzgarte.'][Math.min(2, a.nods - 1)]); }
        if (N.test === 'juego' && r > 0.4 && h.speed > 1 && Math.cos(Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z) - h.yaw) < -0.3 && d > space) walk(D, h.pos.x, h.pos.z, 3, space);
        if (d > sense * 1.1 || hidden) go(D, 'rest'); break;
      }
      case 'warn': {
        D.asleep = false; D.posture = 'threat'; D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.wantV = a.tension > 0.85 && d > 7 ? 2.2 : 0; if (a.t > 4.6) { a.t = 0; if (D.say('roar', 1.7)) ctx.roar(D); ctx.signal(D, d < space ? 'Está demasiado tenso. Retrocede despacio.' : 'Te avisa: guarda el arma y no corras.'); }
        if (a.tension > 1.05) { go(D, 'attack'); a.foe = h; } else if (a.tension < 0.36) go(D, 'watch'); break;
      }
      case 'attack': assault(D, dt, a.foe || h); if (D.pos.distanceTo(home) > D.spec.R * 1.5 || !ctx.alive || a.t > 26 || hidden) { a.tension = 0.2; go(D, 'rest'); a.cool = 12; } break;
      case 'flee': { D.asleep = false; D.posture = 'calm'; if (D.mode !== 'fly') { if (a.t > 0.3) D.takeoff(); D.wantV = 6; D.wantYaw = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); } else { const an = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); steer(D, D.pos.x + Math.sin(an) * 200, home.y + 120, D.pos.z + Math.cos(an) * 200, 1); } if (d > 420) { D.hp = D.max; b.away = sv().time + 300; drop(D); } break; }
      case 'eat': { const f = a.food; if (!f || f.gone) { go(D, 'watch'); break; } D.posture = 'calm'; if (walk(D, f.x, f.z, 3, 3.6 * D.size)) { if (!a.flag) { a.flag = 1; D.anim.play('bite', 1.2); a.t = 0; } D.look = V(f.x, f.y, f.z); if (a.t > 1.3) { f.gone = true; ctx.unprop(f); b.fed = ctx.day(); b.respect = Math.min(1, b.respect + (f.item === N.likes ? 0.24 : 0.12)); ctx.virtue('cuidado', 0.05); ctx.signal(D, f.item === N.likes ? 'Se lo come sin dejar de mirarte. Le ha gustado.' : 'Se lo come, aunque no es lo que más le gusta.'); go(D, 'watch'); } } break; }
      case 'judge': judge(D, dt, b); break;
      case 'accept': { D.asleep = false; D.posture = 'sit'; D.wantV = 0; D.look = t1.copy(h.pos).setY(h.pos.y + 1.5).clone(); if (d > 60 || a.t > 120) { ctx.signal(D, 'Se cansa de esperar.'); b.respect = 0.7; go(D, 'rest'); } break; }
      case 'first': firstFlight(D, dt, b); break;
    }
  }
  /** Ataca con garra, dentellada, coletazo o aliento, según la distancia. */
  function assault(D, dt, foe) {
    const a = D.ai, p = foe.pos, d = D.pos.distanceTo(p), k = D.size, reachD = 5.4 * k + 1; if (D.blindT > 0) { D.blindT -= dt; D.wantV = 0; D.effort = -0.3; D.posture = 'alert'; return; } D.posture = 'threat'; D.asleep = false; D.look = t1.copy(p).setY(p.y + 1).clone(); a.hit -= dt;
    if (D.mode === 'fly') { steer(D, p.x, p.y + 7, p.z, 0.4); if (d < 60 && a.hit < 0 && Math.abs(wrapAngle(Math.atan2(p.x - D.pos.x, p.z - D.pos.z) - D.yaw)) < 0.5) { a.hit = Math.max(2.6, BREATHS[D.F.breath].cool); ctx.breath(D, foe, 1); } if (foe.ground && D.above() < 30 && d < 45) D.landing = 1; return; }
    if (foe.pos.y > D.pos.y + 14) { D.takeoff(); return; } D.wantYaw = Math.atan2(p.x - D.pos.x, p.z - D.pos.z); D.wantV = d > reachD ? 9 * Math.sqrt(k) : 0; const facing = Math.abs(wrapAngle(D.wantYaw - D.yaw));
    if (a.swing > 0) { a.swing -= dt; if (a.swing <= 0 && d < reachD + 1.4 && facing < 1) ctx.damage(foe, D.F.bite * (a.kindHit === 'claw' ? 0.38 : 0.5) * k, D, a.kindHit === 'bite' ? 'mordisco' : 'zarpazo'); }
    if (a.hit < 0 && !D.anim.playing()) { if (d < reachD && facing < 0.7) { a.kindHit = Math.random() < 0.5 ? 'claw' : 'bite'; D.anim.play(a.kindHit, 0.95); a.swing = 0.42; a.hit = 1.7; } else if (d < reachD && facing > 2) { D.anim.play('tail', 0.9); a.swing = 0; a.hit = 1.8; if (d < reachD) ctx.damage(foe, D.F.bite * 0.3 * k, D, 'coletazo'); } else { const B = BREATHS[D.F.breath]; if (B.self ? d < B.R * k * 0.8 && Math.random() < 0.5 : d > 12 && d < Math.max(24, B.R * 0.95) * Math.max(1, k * 0.8) && facing < 0.35 && B.k >= 0.3 && D.F.breath !== 'gust') { a.hit = Math.max(4.4, B.cool); ctx.breath(D, foe, 1); } } }
  }

  /* ---------- El juicio ---------- */
  function startTrial(D) { const b = bondOf(D.id); b.stage = 3; b.tried = ctx.day(); go(D, 'judge'); const a = D.ai, h = ctx.hero; a.x = h.pos.x; a.z = h.pos.z; a.n = 0; a.ok = 0; a.moved = 0; D.say('nod', 1.2); ctx.trial({ title: `${nameOf(D)} te juzga`, text: D.N.testText, D }); }
  function judge(D, dt, b) {
    const a = D.ai, h = ctx.hero, d = D.pos.distanceTo(h.pos), T = D.N.test, end = (ok, why) => { ctx.trial(null); verdict(D, b, ok, why); }; D.asleep = false; D.look = t1.copy(h.pos).setY(h.pos.y + 1.4).clone();
    if (a.t > 150 || d > 260 || !ctx.alive) return end(false, 'Pierde el interés'); if (h.armed() && T !== 'salto') return end(false, 'Ve el arma en tu mano');
    if (T === 'quieto') {
      if (a.n === 0) { D.posture = 'alert'; if (walk(D, a.x, a.z, 2.4, 4.6 * D.size) || a.t > 16) { a.n = 1; a.t = 0; a.x = h.pos.x; a.z = h.pos.z; } }
      else { D.wantV = 0; D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.posture = a.t > 5 && a.t < 9 ? 'threat' : 'alert'; if (a.t > 5 && !a.flag) { a.flag = 1; D.say('roar', 2) && ctx.roar(D, 1.3); h.cam.shake = 0.9; } if (Math.hypot(h.pos.x - a.x, h.pos.z - a.z) > 1.1) return end(false, 'Te has movido'); ctx.trialBar(a.t / 13); if (a.t > 13) { ctx.virtue('paciencia', 0.12); ctx.virtue('firmeza', 0.1); return end(true); } }
    } else if (T === 'embestida') {
      const cam = Math.cos(wrapAngle(Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z) - (h.cam.yaw))); if (a.n === 0 || a.n === 2) { const an = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); D.posture = 'threat'; if (d < 24) { D.wantYaw = an; D.wantV = 6; } else { D.wantV = 0; D.wantYaw = an + Math.PI; if (Math.abs(wrapAngle(D.wantYaw - D.yaw)) < 0.25 && a.t > 2) { a.n++; a.t = 0; a.x = h.pos.x; a.z = h.pos.z; D.say('roar', 1.6) && ctx.roar(D, 1.2); } } if (a.t > 12) { a.n++; a.t = 0; a.x = h.pos.x; a.z = h.pos.z; } }
      else { D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.wantV = a.t > 1 ? (d > 5 * D.size ? 12 : 0) : 0; if (Math.hypot(h.pos.x - a.x, h.pos.z - a.z) > 1.3) return end(false, 'Te has apartado'); if (d < 6 * D.size) { if (cam < 0.2) return end(false, 'Le has dado la espalda'); D.speed *= 0.2; h.cam.shake = 1.2; D.say('roar', 1.4) && ctx.roar(D, 1.4); a.ok++; a.n++; a.t = 0; if (a.ok >= 2) { ctx.virtue('firmeza', 0.15); ctx.virtue('valor', 0.08); return end(true); } } }
      ctx.trialBar(a.ok / 2);
    } else if (T === 'juego') {
      if (a.n % 2 === 0) { if (!a.flag) { const an = Math.random() * TAU, R0 = 38 + Math.random() * 22; let low = 1e9, cut = 0; for (let j = 0; j < 12; j++) if (surfaceY(h.pos.x + Math.sin(j * 0.5236) * 24, h.pos.z + Math.cos(j * 0.5236) * 24, 1e4) < h.pos.y - 14) cut++; /* en lo alto de una aguja juega sin salir de la cima */ for (let i = cut > 3 ? 32 : 0; i < 64 && low > 0; i++) { /* se posa donde se pueda llegar corriendo: sin agua ni cortados por medio; si no hay sitio, más cerca */ const R = i < 16 ? R0 : i < 32 ? 27 : i < 48 ? 17 : 10, q = an + i * 0.3927, sx = Math.sin(q), sz = Math.cos(q); let bad = 0, y0 = h.pos.y; for (let r = 4; r <= R; r += 4) { const y = surfaceY(h.pos.x + sx * r, h.pos.z + sz * r, 1e4); if (y < WATER + 0.4) bad += 3; bad += Math.max(0, Math.abs(y - y0) - 2.4); y0 = y; } const x = h.pos.x + sx * R, z = h.pos.z + sz * R; const y1 = surfaceY(x, z, 1e4); if (R > 20) for (let j = 0; j < 6; j++) if (Math.abs(surfaceY(x + Math.sin(j * 1.047) * 8, z + Math.cos(j * 1.047) * 8, 1e4) - y1) > 5) bad += 3; if (bad < low - 0.5) { low = bad; a.x = x; a.z = z; a.far = R > 20; } } a.hx = h.pos.x; a.hz = h.pos.z; a.flag = 1; } if (a.far && a.t > 12 && D.mode === 'fly') { /* cierra el círculo para posarse donde quería */ const l = Math.hypot(a.x - D.pos.x, a.z - D.pos.z), k = Math.min(1, (8 * dt) / Math.max(l, 0.5)); D.pos.x += (a.x - D.pos.x) * k; D.pos.z += (a.z - D.pos.z) * k; } if (reach(D, a.x, a.z, a.far ? 6 : 3, a.far) || a.t > (a.far ? 22 : 9)) { if (D.mode === 'ground') { a.n++; a.t = 0; a.flag = 0; D.say('nod', 1); } } }
      else { D.wantV = 0; D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.posture = 'alert'; if (Math.hypot(ctx.input.x, ctx.input.y) > 0.3) a.go = (a.go || 0) + dt; if (a.go > 9) walk(D, h.pos.x, h.pos.z, 2.4, 9); /* si ve que lo intentas y no llegas, sale a tu encuentro */ if (d < 13 + clamp(((a.go || 0) - 4) * 0.7, 0, 9)) { a.n++; a.t = a.go = 0; ctx.virtue('curiosidad', 0.06); if (a.n >= 6) return end(true); } else if (a.t > 45) return end(false, 'Has tardado demasiado en seguirlo'); } ctx.trialBar(a.n / 6);
    } else if (T === 'abrigo') {
      D.posture = 'sit'; D.wantV = 0; const fire = ctx.fireNear(D.pos, 10), near = d < 7.5 * D.size && (h.sit || h.crouch || h.still > 2); if (near || fire) a.ok += dt; ctx.trialBar(a.ok / 16); if (a.ok > 16) { ctx.virtue('cuidado', 0.14); ctx.virtue('paciencia', 0.05); return end(true); } if (a.t > 90) return end(false, 'No has entendido lo que necesitaba');
    } else if (T === 'nado') {
      if (!a.wx) { let best = null; for (let r = 10; r < 220 && !best; r += 12) for (let k = 0; k < 16; k++) { const x = D.pos.x + Math.sin(k * 0.393) * r, z = D.pos.z + Math.cos(k * 0.393) * r; if (groundY(x, z) < WATER - 2.6) { best = [x, z]; break; } } if (!best) return end(true); [a.wx, a.wz] = best; } const inn = Math.hypot(a.wx - D.pos.x, a.wz - D.pos.z) < 12; if (!inn) reach(D, a.wx, a.wz, 4, false); else { const an = a.t * 0.5; walk(D, a.wx + Math.sin(an) * 7, a.wz + Math.cos(an) * 7, 3, 1); if (h.swimming && d < 15) a.ok += dt; } ctx.trialBar(a.ok / 9); if (a.ok > 9) { ctx.virtue('valor', 0.1); ctx.virtue('curiosidad', 0.06); return end(true); }
    } else if (T === 'mirada') { // sostenerle la mirada; al de dos cabezas, primero a una y luego a la otra
      const side = D.d.H.twin && a.ok > 4.6 ? -1 : 1, cam = ctx.camera; D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.posture = a.ok > 5.4 && a.ok < 8 ? 'threat' : 'alert'; D.wantV = 0; if (a.ok > 1.5 && a.ok < 6 && d > 7 * D.size) walk(D, h.pos.x, h.pos.z, 1.7, 7 * D.size); D.head(t1, side); cam.getWorldDirection(t2); const l = t1.sub(cam.position).length(), on = t1.normalize().dot(t2) > Math.cos(Math.max(0.16, Math.atan2(1.5 * D.size, l))) && d < 40;
      if (on) { a.ok += dt; a.lost = 0; } else { a.lost = (a.lost || 0) + dt; if (a.ok > 1 && a.lost > 2) return end(false, 'Has apartado la mirada'); } if (D.d.H.twin && a.ok > 4.6 && !a.two) { a.two = 1; a.lost = -2.5; ctx.signal(D, 'Ahora la otra cabeza.'); } if (a.ok > 5.6 && !a.flag) { a.flag = 1; D.say('roar', 1.8) && ctx.roar(D, 1.2); h.cam.shake = 0.8; }
      ctx.trialBar(a.ok / 9); if (a.ok > 9) { ctx.virtue('firmeza', 0.1); ctx.virtue('valor', 0.08); return end(true); } if (a.t > 45) return end(false, 'No le has mirado a los ojos');
    } else if (T === 'sigilo') { // llegar a su lado sin hacer ruido
      if (a.n === 0) { D.posture = 'calm'; if (!a.flag) { const an = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); a.flag = 1; a.gx = D.pos.x; a.gz = D.pos.z; for (let i = 0; i < 9; i++) { const q = an + (i % 2 ? 1 : -1) * i * 0.35, x = h.pos.x + Math.sin(q) * 27, z = h.pos.z + Math.cos(q) * 27; if (surfaceY(x, z, 1e4) > WATER + 0.3 && Math.abs(surfaceY(x, z, 1e4) - h.pos.y) < 9) { a.gx = x; a.gz = z; break; } } } if (walk(D, a.gx, a.gz, 3.4, 3) || a.t > 13) { a.n = 1; a.t = 0; a.noise = 0; a.d0 = Math.max(d, 16); D.wantV = 0; ctx.signal(D, 'Se ha echado y escucha. Ahora, despacio.'); } ctx.trialBar(0); }
      else { D.wantV = 0; D.posture = 'sit'; D.look = null; a.noise = clamp(a.noise + dt * (h.speed > 4.6 ? 0.9 : h.speed > 2.7 ? 0.34 : h.speed > 1.4 && !h.crouch ? 0.13 : -0.07) + (h.vel.y > 3 ? dt * 1.4 : 0), 0, 1); if (a.noise > 0.5 && !a.warn) { a.warn = 1; D.say('nod', 0.8); ctx.signal(D, 'Ha girado la cabeza. Más despacio.', 'bad'); } if (a.noise < 0.2) a.warn = 0; if (a.noise >= 1) return end(false, 'Te ha oído'); const near = 4.4 * D.size + 0.8; ctx.trialBar(clamp((a.d0 - d) / (a.d0 - near), 0, 1)); if (d < near) { ctx.virtue('paciencia', 0.12); ctx.virtue('cuidado', 0.08); return end(true); } if (a.t > 80) return end(false, 'Se ha cansado de esperar'); }
    } else if (T === 'ofrenda') { // darle de comer sin agobiarlo
      const f = a.gift; if (!f) { D.wantV = 0; D.posture = 'sit'; ctx.trialBar(0); if (a.t > 100) return end(false, 'No le has ofrecido nada'); }
      else if (f.gone && !a.flag) { a.gift = null; a.t = 30; } else { const hd = Math.hypot(f.x - h.pos.x, f.z - h.pos.z); if (a.n === 0) { a.n = 1; a.t = 0; } if (a.n === 1) { D.wantV = 0; D.posture = 'alert'; ctx.trialBar(clamp(hd / 10, 0, 1) * 0.4); if (hd > 10) { a.n = 2; a.t = 0; } else if (a.t > 25) return end(false, 'No le has dejado sitio'); } else { D.posture = 'calm'; if (hd < 6.5) return end(false, 'Te has acercado mientras comía'); D.look = V(f.x, f.y, f.z); if (walk(D, f.x, f.z, 3, 3.6 * D.size)) { if (!a.flag) { a.flag = 1; a.t = 0; D.anim.play('bite', 1.3); } ctx.trialBar(0.6 + a.t / 8); if (a.t > 1.4 && !f.gone) { f.gone = true; ctx.unprop(f); } if (a.t > 3.4) { ctx.virtue('cuidado', 0.12); ctx.virtue('paciencia', 0.08); return end(true); } } } }
    } else if (T === 'salto') {
      const c = homeOf(D.spec); if (D.mode !== 'fly') D.takeoff(); else { const an = a.t * 0.32; steer(D, h.pos.x + Math.sin(an) * 46, h.pos.y - 16, h.pos.z + Math.cos(an) * 46, 0.1); } void c; if (h.fall > 0.95 && h.vel.y < -13 && h.pos.y - surfaceY(h.pos.x, h.pos.z, h.pos.y) > 12) { ctx.virtue('valor', 0.2); ctx.trial(null); b.respect = 1; snatch(D); go(D, 'first'); D.ai.air = true; b.stage = 4; ctx.signal(D, 'Te ha atrapado en el aire. Agárrate.'); return; } if (a.t > 100) return end(false, 'Se cansa de esperar a que saltes');
    }
  }
  /** Decide: lo que has hecho, cómo eres y su propio humor. Puede decir que no. */
  function verdict(D, b, ok, why) {
    const vt = sv().virtues, N = D.N; let fit = 0; for (const k in N.virtue) fit += N.virtue[k] * (vt[k] || 0); const whim = (seeded(D.id.length * 91 + sv().seed, D.id.charCodeAt(0))() - 0.5) * 0.2, score = fit * 0.55 + b.respect * 0.3 + (ok ? 0.34 : 0) - b.hostile * 0.6 + whim;
    if (ok && score > 0.6) { go(D, 'accept'); b.stage = 4; D.anim.play('nod', 2); ctx.signal(D, 'Se tumba y te ofrece el lomo. Te ha elegido.', 'good'); ctx.sound('bond'); return; }
    b.respect = Math.min(b.respect, ok ? 0.7 : 0.55); D.say('roar', 1.5) && ctx.roar(D); let low = null; for (const k in N.virtue) if (low === null || (vt[k] || 0) < (vt[low] || 0)) low = k; ctx.signal(D, ok ? `Resopla y se da la vuelta. Hoy no. Quizá busca más ${low} en ti.` : `${why}. Resopla y se aleja. Lo recordará; vuelve mañana.`, 'bad'); go(D, 'rest'); D.ai.tension = 0; D.ai.next = 2; b.stage = 2;
  }
  /** Un dragón recoge en el aire a quien cae. */
  function snatch(D) { const h = ctx.hero; D.pos.copy(h.pos); D.pos.y -= 3.2 * D.size; D.yaw = D.yaw || h.yaw; D.mode = 'fly'; D.gam = -0.7; D.v = Math.max(D.F.cruise, -h.vel.y * 0.8); D.landing = 0; D.boost = 0; h.mount(D, true); h.mounting = 0.25; h.cam.shake = 1; ctx.sound('catch'); }
  /** Primer vuelo: sin silla y sin mando. Solo queda agarrarse y compensar el cuerpo. */
  function firstFlight(D, dt, b) {
    const a = D.ai, h = ctx.hero, I = ctx.input; if (h.ride !== D) { if (a.air && h.fall > 0.5 && D.mode === 'fly' && a.t > 1) { a.falls = (a.falls || 0) + 1; if (a.falls > 3) { ctx.balance(null); ctx.signal(D, 'Hoy ya basta. Mañana lo volveréis a intentar.', 'bad'); b.tried = ctx.day(); b.stage = 3; b.respect = 0.8; h.vel.y = Math.max(h.vel.y, -9); go(D, 'rest'); return; } snatch(D); a.tilt = 0; ctx.signal(D, 'Te recoge antes de que toques el suelo.'); } else if (h.ground && a.t > 3) { ctx.balance(null); b.stage = 3; go(D, 'rest'); } return; }
    if (h.board.on) { a.t = 0; D.wantV = 0; D.posture = 'sit'; return; }
    if (D.mode === 'ground') { if (a.done) { finish(D, b); return; } if (a.t > 1.2) D.takeoff(); D.wantV = 4; a.air = true; a.tilt = 0; a.vt = 0; a.fly = 0; return; }
    a.fly = (a.fly || 0) + dt; const T = 34, P = a.fly, c = homeOf(D.spec);
    if (P < T) { const an = P * 0.36 + (a.seed || 0); D.landing = 0; const wob = Math.sin(P * 0.9) + 0.6 * Math.sin(P * 2.1); steer(D, D.pos.x + Math.sin(D.yaw + wob * 0.9) * 60, Math.max(c.y + 60 + 34 * Math.sin(P * 0.5), surfaceY(D.pos.x, D.pos.z, D.pos.y) + 34), D.pos.z + Math.cos(D.yaw + wob * 0.9) * 60, 0.3 * Math.sin(P)); if (D.pos.distanceTo(c) > 420) steer(D, c.x, c.y + 70, c.z, 0.4); void an; a.vt = damp(a.vt || 0, D.bank * 1.25 + Math.sin(P * 1.7) * 0.25 - I.x * 1.75, 3.2, dt); a.tilt = clamp((a.tilt || 0) + a.vt * dt * (0.8 + P / T * 0.5), -1.3, 1.3); a.tilt *= 1 - dt * 0.35; ctx.balance(a.tilt, P / T); if (Math.abs(a.tilt) > 1.05) { a.over = (a.over || 0) + dt; if (a.over > 0.55) { a.over = 0; a.tilt = 0; ctx.balance(null); h.dismount(true); h.vel.y = 1; a.t = 0; ctx.signal(D, 'Has perdido el equilibrio.'); } } else a.over = 0; }
    else { a.done = true; ctx.balance(null); const x = a.lx ?? (a.lx = c.x), z = a.lz ?? (a.lz = c.z); reach(D, x, z, 5); }
  }
  function finish(D, b) { ctx.balance(null); if (D.role === 'young') { D.wantV = 0; go(D, 'follow'); ctx.grown(D); return; } b.stage = 5; sv().mate = { id: D.id, spec: { ...D.spec, at3: undefined }, name: '', trust: 0.3, hp: 1, order: 'follow', saddle: false, flights: 1, since: ctx.day() }; D.role = 'mate'; ctx.trato?.fact('dragon', { x: D.pos.x, z: D.pos.z, n: FLY[D.kind]?.name || '' }); D.data = sv().mate; D.wantV = 0; go(D, 'follow'); ctx.sound('bond'); ctx.nameMate(D); }

  /* ---------- Compañero ---------- */
  function mate(D, dt) {
    const a = D.ai, h = ctx.hero, m = sv().mate, d = Math.hypot(h.pos.x - D.pos.x, h.pos.z - D.pos.z), dy = h.pos.y - D.pos.y; a.t += dt; D.saddle = m.saddle || sv().gear.saddle; D.ease = 1 - 0.07 * (sv().skills.jinete || 0); if (m.adult && m.age < 1500) { m.age += dt; const q = ctx.nests.size(m.age, m.adult); if (q - D.size > 0.004) { D.grow(q); m.spec.size = +q.toFixed(3); } } D.hp = Math.min(D.max, D.hp + dt * (D.mode === 'ground' ? 3.4 : 0.8) * (m.hungry ? 0.3 : 1)); if (h.ride === D) { D.look = D.jet > 0 && D.mode === 'ground' && D.aim ? D.aim : null; a.st = 'ride'; return; } if (a.st === 'ride') { go(D, 'follow'); D.landing = D.mode === 'fly' ? 1 : 0; }
    D.effort = D.mode === 'fly' ? D.effort : 0; const foe = m.order !== 'stay' || a.attack ? a.foe || ctx.foe?.() : null;
    if (foe && foe.alive !== false && (foe.hp ?? 1) > 0 && D.pos.distanceTo(foe.pos) < 90 && (m.trust > 0.35 || a.attack)) { assault(D, dt, foe); if (a.t > 40) { a.foe = null; a.attack = false; a.t = 0; } return; } if (a.foe) { a.foe = null; a.attack = false; D.posture = 'calm'; }
    if (h.fall > 0.7 && !h.swimming && h.vel.y < -12 && m.trust > 0.45 && d < 700 && h.pos.y - surfaceY(h.pos.x, h.pos.z, h.pos.y) > 16 && !env.inside && a.st !== 'stay') { snatch(D); ctx.trust(0.03); ctx.signal(D, `${m.name || 'Tu dragón'} se lanza a por ti.`, 'good'); return; }
    if (a.st === 'call') { if (reach(D, a.x, a.z, 5, true) || (D.mode === 'ground' && d < 14)) { D.wantV = 0; D.say('nod', 1); go(D, m.order === 'stay' ? 'stay' : 'follow'); } return; }
    if (m.order === 'stay' || a.st === 'stay') { D.wantV = 0; if (D.mode === 'fly') { D.landing = 1; return; } D.posture = env.night > 0.6 ? 'sleep' : a.t > 12 ? 'sit' : 'calm'; D.asleep = D.posture === 'sleep' && d > 18; D.look = d < 24 && !D.asleep ? V(h.pos.x, h.pos.y + 1.4, h.pos.z) : null; return; }
    D.asleep = false; if (env.inside) { D.wantV = 0; D.posture = 'sit'; return; }
    if (h.ride || h.free) { if (D.mode !== 'fly') { if (d > 40) D.takeoff(); } else { steer(D, h.pos.x - Math.sin(h.yaw) * 26, h.pos.y + 7, h.pos.z - Math.cos(h.yaw) * 26, d > 90 ? 1 : 0); if (!h.free && h.ride && h.ride.mode === 'ground') D.landing = 1; } return; }
    /* Te sigue sin pisarte: siempre deja al menos cinco metros. */
    const keep = 6.5 + 3 * D.size; if (D.mode === 'fly' || d > 58 || Math.abs(dy) > 14) { const an = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); reach(D, h.pos.x + Math.sin(an) * keep, h.pos.z + Math.cos(an) * keep, 4, d > 120); if (D.mode === 'ground' && d < 58 && Math.abs(dy) < 14) D.wantV = 0; return; }
    if (d > keep + 6 || a.move) { a.move = d > keep + 1; walk(D, h.pos.x, h.pos.z, clamp(1.8 + (d - keep) * 0.5, 2, 10), keep); D.posture = 'calm'; a.t = 0; } else { D.wantV = 0; if (d < 5 * D.size + 0.6) { D.wantYaw = Math.atan2(D.pos.x - h.pos.x, D.pos.z - h.pos.z); D.wantV = 2; } else if (Math.abs(wrapAngle(Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z) - D.yaw)) > 1.5) D.wantYaw = Math.atan2(h.pos.x - D.pos.x, h.pos.z - D.pos.z); D.posture = a.t > 16 ? 'sit' : 'calm'; } D.look = d < 30 && Math.sin(a.t * 0.3) > -0.3 ? V(h.pos.x, h.pos.y + 1.5, h.pos.z) : null;
  }

  /* ---------- Crías ---------- */
  function young(D, dt) {
    const a = D.ai, h = ctx.hero, y = D.data, d = D.pos.distanceTo(h.pos), k = D.size; a.t += dt; const size = ctx.nests ? ctx.nests.size(y.age, y.adult) : 0.4; if (Math.abs(size - D.size) > 0.004) D.grow(size); if (a.st === 'first') { firstFlight(D, dt, (D.fb ||= {})); return; } if (h.ride === D) return; D.asleep = false;
    if (y.stay || env.inside) { D.wantV = 0; D.posture = env.night > 0.6 ? 'sleep' : 'sit'; return; } if (d > 70 && (D.mode === 'fly' || D.size > 0.4)) { reach(D, h.pos.x, h.pos.z, 6, true); return; } if (d > 90 && D.size <= 0.4) { const an = h.yaw + Math.PI; D.place(h.pos.x + Math.sin(an) * 14, h.pos.z + Math.cos(an) * 14, h.yaw); return; } if (D.mode === 'fly') { reach(D, h.pos.x, h.pos.z, 6); return; }
    const keep = 3 + 5 * k; if (d > keep + 3 || a.move) { a.move = d > keep + 0.6; walk(D, h.pos.x, h.pos.z, clamp(2 + (d - keep) * 0.7, 2, 9) / Math.sqrt(k) * 0.75, keep); D.posture = 'calm'; } else { D.wantV = 0; D.posture = y.food < 0.25 ? 'alert' : a.t % 34 > 22 ? 'sit' : 'calm'; if (a.t % 9 < dt && Math.random() < 0.5) D.anim.play(Math.random() < 0.5 ? 'shake' : 'nod', 1); } D.look = V(h.pos.x, h.pos.y + 1.3, h.pos.z);
  }

  const M = {
    list, live, traces, bondOf, nameOf, homeOf, snatch, startTrial, finish, go, wild: WILD,
    get mate() { return sv().mate ? live.get('mate:' + sv().mate.id) || list.find((D) => D.role === 'mate') : null; },
    /** Crea o devuelve al compañero cerca de quien juega. */
    summonMate(x, z, yaw = 0) { const m = sv().mate; if (!m || !hasDragon(m.spec.kind)) return null; let D = list.find((q) => q.role === 'mate'); if (!D) { D = spawn({ ...m.spec, id: m.id }, 'mate'); D.data = m; D.hp = D.max * (m.hp || 1); } D.place(x, z, yaw); go(D, m.order === 'stay' ? 'stay' : 'follow'); return D; },
    addYoung(y, x, z) { const D = spawn({ id: 'young:' + y.id, kind: y.kind, size: ctx.nests.size(y.age, y.adult), pal: y.pal, gifts: y.gifts }, 'young'); D.data = y; D.place(x, z, 0); return D; },
    removeYoung(id) { const D = live.get('young:' + id); if (D) drop(D); },
    /** Llama al compañero con un silbido. Si confía poco, tarda o no viene. */
    call() { const D = this.mate, m = sv().mate, h = ctx.hero; if (!m) return 'none'; if (m.away > sv().time) return 'hurt'; if (!D) { const an = h.yaw + Math.PI * (0.7 + Math.random() * 0.6), x = h.pos.x + Math.sin(an) * 230, z = h.pos.z + Math.cos(an) * 230, q = this.summonMate(x, z, an + Math.PI); if (q) { q.pos.y = Math.max(q.pos.y, h.pos.y) + 70; q.mode = 'fly'; q.v = 22; } } const q = this.mate; if (!q) return 'none'; if (m.trust < 0.45 && Math.random() < 0.3) return 'refuse'; const s = h.yaw + 0.5, x = h.pos.x + Math.sin(s) * (8 + 4 * q.size), z = h.pos.z + Math.cos(s) * (8 + 4 * q.size); go(q, 'call'); q.ai.x = x; q.ai.z = z; q.ai.foe = null; if (q.pos.distanceTo(h.pos) > 900) { const an = h.yaw + Math.PI; q.pos.set(h.pos.x + Math.sin(an) * 260, h.pos.y + 80, h.pos.z + Math.cos(an) * 260); q.mode = 'fly'; q.v = 24; } return 'coming'; },
    order(o) { const m = sv().mate, D = this.mate; if (!m || !D) return false; if (m.trust < 0.4 && Math.random() < 0.25) return false; if (o === 'attack') { D.ai.attack = true; D.ai.t = 0; D.ai.foe = ctx.target?.(D) || null; return !!D.ai.foe; } m.order = o; go(D, o === 'stay' ? 'stay' : 'follow'); return true; },
    /** Un árbol cae: a quien cuida del bosque no le gusta. */
    saw(x, z) { for (const D of list) if (D.role === 'wild' && D.kind === 'frondal' && Math.hypot(D.pos.x - x, D.pos.z - z) < 95) { const b = bondOf(D.id); D.ai.tension = Math.min(1.1, D.ai.tension + 0.45); b.respect = Math.max(0, b.respect - 0.14); ctx.signal(D, 'Ha visto caer el árbol. No te lo va a perdonar pronto.', 'bad'); } },
    offer(food) { for (const D of list) if (D.role === 'wild' && D.ai.st === 'judge' && D.N.test === 'ofrenda' && !D.ai.gift && Math.hypot(D.pos.x - food.x, D.pos.z - food.z) < 45) { if (food.item !== D.N.likes) { ctx.signal(D, `Lo huele y aparta la cara. Prefiere ${FOODNAME[D.N.likes]}.`, 'bad'); return D; } D.ai.gift = food; ctx.signal(D, 'Lo ha visto. Apártate y espera.'); return D; } let best = null, bd = 1e9; for (const D of list) if (D.role === 'wild' && D.mode === 'ground' && !['judge', 'first', 'accept', 'attack', 'flee'].includes(D.ai.st)) { const d = Math.hypot(D.pos.x - food.x, D.pos.z - food.z); if (d < 60 && d < bd) { bd = d; best = D; } } if (best) { best.ai.wait = food; } return best; },
    /** Qué se puede hacer con este dragón ahora mismo. */
    action(D) {
      const h = ctx.hero, d = D.pos.distanceTo(h.pos), k = D.size; if (D.net) return null; if (D.role === 'wild') { const b = bondOf(D.id); if (D.ai.st === 'accept' && d < 6.5 * k + 1) return { label: 'Subir', icon: 'ride', fn: () => { h.mount(D); go(D, 'first'); D.ai.seed = Math.random() * 6; } }; if (!sv().mate && D.ai.st === 'watch' && b.respect >= 0.92 && d < 24 * Math.max(1, k * 0.85) && b.tried !== ctx.day()) return { label: 'Presentarte', icon: 'bond', fn: () => startTrial(D) }; return null; }
      if (D.role === 'mate' && d < 5.6 * k + 1.6 && D.mode === 'ground') return { label: 'Montar', icon: 'ride', fn: () => { h.mount(D); go(D, 'ride'); } }; if (D.role === 'young' && d < 4 + 4 * k) { const y = D.data; if (D.size >= 0.6 && !sv().mate) return { label: 'Primer vuelo', icon: 'ride', fn: () => { ctx.youngUp(D); } }; return { label: y.food < 0.7 ? 'Dar de comer' : 'Jugar', icon: y.food < 0.7 ? 'feed' : 'bond', fn: () => ctx.careYoung(D) }; } return null;
    },
    promote(D) { D.role = 'mate'; live.delete(D.id); D.id = D.spec.id = D.id.replace('young:', 'cria-'); live.set(D.id, D); go(D, 'follow'); },
    drop, clear() { for (const D of [...list]) drop(D); },
    update(dt, cam) {
      const h = ctx.hero, p = h.pos; if ((tidy -= dt) < 0) { tidy = 12; restDragons(new Set(['cantilero', ...list.map((D) => D.kind), sv().mate?.spec.kind, ...sv().young.map((y) => y.kind)])); }
      if ((slow -= dt) < 0) { slow = 0.5; const near = WILD.filter((s) => sv().mate?.id !== s.id && !live.has(s.id) && !ctx.net?.taken(s.id) && !((sv().bonds[s.id]?.away || 0) > sv().time)).map((s) => [Math.hypot(s.at[0] - p.x, s.at[1] - p.z), s]).filter((q) => q[0] < ctx.q.dragonSee).sort((a, b) => a[0] - b[0]); const wildN = list.filter((D) => D.role === 'wild').length; if (near.length && wildN < ctx.q.dragons) { const s = near[0][1]; if (!hasDragon(s.kind)) loadDragons([s.kind]); else { const D = spawn({ ...s }), c = homeOf(s); D.place(c.x, c.z, Math.random() * 6.28, s.y ? c.y : undefined); D.ai.seed = Math.random() * 6; if (near[0][0] > 260 && Math.random() < 0.6 && env.night < 0.5) { D.pos.y += 60; D.mode = 'fly'; D.v = 20; go(D, 'fly'); } } } for (const D of [...list]) if (D.role === 'wild' && Math.hypot(D.pos.x - p.x, D.pos.z - p.z) > ctx.q.dragonSee * 1.18 && !['judge', 'first'].includes(D.ai.st)) drop(D); }
      for (const D of [...list]) { if (!D.alive) continue; if (D.net) { ctx.net.move(D, dt, cam); continue; } if (D.role === 'wild') { if (D.ai.wait && D.ai.st !== 'eat' && !D.ai.wait.gone) { const f = D.ai.wait, hd = Math.hypot(f.x - h.pos.x, f.z - h.pos.z); if (hd > 9 && D.ai.tension < 0.5 && ['rest', 'watch', 'patrol'].includes(D.ai.st)) { go(D, 'eat'); D.ai.food = f; D.ai.wait = null; } } wild(D, dt); } else if (D.role === 'mate') mate(D, dt); else if (D.role === 'young') young(D, dt); if (D.alive) D.update(dt, cam); }
    },
  };
  void dragonKinds; void ALTAS; void fx; void scene; return M;
}
