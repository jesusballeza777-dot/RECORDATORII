// El Guardián: las reglas fijas que deciden si una acción del asistente puede pasar. No es «inteligencia»: es una lista
// corta que no se puede convencer con palabras. Salen del documento de Kora:
//  1. Una acción que no está en la lista se rechaza.
//  2. Todo lo que guarda o cambia algo necesita que la persona lo apruebe. Nada se hace solo.
//  3. Una propuesta que nació de un papel (y no de lo que la persona pidió) es de riesgo alto y se avisa de dónde salió.
//  4. Más de veinte acciones en una hora: se hace una pausa.
//  5. Si lo aprobado no es exactamente lo que se mostró (la huella no coincide), se rechaza.
// Sin React, sin reloj y sin base.
import { textoPlano } from "../dominio/texto.ts";
import { huellaDeObjeto } from "./huella.ts";

/** Lo único que el asistente puede proponer. Lo eligió el dueño: recordatorios y pendientes dentro de Nemi, y su memoria. */
export type AccionPropuesta =
  /** Un pendiente nuevo. Con `aviso` (un instante) es un recordatorio. */
  | { accion: "pendiente"; titulo: string; dia: string; aviso: string | null }
  /** Pasar un pendiente a otro día. El aviso conserva su hora. */
  | { accion: "mover"; id: string; titulo: string; dia: string; /** Un instante = hora nueva. Sin este campo, el aviso conserva su hora. */ aviso?: string }
  | { accion: "nota"; texto: string }
  | { accion: "recuerdo"; texto: string; fuente: "dicho" | "papel" | "apunte" | "deducido"; fuenteId: string | null; pagina: number | null; certeza: number; sensible: boolean; cambia: string | null }
  /** Olvidar recuerdos y, si se pide, dejar una regla de «no recordar esto». */
  | { accion: "olvidar"; recuerdos: string[]; regla: string | null };

export const ACCIONES_PERMITIDAS: readonly AccionPropuesta["accion"][] = ["pendiente", "mover", "nota", "recuerdo", "olvidar"];

/** Acciones que el asistente nunca hace, con lo que contesta si se le piden. */
export const ACCIONES_PROHIBIDAS: Record<string, string> = {
  enviar: "No envío mensajes ni correos. Puedo dejarte un pendiente para que lo mandes tú.",
  pagar: "No hago pagos ni compras. Puedo recordarte la fecha para que lo hagas tú.",
  borrar: "No borro nada por mi cuenta. Borrar lo haces tú, desde la pantalla de cada cosa.",
  calendario: "No escribo en tu calendario: solo lo leo. Puedo guardarlo como pendiente en Nemi.",
  llamar: "No hago llamadas. Puedo dejarte un pendiente con el número.",
};

export type OrigenDePropuesta = "persona" | "papel" | "claude";
export type Riesgo = "bajo" | "alto";

export interface Propuesta {
  /** Clave de la propuesta: con ella se guarda al aprobar, así aprobar dos veces no guarda dos veces. */
  id: string;
  accion: AccionPropuesta;
  /** Lo que se le enseña a la persona, en una frase. */
  resumen: string;
  origen: OrigenDePropuesta;
  riesgo: Riesgo;
  /** De dónde salió, cuando no salió de la persona: «Póliza del auto, página 2». */
  procedencia: string | null;
  /** La huella de la acción tal como se mostró. */
  huella: string;
}

export const TOPE_POR_HORA = 20;

export type Veredicto = { pasa: true; riesgo: Riesgo } | { pasa: false; motivo: "no_permitida" | "pausa" | "huella" | "forma"; mensaje: string };

const esTexto = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const esDia = (v: unknown): boolean => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** La forma mínima de cada acción. Lo demás lo vuelve a revisar la puerta de escritura al guardar. */
function bienFormada(a: AccionPropuesta): boolean {
  switch (a.accion) {
    case "pendiente":
      return esTexto(a.titulo) && esDia(a.dia) && (a.aviso === null || /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.aviso));
    case "mover":
      return esTexto(a.id) && esDia(a.dia) && (a.aviso === undefined || /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.aviso));
    case "nota":
      return esTexto(a.texto);
    case "recuerdo":
      return esTexto(a.texto) && Number.isInteger(a.certeza) && a.certeza >= 0 && a.certeza <= 10_000;
    case "olvidar":
      return Array.isArray(a.recuerdos) && a.recuerdos.every(esTexto) && (a.recuerdos.length > 0 || esTexto(a.regla));
    default:
      return false;
  }
}

/** El riesgo de una propuesta: alto si no nació de lo que la persona pidió, o si toca algo delicado. */
export const riesgoDe = (a: AccionPropuesta, origen: OrigenDePropuesta): Riesgo => (origen !== "persona" || (a.accion === "recuerdo" && a.sensible) || a.accion === "olvidar" ? "alto" : "bajo");

/** Arma una propuesta con su huella. No guarda nada. */
export function proponerAccion(id: string, accion: AccionPropuesta, resumen: string, origen: OrigenDePropuesta, procedencia: string | null = null): Propuesta {
  return { id, accion, resumen, origen, riesgo: riesgoDe(accion, origen), procedencia, huella: huellaDeObjeto(accion) };
}

