import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoEtapa } from '../../compartido/tipos';
import { CONDICIONES_DE, estaResuelta, etapaQueSigue } from '../../dominio/etapas';
import { ETAPAS, faltantesEtapa, type Etapa, type Situacion } from '../../dominio/expediente';
import { ErrorOperacion, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { versionarCondicion } from './expediente';
import { proveedorDelEspacio } from './proveedores';

interface FilaEtapa { id: string; clave: Etapa; situacion: Situacion; motivo: string | null; resuelta_en: string | null }

/**
 * resolverEtapa (14.2, R15): cambia la situacion de una etapa del proveedor.
 * - Lograda exige evidencia; detenida y no aplica exigen motivo; el acercamiento no puede «no aplicar».
 * - El contrato solo se logra con las otras cinco resueltas (T28).
 * - Al lograrse puede guardar, en la misma operacion, la condicion comercial de esa etapa como version nueva (Mapa 6).
 * La evidencia queda en el historial, que no se edita. Devuelve de que etapa conviene proponer pendientes; nada se crea solo.
 */
export function resolverEtapa(tx: Tx, e: Entrada<'resolverEtapa'>, ctx: Ctx): ResultadoEtapa {
  const p = proveedorDelEspacio(tx, e.proveedorId);
  if (p.activo !== 1) throw new ErrorOperacion('PROVEEDOR_INACTIVO');
  const filas = tx.db.prepare('SELECT id, clave, situacion, motivo, resuelta_en FROM etapa WHERE proveedor_id = ?').all(p.id) as FilaEtapa[];
  const situaciones = Object.fromEntries(ETAPAS.map((c) => [c, filas.find((f) => f.clave === c)?.situacion ?? 'sin_iniciar'])) as Record<Etapa, Situacion>;
  const actual = filas.find((f) => f.clave === e.etapa);
  if (!actual) throw new ErrorOperacion('ETAPA_NO_ENCONTRADA');
  if (actual.situacion === e.situacion) throw new ErrorOperacion('ETAPA_SIN_CAMBIO');

  const evidencia = e.situacion === 'lograda' ? (e.evidencia ?? '') : '';
  const motivo = e.situacion === 'detenida' || e.situacion === 'no_aplica' ? (e.motivo ?? '') : '';
  const faltan = faltantesEtapa(e.etapa, e.situacion, situaciones, { evidencia: evidencia !== '', motivo });
  if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  const condiciones = e.condiciones ?? [];
  if (condiciones.length > 0 && e.situacion !== 'lograda') throw new ErrorOperacion('CONDICION_SIN_LOGRAR');
  if (condiciones.some((c) => !CONDICIONES_DE[e.etapa].includes(c.tipo)) || new Set(condiciones.map((c) => c.tipo)).size !== condiciones.length) {
    throw new ErrorOperacion('CONDICION_DE_OTRA_ETAPA');
  }

  const resueltaEn = estaResuelta(e.situacion) ? tx.o.ahora : null;
  tx.db.prepare('UPDATE etapa SET situacion = ?, motivo = ?, resuelta_en = ? WHERE id = ?').run(e.situacion, motivo === '' ? null : motivo, resueltaEn, actual.id);
  tx.evento({
    tipo: 'etapa',
    antes: { situacion: actual.situacion, ...(actual.motivo ? { motivo: actual.motivo } : {}) },
    despues: {
      proveedor_id: p.id, proveedor: p.nombre, etapa: e.etapa, situacion: e.situacion,
      ...(evidencia !== '' ? { evidencia } : {}), ...(motivo !== '' ? { motivo } : {}),
    },
  });
  // La condicion de la etapa: si no trae su propio detalle, lleva la evidencia como referencia.
  for (const c of condiciones) versionarCondicion(tx, p, { ...c, detalle: c.detalle === undefined || c.detalle === '' ? evidencia.slice(0, 1000) : c.detalle }, ctx);
  return { etapaId: actual.id, situacion: e.situacion, siguiente: etapaQueSigue(e.etapa, e.situacion, situaciones), condiciones: condiciones.length };
}
