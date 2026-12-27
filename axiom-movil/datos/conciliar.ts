// La vuelta de conciliación: deja el teléfono igual que la cola guardada y anota lo que pasó.
// El teléfono es una interfaz: en Android e iOS son las notificaciones; en las pruebas, un teléfono de mentira.
import { planear, type Plan } from "../nucleo/avisos.ts";
import type { Base, Ficha } from "./base.ts";
import { anotarAviso, colaDeAvisos, fichaPorId, leerAjustes } from "./consultas.ts";

export interface Telefono {
  /** Claves de los avisos que el teléfono tiene programados ahora. */
  programados(): Promise<string[]>;
  /** Programa un aviso. Si no se puede (sin permiso, hora pasada…), lanza un error con el motivo. */
  programar(aviso: { id: string; instante: string; ficha: Ficha | null; ocultar: boolean }): Promise<void>;
  retirar(id: string): Promise<void>;
}

export const SIN_CONFIRMAR = "El teléfono no confirmó el aviso.";

/**
 * Una vuelta. Es repetible: si el teléfono ya quedó como dice la cola, la siguiente vuelta no hace nada.
 * Nunca programa en el pasado y nunca deja como «programado» algo que el teléfono no confirmó: al terminar vuelve a
 * preguntarle qué tiene, y lo que aceptó sin guardar (un teléfono lleno lo hace sin avisar) queda como «sin programar».
 */
export async function conciliar(b: Base, t: Telefono, ahora: () => string): Promise<Plan> {
  const plan = planear(colaDeAvisos(b), await t.programados(), ahora());
  let encargados = 0;
  for (const x of plan.acciones) {
    if (x.tipo === "anotar") anotarAviso(b, x.id, x.estado, x.error, ahora());
    else if (x.tipo === "retirar") {
      try {
        await t.retirar(x.id);
      } catch {
        /* si no se pudo retirar, la siguiente vuelta lo vuelve a intentar */
      }
    } else {
      try {
        if (x.instante <= ahora()) throw new Error("La hora ya pasó");
        await t.programar({ id: x.id, instante: x.instante, ficha: fichaPorId(b, x.ficha), ocultar: leerAjustes(b).ocultarContenido });
        anotarAviso(b, x.id, "programado", null, ahora());
        encargados++;
      } catch (e) {
        anotarAviso(b, x.id, "fallo", e instanceof Error && e.message ? e.message : "No se pudo programar", ahora());
      }
    }
  }
  if (encargados) {
    // Encargar un aviso puede hacer que el teléfono suelte otro (los de esta vuelta o los de antes): se comprueban todos.
    let quedaron: Set<string> | null = null;
    try {
      quedaron = new Set(await t.programados());
    } catch {
      /* si no se pudo preguntar, la siguiente vuelta lo comprueba */
    }
    if (quedaron)
      for (const a of b.getAllSync<{ id: string }>("SELECT id FROM aviso WHERE vigente=1 AND estado='programado' AND instante>?", ahora()))
        if (!quedaron.has(a.id)) anotarAviso(b, a.id, "fallo", SIN_CONFIRMAR, ahora());
  }
  return plan;
}

/** El texto que lleva un aviso. Con «ocultar contenido» no dice de qué tarea se trata. */
export function textoDeAviso(ficha: Ficha | null, ocultar: boolean): { titulo: string; cuerpo: string } {
  return ocultar || !ficha
    ? { titulo: "AXIOM", cuerpo: "Tienes un recordatorio. Toca para verlo." }
    : { titulo: ficha.titulo, cuerpo: "Recordatorio de AXIOM. Toca para abrirlo." };
}

/** Pone las vueltas en fila: nunca corren dos a la vez sobre el mismo teléfono. */
export function enFila(vuelta: () => Promise<unknown>): () => Promise<void> {
  let turno: Promise<void> = Promise.resolve();
  return () => {
    turno = turno.then(vuelta).then(
      () => undefined,
      () => undefined,
    );
    return turno;
  };
}
