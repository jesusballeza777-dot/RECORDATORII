import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { diaValido } from '../../dominio/fechas';
import { estaCerrada } from '../../dominio/estados';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo } from './comun';
import { proveedorDelEspacio } from './proveedores';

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
  // F02: proveedor, etapa y taller de la ficha. Sin proveedor no hay etapa.
  if (c.proveedorId !== undefined) cambios.proveedor_id = c.proveedorId;
  if (c.etapaClave !== undefined) cambios.etapa_clave = c.etapaClave;
  if (c.tallerId !== undefined) cambios.taller_id = c.tallerId;
  const proveedorFinal = cambios.proveedor_id !== undefined ? cambios.proveedor_id : (f.proveedor_id ?? null);
  if (proveedorFinal === null) {
    if (c.etapaClave !== undefined && c.etapaClave !== null) throw new ErrorOperacion('FALTA_PROVEEDOR');
    if ((f.etapa_clave ?? null) !== null) cambios.etapa_clave = null;
  }
  for (const k of Object.keys(cambios) as (keyof FilaFicha)[]) if (cambios[k] === (f[k] ?? null)) delete cambios[k];
  if (Object.keys(cambios).length === 0) return { fichaId: f.id, version: f.version };
  if (f.estado !== 'bandeja' && !estaCerrada(f.estado)) {
    const faltan: string[] = [];
    if (cambios.siguiente_accion === null) faltan.push('FALTA_SIGUIENTE_ACCION');
    if (cambios.plan_fecha === null) {
      // Lo que la sigue trayendo a la vista sin fecha: un recordatorio propio, o el seguimiento o el bloqueo mientras este En espera, Por validar o Bloqueada.
      const propias = f.estado === 'en_espera' || f.estado === 'por_validar' ? "motivo <> 'bloqueo'" : f.estado === 'bloqueada' ? '1 = 1' : "motivo NOT IN ('bloqueo', 'seguimiento')";
      const { n } = tx.db.prepare(`SELECT COUNT(*) AS n FROM revision WHERE ficha_id = ? AND estado = 'activa' AND ${propias}`).get(f.id) as { n: number };
      if (n === 0) faltan.push('FALTA_FECHA');
    }
    if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  }
  // Lo que se liga debe existir en este espacio y estar activo; en el historial queda con su nombre.
  const nombres = { antes: {} as Record<string, unknown>, despues: {} as Record<string, unknown> };
  if (cambios.proveedor_id !== undefined) {
    if (f.proveedor_id) nombres.antes.proveedor = proveedorDelEspacio(tx, f.proveedor_id).nombre;
    if (cambios.proveedor_id !== null) {
      const p = proveedorDelEspacio(tx, cambios.proveedor_id);
      if (p.activo !== 1) throw new ErrorOperacion('PROVEEDOR_INACTIVO');
      nombres.despues.proveedor = p.nombre;
    }
  }
  if (cambios.taller_id !== undefined) {
    const taller = (id: string) => tx.db.prepare('SELECT nombre, activo FROM taller WHERE id = ? AND espacio_id = ?').get(id, tx.o.espacioId) as { nombre: string; activo: number } | undefined;
    if (f.taller_id) nombres.antes.taller = taller(f.taller_id)?.nombre;
    if (cambios.taller_id !== null) {
      const t = taller(cambios.taller_id);
      if (!t) throw new ErrorOperacion('TALLER_NO_ENCONTRADO');
      if (t.activo !== 1) throw new ErrorOperacion('TALLER_INACTIVO');
      nombres.despues.taller = t.nombre;
    }
  }
  const nueva = cambiarFicha(tx, f, 'editada', cambios, undefined, nombres);
  return { fichaId: nueva.id, version: nueva.version };
}
