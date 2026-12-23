import { useEffect, useState } from 'react';
import type { CreditoDelAnio, MesDeCredito, ResultadoFijarMeta, ResultadoMedicion } from '../../compartido/tipos';
import { aCentavos, aPuntosBase, pesosDe, porcentajeDe } from '../../dominio/condiciones';
import { ANIO_MAXIMO, ANIO_MINIMO, conUnDecimal, mesesDelAnio, puntosBase } from '../../dominio/credito';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { GraficaDeCredito } from '../credito/GraficaDeCredito';
import { cuando, textosDeFalla } from '../formato';
import { textoDeError, textos } from '../textos';

const t = textos.credito;
const pct = (pb: number | null): string => (pb === null ? t.sinDatos : `${conUnDecimal(pb)}%`);
const pesos = (centavos: number): string => `$${pesosDe(centavos)}`;
const nombreDe = (mes: string): string => t.meses[Number(mes.slice(5)) - 1]!;

/** Crédito 70 % (11.10): avance, meta y ritmo necesario; gráfica y tabla mensual; registrar o corregir un mes; fijar la meta. */
export function Credito() {
  const [anio, setAnio] = useState<number | null>(null);
  const { datos, codigo } = useConsulta<CreditoDelAnio>('credito', anio === null ? undefined : { anio });
  const [corregir, setCorregir] = useState<string | null>(null);
  const [versionesDe, setVersionesDe] = useState<string | null>(null);
  const [dicho, setDicho] = useState('');

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="credito-no-disponible">{t.noDisponible}</p>;
  const r = datos.resumen, meta = datos.meta;
  const hasta = r.ultimoMes ? t.alCierreDe(nombreDe(r.ultimoMes).toLowerCase()) : t.sinMediciones;

  const explicacion = (): { tono: 'verde' | 'roja' | 'ambar' | ''; texto: string } => {
    const objetivo = conUnDecimal(meta.objetivoPb);
    if (r.anioCerrado) {
      return r.situacion === 'meta_asegurada' ? { tono: 'verde', texto: t.situacion.cerradoLogrado(pesos(r.totalCentavos), objetivo) }
        : { tono: 'roja', texto: t.situacion.cerradoNoLogrado(pesos(r.totalCentavos), objetivo) };
    }
    if (r.situacion === 'sin_estimado') return { tono: 'ambar', texto: t.situacion.sinEstimado };
    if (r.situacion === 'estimado_rebasado') return { tono: 'ambar', texto: t.situacion.rebasado(pesos(r.totalCentavos), pesos(r.anualCentavos ?? 0)) };
    if (r.situacion === 'meta_asegurada') return { tono: 'verde', texto: t.situacion.asegurada(objetivo, pesos(r.anualCentavos ?? 0)) };
    if (r.situacion === 'no_alcanzable') return { tono: 'roja', texto: t.situacion.noAlcanzable(objetivo, pesos(r.anualCentavos ?? 0)) };
    return { tono: '', texto: t.situacion.alcanzable(conUnDecimal(r.ritmoPb ?? 0), pesos(r.anualCentavos ?? 0)) };
  };
  const e = explicacion();
  const ritmo = r.situacion === 'meta_asegurada' ? t.ritmoListo : r.situacion === 'no_alcanzable' && r.ritmoPb === null ? t.ritmoImposible : r.ritmoPb === null ? t.ritmoSinDato : `${conUnDecimal(r.ritmoPb)}%`;

  return (
    <section className="credito" data-prueba="credito" data-situacion={r.situacion}>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="credito-titulo">{t.titulo(datos.anio)} · {hasta}</h1>
        <div className="credito-anios" role="group" aria-label={t.cambiarAnio}>
          <button type="button" className="boton boton-chico" data-prueba="credito-anterior" aria-label={t.anioAnterior} title={t.anioAnterior} disabled={datos.anio <= ANIO_MINIMO}
            onClick={() => { setAnio(datos.anio - 1); setCorregir(null); setDicho(''); }}>‹</button>
          <strong data-prueba="credito-anio">{datos.anio}</strong>
          <button type="button" className="boton boton-chico" data-prueba="credito-siguiente" aria-label={t.anioSiguiente} title={t.anioSiguiente} disabled={datos.anio >= ANIO_MAXIMO}
            onClick={() => { setAnio(datos.anio + 1); setCorregir(null); setDicho(''); }}>›</button>
        </div>
      </div>

      <div className="credito-cifras">
        <div className="cifra" data-prueba="credito-avance"><span className="cifra-nombre">{t.avance}</span><strong className="cifra-valor">{pct(r.avancePb)}</strong>
          <span className="cifra-detalle">{r.avancePb === null ? t.sinDatosAyuda : t.avanceDetalle(pesos(r.creditoCentavos), pesos(r.totalCentavos))}</span></div>
        <div className="cifra" data-prueba="credito-meta"><span className="cifra-nombre">{t.metaDelAnio}</span><strong className="cifra-valor">{conUnDecimal(meta.objetivoPb)}%</strong>
          <span className="cifra-detalle">{meta.estimadoCentavos === null ? t.sinEstimadoCorto : t.estimadoDetalle(pesos(meta.estimadoCentavos))}</span></div>
        <div className="cifra" data-prueba="credito-ritmo"><span className="cifra-nombre">{t.ritmo}</span><strong className="cifra-valor">{ritmo}</strong>
          <span className="cifra-detalle">{t.ritmoDetalle}</span></div>
      </div>

      {/* Avance contra la meta: una sola barra con la marca de la meta. */}
      <div className="credito-medidor" data-prueba="credito-medidor" role="img" aria-label={t.medidor(pct(r.avancePb), conUnDecimal(meta.objetivoPb))}>
        <span className="credito-medidor-lleno" style={{ width: `${Math.min(100, (r.avancePb ?? 0) / 100)}%` }} />
        <span className="credito-medidor-meta" style={{ left: `${meta.objetivoPb / 100}%` }} />
      </div>

      <p className={`credito-situacion${e.tono ? ` franja franja-${e.tono}` : ''}`} data-prueba="credito-situacion">
        {e.tono === 'verde' && <Icono nombre="listo" tamano={16} />} <span>{e.texto}</span>
      </p>

      {datos.meses.length === 0 ? <p className="vacio" data-prueba="credito-vacio">{t.vacio(datos.anio)}</p> : (
        <>
          <div className="tarjeta"><h2>{t.grafica.titulo}</h2><GraficaDeCredito anio={datos.anio} meses={datos.meses} objetivoPb={meta.objetivoPb} /></div>
          <div className="tabla-envoltura">
            <table className="tabla-seguimiento tabla-credito" data-prueba="credito-tabla">
              <thead><tr><th>{t.columnas.mes}</th><th className="num">{t.columnas.total}</th><th className="num">{t.columnas.credito}</th><th className="num">{t.columnas.delMes}</th><th className="num">{t.columnas.acumulado}</th><th>{t.columnas.fuente}</th><th /></tr></thead>
              <tbody>
                {datos.meses.map((m) => <FilaDeMes key={m.mes} m={m} zona={datos} abierta={versionesDe === m.mes}
                  alVerVersiones={() => setVersionesDe(versionesDe === m.mes ? null : m.mes)} alCorregir={() => { setCorregir(m.mes); setDicho(''); }} />)}
              </tbody>
            </table>
          </div>
        </>
      )}
      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="credito-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}

      <div className="credito-formas">
        <FormaDeMes key={`${datos.anio}:${corregir ?? ''}:${datos.meses.length}`} datos={datos} mesInicial={corregir} alGuardar={(texto) => { setDicho(texto); setCorregir(null); }} alCancelar={corregir ? () => setCorregir(null) : null} />
        <FormaDeMeta key={`${datos.anio}:${meta.objetivoPb}:${meta.estimadoCentavos ?? ''}`} datos={datos} alGuardar={setDicho} />
      </div>
    </section>
  );
}

