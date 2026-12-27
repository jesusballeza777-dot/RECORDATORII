// Lo que la persona escribe en un formulario, convertido a datos válidos. Reglas puras.
import { diaValido, localAUTC } from "../dominio/fechas.ts";

/** «7», «730», «0730», «18.30», «6 pm» → «07:00», «07:30», «07:30», «18:30», «18:00». null si no es una hora. */
export function leerHora(texto: string): string | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, " ").replace(/([ap])\.? ?m\.?$/, "$1m");
  const m = t.match(/^(\d{1,2})(?:[:.h ]?(\d{2}))? ?(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3] === "pm" ? 12 : 0);
  }
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** «2027-01-05» o «5/1/2027» → «2027-01-05». null si no es una fecha real. */
export function leerDia(texto: string): string | null {
  const t = texto.trim();
  const m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : t;
  try {
    return /^\d{4}-\d\d-\d\d$/.test(iso) ? diaValido(iso) : null;
  } catch {
    return null;
  }
}

export type AvisoLeido = { ok: true; aviso: string } | { ok: false; mensaje: string };

/** El instante de un aviso a partir de un día y una hora local. Nunca en el pasado. */
export function instanteDeAviso(dia: string, hora: string, zona: string, ahora: string): AvisoLeido {
  const hhmm = leerHora(hora);
  if (!hhmm) return { ok: false, mensaje: "Escribe la hora así: 18:30." };
  let aviso: string;
  try {
    aviso = localAUTC(`${dia}T${hhmm}`, zona);
  } catch {
    return { ok: false, mensaje: "Esa hora no existe ese día en tu zona. Elige otra." };
  }
  if (aviso <= ahora) return { ok: false, mensaje: "Esa hora ya pasó. Elige una más tarde u otro día." };
  return { ok: true, aviso };
}

/** Un entero no negativo escrito por una persona («1,200», « 120 »). null si no lo es. */
export function leerEntero(texto: string): number | null {
  const t = texto.trim().replace(/[,\s]/g, "");
  if (!/^\d{1,10}$/.test(t)) return null;
  return Number(t);
}
