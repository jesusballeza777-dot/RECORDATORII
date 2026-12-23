// Codigo de referencia del apartado 21.7, sin cambios.
export const ETAPAS = ['acercamiento', 'credito', 'lista_precios',
  'descuento_volumen', 'descuento_pronto_pago', 'contrato'] as const;
export type Etapa = typeof ETAPAS[number];
export type Situacion = 'sin_iniciar' | 'en_negociacion' | 'lograda' | 'detenida' | 'no_aplica';

/** Etapas que impiden firmar el contrato. */
export const pendientesParaContrato = (s: Record<Etapa, Situacion>): Etapa[] =>
  ETAPAS.filter((e) => e !== 'contrato' && s[e] !== 'lograda' && s[e] !== 'no_aplica');

export function faltantesEtapa(e: Etapa, a: Situacion, s: Record<Etapa, Situacion>,
  d: { evidencia: boolean; motivo?: string | null }): string[] {
  const f: string[] = [];
  if (a === 'lograda' && !d.evidencia) f.push('FALTA_EVIDENCIA');
  if ((a === 'no_aplica' || a === 'detenida') && !d.motivo) f.push('FALTA_MOTIVO');
  if (e === 'acercamiento' && a === 'no_aplica') f.push('ETAPA_OBLIGATORIA');
  if (e === 'contrato' && a === 'lograda')
    for (const x of pendientesParaContrato(s)) f.push(`ETAPA_PENDIENTE:${x}`);
  return f;
}

/** true si agregar "ficha depende de previa" cierra un ciclo. */
export function creaCiclo(ficha: string, previa: string, deps: Map<string, string[]>): boolean {
  const vistos = new Set<string>(); const pila = [previa];
  while (pila.length) {
    const x = pila.pop()!;
    if (x === ficha) return true;
    if (!vistos.has(x)) { vistos.add(x); pila.push(...(deps.get(x) ?? [])); }
  }
  return false;
}