function FilaDeMes({ m, zona, abierta, alVerVersiones, alCorregir }: { m: MesDeCredito; zona: { ahora: string; zona: string; hoy: string }; abierta: boolean; alVerVersiones: () => void; alCorregir: () => void }) {
  const numero = Number(m.mes.slice(5));
  return (
    <>
      <tr data-prueba={`credito-mes-${numero}`} data-version={m.version}>
        <th scope="row">{nombreDe(m.mes)}{m.version > 1 && <span className="marca marca-gris" data-prueba={`credito-corregido-${numero}`}>{t.corregido(m.version)}</span>}</th>
        <td className="num">{pesos(m.totalCentavos)}</td>
        <td className="num">{pesos(m.creditoCentavos)}</td>
        <td className="num">{m.delMesPb === null ? t.sinCompras : `${conUnDecimal(m.delMesPb)}%`}</td>
        <td className="num"><strong>{m.acumuladoPb === null ? t.sinCompras : `${conUnDecimal(m.acumuladoPb)}%`}</strong></td>
        <td className="credito-fuente">{m.fuente}</td>
        <td className="credito-acciones">
          <button type="button" className="boton-enlace" data-prueba={`credito-corregir-${numero}`} onClick={alCorregir}>{t.corregir}</button>
          {m.versiones.length > 1 && <button type="button" className="boton-enlace" aria-expanded={abierta} data-prueba={`credito-versiones-${numero}`} onClick={alVerVersiones}>{abierta ? t.ocultarVersiones : t.verVersiones(m.versiones.length)}</button>}
        </td>
      </tr>
      {abierta && m.versiones.map((v) => (
        <tr key={v.version} className={`credito-version${v.version === m.version ? '' : ' credito-version-vieja'}`} data-prueba={`credito-version-${numero}-${v.version}`}>
          <th scope="row">{v.version === m.version ? t.versionVigente(v.version) : t.versionAnterior(v.version)}</th>
          <td className="num">{pesos(v.totalCentavos)}</td>
          <td className="num">{pesos(v.creditoCentavos)}</td>
          <td colSpan={2} className="tenue">{t.registrada(cuando(v.registradaEn, zona))}</td>
          <td className="credito-fuente" colSpan={2}>{v.fuente}</td>
        </tr>
      ))}
    </>
  );
}

