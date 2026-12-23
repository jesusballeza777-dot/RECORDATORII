import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * T43 en un Windows real (el de GitHub): version anterior con datos, instalar la nueva y despues
 * desinstalar. Los datos se conservan en ambos casos. De paso comprueba lo que solo existe en el
 * programa instalado: acceso directo del menu Inicio, inicio con Windows y la respuesta de Windows
 * al aviso de prueba. No sustituye las pruebas W en la PC de Francisco.
 */
const EN_GITHUB = process.env.CI === 'true' && process.platform === 'win32';
test.skip(!EN_GITHUB, 'Solo en el Windows de GitHub: esta prueba instala y desinstala AXIOM.');

const RAIZ = resolve(__dirname, '../..');
const LOCAL = process.env.LOCALAPPDATA ?? '';
const ROAMING = process.env.APPDATA ?? '';
const CARPETA = join(LOCAL, 'Programs', 'axiom');
const EXE = join(CARPETA, 'AXIOM.exe');
const DESINSTALADOR = join(CARPETA, 'Uninstall AXIOM.exe');
const DATOS = join(ROAMING, 'AXIOM');
const BASE = join(DATOS, 'axiom.db');
const ACCESO = join(ROAMING, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'AXIOM.lnk');
const CLAVE_INICIO = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';

const esperar = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
async function hasta(condicion: () => boolean, que: string, ms = 180_000): Promise<void> {
  const fin = Date.now() + ms;
  while (!condicion()) {
    if (Date.now() > fin) throw new Error(`No ocurrio a tiempo: ${que}`);
    await esperar(1000);
  }
}
function instalador(carpeta: string): string {
  const exe = readdirSync(join(RAIZ, carpeta)).find((n) => /^AXIOM Setup .*\.exe$/.test(n));
  if (!exe) throw new Error(`No hay instalador en ${carpeta}`);
  return join(RAIZ, carpeta, exe);
}
async function instalar(ruta: string): Promise<void> {
  console.log('Instalando', ruta);
  spawnSync(ruta, ['/S'], { stdio: 'inherit' });                 // /S: sin preguntas, como oneClick
  await hasta(() => existsSync(EXE), 'aparece AXIOM.exe');
  await esperar(3000);
}
function inicioConWindows(): string {
  try { return execFileSync('reg', ['query', CLAVE_INICIO], { encoding: 'utf8' }).split(/\r?\n/).filter((l) => /axiom/i.test(l)).join('\n'); }
  catch { return ''; }
}
interface Abierto { app: ElectronApplication; v: Page }
async function abrir(): Promise<Abierto> {
  const app = await electron.launch({ executablePath: EXE, args: [] });
  const v = await app.firstWindow();
  await v.waitForLoadState('domcontentloaded');
  return { app, v };
}
async function salir(a: Abierto): Promise<void> {
  const proceso = a.app.process();
  const fin = new Promise<void>((r) => { if (proceso.exitCode !== null) r(); else proceso.once('exit', () => r()); });
  await a.app.evaluate(({ app }) => app.quit()).catch(() => undefined);
  await fin;
  await esperar(2000);
}
const consultar = <T,>(a: Abierto, nombre: string, entrada?: unknown): Promise<T> =>
  a.v.evaluate(async ([n, e]) => {
    const r = await (window as unknown as { axiom: { consultar(x: string, y: unknown): Promise<{ ok: boolean; datos: unknown; codigo?: string }> } }).axiom.consultar(n as string, e);
    if (!r.ok) throw new Error(`${String(n)} ${r.codigo}`);
    return r.datos;
  }, [nombre, entrada] as const) as Promise<T>;
const ordenar = <T,>(a: Abierto, nombre: string, entrada: unknown): Promise<T> =>
  a.v.evaluate(async ([n, e]) => {
    const r = await (window as unknown as { axiom: { ordenar(x: string, y: string, z: unknown): Promise<{ ok: boolean; datos: unknown; codigo?: string }> } }).axiom
      .ordenar(n as string, crypto.randomUUID(), e);
    if (!r.ok) throw new Error(`${String(n)} ${r.codigo}`);
    return r.datos;
  }, [nombre, entrada] as const) as Promise<T>;
interface Diag { version: string; instalado: boolean; appId: string; base: string; avisosSoportados: boolean; atajoListo: boolean; sistema: string; registro: { tipo: string; detalle?: string }[] }
const textos = async (a: Abierto): Promise<string[]> =>
  (await consultar<{ fichas: { texto: string }[] }>(a, 'bandeja')).fichas.map((f) => f.texto).sort();

