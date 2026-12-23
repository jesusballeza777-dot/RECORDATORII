import type { GrupoDeFichas, ListaDeFichas } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

/** Lista simple de fichas: las abiertas ya clasificadas, o las cerradas (Archivo). */
export function Fichas({ grupo, alAbrir }: { grupo: GrupoDeFichas; alAbrir: (fichaId: string) => void }) {
  const t = textos.fichas[grupo];
  const { datos, codigo } = useConsulta<ListaDeFichas>('fichas', { grupo });
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  return (
    <>
      <h1 className="titulo-pantalla">{t.titulo}</h1>
      {datos.fichas.length === 0 && <p className="vacio" data-prueba="fichas-vacia">{t.vacia}</p>}
      <ul className="lista-fichas" data-prueba={`fichas-${grupo}`}>
        {datos.fichas.map((f) => (
          <li key={f.id}>
            <button type="button" className="renglon" onClick={() => alAbrir(f.id)} data-prueba={`ficha-${f.numero}`}>
              <span className="renglon-cabeza">
                <strong>{numeroDeFicha(f.numero)}</strong>
                <span>{f.titulo ?? f.siguienteAccion ?? ''}</span>
                <span className="marca marca-azul">{textos.estados[f.estado]}</span>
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
