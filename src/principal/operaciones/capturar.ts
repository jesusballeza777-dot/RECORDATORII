import type { Entrada } from '../../compartido/esquemas';
import type { ReferenciaFicha, ResultadoCapturar } from '../../compartido/tipos';
import { fichaDelEspacio, huellaTexto, nuevoId, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

/** capturar (14.2): ficha en Bandeja con numero nuevo. Devuelve las fichas con el mismo texto (R13). */
export function capturar(tx: Tx, e: Entrada<'capturar'>, ctx: Ctx): ResultadoCapturar {
  const { espacioId, ahora } = tx.o;
  const huella = huellaTexto(e.texto);
  const repetidas = tx.db.prepare(
    'SELECT id, numero FROM ficha WHERE espacio_id = ? AND huella_texto = ? ORDER BY numero DESC')
    .all(espacioId, huella) as ReferenciaFicha[];
  const { numero } = tx.db.prepare(
    'SELECT COALESCE(MAX(numero), 0) + 1 AS numero FROM ficha WHERE espacio_id = ?')
    .get(espacioId) as { numero: number };
  const fichaId = nuevoId();
  tx.db.prepare(`INSERT INTO ficha
    (id, espacio_id, numero, texto_original, huella_texto, origen, creada_en, actualizada_en)
    VALUES (?,?,?,?,?,?,?,?)`).run(fichaId, espacioId, numero, e.texto, huella, e.origen, ahora, ahora);
  tx.evento({ fichaId, tipo: 'capturada', despues: { origen: e.origen, numero } });
  // "Recordarme" (11.2): la revision nace con la ficha, en la misma operacion.
  if (e.recordar) ponerRevision(tx, fichaDelEspacio(tx, fichaId), 'manual', aInstante(e.recordar, ctx.zona));
  return { fichaId, numero, version: 1, repetidas };
}
