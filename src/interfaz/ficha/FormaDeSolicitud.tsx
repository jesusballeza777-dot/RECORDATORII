import { useMemo, useRef, useState } from 'react';
import type { Momento, PersonaParaPedir, Personas, ResultadoGuardarContacto, ResultadoSolicitar } from '../../compartido/tipos';
import { horaAcordada, type DeQuien } from '../../dominio/solicitudes';
import { textoPlano } from '../../dominio/texto';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { Fallas } from '../componentes/Fallas';
import { ambasHoras, textosDeFalla } from '../formato';
import { ciudadDe, textoDeError, textos } from '../textos';

const t = textos.pedir;
const VACIO: Cuando = { dia: '', hora: '' };
const completo = (c: Cuando): boolean => c.dia !== '' && c.hora !== '';
const aMedias = (c: Cuando): boolean => (c.dia !== '') !== (c.hora !== '');
/** Cuantas personas se ofrecen sin buscar. Con mas, se escribe el nombre. */
const A_LA_VISTA = 8;

interface Elegida { promete: boolean; cuando: Cuando; de: DeQuien | null }

/**
 * Pedirle algo a una o varias personas (R02, R14, R19). Exige persona, que se pide y cuando
 * volver a preguntar; la promesa es opcional. Si el programa rechaza, lo escrito se conserva (T02).
 */
