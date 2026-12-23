// Codigo de referencia del apartado 21.11. Cambios respecto al PDF:
//  - la ruta del import de dominio (este archivo vive en src/principal/escritorio/);
//  - devTools apagado en el programa instalado (apartado 12.6).
// Las rutas con __dirname parten de dist/principal/, que es donde queda compilado.
import { app, BrowserWindow, Menu, Tray, globalShortcut, nativeImage, powerMonitor } from 'electron';
import { join } from 'node:path';
import { proximaEspera } from '../../dominio/avisos';
import { textos } from '../../interfaz/textos';

export const APP_ID = 'mx.axiom.escritorio';                         // igual a appId del instalador
let ventana: BrowserWindow | null = null;
let icono: Tray | null = null;                                       // referencia global: no se pierde
let saliendo = false;
let reloj: NodeJS.Timeout | null = null;
let ciclo: () => void = () => undefined;                              // extension: ver despertar()
let atajoEnUso: string | null = null;                                 // extension: ver cambiarAtajo()
let alAtajo: () => void = () => undefined;

export interface Nucleo {
  revisar(ahora: Date): void;                                        // crea y muestra avisos exigibles
  siguienteHecho(): number | null;                                   // ms de la proxima fecha vigilada
  cerrar(): void;
  atajo?(): string;                                                  // extension: el atajo configurado (T44)
}

function crearVentana(oculta: boolean): BrowserWindow {
  const v = new BrowserWindow({
    width: 1280, height: 800, minWidth: 960, minHeight: 640, show: false, title: textos.programa,
    webPreferences: {
      preload: join(__dirname, '../puente/index.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      devTools: !app.isPackaged,
    },
  });
  v.once('ready-to-show', () => { if (!oculta) v.show(); });
  v.on('close', (e) => { if (!saliendo) { e.preventDefault(); v.hide(); } });   // R20
  v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  v.webContents.on('will-navigate', (e) => e.preventDefault());
  void v.loadFile(join(__dirname, '../interfaz/index.html'));
  return v;
}

export function mostrarVentana(): void {
  if (!ventana) return;
  if (ventana.isMinimized()) ventana.restore();
  ventana.show(); ventana.focus();
}

export function arrancar(crearNucleo: () => Nucleo, abrirCaptura: () => void): void {
  if (!app.requestSingleInstanceLock()) { app.quit(); return; }      // T40
  app.setAppUserModelId(APP_ID);
  app.on('second-instance', mostrarVentana);
  app.on('window-all-closed', () => { /* sigue en segundo plano */ });

  void app.whenReady().then(() => {
    const nucleo = crearNucleo();
    ventana = crearVentana(process.argv.includes('--oculto'));
    icono = new Tray(nativeImage.createFromPath(join(__dirname, '../../recursos/icono.png')));
    icono.setToolTip(textos.icono.normal);
    icono.setContextMenu(Menu.buildFromTemplate([
      { label: textos.escritorio.menuAbrir, click: mostrarVentana },
      { label: textos.escritorio.menuCapturar, click: abrirCaptura },
      { type: 'separator' },
      { label: textos.escritorio.menuSalir, click: () => { saliendo = true; app.quit(); } },
    ]));
    icono.on('click', mostrarVentana);

    ciclo = () => {
      if (reloj) clearTimeout(reloj);
      try { nucleo.revisar(new Date()); }
      finally { reloj = setTimeout(ciclo, proximaEspera(Date.now(), nucleo.siguienteHecho())); }
    };
    ciclo();                                                         // recupera lo atrasado al abrir
    powerMonitor.on('resume', ciclo);                                // R21
    powerMonitor.on('unlock-screen', ciclo);

    alAtajo = abrirCaptura;
    const libre = cambiarAtajo(nucleo.atajo?.() ?? 'Control+Alt+A');
    if (!libre) console.warn('ATAJO_OCUPADO');                       // la interfaz lo informa (T44)
    app.on('before-quit', () => { saliendo = true; });
    app.on('will-quit', () => { if (reloj) clearTimeout(reloj); globalShortcut.unregisterAll(); nucleo.cerrar(); });
  });
}

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.11) ---

/** Revisa ahora y recalcula la espera. Se llama despues de guardar algo: una revision nueva puede vencer antes. */
export const despertar = (): void => ciclo();

/** Texto del icono junto al reloj. Avisa ahi cuando Windows no pudo mostrar un aviso (10.1). */
export const rotularIcono = (texto: string): void => { icono?.setToolTip(texto); };

/**
 * Cambia el atajo de captura. Primero toma el nuevo y solo entonces suelta el anterior:
 * si otro programa ya lo usa, devuelve false y el anterior sigue funcionando (T44).
 */
export function cambiarAtajo(nuevo: string): boolean {
  if (nuevo === atajoEnUso) return true;
  let libre = false;
  if (!atajosOcupadosDePrueba().includes(nuevo)) {
    try { libre = globalShortcut.register(nuevo, () => alAtajo()); } catch { libre = false; }
  }
  if (!libre) return false;
  if (atajoEnUso) globalShortcut.unregister(atajoEnUso);
  atajoEnUso = nuevo;
  return true;
}
export const atajoActual = (): string | null => atajoEnUso;
/** Solo al abrir desde el codigo: finge que otro programa usa esos atajos, para probar T44 sin otro programa. */
const atajosOcupadosDePrueba = (): string[] =>
  app.isPackaged ? [] : (process.env.AXIOM_ATAJOS_OCUPADOS ?? '').split(',').filter(Boolean);

export const ventanaPrincipal = (): BrowserWindow | null => ventana;

// El nombre del registro de arranque es el appId: el desinstalador lo borra con ese nombre (recursos/instalador.nsh).
export const inicioConWindowsActivo = (): boolean =>
  app.getLoginItemSettings({ args: ['--oculto'] }).openAtLogin;

export const iniciarConWindows = (si: boolean): void =>
  app.setLoginItemSettings({ name: APP_ID, openAtLogin: si, args: ['--oculto'] });
