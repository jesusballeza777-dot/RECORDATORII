import { useEffect, useRef } from 'react';
import type { DatosDeIndicadores, GrupoDeIndicador, Indicador, Momento, RenglonDeIndicador } from '../../compartido/tipos';
import { conUnDecimal } from '../../dominio/credito';
import { esInstante } from '../../dominio/fechas';
import { TIPOS_DE_PERIODO } from '../../dominio/indicadores';
import { useConsulta } from '../api';
import { cuando, cuandoCompleto, diaCorto } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';
import type { LugarDeRendimiento } from './Rendimiento';

const t = textos.rendimiento, ti = t.indicadores;

/** Un día o un instante, dicho corto: «mar 2 mar» o «mar 2 mar, 17:00». */
const fecha = (valor: string, m: Momento): string => (esInstante(valor) ? cuando(valor, m) : diaCorto(valor, m.hoy));

/** Lo que explica por qué un renglón está en su grupo: las fechas con las que se hizo la cuenta. */
function detalleDe(i: Indicador, g: GrupoDeIndicador, r: RenglonDeIndicador, m: Momento): string {
  const x = ti.renglon, partes: string[] = [];
  if (i.clave === 'puntualidad') {
    if (r.a) partes.push(x.limite(fecha(r.a, m)));
    partes.push(r.b && (g.clave === 'a_tiempo' || g.clave === 'tarde' || g.clave === 'cancelada') ? x.cerrada(fecha(r.b, m)) : x.sigueAbierta);
  } else if (i.clave === 'promesas') {
    if (r.a) partes.push(x.vencia(r.contacto ?? '', fecha(r.a, m)));
    if (r.b && g.clave !== 'por_vencer') partes.push(x.resuelta(fecha(r.b, m)));
  } else if (i.clave === 'aceptacion') {
    if (r.a) partes.push(g.clave === 'por_revisar' ? x.recibida(r.contacto ?? '', fecha(r.a, m)) : x.revisada(r.contacto ?? '', fecha(r.a, m)));
    if (r.nota) partes.push(x.motivo(r.nota));
  } else if (i.clave === 'seguimiento') {
    if (r.nota) partes.push(x.clase[r.nota] ?? r.nota);
    if (r.a) partes.push(x.tocaba(fecha(r.a, m)));
    if (r.contacto) partes.push(x.con(r.contacto));
    partes.push(r.b ? (g.clave === 'retirada' ? x.retirada(fecha(r.b, m)) : x.atendida(fecha(r.b, m))) : x.sinAtender);
  } else if (i.clave === 'arrastre') {
    if (r.a) partes.push(x.resultadoDe(fecha(r.a, m)));
    partes.push(r.b ? x.cerrada(fecha(r.b, m)) : x.sigueAbierta);
  } else if (r.dias !== null) partes.push(x.abiertaHace(r.dias));
  return partes.join(' · ');
}

/** La cifra grande: el porcentaje con un decimal, el conteo, o «Sin datos». Nunca 0 % por falta de datos (T18). */
const cifraDe = (i: Indicador): string =>
  (i.pb === null ? ti.sinDatos : i.sentido === 'conteo' ? String(i.numerador) : ti.porcentaje(conUnDecimal(i.pb)));

/**
 * La pestaña «Indicadores» (H05.1): las seis cuentas del 15.3 por semana o por mes.
 * Cada número es un botón que abre, aquí mismo, las fichas que lo forman; cada ficha abre su detalle.
 */
