import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFijarMeta, ResultadoMedicion } from '../../compartido/tipos';
import { faltaEnMedicion, faltaEnMeta } from '../../dominio/credito';
import { hoyLocal } from '../../dominio/fechas';
import { hayCredito, metaDelAnio, versionesDelMes } from '../datos/credito';
import { ErrorOperacion, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';

/**
 * registrarMedicion (14.2): las compras de un mes, total y a credito, en centavos, con su fuente.
 * - El credito no puede ser mayor que el total. Un mes que no ha empezado no se mide.
 * - Corregir un mes no borra ni cambia lo anterior: agrega otra version y esa es la vigente.
 * - Guardar lo mismo que ya esta vigente no escribe nada.
 */
export function registrarMedicion(tx: Tx, e: Entrada<'registrarMedicion'>, ctx: Ctx): ResultadoMedicion {
  if (!hayCredito(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const fuente = e.fuente.trim();
  const faltas = faltaEnMedicion({ ...e, fuente }, hoyLocal(tx.o.ahora, ctx.zona).slice(0, 7));
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const vigente = versionesDelMes(tx.db, tx.o.espacioId, e.mes)[0];
  if (vigente && vigente.totalCentavos === e.totalCentavos && vigente.creditoCentavos === e.creditoCentavos && vigente.fuente === fuente) {
    return { mes: e.mes, version: vigente.version, nueva: false };
  }
  const version = (vigente?.version ?? 0) + 1;
  tx.db.prepare('INSERT INTO medicion_credito (espacio_id, mes, version, total_centavos, credito_centavos, fuente, registrada_en) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(tx.o.espacioId, e.mes, version, e.totalCentavos, e.creditoCentavos, fuente, tx.o.ahora);
  tx.evento({
    tipo: 'medicion_credito',
    antes: vigente ? { mes: e.mes, version: vigente.version, total_centavos: vigente.totalCentavos, credito_centavos: vigente.creditoCentavos, fuente: vigente.fuente } : { mes: e.mes },
    despues: { mes: e.mes, version, total_centavos: e.totalCentavos, credito_centavos: e.creditoCentavos, fuente },
  });
  return { mes: e.mes, version, nueva: true };
}

/**
 * fijarMeta (14.2): la meta de un año: que porcentaje de las compras debe ser a credito (0.01 % a 100 %)
 * y cuanto se estima comprar en el año (opcional: sin estimado solo se muestra el avance).
 */
export function fijarMeta(tx: Tx, e: Entrada<'fijarMeta'>): ResultadoFijarMeta {
  if (!hayCredito(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const estimado = e.estimadoCentavos ?? null;
  const faltas = faltaEnMeta({ anio: e.anio, objetivoPb: e.objetivoPb, estimadoCentavos: estimado });
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const antes = metaDelAnio(tx.db, tx.o.espacioId, e.anio);
  if (antes.fijada && antes.objetivoPb === e.objetivoPb && antes.estimadoCentavos === estimado) return { anio: e.anio, objetivoPb: e.objetivoPb, estimadoCentavos: estimado, cambio: false };
  tx.db.prepare(`INSERT INTO meta_credito (espacio_id, anio, objetivo_pb, estimado_centavos) VALUES (?, ?, ?, ?)
    ON CONFLICT (espacio_id, anio) DO UPDATE SET objetivo_pb = excluded.objetivo_pb, estimado_centavos = excluded.estimado_centavos`)
    .run(tx.o.espacioId, e.anio, e.objetivoPb, estimado);
  tx.evento({
    tipo: 'meta_credito',
    antes: antes.fijada ? { anio: e.anio, objetivo_pb: antes.objetivoPb, estimado_centavos: antes.estimadoCentavos } : { anio: e.anio },
    despues: { anio: e.anio, objetivo_pb: e.objetivoPb, estimado_centavos: estimado },
  });
  return { anio: e.anio, objetivoPb: e.objetivoPb, estimadoCentavos: estimado, cambio: true };
}
