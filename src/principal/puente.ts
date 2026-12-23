import type { IpcMain } from 'electron';
import {
  esquemaConsulta, esquemaOperacion, esquemaOperacionId, esquemasDeConsulta, esquemasDeOperacion,
} from '../compartido/esquemas';
import type { Consulta, Operacion, Respuesta } from '../compartido/tipos';
import { ErrorOperacion } from './datos/ejecutar';

// Registro de canales y validacion (apartado 12.4).
// La interfaz solo puede llamar nombres de la lista y con entradas que pasen su esquema.

export const CANAL_CONSULTAR = 'axiom:consultar';
export const CANAL_ORDENAR = 'axiom:ordenar';
export const CANAL_CAMBIO = 'axiom:cambio';

/** Error esperado: viaja a la interfaz con su codigo. Cualquier otro se vuelve ERROR_INTERNO. */
export class ErrorEsperado extends Error {
  constructor(public codigo: string, public detalle?: unknown) { super(codigo); }
}

export interface Manejadores {
  /** Recibe un nombre de la lista y su entrada ya validada con el esquema de ese nombre. */
  consultar(nombre: Consulta, entrada: unknown): unknown;
  ordenar(nombre: Operacion, operacionId: string, entrada: unknown): unknown;
  /** Recibe solo el nombre del canal y el tipo de error: nunca textos ni datos del negocio. */
  registrarFalla?: (canal: string, nombre: string, error: unknown) => void;
}

const rechazo = (codigo: string): Respuesta<never> => ({ ok: false, codigo });

/** Lo que responde el puente. Las ordenes que esperan a Windows (elegir carpeta) responden con una promesa. */
export type Contestacion = Respuesta<unknown> | Promise<Respuesta<unknown>>;

function responder(m: Manejadores, canal: string, nombre: string, fn: () => unknown): Contestacion {
  const falla = (e: unknown): Respuesta<never> => {
    if (e instanceof ErrorEsperado || e instanceof ErrorOperacion) {
      return { ok: false, codigo: e.codigo, detalle: e.detalle };
    }
    m.registrarFalla?.(canal, nombre, e);
    return rechazo('ERROR_INTERNO');
  };
  try {
    const datos = fn();
    if (datos instanceof Promise) return datos.then((d: unknown) => ({ ok: true as const, datos: d }), falla);
    return { ok: true, datos };
  } catch (e) {
    return falla(e);
  }
}

export function consultar(m: Manejadores, nombre: unknown, entrada: unknown): Contestacion {
  const n = esquemaConsulta.safeParse(nombre);
  if (!n.success) return rechazo('NO_PERMITIDO');
  const e = esquemasDeConsulta[n.data].safeParse(entrada);
  if (!e.success) return rechazo('ENTRADA_INVALIDA');
  return responder(m, CANAL_CONSULTAR, n.data, () => m.consultar(n.data, e.data));
}

export function ordenar(
  m: Manejadores, nombre: unknown, operacionId: unknown, entrada: unknown): Contestacion {
  const n = esquemaOperacion.safeParse(nombre);
  if (!n.success) return rechazo('NO_PERMITIDO');
  const id = esquemaOperacionId.safeParse(operacionId);
  if (!id.success) return rechazo('ENTRADA_INVALIDA');
  const e = esquemasDeOperacion[n.data].safeParse(entrada);
  if (!e.success) return rechazo('ENTRADA_INVALIDA');
  return responder(m, CANAL_ORDENAR, n.data, () => m.ordenar(n.data, id.data, e.data));
}

/** Quien llama: solo se atiende al marco principal de una pagina propia (archivo local). */
export interface Origen { url: string; esMarcoPrincipal: boolean }

export function origenValido(o: Origen): boolean {
  return o.esMarcoPrincipal && o.url.startsWith('file://');
}

/** Conecta los dos canales. Una pagina ajena o un marco incrustado no pueden usar el puente. */
export function registrarPuente(ipc: Pick<IpcMain, 'handle'>, m: Manejadores): void {
  const origen = (evento: Parameters<Parameters<IpcMain['handle']>[1]>[0]): Origen => ({
    url: evento.senderFrame?.url ?? '',
    esMarcoPrincipal: evento.senderFrame !== null && evento.senderFrame === evento.sender.mainFrame,
  });
  ipc.handle(CANAL_CONSULTAR, (evento, nombre: unknown, entrada: unknown) =>
    origenValido(origen(evento)) ? consultar(m, nombre, entrada) : rechazo('NO_PERMITIDO'));
  ipc.handle(CANAL_ORDENAR, (evento, nombre: unknown, operacionId: unknown, entrada: unknown) =>
    origenValido(origen(evento)) ? ordenar(m, nombre, operacionId, entrada) : rechazo('NO_PERMITIDO'));
}
