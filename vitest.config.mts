import { defineConfig } from 'vitest/config';

// npm run probar: reglas de dominio y operaciones. Los recorridos van con Playwright.
export default defineConfig({
  test: {
    include: ['pruebas/dominio/**/*.test.ts', 'pruebas/operaciones/**/*.test.ts', 'pruebas/simulaciones/**/*.test.ts'],
    environment: 'node',
    // Cada prueba crea su propia base en una carpeta temporal. En la maquina de Windows de GitHub el disco es lento y una
    // prueba que aqui tarda decimas de segundo llego a pasar de los 5 segundos que Vitest da por defecto (y fallo por tiempo,
    // no por resultado). Se da mas tiempo; ninguna prueba se omite ni se debilita.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
