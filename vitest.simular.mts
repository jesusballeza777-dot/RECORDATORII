import { defineConfig } from 'vitest/config';

// npm run simular: muchas historias largas de uso al azar (pruebas/simulaciones). Tarda varios minutos.
export default defineConfig({
  test: {
    include: ['pruebas/simulaciones/**/*.test.ts'],
    environment: 'node',
    env: { AXIOM_SIMULACIONES: process.env.AXIOM_SIMULACIONES ?? '400', AXIOM_PASOS: process.env.AXIOM_PASOS ?? '300' },
  },
});
