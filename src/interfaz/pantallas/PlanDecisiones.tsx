import { useRef, useState } from 'react';
import type {
  DecisionDetalle, DecisionResumen, Decisiones as DatosDeDecisiones, DetalleFicha, Plan as DatosDelPlan, Proyectos as DatosDeProyectos, ResultadoDecision,
} from '../../compartido/tipos';
import { VALORACIONES, folioDeDecision, recortar, type Valoracion } from '../../dominio/decisiones';
import { consultar, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, diaCompleto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';
import { HistorialDelPlan } from './PlanProyectos';
import { TONO_DE_MOMENTO, TONO_DE_VALORACION, TarjetaDeDecision } from './PlanTarjetaDeDecision';

const t = textos.plan, td = t.decisiones, tc = td.campos;

/** La pestaña «Decisiones»: las que faltan por evaluar (la que toca antes, arriba) y, aparte, las ya evaluadas. */
export function Decisiones({ alAbrir, sobreFichaId, alSoltarFicha }: {
  alAbrir: (decisionId: string) => void;
  /** Se llegó desde una ficha: la forma abre sola y la decisión nace ligada a ella. */
  sobreFichaId?: string | undefined; alSoltarFicha: () => void;
}) {
  const { datos, codigo } = useConsulta<DatosDeDecisiones>('decisiones');
  const [forma, setForma] = useState(sobreFichaId !== undefined);
  const [verEvaluadas, setVerEvaluadas] = useState(false);
  const [dicho, setDicho] = useState('');

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  const cerrarForma = (): void => { setForma(false); alSoltarFicha(); };

  return (
    <section className="plan" data-prueba="decisiones">
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.decisiones}</h1>
          <p className="tenue sin-margen">{td.subtitulo}</p>
        </div>
        {!forma && <button type="button" className="boton boton-principal" data-prueba="decision-nueva" onClick={() => { setForma(true); setDicho(''); }}>{td.nueva}</button>}
      </div>
      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {forma && <FormaDeDecision hoy={datos.hoy} sobreFichaId={sobreFichaId} alGuardar={(texto) => { cerrarForma(); setDicho(texto); }} alCancelar={cerrarForma} />}
      {datos.pendientes.length === 0 && !forma && <p className="vacio" data-prueba="decisiones-vacio">{datos.evaluadas.length === 0 ? td.vacio : td.sinPendientes}</p>}
      <div className="plan-decisiones" data-prueba="decisiones-lista">
        {datos.pendientes.map((d) => <TarjetaDeDecision key={d.id} d={d} alAbrir={() => alAbrir(d.id)} />)}
      </div>
      {datos.evaluadas.length > 0 && (
        <div className="plan-archivados">
          <button type="button" className="boton-enlace" data-prueba="decisiones-ver-evaluadas" aria-expanded={verEvaluadas} onClick={() => setVerEvaluadas(!verEvaluadas)}>
            {verEvaluadas ? td.ocultarEvaluadas : `${td.verEvaluadas} · ${td.cuantas(datos.evaluadas.length)}`}
          </button>
          {verEvaluadas && <div className="plan-decisiones" data-prueba="decisiones-evaluadas">{datos.evaluadas.map((d) => <TarjetaDeDecision key={d.id} d={d} alAbrir={() => alAbrir(d.id)} />)}</div>}
        </div>
      )}
    </section>
  );
}

/** La ficha donde nace la decisión, dicha con su folio. */
function NaceEn({ fichaId }: { fichaId: string }) {
  const f = useConsulta<DetalleFicha>('ficha', { fichaId }).datos?.ficha;
  if (!f) return null;
  return <p className="franja franja-verde sin-margen" data-prueba="decision-nace-en"><span>{td.forma.sobreFicha(numeroDeFicha(f.numero), recortar(f.titulo ?? f.textoOriginal, 80))}</span></p>;
}

