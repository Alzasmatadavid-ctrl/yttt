import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Todo el juego (código + modelos) sale en un único index.html.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.glb', '**/*.bin'],
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
});
