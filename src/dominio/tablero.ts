import { ETAPAS, type Etapa, type Situacion } from './expediente';
import type { Estado } from './estados';
import { estaVencido } from './fechas';

// Tablero de proveedores (11.6). Sin Electron, base ni React: recibe la hora como parametro.

/**
 * En que columnas aparece un proveedor: en cada etapa que tenga en negociacion o detenida.
 * Si no tiene ninguna, en la primera sin resolver. Si ya resolvio todas, en la ultima (decision L103).
 */
export function columnasDe(s: Record<Etapa, Situacion>): Etapa[] {
  const activas = ETAPAS.filter((e) => s[e] === 'en_negociacion' || s[e] === 'detenida');
  if (activas.length > 0) return activas;
  return [ETAPAS.find((e) => s[e] === 'sin_iniciar') ?? 'contrato'];
}

/** Lo que el tablero necesita saber de una ficha abierta del proveedor. */
export interface FichaEnTablero {
  estado: Estado; limite: { tipo: 'instante' | 'dia'; valor: string } | null; revision: string | null;
}
export type Senal = { clase: 'vencida' } | { clase: 'por_validar' } | { clase: 'revisar'; cuando: string };

/**
 * La señal que se ve en la tarjeta sin abrir el expediente, de la mas urgente a la menos:
 * un limite vencido, algo por validar, o la revision mas cercana. null = nada que señalar.
 */
export function senalDe(fichas: FichaEnTablero[], ahora: string, zona: string): Senal | null {
  if (fichas.some((f) => f.limite !== null && estaVencido(f.limite, ahora, zona))) return { clase: 'vencida' };
  if (fichas.some((f) => f.estado === 'por_validar')) return { clase: 'por_validar' };
  const revisiones = fichas.map((f) => f.revision).filter((r): r is string => r !== null).sort();
  return revisiones[0] === undefined ? null : { clase: 'revisar', cuando: revisiones[0] };
}