export function Indicadores({ lugar, alCambiar, alAbrirFicha }: {
  lugar: LugarDeRendimiento; alCambiar: (lugar: LugarDeRendimiento) => void; alAbrirFicha: (fichaId: string) => void;
}) {
  const tipo = lugar.tipo ?? 'semana';
  const { datos, codigo } = useConsulta<DatosDeIndicadores>('indicadores', { tipo, periodo: lugar.periodo ?? null });
  const lista = useRef<HTMLDivElement>(null);
  const abierto = lugar.indicador && lugar.grupo ? `${lugar.indicador}:${lugar.grupo}` : null;
  useEffect(() => { if (abierto && datos) lista.current?.scrollIntoView({ block: 'nearest' }); }, [abierto, datos !== null]);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const m: Momento = { ahora: datos.corte, hoy: datos.hoy, zona: datos.zona };
  const irA = (periodo: string | null, otroTipo = tipo): void => alCambiar({ tipo: otroTipo, ...(periodo ? { periodo } : {}) });
  const elegido = datos.indicadores.find((i) => i.clave === lugar.indicador);
  const grupoElegido = elegido?.grupos.find((g) => g.clave === lugar.grupo);
  const nombreDelPeriodo = datos.tipo === 'semana'
    ? ti.semana(diaCorto(datos.desde, datos.hoy), diaCorto(datos.hasta, datos.hoy))
    : ti.mes(textos.credito.meses[Number(datos.periodo.slice(5, 7)) - 1] ?? '', datos.periodo.slice(0, 4));

  const boton = (i: Indicador, g: GrupoDeIndicador) => {
    const puesto = lugar.indicador === i.clave && lugar.grupo === g.clave;
    return (
      <button key={g.clave} type="button" className={`grupo grupo-${g.papel}`} disabled={g.cuenta === 0} aria-pressed={puesto}
        data-prueba={`grupo-${i.clave}-${g.clave}`} data-cuenta={g.cuenta} title={ti.verGrupo(g.cuenta, ti.grupo[g.clave] ?? g.clave)}
        onClick={() => alCambiar({ tipo, ...(lugar.periodo ? { periodo: lugar.periodo } : {}), ...(puesto ? {} : { indicador: i.clave, grupo: g.clave }) })}>
        <strong>{g.cuenta}</strong>{ti.grupo[g.clave] ?? g.clave}
      </button>
    );
  };

  return (
    <section className="rendimiento" data-prueba="indicadores" data-tipo={datos.tipo} data-periodo={datos.periodo}>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="rendimiento-titulo">{t.titulo} · {t.pestanas.indicadores}</h1>
          <p className="tenue sin-margen">{ti.subtitulo}</p>
        </div>
      </div>

      <div className="indicadores-barra">
        <div className="conmutador" role="group" aria-label={ti.verPor}>
          {TIPOS_DE_PERIODO.map((x) => (
            <button key={x} type="button" aria-pressed={datos.tipo === x} data-prueba={`indicadores-por-${x}`} onClick={() => irA(null, x)}>{ti.tipo[x]}</button>
          ))}
        </div>
        <button type="button" className="boton boton-chico" data-prueba="indicadores-anterior" onClick={() => irA(datos.anterior)}>← {ti.anterior[datos.tipo]}</button>
        <strong data-prueba="indicadores-periodo">{nombreDelPeriodo}</strong>
        <button type="button" className="boton boton-chico" data-prueba="indicadores-siguiente" disabled={datos.siguiente === null}
          onClick={() => { if (datos.siguiente) irA(datos.siguiente); }}>{ti.siguiente[datos.tipo]} →</button>
        {!datos.esActual && <button type="button" className="boton-enlace" data-prueba="indicadores-actual" onClick={() => irA(null)}>{ti.actual[datos.tipo]}</button>}
      </div>
      <p className="tenue sin-margen" data-prueba="indicadores-corte" title={cuandoCompleto(datos.corte, m)}>
        {ti.corte(cuando(datos.corte, m))}{datos.esActual ? ` ${ti.enCurso}` : ''}
      </p>

      <div className="indicadores-rejilla">
        {datos.indicadores.map((i) => {
          const principales = i.grupos.filter((g) => g.papel !== 'aparte'), aparte = i.grupos.filter((g) => g.papel === 'aparte' && g.cuenta > 0);
          const nombre = ti.nombre[i.clave], cifra = cifraDe(i);
          return (
            <article key={i.clave} className={`indicador${i.pb === null ? ' indicador-sin-datos' : ''}`} data-prueba={`indicador-${i.clave}`}
              data-pb={i.pb === null ? 'sin-datos' : i.pb} data-numerador={i.numerador} data-denominador={i.denominador}>
              <div className="indicador-cabeza">
                <h2>{nombre}</h2>
                <span className="marca marca-gris">{ti.sentido[i.sentido]}</span>
              </div>
              <p className="tenue sin-margen">{ti.pregunta[i.clave]}</p>
              <div className="indicador-cifra" data-prueba="indicador-cifra">{cifra}</div>
              {i.pb !== null && (
                <div className="indicador-medidor" role="img" aria-label={ti.medidor(nombre, cifra)}>
                  <span style={{ width: `${Math.max(0, Math.min(100, i.pb / 100))}%` }} />
                </div>
              )}
              <p className="sin-margen" data-prueba="indicador-de">
                {i.pb === null ? ti.sinDatosAyuda[i.clave] : ti.de(i.numerador, i.denominador, ti.que[i.clave])}
              </p>
              <div className="indicador-grupos">{principales.map((g) => boton(i, g))}</div>
              {aparte.length > 0 && (
                <div className="indicador-grupos" data-prueba="indicador-aparte">
                  <span className="indicador-aparte">{ti.aparte}</span>
                  {aparte.map((g) => boton(i, g))}
                </div>
              )}
              {i.sentido === 'conteo' && <p className="tenue sin-margen">{ti.fotoDeHoy}</p>}
              <details className="indicador-formula">
                <summary data-prueba="indicador-como">{ti.comoSeCalcula}</summary>
                <p>{ti.formula[i.clave]}</p>
              </details>
            </article>
          );
        })}
      </div>

      {elegido && grupoElegido && grupoElegido.cuenta > 0 && (
        <div className="tarjeta indicador-lista" ref={lista} data-prueba="indicador-lista" data-indicador={elegido.clave} data-grupo={grupoElegido.clave}>
          <div className="indicador-lista-cabeza">
            <h2 data-prueba="indicador-lista-titulo">{ti.lista.titulo(ti.nombre[elegido.clave], ti.grupo[grupoElegido.clave] ?? grupoElegido.clave, grupoElegido.cuenta)}</h2>
            <button type="button" className="boton-enlace" data-prueba="indicador-lista-cerrar"
              onClick={() => alCambiar({ tipo, ...(lugar.periodo ? { periodo: lugar.periodo } : {}) })}>{ti.lista.cerrar}</button>
          </div>
          <p className="tenue sin-margen">{ti.papel[grupoElegido.papel]}</p>
          <ul className="plan-fichas">
            {grupoElegido.renglones.map((r) => (
              <li key={r.id}>
                <button type="button" className="plan-ficha" data-prueba="indicador-renglon" data-ficha={r.fichaId} title={ti.lista.abrir(numeroDeFicha(r.numero))}
                  onClick={() => alAbrirFicha(r.fichaId)}>
                  <span className="indicador-renglon-titulo"><strong>{numeroDeFicha(r.numero)}</strong><span>{r.titulo}</span></span>
                  <span className="indicador-renglon-detalle">{detalleDe(elegido, grupoElegido, r, m)}</span>
                </button>
              </li>
            ))}
          </ul>
          {grupoElegido.cuenta > grupoElegido.renglones.length && (
            <p className="tenue sin-margen">{ti.lista.tope(grupoElegido.renglones.length, grupoElegido.cuenta)}</p>
          )}
        </div>
      )}
    </section>
  );
}
