import { useState } from 'react';
import type { DetalleFicha, EntregaDeSolicitud, ResultadoEntrega, ResultadoFicha, SolicitudDeFicha } from '../../compartido/tipos';
import { horaAcordada, type DeQuien, type HoraAcordada } from '../../dominio/solicitudes';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { Fallas } from '../componentes/Fallas';
import { ambasHoras, textosDeFalla } from '../formato';
import { ciudadDe, textos } from '../textos';

const t = textos.entrega;
const VACIO: Cuando = { dia: '', hora: '' };
const completo = (c: Cuando): boolean => c.dia !== '' && c.hora !== '';
const aMedias = (c: Cuando): boolean => (c.dia !== '') !== (c.hora !== '');

interface Base { d: DetalleFicha; s: SolicitudDeFicha; alTerminar: () => void }

/** Guarda con la misma clave mientras no cambie lo escrito; un rechazo conserva el formulario (T02). */
function useGuardar<R>(nombre: Parameters<typeof ordenar>[0], alTerminar: () => void) {
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  async function guardar(entrada: object, locales: string[] = []): Promise<void> {
    if (ocupado) return;
    if (locales.length > 0) { setFallas(locales); return; }
    setOcupado(true);
    const r = await ordenar<R>(nombre, operacionId, entrada);
    setOcupado(false);
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alTerminar();
  }
  return { fallas, ocupado, guardar };
}

