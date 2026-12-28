// Avisos de hábitos: qué recordatorios debe tener el teléfono para los próximos días. Regla pura.
// Son «inteligentes» en un sentido concreto y comprobable: no suenan el día que el hábito ya está marcado, ni en fin de
// semana si es de lunes a viernes, ni el resto de la semana cuando la meta semanal ya se cumplió.
// No son repeticiones eternas del sistema: se preparan para dos semanas y se renuevan cada vez que se abre AXIOM.
import { hoyLocal, localAUTC, lunesDe, sumarDias } from "../dominio/fechas.ts";
import { metaDeSemana, tocaEseDia, type HabitoMedible } from "./habitos.ts";

export const PREFIJO_DE_HABITO = "habito:";
export const esDeHabito = (clave: string): boolean => clave.startsWith(PREFIJO_DE_HABITO);

/** Cuántos días hacia adelante se preparan y cuántos avisos de hábitos se le encargan al teléfono como máximo. */
export const DIAS_DE_RECORDATORIOS = 14;
export const TOPE_DE_RECORDATORIOS = 20;

export interface HabitoConAviso extends HabitoMedible {
  id: string;
  nombre: string;
  detalle: string | null;
  /** "21:30", o null si no avisa. */
  hora: string | null;
  creado: string;
  /** Sube con cada cambio del hábito: un aviso con el nombre o el libro viejo deja de valer. */
  version: number;
}

export interface Recordatorio {
  /** habito:<id>:<AAAA-MM-DD>:<HHMM>-<versión>[o] — la «o» es de «contenido oculto». */
  id: string;
  habito: string;
  dia: string;
  instante: string;
}

export function recordatoriosDe(
  habitos: readonly HabitoConAviso[],
  marcas: readonly { habito: string; dia: string }[],
  ahora: string,
  zona: string,
  ocultar = false,
  dias: number = DIAS_DE_RECORDATORIOS,
  tope: number = TOPE_DE_RECORDATORIOS,
): Recordatorio[] {
  const hoy = hoyLocal(ahora, zona);
  const salida: Recordatorio[] = [];
  for (const h of habitos) {
    if (!h.hora) continue;
    const suyas = new Set(marcas.filter((m) => m.habito === h.id).map((m) => m.dia));
    const creadoEl = hoyLocal(h.creado, zona);
    for (let i = 0; i < dias; i++) {
      const dia = sumarDias(hoy, i);
      if (!tocaEseDia(h, dia) || suyas.has(dia)) continue;
      // Meta semanal ya cumplida: esa semana ya no se insiste.
      const lunes = lunesDe(dia);
      let hechas = 0;
      for (let d = 0; d < 7; d++) if (suyas.has(sumarDias(lunes, d))) hechas++;
      if (hechas >= metaDeSemana(h, lunes, creadoEl)) continue;
      const instante = localAUTC(`${dia}T${h.hora}`, zona);
      if (instante <= ahora) continue;
      salida.push({ id: `${PREFIJO_DE_HABITO}${h.id}:${dia}:${h.hora.replace(":", "")}-${h.version}${ocultar ? "o" : ""}`, habito: h.id, dia, instante });
    }
  }
  return salida.sort((x, y) => (x.instante < y.instante ? -1 : x.instante > y.instante ? 1 : x.id < y.id ? -1 : 1)).slice(0, Math.max(0, tope));
}

/** El hábito al que pertenece una clave de recordatorio. */
export function habitoDeRecordatorio(clave: string): string | null {
  if (!esDeHabito(clave)) return null;
  const partes = clave.slice(PREFIJO_DE_HABITO.length).split(":");
  return partes.length >= 3 ? partes.slice(0, -2).join(":") : null;
}

/** El texto del aviso: el nombre del hábito tal cual («Meditar 30 minutos»). Con «ocultar contenido» no dice cuál. */
export function textoDeRecordatorio(h: { nombre: string; detalle: string | null } | null, ocultar: boolean): { titulo: string; cuerpo: string } {
  if (ocultar || !h) return { titulo: "AXIOM", cuerpo: "Tienes un hábito por hoy. Toca para verlo." };
  return { titulo: h.nombre, cuerpo: h.detalle ? `${h.detalle} · Hábito de AXIOM. Toca para marcarlo.` : "Hábito de AXIOM. Toca para marcarlo." };
}
