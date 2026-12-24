import { app, Notification } from 'electron';
import { arch, release } from 'node:os';
import type { Diagnostico, EstadoBase } from '../../compartido/tipos';
import { versionDeSqlite } from '../datos/comprobacion';
import { APP_ID, atajoActual } from './principal';
import type { Registro } from './registro';

export const ATAJO_CAPTURA = 'Control+Alt+A';
export const ZONA_DEL_ESPACIO = 'America/Monterrey';

/** Consulta "diagnostico": versiones, soporte de avisos y lo que respondio Windows. Sin datos del negocio. */
export function leerDiagnostico(
  registro: Registro, base: EstadoBase, atajoPedido: string = ATAJO_CAPTURA,
  extra: Pick<Diagnostico, 'restauracion' | 'soloLectura' | 'arranque'> = { restauracion: null, soloLectura: false, arranque: { baseMs: 0, hoyMs: null } },
): Diagnostico {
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
    base,
    avisosSoportados: Notification.isSupported(),
    atajoListo: atajoActual() !== null,
    atajo: atajoActual() ?? atajoPedido,
    zona: ZONA_DEL_ESPACIO,
    registro: registro.leer(),
    ...extra,
  };
}
