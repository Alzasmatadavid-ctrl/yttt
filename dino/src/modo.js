/* Modo de una partida. En línea, la primera letra del código dice las reglas: C cooperativo, P con combate, K creativo. */
export const MINE = /^[CPK][A-Z0-9]{4}$/;
/** Mundo privado, de los que se comparten con un código. */
export const own = (s) => s?.mode === 'online' && MINE.test(s.world || '');
/** Sin límites: creativo a solas o mundo creativo compartido. */
export const libre = (s) => s?.mode === 'creativo' || (own(s) && s.world[0] === 'K');
/** Toda la ropa, también la de otras épocas. */
export const allWear = (s) => libre(s) || own(s);
