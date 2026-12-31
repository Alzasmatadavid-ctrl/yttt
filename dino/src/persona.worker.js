import { openBody } from './cuerpo.js';
import { buffers, build } from './persona.js';

/* Hace las cuentas de cada persona fuera del hilo del juego: así no hay tirones cuando aparece gente. */
self.onmessage = (e) => {
  const m = e.data; if (m.bin) { openBody(m.bin); return; }
  try { const r = build(m.L, m.q, m.cloth); self.postMessage({ id: m.id, r }, buffers(r)); } catch (x) { self.postMessage({ id: m.id, error: String(x?.stack || x) }); }
};
