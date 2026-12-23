import { sumarDias } from '../../dominio/fechas';
import { textos } from '../textos';

export interface Cuando { dia: string; hora: string }

/** Elige dia y hora. Los botones Hoy y Mañana solo llenan el dia. */
export function ElegirCuando({ id, valor, hoy, alCambiar }: {
  id: string; valor: Cuando; hoy: string; alCambiar: (c: Cuando) => void;
}) {
  const manana = sumarDias(hoy, 1);
  return (
    <div className="fila-campos" data-prueba={id}>
      <div className="campo">
        <label htmlFor={`${id}-dia`}>{textos.fechas.dia}</label>
        <div className="botones">
          <button type="button" className={`chip${valor.dia === hoy ? ' chip-activo' : ''}`} aria-pressed={valor.dia === hoy}
            data-prueba={`${id}-hoy`} onClick={() => alCambiar({ ...valor, dia: hoy })}>{textos.fechas.hoy}</button>
          <button type="button" className={`chip${valor.dia === manana ? ' chip-activo' : ''}`} aria-pressed={valor.dia === manana}
            data-prueba={`${id}-manana`} onClick={() => alCambiar({ ...valor, dia: manana })}>{textos.fechas.manana}</button>
          <input id={`${id}-dia`} type="date" className="entrada entrada-fecha" value={valor.dia} min="2000-01-01" max="2100-12-31"
            data-prueba={`${id}-dia`} onChange={(e) => alCambiar({ ...valor, dia: e.target.value })} />
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-hora`}>{textos.fechas.hora}</label>
        <input id={`${id}-hora`} type="time" className="entrada entrada-hora" value={valor.hora}
          data-prueba={`${id}-hora`} onChange={(e) => alCambiar({ ...valor, hora: e.target.value })} />
      </div>
    </div>
  );
}
