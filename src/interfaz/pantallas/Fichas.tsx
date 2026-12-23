import { useState } from 'react';
import type { FichaResumen, GrupoDeFichas, ListaDeFichas } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

/** Una tarea del 360 que todavia no tiene folio (R16): mientras no lo tenga, no se cierra. */
const sinFolio = (f: FichaResumen): boolean => f.tarea360 !== null && !f.tarea360.folio;

/** Lista simple de fichas: las abiertas ya clasificadas, o las cerradas (Archivo). */
export function Fichas({ grupo, alAbrir }: { grupo: GrupoDeFichas; alAbrir: (fichaId: string) => void }) {
  const t = textos.fichas[grupo];
  const t360 = textos.tarea360;
  const { datos, codigo } = useConsulta<ListaDeFichas>('fichas', { grupo });
  const [solo360, setSolo360] = useState(false);
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const pendientesDeFolio = grupo === 'abiertas' ? datos.fichas.filter(sinFolio).length : 0;
  // El filtro activo siempre se ve; si ya no queda ninguna, sigue a la vista para poder quitarlo.
  const conFiltro = grupo === 'abiertas' && solo360;
  const fichas = conFiltro ? datos.fichas.filter(sinFolio) : datos.fichas;
  return (
    <>
      <h1 className="titulo-pantalla">{t.titulo}</h1>
      {grupo === 'abiertas' && (pendientesDeFolio > 0 || solo360) && (
        <div className="chips" role="group" aria-label={t360.titulo} data-prueba="filtros-fichas">
          <button type="button" className={`chip${!solo360 ? ' chip-activo' : ''}`} aria-pressed={!solo360} onClick={() => setSolo360(false)} data-prueba="filtro-todas">
            {t360.filtroTodas}
          </button>
          <button type="button" className={`chip${solo360 ? ' chip-activo' : ''}`} aria-pressed={solo360} onClick={() => setSolo360(true)} data-prueba="filtro-360">
            {t360.filtro(pendientesDeFolio)}
          </button>
        </div>
      )}
      {datos.fichas.length === 0 && <p className="vacio" data-prueba="fichas-vacia">{t.vacia}</p>}
      {conFiltro && fichas.length === 0 && datos.fichas.length > 0 && <p className="vacio" data-prueba="filtro-vacio">{t360.filtroVacio}</p>}
      <ul className="lista-fichas" data-prueba={`fichas-${grupo}`}>
        {fichas.map((f) => (
          <li key={f.id}>
            <button type="button" className="renglon" onClick={() => alAbrir(f.id)} data-prueba={`ficha-${f.numero}`}>
              <span className="renglon-cabeza">
                <strong>{numeroDeFicha(f.numero)}</strong>
                <span>{f.titulo ?? f.siguienteAccion ?? ''}</span>
                <span className="marca marca-azul">{textos.estados[f.estado]}</span>
                {f.tarea360 && (
                  <span className={`marca ${grupo === 'abiertas' && sinFolio(f) ? 'marca-ambar' : 'marca-azul'}`} data-prueba={`marca-360-${f.numero}`}>
                    {grupo === 'abiertas' && sinFolio(f) ? t360.marcaSinFolio : t360.marcaCon(t360.tipos[f.tarea360.tipo] ?? '')}
                  </span>
                )}
                {grupo === 'abiertas' && f.prontoPagoVence && (
                  <span className={`marca ${f.prontoPagoVence < datos.hoy ? 'marca-rojo' : 'marca-ambar'}`} data-prueba={`marca-pp-${f.numero}`}>{textos.prontoPago.marca(dia(f.prontoPagoVence, datos))}</span>
                )}
                {f.archivadaEn && <span className="marca marca-ambar">{textos.fichas.archivada}</span>}
                {grupo === 'abiertas' && f.planFecha && <span className="tenue sin-margen">{textos.fichas.plan(dia(f.planFecha, datos))}</span>}
                {grupo === 'cerradas' && f.cerradaEn && <span className="tenue sin-margen">{cuando(f.cerradaEn, datos)}</span>}
              </span>
              <span className="renglon-texto">{f.texto}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
