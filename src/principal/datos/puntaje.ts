import type { PuntajeDeFicha, ValoracionDeFicha } from '../../compartido/tipos';
import { CRITERIOS, PESOS, SIN_VALORES, VALOR_MAXIMO, ordenarPorPuntaje, puntaje, valoresPuestos, type Valores } from '../../dominio/puntaje';
import { hoyLocal } from '../../dominio/fechas';
import { leerConfiguracion } from './configuracion';
import { ErrorOperacion } from './ejecutar';
import type { Lector } from './consultas';

// F05 · H05.4 Puntaje ponderado opcional (15.4). Solo lee. Apagado: no se mira ninguna valoracion.

interface Fila extends Valores { ficha_id: string; version: number; valorada_en: string }
const COLUMNAS = `ficha_id, version, ${CRITERIOS.join(', ')}, valorada_en`;
const aValores = (f: Fila): Valores => Object.fromEntries(CRITERIOS.map((k) => [k, f[k]])) as Valores;

export const puntajeActivo = (l: Lector): boolean => leerConfiguracion(l.db, l.espacioId).puntaje.activo;

/** Los puntos de cada ficha valorada del espacio. Apagado: null (no se muestra ni se ordena nada). */
export function puntajesDelEspacio(l: Lector): Map<string, PuntajeDeFicha> | null {
  if (!puntajeActivo(l)) return null;
  const filas = l.db.prepare(`SELECT ${COLUMNAS.split(', ').map((c) => `v.${c}`).join(', ')} FROM valoracion v JOIN ficha f ON f.id = v.ficha_id WHERE f.espacio_id = ?`)
    .all(l.espacioId) as Fila[];
  return new Map(filas.map((f) => { const v = aValores(f); return [f.ficha_id, { puntos: puntaje(v), puestos: valoresPuestos(v) }]; }));
}

/** Ordena por puntaje una lista que llega en su orden por fecha (15.4: con datos faltantes manda la fecha). */
export function porPuntaje<T>(lista: readonly T[], idDe: (x: T) => string, puntajes: Map<string, PuntajeDeFicha>): T[] {
  return ordenarPorPuntaje(lista, (x) => puntajes.get(idDe(x))?.puntos ?? null);
}

/** La valoracion de una ficha, con la cuenta renglon por renglon. */
export function consultarValoracion(l: Lector, ahora: string, fichaId: string): ValoracionDeFicha {
  const f = l.db.prepare('SELECT id, estado FROM ficha WHERE id = ? AND espacio_id = ?').get(fichaId, l.espacioId) as { id: string; estado: string } | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  const activo = puntajeActivo(l);
  const fila = activo ? (l.db.prepare(`SELECT ${COLUMNAS} FROM valoracion WHERE ficha_id = ?`).get(fichaId) as Fila | undefined) : undefined;
  const valores = fila ? aValores(fila) : { ...SIN_VALORES };
  return {
    ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona,
    activo, abierta: f.estado !== 'completada' && f.estado !== 'cancelada', version: fila?.version ?? 0, valores,
    puntos: puntaje(valores), puestos: valoresPuestos(valores), valoradaEn: fila?.valorada_en ?? null,
    desglose: CRITERIOS.map((k) => ({ criterio: k, peso: PESOS[k], valor: valores[k], puntos: valores[k] === null ? null : (PESOS[k] * valores[k]) / VALOR_MAXIMO })),
  };
}
