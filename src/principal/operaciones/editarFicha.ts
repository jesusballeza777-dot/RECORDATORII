import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { diaValido } from '../../dominio/fechas';
import { estaCerrada } from '../../dominio/estados';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo } from './comun';

/**
 * editarFicha (14.2): exige la version vigente (R11) y solo toca los campos permitidos.
 * - Fuera de la Bandeja, una ficha abierta no puede quedarse sin "qué sigue" ni sin fecha (6.3): desapareceria de Hoy.
 * - Guardar sin cambiar nada no sube la version ni deja un movimiento vacio en el historial.
 */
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
  for (const k of Object.keys(cambios) as (keyof FilaFicha)[]) if (cambios[k] === f[k]) delete cambios[k];
  if (Object.keys(cambios).length === 0) return { fichaId: f.id, version: f.version };
  if (f.estado !== 'bandeja' && !estaCerrada(f.estado)) {
    const faltan: string[] = [];
    if (cambios.siguiente_accion === null) faltan.push('FALTA_SIGUIENTE_ACCION');
    if (cambios.plan_fecha === null) {
      const { n } = tx.db.prepare("SELECT COUNT(*) AS n FROM revision WHERE ficha_id = ? AND estado = 'activa'").get(f.id) as { n: number };
      if (n === 0) faltan.push('FALTA_FECHA');
    }
    if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  }
  const nueva = cambiarFicha(tx, f, 'editada', cambios);
  return { fichaId: nueva.id, version: nueva.version };
}
