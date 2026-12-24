import { useState, type KeyboardEvent } from 'react';
import { cifraDeProyeccion, TODO_EN_PB } from '../../dominio/proyeccion';
import { textos } from '../textos';

const t = textos.plan.proyecciones.grafica;
// Medidas del dibujo (unidades del viewBox). Un solo eje: el valor del objetivo.
const ANCHO = 760, ALTO = 250, IZQ = 86, DER = 104, ARRIBA = 22, ABAJO = 30;
const PLANO = { x0: IZQ, x1: ANCHO - DER, y0: ARRIBA, y1: ALTO - ABAJO };

/** Lo que se dibuja. Sirve igual para la proyeccion real y para un escenario (H06.2). */
export interface DatosDeGrafica {
  nombre: string; unidad: 'porcentaje' | 'cantidad' | 'dinero';
  /** Meses AAAA-MM del periodo. */
  meses: string[];
  partida: number; sentido: 1 | -1;
  /** Contados desde la partida. */
  meta: number | null; logrado: number; transcurridos: number;
  historia: { mes: number; logrado: number }[];
  /** A donde se llega al final si se sigue igual. null: sin datos. */
  proyectado: number | null;
  /** Pesos de la curva planeada. null: plan parejo. */
  curva: number[] | null;
  /** Como se llama la linea punteada. Sin el, «Si sigues igual»; un escenario con ritmo propio la llama de otro modo. */
  rotuloDeProyeccion?: string | undefined;
}

/** Un paso «redondo» para el eje: 1, 2, 2.5 o 5 por una potencia de diez. */
function pasoRedondo(rango: number): number {
  const crudo = rango / 4, potencia = 10 ** Math.floor(Math.log10(crudo));
  return [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= crudo)!;
}
const nombreDeMes = (mes: string, corto: boolean): string => (corto ? textos.credito.mesesCortos : textos.credito.meses)[Number(mes.slice(5)) - 1]!;

/**
 * El camino de un objetivo (H06.1): lo logrado mes a mes, la proyeccion «si sigues igual» (punteada), el plan y la meta.
 * Las mismas cifras estan escritas arriba de la grafica; al pasar el raton o con el teclado se leen por mes.
 */