test('T43 (Windows de GitHub) la version anterior con datos se actualiza y se desinstala sin perder los datos', async () => {
  expect(existsSync(EXE), 'AXIOM no debe estar instalado antes de empezar').toBe(false);
  expect(existsSync(BASE), 'no debe haber datos de AXIOM antes de empezar').toBe(false);

  // --- Version anterior (0.0.9) con datos ---
  await instalar(instalador('salida-anterior'));
  expect(existsSync(ACCESO), 'acceso directo en el menu Inicio (necesario para los avisos)').toBe(true);
  let a = await abrir();
  let d = await consultar<Diag>(a, 'diagnostico');
  console.log('Programa instalado:', JSON.stringify({ version: d.version, instalado: d.instalado, appId: d.appId, base: d.base, avisos: d.avisosSoportados, atajo: d.atajoListo, sistema: d.sistema }));
  expect(d).toMatchObject({ version: '0.0.9', instalado: true, appId: 'mx.axiom.escritorio', base: 'lista' });
  expect(BASE.toLowerCase()).toBe((await consultar<{ rutaDeLaBase: string }>(a, 'acercaDe')).rutaDeLaBase.toLowerCase());
  await ordenar(a, 'capturar', { texto: 'Dato ficticio uno, de la version anterior', origen: 'manual' });
  await ordenar(a, 'capturar', { texto: 'Dato ficticio dos, con recordatorio', origen: 'correo', recordar: { dia: '2099-01-05', hora: '10:00' } });
  expect(await textos(a)).toHaveLength(2);

  // Inicio con Windows: el programa instalado se registra para arrancar oculto (mecanismo de T36).
  await hasta(() => /--oculto/.test(inicioConWindows()), 'registro de inicio con Windows', 20_000);
  console.log('Inicio con Windows:', inicioConWindows().trim());
  expect(inicioConWindows().toLowerCase()).toContain('axiom.exe');

  // Aviso de prueba desde el programa instalado: se anota lo que responde Windows (no hay quien lo vea).
  await ordenar(a, 'probarAviso', { esperaSegundos: 0 });
  await esperar(5000);
  d = await consultar<Diag>(a, 'diagnostico');
  console.log('Respuesta de Windows al aviso de prueba:', JSON.stringify(d.registro.map((r) => [r.tipo, r.detalle ?? ''])));
  expect(d.registro.some((r) => r.tipo === 'solicitado')).toBe(true);

  // T40 con el programa instalado: abrirlo otra vez no crea un segundo AXIOM.
  const segundo = spawnSync(EXE, [], { timeout: 30_000 });
  expect(segundo.status, 'la segunda copia termina sola').toBe(0);
  expect(a.app.process().exitCode, 'la primera sigue viva').toBeNull();
  // T35 con el programa instalado: cerrar la ventana no lo apaga.
  await a.app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.close(); });
  await esperar(2000);
  expect(a.app.process().exitCode).toBeNull();
  await salir(a);

  // --- Instalar la nueva encima ---
  await instalar(instalador('salida'));
  a = await abrir();
  d = await consultar<Diag>(a, 'diagnostico');
  expect(d.version).not.toBe('0.0.9');
  expect(d).toMatchObject({ instalado: true, base: 'lista' });
  expect(await textos(a), 'los datos siguen tras actualizar').toEqual(['Dato ficticio dos, con recordatorio', 'Dato ficticio uno, de la version anterior']);
  expect((await ordenar<{ numero: number }>(a, 'capturar', { texto: 'Dato ficticio tres, de la version nueva', origen: 'manual' })).numero).toBe(3);
  await salir(a);

  // --- Desinstalar ---
  console.log('Desinstalando');
  spawnSync(DESINSTALADOR, ['/S'], { stdio: 'inherit' });
  await hasta(() => !existsSync(EXE), 'desaparece AXIOM.exe');
  // El desinstalador sigue trabajando despues de borrar el programa: quita el acceso directo y el arranque con Windows.
  // Se espera a que termine (hasta un minuto) en vez de un tiempo fijo: en una maquina lenta 3 segundos no alcanzaron.
  await hasta(() => !existsSync(ACCESO), 'el acceso directo se quita', 60_000);
  await hasta(() => inicioConWindows() === '', 'se quita el arranque con Windows', 60_000);
  await esperar(3000);
  expect(existsSync(BASE), 'los datos siguen tras desinstalar').toBe(true);
  expect(existsSync(ACCESO), 'el acceso directo se quita').toBe(false);
  console.log('Inicio con Windows tras desinstalar:', inicioConWindows().trim() || '(sin registro)');
  expect(inicioConWindows(), 'no queda un arranque automatico apuntando a un programa que ya no existe').toBe('');

  // --- Volver a instalar: los datos estan donde se quedaron ---
  await instalar(instalador('salida'));
  a = await abrir();
  expect(await textos(a)).toHaveLength(3);
  await salir(a);
});
