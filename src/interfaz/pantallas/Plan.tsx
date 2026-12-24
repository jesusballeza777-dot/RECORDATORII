import { mesDeUnDia, mesesDeUnMesAOtro } from '../../dominio/fechas';
import { useState } from 'react';
import type { LecturaDeObjetivo, ObjetivoDetalle, ObjetivoResumen, Plan as DatosDelPlan, ResultadoLectura, ResultadoObjetivo } from '../../compartido/tipos';
import { pesosDe } from '../../dominio/condiciones';
import { conUnDecimal } from '../../dominio/credito';
import { aValorDeObjetivo, valorDeObjetivoEditable, valorDeObjetivoLegible, type FuenteDeObjetivo, type UnidadDeObjetivo } from '../../dominio/plan';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Anillo, Icono } from '../componentes/Iconos';
import { cuando, diaCompleto, diaCorto, textosDeFalla } from '../formato';
import { renglonesDeEvento, tituloDeEvento } from '../ficha/Historial';
import { textoDeError, textos } from '../textos';
import { Decision, Decisiones } from './PlanDecisiones';
import { Informes } from './PlanInformes';
import { Proyecciones } from './PlanProyecciones';
import { ResumenSemanal } from './PlanResumen';
import { Hitos } from './PlanHitos';
import { FichasDelPlan, HistorialDelPlan, Proyecto, Proyectos, TarjetaDeProyecto } from './PlanProyectos';
import { DecisionesDelPlan } from './PlanTarjetaDeDecision';

const t = textos.plan, to = t.objetivos;
const valor = (v: number | null, unidad: UnidadDeObjetivo): string => (v === null ? to.sinDatos : valorDeObjetivoLegible(v, unidad));
const TONO: Record<ObjetivoResumen['situacion'], string> = { sin_datos: 'gris', en_curso: 'azul', logrado: 'verde', vencido: 'rojo' };
const nombreDeMes = (mes: string): string => textos.credito.meses[Number(mes.slice(5)) - 1]!;
/** De cuándo es el dato: un día («4 ene») o un mes («marzo»). */
const datoDe = (o: ObjetivoResumen): string | null => (o.actualDe === null ? null : o.actualDe.length === 7 ? nombreDeMes(o.actualDe).toLowerCase() : diaCorto(o.actualDe));
const plazo = (o: ObjetivoResumen): string => (o.diasAlCorte >= 0 ? to.faltanDias(o.diasAlCorte) : to.pasoHace(-o.diasAlCorte));

interface Sugerencia { nombre: string; indicador: string; razon: string; fuente: FuenteDeObjetivo; unidad: UnidadDeObjetivo; corte: string }

export const PESTANAS_DEL_PLAN = ['objetivos', 'proyectos', 'decisiones', 'proyecciones', 'resumen', 'informes'] as const;
export type PestanaDelPlan = (typeof PESTANAS_DEL_PLAN)[number];
/** En qué parte del plan está Francisco. Lo guarda la aplicación: al volver de una ficha regresa al mismo lugar. */
export interface LugarDelPlan {
  pestana?: PestanaDelPlan; objetivoId?: string; proyectoId?: string; decisionId?: string;
  /** Se va a registrar una decisión que nace en esta ficha. */
  sobreFichaId?: string;
  /** El lunes de la semana que se mira en «Resumen semanal». Sin él, la semana de hoy. */
  semana?: string;
}

