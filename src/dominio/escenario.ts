import { aCentavos, aPuntosBase } from './condiciones';
import { aValorDeObjetivo, MAXIMO_DE_UNIDAD, valorDeObjetivoEditable } from './plan';
import { comoValor, desdeLaPartida, limitesDeLogro, proyeccionLineal, proyeccionPorCurva, type ProyeccionLineal, type ProyeccionPorCurva } from './proyeccion';

// F06 · H06.2 Escenarios: cambiar supuestos sin tocar datos (16.9, 13.4). Solo reglas.
// Un escenario parte de los datos reales de un objetivo y cambia hasta cinco supuestos. Devuelve numeros nuevos: no escribe nada.
// Casos a mano: docs/CASOS-F06.md, seccion 4.

export const MAXIMO_DE_MESES_DE_ESCENARIO = 600;
export const MAXIMO_DE_ESCENARIOS_POR_OBJETIVO = 20;
export const LARGO_DEL_NOMBRE_DE_ESCENARIO = 80;
/** Ningun supuesto pasa de aqui (lo mismo que el mayor valor de un objetivo en dinero). */
const TOPE = 100_000_000_000_00;

/** Los datos reales de un objetivo, tal como se leen en el: valores, no «lo avanzado desde la partida». */
export interface BaseDeEscenario {
  unidad: 'porcentaje' | 'cantidad' | 'dinero';
  partida: number;
  /** null: no hay meta en esta unidad (credito sin estimado de compras). */
  meta: number | null;
  /** null: el objetivo todavia no tiene datos. */
  actual: number | null;
  transcurridos: number; totales: number;
  curva: number[] | null;
}

export interface SupuestosDeEscenario {
  /** Valores del objetivo: a donde hay que llegar y donde se va. */
  meta: number | null; actual: number;
  transcurridos: number; totales: number;
  /** Lo que se hara por mes de aqui en adelante. null: el mismo ritmo que se lleva. */
  ritmoFuturo: number | null;
}

/** De los numeros de una proyeccion (contados desde la partida) a los datos reales como se leen en el objetivo. */
export function baseDeEscenario(b: {
  unidad: BaseDeEscenario['unidad']; partida: number; sentido: 1 | -1; meta: number | null; logrado: number; sinDatos: string | null;
  transcurridos: number; totales: number; curva: { pesos: number[] } | null;
}): BaseDeEscenario {
  return {
    unidad: b.unidad, partida: b.partida, meta: b.meta === null ? null : comoValor(b.partida, b.sentido, b.meta),
    actual: b.sinDatos !== null ? null : comoValor(b.partida, b.sentido, b.logrado), transcurridos: b.transcurridos, totales: b.totales, curva: b.curva?.pesos ?? null,
  };
}

/** Los supuestos de arranque: los datos reales, sin cambiar nada. Sin datos, se arranca en la partida con cero meses. */
export const supuestosReales = (b: BaseDeEscenario): SupuestosDeEscenario =>
  ({ meta: b.meta, actual: b.actual ?? b.partida, transcurridos: b.actual === null ? 0 : b.transcurridos, totales: Math.max(1, b.totales), ritmoFuturo: null });

/** Lo que le falta a unos supuestos para poder calcularse. */
export function faltaEnSupuestos(s: SupuestosDeEscenario, b: BaseDeEscenario): string[] {
  const f: string[] = [];
  const valor = (x: number): boolean => Number.isSafeInteger(x) && Math.abs(x) <= TOPE;
  if (!Number.isInteger(s.totales) || s.totales < 1 || s.totales > MAXIMO_DE_MESES_DE_ESCENARIO) f.push('MESES_TOTALES_INVALIDOS');
  else if (!Number.isInteger(s.transcurridos) || s.transcurridos < 0 || s.transcurridos > s.totales) f.push('MESES_TRANSCURRIDOS_INVALIDOS');
  if (!valor(s.actual) || (s.meta !== null && !valor(s.meta))) f.push('SUPUESTO_INVALIDO');
  else if (s.meta !== null && s.meta === b.partida) f.push('META_IGUAL_A_PARTIDA');
  if (s.ritmoFuturo !== null && (!Number.isFinite(s.ritmoFuturo) || s.ritmoFuturo < 0 || s.ritmoFuturo > TOPE)) f.push('SUPUESTO_INVALIDO');
  return [...new Set(f)];
}

/** Que supuestos son distintos de los datos reales. Sirve para decirlo en la pantalla y en el historial. */
export function supuestosCambiados(s: SupuestosDeEscenario, b: BaseDeEscenario): (keyof SupuestosDeEscenario)[] {
  const r = supuestosReales(b);
  return (['meta', 'actual', 'transcurridos', 'totales', 'ritmoFuturo'] as const).filter((k) => s[k] !== r[k]);
}

