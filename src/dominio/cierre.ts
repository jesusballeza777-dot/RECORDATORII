// Cierre del dia (H03.7, flujo 7, R09). Sin Electron, sin base, sin reloj.
// Nada se traslada solo: cada ficha abierta del dia recibe una decision y todas se aplican juntas.
import { TRANSICIONES, type Estado } from './estados';

export const DECISIONES_DE_CIERRE = ['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar'] as const;
export type DecisionDeCierre = (typeof DECISIONES_DE_CIERRE)[number];

/** Por que una ficha esta en la lista del cierre. */
export type MotivoEnCierre = 'planeada' | 'atrasada' | 'resultado' | 'bandeja';

/** Que decisiones se ofrecen segun donde esta la ficha. «Dejar visible» siempre se puede. */
export function opcionesDeCierre(estado: Estado): DecisionDeCierre[] {
  const hacia = TRANSICIONES[estado];
  const o: DecisionDeCierre[] = [];
  if (hacia.includes('completada') || hacia.includes('por_validar')) o.push('completar');
  if (estado !== 'bandeja') o.push('reprogramar');                       // lo sin clasificar no tiene dia: primero se clasifica
  if (estado === 'en_espera' || hacia.includes('en_espera')) o.push('delegar');
  if (hacia.includes('cancelada')) o.push('cancelar');
  o.push('dejar');
  return o;
}

export type FaltaEnCierre =
  | { codigo: 'DECISION_REPETIDA'; fichaId: string }
  | { codigo: 'FICHA_FUERA_DEL_CIERRE'; fichaId: string }
  | { codigo: 'FALTAN_DECISIONES'; faltan: string[] };

/** Las decisiones deben cubrir exactamente lo que hay que decidir: una por ficha, sin sobrantes ni faltantes. null = esta bien. */
export function faltaEnDecisiones(pendientes: readonly string[], decididas: readonly string[]): FaltaEnCierre | null {
  const vistas = new Set<string>();
  for (const id of decididas) { if (vistas.has(id)) return { codigo: 'DECISION_REPETIDA', fichaId: id }; vistas.add(id); }
  const esperadas = new Set(pendientes);
  for (const id of decididas) if (!esperadas.has(id)) return { codigo: 'FICHA_FUERA_DEL_CIERRE', fichaId: id };
  const faltan = pendientes.filter((id) => !vistas.has(id));
  return faltan.length > 0 ? { codigo: 'FALTAN_DECISIONES', faltan } : null;
}

export interface RenglonDeFoto { numero: number; titulo: string }
/** La foto del dia: lo que se guarda al cerrar y ya no se reescribe (15.3). */
export interface FotoDelDia {
  fecha: string;
  resultados: (RenglonDeFoto & { orden: number; lograda: boolean })[];   // los tres resultados y si se lograron (arrastre)
  hechas: RenglonDeFoto[];                                               // completadas ese dia, antes del cierre o al cerrar
  movidas: (RenglonDeFoto & { de: string | null; a: string })[];         // reprogramadas: de que dia a que dia
  delegadas: (RenglonDeFoto & { a: string })[];
  canceladas: RenglonDeFoto[];
  abiertas: (RenglonDeFoto & { estado: Estado })[];                      // quedaron visibles, sin cambio
}

/** Flujo 7: «Resumen: hecho, movido, abierto». */
export function resumenDeFoto(f: FotoDelDia): { hecho: number; movido: number; delegado: number; cancelado: number; abierto: number; resultados: number; logrados: number } {
  return {
    hecho: f.hechas.length, movido: f.movidas.length, delegado: f.delegadas.length, cancelado: f.canceladas.length, abierto: f.abiertas.length,
    resultados: f.resultados.length, logrados: f.resultados.filter((r) => r.lograda).length,
  };
}
