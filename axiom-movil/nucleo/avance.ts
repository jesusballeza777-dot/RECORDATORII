// Avance de una meta y sus logros. Reglas puras; el porcentaje sale del cálculo del dominio (base → objetivo).
import { avanceDeObjetivo } from "../dominio/plan.ts";

export interface MetaMedida {
  nombre?: string;
  unidad: string;
  fin: number;
  base?: number;
  /** Total vigente. null = sin datos (no es cero). */
  valor: number | null;
}

export interface Avance {
  /** false = «Sin datos». */
  conDatos: boolean;
  /** Porcentaje entero truncado, de 0 a 100. 45.83 % se muestra 45 %; 99.9 % nunca se muestra como logrado. */
  porcentaje: number | null;
  puntosBase: number | null;
  /** Lo que falta para el objetivo. 0 cuando ya se llegó. */
  faltan: number | null;
  /** Lo que se pasó del objetivo. El valor real se conserva aunque la barra tope en 100 %. */
  excedente: number;
  lograda: boolean;
}

export function avanceDe(m: MetaMedida): Avance {
  const pb = avanceDeObjetivo(m.base ?? 0, m.fin, m.valor);
  if (m.valor === null || pb === null) return { conDatos: false, porcentaje: null, puntosBase: null, faltan: null, excedente: 0, lograda: false };
  return {
    conDatos: true,
    porcentaje: Math.floor(pb / 100),
    puntosBase: pb,
    faltan: Math.max(0, m.fin - m.valor),
    excedente: Math.max(0, m.valor - m.fin),
    lograda: m.valor >= m.fin,
  };
}

export const TRAMOS = [25, 50, 75, 100] as const;

export interface Logro {
  tramo: (typeof TRAMOS)[number];
  /** El valor que hay que alcanzar para este tramo (redondeado hacia arriba: no se regala). */
  umbral: number;
  /** Se decide con el valor vigente: una corrección hacia abajo lo apaga. */
  logrado: boolean;
  faltan: number;
}

const umbralDe = (m: MetaMedida, tramo: number): number => {
  const base = m.base ?? 0;
  return base + Math.ceil(((m.fin - base) * tramo) / 100);
};

export function logrosDe(m: MetaMedida): Logro[] {
  return TRAMOS.map((tramo) => {
    const umbral = umbralDe(m, tramo);
    const logrado = m.valor !== null && m.valor >= umbral;
    return { tramo, umbral, logrado, faltan: m.valor === null ? umbral - (m.base ?? 0) : Math.max(0, umbral - m.valor) };
  });
}

const n = (x: number): string => x.toLocaleString("es-MX");

/** «120 de 240 páginas» · «Sin datos». */
export const textoDeValor = (m: MetaMedida): string => (m.valor === null ? `Sin datos · objetivo ${n(m.fin)} ${m.unidad}` : `${n(m.valor)} de ${n(m.fin)} ${m.unidad}`);

/** «50 % · Faltan 120 páginas» · «100 % · 15 páginas de más». Dice lo que falta con palabras, no solo con color. */
export function textoDeAvance(m: MetaMedida): string {
  const a = avanceDe(m);
  if (!a.conDatos) return "Sin datos. Registra cuánto llevas.";
  if (a.lograda) return a.excedente ? `100 % · Objetivo logrado · ${n(a.excedente)} ${m.unidad} de más` : "100 % · Objetivo logrado";
  return `${a.porcentaje} % · Faltan ${n(a.faltan!)} ${m.unidad}`;
}

/** «2 de 4 tramos logrados». */
export function textoDeTramos(m: MetaMedida): string {
  const hechos = logrosDe(m).filter((l) => l.logrado).length;
  return `${hechos} de ${TRAMOS.length} tramos logrados`;
}

/** «Siguiente logro: 180 páginas · 75 % · Faltan 60 páginas». null cuando ya no queda ninguno. */
export function siguienteLogro(m: MetaMedida): string | null {
  if (m.valor === null) return `Primer logro: ${n(umbralDe(m, 25))} ${m.unidad} · 25 %`;
  const l = logrosDe(m).find((x) => !x.logrado);
  return l ? `Siguiente logro: ${n(l.umbral)} ${m.unidad} · ${l.tramo} % · Faltan ${n(l.faltan)} ${m.unidad}` : null;
}
