import { useEffect, useState } from 'react';
import type { DetalleFicha, FichaResumen, VinculoDeFicha } from '../../compartido/tipos';
import { consultar, ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { Fallas } from '../componentes/Fallas';
import { cuando, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.bloqueo;
const td = textos.dependencias;
const CERRADOS = ['completada', 'cancelada'];

/**
 * «Algo lo impide» (R02, 6.3): que la detiene, quien puede resolverlo y cuando se vuelve a revisar.
 * Lo usan la Bandeja (tecla 3), las acciones de la ficha y la tarjeta del bloqueo para cambiarlo.
 */
export function FormaDeBloqueo({ fichaId, version, numero, hoy, inicial, enfocar, alGuardar, alCancelar }: {
  fichaId: string; version: number; numero: number; hoy: string; inicial?: { causa: string; responsable: string };
  enfocar?: boolean; alGuardar: () => void; alCancelar?: () => void;
}) {
  const [causa, setCausa] = useState(inicial?.causa ?? '');
  const [responsable, setResponsable] = useState(inicial?.responsable ?? '');
  const [revision, setRevision] = useState<Cuando>({ dia: '', hora: '' });
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();

  async function guardar(): Promise<void> {
    if (ocupado) return;
    // Un dia sin hora (o al reves) no es una fecha: se dice aqui, antes de enviar.
    if ((revision.dia === '') !== (revision.hora === '')) { setFallas([textos.recordatorio.falta]); return; }
    setOcupado(true);
    const r = await ordenar('bloquear', operacionId, {
      fichaId, version, causa, responsable, ...(revision.dia && revision.hora ? { revision } : {}),
    });
    setOcupado(false);
    if (seGuardoOSeGasto(r)) renovar();
    // Aqui la fecha que falta es la de revisar el bloqueo, no la de volver a preguntarle a alguien.
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle).map((x) => (x === textoDeError('FALTA_REVISION') ? t.faltaRevision : x))); return; }
    setFallas([]);
    alGuardar();
  }

  return (
    <form className="formulario" data-prueba="forma-bloqueo" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <strong>{inicial ? t.formaCambiar(numeroDeFicha(numero)) : t.forma(numeroDeFicha(numero))}</strong>
      <div className="campo">
        <label htmlFor={`bloqueo-causa-${fichaId}`}>{t.causa}</label>
        <input id={`bloqueo-causa-${fichaId}`} className="entrada" value={causa} maxLength={500} autoFocus={enfocar} placeholder={t.causaEjemplo}
          data-prueba="bloqueo-causa" onChange={(e) => setCausa(e.target.value)} />
      </div>
      <div className="campo">
        <label htmlFor={`bloqueo-responsable-${fichaId}`}>{t.responsable}</label>
        <input id={`bloqueo-responsable-${fichaId}`} className="entrada" value={responsable} maxLength={500} placeholder={t.responsableEjemplo}
          data-prueba="bloqueo-responsable" onChange={(e) => setResponsable(e.target.value)} />
      </div>
      <fieldset className="grupo-campos">
        <legend>{t.revision}</legend>
        <ElegirCuando id="bloqueo-revision" valor={revision} hoy={hoy} alCambiar={setRevision} />
      </fieldset>
      <Fallas textos={fallas} prueba="bloqueo-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="bloqueo-guardar">{inicial ? t.actualizar : t.guardar}</button>
        {alCancelar && <button type="button" className="boton" onClick={alCancelar}>{textos.cancelar}</button>}
      </div>
    </form>
  );
}

/** Tarjeta de una ficha Bloqueada: que la detiene, quien lo resuelve y cuando se revisa. Si lo que esperaba ya quedo, lo dice. */
export function Bloqueo({ d }: { d: DetalleFicha }) {
  const [editando, setEditando] = useState(false);
  const b = d.bloqueo;
  useEffect(() => { setEditando(false); }, [d.ficha.id, d.ficha.estado]);
  if (!b) return null;
  const quedaron = d.dependencias.previas.filter((p) => p.liberadaEn !== null && (b.desde === null || p.liberadaEn >= b.desde));
  return (
    <section className="tarjeta tarjeta-bloqueo" aria-labelledby="titulo-bloqueo" data-prueba="bloqueo">
      <h2 id="titulo-bloqueo">{t.titulo}</h2>
      {b.reanudar && (
        <div className="franja franja-verde" role="status" data-prueba="bloqueo-reanudar">
          <span>{t.reanudar(quedaron.map((p) => numeroDeFicha(p.numero)).join(', '))}</span>
        </div>
      )}
      <p className="bloqueo-causa" data-prueba="bloqueo-causa-vista">{b.causa}</p>
      <dl className="datos-acerca">
        <dt>{t.loResuelve}</dt><dd data-prueba="bloqueo-responsable-vista">{b.responsable}</dd>
        <dt>{t.revisar}</dt>
        <dd data-prueba="bloqueo-revisar">
          {b.revisarEn ? cuando(b.revisarEn, d) : textos.historial.vacio}
          {b.exigible && <span className="marca marca-rojo"> {t.tocaRevisar}</span>}
        </dd>
      </dl>
      <p className="tenue sin-margen">{t.comoSalir}</p>
      {!editando && <div className="botones"><button type="button" className="boton" onClick={() => setEditando(true)} data-prueba="bloqueo-cambiar">{t.cambiar}</button></div>}
      {editando && (
        <FormaDeBloqueo fichaId={d.ficha.id} version={d.ficha.version} numero={d.ficha.numero} hoy={d.hoy} enfocar
          inicial={{ causa: b.causa, responsable: b.responsable }} alGuardar={() => setEditando(false)} alCancelar={() => setEditando(false)} />
      )}
    </section>
  );
}