/**
 * Los mismos supuestos, puestos al dia: lo que el escenario cambio a proposito se conserva; lo que solo copiaba
 * los datos reales de entonces toma los de hoy. Asi «si hago 11 por mes» sigue queriendo decir eso con datos nuevos.
 */
export function supuestosAlDia(s: SupuestosDeEscenario, entonces: BaseDeEscenario, hoy: BaseDeEscenario): SupuestosDeEscenario {
  const cambiados = supuestosCambiados(s, entonces), real = supuestosReales(hoy);
  return {
    meta: cambiados.includes('meta') ? s.meta : real.meta, actual: cambiados.includes('actual') ? s.actual : real.actual,
    transcurridos: cambiados.includes('transcurridos') ? s.transcurridos : real.transcurridos, totales: cambiados.includes('totales') ? s.totales : real.totales,
    ritmoFuturo: s.ritmoFuturo,
  };
}

// --- Como se escriben los supuestos en un campo ---

/** Un ritmo por mes: "11" o "8.5" en cantidad, "7,500,000" pesos en dinero, "2.5" puntos en porcentaje. null: eso no es un ritmo. */
export function aRitmo(texto: string, unidad: BaseDeEscenario['unidad']): number | null {
  if (unidad === 'porcentaje') return aPuntosBase(texto);
  if (unidad === 'dinero') return aCentavos(texto);
  const t = texto.replace(/[\s,]/g, '');
  return /^\d{1,10}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}
/** Un valor del objetivo escrito en un campo; en cantidad admite negativos (una meta que es bajar puede suponerse por debajo de cero). */
export function aValorSupuesto(texto: string, unidad: BaseDeEscenario['unidad']): number | null {
  const t = texto.trim(), negativo = unidad === 'cantidad' && /^[-−]/.test(t);
  const v = aValorDeObjetivo(negativo ? t.slice(1) : t, unidad);
  return v === null ? null : negativo ? -v : v;
}
/** Meses: un entero sin signo. */
export const aMeses = (texto: string): number | null => (/^\d{1,4}$/.test(texto.trim()) ? Number(texto.trim()) : null);
export const valorSupuestoEditable = (v: number, unidad: BaseDeEscenario['unidad']): string =>
  (v < 0 ? `-${valorDeObjetivoEditable(-v, unidad)}` : valorDeObjetivoEditable(v, unidad));
export const ritmoEditable = (v: number, unidad: BaseDeEscenario['unidad']): string =>
  (unidad === 'cantidad' ? String(v) : valorDeObjetivoEditable(Math.round(v), unidad));
/** El ritmo necesario puesto en el campo: hacia arriba al centavo o a la centesima de punto, para que con el si se llegue. */
export const ritmoQueAlcanza = (necesario: number, unidad: BaseDeEscenario['unidad']): string =>
  (unidad === 'cantidad' ? String(necesario) : valorDeObjetivoEditable(Math.ceil(necesario - 1e-7), unidad));

export interface ResultadoDeEscenario {
  partida: number; sentido: 1 | -1;
  /** Contados desde la partida, como en una proyeccion. */
  meta: number | null; logrado: number;
  lineal: ProyeccionLineal;
  /** Solo si el escenario conserva los meses de la curva planeada. */
  porCurva: ProyeccionPorCurva | null;
  proyectadoComoValor: number | null;
  alcanza: boolean | null;
}

/** El escenario resuelto. No toca la base: devuelve cifras nuevas con las mismas cuentas de la proyeccion (15.5). */
export function resolverEscenario(b: BaseDeEscenario, s: SupuestosDeEscenario, enCurso = false): ResultadoDeEscenario {
  // Sin meta se toma la partida para saber el sentido; la cuenta sigue sin meta.
  const d = desdeLaPartida(b.partida, s.meta ?? b.meta ?? b.partida, s.actual);
  // El mismo rango que la proyeccion real, ensanchado si el escenario supone a proposito un valor fuera de el.
  const limites = limitesDeLogro(b.partida, d.sentido, MAXIMO_DE_UNIDAD[b.unidad], [s.actual, ...(s.meta === null ? [] : [s.meta])]);
  const datos = { meta: s.meta === null ? null : d.meta, logrado: d.logrado, transcurridos: s.transcurridos, totales: s.totales, ritmoFuturo: s.ritmoFuturo, enCurso, limites };
  const lineal = proyeccionLineal(datos);
  // La curva se escribio para los meses reales: con otro numero de meses ya no aplica. Tampoco con un ritmo propio (ese ya es el plan).
  const porCurva = b.curva !== null && b.curva.length === s.totales && s.ritmoFuturo === null ? proyeccionPorCurva(datos, b.curva) : null;
  return {
    partida: b.partida, sentido: d.sentido, meta: datos.meta, logrado: d.logrado, lineal, porCurva,
    proyectadoComoValor: lineal.proyectado === null ? null : comoValor(b.partida, d.sentido, lineal.proyectado), alcanza: lineal.alcanza,
  };
}
