import { textoPlano as plano } from '../../dominio/texto';
import { useEffect, useRef, useState } from 'react';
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
  useEffect(() => { campo.current?.focus(); }, []);
  const visibles = atajos.filter((a) => plano(`${a.teclas} ${a.que}`).includes(plano(texto.trim())));
  return (
    <div className="velo" onMouseDown={(e) => { if (e.target === e.currentTarget) alCerrar(); }} data-prueba="atajos">
      <div className="dialogo" role="dialog" aria-modal="true" aria-labelledby="titulo-atajos"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); alCerrar(); } }}>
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
