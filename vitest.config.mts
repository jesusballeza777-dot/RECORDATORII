import { defineConfig } from 'vitest/config';

// npm run probar: reglas de dominio y operaciones. Los recorridos van con Playwright.
export default defineConfig({
  test: {
    include: ['pruebas/dominio/**/*.test.ts', 'pruebas/operaciones/**/*.test.ts', 'pruebas/simulaciones/**/*.test.ts'],
    environment: 'node',
  },
});
