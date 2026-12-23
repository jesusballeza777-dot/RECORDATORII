import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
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
export async function abrirAxiom(extra: string[] = [], datosExistentes?: string, entorno: Record<string, string> = {}): Promise<Programa> {
  const datos = datosExistentes ?? mkdtempSync(join(tmpdir(), 'axiom-recorrido-'));
  const app = await electron.launch({
    args: argumentos(extra),
    // Los recorridos de F01 cuentan ventanas: corren sin la burbuja flotante. Los de la burbuja la piden con AXIOM_SIN_BURBUJA: '0'.
    env: { ...process.env, AXIOM_DATOS: datos, AXIOM_SIN_BURBUJA: '1', ...entorno } as Record<string, string>,
  });
  let ventana = await app.firstWindow();
  await ventana.waitForLoadState('domcontentloaded');
  // La ventana principal es la que no lleva "#": ni la captura ni la burbuja.
  if (ventana.url().includes('#')) {
    await expect.poll(() => app.windows().some((w) => w.url().endsWith('index.html'))).toBe(true);
    ventana = app.windows().find((w) => w.url().endsWith('index.html'))!;
    await ventana.waitForLoadState('domcontentloaded');
  }
  // Una persona no puede pulsar la X antes de ver la ventana: las pruebas tampoco.
  if (!extra.includes('--oculto')) {
    await expect.poll(() => app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().find((v) => !v.webContents.getURL().includes('#'))?.isVisible() ?? false)).toBe(true);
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

/** Cambia de pantalla con la barra lateral. Funciona aunque la ventana este oculta. */
export async function irA(p: Programa, seccion: string): Promise<void> {
  await p.ventana.locator(`[data-prueba="nav-${seccion}"]`).dispatchEvent('click');
}

/** Abre el programa y lo deja en la Bandeja. */
export async function abrirEnBandeja(extra: string[] = [], datosExistentes?: string): Promise<Programa> {
  const p = await abrirAxiom(extra, datosExistentes);
  await irA(p, 'bandeja');
  return p;
}

/** Abre el programa y lo deja en la pantalla de Diagnostico (donde estaban las pruebas de H01.1 a H01.4). */
export async function abrirEnDiagnostico(extra: string[] = [], datosExistentes?: string): Promise<Programa> {
  const p = await abrirAxiom(extra, datosExistentes);
  await irA(p, 'diagnostico');
  return p;
}

/** Pulsa "+ Capturar" y devuelve la ventana de captura rapida, ya visible. */
/** Espera a que la ventana de captura se cierre sola (un segundo despues de "Guardado"). */
export async function capturaCerrada(p: Programa): Promise<void> {
  await expect.poll(() => p.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().find((v) => v.webContents.getURL().endsWith('#captura'))?.isVisible() ?? false)).toBe(false);
}

export async function abrirCaptura(p: Programa): Promise<Page> {
  const visible = (): Promise<boolean> => p.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().find((v) => v.webContents.getURL().endsWith('#captura'))?.isVisible() ?? false);
  let captura = p.app.windows().find((w) => w.url().endsWith('#captura'));
  if (captura) {
    await p.ventana.locator('[data-prueba="nav-capturar"]').dispatchEvent('click');
  } else {
    [captura] = await Promise.all([
      p.app.waitForEvent('window'),
      p.ventana.locator('[data-prueba="nav-capturar"]').dispatchEvent('click'),
    ]);
    await captura.waitForLoadState('domcontentloaded');
  }
  await expect.poll(visible).toBe(true);
  return captura;
}

/** Captura un texto por la ventana de captura rapida, como lo haria Francisco. */
export async function capturar(p: Programa, texto: string): Promise<void> {
  const c = await abrirCaptura(p);
  const campo = c.locator('[data-prueba="captura-texto"]');
  await campo.fill(texto);
  await campo.press('Enter');
  await expect.poll(() => p.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().find((v) => v.webContents.getURL().endsWith('#captura'))?.isVisible() ?? false)).toBe(false);
}

/** Atajo para preparar datos: llama una operacion por el puente, igual que la interfaz. */
export function ordenar<T>(p: Programa, nombre: string, entrada: unknown): Promise<T> {
  return p.ventana.evaluate(async ([n, e]) => {
    const r = await window.axiom.ordenar(n as never, crypto.randomUUID(), e);
    if (!r.ok) throw new Error(r.codigo);
    return r.datos;
  }, [nombre, entrada] as const) as Promise<T>;
}

export function consultar<T>(p: Programa, nombre: string, entrada?: unknown): Promise<T> {
  return p.ventana.evaluate(async ([n, e]) => {
    const r = await window.axiom.consultar(n as never, e);
    if (!r.ok) throw new Error(r.codigo);
    return r.datos;
  }, [nombre, entrada] as const) as Promise<T>;
}

// --- Banco de pruebas (reloj controlado y avisos anotados). Solo existe al abrir desde el codigo. ---

export interface AvisoAnotado { avisoIds: string[]; fichaId: string | null; numero: string; motivos: string[]; atrasado: boolean; titulo?: string }

