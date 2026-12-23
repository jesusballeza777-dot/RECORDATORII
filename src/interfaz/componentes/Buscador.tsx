import { useEffect, useRef, useState } from 'react';
import type { FichaResumen } from '../../compartido/tipos';
import { consultar } from '../api';
import { numeroDeFicha, textos } from '../textos';

/** Buscador por texto o numero de ficha (11: Ctrl + K en todas las pantallas). */
export function Buscador({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const t = textos.buscador;
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<FichaResumen[] | null>(null);
  const [marcado, setMarcado] = useState(0);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); campo.current?.focus(); campo.current?.select(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  useEffect(() => {
    if (texto.trim() === '') { setResultados(null); return undefined; }
    let vigente = true;
    const espera = setTimeout(() => {
      void consultar<FichaResumen[]>('buscar', { texto, exacto: false }).then((r) => {
        if (vigente && r.ok) { setResultados(r.datos); setMarcado(0); }
      });
    }, 150);
    return () => { vigente = false; clearTimeout(espera); };
  }, [texto]);

  const abrir = (f: FichaResumen | undefined): void => {
    if (!f) return;
    setTexto(''); setResultados(null); campo.current?.blur();
    alAbrir(f.id);
  };

  return (
    <div className="buscador" role="search">
      <label className="oculto-visual" htmlFor="buscador">{t.etiqueta}</label>
      <input id="buscador" ref={campo} className="entrada" type="search" value={texto} placeholder={t.ejemplo} autoComplete="off"
        data-prueba="buscador" onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { setTexto(''); setResultados(null); e.currentTarget.blur(); }
          if (e.key === 'ArrowDown' && resultados) { e.preventDefault(); setMarcado((i) => Math.min(i + 1, resultados.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((i) => Math.max(i - 1, 0)); }
          if (e.key === 'Enter') { e.preventDefault(); abrir(resultados?.[marcado]); }
        }} />
      {resultados && (
        <ul className="resultados" data-prueba="resultados">
          {resultados.length === 0 && <li className="tenue sin-margen resultado-vacio" data-prueba="sin-resultados">{t.nada}</li>}
          {resultados.map((f, i) => (
            <li key={f.id}>
              <button type="button" className={`resultado${i === marcado ? ' resultado-marcado' : ''}`} onClick={() => abrir(f)}
                onMouseEnter={() => setMarcado(i)} data-prueba={`resultado-${f.numero}`}>
                <strong>{numeroDeFicha(f.numero)}</strong>
                <span className="renglon-texto">{f.titulo ?? f.texto}</span>
                <span className="marca marca-azul">{textos.estados[f.estado]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
