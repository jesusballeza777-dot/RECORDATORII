// De una propuesta aprobada a las órdenes de siempre. Es el único puente entre el asistente y los datos: lo que el
// asistente propone se guarda exactamente por donde se guarda lo que la persona escribe a mano, con su historial y su
// Deshacer. La clave de cada orden sale de la clave de la propuesta: aprobar dos veces no guarda dos veces.
import type { AccionPropuesta, Propuesta } from "../nucleo/guardian.ts";
import type { Orden } from "./ordenes.ts";

export interface OrdenConClave {
  clave: string;
  orden: Orden;
}

export function ordenesDe(p: Pick<Propuesta, "id"> & { accion: AccionPropuesta }, hoy: string, zona: string): OrdenConClave[] {
  const a = p.accion;
  switch (a.accion) {
    case "pendiente":
      return [{ clave: p.id, orden: { tipo: "alta", titulo: a.titulo, dia: a.dia, aviso: a.aviso, meta: null, origen: "asistente", zona } }];
    case "mover":
      // Con hora nueva: primero cambia el día (sin arrastrar el aviso viejo) y luego se pone el aviso nuevo.
      return a.aviso
        ? [
            { clave: p.id, orden: { tipo: "mover", id: a.id, dia: a.dia, aviso: "quitar", zona } },
            { clave: `${p.id}.aviso`, orden: { tipo: "aviso", id: a.id, instante: a.aviso } },
          ]
        : [{ clave: p.id, orden: { tipo: "mover", id: a.id, dia: a.dia, aviso: "mover", zona } }];
    case "nota":
      return [{ clave: p.id, orden: { tipo: "apunte", texto: a.texto, dia: hoy, origen: "asistente" } }];
    case "recuerdo":
      return [
        // Primero se olvida el que se corrige (se puede recuperar) y después entra el nuevo.
        ...(a.cambia ? [{ clave: `${p.id}.antes`, orden: { tipo: "recuerdo_archivar", id: a.cambia, archivado: true } as Orden }] : []),
        { clave: p.id, orden: { tipo: "recuerdo", texto: a.texto, fuente: a.fuente, fuenteId: a.fuenteId, pagina: a.pagina, certeza: a.certeza, sensible: a.sensible, dia: hoy, origen: "asistente" } },
      ];
    case "olvidar":
      return [
        ...a.recuerdos.map((id, i) => ({ clave: `${p.id}.o${i + 1}`, orden: { tipo: "recuerdo_archivar", id, archivado: true } as Orden })),
        ...(a.regla ? [{ clave: `${p.id}.regla`, orden: { tipo: "olvido", texto: a.regla } as Orden }] : []),
      ];
  }
}

// --- Aprobar, rechazar y deshacer ---

import { sumarMinutos } from "../dominio/fechas.ts";
import { revisarAprobacion } from "../nucleo/guardian.ts";
import { esErrorDeAxiom, type Base, type Ficha } from "./base.ts";
import { anotarActividad, aprobadasDesde, estadoDePropuestas } from "./charla.ts";
import { ejecutar, type Resultado } from "./ordenes.ts";

export type Aprobacion = { ok: true; resultados: Resultado[]; deshacer: OrdenConClave[]; repetida: boolean } | { ok: false; mensaje: string; frenada: boolean };

