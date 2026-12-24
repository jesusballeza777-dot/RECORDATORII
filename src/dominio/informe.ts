import { pesosDe } from './condiciones';
import { puntosBase, type MedicionVigente } from './credito';
import { mesValido, sumarMeses, ultimoDiaDelMes } from './fechas';
import type { ClaveDeIndicador } from './indicadores';

// F06 · H06.3 Informe mensual y anual con corte (16.9, 15.3). Solo reglas.
// Un informe es una foto con fecha: se arma una vez con los datos del corte y no vuelve a calcularse.
// Casos a mano: docs/CASOS-F06.md, seccion 5.

export const TIPOS_DE_INFORME = ['mensual', 'anual'] as const;
export type TipoDeInforme = (typeof TIPOS_DE_INFORME)[number];
export const LARGO_DE_LA_NOTA_DE_INFORME = 1000;

/** Los dias que abarca un periodo: un mes «AAAA-MM» o un año «AAAA». null: esa clave no es un periodo de ese tipo. */
/** Los informes, del mes o del año, van de 2000 a 2200. */
export const PRIMER_ANIO_DE_INFORME = 2000, ULTIMO_ANIO_DE_INFORME = 2200;
export function diasDelInforme(tipo: TipoDeInforme, periodo: string): { desde: string; hasta: string; meses: string[] } | null {
  const anio = Number(periodo.slice(0, 4));
  if (!(anio >= PRIMER_ANIO_DE_INFORME && anio <= ULTIMO_ANIO_DE_INFORME)) return null;
  if (tipo === 'mensual') return mesValido(periodo) ? { desde: `${periodo}-01`, hasta: ultimoDiaDelMes(periodo), meses: [periodo] } : null;
  if (!/^\d{4}$/.test(periodo)) return null;
  return { desde: `${periodo}-01-01`, hasta: `${periodo}-12-31`, meses: Array.from({ length: 12 }, (_, i) => sumarMeses(`${periodo}-01`, i)) };
}
export const periodoVecinoDeInforme = (tipo: TipoDeInforme, periodo: string, paso: -1 | 1): string =>
  (tipo === 'mensual' ? sumarMeses(periodo, paso) : String(Number(periodo) + paso));
/** El periodo que contiene a un dia. */
export const periodoDeInforme = (tipo: TipoDeInforme, dia: string): string => (tipo === 'mensual' ? dia.slice(0, 7) : dia.slice(0, 4));

// --- Credito ---

export interface CifraDeCredito { totalCentavos: number; creditoCentavos: number; pb: number | null }
export interface CreditoDeInforme {
  objetivoPb: number;
  /** Las mediciones vigentes al corte que se usaron, de enero al ultimo mes del periodo, con su version. */
  mediciones: MedicionVigente[];
  /** Meses de enero al ultimo del periodo que ya habian empezado al corte y no tenian medicion. */
  mesesSinMedir: string[];
  /** Solo en el mensual: el mes del informe. null: ese mes no tenia medicion («sin medicion», no cero). */
  delMes: CifraDeCredito | null;
  /** De enero al ultimo mes del periodo. pb null: todavia no hay compras. */
  acumulado: CifraDeCredito;
}
/**
 * El credito de un informe: suma las mediciones vigentes de enero al ultimo mes del periodo. El porcentaje se trunca a la centesima.
 * `mesActual` es el mes del corte: un mes que no ha empezado no «falta medir».
 */
