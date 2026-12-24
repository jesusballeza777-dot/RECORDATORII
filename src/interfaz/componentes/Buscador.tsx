import { textoPlano as plano } from '../../dominio/texto';
import { useEffect, useRef, useState } from 'react';
import type { FichaResumen } from '../../compartido/tipos';
import { consultar, nuevoId, ordenar } from '../api';
import { escribiendo } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

/** Algo que se puede hacer desde el buscador sin tocar el raton: ir a una pantalla, capturar, ver los atajos. */
export interface Accion { id: string; texto: string; atajo?: string; hacer: () => void }
type Renglon = { tipo: 'ficha'; ficha: FichaResumen } | { tipo: 'accion'; accion: Accion };

/**
 * Buscador y paleta (11: Ctrl + K en todas las pantallas; tambien "/").
 * Escribir busca fichas por texto o numero y, ademas, pantallas y acciones: "ban" + Enter lleva a la Bandeja.
 * (Idea tomada de las "paletas de comandos": un solo lugar para llegar a todo.)
 */
export function Buscador({ alAbrir, acciones = [] }: { alAbrir: (fichaId: string) => void; acciones?: Accion[] }) {
  const t = textos.buscador;
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<{ de: string; fichas: FichaResumen[] } | null>(null);
  const [marcado, setMarcado] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      const diagonal = e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey && !escribiendo(e);
      if (ctrlK || diagonal) { e.preventDefault(); campo.current?.focus(); campo.current?.select(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  useEffect(() => {
    setMarcado(0);
    if (texto.trim() === '') { setResultados(null); return undefined; }
    let vigente = true;
    const espera = setTimeout(() => {
      void consultar<FichaResumen[]>('buscar', { texto, exacto: false }).then((r) => {
        if (!vigente) return;
        // Si la busqueda falla, se dice y el buscador sigue respondiendo (las acciones siguen disponibles).
        setResultados({ de: texto, fichas: r.ok ? r.datos : [] }); setFalla(r.ok ? null : r.codigo); setMarcado(0);
      });
    }, 150);
    return () => { vigente = false; clearTimeout(espera); };
  }, [texto]);

  const [falla, setFalla] = useState<string | null>(null);
  const buscando = texto.trim() !== '';
  const fichas = buscando ? resultados?.fichas ?? [] : [];
  const coinciden = acciones.filter((a) => plano(a.texto).includes(plano(texto.trim())));
  // Al buscar, primero las fichas (es para lo que mas se usa) y despues las pantallas y acciones.
  const lista: Renglon[] = [...fichas.map((ficha) => ({ tipo: 'ficha' as const, ficha })), ...coinciden.map((accion) => ({ tipo: 'accion' as const, accion }))];
  const pendiente = buscando && resultados?.de !== texto;            // aun no llega la busqueda de lo ultimo tecleado

  const cerrar = (): void => { setTexto(''); setResultados(null); setAbierto(false); campo.current?.blur(); };
  const elegir = (r: Renglon | undefined): void => {
    if (!r) return;
    cerrar();
    if (r.tipo === 'ficha') alAbrir(r.ficha.id); else r.accion.hacer();
  };

  return (
    <div className="buscador" role="search" ref={caja}
      onBlur={(e) => { if (!caja.current?.contains(e.relatedTarget as Node | null)) setAbierto(false); }}>
      <label className="oculto-visual" htmlFor="buscador">{t.etiqueta}</label>
      <input id="buscador" ref={campo} className="entrada" type="search" value={texto} placeholder={t.ejemplo} autoComplete="off"
        data-prueba="buscador" onChange={(e) => { setTexto(e.target.value); setAbierto(true); }} onFocus={() => { setAbierto(true); void ordenar('anotarUso', nuevoId(), { parte: 'buscador' }); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
          if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((i) => Math.min(i + 1, lista.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((i) => Math.max(i - 1, 0)); }
          if (e.key === 'Enter') { e.preventDefault(); if (!pendiente) elegir(lista[marcado]); }
        }} />
      {abierto && (buscando ? resultados !== null : lista.length > 0) && (
        <ul className="resultados" data-prueba="resultados">
          {buscando && !pendiente && falla && <li className="sin-margen resultado-vacio" role="alert" data-prueba="buscador-falla">{textoDeError(falla)}</li>}
          {buscando && !pendiente && !falla && lista.length === 0 && <li className="tenue sin-margen resultado-vacio" data-prueba="sin-resultados">{t.nada}</li>}
          {lista.map((r, i) => (
            <li key={r.tipo === 'ficha' ? r.ficha.id : r.accion.id}>
              {(i === 0 || lista[i - 1]!.tipo !== r.tipo) && (
                <div className="resultado-grupo">{r.tipo === 'ficha' ? textos.paleta.fichas : textos.paleta.acciones}</div>
              )}
              {r.tipo === 'ficha'
                ? (
                  <button type="button" className={`resultado${i === marcado ? ' resultado-marcado' : ''}`} onClick={() => elegir(r)}
                    onMouseEnter={() => setMarcado(i)} data-prueba={`resultado-${r.ficha.numero}`}>
                    <strong>{numeroDeFicha(r.ficha.numero)}</strong>
                    <span className="renglon-texto">{r.ficha.titulo ?? r.ficha.texto}</span>
                    <span className="marca marca-azul">{textos.estados[r.ficha.estado]}</span>
                  </button>
                )
                : (
                  <button type="button" className={`resultado resultado-accion${i === marcado ? ' resultado-marcado' : ''}`} onClick={() => elegir(r)}
                    onMouseEnter={() => setMarcado(i)} data-prueba={`accion-${r.accion.id}`}>
                    <span className="renglon-texto">{r.accion.texto}</span>
                    {r.accion.atajo && <kbd>{r.accion.atajo}</kbd>}
                  </button>
                )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
