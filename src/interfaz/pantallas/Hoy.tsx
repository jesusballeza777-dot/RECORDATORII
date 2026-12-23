import { useEffect, useRef } from 'react';
import type { Diagnostico, FichaResumen, Hoy as Datos, PestanaDeSeguimiento } from '../../compartido/tipos';
import { PESTANAS_DE_SEGUIMIENTO } from '../../dominio/seguimiento';
import { useConsulta } from '../api';
import { cuando, dia, diaCompleto, duracion } from '../formato';
import { atajoLegible } from '../../dominio/configuracion';
import { esInstante, horaLocal } from '../../dominio/fechas';
import { PanelDelDia } from '../hoy/PanelDelDia';
import { TresResultados } from '../hoy/TresResultados';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.hoy;
type Destino = 'avisos' | 'bandeja' | 'diagnostico' | 'configuracion' | 'bitacora' | 'notas' | 'agenda' | 'cierre';
const mayuscula = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);

/** Hoy (11.1): primero lo que pide intervenir, despues lo planeado. Cada contador abre su lista exacta. */
export function Hoy({ alAbrir, alIr, alVerSeguimiento }: {
  alAbrir: (fichaId: string) => void; alIr: (seccion: Destino) => void; alVerSeguimiento: (pestana: PestanaDeSeguimiento) => void;
}) {
  const { datos, codigo, recargar } = useConsulta<Datos>('hoy');
  const diagnostico = useConsulta<Diagnostico>('diagnostico');
  const secciones = { intervenir: useRef<HTMLElement>(null), planeadas: useRef<HTMLElement>(null), anteriores: useRef<HTMLElement>(null) };
  // La hora de la cabecera y lo vencido se piden al programa cada minuto.
  useEffect(() => { const r = setInterval(recargar, 60_000); return () => clearInterval(r); }, [recargar]);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const irA = (s: keyof typeof secciones): void => { secciones[s].current?.focus(); secciones[s].current?.scrollIntoView({ block: 'start' }); };
  const sinAvisos = diagnostico.datos?.avisosSoportados === false || datos.avisosFallidos > 0;
  const vacio = datos.intervenir.length + datos.planeadas.length + datos.anteriores.length === 0;
  const fila = (f: FichaResumen, extra?: React.ReactNode) => (
    <li key={f.id}>
      <button type="button" className="renglon" onClick={() => alAbrir(f.id)} data-prueba={`hoy-ficha-${f.numero}`}>
        <span className="renglon-cabeza">
          <strong>{numeroDeFicha(f.numero)}</strong>
          <span>{f.titulo ?? f.siguienteAccion ?? f.texto}</span>
          <span className="marca marca-azul">{textos.estados[f.estado]}</span>
        </span>
        {extra}
        {f.titulo && f.siguienteAccion && <span className="tenue sin-margen">{t.sigue(f.siguienteAccion)}</span>}
      </button>
    </li>
  );
  const contador = (texto: string, n: number, prueba: string, alPulsar: () => void) => (
    <button type="button" className={`contador${prueba === 'intervenir' && n > 0 ? ' contador-alerta' : ''}`} onClick={alPulsar} data-prueba={`contador-${prueba}`}>
      <strong>{n}</strong><span>{texto}</span>
    </button>
  );

  return (
    <>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="titulo-hoy">{t.titulo}</h1>
        <span className="tenue sin-margen" data-prueba="fecha-hoy">{mayuscula(diaCompleto(datos.hoy))} · {horaLocal(datos.ahora, datos.zona)}</span>
      </div>

      <PanelDelDia alAbrir={alAbrir} alIrANotas={() => alIr('notas')} alIrAAgenda={() => alIr('agenda')} />

      {sinAvisos && (
        <div className="franja franja-ambar" role="alert" data-prueba="franja-avisos">
          <div>
            <strong>{t.sinAvisos.titulo}</strong>
            <ol className="pasos-franja">{t.sinAvisos.pasos.map((p) => <li key={p}>{p}</li>)}</ol>
          </div>
          <button type="button" className="boton" onClick={() => alIr('diagnostico')}>{t.sinAvisos.boton}</button>
        </div>
      )}

      {datos.respaldo.atrasado && (
        <div className="franja franja-ambar" role="alert" data-prueba="franja-respaldo">
          <span>{datos.respaldo.ultimo ? t.respaldoViejo(cuando(datos.respaldo.ultimo, datos)) : t.sinRespaldo}</span>
          <button type="button" className="boton" onClick={() => alIr('configuracion')} data-prueba="franja-respaldo-boton">{t.irARespaldos}</button>
        </div>
      )}

      {diagnostico.datos && !diagnostico.datos.atajoListo && (
        <div className="franja franja-ambar" role="alert" data-prueba="franja-atajo">
          <span>{t.atajoOcupado(atajoLegible(diagnostico.datos.atajo))}</span>
          <button type="button" className="boton" onClick={() => alIr('configuracion')} data-prueba="franja-atajo-boton">{t.elegirAtajo}</button>
        </div>
      )}

      <div className="contadores">
        {contador(t.intervenir, datos.intervenir.length, 'intervenir', () => irA('intervenir'))}
        {contador(t.planeadas, datos.planeadas.length, 'planeadas', () => irA('planeadas'))}
        {contador(t.anteriores, datos.anteriores.length, 'anteriores', () => irA('anteriores'))}
        {contador(textos.nav.bandeja, datos.bandeja, 'bandeja', () => alIr('bandeja'))}
        {contador(textos.nav.avisos, datos.avisos, 'avisos', () => alIr('avisos'))}
      </div>
      {/* Las mismas cuentas que las pestañas de Seguimiento; cada una abre su pestaña (T23, puerta de F02). */}
      {Object.values(datos.seguimiento).some((n) => n > 0) && (
        <div className="contadores contadores-seguimiento" role="group" aria-label={textos.seguimiento.enHoy} data-prueba="hoy-seguimiento">
          <span className="tenue sin-margen">{textos.seguimiento.enHoy}</span>
          {PESTANAS_DE_SEGUIMIENTO.map((p) => (
            <button key={p} type="button" className={`chip${p === 'vencido' && datos.seguimiento[p] > 0 ? ' chip-alerta' : ''}`} onClick={() => alVerSeguimiento(p)}
              data-prueba={`contador-seguimiento-${p}`} data-cuenta={datos.seguimiento[p]}>
              {textos.seguimiento.pestanas[p]} · <strong>{datos.seguimiento[p]}</strong>
            </button>
          ))}
        </div>
      )}

      {vacio && (
        <p className="vacio vacio-logro" data-prueba="hoy-vacio">
          {datos.siguienteRevision
            ? t.nadaUrgenteCon(numeroDeFicha(datos.siguienteRevision.numero), cuando(datos.siguienteRevision.venceEn, datos))
            : t.nadaUrgente}
        </p>
      )}

      {datos.intervenir.length > 0 && (
        <section ref={secciones.intervenir} tabIndex={-1} aria-labelledby="titulo-intervenir">
          <h2 id="titulo-intervenir" className="titulo-seccion rojo">{t.intervenir}</h2>
          <ul className="lista-fichas lista-urgente" data-prueba="hoy-intervenir">
            {datos.intervenir.map((x) => fila(x.ficha, (
              <span className="motivos">
                {x.motivos.map((m) => (
                  <span key={m.motivo + m.desde}>
                    {m.motivo === 'sin_folio_360'
                      ? textos.tarea360.hechaSinFolioDesde(dia(m.desde, datos))
                      : m.prontoPago ? textos.prontoPago.enHoy(dia(m.prontoPago, datos))
                      : `${textos.avisosPC.motivos[m.motivo]} (${esInstante(m.desde) ? cuando(m.desde, datos) : dia(m.desde, datos)})`}
                  </span>
                ))}
                {x.limite && !x.limite.vencido && <span>{t.limiteEn(duracion(datos.ahora, x.limite.venceEn))}</span>}
              </span>
            )))}
          </ul>
        </section>
      )}

      {/* 11.1: despues de lo que pide intervenir van los tres resultados y lo que sigue en la agenda. */}
      <TresResultados alAbrir={alAbrir} alIrAAgenda={() => alIr('agenda')} alCerrarDia={() => alIr('cierre')} />

      {datos.planeadas.length > 0 && (
        <section ref={secciones.planeadas} tabIndex={-1} aria-labelledby="titulo-planeadas">
          <h2 id="titulo-planeadas" className="titulo-seccion">{t.planeadas}</h2>
          <ul className="lista-fichas" data-prueba="hoy-planeadas">{datos.planeadas.map((f) => fila(f))}</ul>
        </section>
      )}

      {datos.anteriores.length > 0 && (
        <section ref={secciones.anteriores} tabIndex={-1} aria-labelledby="titulo-anteriores">
          <h2 id="titulo-anteriores" className="titulo-seccion">{t.anteriores}</h2>
          <ul className="lista-fichas" data-prueba="hoy-anteriores">
            {datos.anteriores.map((f) => fila(f, f.planFecha ? <span className="tenue sin-margen">{textos.fichas.plan(dia(f.planFecha, datos))}</span> : undefined))}
          </ul>
        </section>
      )}

      {/* Cerrar el dia viendo lo avanzado, no solo lo que falta (idea de los planeadores diarios). */}
      <section className="hecho-hoy" aria-labelledby="titulo-hecho" data-prueba="hecho-hoy">
        <div className="cabeza-ficha">
          <h2 id="titulo-hecho" className="titulo-seccion verde">{textos.hecho.titulo}</h2>
          <button type="button" className="boton-enlace" onClick={() => alIr('bitacora')} data-prueba="hecho-bitacora">{textos.hecho.verBitacora}</button>
        </div>
        <p className="tenue sin-margen" data-prueba="hecho-resumen">
          {datos.hecho.movimientos === 0
            ? textos.hecho.nada
            : textos.hecho.resumen(datos.hecho.completadas.length, datos.hecho.capturadas, datos.hecho.movimientos)}
        </p>
        {datos.hecho.completadas.length > 0 && (
          <ul className="lista-hecho" data-prueba="hecho-completadas">
            {datos.hecho.completadas.map((f) => (
              <li key={f.id}>
                <button type="button" className="hecho-fila" onClick={() => alAbrir(f.id)} data-prueba={`hecho-ficha-${f.numero}`}>
                  <span className="hecho-palomita" aria-hidden="true">✓</span>
                  <strong>{numeroDeFicha(f.numero)}</strong>
                  <span className="renglon-texto">{f.titulo ?? f.texto}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
