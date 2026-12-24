import type Database from 'better-sqlite3';
import type { DatosDeIndicadores, RenglonDeIndicador } from '../../compartido/tipos';
import type { Estado } from '../../dominio/estados';
import { diasDeUnDiaAOtro, hoyLocal, inicioDelDia, sumarDias } from '../../dominio/fechas';
import {
  armarIndicador, diasDelPeriodo, grupoDeArrastre, grupoDeControl, grupoDeEntrega, grupoDePromesa, grupoDePuntualidad, grupoDeSeguimiento,
  periodoQueContiene, periodoVecino, type Corte, type TipoDePeriodo,
} from '../../dominio/indicadores';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';

// Indicadores del 15.3 (F05, H05.1). Aqui solo se LEE: nada se guarda. Cada cifra viaja con las fichas que la forman.

const hayTabla = (db: Database.Database, nombre: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre) !== undefined;
const tituloDe = (titulo: string | null, texto: string): string => (titulo && titulo.trim() !== '' ? titulo : texto.split('\n')[0]!.slice(0, 120));

interface DeFicha { ficha_id: string; numero: number; titulo: string | null; texto_original: string; estado: Estado }
const FICHA = 'f.id AS ficha_id, f.numero, f.titulo, f.texto_original, f.estado';
const renglon = (id: string, f: DeFicha, x: Partial<Pick<RenglonDeIndicador, 'a' | 'b' | 'contacto' | 'dias' | 'nota'>> = {}): RenglonDeIndicador =>
  ({ id, fichaId: f.ficha_id, numero: f.numero, titulo: tituloDe(f.titulo, f.texto_original), estado: f.estado, a: x.a ?? null, b: x.b ?? null,
    contacto: x.contacto ?? null, dias: x.dias ?? null, nota: x.nota ?? null });

/**
 * Los seis indicadores de una semana (de lunes a domingo) o de un mes, leidos en este instante.
 * Lo que todavia no se decide (una ficha que vence el viernes, vista el miercoles) no entra a la cuenta: va aparte.
 * «Sin control» es una foto de hoy: no depende del periodo.
 */
