import { esInstante } from '../../dominio/fechas';
import { useState } from 'react';
import type { AvisoActivo, Momento, ResultadoPosponer } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { cuando, dia, textosDeFalla } from '../formato';
import { numeroDeFicha, textos } from '../textos';
import { ElegirCuando, type Cuando } from './ElegirCuando';
import { Fallas } from './Fallas';

const t = textos.avisos;
type Panel = 'posponer' | 'reprogramar' | null;

/** Un aviso sin atender, con lo unico que lo mueve o lo resuelve (R03, R07). */
export function FilaDeAviso({ a, m, alAbrir }: { a: AvisoActivo; m: Momento; alAbrir?: (fichaId: string) => void }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [hasta, setHasta] = useState<Cuando>({ dia: '', hora: '' });
  const [motivo, setMotivo] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [rebasa, setRebasa] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  const original = esInstante(a.programadoEn) ? cuando(a.programadoEn, m) : dia(a.programadoEn, m);

  async function posponer(h: { minutos: number } | Cuando): Promise<void> {
    if (!('minutos' in h) && (!h.dia || !h.hora)) { setFallas([textos.recordatorio.falta]); return; }
    const r = await ordenar<ResultadoPosponer>('posponerAviso', operacionId, { avisoId: a.id, hasta: h });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setPanel(null); setFallas([]); setRebasa(r.datos.rebasaLimite);
  }
  async function reprogramar(): Promise<void> {
    if (!hasta.dia || !hasta.hora) { setFallas([textos.recordatorio.falta]); return; }
    const r = await ordenar('atenderAviso', operacionId, { avisoId: a.id, resolucion: { tipo: 'reprogramar', cuando: hasta, motivo } });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) setFallas(textosDeFalla(r.codigo, r.detalle));
  }
  const abrir = (p: Panel): void => { setPanel(p); setFallas([]); };

  return (
    <li className="aviso" data-prueba={`aviso-${a.numero}`} data-motivo={a.motivo}>
      <div className="renglon-cabeza">
        <strong>{numeroDeFicha(a.numero)}{a.titulo ? ` · ${a.titulo}` : ''}</strong>
        {a.atrasado && <span className="marca marca-rojo">{t.atrasado}</span>}
        <span>{textos.avisosPC.motivos[a.motivo]}</span>
      </div>
      <div className="tenue sin-margen">
        <span data-prueba="hora-original">{t.horaOriginal(original)}</span>
        {a.estado === 'pospuesto' && <span data-prueba="pospuesto"> · {t.pospuesto(cuando(a.mostrarDesde, m))}</span>}
        {a.estado === 'pendiente' && <span> · {t.porMostrar}</span>}
        {a.canalPc === 'fallido' && <span className="rojo" data-prueba="fallido"> · {t.fallido}</span>}
      </div>
      {rebasa && <div className="franja franja-ambar" role="status" data-prueba="rebasa-limite"><span>{t.rebasaLimite}</span></div>}
      <div className="botones">
        {alAbrir && <button type="button" className="boton" onClick={() => alAbrir(a.fichaId)} data-prueba="aviso-abrir">{t.abrir}</button>}
        <button type="button" className="boton" onClick={() => void posponer({ minutos: 15 })} data-prueba="aviso-posponer-15">{t.posponer15}</button>
        <button type="button" className="boton" onClick={() => abrir('posponer')} data-prueba="aviso-posponer">{t.posponer}</button>
        {a.motivo === 'revision_exigible' && (
          <button type="button" className="boton boton-principal" onClick={() => abrir('reprogramar')} data-prueba="aviso-reprogramar">{t.reprogramar}</button>
        )}
      </div>
      {a.motivo === 'limite_vencido' && <p className="tenue sin-margen">{t.resolverEnFicha}</p>}
      {a.motivo === 'promesa_incumplida' && <p className="tenue sin-margen" data-prueba="aviso-con-gestion">{t.resolverConGestion}</p>}
      {panel && (
        <form className="formulario" onSubmit={(e) => { e.preventDefault(); void (panel === 'posponer' ? posponer(hasta) : reprogramar()); }}>
          <strong>{panel === 'posponer' ? t.posponerHasta : t.reprogramarPara}</strong>
          <ElegirCuando id={`av-${a.numero}`} valor={hasta} hoy={m.hoy} alCambiar={setHasta} />
          {panel === 'reprogramar' && (
            <div className="campo">
              <label htmlFor={`av-motivo-${a.id}`}>{t.motivo}</label>
              <input id={`av-motivo-${a.id}`} className="entrada" value={motivo} maxLength={500} data-prueba="aviso-motivo"
                onChange={(e) => setMotivo(e.target.value)} />
            </div>
          )}
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="aviso-confirmar">
              {panel === 'posponer' ? t.confirmarPosponer : t.confirmarReprogramar}
            </button>
            <button type="button" className="boton" onClick={() => abrir(null)}>{textos.cancelar}</button>
          </div>
        </form>
      )}
      <Fallas textos={fallas} prueba="aviso-fallas" />
    </li>
  );
}
