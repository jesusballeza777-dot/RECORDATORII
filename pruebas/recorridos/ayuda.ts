import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const RAIZ = resolve(__dirname, '../..');

/** En Linux como administrador, Chromium exige --no-sandbox. En Windows no se usa. */
export const argumentos = (extra: string[] = []): string[] =>
  [...(process.platform === 'linux' ? ['--no-sandbox'] : []), RAIZ, ...extra];

export interface Programa {
  app: ElectronApplication;
  ventana: Page;
  datos: string;
  /** conservarDatos: deja la carpeta para volver a abrir el programa con los mismos datos. */
  cerrar(o?: { conservarDatos?: boolean }): Promise<void>;
}

/** Abre el programa compilado con una carpeta de datos nueva y vacia. */
export async function abrirAxiom(extra: string[] = [], datosExistentes?: string): Promise<Programa> {
  const datos = datosExistentes ?? mkdtempSync(join(tmpdir(), 'axiom-recorrido-'));
  const app = await electron.launch({
    args: argumentos(extra),
    env: { ...process.env, AXIOM_DATOS: datos } as Record<string, string>,
  });
  const ventana = await app.firstWindow();
  await ventana.waitForLoadState('domcontentloaded');
  // Una persona no puede pulsar la X antes de ver la ventana: las pruebas tampoco.
  if (!extra.includes('--oculto')) {
    await expect.poll(() => app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.isVisible() ?? false)).toBe(true);
  }
  return {
    app, ventana, datos,
    async cerrar(o = {}) {
      // Equivale a "Salir": termina el programa aunque la ventana este oculta.
      await app.evaluate(({ app: a }) => a.quit()).catch(() => undefined);
      await app.close().catch(() => undefined);
      if (!o.conservarDatos) rmSync(datos, { recursive: true, force: true });
    },
  };
}
