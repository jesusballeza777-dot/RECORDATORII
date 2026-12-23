import { useState } from 'react';
import type {
  EstadoFicha, FichaDelPlan, Momento, Plan as DatosDelPlan, ProyectoDetalle, ProyectoResumen, Proyectos as DatosDeProyectos, ResultadoProyecto,
} from '../../compartido/tipos';
import { conUnDecimal } from '../../dominio/credito';
import { COLUMNAS_DE_TABLERO, columnaDe, proyectoCerrado, type SituacionDeProyecto } from '../../dominio/proyectos';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Anillo, Icono } from '../componentes/Iconos';
import { cuando, diaCompleto, diaCorto, textosDeFalla } from '../formato';
import { renglonesDeEvento, tituloDeEvento } from '../ficha/Historial';
import { numeroDeFicha, textoDeError, textos } from '../textos';
import { DecisionesDelPlan } from './PlanTarjetaDeDecision';

const t = textos.plan, tp = t.proyectos, tf = tp.fichas;
const TONO: Record<SituacionDeProyecto, string> = { activo: 'azul', en_pausa: 'ambar', terminado: 'verde', cancelado: 'gris' };
const TONO_DE_ESTADO: Record<EstadoFicha, string> = {
  bandeja: 'gris', lista: 'gris', en_curso: 'azul', en_espera: 'ambar', bloqueada: 'rojo', por_validar: 'ambar', completada: 'verde', cancelada: 'gris',
};
const cuentaDicha = (p: { fichas: ProyectoResumen['fichas'] }): string =>
  (p.fichas.total === 0 ? tp.sinFichas : tp.cuenta(p.fichas.total, p.fichas.completadas, p.fichas.abiertas, p.fichas.canceladas));

/** Una ficha vista desde el plan: folio, de qué trata, cómo va y cuántas evidencias tiene. Al tocarla se abre. */
function TarjetaDeFicha({ f, alAbrir, conLlegada }: { f: FichaDelPlan; alAbrir: (fichaId: string) => void; conLlegada: boolean }) {
  return (
    <button type="button" className="plan-ficha" data-prueba={`plan-ficha-${f.numero}`} data-estado={f.estado} aria-label={tf.abrir(numeroDeFicha(f.numero))} onClick={() => alAbrir(f.id)}>
      <span className="plan-ficha-cabeza">
        <strong>{numeroDeFicha(f.numero)}</strong>
        <span className={`marca marca-${TONO_DE_ESTADO[f.estado]}`} data-prueba="plan-ficha-estado">{textos.estados[f.estado]}</span>
        <span className={f.evidencias > 0 ? 'marca marca-verde' : 'tenue'} data-prueba="plan-ficha-evidencias">{tf.evidencias(f.evidencias)}</span>
      </span>
      <span className="plan-ficha-texto">{f.titulo ?? f.texto}</span>
      {conLlegada && f.por.length > 0 && (
        <span className="plan-ficha-por tenue" data-prueba="plan-ficha-por">
          {tf.llegaPor}: {f.por.map((d) => `${t.vinculos.tipo[d.tipo]} «${d.nombre}»`).join(' · ')}
        </span>
      )}
    </button>
  );
}

/** Las fichas en lista: cada una aparece UNA vez aunque llegue por varios vínculos. */
export function FichasDelPlan({ fichas, alAbrir, conLlegada }: { fichas: FichaDelPlan[]; alAbrir: (fichaId: string) => void; conLlegada: boolean }) {
  return (
    <ul className="plan-fichas" data-prueba="plan-fichas">
      {fichas.map((f) => <li key={f.id}><TarjetaDeFicha f={f} alAbrir={alAbrir} conLlegada={conLlegada} /></li>)}
    </ul>
  );
}

/** Las mismas fichas en columnas, según cómo van. */
function Tablero({ fichas, alAbrir }: { fichas: FichaDelPlan[]; alAbrir: (fichaId: string) => void }) {
  return (
    <div className="plan-tablero" data-prueba="plan-tablero">
      {COLUMNAS_DE_TABLERO.map((c) => {
        const suyas = fichas.filter((f) => columnaDe(f.estado) === c);
        return (
          <section key={c} className={`plan-columna plan-columna-${c}`} data-prueba={`columna-${c}`} data-fichas={suyas.length} aria-label={tf.columnas[c]}>
            <h3>{tf.columnas[c]} <span className="plan-columna-cuenta">{suyas.length}</span></h3>
            {suyas.length === 0 ? <p className="tenue sin-margen">{tf.columnaVacia}</p>
              : suyas.map((f) => <TarjetaDeFicha key={f.id} f={f} alAbrir={alAbrir} conLlegada={false} />)}
          </section>
        );
      })}
    </div>
  );
}

