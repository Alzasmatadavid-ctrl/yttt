/**
 * Álgebra vectorial 2D/3D sobre gl-matrix.
 * gl-matrix trabaja por defecto con Float32Array (precisión simple); aquí se
 * fuerza Array (doble precisión, float64) para que los cálculos biomecánicos
 * no acumulen error de redondeo.
 */
import { glMatrix, vec2, vec3 } from 'gl-matrix';

glMatrix.setMatrixArrayType(Array);

export type V2 = [number, number];
export type V3 = [number, number, number];

const o2 = (): V2 => [0, 0];
const o3 = (): V3 => [0, 0, 0];

export const v2 = (x: number, y: number): V2 => [x, y];
export const add = (a: V2, b: V2): V2 => vec2.add(o2(), a, b) as V2;
export const sub = (a: V2, b: V2): V2 => vec2.sub(o2(), a, b) as V2;
export const scale = (a: V2, k: number): V2 => vec2.scale(o2(), a, k) as V2;
export const dot = (a: V2, b: V2): number => vec2.dot(a, b);
export const len = (a: V2): number => vec2.length(a);
export const dist = (a: V2, b: V2): number => vec2.distance(a, b);
export const lerp = (a: V2, b: V2, t: number): V2 => vec2.lerp(o2(), a, b, t) as V2;
export const normalize = (a: V2): V2 => vec2.normalize(o2(), a) as V2;

/** Componente z de a × b (producto vectorial de vectores del plano xy). */
export function cross(a: V2, b: V2): number {
  const out = vec2.cross(o3(), a, b);
  return out[2];
}

/** Vector unitario con ángulo `angle` (rad) medido desde +x en sentido antihorario. */
export const fromAngle = (angle: number): V2 => [Math.cos(angle), Math.sin(angle)];
/** Ángulo (rad) de un vector respecto a +x, en (-π, π]. */
export const angleOf = (a: V2): number => Math.atan2(a[1], a[0]);
/** Rota un vector un ángulo (rad) antihorario. */
export const rotate = (a: V2, angle: number): V2 => vec2.rotate(o2(), a, [0, 0], angle) as V2;
/** Rota el punto p alrededor del centro c. */
export const rotateAround = (p: V2, c: V2, angle: number): V2 => vec2.rotate(o2(), p, c, angle) as V2;
/** Normal izquierda (rotación +90°). */
export const perpLeft = (a: V2): V2 => [-a[1], a[0]];

/** Ángulo sin signo entre dos vectores, en [0, π]. Robusto (atan2 de |a×b| y a·b). */
export function angleBetween(a: V2, b: V2): number {
  return Math.atan2(Math.abs(cross(a, b)), dot(a, b));
}
/** Ángulo con signo de a hacia b, en (-π, π]. */
export function signedAngle(a: V2, b: V2): number {
  return Math.atan2(cross(a, b), dot(a, b));
}

/** Pie de la perpendicular desde `p` sobre la recta que pasa por `q` con dirección unitaria `u`. */
export function footOnLine(p: V2, q: V2, u: V2): V2 {
  const k = dot(sub(p, q), u);
  return add(q, scale(u, k));
}
/** Distancia perpendicular de `p` a la recta (q, u unitario). */
export function distToLine(p: V2, q: V2, u: V2): number {
  return Math.abs(cross(sub(p, q), u));
}

/** Normaliza un ángulo a (c - π, c + π]. */
export function wrapAngle(a: number, center = 0): number {
  const TWO_PI = Math.PI * 2;
  let x = a - center;
  x = x - TWO_PI * Math.floor((x + Math.PI) / TWO_PI);
  if (x <= -Math.PI) x += TWO_PI;
  return x + center;
}

export const deg = (rad: number): number => (rad * 180) / Math.PI;
export const rad = (degrees: number): number => (degrees * Math.PI) / 180;

// ---------- 3D ----------
export const v3 = (x: number, y: number, z: number): V3 => [x, y, z];
export const add3 = (a: V3, b: V3): V3 => vec3.add(o3(), a, b) as V3;
export const sub3 = (a: V3, b: V3): V3 => vec3.sub(o3(), a, b) as V3;
export const scale3 = (a: V3, k: number): V3 => vec3.scale(o3(), a, k) as V3;
export const dot3 = (a: V3, b: V3): number => vec3.dot(a, b);
export const cross3 = (a: V3, b: V3): V3 => vec3.cross(o3(), a, b) as V3;
export const len3 = (a: V3): number => vec3.length(a);
export const normalize3 = (a: V3): V3 => vec3.normalize(o3(), a) as V3;
export function angleBetween3(a: V3, b: V3): number {
  return Math.atan2(len3(cross3(a, b)), dot3(a, b));
}
