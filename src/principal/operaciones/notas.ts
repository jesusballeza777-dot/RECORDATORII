import type { Entrada } from '../../compartido/esquemas';
import type { ColorDeNota, ResultadoConvertirNota, ResultadoNota } from '../../compartido/tipos';
import { ErrorOperacion, fichaDelEspacio, nuevoId, type Tx } from '../datos/ejecutar';
import { capturar } from './capturar';
import type { Ctx } from './comun';

// Notas rapidas (no vienen en la especificacion; decision L93). Una nota no vence ni avisa.
// Nunca se borra: se archiva. Todo cambio pasa por ejecutar() y deja su movimiento en el historial.

interface FilaNota {
  id: string; version: number; texto: string; color: ColorDeNota; fijada: number; ficha_id: string | null; archivada_en: string | null;
}

function notaVigente(tx: Tx, notaId: string, version: number): FilaNota {
  const n = tx.db.prepare('SELECT id, version, texto, color, fijada, ficha_id, archivada_en FROM nota WHERE id = ? AND espacio_id = ?')
    .get(notaId, tx.o.espacioId) as FilaNota | undefined;
  if (!n) throw new ErrorOperacion('NOTA_NO_ENCONTRADA');
  if (n.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION', { versionActual: n.version });
  return n;
}
const numeroDe = (tx: Tx, fichaId: string | null): number | null => (fichaId === null ? null : fichaDelEspacio(tx, fichaId).numero);

/** guardarNota: crea una nota o cambia su texto, color, si esta fijada o la ficha a la que acompaña. */
export function guardarNota(tx: Tx, e: Entrada<'guardarNota'>): ResultadoNota {
  if (e.notaId === undefined) {
    const id = nuevoId();
    const fichaId = e.fichaId ?? null;
    const numero = numeroDe(tx, fichaId);                              // una ficha de otro espacio no existe (T16)
    tx.db.prepare('INSERT INTO nota (id, espacio_id, texto, color, fijada, ficha_id, creada_en, actualizada_en) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, tx.o.espacioId, e.texto, e.color ?? 'amarillo', e.fijada ? 1 : 0, fichaId, tx.o.ahora, tx.o.ahora);
    tx.evento({
      tipo: 'nota', ...(fichaId ? { fichaId } : {}),
      despues: { nota_id: id, texto: e.texto, color: e.color ?? 'amarillo', ...(e.fijada ? { fijada: true } : {}), ...(numero !== null ? { ficha: numero } : {}) },
    });
    return { notaId: id, version: 1 };
  }
  if (e.version === undefined) throw new ErrorOperacion('ENTRADA_INVALIDA');
  const n = notaVigente(tx, e.notaId, e.version);
  if (n.archivada_en !== null) throw new ErrorOperacion('NOTA_ARCHIVADA');
  const antes = { texto: n.texto, color: n.color, fijada: n.fijada === 1, ficha: numeroDe(tx, n.ficha_id) };
  const fichaId = e.fichaId === undefined ? n.ficha_id : e.fichaId;
  const nuevo = { texto: e.texto, color: e.color ?? n.color, fijada: e.fijada ?? antes.fijada, ficha: fichaId === n.ficha_id ? antes.ficha : numeroDe(tx, fichaId) };
  const claves = (Object.keys(nuevo) as (keyof typeof nuevo)[]).filter((k) => nuevo[k] !== antes[k]);
  if (claves.length === 0) return { notaId: n.id, version: n.version };  // guardar sin cambios no deja movimiento
  tx.db.prepare('UPDATE nota SET texto = ?, color = ?, fijada = ?, ficha_id = ?, version = version + 1, actualizada_en = ? WHERE id = ?')
    .run(nuevo.texto, nuevo.color, nuevo.fijada ? 1 : 0, fichaId, tx.o.ahora, n.id);
  // El movimiento queda en la ficha a la que acompaña; si se le quita la ficha, en la que acompañaba.
  const fichaDelMovimiento = fichaId ?? n.ficha_id;
  tx.evento({
    tipo: 'nota', ...(fichaDelMovimiento ? { fichaId: fichaDelMovimiento } : {}),
    antes: Object.fromEntries(claves.map((k) => [k, antes[k]])),
    despues: { nota_id: n.id, texto: nuevo.texto, ...Object.fromEntries(claves.map((k) => [k, nuevo[k]])) },
  });
  // Si paso de una ficha a otra, la de origen tambien lo dice en su historial.
  if (fichaId !== null && n.ficha_id !== null && fichaId !== n.ficha_id) {
    tx.evento({ tipo: 'nota', fichaId: n.ficha_id, antes: { ficha: antes.ficha }, despues: { nota_id: n.id, texto: nuevo.texto, ficha: nuevo.ficha } });
  }
  return { notaId: n.id, version: n.version + 1 };
}

/** archivarNota: la quita de la vista o la regresa. No borra nada. */
export function archivarNota(tx: Tx, e: Entrada<'archivarNota'>): ResultadoNota {
  const n = notaVigente(tx, e.notaId, e.version);
  if ((n.archivada_en !== null) === e.archivada) return { notaId: n.id, version: n.version };
  // Al archivarla deja de estar fijada: lo fijado es lo que se quiere tener a la vista. Tambien eso queda escrito.
  const soltada = e.archivada && n.fijada === 1;
  tx.db.prepare('UPDATE nota SET archivada_en = ?, fijada = CASE WHEN ? THEN 0 ELSE fijada END, version = version + 1, actualizada_en = ? WHERE id = ?')
    .run(e.archivada ? tx.o.ahora : null, e.archivada ? 1 : 0, tx.o.ahora, n.id);
  tx.evento({
    tipo: 'nota', ...(n.ficha_id ? { fichaId: n.ficha_id } : {}),
    antes: { archivada: !e.archivada, ...(soltada ? { fijada: true } : {}) },
    despues: { nota_id: n.id, texto: n.texto, archivada: e.archivada, ...(soltada ? { fijada: false } : {}) },
  });
  return { notaId: n.id, version: n.version + 1 };
}

/**
 * convertirNota: la nota se vuelve un pendiente en la Bandeja (con recordatorio si se pide), con el mismo texto.
 * La nota queda archivada y ligada a su ficha, para saber de donde salio.
 */
export function convertirNota(tx: Tx, e: Entrada<'convertirNota'>, ctx: Ctx): ResultadoConvertirNota {
  const n = notaVigente(tx, e.notaId, e.version);
  if (n.archivada_en !== null) throw new ErrorOperacion('NOTA_ARCHIVADA');
  if (n.ficha_id !== null) throw new ErrorOperacion('NOTA_YA_LIGADA');
  const ficha = capturar(tx, { texto: n.texto, origen: 'manual', ...(e.recordar ? { recordar: e.recordar } : {}) }, ctx);
  tx.db.prepare('UPDATE nota SET ficha_id = ?, archivada_en = ?, fijada = 0, version = version + 1, actualizada_en = ? WHERE id = ?')
    .run(ficha.fichaId, tx.o.ahora, tx.o.ahora, n.id);
  tx.evento({
    tipo: 'nota', fichaId: ficha.fichaId,
    antes: { archivada: false, ...(n.fijada === 1 ? { fijada: true } : {}) },
    despues: { nota_id: n.id, texto: n.texto, archivada: true, ...(n.fijada === 1 ? { fijada: false } : {}), convertida_en: ficha.numero },
  });
  return { notaId: n.id, version: n.version + 1, fichaId: ficha.fichaId, numero: ficha.numero };
}
