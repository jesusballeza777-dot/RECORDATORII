// «Haz que tus avisos lleguen» (0.14.0). En los teléfonos Honor (MagicOS) el sistema cierra las apps para ahorrar
// batería y con eso se pierden los avisos. Aquí viven los pasos para evitarlo y el aviso de prueba a los dos minutos,
// que es la única forma de saber si de verdad llegan. Regla pura: sin React, sin reloj y sin teléfono.
import { sumarMinutos } from "../dominio/fechas.ts";

/** A dónde puede llevar un botón. `ninguno` = ese paso se hace a mano, siguiendo la ruta escrita. */
export type DestinoDeAjuste = "avisos" | "app" | "bateria" | "ninguno";

export interface PasoDeLlegada {
  clave: string;
  titulo: string;
  /** Qué hacer, paso a paso, con los nombres que se ven en el teléfono. */
  detalle: string;
  destino: DestinoDeAjuste;
  /** El texto del botón. Vacío = sin botón. */
  boton: string;
}

export const PASOS_DE_LLEGADA: readonly PasoDeLlegada[] = [
  { clave: "permiso", titulo: "Permite las notificaciones", detalle: "Enciende «Permitir notificaciones» y revisa que «Mis recordatorios» esté encendido, con sonido.", destino: "avisos", boton: "Abrir las notificaciones de Nemi" },
  {
    clave: "inicio",
    titulo: "Deja que Nemi se inicie sola",
    detalle: "En Ajustes del teléfono: Apps → Inicio de apps → Nemi. Apaga «Gestionar automáticamente» y enciende las tres: «Inicio automático», «Inicio secundario» y «Ejecutar en segundo plano». Nemi no puede abrir esa pantalla por ti: el botón te deja cerca.",
    destino: "app",
    boton: "Abrir los ajustes de Nemi",
  },
  { clave: "bateria", titulo: "Sácala del ahorro de batería", detalle: "Busca Nemi en la lista (elige «Todas las apps») y ponla en «No permitir» o «No optimizar».", destino: "bateria", boton: "Abrir el ahorro de batería" },
  { clave: "candado", titulo: "Ponle candado en recientes", detalle: "Abre las apps recientes, busca Nemi y deslízala hacia abajo (o toca su candado). Así el teléfono no la cierra al limpiar.", destino: "ninguno", boton: "" },
];

export const MINUTOS_DE_PRUEBA = 2;
/** Su clave no es de hábito ni de pendiente: ninguna de las dos vueltas de avisos la retira. */
export const ID_DE_PRUEBA = "prueba:llegada";
export const esDePrueba = (id: string): boolean => id.startsWith("prueba:");
export const TEXTO_DE_PRUEBA = { titulo: "Aviso de prueba de Nemi", cuerpo: "Si lo ves, tus avisos sí llegan. Toca para decírselo a Nemi." };

export interface PruebaDeAviso {
  /** Cuándo debe sonar. */
  instante: string;
  /** `pedida`: guardada, el teléfono aún no contesta. `programada`: el teléfono la confirmó. */
  estado: "pedida" | "programada" | "fallo" | "llego" | "no_llego";
  error: string | null;
}

export interface Llegada {
  /** Claves de los pasos que la persona ya marcó como hechos. */
  hechos: string[];
  prueba: PruebaDeAviso | null;
}

const ESTADOS = ["pedida", "programada", "fallo", "llego", "no_llego"];
const VACIA: Llegada = { hechos: [], prueba: null };

/** Lee lo guardado en el ajuste. Cualquier cosa rara se toma como «nada hecho»: nunca truena. */
export function leerLlegada(texto: string | null | undefined): Llegada {
  try {
    const d = JSON.parse(texto || "null") as { hechos?: unknown; prueba?: { instante?: unknown; estado?: unknown; error?: unknown } | null } | null;
    if (!d || typeof d !== "object") return VACIA;
    const claves = new Set(PASOS_DE_LLEGADA.map((p) => p.clave));
    const hechos = Array.isArray(d.hechos) ? [...new Set(d.hechos.filter((x): x is string => typeof x === "string" && claves.has(x)))] : [];
    const p = d.prueba;
    const prueba: PruebaDeAviso | null =
      p && typeof p.instante === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(p.instante) && typeof p.estado === "string" && ESTADOS.includes(p.estado)
        ? { instante: p.instante, estado: p.estado as PruebaDeAviso["estado"], error: typeof p.error === "string" ? p.error.slice(0, 200) : null }
        : null;
    return { hechos, prueba };
  } catch {
    return VACIA;
  }
}

export const escribirLlegada = (l: Llegada): string => JSON.stringify(l);

export function conPaso(l: Llegada, clave: string, hecho: boolean): Llegada {
  const hechos = l.hechos.filter((x) => x !== clave);
  return { ...l, hechos: hecho ? [...hechos, clave] : hechos };
}

/** Pide la prueba: primero se guarda así, «pedida», y después se le encarga al teléfono. */
export const pedirPrueba = (l: Llegada, ahora: string): Llegada => ({ ...l, prueba: { instante: sumarMinutos(ahora, MINUTOS_DE_PRUEBA), estado: "pedida", error: null } });

export const conPrueba = (l: Llegada, estado: PruebaDeAviso["estado"], error: string | null = null): Llegada => (l.prueba ? { ...l, prueba: { ...l.prueba, estado, error } } : l);

/**
 * En qué va la prueba. `esperando` = el teléfono la confirmó y aún no es hora. `preguntar` = ya pasó la hora: solo la
 * persona (o el propio aviso, si lo toca) puede decir si llegó. `sin_confirmar` = se pidió y el teléfono nunca contestó.
 */
export function estadoDePrueba(l: Llegada, ahora: string): "ninguna" | "sin_confirmar" | "esperando" | "preguntar" | "fallo" | "llego" | "no_llego" {
  const p = l.prueba;
  if (!p) return "ninguna";
  if (p.estado === "pedida") return "sin_confirmar";
  if (p.estado === "programada") return ahora < p.instante ? "esperando" : "preguntar";
  return p.estado;
}

/** Cuántos pasos faltan, dicho corto, para el renglón de Ajustes. */
export function resumenDeLlegada(l: Llegada): string {
  if (l.prueba?.estado === "llego") return "Tu aviso de prueba sí llegó.";
  if (l.prueba?.estado === "no_llego") return "Tu aviso de prueba no llegó. Revisa los pasos.";
  const faltan = PASOS_DE_LLEGADA.length - l.hechos.length;
  return faltan === 0 ? "Pasos hechos. Falta mandar el aviso de prueba." : `${faltan === 1 ? "Falta 1 paso" : `Faltan ${faltan} pasos`} y el aviso de prueba.`;
}
