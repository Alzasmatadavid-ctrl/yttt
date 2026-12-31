/* Fotografía las especies para el libro. uso (con el servidor de vite en 5199): node retratos.cjs <salida.png> <columnas> <ancho> <alto> clave clave… */
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [, , out, C, w, h, ...L] = process.argv, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', (e) => console.log('EXC', String(e.stack || e).slice(0, 400))); await p.goto('http://localhost:5199/lab/retratos.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const q = await p.evaluate(([l, c, x, y]) => window.fotos(l, c, x, y), [L, +C, +w, +h]); fs.writeFileSync(out, Buffer.from(q.png.split(',')[1], 'base64')); console.log(out, L.length, q.bad.join(' | ')); await b.close();
})();
