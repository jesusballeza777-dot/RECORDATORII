import { useEffect, useRef, useState } from 'react';
import type { CriterioDePuntaje, ResultadoValoracion, ValoracionDeFicha } from '../../compartido/tipos';
import { CRITERIOS, PESOS, SIN_VALORES, VALOR_MAXIMO, puntaje, valoresPuestos, type Valores } from '../../dominio/puntaje';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { cuando, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.puntaje;
const ESCALA = [0, 1, 2, 3, 4, 5] as const;
const PESO_MAYOR = Math.max(...Object.values(PESOS));

/**
 * «Puntaje» en la ficha (F05, H05.4; 15.4). Solo aparece si el puntaje está encendido en Configuración.
 * Seis valores de 0 a 5; los puntos son la suma de peso × valor ÷ 5. Con un valor vacío la ficha queda «Sin calificar».
 * La cuenta se ve mientras se elige; nada se guarda hasta pulsar «Guardar puntaje».
 */
export function PuntajeDeLaFicha({ fichaId }: { fichaId: string }) {
  const { datos } = useConsulta<ValoracionDeFicha>('valoracion', { fichaId });
  const [valores, setValores] = useState<Valores>({ ...SIN_VALORES });
  const [fallas, setFallas] = useState<string[]>([]);
  const [dicho, setDicho] = useState('');
  // Cerrada, la tarjeta ocupa dos renglones: los puntos y los seis valores. Se abre para calificar.
  const [abierto, setAbierto] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);
  const guardado = datos ? JSON.stringify(datos.valores) : '';
  // Lo guardado manda: al llegar (o al cambiar por fuera) la copia de trabajo se pone al día.
  useEffect(() => { if (guardado) setValores(JSON.parse(guardado) as Valores); }, [guardado, fichaId]);
  useEffect(() => { setAbierto(false); setDicho(''); setFallas([]); }, [fichaId]);
  if (!datos || !datos.activo) return null;

  const puntos = puntaje(valores), puestos = valoresPuestos(valores);
  const cambio = JSON.stringify(valores) !== guardado;
  const poner = (k: CriterioDePuntaje, v: number | null): void => { setValores((x) => ({ ...x, [k]: v })); setDicho(''); setFallas([]); };

  async function guardar(): Promise<void> {
    if (ocupado.current || !datos) return;
    ocupado.current = true;
    try {
      const r = await ordenar<ResultadoValoracion>('valorarFicha', operacionId, { fichaId, version: datos.version, valores });
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); setDicho(''); return; }
      setFallas([]); setDicho(r.datos.puntos === null ? t.guardadoSin : t.guardado(t.puntos(r.datos.puntos))); setAbierto(false);
    } finally { ocupado.current = false; }
  }

  return (
    <section className="tarjeta puntaje-de-ficha" aria-labelledby="titulo-puntaje-ficha" data-prueba="puntaje-de-ficha"
      data-puntos={datos.puntos ?? 'sin-calificar'} data-version={datos.version} data-abierto={abierto ? 'si' : 'no'}>
      <div className="puntaje-cabeza">
        <h2 id="titulo-puntaje-ficha">{t.titulo}</h2>
        <p className="puntaje-total sin-margen" data-prueba="puntaje-total" data-puntos={puntos ?? 'sin-calificar'} aria-live="polite">
          {puntos === null
            ? <span className="marca marca-punteada">{t.sinCalificar}</span>
            : <><strong className="puntaje-cifra">{puntos}</strong> <span className="tenue">{t.de100}</span></>}
        </p>
      </div>
      {puntos === null && <p className="tenue sin-margen" data-prueba="puntaje-faltan">{t.faltan(CRITERIOS.length - puestos)}</p>}
      {!abierto && (
        <>
          {puestos > 0 && (
            <ul className="puntaje-resumen" data-prueba="puntaje-resumen">
              {CRITERIOS.map((k) => (
                <li key={k} className={valores[k] === null ? 'puntaje-resumen-vacio' : ''} data-prueba={`puntaje-resumen-${k}`}>
                  <span>{t.criterios[k]}</span> <strong>{valores[k] ?? t.guion}</strong>
                </li>
              ))}
            </ul>
          )}
          {datos.valoradaEn && <p className="tenue sin-margen" data-prueba="puntaje-cuando">{t.valorada(cuando(datos.valoradaEn, datos))}</p>}
          {!datos.abierta && <p className="tenue sin-margen" data-prueba="puntaje-cerrada">{t.cerrada}</p>}
          {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="puntaje-dicho">{dicho}</p>}
          <p className="ayuda sin-margen">{t.nota}</p>
          <div className="botones">
            <button type="button" className="boton boton-chico" onClick={() => { setAbierto(true); setDicho(''); }} data-prueba="puntaje-abrir">
              {!datos.abierta ? t.verCuenta : puestos === 0 ? t.calificar : t.cambiar}
            </button>
          </div>
        </>
      )}
      {abierto && <>
      <div className="puntaje-renglones">
        {CRITERIOS.map((k) => {
          const v = valores[k];
          const aporte = v === null ? null : (PESOS[k] * v) / VALOR_MAXIMO;
          return (
            <fieldset key={k} className="puntaje-renglon" disabled={!datos.abierta} data-prueba={`puntaje-${k}`} data-valor={v ?? 'sin'}>
              <legend className="puntaje-nombre"><strong>{t.criterios[k]}</strong> <span className="tenue">{t.peso(PESOS[k])}</span></legend>
              <span className="tenue puntaje-ayuda">{t.ayudas[k]}</span>
              <div className="puntaje-escala" role="radiogroup" aria-label={t.criterios[k]}>
                {ESCALA.map((n) => (
                  <label key={n} className={`puntaje-valor${v === n ? ' puntaje-valor-activo' : ''}`}>
                    <input type="radio" className="oculto-visual" name={`puntaje-${fichaId}-${k}`} checked={v === n} onChange={() => poner(k, n)} data-prueba={`puntaje-${k}-${n}`} />
                    <span>{n}</span>
                  </label>
                ))}
                {datos.abierta && v !== null && (
                  <button type="button" className="boton-enlace puntaje-borrar" onClick={() => poner(k, null)} data-prueba={`puntaje-${k}-sin`} aria-label={t.quitarUno(t.criterios[k])}>{t.sinValor}</button>
                )}
              </div>
              {/* La barra mide lo que aporta: su largo total es el peso del criterio; lo relleno, peso × valor ÷ 5. */}
              <div className="puntaje-aporte" data-prueba={`puntaje-aporte-${k}`} data-puntos={aporte ?? 'sin'}>
                <span className="puntaje-pista" style={{ width: `${(PESOS[k] / PESO_MAYOR) * 100}%` }} aria-hidden="true">
                  <span className="puntaje-relleno" style={{ width: `${v === null ? 0 : (v / VALOR_MAXIMO) * 100}%` }} />
                </span>
                <span className="puntaje-cuenta">{aporte === null ? <span className="tenue">{t.sinAporte}</span> : t.aporte(PESOS[k], v ?? 0, aporte)}</span>
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="ayuda sin-margen">{t.formula} {t.nota}</p>
      {!datos.abierta && <p className="tenue sin-margen" data-prueba="puntaje-cerrada">{t.cerrada}</p>}
      {fallas.length > 0 && <p className="texto-rojo sin-margen" role="alert" data-prueba="puntaje-fallas">{fallas.join(' ')}</p>}
      {datos.abierta && (
        <div className="botones">
          <button type="button" className="boton boton-principal" disabled={!cambio} onClick={() => { void guardar(); }} data-prueba="puntaje-guardar">{t.guardar}</button>
          <button type="button" className="boton" onClick={() => { setValores(JSON.parse(guardado) as Valores); setFallas([]); setAbierto(false); }} data-prueba="puntaje-cancelar">{textos.cancelar}</button>
          {puestos > 0 && <button type="button" className="boton-enlace" onClick={() => { setValores({ ...SIN_VALORES }); setDicho(''); setFallas([]); }} data-prueba="puntaje-quitar">{t.quitar}</button>}
        </div>
      )}
      {!datos.abierta && <div className="botones"><button type="button" className="boton boton-chico" onClick={() => setAbierto(false)} data-prueba="puntaje-cerrar">{t.ocultar}</button></div>}
      </>}
    </section>
  );
}
