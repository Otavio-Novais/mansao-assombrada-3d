// Vite: servidor de desenvolvimento (npm run dev) e build estático (npm run build → dist/).
// base './' deixa os caminhos relativos, para publicar a pasta dist/ em qualquer
// subdiretório (itch.io, GitHub Pages).
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
