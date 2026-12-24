import { useEffect } from 'react';
import type { RelojEnCurso } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { numeroDeFicha, textos } from '../textos';

const tt = textos.rendimiento.tiempo;

/**
 * El reloj que corre, a la vista desde cualquier pantalla (H05.3): un reloj olvidado es el error más fácil de cometer.
 * Solo aparece mientras corre. Tocarlo lleva a «Rendimiento · Tiempo», donde se detiene.
 */
export function RelojDelMarco({ alIr }: { alIr: () => void }) {
  const { datos, recargar } = useConsulta<RelojEnCurso>('relojEnCurso');
  useEffect(() => { const r = setInterval(recargar, 30_000); return () => clearInterval(r); }, [recargar]);
  const c = datos?.enCurso;
  if (!c) return null;
  const que = c.ficha ? numeroDeFicha(c.ficha.numero) : tt.categorias[c.categoria];
  return (
    <button type="button" className={`lateral-reloj${c.olvidado ? ' lateral-reloj-olvidado' : ''}`} data-prueba="reloj-en-marco" data-min={c.minutos}
      title={tt.reloj.irAlReloj} onClick={alIr}>
      <span className="reloj-pulso" aria-hidden="true" />
      <span>{tt.reloj.enMarco(tt.duracion(c.minutos), que)}</span>
    </button>
  );
}
