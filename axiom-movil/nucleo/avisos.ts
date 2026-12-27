// Conciliación de avisos: compara lo que AXIOM quiere que suene con lo que el teléfono tiene programado.
// Regla pura. Decide qué hacer; el adaptador nativo lo ejecuta y anota el resultado.
import type { Aviso, EstadoDeAviso } from "../datos/base.ts";

/** Cómo está una clave frente al teléfono. */
export type Situacion =
  | "correcto" // debe existir y existe
  | "faltante" // debe existir y no está: se programa
  | "reemplazado" // ya no vale y sigue en el teléfono: se retira
  | "obsoleto" // el teléfono tiene una clave que AXIOM no conoce: se retira
  | "vencido" // su hora ya pasó
  | "cerrado"; // ya no vale y ya no está: solo se anota

export type Accion =
  | { tipo: "programar"; id: string; ficha: string; instante: string }
  | { tipo: "retirar"; id: string }
  | { tipo: "anotar"; id: string; estado: EstadoDeAviso; error: string | null };

export interface Plan {
  acciones: Accion[];
  situaciones: Record<string, Situacion>;
}

export const NO_A_TIEMPO = "No se alcanzó a programar antes de su hora.";

/**
 * @param cola       renglones de la cola que todavía importan (vigentes o sin retirar)
 * @param enTelefono claves que el teléfono tiene programadas ahora
 * Ejecutar el plan y volver a planear con el mismo estado no produce acciones: es repetible.
 */
export function planear(cola: readonly Aviso[], enTelefono: readonly string[], ahora: string): Plan {
  const hay = new Set(enTelefono);
  const conocidas = new Set(cola.map((a) => a.id));
  const acciones: Accion[] = [];
  const situaciones: Record<string, Situacion> = {};
  for (const a of cola) {
    if (a.vigente) {
      if (a.instante <= ahora) {
        situaciones[a.id] = "vencido";
        if (hay.has(a.id)) acciones.push({ tipo: "retirar", id: a.id });
        // Nunca se programa en el pasado. Si no llegó al teléfono, se dice.
        if (a.estado !== "vencido") acciones.push({ tipo: "anotar", id: a.id, estado: "vencido", error: a.estado === "programado" ? null : NO_A_TIEMPO });
      } else if (hay.has(a.id)) {
        situaciones[a.id] = "correcto";
        if (a.estado !== "programado") acciones.push({ tipo: "anotar", id: a.id, estado: "programado", error: null });
      } else {
        situaciones[a.id] = "faltante";
        acciones.push({ tipo: "programar", id: a.id, ficha: a.ficha, instante: a.instante });
      }
    } else if (hay.has(a.id)) {
      situaciones[a.id] = "reemplazado";
      acciones.push({ tipo: "retirar", id: a.id });
      if (a.estado !== "retirado") acciones.push({ tipo: "anotar", id: a.id, estado: "retirado", error: null });
    } else {
      situaciones[a.id] = "cerrado";
      if (a.estado !== "retirado" && a.estado !== "vencido") acciones.push({ tipo: "anotar", id: a.id, estado: "retirado", error: null });
    }
  }
  for (const id of enTelefono)
    if (!conocidas.has(id)) {
      situaciones[id] = "obsoleto";
      acciones.push({ tipo: "retirar", id });
    }
  return { acciones, situaciones };
}

/** Lo que se le dice a la persona sobre el aviso de una tarea. Nunca promete algo que el teléfono no confirmó. */
export type AvisoVisible =
  | { clase: "ninguno"; texto: "Sin alarma" }
  | { clase: "programado"; texto: string }
  | { clase: "pendiente"; texto: string }
  | { clase: "fallo"; texto: string }
  | { clase: "vencido"; texto: string };

export function avisoVisible(aviso: string | null, cola: Pick<Aviso, "estado" | "error"> | null, hora: string, ahora: string): AvisoVisible {
  if (!aviso) return { clase: "ninguno", texto: "Sin alarma" };
  if (!cola) return aviso <= ahora ? { clase: "vencido", texto: `Aviso de las ${hora} · ya pasó` } : { clase: "pendiente", texto: `Aviso ${hora} · por programar` };
  switch (cola.estado) {
    case "programado":
      return { clase: "programado", texto: `Aviso programado · ${hora}` };
    case "fallo":
      return { clase: "fallo", texto: `Aviso sin programar · ${hora}` };
    case "vencido":
      return cola.error ? { clase: "fallo", texto: `El aviso de las ${hora} no se programó` } : { clase: "vencido", texto: `Aviso de las ${hora} · ya sonó` };
    default:
      return { clase: "pendiente", texto: `Aviso ${hora} · por programar` };
  }
}
