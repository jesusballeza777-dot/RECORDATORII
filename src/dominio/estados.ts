// Codigo de referencia del apartado 21.4. Matriz 6.2 y requisitos 6.3.
export type Estado = 'bandeja' | 'lista' | 'en_curso' | 'en_espera' | 'bloqueada'
  | 'por_validar' | 'completada' | 'cancelada';

export const TRANSICIONES: Record<Estado, readonly Estado[]> = {
  bandeja:     ['lista', 'en_espera', 'bloqueada', 'completada', 'cancelada'],
  lista:       ['en_curso', 'en_espera', 'bloqueada', 'por_validar', 'completada', 'cancelada'],
  en_curso:    ['lista', 'en_espera', 'bloqueada', 'por_validar', 'completada', 'cancelada'],
  en_espera:   ['por_validar', 'lista', 'bloqueada', 'cancelada'],
  bloqueada:   ['lista', 'en_curso', 'en_espera', 'cancelada'],
  por_validar: ['completada', 'en_espera', 'en_curso', 'lista', 'cancelada'],
  completada:  ['lista'],
  cancelada:   ['lista'],
};

export interface Contexto {
  requiereValidacion: boolean;
  requiereEvidencia: boolean;
  tieneEvidencia: boolean;
  siguienteAccion?: string | null;
  planFecha?: string | null;
  tieneRevisionActiva?: boolean;
  /** Extension de AXIOM: un recordatorio propio de la ficha (no el seguimiento de una solicitud ni la revision de un bloqueo). */
  tieneRecordatorio?: boolean;
  tieneSolicitud?: boolean;
  bloqueoCausa?: string | null;
  bloqueoResponsable?: string | null;
  tieneEntregaPorRevisar?: boolean;
  motivo?: string | null;
  tarea360Tipo?: string | null;
  tarea360Folio?: string | null;
  tarea360Fecha?: string | null;
}

/** Devuelve la lista de lo que falta. Vacia = se permite el cambio. */
export function faltantes(de: Estado, a: Estado, c: Contexto): string[] {
  if (!TRANSICIONES[de].includes(a)) return ['TRANSICION_NO_PERMITIDA'];
  const f: string[] = [];
  const falta = (v: unknown, codigo: string) => { if (!v) f.push(codigo); };
  const reapertura = de === 'completada' || de === 'cancelada';

  if (a === 'lista') {
    falta(c.siguienteAccion, 'FALTA_SIGUIENTE_ACCION');
    // 6.3: Lista necesita su propia fecha. El «volver a preguntar» de una solicitud no cuenta: se va cuando esa persona entrega o se descarta.
    falta(c.planFecha || (c.tieneRecordatorio ?? c.tieneRevisionActiva), 'FALTA_FECHA');
    if (reapertura) falta(c.motivo, 'FALTA_MOTIVO');
  }
  if (a === 'en_espera') {
    falta(c.tieneSolicitud, 'FALTA_SOLICITUD');
    falta(c.tieneRevisionActiva, 'FALTA_REVISION');
  }
  if (a === 'bloqueada') {
    falta(c.bloqueoCausa, 'FALTA_CAUSA');
    falta(c.bloqueoResponsable, 'FALTA_RESPONSABLE');
    falta(c.tieneRevisionActiva, 'FALTA_REVISION');
  }
  // R06: de En espera solo se sale a Por validar con una entrega; la evidencia propia vale para el trabajo propio.
  if (a === 'por_validar') falta(c.tieneEntregaPorRevisar || (de !== 'en_espera' && c.tieneEvidencia), 'FALTA_ENTREGA');
  if (a === 'cancelada') falta(c.motivo, 'FALTA_MOTIVO');
  if (a === 'completada') {
    if (c.requiereValidacion && de !== 'por_validar') f.push('DEBE_VALIDARSE');
    if (c.requiereEvidencia) falta(c.tieneEvidencia, 'FALTA_EVIDENCIA');
    if (c.tarea360Tipo) {
      falta(c.tarea360Folio, 'FALTA_FOLIO_360');
      falta(c.tarea360Fecha, 'FALTA_FECHA_360');
    }
  }
  return f;
}

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.4) ---

export const ESTADOS_CERRADOS: readonly Estado[] = ['completada', 'cancelada'];
export const estaCerrada = (e: Estado): boolean => ESTADOS_CERRADOS.includes(e);
