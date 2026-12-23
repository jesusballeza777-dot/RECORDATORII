import { diaDeSemanaDe, diaValido, horaLocal, hoyLocal, sumarDias, sumarMinutos } from './fechas';

/**
 * Entiende una fecha escrita como se habla: "mañana 9", "viernes 5pm", "en 2 horas", "15 ene 10:30".
 * Solo PROPONE: quien escribe decide si la acepta. Devuelve dia y hora locales, siempre en el futuro.
 * (Idea tomada de los gestores de tareas que leen la fecha del texto; aqui el texto original no se toca.)
 */
export interface CuandoLeido { dia: string; hora: string; frase: string }

const HORA_POR_DEFECTO = '09:00';
const HORA_DE_HOY = '16:00';
const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const DIAS_CORTOS: Record<string, number> = { lun: 1, mie: 3, jue: 4, vie: 5, sab: 6, dom: 7 };   // "mar" se confunde con el mar
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const dos = (n: number): string => String(n).padStart(2, '0');
const sinAcentos = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const diaSeguro = (anio: number, mes: number, dia: number): string | null => {
  try { return diaValido(`${anio}-${dos(mes)}-${dos(dia)}`); } catch { return null; }
};

interface Trozo { desde: number; hasta: number }
interface DiaLeido extends Trozo { dia: string }
interface HoraLeida extends Trozo { hora: string }

/** Sin "am" ni "pm", de la 1 a las 7 se entiende de la tarde: nadie pide que le recuerden algo a las 5 de la madrugada. */
function aHora(h: number, m: number, marca: string | undefined, conCero: boolean): string | null {
  if (m > 59) return null;
  let hora = h;
  if (marca === 'pm' || marca === 'tarde' || marca === 'noche') { if (h < 1 || h > 12) return null; hora = h === 12 ? 12 : h + 12; }
  else if (marca === 'am' || marca === 'manana') { if (h < 1 || h > 12) return null; hora = h === 12 ? 0 : h; }
  else if (!conCero && h >= 1 && h <= 7) hora = h + 12;
  return hora > 23 ? null : `${dos(hora)}:${dos(m)}`;
}