export function creditoDeInforme(tipo: TipoDeInforme, periodo: string, vigentes: readonly MedicionVigente[], objetivoPb: number, mesActual: string): CreditoDeInforme {
  const anio = periodo.slice(0, 4), hasta = tipo === 'mensual' ? periodo : `${anio}-12`;
  const mediciones = vigentes.filter((m) => m.mes.slice(0, 4) === anio && m.mes <= hasta).map((m) => ({ mes: m.mes, version: m.version, totalCentavos: m.totalCentavos, creditoCentavos: m.creditoCentavos }))
    .sort((a, b) => a.mes.localeCompare(b.mes));
  const total = mediciones.reduce((s, m) => s + m.totalCentavos, 0), credito = mediciones.reduce((s, m) => s + m.creditoCentavos, 0);
  const mesesSinMedir: string[] = [];
  for (let m = `${anio}-01`; m <= hasta && m <= mesActual; m = sumarMeses(m, 1)) if (!mediciones.some((x) => x.mes === m)) mesesSinMedir.push(m);
  const suyo = tipo === 'mensual' ? mediciones.find((m) => m.mes === periodo) : undefined;
  return {
    objetivoPb, mediciones, mesesSinMedir,
    delMes: suyo ? { totalCentavos: suyo.totalCentavos, creditoCentavos: suyo.creditoCentavos, pb: puntosBase(suyo.creditoCentavos, suyo.totalCentavos) } : null,
    acumulado: { totalCentavos: total, creditoCentavos: credito, pb: puntosBase(credito, total) },
  };
}

// --- Las demas partes ---

export interface IndicadorDeInforme { clave: ClaveDeIndicador; numerador: number; denominador: number; pb: number | null }
export interface ObjetivoDeInforme {
  nombre: string; fuente: 'manual' | 'credito' | 'hitos'; unidad: 'porcentaje' | 'cantidad' | 'dinero';
  /** Valores del objetivo al corte. null: sin meta en esa unidad, o sin datos. */
  meta: number | null; actual: number | null;
  /** A donde llega si sigue igual (15.5). null: sin datos. */
  proyectado: number | null;
  alcanza: boolean | null; segunPlan: boolean | null;
  /** Ya paso su fecha de corte: lo «proyectado» es el resultado final. */
  terminado: boolean;
  /** Solo el de credito: el porcentaje con el que cerraria el año y el objetivo. */
  cierrePb: number | null; objetivoPb: number | null;
}
export interface PendientesDeInforme { creados: number; completados: number; cancelados: number; abiertosAlCorte: number; vencidosAlCorte: number }
/** null = «sin registro» o «sin plan», que no es lo mismo que cero. */
export interface TiempoDeInforme { realMin: number | null; planeadoMin: number | null; diasConRegistro: number }

export interface ContenidoDeInforme {
  forma: 1; tipo: TipoDeInforme; periodo: string; desde: string; hasta: string;
  /** El periodo no habia terminado al emitir: es un informe parcial. */
  enCurso: boolean;
  nota: string | null;
  credito: CreditoDeInforme;
  /** Los seis indicadores de cada mes del periodo que ya habia empezado. */
  indicadores: { mes: string; valores: IndicadorDeInforme[] }[];
  objetivos: ObjetivoDeInforme[];
  pendientes: PendientesDeInforme;
  tiempo: TiempoDeInforme;
}
/** Dos lecturas iguales: emitir de nuevo no guarda otra version identica. */
export const mismoInforme = (a: ContenidoDeInforme, b: ContenidoDeInforme): boolean => JSON.stringify(a) === JSON.stringify(b);
export const notaDeInforme = (texto: string | null | undefined): string | null => {
  const t = (texto ?? '').replace(/\r\n?/g, '\n').trim();
  return t === '' ? null : t;
};

// --- Conciliacion: el informe contra las mediciones originales (puerta de salida de F06) ---

export interface RenglonDeConciliacion {
  mes: string;
  /** Lo que dice el informe y la version de la medicion que uso. */
  enInforme: MedicionVigente;
  /** Esa misma version, leida hoy de la base. null: no esta (no deberia pasar: las mediciones no se borran). */
  original: { totalCentavos: number; creditoCentavos: number } | null;
  coincide: boolean;
  /** La version vigente hoy, si ya no es la que uso el informe. */
  vigenteHoy: MedicionVigente | null;
}
export interface Conciliacion {
  renglones: RenglonDeConciliacion[];
  /** La suma de las mediciones originales y si es el acumulado del informe. */
  suma: { totalCentavos: number; creditoCentavos: number; pb: number | null }; sumaCoincide: boolean;
  /** Solo el mensual: el mes del informe es su medicion original. */
  delMesCoincide: boolean;
  /** Todo coincide: cada renglon, la suma y el mes. */
  concilia: boolean;
  /** Meses que cambiaron despues de emitir (una version mas nueva) o que se midieron despues. */
  cambiaronDespues: string[]; medidosDespues: string[];
}
/**
 * Compara el credito de un informe con las mediciones de la base. `todas` son todas las versiones guardadas de esos meses.
 * No corrige nada: solo dice si cada numero del informe es el de la medicion que dice haber usado.
 */
