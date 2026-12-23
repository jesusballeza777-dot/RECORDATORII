import type Database from 'better-sqlite3';
import type { DestinoDePlan, FichaDelPlan, ProyectoDetalle, ProyectoResumen, Proyectos, TipoDeDestino, VinculosDeFicha } from '../../compartido/tipos';
import { hoyLocal } from '../../dominio/fechas';
import { contarFichas, proyectoCerrado, type CuentaDeFichas, type SituacionDeProyecto } from '../../dominio/proyectos';
import { leerFicha, type Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';
import { aResumen, type FilaFicha } from './filas';
import { decisionesDe } from './decisiones';
import { hayPlan, historialDelPlan } from './plan';

// Proyectos y vinculos de las fichas con el plan (F04, H04.4). Solo lee.
// Regla que manda aqui: una ficha que llega por varios vinculos cuenta UNA sola vez.

export interface FilaProyecto {
  id: string; espacio_id: string; version: number; nombre: string; nombre_norm: string; alcance: string | null; resultado: string | null;
  inicio: string | null; fin: string | null; situacion: SituacionDeProyecto; motivo: string | null; cerrado_en: string | null;
  objetivo_id: string | null; creado_en: string; actualizado_en: string;
}

/** El proyecto dentro del espacio. Uno de otro espacio no existe. */
export function proyectoDelEspacio(db: Database.Database, espacioId: string, id: string): FilaProyecto {
  const f = hayPlan(db) ? db.prepare('SELECT * FROM proyecto WHERE id = ? AND espacio_id = ?').get(id, espacioId) as FilaProyecto | undefined : undefined;
  if (!f) throw new ErrorOperacion('PROYECTO_NO_ENCONTRADO');
  return f;
}

/** Un renglon por vinculo vivo: la ficha y por donde llega. La misma ficha puede salir varias veces; quien cuenta, quita repetidas. */
interface Llegada { ficha_id: string; tipo: TipoDeDestino; id: string; nombre: string; de: string | null; objetivo_id: string | null }

const llegadasAProyecto = (db: Database.Database, proyectoId: string): Llegada[] =>
  db.prepare(`SELECT v.ficha_id, 'proyecto' AS tipo, p.id, p.nombre, NULL AS de, NULL AS objetivo_id FROM vinculo_plan v JOIN proyecto p ON p.id = v.proyecto_id
    WHERE v.proyecto_id = ? AND v.quitado_en IS NULL ORDER BY v.rowid`).all(proyectoId) as Llegada[];

/**
 * Todo lo que trabaja para un objetivo: las fichas ligadas a el, las ligadas a uno de sus hitos vigentes y las de los
 * proyectos que le sirven (menos los cancelados).
 */
export const llegadasAObjetivo = (db: Database.Database, objetivoId: string): Llegada[] =>
  db.prepare(`
    SELECT v.ficha_id, 'objetivo' AS tipo, o.id, o.nombre, NULL AS de, NULL AS objetivo_id, v.rowid AS orden FROM vinculo_plan v JOIN objetivo o ON o.id = v.objetivo_id
      WHERE v.objetivo_id = @o AND v.quitado_en IS NULL
    UNION ALL
    SELECT v.ficha_id, 'hito', h.id, h.nombre, o.nombre, o.id, v.rowid FROM vinculo_plan v JOIN hito h ON h.id = v.hito_id JOIN objetivo o ON o.id = h.objetivo_id
      WHERE h.objetivo_id = @o AND h.quitado_en IS NULL AND v.quitado_en IS NULL
    UNION ALL
    SELECT v.ficha_id, 'proyecto', p.id, p.nombre, NULL, NULL, v.rowid FROM vinculo_plan v JOIN proyecto p ON p.id = v.proyecto_id
      WHERE p.objetivo_id = @o AND p.situacion <> 'cancelado' AND v.quitado_en IS NULL
    ORDER BY orden`).all({ o: objetivoId }) as Llegada[];

const ORDEN_DE_ESTADO: Record<string, number> = { bloqueada: 0, en_curso: 1, por_validar: 2, en_espera: 3, lista: 4, bandeja: 5, completada: 6, cancelada: 7 };

/** Las fichas de esas llegadas, cada una UNA vez, con todos los vinculos por los que llega y cuantas evidencias tiene. */
export function fichasDe(l: Lector, llegadas: readonly Llegada[]): FichaDelPlan[] {
  const por = new Map<string, DestinoDePlan[]>();
  for (const x of llegadas) {
    const lista = por.get(x.ficha_id) ?? [];
    if (!lista.some((d) => d.tipo === x.tipo && d.id === x.id)) lista.push({ tipo: x.tipo, id: x.id, nombre: x.nombre, de: x.de, objetivoId: x.objetivo_id, vigente: true });
    por.set(x.ficha_id, lista);
  }
  const leer = l.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?');
  const evidencias = l.db.prepare('SELECT COUNT(*) FROM evidencia WHERE ficha_id = ?').pluck();
  const fichas: FichaDelPlan[] = [];
  for (const [fichaId, destinos] of por) {
    const f = leer.get(fichaId, l.espacioId) as FilaFicha | undefined;
    if (f) fichas.push({ ...aResumen(f), evidencias: evidencias.get(fichaId) as number, por: destinos });
  }
  return fichas.sort((a, b) => (ORDEN_DE_ESTADO[a.estado]! - ORDEN_DE_ESTADO[b.estado]!) || a.numero - b.numero);
}

export const cuentaDe = (fichas: readonly FichaDelPlan[]): CuentaDeFichas => contarFichas(fichas.map((f) => ({ id: f.id, estado: f.estado })));

/** Cuantas fichas estan ligadas directamente a cada hito vigente de un objetivo. */
export function fichasPorHito(db: Database.Database, objetivoId: string): Map<string, number> {
  const filas = db.prepare(`SELECT h.id, COUNT(DISTINCT v.ficha_id) AS n FROM hito h JOIN vinculo_plan v ON v.hito_id = h.id AND v.quitado_en IS NULL
    WHERE h.objetivo_id = ? AND h.quitado_en IS NULL GROUP BY h.id`).all(objetivoId) as { id: string; n: number }[];
  return new Map(filas.map((f) => [f.id, f.n]));
}

export function resumirProyecto(l: Lector, f: FilaProyecto, hoy: string): { proyecto: ProyectoResumen; fichas: FichaDelPlan[] } {
  const fichas = fichasDe(l, llegadasAProyecto(l.db, f.id));
  const objetivo = f.objetivo_id === null ? null
    : (l.db.prepare('SELECT id, nombre, archivado_en IS NOT NULL AS archivado FROM objetivo WHERE id = ?').get(f.objetivo_id) as { id: string; nombre: string; archivado: number } | undefined) ?? null;
  return {
    fichas,
    proyecto: {
      id: f.id, version: f.version, nombre: f.nombre, alcance: f.alcance, resultado: f.resultado, inicio: f.inicio, fin: f.fin,
      situacion: f.situacion, motivo: f.motivo, cerradoEn: f.cerrado_en, creadoEn: f.creado_en,
      objetivo: objetivo === null ? null : { id: objetivo.id, nombre: objetivo.nombre, archivado: objetivo.archivado === 1 },
      fichas: cuentaDe(fichas),
      atrasado: !proyectoCerrado(f.situacion) && f.fin !== null && f.fin < hoy,
    },
  };
}

/** Los proyectos de un objetivo (los que dicen servirle), del mas viejo al mas nuevo. */
export function proyectosDeObjetivo(l: Lector, objetivoId: string, hoy: string): ProyectoResumen[] {
  const filas = l.db.prepare('SELECT * FROM proyecto WHERE objetivo_id = ? AND espacio_id = ? ORDER BY creado_en, id').all(objetivoId, l.espacioId) as FilaProyecto[];
  return filas.map((f) => resumirProyecto(l, f, hoy).proyecto);
}

/** La pestaña «Proyectos»: los que siguen (activos y en pausa) y, aparte, los terminados y cancelados. */
export function consultarProyectos(l: Lector, ahora: string): Proyectos {
  const hoy = hoyLocal(ahora, l.zona), base = { ahora, hoy, zona: l.zona };
  if (!hayPlan(l.db)) return { ...base, disponible: false, proyectos: [], cerrados: [] };
  const filas = l.db.prepare('SELECT * FROM proyecto WHERE espacio_id = ? ORDER BY creado_en, id').all(l.espacioId) as FilaProyecto[];
  const todos = filas.map((f) => resumirProyecto(l, f, hoy).proyecto);
  return { ...base, disponible: true, proyectos: todos.filter((p) => !proyectoCerrado(p.situacion)), cerrados: todos.filter((p) => proyectoCerrado(p.situacion)) };
}

/** Un proyecto completo: sus fichas (cada una una vez) y todo lo que le ha pasado. La pantalla las acomoda en lista o en tablero. */
export function consultarProyecto(l: Lector, id: string, ahora: string): ProyectoDetalle {
  const hoy = hoyLocal(ahora, l.zona);
  const r = resumirProyecto(l, proyectoDelEspacio(l.db, l.espacioId, id), hoy);
  return { ahora, hoy, zona: l.zona, proyecto: r.proyecto, fichas: r.fichas, decisiones: decisionesDe(l, 'proyecto_id', id, hoy), historial: historialDelPlan(l, 'proyecto_id', id) };
}

interface FilaDestino { tipo: TipoDeDestino; id: string; nombre: string; de: string | null; objetivo_id: string | null; vigente: number }
/**
 * A que pertenece una ficha y a donde mas se puede ligar. Un hito quitado ya no aparece. vigente: se puede seguir ligando ahi
 * (el objetivo no esta archivado, el proyecto no esta terminado ni cancelado).
 */
export function consultarVinculosDeFicha(l: Lector, fichaId: string): VinculosDeFicha {
  leerFicha(l, fichaId);
  if (!hayPlan(l.db)) return { disponible: false, vinculos: [], opciones: [] };
  const aDestino = (f: FilaDestino): DestinoDePlan => ({ tipo: f.tipo, id: f.id, nombre: f.nombre, de: f.de, objetivoId: f.objetivo_id, vigente: f.vigente === 1 });
  const vinculos = (l.db.prepare(`
    SELECT 'objetivo' AS tipo, o.id, o.nombre, NULL AS de, NULL AS objetivo_id, o.archivado_en IS NULL AS vigente, v.rowid AS orden FROM vinculo_plan v JOIN objetivo o ON o.id = v.objetivo_id
      WHERE v.ficha_id = @f AND v.quitado_en IS NULL
    UNION ALL
    SELECT 'hito', h.id, h.nombre, o.nombre, o.id, o.archivado_en IS NULL, v.rowid FROM vinculo_plan v JOIN hito h ON h.id = v.hito_id JOIN objetivo o ON o.id = h.objetivo_id
      WHERE v.ficha_id = @f AND v.quitado_en IS NULL AND h.quitado_en IS NULL
    UNION ALL
    SELECT 'proyecto', p.id, p.nombre, NULL, NULL, p.situacion IN ('activo','en_pausa'), v.rowid FROM vinculo_plan v JOIN proyecto p ON p.id = v.proyecto_id
      WHERE v.ficha_id = @f AND v.quitado_en IS NULL
    ORDER BY orden`).all({ f: fichaId }) as FilaDestino[]).map(aDestino);
  const ya = new Set(vinculos.map((v) => `${v.tipo}:${v.id}`));
  const opciones = (l.db.prepare(`
    SELECT tipo, id, nombre, de, objetivo_id, 1 AS vigente FROM (
      SELECT 'proyecto' AS tipo, p.id, p.nombre, NULL AS de, NULL AS objetivo_id, 1 AS grupo, p.rowid AS a, 0 AS b FROM proyecto p WHERE p.espacio_id = @e AND p.situacion IN ('activo','en_pausa')
      UNION ALL
      SELECT 'objetivo', o.id, o.nombre, NULL, NULL, 2, o.rowid, 0 FROM objetivo o WHERE o.espacio_id = @e AND o.archivado_en IS NULL
      UNION ALL
      SELECT 'hito', h.id, h.nombre, o.nombre, o.id, 3, o.rowid, h.orden FROM hito h JOIN objetivo o ON o.id = h.objetivo_id
        WHERE o.espacio_id = @e AND o.archivado_en IS NULL AND h.quitado_en IS NULL
    ) ORDER BY grupo, a, b, id`).all({ e: l.espacioId }) as FilaDestino[]).map(aDestino).filter((d) => !ya.has(`${d.tipo}:${d.id}`));
  return { disponible: true, vinculos, opciones };
}
