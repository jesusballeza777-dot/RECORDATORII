import { pesosDe } from './condiciones';
import { mesDeUnDia, mesesDeUnMesAOtro, sumarMeses } from './fechas';

// F06 · H06.1 Proyeccion lineal y por curva planeada (15.5, T19). Solo reglas: reciben numeros y devuelven numeros.
// «Es un calculo con un supuesto, no una probabilidad»: quien lo enseña lo tiene que decir.
// Todo se cuenta en «lo logrado desde el punto de partida», en la unidad del objetivo. Casos a mano: docs/CASOS-F06.md.

export const TODO_EN_PB = 10_000;
/** Los decimales se redondean a dos, una sola vez y al final. */
const dos = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;
/** Lo que hay que hacer por mes se redondea hacia ARRIBA: con 8.33 por mes no se llega a 100 en doce meses; con 8.34 si. */
const dosArriba = (x: number): number => Math.ceil(x * 100 - 1e-7) / 100;
/** El rango en el que cabe lo logrado, contado desde la partida. */
export interface LimitesDeLogro { minimo: number; maximo: number }
const acotar = (x: number, l: LimitesDeLogro | null | undefined): number => (l ? Math.min(l.maximo, Math.max(l.minimo, x)) : x);
/**
 * Un indicador tiene un rango (de 0 al maximo de su unidad: un porcentaje no pasa de 100 % ni baja de 0): la proyeccion no se sale de el.
 * `otros`: valores que un escenario supone a proposito fuera del rango; lo ensanchan.
 */
export function limitesDeLogro(partida: number, sentido: 1 | -1, maximoDeLaUnidad: number, otros: readonly number[] = []): LimitesDeLogro {
  const piso = Math.min(0, ...otros), techo = Math.max(maximoDeLaUnidad, ...otros);
  return sentido === 1 ? { minimo: piso - partida, maximo: techo - partida } : { minimo: partida - techo, maximo: partida - piso };
}

export interface DatosParaProyectar {
  /** A cuanto hay que llegar, contado desde el punto de partida. null: no hay meta en esta unidad (credito sin estimado). */
  meta: number | null;
  /** Lo avanzado desde el punto de partida. */
  logrado: number;
  transcurridos: number; totales: number;
  /** Supuesto de un escenario: lo que se hara por mes de aqui en adelante. Sin el, se sigue al ritmo que se lleva. */
  ritmoFuturo?: number | null;
  /** El periodo sigue abierto (hoy no pasa de la fecha de corte): aunque ya no queden meses por contar, todavia no es el resultado final. */
  enCurso?: boolean;
  /** El rango del indicador; lo proyectado no se sale de el. */
  limites?: LimitesDeLogro | null;
}

export interface ProyeccionLineal {
  transcurridos: number; totales: number; restantes: number;
  /** logrado ÷ transcurridos. null: todavia no hay meses transcurridos («sin datos»). */
  ritmo: number | null;
  /** A donde se llega al final. Sin meses restantes es el resultado final (lo logrado). null: sin datos. */
  proyectado: number | null;
  /** meta − logrado, nunca negativo. null: no hay meta. */
  faltan: number | null;
  /** faltan ÷ restantes, redondeado hacia arriba. null: no hay meta o ya no quedan meses. */
  necesario: number | null;
  /** Ya no quedan meses y el periodo cerro: lo proyectado es el resultado final. */
  terminado: boolean;
  /** La cuenta se salia del rango del indicador y se dejo en su tope. */
  topado: boolean;
  /** ¿Lo proyectado alcanza la meta? null: no se puede decir. */
  alcanza: boolean | null;
}

