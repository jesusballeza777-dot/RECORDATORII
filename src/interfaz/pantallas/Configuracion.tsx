import { calendarioDe, proximosLaborales } from '../../dominio/calendario';
import { primerDiaDelAnio } from '../../dominio/fechas';
import { useState } from 'react';
import type { AcercaDe, ResultadoElegirCarpeta } from '../../compartido/tipos';
import { atajoLegible, minutosDeComida, minutosParaPlanear, minutosUtiles, type ConfigPrograma, type Configuracion as Datos } from '../../dominio/configuracion';
import { CRITERIOS, PESOS } from '../../dominio/puntaje';
import { ordenar, nuevoId, useConsulta } from '../api';
import { Casilla, PieDeGrupo, useGrupo } from '../configuracion/Grupo';
import { LoQueUsas } from '../configuracion/LoQueUsas';
import { Respaldos } from '../configuracion/Respaldos';
import { cuando, diaCompleto, diaCorto } from '../formato';
import { textoDeError, textos } from '../textos';
import { PruebaDeAviso } from './PruebaDeAviso';

const t = textos.configuracion;
const TECLAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)];
const MODIFICADORES = [['Control', 'Ctrl'], ['Alt', 'Alt'], ['Shift', 'Mayús']] as const;

function Avisos({ c, soportado }: { c: Datos; soportado: boolean }) {
  const g = useGrupo('avisos', c.avisos);
  const a = t.avisos;
  return (
    <section className="tarjeta" aria-labelledby="cfg-avisos">
      <h2 id="cfg-avisos">{a.titulo}</h2>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void g.guardar(); }}>
        <Casilla id="cfg-mostrar-titulo" texto={a.mostrarTitulo} ayuda={a.mostrarTituloAyuda}
          valor={g.valor.mostrarTitulo} alCambiar={(v) => g.cambiar({ mostrarTitulo: v })} />
        <div className="opcion">
          <span className="etiqueta-fuerte">{a.silencio}</span>
          <div className="fila-campos">
            <div className="campo">
              <label htmlFor="cfg-silencio-desde">{a.desde}</label>
              <input id="cfg-silencio-desde" type="time" className="entrada entrada-hora" required value={g.valor.silencioDesde}
                data-prueba="cfg-silencio-desde" onChange={(e) => g.cambiar({ silencioDesde: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="cfg-silencio-hasta">{a.hasta}</label>
              <input id="cfg-silencio-hasta" type="time" className="entrada entrada-hora" required value={g.valor.silencioHasta}
                data-prueba="cfg-silencio-hasta" onChange={(e) => g.cambiar({ silencioHasta: e.target.value })} />
            </div>
          </div>
          <p className="ayuda">{a.silencioAyuda}</p>
        </div>
        <Casilla id="cfg-repaso" texto={a.repaso} ayuda={a.repasoAyuda} valor={g.valor.repasoManana} alCambiar={(v) => g.cambiar({ repasoManana: v })} />
        <PieDeGrupo id="avisos" {...g} />
      </form>
      <PruebaDeAviso soportado={soportado} />
    </section>
  );
}

/** Burbuja flotante: la ventana pequeña que dice lo que viene y cuanto falta. */
function BurbujaFlotante({ c }: { c: Datos }) {
  const g = useGrupo('burbuja', c.burbuja);
  const b = t.burbuja;
  return (
    <section className="tarjeta" aria-labelledby="cfg-burbuja">
      <h2 id="cfg-burbuja">{b.titulo}</h2>
      <p className="ayuda">{b.ayuda}</p>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void g.guardar(); }}>
        <Casilla id="cfg-burbuja-activa" texto={b.activa} ayuda={b.activaAyuda} valor={g.valor.activa} alCambiar={(v) => g.cambiar({ activa: v })} />
        <Casilla id="cfg-burbuja-texto" texto={b.mostrarTexto} ayuda={b.mostrarTextoAyuda} valor={g.valor.mostrarTexto} alCambiar={(v) => g.cambiar({ mostrarTexto: v })} />
        <PieDeGrupo id="burbuja" {...g} />
      </form>
    </section>
  );
}

