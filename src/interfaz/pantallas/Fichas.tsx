import type { FichaResumen, GrupoDeFichas, ListaDeFichas } from '../../compartido/tipos';
import { cuantosFiltros, type FiltroDeFichas } from '../../dominio/filtros';
import { useConsulta } from '../api';
import { FiltrosDeFichas, pasaElFiltro } from '../fichas/FiltrosDeFichas';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

/** Una tarea del 360 que todavia no tiene folio (R16): mientras no lo tenga, no se cierra. */
const sinFolio = (f: FichaResumen): boolean => f.tarea360 !== null && !f.tarea360.folio;

/**
 * Lista de fichas: las abiertas ya clasificadas (Pendientes) o las cerradas (Archivo), con sus filtros (H03.9).
 * El filtro vive fuera (en App) para que siga puesto al abrir una ficha y volver.
 */
export function Fichas({ grupo, filtro, alFiltrar, alAbrir }: { grupo: GrupoDeFichas; filtro: FiltroDeFichas; alFiltrar: (f: FiltroDeFichas) => void; alAbrir: (fichaId: string) => void }) {
  const t = textos.fichas[grupo];
  const t360 = textos.tarea360;
  const { datos, codigo } = useConsulta<ListaDeFichas>('fichas', { grupo });
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  // El filtro activo siempre se ve; si ya no queda ninguna ficha, sigue a la vista para poder quitarlo.
  const conFiltro = cuantosFiltros(filtro) > 0;
  const fichas = conFiltro ? datos.fichas.filter((f) => pasaElFiltro(datos, f.id, filtro)) : datos.fichas;
  return (
    <>
      <h1 className="titulo-pantalla">{t.titulo}</h1>
      <FiltrosDeFichas grupo={grupo} datos={datos} filtro={filtro} alCambiar={alFiltrar} />
      {datos.fichas.length === 0 && <p className="vacio" data-prueba="fichas-vacia">{t.vacia}</p>}
      {conFiltro && fichas.length === 0 && datos.fichas.length > 0 && <p className="vacio" data-prueba="filtro-vacio">{textos.filtros.nada}</p>}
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