export function GraficaDeProyeccion({ d }: { d: DatosDeGrafica }) {
  const [senalado, setActivo] = useState<number | null>(null);
  const [parada, setParada] = useState(1);
  const totales = d.meses.length, rotulo = d.rotuloDeProyeccion ?? t.proyeccion;
  if (totales === 0) return null;
  // Si el periodo se acorto (un escenario con menos meses), el mes que estaba señalado puede ya no existir: se suelta.
  const activo = senalado !== null && senalado >= 1 && senalado <= totales ? senalado : null, conFoco = Math.min(Math.max(parada, 1), totales);
  /** Flechas, Inicio y Fin: de un mes a otro sin salir de la grafica. El tabulador entra una vez y sale. */
  const mover = (ev: KeyboardEvent<SVGRectElement>, k: number): void => {
    const a = ev.key === 'ArrowRight' ? k + 1 : ev.key === 'ArrowLeft' ? k - 1 : ev.key === 'Home' ? 1 : ev.key === 'End' ? totales : null;
    if (a === null || a < 1 || a > totales) return;
    ev.preventDefault();
    setParada(a);
    ev.currentTarget.parentElement?.querySelector<SVGRectElement>(`[data-mes="${a}"]`)?.focus();
  };
  const nivel = (x: number): string => `${cifraDeProyeccion(d.partida + d.sentido * x, d.unidad)}${d.unidad === 'porcentaje' ? '%' : ''}`;
  // Cada serie, contada desde la partida, al terminar el mes k (k = 0 es el arranque).
  const acumulado = (k: number): number => (d.curva ? d.curva.slice(0, k).reduce((s, p) => s + p, 0) / TODO_EN_PB : k / totales);
  const plan = d.meta === null ? null : Array.from({ length: totales + 1 }, (_, k) => d.meta! * acumulado(k));
  const real = [{ mes: 0, logrado: 0 }, ...d.historia.filter((h) => h.mes > 0 && h.mes < d.transcurridos), ...(d.transcurridos > 0 ? [{ mes: d.transcurridos, logrado: d.logrado }] : [])];
  const quedan = totales - d.transcurridos;
  const futuro = (k: number): number | null => (d.proyectado === null || k < d.transcurridos || quedan <= 0 ? null : d.logrado + ((d.proyectado - d.logrado) * (k - d.transcurridos)) / quedan);
  const hayProyeccion = d.proyectado !== null && quedan > 0;

  // Escala: de la partida a lo mas lejano que se dibuja, con pasos redondos.
  const valores = [0, d.logrado, ...(d.meta === null ? [] : [d.meta]), ...(d.proyectado === null ? [] : [d.proyectado]), ...real.map((r) => r.logrado)].map((x) => d.partida + d.sentido * x);
  const minimo = Math.min(...valores), maximo = Math.max(...valores), paso = pasoRedondo(Math.max(maximo - minimo, 1e-9));
  const piso = Math.floor(minimo / paso) * paso, techo = Math.max(Math.ceil(maximo / paso) * paso, piso + paso);
  const marcas = Array.from({ length: Math.round((techo - piso) / paso) + 1 }, (_, i) => piso + i * paso);
  const x = (k: number): number => PLANO.x0 + ((PLANO.x1 - PLANO.x0) * k) / totales;
  const y = (desdeLaPartida: number): number => PLANO.y1 - ((d.partida + d.sentido * desdeLaPartida - piso) / (techo - piso)) * (PLANO.y1 - PLANO.y0);
  const eje = (v: number): string => `${cifraDeProyeccion(v, d.unidad)}${d.unidad === 'porcentaje' ? '%' : ''}`;
  const cadaCuantos = Math.ceil(totales / 12);

  const yMeta = d.meta === null ? null : y(d.meta), yFinal = hayProyeccion ? y(d.proyectado!) : null;
  // Los dos rotulos de la derecha no se enciman: si quedan cerca, el de la proyeccion se aparta hacia su lado.
  const cerca = yMeta !== null && yFinal !== null && Math.abs(yMeta - yFinal) < 16;
  const yRotuloFinal = yFinal === null ? null : cerca ? (yFinal <= yMeta! ? yMeta! - 16 : yMeta! + 16) : yFinal;
  const elegido = activo === null ? null : {
    k: activo, real: real.find((r) => r.mes === activo && activo > 0) ?? null, futuro: activo > d.transcurridos ? futuro(activo) : null, plan: plan?.[activo] ?? null,
  };

  return (
    <div className="grafica-credito grafica-de-proyeccion" data-prueba="grafica-proyeccion">
      <div className="grafica-leyenda" aria-hidden="true">
        <span><i className="clave-linea" /> {t.real}</span>
        {hayProyeccion && <span><i className="clave-proyeccion" /> {rotulo}</span>}
        {plan && <span><i className="clave-plan" /> {d.curva ? t.plan : t.planParejo}</span>}
        {d.meta !== null && <span><i className="clave-meta" /> {t.meta(nivel(d.meta))}</span>}
      </div>
      <div className="grafica-lienzo" onPointerLeave={() => setActivo(null)}>
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="group" aria-label={t.descripcion(d.nombre)}>
          {marcas.map((v) => {
            const yy = PLANO.y1 - ((v - piso) / (techo - piso)) * (PLANO.y1 - PLANO.y0);
            return (
              <g key={v}>
                <line className="grafica-rejilla" x1={PLANO.x0} x2={PLANO.x1} y1={yy} y2={yy} />
                <text className="grafica-eje" x={PLANO.x0 - 8} y={yy + 4} textAnchor="end">{eje(v)}</text>
              </g>
            );
          })}
          {d.meses.map((mes, i) => (i % cadaCuantos === 0 || i === totales - 1) && (
            <text key={mes} className={`grafica-eje${activo === i + 1 ? ' grafica-eje-activo' : ''}`} x={x(i + 0.5)} y={ALTO - 9} textAnchor="middle">{nombreDeMes(mes, true)}</text>
          ))}
          {d.transcurridos > 0 && d.transcurridos < totales && (
            <>
              <line className="grafica-hoy" x1={x(d.transcurridos)} x2={x(d.transcurridos)} y1={PLANO.y0} y2={PLANO.y1} />
              <text className="grafica-eje" x={x(d.transcurridos)} y={PLANO.y0 - 8} textAnchor="middle">{t.hoy}</text>
            </>
          )}
          {plan && <polyline className="grafica-plan" points={plan.map((v, k) => `${x(k)},${y(v)}`).join(' ')} />}
          {yMeta !== null && (
            <>
              <line className="grafica-meta" x1={PLANO.x0} x2={PLANO.x1} y1={yMeta} y2={yMeta} />
              <text className="grafica-rotulo" x={PLANO.x1 + 8} y={yMeta + 4} data-prueba="grafica-meta">{t.meta(nivel(d.meta!))}</text>
            </>
          )}
          {hayProyeccion && <line className="grafica-proyectada" x1={x(d.transcurridos)} y1={y(d.logrado)} x2={x(totales)} y2={yFinal!} />}
          {real.length > 1 && <polyline className="grafica-linea" points={real.map((r) => `${x(r.mes)},${y(r.logrado)}`).join(' ')} />}
          {real.filter((r) => r.mes > 0).map((r) => <circle key={r.mes} className="grafica-punto" cx={x(r.mes)} cy={y(r.logrado)} r={activo === r.mes ? 6 : 4.5} />)}
          {hayProyeccion && (
            <>
              <circle className="grafica-punto-hueco" cx={x(totales)} cy={yFinal!} r={activo === totales ? 6 : 4.5} />
              <text className="grafica-rotulo grafica-rotulo-fuerte" x={PLANO.x1 + 8} y={yRotuloFinal! + 4} data-prueba="grafica-proyectado">{nivel(d.proyectado!)}</text>
            </>
          )}
          {/* Una zona por mes, mas grande que la marca, para el raton y el teclado. */}
          {d.meses.map((mes, i) => {
            const k = i + 1, r = real.find((p) => p.mes === k), f = k > d.transcurridos ? futuro(k) : null;
            const partes = [...(r ? [`${t.real} ${nivel(r.logrado)}`] : []), ...(f !== null ? [`${rotulo} ${nivel(f)}`] : []), ...(plan ? [`${d.curva ? t.plan : t.planParejo} ${nivel(plan[k]!)}`] : [])];
            return (
              <rect key={mes} className="grafica-zona" x={x(i)} y={PLANO.y0} width={x(k) - x(i)} height={PLANO.y1 - PLANO.y0} tabIndex={k === conFoco ? 0 : -1} role="img" data-mes={k}
                aria-label={t.zona(`${nombreDeMes(mes, false)} ${mes.slice(0, 4)}`, partes.length > 0 ? partes : [t.sinDato])} data-prueba={`grafica-mes-${k}`}
                onPointerEnter={() => setActivo(k)} onPointerMove={() => setActivo(k)} onFocus={() => { setActivo(k); setParada(k); }} onBlur={() => setActivo(null)} onKeyDown={(ev) => mover(ev, k)} />
            );
          })}
        </svg>
        {elegido && (
          <div className={`grafica-globo${elegido.k > totales * 0.6 ? ' grafica-globo-izq' : ''}`} role="status" data-prueba="grafica-globo" style={{ left: `${(x(elegido.k - 0.5) / ANCHO) * 100}%` }}>
            <strong>{nombreDeMes(d.meses[elegido.k - 1]!, false)} {d.meses[elegido.k - 1]!.slice(0, 4)}</strong>
            {elegido.real === null && elegido.futuro === null && elegido.plan === null ? <span className="tenue">{t.sinDato}</span> : (
              <dl>
                {elegido.real !== null && <div><dt><i className="clave-linea" /> {t.real}</dt><dd>{nivel(elegido.real.logrado)}</dd></div>}
                {elegido.futuro !== null && <div><dt><i className="clave-proyeccion" /> {rotulo}</dt><dd>{nivel(elegido.futuro)}</dd></div>}
                {elegido.plan !== null && <div><dt><i className="clave-plan" /> {d.curva ? t.plan : t.planParejo}</dt><dd>{nivel(elegido.plan)}</dd></div>}
              </dl>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
