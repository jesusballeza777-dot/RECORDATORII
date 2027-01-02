// La vuelta de conciliación: deja el teléfono igual que la cola guardada y anota lo que pasó.
// El teléfono es una interfaz: en Android e iOS son las notificaciones; en las pruebas, un teléfono de mentira.
import { planear, type Plan } from "../nucleo/avisos.ts";
import { esDeHabito, recordatoriosDe, repasosDe, textoDeRecordatorio, TEXTO_DE_REPASO } from "../nucleo/recordatorios.ts";
import { pulsosDe, type Pulso } from "../nucleo/pulsos.ts";
import { esDePrueba } from "../nucleo/llegada.ts";
import { hoyLocal, sumarDias } from "../dominio/fechas.ts";
import type { Base, Ficha, Habito } from "./base.ts";
import { planesDeHabitos, anotarAviso, colaDeAvisos, fichaPorId, leerAjustes } from "./consultas.ts";

export interface Telefono {
  /** Claves de los avisos que el teléfono tiene programados ahora. */
  programados(): Promise<string[]>;
  /** Programa un aviso. Si no se puede (sin permiso, hora pasada…), lanza un error con el motivo. */
  programar(aviso: { id: string; instante: string; ficha: Ficha | null; ocultar: boolean; habito?: Habito; repaso?: boolean; pulso?: { titulo: string; cuerpo: string } }): Promise<void>;
  retirar(id: string): Promise<void>;
}

export const SIN_CONFIRMAR = "El teléfono no confirmó el aviso.";

/**
 * Una vuelta. Es repetible: si el teléfono ya quedó como dice la cola, la siguiente vuelta no hace nada.
 * Nunca programa en el pasado y nunca deja como «programado» algo que el teléfono no confirmó: al terminar vuelve a
 * preguntarle qué tiene, y lo que aceptó sin guardar (un teléfono lleno lo hace sin avisar) queda como «sin programar».
 */
