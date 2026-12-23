import { useEffect, useState } from 'react';
import { COLORES_DE_NOTA, type ColorDeNota, type Nota, type Notas as Datos, type ResultadoConvertirNota } from '../../compartido/tipos';
import { mostrarEn, sumarDias, sumarMinutos } from '../../dominio/fechas';
import { textoPlano } from '../../dominio/texto';
import { consultar, nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { Icono } from '../componentes/Iconos';
import { cuando, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.notas;

export function Colores({ valor, alElegir, prefijo }: { valor: ColorDeNota; alElegir: (c: ColorDeNota) => void; prefijo: string }) {
  return (
    <fieldset className="colores">
      <legend className="oculto-visual">{t.color}</legend>
      {COLORES_DE_NOTA.map((c) => (
        <label key={c} className={`color color-${c}${valor === c ? ' color-elegido' : ''}`} title={t.colores[c]}>
          <input type="radio" name={`${prefijo}-color`} value={c} checked={valor === c} onChange={() => alElegir(c)} data-prueba={`${prefijo}-color-${c}`} />
          <span className="oculto-visual">{t.colores[c]}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Para escribir una nota nueva. Ctrl + Enter la guarda. */
function Redactor() {
  const [texto, setTexto] = useState('');
  const [color, setColor] = useState<ColorDeNota>('amarillo');
  const [fijada, setFijada] = useState(false);
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    if (texto.trim() === '') { setFallas([t.falta]); return; }
    const r = await ordenar('guardarNota', operacionId, { texto, color, fijada });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setTexto(''); setFijada(false); setFallas([]);
  }
  return (
    <form className={`redactor nota-${color}`} onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <label className="oculto-visual" htmlFor="nota-texto">{t.nueva}</label>
      <textarea id="nota-texto" className="redactor-texto" rows={2} value={texto} maxLength={2000} placeholder={t.ejemplo} data-prueba="nota-texto"
        onChange={(e) => { setTexto(e.target.value); setFallas([]); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void guardar(); } }} />
      <div className="redactor-pie">
        <Colores valor={color} alElegir={setColor} prefijo="nota" />
        <label className="casilla casilla-corta">
          <input type="checkbox" checked={fijada} onChange={(e) => setFijada(e.target.checked)} data-prueba="nota-fijar" />
          <span>{t.fijar}</span>
        </label>
        <span className="tenue sin-margen redactor-ayuda">{t.atajo}</span>
        <button type="submit" className="boton boton-principal" data-prueba="nota-guardar">{t.guardar}</button>
      </div>
      <Fallas textos={fallas} prueba="notas-fallas" />
    </form>
  );
}

function Tarjeta({ n, datos, alAbrir, alAvisar }: { n: Nota; datos: Datos; alAbrir: (fichaId: string) => void; alAvisar: (texto: string, fichaId?: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(n.texto);
  const [color, setColor] = useState(n.color);
  const [menu, setMenu] = useState(false);
  const [fallas, setFallas] = useState<string[]>([]);
  const archivada = n.archivadaEn !== null;
  const falla = (r: { codigo: string; detalle?: unknown }): void => setFallas(r.codigo === 'CONFLICTO_VERSION' ? [t.cambio] : textosDeFalla(r.codigo, r.detalle));

  async function guardar(cambio: { texto?: string; color?: ColorDeNota; fijada?: boolean }): Promise<boolean> {
    const r = await ordenar('guardarNota', nuevoId(), { notaId: n.id, version: n.version, texto: n.texto, ...cambio });
    if (!r.ok) { falla(r); return false; }
    setFallas([]); return true;
  }
  async function archivar(si: boolean): Promise<void> {
    const r = await ordenar('archivarNota', nuevoId(), { notaId: n.id, version: n.version, archivada: si });
    if (!r.ok) falla(r); else alAvisar(si ? t.seArchivo : t.seRestauro);
  }
  async function convertir(para?: (m: Datos) => { dia: string; hora: string }): Promise<void> {
    setMenu(false);
    // La hora se pregunta en este momento: la pantalla pudo llevar horas abierta.
    let recordar: { dia: string; hora: string } | undefined;
    if (para) { const m = await consultar<Datos>('notas', { archivadas: false }); recordar = para(m.ok ? m.datos : datos); }
    const r = await ordenar<ResultadoConvertirNota>('convertirNota', nuevoId(), { notaId: n.id, version: n.version, ...(recordar ? { recordar } : {}) });
    if (!r.ok) falla(r); else alAvisar(t.seConvirtio(numeroDeFicha(r.datos.numero)), r.datos.fichaId);
  }
  const enUnaHora = (m: Datos): { dia: string; hora: string } => { const l = mostrarEn(sumarMinutos(m.ahora, 60), m.zona); return { dia: l.slice(0, 10), hora: l.slice(11, 16) }; };

  return (
    <li className={`nota nota-${editando ? color : n.color}${n.fijada ? ' nota-fijada' : ''}${archivada ? ' nota-archivada' : ''}`} data-prueba="nota" data-color={n.color} data-fijada={n.fijada}>
      {editando ? (
        <form className="nota-edicion" onSubmit={(e) => { e.preventDefault(); if (texto.trim() === '') { setFallas([t.falta]); return; } void guardar({ texto, color }).then((ok) => { if (ok) setEditando(false); }); }}>
          <label className="oculto-visual" htmlFor={`nota-${n.id}`}>{t.texto}</label>
          <textarea id={`nota-${n.id}`} className="redactor-texto" rows={4} value={texto} maxLength={2000} autoFocus data-prueba="nota-editar-texto"
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditando(false); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit(); }} />
          <Colores valor={color} alElegir={setColor} prefijo={`n-${n.id}`} />
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="nota-editar-guardar">{textos.configuracion.guardar}</button>
            <button type="button" className="boton" onClick={() => setEditando(false)}>{textos.cancelar}</button>
          </div>
        </form>
      ) : (
        <>
          {n.fijada && <span className="nota-alfiler" title={t.fijada}><Icono nombre="alfiler" tamano={15} /></span>}
          <button type="button" className="nota-texto" disabled={archivada} title={archivada ? undefined : t.editar} data-prueba="nota-abrir"
            onClick={() => { setTexto(n.texto); setColor(n.color); setEditando(true); }}>{n.texto}</button>
          {n.ficha && (
            <button type="button" className={`nota-ficha${n.ficha.cerrada ? ' nota-ficha-cerrada' : ''}`} data-prueba="nota-ficha" onClick={() => alAbrir(n.ficha!.id)} title={n.ficha.texto}>
              <strong>{numeroDeFicha(n.ficha.numero)}</strong> {n.ficha.texto}
            </button>
          )}
          <div className="nota-pie">
            <time className="nota-fecha" dateTime={n.actualizadaEn}>{cuando(archivada ? n.archivadaEn! : n.actualizadaEn, datos)}</time>
            {archivada ? (
              <button type="button" className="nota-accion" data-prueba="nota-restaurar" onClick={() => void archivar(false)}>{t.restaurar}</button>
            ) : (
              <>
                <button type="button" className="nota-accion nota-icono" aria-pressed={n.fijada} title={n.fijada ? t.soltar : t.fijar} aria-label={n.fijada ? t.soltar : t.fijar}
                  data-prueba="nota-fijar-boton" onClick={() => void guardar({ fijada: !n.fijada })}><Icono nombre="alfiler" tamano={15} /></button>
                {!n.ficha && (
                  <button type="button" className="nota-accion nota-icono" aria-expanded={menu} title={t.convertir} aria-label={t.convertir}
                    data-prueba="nota-convertir" onClick={() => setMenu((m) => !m)}><Icono nombre="rayo" tamano={15} /></button>
                )}
                <button type="button" className="nota-accion nota-icono" title={t.archivar} aria-label={t.archivar} data-prueba="nota-archivar" onClick={() => void archivar(true)}><Icono nombre="cerradas" tamano={15} /></button>
              </>
            )}
          </div>
          {menu && (
            <div className="nota-menu" data-prueba="nota-menu">
              <span className="etiqueta-fuerte">{t.convertirTitulo}</span>
              <button type="button" className="boton" data-prueba="nota-a-pendiente" onClick={() => void convertir()}>{t.aPendiente}</button>
              <button type="button" className="boton" data-prueba="nota-recordar-hora" onClick={() => void convertir(enUnaHora)}>{t.recordarEnUnaHora}</button>
              <button type="button" className="boton" data-prueba="nota-recordar-manana" onClick={() => void convertir((m) => ({ dia: sumarDias(m.hoy, 1), hora: '09:00' }))}>{t.recordarManana}</button>
            </div>
          )}
        </>
      )}
      <Fallas textos={fallas} prueba="nota-fallas" />
    </li>
  );
}

/**
 * Notas: papelitos de colores para lo que no es un pendiente (un dato, una idea, un telefono).
 * Se fijan, se ligan a una ficha o se convierten en pendiente. No se borran: se archivan.
 */
export function Notas({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const [archivadas, setArchivadas] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [aviso, setAviso] = useState<{ texto: string; fichaId?: string } | null>(null);
  const { datos, codigo, recargar } = useConsulta<Datos>('notas', { archivadas });
  useEffect(() => { const reloj = setInterval(recargar, 60_000); return () => clearInterval(reloj); }, [recargar]);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  const palabras = textoPlano(buscar).split(/\s+/).filter(Boolean);
  const visibles = datos.notas.filter((n) => palabras.every((p) => textoPlano(`${n.texto} ${n.ficha ? numeroDeFicha(n.ficha.numero) : ''}`).includes(p)));

  return (
    <>
      <div className="cabeza-ficha">
        <h1 className="titulo-pantalla" data-prueba="titulo-notas">{t.titulo}</h1>
        <span className="tenue sin-margen" data-prueba="notas-cuenta">{t.cuenta(datos.activas)}</span>
      </div>
      <p className="ayuda">{t.ayuda}</p>

      {!archivadas && <Redactor />}

      <div className="bitacora-filtros">
        <fieldset className="chips">
          <legend className="oculto-visual">{t.ver}</legend>
          {[false, true].map((a) => (
            <label key={String(a)} className={`chip${archivadas === a ? ' chip-activo' : ''}`} data-prueba={a ? 'notas-archivadas' : 'notas-activas'}>
              <input type="radio" name="grupo-notas" checked={archivadas === a} onChange={() => { setArchivadas(a); setAviso(null); }} />
              {a ? t.archivadas(datos.archivadas) : t.aLaVista(datos.activas)}
            </label>
          ))}
        </fieldset>
        <label className="oculto-visual" htmlFor="notas-buscar">{t.buscar}</label>
        <input id="notas-buscar" className="entrada" type="search" value={buscar} placeholder={t.buscar} maxLength={200} autoComplete="off"
          data-prueba="notas-buscar" onChange={(e) => setBuscar(e.target.value)} />
      </div>

      {aviso && (
        <div className="franja franja-verde" role="status" data-prueba="notas-aviso">
          <span>{aviso.texto}</span>
          {aviso.fichaId && <button type="button" className="boton" data-prueba="notas-aviso-abrir" onClick={() => alAbrir(aviso.fichaId!)}>{t.abrirPendiente}</button>}
        </div>
      )}
      {datos.notas.length === 0 && <p className="vacio" data-prueba="notas-vacio">{archivadas ? t.sinArchivadas : t.vacio}</p>}
      {datos.notas.length > 0 && visibles.length === 0 && <p className="vacio vacio-busqueda" data-prueba="notas-nada">{t.nada}</p>}
      {datos.notas.length < (archivadas ? datos.archivadas : datos.activas) && <p className="ayuda" data-prueba="notas-tope">{t.tope(datos.notas.length)}</p>}
      <ul className="tablero-notas" data-prueba="notas">
        {visibles.map((n) => <Tarjeta key={`${n.id}-${n.version}`} n={n} datos={datos} alAbrir={alAbrir} alAvisar={(texto, fichaId) => setAviso({ texto, ...(fichaId ? { fichaId } : {}) })} />)}
      </ul>
    </>
  );
}
