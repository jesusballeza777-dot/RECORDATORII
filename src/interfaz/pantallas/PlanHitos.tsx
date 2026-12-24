import { useState } from 'react';
import type { HitoDeObjetivo, Momento, ObjetivoResumen, ResultadoHitos } from '../../compartido/tipos';
import { conUnDecimal } from '../../dominio/credito';
import { aValorDeObjetivo, repartirParejo, valorDeObjetivoEditable } from '../../dominio/plan';
import { nuevoId, ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, diaCorto, textosDeFalla } from '../formato';
import { textos } from '../textos';

const th = textos.plan.hitos, te = th.editor;
const pct = (pb: number | null): string => (pb === null ? textos.plan.objetivos.sinDatos : `${conUnDecimal(pb)}%`);

/**
 * Hitos de un objetivo (H04.3): los pasos, cuánto pesa cada uno y cuáles ya se aceptaron.
 * En un objetivo «por hitos» la suma de los aceptados es su avance; en los demás solo ordenan el trabajo.
 */
export function Hitos({ o, hitos, momento, alDecir }: { o: ObjetivoResumen; hitos: HitoDeObjetivo[]; momento: Momento; alDecir: (texto: string) => void }) {
  const [editando, setEditando] = useState(false);
  const [accion, setAccion] = useState<{ hitoId: string; tipo: 'aceptar' | 'reabrir' } | null>(null);
  const [texto, setTexto] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const archivado = o.archivadoEn !== null;

  function empezar(hitoId: string, tipo: 'aceptar' | 'reabrir'): void { setAccion({ hitoId, tipo }); setTexto(''); setFallas([]); alDecir(''); }

  async function confirmar(h: HitoDeObjetivo): Promise<void> {
    if (!accion) return;
    const r = accion.tipo === 'aceptar'
      ? await ordenar<ResultadoHitos>('aceptarHito', operacionId, { hitoId: h.id, version: o.version, nota: texto.trim() === '' ? null : texto })
      : await ordenar<ResultadoHitos>('reabrirHito', operacionId, { hitoId: h.id, version: o.version, motivo: texto });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setAccion(null);
    alDecir(!r.datos.cambio ? th.yaEstaba : accion.tipo === 'aceptar' ? th.aceptadoDicho(h.nombre, pct(r.datos.avancePb)) : th.reabiertoDicho(h.nombre, pct(r.datos.avancePb)));
  }

  return (
    <section className="tarjeta" data-prueba="objetivo-hitos" data-avance={o.hitos.avancePb ?? ''}>
      <div className="hitos-cabeza">
        <div>
          <h2>{th.titulo}</h2>
          <p className="tenue sin-margen">{o.fuente === 'hitos' ? th.ayuda.hitos : th.ayuda.otros}</p>
        </div>
        {!archivado && !editando && (
          <button type="button" className="boton" data-prueba="hitos-cambiar" onClick={() => { setEditando(true); setAccion(null); alDecir(''); }}>{hitos.length === 0 ? th.definir : th.cambiar}</button>
        )}
      </div>

      {editando ? <EditorDeHitos o={o} hitos={hitos} alGuardar={(dicho) => { setEditando(false); alDecir(dicho); }} alCancelar={() => setEditando(false)} /> : hitos.length === 0 ? (
        <p className="tenue sin-margen" data-prueba="hitos-vacio">{th.vacio}</p>
      ) : (
        <>
          <p className="hitos-resumen" data-prueba="hitos-resumen">{th.resumen(o.hitos.aceptados, o.hitos.total, pct(o.hitos.avancePb))}</p>
          <div className="hitos-barra" role="img" aria-label={th.barra(pct(o.hitos.avancePb))} data-prueba="hitos-barra">
            {hitos.map((h) => (
              <span key={h.id} className={`hitos-tramo${h.aceptadoEn ? ' hitos-tramo-hecho' : h.atrasado ? ' hitos-tramo-atrasado' : ''}`} style={{ flexGrow: h.pesoPb }} title={`${h.nombre} · ${pct(h.pesoPb)}`} />
            ))}
          </div>
          <ol className="hitos" data-prueba="hitos">
            {hitos.map((h, i) => (
              <li key={h.id} className={h.aceptadoEn ? 'hito hito-hecho' : 'hito'} data-prueba={`hito-${i + 1}`} data-aceptado={h.aceptadoEn ? 'si' : 'no'}>
                <span className="hito-marca" aria-hidden="true">{h.aceptadoEn ? <Icono nombre="listo" tamano={16} /> : i + 1}</span>
                <span className="hito-cuerpo">
                  <strong data-prueba="hito-nombre">{h.nombre}</strong>
                  <span className="hito-pie">
                    <span className="marca marca-gris" data-prueba="hito-peso">{pct(h.pesoPb)}</span>
                    {h.aceptadoEn
                      ? <span className="marca marca-verde" data-prueba="hito-estado">{th.aceptado(cuando(h.aceptadoEn, momento))}</span>
                      : <span className={`marca marca-${h.atrasado ? 'rojo' : 'azul'}`} data-prueba="hito-estado">{h.atrasado ? th.atrasado : th.pendiente}</span>}
                    <span className="tenue">{h.fecha ? th.para(diaCorto(h.fecha)) : th.sinFecha}</span>
                    {h.aceptadoNota && <span className="tenue">«{h.aceptadoNota}»</span>}
                    {h.fichas > 0 && <span className="marca marca-gris" data-prueba="hito-fichas">{th.fichas(h.fichas)}</span>}
                  </span>
                  {accion?.hitoId === h.id && (
                    <form className="hito-accion" noValidate data-prueba="hito-forma" onSubmit={(ev) => { ev.preventDefault(); void confirmar(h); }}>
                      <div className="campo campo-ancho">
                        <label htmlFor="hito-texto">{accion.tipo === 'aceptar' ? th.nota : th.motivo}</label>
                        <input id="hito-texto" className="entrada" maxLength={500} autoFocus value={texto} placeholder={accion.tipo === 'aceptar' ? th.notaEjemplo : ''}
                          data-prueba="hito-texto" onChange={(ev) => setTexto(ev.target.value)} />
                      </div>
                      <button type="submit" className="boton boton-principal" data-prueba="hito-confirmar">{th.confirmar}</button>
                      <button type="button" className="boton-enlace" data-prueba="hito-cancelar" onClick={() => { setAccion(null); setFallas([]); }}>{th.cancelar}</button>
                      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="hito-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
                    </form>
                  )}
                </span>
                {!archivado && accion?.hitoId !== h.id && (h.aceptadoEn
                  ? <button type="button" className="boton-enlace" data-prueba={`hito-reabrir-${i + 1}`} onClick={() => empezar(h.id, 'reabrir')}>{th.reabrir}</button>
                  : <button type="button" className="boton boton-chico" data-prueba={`hito-aceptar-${i + 1}`} onClick={() => empezar(h.id, 'aceptar')}>{th.aceptar}</button>)}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

interface Fila { clave: string; id?: string; nombre: string; peso: string; fecha: string; aceptado: boolean }
const filaNueva = (): Fila => ({ clave: nuevoId(), nombre: '', peso: '', fecha: '', aceptado: false });
const aPeso = (t: string): number | null => { const v = aValorDeObjetivo(t, 'porcentaje'); return v === null || v < 1 ? null : v; };

/** Todos los hitos a la vez: la regla es del conjunto (los pesos suman 100 %), así que se guardan juntos o no se guarda ninguno. */
function EditorDeHitos({ o, hitos, alGuardar, alCancelar }: { o: ObjetivoResumen; hitos: HitoDeObjetivo[]; alGuardar: (dicho: string) => void; alCancelar: () => void }) {
  const [filas, setFilas] = useState<Fila[]>(() => (hitos.length === 0 ? [filaNueva()]
    : hitos.map((h) => ({ clave: h.id, id: h.id, nombre: h.nombre, peso: valorDeObjetivoEditable(h.pesoPb, 'porcentaje'), fecha: h.fecha ?? '', aceptado: h.aceptadoEn !== null }))));
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const cambiar = (clave: string, c: Partial<Fila>): void => setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...c } : f)));
  const escritas = filas.filter((f) => f.nombre.trim() !== '' || f.peso.trim() !== '' || f.id !== undefined);
  const pesos = escritas.map((f) => aPeso(f.peso));
  const suma = pesos.reduce<number>((s, p) => s + (p ?? 0), 0);

  async function guardar(): Promise<void> {
    if (pesos.some((p) => p === null)) { setFallas([te.pesoInvalido]); return; }
    const r = await ordenar<ResultadoHitos>('guardarHitos', operacionId, {
      objetivoId: o.id, version: o.version,
      hitos: escritas.map((f, i) => ({ ...(f.id ? { id: f.id } : {}), nombre: f.nombre, fecha: f.fecha === '' ? null : f.fecha, pesoPb: pesos[i]! })),
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    const dicho = !r.datos.cambio ? te.sinCambio : escritas.length === 0 ? te.quitados : te.guardado;
    const pasadas = r.datos.fichasPasadas ?? 0;
    alGuardar(pasadas > 0 ? `${dicho} ${te.fichasPasadas(pasadas)}` : dicho);
  }

  return (
    <form className="hitos-editor" noValidate data-prueba="hitos-editor" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
      <p className="tenue sin-margen">{te.ayuda}</p>
      <div className="hitos-fila hitos-fila-cabeza" aria-hidden="true"><span>{te.nombre}</span><span>{te.peso}</span><span>{te.fecha}</span><span /></div>
      {filas.map((f, i) => (
        <div key={f.clave} className="hitos-fila" data-prueba={`hitos-fila-${i + 1}`}>
          <input className="entrada" maxLength={200} value={f.nombre} aria-label={te.nombreDe(i + 1)} data-prueba={`hito-nombre-${i + 1}`} autoFocus={i === 0 && hitos.length === 0}
            onChange={(ev) => cambiar(f.clave, { nombre: ev.target.value })} />
          <input className="entrada entrada-dinero" inputMode="decimal" value={f.peso} aria-label={te.pesoDe(i + 1)} data-prueba={`hito-peso-${i + 1}`}
            onChange={(ev) => cambiar(f.clave, { peso: ev.target.value })} />
          <input className="entrada" type="date" value={f.fecha} aria-label={te.fechaDe(i + 1)} data-prueba={`hito-fecha-${i + 1}`} onChange={(ev) => cambiar(f.clave, { fecha: ev.target.value })} />
          {f.aceptado
            ? <span className="marca marca-verde" title={te.quitarAceptado} data-prueba={`hito-fijo-${i + 1}`}>{te.yaAceptado}</span>
            : <button type="button" className="boton-enlace" aria-label={te.quitarDe(i + 1)} data-prueba={`hito-quitar-${i + 1}`} onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}>{te.quitar}</button>}
        </div>
      ))}
      <div className="hitos-herramientas">
        <button type="button" className="boton boton-chico" data-prueba="hitos-agregar" onClick={() => setFilas((fs) => [...fs, filaNueva()])}>{te.agregar}</button>
        {escritas.length > 1 && (
          <button type="button" className="boton boton-chico" data-prueba="hitos-repartir"
            onClick={() => { const partes = repartirParejo(escritas.length); setFilas((fs) => { let k = 0; return fs.map((f) => (escritas.some((e) => e.clave === f.clave) ? { ...f, peso: valorDeObjetivoEditable(partes[k++]!, 'porcentaje') } : f)); }); }}>{te.repartir}</button>
        )}
        {hitos.length === 0 && escritas.length === 0 && (
          <button type="button" className="boton boton-chico" data-prueba="hitos-ejemplo"
            onClick={() => setFilas(te.ejemploNombres.map((nombre, i) => ({ ...filaNueva(), nombre, peso: valorDeObjetivoEditable(te.ejemploPesos[i]!, 'porcentaje') })))}>{te.ejemplo}</button>
        )}
        <span className={`hitos-suma ${suma === 10_000 ? 'hitos-suma-bien' : 'hitos-suma-mal'}`} role="status" data-prueba="hitos-suma">
          {escritas.length === 0 ? '' : suma === 10_000 ? te.completo : `${te.suma(pct(suma))} · ${suma < 10_000 ? te.falta(pct(10_000 - suma)) : te.sobra(pct(suma - 10_000))}`}
        </span>
      </div>
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="hitos-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="cierre-forma-botones">
        <button type="submit" className="boton boton-principal" data-prueba="hitos-guardar">{te.guardar}</button>
        <button type="button" className="boton-enlace" data-prueba="hitos-cancelar" onClick={alCancelar}>{th.cancelar}</button>
      </div>
    </form>
  );
}
