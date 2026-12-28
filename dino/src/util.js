export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Números aleatorios repetibles: el mismo trozo de valle sale siempre igual. */
export function seeded(x, z) {
  let s = (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Relieve ----------
   Las mismas fórmulas en JS (para pisar) y en GLSL (para dibujar hierba y agua).
   Si cambias una, cambia la otra. */
export const WATER = -0.9;
const RIVER_GAP = 280;

/** Distancia con signo al centro del río más cercano. */
export function riverSide(x, z) {
  const d = z - 70 - 26 * Math.sin(x * 0.011) - 14 * Math.sin(x * 0.027 + 1) + RIVER_GAP / 2;
  return ((d % RIVER_GAP) + RIVER_GAP) % RIVER_GAP - RIVER_GAP / 2;
}
export const riverDist = (x, z) => Math.abs(riverSide(x, z));
export function groundY(x, z) {
  const d = riverDist(x, z);
  const hills = 3.8 + 2.2 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017) + 1.1 * Math.sin(x * 0.043 + z * 0.029) + 0.5 * Math.sin(z * 0.071 - x * 0.05);
  return hills * smooth(12, 60, d) + 0.2 - 3 * (1 - smooth(7, 17, d));
}
/** 0 = hierba, 1 = tierra o arena. */
export function dirtAt(x, z) {
  const d = Math.sin(x * 0.019 - z * 0.013) + 0.5 * Math.sin(z * 0.05 + x * 0.03);
  return Math.max(clamp((d - 0.8) * 2.4, 0, 1), 1 - smooth(15, 22, riverDist(x, z)));
}
export const TERRAIN_GLSL = /* glsl */ `
  highp float riverDist(highp vec2 p) {
    highp float d = p.y - 70. - 26. * sin(p.x * .011) - 14. * sin(p.x * .027 + 1.);
    return abs(mod(d + 140., 280.) - 140.);
  }
  highp float groundY(highp vec2 p) {
    highp float d = riverDist(p);
    highp float h = 3.8 + 2.2 * sin(p.x * .021 + 1.) * cos(p.y * .017) + 1.1 * sin(p.x * .043 + p.y * .029) + .5 * sin(p.y * .071 - p.x * .05);
    return h * smoothstep(12., 60., d) + .2 - 3. * (1. - smoothstep(7., 17., d));
  }
  highp float dirtAt(highp vec2 p) {
    highp float d = sin(p.x * .019 - p.y * .013) + .5 * sin(p.y * .05 + p.x * .03);
    return max(clamp((d - .8) * 2.4, 0., 1.), 1. - smoothstep(15., 22., riverDist(p)));
  }`;

/* ---------- Suelos construidos por el jugador ---------- */
export const CELL = 6;
export const floors = new Map();
export const cellKey = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
export const surfaceY = (x, z) => floors.get(cellKey(x, z)) ?? groundY(x, z);
