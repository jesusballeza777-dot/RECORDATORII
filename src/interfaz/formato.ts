import {
  diaRelativo, duracionEntre, textoDeDia, textoDeDiaCompleto, textoDeInstante, textoDeInstanteCompleto,
} from '../dominio/fechas';
import { pesosDe, porcentajeDe } from '../dominio/condiciones';
import type { Momento, UnidadDeCondicion } from '../compartido/tipos';
import { ciudadDe, textoDeError, textos } from './textos';

// La pantalla no calcula fechas: usa las funciones del dominio con la hora y la zona
// que entrego el programa (apartado 7.2).

export const cuando = (utc: string, m: Momento): string => textoDeInstante(utc, m.zona, m.hoy);
export const cuandoCompleto = (utc: string, m: Momento): string => textoDeInstanteCompleto(utc, m.zona);
export const dia = (d: string, m: Momento): string => diaRelativo(d, m.hoy);
export const diaCompleto = textoDeDiaCompleto;
export const diaCorto = textoDeDia;
export const duracion = duracionEntre;

interface Lectura { dia: string; hora: string }
/**
 * R19: la misma hora dicha en las dos zonas, «17:00 en Cancún = 16:00 en Monterrey».
 * Si además cambia el día, cada lado dice el suyo.
 */
export function ambasHoras(l: { aqui: Lectura; alla: Lectura }, zonaAqui: string, zonaAlla: string): string {
  const otroDia = l.aqui.dia !== l.alla.dia;
  const lado = (x: Lectura, zona: string): string => textos.dosHoras.lado(x.hora, otroDia ? textoDeDia(x.dia) : null, ciudadDe(zona));
  return textos.dosHoras.iguales(lado(l.alla, zonaAlla), lado(l.aqui, zonaAqui));
}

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

/** Una cantidad acordada con el proveedor, dicha con su unidad: "30 días", "$150,000", "2.5 %". null si no lleva numero. */
export function cantidadDeCondicion(valor: number | null, unidad: UnidadDeCondicion | null): string | null {
  if (valor === null || unidad === null) return null;
  const t = textos.proveedores.condiciones;
  return unidad === 'dias' ? t.dias(valor) : unidad === 'centavos' ? t.pesos(pesosDe(valor)) : t.porcentaje(porcentajeDe(valor));
}
