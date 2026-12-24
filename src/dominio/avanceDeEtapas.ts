import { ETAPAS, type Etapa, type Situacion } from './expediente';
import { diasDeUnDiaAOtro, hoyLocal } from './fechas';
import { razonPb, type Corte } from './indicadores';

// F05 · H05.2 Avance de proveedores por etapa y dias detenidos en cada una (16.8).
// «Usa el historial; no pide captura extra»: todo sale de los cambios de situacion que ya quedaron anotados.
// Los dias se cuentan por fecha local: de un dia al siguiente es 1; dos cambios el mismo dia dan 0.
// Casos resueltos a mano: docs/CASOS-F05.md (7A, 7B y 7C).

export const SITUACIONES = ['sin_iniciar', 'en_negociacion', 'lograda', 'detenida', 'no_aplica'] as const satisfies readonly Situacion[];

/** Un cambio de situacion tal como quedo en el historial. */
export interface CambioDeEtapa { situacion: Situacion; ocurridoEn: string }

/** Un tramo: la etapa estuvo en esa situacion de un dia a otro. El ultimo llega hasta hoy. */
export interface TramoDeEtapa { situacion: Situacion; desde: string; hasta: string; dias: number }

export interface AvanceDeEtapa {
  etapa: Etapa;
  situacion: Situacion;
  /** Dia local en que entro a la situacion actual, y cuantos dias lleva en ella. */
  desde: string; diasEnLaActual: number;
  /** Dias acumulados en cada situacion. Su suma es lo que lleva el proveedor dado de alta. */
  dias: Record<Situacion, number>;
  /** Cuantas veces cambio de situacion. */
  cambios: number;
  tramos: TramoDeEtapa[];
}

/**
 * Reconstruye una etapa: empieza «sin iniciar» el dia del alta y cada cambio abre un tramo nuevo.
 * `cambios` viene en el orden en que ocurrieron. Un cambio anterior al alta o posterior al corte no resta dias: cuenta 0.
 */
export function avanceDeEtapa(etapa: Etapa, altaEn: string, cambios: readonly CambioDeEtapa[], c: Corte): AvanceDeEtapa {
  const hoy = hoyLocal(c.ahora, c.zona), alta = hoyLocal(altaEn, c.zona);
  const dias: Record<Situacion, number> = { sin_iniciar: 0, en_negociacion: 0, lograda: 0, detenida: 0, no_aplica: 0 };
  const tramos: TramoDeEtapa[] = [];
  let situacion: Situacion = 'sin_iniciar', desde = alta < hoy ? alta : hoy;
  const cerrar = (hasta: string): void => {
    const d = Math.max(0, diasDeUnDiaAOtro(desde, hasta));
    dias[situacion] += d;
    tramos.push({ situacion, desde, hasta, dias: d });
  };
  for (const x of cambios) {
    // El dia del cambio, sin salirse de entre el tramo que va corriendo y hoy: asi la suma siempre da los dias de alta.
    const dia = hoyLocal(x.ocurridoEn, c.zona), en = dia < desde ? desde : dia > hoy ? hoy : dia;
    cerrar(en);
    situacion = x.situacion; desde = en;
  }
  cerrar(hoy);
  return { etapa, situacion, desde, diasEnLaActual: tramos.at(-1)!.dias, dias, cambios: cambios.length, tramos };
}

/** Las seis etapas de un proveedor, en su orden. */
export function avanceDeProveedor(altaEn: string, cambios: Partial<Record<Etapa, readonly CambioDeEtapa[]>>, c: Corte): AvanceDeEtapa[] {
  return ETAPAS.map((e) => avanceDeEtapa(e, altaEn, cambios[e] ?? [], c));
}

export interface ResumenDeEtapa {
  etapa: Etapa;
  /** Cuantos proveedores hay hoy en cada situacion. */
  cuentas: Record<Situacion, number>;
  /** Logradas entre los proveedores a los que la etapa les aplica. Sin ninguno: «sin datos» (pb null). */
  logradas: number; aplican: number; pb: number | null;
  /** Cuantos dias lleva detenida la que mas lleva (el tramo que corre hoy). null si ninguna esta detenida. */
  detenidaMasVieja: number | null;
}

/** El resumen de una etapa entre varios proveedores. `avances` trae esa misma etapa de cada proveedor. */
export function resumenDeEtapa(etapa: Etapa, avances: readonly AvanceDeEtapa[]): ResumenDeEtapa {
  const cuentas: Record<Situacion, number> = { sin_iniciar: 0, en_negociacion: 0, lograda: 0, detenida: 0, no_aplica: 0 };
  let detenidaMasVieja: number | null = null;
  for (const a of avances) {
    cuentas[a.situacion] += 1;
    if (a.situacion === 'detenida' && (detenidaMasVieja === null || a.diasEnLaActual > detenidaMasVieja)) detenidaMasVieja = a.diasEnLaActual;
  }
  const aplican = avances.length - cuentas.no_aplica;
  return { etapa, cuentas, logradas: cuentas.lograda, aplican, pb: razonPb(cuentas.lograda, aplican), detenidaMasVieja };
}
