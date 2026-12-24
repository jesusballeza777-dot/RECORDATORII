import { textoPlano as plano } from '../../dominio/texto';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { textos } from '../textos';

export interface Atajo { teclas: string; que: string }

/**
 * Lista de atajos con buscador (se abre con "?" o F1).
 * (Idea tomada de los programas que se manejan con el teclado: los atajos se descubren, no se memorizan.)
 */
export function AyudaDeAtajos({ atajos, alCerrar }: { atajos: Atajo[]; alCerrar: () => void }) {
  const t = textos.atajos;
  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  // Al abrir, el foco entra al buscador; al cerrar, regresa a donde estaba (H10.4).
  useEffect(() => {
    const antes = document.activeElement;
    campo.current?.focus();
    return () => { if (antes instanceof HTMLElement && antes.isConnected) antes.focus(); };
  }, []);
  /** Mientras la lista está abierta, Tab da vueltas dentro de ella: no se va a los botones que quedaron detrás. */
  function alTeclear(e: KeyboardEvent<HTMLDivElement>): void {
    if (e.key === 'Escape') { e.stopPropagation(); alCerrar(); return; }
    if (e.key !== 'Tab') return;
    const controles = [...(caja.current?.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]') ?? [])].filter((x) => !x.matches(':disabled'));
    const primero = controles[0], ultimo = controles.at(-1);
    if (!primero || !ultimo) return;
    // Tras un clic en el texto, el foco queda en la caja (no en un control): Tab entra al primero o al último, nunca sale.
    if (!controles.includes(document.activeElement as HTMLElement)) { e.preventDefault(); (e.shiftKey ? ultimo : primero).focus(); return; }
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }
  const visibles = atajos.filter((a) => plano(`${a.teclas} ${a.que}`).includes(plano(texto.trim())));
  return (
    <div className="velo" onMouseDown={(e) => { if (e.target === e.currentTarget) alCerrar(); }} data-prueba="atajos">
      <div className="dialogo" role="dialog" aria-modal="true" aria-labelledby="titulo-atajos" ref={caja} tabIndex={-1} onKeyDown={alTeclear}>
        <div className="cabeza-ficha">
          <h2 id="titulo-atajos" className="sin-margen">{t.titulo}</h2>
          <button type="button" className="boton" onClick={alCerrar} data-prueba="atajos-cerrar">{t.cerrar}</button>
        </div>
        <p className="ayuda">{t.ayuda}</p>
        <label className="oculto-visual" htmlFor="atajos-buscar">{t.buscar}</label>
        <input id="atajos-buscar" ref={campo} className="entrada" type="search" value={texto} placeholder={t.buscar} autoComplete="off"
          data-prueba="atajos-buscar" onChange={(e) => setTexto(e.target.value)} />
        <dl className="lista-atajos" data-prueba="atajos-lista">
          {visibles.map((a) => (
            <div key={a.teclas + a.que}>
              <dt><kbd>{a.teclas}</kbd></dt>
              <dd>{a.que}</dd>
            </div>
          ))}
        </dl>
        {visibles.length === 0 && <p className="tenue">{t.nada}</p>}
      </div>
    </div>
  );
}
