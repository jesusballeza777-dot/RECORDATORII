import { app, dialog, nativeTheme, type BrowserWindow } from 'electron';
import { accessSync, constants, statSync } from 'node:fs';
import type { AcercaDe, ResultadoElegirCarpeta, ResultadoElegirRespaldo } from '../../compartido/tipos';
import type { ConfigPrograma, Configuracion } from '../../dominio/configuracion';
import { ErrorEsperado } from '../puente';
import { atajoActual, cambiarAtajo, iniciarConWindows, inicioConWindowsActivo } from './principal';

/**
 * Lo que la configuracion cambia fuera de la base (11.11): atajo, tema e inicio con Windows.
 * El inicio con Windows solo se toca en el programa instalado: abierto desde el codigo
 * registraria a Electron, no a AXIOM.
 */
export interface Ajustes {
  /** Antes de guardar: prueba lo que puede fallar. Lanza ATAJO_OCUPADO o CARPETA_NO_DISPONIBLE sin cambiar nada. */
  comprobar(clave: string, valor: unknown): void;
  /** Si al final no se guardo, el atajo vuelve a ser el que estaba. */
  restablecerAtajo(atajo: string): void;
  /** Despues de guardar y al arrancar. */
  aplicar(c: Configuracion): void;
  inicioConWindows(): boolean | null;
  elegirCarpeta(ventana: BrowserWindow | null): Promise<ResultadoElegirCarpeta>;
  /** Dialogo de Windows para elegir un respaldo (.axbk). Empieza en la carpeta de respaldos. */
  elegirRespaldo(ventana: BrowserWindow | null, carpeta: string | null): Promise<ResultadoElegirRespaldo>;
}

export interface Simulacion {
  inicioConWindows: boolean | null;
  carpetaElegida: string | null;
  archivoElegido: string | null;
}

export function crearAjustes(simulacion: Simulacion | null): Ajustes {
  const TEMAS = { claro: 'light', oscuro: 'dark', sistema: 'system' } as const;
  return {
    comprobar(clave, valor) {
      if (clave === 'programa') {
        const p = valor as ConfigPrograma;
        if (!cambiarAtajo(p.atajo)) throw new ErrorEsperado('ATAJO_OCUPADO', { atajo: p.atajo, enUso: atajoActual() });
      }
      if (clave === 'respaldo') {
        const carpeta = (valor as { carpeta: string | null }).carpeta;
        if (carpeta !== null && !carpetaUtil(carpeta)) throw new ErrorEsperado('CARPETA_NO_DISPONIBLE');
      }
    },
    restablecerAtajo(atajo) { cambiarAtajo(atajo); },
    aplicar(c) {
      nativeTheme.themeSource = TEMAS[c.programa.tema];
      if (simulacion) simulacion.inicioConWindows = c.programa.iniciarConWindows;
      else if (app.isPackaged) iniciarConWindows(c.programa.iniciarConWindows);
    },
    inicioConWindows() {
      if (simulacion) return simulacion.inicioConWindows;
      return app.isPackaged ? inicioConWindowsActivo() : null;
    },
    async elegirCarpeta(ventana) {
      if (simulacion) return { carpeta: simulacion.carpetaElegida };
      const opciones = { properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[] };
      const r = ventana ? await dialog.showOpenDialog(ventana, opciones) : await dialog.showOpenDialog(opciones);
      return { carpeta: r.canceled ? null : r.filePaths[0] ?? null };
    },
    async elegirRespaldo(ventana, carpeta) {
      if (simulacion) return { archivo: simulacion.archivoElegido };
      const opciones = {
        properties: ['openFile'] as 'openFile'[], filters: [{ name: 'AXIOM', extensions: ['axbk'] }],
        ...(carpeta ? { defaultPath: carpeta } : {}),
      };
      const r = ventana ? await dialog.showOpenDialog(ventana, opciones) : await dialog.showOpenDialog(opciones);
      return { archivo: r.canceled ? null : r.filePaths[0] ?? null };
    },
  };
}

/** La carpeta existe y se puede escribir en ella. */
export function carpetaUtil(carpeta: string): boolean {
  try {
    if (!statSync(carpeta).isDirectory()) return false;
    accessSync(carpeta, constants.W_OK);
    return true;
  } catch { return false; }
}

export function leerAcercaDe(d: {
  ahora: string; hoy: string; zona: string; rutaDeLaBase: string; atajoPedido: string;
  inicioConWindows: boolean | null; ultimoAvisoEnviado: string | null; ultimoRespaldo: string | null;
}): AcercaDe {
  return { ...d, version: app.getVersion(), atajoEnUso: atajoActual() };
}
