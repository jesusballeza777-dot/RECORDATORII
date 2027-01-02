// Cómo se dice cada cosa en pantalla. Reglas puras: mismo dato, mismo texto.
import { diaRelativo, horaLocal, textoDeDia, textoDeInstante } from "../dominio/fechas.ts";
import { avisoVisible, type AvisoVisible } from "./avisos.ts";
import type { Aviso, Ficha, Movimiento } from "../datos/base.ts";

export const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** «Hoy», «Mañana», «Ayer» o «Jue 7 ene». */
export const textoDeDiaCorto = (dia: string, hoy: string): string => mayuscula(diaRelativo(dia, hoy));

/** La versión de Nemi que se ve en pantalla y que queda escrita en cada respaldo. Una prueba la compara con package.json. */
/** El nombre de la app. Antes se llamó AXIOM Personal; por dentro varios nombres técnicos conservan esa palabra. */
export const NOMBRE_DE_LA_APP = "Nemi";
export const VERSION_DE_AXIOM = "0.14.0";

export interface Marco {
  hoy: string;
  zona: string;
  ahora: string;
}

export const avisoDeFicha = (f: Pick<Ficha, "aviso">, cola: Aviso | null | undefined, m: Marco): AvisoVisible =>
  avisoVisible(f.aviso, cola ?? null, f.aviso ? horaLocal(f.aviso, m.zona) : "", m.ahora);

/** El renglón de abajo de cada pendiente: qué día, qué aviso y qué sigue. Solo lo que aplica. */
export function detalleDeFicha(f: Pick<Ficha, "dia" | "aviso" | "hecha" | "paso">, cola: Aviso | null | undefined, m: Marco, meta?: string | null): string {
  const partes = [textoDeDiaCorto(f.dia, m.hoy)];
  if (f.hecha) partes.push("Hecha");
  else partes.push(avisoDeFicha(f, cola, m).texto);
  if (meta) partes.push(meta);
  const linea = partes.join(" · ");
  return f.paso && !f.hecha ? `${linea}\nSigue: ${f.paso}` : linea;
}

const comillas = (v: unknown): string => (v === null || v === undefined || v === "" ? "nada" : `«${String(v)}»`);

const NOMBRE_DE_CAMPO: Record<string, string> = { titulo: "Título", nota: "Nota", paso: "Siguiente paso", meta: "Meta" };
const ORIGEN: Record<string, string> = { voz: " por voz", teclado: " con el teclado", piloto: "" };
const NOMBRE_DE_CAMPO_DE_HABITO: Record<string, string> = { nombre: "Nombre", ritmo: "Ritmo", veces: "Días por semana", detalle: "Detalle", hora: "Aviso" };

/** Un renglón del historial dicho para una persona. `metas` traduce el identificador de la meta a su nombre. */
export function textoDeMovimiento(mov: Movimiento, m: Marco, metas: Record<string, string> = {}): string {
  const antes = mov.antes ? (JSON.parse(mov.antes) as Record<string, unknown>) : {};
  const despues = mov.despues ? (JSON.parse(mov.despues) as Record<string, unknown>) : {};
  const hora = (v: unknown): string => (typeof v === "string" ? textoDeInstante(v, m.zona, m.hoy) : "sin aviso");
  const dia = (v: unknown): string => (typeof v === "string" ? textoDeDia(v, m.hoy) : "sin día");
  switch (mov.tipo) {
    case "alta":
      return `Se creó${ORIGEN[mov.origen ?? ""] ?? ""}`;
    case "cerrar":
      return "Se completó";
    case "abrir":
      return "Se volvió a dejar pendiente";
    case "deshacer":
      return "Se deshizo la captura";
    case "cancelar":
      return `Se canceló: ${mov.motivo ?? "sin motivo"}`;
    case "recuperar":
      return "Se recuperó";
    case "reabrir":
      return `Se reabrió para ${dia(despues.dia)}. Sigue: ${String(despues.paso ?? "")}`;
    case "mover": {
      const partes = [`Pasó de ${dia(antes.dia)} a ${dia(despues.dia)}`];
      if (antes.aviso !== despues.aviso) partes.push(despues.aviso ? `aviso: ${hora(despues.aviso)}` : "se quitó el aviso");
      return partes.join(" · ");
    }
    case "aviso":
      return despues.aviso ? (antes.aviso ? `Aviso: de ${hora(antes.aviso)} a ${hora(despues.aviso)}` : `Se puso aviso: ${hora(despues.aviso)}`) : "Se quitó el aviso";
    case "editar":
      return Object.keys(despues)
        .filter((c) => c in NOMBRE_DE_CAMPO)
        .map((c) => {
          const v = (x: unknown): string => (c === "meta" && typeof x === "string" ? comillas(metas[x] ?? "otra meta") : comillas(x));
          return `${NOMBRE_DE_CAMPO[c]}: ${v(antes[c])} → ${v(despues[c])}`;
        })
        .join("\n");
    case "canal":
      return "El teléfono confirmó el estado del aviso";
    case "migracion":
      return "Se actualizó la estructura de los datos";
    case "restauracion":
      return "Se restauró un respaldo";
    case "habito":
      return `Se creó el hábito${ORIGEN[mov.origen ?? ""] ?? ""}`;
    case "habito_editar":
      return Object.keys(despues)
        .map((c) => `${NOMBRE_DE_CAMPO_DE_HABITO[c] ?? c}: ${comillas(antes[c])} → ${comillas(despues[c])}`)
        .join("\n");
    case "habito_archivar":
      return despues.archivado ? "Se archivó" : "Se recuperó";
    case "habito_plan": {
      // El plan «después de…, en…» (0.14.0). Se dice qué pasó y, si hay plan, cuándo quedó.
      const plan = (x: unknown): { cuando?: unknown; donde?: unknown } | null => (typeof x === "object" && x !== null ? (x as { cuando?: unknown; donde?: unknown }) : null);
      const nuevo = plan(despues.plan);
      if (!nuevo) return "Se quitó el plan";
      const frase = [nuevo.cuando, nuevo.donde].filter((p) => typeof p === "string" && p).join(", ");
      return `${plan(antes.plan) ? "Se cambió el plan" : "Se puso un plan"}${frase ? `: ${frase}` : ""}`;
    }
    case "marcar":
      return `Hecho el ${dia(despues.dia)}${ORIGEN[mov.origen ?? ""] ?? ""}${despues.nota ? ` · ${String(despues.nota)}` : ""}`;
    case "desmarcar":
      return `Se quitó la marca del ${dia(despues.dia)}`;
    case "apunte":
      return `Se guardó la nota${ORIGEN[mov.origen ?? ""] ?? ""}`;
    case "apunte_editar":
      return "Se cambió el texto de la nota";
    case "apunte_archivar":
      return despues.archivado ? "Se archivó la nota" : "Se recuperó la nota";
    default:
      return "Cambio registrado";
  }
}

/** «lun 4 ene, 08:00» para el historial. */
export const cuando = (instante: string, m: Marco): string => mayuscula(textoDeInstante(instante, m.zona, m.hoy));

export function estadoDeFicha(f: Pick<Ficha, "hecha" | "cancelada">): "Pendiente" | "Hecha" | "Cancelada" {
  return f.cancelada ? "Cancelada" : f.hecha ? "Hecha" : "Pendiente";
}
