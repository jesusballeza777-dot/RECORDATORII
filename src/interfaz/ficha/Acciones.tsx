import { useEffect, useState } from 'react';
import type { DestinoDeMover, DetalleFicha, EstadoFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { ElegirDia } from '../componentes/ElegirDia';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { FormaDeBloqueo } from './Bloqueo';
import { FormaDeSolicitud } from './FormaDeSolicitud';
import { textos } from '../textos';

const t = textos.acciones;
type Panel = 'lista' | 'completar' | 'adjuntar' | 'cancelar' | 'reabrir' | 'pedir' | 'bloquear' | null;
/** Estados desde los que la matriz 6.2 deja pasar a En espera; ya en espera, se suma a otra persona. */
const PUEDE_PEDIR: EstadoFicha[] = ['bandeja', 'lista', 'en_curso', 'en_espera', 'bloqueada'];
/** Estados desde los que la matriz 6.2 deja pasar a Bloqueada. */
const PUEDE_BLOQUEARSE: EstadoFicha[] = ['bandeja', 'lista', 'en_curso', 'en_espera'];

/** Cambios directos, sin formulario, que la matriz 6.2 permite desde cada estado en F01. */
const DIRECTOS: Partial<Record<EstadoFicha, { destino: DestinoDeMover; texto: string; principal?: boolean }[]>> = {
  lista: [{ destino: 'en_curso', texto: t.iniciar, principal: true }],
  en_curso: [{ destino: 'lista', texto: t.pausar }],
  por_validar: [{ destino: 'en_curso', texto: t.devolver }],
  bloqueada: [{ destino: 'en_curso', texto: t.reanudar, principal: true }],
};

/**
 * Acciones de la ficha (11.4): la principal cambia con el estado.
 * Si un cierre se rechaza, dice que falta y ofrece el boton para resolverlo (T08).
 */
export function Acciones({ d, alPedirEvidencia, alPedirFolio }: { d: DetalleFicha; alPedirEvidencia: () => void; alPedirFolio: () => void }) {
  const f = d.ficha;
  const [panel, setPanel] = useState<Panel>(null);
  const [nota, setNota] = useState('');                       // resultado, motivo
  const [accion, setAccion] = useState('');
  const [fecha, setFecha] = useState('');
  const [evidencia, setEvidencia] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [codigos, setCodigos] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const cerrada = f.estado === 'completada' || f.estado === 'cancelada';

  // Al cambiar de estado se cierra el formulario que estuviera abierto.
  useEffect(() => { setPanel(null); setNota(''); setAccion(''); setFecha(''); setEvidencia(''); setFallas([]); setCodigos([]); }, [f.id, f.estado]);

  async function enviar(nombre: 'moverEstado' | 'completar' | 'cancelar' | 'reabrir' | 'archivar', entrada: object): Promise<void> {
    const r = await ordenar(nombre, operacionId, { fichaId: f.id, version: f.version, ...entrada });
    if (seGuardoOSeGasto(r)) renovar();
    if (r.ok) { setFallas([]); setCodigos([]); return; }
    const lista = (r.detalle as { faltantes?: string[] } | undefined)?.faltantes ?? [r.codigo];
    setCodigos(lista);
    setFallas(textosDeFalla(r.codigo, r.detalle));
  }
  const abrir = (p: Panel): void => { setPanel(p); setFallas([]); setCodigos([]); };
  const faltaEvidencia = codigos.includes('FALTA_EVIDENCIA') || codigos.includes('FALTA_ENTREGA');
  const debeValidarse = codigos.includes('DEBE_VALIDARSE');
  // R16: una tarea del 360 no se cierra sin folio y fecha. El boton lleva al campo (14.3).
  const faltaFolio = codigos.includes('FALTA_FOLIO_360') || codigos.includes('FALTA_FECHA_360');

  return (
    <section className="tarjeta" aria-labelledby="titulo-acciones" data-prueba="acciones">
      <h2 id="titulo-acciones">{t.titulo}</h2>
      {f.archivadaEn && <p className="tenue" data-prueba="archivada">{t.archivada}</p>}
      <div className="botones">
        {(DIRECTOS[f.estado] ?? []).map((x) => (
          <button key={x.destino} type="button" className={`boton${x.principal ? ' boton-principal' : ''}`}
            data-prueba={`accion-${x.destino}`} onClick={() => void enviar('moverEstado', { destino: x.destino, datos: {} })}>
            {x.texto}
          </button>
        ))}
        {(f.estado === 'bandeja' || f.estado === 'en_espera' || f.estado === 'bloqueada') && (
          <button type="button" className={`boton${f.estado === 'bandeja' ? ' boton-principal' : ''}`} onClick={() => abrir('lista')} data-prueba="accion-lista">{t.loHagoYo}</button>
        )}
        {PUEDE_PEDIR.includes(f.estado) && (
          <button type="button" className="boton" onClick={() => abrir('pedir')} data-prueba="accion-pedir">
            {f.estado === 'en_espera' ? t.pedirOtra : t.pedir}
          </button>
        )}
        {!cerrada && (
          <>
            {/* En espera y Bloqueada no se completan directo (6.2): primero llega la entrega, se destraba o se retoma con «Lo hago yo». */}
            {f.estado !== 'en_espera' && f.estado !== 'bloqueada' && (
              <button type="button" className={`boton${f.estado === 'en_curso' || f.estado === 'por_validar' ? ' boton-principal' : ''}`}
                onClick={() => abrir('completar')} data-prueba="accion-completar">{t.completar}</button>
            )}
            {(f.estado === 'lista' || f.estado === 'en_curso') && f.requiereValidacion && (
              <button type="button" className="boton" data-prueba="accion-por_validar"
                onClick={() => void enviar('moverEstado', { destino: 'por_validar', datos: {} })}>{t.enviarAValidar}</button>
            )}
            {PUEDE_BLOQUEARSE.includes(f.estado) && (
              <button type="button" className="boton" onClick={() => abrir('bloquear')} data-prueba="accion-bloquear">{textos.bloqueo.accion}</button>
            )}
            <button type="button" className="boton" onClick={() => abrir('cancelar')} data-prueba="accion-cancelar">{t.cancelar}</button>
          </>
        )}
        {cerrada && (
          <>
            <button type="button" className="boton boton-principal" onClick={() => abrir('reabrir')} data-prueba="accion-reabrir">{t.reabrir}</button>
            {!f.archivadaEn && (
              <button type="button" className="boton" onClick={() => void enviar('archivar', {})} data-prueba="accion-archivar">{t.archivar}</button>
            )}
          </>
        )}
      </div>

      {panel === 'pedir' && (
        <div className="arriba" data-prueba="panel-pedir">
          <FormaDeSolicitud fichaId={f.id} version={f.version} m={d} proveedorId={f.proveedorId} enfocar
            yaPedidas={d.solicitudes.filter((s) => s.estado === 'abierta' || s.estado === 'recibida').map((s) => s.contactoId)}
            abiertas={d.solicitudes.filter((s) => s.estado !== 'descartada').length}
            minimoActual={d.minimoRespuestas} alGuardar={() => abrir(null)} alCancelar={() => abrir(null)} />
        </div>
      )}
      {panel === 'bloquear' && (
        <div className="arriba" data-prueba="panel-bloquear">
          <FormaDeBloqueo fichaId={f.id} version={f.version} numero={f.numero} hoy={d.hoy} enfocar alGuardar={() => abrir(null)} alCancelar={() => abrir(null)} />
        </div>
      )}
      {panel && panel !== 'pedir' && panel !== 'bloquear' && (
        <form className="formulario arriba" data-prueba={`panel-${panel}`} onSubmit={(e) => {
          e.preventDefault();
          if (panel === 'lista') void enviar('moverEstado', { destino: 'lista', datos: { siguienteAccion: accion, planFecha: fecha || null } });
          if (panel === 'completar') void enviar('completar', { resultado: nota });
          if (panel === 'adjuntar') {
            if (evidencia.trim() === '') { setFallas([textos.evidencia.vacia]); return; }
            void enviar('completar', { resultado: nota, evidencia: { tipo: 'nota', contenido: evidencia } });
          }
          if (panel === 'cancelar') void enviar('cancelar', { motivo: nota });
          if (panel === 'reabrir') void enviar('reabrir', { motivo: nota, siguienteAccion: accion, planFecha: fecha || null });
        }}>
          {(panel === 'cancelar' || panel === 'reabrir') && (
            <div className="campo">
              <label htmlFor="a-nota">{panel === 'cancelar' ? t.motivoCancelar : t.motivoReabrir}</label>
              <input id="a-nota" className="entrada" value={nota} maxLength={500} autoFocus data-prueba="a-nota" onChange={(e) => setNota(e.target.value)} />
            </div>
          )}
          {(panel === 'lista' || panel === 'reabrir') && (
            <>
              <div className="campo">
                <label htmlFor="a-accion">{textos.bandeja.accion}</label>
                <input id="a-accion" className="entrada" value={accion} maxLength={500} autoFocus={panel === 'lista'}
                  data-prueba="a-accion" onChange={(e) => setAccion(e.target.value)} />
              </div>
              <ElegirDia id="a-fecha" etiqueta={textos.bandeja.fecha} valor={fecha} hoy={d.hoy} alCambiar={setFecha} />
            </>
          )}
          {panel === 'adjuntar' && (
            <div className="campo">
              <label htmlFor="a-evidencia">{t.evidencia}</label>
              <textarea id="a-evidencia" className="entrada" rows={2} value={evidencia} maxLength={10_000} autoFocus
                data-prueba="a-evidencia" onChange={(e) => setEvidencia(e.target.value)} />
            </div>
          )}
          {(panel === 'completar' || panel === 'adjuntar') && (
            <div className="campo">
              <label htmlFor="a-resultado">{textos.bandeja.resultado}</label>
              <input id="a-resultado" className="entrada" value={nota} maxLength={500} autoFocus={panel === 'completar'}
                data-prueba="a-nota" onChange={(e) => setNota(e.target.value)} />
            </div>
          )}
          <Fallas textos={fallas} prueba="acciones-fallas" />
          {panel === 'completar' && (faltaEvidencia || debeValidarse) && (
            <div className="botones">
              {faltaEvidencia && (
                <button type="button" className="boton" onClick={alPedirEvidencia} data-prueba="agregar-evidencia">{t.agregarEvidencia}</button>
              )}
              {/* Desde la Bandeja no hay paso a "Por validar": primero se toma con "Lo hago yo". */}
              {!(debeValidarse && f.estado === 'bandeja') && (
                <button type="button" className="boton" onClick={() => abrir('adjuntar')} data-prueba="adjuntar-y-confirmar">{t.adjuntarYConfirmar}</button>
              )}
            </div>
          )}
          {panel === 'completar' && faltaFolio && (
            <div className="botones">
              <button type="button" className="boton" onClick={alPedirFolio} data-prueba="anotar-folio">{textos.tarea360.anotar}</button>
            </div>
          )}
          {panel === 'completar' && debeValidarse && f.estado === 'bandeja' && <p className="ayuda" data-prueba="primero-lista">{t.primeroLista}</p>}
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="accion-confirmar">
              {panel === 'adjuntar' ? t.adjuntarYConfirmar : t.confirmar[panel]}
            </button>
            <button type="button" className="boton" onClick={() => abrir(null)}>{textos.cancelar}</button>
          </div>
        </form>
      )}
      {!panel && <Fallas textos={fallas} prueba="acciones-fallas" />}
      {!panel && faltaFolio && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={alPedirFolio} data-prueba="anotar-folio">{textos.tarea360.anotar}</button>
        </div>
      )}
      {!panel && faltaEvidencia && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={alPedirEvidencia} data-prueba="agregar-evidencia">{t.agregarEvidencia}</button>
        </div>
      )}
    </section>
  );
}
