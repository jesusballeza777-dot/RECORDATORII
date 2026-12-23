import { useCallback, useEffect, useRef, useState } from 'react';
import { GRUPOS_DE_BITACORA, type Bitacora as Datos, type EventoDeBitacora, type GrupoDeBitacora } from '../../compartido/tipos';
import { horaLocal, hoyLocal } from '../../dominio/fechas';
import { alCambiar, consultar } from '../api';
import { renglonesDeEvento, tituloDeEvento } from '../ficha/Historial';
import { cuandoCompleto, dia, diaCompleto } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.bitacora;
const mayuscula = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);

/**
 * Bitacora: el historial de TODAS las fichas en una sola linea de tiempo, agrupado por dia.
 * (Idea tomada de la "linea de actividad" de los programas de seguimiento: nada de lo trabajado se pierde de vista.)
 * Solo lee: el historial no se edita ni se borra.
 */
export function Bitacora({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const [grupo, setGrupo] = useState<GrupoDeBitacora>('todo');
  const [texto, setTexto] = useState('');
  const [datos, setDatos] = useState<Datos | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const turno = useRef(0);

  /**
   * Pide la primera pagina, o la siguiente si se le pasa desde donde seguir.
   * Con "refrescar" (algo cambio de fondo) lo nuevo se pone arriba y lo ya cargado se conserva.
   */
  const pedir = useCallback((antesDe?: number, refrescar = false) => {
    const mio = ++turno.current;
    const entrada = { grupo, ...(texto.trim() ? { texto: texto.trim() } : {}), ...(antesDe === undefined ? {} : { antesDe }) };
    void consultar<Datos>('bitacora', entrada).then((r) => {
      if (mio !== turno.current) return;
      if (!r.ok) { setCodigo(r.codigo); return; }
      setCodigo(null);
      setDatos((previo) => {
        if (!previo) return r.datos;
        if (antesDe !== undefined) return { ...r.datos, eventos: [...previo.eventos, ...r.datos.eventos] };
        if (!refrescar || previo.eventos.length <= r.datos.eventos.length) return r.datos;
        const primero = previo.eventos[0]!.id;
        const nuevos = r.datos.eventos.filter((e) => e.id > primero);
        // Si TODO lo que llego es nuevo, entre lo cargado y lo nuevo hay un hueco: se empieza de nuevo.
        return nuevos.length === r.datos.eventos.length ? r.datos : { ...r.datos, eventos: [...nuevos, ...previo.eventos], hayMas: previo.hayMas };
      });
    });
  }, [grupo, texto]);

  useEffect(() => {
    const espera = setTimeout(() => pedir(), 150);
    const soltar = alCambiar((c) => { if (c.vistas.includes('*') || c.fichas.length > 0) pedir(undefined, true); });
    return () => { clearTimeout(espera); soltar(); };
  }, [pedir]);

  // Los eventos llegan del mas nuevo al mas viejo: se agrupan por dia local conservando ese orden.
  const dias: { dia: string; eventos: EventoDeBitacora[] }[] = [];
  for (const e of datos?.eventos ?? []) {
    const d = hoyLocal(e.ocurridoEn, datos!.zona);
    if (dias.at(-1)?.dia === d) dias.at(-1)!.eventos.push(e); else dias.push({ dia: d, eventos: [e] });
  }
  const sinFiltro = grupo === 'todo' && texto.trim() === '';

  return (
    <>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="titulo-bitacora">{t.titulo}</h1>
        {datos && <span className="tenue sin-margen" data-prueba="bitacora-cuenta">{t.cuenta(datos.total)}</span>}
      </div>
      <p className="ayuda">{t.ayuda}</p>

      <div className="bitacora-filtros">
        <fieldset className="chips">
          <legend className="oculto-visual">{t.filtrar}</legend>
          {GRUPOS_DE_BITACORA.map((g) => (
            <label key={g} className={`chip${grupo === g ? ' chip-activo' : ''}`} data-prueba={`bitacora-grupo-${g}`}>
              <input type="radio" name="grupo-bitacora" value={g} checked={grupo === g} onChange={() => setGrupo(g)} />
              {t.grupos[g]}
            </label>
          ))}
        </fieldset>
        <label className="oculto-visual" htmlFor="bitacora-texto">{t.buscar}</label>
        <input id="bitacora-texto" className="entrada" type="search" value={texto} placeholder={t.ejemplo} maxLength={200} autoComplete="off"
          data-prueba="bitacora-texto" onChange={(e) => setTexto(e.target.value)} />
      </div>

      {codigo && <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>}
      {!datos && !codigo && <p className="tenue">{textos.cargando}</p>}
      {datos && datos.eventos.length === 0 && <p className="vacio" data-prueba="bitacora-vacia">{sinFiltro ? t.vacia : t.nada}</p>}

      {datos && dias.map((d) => (
        <section key={d.dia} className="bitacora-dia" aria-label={diaCompleto(d.dia)} data-prueba={`bitacora-dia-${d.dia}`}>
          <h2 className="bitacora-fecha">
            <span>{mayuscula(dia(d.dia, datos))}</span>
            <span className="tenue sin-margen">{diaCompleto(d.dia)}</span>
            <span className="bitacora-conteo">{d.eventos.length}</span>
          </h2>
          <ol className="linea-de-tiempo linea-bitacora" data-prueba="bitacora-eventos">
            {d.eventos.map((e) => (
              <li key={e.id} data-tipo={e.tipo}>
                <time dateTime={e.ocurridoEn} title={cuandoCompleto(e.ocurridoEn, datos)}>{horaLocal(e.ocurridoEn, datos.zona)}</time>
                <div>
                  {e.ficha
                    ? (
                      <button type="button" className="bitacora-ficha" onClick={() => alAbrir(e.ficha!.id)} data-prueba={`bitacora-ficha-${e.ficha.numero}`}>
                        <strong>{numeroDeFicha(e.ficha.numero)}</strong>
                        <span className="renglon-texto">{e.ficha.texto}</span>
                      </button>
                    )
                    : <span className="marca marca-azul">{t.delPrograma}</span>}
                  <div>
                    <strong>{tituloDeEvento(e)}</strong>
                    {e.actor !== 'francisco' && <span className="tenue sin-margen"> · {textos.historial.actores[e.actor]}</span>}
                  </div>
                  {renglonesDeEvento(e, datos).map((r) => <div key={r} className="cambio">{r}</div>)}
                  {e.motivo && e.tipo !== 'completada' && <div className="cambio">{textos.historial.motivo}: «{e.motivo}»</div>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {datos?.hayMas && (
        <div className="botones">
          <button type="button" className="boton" data-prueba="bitacora-mas" onClick={() => pedir(datos.eventos.at(-1)!.id)}>{t.verMas}</button>
        </div>
      )}
    </>
  );
}
