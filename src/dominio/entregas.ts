// Entregas y validación (5.3, 5.4; R06, R14). No viene en el apartado 21.

export const RESULTADOS_DE_ENTREGA = ['por_revisar', 'aceptada', 'devuelta'] as const;
export type ResultadoDeEntrega = (typeof RESULTADOS_DE_ENTREGA)[number];

export interface CuentaDeSolicitudes {
  /** Personas de las que aún no llega nada (o a las que se les devolvió). */
  abiertas: number;
  /** Entregas que Francisco todavía no revisa. */
  porRevisar: number;
  /** Entregas que ya aceptó. */
  aceptadas: number;
  /** Cuántas respuestas necesita para poder comparar (R14). */
  minimo: number;
}

/**
 * En qué queda una ficha que depende de otras personas (R14):
 * - por_validar: ya llegó el mínimo y hay algo que revisar, o ya no se espera a nadie y hay algo recibido;
 * - en_espera: todavía falta alguien;
 * - sin_pendientes: no queda nadie a quien esperar ni nada recibido.
 */
export function situacionDeEspera(c: CuentaDeSolicitudes): 'en_espera' | 'por_validar' | 'sin_pendientes' {
  const llegaron = c.porRevisar + c.aceptadas;
  if (c.porRevisar > 0 && llegaron >= c.minimo) return 'por_validar';
  if (c.abiertas > 0) return 'en_espera';
  if (llegaron > 0) return 'por_validar';
  return 'sin_pendientes';
}

/** Una entrega a tiempo cumple la promesa aunque después se devuelva; un segundo tarde, ya no (R05, 20.4). */
export const promesaAlEntregar = (venceEn: string, ahora: string): 'cumplida' | 'incumplida' =>
  (ahora > venceEn ? 'incumplida' : 'cumplida');

/** Devolver exige decir qué falta y una fecha nueva: la que prometió o cuándo volver a preguntar (5.3, T07). */
export function faltantesDevolver(e: { motivo?: string | null; promesa: boolean; revision: boolean }): string[] {
  const f: string[] = [];
  if (!e.motivo?.trim()) f.push('FALTA_MOTIVO');
  if (!e.promesa && !e.revision) f.push('FALTA_REVISION');
  return f;
}

/** El mínimo no puede pedir más respuestas que personas quedan (al descartar a una, baja con ella). */
export const minimoAlcanzable = (minimo: number, personas: number): number => Math.max(1, Math.min(minimo, personas));
