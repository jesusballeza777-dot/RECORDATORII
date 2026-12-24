import { useEffect, useState } from 'react';
import {
  ABASTOS, TIPOS_DE_PROVEEDOR, type Abasto, type CatalogoDeProveedores, type ClaveDeEtapa, type ExpedienteDeProveedor, type ResultadoGuardarProveedor,
  type TipoDeProveedor,
} from '../../compartido/tipos';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { FormaDeContacto } from '../proveedores/FormaDeContacto';
import { PanelDeEtapa } from '../proveedores/PanelDeEtapa';
import { Condiciones, FichasDelProveedor, HistorialDelProveedor, Retroalimentacion } from '../proveedores/PartesDelExpediente';
import { TiraDeEtapas } from '../proveedores/TiraDeEtapas';
import { textoDeError, textos } from '../textos';

const t = textos.proveedores;

/**
 * Expediente del proveedor (11.7): sus seis etapas, sus pendientes, las condiciones vigentes, sus contactos, los talleres
 * que atiende, la retroalimentacion y su historial.
 */
export function Expediente({ proveedorId, etapa = null, volverA, alVolver, alAbrir, alAbrirFicha }: {
  /** volverA: el nombre de la pantalla a la que regresa «‹», cuando no es el catálogo de proveedores. */
  proveedorId: string; etapa?: ClaveDeEtapa | null; volverA?: string | undefined; alVolver: () => void; alAbrir: (proveedorId: string) => void; alAbrirFicha: (fichaId: string) => void;
}) {
  const { datos, codigo } = useConsulta<ExpedienteDeProveedor>('proveedor', { proveedorId });
  // La etapa abierta: la que se eligio en la tira, o aquella sobre la que se solto la tarjeta en el tablero (11.6).
  const [abierta, setAbierta] = useState<ClaveDeEtapa | null>(etapa);
  const volver = <button type="button" className="enlace" data-prueba="expediente-volver" onClick={alVolver}>‹ {volverA ?? t.volver}</button>;
  if (codigo) return <>{volver}<div className="franja franja-roja arriba" role="alert"><span>{textoDeError(codigo)}</span></div></>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const p = datos.proveedor;
  return (
    <div className="detalle" data-prueba="expediente">
      {volver}
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="expediente-nombre">{p.nombre}</h1>
        {!p.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
      </div>
      <p className="tenue sin-margen" data-prueba="expediente-resumen">
        {[p.tipo ? t.tipos[p.tipo] : null, p.abasto ? t.abastos[p.abasto] : null, p.folio360 ? t.folioCon(p.folio360) : t.folioPendiente].filter(Boolean).join(' · ')}
      </p>
      <section className="tarjeta" aria-labelledby="titulo-etapas">
        <h2 id="titulo-etapas">{t.etapas.titulo}</h2>
        <p className="ayuda">{t.etapas.ayuda}</p>
        <TiraDeEtapas etapas={datos.etapas} completa resaltada={abierta} alElegir={(c) => setAbierta(abierta === c ? null : c)} />
        {abierta && <PanelDeEtapa key={abierta} d={datos} clave={abierta} alCerrar={() => setAbierta(null)} />}
      </section>
      <div className="dos-columnas">
        <div className="columna">
          <FichasDelProveedor d={datos} alAbrir={alAbrirFicha} />
          <Condiciones d={datos} />
          <Retroalimentacion d={datos} />
          <Datos d={datos} alAbrir={alAbrir} />
        </div>
        <div className="columna">
          <Contactos d={datos} />
          <Cobertura d={datos} />
          <HistorialDelProveedor d={datos} alAbrir={alAbrirFicha} />
        </div>
      </div>
    </div>
  );
}

function Datos({ d, alAbrir }: { d: ExpedienteDeProveedor; alAbrir: (id: string) => void }) {
  const p = d.proveedor;
  const [nombre, setNombre] = useState(p.nombre);
  const [tipo, setTipo] = useState<TipoDeProveedor | ''>(p.tipo ?? '');
  const [abasto, setAbasto] = useState<Abasto | ''>(p.abasto ?? '');
  const [folio, setFolio] = useState(p.folio360 ?? '');
  const [activo, setActivo] = useState(p.activo);
  const [fallas, setFallas] = useState<string[]>([]);
  const [existente, setExistente] = useState<{ proveedorId: string; nombre: string } | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  // Si el proveedor cambia por fuera (otra version), el formulario muestra lo guardado.
  useEffect(() => {
    setNombre(p.nombre); setTipo(p.tipo ?? ''); setAbasto(p.abasto ?? ''); setFolio(p.folio360 ?? ''); setActivo(p.activo);
  }, [p.id, p.version]);                                              // eslint-disable-line react-hooks/exhaustive-deps

  async function guardar(): Promise<void> {
    setGuardado(false); setExistente(null);
    if (nombre.trim() === '') { setFallas([t.faltaNombre]); return; }
    const r = await ordenar<ResultadoGuardarProveedor>('guardarProveedor', operacionId, {
      proveedorId: p.id, version: p.version, nombre, tipo: tipo || null, abasto: abasto || null, folio360: folio || null, activo,
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) {
      setFallas(r.codigo === 'CONFLICTO_VERSION' ? [t.cambio] : textosDeFalla(r.codigo, r.detalle));
      const x = r.detalle as { proveedorId?: unknown; nombre?: unknown } | undefined;
      if (r.codigo === 'PROVEEDOR_REPETIDO' && typeof x?.proveedorId === 'string' && typeof x.nombre === 'string') setExistente({ proveedorId: x.proveedorId, nombre: x.nombre });
      return;
    }
    setFallas([]); setGuardado(true);
  }
  const cambio = <T,>(fijar: (v: T) => void) => (v: T): void => { fijar(v); setGuardado(false); };

  return (
    <section className="tarjeta" aria-labelledby="titulo-datos-proveedor">
      <h2 id="titulo-datos-proveedor">{t.datos}</h2>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="campo">
          <label htmlFor="exp-nombre">{t.nombre}</label>
          <input id="exp-nombre" className="entrada" value={nombre} maxLength={200} autoComplete="off" data-prueba="exp-nombre"
            onChange={(e) => cambio(setNombre)(e.target.value)} />
        </div>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="exp-tipo">{t.tipo}</label>
            <select id="exp-tipo" className="entrada" value={tipo} data-prueba="exp-tipo" onChange={(e) => cambio(setTipo)(e.target.value as TipoDeProveedor | '')}>
              <option value="">{t.sinDato}</option>
              {TIPOS_DE_PROVEEDOR.map((x) => <option key={x} value={x}>{t.tipos[x]}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="exp-abasto">{t.abasto}</label>
            <select id="exp-abasto" className="entrada" value={abasto} data-prueba="exp-abasto" onChange={(e) => cambio(setAbasto)(e.target.value as Abasto | '')}>
              <option value="">{t.sinDato}</option>
              {ABASTOS.map((x) => <option key={x} value={x}>{t.abastos[x]}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="exp-folio">{t.folio}</label>
            <input id="exp-folio" className="entrada" value={folio} maxLength={100} autoComplete="off" data-prueba="exp-folio"
              onChange={(e) => cambio(setFolio)(e.target.value)} />
          </div>
        </div>
        <label className="casilla">
          <input type="checkbox" checked={activo} data-prueba="exp-activo" onChange={(e) => cambio(setActivo)(e.target.checked)} />
          {t.activo}
        </label>
        <Fallas textos={fallas} prueba="exp-fallas" />
        <div className="botones">
          <button type="submit" className="boton boton-principal" data-prueba="exp-guardar">{t.guardar}</button>
          {existente && <button type="button" className="boton" data-prueba="exp-abrir-existente" onClick={() => alAbrir(existente.proveedorId)}>{t.abrirExistente(existente.nombre)}</button>}
          {guardado && <span className="marca marca-verde" role="status" data-prueba="exp-guardado">{t.guardado}</span>}
        </div>
      </form>
    </section>
  );
}

function Contactos({ d }: { d: ExpedienteDeProveedor }) {
  const tc = t.contactos;
  const [abierta, setAbierta] = useState<string | null>(null);           // 'nueva' o el id del contacto que se edita
  return (
    <section className="tarjeta" aria-labelledby="titulo-contactos">
      <h2 id="titulo-contactos">{tc.titulo}</h2>
      {d.contactos.length === 0 && <p className="tenue" data-prueba="contactos-vacio">{tc.ninguno}</p>}
      <ul className="lista-catalogo" data-prueba="contactos">
        {d.contactos.map((c) => (
          <li key={c.id} data-nombre={c.nombre} className={c.activo ? '' : 'apagado'}>
            <span className="contacto-datos">
              <span><strong>{c.nombre}</strong>{c.puesto && <span className="tenue sin-margen"> · {c.puesto}</span>}</span>
              <span className="tenue sin-margen" data-prueba="contacto-donde">
                {c.medio ? `${textos.medios[c.medio]} · ` : ''}{textos.zonas[c.zona] ?? c.zona}
              </span>
            </span>
            {!c.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
            <button type="button" className="boton-enlace al-final" data-prueba="contacto-editar" onClick={() => setAbierta(c.id)}>{tc.editar}</button>
          </li>
        ))}
      </ul>
      {abierta === null
        ? <div className="botones"><button type="button" className="boton" data-prueba="contacto-agregar" onClick={() => setAbierta('nueva')}>{tc.agregar}</button></div>
        : <FormaDeContacto key={abierta} proveedorId={d.proveedor.id} zonaInicial={d.zona} prefijo="contacto" alTerminar={() => setAbierta(null)}
            {...(abierta === 'nueva' ? {} : { contacto: d.contactos.find((c) => c.id === abierta)! })} />}
      <p className="ayuda arriba">{tc.nota}</p>
    </section>
  );
}

/** Cobertura: una casilla por taller activo. Marcar o desmarcar se guarda al momento. */
function Cobertura({ d }: { d: ExpedienteDeProveedor }) {
  const tt = t.talleres;
  const catalogo = useConsulta<CatalogoDeProveedores>('proveedores').datos;
  const [fallas, setFallas] = useState<string[]>([]);
  const guardados = d.talleres.map((x) => x.id).join(',');
  // La casilla responde al momento; si el guardado falla, vuelve a como estaba y se dice por que.
  const [enCurso, setEnCurso] = useState<Record<string, boolean>>({});
  useEffect(() => { setEnCurso({}); }, [guardados]);
  const atiende = new Set(d.talleres.map((x) => x.id));
  const marcado = (id: string): boolean => enCurso[id] ?? atiende.has(id);
  // Un taller inactivo solo aparece si ya estaba marcado, para poder quitarlo.
  const talleres = (catalogo?.talleres ?? []).filter((x) => x.activo || atiende.has(x.id));

  async function marcar(tallerId: string, vinculado: boolean): Promise<void> {
    setEnCurso((x) => ({ ...x, [tallerId]: vinculado }));
    const r = await ordenar('vincularTaller', nuevoId(), { proveedorId: d.proveedor.id, tallerId, vinculado });
    if (!r.ok) setEnCurso((x) => { const { [tallerId]: _quitado, ...resto } = x; return resto; });
    setFallas(r.ok ? [] : textosDeFalla(r.codigo, r.detalle));
  }
  return (
    <section className="tarjeta" aria-labelledby="titulo-cobertura">
      <h2 id="titulo-cobertura">{tt.atiende}</h2>
      {catalogo && talleres.length === 0 && <p className="tenue" data-prueba="cobertura-vacia">{tt.sinTalleres}</p>}
      <div className="cobertura" data-prueba="cobertura">
        {talleres.map((x) => (
          <label key={x.id} className="casilla" data-nombre={x.nombre}>
            <input type="checkbox" checked={marcado(x.id)} disabled={!d.proveedor.activo && !atiende.has(x.id)}
              onChange={(e) => void marcar(x.id, e.target.checked)} />
            <span>{x.nombre} <span className="tenue sin-margen">· {x.estadoMx}</span></span>
          </label>
        ))}
      </div>
      <Fallas textos={fallas} prueba="cobertura-fallas" />
    </section>
  );
}
