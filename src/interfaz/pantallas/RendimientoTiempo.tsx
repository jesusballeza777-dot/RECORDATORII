import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CategoriaDeTiempo, DatosDeTiempo, FichaDeTiempo, ResultadoTiempo, TramoDeTiempo } from '../../compartido/tipos';
import { aHora } from '../../dominio/calculos';
import { CATEGORIAS_DE_TIEMPO } from '../../dominio/tiempo';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { dia as diaRelativo, diaCompleto, diaCorto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';
import type { LugarDeRendimiento } from './Rendimiento';

const t = textos.rendimiento, tt = t.tiempo;
const dur = tt.duracion;
const nombreDe = (f: FichaDeTiempo | null): string => (f ? `${numeroDeFicha(f.numero)} · ${f.titulo}` : '');
/** «14:30» de un minuto del día; pasada la medianoche vuelve a empezar (1470 → 00:30). */
const horaDe = (min: number): string => aHora(((min % 1440) + 1440) % 1440);

type Mandar = (nombre: 'iniciarTiempo' | 'detenerTiempo' | 'anotarTiempo' | 'corregirTiempo' | 'anularTiempo', entrada: unknown, dicho: (r: ResultadoTiempo) => string) => Promise<boolean>;

/** El reloj: corre uno solo. Detenido, deja elegir qué se va a hacer; corriendo, dice cuánto lleva. */
function Reloj({ datos, mandar }: { datos: DatosDeTiempo; mandar: Mandar }) {
  const [categoria, setCategoria] = useState<CategoriaDeTiempo>('trabajo');
  const [fichaId, setFichaId] = useState('');
  const [nota, setNota] = useState('');
  const c = datos.enCurso;
  const [finDia, setFinDia] = useState(c?.fecha ?? datos.hoy);
  const [finHora, setFinHora] = useState('');
  useEffect(() => { if (c) setFinDia(c.fecha); }, [c?.id]);                     // eslint-disable-line react-hooks/exhaustive-deps

  if (c) {
    return (
      <section className="tarjeta reloj reloj-corriendo" aria-labelledby="titulo-reloj" data-prueba="reloj" data-corriendo="si">
        <div className="reloj-cara">
          <span className="reloj-pulso" aria-hidden="true" />
          <div>
            <h2 id="titulo-reloj" className="sin-margen">{tt.categorias[c.categoria]}{c.ficha ? ` · ${nombreDe(c.ficha)}` : ''}</h2>
            <p className="tenue sin-margen" data-prueba="reloj-desde">
              {c.fecha === datos.hoy ? tt.reloj.corriendo(c.desde) : tt.reloj.corriendoDesdeOtroDia(diaRelativo(c.fecha, datos), c.desde)}
              {c.nota ? ` · «${c.nota}»` : ''}
            </p>
          </div>
        </div>
        <div className="reloj-lleva">
          <span className="tenue">{tt.reloj.lleva}</span>
          <strong data-prueba="reloj-lleva" data-min={c.minutos}>{dur(c.minutos)}</strong>
        </div>
        {c.olvidado ? (
          <form className="reloj-olvidado" noValidate data-prueba="reloj-olvidado"
            onSubmit={(e) => { e.preventDefault(); if (finHora !== '') void mandar('detenerTiempo', { registroId: c.id, version: c.version, fin: { dia: finDia, hora: finHora } }, (r) => tt.dicho.detenido(dur(r.minutos))); }}>
            <p className="franja franja-ambar sin-margen" role="status"><span>{tt.reloj.olvidado}</span></p>
            <div className="tiempo-campos">
              <div className="campo"><label htmlFor="reloj-fin-dia">{tt.reloj.terminoDia}</label>
                <input id="reloj-fin-dia" type="date" className="entrada" value={finDia} min={c.fecha} max={datos.hoy} data-prueba="reloj-fin-dia" onChange={(e) => setFinDia(e.target.value)} /></div>
              <div className="campo"><label htmlFor="reloj-fin-hora">{tt.reloj.terminoHora}</label>
                <input id="reloj-fin-hora" type="time" className="entrada" value={finHora} data-prueba="reloj-fin-hora" onChange={(e) => setFinHora(e.target.value)} /></div>
              <button type="submit" className="boton boton-principal" data-prueba="reloj-detener-a" disabled={finHora === ''}>{tt.reloj.detenerAEsaHora}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="boton boton-principal reloj-boton" data-prueba="reloj-detener"
            onClick={() => void mandar('detenerTiempo', { registroId: c.id, version: c.version }, (r) => tt.dicho.detenido(dur(r.minutos)))}>{tt.reloj.detener}</button>
        )}
      </section>
    );
  }
  return (
    <section className="tarjeta reloj" aria-labelledby="titulo-reloj" data-prueba="reloj" data-corriendo="no">
      <div>
        <h2 id="titulo-reloj" className="sin-margen">{tt.reloj.titulo}</h2>
        <p className="tenue sin-margen">{tt.reloj.parado} {tt.reloj.paradoAyuda}</p>
      </div>
      <form className="tiempo-campos" noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void mandar('iniciarTiempo', { categoria, ...(fichaId ? { fichaId } : {}), ...(nota.trim() ? { nota } : {}) },
            (r) => (r.detenidoId ? tt.dicho.iniciadoYDetenido : tt.dicho.iniciado)).then((ok) => { if (ok) setNota(''); });
        }}>
        <div className="campo"><label htmlFor="reloj-categoria">{tt.reloj.categoria}</label>
          <select id="reloj-categoria" className="entrada" value={categoria} data-prueba="reloj-categoria" onChange={(e) => setCategoria(e.target.value as CategoriaDeTiempo)}>
            {CATEGORIAS_DE_TIEMPO.map((x) => <option key={x} value={x}>{tt.categorias[x]}</option>)}
          </select></div>
        <div className="campo tiempo-campo-ancho"><label htmlFor="reloj-ficha">{tt.reloj.ficha}</label>
          <select id="reloj-ficha" className="entrada" value={fichaId} data-prueba="reloj-ficha" onChange={(e) => setFichaId(e.target.value)}>
            <option value="">{tt.reloj.sinFicha}</option>
            {datos.fichas.map((f) => <option key={f.id} value={f.id}>{nombreDe(f)}</option>)}
          </select></div>
        <div className="campo tiempo-campo-ancho"><label htmlFor="reloj-nota">{tt.reloj.nota}</label>
          <input id="reloj-nota" className="entrada" value={nota} maxLength={300} autoComplete="off" data-prueba="reloj-nota" onChange={(e) => setNota(e.target.value)} /></div>
        <button type="submit" className="boton boton-principal" data-prueba="reloj-iniciar">{tt.reloj.iniciar}</button>
      </form>
    </section>
  );
}