function leerDia(t: string, hoy: string): DiaLeido | null {
  const trozo = (m: RegExpExecArray, dia: string): DiaLeido => ({ desde: m.index, hasta: m.index + m[0].length, dia });
  let m = /\bpasado manana\b/.exec(t);
  if (m) return trozo(m, sumarDias(hoy, 2));
  m = /(?<!\b(?:la|esta|de|por) )\bmanana\b/.exec(t);          // "de la mañana" es una hora, no un dia
  if (m) return trozo(m, sumarDias(hoy, 1));
  m = /\bhoy\b/.exec(t);
  if (m) return trozo(m, hoy);
  m = /\b(?:(?:el|este|proximo) )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.exec(t)
    ?? /\b(?:(?:el|este|proximo) )?(lun|mie|jue|vie|sab|dom)\b/.exec(t);
  if (m) {
    const pedido = DIAS.indexOf(m[1]!) >= 0 ? DIAS.indexOf(m[1]!) + 1 : DIAS_CORTOS[m[1]!]!;
    const falta = (pedido - diaDeSemanaDe(hoy) + 7) % 7 || 7;       // "lunes" dicho en lunes es el siguiente
    return trozo(m, sumarDias(hoy, falta));
  }
  m = /\b(?:el )?(\d{1,2}) (?:de )?(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*(?: (?:de |del )?(\d{4}))?\b/.exec(t);
  const n = m ? null : /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/.exec(t);
  if (m || n) {
    const x = (m ?? n)!;
    const dia = Number(x[1]);
    const mes = m ? MESES.indexOf(x[2]!) + 1 : Number(x[2]);
    const anioDeHoy = Number(hoy.slice(0, 4));
    let fecha = diaSeguro(x[3] ? Number(x[3]) : anioDeHoy, mes, dia);
    if (fecha && !x[3] && fecha < hoy) fecha = diaSeguro(anioDeHoy + 1, mes, dia);      // "15 ene" ya paso: es el del año que viene
    return fecha ? trozo(x, fecha) : null;
  }
  return null;
}

function leerHora(t: string, trasElDia: number | null): HoraLeida | null {
  const trozo = (m: RegExpExecArray, hora: string | null): HoraLeida | null =>
    (hora ? { desde: m.index, hasta: m.index + m[0].length, hora } : null);
  let m = /\b(?:al )?mediodia\b/.exec(t);
  if (m) return trozo(m, '12:00');
  m = /\b(?:a las?|alas) (\d{1,2})(?::(\d{2}))?(?: ?(am|pm)\b| de la (manana|tarde|noche)\b)?/.exec(t);
  if (m) return trozo(m, aHora(Number(m[1]), Number(m[2] ?? 0), m[3] ?? m[4], m[1]!.startsWith('0')));
  m = /\b(\d{1,2}):(\d{2})(?: ?(am|pm)\b| de la (manana|tarde|noche)\b)?/.exec(t);
  if (m) return trozo(m, aHora(Number(m[1]), Number(m[2]), m[3] ?? m[4], m[1]!.startsWith('0')));
  m = /\b(\d{1,2}) ?(am|pm)\b/.exec(t) ?? /\b(\d{1,2}) de la (manana|tarde|noche)\b/.exec(t);
  if (m) return trozo(m, aHora(Number(m[1]), 0, m[2], false));
  if (trasElDia !== null) {                                          // "mañana 9", "viernes 17": numero suelto justo despues del dia
    m = /^ (\d{1,2})(?! ?(?:\d|\/|:|%|[a-z]))/.exec(t.slice(trasElDia));
    if (m) { const h = aHora(Number(m[1]), 0, undefined, m[1]!.startsWith('0')); return h ? { desde: trasElDia, hasta: trasElDia + m[0].length, hora: h } : null; }
  }
  return null;
}

export function interpretarCuando(texto: string, ahoraUTC: string, zona: string): CuandoLeido | null {
  const t = sinAcentos(texto).replace(/\s+/g, ' ');
  const hoy = hoyLocal(ahoraUTC, zona);
  const ahora = horaLocal(ahoraUTC, zona);

  const r = /\ben (\d{1,3}) ?(minutos?|min|horas?|hrs?|h|dias?)\b/.exec(t);
  if (r) {
    const n = Number(r[1]);
    if (n === 0) return null;
    if (r[2]!.startsWith('d')) return { dia: sumarDias(hoy, n), hora: HORA_POR_DEFECTO, frase: r[0] };
    const cuando = sumarMinutos(ahoraUTC, r[2]!.startsWith('h') ? n * 60 : n);
    return { dia: hoyLocal(cuando, zona), hora: horaLocal(cuando, zona), frase: r[0] };
  }

  const d = leerDia(t, hoy);
  const h = leerHora(t, d ? d.hasta : null);
  if (!d && !h) return null;
  const frase = [d, h].filter((x): x is DiaLeido | HoraLeida => x !== null).sort((a, b) => a.desde - b.desde)
    .map((x) => t.slice(x.desde, x.hasta).trim()).join(' ');
  if (d && h) return d.dia > hoy || h.hora > ahora ? { dia: d.dia, hora: h.hora, frase } : null;
  if (d) {
    if (d.dia > hoy) return { dia: d.dia, hora: HORA_POR_DEFECTO, frase };
    return ahora < HORA_DE_HOY ? { dia: hoy, hora: HORA_DE_HOY, frase } : null;
  }
  // Solo la hora: hoy si todavia no pasa; si ya paso, mañana.
  return { dia: h!.hora > ahora ? hoy : sumarDias(hoy, 1), hora: h!.hora, frase };
}
