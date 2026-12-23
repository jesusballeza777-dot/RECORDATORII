// Gestiones (R03 a R06 y R12; apartado 5.2). No viene en el apartado 21.

export const RESPUESTAS = ['sin_respuesta', 'acuse', 'promesa'] as const;
export type Respuesta = (typeof RESPUESTAS)[number];

/** R12: dos gestiones seguidas sin respuesta en la misma solicitud proponen escalar. */
export const GESTIONES_PARA_ESCALAR = 2;

/**
 * Registrar una gestión toma tres campos: medio, qué respondió y próxima revisión (11.4).
 * Si lo que respondió fue una fecha, también esa promesa. Devuelve lo que falta, en el orden de la pantalla.
 */
export function faltantesGestion(e: { medio?: string | null; respuesta?: string | null; revision: boolean; promesa: boolean }): string[] {
  const f: string[] = [];
  if (!e.medio) f.push('FALTA_MEDIO');
  if (!e.respuesta) f.push('FALTA_RESPUESTA');
  if (e.respuesta === 'promesa' && !e.promesa) f.push('FALTA_PROMESA');
  if (!e.revision) f.push('FALTA_REVISION');
  return f;
}

/** Cuántas gestiones sin respuesta van seguidas al final. Un acuse o una promesa en medio reinician la cuenta (T47). */
export function sinRespuestaSeguidas(respuestas: readonly Respuesta[]): number {
  let n = 0;
  for (let i = respuestas.length - 1; i >= 0 && respuestas[i] === 'sin_respuesta'; i--) n++;
  return n;
}

/**
 * Las respuestas que cuentan para «sin respuesta»: solo las gestiones posteriores a lo ultimo que esa persona entrego.
 * Quien ya entrego algo si respondio, aunque su entrega se haya devuelto.
 */
export const respuestasDesde = (gestiones: readonly { respuesta: Respuesta; ocurridaEn: string }[], ultimaEntregaEn: string | null): Respuesta[] =>
  gestiones.filter((g) => ultimaEntregaEn === null || g.ocurridaEn > ultimaEntregaEn).map((g) => g.respuesta);

export const sugiereEscalar = (respuestas: readonly Respuesta[], umbral: number = GESTIONES_PARA_ESCALAR): boolean =>
  sinRespuestaSeguidas(respuestas) >= umbral;

/**
 * R05: qué pasa con la promesa vigente cuando llega otra o cuando el reloj la alcanza.
 * Pasó su hora: incumplida. Todavía no: la sustituye la nueva y queda renegociada.
 */
export const destinoDePromesa = (venceEn: string, ahora: string): 'incumplida' | 'renegociada' =>
  (ahora > venceEn ? 'incumplida' : 'renegociada');
