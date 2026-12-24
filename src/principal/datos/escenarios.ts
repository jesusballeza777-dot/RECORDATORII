import type Database from 'better-sqlite3';
import type { EscenarioGuardado } from '../../compartido/tipos';
import type { BaseDeEscenario, ResultadoDeEscenario, SupuestosDeEscenario } from '../../dominio/escenario';
import { ErrorOperacion } from './ejecutar';

// F06 · H06.2 Escenarios. Solo lee. Un escenario guarda sus propios numeros: aqui no se recalcula nada.

export const hayEscenarios = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'escenario'").get() !== undefined;

export interface FilaEscenario {
  id: string; espacio_id: string; version: number; objetivo_id: string; nombre: string; supuestos: string; resultado: string; base_usada: string;
  corte: string; archivado_en: string | null; creado_en: string; actualizado_en: string;
}

/** El escenario dentro del espacio. Uno de otro espacio no existe. */
export function escenarioDelEspacio(db: Database.Database, espacioId: string, id: string): FilaEscenario {
  const f = hayEscenarios(db) ? db.prepare('SELECT * FROM escenario WHERE id = ? AND espacio_id = ?').get(id, espacioId) as FilaEscenario | undefined : undefined;
  if (!f) throw new ErrorOperacion('ESCENARIO_NO_ENCONTRADO');
  return f;
}

/** La misma foto, escrita siempre igual: sirve para saber si los datos reales cambiaron desde que se guardo. */
export const fotoDe = (b: BaseDeEscenario): string =>
  JSON.stringify({ unidad: b.unidad, partida: b.partida, meta: b.meta, actual: b.actual, transcurridos: b.transcurridos, totales: b.totales, curva: b.curva });

/** Los escenarios de un objetivo, del mas nuevo al mas viejo. `hoy` es la foto de los datos reales en este momento. */
export function escenariosDe(db: Database.Database, objetivoId: string, hoy: BaseDeEscenario): { vivos: EscenarioGuardado[]; archivados: EscenarioGuardado[] } {
  if (!hayEscenarios(db)) return { vivos: [], archivados: [] };
  const foto = fotoDe(hoy);
  const todos = (db.prepare('SELECT * FROM escenario WHERE objetivo_id = ? ORDER BY creado_en DESC, id').all(objetivoId) as FilaEscenario[]).map((f): EscenarioGuardado => {
    const baseUsada = JSON.parse(f.base_usada) as BaseDeEscenario;
    return {
      id: f.id, version: f.version, objetivoId: f.objetivo_id, nombre: f.nombre, supuestos: JSON.parse(f.supuestos) as SupuestosDeEscenario,
      resultado: JSON.parse(f.resultado) as ResultadoDeEscenario, baseUsada, corte: f.corte, baseCambio: fotoDe(baseUsada) !== foto, archivadoEn: f.archivado_en, creadoEn: f.creado_en,
    };
  });
  return { vivos: todos.filter((e) => e.archivadoEn === null), archivados: todos.filter((e) => e.archivadoEn !== null) };
}
