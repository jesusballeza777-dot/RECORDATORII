import { useCallback, useEffect, useState } from 'react';
import type { Diagnostico } from '../compartido/tipos';
import { EstadoDelPrograma } from './pantallas/EstadoDelPrograma';
import { textoDeError, textos } from './textos';

export function App() {
  const [diagnostico, setDiagnostico] = useState<Diagnostico | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        {!diagnostico && !error && <p className="tenue">{textos.cargando}</p>}
        {diagnostico && <EstadoDelPrograma d={diagnostico} />}
      </main>
    </div>
  );
}