/** Plan (F04): las metas del año, los proyectos, las decisiones, el resumen de la semana y cómo van. */
export function Plan({ lugar, alCambiar, alIr, alAbrir }: {
  lugar: LugarDelPlan; alCambiar: (lugar: LugarDelPlan) => void; alIr: (seccion: 'credito') => void; alAbrir: (fichaId: string) => void;
}) {
  const abrirProyecto = (proyectoId: string): void => alCambiar({ pestana: 'proyectos', proyectoId });
  const abrirObjetivo = (objetivoId: string): void => alCambiar({ pestana: 'objetivos', objetivoId });
  const abrirDecision = (decisionId: string): void => alCambiar({ pestana: 'decisiones', decisionId });
  if (lugar.objetivoId) {
    return <Objetivo key={lugar.objetivoId} objetivoId={lugar.objetivoId} alVolver={() => alCambiar({ pestana: 'objetivos' })} alIr={alIr} alAbrirFicha={alAbrir} alAbrirProyecto={abrirProyecto} alAbrirDecision={abrirDecision} />;
  }
  if (lugar.proyectoId) {
    return <Proyecto key={lugar.proyectoId} proyectoId={lugar.proyectoId} alVolver={() => alCambiar({ pestana: 'proyectos' })} alAbrirFicha={alAbrir} alAbrirObjetivo={abrirObjetivo} alAbrirDecision={abrirDecision} />;
  }
  if (lugar.decisionId) {
    return <Decision key={lugar.decisionId} decisionId={lugar.decisionId} alVolver={() => alCambiar({ pestana: 'decisiones' })} alAbrirFicha={alAbrir} alAbrirObjetivo={abrirObjetivo} alAbrirProyecto={abrirProyecto} />;
  }
  const pestana = lugar.pestana ?? 'objetivos';
  return (
    <div className="plan-con-pestanas">
      <div className="plan-pestanas" role="tablist" aria-label={t.verPestana}>
        {PESTANAS_DEL_PLAN.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={pestana === p} className={`plan-pestana${pestana === p ? ' plan-pestana-activa' : ''}`}
            data-prueba={`plan-pestana-${p}`} onClick={() => alCambiar({ pestana: p })}>{t.pestanas[p]}</button>
        ))}
      </div>
      {pestana === 'objetivos' ? <Objetivos alAbrir={abrirObjetivo} /> : pestana === 'proyectos' ? <Proyectos alAbrir={abrirProyecto} />
        : pestana === 'proyecciones' ? <Proyecciones alAbrirObjetivo={abrirObjetivo} />
        : pestana === 'informes' ? <Informes />
        : pestana === 'resumen' ? <ResumenSemanal semana={lugar.semana} alCambiarSemana={(semana) => alCambiar(semana === null ? { pestana: 'resumen' } : { pestana: 'resumen', semana })} alAbrirFicha={alAbrir} alAbrirDecision={abrirDecision} />
        : <Decisiones alAbrir={abrirDecision} sobreFichaId={lugar.sobreFichaId} alSoltarFicha={() => { if (lugar.sobreFichaId) alCambiar({ pestana: 'decisiones' }); }} />}
    </div>
  );
}

function Objetivos({ alAbrir }: { alAbrir: (id: string) => void }) {
  const { datos, codigo } = useConsulta<DatosDelPlan>('objetivos');
  const [forma, setForma] = useState<{ sugerencia: Sugerencia | null } | null>(null);
  const [verArchivados, setVerArchivados] = useState(false);
  const [dicho, setDicho] = useState('');

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  const anio = Number(datos.hoy.slice(0, 4)), finDeAnio = `${anio}-12-31`;
  const sugerencias: (Sugerencia & { clave: string; que: string })[] = [
    { clave: 'credito', ...to.sugerencias.credito, nombre: to.sugerencias.credito.nombre(anio), fuente: 'credito', unidad: 'porcentaje', corte: finDeAnio },
    { clave: 'negociaciones', ...to.sugerencias.negociaciones, fuente: 'manual', unidad: 'cantidad', corte: finDeAnio },
    { clave: 'automatico', ...to.sugerencias.automatico, fuente: 'manual', unidad: 'cantidad', corte: finDeAnio },
  ];
  const hayCredito = datos.objetivos.some((o) => o.fuente === 'credito' && o.anio === anio);

  return (
    <section className="plan" data-prueba="plan">
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.objetivos}</h1>
          <p className="tenue sin-margen">{to.subtitulo}</p>
        </div>
        {!forma && <button type="button" className="boton boton-principal" data-prueba="objetivo-nuevo" onClick={() => { setForma({ sugerencia: null }); setDicho(''); }}>{to.nuevo}</button>}
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}

      {forma && (
        <FormaDeObjetivo key={forma.sugerencia?.nombre ?? 'nuevo'} hoy={datos.hoy} sugerencia={forma.sugerencia} hayCredito={hayCredito}
          alGuardar={(texto) => { setForma(null); setDicho(texto); }} alCancelar={() => setForma(null)} />
      )}

      {datos.objetivos.length === 0 && !forma && (
        <div className="plan-vacio" data-prueba="plan-vacio">
          <p className="tenue sin-margen">{to.vacio}</p>
          <div className="plan-sugerencias">
            {sugerencias.map((s) => (
              <article key={s.clave} className="tarjeta plan-sugerencia" data-prueba={`sugerencia-${s.clave}`}>
                <h2>{s.nombre}</h2>
                <p className="sin-margen">{s.indicador}</p>
                <p className="tenue sin-margen">{s.que}</p>
                <button type="button" className="boton" data-prueba={`sugerencia-usar-${s.clave}`} onClick={() => { setForma({ sugerencia: s }); setDicho(''); }}>{to.usar}</button>
              </article>
            ))}
          </div>
        </div>
      )}

      <div className="plan-objetivos" data-prueba="plan-objetivos">
        {datos.objetivos.map((o) => <TarjetaDeObjetivo key={o.id} o={o} alAbrir={() => alAbrir(o.id)} />)}
      </div>

      {datos.archivados.length > 0 && (
        <div className="plan-archivados">
          <button type="button" className="boton-enlace" data-prueba="plan-ver-archivados" aria-expanded={verArchivados} onClick={() => setVerArchivados(!verArchivados)}>
            {verArchivados ? to.ocultarArchivados : `${to.verArchivados} · ${to.archivados(datos.archivados.length)}`}
          </button>
          {verArchivados && <div className="plan-objetivos" data-prueba="plan-archivados">{datos.archivados.map((o) => <TarjetaDeObjetivo key={o.id} o={o} alAbrir={() => alAbrir(o.id)} />)}</div>}
        </div>
      )}
    </section>
  );
}

