import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { diaValido } from '../../dominio/fechas';
import { cambiarFicha, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo } from './comun';

/** editarFicha (14.2): exige la version vigente (R11) y solo toca los campos permitidos. */
export function editarFicha(tx: Tx, e: Entrada<'editarFicha'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  const c = e.campos;
  const cambios: Partial<FilaFicha> = {};
  if (c.titulo !== undefined) cambios.titulo = c.titulo;
  if (c.resultadoEsperado !== undefined) cambios.resultado_esperado = c.resultadoEsperado;
  if (c.criterio !== undefined) cambios.criterio = c.criterio;
  if (c.requiereValidacion !== undefined) cambios.requiere_validacion = c.requiereValidacion ? 1 : 0;
  if (c.requiereEvidencia !== undefined) cambios.requiere_evidencia = c.requiereEvidencia ? 1 : 0;
  if (c.siguienteAccion !== undefined) cambios.siguiente_accion = c.siguienteAccion;
  if (c.duracionMin !== undefined) cambios.duracion_min = c.duracionMin;
  if (c.planFecha !== undefined) cambios.plan_fecha = c.planFecha === null ? null : conCodigo(() => diaValido(c.planFecha!));
  const nueva = cambiarFicha(tx, f, 'editada', cambios);
  return { fichaId: nueva.id, version: nueva.version };
}
