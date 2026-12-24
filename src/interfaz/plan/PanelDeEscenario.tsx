import { useState } from 'react';
import type { EscenarioGuardado, ProyeccionDeObjetivo, ResultadoEscenario } from '../../compartido/tipos';
import {
  aMeses, aRitmo, aValorSupuesto, baseDeEscenario, faltaEnSupuestos, LARGO_DEL_NOMBRE_DE_ESCENARIO, resolverEscenario, ritmoEditable, ritmoQueAlcanza, supuestosCambiados, supuestosReales,
  valorSupuestoEditable, type BaseDeEscenario, type SupuestosDeEscenario,
} from '../../dominio/escenario';
import { cifraDeProyeccion, mesesDelPeriodo } from '../../dominio/proyeccion';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { textosDeFalla } from '../formato';
import { textoDeError, textos } from '../textos';
import { GraficaDeProyeccion } from './GraficaDeProyeccion';

const tp = textos.plan.proyecciones, te = tp.escenarios;
type Campo = keyof SupuestosDeEscenario;
const CAMPOS: Campo[] = ['meta', 'actual', 'transcurridos', 'totales', 'ritmoFuturo'];

/** Los supuestos, como texto de cada campo. */
function enCampos(s: SupuestosDeEscenario, unidad: BaseDeEscenario['unidad']): Record<Campo, string> {
  return {
    meta: s.meta === null ? '' : valorSupuestoEditable(s.meta, unidad), actual: valorSupuestoEditable(s.actual, unidad),
    transcurridos: String(s.transcurridos), totales: String(s.totales), ritmoFuturo: s.ritmoFuturo === null ? '' : ritmoEditable(s.ritmoFuturo, unidad),
  };
}
/** Del texto de los campos a los supuestos. Devuelve los campos que no se entienden. */
function deCampos(c: Record<Campo, string>, unidad: BaseDeEscenario['unidad']): { supuestos: SupuestosDeEscenario | null; malos: Campo[] } {
  const meta = c.meta.trim() === '' ? null : aValorSupuesto(c.meta, unidad), actual = aValorSupuesto(c.actual, unidad);
  const transcurridos = aMeses(c.transcurridos), totales = aMeses(c.totales), ritmoFuturo = c.ritmoFuturo.trim() === '' ? null : aRitmo(c.ritmoFuturo, unidad);
  const malos: Campo[] = [
    ...(c.meta.trim() !== '' && meta === null ? ['meta' as const] : []), ...(actual === null ? ['actual' as const] : []), ...(transcurridos === null ? ['transcurridos' as const] : []),
    ...(totales === null ? ['totales' as const] : []), ...(c.ritmoFuturo.trim() !== '' && ritmoFuturo === null ? ['ritmoFuturo' as const] : []),
  ];
  return malos.length > 0 ? { supuestos: null, malos } : { supuestos: { meta, actual: actual!, transcurridos: transcurridos!, totales: totales!, ritmoFuturo }, malos };
}

/**
 * El panel de un escenario (H06.2): se mueven los supuestos y se ve, lado a lado, lo real contra lo supuesto.
 * Nada de lo que se escribe aqui toca el objetivo: al guardar solo se guarda el escenario.
 */
