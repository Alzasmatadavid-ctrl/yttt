export * from './math.js';
export { WATER, groundY, riverDist, trailDist, dirtAt, biomeAt, lookAt, slopeAt, fondoDist } from './terrain.js';
import { groundY } from './terrain.js';

/* ---------- Suelos por encima del terreno ----------
   Casillas construidas por el jugador, tarimas (reino, palafitos) e interiores de cueva. */
export const CELL = 6;
export const floors = new Map();
export const cellKey = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
/** Cada tarima: { x, z, r, at(x, z) -> altura o undefined }. */
export const decks = [];
/** Altura del suelo bajo los pies. `y` = a qué altura estás: solo pisas una tarima si llegas a ella. */
export function surfaceY(x, z, y = -1e9) {
  const g = floors.get(cellKey(x, z)) ?? groundY(x, z);
  let best = g;
  for (const d of decks) {
    if (Math.abs(x - d.x) > d.r || Math.abs(z - d.z) > d.r) continue;
    const h = d.at(x, z, y);
    if (h !== undefined && h > best && (d.solo || y > h - 1.1)) best = h;
  }
  return best;
}
