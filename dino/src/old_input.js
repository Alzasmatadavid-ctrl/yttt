import { clamp } from './math.js';

/** Joystick (mitad izquierda), cámara (arrastrar a la derecha) y botones. */
export function createInput(root) {
  const input = { x: 0, y: 0, sprint: false, attack: false, lookX: 0, lookY: 0, looking: false };
  const stick = root.querySelector('#stick');
  const knob = root.querySelector('#knob');
  const pad = root.querySelector('#pad');
  const R = 52;
  let stickId = null, lookId = null, cx = 0, cy = 0, lx = 0, ly = 0;

  const moveStick = (e) => {
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = clamp((Math.min(d, R) / R - 0.15) / 0.85, 0, 1);
    input.x = d ? (dx / Math.min(d, R)) * m : 0;
    input.y = d ? (-dy / Math.min(d, R)) * m : 0;
  };
  const endStick = () => {
    stickId = null; input.x = input.y = 0;
    knob.style.transform = '';
    stick.style.left = stick.style.top = stick.style.bottom = '';
    stick.classList.remove('on');
  };

  pad.addEventListener('pointerdown', (e) => {
    const left = e.clientX < innerWidth * 0.5;
    if (left && stickId === null) {
      stickId = e.pointerId;
      const box = stick.offsetWidth / 2;
      cx = clamp(e.clientX, box, innerWidth - box);
      cy = clamp(e.clientY, box, innerHeight - box);
      stick.style.left = cx - box + 'px';
      stick.style.top = cy - box + 'px';
      stick.style.bottom = 'auto';
      stick.classList.add('on');
      moveStick(e);
    } else if (!left && lookId === null) {
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY; input.looking = true;
    } else return;
    try { pad.setPointerCapture(e.pointerId); } catch { /* evento sintético */ }
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) moveStick(e);
    else if (e.pointerId === lookId) {
      input.lookX += e.clientX - lx; input.lookY += e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerId === stickId) endStick();
    if (e.pointerId === lookId) { lookId = null; input.looking = false; }
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, up);

  const hold = (sel, key) => {
    const b = root.querySelector(sel);
    const set = (v) => { input[key] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', (e) => {
      set(true);
      try { b.setPointerCapture(e.pointerId); } catch { /* evento sintético */ }
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
    return set;
  };
  const setAttack = hold('#attack', 'attack');
  const setSprint = hold('#sprint', 'sprint');

  // Teclado, para probarlo en ordenador.
  const keys = new Set();
  const sync = () => {
    input.x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    input.y = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    setSprint(keys.has('shift')); setAttack(keys.has(' '));
  };
  addEventListener('keydown', (e) => { if (!e.repeat) { keys.add(e.key.toLowerCase()); sync(); } });
  addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); sync(); });

  const reset = () => { keys.clear(); endStick(); lookId = null; input.looking = false; setAttack(false); setSprint(false); };
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => document.hidden && reset());
  for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  return input;
}
