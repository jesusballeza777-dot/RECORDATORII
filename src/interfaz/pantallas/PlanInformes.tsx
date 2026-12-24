import { useRef, useState } from 'react';
import type { InformeDePeriodo, ResultadoCerrarAnio, ResultadoExportarInforme, ResultadoInforme } from '../../compartido/tipos';
import { FORMATOS_DE_INFORME, type FormatoDeInforme } from '../../dominio/exportacion';
import { dineroDeInforme, LARGO_DE_LA_NOTA_DE_INFORME, porcentajeDeInforme, TIPOS_DE_INFORME, type TipoDeInforme } from '../../dominio/informe';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, cuandoCompleto, diaCompleto, textosDeFalla } from '../formato';
import { hojaDeConciliacion, hojasDeInforme, nombreDeMes, nombreDePeriodo, type Celda, type HojaDeInforme } from '../informes/hojas';
import { textoDeError, textos } from '../textos';

const t = textos.plan, ti = t.informes, tc = ti.conciliacion, tz = ti.cierre;

/** Una tabla del informe. Las cifras van a la derecha; el renglon del mes o del acumulado, en negritas. */
function Tabla({ h, prueba }: { h: HojaDeInforme; prueba?: string }) {
  const esCifra = (i: number): boolean => h.filas.some((f) => f[i]?.numero !== undefined);
  const celda = (c: Celda, i: number) => {
    const dentro = c.marca ? <span className={`marca marca-${c.marca}`}>{c.texto}</span> : <>{c.texto}{c.barra && (
      <span className="informe-barra" aria-hidden="true">
        <span className="informe-barra-llena" style={{ width: `${Math.min(100, c.barra.pb / 100)}%` }} />
        <span className="informe-barra-objetivo" style={{ left: `${Math.min(100, c.barra.objetivoPb / 100)}%` }} />
      </span>
    )}</>;
    const clase = `${c.numero !== undefined ? 'informe-cifra' : ''}${c.fuerte ? ' informe-fuerte' : ''}`.trim() || undefined;
    return i === 0 ? <th key={i} scope="row" className={clase}>{dentro}</th> : <td key={i} className={clase}>{dentro}</td>;
  };
  return (
    <div className="informe-tabla-caja">
      <table className="informe-tabla" data-prueba={prueba}>
        <thead><tr>{h.columnas.map((c, i) => <th key={c} scope="col" className={esCifra(i) ? 'informe-cifra' : undefined}>{c}</th>)}</tr></thead>
        <tbody>{h.filas.map((f, i) => <tr key={i} data-prueba={h.claves ? `${h.clave}-${h.claves[i]!}` : undefined}>{f.map(celda)}</tr>)}</tbody>
      </table>
    </div>
  );
}
function Hoja({ h }: { h: HojaDeInforme }) {
  return (
    <section className="tarjeta informe-hoja" data-prueba={`hoja-${h.clave}`}>
      <h2 className="sin-margen">{h.titulo}</h2>
      <Tabla h={h} />
      {h.pie && <p className="tenue sin-margen" data-prueba={`hoja-${h.clave}-pie`}>{h.pie}</p>}
    </section>
  );
}

/**
 * La pestaña «Informes» (H06.3): el informe de un mes o de un año, con su corte y sus versiones.
 * Emitir guarda una foto; nada de lo que se haga despues la cambia. Abajo, la conciliacion con las mediciones de «Crédito».
 */