/** Registrar o corregir un mes. Corregir no borra: guarda otra versión. */
function FormaDeMes({ datos, mesInicial, alGuardar, alCancelar }: { datos: CreditoDelAnio; mesInicial: string | null; alGuardar: (dicho: string) => void; alCancelar: (() => void) | null }) {
  const posibles = mesesDelAnio(datos.anio).filter((m) => m <= datos.mesActual);
  const [mes, setMes] = useState(mesInicial ?? datos.porRegistrar[0] ?? posibles.at(-1) ?? '');
  const vigente = datos.meses.find((m) => m.mes === mes) ?? null;
  const [total, setTotal] = useState(''); const [credito, setCredito] = useState(''); const [fuente, setFuente] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const f = t.forma;
  // Al elegir un mes ya medido, la forma arranca con sus numeros: se corrige sobre lo que hay.
  useEffect(() => {
    setTotal(vigente ? pesosDe(vigente.totalCentavos) : ''); setCredito(vigente ? pesosDe(vigente.creditoCentavos) : ''); setFuente(vigente?.fuente ?? ''); setFallas([]);
  }, [mes, vigente?.version]);
  const tc = aCentavos(total), cc = aCentavos(credito);
  const vista = tc !== null && cc !== null && tc > 0 && cc <= tc ? `${conUnDecimal(puntosBase(cc, tc) ?? 0)}%` : null;

  if (posibles.length === 0) return <section className="tarjeta" data-prueba="credito-forma-mes"><h2>{f.titulo}</h2><p className="tenue sin-margen" data-prueba="credito-anio-futuro">{f.anioFuturo}</p></section>;
  async function guardar(): Promise<void> {
    const faltas = [...(tc === null ? [f.totalInvalido] : []), ...(cc === null ? [f.creditoInvalido] : [])];
    if (faltas.length > 0) { setFallas(faltas); return; }
    const r = await ordenar<ResultadoMedicion>('registrarMedicion', operacionId, { mes, totalCentavos: tc!, creditoCentavos: cc!, fuente });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
    alGuardar(!r.datos.nueva ? f.sinCambio(nombreDe(mes)) : r.datos.version === 1 ? f.guardado(nombreDe(mes)) : f.corregido(nombreDe(mes), r.datos.version));
  }
  return (
    <section className="tarjeta" aria-labelledby="credito-forma-mes" data-prueba="credito-forma-mes">
      <h2 id="credito-forma-mes">{vigente ? f.tituloCorregir(nombreDe(mes)) : f.titulo}</h2>
      <form className="formulario" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
        <div className="fila-campos">
          <div className="campo"><label htmlFor="credito-mes">{f.mes}</label>
            <select id="credito-mes" className="entrada" value={mes} data-prueba="credito-mes" onChange={(ev) => setMes(ev.target.value)}>
              {posibles.map((m) => <option key={m} value={m}>{nombreDe(m)}{datos.meses.some((x) => x.mes === m) ? f.yaMedido : ''}</option>)}
            </select></div>
          <div className="campo"><label htmlFor="credito-total">{f.total}</label>
            <input id="credito-total" className="entrada entrada-dinero" inputMode="decimal" placeholder="300,000" value={total} data-prueba="credito-total" onChange={(ev) => setTotal(ev.target.value)} /></div>
          <div className="campo"><label htmlFor="credito-credito">{f.credito}</label>
            <input id="credito-credito" className="entrada entrada-dinero" inputMode="decimal" placeholder="90,000" value={credito} data-prueba="credito-a-credito" onChange={(ev) => setCredito(ev.target.value)} /></div>
          <div className="campo campo-ancho"><label htmlFor="credito-fuente">{f.fuente}</label>
            <input id="credito-fuente" className="entrada" maxLength={200} placeholder={f.fuenteEjemplo} value={fuente} data-prueba="credito-fuente" onChange={(ev) => setFuente(ev.target.value)} /></div>
        </div>
        <p className="tenue sin-margen" data-prueba="credito-vista">{vista ? f.vista(vista) : f.vistaVacia}{vigente ? ` ${f.avisoVersion(vigente.version + 1)}` : ''}</p>
        {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="credito-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
        <div className="cierre-forma-botones">
          <button type="submit" className="boton boton-principal" data-prueba="credito-guardar">{vigente ? f.guardarCorreccion : f.guardar}</button>
          {alCancelar && <button type="button" className="boton-enlace" data-prueba="credito-no-corregir" onClick={alCancelar}>{f.cancelar}</button>}
        </div>
      </form>
    </section>
  );
}

/** La meta del año: qué porcentaje debe ser a crédito y cuánto se estima comprar. */
function FormaDeMeta({ datos, alGuardar }: { datos: CreditoDelAnio; alGuardar: (dicho: string) => void }) {
  const [objetivo, setObjetivo] = useState(porcentajeDe(datos.meta.objetivoPb));
  const [estimado, setEstimado] = useState(datos.meta.estimadoCentavos === null ? '' : pesosDe(datos.meta.estimadoCentavos));
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const f = t.meta;
  async function guardar(): Promise<void> {
    const pb = aPuntosBase(objetivo), ec = estimado.trim() === '' ? null : aCentavos(estimado);
    const faltas = [...(pb === null ? [f.objetivoInvalido] : []), ...(estimado.trim() !== '' && ec === null ? [f.estimadoInvalido] : [])];
    if (faltas.length > 0) { setFallas(faltas); return; }
    const r = await ordenar<ResultadoFijarMeta>('fijarMeta', operacionId, { anio: datos.anio, objetivoPb: pb!, estimadoCentavos: ec });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
    alGuardar(r.datos.cambio ? f.guardada(datos.anio) : f.sinCambio);
  }
  return (
    <section className="tarjeta" aria-labelledby="credito-forma-meta" data-prueba="credito-forma-meta">
      <h2 id="credito-forma-meta">{f.titulo(datos.anio)}</h2>
      <form className="formulario" noValidate onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
        <div className="fila-campos">
          <div className="campo"><label htmlFor="credito-objetivo">{f.objetivo}</label>
            <input id="credito-objetivo" className="entrada entrada-dinero" inputMode="decimal" value={objetivo} data-prueba="credito-objetivo" onChange={(ev) => setObjetivo(ev.target.value)} /></div>
          <div className="campo"><label htmlFor="credito-estimado">{f.estimado}</label>
            <input id="credito-estimado" className="entrada entrada-dinero" inputMode="decimal" placeholder="4,000,000" value={estimado} data-prueba="credito-estimado" onChange={(ev) => setEstimado(ev.target.value)} /></div>
        </div>
        <p className="tenue sin-margen">{datos.meta.fijada ? f.ayuda : f.ayudaSinFijar}</p>
        {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="credito-meta-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
        <div className="cierre-forma-botones"><button type="submit" className="boton boton-principal" data-prueba="credito-guardar-meta">{f.guardar}</button></div>
      </form>
    </section>
  );
}