/** Abre AXIOM con reloj controlado. Empieza el lunes 4 de enero de 2027 a las 08:00 de Monterrey. */
export async function abrirConReloj(
  inicio = '2027-01-04T08:00', extra: string[] = [], datosExistentes?: string, entorno: Record<string, string> = {}): Promise<Programa> {
  const p = await abrirAxiom(extra, datosExistentes, { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: inicio, ...entorno });
  await ponerReloj(p, inicio);
  return p;
}
export const ponerReloj = (p: Programa, local: string): Promise<void> =>
  p.app.evaluate((_e, l) => (globalThis as unknown as { axiomPruebas: { poner(x: string): Promise<void> } }).axiomPruebas.poner(l), local);
export const avanzarReloj = (p: Programa, minutos: number): Promise<void> =>
  p.app.evaluate((_e, m) => (globalThis as unknown as { axiomPruebas: { avanzar(x: number): Promise<void> } }).axiomPruebas.avanzar(m), minutos);
/** El tiempo pasa sin que el programa revise ni avise a las pantallas: lo que ve una ventana que se quedo abierta. */
export const pasarTiempo = (p: Programa, minutos: number): Promise<void> =>
  p.app.evaluate((_e, m) => (globalThis as unknown as { axiomPruebas: { pasar(x: number): Promise<void> } }).axiomPruebas.pasar(m), minutos);
/** Los avisos que AXIOM le pidio mostrar a Windows, en orden. */
export const avisosEnPC = (p: Programa): Promise<AvisoAnotado[]> =>
  p.app.evaluate(() => (globalThis as unknown as { axiomPruebas: { estado: { avisos: AvisoAnotado[] } } }).axiomPruebas.estado.avisos);
export const retiradosDePC = (p: Programa): Promise<string[]> =>
  p.app.evaluate(() => (globalThis as unknown as { axiomPruebas: { estado: { retirados: string[] } } }).axiomPruebas.estado.retirados);
/** Lo que haria Francisco sobre el aviso de Windows: clic ("abrir") o "Posponer 15 min". */
export const pulsarAviso = (p: Programa, clave: string, que: 'abrir' | 'posponer'): Promise<void> =>
  p.app.evaluate((_e, [c, q]) =>
    (globalThis as unknown as { axiomPruebas: { pulsar(x: string, y: string): Promise<void> } }).axiomPruebas.pulsar(c!, q!), [clave, que]);
export const windowsFalla = (p: Programa, si: boolean): Promise<void> =>
  p.app.evaluate((_e, s) => { (globalThis as unknown as { axiomPruebas: { estado: { fallar: boolean } } }).axiomPruebas.estado.fallar = s; }, si);

/**
 * Cierre inesperado: termina el programa sin despedirse, como un apagon.
 * En Windows se termina todo el arbol de procesos; si no, los hijos tardan en soltar la carpeta de datos.
 */
export async function matar(p: Programa): Promise<void> {
  const proceso = p.app.process();
  const muerto = new Promise<void>((listo) => { if (proceso.exitCode !== null) listo(); else proceso.once('exit', () => listo()); });
  if (process.platform === 'win32' && proceso.pid) {
    try { execFileSync('taskkill', ['/PID', String(proceso.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { proceso.kill('SIGKILL'); }
  } else {
    proceso.kill('SIGKILL');
  }
  await muerto;
  await new Promise((r) => setTimeout(r, process.platform === 'win32' ? 1500 : 200));
}

/** Vuelve a abrir tras un cierre inesperado. Reintenta: el sistema puede tardar en liberar la instancia anterior. */
export async function reabrir(datos: string, extra: string[] = [], entorno: Record<string, string> = {}): Promise<Programa> {
  let ultimo: unknown;
  for (let intento = 0; intento < 4; intento++) {
    try { return await abrirAxiom(extra, datos, entorno); } catch (e) { ultimo = e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  throw ultimo;
}

/** Lo que "Windows" contestaria en el programa instalado: inicio de sesion y carpeta elegida en el dialogo. */
export const simulacion = (p: Programa): Promise<{ inicioConWindows: boolean | null; carpetaElegida: string | null }> =>
  p.app.evaluate(() => (globalThis as unknown as { axiomPruebas: { estado: { simulacion: { inicioConWindows: boolean | null; carpetaElegida: string | null } } } })
    .axiomPruebas.estado.simulacion);
export const elegirEnDialogo = (p: Programa, carpeta: string | null): Promise<void> =>
  p.app.evaluate((_e, c) => {
    (globalThis as unknown as { axiomPruebas: { estado: { simulacion: { carpetaElegida: string | null } } } }).axiomPruebas.estado.simulacion.carpetaElegida = c;
  }, carpeta);
/** El archivo .axbk que Francisco elegiria en el dialogo de Windows al restaurar. */
export const elegirArchivoEnDialogo = (p: Programa, archivo: string | null): Promise<void> =>
  p.app.evaluate((_e, a) => {
    (globalThis as unknown as { axiomPruebas: { estado: { simulacion: { archivoElegido: string | null } } } }).axiomPruebas.estado.simulacion.archivoElegido = a;
  }, archivo);
/** Espera a que el programa termine por su cuenta (tras restaurar se cierra para reiniciar). */
export function esperarSalida(p: Programa): Promise<void> {
  const proceso = p.app.process();
  return new Promise((listo, falla) => {
    if (proceso.exitCode !== null) { listo(); return; }
    // Si no se cierra, que la prueba lo diga pronto y claro en vez de quedarse esperando hasta su limite.
    const limite = setTimeout(() => falla(new Error('El programa no se cerro por su cuenta en 30 segundos.')), 30_000);
    proceso.once('exit', () => { clearTimeout(limite); listo(); });
  });
}