/** Registrar entrega (14.2): un solo campo, qué llegó. */
export function FormaDeEntrega({ d, s, alTerminar }: Base) {
  const [descripcion, setDescripcion] = useState('');
  const { fallas, ocupado, guardar } = useGuardar<ResultadoEntrega>('registrarEntrega', alTerminar);
  return (
    <form className="formulario forma-gestion" data-prueba="forma-entrega"
      onSubmit={(e) => { e.preventDefault(); void guardar({ fichaId: d.ficha.id, version: d.ficha.version, solicitudId: s.id, ...(descripcion.trim() ? { descripcion } : {}) }); }}>
      <strong>{t.titulo(s.contacto)}</strong>
      <div className="campo">
        <label htmlFor={`entrega-${s.id}`}>{t.descripcion}</label>
        <textarea id={`entrega-${s.id}`} className="entrada" rows={2} maxLength={2000} autoFocus value={descripcion} placeholder={t.ejemplo}
          data-prueba="entrega-descripcion" onChange={(e) => setDescripcion(e.target.value)} />
      </div>
      <Fallas textos={fallas} prueba="entrega-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="entrega-guardar">{t.guardar}</button>
        <button type="button" className="boton" onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}

/** Aceptar (5.3): si queda trabajo propio, la siguiente acción; si no, la ficha queda Por validar. */
export function FormaDeAceptar({ d, s, entrega, alTerminar }: Base & { entrega: EntregaDeSolicitud }) {
  const [siguiente, setSiguiente] = useState('');
  const { fallas, ocupado, guardar } = useGuardar<ResultadoEntrega>('aceptarEntrega', alTerminar);
  return (
    <form className="formulario forma-gestion" data-prueba="forma-aceptar"
      onSubmit={(e) => { e.preventDefault(); void guardar({ fichaId: d.ficha.id, version: d.ficha.version, entregaId: entrega.id, ...(siguiente.trim() ? { siguienteAccion: siguiente } : {}) }); }}>
      <strong>{t.aceptarTitulo(entrega.numero, s.contacto)}</strong>
      <div className="campo">
        <label htmlFor={`aceptar-${entrega.id}`}>{t.quedaTrabajo}</label>
        <input id={`aceptar-${entrega.id}`} className="entrada" maxLength={500} autoFocus value={siguiente} placeholder={t.quedaEjemplo}
          data-prueba="aceptar-siguiente" onChange={(e) => setSiguiente(e.target.value)} />
        <p className="ayuda" data-prueba="aceptar-ayuda">{siguiente.trim() ? t.conTrabajo : t.sinTrabajo}</p>
      </div>
      <Fallas textos={fallas} prueba="aceptar-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="aceptar-guardar">{t.confirmarAceptar}</button>
        <button type="button" className="boton" onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}

/** Devolver (5.3, T07): qué falta y una fecha nueva. La entrega se conserva. */
export function FormaDeDevolver({ d, s, entrega, alTerminar }: Base & { entrega: EntregaDeSolicitud }) {
  const [motivo, setMotivo] = useState('');
  const [promesa, setPromesa] = useState<Cuando>(VACIO);
  const otraZona = s.zona !== d.zona;
  const [de, setDe] = useState<DeQuien | null>(otraZona ? null : 'mia');
  const [revision, setRevision] = useState<Cuando>(VACIO);
  const { fallas, ocupado, guardar } = useGuardar<ResultadoEntrega>('devolver', alTerminar);
  let acordada: HoraAcordada | null = null;
  if (de && completo(promesa)) { try { acordada = horaAcordada(promesa, de, d.zona, s.zona); } catch { acordada = null; } }

  function enviar(): void {
    const locales: string[] = [];
    if (aMedias(promesa)) locales.push(textos.gestion.fallas.promesaIncompleta);
    if (completo(promesa) && de === null) locales.push(textos.gestion.fallas.deQuien(s.contacto));
    if (aMedias(revision)) locales.push(textos.gestion.fallas.revisionIncompleta);
    void guardar({
      fichaId: d.ficha.id, version: d.ficha.version, entregaId: entrega.id, ...(motivo.trim() ? { motivo } : {}),
      ...(completo(promesa) && de ? { promesa: { cuando: promesa, de } } : {}), ...(completo(revision) ? { revision } : {}),
    }, locales);
  }

  return (
    <form className="formulario forma-gestion" data-prueba="forma-devolver" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <strong>{t.devolverTitulo(entrega.numero, s.contacto)}</strong>
      <div className="campo">
        <label htmlFor={`devolver-${entrega.id}`}>{t.queFalta}</label>
        <input id={`devolver-${entrega.id}`} className="entrada" maxLength={500} autoFocus value={motivo} placeholder={t.queFaltaEjemplo}
          data-prueba="devolver-motivo" onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <fieldset className="grupo-campos">
        <legend>{t.nuevaPromesa}</legend>
        <ElegirCuando id="devolver-promesa" valor={promesa} hoy={d.hoy} alCambiar={setPromesa} />
        {otraZona && (
          <div className="botones" role="group" aria-label={textos.pedir.deQuien} data-prueba="devolver-de-quien">
            <span className="etiqueta-suave">{textos.pedir.deQuien}</span>
            <button type="button" className={`chip${de === 'mia' ? ' chip-activo' : ''}`} aria-pressed={de === 'mia'}
              data-prueba="devolver-hora-mia" onClick={() => setDe('mia')}>{textos.pedir.mia(ciudadDe(d.zona))}</button>
            <button type="button" className={`chip${de === 'contacto' ? ' chip-activo' : ''}`} aria-pressed={de === 'contacto'}
              data-prueba="devolver-hora-suya" onClick={() => setDe('contacto')}>{textos.pedir.suya(s.contacto, ciudadDe(s.zona))}</button>
          </div>
        )}
        {acordada?.distintas && <p className="ambas-horas" data-prueba="devolver-ambas">{ambasHoras(acordada, d.zona, s.zona)}</p>}
      </fieldset>
      <fieldset className="grupo-campos">
        <legend>{t.revision}</legend>
        <ElegirCuando id="devolver-revision" valor={revision} hoy={d.hoy} alCambiar={setRevision} />
      </fieldset>
      <Fallas textos={fallas} prueba="devolver-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="devolver-guardar">{t.confirmarDevolver}</button>
        <button type="button" className="boton" onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}

/** Dejar de esperar a alguien (5.4): pide por qué, salvo que ya se aceptó la entrega de otra persona. */
export function FormaDeDescarte({ d, s, alTerminar }: Base) {
  const [motivo, setMotivo] = useState('');
  const otraAceptada = d.solicitudes.some((x) => x.id !== s.id && x.estado === 'aceptada');
  const { fallas, ocupado, guardar } = useGuardar<ResultadoFicha>('descartarSolicitud', alTerminar);
  return (
    <form className="formulario forma-gestion" data-prueba="forma-descartar"
      onSubmit={(e) => { e.preventDefault(); void guardar({ solicitudId: s.id, ...(motivo.trim() ? { motivo } : {}) }); }}>
      <strong>{t.descartarTitulo(s.contacto)}</strong>
      <p className="ayuda">{t.descartarAyuda}</p>
      <div className="campo">
        <label htmlFor={`descartar-${s.id}`}>{otraAceptada ? t.descartarOpcional : t.descartarMotivo}</label>
        <input id={`descartar-${s.id}`} className="entrada" maxLength={500} autoFocus value={motivo}
          data-prueba="descartar-motivo" onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <Fallas textos={fallas} prueba="descartar-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="descartar-guardar">{t.confirmarDescartar}</button>
        <button type="button" className="boton" onClick={alTerminar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}
