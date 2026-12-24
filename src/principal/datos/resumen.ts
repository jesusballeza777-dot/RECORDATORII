import type Database from 'better-sqlite3';
import type { InformeSemanal, ResumenSemanal, VersionDeInforme } from '../../compartido/tipos';
import { folioDeDecision, recortar } from '../../dominio/decisiones';
import { estaVencido, hoyLocal, inicioDelDia, lunesDe, sumarDias, textoDeDia } from '../../dominio/fechas';
import { semanaQueContiene, type CifrasDeResumen, type ClaseDeRenglon, type ContenidoDeResumen, type RenglonDeResumen } from '../../dominio/resumen';
import { textos } from '../../interfaz/textos';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';
import { hayPlan } from './plan';

// Resumen semanal (F04, H04.6). Aqui se LEE: lo que entra a un resumen y los resumenes ya guardados.
// Un resumen guardado es una foto: se muestra tal como se escribio, sin volver a leer las fichas.

const tr = textos.plan.resumen.renglon;

export interface FilaInforme {
  id: string; espacio_id: string; tipo: string; periodo: string; version: number; corte: string; origen: 'generado' | 'editado'; contenido: string; creado_en: string;
}

/** Un resumen semanal dentro del espacio. Uno de otro espacio no existe. */
export function informeDelEspacio(db: Database.Database, espacioId: string, id: string): FilaInforme {
  const f = hayPlan(db) ? db.prepare("SELECT * FROM informe WHERE id = ? AND espacio_id = ? AND tipo = 'semanal'").get(id, espacioId) as FilaInforme | undefined : undefined;
  if (!f) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
  return f;
}

export const ultimaVersion = (db: Database.Database, espacioId: string, periodo: string): number =>
  db.prepare("SELECT COALESCE(MAX(version), 0) FROM informe WHERE espacio_id = ? AND tipo = 'semanal' AND periodo = ?").pluck().get(espacioId, periodo) as number;

interface FichaLeida {
  id: string; numero: number; estado: string; titulo: string | null; texto_original: string; resultado_real: string | null; motivo_cierre: string | null;
  limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null; bloqueo_causa: string | null; bloqueo_responsable: string | null;
}
const COLUMNAS = 'id, numero, estado, titulo, texto_original, resultado_real, motivo_cierre, limite_tipo, limite_vigente, bloqueo_causa, bloqueo_responsable';
const ABIERTA = "estado NOT IN ('completada', 'cancelada') AND archivada_en IS NULL";

/**
 * Lo que entra al resumen de una semana, leido en el instante del corte.
 * Logros y cancelaciones: lo que se cerro DENTRO de la semana. Lo vencido, lo bloqueado, lo que espera visto bueno y las
 * decisiones por evaluar: lo que sigue asi en el momento del corte. Cada renglon apunta a su ficha.
 * En una semana que ya termino solo entra lo que YA estaba asi al terminar esa semana: un limite que vencio despues, o un
 * bloqueo que empezo despues, no son desvios de esa semana (son de la siguiente).
 */
