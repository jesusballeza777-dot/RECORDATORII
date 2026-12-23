// Solicitudes y promesas (R02, R14, R19; apartados 7.1 y 7.3). No viene en el apartado 21.
import { horaLocal, hoyLocal, localAUTC } from './fechas';

/** De quien es la hora que se escribio: de Francisco (zona del espacio) o del contacto (R19). */
export const DE_QUIEN = ['mia', 'contacto'] as const;
export type DeQuien = (typeof DE_QUIEN)[number];

export interface Momento { dia: string; hora: string }

export interface HoraAcordada {
  /** Instante en UTC, como se guarda. */
  instante: string;
  /** Zona en la que se dijo la hora. Se guarda la zona y no una diferencia fija de horas (7.3). */
  zonaAcordada: string;
  /** La misma hora vista por Francisco. */
  aqui: Momento;
  /** La misma hora vista por el contacto. */
  alla: Momento;
  /** false cuando ambos relojes marcan lo mismo: no hace falta mostrar dos horas. */
  distintas: boolean;
}

/**
 * R19: convierte la hora acordada con la zona de quien la dijo y entrega ambas lecturas.
 * 17:00 de Cancún son las 16:00 de Monterrey; 17:00 de Hermosillo, las 18:00 (T27).
 */
export function horaAcordada(c: Momento, de: DeQuien, zonaEspacio: string, zonaContacto: string): HoraAcordada {
  const zonaAcordada = de === 'contacto' ? zonaContacto : zonaEspacio;
  const instante = localAUTC(`${c.dia}T${c.hora}`, zonaAcordada);
  return { instante, zonaAcordada, ...lecturasDe(instante, zonaEspacio, zonaContacto) };
}

/** Las dos lecturas de un instante ya guardado. */
export function lecturasDe(instante: string, zonaEspacio: string, zonaContacto: string): Pick<HoraAcordada, 'aqui' | 'alla' | 'distintas'> {
  const en = (zona: string): Momento => ({ dia: hoyLocal(instante, zona), hora: horaLocal(instante, zona) });
  const aqui = en(zonaEspacio);
  const alla = en(zonaContacto);
  return { aqui, alla, distintas: aqui.dia !== alla.dia || aqui.hora !== alla.hora };
}

/**
 * R02: esperar exige control. Persona, qué se pide y próxima revisión; la promesa es opcional.
 * Devuelve lo que falta, en el orden en que la pantalla lo pregunta.
 */
export function faltantesSolicitar(e: { personas: number; queSePide?: string | null; revision: boolean }): string[] {
  const f: string[] = [];
  if (e.personas < 1) f.push('FALTA_PERSONA');
  if (!e.queSePide || e.queSePide.trim() === '') f.push('FALTA_SOLICITUD');
  if (!e.revision) f.push('FALTA_REVISION');
  return f;
}

/** R14: el mínimo de respuestas va de 1 al número de solicitudes abiertas. */
export const minimoValido = (minimo: number, abiertas: number): boolean =>
  Number.isInteger(minimo) && minimo >= 1 && minimo <= abiertas;
