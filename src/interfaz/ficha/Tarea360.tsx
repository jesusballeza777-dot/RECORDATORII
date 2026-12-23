import { useEffect, useRef, useState } from 'react';
import { TAREAS_360, type DetalleFicha, type ResultadoFicha, type Tarea360 as Tipo } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { dia, diaCompleto, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.tarea360;
/** Estados desde los que la matriz 6.2 deja completar directo. */
const SE_COMPLETA = ['bandeja', 'lista', 'en_curso', 'por_validar'];

/**
 * Tarea del sistema 360 (5.5, R16). AXIOM no se conecta al 360: Francisco hace la tarea alla y aqui
 * anota el folio y el dia. Sin folio la ficha no se cierra.
 */
export function Tarea360({ d, pedirFoco }: { d: DetalleFicha; pedirFoco: number }) {
  const f = d.ficha;
  const liga = f.tarea360;
  const cerrada = f.estado === 'completada' || f.estado === 'cancelada';
  const [eligiendo, setEligiendo] = useState(false);
  const [tipo, setTipo] = useState<Tipo | null>(liga?.tipo ?? null);
  const [folio, setFolio] = useState(liga?.folio ?? '');
  const [fecha, setFecha] = useState(liga?.fecha ?? d.hoy);              // 14.3: «Proponer hoy»
  const [fallas, setFallas] = useState<string[]>([]);
  const [idTipo, renovarTipo] = useOperacionId();
  const [idFolio, renovarFolio] = useOperacionId();
  const [idCierre, renovarCierre] = useOperacionId();
  const campo = useRef<HTMLInputElement>(null);

  // Lo guardado manda: al cambiar en la base, el formulario vuelve a mostrarlo.
  useEffect(() => {
    setTipo(liga?.tipo ?? null); setFolio(liga?.folio ?? ''); setFecha(liga?.fecha ?? d.hoy); setEligiendo(false); setFallas([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.id, liga?.tipo, liga?.folio, liga?.fecha]);
  // «Anotar folio» de un cierre rechazado trae el cursor aqui (14.3: enfocar el campo).
  useEffect(() => { if (pedirFoco > 0) { campo.current?.focus(); campo.current?.scrollIntoView({ block: 'center' }); } }, [pedirFoco]);

  async function ligar(nuevo: Tipo | null): Promise<void> {
    const r = await ordenar<ResultadoFicha>('ligar360', idTipo, { fichaId: f.id, version: f.version, tipo: nuevo });
    if (seGuardoOSeGasto(r)) renovarTipo();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setEligiendo(false); setFallas([]);
  }

  async function guardar(como: 'folio' | 'sin_folio' | 'completar'): Promise<void> {
    const faltan = [...(como !== 'sin_folio' && folio.trim() === '' ? [t.faltaFolio] : []), ...(fecha === '' ? [t.faltaFecha] : [])];
    if (faltan.length > 0) { setFallas(faltan); if (como !== 'sin_folio' && folio.trim() === '') campo.current?.focus(); return; }
    const r = await ordenar<ResultadoFicha>('registrarFolio360', idFolio, {
      fichaId: f.id, version: f.version, folio: como === 'sin_folio' ? null : folio, fecha,
    });
    if (seGuardoOSeGasto(r)) renovarFolio();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
    if (como !== 'completar') return;
    // El folio ya quedo guardado. Si el cierre pide otra cosa (evidencia, validacion), se dice aqui mismo.
    const c = await ordenar('completar', idCierre, { fichaId: f.id, version: r.datos.version, resultado: '' });
    if (seGuardoOSeGasto(c)) renovarCierre();
    if (!c.ok) setFallas(textosDeFalla(c.codigo, c.detalle));
  }

  if (!liga && cerrada) return null;

  const elegir = (
    <form className="formulario arriba" onSubmit={(e) => { e.preventDefault(); if (tipo) void ligar(tipo); }}>
      <fieldset className="chips">
        <legend className="etiqueta-fuerte">{t.cual}</legend>
        {TAREAS_360.map((x) => (
          <button key={x} type="button" className={`chip${tipo === x ? ' chip-activo' : ''}`} aria-pressed={tipo === x}
            onClick={() => setTipo(x)} data-prueba={`t360-tipo-${x}`}>{t.tipos[x]}</button>
        ))}
      </fieldset>
      <p className="ayuda">{t.ayuda}</p>
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={!tipo} data-prueba="t360-guardar-tipo">{t.guardarTipo}</button>
        <button type="button" className="boton" onClick={() => { setEligiendo(false); setTipo(liga?.tipo ?? null); setFallas([]); }}>{textos.cancelar}</button>
      </div>
    </form>
  );

  return (
    <section className="tarjeta" aria-labelledby="titulo-360" data-prueba="t360">
      <h2 id="titulo-360">{t.titulo}</h2>
      {!liga && !eligiendo && (
        <>
          <p className="tenue sin-margen" data-prueba="t360-no-es">{t.noEs}</p>
          <div className="botones arriba">
            <button type="button" className="boton" onClick={() => setEligiendo(true)} data-prueba="t360-ligar">{t.ligar}</button>
          </div>
        </>
      )}
      {liga && (
        <p className="sin-margen" data-prueba="t360-estado">
          <span className="marca marca-azul">{t.tipos[liga.tipo]}</span>{' '}
          {liga.folio && liga.fecha
            ? <strong title={diaCompleto(liga.fecha)}>{t.conFolio(liga.folio, dia(liga.fecha, d))}</strong>
            : liga.fecha
              ? <span className="marca marca-ambar" title={diaCompleto(liga.fecha)}>{t.hecha(dia(liga.fecha, d))}</span>
              : <span className="marca marca-ambar">{t.pendiente}</span>}
        </p>
      )}
      {liga && !cerrada && liga.folio && liga.fecha && <p className="ayuda" data-prueba="t360-lista">{t.lista}</p>}
      {eligiendo && elegir}
      {liga && !cerrada && !eligiendo && (
        <form className="formulario arriba" onSubmit={(e) => { e.preventDefault(); void guardar('folio'); }}>
          <div className="fila-campos">
            <div className="campo">
              <label htmlFor="t360-folio">{t.folio}</label>
              <input id="t360-folio" ref={campo} className="entrada entrada-mediana" value={folio} maxLength={120} placeholder={t.ejemploFolio}
                data-prueba="t360-folio" onChange={(e) => setFolio(e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="t360-fecha">{t.fecha}</label>
              <input id="t360-fecha" type="date" className="entrada entrada-fecha" value={fecha} min="2000-01-01" max={d.hoy}
                data-prueba="t360-fecha" onChange={(e) => setFecha(e.target.value)} />
            </div>
          </div>
          <Fallas textos={fallas} prueba="t360-fallas" />
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="t360-guardar">{liga.folio ? t.corregir : t.guardar}</button>
            {SE_COMPLETA.includes(f.estado) && (
              <button type="button" className="boton" onClick={() => void guardar('completar')} data-prueba="t360-guardar-completar">{t.guardarYCompletar}</button>
            )}
            {!liga.folio && (
              <button type="button" className="boton" onClick={() => void guardar('sin_folio')} data-prueba="t360-sin-folio">{t.sinFolioAun}</button>
            )}
          </div>
          <div className="botones">
            <button type="button" className="enlace" onClick={() => { setEligiendo(true); setFallas([]); }} data-prueba="t360-cambiar">{t.cambiarTipo}</button>
            <button type="button" className="enlace" onClick={() => void ligar(null)} data-prueba="t360-desligar">{t.desligar}</button>
          </div>
          <p className="ayuda">{t.ayuda}</p>
        </form>
      )}
      {(!liga || eligiendo) && <Fallas textos={fallas} prueba="t360-fallas" />}
    </section>
  );
}
