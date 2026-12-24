import { llenar as llenarBase, type Llenado, type Volumen } from '../../src/principal/rendimiento/llenado';
import type { BaseDePrueba } from '../operaciones/ayuda';

export type { Llenado, Volumen };

/** Llena una base de prueba con el mismo generador que usa el programa en Diagnóstico › Rapidez. */
export function llenar(b: BaseDePrueba, v: Volumen, semilla?: number): Llenado {
  return llenarBase({ datos: b.datos, avanzar: (minutos) => { b.reloj.avanzar({ minutes: minutos }); } }, v, semilla);
}
