import { useState } from 'react';
import type { EstadoDelPiloto, JornadaDePiloto, ResultadoPiloto } from '../../compartido/tipos';
import { JORNADAS_DEL_PILOTO, MAXIMO_DE_REVISION_MIN, type MedidaDelPiloto, type Requisito } from '../../dominio/piloto';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Anillo } from '../componentes/Iconos';
import { cuando, diaCompleto, diaCorto } from '../formato';
import { textoDeError, textos } from '../textos';

const t = textos.piloto;
/** 8.5 -> «8.5»; 9 -> «9». */
const numero = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(1));
/** Lleva la vista a una de las tres tarjetas. Sin animación si Windows pide menos movimiento. */
function irA(id: string): void {
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
}

/**
 * Piloto (H03.10): la lista «Antes de usar datos reales» del 17.1, las diez jornadas y las seis medidas del 16.6.
 * AXIOM mide solo lo que ya guarda; lo demás lo anota Francisco. Nada sale de la PC.
 */
export function Piloto() {
  const { datos, codigo } = useConsulta<EstadoDelPiloto>('piloto');
  const [abierta, setAbierta] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [falla, setFalla] = useState('');
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const r = datos.resumen;

  async function marcar(requisito: Requisito, cumplido: boolean): Promise<void> {
    const x = await ordenar<ResultadoPiloto>('marcarRequisito', nuevoId(), { requisito, cumplido });
    setFalla(x.ok ? '' : textoDeError(x.codigo));
  }
  const valorDe = (medida: MedidaDelPiloto, valor: number | null): string => (valor === null ? t.medidas.sinDatos
    : medida === 'captura' ? t.medidas.segundos(numero(valor)) : medida === 'revision' ? t.medidas.minutos(numero(valor))
    : medida === 'jornadas' ? t.medidas.jornadas(valor, r.transcurridas) : String(valor));
  const jornadaAbierta = datos.jornadas.find((j) => j.fecha === abierta) ?? null;
  const listos = datos.requisitos.length - datos.faltan;
  const noCumplen = r.medidas.filter((m) => m.estado === 'no_cumple').length, conDatos = r.medidas.filter((m) => m.estado !== 'sin_datos').length;
  const total = Math.max(1, datos.jornadas.length);

  return (
    <section className="piloto" data-prueba="piloto">
      <h1 className="titulo-pantalla" data-prueba="piloto-titulo">{t.titulo}</h1>
      <p className="tenue">{t.ayuda}</p>
      {falla && <div className="franja franja-roja" role="alert" data-prueba="piloto-falla"><span>{falla}</span></div>}

      <div className="piloto-resumen" data-prueba="piloto-resumen">
        <button type="button" className="piloto-paso" onClick={() => irA('piloto-antes')} data-prueba="resumen-lista">
          <Anillo porcion={listos / datos.requisitos.length} tamano={52}><span>{listos}</span></Anillo>
          <span><strong>{t.resumen.antes}</strong><span className="tenue piloto-como">{t.resumen.lista(listos, datos.requisitos.length)}</span></span>
        </button>
        <button type="button" className="piloto-paso" onClick={() => irA('piloto-durante')} data-prueba="resumen-jornadas">
          <Anillo porcion={datos.inicio === null ? 0 : r.transcurridas / total} tamano={52}><span>{datos.inicio === null ? '–' : r.transcurridas}</span></Anillo>
          <span><strong>{t.resumen.durante}</strong><span className="tenue piloto-como">{datos.inicio === null ? t.resumen.sinEmpezar : r.terminado ? t.resumen.terminado : r.transcurridas === 0 ? t.resumen.empieza(diaCorto(datos.jornadas[0]?.fecha ?? datos.inicio)) : t.resumen.jornadas(r.transcurridas, datos.jornadas.length)}</span></span>
        </button>
        <button type="button" className={`piloto-paso${noCumplen > 0 ? ' piloto-paso-rojo' : ''}`} onClick={() => irA('piloto-medir')} data-prueba="resumen-medidas">
          <Anillo porcion={conDatos === 0 ? 0 : (conDatos - noCumplen) / r.medidas.length} tamano={52}><span>{conDatos === 0 ? '–' : conDatos - noCumplen}</span></Anillo>
          <span><strong>{t.resumen.medir}</strong><span className="tenue piloto-como">{conDatos === 0 ? t.resumen.sinDatos : t.resumen.medidas(conDatos - noCumplen, noCumplen)}</span></span>
        </button>
      </div>

      <div className="tarjeta" id="piloto-antes" data-prueba="piloto-requisitos">
        <h2>{t.requisitos.titulo}</h2>
        <div className={`franja ${datos.faltan === 0 ? 'franja-verde' : 'franja-ambar'}`} role="status" data-prueba="piloto-lista-estado">
          <span>{datos.faltan === 0 ? t.requisitos.listo : t.requisitos.faltan(datos.faltan, datos.requisitos.length)}</span>
        </div>
        <ul className="piloto-lista">
          {datos.requisitos.map((q) => (
            <li key={q.requisito}>
              <label className="casilla">
                <input type="checkbox" checked={q.desde !== null} onChange={(e) => void marcar(q.requisito, e.target.checked)} data-prueba={`requisito-${q.requisito}`} />
                <span>
                  <strong>{t.requisitos.nombres[q.requisito]}</strong>
                  <span className="tenue piloto-como">{t.requisitos.como[q.requisito]}</span>
                  {q.desde && <span className="piloto-como piloto-marcado" data-prueba={`requisito-desde-${q.requisito}`}>{t.requisitos.marcado(cuando(q.desde, datos))}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="tenue sin-margen">{t.requisitos.nota}</p>
        <details className="piloto-detalle">
          <summary>{t.datos.titulo}</summary>
          <div className="piloto-dos">
            <div><h3 className="subtitulo">{t.datos.si}</h3><ul>{t.datos.permitido.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><h3 className="subtitulo">{t.datos.no}</h3><ul>{t.datos.nunca.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
        </details>
      </div>

      <div className="tarjeta" id="piloto-durante" data-prueba="piloto-jornadas-tarjeta">
        <h2>{t.jornadas.titulo}</h2>
        {datos.inicio === null || cambiando
          ? <FormaDeInicio datos={datos} alTerminar={() => setCambiando(false)} cancelable={datos.inicio !== null} />
          : (
            <>
              <p className="tenue sin-margen" data-prueba="piloto-periodo">
                {datos.jornadas.length === 0 ? t.jornadas.sinDias : r.terminado ? t.jornadas.terminado(diaCompleto(datos.jornadas.at(-1)!.fecha))
                  : t.jornadas.periodo(diaCompleto(datos.jornadas[0]!.fecha), diaCompleto(datos.jornadas.at(-1)!.fecha), r.transcurridas)}
                {' '}<button type="button" className="boton-enlace" data-prueba="piloto-cambiar-inicio" onClick={() => setCambiando(true)}>{t.jornadas.cambiar}</button>
              </p>
              <ol className="piloto-dias" data-prueba="piloto-jornadas">
                {datos.jornadas.map((j, i) => {
                  const estado = !j.llego ? 'futura' : j.usada ? 'usada' : j.esHoy ? 'hoy' : 'sin_uso';
                  return (
                    <li key={j.fecha}>
                      <button type="button" className={`piloto-dia piloto-dia-${estado}${abierta === j.fecha ? ' piloto-dia-abierto' : ''}`} disabled={!j.llego} aria-pressed={abierta === j.fecha}
                        title={t.jornadas.estados[estado]} data-prueba={`jornada-${i + 1}`} data-estado={estado} onClick={() => setAbierta(abierta === j.fecha ? null : j.fecha)}>
                        <span className="piloto-dia-numero">{i + 1}</span>
                        <span className="piloto-dia-fecha">{diaCorto(j.fecha)}</span>
                        <span className="piloto-dia-marca" aria-hidden="true">{estado === 'usada' ? '✓' : estado === 'sin_uso' ? '✕' : estado === 'hoy' ? '•' : ''}</span>
                        <span className="piloto-dia-dato">{j.llego ? t.jornadas.resumenDeDia(j.capturas, j.revisionMin) : ''}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <p className="tenue sin-margen">{t.jornadas.leyenda}</p>
              {jornadaAbierta && <FormaDeJornada key={jornadaAbierta.fecha} jornada={jornadaAbierta} numero={datos.jornadas.indexOf(jornadaAbierta) + 1} alCerrar={() => setAbierta(null)} />}
            </>
          )}
      </div>

      <div className="tarjeta" id="piloto-medir" data-prueba="piloto-medidas">
        <h2>{t.medidas.titulo}</h2>
        <table className="tabla-piloto">
          <thead><tr><th scope="col">{t.medidas.columnas.medida}</th><th scope="col">{t.medidas.columnas.meta}</th><th scope="col">{t.medidas.columnas.va}</th><th scope="col">{t.medidas.columnas.estado}</th></tr></thead>
          <tbody>
            {r.medidas.map((m) => (
              <tr key={m.medida} data-prueba={`medida-${m.medida}`} data-estado={m.estado}>
                <th scope="row">
                  {t.medidas.nombres[m.medida]}
                  <span className="tenue piloto-como">{t.medidas.como[m.medida]}</span>
                  {m.estado === 'no_cumple' && <span className="piloto-como piloto-accion" data-prueba={`medida-accion-${m.medida}`}>{t.medidas.siNo(t.medidas.acciones[m.medida])}</span>}
                </th>
                <td>{t.medidas.metas[m.medida]}</td>
                <td data-prueba={`medida-valor-${m.medida}`}><strong>{valorDe(m.medida, m.valor)}</strong></td>
                <td><span className={`marca marca-${m.estado === 'cumple' ? 'verde' : m.estado === 'no_cumple' ? 'rojo' : m.estado === 'en_curso' ? 'azul' : 'gris'}`}>{t.medidas.estados[m.estado]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {r.terminado && <div className="franja franja-verde" role="status" data-prueba="piloto-terminado"><span>{t.medidas.alTerminar}</span></div>}
      </div>

      <details className="tarjeta piloto-detalle" data-prueba="piloto-guia">
        <summary><strong>{t.guia.titulo}</strong></summary>
        <ol className="piloto-guia">{t.guia.pasos.map((p) => <li key={p.cuando}><strong>{p.cuando}</strong> {p.que}</li>)}</ol>
        <p className="tenue sin-margen">{t.guia.nota}</p>
      </details>
      <p className="tenue">{t.privado(JORNADAS_DEL_PILOTO)}</p>
    </section>
  );
}

function FormaDeInicio({ datos, alTerminar, cancelable }: { datos: EstadoDelPiloto; alTerminar: () => void; cancelable: boolean }) {
  const [inicio, setInicio] = useState(datos.inicio ?? datos.hoy);
  const [falla, setFalla] = useState('');
  const [operacionId, renovar] = useOperacionId();
  async function guardar(): Promise<void> {
    if (!inicio) { setFalla(t.jornadas.faltaInicio); return; }           // el campo de fecha se puede dejar vacio
    const x = await ordenar<ResultadoPiloto>('empezarPiloto', operacionId, { inicio });
    if (seGuardoOSeGasto(x)) renovar();
    if (!x.ok) { setFalla(textoDeError(x.codigo)); return; }
    setFalla(''); alTerminar();
  }
  return (
    <form className="piloto-forma" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }} data-prueba="piloto-forma-inicio">
      <p className="tenue sin-margen">{t.jornadas.sinEmpezar}</p>
      <label className="campo"><span>{t.jornadas.inicio}</span>
        <input type="date" className="entrada" value={inicio} onChange={(e) => setInicio(e.target.value)} data-prueba="piloto-inicio" />
      </label>
      {falla && <div className="franja franja-roja" role="alert" data-prueba="piloto-inicio-falla"><span>{falla}</span></div>}
      <div className="acciones">
        <button type="submit" className="boton boton-principal" data-prueba="piloto-empezar">{cancelable ? t.jornadas.guardarInicio : t.jornadas.empezar}</button>
        {cancelable && <button type="button" className="boton-enlace" onClick={alTerminar}>{t.cancelar}</button>}
      </div>
    </form>
  );
}

function FormaDeJornada({ jornada, numero: n, alCerrar }: { jornada: JornadaDePiloto; numero: number; alCerrar: () => void }) {
  const [minutos, setMinutos] = useState(jornada.revisionMin === null ? '' : String(jornada.revisionMin));
  const [nota, setNota] = useState(jornada.nota ?? '');
  const [falla, setFalla] = useState('');
  const [operacionId, renovar] = useOperacionId();
  async function guardar(): Promise<void> {
    const limpio = minutos.trim();
    if (limpio !== '' && !/^\d{1,3}$/.test(limpio)) { setFalla(textoDeError('MINUTOS_INVALIDOS')); return; }
    const x = await ordenar<ResultadoPiloto>('anotarJornada', operacionId, { fecha: jornada.fecha, revisionMin: limpio === '' ? null : Number(limpio), nota: nota.trim() === '' ? null : nota });
    if (seGuardoOSeGasto(x)) renovar();
    if (!x.ok) { setFalla(textoDeError(x.codigo)); return; }
    setFalla(''); alCerrar();
  }
  return (
    <form className="piloto-forma" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }} data-prueba="jornada-forma">
      <h3 className="subtitulo">{t.jornadas.anotar(n, diaCompleto(jornada.fecha))}</h3>
      <p className="tenue sin-margen" data-prueba="jornada-medido">{t.jornadas.medido(jornada.usada, jornada.capturas, jornada.medianaS === null ? null : numero(jornada.medianaS))}</p>
      <label className="campo"><span>{t.jornadas.minutos}</span>
        <input className="entrada entrada-corta" inputMode="numeric" value={minutos} maxLength={3} placeholder={t.jornadas.minutosEjemplo(MAXIMO_DE_REVISION_MIN)} onChange={(e) => setMinutos(e.target.value)} data-prueba="jornada-minutos" />
      </label>
      <label className="campo"><span>{t.jornadas.nota}</span>
        <textarea className="entrada" rows={2} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} data-prueba="jornada-nota" />
      </label>
      {falla && <div className="franja franja-roja" role="alert" data-prueba="jornada-falla"><span>{falla}</span></div>}
      <div className="acciones">
        <button type="submit" className="boton boton-principal" data-prueba="jornada-guardar">{t.guardar}</button>
        <button type="button" className="boton-enlace" onClick={alCerrar}>{t.cancelar}</button>
      </div>
    </form>
  );
}