/** Puntaje ponderado opcional (15.4, H05.4). Viene apagado. La tabla dice cuanto pesa cada valor. */
function PuntajePonderado({ c }: { c: Datos }) {
  const g = useGrupo('puntaje', c.puntaje);
  const p = t.puntaje;
  return (
    <section className="tarjeta" aria-labelledby="cfg-puntaje" data-prueba="cfg-puntaje-seccion">
      <h2 id="cfg-puntaje">{p.titulo}</h2>
      <p className="ayuda">{p.ayuda}</p>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void g.guardar(); }}>
        <Casilla id="cfg-puntaje-activo" texto={p.activo} ayuda={p.activoAyuda} valor={g.valor.activo} alCambiar={(v) => g.cambiar({ activo: v })} />
        <PieDeGrupo id="puntaje" {...g} />
      </form>
      <table className="puntaje-pesos" data-prueba="cfg-puntaje-pesos">
        <caption>{p.pesos}</caption>
        <thead><tr><th scope="col">{p.criterio}</th><th scope="col" className="numero">{p.peso}</th></tr></thead>
        <tbody>
          {CRITERIOS.map((k) => <tr key={k}><th scope="row">{textos.puntaje.criterios[k]}</th><td className="numero">{PESOS[k]}</td></tr>)}
        </tbody>
        <tfoot><tr><th scope="row">{p.total}</th><td className="numero">{CRITERIOS.reduce((s, k) => s + PESOS[k], 0)}</td></tr></tfoot>
      </table>
      <p className="ayuda">{p.cuenta} {p.nota}</p>
    </section>
  );
}

/** Reglas con numero (11.11): la anticipacion del pronto pago y cuando proponer escalar. */
function Reglas({ c }: { c: Datos }) {
  const g = useGrupo('reglas', c.reglas);
  const r = t.reglas;
  const numero = (texto: string): number => Number(texto.replace(/\D/g, '').slice(0, 2) || '0');
  return (
    <section className="tarjeta" aria-labelledby="cfg-reglas">
      <h2 id="cfg-reglas">{r.titulo}</h2>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void g.guardar(); }}>
        <div className="campo">
          <label htmlFor="cfg-dias-pronto-pago">{r.diasProntoPago}</label>
          <input id="cfg-dias-pronto-pago" className="entrada entrada-corta" inputMode="numeric" value={g.valor.diasProntoPago || ''}
            data-prueba="cfg-dias-pronto-pago" onChange={(e) => g.cambiar({ diasProntoPago: numero(e.target.value) })} />
          <p className="ayuda">{r.diasProntoPagoAyuda}</p>
        </div>
        <div className="campo">
          <label htmlFor="cfg-gestiones-escalar">{r.gestionesParaEscalar}</label>
          <input id="cfg-gestiones-escalar" className="entrada entrada-corta" inputMode="numeric" value={g.valor.gestionesParaEscalar || ''}
            data-prueba="cfg-gestiones-escalar" onChange={(e) => g.cambiar({ gestionesParaEscalar: numero(e.target.value) })} />
        </div>
        <PieDeGrupo id="reglas" {...g} />
      </form>
    </section>
  );
}

