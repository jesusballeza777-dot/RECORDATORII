import { expect, test } from '@playwright/test';
import { abrirEnDiagnostico, type Programa } from './ayuda';
import { version as VERSION } from '../../package.json';

let p: Programa;
test.beforeAll(async () => { p = await abrirEnDiagnostico(); });
test.afterAll(async () => { await p.cerrar(); });

test('H01.1 el programa compilado abre su ventana y muestra el estado', async () => {
  await expect(p.ventana).toHaveTitle('AXIOM');
  await expect(p.ventana.getByRole('heading', { name: 'Estado del programa' })).toBeVisible();
  await expect(p.ventana.locator('[data-prueba="version"]')).toContainText(VERSION);
});

test('H01.1 better-sqlite3 abre dentro de Electron', async () => {
  const base = p.ventana.locator('[data-prueba="base"]');
  await expect(base).toContainText(/Lista \(SQLite \d+\.\d+\.\d+\)/);
  await expect(base).toContainText('Bien');
});

test('H01.1 usa las versiones fijadas de Electron y Node', async () => {
  const versiones = await p.app.evaluate(() => ({
    electron: process.versions.electron, node: process.versions.node,
  }));
  expect(versiones.electron).toBe('45.8.2');
  expect(versiones.node.split('.')[0]).toBe('24');
});

test('H01.1 la interfaz solo ve window.axiom con tres funciones y nada de Node', async () => {
  const visto = await p.ventana.evaluate(() => ({
    funciones: Object.keys(window.axiom).sort(),
    hayRequire: typeof (globalThis as Record<string, unknown>).require,
    hayProcess: typeof (globalThis as Record<string, unknown>).process,
  }));
  expect(visto.funciones).toEqual(['alCambiar', 'consultar', 'ordenar']);
  expect(visto.hayRequire).toBe('undefined');
  expect(visto.hayProcess).toBe('undefined');
});

test('H01.1 la ventana usa las protecciones del apartado 12.6', async () => {
  const preferencias = await p.app.evaluate(({ BrowserWindow }) => {
    // getLastWebPreferences existe en Electron pero no viene en sus tipos publicos.
    type Preferencias = Record<'contextIsolation' | 'nodeIntegration' | 'sandbox' | 'webSecurity', boolean>;
    const contenido = BrowserWindow.getAllWindows()[0]!.webContents as unknown as {
      getLastWebPreferences(): Preferencias;
    };
    const w = contenido.getLastWebPreferences();
    return {
      contextIsolation: w.contextIsolation, nodeIntegration: w.nodeIntegration,
      sandbox: w.sandbox, webSecurity: w.webSecurity,
    };
  });
  expect(preferencias).toEqual({
    contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
  });
});

test('H01.1 el puente rechaza nombres fuera de la lista', async () => {
  const r = await p.ventana.evaluate(() =>
    (window.axiom.consultar as (n: string, e: unknown) => Promise<unknown>)('leerArchivo', {}));
  expect(r).toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
});

test('H01.1 los datos de prueba viven aparte de los del programa instalado', async () => {
  const ruta = await p.app.evaluate(({ app }) => app.getPath('userData'));
  expect(ruta).toBe(p.datos);
});

test('H01.1 el corrector de Chromium esta apagado: no baja diccionarios de internet', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const estado = await p.app.evaluate(({ session }) => ({
      activo: session.defaultSession.isSpellCheckerEnabled(),
      idiomas: session.defaultSession.getSpellCheckerLanguages(),
    }));
    expect(estado).toEqual({ activo: false, idiomas: [] });
  } finally {
    await p.cerrar();
  }
});
