import type { Entrada } from '../../compartido/esquemas';
import { diaValido } from '../../dominio/fechas';
import { hayDiasInhabiles, leerConfiguracion } from '../datos/configuracion';
import type { Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';
import { recalcularProntoPago } from './prontoPago';
import { recalcularRutinas } from './series';

/** guardarConfiguracion (14.2): una clave con su esquema. El programa vuelve a calcular despues. */
export function guardarConfiguracion(tx: Tx, e: Entrada<'guardarConfiguracion'>, ctx: Ctx): { clave: string } {
  // Un dia inhabil que no existe (30 de febrero) responde FECHA_INVALIDA, como cualquier otra fecha.
  if (e.clave === 'jornada') conCodigo(() => e.valor.inhabiles.forEach((d) => diaValido(d)));
  const anterior = tx.db.prepare('SELECT valor FROM configuracion WHERE espacio_id = ? AND clave = ?')
    .pluck().get(tx.o.espacioId, e.clave) as string | undefined;
  let antes: unknown = anterior === undefined ? undefined : JSON.parse(anterior);
  let guardado: unknown = e.valor;
  let despues: unknown = e.valor;

  if (e.clave === 'jornada' && hayDiasInhabiles(tx.db)) {
    // Desde F03 los dias inhabiles viven en su tabla, con nombre (21.3): ahi se guardan y de ahi se leen.
    const habia = tx.db.prepare('SELECT COUNT(*) FROM dia_inhabil WHERE espacio_id = ?').pluck().get(tx.o.espacioId) as number;
    if (anterior !== undefined || habia > 0) antes = leerConfiguracion(tx.db, tx.o.espacioId).jornada;
    const fechas = [...new Set(e.valor.inhabiles)].sort();
    const nombres = Object.fromEntries(fechas.map((f) => [f, (e.valor.nombres?.[f] ?? '').trim()]));
    const quitar = tx.db.prepare('DELETE FROM dia_inhabil WHERE espacio_id = ? AND fecha = ?');
    for (const f of tx.db.prepare('SELECT fecha FROM dia_inhabil WHERE espacio_id = ?').pluck().all(tx.o.espacioId) as string[]) {
      if (!(f in nombres)) quitar.run(tx.o.espacioId, f);
    }
    const poner = tx.db.prepare(`INSERT INTO dia_inhabil (espacio_id, fecha, nombre) VALUES (?,?,?)
      ON CONFLICT (espacio_id, fecha) DO UPDATE SET nombre = excluded.nombre`);
    for (const f of fechas) poner.run(tx.o.espacioId, f, nombres[f]);
    const { nombres: _aparte, ...resto } = e.valor;
    guardado = { ...resto, inhabiles: [] };
    const conNombre = Object.fromEntries(Object.entries(nombres).filter(([, n]) => n !== ''));
    despues = { ...resto, inhabiles: fechas, ...(Object.keys(conNombre).length > 0 ? { nombres: conNombre } : {}) };
  }

  tx.db.prepare(`INSERT INTO configuracion (espacio_id, clave, valor) VALUES (?,?,?)
    ON CONFLICT (espacio_id, clave) DO UPDATE SET valor = excluded.valor`).run(tx.o.espacioId, e.clave, JSON.stringify(guardado));
  tx.evento({ tipo: 'configuracion', antes: antes === undefined ? undefined : { [e.clave]: antes }, despues: { [e.clave]: despues } });
  // H03.1: cambiar un dia inhabil, la jornada o la anticipacion recalcula las revisiones de pronto pago que aun no llegan.
  if ((e.clave === 'jornada' || e.clave === 'reglas') && hayDiasInhabiles(tx.db)) {
    recalcularProntoPago(tx, leerConfiguracion(tx.db, tx.o.espacioId), ctx);
  }
  // Y las fichas futuras de las rutinas que nadie ha tocado: su dia planeado sigue al calendario nuevo.
  if (e.clave === 'jornada') recalcularRutinas(tx, ctx);
  return { clave: e.clave };
}
