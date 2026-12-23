import { useEffect, useState } from 'react';
import type { Bandeja as DatosBandeja, CentroDeAvisos, Diagnostico as DatosDeDiagnostico } from '../compartido/tipos';
import { alCambiar, nuevoId, ordenar, useConsulta } from './api';
import { CapturaRapida } from './captura/CapturaRapida';
import { useTema } from './tema';
import { Buscador } from './componentes/Buscador';
import { Avisos } from './pantallas/Avisos';
import { Bandeja } from './pantallas/Bandeja';
import { Configuracion } from './pantallas/Configuracion';
import { DetalleDeFicha } from './pantallas/DetalleDeFicha';
import { Diagnostico } from './pantallas/Diagnostico';
import { Fichas } from './pantallas/Fichas';
import { Hoy } from './pantallas/Hoy';
import { Rescate } from './pantallas/Rescate';
import { textos } from './textos';

type Seccion = 'hoy' | 'avisos' | 'bandeja' | 'abiertas' | 'cerradas' | 'configuracion' | 'diagnostico' | 'rescate';
export type Vista =
  | { nombre: Seccion }
  | { nombre: 'ficha'; fichaId: string; desde: Vista };

const INICIO: Vista = { nombre: 'hoy' };

/** La misma pagina sirve a las dos ventanas: la principal y la de captura rapida (#captura). */
export function App() {
  useTema();
  return window.location.hash === '#captura' ? <CapturaRapida /> : <Principal />;
}

function Principal() {
  const [vista, setVista] = useState<Vista>(INICIO);

  useEffect(() => alCambiar((c) => {
    const id = c.fichas[0];
    if (c.vistas.includes('ir:ficha') && id) {
      setVista((actual) => ({ nombre: 'ficha', fichaId: id, desde: actual.nombre === 'ficha' ? actual.desde : actual }));
    }
    if (c.vistas.includes('ir:avisos')) setVista({ nombre: 'avisos' });
  }), []);

  const seccion = vista.nombre === 'ficha' ? vista.desde.nombre : vista.nombre;
  const bandeja = useConsulta<DatosBandeja>('bandeja');
  const avisos = useConsulta<CentroDeAvisos>('avisos');
  // Estado de la base y de la ultima restauracion (14.3, 17.4): se dice arriba de todas las pantallas.
  const diag = useConsulta<DatosDeDiagnostico>('diagnostico').datos;
  const [avisoVisto, setAvisoVisto] = useState(false);
  const sinLectura = diag?.base === 'danada' && !diag.soloLectura;
  useEffect(() => { if (sinLectura) setVista({ nombre: 'rescate' }); }, [sinLectura]);
  const abrirFicha = (fichaId: string): void =>
    setVista((actual) => ({ nombre: 'ficha', fichaId, desde: actual.nombre === 'ficha' ? actual.desde : actual }));
  const boton = (nombre: Seccion, texto: string, cuenta?: number) => (
    <button type="button" className="lateral-boton" data-prueba={`nav-${nombre}`}
      aria-current={seccion === nombre ? 'page' : undefined} onClick={() => setVista({ nombre })}>
      <span>{texto}</span>
      {cuenta !== undefined && cuenta > 0 && <span className="lateral-cuenta" data-prueba={`cuenta-${nombre}`}>{cuenta}</span>}
    </button>
  );
  return (
    <div className="aplicacion">
      <aside className="lateral">
        <div className="lateral-marca">
          <span className="barra-nombre">{textos.programa}</span>
        </div>
        <nav aria-label={textos.nav.principal}>
          {boton('hoy', textos.nav.hoy)}
          {boton('avisos', textos.nav.avisos, avisos.datos?.avisos.length)}
          {boton('bandeja', textos.nav.bandeja, bandeja.datos?.fichas.length)}
          {boton('abiertas', textos.nav.abiertas)}
          {boton('cerradas', textos.nav.cerradas)}
          {boton('configuracion', textos.nav.configuracion)}
          {boton('diagnostico', textos.nav.diagnostico)}
        </nav>
        <button type="button" className="lateral-capturar" data-prueba="nav-capturar"
          onClick={() => void ordenar('abrirCaptura', nuevoId())}>
          {textos.nav.capturar}
        </button>
      </aside>
      <main className="principal">
        <div className="contenido">
          {diag?.base === 'danada' && vista.nombre !== 'rescate' && (
            <div className="franja franja-roja" role="alert" data-prueba="franja-base">
              <span><strong>{textos.rescate.franja}</strong> {diag.soloLectura ? textos.rescate.franjaLectura : textos.rescate.franjaSinLectura}</span>
              <button type="button" className="boton" data-prueba="franja-base-boton" onClick={() => setVista({ nombre: 'rescate' })}>{textos.rescate.boton}</button>
            </div>
          )}
          {diag?.base === 'mas_nueva' && <div className="franja franja-roja" role="alert" data-prueba="franja-base"><span>{textos.rescate.masNueva}</span></div>}
          {diag?.restauracion && !avisoVisto && (
            <div className={`franja ${diag.restauracion === 'aplicada' ? 'franja-verde' : 'franja-roja'}`} role="status" data-prueba="franja-restauracion">
              <span>{diag.restauracion === 'aplicada' ? textos.rescate.restaurado : textos.rescate.noRestaurado}</span>
              <button type="button" className="boton" data-prueba="franja-restauracion-cerrar" onClick={() => setAvisoVisto(true)}>{textos.rescate.entendido}</button>
            </div>
          )}
          {vista.nombre !== 'rescate' && <Buscador alAbrir={abrirFicha} />}
          {vista.nombre === 'rescate' && <Rescate soloLectura={diag?.soloLectura ?? false} />}
          {vista.nombre === 'hoy' && <Hoy alAbrir={abrirFicha} alIr={(nombre) => setVista({ nombre })} />}
          {vista.nombre === 'avisos' && <Avisos alAbrir={abrirFicha} />}
          {vista.nombre === 'bandeja' && <Bandeja alAbrir={abrirFicha} />}
          {(vista.nombre === 'abiertas' || vista.nombre === 'cerradas') && <Fichas grupo={vista.nombre} alAbrir={abrirFicha} />}
          {vista.nombre === 'configuracion' && <Configuracion />}
          {vista.nombre === 'diagnostico' && <Diagnostico />}
          {vista.nombre === 'ficha' && <DetalleDeFicha fichaId={vista.fichaId} alVolver={() => setVista(vista.desde)} />}
        </div>
      </main>
    </div>
  );
}
