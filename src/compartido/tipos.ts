// Contrato del puente (apartado 12.4). Lo comparten el proceso principal y la interfaz.
// Solo se listan los nombres que ya existen; cada historia agrega los suyos.

export const CONSULTAS = ['diagnostico'] as const;
export type Consulta = (typeof CONSULTAS)[number];

/**
 * Nombres que acepta ordenar(). 'probarAviso' es una orden de escritorio: no escribe datos,
 * por eso no cuenta entre las 41 operaciones del apartado 14 (ver ESTADO.md, decision L02).
 */
export const OPERACIONES = ['probarAviso'] as const;
export type Operacion = (typeof OPERACIONES)[number];

export type Respuesta<T> =
  | { ok: true; datos: T }
  | { ok: false; codigo: string; detalle?: unknown };

export interface Cambio { fichas: string[]; vistas: string[] }

export interface Axiom {
  consultar<T>(nombre: Consulta, entrada: unknown): Promise<Respuesta<T>>;
  ordenar<T>(nombre: Operacion, operacionId: string, entrada: unknown): Promise<Respuesta<T>>;
  alCambiar(fn: (cambio: Cambio) => void): () => void;
}

/** Lo que ocurrio con un aviso de prueba. Guarda codigos y tiempos, nunca datos del negocio. */
export type TipoRegistro =
  | 'solicitado'       // se pulso Probar aviso
  | 'enviado'          // Windows acepto el aviso (evento show)
  | 'fallido'          // Windows lo rechazo o no hay soporte
  | 'abrir'            // clic en el cuerpo o en el boton Abrir
  | 'posponer'         // clic en Posponer 15 min (en H01.3 solo se registra)
  | 'activacion';      // texto crudo que entrego Windows (arguments)

export interface EntradaRegistro { en: string; tipo: TipoRegistro; detalle: string | null }

export interface Diagnostico {
  version: string;
  instalado: boolean;
  appId: string;
  plataforma: string;
  sistema: string;
  arquitectura: string;
  electron: string;
  node: string;
  sqlite: string | null;
  errorSqlite: string | null;
  avisosSoportados: boolean;
  quitarAvisoDisponible: boolean;
  atajoListo: boolean;
  zona: string;
  registro: EntradaRegistro[];
}

export interface ResultadoProbarAviso { esperaSegundos: number }
