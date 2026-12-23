import { useRef, useState } from 'react';
import type { ClaveDeEtapa, EtapaDeProveedor, ExpedienteDeProveedor, ResultadoEtapa } from '../../compartido/tipos';
import { aCentavos, aPuntosBase, type TipoDeCondicion } from '../../dominio/condiciones';
import { CONDICIONES_DE, estaResuelta, SITUACIONES_ELEGIBLES, type SituacionElegible } from '../../dominio/etapas';
import { pendientesParaContrato, type Etapa, type Situacion } from '../../dominio/expediente';
import { nuevoId, ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { cuando, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.proveedores.etapas;
const tp = t.panel;
const COLOR: Record<Situacion, string> = { sin_iniciar: '', en_negociacion: 'marca-azul', lograda: 'marca-verde', detenida: 'marca-rojo', no_aplica: 'marca-ambar' };
interface CondicionDeEtapa { tipo: TipoDeCondicion; valor?: number; vigenteHasta?: string }

/**
 * Una etapa del proveedor, abierta (H02.3, R15): su situacion, el formulario que pide evidencia o motivo, lo acordado
 * que guarda al lograrse y los pendientes que conviene crear. Nada se crea solo (9.3).
 */
export function PanelDeEtapa({ d, clave, alCerrar }: { d: ExpedienteDeProveedor; clave: ClaveDeEtapa; alCerrar: () => void }) {
  const e = d.etapas.find((x) => x.clave === clave) as EtapaDeProveedor;
  const [elegida, setElegida] = useState<SituacionElegible | ''>('');
  const [evidencia, setEvidencia] = useState('');
  const [motivo, setMotivo] = useState('');
  const [plazo, setPlazo] = useState('');
  const [limite, setLimite] = useState('');
  const [porcentaje, setPorcentaje] = useState('');
  const [hasta, setHasta] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [hecho, setHecho] = useState<ResultadoEtapa | null>(null);
  const [operacionId, renovar] = useOperacionId();

  const opciones = SITUACIONES_ELEGIBLES.filter((s) => s !== e.situacion && !(clave === 'acercamiento' && s === 'no_aplica'));
  const situaciones = Object.fromEntries(d.etapas.map((x) => [x.clave, x.situacion])) as Record<Etapa, Situacion>;
  const faltanParaContrato = clave === 'contrato' && elegida === 'lograda' ? pendientesParaContrato(situaciones) : [];
  const tocar = <T,>(fijar: (v: T) => void) => (v: T): void => { fijar(v); setFallas([]); };

  /** Lo acordado, convertido a dias, centavos o puntos base. null = hay un numero mal escrito (ya se dijo cual). */
  function condiciones(): CondicionDeEtapa[] | null {
    const lista: CondicionDeEtapa[] = [];
    const vigencia = hasta ? { vigenteHasta: hasta } : {};
    for (const tipo of CONDICIONES_DE[clave]) {
      if (tipo === 'plazo_credito') {
        if (plazo.trim() === '') continue;
        if (!/^\d{1,4}$/.test(plazo.trim())) { setFallas([tp.plazoInvalido]); return null; }
        lista.push({ tipo, valor: Number(plazo.trim()), ...vigencia });
      } else if (tipo === 'limite_credito') {
        if (limite.trim() === '') continue;
        const centavos = aCentavos(limite);
        if (centavos === null) { setFallas([tp.limiteInvalido]); return null; }
        lista.push({ tipo, valor: centavos, ...vigencia });
      } else if (tipo === 'lista_precios') {
        lista.push({ tipo, ...vigencia });                              // la referencia es la evidencia
      } else {
        const puntos = porcentaje.trim() === '' ? null : aPuntosBase(porcentaje);
        if (porcentaje.trim() !== '' && puntos === null) { setFallas([tp.porcentajeInvalido]); return null; }
        // El pronto pago no existe sin su porcentaje; el descuento por volumen puede vivir solo en sus tramos.
        if (puntos === null && tipo === 'descuento_pronto_pago') continue;
        lista.push({ tipo, ...(puntos === null ? {} : { valor: puntos }), ...vigencia });
      }
    }
    return lista;
  }

  async function guardar(): Promise<void> {
    if (elegida === '') return;
    if (elegida === 'lograda' && evidencia.trim() === '') { setFallas([tp.faltaEvidencia]); return; }
    if ((elegida === 'detenida' || elegida === 'no_aplica') && motivo.trim() === '') { setFallas([tp.faltaMotivo]); return; }
    const acordado = elegida === 'lograda' ? condiciones() : [];
    if (acordado === null) return;
    const r = await ordenar<ResultadoEtapa>('resolverEtapa', operacionId, {
      proveedorId: d.proveedor.id, etapa: clave, situacion: elegida,
      ...(elegida === 'lograda' ? { evidencia } : {}), ...(elegida === 'detenida' || elegida === 'no_aplica' ? { motivo } : {}),
      ...(acordado.length > 0 ? { condiciones: acordado } : {}),
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setHecho(r.datos); setElegida(''); setEvidencia(''); setMotivo(''); setPlazo(''); setLimite(''); setPorcentaje(''); setHasta(''); setFallas([]);
  }

  const acordables = elegida === 'lograda' ? CONDICIONES_DE[clave] : [];
  // De que etapa se proponen pendientes: tras guardar, la que el programa dijo; si no, esta misma mientras no este resuelta.
  const proponer: ClaveDeEtapa | null = hecho ? hecho.siguiente : estaResuelta(e.situacion) ? null : clave;
  return (
    <div className="panel-etapa" data-prueba="panel-etapa" data-etapa={clave}>
      <div className="cabeza-ficha">
        <h3 className="sin-margen">{t.claves[clave]}</h3>
        <span className={`marca ${COLOR[e.situacion]}`} data-prueba="etapa-situacion">{t.situaciones[e.situacion]}</span>
        <button type="button" className="enlace al-final" data-prueba="etapa-cerrar" onClick={alCerrar}>{textos.cerrar}</button>
      </div>
      <p className="ayuda">{tp.seLogra[clave]}</p>
      {e.situacion === 'lograda' && e.evidencia && e.resueltaEn && <p className="sin-margen" data-prueba="etapa-evidencia">{tp.evidenciaActual(e.evidencia, cuando(e.resueltaEn, d))}</p>}
      {(e.situacion === 'detenida' || e.situacion === 'no_aplica') && e.motivo && <p className="sin-margen" data-prueba="etapa-motivo">{tp.motivoActual(e.motivo)}</p>}
      {hecho && <p className="marca marca-verde arriba" role="status" data-prueba="etapa-guardada">{tp.guardada(t.situaciones[hecho.situacion])}</p>}

      <form className="formulario arriba" onSubmit={(ev) => { ev.preventDefault(); void guardar(); }}>
        <fieldset className="chips">
          <legend className="etiqueta-fuerte">{tp.cambiar}</legend>
          {opciones.map((s) => (
            <label key={s} className={`chip${elegida === s ? ' chip-activo' : ''}`} data-prueba={`etapa-a-${s}`}>
              <input type="radio" name={`situacion-${clave}`} checked={elegida === s} onChange={() => { setElegida(s); setFallas([]); }} />
              {s === 'en_negociacion' && e.situacion === 'lograda' ? tp.renegociar : tp.acciones[s]}
            </label>
          ))}
        </fieldset>
        {elegida === 'lograda' && (
          <div className="campo">
            <label htmlFor="etapa-evidencia">{tp.evidencia[clave]}</label>
            <textarea id="etapa-evidencia" className="entrada" rows={2} value={evidencia} maxLength={2000} placeholder={tp.ejemploEvidencia[clave]}
              data-prueba="etapa-evidencia-texto" onChange={(ev) => tocar(setEvidencia)(ev.target.value)} />
          </div>
        )}
        {acordables.length > 0 && (
          <fieldset className="grupo-campos">
            <legend>{tp.condicion}</legend>
            <div className="fila-campos">
              {acordables.includes('plazo_credito') && (
                <div className="campo">
                  <label htmlFor="etapa-plazo">{tp.plazo} <span className="tenue sin-margen">({tp.opcional})</span></label>
                  <input id="etapa-plazo" className="entrada" value={plazo} maxLength={4} inputMode="numeric" autoComplete="off" placeholder="30"
                    data-prueba="etapa-plazo" onChange={(ev) => tocar(setPlazo)(ev.target.value)} />
                </div>
              )}
              {acordables.includes('limite_credito') && (
                <div className="campo">
                  <label htmlFor="etapa-limite">{tp.limite} <span className="tenue sin-margen">({tp.opcional})</span></label>
                  <input id="etapa-limite" className="entrada" value={limite} maxLength={20} inputMode="decimal" autoComplete="off" placeholder="150,000"
                    data-prueba="etapa-limite" onChange={(ev) => tocar(setLimite)(ev.target.value)} />
                </div>
              )}
              {(acordables.includes('descuento_volumen') || acordables.includes('descuento_pronto_pago')) && (
                <div className="campo">
                  <label htmlFor="etapa-porcentaje">{tp.porcentaje}{clave === 'descuento_volumen' && <> <span className="tenue sin-margen">({tp.opcional})</span></>}</label>
                  <input id="etapa-porcentaje" className="entrada" value={porcentaje} maxLength={8} inputMode="decimal" autoComplete="off" placeholder="2.5"
                    data-prueba="etapa-porcentaje" onChange={(ev) => tocar(setPorcentaje)(ev.target.value)} />
                </div>
              )}
              <div className="campo">
                <label htmlFor="etapa-hasta">{tp.hasta}</label>
                <input id="etapa-hasta" className="entrada" type="date" value={hasta} data-prueba="etapa-hasta" onChange={(ev) => tocar(setHasta)(ev.target.value)} />
              </div>
            </div>
          </fieldset>
        )}
        {(elegida === 'detenida' || elegida === 'no_aplica') && (
          <div className="campo">
            <label htmlFor="etapa-motivo">{tp.motivo}</label>
            <input id="etapa-motivo" className="entrada" value={motivo} maxLength={500} autoComplete="off" placeholder={tp.ejemploMotivo[elegida]}
              data-prueba="etapa-motivo-texto" onChange={(ev) => tocar(setMotivo)(ev.target.value)} />
          </div>
        )}
        {faltanParaContrato.length > 0 && (
          <p className="franja franja-ambar" role="status" data-prueba="etapa-faltan">{tp.faltanParaContrato(faltanParaContrato.map((x) => t.claves[x]).join(', '))}</p>
        )}
        <Fallas textos={fallas} prueba="etapa-fallas" />
        <div className="botones">
          <button type="submit" className="boton boton-principal" disabled={elegida === ''} data-prueba="etapa-guardar">{tp.guardar}</button>
        </div>
      </form>
      {proponer && <Sugeridos d={d} etapa={proponer} />}
    </div>
  );
}

/** Los titulos de 9.3 para una etapa. Un clic crea el pendiente en la Bandeja, ligado al proveedor y a la etapa. */
function Sugeridos({ d, etapa }: { d: ExpedienteDeProveedor; etapa: ClaveDeEtapa }) {
  const ts = t.sugeridos;
  const [fallas, setFallas] = useState<string[]>([]);
  const enCurso = useRef(new Set<string>());                           // un doble clic no crea dos
  const yaCreado = (titulo: string): boolean => d.fichas.originales.includes(ts.texto(titulo, d.proveedor.nombre));

  async function crear(titulo: string): Promise<void> {
    if (enCurso.current.has(titulo) || yaCreado(titulo)) return;
    enCurso.current.add(titulo);
    const r = await ordenar('capturar', nuevoId(), { texto: ts.texto(titulo, d.proveedor.nombre), origen: 'manual', proveedorId: d.proveedor.id, etapaClave: etapa });
    if (!r.ok) { enCurso.current.delete(titulo); setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]);
  }

  return (
    <div className="sugeridos" data-prueba="sugeridos" data-etapa={etapa}>
      <h4 className="sin-margen">{ts.titulo(t.claves[etapa])}</h4>
      <p className="ayuda">{ts.ayuda}</p>
      <ul className="sugeridos-lista">
        {ts.lista[etapa].map((titulo) => {
          const creado = yaCreado(titulo);
          return (
            <li key={titulo}>
              <button type="button" className="chip-sugerido" disabled={creado} aria-label={creado ? `${titulo}: ${ts.yaCreado}` : ts.crear(titulo)}
                data-prueba="sugerido" data-creado={creado ? 'si' : 'no'} onClick={() => void crear(titulo)}>
                <span aria-hidden="true">{creado ? '✓' : '+'}</span> {titulo}{creado && <span className="tenue sin-margen"> · {ts.yaCreado}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <Fallas textos={fallas} prueba="sugeridos-fallas" />
    </div>
  );
}
