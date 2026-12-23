import { useState } from 'react';
import { MEDIOS, type DetalleFicha, type Medio, type RespuestaDeGestion, type ResultadoGestion, type SolicitudDeFicha } from '../../compartido/tipos';
import { RESPUESTAS } from '../../dominio/gestiones';
import { horaAcordada, type DeQuien, type HoraAcordada } from '../../dominio/solicitudes';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { Fallas } from '../componentes/Fallas';
import { ambasHoras, textosDeFalla } from '../formato';
import { ciudadDe, textos } from '../textos';

const t = textos.gestion;
const VACIO: Cuando = { dia: '', hora: '' };
const completo = (c: Cuando): boolean => c.dia !== '' && c.hora !== '';
const aMedias = (c: Cuando): boolean => (c.dia !== '') !== (c.hora !== '');

/**
 * Registrar una gestión (11.4): tres campos —medio, qué respondió y cuándo volver a preguntar—.
 * Si dio fecha, esa promesa se guarda como versión nueva; la anterior se conserva (R05).
 * La hora prometida por alguien de otra zona pregunta de quién es y se muestra en las dos (R19).
 */
export function FormaDeGestion({ d, s, alTerminar }: { d: DetalleFicha; s: SolicitudDeFicha; alTerminar: () => void }) {
  const [medio, setMedio] = useState<Medio | ''>(s.gestiones[0]?.medio ?? s.medio ?? '');
  const [respuesta, setRespuesta] = useState<RespuestaDeGestion | ''>('');
  const [promesa, setPromesa] = useState<Cuando>(VACIO);
  const otraZona = s.zona !== d.zona;
  const [de, setDe] = useState<DeQuien | null>(otraZona ? null : 'mia');
  const [revision, setRevision] = useState<Cuando>(VACIO);
  const [resumen, setResumen] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();

  let acordada: HoraAcordada | null = null;
  if (respuesta === 'promesa' && de && completo(promesa)) {
    try { acordada = horaAcordada(promesa, de, d.zona, s.zona); } catch { acordada = null; }
  }

  async function guardar(): Promise<void> {
    if (ocupado) return;
    const locales: string[] = [];
    if (respuesta === 'promesa' && aMedias(promesa)) locales.push(t.fallas.promesaIncompleta);
    if (respuesta === 'promesa' && completo(promesa) && de === null) locales.push(t.fallas.deQuien(s.contacto));
    if (aMedias(revision)) locales.push(t.fallas.revisionIncompleta);
    if (locales.length > 0) { setFallas(locales); return; }
    setOcupado(true);
    const r = await ordenar<ResultadoGestion>('registrarGestion', operacionId, {
      fichaId: d.ficha.id, version: d.ficha.version, solicitudId: s.id,
      ...(medio ? { medio } : {}), ...(respuesta ? { respuesta } : {}),
      ...(resumen.trim() ? { resumen } : {}),
      ...(completo(revision) ? { revision } : {}),
      ...(respuesta === 'promesa' && completo(promesa) && de ? { promesa: { cuando: promesa, de } } : {}),
    });
    setOcupado(false);
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alTerminar();
  }

  return (
    <form className="formulario forma-gestion" data-prueba="forma-gestion" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <strong>{t.titulo(s.contacto)}</strong>
      <div className="botones" role="group" aria-label={t.medio}>
        <span className="etiqueta-suave">{t.medio}</span>
        {MEDIOS.map((x) => (
          <button key={x} type="button" className={`chip${medio === x ? ' chip-activo' : ''}`} aria-pressed={medio === x}
            data-prueba={`gestion-medio-${x}`} onClick={() => setMedio(x)}>{textos.medios[x]}</button>
        ))}
      </div>
      <div className="botones" role="group" aria-label={t.respuesta}>
        <span className="etiqueta-suave">{t.respuesta}</span>
        {RESPUESTAS.map((x) => (
          <button key={x} type="button" className={`chip${respuesta === x ? ' chip-activo' : ''}`} aria-pressed={respuesta === x}
            data-prueba={`gestion-${x}`} onClick={() => { setRespuesta(x); setFallas([]); }}>{t.respuestas[x]}</button>
        ))}
      </div>

      {respuesta === 'promesa' && (
        <fieldset className="grupo-campos">
          <legend>{t.promesa}</legend>
          <ElegirCuando id="gestion-promesa" valor={promesa} hoy={d.hoy} alCambiar={setPromesa} />
          {otraZona && (
            <div className="botones" role="group" aria-label={textos.pedir.deQuien} data-prueba="gestion-de-quien">
              <span className="etiqueta-suave">{textos.pedir.deQuien}</span>
              <button type="button" className={`chip${de === 'mia' ? ' chip-activo' : ''}`} aria-pressed={de === 'mia'}
                data-prueba="gestion-hora-mia" onClick={() => setDe('mia')}>{textos.pedir.mia(ciudadDe(d.zona))}</button>
              <button type="button" className={`chip${de === 'contacto' ? ' chip-activo' : ''}`} aria-pressed={de === 'contacto'}
                data-prueba="gestion-hora-suya" onClick={() => setDe('contacto')}>{textos.pedir.suya(s.contacto, ciudadDe(s.zona))}</button>
            </div>
          )}
          {acordada?.distintas && <p className="ambas-horas" data-prueba="gestion-ambas">{ambasHoras(acordada, d.zona, s.zona)}</p>}
        </fieldset>
      )}

      <fieldset className="grupo-campos">
        <legend>{t.revision}</legend>
        <ElegirCuando id="gestion-revision" valor={revision} hoy={d.hoy} alCambiar={setRevision} />
        {acordada && (
          <div className="botones">
            <button type="button" className="chip chip-sugerido" data-prueba="gestion-a-la-hora"
              onClick={() => setRevision({ dia: acordada!.aqui.dia, hora: acordada!.aqui.hora })}>{t.aLaHoraPrometida}</button>
          </div>
        )}
      </fieldset>

      <div className="campo">
        <label htmlFor={`gestion-resumen-${s.id}`}>{t.resumen}</label>
        <input id={`gestion-resumen-${s.id}`} className="entrada" value={resumen} maxLength={2000} placeholder={t.resumenEjemplo}
          data-prueba="gestion-resumen" onChange={(e) => setResumen(e.target.value)} />
      </div>

      <Fallas textos={fallas} prueba="gestion-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="gestion-guardar">{t.guardar}</button>
        <button type="button" className="boton" onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}