export function FormaDeSolicitud({ fichaId, version, m, proveedorId, yaPedidas = [], abiertas = 0, minimoActual = 1, enfocar, alGuardar, alCancelar }: {
  fichaId: string; version: number; m: Momento;
  /** Los contactos de este proveedor se ofrecen primero. */
  proveedorId?: string | null;
  /** Personas que ya tienen solicitud en esta ficha: no se les pide dos veces. */
  yaPedidas?: string[];
  abiertas?: number; minimoActual?: number; enfocar?: boolean;
  alGuardar?: (r: ResultadoSolicitar) => void; alCancelar?: () => void;
}) {
  const { datos } = useConsulta<Personas>('personas');
  const [elegidas, setElegidas] = useState<Record<string, Elegida>>({});
  const [busca, setBusca] = useState('');
  const [que, setQue] = useState('');
  const [revision, setRevision] = useState<Cuando>(VACIO);
  const [minimo, setMinimo] = useState<number | null>(null);
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  // Persona nueva, sin salir del formulario.
  const [nueva, setNueva] = useState<{ nombre: string; de: string; zona: string } | null>(null);
  const [idNueva, renovarNueva] = useOperacionId();
  const enVuelo = useRef(false);

  const personas = useMemo(() => {
    const todas = datos?.personas ?? [];
    // Primero las del proveedor de la ficha; el resto conserva su orden.
    return [...todas.filter((p) => proveedorId && p.proveedor?.id === proveedorId), ...todas.filter((p) => !(proveedorId && p.proveedor?.id === proveedorId))];
  }, [datos, proveedorId]);
  const filas = personas.filter((p) => p.id in elegidas);
  const palabra = textoPlano(busca.trim());
  const candidatas = personas.filter((p) => !(p.id in elegidas)
    && (palabra === '' || textoPlano(`${p.nombre} ${p.proveedor?.nombre ?? t.interna} ${p.puesto ?? ''}`).includes(palabra)));
  const aLaVista = candidatas.slice(0, A_LA_VISTA);
  const total = abiertas + filas.length;
  const minimoElegido = Math.min(minimo ?? minimoActual, Math.max(total, 1));

  const cambiar = (id: string, c: Partial<Elegida>): void => setElegidas((e) => ({ ...e, [id]: { ...e[id]!, ...c } }));
  const elegir = (p: PersonaParaPedir): void => {
    setElegidas((e) => ({ ...e, [p.id]: { promete: false, cuando: VACIO, de: p.zona === m.zona ? 'mia' : null } }));
    setBusca(''); setFallas([]);
  };
  const quitar = (id: string): void => setElegidas((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)));

  async function agregarPersona(): Promise<void> {
    if (!nueva || enVuelo.current) return;
    if (nueva.nombre.trim() === '') { setFallas([t.fallas.nombre]); return; }
    enVuelo.current = true;
    const r = await ordenar<ResultadoGuardarContacto>('guardarContacto', idNueva, { proveedorId: nueva.de || null, nombre: nueva.nombre, zona: nueva.zona });
    enVuelo.current = false;
    if (seGuardoOSeGasto(r)) renovarNueva();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setElegidas((e) => ({ ...e, [r.datos.contactoId]: { promete: false, cuando: VACIO, de: nueva.zona === m.zona ? 'mia' : null } }));
    setNueva(null); setFallas([]);
  }

  async function guardar(): Promise<void> {
    if (ocupado) return;
    // Lo que solo la pantalla sabe: un campo a medias. Lo demas lo decide el programa (R02).
    const locales: string[] = [];
    for (const p of filas) {
      const e = elegidas[p.id]!;
      if (!e.promete) continue;
      if (!completo(e.cuando)) locales.push(t.fallas.promesaIncompleta(p.nombre));
      else if (e.de === null) locales.push(t.fallas.deQuien(p.nombre));
    }
    if (aMedias(revision)) locales.push(t.fallas.revisionIncompleta);
    if (locales.length > 0) { setFallas(locales); return; }
    setOcupado(true);
    const r = await ordenar<ResultadoSolicitar>('solicitar', operacionId, {
      fichaId, version,
      personas: filas.map((p) => {
        const e = elegidas[p.id]!;
        return { contactoId: p.id, ...(e.promete ? { promesa: { cuando: e.cuando, de: e.de } } : {}) };
      }),
      queSePide: que,
      ...(completo(revision) ? { revision } : {}),
      ...(total > 1 ? { minimo: minimoElegido } : {}),
    });
    setOcupado(false);
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
    alGuardar?.(r.datos);
  }

  const lugar = (p: PersonaParaPedir): string => p.proveedor?.nombre ?? t.interna;

  return (
    <form className="formulario forma-pedir" data-prueba="forma-pedir" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <fieldset className="grupo-campos">
        <legend>{t.aQuien}</legend>
        {filas.length > 0 && (
          <ul className="personas-elegidas" data-prueba="pedir-elegidas">
            {filas.map((p) => {
              const e = elegidas[p.id]!;
              const otraZona = p.zona !== m.zona;
              let ambas: string | null = null;
              if (e.promete && otraZona && e.de && completo(e.cuando)) {
                try { ambas = ambasHoras(horaAcordada(e.cuando, e.de, m.zona, p.zona), m.zona, p.zona); } catch { ambas = textoDeError('FECHA_INVALIDA'); }
              }
              return (
                <li key={p.id} className="persona-elegida" data-prueba="pedir-persona" data-nombre={p.nombre}>
                  <div className="persona-cabeza">
                    <span><strong>{p.nombre}</strong> <span className="tenue sin-margen">· {lugar(p)}{otraZona ? ` · ${ciudadDe(p.zona)}` : ''}</span></span>
                    <button type="button" className="enlace" aria-label={t.quitar(p.nombre)} data-prueba="pedir-quitar" onClick={() => quitar(p.id)}>✕</button>
                  </div>
                  <div className="botones" role="group" aria-label={t.promesa}>
                    <span className="etiqueta-suave">{t.promesa}</span>
                    <button type="button" className={`chip${!e.promete ? ' chip-activo' : ''}`} aria-pressed={!e.promete}
                      data-prueba="pedir-sin-promesa" onClick={() => cambiar(p.id, { promete: false })}>{t.sinPromesa}</button>
                    <button type="button" className={`chip${e.promete ? ' chip-activo' : ''}`} aria-pressed={e.promete}
                      data-prueba="pedir-con-promesa" onClick={() => cambiar(p.id, { promete: true })}>{t.conPromesa}</button>
                  </div>
                  {e.promete && (
                    <>
                      <ElegirCuando id={`promesa-${p.id}`} valor={e.cuando} hoy={m.hoy} alCambiar={(c) => cambiar(p.id, { cuando: c })} />
                      {otraZona && (
                        <div className="botones" role="group" aria-label={t.deQuien} data-prueba="pedir-de-quien">
                          <span className="etiqueta-suave">{t.deQuien}</span>
                          <button type="button" className={`chip${e.de === 'mia' ? ' chip-activo' : ''}`} aria-pressed={e.de === 'mia'}
                            data-prueba="pedir-hora-mia" onClick={() => cambiar(p.id, { de: 'mia' })}>{t.mia(ciudadDe(m.zona))}</button>
                          <button type="button" className={`chip${e.de === 'contacto' ? ' chip-activo' : ''}`} aria-pressed={e.de === 'contacto'}
                            data-prueba="pedir-hora-suya" onClick={() => cambiar(p.id, { de: 'contacto' })}>{t.suya(p.nombre, ciudadDe(p.zona))}</button>
                        </div>
                      )}
                      {ambas && <p className="ambas-horas" data-prueba="pedir-ambas">{ambas}</p>}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {datos && personas.length === 0 && !nueva && <p className="tenue sin-margen" data-prueba="pedir-sin-personas">{t.sinPersonas}</p>}
        {personas.length > 0 && (
          <div className="campo">
            <label htmlFor="pedir-busca" className="oculto-visual">{t.buscar}</label>
            <input id="pedir-busca" className="entrada" value={busca} placeholder={t.buscar} autoFocus={enfocar} autoComplete="off"
              data-prueba="pedir-busca" onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && busca.trim() !== '' && aLaVista[0]) { e.preventDefault(); elegir(aLaVista[0]); } }} />
          </div>
        )}
        <div className="botones personas-candidatas" data-prueba="pedir-candidatas">
          {aLaVista.map((p) => {
            const ya = yaPedidas.includes(p.id);
            return (
              <button key={p.id} type="button" className="chip chip-persona" disabled={ya} aria-label={t.elegir(p.nombre)}
                data-prueba="pedir-candidata" data-nombre={p.nombre} onClick={() => elegir(p)}>
                <strong>{p.nombre}</strong> <span className="tenue sin-margen">· {ya ? t.yaPedido : lugar(p)}</span>
              </button>
            );
          })}
          {candidatas.length > A_LA_VISTA && <span className="tenue sin-margen">{t.mas(candidatas.length - A_LA_VISTA)}</span>}
          {personas.length > 0 && candidatas.length === 0 && palabra !== '' && <span className="tenue sin-margen" data-prueba="pedir-nadie">{t.nadie}</span>}
          {!nueva && (
            <button type="button" className="chip chip-sugerido" data-prueba="pedir-nueva"
              onClick={() => { setNueva({ nombre: busca.trim(), de: proveedorId ?? '', zona: m.zona }); setFallas([]); }}>{t.nueva}</button>
          )}
        </div>
        {nueva && (
          <div className="fila-campos persona-nueva" data-prueba="pedir-forma-nueva">
            <div className="campo">
              <label htmlFor="pn-nombre">{t.nuevaNombre}</label>
              <input id="pn-nombre" className="entrada" value={nueva.nombre} maxLength={200} autoFocus data-prueba="pn-nombre"
                onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void agregarPersona(); } }} />
            </div>
            <div className="campo">
              <label htmlFor="pn-de">{t.nuevaDe}</label>
              <select id="pn-de" className="entrada" value={nueva.de} data-prueba="pn-de" onChange={(e) => setNueva({ ...nueva, de: e.target.value })}>
                <option value="">{t.interna}</option>
                {(datos?.proveedores ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="pn-zona">{t.nuevaZona}</label>
              <select id="pn-zona" className="entrada" value={nueva.zona} data-prueba="pn-zona" onChange={(e) => setNueva({ ...nueva, zona: e.target.value })}>
                {!(nueva.zona in textos.zonas) && <option value={nueva.zona}>{ciudadDe(nueva.zona)}</option>}
                {Object.entries(textos.zonas).map(([zona, nombre]) => <option key={zona} value={zona}>{nombre}</option>)}
              </select>
            </div>
            <div className="botones">
              <button type="button" className="boton" data-prueba="pn-agregar" onClick={() => void agregarPersona()}>{t.agregar}</button>
              <button type="button" className="boton" onClick={() => setNueva(null)}>{textos.cancelar}</button>
            </div>
          </div>
        )}
      </fieldset>

      <div className="campo">
        <label htmlFor="pedir-que">{filas.length > 1 ? t.queVarios : t.que}</label>
        <input id="pedir-que" className="entrada" value={que} maxLength={500} placeholder={t.queEjemplo}
          data-prueba="pedir-que" onChange={(e) => setQue(e.target.value)} />
      </div>

      <fieldset className="grupo-campos">
        <legend>{t.revision}</legend>
        <ElegirCuando id="pedir-revision" valor={revision} hoy={m.hoy} alCambiar={setRevision} />
        <p className="ayuda sin-margen">{t.revisionAyuda}</p>
      </fieldset>

      {total > 1 && (
        <div className="campo">
          <label htmlFor="pedir-minimo">{t.minimo}</label>
          <select id="pedir-minimo" className="entrada entrada-corta" value={minimoElegido} data-prueba="pedir-minimo"
            onChange={(e) => setMinimo(Number(e.target.value))}>
            {Array.from({ length: total }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{t.minimoOpcion(n, total)}</option>)}
          </select>
        </div>
      )}

      <Fallas textos={fallas} prueba="pedir-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="pedir-guardar">{abiertas > 0 ? t.sumar : t.guardar}</button>
        {alCancelar && <button type="button" className="boton" onClick={alCancelar}>{textos.cancelar}</button>}
      </div>
    </form>
  );
}