function Programa({ c, acerca }: { c: Datos; acerca: AcercaDe }) {
  const g = useGrupo('programa', c.programa);
  const p = t.programa;
  const partes = g.valor.atajo.split('+');
  const tecla = partes[partes.length - 1]!;
  const tiene = (m: string): boolean => partes.includes(m);
  const armar = (mods: string[], k: string): string => [...MODIFICADORES.map(([m]) => m).filter((m) => mods.includes(m)), k].join('+');
  const alternar = (m: string): void => {
    const mods = partes.slice(0, -1);
    g.cambiar({ atajo: armar(tiene(m) ? mods.filter((x) => x !== m) : [...mods, m], tecla) });
  };
  const ocupado = acerca.atajoEnUso === null;
  return (
    <section className="tarjeta" aria-labelledby="cfg-programa">
      <h2 id="cfg-programa">{p.titulo}</h2>
      <form className="formulario" onSubmit={(e) => {
        e.preventDefault();
        void g.guardar(() => (tiene('Control') || tiene('Alt') ? null : p.atajoFalta));
      }}>
        <div className="opcion">
          <Casilla id="cfg-inicio" texto={p.inicio} ayuda={p.inicioAyuda} valor={g.valor.iniciarConWindows} alCambiar={(v) => g.cambiar({ iniciarConWindows: v })} />
          <p className="ayuda" data-prueba="cfg-inicio-real">
            {acerca.inicioConWindows === null ? p.inicioNoAplica : p.inicioReal(acerca.inicioConWindows)}
          </p>
        </div>
        <div className="opcion">
          <span className="etiqueta-fuerte">{p.atajo}</span>
          {ocupado && (
            <div className="franja franja-ambar" role="alert" data-prueba="cfg-atajo-ocupado">
              <span>{p.atajoOcupado(atajoLegible(acerca.atajoPedido))}</span>
            </div>
          )}
          <div className="fila-campos">
            {MODIFICADORES.map(([m, nombre]) => (
              <label key={m} className="casilla">
                <input type="checkbox" checked={tiene(m)} onChange={() => alternar(m)} data-prueba={`cfg-atajo-${m}`} />
                <span>{nombre}</span>
              </label>
            ))}
            <label className="casilla">
              <span>{p.tecla}</span>
              <select className="entrada entrada-corta" value={tecla} data-prueba="cfg-atajo-tecla"
                onChange={(e) => g.cambiar({ atajo: armar(partes.slice(0, -1), e.target.value) })}>
                {TECLAS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </div>
          <p className="ayuda">
            {p.atajoAyuda}{' '}
            {acerca.atajoEnUso && <span data-prueba="cfg-atajo-en-uso">{p.atajoEnUso(atajoLegible(acerca.atajoEnUso))}</span>}
          </p>
        </div>
        <fieldset className="chips" data-prueba="cfg-tema">
          <legend className="etiqueta-chips">{p.tema}:</legend>
          {(Object.keys(p.temas) as ConfigPrograma['tema'][]).map((tema) => (
            <label key={tema} className={`chip${g.valor.tema === tema ? ' chip-activo' : ''}`}>
              <input type="radio" name="tema" value={tema} checked={g.valor.tema === tema} onChange={() => g.cambiar({ tema })} />
              {p.temas[tema]}
            </label>
          ))}
        </fieldset>
        <PieDeGrupo id="programa" {...g} />
      </form>
    </section>
  );
}

function Jornada({ c, hoy }: { c: Datos; hoy: string }) {
  const g = useGrupo('jornada', c.jornada);
  const [nuevo, setNuevo] = useState('');
  const [nombre, setNombre] = useState('');
  const j = t.jornada;
  // Lo que cambia al mover un dia inhabil o un dia de la semana se ve antes de guardar: los proximos dias de trabajo.
  const proximos = g.valor.dias.length === 0 ? [] : proximosLaborales(hoy, 5, calendarioDe(g.valor));
  const agregar = (): void => {
    const nombres = { ...(g.valor.nombres ?? {}) };
    if (nombre.trim() !== '') nombres[nuevo] = nombre.trim();
    g.cambiar({ inhabiles: [...g.valor.inhabiles, nuevo].sort(), ...(Object.keys(nombres).length > 0 ? { nombres } : {}) });
    setNuevo(''); setNombre('');
  };
  const quitar = (d: string): void => {
    const { [d]: _fuera, ...nombres } = g.valor.nombres ?? {};
    g.cambiar({ inhabiles: g.valor.inhabiles.filter((x) => x !== d), nombres });
  };
  const alternarDia = (d: number): void =>
    g.cambiar({ dias: (g.valor.dias.includes(d) ? g.valor.dias.filter((x) => x !== d) : [...g.valor.dias, d]).sort((a, b) => a - b) });
  return (
    <section className="tarjeta" aria-labelledby="cfg-jornada">
      <h2 id="cfg-jornada">{j.titulo}</h2>
      <form className="formulario" onSubmit={(e) => {
        e.preventDefault();
        void g.guardar(() => (g.valor.inicio < g.valor.fin ? null : j.horario));
      }}>
        <div className="opcion">
          <span className="etiqueta-fuerte">{j.dias}</span>
          <div className="fila-campos">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <label key={d} className="casilla">
                <input type="checkbox" checked={g.valor.dias.includes(d)} onChange={() => alternarDia(d)} data-prueba={`cfg-dia-${d}`} />
                <span>{j.nombres[d]}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="cfg-inicio-jornada">{j.inicio}</label>
            <input id="cfg-inicio-jornada" type="time" className="entrada entrada-hora" required value={g.valor.inicio}
              data-prueba="cfg-jornada-inicio" onChange={(e) => g.cambiar({ inicio: e.target.value })} />
          </div>
          <div className="campo">
            <label htmlFor="cfg-fin-jornada">{j.fin}</label>
            <input id="cfg-fin-jornada" type="time" className="entrada entrada-hora" required value={g.valor.fin}
              data-prueba="cfg-jornada-fin" onChange={(e) => g.cambiar({ fin: e.target.value })} />
          </div>
          <div className="campo">
            <label htmlFor="cfg-comida">{j.comida}</label>
            <input id="cfg-comida" type="number" min={0} max={600} step={5} className="entrada entrada-corta" required value={minutosDeComida(g.valor)}
              data-prueba="cfg-jornada-comida" onChange={(e) => g.cambiar({ comidaMin: Math.round(Number(e.target.value)) })} />
          </div>
          <div className="campo">
            <label htmlFor="cfg-reserva">{j.reserva}</label>
            <input id="cfg-reserva" type="number" min={0} max={600} step={5} className="entrada entrada-corta" required value={g.valor.reservaMin}
              data-prueba="cfg-jornada-reserva" onChange={(e) => g.cambiar({ reservaMin: Math.round(Number(e.target.value)) })} />
          </div>
        </div>
        <p className="ayuda" data-prueba="cfg-jornada-util">{j.util(minutosUtiles(g.valor))}</p>
        <p className="ayuda" data-prueba="cfg-jornada-planear">{j.paraPlanear(minutosParaPlanear(g.valor), g.valor.reservaMin)}</p>
        <div className="opcion">
          <span className="etiqueta-fuerte">{j.inhabiles}</span>
          {g.valor.inhabiles.length === 0 && <p className="ayuda">{j.sinInhabiles}</p>}
          <ul className="lista-dias" data-prueba="cfg-inhabiles">
            {g.valor.inhabiles.map((d) => (
              <li key={d} data-dia={d}>
                <span>{diaCompleto(d)}{g.valor.nombres?.[d] ? ` · ${g.valor.nombres[d]}` : ''}</span>
                <button type="button" className="boton-mini" aria-label={j.quitar(diaCompleto(d))} onClick={() => quitar(d)}>×</button>
              </li>
            ))}
          </ul>
          <div className="botones">
            <input type="date" className="entrada entrada-fecha" value={nuevo} min={primerDiaDelAnio(hoy)} max="2100-12-31" aria-label={j.inhabiles}
              data-prueba="cfg-inhabil-dia" onChange={(e) => setNuevo(e.target.value)} />
            <input type="text" className="entrada entrada-mediana" value={nombre} maxLength={80} placeholder={j.nombreDelDia} aria-label={j.nombreDelDia}
              data-prueba="cfg-inhabil-nombre" onChange={(e) => setNombre(e.target.value)} />
            <button type="button" className="boton" disabled={!nuevo || g.valor.inhabiles.includes(nuevo)} data-prueba="cfg-inhabil-agregar"
              onClick={agregar}>{j.agregar}</button>
          </div>
          <p className="ayuda" data-prueba="cfg-proximos-laborales">
            {proximos.length === 0 ? j.sinDias : j.proximos(proximos.map((d) => diaCorto(d)).join(', '))}
          </p>
        </div>
        <PieDeGrupo id="jornada" {...g} />
      </form>
    </section>
  );
}

function DatosDelPrograma({ c }: { c: Datos }) {
  const g = useGrupo('respaldo', c.respaldo);
  const d = t.datos;
  async function elegir(): Promise<void> {
    const r = await ordenar<ResultadoElegirCarpeta>('elegirCarpeta', nuevoId(), {});
    if (r.ok && r.datos.carpeta) g.cambiar({ carpeta: r.datos.carpeta });
  }
  return (
    <section className="tarjeta" aria-labelledby="cfg-datos">
      <h2 id="cfg-datos">{d.titulo}</h2>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void g.guardar(); }}>
        <div className="opcion">
          <span className="etiqueta-fuerte">{d.carpeta}</span>
          {g.valor.carpeta
            ? <p className="sin-margen ruta" data-prueba="cfg-carpeta">{g.valor.carpeta}</p>
            : <p className="ayuda" data-prueba="cfg-sin-carpeta">{d.sinCarpeta}</p>}
          <div className="botones">
            <button type="button" className="boton" onClick={() => void elegir()} data-prueba="cfg-carpeta-elegir">{d.elegir}</button>
            {g.valor.carpeta && <button type="button" className="boton" onClick={() => g.cambiar({ carpeta: null })}>{d.quitar}</button>}
          </div>
        </div>
        <PieDeGrupo id="respaldo" {...g} />
      </form>
    </section>
  );
}

