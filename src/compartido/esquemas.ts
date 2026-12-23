import { z } from 'zod';
import { CONSULTAS, OPERACIONES } from './tipos';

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

export const esquemasDeConsulta = {
  diagnostico: entradaVacia,
} as const;

export const esquemasDeOperacion = {
  probarAviso: entradaProbarAviso,
} as const;
