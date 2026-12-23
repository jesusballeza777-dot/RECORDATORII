import type { Estado } from './estados';
import { diaValido } from './fechas';

// Proyectos (F04, H04.4): trabajo agrupado con un fin. Reglas puras: no conocen la base ni el reloj.

export const SITUACIONES_DE_PROYECTO = ['activo', 'en_pausa', 'terminado', 'cancelado'] as const;
export type SituacionDeProyecto = (typeof SITUACIONES_DE_PROYECTO)[number];

export interface DatosDeProyecto { nombre: string; alcance: string | null; resultado: string | null; inicio: string | null; fin: string | null }

const esDia = (d: string): boolean => { try { diaValido(d); return true; } catch { return false; } };
const limpio = (t: string | null | undefined): string | null => (t === null || t === undefined || t.trim() === '' ? null : t.trim());
export const proyectoLimpio = (p: { nombre: string; alcance?: string | null | undefined; resultado?: string | null | undefined; inicio?: string | null | undefined; fin?: string | null | undefined }): DatosDeProyecto =>
  ({ nombre: p.nombre.trim().replace(/\s+/g, ' '), alcance: limpio(p.alcance), resultado: limpio(p.resultado), inicio: p.inicio ?? null, fin: p.fin ?? null });

/** Lo que le falta a un proyecto para guardarse. Lista vacia: esta completo. */
export function faltaEnProyecto(p: DatosDeProyecto): string[] {
  const faltas: string[] = [];
  if (p.nombre === '') faltas.push('FALTA_NOMBRE_DE_PROYECTO');
  if ((p.inicio !== null && !esDia(p.inicio)) || (p.fin !== null && !esDia(p.fin))) faltas.push('FECHA_INVALIDA');
  else if (p.inicio !== null && p.fin !== null && p.fin < p.inicio) faltas.push('FIN_ANTES_DE_INICIO');
  return faltas;
}

/** Pausar o cancelar un proyecto pide decir por que. */
export const situacionPideMotivo = (s: SituacionDeProyecto): boolean => s === 'en_pausa' || s === 'cancelado';
/** Terminado o cancelado: el proyecto ya no recibe fichas nuevas. */
export const proyectoCerrado = (s: SituacionDeProyecto): boolean => s === 'terminado' || s === 'cancelado';

// ---------------------------------------------------------------------------
// Tablero: las fichas de un proyecto en columnas, segun su estado.
// ---------------------------------------------------------------------------
export const COLUMNAS_DE_TABLERO = ['por_hacer', 'en_curso', 'en_espera', 'bloqueada', 'por_validar', 'cerrada'] as const;
export type ColumnaDeTablero = (typeof COLUMNAS_DE_TABLERO)[number];

export function columnaDe(estado: Estado): ColumnaDeTablero {
  if (estado === 'bandeja' || estado === 'lista') return 'por_hacer';
  if (estado === 'completada' || estado === 'cancelada') return 'cerrada';
  return estado;
}

export interface CuentaDeFichas { total: number; abiertas: number; completadas: number; canceladas: number; avancePb: number | null }

/**
 * Cuenta fichas SIN repetir: una ficha que llega por varios vinculos (al objetivo, a uno de sus hitos y a su proyecto)
 * cuenta una sola vez (H04.4). El avance son las completadas entre las que no se cancelaron; sin fichas que cuenten, no hay avance.
 */
export function contarFichas(fichas: readonly { id: string; estado: Estado }[]): CuentaDeFichas {
  const unicas = new Map<string, Estado>();
  for (const f of fichas) unicas.set(f.id, f.estado);
  let completadas = 0, canceladas = 0;
  for (const estado of unicas.values()) { if (estado === 'completada') completadas += 1; else if (estado === 'cancelada') canceladas += 1; }
  const total = unicas.size, cuentan = total - canceladas;
  return { total, abiertas: cuentan - completadas, completadas, canceladas, avancePb: cuentan === 0 ? null : Math.floor((completadas * 10_000) / cuentan) };
}
