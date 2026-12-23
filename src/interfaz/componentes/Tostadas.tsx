import { useEffect, useState } from 'react';
import { textos } from '../textos';
import { Icono } from './Iconos';

export const EVENTO_HECHO = 'axiom:hecho';
type Clase = keyof typeof textos.tostadas;
interface Tostada { id: number; clase: Clase }
const DURA_MS = 2600;

/**
 * Pequeña confirmacion que aparece abajo cuando algo se guardo ("¡Completada!"). No pide nada ni estorba:
 * no recibe clics y se va sola. Con "reducir movimiento" en Windows aparece sin animacion.
 */
export function Tostadas() {
  const [lista, setLista] = useState<Tostada[]>([]);
  useEffect(() => {
    let n = 0;
    const alHacer = (e: Event): void => {
      const clase = (e as CustomEvent<string>).detail as Clase;
      if (!(clase in textos.tostadas)) return;
      const id = ++n;
      setLista((l) => [...l.slice(-2), { id, clase }]);
      setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), DURA_MS);
    };
    window.addEventListener(EVENTO_HECHO, alHacer);
    return () => window.removeEventListener(EVENTO_HECHO, alHacer);
  }, []);
  return (
    <div className="tostadas" aria-live="polite" data-prueba="tostadas">
      {lista.map((x) => (
        <div key={x.id} className={`tostada${x.clase === 'completar' ? ' tostada-logro' : ''}`} data-prueba="tostada" data-clase={x.clase}>
          <span className="tostada-marca"><Icono nombre="listo" tamano={16} /></span>
          {textos.tostadas[x.clase]}
        </div>
      ))}
    </div>
  );
}