/** La proyeccion del 15.5. Meta 120, 32 en 4 de 12: ritmo 8, proyectado 96, faltan 88 y 11 por mes (T19). */
export function proyeccionLineal(d: DatosParaProyectar): ProyeccionLineal {
  const totales = Math.max(0, Math.trunc(d.totales)), transcurridos = Math.max(0, Math.min(totales, Math.trunc(d.transcurridos)));
  const restantes = totales - transcurridos, sinMeses = restantes <= 0, terminado = sinMeses && d.enCurso !== true;
  const ritmo = transcurridos > 0 ? d.logrado / transcurridos : null;
  const futuro = d.ritmoFuturo ?? null;
  const cuenta = sinMeses ? d.logrado
    : futuro !== null ? d.logrado + futuro * restantes
      : ritmo === null ? null : ritmo * totales;
  const proyectado = cuenta === null ? null : sinMeses ? cuenta : acotar(cuenta, d.limites);
  const faltan = d.meta === null ? null : Math.max(0, d.meta - d.logrado);
  const necesario = faltan === null || sinMeses ? null : faltan / restantes;
  return {
    transcurridos, totales, restantes, terminado, topado: cuenta !== null && proyectado !== cuenta,
    ritmo: ritmo === null ? null : dos(ritmo), proyectado: proyectado === null ? null : dos(proyectado),
    faltan: faltan === null ? null : dos(faltan), necesario: necesario === null ? null : dosArriba(necesario),
    // Se compara sin redondear: 99.999 no «alcanza» 100.
    alcanza: d.meta === null || proyectado === null ? null : proyectado >= d.meta - 1e-9,
  };
}

// ---------------------------------------------------------------------------
// Curva planeada: un peso por mes, en puntos base, que suman 10000.
// ---------------------------------------------------------------------------

export const MAXIMO_DE_MESES_DE_CURVA = 120;

/** Lo que le falta a una curva para poder guardarse. `meses` es el numero de meses del objetivo. */
export function faltaEnCurva(pesos: readonly number[], meses: number): string[] {
  if (pesos.length !== meses || meses < 1 || meses > MAXIMO_DE_MESES_DE_CURVA) return ['CURVA_NO_CORRESPONDE'];
  if (pesos.some((p) => !Number.isSafeInteger(p) || p < 0 || p > TODO_EN_PB)) return ['PESO_INVALIDO'];
  return pesos.reduce((s, p) => s + p, 0) === TODO_EN_PB ? [] : ['CURVA_NO_SUMA'];
}

/** La curva guardada (JSON), si sigue sirviendo para estos meses. null: no hay, o ya no corresponde. */
export function curvaGuardada(json: string | null, meses: number): number[] | null {
  if (json === null) return null;
  let v: unknown;
  try { v = JSON.parse(json); } catch { return null; }
  if (!Array.isArray(v) || !v.every((x): x is number => typeof x === 'number')) return null;
  return faltaEnCurva(v, meses).length === 0 ? v : null;
}

/**
 * La curva de un objetivo por hitos: cada hito pesa en el mes de su fecha. Sin fecha, o con fecha despues del ultimo mes,
 * pesa en el ultimo; con fecha antes del primero, en el primero. null: no hay hitos o sus pesos no suman 100 %.
 */
export function curvaDeHitos(hitos: readonly { fecha: string | null; pesoPb: number }[], desdeMes: string, meses: number): number[] | null {
  if (hitos.length === 0 || meses < 1) return null;
  const pesos = Array.from({ length: meses }, () => 0);
  for (const h of hitos) {
    const lugar = h.fecha === null ? meses - 1 : mesesDeUnMesAOtro(desdeMes, mesDeUnDia(h.fecha)) - 1;
    pesos[Math.max(0, Math.min(meses - 1, h.fecha !== null && mesDeUnDia(h.fecha) < desdeMes ? 0 : lugar))]! += h.pesoPb;
  }
  return pesos.reduce((s, p) => s + p, 0) === TODO_EN_PB ? pesos : null;
}

export interface ProyeccionPorCurva {
  /** Parte del camino planeada para los meses transcurridos, en puntos base. */
  planeadoPb: number;
  /** meta × planeado. null: no hay meta. */
  planeado: number | null;
  /** logrado − planeado: positivo es ir arriba del plan. null: no hay meta. */
  desvio: number | null;
  /** logrado ÷ parte planeada. null: lo planeado a la fecha es cero («sin datos»). Sin meses restantes, lo logrado. */
  proyectado: number | null;
  /** Lo que toca hacer en cada mes que falta, segun su peso. Vacio: no hay meta o ya no quedan meses. */
  necesarioPorMes: number[];
  alcanza: boolean | null;
}

