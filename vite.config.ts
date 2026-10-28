import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5200, strictPort: true },
  // three.js alone is ~600 kB minified; one chunk is fine for an app that needs all of it up front
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
