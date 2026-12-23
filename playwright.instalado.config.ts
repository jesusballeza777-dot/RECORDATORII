import { defineConfig } from '@playwright/test';

// Pruebas sobre el programa INSTALADO con el instalador de verdad (T43). Solo corren en el Windows
// de GitHub: instalan, actualizan y desinstalan AXIOM, asi que nunca deben correr en la PC de Francisco.
export default defineConfig({
  testDir: 'pruebas/instalado',
  outputDir: 'resultados-instalado',
  workers: 1,
  fullyParallel: false,
  timeout: 600_000,
  reporter: [['list']],
});
