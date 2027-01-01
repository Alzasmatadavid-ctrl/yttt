/* Circuito de cornisas de Faro Mayor: de campana a campana, coronando la torre por la ruta que cada cual elija. */
import { PATIO } from './patio.js';

const MEDALS = [[40, 'Oro', 60], [58, 'Plata', 35], [85, 'Bronce', 20]], TOWER = [-40, 22.3, 9.2];
const time = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
export function createCourse(ctx, p) {
  const K = { on: false, t: 0, top: false }; let show = 0;
  const here = () => { const q = ctx.hero.pos; return [p.x - q.x, q.y - p.y, p.z - q.z]; }, text = () => `${K.top ? 'Torre coronada: a la campana de llegada' : 'Corona la torre por donde quieras'}  ${time(K.t)}`;
  /** Montón de heno: ahí se puede caer desde cualquier altura. */
  K.soft = (q) => q.y - p.y < 2 && q.y - p.y > -1 && PATIO.heno.some(([x, z, r]) => Math.hypot(p.x - q.x - x, p.z - q.z - z) < r + 0.25);
  K.best = () => { const b = ctx.save.done.cornisasT; return Number.isFinite(b) ? b : null; };
  K.stop = (why) => { if (!K.on) return; K.on = false; ctx.trial(null); if (why) ctx.toast(why, 'bad'); };
  K.bell = (id) => {
    ctx.sound('bell'); if (id === 'salida') { K.on = true; K.t = 0; K.top = false; ctx.trial({ text: text() }); ctx.trialBar(1); return; }
    if (!K.on) { ctx.toast('Toca antes la campana de salida'); return; } if (!K.top) { ctx.toast('Primero hay que coronar la torre', 'bad'); return; }
    const s = ctx.save, t = K.t, was = K.best(), first = was === null, m = MEDALS.findIndex(([q]) => t <= q), old = first ? 9 : MEDALS.findIndex(([q]) => was <= q); K.on = false; ctx.trial(null); if (first) ctx.trato?.fact('circuito', { p: 'faro' }); if (first || t < was) s.done.cornisasT = Math.round(t * 10) / 10;
    if (first) { ctx.life.xp(60); if (!s.gear.grips) { s.gear.grips = 1; ctx.discover('Circuito completado', 'Te has ganado unos guantes de agarre: aguantas más tiempo trepando.'); } } if (m >= 0 && (old < 0 || m < old)) { ctx.crown?.coins(MEDALS[m][2], true); ctx.sound('level'); ctx.toast(`${MEDALS[m][1]}: ${time(t)}. Ganas ${MEDALS[m][2]} monedas`, 'good'); } else ctx.toast(first || t < was ? `Has tardado ${time(t)}. Es tu mejor marca` : `Has tardado ${time(t)}. Tu mejor marca es ${time(was)}`, first || t < was ? 'good' : ''); ctx.persist?.();
  };
  K.update = (dt) => {
    if (!K.on) return; K.t += dt; const [x, y, z] = here(); if (!K.top && y > TOWER[2] && Math.hypot(x - TOWER[0], z - TOWER[1]) < 4.6) { K.top = true; ctx.sound('find'); }
    if (Math.hypot(x + 28, z - 32) > 60 || K.t > 300 || ctx.hero.ride) return K.stop('Has dejado el circuito'); if ((show -= dt) < 0) { show = 0.1; ctx.trial({ text: text() }); ctx.trialBar(1 - K.t / MEDALS[2][0]); }
  };
  return K;
}
