import { useCallback, useEffect, useState } from 'react';
import type { Diagnostico } from '../compartido/tipos';
import { EstadoDelPrograma } from './pantallas/EstadoDelPrograma';
import { PruebaDeAviso } from './pantallas/PruebaDeAviso';
import { RespuestaDeWindows } from './pantallas/RespuestaDeWindows';
import { textoDeError, textos } from './textos';

export function App() {
  const [diagnostico, setDiagnostico] = useState<Diagnostico | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturaPedida, setCapturaPedida] = useState(false);

  const cargar = useCallback(async () => {
    const r = await window.axiom.consultar<Diagnostico>('diagnostico', undefined);
    if (r.ok) {
      setDiagnostico(r.datos);
      setError(null);
    } else {
      setError(textoDeError(r.codigo));
    }
  }, []);

  useEffect(() => {
    void cargar();
    return window.axiom.alCambiar((cambio) => {
      if (cambio.vistas.includes('diagnostico')) void cargar();
      if (cambio.vistas.includes('captura')) setCapturaPedida(true);
    });
  }, [cargar]);

  return (
    <div className="marco">
      <header className="barra">
        <span className="barra-nombre">{textos.programa}</span>
        {diagnostico && <span className="barra-version">{diagnostico.version}</span>}
      </header>
      <main className="contenido">
        {error && (
          <div className="franja franja-roja" role="alert">
            <span>{textos.errores.sinEstado}</span>
            <button type="button" className="boton" onClick={() => void cargar()}>
              {textos.reintentar}
            </button>
          </div>
        )}
        {capturaPedida && (
          <div className="franja franja-azul" role="status" data-prueba="captura-pendiente">
            <span>{textos.captura.pendiente}</span>
            <button type="button" className="boton" onClick={() => setCapturaPedida(false)}>
              {textos.captura.cerrar}
            </button>
          </div>
        )}
        {!diagnostico && !error && <p className="tenue">{textos.cargando}</p>}
        {diagnostico && <PruebaDeAviso soportado={diagnostico.avisosSoportados} />}
        {diagnostico && <RespuestaDeWindows registro={diagnostico.registro} zona={diagnostico.zona} />}
        {diagnostico && <EstadoDelPrograma d={diagnostico} />}
        <section className="tarjeta" aria-labelledby="titulo-segundo-plano">
          <h2 id="titulo-segundo-plano">{textos.segundoPlano.titulo}</h2>
          <p className="tenue sin-margen">{textos.segundoPlano.ayuda}</p>
        </section>
      </main>
    </div>
  );
}
