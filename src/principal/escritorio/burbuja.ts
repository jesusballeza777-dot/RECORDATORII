import { app, BrowserWindow, screen } from 'electron';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODOS_DE_BURBUJA, type EstadoDeBurbuja, type ModoDeBurbuja } from '../../compartido/tipos';
import { textos } from '../../interfaz/textos';

/**
 * Burbuja flotante: una ventana pequeña, siempre encima, que dice lo que viene y cuanto falta.
 * - No roba el foco al aparecer ni sale en la barra de tareas.
 * - Se arrastra a donde estorbe menos; recuerda su lugar y su tamaño en un archivo aparte de la base.
 * - Al cambiar de tamaño crece hacia arriba y a la izquierda: su esquina inferior derecha no se mueve.
 * - Misma seguridad que las otras ventanas (12.6): sin Node, aislada, sin navegar ni abrir ventanas.
 * No es transparente a proposito: en algunas PC la transparencia de Windows falla y dejaria un cuadro negro.
 */
export const TAMANOS: Record<ModoDeBurbuja, { ancho: number; alto: number }> = {
  mini: { ancho: 236, alto: 52 },
  normal: { ancho: 348, alto: 190 },
  lista: { ancho: 348, alto: 420 },
};
const MARGEN = 18;

interface Guardado { modo: ModoDeBurbuja; derecha: number | null; abajo: number | null }   // esquina inferior derecha

export function crearBurbuja(ruta: string) {
  let ventana: BrowserWindow | null = null;
  let saliendo = false;
  let ajustando = false;                                              // evita guardar el movimiento que hace el propio programa
  let guardarLuego: NodeJS.Timeout | null = null;
  app.on('before-quit', () => { saliendo = true; });

  const leer = (): Guardado => {
    try {
      const g = JSON.parse(readFileSync(ruta, 'utf8')) as Partial<Guardado>;
      const modo = MODOS_DE_BURBUJA.includes(g.modo as ModoDeBurbuja) ? (g.modo as ModoDeBurbuja) : 'normal';
      const entero = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : null);
      return { modo, derecha: entero(g.derecha), abajo: entero(g.abajo) };
    } catch { return { modo: 'normal', derecha: null, abajo: null }; }
  };
  let estado = leer();
  const guardar = (): void => {
    try { writeFileSync(`${ruta}.tmp`, JSON.stringify(estado), 'utf8'); renameSync(`${ruta}.tmp`, ruta); }
    catch { /* si no se pudo anotar, la burbuja vuelve a su esquina la proxima vez */ }
  };

  /** Donde va la ventana: su esquina guardada si sigue dentro de alguna pantalla; si no, abajo a la derecha. */
  function lugar(modo: ModoDeBurbuja): { x: number; y: number; width: number; height: number } {
    const { ancho, alto } = TAMANOS[modo];
    let derecha = estado.derecha, abajo = estado.abajo;
    // Vale el lugar guardado si la ventana todavia toca alguna pantalla (pudo desconectarse un monitor).
    const toca = derecha !== null && abajo !== null && screen.getAllDisplays().some(({ bounds: b }) =>
      derecha! > b.x && derecha! - ancho < b.x + b.width && abajo! > b.y && abajo! - alto < b.y + b.height);
    if (!toca) {
      const a = screen.getPrimaryDisplay().workArea;
      derecha = a.x + a.width - MARGEN; abajo = a.y + a.height - MARGEN;
    }
    // Se acomoda dentro del area util de su pantalla (sin pisar la barra de tareas) en vez de saltar a otra esquina.
    const a = screen.getDisplayNearestPoint({ x: Math.round(derecha! - ancho / 2), y: Math.round(abajo! - alto / 2) }).workArea;
    const x = Math.max(a.x, Math.min(derecha! - ancho, a.x + a.width - ancho));
    const y = Math.max(a.y, Math.min(abajo! - alto, a.y + a.height - alto));
    return { x, y, width: ancho, height: alto };
  }

  function colocar(v: BrowserWindow): void {
    ajustando = true;
    v.setBounds(lugar(estado.modo));
    setTimeout(() => { ajustando = false; }, 150);
  }

  function crear(): BrowserWindow {
    const v = new BrowserWindow({
      ...lugar(estado.modo), show: false, title: textos.burbuja.ventana,
      frame: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      alwaysOnTop: true, skipTaskbar: true, hasShadow: true, backgroundColor: '#0f2a5c',
      webPreferences: {
        preload: join(__dirname, '../puente/index.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
        devTools: !app.isPackaged,
      },
    });
    v.setMenuBarVisibility(false);
    v.setAlwaysOnTop(true, 'floating');
    // Alt + F4 no la esconde: se apaga con su × (que lo anota en Configuracion) y se cierra al salir de AXIOM.
    v.on('close', (e) => { if (!saliendo) e.preventDefault(); });
    v.on('move', () => {                                              // "move" existe en Windows, macOS y Linux
      if (ajustando) return;
      const b = v.getBounds();
      estado = { ...estado, derecha: b.x + b.width, abajo: b.y + b.height };
      if (guardarLuego) clearTimeout(guardarLuego);
      guardarLuego = setTimeout(guardar, 400);
    });
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    v.webContents.on('will-navigate', (e) => e.preventDefault());
    void v.loadFile(join(__dirname, '../interfaz/index.html'), { hash: 'burbuja' });
    return v;
  }

  return {
    /** Enciende o apaga la burbuja segun la configuracion. Aparece sin quitarle el foco a lo que se este usando. */
    mostrar(si: boolean): void {
      if (!si) { if (ventana && !ventana.isDestroyed()) ventana.hide(); return; }
      if (ventana === null || ventana.isDestroyed()) {
        ventana = crear();
        const v = ventana;
        v.once('ready-to-show', () => { if (!v.isDestroyed()) v.showInactive(); });
      } else if (!ventana.isVisible()) { colocar(ventana); ventana.showInactive(); }
    },
    estado: (): EstadoDeBurbuja => ({ modo: estado.modo }),
    cambiarModo(modo: ModoDeBurbuja): EstadoDeBurbuja {
      // La esquina que no se mueve es la de la ventana como esta ahora (pudo arrastrarse).
      if (ventana && !ventana.isDestroyed()) {
        const b = ventana.getBounds();
        estado = { modo, derecha: b.x + b.width, abajo: b.y + b.height };
        colocar(ventana);
      } else estado = { ...estado, modo };
      guardar();
      return { modo };
    },
    ventana: (): BrowserWindow | null => (ventana && !ventana.isDestroyed() ? ventana : null),
  };
}
export type Burbuja = ReturnType<typeof crearBurbuja>;