/** La pestaña «Proyectos»: los que siguen y, aparte, los terminados y cancelados. */
export function Proyectos({ alAbrir }: { alAbrir: (proyectoId: string) => void }) {
  const { datos, codigo } = useConsulta<DatosDeProyectos>('proyectos');
  const [forma, setForma] = useState(false);
  const [verCerrados, setVerCerrados] = useState(false);
  const [dicho, setDicho] = useState('');

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;

  return (
    <section className="plan" data-prueba="proyectos">
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.proyectos}</h1>
          <p className="tenue sin-margen">{tp.subtitulo}</p>
        </div>
        {!forma && <button type="button" className="boton boton-principal" data-prueba="proyecto-nuevo" onClick={() => { setForma(true); setDicho(''); }}>{tp.nuevo}</button>}
      </div>
      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {forma && <FormaDeProyecto alGuardar={(texto) => { setForma(false); setDicho(texto); }} alCancelar={() => setForma(false)} />}
      {datos.proyectos.length === 0 && !forma && <p className="vacio" data-prueba="proyectos-vacio">{datos.cerrados.length === 0 ? tp.vacio : tp.sinAbiertos}</p>}
      <div className="plan-objetivos" data-prueba="proyectos-lista">
        {datos.proyectos.map((p) => <TarjetaDeProyecto key={p.id} p={p} alAbrir={() => alAbrir(p.id)} />)}
      </div>
      {datos.cerrados.length > 0 && (
        <div className="plan-archivados">
          <button type="button" className="boton-enlace" data-prueba="proyectos-ver-cerrados" aria-expanded={verCerrados} onClick={() => setVerCerrados(!verCerrados)}>
            {verCerrados ? tp.ocultarCerrados : `${tp.verCerrados} · ${tp.cerrados(datos.cerrados.length)}`}
          </button>
          {verCerrados && <div className="plan-objetivos" data-prueba="proyectos-cerrados">{datos.cerrados.map((p) => <TarjetaDeProyecto key={p.id} p={p} alAbrir={() => alAbrir(p.id)} />)}</div>}
        </div>
      )}
    </section>
  );
}

/** Un proyecto de un vistazo: cuánto lleva completado, cómo está y cuándo termina. */
export function TarjetaDeProyecto({ p, alAbrir }: { p: ProyectoResumen; alAbrir: () => void }) {
  return (
    <button type="button" className={`tarjeta plan-objetivo plan-tono-${p.atrasado ? 'rojo' : TONO[p.situacion]}`} data-prueba={`proyecto-${p.nombre}`} data-situacion={p.situacion}
      data-fichas={p.fichas.total} aria-label={tp.abrir(p.nombre)} onClick={alAbrir}>
      <Anillo porcion={(p.fichas.avancePb ?? 0) / 10_000} tamano={76}>{p.fichas.avancePb === null ? '—' : `${Math.floor(p.fichas.avancePb / 100)}%`}</Anillo>
      <span className="plan-objetivo-cuerpo">
        <span className="plan-objetivo-nombre">{p.nombre}</span>
        {p.resultado && <span className="tenue">{p.resultado}</span>}
        <span className="plan-objetivo-cifras" data-prueba="proyecto-cuenta">{cuentaDicha(p)}</span>
        <span className="plan-objetivo-pie">
          <span className={`marca marca-${TONO[p.situacion]}`} data-prueba="proyecto-situacion">{tp.situacion[p.situacion]}</span>
          {p.atrasado && <span className="marca marca-rojo" data-prueba="proyecto-atrasado">{tp.atrasado}</span>}
          {p.objetivo && <span className="marca marca-gris">{p.objetivo.nombre}</span>}
          {p.fin && <span className="tenue">{tp.hasta(diaCorto(p.fin))}</span>}
        </span>
      </span>
    </button>
  );
}

