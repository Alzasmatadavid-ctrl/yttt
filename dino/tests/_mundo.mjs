/* El juego de mentira vive en src/banco.js. Aquí solo se prepara el terreno, que en el juego ya está hecho. */
import { buildTerrain } from '../src/terrain.js';
await buildTerrain();
export * from '../src/banco.js';
