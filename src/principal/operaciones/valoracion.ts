import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoValoracion } from '../../compartido/tipos';
import { CRITERIOS, puntaje, valoresPuestos, type Valores } from '../../dominio/puntaje';
import { leerConfiguracion } from '../datos/configuracion';
import { ErrorOperacion, fichaDelEspacio, type Tx } from '../datos/ejecutar';

// F05 · H05.4 Puntaje ponderado opcional (15.4). Viene apagado: sin encenderlo en Configuracion no se califica nada.
// La valoracion de una ficha no se borra: «quitarla» es dejar sus seis valores vacios, y queda en el historial.

interface Fila extends Valores { version: number }
const COLUMNAS = CRITERIOS.join(', ');

/** valorarFicha: los seis valores de 0 a 5 (o vacios) de una ficha abierta. Con uno vacio queda «sin calificar». */
export function valorarFicha(tx: Tx, e: Entrada<'valorarFicha'>): ResultadoValoracion {
  if (!leerConfiguracion(tx.db, tx.o.espacioId).puntaje.activo) throw new ErrorOperacion('PUNTAJE_APAGADO');
  const f = fichaDelEspacio(tx, e.fichaId);
  if (f.estado === 'completada' || f.estado === 'cancelada') throw new ErrorOperacion('FICHA_CERRADA');
  const habia = tx.db.prepare(`SELECT version, ${COLUMNAS} FROM valoracion WHERE ficha_id = ?`).get(f.id) as Fila | undefined;
  // version 0 = todavia no tiene valoracion. Si otra ventana la cambio, no se pisa.
  if ((habia?.version ?? 0) !== e.version) throw new ErrorOperacion('CONFLICTO_VERSION');
  const nuevos = Object.fromEntries(CRITERIOS.map((k) => [k, e.valores[k]])) as Valores;
  const antes = habia ? (Object.fromEntries(CRITERIOS.map((k) => [k, habia[k]])) as Valores) : null;
  if (CRITERIOS.every((k) => (antes?.[k] ?? null) === nuevos[k])) throw new ErrorOperacion('VALORACION_SIN_CAMBIO');

  const lista = CRITERIOS.map((k) => nuevos[k]);
  if (habia) {
    tx.db.prepare(`UPDATE valoracion SET ${CRITERIOS.map((k) => `${k} = ?`).join(', ')}, version = version + 1, valorada_en = ? WHERE ficha_id = ?`)
      .run(...lista, tx.o.ahora, f.id);
  } else {
    tx.db.prepare(`INSERT INTO valoracion (ficha_id, version, ${COLUMNAS}, valorada_en) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?)`).run(f.id, ...lista, tx.o.ahora);
  }
  const puntos = puntaje(nuevos);
  tx.evento({
    fichaId: f.id, tipo: 'valoracion',
    ...(antes ? { antes: { valores: antes, puntos: puntaje(antes) } } : {}),
    despues: { valores: nuevos, puntos, puestos: valoresPuestos(nuevos) },
  });
  return { fichaId: f.id, version: (habia?.version ?? 0) + 1, puntos, puestos: valoresPuestos(nuevos) };
}