/** Nuevo proyecto o cambios a uno. */
function FormaDeProyecto({ actual, alGuardar, alCancelar }: { actual?: ProyectoResumen; alGuardar: (dicho: string) => void; alCancelar: () => void }) {
  const f = tp.forma;
  const objetivos = useConsulta<DatosDelPlan>('objetivos').datos?.objetivos ?? [];
  const [nombre, setNombre] = useState(actual?.nombre ?? '');
  const [alcance, setAlcance] = useState(actual?.alcance ?? '');
  const [resultado, setResultado] = useState(actual?.resultado ?? '');
  const [inicio, setInicio] = useState(actual?.inicio ?? '');
  const [fin, setFin] = useState(actual?.fin ?? '');
  const [objetivoId, setObjetivoId] = useState(actual?.objetivo?.id ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  // El objetivo de siempre se sigue viendo aunque hoy esté archivado.
  const opciones = [...objetivos.map((o) => ({ id: o.id, nombre: o.nombre })), ...(actual?.objetivo && !objetivos.some((o) => o.id === actual.objetivo!.id) ? [actual.objetivo] : [])];

  async function guardar(): Promise<void> {
    const comunes = { nombre, alcance: alcance.trim() || null, resultado: resultado.trim() || null, inicio: inicio || null, fin: fin || null, objetivoId: objetivoId || null };
    const r = actual
      ? await ordenar<ResultadoProyecto>('editarProyecto', operacionId, { proyectoId: actual.id, version: actual.version, ...comunes })
      : await ordenar<ResultadoProyecto>('crearProyecto', operacionId, comunes);
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(!actual ? tp.dicho.creado : r.datos.cambio ? tp.dicho.editado : tp.dicho.sinCambio);
  }

  return (
    <section className="tarjeta" data-prueba="proyecto-forma">
      <h2>{actual ? f.tituloCambiar : f.titulo}</h2>
      <form className="formulario" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="campo campo-ancho">
          <label htmlFor="proyecto-nombre">{f.nombre}</label>
          <input id="proyecto-nombre" className="entrada" data-prueba="proyecto-nombre" autoFocus maxLength={200} placeholder={f.nombreEjemplo} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="campo campo-ancho">
          <label htmlFor="proyecto-resultado">{f.resultado}</label>
          <textarea id="proyecto-resultado" className="entrada" data-prueba="proyecto-resultado" rows={2} maxLength={2000} value={resultado} onChange={(e) => setResultado(e.target.value)} />
        </div>
        <div className="campo campo-ancho">
          <label htmlFor="proyecto-alcance">{f.alcance}</label>
          <textarea id="proyecto-alcance" className="entrada" data-prueba="proyecto-alcance" rows={2} maxLength={2000} value={alcance} onChange={(e) => setAlcance(e.target.value)} />
        </div>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="proyecto-inicio">{f.inicio}</label>
            <input id="proyecto-inicio" type="date" className="entrada" data-prueba="proyecto-inicio" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="proyecto-fin">{f.fin}</label>
            <input id="proyecto-fin" type="date" className="entrada" data-prueba="proyecto-fin" value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="proyecto-objetivo">{f.objetivo}</label>
            <select id="proyecto-objetivo" className="entrada" data-prueba="proyecto-objetivo" value={objetivoId} onChange={(e) => setObjetivoId(e.target.value)}>
              <option value="">{f.sinObjetivo}</option>
              {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
          </div>
        </div>
        {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="proyecto-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
        <div className="cierre-forma-botones">
          <button type="submit" className="boton boton-principal" data-prueba="proyecto-guardar">{actual ? f.guardarCambios : f.guardar}</button>
          <button type="button" className="boton-enlace" data-prueba="proyecto-cancelar-forma" onClick={alCancelar}>{f.cancelar}</button>
        </div>
      </form>
    </section>
  );
}

type Pedido = { situacion: 'en_pausa' | 'cancelado' | 'terminado' } | null;

/** Un proyecto abierto: qué busca, cómo va, sus fichas en lista o en tablero, y todo lo que le ha pasado. */
export function Proyecto({ proyectoId, alVolver, alAbrirFicha, alAbrirObjetivo, alAbrirDecision }: {
  proyectoId: string; alVolver: () => void; alAbrirFicha: (fichaId: string) => void; alAbrirObjetivo: (objetivoId: string) => void;
  alAbrirDecision: (decisionId: string) => void;
}) {
  const { datos, codigo } = useConsulta<ProyectoDetalle>('proyecto', { proyectoId });
  const [editando, setEditando] = useState(false);
  const [modo, setModo] = useState<'lista' | 'tablero'>('lista');
  const [pedido, setPedido] = useState<Pedido>(null);
  const [motivo, setMotivo] = useState('');
  const [dicho, setDicho] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span> <button type="button" className="boton" onClick={alVolver}>{tp.volver}</button></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const p = datos.proyecto, cerrado = proyectoCerrado(p.situacion);

  async function cambiar(situacion: SituacionDeProyecto, porQue?: string): Promise<void> {
    const r = await ordenar<ResultadoProyecto>('cambiarSituacionDeProyecto', operacionId, { proyectoId: p.id, version: p.version, situacion, ...(porQue !== undefined ? { motivo: porQue } : {}) });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setPedido(null); setMotivo(''); setDicho(tp.dicho[situacion]);
  }
  const pedir = (situacion: 'en_pausa' | 'cancelado' | 'terminado'): void => {
    setDicho(''); setFallas([]); setMotivo('');
    if (situacion === 'terminado' && p.fichas.abiertas === 0) void cambiar('terminado'); else setPedido({ situacion });
  };

  return (
    <section className="plan" data-prueba="proyecto-abierto" data-situacion={p.situacion} data-fichas={p.fichas.total}>
      <button type="button" className="boton-enlace" data-prueba="proyecto-volver" onClick={alVolver}>‹ {tp.volver}</button>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="proyecto-titulo">{p.nombre}</h1>
          <p className="plan-objetivo-pie">
            <span className={`marca marca-${TONO[p.situacion]}`} data-prueba="proyecto-situacion">{tp.situacion[p.situacion]}</span>
            {p.atrasado && <span className="marca marca-rojo" data-prueba="proyecto-atrasado">{tp.atrasado}</span>}
            {p.inicio && <span className="tenue">{tp.de(diaCompleto(p.inicio))}</span>}
            {p.fin && <span className="tenue">{tp.hasta(diaCompleto(p.fin))}</span>}
          </p>
        </div>
        <div className="botones">
          {!cerrado && !editando && <button type="button" className="boton" data-prueba="proyecto-editar" onClick={() => { setEditando(true); setDicho(''); setPedido(null); }}>{tp.editar}</button>}
          {p.situacion === 'activo' && <button type="button" className="boton" data-prueba="proyecto-pausar" onClick={() => pedir('en_pausa')}>{tp.pausar}</button>}
          {p.situacion === 'en_pausa' && <button type="button" className="boton" data-prueba="proyecto-reanudar" onClick={() => void cambiar('activo')}>{tp.reanudar}</button>}
          {!cerrado && <button type="button" className="boton" data-prueba="proyecto-terminar" onClick={() => pedir('terminado')}>{tp.terminar}</button>}
          {!cerrado && <button type="button" className="boton-enlace" data-prueba="proyecto-cancelar" onClick={() => pedir('cancelado')}>{tp.cancelar}</button>}
          {cerrado && <button type="button" className="boton" data-prueba="proyecto-reabrir" onClick={() => void cambiar('activo')}>{tp.reabrir}</button>}
        </div>
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}

      {pedido && (
        <form className="tarjeta formulario" noValidate data-prueba="proyecto-pedido" onSubmit={(e) => { e.preventDefault(); void cambiar(pedido.situacion, pedido.situacion === 'terminado' ? undefined : motivo); }}>
          {pedido.situacion === 'terminado' ? <p className="sin-margen" data-prueba="proyecto-quedan">{tp.quedanAbiertas(p.fichas.abiertas)}</p> : (
            <div className="campo campo-ancho">
              <label htmlFor="proyecto-motivo">{tp.motivoDe[pedido.situacion]}</label>
              <input id="proyecto-motivo" className="entrada" data-prueba="proyecto-motivo" autoFocus maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
          )}
          {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="proyecto-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
          <div className="cierre-forma-botones">
            <button type="submit" className="boton boton-principal" data-prueba="proyecto-confirmar">{pedido.situacion === 'terminado' ? tp.terminar : tp.confirmar[pedido.situacion]}</button>
            <button type="button" className="boton-enlace" data-prueba="proyecto-no-cambiar" onClick={() => { setPedido(null); setFallas([]); }}>{tp.noCambiar}</button>
          </div>
        </form>
      )}
      {!pedido && fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="proyecto-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}

      {editando && <FormaDeProyecto actual={p} alGuardar={(texto) => { setEditando(false); setDicho(texto); }} alCancelar={() => setEditando(false)} />}

      <div className="credito-cifras">
        <div className="cifra" data-prueba="cifra-fichas"><span className="cifra-nombre">{tp.cifras.fichas}</span><strong className="cifra-valor">{p.fichas.total}</strong>
          <span className="cifra-detalle">{cuentaDicha(p)}</span></div>
        <div className="cifra" data-prueba="cifra-completado"><span className="cifra-nombre">{tp.cifras.completado}</span>
          <strong className="cifra-valor">{p.fichas.avancePb === null ? '—' : `${conUnDecimal(p.fichas.avancePb)}%`}</strong>
          <span className="cifra-detalle">{p.fichas.avancePb === null ? tp.sinFichas : tp.completado(`${p.fichas.completadas} / ${p.fichas.total - p.fichas.canceladas}`)}</span></div>
        <div className="cifra" data-prueba="cifra-abiertas"><span className="cifra-nombre">{tp.cifras.abiertas}</span><strong className="cifra-valor">{p.fichas.abiertas}</strong>
          <span className="cifra-detalle">{p.fichas.total > 0 && p.fichas.abiertas === 0 ? tp.cifras.sinAbiertas : p.fin ? tp.hasta(diaCorto(p.fin)) : ''}</span></div>
      </div>
      <div className="credito-medidor plan-medidor" role="img" aria-label={tp.completado(p.fichas.avancePb === null ? '—' : `${conUnDecimal(p.fichas.avancePb)}%`)}>
        <span className="credito-medidor-lleno" style={{ width: `${(p.fichas.avancePb ?? 0) / 100}%` }} />
      </div>

      {(p.resultado || p.alcance || p.motivo || p.objetivo) && (
        <dl className="plan-datos" data-prueba="proyecto-datos">
          {p.motivo && <><dt>{tp.motivo}</dt><dd data-prueba="proyecto-motivo-dicho">{p.motivo}</dd></>}
          {p.resultado && <><dt>{tp.resultado}</dt><dd>{p.resultado}</dd></>}
          {p.alcance && <><dt>{tp.alcance}</dt><dd>{p.alcance}</dd></>}
          {p.objetivo && <><dt>{tp.sirveA}</dt><dd><button type="button" className="boton-enlace" data-prueba="proyecto-ir-a-objetivo" onClick={() => alAbrirObjetivo(p.objetivo!.id)}>{p.objetivo.nombre}</button></dd></>}
        </dl>
      )}

      <section className="tarjeta" data-prueba="proyecto-fichas">
        <div className="hitos-cabeza">
          <div>
            <h2>{tf.titulo}</h2>
            <p className="tenue sin-margen">{tf.ayuda}</p>
          </div>
          {datos.fichas.length > 0 && (
            <div className="plan-modos" role="group" aria-label={tf.verComo}>
              <button type="button" className={`boton boton-chico${modo === 'lista' ? ' plan-modo-activo' : ''}`} aria-pressed={modo === 'lista'} data-prueba="proyecto-ver-lista" onClick={() => setModo('lista')}>{tf.lista}</button>
              <button type="button" className={`boton boton-chico${modo === 'tablero' ? ' plan-modo-activo' : ''}`} aria-pressed={modo === 'tablero'} data-prueba="proyecto-ver-tablero" onClick={() => setModo('tablero')}>{tf.tablero}</button>
            </div>
          )}
        </div>
        {datos.fichas.length === 0 ? <p className="vacio" data-prueba="proyecto-sin-fichas">{tf.vacio}</p>
          : modo === 'lista' ? <FichasDelPlan fichas={datos.fichas} alAbrir={alAbrirFicha} conLlegada={false} /> : <Tablero fichas={datos.fichas} alAbrir={alAbrirFicha} />}
      </section>

      <DecisionesDelPlan decisiones={datos.decisiones} ayuda={t.decisiones.enPlan.ayudaProyecto} alAbrir={alAbrirDecision} />

      <HistorialDelPlan historial={datos.historial} momento={datos} prueba="proyecto-historial" />
    </section>
  );
}

/** Lo que le ha pasado a algo del plan, del más nuevo al más viejo. */
export function HistorialDelPlan({ historial, momento, prueba }: { historial: ProyectoDetalle['historial']; momento: Momento; prueba: string }) {
  return (
    <section className="tarjeta" data-prueba={prueba}>
      <h2>{t.objetivos.historial}</h2>
      <ol className="linea-de-tiempo">
        {historial.map((e) => (
          <li key={e.id} data-tipo={e.tipo}>
            <time dateTime={e.ocurridoEn}>{cuando(e.ocurridoEn, momento)}</time>
            <div>
              <strong>{tituloDeEvento(e)}</strong>
              {renglonesDeEvento(e, momento).map((r) => <div key={r} className="cambio">{r}</div>)}
              {e.motivo && <div className="cambio">{textos.historial.motivo}: «{e.motivo}»</div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
