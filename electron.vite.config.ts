import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';

// Todo se compila a dist/ porque el instalador (apartado 12.7) empaqueta dist/**.
// principal.ts calcula sus rutas desde dist/principal: ../puente, ../interfaz y ../../recursos.
export default defineConfig({
  main: {
    build: {
      outDir: 'dist/principal',
      lib: { entry: resolve(import.meta.dirname, 'src/principal/index.ts') },
    },
  },
  preload: {
    build: {
      outDir: 'dist/puente',
      lib: { entry: resolve(import.meta.dirname, 'src/puente/index.ts') },
    },
  },
  renderer: {
    root: resolve(import.meta.dirname, 'src/interfaz'),
    build: {
      outDir: resolve(import.meta.dirname, 'dist/interfaz'),
      rolldownOptions: { input: resolve(import.meta.dirname, 'src/interfaz/index.html') },
    },
  },
});
