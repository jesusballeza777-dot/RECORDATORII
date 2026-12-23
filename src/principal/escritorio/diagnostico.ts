import { app, globalShortcut, Notification } from 'electron';
import { arch, release } from 'node:os';
import type { Diagnostico } from '../../compartido/tipos';
import { versionDeSqlite } from '../datos/comprobacion';
import type { Registro } from './registro';

export const APP_ID = 'mx.axiom.escritorio';
export const ATAJO_CAPTURA = 'Control+Alt+A';
export const ZONA_DEL_ESPACIO = 'America/Monterrey';

/** Consulta "diagnostico": versiones, soporte de avisos y lo que respondio Windows. Sin datos del negocio. */
export function leerDiagnostico(registro: Registro): Diagnostico {
  let sqlite: string | null = null;
  let errorSqlite: string | null = null;
  try {
    sqlite = versionDeSqlite();
  } catch (e) {
    errorSqlite = e instanceof Error ? e.name : 'Error';
  }
  return {
    version: app.getVersion(),
    instalado: app.isPackaged,
    appId: APP_ID,
    plataforma: process.platform,
    sistema: process.getSystemVersion?.() ?? release(),
    arquitectura: arch(),
    electron: process.versions.electron ?? '',
    node: process.versions.node,
    sqlite,
    errorSqlite,
    avisosSoportados: Notification.isSupported(),
    // La especificacion (21.12) usa Notification.remove en Windows, pero los tipos de
    // Electron 45.8.2 la marcan solo para Mac. Aqui se comprueba en la PC real.
    quitarAvisoDisponible: typeof Notification.remove === 'function',
    atajoListo: globalShortcut.isRegistered(ATAJO_CAPTURA),
    zona: ZONA_DEL_ESPACIO,
    registro: registro.leer(),
  };
}
