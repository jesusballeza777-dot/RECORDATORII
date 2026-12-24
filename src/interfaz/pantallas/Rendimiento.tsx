import type { ClaveDeIndicador, TipoDePeriodo } from '../../compartido/tipos';
import { Indicadores } from './RendimientoIndicadores';

/**
 * En qué parte de «Rendimiento» se está. Vive en la vista de la aplicación para que, al abrir una ficha y volver,
 * siga el mismo periodo y la misma lista abierta.
 */
export interface LugarDeRendimiento {
  tipo?: TipoDePeriodo; periodo?: string; indicador?: ClaveDeIndicador; grupo?: string;
}

/** F05 · Rendimiento y tiempo. Solo enseña cuentas hechas con lo guardado: no califica personas ni saca un índice global (16.8). */
export function Rendimiento({ lugar, alCambiar, alAbrir }: {
  lugar: LugarDeRendimiento; alCambiar: (lugar: LugarDeRendimiento) => void; alAbrir: (fichaId: string) => void;
}) {
  return <Indicadores lugar={lugar} alCambiar={alCambiar} alAbrirFicha={alAbrir} />;
}