export function leerParaResumen(l: Lector, lunes: string, domingo: string, corte: string): { renglones: RenglonDeResumen[]; cifras: CifrasDeResumen } {
  const hoy = hoyLocal(corte, l.zona), desde = inicioDelDia(lunes, l.zona), hasta = inicioDelDia(sumarDias(domingo, 1), l.zona);
  const fichas = (donde: string, ...p: unknown[]): FichaLeida[] =>
    l.db.prepare(`SELECT ${COLUMNAS} FROM ficha WHERE espacio_id = ? AND ${donde}`).all(l.espacioId, ...p) as FichaLeida[];
  const de = (f: FichaLeida): string => recortar(f.titulo ?? f.texto_original, 140);
  const renglon = (clase: ClaseDeRenglon, f: FichaLeida, texto: string): RenglonDeResumen =>
    ({ id: `${clase}:${f.id}`, texto, fichaId: f.id, numero: f.numero, decisionId: null, de: 'programa', clase });

  // La semana ya termino: se mira como estaba al terminar (lunes siguiente, 00:00). Si no, como esta ahora.
  const terminada = corte >= hasta, referencia = terminada ? hasta : corte;
  const entroASuEstado = l.db.prepare("SELECT MAX(ocurrido_en) FROM evento WHERE ficha_id = ? AND json_valid(despues) AND json_extract(despues, '$.estado') = ?").pluck();
  const yaEstabaAsi = (f: FichaLeida): boolean => {
    if (!terminada) return true;
    const entro = entroASuEstado.get(f.id, f.estado) as string | null;
    return entro === null || entro < hasta;
  };

  const completadas = fichas("estado = 'completada' AND cerrada_en >= ? AND cerrada_en < ? ORDER BY cerrada_en, numero", desde, hasta);
  const canceladas = fichas("estado = 'cancelada' AND cerrada_en >= ? AND cerrada_en < ? ORDER BY cerrada_en, numero", desde, hasta);
  const vencidas = fichas(`${ABIERTA} AND limite_vigente IS NOT NULL ORDER BY limite_vigente, numero`)
    .filter((f) => estaVencido({ tipo: f.limite_tipo!, valor: f.limite_vigente! }, referencia, l.zona));
  const bloqueadas = fichas(`${ABIERTA} AND estado = 'bloqueada' ORDER BY numero`).filter(yaEstabaAsi);
  const porValidar = fichas(`${ABIERTA} AND estado = 'por_validar' ORDER BY numero`).filter(yaEstabaAsi);
  // Decisiones cuyo dia de evaluar ya llego o llega dentro de la semana. El renglon abre la ficha que la recuerda.
  const decisiones = l.db.prepare(`SELECT d.id, d.numero AS folio, d.decision, d.evaluar_el, f.id AS ficha_id, f.numero AS ficha_numero
    FROM decision d LEFT JOIN ficha f ON f.id = d.ficha_id WHERE d.espacio_id = ? AND d.evaluada_en IS NULL AND d.evaluar_el <= ? ORDER BY d.evaluar_el, d.numero`)
    .all(l.espacioId, domingo) as { id: string; folio: number; decision: string; evaluar_el: string; ficha_id: string | null; ficha_numero: number | null }[];

  const diaDelLimite = (f: FichaLeida): string => (f.limite_tipo === 'dia' ? f.limite_vigente! : hoyLocal(f.limite_vigente!, l.zona));
  const renglones: RenglonDeResumen[] = [
    ...completadas.map((f) => renglon('completada', f, tr.completada(de(f), f.resultado_real ? recortar(f.resultado_real, 200) : null))),
    ...vencidas.map((f) => renglon('vencida', f, tr.vencida(de(f), textoDeDia(diaDelLimite(f), hoy)))),
    ...canceladas.map((f) => renglon('cancelada', f, tr.cancelada(de(f), f.motivo_cierre ? recortar(f.motivo_cierre, 200) : null))),
    ...bloqueadas.map((f) => renglon('bloqueada', f, tr.bloqueada(de(f), f.bloqueo_causa ? recortar(f.bloqueo_causa, 160) : null, f.bloqueo_responsable ? recortar(f.bloqueo_responsable, 80) : null))),
    ...decisiones.map((d): RenglonDeResumen => ({
      id: `decision:${d.id}`, texto: tr.decision(folioDeDecision(d.folio), recortar(d.decision, 140), textoDeDia(d.evaluar_el, hoy), d.evaluar_el <= hoy),
      fichaId: d.ficha_id, numero: d.ficha_numero, decisionId: d.id, de: 'programa', clase: 'decision',
    })),
    ...porValidar.map((f) => renglon('por_validar', f, tr.porValidar(de(f)))),
  ];
  return {
    renglones,
    cifras: { completadas: completadas.length, canceladas: canceladas.length, vencidas: vencidas.length, bloqueadas: bloqueadas.length, porValidar: porValidar.length, decisiones: decisiones.length },
  };
}

const aVersion = (f: FilaInforme): VersionDeInforme => ({ id: f.id, version: f.version, origen: f.origen, corte: f.corte, creadoEn: f.creado_en });
export const aInforme = (f: FilaInforme): InformeSemanal => ({ ...aVersion(f), periodo: f.periodo, contenido: JSON.parse(f.contenido) as ContenidoDeResumen });

/**
 * El resumen de una semana (la de hoy si no se dice otra): su version mas nueva, o la que se pida; todas sus versiones;
 * y las semanas que ya tienen resumen. Sin resumen guardado, informe es null: la pantalla ofrece generarlo.
 */
export function consultarResumenSemanal(l: Lector, ahora: string, semana?: string | null, version?: number | null): ResumenSemanal {
  const hoy = hoyLocal(ahora, l.zona), base = { ahora, hoy, zona: l.zona };
  let s: { lunes: string; domingo: string };
  try { s = semanaQueContiene(semana ?? hoy); } catch { throw new ErrorOperacion('FECHA_INVALIDA'); }
  const comun = { ...base, ...s, esActual: s.lunes === lunesDe(hoy), futura: s.lunes > lunesDe(hoy) };
  if (!hayPlan(l.db)) return { ...comun, disponible: false, informe: null, versiones: [], semanas: [] };
  const filas = l.db.prepare("SELECT * FROM informe WHERE espacio_id = ? AND tipo = 'semanal' AND periodo = ? ORDER BY version DESC").all(l.espacioId, s.lunes) as FilaInforme[];
  const elegida = version === null || version === undefined ? filas[0] : filas.find((f) => f.version === version);
  if (version !== null && version !== undefined && !elegida) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
  const semanas = l.db.prepare("SELECT periodo AS lunes, MAX(version) AS versiones FROM informe WHERE espacio_id = ? AND tipo = 'semanal' GROUP BY periodo ORDER BY periodo DESC LIMIT 26")
    .all(l.espacioId) as { lunes: string; versiones: number }[];
  return { ...comun, disponible: true, informe: elegida ? aInforme(elegida) : null, versiones: filas.map(aVersion), semanas };
}