/** El día en una línea: arriba lo planeado en la Agenda, abajo lo real. Lo que se encima se ve en dos renglones. */
function LineaDelDia({ datos }: { datos: DatosDeTiempo }) {
  const puntos = [...datos.bloques.flatMap((b) => [b.inicioMin, b.finMin]), ...datos.tramos.flatMap((x) => [x.desdeMin, Math.max(x.hastaMin, x.desdeMin + 1)])];
  if (puntos.length === 0) return <p className="tenue sin-margen" data-prueba="tiempo-linea-vacia">{tt.linea.vacia}</p>;
  const ini = Math.floor(Math.min(...puntos, 8 * 60) / 60) * 60, fin = Math.ceil(Math.max(...puntos, 18 * 60) / 60) * 60;
  const paso = fin - ini > 14 * 60 ? 120 : 60;
  const lugar = (a: number, b: number): CSSProperties => ({ left: `${((a - ini) / (fin - ini)) * 100}%`, width: `${(Math.max(b - a, 1) / (fin - ini)) * 100}%` });
  // Carriles: un tramo que se encima con otro baja un renglón para que los dos se vean.
  const finDeCarril: number[] = [];
  const reales = datos.tramos.map((x) => {
    const hasta = Math.max(x.hastaMin, x.desdeMin + 1);
    let carril = finDeCarril.findIndex((f) => f <= x.desdeMin);
    if (carril === -1) carril = finDeCarril.length;
    finDeCarril[carril] = hasta;
    return { x, hasta, carril };
  });
  const carriles = Math.max(finDeCarril.length, 1);
  const marcas = Array.from({ length: Math.floor((fin - ini) / paso) + 1 }, (_, i) => ini + i * paso);
  const ahoraMin = datos.esHoy ? Number(datos.horaActual.slice(0, 2)) * 60 + Number(datos.horaActual.slice(3, 5)) : null;

  return (
    <div className="linea-del-dia" data-prueba="tiempo-linea" data-carriles={carriles}>
      <div className="linea-fila">
        <span className="linea-rotulo">{tt.linea.planeado}</span>
        <div className="linea-pista">
          {datos.bloques.map((b, i) => (
            <span key={i} className="linea-bloque" style={lugar(b.inicioMin, b.finMin)} data-prueba="linea-bloque"
              title={tt.linea.bloque(textos.agenda.tipos[b.tipo] ?? '', b.ficha ? nombreDe(b.ficha) : b.titulo ?? '', aHora(b.inicioMin), aHora(b.finMin))}>
              <span>{b.ficha ? numeroDeFicha(b.ficha.numero) : b.titulo ?? textos.agenda.tipos[b.tipo]}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="linea-fila">
        <span className="linea-rotulo">{tt.linea.real}</span>
        <div className="linea-pista" style={{ height: `${carriles * 30 + 4}px` }}>
          {reales.map(({ x, hasta, carril }) => (
            <span key={x.id} className={`linea-tramo tiempo-${x.categoria}${x.fin === null ? ' linea-corriendo' : ''}${x.seEncima ? ' linea-encimado' : ''}`}
              style={{ ...lugar(x.desdeMin, hasta), top: `${carril * 30 + 2}px` }} data-prueba="linea-tramo" data-carril={carril}
              title={tt.linea.tramo(tt.categorias[x.categoria], nombreDe(x.ficha), x.desde, x.hasta ?? tt.linea.corriendo, dur(x.minutos))}>
              <span>{x.ficha ? numeroDeFicha(x.ficha.numero) : tt.categorias[x.categoria]}</span>
            </span>
          ))}
          {ahoraMin !== null && ahoraMin >= ini && ahoraMin <= fin && <span className="linea-ahora" style={{ left: `${((ahoraMin - ini) / (fin - ini)) * 100}%` }} title={`${tt.linea.ahora}: ${datos.horaActual}`} />}
        </div>
      </div>
      <div className="linea-fila linea-horas" aria-hidden="true">
        <span className="linea-rotulo" />
        <div className="linea-pista linea-regla">
          {marcas.map((m) => <span key={m} style={{ left: `${((m - ini) / (fin - ini)) * 100}%` }}>{horaDe(m).slice(0, 2)}</span>)}
        </div>
      </div>
      <ul className="linea-leyenda" aria-hidden="true">
        {CATEGORIAS_DE_TIEMPO.map((c) => <li key={c}><span className={`tiempo-muestra tiempo-${c}`} />{tt.categorias[c]}</li>)}
        <li><span className="tiempo-muestra linea-muestra-plan" />{tt.linea.planeado}</li>
      </ul>
    </div>
  );
}

interface Borrador { desde: string; hasta: string; categoria: CategoriaDeTiempo; fichaId: string; nota: string }

/** Anotar un tramo que ya pasó, o corregir uno. Las dos cosas piden lo mismo. */
function FormaDeTramo({ datos, tramo, mandar, alCerrar }: { datos: DatosDeTiempo; tramo: TramoDeTiempo | null; mandar: Mandar; alCerrar: () => void }) {
  const [b, setB] = useState<Borrador>(() => (tramo
    ? { desde: tramo.desde, hasta: tramo.hasta ?? '', categoria: tramo.categoria, fichaId: tramo.ficha?.id ?? '', nota: tramo.nota ?? '' }
    : { desde: '', hasta: '', categoria: 'trabajo', fichaId: '', nota: '' }));
  const [falta, setFalta] = useState(false);
  const tf = tt.forma;
  // Al corregir, la ficha del tramo puede estar ya cerrada: se conserva en la lista.
  const fichas = tramo?.ficha && !datos.fichas.some((f) => f.id === tramo.ficha!.id) ? [tramo.ficha, ...datos.fichas] : datos.fichas;
  const cambiar = (x: Partial<Borrador>) => { setB((y) => ({ ...y, ...x })); setFalta(false); };

  async function guardar(): Promise<void> {
    if (b.desde === '' || b.hasta === '') { setFalta(true); return; }
    const comun = { dia: datos.dia, desde: b.desde, hasta: b.hasta, categoria: b.categoria, ...(b.fichaId ? { fichaId: b.fichaId } : {}), ...(b.nota.trim() ? { nota: b.nota } : {}) };
    const encima = (r: ResultadoTiempo): string => (r.traslapeMin > 0 ? tt.dicho.seEncima(dur(r.traslapeMin)) : '');
    const ok = tramo
      ? await mandar('corregirTiempo', { registroId: tramo.id, version: tramo.version, ...comun }, (r) => tt.dicho.corregido(dur(r.minutos)) + encima(r))
      : await mandar('anotarTiempo', comun, (r) => tt.dicho.anotado(dur(r.minutos)) + encima(r));
    if (ok) alCerrar();
  }

  return (
    <form className="tarjeta tiempo-forma" noValidate data-prueba="tiempo-forma" data-modo={tramo ? 'corregir' : 'anotar'} onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h2 className="sin-margen">{tramo ? tf.corregir : tf.anotar}</h2>
      <p className="ayuda">{tf.ayuda(diaCompleto(datos.dia))}</p>
      <div className="tiempo-campos">
        <div className="campo"><label htmlFor="forma-desde">{tf.desde}</label>
          <input id="forma-desde" type="time" className="entrada" value={b.desde} autoFocus data-prueba="forma-desde" onChange={(e) => cambiar({ desde: e.target.value })} /></div>
        <div className="campo"><label htmlFor="forma-hasta">{tf.hasta}</label>
          <input id="forma-hasta" type="time" className="entrada" value={b.hasta} data-prueba="forma-hasta" onChange={(e) => cambiar({ hasta: e.target.value })} /></div>
        <div className="campo"><label htmlFor="forma-categoria">{tt.reloj.categoria}</label>
          <select id="forma-categoria" className="entrada" value={b.categoria} data-prueba="forma-categoria" onChange={(e) => cambiar({ categoria: e.target.value as CategoriaDeTiempo })}>
            {CATEGORIAS_DE_TIEMPO.map((x) => <option key={x} value={x}>{tt.categorias[x]}</option>)}
          </select></div>
        <div className="campo tiempo-campo-ancho"><label htmlFor="forma-ficha">{tt.reloj.ficha}</label>
          <select id="forma-ficha" className="entrada" value={b.fichaId} data-prueba="forma-ficha" onChange={(e) => cambiar({ fichaId: e.target.value })}>
            <option value="">{tt.reloj.sinFicha}</option>
            {fichas.map((f) => <option key={f.id} value={f.id}>{nombreDe(f)}</option>)}
          </select></div>
        <div className="campo tiempo-campo-ancho"><label htmlFor="forma-nota">{tt.reloj.nota}</label>
          <input id="forma-nota" className="entrada" value={b.nota} maxLength={300} autoComplete="off" data-prueba="forma-nota" onChange={(e) => cambiar({ nota: e.target.value })} /></div>
      </div>
      {falta && <p className="texto-rojo sin-margen" role="alert" data-prueba="forma-falta">{tf.faltanHoras}</p>}
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba="forma-guardar">{tramo ? tf.guardarCorregir : tf.guardarAnotar}</button>
        <button type="button" className="boton" data-prueba="forma-cancelar" onClick={alCerrar}>{tf.cancelar}</button>
      </div>
    </form>
  );
}

/** Anular pide el motivo: el tramo deja de contar pero se queda guardado. */
function FormaDeAnular({ tramo, mandar, alCerrar }: { tramo: TramoDeTiempo; mandar: Mandar; alCerrar: () => void }) {
  const [motivo, setMotivo] = useState('');
  const ta = tt.anular;
  return (
    <form className="tarjeta tiempo-forma" noValidate data-prueba="anular-forma"
      onSubmit={(e) => { e.preventDefault(); void mandar('anularTiempo', { registroId: tramo.id, version: tramo.version, motivo }, () => tt.dicho.anulado).then((ok) => { if (ok) alCerrar(); }); }}>
      <h2 className="sin-margen">{ta.titulo(tramo.desde, tramo.hasta ?? tt.linea.corriendo)}</h2>
      <p className="ayuda">{ta.ayuda}</p>
      <div className="campo"><label htmlFor="anular-motivo">{ta.motivo}</label>
        <input id="anular-motivo" className="entrada" value={motivo} maxLength={300} autoFocus autoComplete="off" data-prueba="anular-motivo" onChange={(e) => setMotivo(e.target.value)} /></div>
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba="anular-confirmar" disabled={motivo.trim() === ''}>{ta.confirmar}</button>
        <button type="button" className="boton" data-prueba="anular-cancelar" onClick={alCerrar}>{ta.cancelar}</button>
      </div>
    </form>
  );
}

const textoDeDiferencia = (min: number): string => (min === 0 ? tt.cifras.igual : min > 0 ? tt.cifras.mas(dur(min)) : tt.cifras.menos(dur(-min)));

/**
 * La pestaña «Tiempo» (H05.3): el reloj, los tramos del día y lo planeado contra lo real (M10).
 * Los tramos que se enciman se marcan y ese rato se cuenta una sola vez. Nada se borra: se anula con su motivo.
 */
export function Tiempo({ lugar, alCambiar, alAbrirFicha }: {
  lugar: LugarDeRendimiento; alCambiar: (lugar: LugarDeRendimiento) => void; alAbrirFicha: (fichaId: string) => void;
}) {
  const { datos, codigo, recargar } = useConsulta<DatosDeTiempo>('tiempo', lugar.dia ? { dia: lugar.dia } : undefined);
  const [forma, setForma] = useState<{ modo: 'anotar' } | { modo: 'corregir' | 'anular'; id: string } | null>(null);
  const [dicho, setDicho] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);
  // El reloj avanza: se vuelve a preguntar al programa cada medio minuto (la pantalla no lleva su propio reloj).
  useEffect(() => { const r = setInterval(recargar, 30_000); return () => clearInterval(r); }, [recargar]);
  useEffect(() => { setForma(null); setDicho(''); setFallas([]); }, [lugar.dia]);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const mandar: Mandar = async (nombre, entrada, alLograr) => {
    if (ocupado.current) return false;
    ocupado.current = true;
    setDicho('');
    try {
      const r = await ordenar<ResultadoTiempo>(nombre, operacionId, entrada);
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return false; }
      setFallas([]); setDicho(alLograr(r.datos));
      return true;
    } finally { ocupado.current = false; }
  };
  const elegido = forma && forma.modo !== 'anotar' ? datos.tramos.find((x) => x.id === forma.id) ?? null : null;
  const maximo = Math.max(1, ...datos.semana.flatMap((d) => [d.planeadoMin ?? 0, d.realMin ?? 0]));
  const mayorCategoria = Math.max(1, ...CATEGORIAS_DE_TIEMPO.map((c) => datos.porCategoria[c]));
  const ir = (dia: string | null) => alCambiar(dia === null || dia === datos.hoy ? {} : { dia });

  return (
    <section className="rendimiento" data-prueba="tiempo" data-dia={datos.dia}>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="rendimiento-titulo">{t.titulo} · {t.pestanas.tiempo}</h1>
          <p className="tenue sin-margen">{tt.subtitulo}</p>
        </div>
      </div>

      <Reloj datos={datos} mandar={mandar} />

      <div className="indicadores-barra">
        <button type="button" className="boton boton-chico" aria-label={tt.diaAnterior} data-prueba="tiempo-anterior" onClick={() => ir(datos.anterior)}>‹</button>
        <strong data-prueba="tiempo-dia">{datos.esHoy ? `${tt.hoy} · ` : ''}{diaCompleto(datos.dia)}</strong>
        <button type="button" className="boton boton-chico" aria-label={tt.diaSiguiente} data-prueba="tiempo-siguiente" disabled={datos.siguiente === null} onClick={() => ir(datos.siguiente)}>›</button>
        {!datos.esHoy && <button type="button" className="boton boton-chico" data-prueba="tiempo-hoy" onClick={() => ir(null)}>{tt.irAHoy}</button>}
        <span className="tenue" data-prueba="tiempo-corte">{tt.corte(datos.horaActual)}</span>
      </div>

      {dicho && <p className="franja franja-verde sin-margen" role="status" data-prueba="tiempo-dicho"><span>{dicho}</span></p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="tiempo-fallas"><span>{fallas.join(' ')}</span></div>}

      <div className="tiempo-cifras">
        <article className={`indicador${datos.realMin === null ? ' indicador-sin-datos' : ''}`} data-prueba="tiempo-real" data-min={datos.realMin ?? 'sin-registro'}>
          <h2 className="sin-margen">{tt.cifras.real}</h2>
          <div className="indicador-cifra">{datos.realMin === null ? tt.cifras.sinRegistro : dur(datos.realMin)}</div>
          <p className="tenue sin-margen">{datos.realMin === null ? tt.cifras.sinRegistroAyuda : tt.cifras.tramos(datos.tramos.length)}</p>
        </article>
        <article className={`indicador${datos.planeadoMin === null ? ' indicador-sin-datos' : ''}`} data-prueba="tiempo-planeado" data-min={datos.planeadoMin ?? 'sin-plan'}>
          <h2 className="sin-margen">{tt.cifras.planeado}</h2>
          <div className="indicador-cifra">{datos.planeadoMin === null ? tt.cifras.sinPlan : dur(datos.planeadoMin)}</div>
          <p className="tenue sin-margen">{datos.planeadoMin === null ? tt.cifras.sinPlanAyuda : tt.cifras.bloques(datos.bloques.length)}</p>
        </article>
        <article className={`indicador${datos.diferenciaMin === null ? ' indicador-sin-datos' : ''}`} data-prueba="tiempo-diferencia" data-min={datos.diferenciaMin ?? 'sin-comparacion'}>
          <h2 className="sin-margen">{tt.cifras.diferencia}</h2>
          <div className="indicador-cifra">{datos.diferenciaMin === null ? tt.cifras.sinDiferencia : textoDeDiferencia(datos.diferenciaMin)}</div>
          <p className="tenue sin-margen">{datos.diferenciaMin === null ? tt.cifras.sinDiferenciaAyuda : datos.diferenciaMin === 0 ? tt.cifras.igualAyuda : datos.diferenciaMin > 0 ? tt.cifras.masAyuda : tt.cifras.menosAyuda}</p>
        </article>
      </div>

      {datos.encimaConElAnterior && <p className="ayuda sin-margen" data-prueba="tiempo-encima-anterior">{tt.encimaConElAnterior}</p>}
      {datos.encimaConElSiguiente && <p className="ayuda sin-margen" data-prueba="tiempo-encima-siguiente">{tt.encimaConElSiguiente}</p>}
      {datos.traslapeMin > 0 && (
        <p className="franja franja-ambar sin-margen" role="status" data-prueba="tiempo-traslape" data-min={datos.traslapeMin}>
          <span>{tt.traslape(dur(datos.traslapeMin), dur(datos.brutoMin), dur(datos.realMin ?? 0))}</span>
        </p>
      )}

      <section className="tarjeta" aria-labelledby="titulo-linea">
        <h2 id="titulo-linea" className="sin-margen">{tt.linea.titulo}</h2>
        <LineaDelDia datos={datos} />
        {datos.realMin !== null && (
          <>
            <h3 className="tiempo-subtitulo">{tt.porCategoria}</h3>
            <ul className="tiempo-categorias" data-prueba="tiempo-categorias">
              {CATEGORIAS_DE_TIEMPO.filter((c) => datos.porCategoria[c] > 0).map((c) => (
                <li key={c} data-prueba={`tiempo-categoria-${c}`} data-min={datos.porCategoria[c]}>
                  <span className="tiempo-categoria-nombre"><span className={`tiempo-muestra tiempo-${c}`} />{tt.categorias[c]}</span>
                  <span className="tiempo-categoria-barra"><span className={`tiempo-${c}`} style={{ width: `${(datos.porCategoria[c] / mayorCategoria) * 100}%` }} /></span>
                  <strong>{dur(datos.porCategoria[c])}</strong>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="tarjeta" aria-labelledby="titulo-tramos">
        <div className="cabeza-ficha">
          <h2 id="titulo-tramos" className="sin-margen">{tt.tramos.titulo}</h2>
          {forma === null && <button type="button" className="boton" data-prueba="tiempo-anotar" onClick={() => { setForma({ modo: 'anotar' }); setDicho(''); setFallas([]); }}>{tt.forma.anotar}</button>}
        </div>
        {datos.tramos.length === 0 ? (
          <p className="tenue sin-margen" data-prueba="tiempo-sin-tramos">{tt.tramos.vacio} {tt.tramos.vacioAyuda}</p>
        ) : (
          <div className="tabla-envoltura">
            <table className="avance-tabla tiempo-tabla" data-prueba="tiempo-tramos">
              <thead><tr>
                <th scope="col">{tt.tramos.de}</th><th scope="col">{tt.tramos.a}</th><th scope="col">{tt.tramos.cuanto}</th><th scope="col">{tt.tramos.que}</th>
                <th scope="col">{tt.tramos.pendiente}</th><th scope="col">{tt.tramos.nota}</th><th scope="col"><span className="oculto-visual">{tt.tramos.acciones}</span></th>
              </tr></thead>
              <tbody>
                {datos.tramos.map((x) => (
                  <tr key={x.id} data-prueba="tramo" data-id={x.id} data-min={x.minutos} data-encima={x.seEncima ? 'si' : 'no'} data-corriendo={x.fin === null ? 'si' : 'no'}>
                    <td className="tiempo-hora">{x.desde}</td>
                    <td className="tiempo-hora">{x.hasta ?? <span className="marca marca-azul">{tt.tramos.corriendo}</span>}{x.cruzaDia && x.hasta !== null && <span className="tenue"> {tt.tramos.otroDia}</span>}</td>
                    <td className="tiempo-hora"><strong>{dur(x.minutos)}</strong></td>
                    <td>
                      <span className="tiempo-categoria-nombre"><span className={`tiempo-muestra tiempo-${x.categoria}`} />{tt.categorias[x.categoria]}</span>
                      {x.seEncima && <span className="marca marca-ambar" data-prueba="tramo-encimado">{tt.tramos.seEncima}</span>}
                      {x.origen === 'a_mano' && <span className="marca marca-gris">{tt.origen.a_mano}</span>}
                    </td>
                    <td>{x.ficha
                      ? <button type="button" className="boton-enlace" data-prueba="tramo-ficha" aria-label={tt.tramos.abrir(nombreDe(x.ficha))} onClick={() => alAbrirFicha(x.ficha!.id)}>{nombreDe(x.ficha)}</button>
                      : <span className="tenue">{tt.tramos.sinPendiente}</span>}</td>
                    <td>{x.nota ?? ''}</td>
                    <td className="tiempo-acciones">
                      {x.fin !== null && <button type="button" className="boton boton-chico" data-prueba="tramo-corregir" aria-label={tt.tramos.corregirEste(x.desde, x.hasta ?? '')}
                        onClick={() => { setForma({ modo: 'corregir', id: x.id }); setDicho(''); setFallas([]); }}>{tt.tramos.corregir}</button>}
                      <button type="button" className="boton boton-chico" data-prueba="tramo-anular" aria-label={tt.tramos.anularEste(x.desde, x.hasta ?? tt.linea.corriendo)}
                        onClick={() => { setForma({ modo: 'anular', id: x.id }); setDicho(''); setFallas([]); }}>{tt.tramos.anular}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {datos.anulados.length > 0 && (
          <details className="indicador-formula" data-prueba="tiempo-anulados">
            <summary>{tt.anulados.titulo(datos.anulados.length)}</summary>
            <ul className="tiempo-anulados">
              {datos.anulados.map((x) => (
                <li key={x.id} data-prueba="tramo-anulado">
                  <s>{x.desde} – {x.hasta} · {dur(x.minutos)} · {tt.categorias[x.categoria]}{x.ficha ? ` · ${nombreDe(x.ficha)}` : ''}</s>
                  <span className="tenue"> {tt.anulados.motivo(x.anulado?.motivo ?? '')}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {forma?.modo === 'anotar' && <FormaDeTramo datos={datos} tramo={null} mandar={mandar} alCerrar={() => setForma(null)} />}
      {forma?.modo === 'corregir' && elegido && <FormaDeTramo key={elegido.id} datos={datos} tramo={elegido} mandar={mandar} alCerrar={() => setForma(null)} />}
      {forma?.modo === 'anular' && elegido && <FormaDeAnular key={elegido.id} tramo={elegido} mandar={mandar} alCerrar={() => setForma(null)} />}

      <section className="tarjeta" aria-labelledby="titulo-comparacion">
        <h2 id="titulo-comparacion" className="sin-margen">{tt.comparacion.titulo}</h2>
        <p className="ayuda">{tt.comparacion.ayuda}</p>
        {datos.comparacion.length === 0 ? <p className="tenue sin-margen" data-prueba="comparacion-vacia">{tt.comparacion.vacia}</p> : (
          <div className="tabla-envoltura">
            <table className="avance-tabla tiempo-tabla" data-prueba="tiempo-comparacion">
              <thead><tr><th scope="col">{tt.comparacion.renglon}</th><th scope="col">{tt.comparacion.planeado}</th><th scope="col">{tt.comparacion.real}</th><th scope="col">{tt.comparacion.diferencia}</th></tr></thead>
              <tbody>
                {datos.comparacion.map((r) => (
                  <tr key={r.clave} data-prueba="comparacion-renglon" data-planeado={r.planeadoMin ?? 'sin-plan'} data-real={r.realMin ?? 'sin-registro'} data-diferencia={r.diferenciaMin ?? 'sin-comparacion'}>
                    <th scope="row">{r.ficha
                      ? <button type="button" className="boton-enlace" data-prueba="comparacion-ficha" onClick={() => alAbrirFicha(r.ficha!.id)}>{nombreDe(r.ficha)}</button>
                      : tt.comparacion.sinPendiente(tt.categorias[r.categoria ?? 'otro'])}</th>
                    <td className="tiempo-hora">{r.planeadoMin === null ? <span className="tenue">{tt.cifras.sinPlan}</span> : dur(r.planeadoMin)}</td>
                    <td className="tiempo-hora">{r.realMin === null ? <span className="tenue">{tt.cifras.sinRegistro}</span> : dur(r.realMin)}</td>
                    <td className="tiempo-hora">{r.diferenciaMin === null ? <span className="tenue">—</span> : textoDeDiferencia(r.diferenciaMin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="tarjeta" aria-labelledby="titulo-semana">
        <h2 id="titulo-semana" className="sin-margen">{tt.semana.titulo}</h2>
        <div className="tiempo-semana" data-prueba="tiempo-semana">
          {datos.semana.map((d) => {
            const planeado = d.planeadoMin === null ? tt.cifras.sinPlan : dur(d.planeadoMin), real = d.realMin === null ? tt.cifras.sinRegistro : dur(d.realMin);
            return (
              <button key={d.dia} type="button" className={`tiempo-dia${d.dia === datos.dia ? ' tiempo-dia-elegido' : ''}`} disabled={d.dia > datos.hoy} aria-pressed={d.dia === datos.dia}
                aria-label={tt.semana.irAlDia(diaCompleto(d.dia), planeado, real)} data-prueba="semana-dia" data-dia={d.dia} data-planeado={d.planeadoMin ?? 'sin-plan'} data-real={d.realMin ?? 'sin-registro'}
                onClick={() => ir(d.dia)}>
                <span className="tiempo-dia-barras" aria-hidden="true">
                  {d.planeadoMin !== null && <span className="tiempo-dia-plan" style={{ height: `${(d.planeadoMin / maximo) * 100}%` }} />}
                  {d.realMin !== null && <span className="tiempo-dia-real" style={{ height: `${(d.realMin / maximo) * 100}%` }} />}
                </span>
                <strong>{diaCorto(d.dia)}</strong>
                <span className="tiempo-dia-dato"><span className="tiempo-muestra linea-muestra-plan" />{planeado}</span>
                <span className="tiempo-dia-dato"><span className="tiempo-muestra tiempo-trabajo" />{real}</span>
              </button>
            );
          })}
        </div>
        <p className="tenue sin-margen tiempo-semana-leyenda"><span className="tiempo-muestra linea-muestra-plan" />{tt.semana.planeado} · <span className="tiempo-muestra tiempo-trabajo" />{tt.semana.real}</p>
      </section>

      <details className="indicador-formula" data-prueba="tiempo-como">
        <summary>{tt.comoSeCuenta}</summary>
        <p className="sin-margen">{tt.formula}</p>
      </details>
    </section>
  );
}
