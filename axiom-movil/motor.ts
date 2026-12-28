// Fachada del piloto 0.1.0. Conserva los nombres y las formas que usan sus 36 pruebas; el trabajo real vive en nucleo/ y datos/.
import { horaLocal } from "./dominio/fechas.ts";
import { avanceDeObjetivo } from "./dominio/plan.ts";
import { entender, esDirecta, mismoTitulo, MENSAJES } from "./nucleo/entender.ts";
import { preparar as prepararBase } from "./datos/migraciones.ts";
import type { Base } from "./datos/base.ts";

export type { Base, Ficha, Meta } from "./datos/base.ts";
export { ejecutar, type Orden } from "./datos/ordenes.ts";
export { leer } from "./datos/consultas.ts";

export type Captura = {
  tipo: "alta";
  titulo: string;
  dia: string;
  aviso: string | null;
};
type Peticion = Captura | { tipo: "hoy" | "metas" } | { tipo: "duda"; mensaje: string };

/** La lectura corta del piloto: una tarea, una consulta o una duda. Las pantallas nuevas usan `proponer` (nucleo/captura.ts). */
export function interpretar(frase: string, ahora: string, zona: string): Peticion {
  const e = entender(frase, ahora, zona);
  switch (e.tipo) {
    case "alta":
      return { tipo: "alta", titulo: e.titulo, dia: e.dia, aviso: e.aviso };
    case "varias":
      return e.unida ? { tipo: "alta", titulo: e.unida.titulo, dia: e.unida.dia, aviso: e.unida.aviso } : { tipo: "duda", mensaje: MENSAJES.fecha };
    case "elegir_hora":
      return { tipo: "duda", mensaje: MENSAJES.mananaOTarde };
    case "falta_hora":
      return { tipo: "duda", mensaje: MENSAJES.aQueHora };
    case "elegir_dia":
      return { tipo: "duda", mensaje: MENSAJES.fecha };
    case "duda":
      return { tipo: "duda", mensaje: e.mensaje };
    default:
      return { tipo: e.tipo };
  }
}

export const porcentaje = (m: { fin: number; valor: number | null; base?: number }): number | null => avanceDeObjetivo(m.base ?? 0, m.fin, m.valor);

export function detalle(c: Captura, zona: string): string {
  return c.dia + (c.aviso ? " · Aviso " + horaLocal(c.aviso, zona) : " · Sin alarma");
}

export function preparar(b: Base): void {
  prepararBase(b);
}

// Esta ruta solo se habilita para el resultado final del micrófono.
export function altaDirecta(t: string, p: Peticion, lista: readonly { titulo: string; dia: string }[], hoy: string): boolean {
  if (p.tipo !== "alta" || !esDirecta(t, p, hoy)) return false;
  return !lista.some((x) => x.dia === hoy && mismoTitulo(x.titulo, p.titulo));
}
