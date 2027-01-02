// La sesión de dictado: una identidad estable desde que se toca el micrófono y una propuesta que todavía no es un efecto.
// Reglas puras. El borrador vive aquí; la operación confirmada vive en datos/ordenes.ts.
import { leerPreguntaDeAgenda, responder, type RespuestaDeAgenda } from "./preguntas.ts";
import { objetivoParecido, leerApunte, leerDicho, type HabitoNombrado, type Periodo } from "./dichos.ts";
import { leerPlanDicho } from "./plan.ts";
import type { Ritmo } from "./habitos.ts";
import { hoyLocal, horaLocal, sumarDias } from "../dominio/fechas.ts";
import { entender, esDirecta, leerOrden, mismoTitulo, MENSAJES, type Borrador, type OpcionDeHora } from "./entender.ts";
import { leerMedicion, type MetaMedible } from "./medicion.ts";
import { leerMetaNueva, type MetaDicha } from "./metaDicha.ts";
import { afinar } from "./oido.ts";

export type OrigenDeCaptura = "voz" | "teclado";

/** Por qué no hubo dictado. La pantalla lo explica y deja el teclado listo. */
export type FalloDeVoz = "sin_permiso" | "sin_servicio" | "sin_idioma" | "sin_voz" | "interrumpida" | "otro";

export interface Sesion {
  /** Identidad de la captura. También es la clave de la tarea que nazca de ella: repetirla no crea otra. */
  id: string;
  origen: OrigenDeCaptura;
  /** Instante, zona y día local del momento en que empezó. «Hoy» significa este día. */
  inicio: string;
  zona: string;
  dia: string;
  estado: "escuchando" | "lista" | "cancelada";
  /** Lo que se va oyendo. Solo alimenta la vista previa. */
  parcial: string;
  /** El resultado final. El primero gana: un segundo final de la misma sesión se ignora. */
  final: string | null;
  fallo: FalloDeVoz | null;
}

export const abrirSesion = (id: string, origen: OrigenDeCaptura, ahora: string, zona: string): Sesion => ({
  id,
  origen,
  inicio: ahora,
  zona,
  dia: hoyLocal(ahora, zona),
  estado: origen === "voz" ? "escuchando" : "lista",
  parcial: "",
  final: null,
  fallo: null,
});

export type EventoDeVoz =
  | { sesion: string; tipo: "parcial"; texto: string }
  | { sesion: string; tipo: "final"; texto: string }
  | { sesion: string; tipo: "fallo"; fallo: FalloDeVoz }
  | { sesion: string; tipo: "fin" };

/**
 * Aplica un evento del micrófono. Lo que llega de otra sesión, o de una que ya se canceló o terminó, se ignora:
 * un resultado tardío nunca puede escribir sobre la captura actual.
 */
export function recibir(s: Sesion | null, e: EventoDeVoz): Sesion | null {
  if (!s || e.sesion !== s.id || s.estado !== "escuchando") return s;
  switch (e.tipo) {
    case "parcial":
      return { ...s, parcial: e.texto };
    case "final":
      return e.texto.trim() ? { ...s, final: e.texto.trim(), parcial: e.texto.trim(), estado: "lista" } : s;
    case "fallo":
      return { ...s, fallo: e.fallo, estado: "lista" };
    case "fin":
      return { ...s, estado: "lista", fallo: s.parcial.trim() ? null : "sin_voz" };
  }
}

export const cancelarSesion = (s: Sesion): Sesion => ({ ...s, estado: "cancelada" });

/** El texto que no se debe perder aunque falle el micrófono. */
export const textoRecuperable = (s: Sesion): string => (s.final ?? s.parcial).trim();

/** Clave de la tarea n de una sesión. La primera usa la identidad de la sesión. */
export const claveDeTarea = (s: Pick<Sesion, "id">, n = 0): string => (n === 0 ? s.id : `${s.id}.${n + 1}`);

export interface FichaVisible {
  id: string;
  titulo: string;
  dia: string;
  hecha: number;
  /** Solo hace falta para contestar «¿cuándo es…?» con su hora. */
  aviso?: string | null;
}

export interface Contexto {
  /** Instante y zona en que terminó la captura. Si el día cambió respecto al inicio, se pregunta. */
  ahora: string;
  zona: string;
  fichas: readonly FichaVisible[];
  metas: readonly MetaMedible[];
  /** Ajuste «Revisar siempre antes de guardar». */
  revisarSiempre: boolean;
  /** Hábitos vigentes, para entender «ya fui al gym». Sin ellos no se propone ninguna marca. */
  habitos?: readonly HabitoNombrado[];
  /** La persona ya dijo «no, es un pendiente»: no se le buscan notas, hábitos ni preguntas. */
  soloPendiente?: boolean;
}

export interface OpcionDeDia {
  dia: string;
  aviso: string | null;
}