/** Un objetivo de un vistazo: anillo con el avance, de dónde a dónde y cuánto falta para el corte. */
function TarjetaDeObjetivo({ o, alAbrir }: { o: ObjetivoResumen; alAbrir: () => void }) {
  const de = datoDe(o);
  return (
    <button type="button" className={`tarjeta plan-objetivo plan-tono-${TONO[o.situacion]}`} data-prueba={`objetivo-${o.nombre}`} data-situacion={o.situacion}
      data-avance={o.avancePb ?? ''} aria-label={to.abrir(o.nombre)} onClick={alAbrir}>
      <Anillo porcion={(o.avancePb ?? 0) / 10_000} tamano={76}>{o.avancePb === null ? '—' : `${Math.floor(o.avancePb / 100)}%`}</Anillo>
      <span className="plan-objetivo-cuerpo">
        <span className="plan-objetivo-nombre">{o.nombre}</span>
        <span className="tenue">{o.indicador}</span>
        <span className="plan-objetivo-cifras" data-prueba="objetivo-cifras">
          <strong>{valor(o.actual, o.unidad)}</strong>
          {o.meta !== null && <span> {textos.plan.objetivos.meta.toLowerCase()} {valor(o.meta, o.unidad)}</span>}
          {de && <span className="tenue"> · {to.actualDe(de)}</span>}
        </span>
        <span className="plan-objetivo-pie">
          <span className={`marca marca-${TONO[o.situacion]}`} data-prueba="objetivo-situacion">{to.situacion[o.situacion]}</span>
          {o.aviso !== null && <span className="marca marca-ambar" data-prueba="objetivo-aviso-corto">{to.avisoCorto[o.aviso]}</span>}
          <span className="marca marca-gris">{to.fuentes[o.fuente]}</span>
          {o.archivadoEn !== null && <span className="marca marca-gris">{to.archivadoMarca}</span>}
          {o.hitos.total > 0 && <span className="marca marca-gris" data-prueba="objetivo-hitos-cuenta">{t.hitos.enTarjeta(o.hitos.aceptados, o.hitos.total)}</span>}
          {o.fichas.total > 0 && <span className="marca marca-gris" data-prueba="objetivo-fichas-marca">{to.fichas.enTarjeta(o.fichas.total)}</span>}
          <span className="tenue">{to.corte(diaCorto(o.corte))} · {plazo(o)}</span>
        </span>
      </span>
    </button>
  );
}

