import type { Entrada } from '../../compartido/esquemas';
import { diaValido } from '../../dominio/fechas';
import type { Tx } from '../datos/ejecutar';
import { conCodigo } from './comun';

/** guardarConfiguracion (14.2): una clave con su esquema. El programa vuelve a calcular despues. */
export function guardarConfiguracion(tx: Tx, e: Entrada<'guardarConfiguracion'>): { clave: string } {
  // Un dia inhabil que no existe (30 de febrero) responde FECHA_INVALIDA, como cualquier otra fecha.
  if (e.clave === 'jornada') conCodigo(() => e.valor.inhabiles.forEach((d) => diaValido(d)));
  const anterior = tx.db.prepare('SELECT valor FROM configuracion WHERE espacio_id = ? AND clave = ?')
    .pluck().get(tx.o.espacioId, e.clave) as string | undefined;
  tx.db.prepare(`INSERT INTO configuracion (espacio_id, clave, valor) VALUES (?,?,?)
    ON CONFLICT (espacio_id, clave) DO UPDATE SET valor = excluded.valor`).run(tx.o.espacioId, e.clave, JSON.stringify(e.valor));
  tx.evento({
    tipo: 'configuracion', antes: anterior === undefined ? undefined : { [e.clave]: JSON.parse(anterior) as unknown },
    despues: { [e.clave]: e.valor },
  });
  return { clave: e.clave };
}
