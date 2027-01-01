// De lo guardado a lo que las reglas del compañero necesitan. Vive en datos/ porque también lo usa la puerta de
// escritura: para dar un premio hay que saber cuántos se han ganado.
import { hoyLocal } from "../dominio/fechas.ts";
import type { EntradaDelCompanero } from "../nucleo/companero.ts";
import type { Habito } from "./base.ts";
import type { Todo } from "./consultas.ts";

export function entradaDelCompanero(d: Pick<Todo, "habitos" | "habitosDeAntes" | "marcas" | "fichas"> & { retos?: Todo["retos"] }, zona: string, hoy: string): EntradaDelCompanero {
  const de = (h: Habito, archivado: boolean, archivadoEl: string | null = null) => ({ id: h.id, nombre: h.nombre, clase: h.clase, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, zona), archivado, archivadoEl });
  return {
    habitos: [...d.habitos.map((h) => de(h, false)), ...d.habitosDeAntes.map((h) => de(h, true, h.archivado_en ? hoyLocal(h.archivado_en, zona) : null))],
    marcas: d.marcas,
    // Un pendiente hecho cuenta el día en que se cerró; los del piloto, que no lo guardaron, el día para el que estaban.
    cerrados: d.fichas.filter((f) => f.hecha).map((f) => (f.cerrada ? hoyLocal(f.cerrada, zona) : f.dia)),
    hoy,
    retos: d.retos ?? {},
  };
}
