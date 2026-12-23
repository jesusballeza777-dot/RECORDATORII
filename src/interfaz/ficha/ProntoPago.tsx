import { useEffect, useState } from 'react';
import type { DetalleFicha, ResultadoProntoPago } from '../../compartido/tipos';
import type { Configuracion } from '../../dominio/configuracion';
import { diaDeRevision } from '../../dominio/prontoPago';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { cuando, cuandoCompleto, dia, diaCompleto, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.prontoPago;

/**
 * Pronto pago (5.6, R17): el dia en que se pierde el descuento. AXIOM avisa unos dias habiles antes,
 * a la hora de entrada. No paga ni programa nada: el pago se hace en el 360.
 */
export function ProntoPago({ d }: { d: DetalleFicha }) {
  const f = d.ficha;
  const pp = d.prontoPago;
  const cerrada = f.estado === 'completada' || f.estado === 'cancelada';
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(pp?.vence ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const [id360, renovar360] = useOperacionId();
  const config = useConsulta<Configuracion>('configuracion');

  useEffect(() => { setFecha(pp?.vence ?? ''); setAbierto(false); setFallas([]); }, [f.id, pp?.vence]);

  async function guardar(valor: string | null): Promise<void> {
    if (valor === '') { setFallas([t.faltaFecha]); return; }
    const r = await ordenar<ResultadoProntoPago>('fijarProntoPago', operacionId, { fichaId: f.id, version: f.version, fecha: valor });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setAbierto(false); setFallas([]);
  }
  async function ligarPago(): Promise<void> {
    const r = await ordenar('ligar360', id360, { fichaId: f.id, version: f.version, tipo: 'programar_pago' });
    if (seGuardoOSeGasto(r)) renovar360();
    if (!r.ok) setFallas(textosDeFalla(r.codigo, r.detalle));
  }

  // Antes de guardar se ve que dia avisara: la misma regla que usa el programa (dominio/prontoPago).
  let avisara: string | null = null;
  if (abierto && fecha !== '' && config.datos) {
    try { avisara = diaDeRevision(fecha, config.datos.reglas.diasProntoPago, config.datos.jornada); } catch { avisara = null; }
  }
  if (!pp && cerrada) return null;

  return (
    <section className="tarjeta" aria-labelledby="titulo-pronto-pago" data-prueba="pronto-pago">
      <h2 id="titulo-pronto-pago">{t.titulo}</h2>
      {pp ? (
        <>
          <p className="sin-margen" data-prueba="pp-vence">
            <strong title={diaCompleto(pp.vence)}>{t.sePierde(dia(pp.vence, d))}</strong>{' '}
            {!cerrada && pp.vence < d.hoy && <span className="marca marca-rojo">{t.perdido}</span>}
          </p>
          {!cerrada && (pp.revisionEn
            ? (
              <p className="tenue sin-margen" data-prueba="pp-revision" title={cuandoCompleto(pp.revisionEn, d)}>
                {pp.revisionEn <= d.ahora ? t.yaToca : t.teAviso(cuando(pp.revisionEn, d), pp.diasHabiles)}
              </p>
            )
            : <p className="tenue sin-margen" data-prueba="pp-sin-revision">{t.sinRevision}</p>)}
        </>
      ) : <p className="tenue sin-margen" data-prueba="pp-sin">{t.sin}</p>}
      {!cerrada && !abierto && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={() => setAbierto(true)} data-prueba="pp-abrir">{pp ? t.cambiar : t.fijar}</button>
          {pp && <button type="button" className="enlace" onClick={() => void guardar(null)} data-prueba="pp-quitar">{t.quitar}</button>}
          {pp && !f.tarea360 && <button type="button" className="enlace" onClick={() => void ligarPago()} data-prueba="pp-ligar-360">{t.esDel360}</button>}
        </div>
      )}
      {abierto && (
        <form className="formulario arriba" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(fecha); }}>
          <div className="campo">
            <label htmlFor="pp-fecha">{t.fecha}</label>
            <input id="pp-fecha" type="date" className="entrada entrada-fecha" value={fecha} min={d.hoy} max="2100-12-31" autoFocus
              data-prueba="pp-fecha" onChange={(e) => { setFecha(e.target.value); setFallas([]); }} />
          </div>
          {avisara && (
            <p className="ayuda" data-prueba="pp-avisara">
              {avisara <= d.hoy ? t.avisaraYa : t.avisara(diaCompleto(avisara), config.datos!.jornada.inicio, config.datos!.reglas.diasProntoPago)}
            </p>
          )}
          {fecha !== '' && config.datos && config.datos.jornada.dias.length === 0 && <p className="ayuda" data-prueba="pp-sin-dias">{t.sinDias}</p>}
          <Fallas textos={fallas} prueba="pp-fallas" />
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="pp-guardar">{t.guardar}</button>
            <button type="button" className="boton" onClick={() => { setAbierto(false); setFecha(pp?.vence ?? ''); setFallas([]); }}>{textos.cancelar}</button>
          </div>
        </form>
      )}
      {!abierto && <Fallas textos={fallas} prueba="pp-fallas" />}
    </section>
  );
}