export function PanelDeEscenario({ p, guardado, inicial, alGuardar, alCerrar }: {
  p: ProyeccionDeObjetivo; guardado: EscenarioGuardado | null;
  /** Supuestos con los que abre (por ejemplo, un escenario guardado puesto al dia). */
  inicial?: SupuestosDeEscenario | undefined;
  alGuardar: (texto: string) => void; alCerrar: () => void;
}) {
  const base = baseDeEscenario(p), real = supuestosReales(base);
  const [campos, setCampos] = useState<Record<Campo, string>>(() => enCampos(inicial ?? guardado?.supuestos ?? real, p.unidad));
  const [nombre, setNombre] = useState(guardado?.nombre ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  const { supuestos, malos } = deCampos(campos, p.unidad);
  const faltas = supuestos === null ? [] : faltaEnSupuestos(supuestos, base);
  const r = supuestos !== null && faltas.length === 0 ? resolverEscenario(base, supuestos, p.enCurso) : null;
  const cambiados = supuestos === null ? [] : supuestosCambiados(supuestos, base);
  const cifra = (x: number): string => cifraDeProyeccion(x, p.unidad), pct = p.unidad === 'porcentaje' ? '%' : '';
  const paso = (x: number): string => (p.unidad === 'porcentaje' ? tp.puntos(cifra(x)) : cifra(x));
  const valor = (x: number | null): string => (x === null ? '—' : `${cifra(x)}${pct}`);
  const realDe: Record<Campo, string> = {
    meta: base.meta === null ? te.sinDatoReal : te.real(valor(base.meta)), actual: base.actual === null ? te.sinDatoReal : te.real(valor(base.actual)),
    transcurridos: base.actual === null ? te.sinDatoReal : te.real(String(base.transcurridos)), totales: te.real(String(base.totales)),
    ritmoFuturo: p.lineal?.ritmo === null || p.lineal === null ? te.sinDatoReal : te.real(paso(p.lineal.ritmo)),
  };
  const poner = (c: Campo, v: string): void => { setCampos({ ...campos, [c]: v }); setFallas([]); };

  // Las cuatro cifras, en lo real y en el escenario. Los niveles se dicen como valor del objetivo; las diferencias, como pasos.
  const l = p.lineal, e = r?.lineal ?? null;
  const nivelReal = (x: number): string => valor(p.partida + p.sentido * x), nivelEsc = (x: number): string => valor(r!.partida + r!.sentido * x);
  const diferencia = (a: number | null | undefined, b: number | null | undefined): string => {
    if (a === null || a === undefined || b === null || b === undefined) return '—';
    const d = Math.round((b - a) * 100) / 100;
    return d === 0 ? te.igual : d > 0 ? te.mas(paso(d)) : te.menos(paso(-d));
  };
  const llega = (x: boolean | null | undefined): string => (x === null || x === undefined ? te.sinSaber : x ? te.si : te.no);
  const veredicto = e === null ? 'sin_datos' as const : e.alcanza === null ? 'sin_datos' as const : e.terminado ? (e.alcanza ? 'logrado' as const : 'no_logrado' as const) : e.alcanza ? 'alcanza' as const : 'no_alcanza' as const;
  // Lo real se compara con la misma vara que el escenario. En crédito la tarjeta juzga el porcentaje del año, y el escenario, pesos contra la meta en pesos:
  // aquí las dos columnas van en pesos y una nota dice cómo va el porcentaje.
  const realLlega = l === null ? null : p.credito !== null ? l.alcanza : p.alcanza;
  const tono = { alcanza: 'verde', logrado: 'verde', no_alcanza: 'ambar', no_logrado: 'rojo', sin_datos: 'gris' }[veredicto];
  const mismaHistoria = supuestos !== null && base.actual !== null && supuestos.actual === base.actual && supuestos.transcurridos === base.transcurridos;

  async function guardar(): Promise<void> {
    if (supuestos === null) { setFallas(malos.map((c) => te.invalido[c])); return; }
    if (faltas.length > 0) { setFallas(faltas.map(textoDeError)); return; }
    const res = await ordenar<ResultadoEscenario>('guardarEscenario', operacionId, {
      objetivoId: p.objetivoId, nombre, supuestos, ...(guardado ? { escenarioId: guardado.id, version: guardado.version } : {}),
    });
    if (seGuardoOSeGasto(res)) renovar();
    if (!res.ok) { setFallas(res.codigo === 'CONFLICTO_VERSION' ? [te.cambioMientras] : textosDeFalla(res.codigo, res.detalle)); return; }
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    alGuardar(!res.datos.cambio ? te.sinCambio : guardado ? te.cambiado(limpio) : te.guardado(limpio));
  }

  return (
    <form className="escenario-panel" data-prueba="escenario-panel" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
      <p className="franja franja-ambar sin-margen" role="note" data-prueba="escenario-aviso"><span><Icono nombre="rayo" tamano={16} /> {te.aviso}</span></p>

      <div className="escenario-campos">
        {CAMPOS.map((c) => (
          <label key={c} className={`escenario-campo${cambiados.includes(c) ? ' escenario-campo-cambiado' : ''}`}>
            <span>{te.campos[c]}</span>
            <input className="entrada" inputMode="decimal" value={campos[c]} placeholder={c === 'ritmoFuturo' ? te.ritmoVacio : ''} data-prueba={`escenario-${c}`}
              aria-invalid={malos.includes(c)} onChange={(ev) => poner(c, ev.target.value)} />
            <small className="tenue" data-prueba={`escenario-real-${c}`}>{realDe[c]}</small>
          </label>
        ))}
      </div>
      <div className="proyeccion-acciones">
        {l !== null && l.necesario !== null && <button type="button" className="boton" data-prueba="escenario-usar-necesario" onClick={() => poner('ritmoFuturo', ritmoQueAlcanza(l.necesario!, p.unidad))}>{te.usarNecesario}</button>}
        <button type="button" className="boton" data-prueba="escenario-volver" onClick={() => { setCampos(enCampos(real, p.unidad)); setFallas([]); }}>{te.volverAlReal}</button>
      </div>

      {r === null || e === null ? (
        <div className="franja franja-roja" role="alert" data-prueba="escenario-invalido">
          {(supuestos === null ? malos.map((c) => te.invalido[c]) : faltas.map(textoDeError)).map((x) => <span key={x}>{x}</span>)}
        </div>
      ) : (
        <>
          <p className="sin-margen escenario-veredicto">
            <span className={`marca marca-${tono}`} data-prueba="escenario-veredicto" data-veredicto={veredicto}>{te.veredicto[veredicto]}</span>
            <span className="tenue" data-prueba="escenario-cambia">{cambiados.length === 0 ? te.noCambia : te.cambia(cambiados.map((c) => te.cambiados[c]).join(', '))}</span>
          </p>
          <table className="escenario-tabla" data-prueba="escenario-tabla">
            <thead><tr><th scope="col">{te.columnas.cifra}</th><th scope="col">{te.columnas.real}</th><th scope="col">{te.columnas.escenario}</th><th scope="col">{te.columnas.diferencia}</th></tr></thead>
            <tbody>
              <tr data-prueba="escenario-fila-proyectado"><th scope="row">{e.terminado ? tp.cifras.final : tp.cifras.proyectado}</th>
                <td>{l === null || l.proyectado === null ? te.sinDato : nivelReal(l.proyectado)}</td><td><strong>{e.proyectado === null ? te.sinDato : nivelEsc(e.proyectado)}</strong></td>
                <td>{diferencia(l?.proyectado === null || l === null ? null : p.proyectadoComoValor, r.proyectadoComoValor === null ? null : r.proyectadoComoValor)}</td></tr>
              <tr data-prueba="escenario-fila-faltan"><th scope="row">{tp.cifras.faltan}</th>
                <td>{l === null || l.faltan === null ? te.sinDato : paso(l.faltan)}</td><td><strong>{e.faltan === null ? te.sinDato : paso(e.faltan)}</strong></td><td>{diferencia(l?.faltan, e.faltan)}</td></tr>
              <tr data-prueba="escenario-fila-necesario"><th scope="row">{te.necesarioPorMes}</th>
                <td>{l === null || l.necesario === null ? te.sinDato : paso(l.necesario)}</td><td><strong>{e.necesario === null ? te.sinDato : paso(e.necesario)}</strong></td><td>{diferencia(l?.necesario, e.necesario)}</td></tr>
              <tr data-prueba="escenario-fila-llega"><th scope="row">{te.llegaFila}</th>
                <td>{llega(realLlega)}</td><td><strong>{llega(e.alcanza)}</strong></td><td>{realLlega !== null && e.alcanza !== null && realLlega !== e.alcanza ? te.cambiaElResultado : '—'}</td></tr>
            </tbody>
          </table>
          {p.credito !== null && <p className="tenue sin-margen" data-prueba="escenario-nota-credito">{p.credito.cierrePb === null ? te.creditoEnPesos : te.creditoEnPesosYPorcentaje((p.credito.cierrePb / 100).toFixed(1), (p.credito.objetivoPb / 100).toFixed(1))}</p>}
          {e.topado && <p className="tenue sin-margen" data-prueba="escenario-topado">{tp.topado}</p>}
          {base.curva !== null && r.porCurva === null && <p className="tenue sin-margen" data-prueba="escenario-sin-curva">{te.sinCurva}</p>}
          <GraficaDeProyeccion d={{ nombre: nombre.trim() === '' ? p.nombre : `${p.nombre} · ${nombre.trim()}`, unidad: p.unidad, meses: mesesDelPeriodo(p.desdeMes, supuestos!.totales), partida: r.partida, sentido: r.sentido,
            meta: r.meta, logrado: r.logrado, transcurridos: supuestos!.transcurridos, historia: mismaHistoria ? p.historia : [], proyectado: e.proyectado, curva: r.porCurva ? base.curva : null, rotuloDeProyeccion: supuestos!.ritmoFuturo === null ? undefined : te.lineaDelEscenario }} />
        </>
      )}

      <label className="escenario-nombre">
        <span>{te.nombre}</span>
        <input className="entrada" value={nombre} maxLength={LARGO_DEL_NOMBRE_DE_ESCENARIO} placeholder={te.nombreEjemplo} data-prueba="escenario-nombre" onChange={(ev) => { setNombre(ev.target.value); setFallas([]); }} />
      </label>
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="escenario-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="proyeccion-acciones">
        <button type="submit" className="boton boton-principal" data-prueba="escenario-guardar">{guardado ? te.guardarCambios : te.guardar}</button>
        <button type="button" className="boton" data-prueba="escenario-cerrar" onClick={alCerrar}>{te.cerrar}</button>
      </div>
    </form>
  );
}
