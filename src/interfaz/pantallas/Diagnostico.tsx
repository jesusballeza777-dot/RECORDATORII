import type { Diagnostico as Datos } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { textos } from '../textos';
import { EstadoDelPrograma } from './EstadoDelPrograma';
import { PruebaDeAviso } from './PruebaDeAviso';
import { Rapidez } from './Rapidez';
import { RespuestaDeWindows } from './RespuestaDeWindows';

/** Prueba de aviso, lo que respondio Windows y estado del programa. */
export function Diagnostico() {
  const { datos, codigo, recargar } = useConsulta<Datos>('diagnostico');
  return (
    <>
      {codigo && (
        <div className="franja franja-roja" role="alert">
          <span>{textos.errores.sinEstado}</span>
          <button type="button" className="boton" onClick={recargar}>{textos.reintentar}</button>
        </div>
      )}
      {!datos && !codigo && <p className="tenue">{textos.cargando}</p>}
      {datos && <PruebaDeAviso soportado={datos.avisosSoportados} />}
      {datos && <RespuestaDeWindows registro={datos.registro} zona={datos.zona} />}
      {datos && <EstadoDelPrograma d={datos} />}
      <Rapidez arranque={datos?.arranque ?? null} />
      <section className="tarjeta" aria-labelledby="titulo-segundo-plano">
        <h2 id="titulo-segundo-plano">{textos.segundoPlano.titulo}</h2>
        <p className="tenue sin-margen">{textos.segundoPlano.ayuda}</p>
      </section>
    </>
  );
}