/** La misma pregunta, siguiendo la curva: si se planeaba llevar 25 % y se llevan 32, se llegaria a 128. */
export function proyeccionPorCurva(d: DatosParaProyectar, curva: readonly number[]): ProyeccionPorCurva {
  const totales = curva.length, transcurridos = Math.max(0, Math.min(totales, Math.trunc(d.transcurridos)));
  const planeadoPb = curva.slice(0, transcurridos).reduce((s, p) => s + p, 0), terminado = transcurridos >= totales;
  const planeado = d.meta === null ? null : (d.meta * planeadoPb) / TODO_EN_PB;
  const proyectado = terminado ? d.logrado : planeadoPb > 0 ? acotar((d.logrado * TODO_EN_PB) / planeadoPb, d.limites) : null;
  const faltan = d.meta === null ? null : Math.max(0, d.meta - d.logrado);
  const porVenir = curva.slice(transcurridos), pesoQueFalta = porVenir.reduce((s, p) => s + p, 0);
  // Si a los meses que faltan no se les planeo nada (todo el peso ya paso), lo que falta se reparte parejo entre ellos.
  const necesarioPorMes = faltan === null || terminado ? []
    : porVenir.map((p) => dos(pesoQueFalta > 0 ? (faltan * p) / pesoQueFalta : faltan / porVenir.length));
  return {
    planeadoPb, planeado: planeado === null ? null : dos(planeado), desvio: planeado === null ? null : dos(d.logrado - planeado),
    proyectado: proyectado === null ? null : dos(proyectado), necesarioPorMes,
    alcanza: d.meta === null || proyectado === null ? null : proyectado >= d.meta - 1e-9,
  };
}

// ---------------------------------------------------------------------------
// De un objetivo a los numeros que se proyectan.
// ---------------------------------------------------------------------------

/** Lo logrado y la meta contados desde el punto de partida. Sirve igual cuando la meta es bajar (de 20 a 8). */
export function desdeLaPartida(base: number | null, meta: number, actual: number): { logrado: number; meta: number; sentido: 1 | -1 } {
  const partida = base ?? 0, sentido = meta >= partida ? 1 : -1;
  return { logrado: (actual - partida) * sentido, meta: (meta - partida) * sentido, sentido };
}
/** De «lo logrado desde la partida» al valor que se lee en el objetivo. */
export const comoValor = (base: number | null, sentido: 1 | -1, logrado: number): number => dos((base ?? 0) + sentido * logrado);

/** Los meses de un periodo, uno por uno: de "2027-01" con 3 meses da enero, febrero y marzo. */
export const mesesDelPeriodo = (desdeMes: string, meses: number): string[] => Array.from({ length: Math.max(0, meses) }, (_, i) => sumarMeses(desdeMes, i));

/**
 * Una cifra de la proyeccion, para leerla: 96 → "96", 8.33 → "8.33", 72000000 centavos → "$720,000", 6000 puntos base → "60.0".
 * El porcentaje va sin signo: quien lo enseña dice si es un nivel («60.0%») o una diferencia («5.0 puntos»).
 */
export function cifraDeProyeccion(x: number, unidad: 'porcentaje' | 'cantidad' | 'dinero'): string {
  const signo = x < 0 ? '-' : '', v = Math.abs(x);
  if (unidad === 'dinero') return `${signo}$${pesosDe(Math.round(v))}`;
  if (unidad === 'porcentaje') return `${signo}${(Math.round(v / 10) / 10).toFixed(1)}`;
  const [enteros, decimales] = dos(v).toString().split('.');
  return `${signo}${enteros!.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decimales === undefined ? '' : `.${decimales}`}`;
}
