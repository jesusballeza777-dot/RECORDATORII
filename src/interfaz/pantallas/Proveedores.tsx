import { useMemo, useState } from 'react';
import type { CatalogoDeProveedores, ClaveDeEtapa, Contacto, ResultadoGuardarProveedor, Taller } from '../../compartido/tipos';
import { nombreNormalizado, textoPlano } from '../../dominio/texto';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { FormaDeContacto } from '../proveedores/FormaDeContacto';
import { Tablero } from '../proveedores/Tablero';
import { TiraDeEtapas } from '../proveedores/TiraDeEtapas';
import { textoDeError, textos } from '../textos';

const t = textos.proveedores;
type Panel = 'nuevo' | 'lista' | null;
type Ver = 'tablero' | 'lista';
/** Como se vieron la ultima vez en esta sesion: al volver de un expediente se regresa a lo mismo. */
let ultimaVista: Ver = 'tablero';

/**
 * Proveedores: el tablero por etapa (H02.2) o la lista (H02.1), con alta de un nombre, carga pegando una lista,
 * talleres y personas internas.
 */
export function Proveedores({ alAbrir }: { alAbrir: (proveedorId: string, etapa?: ClaveDeEtapa) => void }) {
  const { datos, codigo } = useConsulta<CatalogoDeProveedores>('proveedores');
  const [panel, setPanel] = useState<Panel>(null);
  const [ver, setVer] = useState<Ver>(ultimaVista);
  const elegir = (v: Ver): void => { ultimaVista = v; setVer(v); };
  const [texto, setTexto] = useState('');
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const buscado = textoPlano(texto).trim();
  const visibles = buscado === '' ? datos.proveedores : datos.proveedores.filter((p) => textoPlano(p.nombre).includes(buscado));
  return (
    <>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="titulo-proveedores">{t.titulo}</h1>
        <span className="tenue sin-margen" data-prueba="proveedores-cuenta">{t.cuenta(datos.proveedores.length)}</span>
      </div>
      <div className="barra-catalogo">
        <label className="oculto-visual" htmlFor="prov-buscar">{t.buscar}</label>
        <input id="prov-buscar" className="entrada" type="search" value={texto} placeholder={t.buscar} maxLength={200} autoComplete="off"
          data-prueba="prov-buscar" onChange={(e) => setTexto(e.target.value)} />
        <button type="button" className="boton boton-principal" data-prueba="prov-nuevo" onClick={() => setPanel(panel === 'nuevo' ? null : 'nuevo')}>{t.nuevo}</button>
        <button type="button" className="boton" data-prueba="prov-pegar" onClick={() => setPanel(panel === 'lista' ? null : 'lista')}>{t.pegar}</button>
        {datos.proveedores.length > 0 && (
          <fieldset className="chips al-final">
            <legend className="oculto-visual">{t.vistas.titulo}</legend>
            {(['tablero', 'lista'] as const).map((v) => (
              <label key={v} className={`chip${ver === v ? ' chip-activo' : ''}`} data-prueba={`vista-${v}`}>
                <input type="radio" name="vista-proveedores" checked={ver === v} onChange={() => elegir(v)} />{t.vistas[v]}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {panel === 'nuevo' && <NuevoProveedor alAbrir={alAbrir} alCerrar={() => setPanel(null)} />}
      {panel === 'lista' && <PegarLista catalogo={datos} alCerrar={() => setPanel(null)} />}

      {datos.proveedores.length === 0 && panel === null && <p className="vacio" data-prueba="proveedores-vacio">{t.vacio}</p>}
      {ver === 'tablero' && datos.proveedores.length > 0 && <Tablero buscado={buscado} alAbrir={alAbrir} />}
      {ver === 'lista' && datos.proveedores.length > 0 && visibles.length === 0 && <p className="vacio vacio-busqueda" data-prueba="proveedores-nada">{t.nada}</p>}
      {ver === 'lista' && <ul className="lista-fichas" data-prueba="proveedores-lista">
        {visibles.map((p) => (
          <li key={p.id}>
            <button type="button" className={`renglon${p.activo ? '' : ' renglon-apagado'}`} data-prueba="proveedor" data-nombre={p.nombre} onClick={() => alAbrir(p.id)}>
              <span className="renglon-cabeza">
                <strong>{p.nombre}</strong>
                {p.tipo && <span className="marca marca-azul">{t.tipos[p.tipo]}</span>}
                {p.abasto && <span className="tenue sin-margen">{t.abastos[p.abasto]}</span>}
                {!p.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
                <span className="tenue sin-margen al-final">{t.resumen(p.contactos, p.talleres.length)}</span>
              </span>
              <TiraDeEtapas etapas={p.etapas} />
            </button>
          </li>
        ))}
      </ul>}

      <div className="dos-columnas arriba">
        <Talleres talleres={datos.talleres} />
        <Internos internos={datos.internos} zona={datos.zona} />
      </div>
    </>
  );
}

/** Solo el nombre es obligatorio (9.4). Si ya existe, se ofrece abrir el existente. */
function NuevoProveedor({ alAbrir, alCerrar }: { alAbrir: (id: string) => void; alCerrar: () => void }) {
  const [nombre, setNombre] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [existente, setExistente] = useState<{ proveedorId: string; nombre: string } | null>(null);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    setExistente(null);
    if (nombre.trim() === '') { setFallas([t.faltaNombre]); return; }
    const r = await ordenar<ResultadoGuardarProveedor>('guardarProveedor', operacionId, { nombre });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) {
      setFallas(textosDeFalla(r.codigo, r.detalle));
      const d = r.detalle as { proveedorId?: unknown; nombre?: unknown } | undefined;
      if (r.codigo === 'PROVEEDOR_REPETIDO' && typeof d?.proveedorId === 'string' && typeof d.nombre === 'string') setExistente({ proveedorId: d.proveedorId, nombre: d.nombre });
      return;
    }
    alAbrir(r.datos.proveedorId);                                    // recien creado: se abre para completar lo opcional
  }

  return (
    <section className="tarjeta" aria-label={t.nuevo}>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="campo">
          <label htmlFor="prov-nombre">{t.nombre}</label>
          <input id="prov-nombre" className="entrada" value={nombre} maxLength={200} autoFocus autoComplete="off" placeholder={t.ejemploNombre}
            data-prueba="prov-nombre" onChange={(e) => { setNombre(e.target.value); setFallas([]); setExistente(null); }} />
        </div>
        <Fallas textos={fallas} prueba="prov-fallas" />
        <div className="botones">
          <button type="submit" className="boton boton-principal" data-prueba="prov-crear">{t.crear}</button>
          {existente && <button type="button" className="boton" data-prueba="prov-abrir-existente" onClick={() => alAbrir(existente.proveedorId)}>{t.abrirExistente(existente.nombre)}</button>}
          <button type="button" className="boton" onClick={alCerrar}>{textos.cancelar}</button>
        </div>
      </form>
    </section>
  );
}

/** Carga inicial (H02.1): se pega una lista, se ve antes cuales son nuevos y cuales ya existen, y se agregan los nuevos. */
function PegarLista({ catalogo, alCerrar }: { catalogo: CatalogoDeProveedores; alCerrar: () => void }) {
  const tl = t.lista;
  const [texto, setTexto] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [resultado, setResultado] = useState<string[] | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const renglones = useMemo(() => {
    const existentes = new Set(catalogo.proveedores.map((p) => nombreNormalizado(p.nombre)));
    const vistos = new Set<string>();
    return texto.split('\n').map((x) => x.trim().replace(/\s+/g, ' ')).filter((x) => x !== '').map((nombre) => {
      const n = nombreNormalizado(nombre);
      const estado: 'nuevo' | 'yaExiste' | 'repetido' = existentes.has(n) ? 'yaExiste' : vistos.has(n) ? 'repetido' : 'nuevo';
      vistos.add(n);
      return { nombre, estado };
    });
  }, [texto, catalogo]);
  const nuevos = renglones.filter((r) => r.estado === 'nuevo');

  async function agregar(): Promise<void> {
    if (renglones.length === 0) { setFallas([tl.vacia]); return; }
    setTrabajando(true); setFallas([]);
    const yaExistian = renglones.filter((r) => r.estado === 'yaExiste').map((r) => r.nombre);
    const fallaron: string[] = [];
    let agregados = 0;
    for (const r of nuevos) {
      const x = await ordenar<ResultadoGuardarProveedor>('guardarProveedor', nuevoId(), { nombre: r.nombre });
      if (x.ok) agregados += 1; else if (x.codigo === 'PROVEEDOR_REPETIDO') yaExistian.push(r.nombre); else fallaron.push(r.nombre);
    }
    setTrabajando(false);
    setResultado([
      tl.agregados(agregados),
      ...(yaExistian.length > 0 ? [tl.yaExistian(yaExistian.join(', '))] : []),
      ...(fallaron.length > 0 ? [tl.fallaron(fallaron.join(', '))] : []),
    ]);
    setTexto(fallaron.join('\n'));                                   // lo que no entro se queda para reintentar
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-pegar">
      <h2 id="titulo-pegar">{tl.titulo}</h2>
      <p className="ayuda">{tl.ayuda}</p>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <label className="oculto-visual" htmlFor="prov-lista">{tl.titulo}</label>
        <textarea id="prov-lista" className="entrada" rows={6} value={texto} placeholder={tl.ejemplo} maxLength={20_000} autoFocus
          data-prueba="prov-lista" onChange={(e) => { setTexto(e.target.value); setResultado(null); setFallas([]); }} />
        {renglones.length > 0 && (
          <>
            <ul className="vista-previa" data-prueba="prov-lista-previa">
              {renglones.map((r, i) => (
                <li key={`${i}-${r.nombre}`} data-estado={r.estado}>
                  <span className={`marca ${r.estado === 'nuevo' ? 'marca-verde' : 'marca-ambar'}`}>{tl[r.estado]}</span>
                  <span>{r.nombre}</span>
                </li>
              ))}
            </ul>
            <p className="ayuda" data-prueba="prov-lista-resumen">{tl.resumen(nuevos.length, renglones.length - nuevos.length)}</p>
          </>
        )}
        <Fallas textos={fallas} prueba="prov-lista-fallas" />
        {resultado && <div className="franja franja-verde" role="status" data-prueba="prov-lista-resultado"><ul className="lista-simple">{resultado.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        <div className="botones">
          <button type="submit" className="boton boton-principal" disabled={trabajando || nuevos.length === 0} data-prueba="prov-lista-agregar">{tl.agregar}</button>
          <button type="button" className="boton" onClick={alCerrar}>{textos.cerrar}</button>
        </div>
      </form>
    </section>
  );
}

function Talleres({ talleres }: { talleres: Taller[] }) {
  const tt = t.talleres;
  const [nombre, setNombre] = useState('');
  const [estadoMx, setEstadoMx] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [editando, setEditando] = useState<Taller | null>(null);        // el taller cuyo nombre o estado se corrige
  const [operacionId, renovar] = useOperacionId();

  async function agregar(): Promise<void> {
    if (nombre.trim() === '' || estadoMx === '') { setFallas([tt.falta]); return; }
    // Al corregir no se manda "activo": el taller conserva si esta activo o no.
    const r = await ordenar('guardarTaller', operacionId, { ...(editando ? { tallerId: editando.id } : {}), nombre, estadoMx });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setNombre(''); setFallas([]); if (editando) { setEditando(null); setEstadoMx(''); }
  }
  const editar = (x: Taller | null): void => { setEditando(x); setNombre(x?.nombre ?? ''); setEstadoMx(x?.estadoMx ?? ''); setFallas([]); };
  async function activar(x: Taller, activo: boolean): Promise<void> {
    const r = await ordenar('guardarTaller', nuevoId(), { tallerId: x.id, nombre: x.nombre, estadoMx: x.estadoMx, activo });
    if (!r.ok) setFallas(textosDeFalla(r.codigo, r.detalle));
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-talleres">
      <h2 id="titulo-talleres">{tt.titulo}</h2>
      <p className="ayuda">{tt.ayuda}</p>
      {talleres.length === 0 && <p className="tenue" data-prueba="talleres-vacio">{tt.ninguno}</p>}
      <ul className="lista-catalogo" data-prueba="talleres">
        {talleres.map((x) => (
          <li key={x.id} data-nombre={x.nombre} className={x.activo ? '' : 'apagado'}>
            <strong>{x.nombre}</strong>
            <span className="tenue sin-margen">{x.estadoMx}</span>
            {!x.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
            <button type="button" className="boton-enlace al-final" data-prueba="taller-editar" onClick={() => editar(x)}>{tt.editar}</button>
            <button type="button" className="boton-enlace" data-prueba="taller-activar" onClick={() => void activar(x, !x.activo)}>{x.activo ? tt.desactivar : tt.activar}</button>
          </li>
        ))}
      </ul>
      <form className="formulario forma-catalogo" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        {editando && <p className="etiqueta-fuerte" data-prueba="taller-editando">{tt.editando(editando.nombre)}</p>}
        <div className="fila-campos">
          <div className="campo campo-ancho">
            <label htmlFor="taller-nombre">{tt.nombre}</label>
            <input id="taller-nombre" className="entrada" value={nombre} maxLength={200} autoComplete="off" data-prueba="taller-nombre" onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="taller-estado">{tt.estado}</label>
            <select id="taller-estado" className="entrada" value={estadoMx} data-prueba="taller-estado" onChange={(e) => setEstadoMx(e.target.value)}>
              <option value="">{tt.elegirEstado}</option>
              {textos.estadosMx.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        </div>
        <Fallas textos={fallas} prueba="taller-fallas" />
        <div className="botones">
          <button type="submit" className="boton" data-prueba="taller-agregar">{editando ? tt.guardar : tt.agregar}</button>
          {editando && <button type="button" className="boton" data-prueba="taller-cancelar" onClick={() => editar(null)}>{textos.cancelar}</button>}
        </div>
      </form>
    </section>
  );
}

function Internos({ internos, zona }: { internos: Contacto[]; zona: string }) {
  const ti = t.internos;
  const [abierta, setAbierta] = useState<string | null>(null);           // 'nueva' o el id del contacto que se edita
  return (
    <section className="tarjeta" aria-labelledby="titulo-internos">
      <h2 id="titulo-internos">{ti.titulo}</h2>
      <p className="ayuda">{ti.ayuda}</p>
      {internos.length === 0 && <p className="tenue" data-prueba="internos-vacio">{ti.ninguno}</p>}
      <ul className="lista-catalogo" data-prueba="internos">
        {internos.map((c) => (
          <li key={c.id} data-nombre={c.nombre} className={c.activo ? '' : 'apagado'}>
            <strong>{c.nombre}</strong>
            {c.puesto && <span className="tenue sin-margen">{c.puesto}</span>}
            {!c.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
            <button type="button" className="boton-enlace al-final" data-prueba="interno-editar" onClick={() => setAbierta(c.id)}>{t.contactos.editar}</button>
          </li>
        ))}
      </ul>
      {abierta === null
        ? <div className="botones"><button type="button" className="boton" data-prueba="interno-agregar" onClick={() => setAbierta('nueva')}>{ti.agregar}</button></div>
        : <FormaDeContacto key={abierta} proveedorId={null} zonaInicial={zona} prefijo="interno" alTerminar={() => setAbierta(null)}
            {...(abierta === 'nueva' ? {} : { contacto: internos.find((c) => c.id === abierta)! })} />}
    </section>
  );
}
