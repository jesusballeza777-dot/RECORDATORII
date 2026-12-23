import { useState } from 'react';
import { TIPOS_DE_PROVEEDOR, type GrupoDeFichas, type ListaDeFichas, type ResultadoVista } from '../../compartido/tipos';
import { ETAPAS } from '../../dominio/expediente';
import {
  CAMPOS_DE_FILTRO, ESTADOS_DE_FILTRO, FECHAS_DE_FILTRO, LARGO_DE_NOMBRE_DE_VISTA, TAREAS_DE_FILTRO, cuantosFiltros, cumpleFiltro, filtroLimpio, mismoFiltro,
  type CampoDeFiltro, type FiltroDeFichas,
} from '../../dominio/filtros';
import { nuevoId, ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { textoDeError, textos } from '../textos';

const t = textos.filtros;
interface Opcion { valor: string; texto: string }

/** Las opciones de cada filtro para esta lista: solo lo que hay en ella (más lo que ya está puesto, para que siempre se vea). */
function opcionesDe(grupo: GrupoDeFichas, datos: ListaDeFichas, filtro: FiltroDeFichas): Record<CampoDeFiltro, Opcion[]> {
  const f = datos.filtros, fichas = Object.values(f.porFicha);
  const hay = (campo: 'etapaClave' | 'estado' | 'tipoDeProveedor', v: string): boolean => fichas.some((x) => x[campo] === v);
  const conPuesto = (lista: Opcion[], puesto: string | undefined): Opcion[] => (puesto && !lista.some((o) => o.valor === puesto) ? [...lista, { valor: puesto, texto: t.yaNoEsta }] : lista);
  const con360 = fichas.some((x) => x.tarea360 !== null);
  return {
    proveedorId: conPuesto(f.proveedores.map((p) => ({ valor: p.id, texto: p.nombre })), filtro.proveedorId),
    tipo: TIPOS_DE_PROVEEDOR.filter((x) => hay('tipoDeProveedor', x) || filtro.tipo === x).map((x) => ({ valor: x, texto: textos.proveedores.tipos[x] })),
    tallerId: conPuesto(f.talleres.map((x) => ({ valor: x.id, texto: x.nombre })), filtro.tallerId),
    estado: ESTADOS_DE_FILTRO[grupo].filter((e) => hay('estado', e) || filtro.estado === e).map((e) => ({ valor: e, texto: textos.estados[e] })),
    etapa: ETAPAS.filter((e) => hay('etapaClave', e) || filtro.etapa === e).map((e) => ({ valor: e, texto: textos.proveedores.etapas.claves[e] })),
    personaId: conPuesto(f.personas.map((p) => ({ valor: p.id, texto: p.nombre })), filtro.personaId),
    fecha: FECHAS_DE_FILTRO[grupo].map((x) => ({ valor: x, texto: t.fechas[x] })),
    tarea360: con360 || filtro.tarea360 ? TAREAS_DE_FILTRO.filter((x) => grupo === 'abiertas' || x !== 'sin_folio').map((x) => ({ valor: x, texto: t.tareas[x] })) : [],
  };
}

/** true si esa ficha de la lista pasa el filtro. */
export function pasaElFiltro(datos: ListaDeFichas, fichaId: string, filtro: FiltroDeFichas): boolean {
  const x = datos.filtros.porFicha[fichaId];
  return x === undefined || cumpleFiltro(x, filtro, datos.hoy);
}

/**
 * Filtros de Pendientes y Archivo (H03.9): proveedor, tipo, taller, estado, etapa, persona y fecha; vistas guardadas.
 * El filtro activo siempre se ve: una franja con cada filtro puesto, cuántas fichas pasan y cómo quitarlo.
 */
export function FiltrosDeFichas({ grupo, datos, filtro, alCambiar }: { grupo: GrupoDeFichas; datos: ListaDeFichas; filtro: FiltroDeFichas; alCambiar: (f: FiltroDeFichas) => void }) {
  const [nombrando, setNombrando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [falla, setFalla] = useState('');
  const [porQuitar, setPorQuitar] = useState<string | null>(null);
  const [operacionId, renovar] = useOperacionId();
  const opciones = opcionesDe(grupo, datos, filtro);
  const puestos = cuantosFiltros(filtro);
  const pasan = datos.fichas.filter((f) => pasaElFiltro(datos, f.id, filtro)).length;
  const sinFolio = grupo === 'abiertas' ? Object.values(datos.filtros.porFicha).filter((x) => x.tarea360 !== null && !x.tarea360.folio).length : 0;
  const solo360 = mismoFiltro(filtro, { tarea360: 'sin_folio' });
  const vistaActiva = datos.filtros.vistas.find((v) => mismoFiltro(v.filtro, filtro)) ?? null;
  const cambiar = (campo: CampoDeFiltro, valor: string): void => { setFalla(''); setNombrando(false); alCambiar(filtroLimpio({ ...filtro, [campo]: valor })); };
  const textoDe = (campo: CampoDeFiltro): string => opciones[campo].find((o) => o.valor === filtro[campo])?.texto ?? t.yaNoEsta;
  const conCampos = CAMPOS_DE_FILTRO.filter((c) => opciones[c].length > 0);
  const nombreDe = (campo: CampoDeFiltro): string => (campo === 'fecha' ? t.fechaDe[grupo] : t.campos[campo]);
  const hayAtajos = sinFolio > 0 || solo360 || datos.filtros.vistas.length > 0;

  async function guardarVista(): Promise<void> {
    const r = await ordenar<ResultadoVista>('guardarVista', operacionId, { nombre, grupo, filtro });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFalla(textoDeError(r.codigo)); return; }
    setNombrando(false); setNombre(''); setFalla('');
  }
  async function quitarVista(vistaId: string): Promise<void> {
    const r = await ordenar<ResultadoVista>('quitarVista', nuevoId(), { vistaId });
    setPorQuitar(null);
    if (!r.ok) setFalla(textoDeError(r.codigo));
  }

  if (datos.fichas.length === 0 && puestos === 0 && !hayAtajos) return null;
  return (
    <div className="filtros" data-prueba="filtros">
      {hayAtajos && (
        <div className="chips" role="group" aria-label={t.vistas} data-prueba="filtros-fichas">
          <button type="button" className={`chip${puestos === 0 ? ' chip-activo' : ''}`} aria-pressed={puestos === 0} onClick={() => alCambiar({})} data-prueba="filtro-todas">{textos.tarea360.filtroTodas}</button>
          {(sinFolio > 0 || solo360) && (
            <button type="button" className={`chip${solo360 ? ' chip-activo' : ''}`} aria-pressed={solo360} onClick={() => alCambiar({ tarea360: 'sin_folio' })} data-prueba="filtro-360">{textos.tarea360.filtro(sinFolio)}</button>
          )}
          {datos.filtros.vistas.length > 0 && <span className="filtros-rotulo">{t.vistasRotulo}</span>}
          {datos.filtros.vistas.map((v, i) => (
            <span key={v.id} className="vista-guardada">
              <button type="button" className={`chip${vistaActiva?.id === v.id ? ' chip-activo' : ''}`} aria-pressed={vistaActiva?.id === v.id} title={t.usarVista(v.nombre)}
                onClick={() => { setFalla(''); alCambiar(v.filtro); }} data-prueba={`vista-${i + 1}`}>{v.nombre}</button>
              {porQuitar === v.id ? (
                <>
                  <button type="button" className="boton-enlace" data-prueba={`vista-si-quitar-${i + 1}`} onClick={() => void quitarVista(v.id)}>{t.siQuitar}</button>
                  <button type="button" className="boton-enlace" onClick={() => setPorQuitar(null)}>{t.noQuitar}</button>
                </>
              ) : <button type="button" className="chip-quitar" aria-label={t.quitarVista(v.nombre)} title={t.quitarVista(v.nombre)} data-prueba={`vista-quitar-${i + 1}`} onClick={() => setPorQuitar(v.id)}>×</button>}
            </span>
          ))}
        </div>
      )}

      {conCampos.length > 0 && (
        <div className="filtros-campos" role="group" aria-label={t.titulo} data-prueba="filtros-campos">
          {conCampos.map((campo) => (
            <label key={campo} className={`filtro-campo${filtro[campo] ? ' filtro-puesto' : ''}`}>
              <span>{nombreDe(campo)}</span>
              <select className="entrada" value={filtro[campo] ?? ''} onChange={(e) => cambiar(campo, e.target.value)} data-prueba={`filtro-${campo}`}>
                <option value="">{t.cualquiera[campo]}</option>
                {opciones[campo].map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}

      {puestos > 0 && (
        <div className="filtro-activo" role="status" data-prueba="filtro-activo">
          <strong>{t.activo}</strong>
          {CAMPOS_DE_FILTRO.filter((c) => filtro[c]).map((campo) => (
            <span key={campo} className="filtro-ficha" data-prueba={`activo-${campo}`}>
              {nombreDe(campo)}: <strong>{textoDe(campo)}</strong>
              <button type="button" className="chip-quitar" aria-label={t.quitarUno(nombreDe(campo))} title={t.quitarUno(nombreDe(campo))} data-prueba={`quitar-${campo}`} onClick={() => cambiar(campo, '')}>×</button>
            </span>
          ))}
          <span className="tenue" data-prueba="filtro-cuenta">{t.cuenta(pasan, datos.fichas.length)}</span>
          <button type="button" className="boton-enlace" data-prueba="quitar-filtros" onClick={() => { setFalla(''); setNombrando(false); alCambiar({}); }}>{t.quitarTodos}</button>
          {vistaActiva ? <span className="marca marca-azul" data-prueba="vista-activa">{t.esVista(vistaActiva.nombre)}</span>
            : !solo360 && !nombrando && <button type="button" className="boton-enlace" data-prueba="guardar-vista" onClick={() => { setNombrando(true); setNombre(''); setFalla(''); }}>{t.guardarVista}</button>}
          {nombrando && !vistaActiva && (
            <form className="filtro-nombre" noValidate onSubmit={(e) => { e.preventDefault(); void guardarVista(); }}>
              <input className="entrada" value={nombre} maxLength={LARGO_DE_NOMBRE_DE_VISTA} placeholder={t.nombreEjemplo} aria-label={t.nombre} autoFocus data-prueba="vista-nombre" onChange={(e) => setNombre(e.target.value)} />
              <button type="submit" className="boton boton-chico boton-principal" data-prueba="vista-guardar">{t.guardar}</button>
              <button type="button" className="boton-enlace" onClick={() => { setNombrando(false); setFalla(''); }}>{t.cancelar}</button>
            </form>
          )}
        </div>
      )}
      {falla && <div className="franja franja-roja" role="alert" data-prueba="filtros-falla"><span>{falla}</span></div>}
    </div>
  );
}
