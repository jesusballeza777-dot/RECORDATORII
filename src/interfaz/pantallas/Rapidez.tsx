import { useSyncExternalStore } from 'react';
import { TOPE_DE_RAPIDEZ_MS, type Diagnostico, type MedicionDeRapidez } from '../../compartido/tipos';
import { alCambiar, nuevoId } from '../api';
import { textos } from '../textos';

type Origen = MedicionDeRapidez['con'];
interface Estado { ocupado: Origen | null; avance: number; medicion: MedicionDeRapidez | null; falla: string | null }

/**
 * La medición de ejemplo tarda minutos y la persona puede irse a otra pantalla mientras tanto: por eso su estado vive
 * fuera de la tarjeta. Al regresar a Diagnóstico, la barra de avance (o el resultado) sigue ahí.
 */
let estado: Estado = { ocupado: null, avance: 0, medicion: null, falla: null };
const atentos = new Set<() => void>();
const poner = (cambio: Partial<Estado>): void => { estado = { ...estado, ...cambio }; atentos.forEach((f) => f()); };
const suscribir = (f: () => void): (() => void) => { atentos.add(f); return () => { atentos.delete(f); }; };

async function medir(con: Origen): Promise<void> {
  if (estado.ocupado !== null) return;
  poner({ ocupado: con, avance: 0, falla: null });
  // El programa avisa el avance del llenado con «medicion:37».
  const dejarDeOir = alCambiar((c) => {
    const v = c.vistas.find((x) => x.startsWith('medicion:'));
    if (v) poner({ avance: Number(v.slice('medicion:'.length)) });
  });
  try {
    const r = await window.axiom.ordenar<MedicionDeRapidez>('medirRapidez', nuevoId(), { con });
    if (r.ok) poner({ medicion: r.datos, ocupado: null });
    else poner({ falla: r.codigo === 'MEDICION_EN_CURSO' ? textos.rapidez.enCurso : textos.rapidez.fallo, ocupado: null });
  } catch {
    poner({ falla: textos.rapidez.fallo, ocupado: null });
  } finally { dejarDeOir(); }
}

/**
 * H10.3 · Diagnóstico › Rapidez. Mide cuánto tarda la base en entregar los datos de cada pantalla, con los datos propios
 * (solo lee) o con una base aparte de 10,000 pendientes de ejemplo que se borra al terminar.
 */
export function Rapidez({ arranque }: { arranque: Diagnostico['arranque'] | null }) {
  const t = textos.rapidez;
  const { ocupado, avance, medicion, falla } = useSyncExternalStore(suscribir, () => estado);

  const lecturas = medicion ? [...medicion.lecturas].sort((a, b) => b.ms - a.ms) : [];
  const peor = lecturas[0];
  const escala = Math.max(peor?.ms ?? 0, 1);
  return (
    <section className="tarjeta" aria-labelledby="titulo-rapidez" data-prueba="rapidez">
      <h2 id="titulo-rapidez">{t.titulo}</h2>
      <p className="tenue">{t.ayuda}</p>
      {arranque && arranque.hoyMs !== null && <p className="rapidez-arranque" data-prueba="rapidez-arranque">{t.arranque(arranque.hoyMs, arranque.baseMs)}</p>}
      <div className="botones">
        <button type="button" className="boton boton-principal" disabled={ocupado !== null} data-prueba="medir-mis-datos" onClick={() => void medir('mis_datos')}>
          {t.conMisDatos}
        </button>
        <button type="button" className="boton" disabled={ocupado !== null} data-prueba="medir-ficticios" onClick={() => void medir('ficticios')}>
          {t.conFicticios}
        </button>
      </div>
      <p className="tenue rapidez-nota">{t.notaFicticios}</p>
      {ocupado === 'ficticios' && (
        <div className="rapidez-avance" role="status" data-prueba="rapidez-avance">
          <progress max={100} value={avance} aria-label={t.avance(avance)} />
          <span>{t.avance(avance)}</span>
        </div>
      )}
      {falla && <div className="franja franja-roja estado-pedido" role="alert" data-prueba="rapidez-falla"><span>{falla}</span></div>}
      {medicion && peor && ocupado === null && (
        <div data-prueba="rapidez-resultado" data-con={medicion.con}>
          <div className={`franja ${peor.ms < TOPE_DE_RAPIDEZ_MS ? 'franja-verde' : 'franja-ambar'} estado-pedido`} role="status" data-prueba="rapidez-veredicto">
            <span>{peor.ms < TOPE_DE_RAPIDEZ_MS ? t.bien(t.pantallas[peor.pantalla], peor.ms) : t.lento(t.pantallas[peor.pantalla])}</span>
          </div>
          <p className="tenue rapidez-nota" data-prueba="rapidez-volumen">
            {(medicion.con === 'ficticios' ? t.conEjemplo : t.conLosMios)(medicion.fichas, medicion.eventos)}
            {medicion.guardarMs !== null && ` ${t.guardar(medicion.guardarMs)}`}
          </p>
          <table className="rapidez-tabla">
            <caption className="tenue">{t.unidad}</caption>
            <thead>
              <tr><th scope="col">{t.columnaPantalla}</th><th scope="col" className="rapidez-numero">{t.columnaTiempo}</th><td aria-hidden="true" /></tr>
            </thead>
            <tbody>
              {lecturas.map((l) => (
                <tr key={l.pantalla} data-prueba={`rapidez-${l.pantalla}`}>
                  <th scope="row">{t.pantallas[l.pantalla]}</th>
                  <td className="rapidez-numero">{t.milesimas(l.ms)}</td>
                  <td className="rapidez-barra" aria-hidden="true"><span style={{ width: `${Math.max(1, (l.ms / escala) * 100)}%` }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
