import { useState } from 'react';
import type { EscenarioGuardado, Momento, ProyeccionDeObjetivo, Proyecciones as DatosDeProyecciones, ResultadoEscenario, ResultadoObjetivo } from '../../compartido/tipos';
import { aPuntosBase } from '../../dominio/condiciones';
import { conUnDecimal } from '../../dominio/credito';
import { baseDeEscenario, supuestosAlDia, supuestosCambiados, type SupuestosDeEscenario } from '../../dominio/escenario';
import { cifraDeProyeccion, TODO_EN_PB } from '../../dominio/proyeccion';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, diaCompleto, textosDeFalla } from '../formato';
import { GraficaDeProyeccion } from '../plan/GraficaDeProyeccion';
import { PanelDeEscenario } from '../plan/PanelDeEscenario';
import { textoDeError, textos } from '../textos';

const t = textos.plan, tp = t.proyecciones;
const nombreDeMes = (mes: string, conAnio: boolean): string => `${textos.credito.mesesCortos[Number(mes.slice(5)) - 1]!}${conAnio ? ` ${mes.slice(2, 4)}` : ''}`;

/** Como se escriben las cifras de un objetivo: un nivel («60.0%», «$720,000», «96») o una diferencia («5.0 puntos», «8»). */
export function cifrasDe(p: { unidad: ProyeccionDeObjetivo['unidad']; partida: number; sentido: 1 | -1 }) {
  const cifra = (x: number): string => cifraDeProyeccion(x, p.unidad);
  return {
    /** Un valor del objetivo, contado desde la partida. */
    nivel: (x: number): string => `${cifra(p.partida + p.sentido * x)}${p.unidad === 'porcentaje' ? '%' : ''}`,
    /** Una diferencia: cuanto se avanza, cuanto falta. */
    paso: (x: number): string => (p.unidad === 'porcentaje' ? tp.puntos(cifra(x)) : cifra(x)),
    /** La misma diferencia en dos partes, para escribir grande el numero y chica su unidad. */
    numero: cifra, enPuntos: p.unidad === 'porcentaje',
  };
}

type Marca = keyof typeof tp.marca;
const TONO: Record<Marca, string> = { alcanza: 'verde', no_alcanza: 'ambar', sin_datos: 'gris', logrado: 'verde', no_logrado: 'rojo', sin_ritmo: 'gris' };
function marcaDe(p: ProyeccionDeObjetivo): Marca {
  if (p.lineal === null) return 'sin_datos';
  if (p.alcanza === null) return 'sin_ritmo';
  if (p.lineal.terminado) return p.alcanza ? 'logrado' : 'no_logrado';
  return p.alcanza ? 'alcanza' : 'no_alcanza';
}

/** La pestaña «Proyecciones» (H06.1): a donde llega cada objetivo si se sigue igual. Siempre rotulado como supuesto. */
export function Proyecciones({ alAbrirObjetivo }: { alAbrirObjetivo: (id: string) => void }) {
  const { datos, codigo } = useConsulta<DatosDeProyecciones>('proyecciones');
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  return (
    <section className="plan proyecciones" data-prueba="proyecciones">
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.proyecciones}</h1>
          <p className="tenue sin-margen">{tp.subtitulo}</p>
        </div>
      </div>
      <p className="franja franja-azul sin-margen proyecciones-supuesto" role="note" data-prueba="proyecciones-supuesto"><span><Icono nombre="ojo" tamano={16} /> <strong>{tp.supuestoTitulo}.</strong> {tp.supuesto}</span></p>
      {datos.objetivos.length === 0 && <p className="tenue" data-prueba="proyecciones-vacio">{tp.vacio}</p>}
      {datos.objetivos.map((p) => <TarjetaDeProyeccion key={p.objetivoId} p={p} m={datos} alAbrir={() => alAbrirObjetivo(p.objetivoId)} />)}
    </section>
  );
}

