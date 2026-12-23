import { esInstante } from '../../dominio/fechas';
import { useState } from 'react';
import type { DetalleFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { cuando, cuandoCompleto, dia, diaCompleto, duracion, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.limite;

/** Limite de la ficha (7.2). El original se conserva y siempre se ve cuando cambio. */
export function Limite({ d }: { d: DetalleFicha }) {
  const f = d.ficha;
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<'dia' | 'instante'>('instante');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const cerrada = f.estado === 'completada' || f.estado === 'cancelada';
  const texto = (tp: 'instante' | 'dia', v: string): string => (tp === 'instante' ? cuando(v, d) : dia(v, d));
  const completo = (tp: 'instante' | 'dia', v: string): string => (tp === 'instante' ? cuandoCompleto(v, d) : diaCompleto(v));

  async function guardar(): Promise<void> {
    if (!fecha || (tipo === 'instante' && !hora)) { setFallas([t.faltaFecha]); return; }
    const r = await ordenar('fijarLimite', operacionId, {
      fichaId: f.id, version: f.version, motivo,
      limite: tipo === 'dia' ? { tipo, dia: fecha } : { tipo, dia: fecha, hora },
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setAbierto(false); setFecha(''); setHora(''); setMotivo(''); setFallas([]);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-limite">
      <h2 id="titulo-limite">{t.titulo}</h2>
      {f.limiteTipo && f.limiteVigente && d.limite ? (
        <p className="sin-margen" data-prueba="limite-vigente">
          <strong title={completo(f.limiteTipo, f.limiteVigente)}>{texto(f.limiteTipo, f.limiteVigente)}</strong>{' '}
          {!cerrada && (d.limite.vencido
            ? <span className="marca marca-rojo" data-prueba="limite-vencido">{t.vencido(duracion(d.limite.venceEn, d.ahora))}</span>
            : <span className="marca marca-ambar" data-prueba="limite-faltan">{t.faltan(duracion(d.ahora, d.limite.venceEn))}</span>)}
        </p>
      ) : <p className="tenue sin-margen" data-prueba="sin-limite">{t.sinLimite}</p>}
      {d.limite?.cambiado && f.limiteOriginal && (
        <p className="tenue sin-margen" data-prueba="limite-original">
          {t.original(esInstante(f.limiteOriginal) ? cuando(f.limiteOriginal, d) : dia(f.limiteOriginal, d))}
        </p>
      )}
      {!cerrada && !abierto && (
        <div className="botones arriba">
          <button type="button" className="boton" onClick={() => setAbierto(true)} data-prueba="limite-abrir">
            {f.limiteVigente ? t.cambiar : t.fijar}
          </button>
        </div>
      )}
      {abierto && (
        <form className="formulario arriba" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          <fieldset className="chips">
            <legend className="oculto-visual">{t.tipo}</legend>
            {(['instante', 'dia'] as const).map((x) => (
              <label key={x} className={`chip${tipo === x ? ' chip-activo' : ''}`}>
                <input type="radio" name="limite-tipo" checked={tipo === x} onChange={() => setTipo(x)} data-prueba={`limite-tipo-${x}`} />
                {t.tipos[x]}
              </label>
            ))}
          </fieldset>
          <div className="fila-campos">
            <div className="campo">
              <label htmlFor="l-fecha">{t.fecha}</label>
              <input id="l-fecha" type="date" className="entrada entrada-fecha" value={fecha} min="2000-01-01" max="2100-12-31"
                data-prueba="limite-fecha" onChange={(e) => setFecha(e.target.value)} />
            </div>
            {tipo === 'instante' && (
              <div className="campo">
                <label htmlFor="l-hora">{t.hora}</label>
                <input id="l-hora" type="time" className="entrada entrada-hora" value={hora} data-prueba="limite-hora"
                  onChange={(e) => setHora(e.target.value)} />
              </div>
            )}
          </div>
          {f.limiteVigente && (
            <div className="campo">
              <label htmlFor="l-motivo">{t.motivo}</label>
              <input id="l-motivo" className="entrada" value={motivo} maxLength={500} data-prueba="limite-motivo"
                onChange={(e) => setMotivo(e.target.value)} />
            </div>
          )}
          <Fallas textos={fallas} prueba="limite-fallas" />
          <div className="botones">
            <button type="submit" className="boton boton-principal" data-prueba="limite-guardar">{t.guardar}</button>
            <button type="button" className="boton" onClick={() => { setAbierto(false); setFallas([]); }}>{textos.cancelar}</button>
          </div>
        </form>
      )}
    </section>
  );
}
