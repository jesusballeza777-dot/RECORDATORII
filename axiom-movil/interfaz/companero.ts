// El compañero visto desde la pantalla: junta lo guardado y se lo pasa a la regla pura (nucleo/companero.ts).
import { hoyLocal } from "../dominio/fechas";
import type { Habito } from "../datos/base";
import type { Ajustes, Todo } from "../datos/consultas";
import { estadoDelCompanero, type EntradaDelCompanero, type EstadoDelCompanero } from "../nucleo/companero";
import { ESPECIES, type Especie } from "../nucleo/criaturas";

export function entradaDelCompanero(d: Todo, zona: string, hoy: string): EntradaDelCompanero {
  const de = (h: Habito, archivado: boolean) => ({ id: h.id, nombre: h.nombre, clase: h.clase, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, zona), archivado });
  return {
    habitos: [...d.habitos.map((h) => de(h, false)), ...d.habitosDeAntes.map((h) => de(h, true))],
    marcas: d.marcas,
    // Un pendiente hecho cuenta el día en que se cerró; los del piloto, que no lo guardaron, el día para el que estaban.
    cerrados: d.fichas.filter((f) => f.hecha).map((f) => (f.cerrada ? hoyLocal(f.cerrada, zona) : f.dia)),
    hoy,
  };
}

export const companeroDe = (d: Todo, zona: string, hoy: string): EstadoDelCompanero => estadoDelCompanero(entradaDelCompanero(d, zona, hoy));

/** La especie elegida, o null si todavía no se elige (se ve el huevo). */
export const especieDe = (a: Pick<Ajustes, "companero">): Especie | null => ESPECIES.find((e) => e.clave === a.companero) ?? null;

/** Cómo se le llama: el nombre que le pusieron, el de su especie o «Tu compañero». */
export const nombreDelCompanero = (a: Pick<Ajustes, "companero" | "nombreDelCompanero">): string => a.nombreDelCompanero.trim() || especieDe(a)?.nombre || "Tu compañero";

/** El mismo nombre para ir a media frase: «… gana un premio tu compañero», «… para Pipo». */
export const companeroEnFrase = (a: Pick<Ajustes, "companero" | "nombreDelCompanero">): string => a.nombreDelCompanero.trim() || especieDe(a)?.nombre || "tu compañero";
