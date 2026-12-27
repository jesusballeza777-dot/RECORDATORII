// Vista previa en el navegador: solo para desarrollo y pruebas de pantalla. Nunca entra a la app del teléfono.
// Sustituye lo nativo (micrófono, avisos, calendario, reloj) por dobles que se manejan desde la dirección de la página
// o desde `window.axiom`. Todo con datos ficticios.
import type { EventoDeVoz, FalloDeVoz } from "../nucleo/captura";

const q = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
const FALLOS: readonly string[] = ["sin_permiso", "sin_servicio", "sin_idioma", "sin_voz", "interrumpida", "otro"];

export const previa = {
  /** Reloj fijo (?ahora=2027-01-04T14:00:00Z). null = la hora real. */
  ahora: q.get("ahora"),
  zona: q.get("zona") ?? "America/Monterrey",
  /** ?voz=sin_permiso hace que el micrófono falle así. */
  voz: (FALLOS.includes(q.get("voz") ?? "") ? q.get("voz") : null) as FalloDeVoz | null,
  /** ?avisos=denegado niega las notificaciones. */
  avisos: q.get("avisos") !== "denegado",
  /** ?telefono=apagado simula que la app se cerró antes de tocar el teléfono: no se concilia nada. */
  telefonoApagado: q.get("telefono") === "apagado",
  /** ?calendario=sin_permiso (aún no se concede) o ?calendario=negado (se niega al pedirlo). */
  calendario: q.get("calendario") ?? "concedido",
  /** ?datos=demo siembra ejemplos; ?datos=piloto arranca con una base del piloto 0.1.0 para ver la actualización. */
  datos: q.get("datos") ?? "vacio",
  /** ?aviso=<clave> simula abrir la app tocando ese aviso. */
  avisoInicial: q.get("aviso"),
  sesion: null as string | null,
  alDictar: null as ((e: EventoDeVoz) => void) | null,
  alTocar: null as ((clave: string) => void) | null,
};

/** Simula lo que entrega el micrófono: parciales, uno o más finales y el fin. `sesion` permite enviar resultados tardíos. */
function decir(frase: string, o: { parciales?: string[]; finales?: number; sesion?: string; sinFin?: boolean } = {}): boolean {
  const sesion = o.sesion ?? previa.sesion;
  if (!sesion || !previa.alDictar) return false;
  for (const texto of o.parciales ?? []) previa.alDictar({ sesion, tipo: "parcial", texto });
  for (let i = 0; i < (o.finales ?? 1); i++) previa.alDictar({ sesion, tipo: "final", texto: frase });
  if (!o.sinFin) previa.alDictar({ sesion, tipo: "fin" });
  if (sesion === previa.sesion && !o.sinFin) previa.sesion = null;
  return true;
}

(globalThis as unknown as { axiom: unknown }).axiom = {
  previa,
  decir,
  parcial: (texto: string) => (previa.sesion && previa.alDictar ? (previa.alDictar({ sesion: previa.sesion, tipo: "parcial", texto }), true) : false),
  fallar: (fallo: FalloDeVoz) => (previa.sesion && previa.alDictar ? (previa.alDictar({ sesion: previa.sesion, tipo: "fallo", fallo }), true) : false),
  tocarAviso: (clave: string) => previa.alTocar?.(clave),
  telefono: () => JSON.parse(localStorage.getItem("axiom-telefono") ?? "{}") as unknown,
};
