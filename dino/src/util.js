export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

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

/** Altura del terreno en cualquier punto. */
export function groundY(x, z) {
  return (
    2.2 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017) +
    1.1 * Math.sin(x * 0.043 + z * 0.029) +
    0.5 * Math.sin(z * 0.071 - x * 0.05)
  );
}
