import type { ClaveDeEtapa, ClaveDeIndicador, SituacionDeEtapa, TipoDePeriodo } from '../../compartido/tipos';
import { textos } from '../textos';
import { Indicadores } from './RendimientoIndicadores';
import { AvanceDeProveedoresPorEtapa } from './RendimientoProveedores';
import { Tiempo } from './RendimientoTiempo';

export const PESTANAS_DE_RENDIMIENTO = ['indicadores', 'proveedores', 'tiempo'] as const;
export type PestanaDeRendimiento = (typeof PESTANAS_DE_RENDIMIENTO)[number];

/**
 * En qué parte de «Rendimiento» se está. Vive en la vista de la aplicación para que, al abrir una ficha o un proveedor
 * y volver, siga la misma pestaña, el mismo periodo y la misma lista abierta.
 */
export interface LugarDeRendimiento {
  pestana?: PestanaDeRendimiento;
  // Indicadores
  tipo?: TipoDePeriodo; periodo?: string; indicador?: ClaveDeIndicador; grupo?: string;
  // Proveedores: la cifra del resumen que se abrió
  etapa?: ClaveDeEtapa; situacion?: SituacionDeEtapa;
  // Tiempo: el día que se mira (sin día = hoy)
  dia?: string;
}

const t = textos.rendimiento;

/** F05 · Rendimiento y tiempo. Solo enseña cuentas hechas con lo guardado: no califica personas ni saca un índice global (16.8). */
export function Rendimiento({ lugar, alCambiar, alAbrir, alAbrirProveedor }: {
  lugar: LugarDeRendimiento; alCambiar: (lugar: LugarDeRendimiento) => void; alAbrir: (fichaId: string) => void;
  alAbrirProveedor: (proveedorId: string, etapa?: ClaveDeEtapa) => void;
}) {
  const pestana = lugar.pestana ?? 'indicadores';
  return (
    <div className="plan-con-pestanas">
      <div className="plan-pestanas" role="tablist" aria-label={t.verPestana}>
        {PESTANAS_DE_RENDIMIENTO.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={pestana === p} className={`plan-pestana${pestana === p ? ' plan-pestana-activa' : ''}`}
            data-prueba={`rendimiento-pestana-${p}`} onClick={() => alCambiar({ pestana: p })}>{t.pestanas[p]}</button>
        ))}
      </div>
      {pestana === 'tiempo'
        ? <Tiempo lugar={lugar} alCambiar={(x) => alCambiar({ ...x, pestana: 'tiempo' })} alAbrirFicha={alAbrir} />
        : pestana === 'proveedores'
        ? <AvanceDeProveedoresPorEtapa lugar={lugar} alCambiar={(x) => alCambiar({ ...x, pestana: 'proveedores' })} alAbrirProveedor={alAbrirProveedor} />
        : <Indicadores lugar={lugar} alCambiar={(x) => alCambiar({ ...x, pestana: 'indicadores' })} alAbrirFicha={alAbrir} />}
    </div>
  );
}
