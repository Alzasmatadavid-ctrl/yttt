import { clamp } from './math.js';

/* Peligros en el pueblo. Cuando hay fieras, o alguien saca un arma contra la gente, cada cual deja lo que hacía:
   unos corren a la puerta más cercana, quien vigila acude, y al pasar todo vuelven andando a lo suyo.
   Nadie muere: quien cae herido se queda en casa hasta el día siguiente. */
const pidOf = (id) => id.split(':')[0], BRAVO = ['guardia', 'soldado'], OFICIO = ['cazador', 'herrero', 'jinete'];
/** ¿Planta cara o corre? Quien vigila, siempre; quien sabe pelear, si tiene valor. */
export const valiente = (role, S) => BRAVO.includes(role) || (OFICIO.includes(role) && S.t.valentia > 0.55);
export function createAlarm(ctx) {
  const A = { on: new Map() }, S = () => ctx.save, T = () => ctx.trato, W = () => ctx.crowd, sound = (c, n, k = 1) => { const d = Math.hypot(c.pos.x - ctx.hero.pos.x, c.pos.z - ctx.hero.pos.z); if (d < 40) ctx.sound(n, { k: k * (1 - d / 40) }); }; let scan = 0, quiet = 0; const L8 = [], wait = (t, f) => L8.push({ t, f });

  /** Da cuerpo a un vecino para que se le pueda herir. */
  function soul(c) {
    const n = c.n; if (n.crew) return n; if (!n.H) n.pos.copy(c.pos); if (n.hurt) return n; n.r = 0.35; n.h = 1.75; n.max = BRAVO.includes(c.role) ? 140 : 60; n.hp = n.max; n.alive = true; n.hurt = (d, by) => { if (!n.alive || c.in) return; n.hp -= d; n.A?.play('hit', 0.45); ctx.fx.blood(n.pos.x, n.pos.y + 1.1, n.pos.z, 4); n.mood = 'asustado'; n.moodT = 3; if (by?.pos && by !== ctx.hero && brave(c)) fight(c, by); if (n.hp <= 0) down(c, by); }; return n;
  }
  const brave = (c) => valiente(c.role, T().X.sheet(c.n));
  function down(c, by) { const n = c.n; n.alive = false; n.down = true; c.fall = ctx.crown.day() + 1; W().hold(c, 'down'); T().bubble(n, 'Ah…'); if (by !== ctx.hero) ctx.toast(`${n.name} está mal. Se curará en casa`, 'bad'); wait(5.2, () => { n.down = false; if (c.ov?.m === 'down') W().hold(c, 'hide', { door: true, sick: true }); }); }
  /** Corre a resguardarse de algo: su casa si está cerca, o la primera puerta lejos del peligro. */
  function flee(c, from, say) {
    const o = c.W.o, p = c.pos, n = soul(c), away = Math.hypot(p.x - from.x, p.z - from.z); let b = null, bd = 1e9; for (const l of o.lots) { const d = Math.hypot(l.front[0] - p.x, l.front[1] - p.z), g = Math.hypot(l.front[0] - from.x, l.front[1] - from.z); if (d > 70 || g < Math.min(away, 12)) continue; const k = d - g * 0.35 - (l.fn === 'santuario' ? 6 : 0); if (k < bd) { bd = k; b = l; } }
    n.mood = 'asustado'; n.moodT = 6; if (!b) { W().hold(c, 'hide', { door: false }); n.A?.play('cower', 3); return; } W().go(c, b.front[0], b.front[1], 4.6 + c.r0 * 1.3, (k) => { sound(k, 'door', 0.8); W().hold(k, 'hide', { door: true }); }, 'flee'); if (say && quiet <= 0) { quiet = 1.6; T().bubble(n, T().X.line(n, 'huye')); }
  }
  function fight(c, foe) { const n = soul(c); W().hold(c, 'fight', { foe, near: 1.5 + (foe.r || 0.8), v: 5.4 }); c.cd = 0.4; n.mood = 'enfadado'; n.moodT = 8; if (quiet <= 0) { quiet = 2; T().bubble(n, T().X.line(n, 'defiende')); } }

  /** Lo que amenaza ahora a una población. */
  function threats(q) { const p = q.T.p, R = p.r + 30, L = []; for (const b of ctx.beasts.list) if (b.alive && !b.tame && !b.K.small && !b.sky && b.K.dmg >= 9 && (b.raid || b.st === 'fight' || b.st === 'stalk') && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < R) L.push(b); for (const d of ctx.minds.list) if (d.role === 'wild' && d.alive && d.ai.st === 'attack' && Math.hypot(d.pos.x - p.x, d.pos.z - p.z) < R + 30) L.push(d); return L; }
  function raise(q, L) { const a = { t: 0, calm: 0, saw: new Set(), kills: 0, n: L.length, kind: L[0].K?.n || 'Un dragón', todo: [...q.L].filter((c) => !c.away), foes: new Set(L) }; A.on.set(q.T, a); const p = q.T.p; ctx.ui.signal(`Peligro en ${p.name}`, 'bad'); ctx.sound('bell', { k: 0.8 }); return a; }
  function calm(q, a) {
    A.on.delete(q.T); const p = q.T.p, saw = [...a.saw].slice(0, 12); T().fact('ataque', { p: p.id, x: p.x, z: p.z, n: a.kind.toLowerCase(), q: a.n, w: saw }); if (a.kills > 0) { T().fact('defensa', { p: p.id, x: p.x, z: p.z, n: a.kind.toLowerCase(), q: a.kills, w: saw }); ctx.crown.fame(p.realm || 'faro', 2 + Math.min(4, a.kills)); ctx.ui.signal(`${p.name} vio lo que hiciste`, 'good'); ctx.life.xp(20 + a.kills * 10); }
    let i = 0; for (const c of q.L) if (c.ov && ['hide', 'flee', 'fight', 'face'].includes(c.ov.m) && !c.ov.sick) { const k = c; wait(0.9 + i++ * 0.26 + Math.random() * 1.5, () => { if (A.on.has(q.T) || !k.ov) return; if (k.n.alive === false) return; W().back(k); if (Math.random() < 0.25 && k.n.H) T().bubble(k.n, T().X.line(k.n, 'calma2')); }); }
  }
  /** Alguien ha caído por tu mano o por la de quien va contigo. */
  A.slain = (b) => { for (const q of W().near()) { const p = q.T.p, d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z); if (d > p.r + 90) continue; const a = A.on.get(q.T); if (a && (a.foes.has(b) || b.K.dmg >= 9)) { a.kills++; return; } if (['hunt', 'turf', 'guard'].includes(b.K.t) && b.K.dmg >= 9) T().fact('fieras', { p: p.id, x: b.pos.x, z: b.pos.z, n: b.K.n.toLowerCase() }); return; } };
  /** Una sola persona se asusta y se marcha. */
  A.scare = (n, from) => { if (n.c && !n.c.ov) { flee(n.c, from, true); wait(26, () => n.c.ov && !A.on.has(n.c.T) && W().back(n.c)); } };

  /* ---------- Golpear a un vecino ---------- */
  /** ¿Hay alguien del pueblo en el camino del golpe? La primera vez es un aviso; las siguientes tienen consecuencias. */
  A.struck = (h, reach, dmg) => {
    let n = null, bd = reach + 0.2; for (const q of ctx.folk.live.values()) { if (!q.c || q.crew || !q.H || q.c.in) continue; const dx = q.pos.x - h.pos.x, dz = q.pos.z - h.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - h.yaw; if (d < bd && Math.cos(a) > 0.8 && Math.abs(q.pos.y - h.pos.y) < 1.5) { bd = d; n = q; } } if (!n) return false;
    const c = n.c, now = performance.now(), old = now - (A.hitAt || -1e9) < 45000; A.hits = old ? (A.hits || 0) + 1 : 1; A.hitAt = now; ctx.sound('hit'); h.cam.shake = Math.max(h.cam.shake, 0.3); n.A.play('hit', 0.5); soul(c);
    if (A.hits === 1) { T().bubble(n, T().X.sheet(n).voz.usted ? '¡Oiga! ¡Mire por dónde da!' : '¡Eh! ¡Mira por dónde das!'); n.mood = 'enfadado'; n.moodT = 5; ctx.toast('Cuidado: hay gente. Otro golpe lo recordarán', 'bad'); return true; }
    T().fact('golpe', { s: n.id, n: n.name, p: c.T.p.id }); ctx.crown.fame(c.T.p.realm || 'faro', -6); n.hurt(Math.min(24, dmg), ctx.hero); if (n.alive && BRAVO.includes(c.role)) { W().hold(c, 'face', { foe: h, near: 2, v: 5, until: now + 16000, hit: true }); c.cd = 0.7; n.mood = 'enfadado'; n.moodT = 12; T().bubble(n, T().X.sheet(n).voz.usted ? 'Se acabó. ¡Alto ahí!' : '¡Se acabó!'); } else if (n.alive) flee(c, h.pos, true);
    for (const q of [...ctx.crew.list]) { const t = T().X.sheet(q.n).t; if (!q.bye && (pidOf(q.id) === c.T.p.id || t.disciplina > 0.6 || t.generosidad > 0.55)) { T().bubble(q.n, T().X.sheet(q.n).voz.usted ? 'A mi gente, no. Siga usted sin mí.' : 'A mi gente, no. Sigue sin mí.'); ctx.crew.leave(q.n, 'casa'); } }
    let k = 0; for (const g of ctx.crowd.of(c.T).L) if (g !== c && BRAVO.includes(g.role) && !g.in && !g.away && k < 3 && Math.hypot(g.pos.x - h.pos.x, g.pos.z - h.pos.z) < 45) { k++; soul(g); W().hold(g, 'face', { foe: h, near: 2.4, v: 5, until: now + 16000, hit: A.hits > 2 }); g.cd = 0.8; if (k === 1) T().bubble(g.n, A.hits > 2 ? '¡Se acabó!' : 'Guarda eso. Ahora.'); } return true;
  };

  A.update = (dt) => {
    quiet -= dt; for (let i = L8.length - 1; i >= 0; i--) if ((L8[i].t -= dt) < 0) L8.splice(i, 1)[0].f(); const h = ctx.hero, near = W().near();
    for (const q of near) for (const c of q.L) { const o = c.ov; if (!o || (o.m !== 'fight' && o.m !== 'face')) continue; const n = c.n, f = o.foe; if (!n.H) n.pos.copy(c.pos); c.cd -= dt; const d = Math.hypot(f.pos.x - c.pos.x, f.pos.z - c.pos.z);
      if (o.m === 'fight') { if (f.alive === false || d > 60) { W().back(c); continue; } if (d < o.near + 0.7 && c.cd < 0) { c.cd = 1.3 + c.r0 * 0.4; n.A?.play('thrust', 0.8); if (!f.net) ctx.damage(f, 9 + c.r0 * 6, soul(c), 'lanza'); } }
      else { const p = c.T.p; if (performance.now() > o.until || !ctx.alive || Math.hypot(h.pos.x - p.x, h.pos.z - p.z) > p.r + 26) { W().back(c); continue; } if (o.hit && d < 3 && c.cd < 0) { c.cd = 1.5; n.A?.play('thrust', 0.8); ctx.life.hurt(9, c, 'golpe'); } } }
    if ((scan -= dt) > 0) return; scan = 0.35; for (const q of near) {
      for (const c of q.L) if (c.fall && c.fall <= ctx.crown.day()) { c.fall = 0; c.n.alive = true; c.n.hp = c.n.max; if (c.ov?.sick) c.ov = null; }
      const L = threats(q); let a = A.on.get(q.T); if (!L.length) { if (a && (a.calm += 0.35) > 4.5) calm(q, a); continue; } if (!a) a = raise(q, L); a.calm = 0; a.t += 0.35; a.n = Math.max(a.n, L.length); for (const b of L) a.foes.add(b);
      /* las fieras de una incursión van a por la gente, no solo a por ti */
      for (const b of L) if (b.raid && !b.net && b.st !== 'fight' && b.st !== 'flee') { let m = null, md = 32; for (const c of q.L) if (!c.in && !c.away && c.n.alive !== false) { const d = Math.hypot(c.pos.x - b.pos.x, c.pos.z - b.pos.z); if (d < md) { md = d; m = c; } } if (m) { b.foe = soul(m); ctx.beasts.set(b, 'fight', 9); } }
      let k = 0; for (const c of q.L) { if (k > 4) break; if (c.in || c.away || (c.ov && !['go'].includes(c.ov.m))) continue; let b = null, bd = 48; for (const f of L) { const d = Math.hypot(f.pos.x - c.pos.x, f.pos.z - c.pos.z); if (d < bd) { bd = d; b = f; } } if (!b) continue; k++; a.saw.add(c.n.id); if (T().who() === c.n) { T().end(); } if (brave(c) && !b.F && bd < 44) fight(c, b); else flee(c, b.pos, true); }
    }
  };
  A.active = (n) => !!n.c && A.on.has(n.c.T); A.clear = () => { A.on.clear(); A.hits = 0; L8.length = 0; }; void S; void clamp; return A;
}
