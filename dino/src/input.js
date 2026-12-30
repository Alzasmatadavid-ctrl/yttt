import { clamp } from './math.js';

/** Mando táctil: la mitad del pulgar mueve, la otra mira, y los botones guardan pulsación y soltado. */
export function createInput(root) {
  const $ = (s) => root.querySelector(s), I = { x: 0, y: 0, lookX: 0, lookY: 0, looking: false, sprint: false, down: {}, hit: {}, up: false, held: {}, zurdo: false, touch: true }, stick = $('#stick'), knob = $('#knob'), pad = $('#pad'); let sid = null, lid = null, cx = 0, cy = 0, lx = 0, ly = 0;
  const R = () => stick.offsetWidth * 0.4;
  const move = (e) => { let dx = e.clientX - cx, dy = e.clientY - cy; const r = R(), d = Math.hypot(dx, dy); I.sprint = d > r * 1.45; stick.classList.toggle('run', I.sprint); if (d > r) { dx *= r / d; dy *= r / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; const m = clamp((Math.min(d, r) / r - 0.14) / 0.86, 0, 1); I.x = d ? (dx / Math.min(d, r)) * m : 0; I.y = d ? (-dy / Math.min(d, r)) * m : 0; };
  const end = () => { sid = null; I.x = I.y = 0; I.sprint = false; knob.style.transform = ''; stick.style.cssText = ''; stick.classList.remove('on', 'run'); };
  pad.addEventListener('pointerdown', (e) => {
    const mine = I.zurdo ? e.clientX > innerWidth * 0.55 : e.clientX < innerWidth * 0.45; I.touch = e.pointerType !== 'mouse';
    if (mine && sid === null && I.touch) { sid = e.pointerId; const b = stick.offsetWidth / 2; cx = clamp(e.clientX, b, innerWidth - b); cy = clamp(e.clientY, b, innerHeight - b); stick.style.left = cx - b + 'px'; stick.style.top = cy - b + 'px'; stick.style.right = stick.style.bottom = 'auto'; stick.classList.add('on'); move(e); }
    else if (lid === null) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; I.looking = true; } else return; try { pad.setPointerCapture(e.pointerId); } catch { /* evento de prueba */ }
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); else if (e.pointerId === lid) { I.lookX += e.clientX - lx; I.lookY += e.clientY - ly; lx = e.clientX; ly = e.clientY; } });
  const up = (e) => { if (e.pointerId === sid) end(); if (e.pointerId === lid) { lid = null; I.looking = false; } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, up);
  const set = (k, v) => { if (v && !I.down[k]) { I.hit[k] = true; I.held[k] = 0; } if (!v && I.down[k]) I.hit[k + 'Up'] = true; I.down[k] = v; };
  for (const b of root.querySelectorAll('[data-k]')) { const k = b.dataset.k, s = (v) => { set(k, v); b.classList.toggle('on', v); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); s(true); lid2(e, b); try { b.setPointerCapture(e.pointerId); } catch { /* evento de prueba */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => s(false)); }
  /* Se puede girar la cámara arrastrando desde el propio botón de atacar. */
  function lid2(e, b) { if (e.pointerType === 'mouse') return; let x = e.clientX, y = e.clientY; const m = (q) => { if (q.pointerId !== e.pointerId) return; I.lookX += q.clientX - x; I.lookY += q.clientY - y; x = q.clientX; y = q.clientY; I.looking = true; }, u = (q) => { if (q.pointerId !== e.pointerId) return; I.looking = lid !== null; b.removeEventListener('pointermove', m); b.removeEventListener('pointerup', u); b.removeEventListener('pointercancel', u); }; b.addEventListener('pointermove', m); b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); }
  /* Teclado y ratón, para probarlo en un ordenador. */
  const keys = new Set(), MAP = { ' ': 'jump', e: 'act', q: 'weapon', c: 'dodge', f: 'land', x: 'off' }; const sync = () => { const h = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); if (sid === null) { I.x = h('d', 'arrowright') - h('a', 'arrowleft'); I.y = h('w', 'arrowup') - h('s', 'arrowdown'); I.sprint = keys.has('shift'); } set('up', keys.has(' ')); set('down', keys.has('c')); };
  const typing = (e) => /INPUT|TEXTAREA/.test(e.target.tagName); addEventListener('keydown', (e) => { if (e.repeat || typing(e) || !I.live) return; const k = e.key.toLowerCase(); keys.add(k); if (MAP[k]) set(MAP[k], true); if (k === ' ') e.preventDefault(); sync(); }); addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (MAP[k]) set(MAP[k], false); sync(); });
  pad.addEventListener('mousedown', (e) => { if (e.button === 0 && !I.touch) set('attack', true); }); addEventListener('mouseup', () => set('attack', false)); addEventListener('mousemove', (e) => { if (I.live && !I.touch && !I.looking && document.pointerLockElement) { I.lookX += e.movementX; I.lookY += e.movementY; } });
  I.reset = () => { keys.clear(); end(); lid = null; I.looking = false; I.down = {}; I.hit = {}; for (const b of root.querySelectorAll('[data-k].on')) b.classList.remove('on'); };
  I.after = (dt) => { I.hit = {}; for (const k in I.down) if (I.down[k]) I.held[k] = (I.held[k] || 0) + dt; };
  addEventListener('blur', I.reset); document.addEventListener('visibilitychange', () => document.hidden && I.reset()); for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.body, .panel nav, .maker nav, .side, input')) e.preventDefault(); }, { passive: false });
  return I;
}
