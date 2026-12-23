import { textos } from '../../interfaz/textos';
import { app, BrowserWindow, screen } from 'electron';
import { join } from 'node:path';

/**
 * Ventana de captura rapida (H01.5): pequeña, siempre encima y lista para escribir.
 * Se crea la primera vez que se pide. Cerrarla solo la oculta: el borrador sigue ahi.
 */
export function crearCaptura(alMostrar: () => void) {
  let ventana: BrowserWindow | null = null;
  let saliendo = false;
  app.on('before-quit', () => { saliendo = true; });

  function crear(): BrowserWindow {
    const v = new BrowserWindow({
      width: 580, height: 470, show: false, title: textos.escritorio.ventanaCaptura,
      alwaysOnTop: true, resizable: false, minimizable: false, maximizable: false,
      fullscreenable: false, skipTaskbar: true,
      webPreferences: {
        preload: join(__dirname, '../puente/index.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
        devTools: !app.isPackaged,
      },
    });
    v.setMenuBarVisibility(false);
    v.on('close', (e) => { if (!saliendo) { e.preventDefault(); v.hide(); } });
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    v.webContents.on('will-navigate', (e) => e.preventDefault());
    void v.loadFile(join(__dirname, '../interfaz/index.html'), { hash: 'captura' });
    return v;
  }

  function colocar(v: BrowserWindow): void {
    // En la pantalla donde esta el cursor, arriba y al centro.
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const [ancho] = v.getSize();
    v.setPosition(Math.round(area.x + (area.width - (ancho ?? 560)) / 2), Math.round(area.y + area.height * 0.18));
  }

  return {
    abrir(): void {
      const nueva = ventana === null || ventana.isDestroyed();
      if (nueva) ventana = crear();
      const v = ventana!;
      const mostrar = (): void => {
        colocar(v);
        v.show(); v.focus(); v.webContents.focus();
        alMostrar();
      };
      if (nueva) v.once('ready-to-show', mostrar); else mostrar();
    },
    cerrar(): void { if (ventana && !ventana.isDestroyed()) ventana.hide(); },
    ventana: (): BrowserWindow | null => (ventana && !ventana.isDestroyed() ? ventana : null),
  };
}