export function Informes() {
  const [tipo, setTipo] = useState<TipoDeInforme>('mensual');
  const [periodo, setPeriodo] = useState<string | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const { datos, codigo } = useConsulta<InformeDePeriodo>('informe', { tipo, periodo, version });
  const [nota, setNota] = useState<string | null>(null);
  const [dicho, setDicho] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [verDetalle, setVerDetalle] = useState(false);
  const [exportado, setExportado] = useState<ResultadoExportarInforme | null>(null);
  const [exportando, setExportando] = useState(false);
  const [porCerrar, setPorCerrar] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  // Mientras llega la respuesta de otro tipo o periodo, se sigue viendo el anterior: se espera sin mezclar.
  const i = datos.informe, c = i?.contenido ?? null, laNueva = datos.versiones[0]?.version ?? 0;
  const nombre = nombreDePeriodo(datos.tipo, datos.periodo);
  const limpiar = (): void => { setDicho(''); setFallas([]); setExportado(null); };
  const irA = (nuevoTipo: TipoDeInforme, nuevoPeriodo: string | null): void => { setTipo(nuevoTipo); setPeriodo(nuevoPeriodo); setVersion(null); setNota(null); setVerDetalle(false); setPorCerrar(false); limpiar(); };
  // La nota de la version mas nueva se propone para la siguiente; lo que se escriba la reemplaza.
  const notaEscrita = nota ?? (i !== null && laNueva === i.version ? c?.nota : null) ?? '';

  async function emitir(): Promise<void> {
    if (ocupado.current) return;
    ocupado.current = true;
    limpiar();
    try {
      const r = await ordenar<ResultadoInforme>('emitirInforme', operacionId, { tipo: datos!.tipo, periodo: datos!.periodo, nota: notaEscrita });
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setVersion(null); setNota(null);
      setDicho(r.datos.cambio ? ti.dicho.emitido(r.datos.version) : ti.dicho.sinCambios(r.datos.version));
    } finally { ocupado.current = false; }
  }
  /** Cierra el año que se esta viendo y abre el siguiente (H06.5). No toca ningun pendiente. */
  async function cerrarElAnio(): Promise<void> {
    const a = datos!.cambioDeAnio;
    if (ocupado.current || !a) return;
    ocupado.current = true;
    limpiar();
    try {
      // Viendo una versión vieja no hay campo de nota: no se manda ninguna y el cierre conserva la de la versión más nueva.
      const sinCampo = nota === null && i !== null && i.version !== laNueva;
      const r = await ordenar<ResultadoCerrarAnio>('cerrarAnio', operacionId, { anio: a.anio, ...(sinCampo ? {} : { nota: notaEscrita }) });
      if (seGuardoOSeGasto(r)) renovar();
      setPorCerrar(false);
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setVersion(null); setNota(null);
      setDicho(tz.dicho(r.datos.anio, r.datos.siguiente));
    } finally { ocupado.current = false; }
  }
  /** Guarda la version que se esta viendo como PDF o Excel, en la carpeta que la persona elija. Solo lee. */
  async function exportar(formato: FormatoDeInforme): Promise<void> {
    if (ocupado.current || !i) return;
    ocupado.current = true;
    limpiar(); setExportando(true);
    try {
      const r = await ordenar<ResultadoExportarInforme | null>('exportarInforme', nuevoId(), { tipo: datos!.tipo, periodo: datos!.periodo, version: i.version, formato });
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setExportado(r.datos);                                         // null: cerro el dialogo sin elegir carpeta
    } finally { ocupado.current = false; setExportando(false); }
  }
  const campoDeNota = (
    <label className="informe-nota-campo">
      <span>{ti.nota}</span>
      <textarea className="entrada" rows={2} maxLength={LARGO_DE_LA_NOTA_DE_INFORME} value={notaEscrita} placeholder={ti.notaEjemplo} data-prueba="informe-nota" onChange={(e) => { setNota(e.target.value); limpiar(); }} />
    </label>
  );
  const meses = (lista: string[]): string => lista.map((m) => nombreDeMes(m).toLowerCase()).join(', ');
  const k = datos.conciliacion, a = datos.cambioDeAnio;

  return (
    <section className="plan informes" data-prueba="informes" data-tipo={datos.tipo} data-periodo={datos.periodo} data-version={i?.version ?? 0}>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.informes}</h1>
          <p className="tenue sin-margen">{ti.subtitulo}</p>
        </div>
      </div>

      <div className="informe-controles">
        <div className="segmentos" role="group" aria-label={ti.verTipo}>
          {TIPOS_DE_INFORME.map((x) => (
            <button key={x} type="button" className={`segmento${datos.tipo === x ? ' segmento-activo' : ''}`} aria-pressed={datos.tipo === x} data-prueba={`informe-tipo-${x}`} onClick={() => irA(x, null)}>{ti.tipos[x]}</button>
          ))}
        </div>
        <div className="resumen-semana">
          <button type="button" className="boton boton-chico" data-prueba="informe-anterior" disabled={datos.anterior === null} onClick={() => irA(datos.tipo, datos.anterior)}>← {ti.anterior}</button>
          <strong data-prueba="informe-periodo">{datos.tipo === 'mensual' ? ti.tituloMensual(nombre) : ti.tituloAnual(nombre)}</strong>
          <button type="button" className="boton boton-chico" data-prueba="informe-siguiente" disabled={datos.siguiente === null} onClick={() => irA(datos.tipo, datos.siguiente)}>{ti.siguiente} →</button>
          {!datos.esActual && <button type="button" className="boton-enlace" data-prueba="informe-actual" onClick={() => irA(datos.tipo, null)}>{ti.actual[datos.tipo]}</button>}
        </div>
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="informe-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}

      {datos.porCerrar !== null && !(datos.tipo === 'anual' && datos.periodo === String(datos.porCerrar)) && (
        <div className="franja franja-azul sin-margen informe-cierre-confirmar" role="note" data-prueba="cierre-aviso">
          <span>{tz.aviso(datos.porCerrar)}</span>
          <button type="button" className="boton boton-chico" data-prueba="cierre-ir" onClick={() => irA('anual', String(datos.porCerrar))}>{tz.ir(datos.porCerrar)}</button>
        </div>
      )}
      {a && a.cierre && (
        <div className="franja franja-verde sin-margen informe-cierre-hecho" role="note" data-prueba="cierre-hecho">
          <span><Icono nombre="listo" tamano={16} /> <strong>{tz.cerrado(a.anio, cuandoCompleto(a.cierre.cerradoEn, datos), a.cierre.version)}</strong> {tz.abierto(a.siguiente, a.abiertos)}</span>
          {a.metaSiguiente && a.metaSiguiente.estimadoCentavos === null && <span data-prueba="cierre-falta-estimado">{tz.faltaEstimado(a.siguiente, porcentajeDeInforme(a.metaSiguiente.objetivoPb))}</span>}
        </div>
      )}
      {a && !a.cierre && !a.terminado && !datos.futuro && <p className="tenue sin-margen" data-prueba="cierre-en-curso">{tz.enCurso(a.anio, diaCompleto(a.desde))}</p>}
      {a && !a.cierre && a.terminado && (
        <section className="tarjeta informe-cierre" data-prueba="cierre-anual">
          <div>
            <h2 className="sin-margen">{tz.titulo(a.anio, a.siguiente)}</h2>
            <p className="tenue sin-margen">{tz.ayuda}</p>
          </div>
          <ol className="informe-cierre-pasos">
            <li data-prueba="cierre-informe"><strong>{tz.informe(a.anio)}</strong> <span className={a.mesesMedidos === 12 ? 'tenue' : 'informe-cierre-ojo'} data-prueba="cierre-medidos">{tz.medidos(a.mesesMedidos)}</span></li>
            <li data-prueba="cierre-abiertos"><strong>{tz.abiertos(a.abiertos, a.siguiente)}</strong></li>
            <li data-prueba="cierre-meta"><strong>{a.metaSiguiente ? tz.metaYaEsta(a.siguiente, porcentajeDeInforme(a.metaSiguiente.objetivoPb)) : a.meta ? tz.metaSeCrea(a.siguiente, porcentajeDeInforme(a.meta.objetivoPb), a.anio) : tz.sinMeta(a.anio)}</strong></li>
          </ol>
          <p className="tenue sin-margen">{tz.nota}</p>
          {!porCerrar
            ? <div><button type="button" className="boton boton-principal" data-prueba="cierre-cerrar" onClick={() => { limpiar(); setPorCerrar(true); }}>{tz.cerrar(a.anio)}</button></div>
            : (
              <div className="franja franja-ambar sin-margen informe-cierre-confirmar" role="alertdialog" aria-label={tz.confirmar(a.anio)} data-prueba="cierre-confirmacion" onKeyDown={(ev) => { if (ev.key === 'Escape') setPorCerrar(false); }}>
                <span>{tz.confirmar(a.anio)}</span>
                <span className="botones">
                  <button type="button" className="boton boton-principal" data-prueba="cierre-confirmar" autoFocus onClick={() => void cerrarElAnio()}>{tz.si(a.anio)}</button>
                  <button type="button" className="boton" data-prueba="cierre-cancelar" onClick={() => setPorCerrar(false)}>{tz.no}</button>
                </span>
              </div>
            )}
        </section>
      )}

      {i === null || c === null ? (
        <div className="tarjeta resumen-vacio" data-prueba="informe-vacio">
          <p className="sin-margen"><strong>{datos.futuro ? ti.futuro : ti.vacio(nombre)}</strong></p>
          {!datos.futuro && <p className="tenue sin-margen">{ti.vacioAyuda}</p>}
          {!datos.futuro && datos.hasta >= datos.hoy && <p className="tenue sin-margen" data-prueba="informe-sera-parcial">{ti.vacioParcial}</p>}
          {!datos.futuro && campoDeNota}
          {!datos.futuro && <div><button type="button" className="boton boton-principal" data-prueba="informe-emitir" onClick={() => void emitir()}>{ti.emitir}</button></div>}
        </div>
      ) : (
        <>
          <div className="franja franja-azul sin-margen informe-sello" role="note" data-prueba="informe-sello">
            <span>
              <Icono nombre="reloj" tamano={16} /> <strong title={cuandoCompleto(i.corte, datos)} data-prueba="informe-corte">{ti.sello(cuando(i.corte, datos))}</strong> · <span data-prueba="informe-version">{ti.version(i.version)}</span>
              {i.version === laNueva && datos.versiones.length > 1 && <> ({ti.laNueva})</>}. {ti.foto}
            </span>
            <span className={`marca marca-${c.enCurso ? 'ambar' : 'gris'}`} data-prueba="informe-estado">{c.enCurso ? ti.parcial : ti.cerrado}</span>
          </div>
          <div className="informe-exportar" role="group" aria-label={ti.exportar.grupo}>
            {FORMATOS_DE_INFORME.map((f) => (
              <button key={f} type="button" className="boton" disabled={exportando} data-prueba={`informe-exportar-${f}`} onClick={() => void exportar(f)}>{ti.exportar[f]}</button>
            ))}
            {exportado && (
              <span className="texto-verde" role="status" data-prueba="informe-exportado" data-archivo={exportado.archivo}><Icono nombre="listo" tamano={15} /> {ti.exportar.guardado(exportado.nombre)} <span className="tenue">{ti.exportar.en(exportado.carpeta)}</span></span>
            )}
          </div>
          {datos.versiones.length > 1 && (
            <div className="informe-versiones" role="group" aria-label={ti.versiones}>
              <span className="tenue">{ti.versiones}:</span>
              {datos.versiones.map((v) => (
                <button key={v.id} type="button" className={`segmento${v.version === i.version ? ' segmento-activo' : ''}`} aria-pressed={v.version === i.version} title={cuandoCompleto(v.corte, datos)}
                  data-prueba={`informe-ver-version-${v.version}`} onClick={() => { setVersion(v.version === laNueva ? null : v.version); setNota(null); limpiar(); }}>{ti.version(v.version)} · {cuando(v.corte, datos)}{a?.cierre?.version === v.version ? ` · ${tz.delCierre}` : ''}</button>
              ))}
            </div>
          )}

          <div className="credito-cifras informe-cifras">
            {datos.tipo === 'mensual' && (
              <div className="cifra" data-prueba="informe-cifra-mes"><span className="cifra-nombre">{ti.cifras.delMes}</span>
                <strong className="cifra-valor">{c.credito.delMes === null ? ti.cifras.sinMedicion : c.credito.delMes.pb === null ? ti.cifras.sinDatos : porcentajeDeInforme(c.credito.delMes.pb)}</strong>
                <span className="cifra-detalle">{c.credito.delMes === null ? ti.cifras.objetivo(porcentajeDeInforme(c.credito.objetivoPb)) : ti.cifras.de(dineroDeInforme(c.credito.delMes.creditoCentavos), dineroDeInforme(c.credito.delMes.totalCentavos))}</span></div>
            )}
            <div className="cifra" data-prueba="informe-cifra-acumulado"><span className="cifra-nombre">{ti.cifras.acumulado}</span>
              <strong className="cifra-valor">{c.credito.acumulado.pb === null ? ti.cifras.sinDatos : porcentajeDeInforme(c.credito.acumulado.pb)}</strong>
              <span className="cifra-detalle">{c.credito.acumulado.pb === null ? ti.cifras.objetivo(porcentajeDeInforme(c.credito.objetivoPb)) : `${ti.cifras.de(dineroDeInforme(c.credito.acumulado.creditoCentavos), dineroDeInforme(c.credito.acumulado.totalCentavos))} · ${ti.cifras.objetivo(porcentajeDeInforme(c.credito.objetivoPb))}`}</span></div>
            <div className="cifra" data-prueba="informe-cifra-completados"><span className="cifra-nombre">{ti.cifras.completados}</span>
              <strong className="cifra-valor">{c.pendientes.completados}</strong><span className="cifra-detalle">{ti.cifras.creados(c.pendientes.creados)}</span></div>
            <div className="cifra" data-prueba="informe-cifra-abiertos"><span className="cifra-nombre">{ti.cifras.abiertos}</span>
              <strong className="cifra-valor">{c.pendientes.abiertosAlCorte}</strong><span className="cifra-detalle">{ti.cifras.vencidos(c.pendientes.vencidosAlCorte)}</span></div>
          </div>
          {c.nota && <div className="tarjeta informe-nota" data-prueba="informe-nota-escrita"><h2 className="sin-margen">{ti.notaTitulo}</h2><p className="sin-margen">{c.nota}</p></div>}

          {hojasDeInforme(c, cuandoCompleto(i.corte, datos), i.version).filter((h) => h.clave !== 'resumen').map((h) => <Hoja key={h.clave} h={h} />)}

          {k && (
            <section className="tarjeta informe-hoja" data-prueba="conciliacion" data-concilia={k.concilia}>
              <div className="informe-conciliacion-cabeza">
                <div>
                  <h2 className="sin-margen">{tc.titulo}</h2>
                  <p className="tenue sin-margen">{tc.ayuda}</p>
                </div>
                <span className={`marca marca-${k.concilia ? 'verde' : 'rojo'}`} data-prueba="conciliacion-resultado"><Icono nombre={k.concilia ? 'listo' : 'cerrar'} tamano={14} /> {k.concilia ? tc.concilia : tc.noConcilia}</span>
              </div>
              {k.cambiaronDespues.length > 0 && <p className="franja franja-ambar sin-margen" role="note" data-prueba="conciliacion-cambiaron">{tc.cambiaron(meses(k.cambiaronDespues))}</p>}
              {k.medidosDespues.length > 0 && <p className="franja franja-ambar sin-margen" role="note" data-prueba="conciliacion-medidos">{tc.medidos(meses(k.medidosDespues))}</p>}
              <div><button type="button" className="boton-enlace" aria-expanded={verDetalle} data-prueba="conciliacion-ver" onClick={() => setVerDetalle(!verDetalle)}>{verDetalle ? tc.ocultar : tc.ver}</button></div>
              {verDetalle && <Tabla h={hojaDeConciliacion(c, k, datos.hoy)} prueba="conciliacion-tabla" />}
            </section>
          )}

          {i.version === laNueva && (
            <div className="tarjeta informe-otra" data-prueba="informe-otra">
              <p className="tenue sin-margen">{ti.emitirOtraAyuda}</p>
              {campoDeNota}
              <div><button type="button" className="boton" data-prueba="informe-emitir" onClick={() => void emitir()}>{ti.emitirOtra}</button></div>
            </div>
          )}
        </>
      )}

      {datos.emitidos.length > 0 && (
        <nav className="informe-emitidos" aria-label={ti.emitidos} data-prueba="informe-emitidos">
          <span className="tenue">{ti.emitidos}:</span>
          {datos.emitidos.map((e) => (
            <button key={e.periodo} type="button" className={`boton-enlace${e.periodo === datos.periodo ? ' informe-emitido-actual' : ''}`} data-prueba={`informe-ir-${e.periodo}`} title={ti.versionesDe(e.versiones)}
              onClick={() => irA(datos.tipo, e.periodo)}>{nombreDePeriodo(datos.tipo, e.periodo)}</button>
          ))}
        </nav>
      )}
    </section>
  );
}
