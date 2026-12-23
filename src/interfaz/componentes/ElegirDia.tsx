import { sumarDias } from '../../dominio/fechas';
import { textos } from '../textos';

/** Elige un dia: hoy, mañana u otra fecha. Devuelve AAAA-MM-DD o cadena vacia. */
export function ElegirDia({ id, valor, hoy, alCambiar, etiqueta }: {
  id: string; valor: string; hoy: string; alCambiar: (d: string) => void; etiqueta: string;
}) {
  const manana = sumarDias(hoy, 1);
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="botones">
        <button type="button" className={`chip${valor === hoy ? ' chip-activo' : ''}`} aria-pressed={valor === hoy}
          data-prueba={`${id}-hoy`} onClick={() => alCambiar(hoy)}>{textos.fechas.hoy}</button>
        <button type="button" className={`chip${valor === manana ? ' chip-activo' : ''}`} aria-pressed={valor === manana}
          data-prueba={`${id}-manana`} onClick={() => alCambiar(manana)}>{textos.fechas.manana}</button>
        <input id={id} type="date" className="entrada entrada-fecha" value={valor} min="2000-01-01" max="2100-12-31"
          data-prueba={id} onChange={(e) => alCambiar(e.target.value)} />
      </div>
    </div>
  );
}
