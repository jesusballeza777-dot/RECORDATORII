// Avisos de hábitos: qué recordatorios debe tener el teléfono para los próximos días. Regla pura.
// Son «inteligentes» en un sentido concreto y comprobable: no suenan el día que el hábito ya está marcado, ni en fin de
// semana si es de lunes a viernes, ni el resto de la semana cuando la meta semanal ya se cumplió.
// No son repeticiones eternas del sistema: se preparan para dos semanas y se renuevan cada vez que se abre Nemi.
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
/** (0.14.0) Si el hábito tiene plan, el aviso recuerda cuándo y dónde se decidió hacerlo: «Después de cenar, en la sala». */
export function textoDeRecordatorio(h: { nombre: string; detalle: string | null; plan?: { cuando: string; donde: string } | null } | null, ocultar: boolean): { titulo: string; cuerpo: string } {
  if (ocultar || !h) return { titulo: "Nemi", cuerpo: "Tienes un hábito por hoy. Toca para verlo." };
  const plan = h.plan?.cuando ? `${h.plan.cuando}${h.plan.donde ? `, ${h.plan.donde}` : ""}` : "Hábito de Nemi";
  return { titulo: h.nombre, cuerpo: `${h.detalle ? `${h.detalle} · ` : ""}${plan}. Toca para marcarlo.` };
}

// --- El repaso del día ---------------------------------------------------------------------------------------------------
// Un solo aviso al final del día: «¿Cumpliste hoy?». Solo suena los días en que queda algo por marcar, y tocarlo abre el
// repaso; el aviso nunca marca nada por sí solo. Viaja con los avisos de hábitos (misma vuelta, mismo prefijo) con un
// «hábito» reservado que ningún hábito de verdad puede llamarse.

export const ID_DE_REPASO = "@repaso";
export const DIAS_DE_REPASO = 7;

export const esDeRepaso = (clave: string): boolean => habitoDeRecordatorio(clave) === ID_DE_REPASO;

/**
 * Los repasos de los próximos días. `hora` es «21:30», o null si la persona lo apagó.
 * Un día lleva repaso si a esa hora queda al menos un hábito que ese día se espera y no está marcado
 * (los días que vienen todavía no tienen marcas, así que llevan repaso si algo se espera).
 */
export function repasosDe(
  habitos: readonly (HabitoMedible & { id: string; creado: string })[],
  marcas: readonly { habito: string; dia: string }[],
  ahora: string,
  zona: string,
  hora: string | null,
  dias: number = DIAS_DE_REPASO,
): Recordatorio[] {
  if (!hora || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return [];
  const hoy = hoyLocal(ahora, zona);
  const salida: Recordatorio[] = [];
  const suyas = new Map<string, Set<string>>();
  for (const m of marcas) {
    let s = suyas.get(m.habito);
    if (!s) suyas.set(m.habito, (s = new Set()));
    s.add(m.dia);
  }
  const vacio = new Set<string>();
  for (let i = 0; i < dias; i++) {
    const dia = sumarDias(hoy, i);
    const instante = localAUTC(`${dia}T${hora}`, zona);
    if (instante <= ahora) continue;
    const lunes = lunesDe(dia);
    const queda = habitos.some((h) => {
      const s = suyas.get(h.id) ?? vacio;
      const creadoEl = hoyLocal(h.creado, zona);
      if (creadoEl > dia || !tocaEseDia(h, dia) || s.has(dia)) return false;
      let hechas = 0;
      for (let d = 0; d < 7; d++) if (s.has(sumarDias(lunes, d))) hechas++;
      return hechas < metaDeSemana(h, lunes, creadoEl);
    });
    if (queda) salida.push({ id: `${PREFIJO_DE_HABITO}${ID_DE_REPASO}:${dia}:${hora.replace(":", "")}-0`, habito: ID_DE_REPASO, dia, instante });
  }
  return salida;
}

/** El texto del repaso. No dice nada privado, así que es el mismo con «ocultar contenido». */
export const TEXTO_DE_REPASO = { titulo: "¿Cumpliste hoy?", cuerpo: "Toca para marcar lo que sí hiciste. Un toque por cada uno." };
