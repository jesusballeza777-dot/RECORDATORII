import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoCerrarAnio } from '../../compartido/tipos';
import { faltaParaCerrar, metaDelSiguiente } from '../../dominio/cierreAnual';
import { ANIO_MAXIMO } from '../../dominio/credito';
import { hoyLocal } from '../../dominio/fechas';
import { cierreDelAnio, hayCierreAnual, sinCerrar } from '../datos/cierreAnual';
import type { ContenidoDeInforme } from '../../dominio/informe';
import { metaDelAnio } from '../datos/credito';
import { versionesDe } from '../datos/informes';
import { ErrorOperacion, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { emitirInforme } from './informes';

// F06 · H06.5 Cambio de año: «Los abiertos siguen visibles, sin copia» (16.9).
// Esta orden escribe en tres lugares y en ninguno más: una versión del informe anual (si hace falta), el renglón del cierre
// y, si no existía, la meta de crédito del año siguiente. No lee ni toca la tabla de fichas para escribir: solo las cuenta.

/**
 * cerrarAnio: deja el informe anual de ese año como el oficial del cierre, anota que el año quedó cerrado y prepara
 * la meta de crédito del siguiente con el mismo porcentaje. Un año se cierra una sola vez y solo cuando ya terminó.
 */
export function cerrarAnio(tx: Tx, e: Entrada<'cerrarAnio'>, ctx: Ctx): ResultadoCerrarAnio {
  if (!hayCierreAnual(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const ya = Number.isInteger(e.anio) ? cierreDelAnio(tx.db, tx.o.espacioId, e.anio) : null;
  const falta = faltaParaCerrar(e.anio, hoyLocal(tx.o.ahora, ctx.zona), ya !== null);
  if (falta) throw new ErrorOperacion(falta, ya ? { cerradoEn: ya.cerradoEn } : { anio: e.anio });

  // 1. El informe anual, leído ahora. Si ya había uno idéntico, el cierre se queda con ese: no se guarda otro igual.
  // Sin nota en la orden (no es lo mismo que una nota vacía): se conserva la de la versión más nueva, para no perderla al cerrar.
  const previa = e.nota === undefined ? versionesDe(tx.db, tx.o.espacioId, 'anual', String(e.anio))[0] : undefined;
  const nota = e.nota === undefined ? (previa === undefined ? null : (JSON.parse(previa.contenido) as ContenidoDeInforme).nota) : e.nota;
  const informe = emitirInforme(tx, { tipo: 'anual', periodo: String(e.anio), nota }, ctx);
  // 2. El cierre. La base no deja cambiarlo ni borrarlo.
  tx.db.prepare('INSERT INTO cierre_anual (espacio_id, anio, cerrado_en, informe_id) VALUES (?, ?, ?, ?)').run(tx.o.espacioId, e.anio, tx.o.ahora, informe.informeId);
  // 3. El año que se abre: su meta de crédito, si no tenía una.
  const siguiente = e.anio + 1, suMeta = metaDelAnio(tx.db, tx.o.espacioId, e.anio);
  const meta = metaDelSiguiente(suMeta, metaDelAnio(tx.db, tx.o.espacioId, siguiente), siguiente, ANIO_MAXIMO);
  if (meta.que === 'creada') {
    tx.db.prepare('INSERT INTO meta_credito (espacio_id, anio, objetivo_pb, estimado_centavos) VALUES (?, ?, ?, NULL)').run(tx.o.espacioId, siguiente, meta.objetivoPb);
    tx.evento({ tipo: 'meta_credito', antes: { anio: siguiente }, despues: { anio: siguiente, objetivo_pb: meta.objetivoPb, estimado_centavos: null, por: 'cierre_anual' } });
  }
  const abiertos = sinCerrar(tx.db, tx.o.espacioId);
  tx.evento({
    tipo: 'cierre_anual',
    despues: { accion: 'cerrado', anio: e.anio, siguiente, informe_id: informe.informeId, version: informe.version, informe_nuevo: informe.cambio, abiertos, meta_siguiente: meta.que, objetivo_pb: meta.objetivoPb },
  });
  return { anio: e.anio, siguiente, informeId: informe.informeId, version: informe.version, informeNuevo: informe.cambio, abiertos, metaSiguiente: meta.que, objetivoPb: meta.objetivoPb };
}
