import { useEffect, useState } from 'react';
import { alCambiar, nuevoId, ordenar } from './api';
import { CapturaRapida } from './captura/CapturaRapida';
import { DetalleDeFicha } from './pantallas/DetalleDeFicha';
import { Diagnostico } from './pantallas/Diagnostico';
import { textos } from './textos';

export type Vista =
  | { nombre: 'diagnostico' }
  | { nombre: 'ficha'; fichaId: string; desde: Vista };

const INICIO: Vista = { nombre: 'diagnostico' };

/** La misma pagina sirve a las dos ventanas: la principal y la de captura rapida (#captura). */
export function App() {
  return window.location.hash === '#captura' ? <CapturaRapida /> : <Principal />;
}

function Principal() {
  const [vista, setVista] = useState<Vista>(INICIO);

  useEffect(() => alCambiar((c) => {
    const id = c.fichas[0];
    if (c.vistas.includes('ir:ficha') && id) {
      setVista((actual) => ({ nombre: 'ficha', fichaId: id, desde: actual.nombre === 'ficha' ? actual.desde : actual }));
    }
  }), []);

  const seccion = vista.nombre === 'ficha' ? vista.desde.nombre : vista.nombre;
  return (
    <div className="aplicacion">
      <aside className="lateral">
        <div className="lateral-marca">
          <span className="barra-nombre">{textos.programa}</span>
        </div>
        <nav aria-label={textos.nav.principal}>
          <button type="button" className="lateral-boton" data-prueba="nav-diagnostico"
            aria-current={seccion === 'diagnostico' ? 'page' : undefined} onClick={() => setVista({ nombre: 'diagnostico' })}>
            {textos.nav.diagnostico}
          </button>
        </nav>
        <button type="button" className="lateral-capturar" data-prueba="nav-capturar"
          onClick={() => void ordenar('abrirCaptura', nuevoId())}>
          {textos.nav.capturar}
        </button>
      </aside>
      <main className="principal">
        <div className="contenido">
          {vista.nombre === 'diagnostico' && <Diagnostico />}
          {vista.nombre === 'ficha' && <DetalleDeFicha fichaId={vista.fichaId} alVolver={() => setVista(vista.desde)} />}
        </div>
      </main>
    </div>
  );
}
