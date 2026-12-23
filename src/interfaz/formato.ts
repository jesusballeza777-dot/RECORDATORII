import {
  diaRelativo, duracionEntre, textoDeDia, textoDeDiaCompleto, textoDeInstante, textoDeInstanteCompleto,
} from '../dominio/fechas';
import type { Momento } from '../compartido/tipos';
import { textoDeError } from './textos';

// La pantalla no calcula fechas: usa las funciones del dominio con la hora y la zona
// que entrego el programa (apartado 7.2).

export const cuando = (utc: string, m: Momento): string => textoDeInstante(utc, m.zona, m.hoy);
export const cuandoCompleto = (utc: string, m: Momento): string => textoDeInstanteCompleto(utc, m.zona);
export const dia = (d: string, m: Momento): string => diaRelativo(d, m.hoy);
export const diaCompleto = textoDeDiaCompleto;
export const diaCorto = textoDeDia;
export const duracion = duracionEntre;

/** Lo que falta para un cambio de estado, cada cosa en su renglon (el codigo nunca se muestra). */
export function textosDeFalla(codigo: string, detalle: unknown): string[] {
  const lista = (detalle as { faltantes?: unknown } | undefined)?.faltantes;
  const codigos = Array.isArray(lista) && lista.every((x) => typeof x === 'string') ? (lista as string[]) : [codigo];
  return [...new Set(codigos.map(textoDeError))];
}

/** true si el foco esta en un campo donde se escribe: ahi las teclas son texto, no atajos. */
export function escribiendo(e: KeyboardEvent | React.KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  if (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return true;
  return t.tagName === 'INPUT' && !['radio', 'checkbox', 'button'].includes((t as HTMLInputElement).type);
}
