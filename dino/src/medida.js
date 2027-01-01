/* Registro de la partida: cómo va de fluido el juego, cómo se trepa y cómo llega la conexión. Se queda en este móvil; nadie más lo recibe. */
const N = 2400, mmss = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`), pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
export function createMedida(ctx) {
  const F = new Float32Array(N), K = {}, M = { K, lag: null }; let i = 0, n = 0, T = 0, jolts = 0, was = null, kind = '';
  /** Apunta una vez `k` (o suma `v`). */
  ctx.note = (k, v = 1) => { if (Number.isFinite(v)) K[k] = (K[k] || 0) + v; };
  /** Un fotograma que ha durado `ms`. */
  M.frame = (ms) => { if (!(ms > 0) || ms > 1500) return; F[i] = ms; i = (i + 1) % N; n = Math.min(N, n + 1); T += ms; if (ms > 130) jolts++; };
  /** Sigue a la escalada: cuándo se intenta, cuándo se consigue y cuánto dura. */
  M.step = (dt) => { const C = ctx.hero.climb, m = C.mode; if (m) ctx.note('pared', dt); if (m !== was || (C.move?.kind || '') !== kind) { if (!was && m) ctx.note('intento'); if (was === 'move' && kind === 'grab' && (m === 'wall' || m === 'hang' || m === 'zip')) ctx.note('agarre'); else if (!was && (m === 'rope' || (m === 'move' && C.move.kind !== 'grab'))) ctx.note('agarre'); was = m; kind = C.move?.kind || ''; } };
  /** Retraso con que llega a la otra persona lo que se hace aquí, en milisegundos. */
  M.pong = (ms) => { if (ms >= 0 && ms < 8000) M.lag = M.lag === null ? ms : M.lag * 0.7 + ms * 0.3; };
  M.perf = () => { if (n < 90) return null; const a = F.slice(0, n).sort(); let s = 0; for (const v of a) s += v; return { fps: Math.round((1000 * n) / s), low: Math.round(1000 / a[Math.floor((n - 1) * 0.99)]), jolts, min: T / 60000 }; };
  /** Lo apuntado, en frases cortas: [título, texto]. */
  M.lines = () => {
    const q = (k) => Math.round(K[k] || 0), L = [], P = M.perf(), R = ctx.renderer?.info?.render;
    if (P) L.push(['Fluidez', `${P.fps} fps de media y ${P.low} en los peores momentos. ${P.jolts ? pl(P.jolts, 'tirón', 'tirones') : 'Sin tirones'} en ${Math.max(1, Math.round(P.min))} min.`]);
    if (R) L.push(['Dibujo', `${Math.round(R.triangles / 1000)} mil triángulos en ${R.calls} tandas, calidad ${({ low: 'baja', medium: 'media', high: 'alta', ultra: 'ultra' })[ctx.level?.()] || 'automática'}.`]);
    L.push(['Trepar', q('intento') ? `${pl(q('intento'), 'intento', 'intentos')}, ${pl(q('agarre'), 'agarre', 'agarres')} y ${pl(q('fallo'), 'fallo', 'fallos')}. ${mmss(K.pared || 0)} en la pared. Te has soltado ${pl(q('suelta'), 'vez', 'veces')} a propósito y ${q('agotado')} por cansancio.` : 'Todavía no has trepado en esta partida.']);
    L.push(['Caídas', q('caida') ? `${pl(q('caida'), 'caída', 'caídas')}, ${q('golpe')} con daño.` : 'Ninguna.']);
    if (ctx.net?.on) L.push(['Conexión', `${M.lag === null ? 'Aún no hay nadie más en el mundo' : `Lo que haces se ve en el otro móvil ${(M.lag / 1000).toFixed(2).replace('.', ',')} s después`}. ${pl(q('rechazo'), 'mensaje rechazado', 'mensajes rechazados')}.`]); return L;
  };
  return M;
}