/** «P-002 ya depende de P-001»: el vinculo que impide ligar al reves (T13: mostrar el vinculo existente). */
function cadenaEnPalabras(detalle: unknown): string | null {
  const cadena = (detalle as { cadena?: { numero: number }[] } | undefined)?.cadena;
  if (!Array.isArray(cadena) || cadena.length === 0) return null;
  const n = cadena.map((c) => numeroDeFicha(c.numero));
  if (n.length === 1) return td.propia;
  return `${td.yaDepende(n[0]!, n[1]!)}${n.slice(2).map((x) => td.queDepende(x)).join('')}.`;
}

function Renglon({ v, cerrada, alAbrir, alQuitar }: { v: VinculoDeFicha; cerrada: boolean; alAbrir: (id: string) => void; alQuitar?: () => void }) {
  const quedo = v.liberadaEn !== null;
  return (
    <li className="vinculo-ficha" data-prueba="vinculo-ficha" data-numero={v.numero} data-libre={quedo ? 'si' : 'no'}>
      <div className="renglon-cabeza">
        <strong>{numeroDeFicha(v.numero)}</strong>
        <span className={`marca ${quedo ? (v.estado === 'cancelada' ? 'marca-rojo' : 'marca-verde') : 'marca-ambar'}`}>
          {cerrada ? td.libre : !quedo ? textos.estados[v.estado] : v.estado === 'cancelada' ? td.cancelada : td.quedo}
        </span>
      </div>
      <div className="vinculo-texto">{v.texto}</div>
      {v.condicion && <div className="tenue sin-margen">{td.necesita}: {v.condicion}</div>}
      <div className="botones">
        <button type="button" className="boton" onClick={() => alAbrir(v.fichaId)} data-prueba="vinculo-abrir">{td.abrir}</button>
        {alQuitar && !quedo && <button type="button" className="boton boton-discreto" onClick={alQuitar} data-prueba="vinculo-quitar">{td.quitar}</button>}
      </div>
    </li>
  );
}

/**
 * Fichas ligadas (14.2): de cuales depende esta y cuales dependen de ella. Ligar no cambia el estado;
 * cuando la previa se cierra, AXIOM propone reanudar. Los circulos se rechazan diciendo que vinculo ya existe (T13).
 */