export function consultarIndicadores(l: Lector, ahora: string, tipo: TipoDePeriodo = 'semana', pedido?: string | null): DatosDeIndicadores {
  const hoy = hoyLocal(ahora, l.zona), actual = periodoQueContiene(tipo, hoy), clave = pedido ?? actual;
  const p = diasDelPeriodo(tipo, clave);
  if (!p) throw new ErrorOperacion('PERIODO_INVALIDO');
  if (clave > actual) throw new ErrorOperacion('PERIODO_FUTURO');
  const c: Corte = { ahora, zona: l.zona };
  const desde = inicioDelDia(p.desde, l.zona), hasta = inicioDelDia(sumarDias(p.hasta, 1), l.zona);

  // 1. Puntualidad. El limite original puede ser un dia o un instante: se prefiltra por texto con un dia de margen y decide la regla.
  const fichas = l.db.prepare(`SELECT ${FICHA}, f.limite_original, f.cerrada_en FROM ficha f
    WHERE f.espacio_id = ? AND f.limite_original IS NOT NULL AND substr(f.limite_original, 1, 10) BETWEEN ? AND ? ORDER BY f.limite_original, f.numero`)
    .all(l.espacioId, sumarDias(p.desde, -1), sumarDias(p.hasta, 1)) as (DeFicha & { limite_original: string; cerrada_en: string | null })[];
  const puntualidad = armarIndicador('puntualidad', fichas.map((f) =>
    [grupoDePuntualidad({ estado: f.estado, limiteOriginal: f.limite_original, cerradaEn: f.cerrada_en }, p, c), renglon(f.ficha_id, f, { a: f.limite_original, b: f.cerrada_en })] as const));

  // 2. Promesas: solo la primera de cada solicitud.
  const promesas = hayTabla(l.db, 'promesa') ? l.db.prepare(`SELECT p.id, p.vence_en, p.resultado, p.resuelta_en, c.nombre AS contacto, ${FICHA}
    FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id JOIN ficha f ON f.id = s.ficha_id JOIN contacto c ON c.id = s.contacto_id
    WHERE f.espacio_id = ? AND p.version = 1 AND p.vence_en >= ? AND p.vence_en < ? ORDER BY p.vence_en, p.id`)
    .all(l.espacioId, desde, hasta) as (DeFicha & { id: string; vence_en: string; resultado: 'vigente' | 'cumplida' | 'incumplida' | 'renegociada'; resuelta_en: string | null; contacto: string })[] : [];
  const cumplidas = armarIndicador('promesas', promesas.map((x) =>
    [grupoDePromesa({ venceEn: x.vence_en, resultado: x.resultado }, p, c), renglon(x.id, x, { a: x.vence_en, b: x.resuelta_en, contacto: x.contacto })] as const));

  // 3. Aceptacion: solo la primera entrega de cada solicitud.
  const entregas = hayTabla(l.db, 'entrega') ? l.db.prepare(`SELECT e.id, e.resultado, e.recibida_en, e.revisada_en, e.motivo, c.nombre AS contacto, ${FICHA}
    FROM entrega e JOIN solicitud s ON s.id = e.solicitud_id JOIN ficha f ON f.id = s.ficha_id JOIN contacto c ON c.id = s.contacto_id
    WHERE f.espacio_id = ? AND e.numero = 1 AND ((e.revisada_en >= ? AND e.revisada_en < ?) OR (e.resultado = 'por_revisar' AND e.recibida_en >= ? AND e.recibida_en < ?))
    ORDER BY COALESCE(e.revisada_en, e.recibida_en), e.id`)
    .all(l.espacioId, desde, hasta, desde, hasta) as (DeFicha & { id: string; resultado: 'por_revisar' | 'aceptada' | 'devuelta'; recibida_en: string; revisada_en: string | null; motivo: string | null; contacto: string })[] : [];
  const aceptacion = armarIndicador('aceptacion', entregas.map((x) =>
    [grupoDeEntrega({ resultado: x.resultado, recibidaEn: x.recibida_en, revisadaEn: x.revisada_en }, p, c),
      renglon(x.id, x, { a: x.revisada_en ?? x.recibida_en, contacto: x.contacto, nota: x.resultado === 'devuelta' ? x.motivo : null })] as const));

  // 4. Seguimiento: las revisiones a las que ya les llego su hora.
  // Cuando llega la entrega, el programa da por atendida la revision de esa persona. Para el indicador eso es «retirada por
  // entrega» (15.3 la excluye): se reconoce porque se resolvio en el mismo instante en que llego o se reviso una entrega suya
  // y nadie le puso una revision nueva en ese instante (una gestion siempre deja la siguiente).
  const conSolicitud = hayTabla(l.db, 'solicitud');
  const situacion = conSolicitud ? `CASE WHEN r.estado = 'atendida' AND r.solicitud_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM entrega e WHERE e.solicitud_id = r.solicitud_id AND (e.recibida_en = r.resuelta_en OR e.revisada_en = r.resuelta_en))
      AND NOT EXISTS (SELECT 1 FROM revision n WHERE n.solicitud_id = r.solicitud_id AND n.creada_en = r.resuelta_en AND n.id <> r.id)
    THEN 'invalidada' ELSE r.estado END` : 'r.estado';
  const revisiones = l.db.prepare(`SELECT r.id, r.motivo, r.vence_en, ${situacion} AS situacion, r.resuelta_en, ${conSolicitud ? 'c.nombre' : 'NULL'} AS contacto, ${FICHA}
    FROM revision r JOIN ficha f ON f.id = r.ficha_id ${conSolicitud ? 'LEFT JOIN solicitud s ON s.id = r.solicitud_id LEFT JOIN contacto c ON c.id = s.contacto_id' : ''}
    WHERE f.espacio_id = ? AND r.vence_en >= ? AND r.vence_en < ? AND r.vence_en <= ? ORDER BY r.vence_en, r.id`)
    .all(l.espacioId, desde, hasta, ahora) as (DeFicha & { id: string; motivo: string; vence_en: string; situacion: 'activa' | 'atendida' | 'sustituida' | 'invalidada'; resuelta_en: string | null; contacto: string | null })[];
  const seguimiento = armarIndicador('seguimiento', revisiones.map((x) =>
    [grupoDeSeguimiento({ venceEn: x.vence_en, estado: x.situacion, resueltaEn: x.resuelta_en }, p, c),
      renglon(x.id, x, { a: x.vence_en, b: x.resuelta_en, contacto: x.contacto, nota: x.motivo })] as const));

  // 5. Arrastre: como estaba cada resultado al terminar su dia. Se lee del historial para que reabrirlo despues no cambie la cuenta.
  const resultados = hayTabla(l.db, 'prioridad_dia') ? l.db.prepare(`SELECT p.fecha, p.orden, f.cerrada_en, ${FICHA}
    FROM prioridad_dia p JOIN ficha f ON f.id = p.ficha_id WHERE p.espacio_id = ? AND p.fecha BETWEEN ? AND ? ORDER BY p.fecha, p.orden`)
    .all(l.espacioId, p.desde, p.hasta) as (DeFicha & { fecha: string; orden: number; cerrada_en: string | null })[] : [];
  const estadoAl = l.db.prepare(`SELECT json_extract(despues, '$.estado') FROM evento
    WHERE ficha_id = ? AND ocurrido_en < ? AND json_valid(despues) AND json_extract(despues, '$.estado') IS NOT NULL ORDER BY id DESC LIMIT 1`).pluck();
  const arrastre = armarIndicador('arrastre', resultados.map((x) => {
    const alTerminar = x.fecha < hoy ? estadoAl.get(x.ficha_id, inicioDelDia(sumarDias(x.fecha, 1), l.zona)) as string | undefined : undefined;
    return [grupoDeArrastre({ fecha: x.fecha, cerradaAlTerminar: alTerminar === 'completada' || alTerminar === 'cancelada' }, p, c),
      renglon(`${x.fecha}:${x.ficha_id}`, x, { a: x.fecha, b: x.cerrada_en })] as const;
  }));

  // 6. Sin control: foto de hoy.
  // Los avisos activos se cuentan en una sola pasada. Preguntar ficha por ficha recorría toda la tabla de avisos cada vez
  // (no hay índice por ficha, y los avisos nunca se borran): con miles de fichas abiertas la pantalla tardaba segundos.
  const avisosActivos = new Map((l.db.prepare(`SELECT a.ficha_id AS id, COUNT(*) AS n FROM aviso a
    WHERE a.estado IN ('pendiente', 'mostrado', 'pospuesto') GROUP BY a.ficha_id`).all() as { id: string; n: number }[]).map((x) => [x.id, x.n]));
  const abiertas = l.db.prepare(`SELECT ${FICHA}, f.siguiente_accion, f.creada_en,
      (SELECT COUNT(*) FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa') AS revisiones
    FROM ficha f WHERE f.espacio_id = ? AND f.estado NOT IN ('completada', 'cancelada') ORDER BY f.creada_en, f.numero`)
    .all(l.espacioId) as (DeFicha & { siguiente_accion: string | null; creada_en: string; revisiones: number })[];
  const sinControl = armarIndicador('sin_control', abiertas.map((f) =>
    [grupoDeControl({ estado: f.estado, siguienteAccion: f.siguiente_accion, revisionesActivas: f.revisiones, avisosActivos: avisosActivos.get(f.ficha_id) ?? 0, creadaEn: f.creada_en }, c),
      renglon(f.ficha_id, f, { a: f.creada_en, dias: Math.max(0, diasDeUnDiaAOtro(hoyLocal(f.creada_en, l.zona), hoy)) })] as const));

  return {
    tipo, periodo: clave, desde: p.desde, hasta: p.hasta, anterior: periodoVecino(tipo, clave, -1), siguiente: clave < actual ? periodoVecino(tipo, clave, 1) : null,
    esActual: clave === actual, hoy, corte: ahora, zona: l.zona,
    indicadores: [puntualidad, cumplidas, aceptacion, seguimiento, arrastre, sinControl],
  };
}
