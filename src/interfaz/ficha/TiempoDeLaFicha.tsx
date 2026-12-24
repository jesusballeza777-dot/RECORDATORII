import { useEffect, useRef, useState } from 'react';
import type { EstadoFicha, ResultadoTiempo, TiempoDeFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { textosDeFalla } from '../formato';
import { numeroDeFicha, textos } from '../textos';

const tt = textos.rendimiento.tiempo, t = tt.enFicha;
const dur = tt.duracion;

/**
 * «Tiempo» en la ficha (F05, H05.3): lo estimado contra lo que de verdad se le ha dedicado, y el reloj a un clic.
 * Iniciar el reloj aquí detiene el que corría en otra parte: nunca corren dos.
 */
export function TiempoDeLaFicha({ fichaId, estado, alVerElDia }: { fichaId: string; estado: EstadoFicha; alVerElDia: () => void }) {
  const { datos, recargar } = useConsulta<TiempoDeFicha>('tiempoDeFicha', { fichaId });
  const [fallas, setFallas] = useState<string[]>([]);
  const [dicho, setDicho] = useState('');
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);
  useEffect(() => { const r = setInterval(recargar, 30_000); return () => clearInterval(r); }, [recargar]);
  if (!datos || !datos.disponible) return null;
  const cerrada = estado === 'completada' || estado === 'cancelada';
  const c = datos.enCurso;

  async function mandar(nombre: 'iniciarTiempo' | 'detenerTiempo', entrada: unknown, alLograr: (r: ResultadoTiempo) => string): Promise<void> {
    if (ocupado.current) return;
    ocupado.current = true;
    setDicho('');
    try {
      const r = await ordenar<ResultadoTiempo>(nombre, operacionId, entrada);
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setFallas([]); setDicho(alLograr(r.datos));
    } finally { ocupado.current = false; }
  }

  return (
    <section className={`tarjeta tiempo-de-ficha${datos.deEstaFicha ? ' reloj-corriendo' : ''}`} aria-labelledby="titulo-tiempo-ficha" data-prueba="tiempo-de-ficha" data-corriendo={datos.deEstaFicha ? 'si' : 'no'}>
      <h2 id="titulo-tiempo-ficha">{t.titulo}</h2>
      <dl className="tiempo-de-ficha-datos">
        <div><dt>{t.estimado}</dt><dd data-prueba="ficha-tiempo-estimado" data-min={datos.estimadoMin ?? 'sin-estimado'}>{datos.estimadoMin === null ? <span className="tenue">{t.sinEstimado}</span> : dur(datos.estimadoMin)}</dd></div>
        <div><dt>{t.real}</dt><dd data-prueba="ficha-tiempo-real" data-min={datos.realMin ?? 'sin-registro'}>
          {datos.realMin === null ? <span className="tenue">{t.sinRegistro}</span> : <><strong>{dur(datos.realMin)}</strong> <span className="tenue">{t.tramos(datos.tramos)}</span></>}
        </dd></div>
      </dl>
      {datos.diferenciaMin !== null && (
        <p className="sin-margen" data-prueba="ficha-tiempo-diferencia" data-min={datos.diferenciaMin}>
          {datos.diferenciaMin === 0 ? t.igual : datos.diferenciaMin > 0 ? t.mas(dur(datos.diferenciaMin)) : t.menos(dur(-datos.diferenciaMin))}
        </p>
      )}
      {datos.deEstaFicha && c && <p className="sin-margen reloj-aviso" role="status" data-prueba="ficha-reloj-corriendo"><span className="reloj-pulso" aria-hidden="true" />{t.corriendoAqui(c.desde, dur(c.minutos))}</p>}
      {!datos.deEstaFicha && c && !cerrada && (
        <p className="tenue sin-margen" data-prueba="ficha-reloj-en-otra">{t.corriendoEnOtra(c.ficha ? numeroDeFicha(c.ficha.numero) : tt.categorias[c.categoria])}</p>
      )}
      {cerrada && !datos.deEstaFicha && <p className="tenue sin-margen">{t.cerrada}</p>}
      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="ficha-tiempo-dicho">{dicho}</p>}
      {fallas.length > 0 && <p className="texto-rojo sin-margen" role="alert" data-prueba="ficha-tiempo-fallas">{fallas.join(' ')}</p>}
      <div className="botones">
        {datos.deEstaFicha && c
          ? <button type="button" className="boton boton-principal" data-prueba="ficha-reloj-detener" disabled={c.olvidado}
              onClick={() => void mandar('detenerTiempo', { registroId: c.id, version: c.version }, (r) => tt.dicho.detenido(dur(r.minutos)))}>{t.detener}</button>
          : !cerrada && <button type="button" className="boton" data-prueba="ficha-reloj-iniciar"
              onClick={() => void mandar('iniciarTiempo', { categoria: 'trabajo', fichaId }, (r) => (r.detenidoId ? tt.dicho.iniciadoYDetenido : tt.dicho.iniciado))}>{t.iniciar}</button>}
        <button type="button" className="boton-enlace" data-prueba="ficha-tiempo-ver" onClick={alVerElDia}>{t.verElDia}</button>
      </div>
      {datos.deEstaFicha && c?.olvidado && <p className="texto-rojo sin-margen">{tt.reloj.olvidado}</p>}
    </section>
  );
}
