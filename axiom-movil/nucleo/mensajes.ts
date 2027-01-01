// Lo que el compañero dice en su burbuja. Regla pura: recibe cómo está el día y devuelve un mensaje corto.
//
// Lo que el dueño pidió (0.10.0): un mensaje nuevo cada vez que abre la app, en tono motivador, sobre lo que sigue,
// algo a mejorar, felicitaciones, cómo se siente el compañero y datos curiosos.
// Reglas que se cuidan aquí:
// - Todo se arma en el teléfono con plantillas y con lo que ya está guardado. No hay ningún servicio detrás.
// - Nunca regaña y nunca promete: dice la hora de un pendiente, no «yo te aviso» (eso solo lo confirma el teléfono).
// - Los datos curiosos salen de una lista fija y comprobada (nucleo/curiosos.ts).
// - La app escucha y no habla: estos mensajes se leen, no se oyen.
import type { Atributo } from "./catalogo.ts";
import type { EstadoDelCompanero } from "./companero.ts";
import { FRASE_DE_FALTA, NOMBRE_DE_CUALIDAD, type EstadoDeCuidado } from "./cuidado.ts";
import { DATOS_CURIOSOS } from "./curiosos.ts";

export type ClaseDeMensaje = "saludo" | "sigue" | "siente" | "felicita" | "mejorar" | "dato";

/** A dónde lleva el botón del mensaje. */
export type Destino = "elegir" | "companero" | "cuidar" | "repaso" | "objetivos" | "avance" | "hoy" | `ficha:${string}`;

export interface MensajeDelCompanero {
  clase: ClaseDeMensaje;
  /** Para no repetir y para las pruebas. */
  clave: string;
  texto: string;
  accion?: { t: string; ir: Destino };
}

export interface ContextoDeMensaje {
  /** Ya se eligió compañero (si no, es un huevo). */
  elegido: boolean;
  /** Clave de la especie, para su dato curioso. */
  especie: string;
  /** Hora local, «HH:MM». */
  hora: string;
  /** Pendientes de hoy sin hacer, con la hora local de su aviso si la tienen. */
  pendientes: readonly { id: string; titulo: string; hora: string | null }[];
  /** Pendientes sin hacer de días pasados. */
  atrasados: number;
  /** Objetivos que tocan hoy y todavía no se marcan. */
  faltanHoy: readonly { nombre: string; premio: string }[];
  /** Cosas cumplidas hoy (marcas y pendientes). */
  hechasHoy: number;
  /** Objetivos a una sola marca de cumplir su semana. */
  casi: readonly string[];
  /** Cuántos objetivos vivos hay. */
  objetivos: number;
  /** Cualidades sin ningún objetivo vivo. */
  sinObjetivo: readonly Atributo[];
  companero: Pick<EstadoDelCompanero, "nivel" | "avance" | "animo" | "reto">;
  cuidado: Pick<EstadoDeCuidado, "estado" | "necesita" | "guardados">;
  /** Lo que «Nemi nota» (nucleo/patrones.ts), ya con su evidencia. */
  hallazgos: readonly { clave: string; titulo: string; detalle: string }[];
}

