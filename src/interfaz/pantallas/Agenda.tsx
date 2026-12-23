import { useState } from 'react';
import type { ResultadoSerie, Rutina, Rutinas } from '../../compartido/tipos';
import { calendarioDe } from '../../dominio/calendario';
import { faltantesDeRutina, proximasOcurrencias, type Frecuencia, type ReglaDeRutina } from '../../dominio/rutinas';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { Icono } from '../componentes/Iconos';
import { dia, diaCompleto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';
import { AgendaDelDia } from './AgendaDelDia';

const t = textos.rutinas;
const DIAS = [1, 2, 3, 4, 5, 6, 7];
type Inhabil = ReglaDeRutina['inhabil'];

/** Una ocurrencia dicha en corto: «lun 11 ene», o «vie 26 feb (toca dom 28 feb)» si un dia inhabil la movio. */
const ocurrencia = (o: { fecha: string; plan: string }, m: Rutinas): string =>
  (o.plan === o.fecha ? dia(o.fecha, m) : t.movida(dia(o.plan, m), dia(o.fecha, m)));

/**
 * Agenda (11.8). Arriba, el dia con sus bloques y su capacidad (H03.5). Abajo, las rutinas (H03.4): lo que se repite se anota
 * una vez y AXIOM crea el pendiente de cada fecha, uno por fecha (R10).
 */
export function Agenda({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const { datos, codigo } = useConsulta<Rutinas>('rutinas');
  const [nueva, setNueva] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const alGuardar = (r: ResultadoSerie, edicion: boolean): void => { setNueva(false); setAviso(t.guardada(edicion, r.creadas, r.canceladas)); };

  return (
    <>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="titulo-agenda">{textos.nav.agenda}</h1>
      </div>
      <AgendaDelDia alAbrir={alAbrir} />
      <section aria-labelledby="titulo-rutinas" className="arriba-grande" data-prueba="rutinas">
        <div className="barra-catalogo">
          <h2 id="titulo-rutinas" className="titulo-seccion sin-margen">{t.titulo}</h2>
          <span className="tenue sin-margen" data-prueba="rutinas-cuenta">{t.cuenta(datos.activas.length)}</span>
          <button type="button" className="boton boton-principal al-final" data-prueba="rutina-nueva" onClick={() => { setNueva(!nueva); setAviso(null); }}>{t.nueva}</button>
        </div>
        <p className="ayuda">{t.ayuda}</p>
        {aviso && <p className="marca marca-verde" role="status" data-prueba="rutina-aviso">{aviso}</p>}
        {nueva && <FormaDeRutina m={datos} alCerrar={() => setNueva(false)} alGuardar={(r) => alGuardar(r, false)} />}
        {datos.activas.length === 0 && !nueva && <p className="vacio" data-prueba="rutinas-vacio">{t.vacio}</p>}
        <ul className="lista-rutinas" data-prueba="rutinas-activas">
          {datos.activas.map((r) => <li key={r.id}><TarjetaDeRutina r={r} m={datos} alAbrir={alAbrir} alGuardar={(x) => alGuardar(x, true)} alAvisar={setAviso} /></li>)}
        </ul>
        {datos.terminadas.length > 0 && (
          <details className="arriba" data-prueba="rutinas-terminadas">
            <summary>{t.terminadas(datos.terminadas.length)}</summary>
            <ul className="lista-rutinas">
              {datos.terminadas.map((r) => (
                <li key={r.id} className="tarjeta rutina rutina-terminada" data-prueba="rutina-terminada" data-titulo={r.titulo}>
                  <strong>{r.titulo}</strong>
                  <span className="tenue sin-margen">{t.describir(r)}</span>
                  <span className="tenue sin-margen">{t.terminoEl(r.termina ? dia(r.termina, datos) : null, r.creadas)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}

function TarjetaDeRutina({ r, m, alAbrir, alGuardar, alAvisar }: {
  r: Rutina; m: Rutinas; alAbrir: (fichaId: string) => void; alGuardar: (x: ResultadoSerie) => void; alAvisar: (texto: string | null) => void;
}) {
  const [modo, setModo] = useState<'ver' | 'editar' | 'terminar'>('ver');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function terminar(): Promise<void> {
    const x = await ordenar<ResultadoSerie>('terminarSerie', operacionId, { serieId: r.id, motivo: t.motivoTermino });
    if (seGuardoOSeGasto(x)) renovar();
    if (!x.ok) { setFallas(textosDeFalla(x.codigo, x.detalle)); return; }
    alAvisar(t.terminada(x.datos.canceladas));
  }

  if (modo === 'editar') return <FormaDeRutina m={m} rutina={r} alCerrar={() => setModo('ver')} alGuardar={(x) => { setModo('ver'); alGuardar(x); }} />;
  return (
    <article className="tarjeta rutina" data-prueba="rutina" data-titulo={r.titulo}>
      <div className="renglon-cabeza">
        <span className="rutina-icono" aria-hidden="true"><Icono nombre="repetir" tamano={18} /></span>
        <strong data-prueba="rutina-titulo">{r.titulo}</strong>
        <span className="marca marca-azul" data-prueba="rutina-regla">{t.describir(r)}</span>
        {r.termina && <span className="tenue sin-margen">{t.hasta(dia(r.termina, m))}</span>}
      </div>
      <p className="sin-margen" data-prueba="rutina-proximas">
        {r.proximas.length > 0 ? <>{t.proximas} {r.proximas.map((o) => ocurrencia(o, m)).join(' · ')}</> : <span className="tenue">{t.sinProximas}</span>}
      </p>
      {r.abiertas.length > 0 && (
        <div className="botones" data-prueba="rutina-abiertas">
          <span className="tenue sin-margen">{t.abiertas(r.abiertas.length)}</span>
          {r.abiertas.map((f) => (
            <button key={f.fichaId} type="button" className="chip" onClick={() => alAbrir(f.fichaId)} data-prueba={`rutina-ficha-${f.numero}`}>
              {numeroDeFicha(f.numero)}{f.plan ? ` · ${dia(f.plan, m)}` : ''}
            </button>
          ))}
        </div>
      )}
      {modo === 'ver' && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={() => { setModo('editar'); alAvisar(null); }} data-prueba="rutina-editar">{t.editarFuturas}</button>
          <button type="button" className="enlace" onClick={() => { setModo('terminar'); alAvisar(null); }} data-prueba="rutina-terminar">{t.terminar}</button>
          <span className="tenue sin-margen al-final">{t.creadas(r.creadas)}</span>
        </div>
      )}
      {modo === 'terminar' && (
        <div className="aviso arriba" role="alertdialog" aria-label={t.terminar}>
          <p className="sin-margen">{t.confirmarTermino}</p>
          <div className="botones arriba">
            <button type="button" className="boton boton-peligro" onClick={() => void terminar()} data-prueba="rutina-terminar-si">{t.terminarSi}</button>
            <button type="button" className="boton" onClick={() => { setModo('ver'); setFallas([]); }}>{textos.cancelar}</button>
          </div>
          <Fallas textos={fallas} prueba="rutina-fallas" />
        </div>
      )}
    </article>
  );
}

/** Alta de una rutina, o «editar las futuras» de una que ya existe. Antes de guardar se ven las proximas fechas. */
function FormaDeRutina({ m, rutina, alCerrar, alGuardar }: { m: Rutinas; rutina?: Rutina; alCerrar: () => void; alGuardar: (r: ResultadoSerie) => void }) {
  const [titulo, setTitulo] = useState(rutina?.titulo ?? '');
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(rutina?.frecuencia ?? 'semanal');
  const [diasSemana, setDiasSemana] = useState<number[]>(rutina?.diasSemana ?? []);
  const [diaMes, setDiaMes] = useState(rutina?.diaMes ? String(rutina.diaMes) : '');
  const [inicia, setInicia] = useState(rutina?.inicia ?? m.hoy);
  const [termina, setTermina] = useState(rutina?.termina ?? '');
  const [inhabil, setInhabil] = useState<Inhabil>(rutina?.inhabil ?? 'respetar');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const limpiar = (): void => setFallas([]);

  const numero = Number(diaMes);
  const regla: ReglaDeRutina = {
    frecuencia, diasSemana: frecuencia === 'semanal' ? [...diasSemana].sort((a, b) => a - b) : null,
    diaMes: frecuencia === 'mensual' && Number.isInteger(numero) && numero >= 1 && numero <= 31 ? numero : null,
    inicia, termina: termina === '' ? null : termina, inhabil: frecuencia === 'diaria' ? 'respetar' : inhabil,
  };
  // Las mismas reglas que usa el programa (dominio/rutinas): lo que se ve aqui es lo que se va a crear.
  const completa = inicia !== '' && faltantesDeRutina(regla).length === 0;
  const proximas = completa ? proximasOcurrencias(regla, m.hoy, 4, calendarioDe(m.calendario)) : [];

  async function guardar(): Promise<void> {
    if (titulo.trim() === '') { setFallas([t.faltaTitulo]); return; }
    if (inicia === '') { setFallas([t.faltaInicio]); return; }
    const faltan = faltantesDeRutina(regla);
    if (faltan.length > 0) { setFallas(faltan.flatMap((c) => textosDeFalla(c, null))); return; }
    const comun = { titulo, frecuencia, diasSemana: regla.diasSemana, diaMes: regla.diaMes, termina: regla.termina, inhabil: regla.inhabil };
    const r = rutina
      ? await ordenar<ResultadoSerie>('editarSerie', operacionId, { serieId: rutina.id, ...comun, motivo: t.motivoCambio })
      : await ordenar<ResultadoSerie>('crearSerie', operacionId, { ...comun, inicia });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alGuardar(r.datos);
  }
  const alternar = (d: number): void => { setDiasSemana((v) => (v.includes(d) ? v.filter((x) => x !== d) : [...v, d])); limpiar(); };

  return (
    <form className="tarjeta formulario rutina-forma" noValidate data-prueba="rutina-forma" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h3 className="sin-margen">{rutina ? t.editarFuturas : t.tituloNueva}</h3>
      {rutina && <p className="ayuda sin-margen">{t.ayudaEditar}</p>}
      <div className="campo">
        <label htmlFor="rutina-titulo">{t.campoTitulo}</label>
        <input id="rutina-titulo" className="entrada" value={titulo} maxLength={200} autoFocus autoComplete="off" placeholder={t.ejemplo}
          data-prueba="rutina-campo-titulo" onChange={(e) => { setTitulo(e.target.value); limpiar(); }} />
      </div>
      <div className="campo">
        <span className="etiqueta" id="rutina-frecuencia">{t.cada}</span>
        <div className="chips" role="group" aria-labelledby="rutina-frecuencia">
          {(['diaria', 'semanal', 'mensual'] as const).map((f) => (
            <button key={f} type="button" className={`chip${frecuencia === f ? ' chip-activo' : ''}`} aria-pressed={frecuencia === f}
              data-prueba={`rutina-frecuencia-${f}`} onClick={() => { setFrecuencia(f); limpiar(); }}>{t.frecuencias[f]}</button>
          ))}
        </div>
      </div>
      {frecuencia === 'semanal' && (
        <div className="campo">
          <span className="etiqueta" id="rutina-dias">{t.queDias}</span>
          <div className="chips" role="group" aria-labelledby="rutina-dias">
            {DIAS.map((d) => (
              <button key={d} type="button" className={`chip${diasSemana.includes(d) ? ' chip-activo' : ''}`} aria-pressed={diasSemana.includes(d)}
                data-prueba={`rutina-dia-${d}`} onClick={() => alternar(d)}>{t.dias[d - 1]}</button>
            ))}
          </div>
        </div>
      )}
      {frecuencia === 'mensual' && (
        <div className="campo">
          <label htmlFor="rutina-dia-mes">{t.queDiaDelMes}</label>
          <input id="rutina-dia-mes" className="entrada entrada-corta" inputMode="numeric" value={diaMes} maxLength={2}
            data-prueba="rutina-dia-mes" onChange={(e) => { setDiaMes(e.target.value.replace(/\D/g, '')); limpiar(); }} />
          {numero > 28 && numero <= 31 && <p className="ayuda" data-prueba="rutina-ultimo-dia">{t.ultimoDia(numero)}</p>}
        </div>
      )}
      <div className="botones">
        {!rutina && (
          <div className="campo">
            <label htmlFor="rutina-inicia">{t.empieza}</label>
            <input id="rutina-inicia" type="date" className="entrada entrada-fecha" value={inicia} max="2100-12-31"
              data-prueba="rutina-inicia" onChange={(e) => { setInicia(e.target.value); limpiar(); }} />
          </div>
        )}
        <div className="campo">
          <label htmlFor="rutina-termina">{t.termina}</label>
          <input id="rutina-termina" type="date" className="entrada entrada-fecha" value={termina} min={inicia || m.hoy} max="2100-12-31"
            data-prueba="rutina-termina" onChange={(e) => { setTermina(e.target.value); limpiar(); }} />
        </div>
      </div>
      {frecuencia !== 'diaria' && (
        <div className="campo">
          <span className="etiqueta" id="rutina-inhabil">{t.siInhabil}</span>
          <div className="chips" role="group" aria-labelledby="rutina-inhabil">
            {(['respetar', 'anterior', 'siguiente'] as const).map((x) => (
              <button key={x} type="button" className={`chip${inhabil === x ? ' chip-activo' : ''}`} aria-pressed={inhabil === x}
                data-prueba={`rutina-inhabil-${x}`} onClick={() => { setInhabil(x); limpiar(); }}>{t.inhabiles[x]}</button>
            ))}
          </div>
        </div>
      )}
      {completa && (
        <p className="rutina-vista-previa" data-prueba="rutina-vista-previa" title={proximas.map((o) => diaCompleto(o.plan)).join(' · ')}>
          {proximas.length > 0 ? <><strong>{t.proximas}</strong> {proximas.map((o) => ocurrencia(o, m)).join(' · ')}</> : t.sinProximas}
        </p>
      )}
      <Fallas textos={fallas} prueba="rutina-forma-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba="rutina-guardar">{rutina ? t.guardarCambios : t.guardar}</button>
        <button type="button" className="boton" onClick={alCerrar} data-prueba="rutina-cancelar">{textos.cancelar}</button>
      </div>
    </form>
  );
}