/** Cómo se deshace lo que una propuesta guardó. Todo con órdenes de siempre: nada se borra, todo queda en el historial. */
function deshacerDe(p: Propuesta, antes: Ficha | null): OrdenConClave[] {
  const a = p.accion;
  const k = `${p.id}.deshacer`;
  switch (a.accion) {
    case "pendiente":
      return [{ clave: k, orden: { tipo: "cancelar", id: p.id, motivo: "Deshecho: lo propuso el asistente" } }];
    case "nota":
      return [{ clave: k, orden: { tipo: "apunte_archivar", id: p.id, archivado: true } }];
    case "recuerdo":
      return [{ clave: k, orden: { tipo: "recuerdo_archivar", id: p.id, archivado: true } }, ...(a.cambia ? [{ clave: `${k}.antes`, orden: { tipo: "recuerdo_archivar", id: a.cambia, archivado: false } as Orden }] : [])];
    case "olvidar":
      return [...a.recuerdos.map((id, i) => ({ clave: `${k}.o${i + 1}`, orden: { tipo: "recuerdo_archivar", id, archivado: false } as Orden })), ...(a.regla ? [{ clave: `${k}.regla`, orden: { tipo: "olvido_quitar", id: `${p.id}.regla` } as Orden }] : [])];
    case "mover":
      if (!antes) return [];
      return [{ clave: k, orden: { tipo: "mover", id: a.id, dia: antes.dia, aviso: antes.aviso && !a.aviso ? "mover" : "quitar", zona: antes.zona ?? undefined } }, ...(antes.aviso && a.aviso ? [{ clave: `${k}.aviso`, orden: { tipo: "aviso", id: a.id, instante: antes.aviso } as Orden }] : [])];
  }
}

/**
 * La persona dijo que sí. Se vuelve a revisar con el Guardián (permitida, bien formada, sin pasar el tope por hora y,
 * sobre todo, idéntica a lo que se mostró) y entonces se guarda por la puerta de siempre. Repetir el sí no guarda dos veces.
 * `ejecutarOrden` deja que la pantalla use su propia puerta (la que además refresca y concilia avisos).
 */
export function aprobar(b: Base, p: Propuesta, ahora: string, hoy: string, zona: string, ejecutarOrden: (clave: string, orden: Orden) => Resultado = (clave, orden) => ejecutar(b, clave, orden, ahora)): Aprobacion {
  const repetida = estadoDePropuestas(b, [p.id])[p.id] === "aprobada";
  const veredicto = revisarAprobacion(p, repetida ? 0 : aprobadasDesde(b, sumarMinutos(ahora, -60)));
  if (!veredicto.pasa) {
    anotarActividad(b, `freno:${p.id}`, "frenada", { resumen: p.resumen, motivo: veredicto.motivo }, 0, ahora);
    return { ok: false, mensaje: veredicto.mensaje, frenada: true };
  }
  const antes = p.accion.accion === "mover" ? (b.getAllSync<Ficha>("SELECT * FROM ficha WHERE id=?", p.accion.id)[0] ?? null) : null;
  const deshacer = deshacerDe(p, antes);
  const resultados: Resultado[] = [];
  try {
    for (const o of ordenesDe(p, hoy, zona)) resultados.push(ejecutarOrden(o.clave, o.orden));
  } catch (e) {
    return { ok: false, mensaje: esErrorDeAxiom(e) ? e.message : "No se pudo guardar. No cambió nada.", frenada: false };
  }
  anotarActividad(b, `si:${p.id}`, "aprobada", { resumen: p.resumen, accion: p.accion.accion, origen: p.origen, riesgo: p.riesgo, procedencia: p.procedencia, deshacer }, 0, ahora);
  return { ok: true, resultados, deshacer, repetida };
}

/** La persona dijo que no. No se guarda nada; solo queda anotado que se propuso y no se quiso. */
export function rechazar(b: Base, p: Pick<Propuesta, "id" | "resumen">, ahora: string): void {
  anotarActividad(b, `no:${p.id}`, "rechazada", { resumen: p.resumen }, 0, ahora);
}

/** Deshace algo aprobado, con las órdenes que se anotaron al aprobarlo. Repetirlo no hace nada. */
export function deshacerAprobada(b: Base, id: string, resumen: string, ordenes: readonly OrdenConClave[], ahora: string, ejecutarOrden: (clave: string, orden: Orden) => Resultado = (clave, orden) => ejecutar(b, clave, orden, ahora)): { ok: true } | { ok: false; mensaje: string } {
  try {
    for (const o of ordenes) ejecutarOrden(o.clave, o.orden);
  } catch (e) {
    return { ok: false, mensaje: esErrorDeAxiom(e) ? e.message : "No se pudo deshacer." };
  }
  anotarActividad(b, `deshecha:${id}`, "deshecha", { resumen }, 0, ahora);
  return { ok: true };
}