export function Dependencias({ d, alAbrir }: { d: DetalleFicha; alAbrir: (fichaId: string) => void }) {
  const { previas, siguientes } = d.dependencias;
  const cerrada = CERRADOS.includes(d.ficha.estado);
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<{ de: string; fichas: FichaResumen[] } | null>(null);
  const [elegida, setElegida] = useState<FichaResumen | null>(null);
  const [condicion, setCondicion] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const cerrar = (): void => { setAbierto(false); setTexto(''); setResultados(null); setElegida(null); setCondicion(''); setFallas([]); };
  useEffect(cerrar, [d.ficha.id]);

  useEffect(() => {
    if (texto.trim() === '') { setResultados(null); return undefined; }
    let vigente = true;
    const espera = setTimeout(() => {
      void consultar<FichaResumen[]>('buscar', { texto, exacto: false }).then((r) => {
        if (!vigente) return;
        setResultados({ de: texto, fichas: r.ok ? r.datos : [] });
        if (!r.ok) setFallas([textoDeError(r.codigo)]);
      });
    }, 150);
    return () => { vigente = false; clearTimeout(espera); };
  }, [texto]);

  const yaLigadas = new Set(previas.filter((p) => p.liberadaEn === null).map((p) => p.fichaId));
  const candidatas = (resultados?.fichas ?? []).filter((f) => f.id !== d.ficha.id && !CERRADOS.includes(f.estado) && !yaLigadas.has(f.id)).slice(0, 6);

  async function enviar(nombre: 'agregarDependencia' | 'quitarDependencia', previaId: string): Promise<void> {
    const r = await ordenar(nombre, operacionId, { fichaId: d.ficha.id, previaId, ...(nombre === 'agregarDependencia' && condicion.trim() ? { condicion } : {}) });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) {
      const cadena = r.codigo === 'DEPENDENCIA_CIRCULAR' ? cadenaEnPalabras(r.detalle) : null;
      setFallas([...textosDeFalla(r.codigo, r.detalle), ...(cadena ? [cadena] : [])]);
      return;
    }
    cerrar();
  }

  if (cerrada && previas.length === 0 && siguientes.length === 0) return null;
  return (
    <section className="tarjeta" aria-labelledby="titulo-dependencias" data-prueba="dependencias">
      <h2 id="titulo-dependencias">{td.titulo}</h2>
      {previas.length === 0 && siguientes.length === 0 && !abierto && <p className="tenue sin-margen">{td.ayuda}</p>}
      {previas.length > 0 && (
        <>
          <h3 className="subtitulo">{td.previas}</h3>
          <ul className="lista-vinculos" data-prueba="dependencias-previas">
            {previas.map((p) => <Renglon key={p.fichaId} v={p} cerrada={false} alAbrir={alAbrir} {...(cerrada ? {} : { alQuitar: () => void enviar('quitarDependencia', p.fichaId) })} />)}
          </ul>
        </>
      )}
      {siguientes.length > 0 && (
        <>
          <h3 className="subtitulo">{cerrada ? td.liberadas : td.siguientes}</h3>
          <ul className="lista-vinculos" data-prueba="dependencias-siguientes">
            {siguientes.map((s) => <Renglon key={s.fichaId} v={s} cerrada={cerrada} alAbrir={alAbrir} />)}
          </ul>
        </>
      )}
      {!cerrada && !abierto && (
        <div className="botones"><button type="button" className="boton" onClick={() => setAbierto(true)} data-prueba="dependencia-agregar">{td.agregar}</button></div>
      )}
      {abierto && (
        <form className="formulario" data-prueba="forma-dependencia" onSubmit={(e) => { e.preventDefault(); if (elegida) void enviar('agregarDependencia', elegida.id); else setFallas([td.faltaElegir]); }}>
          {!elegida && (
            <div className="campo">
              <label htmlFor="dependencia-buscar">{td.buscar}</label>
              <input id="dependencia-buscar" className="entrada" type="search" value={texto} autoFocus autoComplete="off" placeholder={td.buscarEjemplo}
                data-prueba="dependencia-buscar" onChange={(e) => { setTexto(e.target.value); setFallas([]); }} />
              {resultados && resultados.de === texto && (
                <ul className="lista-vinculos" data-prueba="dependencia-resultados">
                  {candidatas.length === 0 && <li className="tenue sin-margen" data-prueba="dependencia-nada">{td.nada}</li>}
                  {candidatas.map((f) => (
                    <li key={f.id}>
                      <button type="button" className="renglon" data-prueba={`dependencia-elegir-${f.numero}`} onClick={() => { setElegida(f); setFallas([]); }}>
                        <span className="renglon-cabeza"><strong>{numeroDeFicha(f.numero)}</strong><span className="marca">{textos.estados[f.estado]}</span></span>
                        <span>{f.titulo ?? f.texto}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {elegida && (
            <>
              <p className="sin-margen" data-prueba="dependencia-elegida">
                <strong>{td.elegida(numeroDeFicha(elegida.numero))}</strong> · {elegida.titulo ?? elegida.texto}{' '}
                <button type="button" className="enlace" onClick={() => { setElegida(null); setFallas([]); }}>{td.otra}</button>
              </p>
              <div className="campo">
                <label htmlFor="dependencia-condicion">{td.condicion}</label>
                <input id="dependencia-condicion" className="entrada" value={condicion} maxLength={500} autoFocus placeholder={td.condicionEjemplo}
                  data-prueba="dependencia-condicion" onChange={(e) => setCondicion(e.target.value)} />
              </div>
            </>
          )}
          <Fallas textos={fallas} prueba="dependencia-fallas" />
          <div className="botones">
            <button type="submit" className="boton boton-principal" disabled={!elegida} data-prueba="dependencia-ligar">{td.ligar}</button>
            <button type="button" className="boton" onClick={cerrar}>{textos.cancelar}</button>
          </div>
        </form>
      )}
      {!abierto && <Fallas textos={fallas} prueba="dependencia-fallas" />}
    </section>
  );
}
