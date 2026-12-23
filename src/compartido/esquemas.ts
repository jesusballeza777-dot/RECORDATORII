import { z } from 'zod';
import { CONSULTAS, OPERACIONES, ORIGENES } from './tipos';

// Todo lo que cruza el puente se valida aqui (apartado 12.4).

export const esquemaConsulta = z.enum(CONSULTAS);
export const esquemaOperacion = z.enum(OPERACIONES);

/** Lo crea la interfaz con crypto.randomUUID() al abrir el formulario. */
export const esquemaOperacionId = z.uuid();

export const entradaVacia = z.union([z.undefined(), z.null(), z.strictObject({})]);

/** 0 = ahora. 10 = da tiempo de cerrar la ventana con la X antes de que llegue el aviso. */
export const entradaProbarAviso = z.strictObject({
  esperaSegundos: z.union([z.literal(0), z.literal(10)]),
});
export type EntradaProbarAviso = z.infer<typeof entradaProbarAviso>;

// --- Piezas comunes ---

export const id = z.uuid();
export const version = z.number().int().min(1);
/** Dia como AAAA-MM-DD. Que el dia exista lo comprueba el dominio (FECHA_INVALIDA). */
export const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Hora de reloj local, HH:mm. */
export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const textoCorto = z.string().trim().min(1).max(500);
const textoLargo = z.string().trim().min(1).max(10_000);

// --- Operaciones F01 (apartado 14.2) ---

export const entradaCapturar = z.strictObject({
  texto: textoLargo,                                  // hasta 10,000 caracteres, no vacio
  origen: z.enum(ORIGENES),
});

export const camposEditables = z.strictObject({
  titulo: textoCorto.nullable(),
  resultadoEsperado: textoLargo.nullable(),
  criterio: textoLargo.nullable(),
  requiereValidacion: z.boolean(),
  requiereEvidencia: z.boolean(),
  siguienteAccion: textoCorto.nullable(),
  duracionMin: z.number().int().min(1).max(24 * 60).nullable(),
  planFecha: dia.nullable(),
}).partial().refine((c) => Object.keys(c).length > 0);

export const entradaEditarFicha = z.strictObject({ fichaId: id, version, campos: camposEditables });

// --- Ordenes de escritorio (no escriben en la base) ---

export const entradaGuardarBorrador = z.strictObject({
  texto: z.string().max(10_000), origen: z.enum(ORIGENES), operacionId: id,
});
export const entradaAbrirFicha = z.strictObject({ fichaId: id });

// --- Consultas ---

/** exacto: mismo texto sin importar mayusculas ni espacios de mas (R13). Si no, busca por palabras. */
export const entradaBuscar = z.strictObject({ texto: z.string().max(10_000), exacto: z.boolean() });

export const entradaFicha = z.strictObject({ fichaId: id });

export const esquemasDeConsulta = {
  diagnostico: entradaVacia,
  ficha: entradaFicha,
  buscar: entradaBuscar,
  borrador: entradaVacia,
} as const;

export const esquemasDeOperacion = {
  probarAviso: entradaProbarAviso,
  abrirCaptura: entradaVacia,
  cerrarCaptura: entradaVacia,
  guardarBorrador: entradaGuardarBorrador,
  abrirFicha: entradaAbrirFicha,
  capturar: entradaCapturar,
  editarFicha: entradaEditarFicha,
} as const;

export type Entrada<K extends keyof typeof esquemasDeOperacion> = z.infer<(typeof esquemasDeOperacion)[K]>;
export type EntradaConsulta<K extends keyof typeof esquemasDeConsulta> = z.infer<(typeof esquemasDeConsulta)[K]>;
