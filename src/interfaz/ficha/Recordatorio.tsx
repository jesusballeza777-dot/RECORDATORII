import { useState } from 'react';
import type { DetalleFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { Fallas } from '../componentes/Fallas';
import { FilaDeAviso } from '../componentes/FilaDeAviso';
import { cuando, cuandoCompleto, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.recordatorio;

/** Recordatorio con fecha y hora (revision manual) y los avisos de la ficha que siguen sin atender. */
export function Recordatorio({ d }: { d: DetalleFicha }) {
  const [abierto, setAbierto] = useState(false);
  const [c, setC] = useState<Cuando>({ dia: '', hora: '' });
  const [fallas, setFallas] = useState<string[]>([]);
  const [yaPaso, setYaPaso] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  const cerrada = d.ficha.estado === 'completada' || d.ficha.estado === 'cancelada';
  const activa = d.revisiones.find((r) => r.motivo === 'manual');

  async function guardar(confirmarPasada: boolean): Promise<void> {
    if (!c.dia || !c.hora) { setFallas([t.falta]); return; }
    const r = await ordenar('programarRevision', operacionId, { fichaId: d.ficha.id, motivo: 'manual', cuando: c, confirmarPasada });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) {
      setYaPaso(r.codigo === 'FECHA_PASADA');
      setFallas(r.codigo === 'FECHA_PASADA' ? [t.yaPaso] : textosDeFalla(r.codigo, r.detalle));
      return;
    }
    setAbierto(false); setC({ dia: '', hora: '' }); setFallas([]); setYaPaso(false);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-recordatorio">
      <h2 id="titulo-recordatorio">{t.titulo}</h2>
      {activa ? (
        <p className="sin-margen" data-prueba="recordatorio-activo">
          <strong title={cuandoCompleto(activa.venceEn, d)}>{t.activo(cuando(activa.venceEn, d))}</strong>{' '}
          {activa.exigible && <span className="marca marca-ambar">{t.yaToco}</span>}
        </p>
      ) : <p className="tenue sin-margen" data-prueba="sin-recordatorio">{t.ninguno}</p>}

      {d.avisos.length > 0 && (
        <>
          <h3 className="subtitulo">{textos.avisos.enFicha}</h3>
          <ul className="lista-avisos" data-prueba="avisos-de-ficha">
            {d.avisos.map((a) => <FilaDeAviso key={a.id} a={a} m={d} />)}
          </ul>
        </>
      )}

      {!cerrada && !abierto && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={() => setAbierto(true)} data-prueba="recordatorio-abrir">
            {activa ? t.cambiar : t.poner}
          </button>
        </div>
      )}
      {abierto && (
        <form className="formulario arriba" onSubmit={(e) => { e.preventDefault(); void guardar(false); }}>
          <ElegirCuando id="rec" valor={c} hoy={d.hoy} alCambiar={(x) => { setC(x); setYaPaso(false); setFallas([]); }} />
          <Fallas textos={fallas} prueba="recordatorio-fallas" />
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="recordatorio-guardar">{t.guardar}</button>
            {yaPaso && <button type="button" className="boton" onClick={() => void guardar(true)} data-prueba="recordatorio-dejar">{t.dejarla}</button>}
            <button type="button" className="boton" onClick={() => { setAbierto(false); setFallas([]); setYaPaso(false); }}>{textos.cancelar}</button>
          </div>
        </form>
      )}
    </section>
  );
}
