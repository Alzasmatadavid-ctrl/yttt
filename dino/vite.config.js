import { defineConfig } from 'vite';

// El juego sale en varios archivos con rutas relativas: así el móvil los descarga en paralelo y se ve el menú enseguida.
export default defineConfig({ base: './', assetsInclude: ['**/*.bin'], build: { target: 'es2022', chunkSizeWarningLimit: 6000, assetsInlineLimit: 0 } });