/** Nuevo objetivo o cambios a uno. La forma de medir y la unidad se eligen una sola vez. */
function FormaDeObjetivo({ hoy, sugerencia, hayCredito, actual, alGuardar, alCancelar }: {
  hoy: string; sugerencia: Sugerencia | null; hayCredito: boolean; actual?: ObjetivoResumen; alGuardar: (dicho: string) => void; alCancelar: () => void;
}) {
  const f = to.forma;
  const [nombre, setNombre] = useState(actual?.nombre ?? sugerencia?.nombre ?? '');
  const [razon, setRazon] = useState(actual?.razon ?? sugerencia?.razon ?? '');
  const [indicador, setIndicador] = useState(actual?.indicador ?? sugerencia?.indicador ?? '');
  const [fuente, setFuente] = useState<FuenteDeObjetivo>(actual?.fuente ?? sugerencia?.fuente ?? 'manual');
  const [unidadElegida, setUnidad] = useState<UnidadDeObjetivo>(actual?.unidad ?? sugerencia?.unidad ?? 'cantidad');
  const unidad: UnidadDeObjetivo = fuente === 'manual' ? unidadElegida : 'porcentaje';
  const [base, setBase] = useState(actual && actual.base !== null ? valorDeObjetivoEditable(actual.base, actual.unidad) : '');
  const [meta, setMeta] = useState(actual && actual.meta !== null && actual.fuente === 'manual' ? valorDeObjetivoEditable(actual.meta, actual.unidad) : '');
  const [corte, setCorte] = useState(actual?.corte ?? sugerencia?.corte ?? `${hoy.slice(0, 4)}-12-31`);
  const [inicio, setInicio] = useState(actual?.inicio ?? '');
  const [fuenteNota, setFuenteNota] = useState(actual?.fuenteNota ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const pideMeta = fuente === 'manual', pideBase = fuente !== 'hitos', pideInicio = fuente !== 'credito';
  // Los meses que va a contar la proyeccion, dichos antes de guardar: del mes en que empieza al mes del corte.
  const empieza = inicio !== '' ? inicio : actual?.empieza ?? hoy;
  const mesesContados = /^\d{4}-\d{2}-\d{2}$/.test(corte) && /^\d{4}-\d{2}-\d{2}$/.test(empieza) ? mesesDeUnMesAOtro(mesDeUnDia(empieza), mesDeUnDia(corte)) : null;
  const mesConAnio = (d: string): string => `${textos.credito.meses[Number(d.slice(5, 7)) - 1]!.toLowerCase()} de ${d.slice(0, 4)}`;
  const eneroDelCorte = /^\d{4}-\d{2}-\d{2}$/.test(corte) ? `${corte.slice(0, 4)}-01-01` : null;

  async function guardar(): Promise<void> {
    const b = base.trim() === '' ? null : aValorDeObjetivo(base, unidad), m = meta.trim() === '' ? null : aValorDeObjetivo(meta, unidad);
    const invalidos = [
      ...(pideBase && base.trim() !== '' && b === null ? [`${fuente === 'credito' ? f.baseCredito : f.base}: ${to.lectura.valorInvalido[unidad]}`] : []),
      ...(pideMeta && meta.trim() !== '' && m === null ? [`${f.meta}: ${to.lectura.valorInvalido[unidad]}`] : []),
    ];
    if (invalidos.length > 0) { setFallas(invalidos); return; }
    const comunes = { nombre, razon: razon.trim() === '' ? null : razon, indicador, fuenteNota: fuenteNota.trim() === '' ? null : fuenteNota, corte, ...(pideBase ? { base: b } : {}), ...(pideMeta ? { meta: m } : {}),
      ...(pideInicio && (inicio !== '' || (actual?.inicio ?? null) !== null) ? { inicio: inicio === '' ? null : inicio } : {}) };
    const r = actual
      ? await ordenar<ResultadoObjetivo>('editarObjetivo', operacionId, { objetivoId: actual.id, version: actual.version, ...comunes })
      : await ordenar<ResultadoObjetivo>('crearObjetivo', operacionId, { ...comunes, unidad, fuente });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(!actual ? f.creado : r.datos.cambio ? f.cambiado : f.sinCambio);
  }

  return (
    <section className="tarjeta" aria-labelledby="objetivo-forma-titulo" data-prueba="objetivo-forma">
      <h2 id="objetivo-forma-titulo">{actual ? f.tituloEditar : f.tituloNuevo}</h2>
      <form className="formulario" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
        <div className="campo"><label htmlFor="objetivo-nombre">{f.nombre}</label>
          <input id="objetivo-nombre" className="entrada" maxLength={200} placeholder={f.nombreEjemplo} value={nombre} autoFocus data-prueba="objetivo-nombre" onChange={(ev) => setNombre(ev.target.value)} /></div>
        <div className="campo"><label htmlFor="objetivo-indicador">{f.indicador}</label>
          <input id="objetivo-indicador" className="entrada" maxLength={500} placeholder={f.indicadorEjemplo} value={indicador} data-prueba="objetivo-indicador" onChange={(ev) => setIndicador(ev.target.value)} /></div>
        <div className="campo"><label htmlFor="objetivo-razon">{f.razon}</label>
          <input id="objetivo-razon" className="entrada" maxLength={500} value={razon} data-prueba="objetivo-razon" onChange={(ev) => setRazon(ev.target.value)} /></div>

        {actual ? <p className="tenue sin-margen" data-prueba="objetivo-fijos">{to.fuentes[actual.fuente]} · {to.unidades[actual.unidad]}. {f.fijos}</p> : (
          <fieldset className="campo plan-fuentes">
            <legend>{f.fuente}</legend>
            {(['manual', 'hitos', 'credito'] as const).map((x) => (
              <label key={x} className={`plan-fuente${fuente === x ? ' plan-fuente-elegida' : ''}`}>
                <input type="radio" name="objetivo-fuente" value={x} checked={fuente === x} disabled={x === 'credito' && hayCredito} data-prueba={`objetivo-fuente-${x}`} onChange={() => setFuente(x)} />
                <span><strong>{to.fuentes[x]}</strong><span className="tenue"> {f.fuenteAyuda[x]}</span></span>
              </label>
            ))}
          </fieldset>
        )}

        <div className="fila-campos">
          {!actual && fuente === 'manual' && (
            <div className="campo"><label htmlFor="objetivo-unidad">{f.unidad}</label>
              <select id="objetivo-unidad" className="entrada" value={unidadElegida} data-prueba="objetivo-unidad" onChange={(ev) => setUnidad(ev.target.value as UnidadDeObjetivo)}>
                {(['cantidad', 'porcentaje', 'dinero'] as const).map((u) => <option key={u} value={u}>{to.unidades[u]}</option>)}
              </select></div>
          )}
          {pideBase && (
            <div className="campo"><label htmlFor="objetivo-base">{fuente === 'credito' ? f.baseCredito : f.base}</label>
              <input id="objetivo-base" className="entrada entrada-dinero" inputMode="decimal" value={base} aria-describedby="objetivo-base-ayuda" data-prueba="objetivo-base" onChange={(ev) => setBase(ev.target.value)} />
              <span id="objetivo-base-ayuda" className="ayuda">{fuente === 'credito' ? f.baseCreditoAyuda : f.baseAyuda}</span></div>
          )}
          {pideMeta && (
            <div className="campo"><label htmlFor="objetivo-meta">{f.meta}</label>
              <input id="objetivo-meta" className="entrada entrada-dinero" inputMode="decimal" value={meta} data-prueba="objetivo-meta" onChange={(ev) => setMeta(ev.target.value)} /></div>
          )}
          {pideInicio && (
            <div className="campo"><label htmlFor="objetivo-inicio">{f.inicio}</label>
              <input id="objetivo-inicio" className="entrada" type="date" value={inicio} max={corte} aria-describedby="objetivo-periodo" data-prueba="objetivo-inicio" onChange={(ev) => setInicio(ev.target.value)} /></div>
          )}
          <div className="campo"><label htmlFor="objetivo-corte">{f.corte}</label>
            <input id="objetivo-corte" className="entrada" type="date" value={corte} data-prueba="objetivo-corte" onChange={(ev) => setCorte(ev.target.value)} /></div>
        </div>
        {pideInicio && mesesContados !== null && (
          <p id="objetivo-periodo" className="tenue sin-margen" data-prueba="objetivo-periodo">
            {mesesContados === 0 ? f.periodoVacio : f.periodo(mesesContados, mesConAnio(empieza), mesConAnio(corte))}{' '}
            {inicio === '' && (actual ? f.inicioVacioEditar : f.inicioVacio)}{' '}
            {eneroDelCorte !== null && inicio !== eneroDelCorte && empieza.slice(0, 7) !== eneroDelCorte.slice(0, 7) && (
              <button type="button" className="boton-enlace" data-prueba="objetivo-desde-enero" onClick={() => setInicio(eneroDelCorte)}>{f.desdeEnero(corte.slice(0, 4))}</button>
            )}
          </p>
        )}
        <div className="campo"><label htmlFor="objetivo-fuente-nota">{f.fuenteNota}</label>
          <input id="objetivo-fuente-nota" className="entrada" maxLength={500} placeholder={f.fuenteNotaEjemplo} value={fuenteNota} data-prueba="objetivo-fuente-nota" onChange={(ev) => setFuenteNota(ev.target.value)} /></div>

        {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="objetivo-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
        <div className="cierre-forma-botones">
          <button type="submit" className="boton boton-principal" data-prueba="objetivo-guardar">{actual ? f.guardarCambios : f.guardar}</button>
          <button type="button" className="boton-enlace" data-prueba="objetivo-cancelar" onClick={alCancelar}>{f.cancelar}</button>
        </div>
      </form>
    </section>
  );
}

/** Un objetivo abierto: de dónde parte, dónde va y a dónde debe llegar; de dónde sale el número; y todo lo que le ha pasado. */
function Objetivo({ objetivoId, alVolver, alIr, alAbrirFicha, alAbrirProyecto, alAbrirDecision }: {
  objetivoId: string; alVolver: () => void; alIr: (seccion: 'credito') => void; alAbrirFicha: (fichaId: string) => void; alAbrirProyecto: (proyectoId: string) => void;
  alAbrirDecision: (decisionId: string) => void;
}) {
  const { datos, codigo } = useConsulta<ObjetivoDetalle>('objetivo', { objetivoId });
  const [editando, setEditando] = useState(false);
  const [dicho, setDicho] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span> <button type="button" className="boton" onClick={alVolver}>{to.volver}</button></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const o = datos.objetivo, archivado = o.archivadoEn !== null;
  const partida = o.base ?? 0;
  /** Dónde cae cada marca en la barra: la partida a la izquierda y la meta a la derecha (también cuando la meta es bajar). */
  const lleno = Math.min(100, (o.avancePb ?? 0) / 100);

  async function archivar(valorNuevo: boolean): Promise<void> {
    const r = await ordenar<ResultadoObjetivo>('archivarObjetivo', operacionId, { objetivoId: o.id, version: o.version, archivar: valorNuevo });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setDicho(valorNuevo ? to.archivado : to.restaurado);
  }

  return (
    <section className="plan" data-prueba="objetivo-abierto" data-situacion={o.situacion} data-avance={o.avancePb ?? ''}>
      <button type="button" className="boton-enlace" data-prueba="objetivo-volver" onClick={alVolver}>‹ {to.volver}</button>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="objetivo-titulo">{o.nombre}</h1>
          <p className="plan-objetivo-pie">
            <span className={`marca marca-${TONO[o.situacion]}`} data-prueba="objetivo-situacion">{to.situacion[o.situacion]}</span>
            <span className="marca marca-gris">{to.fuentes[o.fuente]}</span>
            {archivado && <span className="marca marca-gris" data-prueba="objetivo-archivado">{to.archivadoMarca}</span>}
            <span className="tenue">{o.inicio !== null && <span data-prueba="objetivo-empieza">{to.empieza(diaCompleto(o.inicio))} · </span>}{to.corte(diaCompleto(o.corte))} · {plazo(o)}</span>
          </p>
        </div>
        <div className="botones">
          {!archivado && !editando && <button type="button" className="boton" data-prueba="objetivo-editar" onClick={() => { setEditando(true); setDicho(''); }}>{to.editar}</button>}
          <button type="button" className="boton" data-prueba="objetivo-archivar" onClick={() => void archivar(!archivado)}>{archivado ? to.restaurar : to.archivar}</button>
        </div>
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {o.aviso !== null && <p className="franja franja-ambar sin-margen" role="note" data-prueba="objetivo-aviso" data-aviso={o.aviso}>{to.aviso[o.aviso]}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="objetivo-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}

      {editando && <FormaDeObjetivo hoy={datos.hoy} sugerencia={null} hayCredito actual={o} alGuardar={(texto) => { setEditando(false); setDicho(texto); }} alCancelar={() => setEditando(false)} />}

      <div className="credito-cifras">
        <div className="cifra" data-prueba="cifra-partida"><span className="cifra-nombre">{to.partida}</span><strong className="cifra-valor">{valor(partida, o.unidad)}</strong>
          <span className="cifra-detalle">{o.indicador}</span></div>
        <div className="cifra" data-prueba="cifra-hoy"><span className="cifra-nombre">{to.hoy}</span><strong className="cifra-valor">{valor(o.actual, o.unidad)}</strong>
          <span className="cifra-detalle">{o.actual === null ? to.sinDatosAyuda[o.fuente] : [...(o.avancePb === null ? [] : [to.avanceDe(`${conUnDecimal(o.avancePb)}%`)]), ...(datoDe(o) ? [to.actualDe(datoDe(o)!)] : [])].join(' · ')}</span></div>
        <div className="cifra" data-prueba="cifra-meta"><span className="cifra-nombre">{to.meta}</span><strong className="cifra-valor">{valor(o.meta, o.unidad)}</strong>
          <span className="cifra-detalle">{o.faltaParaLaMeta === null || o.faltaParaLaMeta === 0 || o.situacion === 'logrado' ? '' : `${to.falta}: ${o.unidad === 'porcentaje' ? to.puntos(conUnDecimal(o.faltaParaLaMeta)) : valor(o.faltaParaLaMeta, o.unidad)}`}</span></div>
      </div>
      <div className="credito-medidor plan-medidor" data-prueba="objetivo-medidor" role="img" aria-label={`${to.avance}: ${o.avancePb === null ? to.sinDatos : `${conUnDecimal(o.avancePb)}%`}`}>
        <span className="credito-medidor-lleno" style={{ width: `${lleno}%` }} />
      </div>
      {o.fuente === 'credito' && !o.metaFijada && <p className="tenue sin-margen" data-prueba="objetivo-meta-sin-fijar">{to.metaSinFijar}</p>}

      {(o.razon || o.fuenteNota) && (
        <dl className="plan-datos">
          {o.razon && <><dt>{to.razon}</dt><dd data-prueba="objetivo-razon-dicha">{o.razon}</dd></>}
          {o.fuenteNota && <><dt>{to.fuenteNota}</dt><dd>{o.fuenteNota}</dd></>}
        </dl>
      )}

      {o.fuente === 'credito' && (
        <section className="tarjeta" data-prueba="objetivo-de-credito">
          <h2>{to.deDonde}</h2>
          <p className="tenue sin-margen">{to.credito.explicacion} <button type="button" className="boton-enlace" data-prueba="objetivo-ir-a-credito" onClick={() => alIr('credito')}>{textos.paleta.irA(textos.nav.credito)}</button></p>
          {datos.meses.length === 0 ? <p className="vacio" data-prueba="objetivo-sin-meses">{to.credito.sinMeses}</p> : (
            <div className="tabla-envoltura">
              <table className="tabla-seguimiento tabla-credito" data-prueba="objetivo-meses">
                <thead><tr><th>{to.credito.columnas.mes}</th><th className="num">{to.credito.columnas.total}</th><th className="num">{to.credito.columnas.credito}</th><th className="num">{to.credito.columnas.acumulado}</th></tr></thead>
                <tbody>
                  {datos.meses.map((m) => (
                    <tr key={m.mes} data-prueba={`objetivo-mes-${Number(m.mes.slice(5))}`}>
                      <th scope="row">{nombreDeMes(m.mes)}{m.version > 1 && <span className="marca marca-gris">{to.credito.corregido(m.version)}</span>}</th>
                      <td className="num">${pesosDe(m.totalCentavos)}</td><td className="num">${pesosDe(m.creditoCentavos)}</td>
                      <td className="num"><strong>{m.acumuladoPb === null ? to.sinDatos : `${conUnDecimal(m.acumuladoPb)}%`}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {o.fuente === 'manual' && (
        <section className="tarjeta" data-prueba="objetivo-lecturas">
          <h2>{archivado ? to.lectura.lista : to.lectura.titulo}</h2>
          {!archivado && <FormaDeLectura key={datos.lecturas.length} o={o} hoy={datos.hoy} alGuardar={setDicho} />}
          {!archivado && <h3>{to.lectura.lista}</h3>}
          {datos.lecturas.length === 0 ? <p className="tenue sin-margen" data-prueba="lecturas-vacias">{to.lectura.vacia}</p> : (
            <ol className="plan-lecturas" data-prueba="lecturas">
              {datos.lecturas.map((l) => <Lectura key={l.numero} l={l} unidad={o.unidad} corregida={datos.lecturas.some((x) => x.fecha === l.fecha && x.numero > l.numero)} />)}
            </ol>
          )}
        </section>
      )}

      <Hitos o={o} hitos={datos.hitos} momento={datos} alDecir={setDicho} />

      <section className="tarjeta" data-prueba="objetivo-fichas" data-fichas={o.fichas.total}>
        <h2>{to.fichas.titulo}</h2>
        <p className="tenue sin-margen">{to.fichas.ayuda}</p>
        {datos.fichas.length === 0 ? <p className="vacio" data-prueba="objetivo-sin-fichas">{to.fichas.vacio}</p> : (
          <>
            <p className="sin-margen" data-prueba="objetivo-fichas-cuenta"><strong>{t.proyectos.cuenta(o.fichas.total, o.fichas.completadas, o.fichas.abiertas, o.fichas.canceladas)}</strong></p>
            <FichasDelPlan fichas={datos.fichas} alAbrir={alAbrirFicha} conLlegada />
          </>
        )}
      </section>

      {datos.proyectos.length > 0 && (
        <section className="tarjeta" data-prueba="objetivo-proyectos">
          <h2>{to.proyectosTitulo}</h2>
          <div className="plan-objetivos">
            {datos.proyectos.map((p) => <TarjetaDeProyecto key={p.id} p={p} alAbrir={() => alAbrirProyecto(p.id)} />)}
          </div>
        </section>
      )}

      <DecisionesDelPlan decisiones={datos.decisiones} ayuda={t.decisiones.enPlan.ayudaObjetivo} alAbrir={alAbrirDecision} />

      <HistorialDelPlan historial={datos.historial} momento={datos} prueba="objetivo-historial" />
    </section>
  );
}

function Lectura({ l, unidad, corregida }: { l: LecturaDeObjetivo; unidad: UnidadDeObjetivo; corregida: boolean }) {
  return (
    <li className={corregida ? 'plan-lectura-corregida' : ''} data-prueba={`lectura-${l.numero}`} data-vigente={l.vigente ? 'si' : 'no'}>
      <strong>{valorDeObjetivoLegible(l.valor, unidad)}</strong>
      <span>{diaCompleto(l.fecha)}</span>
      {l.vigente && <span className="marca marca-azul">{to.lectura.vigente}</span>}
      {corregida && <span className="marca marca-gris">{to.lectura.corregidaMarca}</span>}
      {l.nota && <span className="tenue">«{l.nota}»</span>}
    </li>
  );
}

/** Anotar el valor de un día. Corregir un día no borra: la lectura anterior queda en la lista, marcada. */
function FormaDeLectura({ o, hoy, alGuardar }: { o: ObjetivoResumen; hoy: string; alGuardar: (dicho: string) => void }) {
  const f = to.lectura;
  const [fecha, setFecha] = useState(hoy);
  const [texto, setTexto] = useState('');
  const [nota, setNota] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    const v = aValorDeObjetivo(texto, o.unidad);
    if (v === null) { setFallas([f.valorInvalido[o.unidad]]); return; }
    const r = await ordenar<ResultadoLectura>('registrarLectura', operacionId, { objetivoId: o.id, fecha, valor: v, nota: nota.trim() === '' ? null : nota });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setTexto(''); setNota('');
    alGuardar(!r.datos.nueva ? f.sinCambio : r.datos.corrige ? f.corregida : f.guardada);
  }
  return (
    <form className="formulario" noValidate data-prueba="lectura-forma" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
      <div className="fila-campos">
        <div className="campo"><label htmlFor="lectura-fecha">{f.fecha}</label>
          <input id="lectura-fecha" className="entrada" type="date" max={hoy} value={fecha} data-prueba="lectura-fecha" onChange={(ev) => setFecha(ev.target.value)} /></div>
        <div className="campo"><label htmlFor="lectura-valor">{f.valor}</label>
          <input id="lectura-valor" className="entrada entrada-dinero" inputMode="decimal" value={texto} data-prueba="lectura-valor" onChange={(ev) => setTexto(ev.target.value)} /></div>
        <div className="campo campo-ancho"><label htmlFor="lectura-nota">{f.nota}</label>
          <input id="lectura-nota" className="entrada" maxLength={500} placeholder={f.notaEjemplo} value={nota} data-prueba="lectura-nota" onChange={(ev) => setNota(ev.target.value)} /></div>
      </div>
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="lectura-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="cierre-forma-botones"><button type="submit" className="boton boton-principal" data-prueba="lectura-guardar">{f.guardar}</button></div>
    </form>
  );
}
