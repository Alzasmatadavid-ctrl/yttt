/* Pantalla completa. En iPhone el navegador no la ofrece a los juegos: ahí se consigue abriéndolo desde la pantalla de inicio. */
const el = document.documentElement, ask = el.requestFullscreen || el.webkitRequestFullscreen;
export const isApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
export const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || isApp();
export const canFull = !!ask && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
/** Hay que llamarla desde un toque. Devuelve si ha quedado a pantalla completa. */
export async function full(on = true) { try { if (!on) await (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); else if (!isFull() && canFull) await ask.call(el, { navigationUI: 'hide' }); } catch { /* el navegador no quiere */ } try { if (on && isFull()) await screen.orientation?.lock?.('landscape'); } catch { /* solo algunos móviles dejan fijar el giro */ } return isFull(); }
