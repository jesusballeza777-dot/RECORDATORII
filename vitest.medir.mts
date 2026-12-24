import { defineConfig } from 'vitest/config';

// npm run medir: rendimiento con 10,000 fichas y 100,000 eventos ficticios (H10.3). Tarda unos minutos.
export default defineConfig({
  test: {
    include: ['pruebas/rendimiento/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 1_800_000,
  },
});