export async function conciliar(b: Base, t: Telefono, ahora: () => string): Promise<Plan> {
  // Los avisos de hábitos viven en el mismo teléfono con otra clave y tienen su propia vuelta: aquí no se tocan.
  // El aviso de prueba de «Haz que tus avisos lleguen» tampoco: no es de ningún pendiente y nadie más lo retira.
  const plan = planear(colaDeAvisos(b), (await t.programados()).filter((id) => !esDeHabito(id) && !esDePrueba(id)), ahora());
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

/** Cómo quedaron los avisos de hábitos después de una vuelta. */
export interface EstadoDeRecordatorios {
  /** Los que Nemi quiere que suenen en los próximos días. */
  pedidos: string[];
  /** De esos, los que el teléfono dice tener. */
  confirmados: string[];
  /** Por qué no se pudieron encargar, si falló. */
  error: string | null;
}

/**
 * La vuelta de los hábitos: deja en el teléfono los recordatorios de los próximos días y retira los que sobran
 * (hábito marcado, archivado, hora cambiada). No guarda nada: su estado es lo que el teléfono contesta al final.
 */
export async function conciliarHabitos(b: Base, t: Telefono, ahora: () => string, zona: string): Promise<EstadoDeRecordatorios> {
  const habitos = b.getAllSync<Habito>("SELECT * FROM habito WHERE archivado=0 AND hora IS NOT NULL ORDER BY rowid");
  const marcas = b.getAllSync<{ habito: string; dia: string }>("SELECT habito, dia FROM marca WHERE anulada=0");
  const ajustes = leerAjustes(b);
  const ocultar = ajustes.ocultarContenido;
  // El repaso del día («¿Cumpliste hoy?») viaja en la misma vuelta: mira todos los hábitos vigentes, tengan aviso o no.
  const vigentes = b.getAllSync<Habito>("SELECT * FROM habito WHERE archivado=0 ORDER BY rowid");
  const repasos = repasosDe(vigentes, marcas, ahora(), zona, ajustes.repaso || null);
  // El aviso de cada tres horas (0.12.0) viaja aquí mismo. Mira los pendientes sin hacer de los próximos días.
  const hoy = hoyLocal(ahora(), zona);
  const pulsos: Pulso[] = pulsosDe({
    ahora: ahora(),
    zona,
    activos: ajustes.pulsos,
    ritmo: ajustes.ritmoDeAvisos,
    ocultar,
    nombre: ajustes.nombreDelCompanero,
    fichas: b.getAllSync<{ titulo: string; dia: string; aviso: string | null }>("SELECT titulo, dia, aviso FROM ficha WHERE cancelada=0 AND hecha=0 AND dia>=? AND dia<=? ORDER BY rowid", hoy, sumarDias(hoy, 3)),
    habitos: vigentes,
    marcas,
    diasConRepaso: new Set(repasos.map((r) => r.dia)),
    horaDeRepaso: ajustes.repaso || null,
  });
  const planes = planesDeHabitos(b);
  const textoDePulso = new Map(pulsos.map((p) => [p.id, { titulo: p.titulo, cuerpo: p.cuerpo }]));
  const pedidos = [...recordatoriosDe(habitos, marcas, ahora(), zona, ocultar), ...repasos, ...pulsos];
  const queridos = new Set(pedidos.map((p) => p.id));
  const hay = new Set((await t.programados()).filter(esDeHabito));
  let error: string | null = null;
  for (const id of hay)
    if (!queridos.has(id)) {
      try {
        await t.retirar(id);
      } catch {
        /* la siguiente vuelta lo vuelve a intentar */
      }
    }
  for (const p of pedidos) {
    if (hay.has(p.id) || error) continue;
    try {
      if (p.instante <= ahora()) continue;
      const sinPlan = habitos.find((h) => h.id === p.habito);
      const habito = sinPlan ? { ...sinPlan, plan: planes[sinPlan.id] ?? null } : undefined;
      const pulso = textoDePulso.get(p.id);
      await t.programar(pulso ? { id: p.id, instante: p.instante, ficha: null, ocultar, pulso } : habito ? { id: p.id, instante: p.instante, ficha: null, ocultar, habito } : { id: p.id, instante: p.instante, ficha: null, ocultar, repaso: true });
    } catch (e) {
      // Sin permiso no tiene caso insistir con los demás en esta vuelta.
      error = e instanceof Error && e.message ? e.message : "No se pudo programar";
    }
  }
  let quedaron: Set<string>;
  try {
    quedaron = new Set(await t.programados());
  } catch {
    return { pedidos: [...queridos], confirmados: [], error: error ?? SIN_CONFIRMAR };
  }
  const confirmados = pedidos.filter((p) => quedaron.has(p.id)).map((p) => p.id);
  return { pedidos: [...queridos], confirmados, error: error ?? (confirmados.length < pedidos.length ? SIN_CONFIRMAR : null) };
}

/** El texto de cualquier aviso: el de un hábito lleva su nombre; el de una tarea, su título. */
export const textoDe = (x: { ficha: Ficha | null; habito?: Habito; repaso?: boolean; pulso?: { titulo: string; cuerpo: string }; ocultar: boolean }): { titulo: string; cuerpo: string } =>
  x.pulso ? x.pulso : x.repaso ? TEXTO_DE_REPASO : x.habito ? textoDeRecordatorio(x.habito, x.ocultar) : textoDeAviso(x.ficha, x.ocultar);

/** El texto que lleva un aviso. Con «ocultar contenido» no dice de qué tarea se trata. */
export function textoDeAviso(ficha: Ficha | null, ocultar: boolean): { titulo: string; cuerpo: string } {
  return ocultar || !ficha
    ? { titulo: "Nemi", cuerpo: "Tienes un recordatorio. Toca para verlo." }
    : { titulo: ficha.titulo, cuerpo: "Recordatorio de Nemi. Toca para abrirlo." };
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
