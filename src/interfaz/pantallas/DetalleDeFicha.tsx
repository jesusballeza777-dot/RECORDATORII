import type { DetalleFicha } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { numeroDeFicha, textoDeError, textos } from '../textos';

/** Detalle de ficha. En H01.5 solo muestra el texto original; el resto llega en H01.7. */
export function DetalleDeFicha({ fichaId, alVolver }: { fichaId: string; alVolver: () => void }) {
  const { datos, codigo } = useConsulta<DetalleFicha>('ficha', { fichaId });
  const t = textos.ficha;
  return (
    <>
      <div><button type="button" className="enlace" onClick={alVolver}>← {t.volver}</button></div>
      {codigo && <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>}
      {datos && (
        <section className="tarjeta" data-prueba="detalle-ficha">
          <div className="cabeza-ficha">
            <h1>{numeroDeFicha(datos.ficha.numero)}{datos.ficha.titulo ? ` · ${datos.ficha.titulo}` : ''}</h1>
            <span className="marca marca-ambar">{textos.estados[datos.ficha.estado]}</span>
          </div>
          <p className="tenue">{t.capturadaDesde(textos.origenes[datos.ficha.origen])}</p>
          <h2>{t.textoOriginal}</h2>
          <p className="texto-original" data-prueba="texto-original">{datos.ficha.textoOriginal}</p>
        </section>
      )}
    </>
  );
}