function Acerca({ a }: { a: AcercaDe }) {
  const x = t.acerca;
  return (
    <section className="tarjeta" aria-labelledby="cfg-acerca">
      <h2 id="cfg-acerca">{x.titulo}</h2>
      <dl className="datos-acerca" data-prueba="cfg-acerca-datos">
        <dt>{x.version}</dt><dd>{a.version}</dd>
        <dt>{x.base}</dt><dd className="ruta">{a.rutaDeLaBase}</dd>
        <dt>{x.ultimoRespaldo}</dt><dd data-prueba="cfg-ultimo-respaldo">{a.ultimoRespaldo ? cuando(a.ultimoRespaldo, a) : x.nunca}</dd>
        <dt>{x.ultimoAviso}</dt><dd data-prueba="cfg-ultimo-aviso">{a.ultimoAvisoEnviado ? cuando(a.ultimoAvisoEnviado, a) : x.nunca}</dd>
      </dl>
    </section>
  );
}

/** Configuracion (11.11). Cada grupo tiene su boton Guardar. */
export function Configuracion() {
  const c = useConsulta<Datos>('configuracion');
  const acerca = useConsulta<AcercaDe>('acercaDe');
  const d = useConsulta<{ avisosSoportados: boolean }>('diagnostico');
  const codigo = c.codigo ?? acerca.codigo;
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!c.datos || !acerca.datos) return <p className="tenue">{textos.cargando}</p>;
  return (
    <>
      <h1 className="titulo-pantalla" data-prueba="titulo-configuracion">{t.titulo}</h1>
      <Avisos c={c.datos} soportado={d.datos?.avisosSoportados ?? false} />
      <BurbujaFlotante c={c.datos} />
      <Programa c={c.datos} acerca={acerca.datos} />
      <Jornada c={c.datos} hoy={acerca.datos.hoy} />
      <Reglas c={c.datos} />
      <PuntajePonderado c={c.datos} />
      <DatosDelPrograma c={c.datos} />
      <Respaldos />
      <LoQueUsas />
      <Acerca a={acerca.datos} />
    </>
  );
}
