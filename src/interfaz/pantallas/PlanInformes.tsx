import { useRef, useState } from 'react';
import type { InformeDePeriodo, ResultadoInforme } from '../../compartido/tipos';
import { dineroDeInforme, LARGO_DE_LA_NOTA_DE_INFORME, porcentajeDeInforme, TIPOS_DE_INFORME, type TipoDeInforme } from '../../dominio/informe';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, cuandoCompleto, textosDeFalla } from '../formato';
import { hojasDeInforme, nombreDeMes, nombreDePeriodo, type Celda, type HojaDeInforme } from '../informes/hojas';
import { textoDeError, textos } from '../textos';

const t = textos.plan, ti = t.informes, tc = ti.conciliacion;

/** Una tabla del informe. Las cifras van a la derecha; el renglon del mes o del acumulado, en negritas. */
function Hoja({ h }: { h: HojaDeInforme }) {
  const celda = (c: Celda, i: number) => {
    const dentro = <>{c.texto}{c.barra && (
      <span className="informe-barra" aria-hidden="true">
        <span className="informe-barra-llena" style={{ width: `${Math.min(100, c.barra.pb / 100)}%` }} />
        <span className="informe-barra-objetivo" style={{ left: `${Math.min(100, c.barra.objetivoPb / 100)}%` }} />
      </span>
    )}</>;
    const clase = `${c.numero !== undefined ? 'informe-cifra' : ''}${c.fuerte ? ' informe-fuerte' : ''}`.trim() || undefined;
    return i === 0 ? <th key={i} scope="row" className={clase}>{dentro}</th> : <td key={i} className={clase}>{dentro}</td>;
  };
  return (
    <section className="tarjeta informe-hoja" data-prueba={`hoja-${h.clave}`}>
      <h2 className="sin-margen">{h.titulo}</h2>
      <div className="informe-tabla-caja">
        <table className="informe-tabla">
          <thead><tr>{h.columnas.map((c, i) => <th key={c} scope="col" className={i === 0 ? undefined : 'informe-cifra'}>{c}</th>)}</tr></thead>
          <tbody>{h.filas.map((f, i) => <tr key={i}>{f.map(celda)}</tr>)}</tbody>
        </table>
      </div>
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
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  // Mientras llega la respuesta de otro tipo o periodo, se sigue viendo el anterior: se espera sin mezclar.
  const i = datos.informe, c = i?.contenido ?? null, laNueva = datos.versiones[0]?.version ?? 0;
  const nombre = nombreDePeriodo(datos.tipo, datos.periodo);
  const limpiar = (): void => { setDicho(''); setFallas([]); };
  const irA = (nuevoTipo: TipoDeInforme, nuevoPeriodo: string | null): void => { setTipo(nuevoTipo); setPeriodo(nuevoPeriodo); setVersion(null); setNota(null); setVerDetalle(false); limpiar(); };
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
  const campoDeNota = (
    <label className="informe-nota-campo">
      <span>{ti.nota}</span>
      <textarea className="entrada" rows={2} maxLength={LARGO_DE_LA_NOTA_DE_INFORME} value={notaEscrita} placeholder={ti.notaEjemplo} data-prueba="informe-nota" onChange={(e) => { setNota(e.target.value); limpiar(); }} />
    </label>
  );
  const par = (total: number, credito: number): string => tc.par(dineroDeInforme(total), dineroDeInforme(credito));
  const meses = (lista: string[]): string => lista.map((m) => nombreDeMes(m).toLowerCase()).join(', ');
  const k = datos.conciliacion;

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
          <button type="button" className="boton boton-chico" data-prueba="informe-anterior" onClick={() => irA(datos.tipo, datos.anterior)}>← {ti.anterior}</button>
          <strong data-prueba="informe-periodo">{datos.tipo === 'mensual' ? ti.tituloMensual(nombre) : ti.tituloAnual(nombre)}</strong>
          <button type="button" className="boton boton-chico" data-prueba="informe-siguiente" disabled={datos.siguiente === null} onClick={() => irA(datos.tipo, datos.siguiente)}>{ti.siguiente} →</button>
          {!datos.esActual && <button type="button" className="boton-enlace" data-prueba="informe-actual" onClick={() => irA(datos.tipo, null)}>{ti.actual[datos.tipo]}</button>}
        </div>
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="informe-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}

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
          {datos.versiones.length > 1 && (
            <div className="informe-versiones" role="group" aria-label={ti.versiones}>
              <span className="tenue">{ti.versiones}:</span>
              {datos.versiones.map((v) => (
                <button key={v.id} type="button" className={`segmento${v.version === i.version ? ' segmento-activo' : ''}`} aria-pressed={v.version === i.version} title={cuandoCompleto(v.corte, datos)}
                  data-prueba={`informe-ver-version-${v.version}`} onClick={() => { setVersion(v.version === laNueva ? null : v.version); setNota(null); limpiar(); }}>{ti.version(v.version)} · {cuando(v.corte, datos)}</button>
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
              {verDetalle && (
                <div className="informe-tabla-caja">
                  <table className="informe-tabla" data-prueba="conciliacion-tabla">
                    <thead><tr><th scope="col">{tc.columnas.mes}</th><th scope="col" className="informe-cifra">{tc.columnas.enInforme}</th><th scope="col" className="informe-cifra">{tc.columnas.original}</th><th scope="col">{tc.columnas.coincide}</th><th scope="col">{tc.columnas.hoy}</th></tr></thead>
                    <tbody>
                      {k.renglones.map((r) => (
                        <tr key={r.mes} data-prueba={`conciliacion-${r.mes}`}>
                          <th scope="row">{nombreDeMes(r.mes)}</th>
                          <td className="informe-cifra">{par(r.enInforme.totalCentavos, r.enInforme.creditoCentavos)}</td>
                          <td className="informe-cifra">{r.original === null ? tc.noEsta : tc.originalDe(r.enInforme.version, par(r.original.totalCentavos, r.original.creditoCentavos))}</td>
                          <td><span className={`marca marca-${r.coincide ? 'verde' : 'rojo'}`}>{r.coincide ? tc.si : tc.no}</span></td>
                          <td>{r.vigenteHoy === null ? tc.igual : tc.cambio(r.vigenteHoy.version, par(r.vigenteHoy.totalCentavos, r.vigenteHoy.creditoCentavos))}</td>
                        </tr>
                      ))}
                      <tr data-prueba="conciliacion-suma">
                        <th scope="row" className="informe-fuerte">{tc.suma}</th>
                        <td className="informe-cifra informe-fuerte">{par(c.credito.acumulado.totalCentavos, c.credito.acumulado.creditoCentavos)}</td>
                        <td className="informe-cifra informe-fuerte">{par(k.suma.totalCentavos, k.suma.creditoCentavos)}</td>
                        <td><span className={`marca marca-${k.sumaCoincide ? 'verde' : 'rojo'}`}>{k.sumaCoincide ? tc.si : tc.no}</span></td><td />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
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