/** «18:05» → «6:05 pm». */
export function horaDeReloj(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 === 0 ? 12 : h % 12}:${hhmm.slice(3, 5)} ${h < 12 ? "am" : "pm"}`;
}

const corto = (t: string, n = 38): string => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
const plural = (n: number, uno: string, varios: string): string => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

/** Todos los mensajes que se podrían decir ahora, por clase. */
export function mensajesPosibles(c: ContextoDeMensaje): Record<Exclude<ClaseDeMensaje, "saludo">, MensajeDelCompanero[]> {
  const sigue: MensajeDelCompanero[] = [];
  const conHora = c.pendientes.filter((p) => p.hora && p.hora >= c.hora).sort((a, b) => (a.hora! < b.hora! ? -1 : 1));
  if (conHora.length) {
    const p = conHora[0]!;
    sigue.push({ clase: "sigue", clave: "hora:" + p.id, texto: `A las ${horaDeReloj(p.hora!)} toca «${corto(p.titulo)}». ¡Tú puedes!`, accion: { t: "Verlo", ir: `ficha:${p.id}` } });
  }
  if (c.faltanHoy.length === 1) sigue.push({ clase: "sigue", clave: "falta:1", texto: `Hoy toca «${corto(c.faltanHoy[0]!.nombre)}». ¡Vamos por ${c.faltanHoy[0]!.premio}!`, accion: { t: "Marcar", ir: "repaso" } });
  else if (c.faltanHoy.length > 1) sigue.push({ clase: "sigue", clave: "falta:n", texto: `Hoy faltan ${c.faltanHoy.length} objetivos. ¿Cuál cae primero?`, accion: { t: "Marcar", ir: "repaso" } });
  const sinHora = c.pendientes.length - conHora.length;
  if (sinHora > 0) sigue.push({ clase: "sigue", clave: "pendientes", texto: `Te ${sinHora === 1 ? "queda" : "quedan"} ${plural(sinHora, "pendiente", "pendientes")} para hoy. ¡Empieza por el más fácil!`, accion: { t: "Ver hoy", ir: "hoy" } });
  if (!c.pendientes.length && !c.faltanHoy.length && c.hechasHoy > 0) sigue.push({ clase: "sigue", clave: "completo", texto: "¡Día completo! Ya hiciste todo lo de hoy. Descansa a gusto." });

  const siente: MensajeDelCompanero[] = [];
  const guardados = c.cuidado.guardados.reduce((t, g) => t + g.cuantos, 0);
  if (c.companero.animo === "dormido") siente.push({ clase: "siente", clave: "dormido", texto: "Zzz… Me despierto en cuanto cumplas una cosa. ¡Una sola!" });
  else if (c.companero.animo === "triste") siente.push({ clase: "siente", clave: "triste", texto: "Ayer te extrañé. Con una sola cosa de hoy se me pasa. ¡Vamos!" });
  if (c.cuidado.necesita) siente.push({ clase: "siente", clave: "falta:" + c.cuidado.necesita, texto: FRASE_DE_FALTA[c.cuidado.necesita], accion: guardados ? { t: "Darle premios", ir: "cuidar" } : { t: "Ver cómo está", ir: "companero" } });
  if (guardados && c.cuidado.estado === "nuevo") siente.push({ clase: "siente", clave: "primero", texto: `¡Ya ganaste ${plural(guardados, "premio", "premios")}! ${guardados === 1 ? "Dámelo" : "Dámelos"} y verás cómo me pongo.`, accion: { t: "Darle premios", ir: "cuidar" } });
  else if (guardados && c.cuidado.estado !== "radiante") siente.push({ clase: "siente", clave: "guardados", texto: `Tengo ${plural(guardados, "premio guardado", "premios guardados")}. ¿Me ${guardados === 1 ? "lo" : "los"} das?`, accion: { t: "Darle premios", ir: "cuidar" } });
  if (c.cuidado.estado === "radiante") siente.push({ clase: "siente", clave: "radiante", texto: "¡Me siento radiante! Gracias por cuidarme tan bien." });
  else if (c.cuidado.estado === "bien" && !c.cuidado.necesita) siente.push({ clase: "siente", clave: "bien", texto: "Me siento bien. ¡Vamos por más!" });

  const felicita: MensajeDelCompanero[] = [];
  if (c.hechasHoy > 0) felicita.push({ clase: "felicita", clave: "hoy", texto: `¡Ya llevas ${plural(c.hechasHoy, "cosa", "cosas")} hoy! Así se hace.` });
  for (const nombre of c.casi.slice(0, 2)) felicita.push({ clase: "felicita", clave: "casi:" + nombre, texto: `Te falta una para cumplir la semana de «${corto(nombre, 30)}». ¡Ya casi!`, accion: { t: "Marcar", ir: "repaso" } });
  const r = c.companero.reto;
  if (r.cumplido) felicita.push({ clase: "felicita", clave: "reto:ok", texto: "¡Reto de la semana cumplido! Ganaste una medalla.", accion: { t: "Verla", ir: "companero" } });
  else if (c.objetivos > 0 || c.pendientes.length > 0 || c.hechasHoy > 0) felicita.push({ clase: "felicita", clave: "reto", texto: `Reto de la semana: ${r.titulo.charAt(0).toLowerCase() + r.titulo.slice(1)}. Llevas ${r.lleva} de ${r.meta}. ¡Dale!`, accion: { t: "Ver reto", ir: "companero" } });
  // Dos retos para elegir (0.13.0): se invita una vez por rotación, sin insistir. Si no elige, queda el primero.
  if (!r.cumplido && !r.elegido && (r.opciones?.length ?? 0) > 1) felicita.push({ clase: "felicita", clave: "reto:elegir", texto: "Esta semana hay dos retos. ¿Cuál se te antoja?", accion: { t: "Elegir", ir: "companero" } });
  const falta = c.companero.avance.pide - c.companero.avance.tiene;
  if (c.elegido && falta <= 6) felicita.push({ clase: "felicita", clave: "nivel", texto: `Me ${falta === 1 ? "falta 1" : `faltan ${falta}`} de energía para el nivel ${c.companero.nivel + 1}. ¡Ya merito!`, accion: { t: "Ver avance", ir: "avance" } });

  const mejorar: MensajeDelCompanero[] = [];
  for (const h of c.hallazgos.slice(0, 3)) mejorar.push({ clase: "mejorar", clave: "nota:" + h.clave, texto: `${h.titulo}. ${h.detalle}`, accion: { t: "Ver hoy", ir: "hoy" } });
  if (!c.objetivos) mejorar.push({ clase: "mejorar", clave: "sin_objetivos", texto: "Elige tu primer objetivo y empiezo a crecer contigo. ¡Hay veinte!", accion: { t: "Elegir", ir: "objetivos" } });
  else for (const a of c.sinObjetivo.slice(0, 1)) mejorar.push({ clase: "mejorar", clave: "sin:" + a, texto: `Aún no tienes un objetivo de ${NOMBRE_DE_CUALIDAD[a].toLowerCase()}. ¿Agregamos uno chiquito?`, accion: { t: "Elegir", ir: "objetivos" } });
  if (c.atrasados > 0) mejorar.push({ clase: "mejorar", clave: "atrasados", texto: `Hay ${plural(c.atrasados, "pendiente", "pendientes")} de días pasados. Cerrar o mover uno ya es avanzar.`, accion: { t: "Ver hoy", ir: "hoy" } });

  const propio = DATOS_CURIOSOS.filter((d) => d.especie === c.especie);
  const dato: MensajeDelCompanero[] = [...propio, ...DATOS_CURIOSOS.filter((d) => d.especie !== c.especie)].map((d) => ({ clase: "dato" as const, clave: "dato:" + d.clave, texto: `¿Sabías que…? ${d.texto}` }));
  return { sigue, siente, felicita, mejorar, dato };
}

const ORDEN: readonly Exclude<ClaseDeMensaje, "saludo">[] = ["sigue", "siente", "felicita", "mejorar", "dato"];

/**
 * El mensaje de esta vez. `turno` sube en uno cada vez que se abre la app: cada turno toca una clase distinta, y dentro
 * de la clase se va rotando, así que dos aperturas seguidas nunca dicen lo mismo mientras haya de dónde escoger.
 */
export function mensajeDe(c: ContextoDeMensaje, turno: number): MensajeDelCompanero {
  if (!c.elegido) return { clase: "saludo", clave: "huevo", texto: "¡Hola! Todavía soy un huevo. Elige quién quieres que salga de aquí.", accion: { t: "Elegir compañero", ir: "elegir" } };
  const posibles = mensajesPosibles(c);
  const clases = ORDEN.filter((k) => posibles[k].length);
  const t = Math.max(0, Math.floor(turno));
  const clase = clases[t % clases.length]!;
  const lista = posibles[clase];
  return lista[Math.floor(t / clases.length) % lista.length]!;
}

/** Lo que dice justo después de que se cumple algo. */
export function mensajeAlCumplir(x: { premio: string; subioA: number | null; crecio: boolean; retoCumplido: boolean }, turno: number): MensajeDelCompanero {
  if (x.crecio) return { clase: "felicita", clave: "crecio", texto: "¡Crecí! Mírame, ya cambié de forma. ¡Esto es gracias a ti!", accion: { t: "Verme", ir: "companero" } };
  if (x.subioA) return { clase: "felicita", clave: "subio", texto: `¡Subí al nivel ${x.subioA}! Vamos con todo.`, accion: { t: "Ver avance", ir: "avance" } };
  if (x.retoCumplido) return { clase: "felicita", clave: "reto:ok", texto: "¡Reto de la semana cumplido! Ganaste una medalla.", accion: { t: "Verla", ir: "companero" } };
  const frases = [`¡Eso! ${x.premio}. ¿Me lo das?`, `¡Bien hecho! ${x.premio}.`, `¡Así se hace! ${x.premio} para la colección.`, `¡Vamos! ${x.premio}. Cada una cuenta.`];
  return { clase: "felicita", clave: "cumplio", texto: frases[Math.max(0, Math.floor(turno)) % frases.length]!, accion: { t: "Darle premios", ir: "cuidar" } };
}
