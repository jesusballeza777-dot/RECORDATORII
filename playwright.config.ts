import { defineConfig } from '@playwright/test';

// npm run recorridos: abre el programa compilado (dist/) con Electron.
// En Linux sin pantalla: xvfb-run -a npm run recorridos
export default defineConfig({
  testDir: 'pruebas/recorridos',
  outputDir: 'resultados-recorridos',
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  reporter: [['list']],
});