export type Propuesta =
  /** Orden directa, completa y reversible: se guarda sin revisar. */
  | { tipo: "guardar"; titulo: string; dia: string; aviso: null }
  | { tipo: "revisar"; titulo: string; dia: string; aviso: string | null; coincide: FichaVisible | null }
  /**
   * `otroDia`: la misma hora pero mañana, cuando no se dijo el día y hoy ya pasó («gym 6:30» dicho a las 2 de la tarde).
   * `yaPaso`: hoy ya no queda ninguna de esas horas; lo único que se ofrece es mañana. Nunca se elige sola.
   */
  | { tipo: "elegir_hora"; titulo: string; dia: string; opciones: OpcionDeHora[]; otroDia?: (OpcionDeHora & { dia: string })[]; yaPaso?: boolean }
  | { tipo: "falta_hora"; titulo: string; dia: string }
  /** `motivo`: el día cambió mientras se dictaba, o la frase se presta a dos lecturas («en ocho días»). */
  | { tipo: "elegir_dia"; titulo: string; opciones: [OpcionDeDia, OpcionDeDia]; motivo: "cambio" | "dos_lecturas" }
  | { tipo: "varias"; partes: Borrador[]; unida: Borrador | null }
  | { tipo: "medicion"; modo: "total" | "incremento"; cantidad: number; unidad: string; candidatas: string[] }
  | { tipo: "sin_meta"; unidad: string }
  /** La respuesta a una pregunta sobre lo guardado («¿qué tengo mañana?»). No guarda ni cambia nada. */
  | ({ tipo: "respuesta" } & RespuestaDeAgenda)
  | { tipo: "consulta"; cual: "hoy" | "metas" | "habitos" | "notas" }
  | { tipo: "consulta"; cual: "reporte"; periodo: Periodo; atras: number }
  /** Una nota. `directa`: se dictó completa y se guarda sin revisar (se puede deshacer). */
  | { tipo: "apunte"; texto: string; directa: boolean }
  /** Un hábito nuevo siempre se revisa en su formulario antes de guardarse. */
  | { tipo: "habito_nuevo"; nombre: string; ritmo: Ritmo; veces: number; hora: string | null; dosHoras: string[] | null; dias: number[] | null }
  /** Una meta nueva dicha de corrido. Siempre se revisa en su formulario; lo que faltó se pregunta ahí. */
  | MetaDicha
  /** «Ya lo hice». `directa`: toda la frase habla de ese hábito y se marca sin preguntar (se puede deshacer). */
  | { tipo: "marca"; habito: string; dia: string; nota: string | null; directa: boolean }
  | { tipo: "elegir_habito"; candidatos: string[]; dia: string; nota: string | null }
  /** El libro (o el detalle) de un hábito. */
  | { tipo: "detalle"; habito: string; detalle: string; directa: boolean }
  /** «Después de cenar voy a leer en la sala», cuando ya existe ese hábito: se propone como su plan. Nunca se guarda solo. */
  | { tipo: "plan"; habito: string; cuando: string; donde: string }
  | { tipo: "duda"; mensaje: string };

/** La tarea vigente con el mismo título ese día, si la hay. Una repetición técnica no llega aquí: comparte la clave. */
export const coincidencia = (fichas: readonly FichaVisible[], titulo: string, dia: string, excepto?: string): FichaVisible | null =>
  fichas.find((f) => f.id !== excepto && f.dia === dia && mismoTitulo(f.titulo, titulo)) ?? null;

/**
 * Convierte el texto de una sesión en una propuesta. No guarda nada.
 * `completo` solo es cierto para el resultado final del micrófono: un parcial o un texto escrito nunca se guarda solo.
 */