/** Nueva decisión o cambios a una que todavía no se evalúa. */
function FormaDeDecision({ actual, hoy, sobreFichaId, alGuardar, alCancelar }: {
  actual?: DecisionResumen; hoy: string; sobreFichaId?: string | undefined; alGuardar: (dicho: string) => void; alCancelar: () => void;
}) {
  const f = td.forma;
  const objetivos = useConsulta<DatosDelPlan>('objetivos').datos?.objetivos ?? [];
  const proyectos = useConsulta<DatosDeProyectos>('proyectos').datos?.proyectos ?? [];
  const [problema, setProblema] = useState(actual?.problema ?? '');
  const [decision, setDecision] = useState(actual?.decision ?? '');
  const [razon, setRazon] = useState(actual?.razon ?? '');
  const [alternativas, setAlternativas] = useState(actual?.alternativas ?? '');
  const [resultadoEsperado, setResultadoEsperado] = useState(actual?.resultadoEsperado ?? '');
  const [tomadaEl, setTomadaEl] = useState(actual?.tomadaEl ?? hoy);
  const [evaluarEl, setEvaluarEl] = useState(actual?.evaluarEl ?? '');
  const [objetivoId, setObjetivoId] = useState(actual?.objetivo?.id ?? '');
  const [proyectoId, setProyectoId] = useState(actual?.proyecto?.id ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);
  // Lo que ya tenía se sigue viendo aunque hoy esté archivado o cerrado.
  const con = <T extends { id: string; nombre: string }>(lista: T[], suyo: { id: string; nombre: string } | null | undefined): { id: string; nombre: string }[] =>
    [...lista.map((x) => ({ id: x.id, nombre: x.nombre })), ...(suyo && !lista.some((x) => x.id === suyo.id) ? [suyo] : [])];

  async function guardar(): Promise<void> {
    if (ocupado.current) return;
    if (evaluarEl === '') { setFallas([f.faltaEvaluar]); return; }
    ocupado.current = true;
    try { await mandar(); } finally { ocupado.current = false; }
  }
  async function mandar(): Promise<void> {
    const comunes = { problema, decision, razon, alternativas: alternativas.trim() || null, resultadoEsperado: resultadoEsperado.trim() || null, evaluarEl,
      objetivoId: objetivoId || null, proyectoId: proyectoId || null };
    const r = actual
      ? await ordenar<ResultadoDecision>('editarDecision', operacionId, { decisionId: actual.id, version: actual.version, ...comunes, ...(tomadaEl ? { tomadaEl } : {}) })
      : await ordenar<ResultadoDecision>('registrarDecision', operacionId, { ...comunes, tomadaEl: tomadaEl || null, ...(sobreFichaId ? { sobreFichaId } : {}) });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    if (actual) { alGuardar(r.datos.cambio ? td.dicho.editada : td.dicho.sinCambio); return; }
    const recordatorio = r.datos.fichaId === null ? null : await consultar<DetalleFicha>('ficha', { fichaId: r.datos.fichaId });
    const folioDeFicha = recordatorio?.ok ? numeroDeFicha(recordatorio.datos.ficha.numero) : '';
    alGuardar(td.dicho.registrada(folioDeDecision(r.datos.numero), folioDeFicha));
  }

  const area = (id: string, etiqueta: string, valor: string, poner: (v: string) => void, extra: { ejemplo?: string; foco?: boolean } = {}) => (
    <div className="campo campo-ancho">
      <label htmlFor={`decision-${id}`}>{etiqueta}</label>
      <textarea id={`decision-${id}`} className="entrada" data-prueba={`decision-${id}`} rows={2} maxLength={2000} autoFocus={extra.foco ?? false} placeholder={extra.ejemplo}
        value={valor} onChange={(e) => poner(e.target.value)} />
    </div>
  );

  return (
    <section className="tarjeta" data-prueba="decision-forma">
      <h2>{actual ? f.tituloCambiar : f.titulo}</h2>
      {sobreFichaId && !actual && <NaceEn fichaId={sobreFichaId} />}
      <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {area('problema', f.problema, problema, setProblema, { ejemplo: f.problemaEjemplo, foco: true })}
        {area('decision', f.decision, decision, setDecision, { ejemplo: f.decisionEjemplo })}
        {area('razon', f.razon, razon, setRazon)}
        {area('alternativas', f.alternativas, alternativas, setAlternativas)}
        {area('resultado', f.resultadoEsperado, resultadoEsperado, setResultadoEsperado)}
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="decision-tomada">{f.tomadaEl}</label>
            <input id="decision-tomada" type="date" className="entrada" data-prueba="decision-tomada" value={tomadaEl} onChange={(e) => setTomadaEl(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="decision-evaluar-el">{f.evaluarEl}</label>
            <input id="decision-evaluar-el" type="date" className="entrada" data-prueba="decision-evaluar-el" value={evaluarEl} onChange={(e) => setEvaluarEl(e.target.value)} />
            <span className="ayuda">{f.ayudaEvaluar}</span>
          </div>
        </div>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="decision-objetivo">{f.objetivo}</label>
            <select id="decision-objetivo" className="entrada" data-prueba="decision-objetivo" value={objetivoId} onChange={(e) => setObjetivoId(e.target.value)}>
              <option value="">{f.ninguno}</option>
              {con(objetivos, actual?.objetivo).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="decision-proyecto">{f.proyecto}</label>
            <select id="decision-proyecto" className="entrada" data-prueba="decision-proyecto" value={proyectoId} onChange={(e) => setProyectoId(e.target.value)}>
              <option value="">{f.ninguno}</option>
              {con(proyectos, actual?.proyecto).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
        </div>
        {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="decision-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
        <div className="cierre-forma-botones">
          <button type="submit" className="boton boton-principal" data-prueba="decision-guardar">{actual ? f.guardarCambios : f.guardar}</button>
          <button type="button" className="boton-enlace" data-prueba="decision-cancelar-forma" onClick={alCancelar}>{f.cancelar}</button>
        </div>
      </form>
    </section>
  );
}

/** «¿Cómo salió?»: una de tres respuestas y qué se aprendió. Al guardar, la decisión queda como registro. */
function FormaDeEvaluacion({ d, alGuardar, alCancelar }: { d: DecisionResumen; alGuardar: (dicho: string) => void; alCancelar: () => void }) {
  const te = td.evaluacion;
  const [valoracion, setValoracion] = useState<Valoracion | null>(null);
  const [aprendizaje, setAprendizaje] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    if (valoracion === null) { setFallas([te.faltaValoracion]); return; }
    const r = await ordenar<ResultadoDecision>('evaluarDecision', operacionId, { decisionId: d.id, version: d.version, valoracion, aprendizaje });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(r.datos.fichaCerrada ? td.dicho.evaluada : d.recordatorio?.abierta ? td.dicho.evaluadaSinCerrar(numeroDeFicha(d.recordatorio.numero)) : td.dicho.evaluadaSola);
  }

  return (
    <form className="tarjeta formulario" noValidate data-prueba="decision-evaluacion" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h2>{te.titulo}</h2>
      {d.dias > 0 && <p className="tenue sin-margen" data-prueba="decision-antes">{te.antes(d.dias)}</p>}
      <div className="plan-valoraciones" role="group" aria-label={te.titulo}>
        {VALORACIONES.map((v) => (
          <button key={v} type="button" className={`boton plan-valoracion plan-valoracion-${TONO_DE_VALORACION[v]}${valoracion === v ? ' plan-valoracion-elegida' : ''}`} aria-pressed={valoracion === v}
            data-prueba={`decision-valoracion-${v}`} onClick={() => { setValoracion(v); setFallas([]); }}>{td.valoracion[v]}</button>
        ))}
      </div>
      <div className="campo campo-ancho">
        <label htmlFor="decision-aprendizaje">{te.aprendizaje}</label>
        <textarea id="decision-aprendizaje" className="entrada" data-prueba="decision-aprendizaje" rows={3} maxLength={4000} autoFocus placeholder={te.aprendizajeEjemplo}
          value={aprendizaje} onChange={(e) => setAprendizaje(e.target.value)} />
        <span className="ayuda">{te.ayuda}</span>
      </div>
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="decision-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="cierre-forma-botones">
        <button type="submit" className="boton boton-principal" data-prueba="decision-guardar-evaluacion">{te.guardar}</button>
        <button type="button" className="boton-enlace" data-prueba="decision-no-evaluar" onClick={alCancelar}>{te.cancelar}</button>
      </div>
    </form>
  );
}

/** Una decisión abierta: el problema, lo que se decidió y por qué; cuándo toca evaluarla, o cómo salió; y todo lo que le ha pasado. */
export function Decision({ decisionId, alVolver, alAbrirFicha, alAbrirObjetivo, alAbrirProyecto }: {
  decisionId: string; alVolver: () => void; alAbrirFicha: (fichaId: string) => void; alAbrirObjetivo: (objetivoId: string) => void; alAbrirProyecto: (proyectoId: string) => void;
}) {
  const { datos, codigo } = useConsulta<DecisionDetalle>('decision', { decisionId });
  const [modo, setModo] = useState<'ver' | 'editar' | 'evaluar'>('ver');
  const [dicho, setDicho] = useState('');

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span> <button type="button" className="boton" onClick={alVolver}>{td.volver}</button></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const d = datos.decision, folio = folioDeDecision(d.numero), evaluada = d.evaluadaEn !== null;
  const dato = (nombre: string, valor: string | null, prueba?: string) => (valor ? <><dt>{nombre}</dt><dd data-prueba={prueba}>{valor}</dd></> : null);

  return (
    <section className="plan" data-prueba="decision-abierta" data-momento={d.momento} data-valoracion={d.valoracion ?? ''}>
      <button type="button" className="boton-enlace" data-prueba="decision-volver" onClick={alVolver}>‹ {td.volver}</button>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="decision-titulo">{folio} · {recortar(d.decision, 90)}</h1>
          <p className="plan-objetivo-pie">
            {d.valoracion
              ? <span className={`marca marca-${TONO_DE_VALORACION[d.valoracion]}`} data-prueba="decision-valoracion">{td.valoracion[d.valoracion]}</span>
              : <span className={`marca marca-${TONO_DE_MOMENTO[d.momento]}`} data-prueba="decision-momento">{td.momento[d.momento]}</span>}
            {!evaluada && <span className="tenue" data-prueba="decision-cuando">{td.cuando(d.dias)} · {diaCompleto(d.evaluarEl)}</span>}
          </p>
        </div>
        {!evaluada && modo === 'ver' && (
          <div className="botones">
            <button type="button" className="boton" data-prueba="decision-editar" onClick={() => { setModo('editar'); setDicho(''); }}>{td.editar}</button>
            <button type="button" className={`boton${d.momento === 'toca' ? ' boton-principal' : ''}`} data-prueba="decision-evaluar" onClick={() => { setModo('evaluar'); setDicho(''); }}>{td.evaluar}</button>
          </div>
        )}
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {!evaluada && d.recordatorio !== null && !d.recordatorio.abierta && modo === 'ver' && <p className="franja franja-ambar sin-margen" data-prueba="decision-sin-recordatorio"><span>{td.sinRecordatorio}</span></p>}
      {modo === 'editar' && <FormaDeDecision actual={d} hoy={datos.hoy} alGuardar={(texto) => { setModo('ver'); setDicho(texto); }} alCancelar={() => setModo('ver')} />}
      {modo === 'evaluar' && <FormaDeEvaluacion d={d} alGuardar={(texto) => { setModo('ver'); setDicho(texto); }} alCancelar={() => setModo('ver')} />}

      {evaluada && (
        <section className={`tarjeta plan-evaluacion plan-tono-${TONO_DE_VALORACION[d.valoracion!]}`} data-prueba="decision-resultado">
          <h2>{td.evaluacion.titulo} <span className={`marca marca-${TONO_DE_VALORACION[d.valoracion!]}`}>{td.valoracion[d.valoracion!]}</span></h2>
          <p className="sin-margen" data-prueba="decision-aprendizaje-dicho">{d.aprendizaje}</p>
          <p className="tenue sin-margen">{tc.evaluadaEl} {cuando(d.evaluadaEn!, datos)}</p>
        </section>
      )}

      <dl className="plan-datos plan-datos-largos" data-prueba="decision-datos">
        {dato(tc.problema, d.problema, 'decision-problema-dicho')}
        {dato(tc.decision, d.decision, 'decision-decision-dicho')}
        {dato(tc.razon, d.razon, 'decision-razon-dicho')}
        {dato(tc.alternativas, d.alternativas)}
        {dato(tc.resultadoEsperado, d.resultadoEsperado)}
        {dato(tc.tomadaEl, diaCompleto(d.tomadaEl))}
        {dato(tc.evaluarEl, diaCompleto(d.evaluarEl), 'decision-evaluar-el-dicho')}
        {d.objetivo && <><dt>{tc.objetivo}</dt><dd><button type="button" className="boton-enlace" data-prueba="decision-ir-a-objetivo" onClick={() => alAbrirObjetivo(d.objetivo!.id)}>{d.objetivo.nombre}</button></dd></>}
        {d.proyecto && <><dt>{tc.proyecto}</dt><dd><button type="button" className="boton-enlace" data-prueba="decision-ir-a-proyecto" onClick={() => alAbrirProyecto(d.proyecto!.id)}>{d.proyecto.nombre}</button></dd></>}
        {d.sobreFicha && <><dt>{tc.sobreFicha}</dt><dd><button type="button" className="boton-enlace" data-prueba="decision-ir-a-origen" onClick={() => alAbrirFicha(d.sobreFicha!.id)}>{numeroDeFicha(d.sobreFicha.numero)} · {recortar(d.sobreFicha.titulo, 80)}</button></dd></>}
        {d.recordatorio && <><dt>{tc.recordatorio}</dt><dd><button type="button" className="boton-enlace" data-prueba="decision-ir-a-recordatorio" onClick={() => alAbrirFicha(d.recordatorio!.id)}>{numeroDeFicha(d.recordatorio.numero)}</button>{' '}
          <span className="marca marca-gris" data-prueba="decision-recordatorio-estado">{textos.estados[d.recordatorio.estado]}</span></dd></>}
      </dl>

      <HistorialDelPlan historial={datos.historial} momento={datos} prueba="decision-historial" />
    </section>
  );
}
