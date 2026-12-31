import { gunzipSync, deflateRawSync } from 'node:zlib';
import { defineConfig } from 'vite';

/* Los modelos (.bin) se publican como texto .json: quien abre el juego con un enlace público no recibe binarios sueltos. */
const asText = () => ({
  name: 'modelos-como-texto', enforce: 'post',
  generateBundle(_, out) {
    const names = [];
    for (const [k, a] of Object.entries(out)) if (k.endsWith('.bin')) {
      const src = Buffer.from(a.source), raw = src[0] === 31 && src[1] === 139 ? gunzipSync(src) : src, to = k.slice(0, -4) + '.json';
      this.emitFile({ type: 'asset', fileName: to, source: JSON.stringify({ d: deflateRawSync(raw, { level: 9 }).toString('base64') }) }); names.push([k.split('/').pop(), to.split('/').pop()]); delete out[k];
    }
    for (const c of Object.values(out)) if (c.type === 'chunk') for (const [a, b] of names) c.code = c.code.replaceAll(a, b);
  },
});
// El juego sale en varios archivos con rutas relativas: así el móvil los descarga en paralelo y se ve el menú enseguida.
export default defineConfig({ base: './', assetsInclude: ['**/*.bin'], plugins: [asText()], build: { target: 'es2022', chunkSizeWarningLimit: 6000, assetsInlineLimit: 0 } });