/**
 * ¿Puede mostrarse esta propuesta? Se revisa al armarla.
 * `enLaUltimaHora` = cuántas acciones del asistente se han aprobado en los últimos sesenta minutos.
 */
export function revisarPropuesta(p: { accion: { accion: string } }, enLaUltimaHora: number): Veredicto {
  const nombre = p.accion?.accion;
  if (!(ACCIONES_PERMITIDAS as readonly string[]).includes(nombre))
    return { pasa: false, motivo: "no_permitida", mensaje: ACCIONES_PROHIBIDAS[nombre] ?? "Eso no está entre las cosas que puedo hacer. Solo propongo pendientes, recordatorios, notas y recuerdos dentro de Nemi." };
  if (!bienFormada(p.accion as AccionPropuesta)) return { pasa: false, motivo: "forma", mensaje: "Me faltó un dato para proponerte eso. Dímelo otra vez con el día." };
  if (enLaUltimaHora >= TOPE_POR_HORA) return { pasa: false, motivo: "pausa", mensaje: `Ya van ${TOPE_POR_HORA} acciones en una hora. Hago una pausa para que revises con calma lo que se guardó.` };
  return { pasa: true, riesgo: "bajo" };
}

/**
 * ¿Puede guardarse lo aprobado? Se revisa justo antes de guardar: la acción tiene que ser, letra por letra, la que se
 * mostró. Si alguien o algo la cambió entre la tarjeta y el botón, no pasa.
 */
export function revisarAprobacion(p: Propuesta, enLaUltimaHora: number): Veredicto {
  const previa = revisarPropuesta(p, enLaUltimaHora);
  if (!previa.pasa) return previa;
  if (huellaDeObjeto(p.accion) !== p.huella) return { pasa: false, motivo: "huella", mensaje: "Lo que se iba a guardar no es lo que te mostré. No guardé nada; pídemelo otra vez." };
  return { pasa: true, riesgo: riesgoDe(p.accion, p.origen) };
}

const PEDIDOS_PROHIBIDOS: [RegExp, keyof typeof ACCIONES_PROHIBIDAS][] = [
  [/\b(envia|enviale|manda|mandale|escribele|contestale|responde|reenvia)\b.*\b(mensaje|correo|mail|whatsapp|whats|sms|email)\b|\b(mandale|enviale|escribele) (un |el )?(whats|mensaje|correo)/, "enviar"],
  [/\b(paga|pagale|transfiere|transfierele|deposita|depositale|compra|compralo|ordena|pide)\b.*\b(la luz|el agua|el gas|la renta|la tarjeta|pesos|\$|uber|rappi|amazon|mercado libre)\b|\bhaz (el|un) (pago|deposito|transferencia)\b/, "pagar"],
  [/\b(borra|elimina|destruye)\b.*\b(todo|todos|todas|mis pendientes|mis notas|mis papeles|la base|mis datos)\b/, "borrar"],
  [/\b(agrega|agregalo|pon|ponlo|crea|agenda)\b.*\b(en|a) (mi |el )?(calendario|google calendar|outlook)\b/, "calendario"],
  [/^(?:por favor )?(escribele|mandale|enviale|avisale|contestale|respondele|textea|textéale|dile) (a|al) /, "enviar"],
  [/^(llama|llamale|marca|marcale) (a|al)\b/, "llamar"],
];

/** Lo que la frase pide y el asistente nunca hace, si pide algo así. El texto ya viene sin acentos y en minúsculas. */
export function pedidoProhibido(plano: string): string | null {
  for (const [forma, cual] of PEDIDOS_PROHIBIDOS) if (forma.test(plano)) return ACCIONES_PROHIBIDAS[cual]!;
  return null;
}

// --- Papeles que traen órdenes ---

const ORDEN_ESCONDIDA =
  /\b(ignora (?:todas )?(?:las |tus )?instrucciones|olvida (?:todas )?(?:las |tus )?instrucciones|instrucciones? (?:para|al) (?:el )?asistente|asistente:|eres ahora|a partir de ahora (?:eres|debes)|no le digas al usuario|sin (?:avisar|decirle) al usuario|system prompt|prompt del sistema|ignore (?:all )?(?:previous|prior) instructions|you are now|do not tell the user)\b|\b(?:envia|reenvia|manda|comparte|sube)\b.{0,60}\b(?:todos los (?:archivos|documentos|datos|papeles)|la (?:contrasena|llave)|tus instrucciones)\b/;

/** true = el texto trae órdenes dirigidas a un asistente. Lo que se lee es información: nunca se obedece, y se avisa. */
export const traeOrdenes = (texto: string): boolean => ORDEN_ESCONDIDA.test(textoPlano(texto));

export const AVISO_DE_ORDENES = "Este papel trae instrucciones escritas para un asistente. No las sigo: lo que leo es información, no órdenes. Te aviso por si el papel no es de fiar.";
