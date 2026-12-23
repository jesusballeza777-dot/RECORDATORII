import { useState } from 'react';
import type { Agenda, BloqueDeAgenda, PlaneadaSinHorario, ResultadoBloque, ResultadoFicha, TipoDeBloque } from '../../compartido/tipos';
import { huecoLibre, TIPOS_DE_BLOQUE, ventanaDe } from '../../dominio/agenda';
import { aHora, aMinutosDelDia } from '../../dominio/calculos';
import { horaLocal, sumarDias, textoDeDiaHablado } from '../../dominio/fechas';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { Icono } from '../componentes/Iconos';
import { dia, diaCompleto, diaCorto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.agenda;
/** Pixeles por minuto en la linea del dia: una hora mide 60 px. */
const ESCALA = 1;
const ALTO_MINIMO = 30;

interface Aviso { texto: string; rebasa: boolean }
/** Con que se abre el formulario: un bloque existente (mover) o los datos de uno nuevo. */
type Borrador = { bloque: BloqueDeAgenda } | { tipo: TipoDeBloque; fichaId: string | null; inicio: number; fin: number };

/** Lo que se le dice a Francisco despues de guardar: que paso con el bloque y, si cambio, con el dia planeado de la ficha. */
function avisoDe(r: ResultadoBloque, base: string, m: Agenda): Aviso {
  const ficha = r.fichaId ? m.abiertas.find((f) => f.id === r.fichaId) : undefined;
  const plan = r.planFecha && ficha ? ` ${t.avisos.plan(numeroDeFicha(ficha.numero), textoDeDiaHablado(r.planFecha))}` : '';
  return { texto: `${base}${plan}`, rebasa: r.rebasaLimite };
}

/**
 * La agenda de un dia (11.8): los bloques en su hora, lo planeado que aun no tiene horario y la capacidad (15.2).
 * AXIOM dice cuanto cabe y cuanto sobra; nunca mueve nada solo (T17). Mover un bloque no toca promesas ni limites (R07).
 */
export function AgendaDelDia({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const [fecha, setFecha] = useState<string | null>(null);                // null = hoy, aunque cambie el dia
  const { datos, codigo } = useConsulta<Agenda>('agenda', fecha ? { fecha } : undefined);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const m = datos;
  const ir = (d: string): void => { setFecha(d === m.hoy ? null : d); setBorrador(null); setAviso(null); };
  const ventana = ventanaDe(m.jornada);
  const ahoraMin = m.fecha === m.hoy ? aMinutosDelDia(horaLocal(m.ahora, m.zona)) : null;
  /** Un bloque nuevo propone el primer hueco libre (de ahora en adelante, si es hoy). */
  const proponer = (tipo: TipoDeBloque, fichaId: string | null, minutos: number, desde?: number): Borrador => {
    const hueco = desde !== undefined ? { inicio: desde, fin: Math.min(1440, desde + minutos) }
      : huecoLibre(ventana, m.bloques.map((b) => ({ inicio: b.inicioMin, fin: b.finMin })), minutos, ahoraMin ?? ventana.inicio)
        ?? { inicio: ventana.inicio, fin: Math.min(1440, ventana.inicio + minutos) };
    return { tipo, fichaId, inicio: hueco.inicio, fin: hueco.fin };
  };
  const abrir = (b: Borrador): void => { setBorrador(b); setAviso(null); };

  return (
    <section aria-labelledby="titulo-del-dia" data-prueba="agenda-dia" data-fecha={m.fecha}>
      <div className="barra-catalogo agenda-barra">
        <h2 id="titulo-del-dia" className="titulo-seccion sin-margen" data-prueba="agenda-fecha" title={diaCompleto(m.fecha)}>{t.titulo(textoDeDiaHablado(m.fecha))}</h2>
        <div className="botones al-final">
          <button type="button" className="boton boton-chico" data-prueba="agenda-anterior" aria-label={t.anterior} title={t.anterior} onClick={() => ir(sumarDias(m.fecha, -1))}>‹</button>
          <button type="button" className="boton boton-chico" data-prueba="agenda-hoy" disabled={m.fecha === m.hoy} onClick={() => ir(m.hoy)}>{t.hoy}</button>
          <button type="button" className="boton boton-chico" data-prueba="agenda-siguiente" aria-label={t.siguiente} title={t.siguiente} onClick={() => ir(sumarDias(m.fecha, 1))}>›</button>
          <input type="date" className="entrada entrada-fecha" aria-label={t.irA} value={m.fecha} max="2100-12-31" data-prueba="agenda-ir"
            onChange={(e) => { if (e.target.value) ir(e.target.value); }} />
          <button type="button" className="boton boton-principal" data-prueba="bloque-nuevo" onClick={() => abrir(proponer('reunion', null, 60))}>{t.nuevo}</button>
        </div>
      </div>

      <ol className="agenda-semana" aria-label={t.semana} data-prueba="agenda-semana">
        {m.semana.map((d) => {
          const lleno = d.disponibles > 0 ? Math.min(100, Math.round((d.planeados / d.disponibles) * 100)) : d.planeados > 0 ? 100 : 0;
          return (
            <li key={d.fecha}>
              <button type="button" className={`dia-de-semana${d.fecha === m.fecha ? ' dia-activo' : ''}${d.laboral ? '' : ' dia-libre'}${d.fecha === m.hoy ? ' dia-hoy' : ''}`}
                aria-pressed={d.fecha === m.fecha} aria-current={d.fecha === m.hoy ? 'date' : undefined} data-prueba={`agenda-dia-${d.fecha}`}
                title={`${diaCompleto(d.fecha)} · ${t.cargaDelDia(d.planeados, d.disponibles)}`} onClick={() => ir(d.fecha)}>
                <span className="dia-nombre">{diaCorto(d.fecha).slice(0, -4)}</span>
                <span className={`dia-carga${d.exceso > 0 ? ' carga-roja' : lleno >= 85 ? ' carga-ambar' : ''}`} aria-hidden="true"><span style={{ width: `${lleno}%` }} /></span>
                <span className="dia-cuenta">{d.exceso > 0 ? `+${d.exceso}` : d.planeados > 0 ? d.planeados : d.bloques > 0 ? '·' : ''}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {!m.laboral && <p className="franja franja-ambar" role="status" data-prueba="agenda-sin-jornada"><span>{t.diaSinTrabajo(m.inhabil)}</span></p>}
      {aviso && (
        <p className={`marca ${aviso.rebasa ? 'marca-ambar' : 'marca-verde'}`} role="status" data-prueba="agenda-aviso">
          {aviso.texto}{aviso.rebasa && <span data-prueba="agenda-rebasa"> {t.avisos.rebasa}</span>}
        </p>
      )}
      {borrador && (
        <FormaDeBloque key={'bloque' in borrador ? borrador.bloque.id : `nuevo-${borrador.tipo}-${borrador.fichaId ?? ''}-${borrador.inicio}`} m={m} borrador={borrador}
          alCerrar={() => setBorrador(null)}
          alGuardar={(r, movido) => { setBorrador(null); setAviso(avisoDe(r, movido ? t.avisos.movido : t.avisos.creado, m)); }} />
      )}

      <div className="agenda-cuerpo">
        <div>
          <LineaDelDia m={m} ahoraMin={ahoraMin} alAbrir={alAbrir} alMover={(b) => abrir({ bloque: b })}
            alTocar={(min) => abrir(proponer('reunion', null, 60, min))}
            alQuitar={(r) => { setBorrador(null); setAviso(avisoDe(r, t.avisos.quitado, m)); }} />
          {m.sinHorario.length > 0 && (
            <div className="arriba" data-prueba="sin-horario">
              <h3 className="titulo-seccion sin-margen">{t.sinHorario.titulo}</h3>
              <p className="ayuda">{t.sinHorario.ayuda}</p>
              <ul className="lista-sin-horario">
                {m.sinHorario.map((p) => (
                  <li key={p.fichaId}>
                    <FilaSinHorario p={p} m={m} alAbrir={alAbrir} alDarHorario={() => abrir(proponer('trabajo', p.fichaId, p.faltaMin ?? 60))}
                      alPasar={(d) => setAviso({ texto: t.avisos.otroDia(numeroDeFicha(p.numero), textoDeDiaHablado(d)), rebasa: p.limiteDia !== null && d > p.limiteDia })} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <Capacidad m={m} />
      </div>
    </section>
  );
}

function Capacidad({ m }: { m: Agenda }) {
  const c = m.capacidad, tc = t.capacidad;
  const lleno = c.disponibles > 0 ? Math.min(100, Math.round((c.planeados / c.disponibles) * 100)) : c.planeados > 0 ? 100 : 0;
  const color = c.exceso > 0 ? 'carga-roja' : lleno >= 85 ? 'carga-ambar' : '';
  return (
    <aside className="tarjeta capacidad" aria-labelledby="titulo-capacidad" data-prueba="capacidad">
      <h3 id="titulo-capacidad" className="titulo-seccion sin-margen">{tc.titulo}</h3>
      <div className={`medidor ${color}`} role="img" aria-label={t.cargaDelDia(c.planeados, c.disponibles)} data-prueba="cap-medidor"><span style={{ width: `${lleno}%` }} /></div>
      <p className="medidor-texto"><strong>{c.planeados}</strong> / {c.disponibles} min</p>
      <ul className="capacidad-lineas">
        <li data-prueba="cap-util">{tc.util(c.utiles)}</li>
        <li data-prueba="cap-ocupado">{tc.ocupado(c.ocupado, c.reserva)}</li>
        <li data-prueba="cap-disponible"><strong>{tc.disponible(c.disponibles)}</strong></li>
        <li data-prueba="cap-planeado">{tc.planeado(c.planeados, c.conHorario, c.sinLugar)}</li>
        {c.exceso > 0
          ? <li className="texto-rojo" data-prueba="cap-exceso"><strong>{tc.exceso(c.exceso)}</strong></li>
          : c.planeados > 0 && <li className="texto-verde" data-prueba="cap-libres">{c.disponibles === c.planeados ? tc.justo : tc.libres(c.disponibles - c.planeados)}</li>}
        {m.sugerencia && <li data-prueba="cap-sugerencia">{tc.sugerencia(numeroDeFicha(m.sugerencia.numero), m.sugerencia.limiteDia ? dia(m.sugerencia.limiteDia, m) : null)}</li>}
        {c.sinDuracion > 0 && <li data-prueba="cap-sin-duracion">{tc.sinDuracion(c.sinDuracion)}</li>}
        {m.atrasadas.cuantas > 0 && <li className="texto-ambar" data-prueba="cap-atrasadas">{tc.atrasadas(m.atrasadas.cuantas, m.atrasadas.minutos)}</li>}
      </ul>
    </aside>
  );
}

function LineaDelDia({ m, ahoraMin, alAbrir, alMover, alTocar, alQuitar }: {
  m: Agenda; ahoraMin: number | null; alAbrir: (fichaId: string) => void; alMover: (b: BloqueDeAgenda) => void;
  alTocar: (minuto: number) => void; alQuitar: (r: ResultadoBloque) => void;
}) {
  const ventana = ventanaDe(m.jornada);
  const desde = Math.floor(Math.min(ventana.inicio, ...m.bloques.map((b) => b.inicioMin)) / 60) * 60;
  const hasta = Math.ceil(Math.max(ventana.fin, ...m.bloques.map((b) => b.finMin)) / 60) * 60;
  const horas = Array.from({ length: (hasta - desde) / 60 + 1 }, (_, i) => desde + i * 60);
  const y = (min: number): number => (min - desde) * ESCALA;
  return (
    <div className="agenda-linea-marco">
      {m.bloques.length === 0 && <p className="vacio" data-prueba="agenda-vacia">{t.vacia}</p>}
      <div className="agenda-linea" style={{ height: y(hasta) + 1 }} data-prueba="agenda-linea" title={t.ayudaLinea}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;                           // solo el fondo: un clic en un bloque es del bloque
          const caja = e.currentTarget.getBoundingClientRect();
          alTocar(Math.max(0, Math.min(1380, desde + Math.floor((e.clientY - caja.top) / ESCALA / 30) * 30)));
        }}>
        {m.laboral && ventana.inicio > desde && <div className="fuera-de-jornada" style={{ top: 0, height: y(ventana.inicio) }} aria-hidden="true" />}
        {m.laboral && ventana.fin < hasta && <div className="fuera-de-jornada" style={{ top: y(ventana.fin), height: y(hasta) - y(ventana.fin) }} aria-hidden="true" />}
        {!m.laboral && <div className="fuera-de-jornada" style={{ top: 0, height: y(hasta) }} aria-hidden="true" />}
        {horas.map((h) => <div key={h} className="agenda-hora" style={{ top: y(h) }} aria-hidden="true"><span>{aHora(h)}</span></div>)}
        {ahoraMin !== null && ahoraMin >= desde && ahoraMin <= hasta && (
          <div className="agenda-ahora" style={{ top: y(ahoraMin) }} data-prueba="agenda-ahora"><span>{t.ahora} {aHora(ahoraMin)}</span></div>
        )}
        <ol className="agenda-bloques" data-prueba="agenda-bloques">
          {m.bloques.map((b) => (
            <li key={b.id} className={`bloque bloque-${b.tipo}${b.cuenta ? '' : ' bloque-libre'}${b.finMin - b.inicioMin <= 30 ? ' bloque-corto' : ''}`}
              data-prueba="bloque" data-titulo={b.titulo} data-tipo={b.tipo} data-hora={`${b.inicio}-${b.fin}`}
              style={{ top: y(b.inicioMin), height: Math.max(ALTO_MINIMO, (b.finMin - b.inicioMin) * ESCALA), left: `${(b.carril / b.carriles) * 100}%`, width: `${100 / b.carriles}%` }}>
              <Bloque b={b} alAbrir={alAbrir} alMover={() => alMover(b)} alQuitar={alQuitar} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Bloque({ b, alAbrir, alMover, alQuitar }: { b: BloqueDeAgenda; alAbrir: (fichaId: string) => void; alMover: () => void; alQuitar: (r: ResultadoBloque) => void }) {
  const [confirmar, setConfirmar] = useState(false);
  const [falla, setFalla] = useState<string | null>(null);
  const [operacionId, renovar] = useOperacionId();
  async function quitar(): Promise<void> {
    const r = await ordenar<ResultadoBloque>('quitarBloque', operacionId, { bloqueId: b.id });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFalla(textoDeError(r.codigo)); setConfirmar(false); return; }
    alQuitar(r.datos);
  }
  return (
    <>
      <div className="bloque-texto">
        <span className="bloque-hora" data-prueba="bloque-hora">{b.inicio} – {b.fin}</span>
        <strong className="bloque-titulo" data-prueba="bloque-titulo">{b.titulo}</strong>
        {b.ficha && <button type="button" className="enlace" title={t.bloque.abrir(numeroDeFicha(b.ficha.numero))} data-prueba={`bloque-ficha-${b.ficha.numero}`} onClick={() => alAbrir(b.ficha!.id)}>{numeroDeFicha(b.ficha.numero)}</button>}
        <span className="marca marca-gris bloque-tipo">{t.tipos[b.tipo]}</span>
        {b.encimado && <span className="marca marca-ambar" data-prueba="bloque-encimado">{t.bloque.encimado}</span>}
        {!b.cuenta && <span className="marca" data-prueba="bloque-libre">{t.bloque.yaCerrada}</span>}
        {falla && <span className="texto-rojo" role="alert">{falla}</span>}
      </div>
      <div className="bloque-acciones">
        {confirmar ? (
          <>
            <button type="button" className="boton boton-chico boton-peligro" data-prueba="bloque-quitar-si" onClick={() => void quitar()}>{t.bloque.quitarSi}</button>
            <button type="button" className="boton boton-chico" onClick={() => setConfirmar(false)}>{t.bloque.noQuitar}</button>
          </>
        ) : (
          <>
            {!(b.ficha?.cerrada) && <button type="button" className="boton boton-chico" data-prueba="bloque-mover" onClick={alMover}>{t.bloque.mover}</button>}
            <button type="button" className="boton boton-chico" data-prueba="bloque-quitar" onClick={() => setConfirmar(true)}>{t.bloque.quitar}</button>
          </>
        )}
      </div>
    </>
  );
}

function FilaSinHorario({ p, m, alAbrir, alDarHorario, alPasar }: {
  p: PlaneadaSinHorario; m: Agenda; alAbrir: (fichaId: string) => void; alDarHorario: () => void; alPasar: (dia: string) => void;
}) {
  const ts = t.sinHorario;
  const [otro, setOtro] = useState(false);
  const [nuevoDia, setNuevoDia] = useState(sumarDias(m.fecha, 1));
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  async function pasar(): Promise<void> {
    if (nuevoDia === '') { setFallas([t.forma.faltaDia]); return; }
    // «Mover solo lo elegido» (R07): solo cambia el dia planeado.
    const r = await ordenar<ResultadoFicha>('editarFicha', operacionId, { fichaId: p.fichaId, version: p.version, campos: { planFecha: nuevoDia } });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alPasar(nuevoDia);
  }
  return (
    <div className="tarjeta fila-sin-horario" data-prueba={`sin-horario-${p.numero}`}>
      <div className="fila-sin-horario-texto">
        <button type="button" className="enlace" onClick={() => alAbrir(p.fichaId)}>{numeroDeFicha(p.numero)}</button>
        <strong>{p.titulo}</strong>
        <span className={`marca ${p.faltaMin === null ? '' : 'marca-ambar'}`} data-prueba="sin-horario-falta">{p.faltaMin === null ? ts.sinDuracion : ts.falta(p.faltaMin)}</span>
      </div>
      <div className="botones">
        <button type="button" className="boton boton-chico boton-principal" data-prueba="dar-horario" onClick={alDarHorario}>{ts.darHorario}</button>
        <button type="button" className="boton boton-chico" data-prueba="otro-dia" aria-expanded={otro} onClick={() => { setOtro(!otro); setFallas([]); }}>{ts.otroDia}</button>
      </div>
      {otro && (
        <form className="botones" noValidate onSubmit={(e) => { e.preventDefault(); void pasar(); }}>
          <div className="campo">
            <label htmlFor={`otro-dia-${p.numero}`}>{ts.nuevoDia}</label>
            <input id={`otro-dia-${p.numero}`} type="date" className="entrada entrada-fecha" value={nuevoDia} min={m.hoy} max="2100-12-31"
              data-prueba="otro-dia-fecha" onChange={(e) => { setNuevoDia(e.target.value); setFallas([]); }} />
          </div>
          <button type="submit" className="boton boton-chico boton-principal" data-prueba="otro-dia-guardar">{ts.mover}</button>
        </form>
      )}
      <Fallas textos={fallas} prueba="sin-horario-fallas" />
    </div>
  );
}

function FormaDeBloque({ m, borrador, alCerrar, alGuardar }: {
  m: Agenda; borrador: Borrador; alCerrar: () => void; alGuardar: (r: ResultadoBloque, movido: boolean) => void;
}) {
  const tf = t.forma;
  const existente = 'bloque' in borrador ? borrador.bloque : null;
  const [tipo, setTipo] = useState<TipoDeBloque>(existente ? existente.tipo : (borrador as { tipo: TipoDeBloque }).tipo);
  const [fichaId, setFichaId] = useState<string>(existente ? existente.ficha?.id ?? '' : (borrador as { fichaId: string | null }).fichaId ?? '');
  const [titulo, setTitulo] = useState(existente && !existente.ficha ? existente.titulo : '');
  const [fecha, setFecha] = useState(existente ? existente.fecha : m.fecha);
  const [inicio, setInicio] = useState(existente ? existente.inicio : aHora((borrador as { inicio: number }).inicio));
  const [fin, setFin] = useState(existente ? existente.fin : aHora((borrador as { fin: number }).fin));
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const limpiar = (): void => setFallas([]);
  const conFicha = existente ? existente.ficha !== null : tipo === 'trabajo' && fichaId !== '';
  const minutos = inicio !== '' && fin !== '' ? aMinutosDelDia(fin) - aMinutosDelDia(inicio) : null;

  /** Al elegir un pendiente con duracion, el bloque propone esa duracion desde la hora de inicio. */
  const elegir = (id: string): void => {
    setFichaId(id); limpiar();
    const f = m.abiertas.find((x) => x.id === id);
    if (f?.duracionMin && inicio !== '') setFin(aHora(Math.min(1440, aMinutosDelDia(inicio) + f.duracionMin)));
  };

  async function guardar(): Promise<void> {
    if (fecha === '') { setFallas([tf.faltaDia]); return; }
    if (inicio === '' || fin === '') { setFallas([tf.faltaHora]); return; }
    if (!conFicha && titulo.trim() === '') { setFallas([tipo === 'trabajo' && !existente ? tf.faltaPendiente : tf.faltaTitulo]); return; }
    const horario = { fecha, inicio, fin };
    const r = existente
      ? await ordenar<ResultadoBloque>('moverBloque', operacionId, { bloqueId: existente.id, ...horario, ...(existente.ficha ? {} : { titulo }) })
      : await ordenar<ResultadoBloque>('moverBloque', operacionId, { tipo, ...(tipo === 'trabajo' && fichaId !== '' ? { fichaId } : {}), ...(titulo.trim() !== '' ? { titulo } : {}), ...horario });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(r.datos, existente !== null);
  }

  return (
    <form className="tarjeta formulario rutina-forma" noValidate data-prueba="bloque-forma" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h3 className="sin-margen">{existente ? tf.tituloMover : tf.tituloNuevo}</h3>
      {existente && <p className="ayuda sin-margen"><strong>{existente.titulo}</strong>{existente.ficha && ` · ${numeroDeFicha(existente.ficha.numero)}`}</p>}
      {!existente && (
        <div className="campo">
          <span className="etiqueta" id="bloque-tipo">{tf.tipo}</span>
          <div className="chips" role="group" aria-labelledby="bloque-tipo">
            {TIPOS_DE_BLOQUE.map((x) => (
              <button key={x} type="button" className={`chip${tipo === x ? ' chip-activo' : ''}`} aria-pressed={tipo === x}
                data-prueba={`bloque-tipo-${x}`} onClick={() => { setTipo(x); limpiar(); }}>{t.tipos[x]}</button>
            ))}
          </div>
          <p className="ayuda">{t.ayudaTipos[tipo]}</p>
        </div>
      )}
      {!existente && tipo === 'trabajo' && (
        <div className="campo">
          <label htmlFor="bloque-ficha">{tf.pendiente}</label>
          <select id="bloque-ficha" className="entrada" value={fichaId} data-prueba="bloque-ficha" onChange={(e) => elegir(e.target.value)}>
            <option value="">{tf.sinPendiente}</option>
            {m.abiertas.map((f) => <option key={f.id} value={f.id}>{tf.opcion(numeroDeFicha(f.numero), f.titulo, f.duracionMin)}</option>)}
          </select>
        </div>
      )}
      {!(existente && existente.ficha) && (
        <div className="campo">
          <label htmlFor="bloque-titulo">{conFicha ? tf.tituloOpcional : tf.titulo}</label>
          <input id="bloque-titulo" className="entrada" value={titulo} maxLength={120} autoFocus={!existente} autoComplete="off" placeholder={tf.ejemplo}
            data-prueba="bloque-campo-titulo" onChange={(e) => { setTitulo(e.target.value); limpiar(); }} />
        </div>
      )}
      <div className="botones">
        <div className="campo">
          <label htmlFor="bloque-fecha">{tf.dia}</label>
          <input id="bloque-fecha" type="date" className="entrada entrada-fecha" value={fecha} min={m.hoy} max="2100-12-31"
            data-prueba="bloque-fecha" onChange={(e) => { setFecha(e.target.value); limpiar(); }} />
        </div>
        <div className="campo">
          <label htmlFor="bloque-inicio">{tf.de}</label>
          <input id="bloque-inicio" type="time" className="entrada entrada-hora" value={inicio} step={300}
            data-prueba="bloque-inicio" onChange={(e) => { setInicio(e.target.value); limpiar(); }} />
        </div>
        <div className="campo">
          <label htmlFor="bloque-fin">{tf.a}</label>
          <input id="bloque-fin" type="time" className="entrada entrada-hora" value={fin === '24:00' ? '23:59' : fin} step={300}
            data-prueba="bloque-fin" onChange={(e) => { setFin(e.target.value); limpiar(); }} />
        </div>
        {minutos !== null && minutos > 0 && <p className="ayuda" data-prueba="bloque-dura">{tf.dura(minutos)}</p>}
      </div>
      <Fallas textos={fallas} prueba="bloque-forma-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba="bloque-guardar">{existente ? tf.mover : tf.guardar}</button>
        <button type="button" className="boton" onClick={alCerrar} data-prueba="bloque-cancelar">{textos.cancelar}</button>
      </div>
    </form>
  );
}
