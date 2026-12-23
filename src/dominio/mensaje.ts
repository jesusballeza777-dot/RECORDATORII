/**
 * Mensaje sugerido (H02.9): que situacion describe el mensaje y con que tono se propone.
 * Aqui solo se decide el caso; las palabras viven en la interfaz. AXIOM no envia nada.
 */
export const CASOS_DE_MENSAJE = ['primera_vez', 'sin_respuesta', 'recordar_promesa', 'promesa_incumplida', 'falta_algo'] as const;
export type CasoDeMensaje = (typeof CASOS_DE_MENSAJE)[number];
export const TONOS_DE_MENSAJE = ['cordial', 'firme'] as const;
export type TonoDeMensaje = (typeof TONOS_DE_MENSAJE)[number];

export interface DatosParaMensaje {
  /** La promesa mas nueva de esa persona, si la hay. Una retirada ya no cuenta. */
  promesa: { venceEn: string; resultado: 'vigente' | 'cumplida' | 'incumplida' | 'renegociada'; retirada: boolean } | null;
  /** Lo ultimo que entrego, si entrego algo. */
  ultimaEntrega: { resultado: 'por_revisar' | 'aceptada' | 'devuelta' } | null;
  /** Gestiones seguidas sin respuesta. */
  sinRespuesta: number;
}

/** La promesa que sigue diciendo algo: vigente o incumplida, y no retirada. */
export function promesaQueCuenta<P extends NonNullable<DatosParaMensaje['promesa']>>(p: P | null): P | null {
  return p && !p.retirada && (p.resultado === 'vigente' || p.resultado === 'incumplida') ? p : null;
}

/**
 * Lo primero que aplica: no llego lo prometido; lo que llego se devolvio; hay una promesa en pie;
 * no ha contestado; o es la primera vez que se le escribe.
 */
export function casoDeMensaje(d: DatosParaMensaje, ahora: string): CasoDeMensaje {
  const p = promesaQueCuenta(d.promesa);
  if (p && (p.resultado === 'incumplida' || ahora > p.venceEn)) return 'promesa_incumplida';
  if (d.ultimaEntrega?.resultado === 'devuelta') return 'falta_algo';
  if (p) return 'recordar_promesa';
  return d.sinRespuesta > 0 ? 'sin_respuesta' : 'primera_vez';
}

/** Firme cuando ya fallo una promesa o van dos gestiones sin respuesta (R12); cordial en lo demas. */
export function tonoSugerido(d: DatosParaMensaje, ahora: string): TonoDeMensaje {
  return casoDeMensaje(d, ahora) === 'promesa_incumplida' || d.sinRespuesta >= 2 ? 'firme' : 'cordial';
}
