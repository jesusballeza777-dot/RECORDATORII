import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoInforme } from '../../compartido/tipos';
import { mismoInforme, type ContenidoDeInforme } from '../../dominio/informe';
import { nuevoId, type Tx } from '../datos/ejecutar';
import { leerParaInforme, versionesDe } from '../datos/informes';
import type { Ctx } from './comun';

// F06 · H06.3 Informe mensual y anual con corte: «Editar datos despues no cambia un informe ya emitido» (16.9).
// Esta orden solo AGREGA una version del informe y su renglon en el historial. No toca fichas, mediciones ni objetivos.
// «Cada informe guarda su corte y no se reescribe» (15.3): la base no deja cambiar ni borrar una version.

/**
 * emitirInforme: lee los datos ahora (ese instante es el corte) y guarda una version nueva del informe del mes o del año.
 * Volver a emitir no borra lo anterior: agrega otra version. Si nada cambio desde la version mas nueva, no guarda otra identica.
 */
export function emitirInforme(tx: Tx, e: Entrada<'emitirInforme'>, ctx: Ctx): ResultadoInforme {
  const contenido = leerParaInforme({ db: tx.db, espacioId: tx.o.espacioId, zona: ctx.zona }, e.tipo, e.periodo, tx.o.ahora, e.nota);
  const previa = versionesDe(tx.db, tx.o.espacioId, e.tipo, e.periodo)[0];
  if (previa !== undefined && mismoInforme(JSON.parse(previa.contenido) as ContenidoDeInforme, contenido)) return { informeId: previa.id, tipo: e.tipo, periodo: e.periodo, version: previa.version, cambio: false };
  const id = nuevoId(), version = (previa?.version ?? 0) + 1;
  tx.db.prepare("INSERT INTO informe (id, espacio_id, tipo, periodo, version, corte, origen, contenido, creado_en) VALUES (?,?,?,?,?,?,'generado',?,?)")
    .run(id, tx.o.espacioId, e.tipo, e.periodo, version, tx.o.ahora, JSON.stringify(contenido), tx.o.ahora);
  tx.evento({
    tipo: 'informe', despues: {
      accion: 'emitido', informe_id: id, clase: e.tipo, periodo: e.periodo, version, en_curso: contenido.enCurso,
      credito_pb: contenido.credito.acumulado.pb, total_centavos: contenido.credito.acumulado.totalCentavos, credito_centavos: contenido.credito.acumulado.creditoCentavos,
      objetivos: contenido.objetivos.length, con_nota: contenido.nota !== null,
    },
  });
  return { informeId: id, tipo: e.tipo, periodo: e.periodo, version, cambio: true };
}
