import type { Bitacora, EventoDeBitacora, GrupoDeBitacora, HechoHoy } from '../../compartido/tipos';
import { hoyLocal, inicioDelDia } from '../../dominio/fechas';
import { textoPlano } from '../../dominio/texto';
import type { Lector } from './consultas';
import { aResumen, type FilaFicha } from './filas';

// Bitacora: TODO lo que ha pasado, de todas las fichas, en una sola linea de tiempo.
// Solo lee la tabla "evento", que no se edita ni se borra. No guarda nada nuevo.

export const PAGINA_DE_BITACORA = 60;

/** Cada filtro de la pantalla, dicho como los tipos de evento que muestra. */
const TIPOS: Record<Exclude<GrupoDeBitacora, 'todo'>, string[]> = {
  capturas: ['capturada'],
  cierres: ['completada', 'cancelada', 'reabierta', 'archivada'],
  cambios: ['editada', 'estado', 'limite', 'evidencia', 'configuracion', 'tarea360', 'folio360', 'pronto_pago', 'rutina', 'bloque', 'prioridades', 'cierre', 'medicion_credito', 'meta_credito', 'vista', 'piloto', 'tiempo', 'valoracion'],
  avisos: ['revision', 'aviso', 'aviso_pospuesto', 'aviso_atendido'],
  seguimiento: ['solicitud', 'gestion', 'promesa_incumplida', 'entrega', 'entrega_devuelta', 'entrega_aceptada', 'solicitud_descartada',
    'bloqueada', 'dependencia', 'dependencia_quitada', 'dependencia_liberada'],
  proveedores: ['proveedor', 'contacto', 'taller', 'cobertura', 'condicion', 'retro', 'etapa'],
  notas: ['nota'],
  plan: ['objetivo', 'lectura_objetivo', 'hitos', 'hito', 'proyecto', 'vinculo_plan', 'decision', 'informe', 'escenario', 'cierre_anual'],
};

interface Fila {
  id: number; tipo: string; actor: 'francisco' | 'reloj' | 'sistema'; antes: string | null; despues: string | null;
  motivo: string | null; ocurrido_en: string; ficha_id: string | null; numero: number | null; titulo: string | null; texto_original: string | null;
}
const json = (t: string | null): unknown => (t === null ? null : JSON.parse(t) as unknown);
const comodin = (t: string): string => `%${textoPlano(t).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Busca dentro de lo que se escribio en un movimiento (valor anterior o nuevo), no en el JSON crudo:
 * solo textos, sin identificadores, colores ni valores que son solo una fecha, para que "nombre" o "2027" no devuelvan todo.
 * Un texto que empieza con una fecha ("2027-01-15 junta con...") si se busca.
 */
const EN_VALORES = (columna: string): string => `EXISTS (SELECT 1 FROM json_tree(${columna}) j WHERE j.type = 'text'
  AND coalesce(j.key, '') NOT LIKE '%\\_id' ESCAPE '\\' AND coalesce(j.key, '') <> 'color'
  AND NOT (length(j.value) <= 20 AND j.value GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*')
  AND plano(j.value) LIKE ? ESCAPE '\\')`;

export function consultarBitacora(
  l: Lector, e: { antesDe?: number | undefined; grupo?: GrupoDeBitacora | undefined; texto?: string | undefined }, ahora: string,
): Bitacora {
  const condiciones = ['e.espacio_id = ?', "e.tipo <> 'espacio_creado'"];
  const valores: unknown[] = [l.espacioId];
  const grupo = e.grupo ?? 'todo';
  if (grupo !== 'todo') {
    condiciones.push(`e.tipo IN (${TIPOS[grupo].map(() => '?').join(', ')})`);
    valores.push(...TIPOS[grupo]);
  }
  for (const p of (e.texto ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8)) {
    const numero = /^p?-?(\d+)$/i.exec(p)?.[1];
    condiciones.push(`(plano(coalesce(f.texto_original, '')) LIKE ? ESCAPE '\\' OR plano(coalesce(f.titulo, '')) LIKE ? ESCAPE '\\'
      OR plano(coalesce(e.motivo, '')) LIKE ? ESCAPE '\\' OR ${EN_VALORES('e.despues')} OR ${EN_VALORES('e.antes')}${numero ? ' OR f.numero = ?' : ''})`);
    valores.push(comodin(p), comodin(p), comodin(p), comodin(p), comodin(p));
    if (numero) valores.push(Number(numero));
  }
  const total = l.db.prepare(`SELECT COUNT(*) FROM evento e LEFT JOIN ficha f ON f.id = e.ficha_id WHERE ${condiciones.join(' AND ')}`)
    .pluck().get(...valores) as number;
  if (e.antesDe !== undefined) { condiciones.push('e.id < ?'); valores.push(e.antesDe); }
  const filas = l.db.prepare(`SELECT e.id, e.tipo, e.actor, e.antes, e.despues, e.motivo, e.ocurrido_en,
      f.id AS ficha_id, f.numero, f.titulo, f.texto_original
    FROM evento e LEFT JOIN ficha f ON f.id = e.ficha_id
    WHERE ${condiciones.join(' AND ')} ORDER BY e.id DESC LIMIT ?`).all(...valores, PAGINA_DE_BITACORA + 1) as Fila[];
  const eventos: EventoDeBitacora[] = filas.slice(0, PAGINA_DE_BITACORA).map((x) => ({
    id: x.id, tipo: x.tipo, actor: x.actor, antes: json(x.antes), despues: json(x.despues), motivo: x.motivo, ocurridoEn: x.ocurrido_en,
    ficha: x.ficha_id !== null && x.numero !== null ? { id: x.ficha_id, numero: x.numero, texto: x.titulo ?? x.texto_original ?? '' } : null,
  }));
  return { ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona, eventos, total, hayMas: filas.length > PAGINA_DE_BITACORA };
}

/** Lo que Francisco hizo hoy (dia local): para cerrar el dia viendo el avance, no solo lo que falta. */
export function hechoHoy(l: Lector, hoy: string): HechoHoy {
  const desde = inicioDelDia(hoy, l.zona);
  const cuenta = (tipo: string): number => l.db.prepare(
    "SELECT COUNT(*) FROM evento WHERE espacio_id = ? AND actor = 'francisco' AND tipo = ? AND ocurrido_en >= ?").pluck().get(l.espacioId, tipo, desde) as number;
  const completadas = l.db.prepare(`SELECT f.* FROM ficha f
    WHERE f.espacio_id = ? AND f.estado = 'completada' AND f.cerrada_en >= ? ORDER BY f.cerrada_en DESC`).all(l.espacioId, desde) as FilaFicha[];
  return {
    completadas: completadas.map(aResumen),
    capturadas: cuenta('capturada'),
    movimientos: l.db.prepare(
      "SELECT COUNT(*) FROM evento WHERE espacio_id = ? AND actor = 'francisco' AND ficha_id IS NOT NULL AND ocurrido_en >= ?").pluck().get(l.espacioId, desde) as number,
  };
}
