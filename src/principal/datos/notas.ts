import type { ColorDeNota, Nota, Notas } from '../../compartido/tipos';
import { hoyLocal } from '../../dominio/fechas';
import type { Lector } from './consultas';

interface Fila {
  id: string; version: number; texto: string; color: ColorDeNota; fijada: number; creada_en: string; actualizada_en: string; archivada_en: string | null;
  ficha_id: string | null; numero: number | null; titulo: string | null; texto_original: string | null; estado: string | null;
}
const SELECT = `SELECT n.id, n.version, n.texto, n.color, n.fijada, n.creada_en, n.actualizada_en, n.archivada_en,
    f.id AS ficha_id, f.numero, f.titulo, f.texto_original, f.estado
  FROM nota n LEFT JOIN ficha f ON f.id = n.ficha_id`;
const RECORTE = 80;
const aNota = (x: Fila): Nota => ({
  id: x.id, version: x.version, texto: x.texto, color: x.color, fijada: x.fijada === 1,
  creadaEn: x.creada_en, actualizadaEn: x.actualizada_en, archivadaEn: x.archivada_en,
  ficha: x.ficha_id !== null && x.numero !== null ? {
    id: x.ficha_id, numero: x.numero, cerrada: x.estado === 'completada' || x.estado === 'cancelada',
    texto: (x.titulo ?? (x.texto_original ?? '').split('\n')[0]!).slice(0, RECORTE),
  } : null,
});

/** Las notas a la vista (o las archivadas): primero las fijadas, despues las tocadas mas recientemente. */
export function consultarNotas(l: Lector, e: { archivadas?: boolean | undefined }, ahora: string): Notas {
  const filas = l.db.prepare(`${SELECT} WHERE n.espacio_id = ? AND n.archivada_en IS ${e.archivadas ? 'NOT NULL' : 'NULL'}
    ORDER BY n.fijada DESC, n.actualizada_en DESC, n.rowid DESC LIMIT 500`).all(l.espacioId) as Fila[];
  const cuenta = l.db.prepare(`SELECT COUNT(*) FILTER (WHERE archivada_en IS NULL) AS activas, COUNT(*) FILTER (WHERE archivada_en IS NOT NULL) AS archivadas
    FROM nota WHERE espacio_id = ?`).get(l.espacioId) as { activas: number; archivadas: number };
  return { ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona, notas: filas.map(aNota), ...cuenta };
}

/** Notas a la vista que acompañan a una ficha (para su detalle). */
export function notasDeFicha(l: Lector, fichaId: string): Nota[] {
  return (l.db.prepare(`${SELECT} WHERE n.espacio_id = ? AND n.ficha_id = ? AND n.archivada_en IS NULL ORDER BY n.fijada DESC, n.actualizada_en DESC, n.rowid DESC`)
    .all(l.espacioId, fichaId) as Fila[]).map(aNota);
}

/** Las notas fijadas (para Hoy y la burbuja). */
export function notasFijadas(l: Lector, cuantas: number): { id: string; texto: string; color: ColorDeNota }[] {
  return l.db.prepare(`SELECT id, texto, color FROM nota WHERE espacio_id = ? AND archivada_en IS NULL AND fijada = 1
    ORDER BY actualizada_en DESC, rowid DESC LIMIT ?`).all(l.espacioId, cuantas) as { id: string; texto: string; color: ColorDeNota }[];
}
