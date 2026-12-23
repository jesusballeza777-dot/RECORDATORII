import { useState } from 'react';
import type { MesDeCredito } from '../../compartido/tipos';
import { conUnDecimal, mesesDelAnio } from '../../dominio/credito';
import { pesosDe } from '../../dominio/condiciones';
import { textos } from '../textos';

const t = textos.credito.grafica;
// Medidas del dibujo (unidades del viewBox). Un solo eje: porcentaje de las compras, de 0 a 100.
const ANCHO = 760, ALTO = 280, IZQ = 44, DER = 92, ARRIBA = 18, ABAJO = 30;
const PLANO = { x0: IZQ, x1: ANCHO - DER, y0: ARRIBA, y1: ALTO - ABAJO };
const BANDA = (PLANO.x1 - PLANO.x0) / 12, GRUESO = 20, RADIO = 4;
const y = (pb: number): number => PLANO.y1 - (Math.min(10_000, Math.max(0, pb)) / 10_000) * (PLANO.y1 - PLANO.y0);
const centro = (i: number): number => PLANO.x0 + BANDA * (i + 0.5);

/** Columna con la punta redondeada y la base recta. */
function columna(x: number, arriba: number): string {
  const alto = PLANO.y1 - arriba, r = Math.min(RADIO, alto, GRUESO / 2);
  return `M${x},${PLANO.y1} V${arriba + r} Q${x},${arriba} ${x + r},${arriba} H${x + GRUESO - r} Q${x + GRUESO},${arriba} ${x + GRUESO},${arriba + r} V${PLANO.y1} Z`;
}

/**
 * Grafica mensual (H03.8): columnas con el porcentaje a credito de cada mes, linea con el acumulado y la meta
 * como referencia. Los mismos numeros estan en la tabla de abajo; al pasar el raton o con el teclado se leen por mes.
 */
export function GraficaDeCredito({ anio, meses, objetivoPb }: { anio: number; meses: MesDeCredito[]; objetivoPb: number }) {
  const [activo, setActivo] = useState<number | null>(null);
  const porMes = new Map(meses.map((m) => [m.mes, m]));
  const delAnio = mesesDelAnio(anio);
  const puntos = delAnio.flatMap((mes, i) => {
    const m = porMes.get(mes);
    return m && m.acumuladoPb !== null ? [{ i, x: centro(i), y: y(m.acumuladoPb), pb: m.acumuladoPb }] : [];
  });
  const ultimo = puntos.at(-1);
  const yMeta = y(objetivoPb);
  const elegido = activo === null ? null : { i: activo, mes: delAnio[activo]!, datos: porMes.get(delAnio[activo]!) ?? null };
  // El valor del final de la linea va a su derecha, fuera de la columna. En diciembre no hay lugar: va arriba (o abajo si ahi pasa la raya de la meta).
  const alLado = ultimo !== undefined && ultimo.i < 11;
  const etiquetaArriba = ultimo ? !(ultimo.y - 24 < yMeta && yMeta < ultimo.y - 4) : true;

  return (
    <div className="grafica-credito" data-prueba="credito-grafica">
      <div className="grafica-leyenda" aria-hidden="true">
        <span><i className="clave-columna" /> {t.delMes}</span>
        <span><i className="clave-linea" /> {t.acumulado}</span>
        <span><i className="clave-meta" /> {t.meta(conUnDecimal(objetivoPb))}</span>
      </div>
      <div className="grafica-lienzo" onPointerLeave={() => setActivo(null)}>
        <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={t.descripcion(anio)}>
          {[0, 2500, 5000, 7500, 10_000].map((pb) => (
            <g key={pb}>
              <line className="grafica-rejilla" x1={PLANO.x0} x2={PLANO.x1} y1={y(pb)} y2={y(pb)} />
              <text className="grafica-eje" x={PLANO.x0 - 8} y={y(pb) + 4} textAnchor="end">{pb / 100}%</text>
            </g>
          ))}
          {delAnio.map((mes, i) => (
            <text key={mes} className={`grafica-eje${activo === i ? ' grafica-eje-activo' : ''}`} x={centro(i)} y={ALTO - 9} textAnchor="middle">{textos.credito.mesesCortos[i]}</text>
          ))}
          {delAnio.map((mes, i) => {
            const m = porMes.get(mes);
            return m && m.delMesPb !== null && m.delMesPb > 0
              ? <path key={mes} className={`grafica-columna${activo === i ? ' grafica-activa' : ''}`} d={columna(centro(i) - GRUESO / 2, y(m.delMesPb))} />
              : null;
          })}
          <line className="grafica-meta" x1={PLANO.x0} x2={PLANO.x1} y1={yMeta} y2={yMeta} />
          <text className="grafica-rotulo" x={PLANO.x1 + 8} y={yMeta + 4} data-prueba="grafica-meta">{t.meta(conUnDecimal(objetivoPb))}</text>
          {puntos.length > 1 && <polyline className="grafica-linea" points={puntos.map((p) => `${p.x},${p.y}`).join(' ')} />}
          {puntos.map((p) => <circle key={p.i} className="grafica-punto" cx={p.x} cy={p.y} r={activo === p.i ? 6 : 4.5} />)}
          {ultimo && (
            <text className="grafica-rotulo grafica-rotulo-fuerte" data-prueba="grafica-acumulado"
              x={alLado ? ultimo.x + GRUESO / 2 + 8 : ultimo.x} y={alLado ? ultimo.y + 4 : etiquetaArriba ? ultimo.y - 11 : ultimo.y + 21} textAnchor={alLado ? 'start' : 'middle'}>
              {conUnDecimal(ultimo.pb)}%
            </text>
          )}
          {/* Una zona por mes, mas grande que la marca, para el raton y el teclado. */}
          {delAnio.map((mes, i) => (
            <rect key={mes} className="grafica-zona" x={PLANO.x0 + BANDA * i} y={PLANO.y0} width={BANDA} height={PLANO.y1 - PLANO.y0} tabIndex={0}
              aria-label={t.zona(textos.credito.meses[i]!, porMes.get(mes) ?? null)} data-prueba={`grafica-mes-${i + 1}`}
              onPointerEnter={() => setActivo(i)} onPointerMove={() => setActivo(i)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)} />
          ))}
        </svg>
        {elegido && (
          <div className={`grafica-globo${elegido.i > 7 ? ' grafica-globo-izq' : ''}`} role="status" data-prueba="grafica-globo"
            style={{ left: `${(centro(elegido.i) / ANCHO) * 100}%` }}>
            <strong>{textos.credito.meses[elegido.i]} {anio}</strong>
            {elegido.datos ? (
              <dl>
                <div><dt><i className="clave-linea" /> {t.acumulado}</dt><dd>{elegido.datos.acumuladoPb === null ? t.sinCompras : `${conUnDecimal(elegido.datos.acumuladoPb)}%`}</dd></div>
                <div><dt><i className="clave-columna" /> {t.delMes}</dt><dd>{elegido.datos.delMesPb === null ? t.sinCompras : `${conUnDecimal(elegido.datos.delMesPb)}%`}</dd></div>
                <div><dt>{t.total}</dt><dd>${pesosDe(elegido.datos.totalCentavos)}</dd></div>
                <div><dt>{t.aCredito}</dt><dd>${pesosDe(elegido.datos.creditoCentavos)}</dd></div>
              </dl>
            ) : <span className="tenue">{t.sinMedicion}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
