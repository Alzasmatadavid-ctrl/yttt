/* Pruebas de los personajes. Están en src/pruebas.js, para poder pasarlas también desde el taller del juego.
   uso (desde dino/): node --import ./tests/_url.mjs tests/almas.mjs */
import './_mundo.mjs';
const { probar } = await import('../src/pruebas.js');
const { n, mal } = await probar((t, r) => { for (const q of r.notas) console.log('· ' + q); for (const q of r.mal.slice(0, 40)) console.log('  MAL', `${t}: ${q}`); });
console.log(mal ? `${mal} fallos de ${n} comprobaciones` : `todo bien: ${n} comprobaciones`); process.exit(mal ? 1 : 0);
