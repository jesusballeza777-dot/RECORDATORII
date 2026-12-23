import { useState } from 'react';
import type { CierreDelDia as Datos, DecisionDeCierre, DecisionGuardada, FichaEnCierre, Personas, ResultadoCierreDelDia, ResultadoDecidir } from '../../compartido/tipos';
import { resumenDeFoto } from '../../dominio/cierre';
import { sumarDias } from '../../dominio/fechas';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, dia, diaCompleto, diaCorto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.cierre;
type Abierta = { fichaId: string; tipo: 'reprogramar' | 'delegar' | 'cancelar' };

/** Lo que se manda al programa: la decision guardada sin el nombre de la persona, que solo es para mostrar. */
function paraEnviar(d: DecisionGuardada): Record<string, unknown> {
  if (d.tipo !== 'delegar') return { ...d };
  const { contacto: _nombre, ...resto } = d;
  return resto;
}

/**
 * Cierre del dia (11.9, flujo 7, R09). Cada ficha abierta recibe una decision; se guardan una por una
 * (salir conserva el avance) y «Terminar cierre» las aplica todas juntas o ninguna.
 */
export function CierreDelDia({ alAbrir, alVolver }: { alAbrir: (fichaId: string) => void; alVolver: () => void }) {
  // Sin elegir, es el cierre de hoy. Si el de un dia anterior quedo a medias, se puede pasar a terminarlo y regresar.
  const [otroDia, setOtroDia] = useState<string | null>(null);
  const { datos, codigo } = useConsulta<Datos>('cierre', otroDia ? { fecha: otroDia } : undefined);
  const personas = useConsulta<Personas>('personas');
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [fallasDe, setFallasDe] = useState<{ fichaId: string; textos: string[] } | null>(null);
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const volver = <button type="button" className="boton-enlace" data-prueba="cierre-volver" onClick={alVolver}>{t.volver}</button>;
  if (!datos.disponible) return <><p className="tenue" data-prueba="cierre-no-disponible">{t.noDisponible}</p>{volver}</>;
  const deOtroDia = datos.fecha !== datos.hoy;
  const cambiarDeDia = (fecha: string | null): void => { setOtroDia(fecha); setAbierta(null); setFallas([]); setFallasDe(null); };
  const avisoDeDia = (
    <>
      {deOtroDia && (
        <div className="franja" data-prueba="cierre-otro-dia">
          <span>{t.otroDia(diaCompleto(datos.fecha))}</span>
          <button type="button" className="boton-enlace" data-prueba="cierre-ir-a-hoy" onClick={() => cambiarDeDia(null)}>{t.irAHoy}</button>
        </div>
      )}
      {datos.aMedias && (
        <div className="franja franja-ambar" data-prueba="cierre-a-medias" role="status">
          <span>{t.aMedias(diaCompleto(datos.aMedias.fecha), datos.aMedias.decididas)}</span>
          <button type="button" className="boton-enlace" data-prueba="cierre-retomar" onClick={() => cambiarDeDia(datos.aMedias!.fecha)}>{t.retomar}</button>
        </div>
      )}
    </>
  );

  if (datos.cerrado) {
    const f = datos.cerrado.foto, r = resumenDeFoto(f);
    const grupo = (clave: string, titulo: string, renglones: string[]) => (
      <div className="cierre-grupo" data-prueba={`cierre-resumen-${clave}`} data-cuenta={renglones.length}>
        <strong>{titulo} · {renglones.length}</strong>
        {renglones.length > 0 && <ul>{renglones.map((x) => <li key={x}>{x}</li>)}</ul>}
      </div>
    );
    return (
      <section className="cierre" data-prueba="cierre" data-cerrado="si">
        <div className="cabeza-ficha">
          <h1 className="titulo-pantalla" data-prueba="cierre-titulo">{t.cerrado.titulo(diaCompleto(datos.fecha))}</h1>
          {volver}
        </div>
        {avisoDeDia}
        <div className="tarjeta cierre-resumen" data-prueba="cierre-resumen">
          <p className="sin-margen"><Icono nombre="listo" tamano={16} /> {t.cerrado.cuando(cuando(datos.cerrado.cerradoEn, datos))}</p>
          {r.resultados > 0 && <p className="sin-margen" data-prueba="cierre-resumen-resultados">{t.cerrado.resultados(r.logrados, r.resultados)}</p>}
          <div className="cierre-grupos">
            {grupo('hecho', t.cerrado.hecho, f.hechas.map((x) => `${numeroDeFicha(x.numero)} ${x.titulo}`))}
            {grupo('movido', t.cerrado.movido, f.movidas.map((x) => `${numeroDeFicha(x.numero)} ${x.titulo} · ${t.cerrado.movidaA(diaCorto(x.a))}`))}
            {grupo('delegado', t.cerrado.delegado, f.delegadas.map((x) => `${numeroDeFicha(x.numero)} ${x.titulo} · ${x.a}`))}
            {grupo('cancelado', t.cerrado.cancelado, f.canceladas.map((x) => `${numeroDeFicha(x.numero)} ${x.titulo}`))}
            {grupo('abierto', t.cerrado.abierto, f.abiertas.map((x) => `${numeroDeFicha(x.numero)} ${x.titulo} · ${textos.estados[x.estado]}`))}
          </div>
          <p className="tenue sin-margen">{t.cerrado.nota}</p>
        </div>
      </section>
    );
  }

  const total = datos.fichas.length, faltan = total - datos.decididas;
  // El primer dia al que se puede mandar algo: el siguiente al que se cierra y nunca uno que ya paso.
  const manana = deOtroDia ? datos.hoy : sumarDias(datos.fecha, 1);

  async function decidir(f: FichaEnCierre, decision: Record<string, unknown> | null): Promise<boolean> {
    setFallas([]); setFallasDe(null);
    const r = await ordenar<ResultadoDecidir>('decidirEnCierre', nuevoId(), { fecha: datos!.fecha, fichaId: f.fichaId, version: f.version, decision });
    if (!r.ok) { setFallasDe({ fichaId: f.fichaId, textos: textosDeFalla(r.codigo, r.detalle) }); return false; }
    setAbierta(null);
    return true;
  }
  async function unaVez(hacer: () => Promise<unknown>): Promise<void> {
    if (ocupado) return;
    setOcupado(true);
    try { await hacer(); } finally { setOcupado(false); }
  }
  const elegir = (f: FichaEnCierre, tipo: DecisionDeCierre): void => {
    setFallasDe(null); setFallas([]);
    if (tipo === 'completar' || tipo === 'dejar') { setAbierta(null); void unaVez(() => decidir(f, { tipo })); } else setAbierta({ fichaId: f.fichaId, tipo });
  };
  const dejarLoQueFalta = (): Promise<void> => unaVez(async () => {
    for (const f of datos.fichas.filter((x) => x.decision === null)) if (!await decidir(f, { tipo: 'dejar' })) break;
  });
  const terminar = (): Promise<void> => unaVez(async () => {
    setFallas([]); setFallasDe(null);
    const r = await ordenar<ResultadoCierreDelDia>('cerrarJornada', operacionId, {
      fecha: datos.fecha, decisiones: datos.fichas.filter((f) => f.decision).map((f) => ({ fichaId: f.fichaId, version: f.version, decision: paraEnviar(f.decision!) })),
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (r.ok) return;
    const d = (typeof r.detalle === 'object' && r.detalle !== null ? r.detalle : {}) as { ficha?: number; fichaId?: string };
    const motivo = textosDeFalla(r.codigo, r.detalle);
    // Todo o nada: se dice cual ficha lo impidio y que no se aplico ninguna.
    if (d.fichaId && typeof d.ficha === 'number') setFallasDe({ fichaId: d.fichaId, textos: motivo });
    setFallas(typeof d.ficha === 'number' ? [t.noAplicada(numeroDeFicha(d.ficha), motivo.join(' ')), t.nadaAplicado] : motivo);
  });

  const dicho = (d: DecisionGuardada): string => (
    d.tipo === 'reprogramar' ? t.decidida.reprogramar(diaCorto(d.planFecha)) : d.tipo === 'delegar' ? t.decidida.delegar(d.contacto ?? '') : t.decidida[d.tipo]);
  const contexto = (f: FichaEnCierre): string => (
    f.motivo === 'atrasada' && f.planFecha ? t.motivos.atrasada(dia(f.planFecha, datos)) : f.motivo === 'atrasada' ? t.motivos.planeada
      : deOtroDia && f.motivo !== 'bandeja' ? t.motivosDeOtroDia[f.motivo] : t.motivos[f.motivo]);

  return (
    <section className="cierre" data-prueba="cierre" data-cerrado="no">
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="cierre-titulo">{t.titulo(diaCompleto(datos.fecha))} · <span data-prueba="cierre-avance">{t.avance(datos.decididas, total)}</span></h1>
        {volver}
      </div>
      <div className="medidor" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={datos.decididas} aria-label={t.avance(datos.decididas, total)}>
        <span style={{ width: `${total === 0 ? 100 : Math.round((datos.decididas / total) * 100)}%` }} />
      </div>
      {avisoDeDia}
      <p className="tenue sin-margen">{total === 0 ? '' : t.ayuda}</p>
      {datos.hechas.length > 0 && <p className="texto-verde sin-margen" data-prueba="cierre-hechas"><Icono nombre="listo" tamano={15} /> {deOtroDia ? t.hechasEseDia(datos.hechas.length) : t.hechas(datos.hechas.length)}</p>}
      {total === 0 && <p className="vacio vacio-logro" data-prueba="cierre-vacio">{t.vacio}</p>}

      <ul className="cierre-lista" data-prueba="cierre-lista">
        {datos.fichas.map((f) => {
          const forma = abierta?.fichaId === f.fichaId ? abierta.tipo : null;
          const susFallas = fallasDe?.fichaId === f.fichaId ? fallasDe.textos : [];
          return (
            <li key={f.fichaId} className={`cierre-fila${f.decision ? ' cierre-decidida' : ''}${susFallas.length > 0 ? ' cierre-con-falla' : ''}`}
              data-prueba={`cierre-fila-${f.numero}`} data-decision={f.decision?.tipo ?? ''}>
              <div className="cierre-fila-cabeza">
                <button type="button" className="boton-enlace cierre-nombre" data-prueba={`cierre-abrir-${f.numero}`} onClick={() => alAbrir(f.fichaId)} title={textos.agenda.bloque.abrir(numeroDeFicha(f.numero))}>
                  <strong>{numeroDeFicha(f.numero)}</strong> {f.titulo}
                </button>
                {f.decision && <span className="marca marca-verde" data-prueba={`cierre-dicho-${f.numero}`}>{dicho(f.decision)}</span>}
                {f.decision && <button type="button" className="boton-enlace" data-prueba={`cierre-cambiar-${f.numero}`} disabled={ocupado} onClick={() => void unaVez(() => decidir(f, null))}>{t.cambiar}</button>}
              </div>
              <span className="tenue sin-margen" data-prueba={`cierre-contexto-${f.numero}`}>{contexto(f)}{f.motivo !== 'bandeja' ? ` · ${textos.estados[f.estado]}` : ''}</span>
              {!f.decision && (
                <div className="cierre-opciones" role="group" aria-label={t.decide(numeroDeFicha(f.numero))}>
                  {f.opciones.map((o) => (
                    <button key={o} type="button" className={`chip${forma === o ? ' chip-activo' : ''}`} aria-pressed={forma === o} disabled={ocupado}
                      data-prueba={`cierre-${o}-${f.numero}`} onClick={() => elegir(f, o)}>{t.decisiones[o]}</button>
                  ))}
                </div>
              )}
              {forma && !f.decision && (
                <FormaDeDecision key={forma} tipo={forma} ficha={f} manana={manana} personas={personas.datos} ocupado={ocupado}
                  alGuardar={(d) => unaVez(() => decidir(f, d))} alCancelar={() => { setAbierta(null); setFallasDe(null); }} />
              )}
              {susFallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba={`cierre-fallas-${f.numero}`}>{susFallas.map((x) => <span key={x}>{x}</span>)}</div>}
            </li>
          );
        })}
      </ul>

      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="cierre-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="cierre-pie">
        <span className={faltan === 0 ? 'texto-verde' : 'tenue'} data-prueba="cierre-estado">{faltan === 0 ? (total === 0 ? '' : t.listo) : t.faltan(faltan)}</span>
        {faltan > 0 && <button type="button" className="boton" data-prueba="cierre-dejar-todo" disabled={ocupado} onClick={() => void dejarLoQueFalta()}>{t.dejarLoQueFalta(faltan)}</button>}
        <button type="button" className="boton boton-principal" data-prueba="cierre-terminar" disabled={faltan > 0 || ocupado} onClick={() => void terminar()}>{t.terminar}</button>
      </div>
    </section>
  );
}

/** Lo que una decision necesita: el dia nuevo, a quien se le pide y cuando se vuelve a preguntar, o el motivo. */
function FormaDeDecision({ tipo, ficha, manana, personas, ocupado, alGuardar, alCancelar }: {
  tipo: Abierta['tipo']; ficha: FichaEnCierre; manana: string; personas: Personas | null; ocupado: boolean;
  alGuardar: (d: Record<string, unknown>) => Promise<void>; alCancelar: () => void;
}) {
  const [planFecha, setPlanFecha] = useState(manana);
  const [contactoId, setContactoId] = useState('');
  const [queSePide, setQueSePide] = useState(ficha.siguienteAccion ?? ficha.titulo);
  const [volverDia, setVolverDia] = useState(manana);
  const [volverHora, setVolverHora] = useState('10:00');
  const [motivo, setMotivo] = useState('');
  const f = t.forma;
  const guardar = (): void => {
    void alGuardar(tipo === 'reprogramar' ? { tipo, planFecha: planFecha || null }
      : tipo === 'delegar' ? { tipo, contactoId: contactoId || null, queSePide, revision: volverDia && volverHora ? { dia: volverDia, hora: volverHora } : null }
      : { tipo, motivo });
  };
  return (
    <form className="cierre-forma" noValidate data-prueba={`cierre-forma-${ficha.numero}`} onSubmit={(e) => { e.preventDefault(); guardar(); }}>
      {tipo === 'reprogramar' && (
        <label className="campo">{f.nuevoDia}
          <input className="entrada" type="date" min={manana} value={planFecha} onChange={(e) => setPlanFecha(e.target.value)} data-prueba="cierre-fecha" autoFocus />
        </label>
      )}
      {tipo === 'delegar' && (
        <>
          <label className="campo">{f.persona}
            <select className="entrada" value={contactoId} onChange={(e) => setContactoId(e.target.value)} data-prueba="cierre-persona" autoFocus>
              <option value="">{f.eligePersona}</option>
              {(personas?.personas ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.proveedor ? ` · ${p.proveedor.nombre}` : ''}</option>)}
            </select>
          </label>
          {personas && personas.personas.length === 0 && <span className="tenue sin-margen" data-prueba="cierre-sin-personas">{f.sinPersonas}</span>}
          <label className="campo campo-ancho">{f.queSePide}
            <input className="entrada" type="text" maxLength={500} value={queSePide} onChange={(e) => setQueSePide(e.target.value)} data-prueba="cierre-que" />
          </label>
          <label className="campo">{f.volver}
            <span className="cierre-cuando">
              <input className="entrada" type="date" min={manana} value={volverDia} onChange={(e) => setVolverDia(e.target.value)} data-prueba="cierre-volver-dia" aria-label={f.volverDia} />
              <input className="entrada" type="time" value={volverHora} onChange={(e) => setVolverHora(e.target.value)} data-prueba="cierre-volver-hora" aria-label={f.volverHora} />
            </span>
          </label>
        </>
      )}
      {tipo === 'cancelar' && (
        <label className="campo campo-ancho">{f.motivo}
          <input className="entrada" type="text" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} data-prueba="cierre-motivo" autoFocus />
        </label>
      )}
      <div className="cierre-forma-botones">
        <button type="submit" className="boton boton-principal" data-prueba="cierre-guardar" disabled={ocupado}>{f.guardar}</button>
        <button type="button" className="boton-enlace" data-prueba="cierre-no-decidir" onClick={alCancelar}>{f.cancelar}</button>
      </div>
    </form>
  );
}
