import type Database from 'better-sqlite3';
import type { Bandeja, DetalleFicha, EventoHistorial, FichaResumen, Momento } from '../../compartido/tipos';
import { diasEntre, hoyLocal } from '../../dominio/fechas';
import { ErrorOperacion, huellaTexto } from './ejecutar';
import { aFicha, aResumen, type FilaFicha } from './filas';

// Lecturas. Todas reciben el espacio: una ficha de otro espacio no existe (T16).

export interface Lector { db: Database.Database; espacioId: string; zona: string }

export function leerFicha(l: Lector, fichaId: string): FilaFicha {
  const f = l.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?')
    .get(fichaId, l.espacioId) as FilaFicha | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  return f;
}

interface FilaEvento {
  id: number; tipo: string; actor: EventoHistorial['actor'];
  antes: string | null; despues: string | null; motivo: string | null; ocurrido_en: string;
}
const json = (t: string | null): unknown => (t === null ? null : JSON.parse(t) as unknown);

export function leerHistorial(l: Lector, fichaId: string): EventoHistorial[] {
  leerFicha(l, fichaId);
  const filas = l.db.prepare(`SELECT id, tipo, actor, antes, despues, motivo, ocurrido_en
    FROM evento WHERE espacio_id = ? AND ficha_id = ? ORDER BY id DESC`).all(l.espacioId, fichaId) as FilaEvento[];
  return filas.map((e) => ({
    id: e.id, tipo: e.tipo, actor: e.actor, antes: json(e.antes), despues: json(e.despues),
    motivo: e.motivo, ocurridoEn: e.ocurrido_en,
  }));
}

export const consultarFicha = (l: Lector, fichaId: string): DetalleFicha =>
  ({ ficha: aFicha(leerFicha(l, fichaId)), historial: leerHistorial(l, fichaId) });

const comodin = (t: string): string => `%${t.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * buscar: con "exacto" devuelve las fichas con el mismo texto sin importar mayusculas ni espacios (R13).
 * Sin "exacto" busca cada palabra en el texto, el titulo, la siguiente accion o el numero (P-041).
 */
export function buscarFichas(l: Lector, texto: string, exacto: boolean): FichaResumen[] {
  if (exacto) {
    return (l.db.prepare('SELECT * FROM ficha WHERE espacio_id = ? AND huella_texto = ? ORDER BY numero DESC')
      .all(l.espacioId, huellaTexto(texto)) as FilaFicha[]).map(aResumen);
  }
  const palabras = texto.trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (palabras.length === 0) return [];
  const condiciones: string[] = [];
  const valores: unknown[] = [l.espacioId];
  for (const p of palabras) {
    const numero = /^p?-?(\d+)$/i.exec(p)?.[1];
    condiciones.push(`(texto_original LIKE ? ESCAPE '\\' OR coalesce(titulo, '') LIKE ? ESCAPE '\\'
      OR coalesce(siguiente_accion, '') LIKE ? ESCAPE '\\'${numero ? ' OR numero = ?' : ''})`);
    valores.push(comodin(p), comodin(p), comodin(p));
    if (numero) valores.push(Number(numero));
  }
  return (l.db.prepare(`SELECT * FROM ficha WHERE espacio_id = ? AND ${condiciones.join(' AND ')}
    ORDER BY (archivada_en IS NOT NULL), numero DESC LIMIT 50`).all(...valores) as FilaFicha[]).map(aResumen);
}

export const momento = (l: Lector, ahora: string): Momento => ({ ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona });

/** Bandeja (11.3): lo que falta clasificar, lo mas antiguo primero. Mas de dos dias: en ambar. */
export function consultarBandeja(l: Lector, ahora: string): Bandeja {
  const filas = l.db.prepare(
    "SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'bandeja' ORDER BY creada_en, numero").all(l.espacioId) as FilaFicha[];
  return {
    ...momento(l, ahora),
    fichas: filas.map((f) => ({ ...aResumen(f), antigua: diasEntre(f.creada_en, ahora) >= 2 })),
  };
}