export function proponer(s: Sesion, dictado: string, c: Contexto, completo = s.origen === "voz" && s.final !== null && dictado.trim() === s.final): Propuesta {
  // Primero el oído: «gym 6:30» y «dentista mañana 10 am» se acomodan a la forma que la gramática entiende.
  const texto = afinar(dictado);
  // «Nueva meta…» se lee con las palabras tal como se dijeron y antes que un avance: «meta leer 240 páginas» no es sumar.
  const metaNueva = c.soloPendiente ? null : leerMetaNueva(dictado, s.dia);
  if (metaNueva) return metaNueva;
  const medida = leerMedicion(texto, c.metas);
  if (medida) {
    if (medida.tipo === "no_entera") return { tipo: "duda", mensaje: "Por ahora las metas se miden con números enteros. Dilo sin decimales." };
    return medida;
  }
  // Preguntas sobre lo guardado: se contestan aquí mismo, sin guardar nada.
  const pregunta = c.soloPendiente ? null : leerPreguntaDeAgenda(texto, c.ahora, c.zona);
  if (pregunta) return { tipo: "respuesta", ...responder(pregunta, c.fichas, c.ahora, c.zona) };
  // «Después de desayunar voy a leer en la sala»: si ya hay un hábito que se llama así, se ofrece como su plan. Si no
  // hay ninguno (o hay dos parecidos), no se adivina: la frase sigue su camino de siempre.
  const planDicho = c.soloPendiente || !c.habitos?.length ? null : leerPlanDicho(dictado);
  const delPlan = planDicho ? objetivoParecido(planDicho.accion, c.habitos ?? []) : null;
  if (planDicho && delPlan) return { tipo: "plan", habito: delPlan, cuando: planDicho.cuando, donde: planDicho.donde };
  // Notas, hábitos y preguntas. Lo que no sea nada de eso sigue su camino de siempre: un pendiente.
  const leido = c.soloPendiente ? null : leerDicho(texto, { habitos: c.habitos ?? [], hoy: s.dia, ahora: s.inicio, zona: s.zona });
  // Una nota se guarda con las palabras tal como se dijeron: «el curso dura 20 horas», «Juan 3:16». El oído no la toca.
  const dicho = leido?.tipo === "apunte" ? (leerApunte(dictado) ?? leido) : leido;
  if (dicho) {
    // Sin revisar solo se guarda lo dictado completo, el mismo día en que se empezó a hablar y si la persona no pidió revisar siempre.
    const directa = completo && !c.revisarSiempre && hoyLocal(c.ahora, c.zona) === s.dia;
    switch (dicho.tipo) {
      case "apunte":
        return { tipo: "apunte", texto: dicho.texto, directa: directa && !dicho.dudosa };
      case "habito_nuevo":
        return { tipo: "habito_nuevo", nombre: dicho.nombre, ritmo: dicho.ritmo, veces: dicho.veces, hora: dicho.hora, dosHoras: dicho.dosHoras, dias: dicho.dias };
      case "marca":
        return { tipo: "marca", habito: dicho.habito, dia: dicho.dia, nota: dicho.nota, directa: directa && dicho.limpia };
      case "detalle":
        return { tipo: "detalle", habito: dicho.habito, detalle: dicho.detalle, directa };
      default:
        return dicho;
    }
  }
  const e = entender(texto, s.inicio, s.zona);
  switch (e.tipo) {
    case "hoy":
    case "metas":
      return { tipo: "consulta", cual: e.tipo };
    case "duda": {
      // «Gym 6:30» dicho a las 8 de la noche: hoy ya pasó. En vez de rechazarlo se pregunta si es para mañana.
      if (e.mensaje === MENSAJES.yaPaso) {
        const manana = leerOrden(texto, s.inicio, s.zona, sumarDias(s.dia, 1));
        if (manana.tipo === "elegir_hora" && manana.diaDicho === false) return { tipo: "elegir_hora", titulo: manana.titulo, dia: manana.dia, opciones: manana.opciones, yaPaso: true };
        if (manana.tipo === "alta" && manana.aviso && !manana.diaDicho)
          return { tipo: "elegir_hora", titulo: manana.titulo, dia: manana.dia, opciones: [{ hora: horaLocal(manana.aviso, s.zona), aviso: manana.aviso }], yaPaso: true };
      }
      return { tipo: "duda", mensaje: e.mensaje };
    }
    case "varias":
      return { tipo: "varias", partes: e.partes, unida: e.unida };
    case "elegir_hora": {
      // Sin día dicho, la hora que hoy ya pasó se ofrece para mañana: «gym 6:30» puede ser hoy en la tarde o mañana temprano.
      const manana = e.diaDicho ? null : leerOrden(texto, s.inicio, s.zona, sumarDias(e.dia, 1));
      const otroDia = manana?.tipo === "elegir_hora" ? manana.opciones.filter((o) => !e.opciones.some((x) => x.hora === o.hora)).map((o) => ({ ...o, dia: manana.dia })) : [];
      return { tipo: "elegir_hora", titulo: e.titulo, dia: e.dia, opciones: e.opciones, ...(otroDia.length ? { otroDia } : {}) };
    }
    case "falta_hora":
      return { tipo: "falta_hora", titulo: e.titulo, dia: e.dia };
    case "elegir_dia":
      return { tipo: "elegir_dia", titulo: e.titulo, opciones: e.opciones, motivo: "dos_lecturas" };
    case "alta": {
      // ¿Cambió el día o la zona mientras se dictaba? Se enseñan las dos fechas; el título no se pierde.
      const alFinal = leerOrden(texto, c.ahora, c.zona);
      if (alFinal.tipo === "alta" && alFinal.dia !== e.dia)
        return { tipo: "elegir_dia", titulo: e.titulo, opciones: [{ dia: e.dia, aviso: e.aviso }, { dia: alFinal.dia, aviso: alFinal.aviso }], motivo: "cambio" };
      const coincide = coincidencia(c.fichas, e.titulo, e.dia, s.id);
      if (completo && !c.revisarSiempre && !coincide && esDirecta(texto, e, s.dia) && hoyLocal(c.ahora, c.zona) === s.dia)
        return { tipo: "guardar", titulo: e.titulo, dia: e.dia, aviso: null };
      return { tipo: "revisar", titulo: e.titulo, dia: e.dia, aviso: e.aviso, coincide };
    }
  }
}