function TarjetaDeProyeccion({ p, m, alAbrir }: { p: ProyeccionDeObjetivo; m: Momento; alAbrir: () => void }) {
  const [editando, setEditando] = useState(false);
  const [dicho, setDicho] = useState('');
  const { nivel, paso, numero, enPuntos } = cifrasDe(p), marca = marcaDe(p), l = p.lineal, tc = tp.curva;
  const segunPlan = p.porCurva === null || p.porCurva.alcanza === null || l === null || l.terminado ? null : p.porCurva.alcanza ? 'alcanza' as const : 'no_alcanza' as const;
  const conAnio = p.meses.length > 12 || p.meses[0]?.slice(0, 4) !== p.meses.at(-1)?.slice(0, 4);

  return (
    <article className="tarjeta proyeccion" data-prueba="proyeccion" data-objetivo={p.objetivoId} data-marca={marca}>
      <header className="proyeccion-cabeza">
        <div>
          <h2 className="sin-margen"><button type="button" className="boton-enlace proyeccion-nombre" data-prueba="proyeccion-nombre" onClick={alAbrir} title={tp.abrir}>{p.nombre}</button></h2>
          <p className="tenue sin-margen">{p.indicador}</p>
        </div>
        <div className="proyeccion-marcas">
          <span className={`marca marca-${TONO[marca]}`} data-prueba="proyeccion-marca">{tp.marca[marca]}</span>
          {segunPlan && <span className={`marca marca-${TONO[segunPlan]}`} data-prueba="proyeccion-marca-plan" data-marca={segunPlan}>{tc.marca[segunPlan]}</span>}
        </div>
      </header>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="proyeccion-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}

      {l === null ? <p className="tenue sin-margen" data-prueba="proyeccion-sin-datos">{tp.sinDatos[p.sinDatos ?? 'sin_lecturas']}</p> : (
        <>
          <p className="sin-margen" data-prueba="proyeccion-llevas">
            {p.partida !== 0 && <>{tp.partiste(nivel(0), nivel(p.logrado))} </>}
            {l.totales === 0 ? tp.llevasSinMeses(paso(p.logrado)) : tp.llevas(paso(p.logrado), l.transcurridos, l.totales)}
            {p.sentido === -1 && <> <span className="tenue">{tp.esBajar}</span></>}
          </p>
          <div className="credito-cifras proyeccion-cifras">
            <div className="cifra" data-prueba="proyeccion-ritmo"><span className="cifra-nombre">{tp.cifras.ritmo}</span>
              <strong className="cifra-valor">{l.ritmo === null ? t.objetivos.sinDatos : <>{numero(l.ritmo)} <small>{enPuntos ? tp.puntosPorMes : tp.porMesCorto}</small></>}</strong>
              <span className="cifra-detalle">{l.ritmo === null ? tp.sinMesCompleto : tp.detalle.ritmo(paso(p.logrado), l.transcurridos)}</span></div>
            <div className="cifra" data-prueba="proyeccion-proyectado"><span className="cifra-nombre">{l.terminado ? tp.cifras.final : tp.cifras.proyectado}</span>
              <strong className="cifra-valor">{l.proyectado === null ? t.objetivos.sinDatos : nivel(l.proyectado)}</strong>
              <span className="cifra-detalle">{p.meta === null ? tp.detalle.sinMeta : tp.detalle.proyectado(nivel(p.meta))}</span></div>
            <div className="cifra" data-prueba="proyeccion-faltan"><span className="cifra-nombre">{tp.cifras.faltan}</span>
              <strong className="cifra-valor">{l.faltan === null ? t.objetivos.sinDatos : <>{numero(l.faltan)}{enPuntos && <> <small>{tp.soloPuntos}</small></>}</>}</strong>
              <span className="cifra-detalle">{l.faltan === null ? tp.detalle.sinMeta : l.faltan === 0 ? tp.detalle.logrado : tp.detalle.faltan}</span></div>
            <div className="cifra" data-prueba="proyeccion-necesario"><span className="cifra-nombre">{tp.cifras.necesario}</span>
              <strong className="cifra-valor">{l.necesario === null ? (l.restantes <= 0 ? '—' : t.objetivos.sinDatos) : <>{numero(l.necesario)} <small>{enPuntos ? tp.puntosPorMes : tp.porMesCorto}</small></>}</strong>
              <span className="cifra-detalle">{l.terminado ? tp.detalle.sinMeses : l.restantes <= 0 ? tp.detalle.ultimoMes : l.necesario === null ? tp.detalle.sinMeta : tp.detalle.necesario(l.restantes)}</span></div>
          </div>
          {!l.terminado && l.restantes <= 0 && l.totales > 0 && <p className="franja franja-azul sin-margen" role="note" data-prueba="proyeccion-ultimo-mes">{tp.ultimoMes(diaCompleto(p.corte))}</p>}
          {l.topado && <p className="tenue sin-margen" data-prueba="proyeccion-topado">{tp.topado}</p>}

          {p.credito && (
            <div className="proyeccion-notas">
              {p.credito.cierrePb !== null && <p className="sin-margen" data-prueba="proyeccion-cierre">{tp.credito.cierre(conUnDecimal(p.credito.cierrePb), conUnDecimal(p.credito.objetivoPb))}</p>}
              {p.credito.nota === null && p.credito.estimadoCentavos !== null && <p className="tenue sin-margen" data-prueba="proyeccion-estimado">{tp.credito.conEstimado(cifraDeProyeccion(p.credito.estimadoCentavos, 'dinero'))}</p>}
              {p.credito.nota !== null && <p className="franja franja-ambar sin-margen" role="note" data-prueba="proyeccion-nota" data-nota={p.credito.nota}>{tp.credito[p.credito.nota]}</p>}
              {p.credito.mesesSinMedir.length > 0 && <p className="franja franja-ambar sin-margen" role="note" data-prueba="proyeccion-sin-medir">{tp.credito.sinMedir(p.credito.mesesSinMedir.map((m) => textos.credito.meses[Number(m.slice(5)) - 1]!.toLowerCase()).join(', '))}</p>}
            </div>
          )}

          <GraficaDeProyeccion d={{ nombre: p.nombre, unidad: p.unidad, meses: p.meses, partida: p.partida, sentido: p.sentido, meta: p.meta, logrado: p.logrado, transcurridos: p.transcurridos,
            historia: p.historia, proyectado: l.proyectado, curva: p.curva?.pesos ?? null }} />

          {p.curva && p.porCurva && (
            <div className="proyeccion-curva" data-prueba="proyeccion-curva" data-origen={p.curva.origen}>
              <h3 className="sin-margen">{tc.titulo}</h3>
              <p className="tenue sin-margen">{tc.origen[p.curva.origen]} {tc.supuesto}</p>
              <div className="credito-cifras proyeccion-cifras">
                <div className="cifra cifra-chica" data-prueba="curva-planeado"><span className="cifra-nombre">{tc.planeado}</span>
                  <strong className="cifra-valor">{p.porCurva.planeado === null ? t.objetivos.sinDatos : nivel(p.porCurva.planeado)}</strong>
                  <span className="cifra-detalle">{tc.planeadoDetalle(conUnDecimal(p.porCurva.planeadoPb))}</span></div>
                <div className="cifra cifra-chica" data-prueba="curva-desvio"><span className="cifra-nombre">{tc.vas}</span>
                  <strong className="cifra-valor">{p.porCurva.desvio === null ? t.objetivos.sinDatos : p.porCurva.desvio === 0 ? tc.justo : p.porCurva.desvio > 0 ? tc.arriba(paso(p.porCurva.desvio)) : tc.abajo(paso(-p.porCurva.desvio))}</strong>
                  <span className="cifra-detalle">{tc.vasDetalle}</span></div>
                <div className="cifra cifra-chica" data-prueba="curva-proyectado"><span className="cifra-nombre">{l.terminado ? tp.cifras.final : tc.proyectado}</span>
                  <strong className="cifra-valor">{p.porCurva.proyectado === null ? t.objetivos.sinDatos : nivel(p.porCurva.proyectado)}</strong>
                  <span className="cifra-detalle">{p.porCurva.proyectado === null ? tc.proyectadoSinDatos : p.meta === null ? tp.detalle.sinMeta : tp.detalle.proyectado(nivel(p.meta))}</span></div>
              </div>
              {p.porCurva.necesarioPorMes.length > 0 && (
                <div className="curva-necesario" data-prueba="curva-necesario">
                  <span className="cifra-nombre">{tc.necesario}</span>
                  <ol className="curva-meses">
                    {p.porCurva.necesarioPorMes.map((x, i) => {
                      const mes = p.meses[p.transcurridos + i]!;
                      return <li key={mes} data-prueba={`curva-necesario-${mes}`}><span className="tenue">{nombreDeMes(mes, conAnio)}</span> <strong>{paso(x)}</strong></li>;
                    })}
                  </ol>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {p.curvaCaduca && !editando && <p className="franja franja-ambar sin-margen" role="note" data-prueba="curva-caduca">{tc.caduca}</p>}
      {p.admiteCurva && !editando && (
        <div className="proyeccion-acciones">
          <button type="button" className="boton" data-prueba="curva-escribir" onClick={() => { setEditando(true); setDicho(''); }}>{p.curva ? tc.cambiar : tc.escribir}</button>
        </div>
      )}
      {editando && <FormaDeCurva p={p} conAnio={conAnio} alGuardar={(texto) => { setEditando(false); setDicho(texto); }} alCancelar={() => setEditando(false)} />}
      <Escenarios p={p} m={m} alDecir={setDicho} />
    </article>
  );
}

/**
 * Los escenarios de un objetivo (H06.2): la lista de los guardados y el panel para probar uno.
 * Abrir, mover numeros y cerrar no escribe nada; guardar escribe solo el escenario.
 */
function Escenarios({ p, m, alDecir }: { p: ProyeccionDeObjetivo; m: Momento; alDecir: (texto: string) => void }) {
  const te = tp.escenarios;
  // null: cerrado. 'nuevo' o el id de un escenario guardado: el panel esta abierto.
  const [abierto, setAbierto] = useState<{ id: string | null; inicial?: SupuestosDeEscenario } | null>(null);
  const [verArchivados, setVerArchivados] = useState(false);
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const base = baseDeEscenario(p), cifra = (x: number): string => `${cifraDeProyeccion(x, p.unidad)}${p.unidad === 'porcentaje' ? '%' : ''}`;
  const guardado = abierto?.id ? p.escenarios.find((e) => e.id === abierto.id) ?? null : null;

  async function archivar(e: EscenarioGuardado, si: boolean): Promise<void> {
    const r = await ordenar<ResultadoEscenario>('archivarEscenario', operacionId, { escenarioId: e.id, version: e.version, archivar: si });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
    alDecir(si ? te.archivado(e.nombre) : te.restaurado(e.nombre));
  }
  const renglon = (e: EscenarioGuardado) => {
    const cambiados = supuestosCambiados(e.supuestos, e.baseUsada), llega = e.resultado.alcanza;
    return (
      <li key={e.id} className="escenario" data-prueba="escenario" data-nombre={e.nombre} data-archivado={e.archivadoEn !== null}>
        <div className="escenario-dato">
          <strong data-prueba="escenario-titulo">{e.nombre}</strong>
          {llega !== null && <span className={`marca marca-${llega ? 'verde' : 'ambar'}`} data-prueba="escenario-llega">{llega ? te.llega : te.noLlega}</span>}
          <span className="tenue" data-prueba="escenario-resumen">
            {e.resultado.proyectadoComoValor !== null && <>{te.resumen(cifra(e.resultado.proyectadoComoValor))} · </>}
            {cambiados.length === 0 ? te.noCambia : te.cambia(cambiados.map((c) => te.cambiados[c]).join(', '))} · {te.guardadoEl(cuando(e.corte, m))}
          </span>
          {e.baseCambio && e.archivadoEn === null && <span className="escenario-cambio" data-prueba="escenario-base-cambio"><Icono nombre="reloj" tamano={14} /> {te.baseCambio}</span>}
        </div>
        <div className="proyeccion-acciones">
          {e.archivadoEn === null ? (
            <>
              <button type="button" className="boton" data-prueba="escenario-abrir" onClick={() => { setAbierto({ id: e.id }); setFallas([]); alDecir(''); }}>{te.ver}</button>
              {e.baseCambio && <button type="button" className="boton" data-prueba="escenario-recalcular" onClick={() => { setAbierto({ id: e.id, inicial: supuestosAlDia(e.supuestos, e.baseUsada, base) }); setFallas([]); alDecir(''); }}>{te.recalcular}</button>}
              <button type="button" className="boton" data-prueba="escenario-archivar" onClick={() => void archivar(e, true)}>{te.archivar}</button>
            </>
          ) : <button type="button" className="boton" data-prueba="escenario-restaurar" onClick={() => void archivar(e, false)}>{te.restaurar}</button>}
        </div>
      </li>
    );
  };

  return (
    <section className="escenarios" data-prueba="escenarios">
      <div className="escenarios-cabeza">
        <h3 className="sin-margen">{te.titulo}</h3>
        {abierto === null && <button type="button" className="boton" data-prueba="escenario-probar" onClick={() => { setAbierto({ id: null }); setFallas([]); alDecir(''); }}><Icono nombre="rayo" tamano={15} /> {te.probar}</button>}
      </div>
      {abierto === null && p.escenarios.length === 0 && <p className="tenue sin-margen" data-prueba="escenarios-vacio">{te.ninguno}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="escenarios-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      {abierto !== null && (
        <PanelDeEscenario key={abierto.id ?? 'nuevo'} p={p} guardado={guardado} inicial={abierto.inicial}
          alGuardar={(texto) => { setAbierto(null); alDecir(texto); }} alCerrar={() => setAbierto(null)} />
      )}
      {abierto === null && p.escenarios.length > 0 && <ul className="escenarios-lista">{p.escenarios.map(renglon)}</ul>}
      {abierto === null && p.escenariosArchivados.length > 0 && (
        <>
          <button type="button" className="boton-enlace" data-prueba="escenarios-archivados" onClick={() => setVerArchivados(!verArchivados)}>
            {verArchivados ? te.ocultarArchivados : te.verArchivados(p.escenariosArchivados.length)}
          </button>
          {verArchivados && <ul className="escenarios-lista escenarios-archivados">{p.escenariosArchivados.map(renglon)}</ul>}
        </>
      )}
    </section>
  );
}

/** Pesos parejos que suman exactamente 100 %: lo que sobra de la division se reparte de uno en uno desde el primer mes. */
function parejos(meses: number): number[] {
  const base = Math.floor(TODO_EN_PB / meses), sobra = TODO_EN_PB - base * meses;
  return Array.from({ length: meses }, (_, i) => base + (i < sobra ? 1 : 0));
}
const enTexto = (pb: number): string => `${Math.trunc(pb / 100)}${pb % 100 === 0 ? '' : `.${(pb % 100).toString().padStart(2, '0').replace(/0$/, '')}`}`;

function FormaDeCurva({ p, conAnio, alGuardar, alCancelar }: { p: ProyeccionDeObjetivo; conAnio: boolean; alGuardar: (texto: string) => void; alCancelar: () => void }) {
  const tc = tp.curva;
  const [pesos, setPesos] = useState<string[]>(() => (p.curva?.pesos ?? parejos(p.meses.length)).map(enTexto));
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const enPb = pesos.map((x) => (x.trim() === '' ? 0 : aPuntosBase(x)));
  const validos = enPb.every((x): x is number => x !== null), suma = enPb.reduce<number>((s, x) => s + (x ?? 0), 0);

  async function enviar(lista: number[] | null): Promise<void> {
    const r = await ordenar<ResultadoObjetivo>('fijarCurva', operacionId, { objetivoId: p.objetivoId, version: p.version, pesos: lista });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(!r.datos.cambio ? tc.sinCambio : lista === null ? tc.quitada : tc.guardada);
  }
  function guardar(): void {
    if (!validos) { setFallas([tc.invalido]); return; }
    void enviar(enPb as number[]);
  }

  return (
    <form className="forma-curva" data-prueba="forma-curva" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
      <p className="ayuda sin-margen">{tc.ayuda}</p>
      <div className="curva-campos">
        {p.meses.map((mes, i) => (
          <label key={mes} className="curva-campo">
            <span>{nombreDeMes(mes, conAnio)}</span>
            <input className="entrada" inputMode="decimal" value={pesos[i] ?? ''} aria-label={tc.mes(`${textos.credito.meses[Number(mes.slice(5)) - 1]!} ${mes.slice(0, 4)}`)} data-prueba={`curva-mes-${i + 1}`}
              onChange={(e) => { const nuevo = [...pesos]; nuevo[i] = e.target.value; setPesos(nuevo); setFallas([]); }} />
          </label>
        ))}
      </div>
      <p className={`sin-margen curva-suma${validos && suma === TODO_EN_PB ? ' texto-verde' : ''}`} role="status" data-prueba="curva-suma">
        {tc.suma(enTexto(suma))}{validos && suma !== TODO_EN_PB && <> · {suma < TODO_EN_PB ? tc.faltan(enTexto(TODO_EN_PB - suma)) : tc.sobran(enTexto(suma - TODO_EN_PB))}</>}
      </p>
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="curva-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="proyeccion-acciones">
        <button type="submit" className="boton boton-principal" data-prueba="curva-guardar">{tc.guardar}</button>
        <button type="button" className="boton" data-prueba="curva-parejo" onClick={() => { setPesos(parejos(p.meses.length).map(enTexto)); setFallas([]); }}>{tc.parejo}</button>
        {p.curva && <button type="button" className="boton" data-prueba="curva-quitar" onClick={() => void enviar(null)}>{tc.quitar}</button>}
        <button type="button" className="boton" data-prueba="curva-cancelar" onClick={alCancelar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}