export function conciliar(tipo: TipoDeInforme, periodo: string, c: CreditoDeInforme, todas: readonly MedicionVigente[]): Conciliacion {
  const vigente = (mes: string): MedicionVigente | null => todas.filter((m) => m.mes === mes).sort((a, b) => b.version - a.version)[0] ?? null;
  const renglones = c.mediciones.map((m): RenglonDeConciliacion => {
    const o = todas.find((x) => x.mes === m.mes && x.version === m.version) ?? null, hoy = vigente(m.mes);
    return {
      mes: m.mes, enInforme: m, original: o === null ? null : { totalCentavos: o.totalCentavos, creditoCentavos: o.creditoCentavos },
      coincide: o !== null && o.totalCentavos === m.totalCentavos && o.creditoCentavos === m.creditoCentavos,
      vigenteHoy: hoy !== null && hoy.version !== m.version ? hoy : null,
    };
  });
  const total = renglones.reduce((s, r) => s + (r.original?.totalCentavos ?? 0), 0), credito = renglones.reduce((s, r) => s + (r.original?.creditoCentavos ?? 0), 0);
  const suma = { totalCentavos: total, creditoCentavos: credito, pb: puntosBase(credito, total) };
  const sumaCoincide = suma.totalCentavos === c.acumulado.totalCentavos && suma.creditoCentavos === c.acumulado.creditoCentavos && suma.pb === c.acumulado.pb;
  const suyo = tipo === 'mensual' ? renglones.find((r) => r.mes === periodo) : undefined;
  const delMesCoincide = tipo !== 'mensual' || (c.delMes === null ? suyo === undefined
    : suyo !== undefined && suyo.original !== null && suyo.original.totalCentavos === c.delMes.totalCentavos && suyo.original.creditoCentavos === c.delMes.creditoCentavos
      && puntosBase(suyo.original.creditoCentavos, suyo.original.totalCentavos) === c.delMes.pb);
  const anio = periodo.slice(0, 4), hasta = tipo === 'mensual' ? periodo : `${anio}-12`;
  return {
    renglones, suma, sumaCoincide, delMesCoincide, concilia: renglones.every((r) => r.coincide) && sumaCoincide && delMesCoincide,
    cambiaronDespues: renglones.filter((r) => r.vigenteHoy !== null).map((r) => r.mes),
    medidosDespues: [...new Set(todas.filter((m) => m.mes.slice(0, 4) === anio && m.mes <= hasta && !c.mediciones.some((x) => x.mes === m.mes)).map((m) => m.mes))].sort(),
  };
}

// --- Como se escriben las cifras de un informe: exactas, sin redondear, iguales en pantalla, en PDF y en Excel (H06.4) ---

/** 15000050 centavos a "$150,000.50"; siempre con centavos. */
export const dineroDeInforme = (centavos: number): string => {
  const t = pesosDe(Math.abs(centavos));
  return `${centavos < 0 ? '-' : ''}$${t.includes('.') ? t : `${t}.00`}`;
};
/** 5666 puntos base a "56.66%": dos decimales exactos, sin redondear. */
export const porcentajeDeInforme = (pb: number): string => `${pb < 0 ? '-' : ''}${Math.trunc(Math.abs(pb) / 100)}.${(Math.abs(pb) % 100).toString().padStart(2, '0')}%`;
/** 1234.5 a "1,234.50": dos decimales fijos. */
export const numeroDeInforme = (x: number): string => {
  const [enteros, decimales] = Math.abs(x).toFixed(2).split('.');
  return `${x < 0 ? '-' : ''}${enteros!.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimales!}`;
};
/** 135 minutos a "2 h 15 min". */
export const tiempoDeInforme = (minutos: number): string => `${Math.trunc(minutos / 60)} h ${(minutos % 60).toString().padStart(2, '0')} min`;
