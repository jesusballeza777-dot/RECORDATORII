// Lo que el asistente puede mirar para contestar: una foto de lo guardado en el teléfono en un instante. Con eso, y
// solo con eso, contesta. También aquí: cómo se cita una fuente y la forma de una respuesta.
// Sin React, sin reloj y sin base.
import { buscarEn, raicesDe, type Documento } from "./busqueda.ts";
import type { Propuesta } from "./guardian.ts";
import type { HabitoMedible } from "./habitos.ts";
import type { NivelDeCerteza, ReglaDeOlvido } from "./memoria.ts";

export interface PendienteSabido {
  id: string;
  titulo: string;
  dia: string;
  hecha: number;
  aviso: string | null;
}

export interface MetaSabida {
  id: string;
  nombre: string;
  unidad: string;
  fin: number;
  base: number;
  valor: number | null;
  corte: string;
}

export interface HabitoSabido extends HabitoMedible {
  id: string;
  nombre: string;
  detalle: string | null;
  /** Día local en que se creó. */
  creadoEl: string;
}

export interface PapelSabido {
  id: string;
  titulo: string;
  clase: "texto" | "archivo" | "foto" | "pdf";
  lector: "telefono" | "claude";
  paginas: number;
  letras: number;
  /** Qué tan confiable es su texto, en puntos base. */
  certeza: number;
  dia: string;
}

export interface TrozoSabido {
  id: number;
  papel: string;
  pagina: number;
  texto: string;
}

export interface RecuerdoSabidoCompleto {
  id: string;
  texto: string;
  fuente: "dicho" | "papel" | "apunte" | "deducido";
  fuenteId: string | null;
  pagina: number | null;
  certeza: number;
  sensible: boolean;
  dia: string;
}

export interface Saber {
  ahora: string;
  zona: string;
  hoy: string;
  /** Cómo se llama el compañero que contesta. */
  nombre: string;
  /** Pendientes que no están cancelados. */
  fichas: readonly PendienteSabido[];
  metas: readonly MetaSabida[];
  habitos: readonly HabitoSabido[];
  marcas: readonly { habito: string; dia: string }[];
  apuntes: readonly { id: string; texto: string; dia: string }[];
  /** Papeles vigentes (ni archivados ni borrados) y sus trozos. */
  papeles: readonly PapelSabido[];
  trozos: readonly TrozoSabido[];
  recuerdos: readonly RecuerdoSabidoCompleto[];
  olvidos: readonly ReglaDeOlvido[];
  /** Cuántas acciones del asistente se aprobaron en los últimos sesenta minutos. */
  accionesEnLaHora: number;
  /** Lo que el asistente propuso en esta plática y todavía espera un sí o un no. */
  porAprobar?: readonly { resumen: string }[];
}

export type ClaseDeFuente = "papel" | "recuerdo" | "nota" | "pendiente";

/** Una fuente citada: de dónde salió lo que se dice, para poder abrirla. En el texto se marca [c1], [c2]… */
export interface Cita {
  n: number;
  clase: ClaseDeFuente;
  /** La clave de la fuente: la del papel, el recuerdo, la nota o el pendiente. */
  id: string;
  titulo: string;
  pagina: number | null;
  /** La frase exacta que respalda lo dicho. */
  frase: string;
  /** El texto completo del trozo, para comprobar números y fechas. */
  texto: string;
  /** Qué tan confiable es la fuente, en puntos base. */
  certeza: number;
  /** Qué parte de lo preguntado aparece en la fuente, de 0 a 1. Solo en lo que sale de una búsqueda. */
  cobertura?: number;
}

export type Destino =
  | { a: "guardar"; texto: string }
  | { a: "papel"; id: string }
  | { a: "biblioteca" }
  | { a: "recuerdos" }
  | { a: "actividad" }
  | { a: "tablero" }
  | { a: "claude" }
  | { a: "funciones" }
  | { a: "reporte" }
  | { a: "habitos" }
  | { a: "metas" };

export interface Respuesta {
  /** Lo que dice el compañero. La primera frase ya contesta. Puede llevar marcas [c1]. */
  texto: string;
  citas: Cita[];
  /** null = no aplica: una cuenta, un saludo, una lista de tus propios pendientes. */
  certeza: NivelDeCerteza | null;
  /** Acciones que esperan un sí. Nada se guarda sin él. */
  propuestas: Propuesta[];
  /** Pendientes de los que habla, para poder abrirlos. */
  fichas: string[];
  /** Cosas que se pueden preguntar enseguida, para tocar en vez de escribir. */
  sugerencias: string[];
  /** La función que contestó («H07»), si fue una de las veinte. */
  habilidad: string | null;
  cerebro: "reglas" | "claude";
  /** Un botón para ir a otra parte de Nemi. */
  ir: (Destino & { rotulo: string }) | null;
  /** Una aclaración chica debajo: «Contesté sin Claude: no hay internet». */
  nota: string | null;
}

export const respuestaDe = (texto: string, extra: Partial<Respuesta> = {}): Respuesta => ({ texto, citas: [], certeza: null, propuestas: [], fichas: [], sugerencias: [], habilidad: null, cerebro: "reglas", ir: null, nota: null, ...extra });

/** Todo lo buscable, con la clase delante de cada clave. Los pendientes hechos no entran: ya no se preguntan. */
export function documentosDe(s: Saber, clases: readonly ClaseDeFuente[] = ["papel", "recuerdo", "nota", "pendiente"]): Documento[] {
  const salida: Documento[] = [];
  const papel = new Map(s.papeles.map((p) => [p.id, p]));
  if (clases.includes("papel")) for (const t of s.trozos) if (papel.has(t.papel)) salida.push({ id: `papel:${t.id}`, texto: t.texto, titulo: papel.get(t.papel)!.titulo });
  if (clases.includes("recuerdo")) for (const r of s.recuerdos) salida.push({ id: `recuerdo:${r.id}`, texto: r.texto });
  if (clases.includes("nota")) for (const a of s.apuntes) salida.push({ id: `nota:${a.id}`, texto: a.texto });
  if (clases.includes("pendiente")) for (const f of s.fichas) if (!f.hecha) salida.push({ id: `pendiente:${f.id}`, texto: f.titulo });
  return salida;
}

/** Lo guardado que mejor contesta una pregunta, ya como fuentes citables y numeradas desde 1. */
export function buscarFuentes(s: Saber, consulta: string, maximo = 5, clases?: readonly ClaseDeFuente[]): Cita[] {
  const papel = new Map(s.papeles.map((p) => [p.id, p]));
  const trozo = new Map(s.trozos.map((t) => [String(t.id), t]));
  const recuerdo = new Map(s.recuerdos.map((r) => [r.id, r]));
  const nota = new Map(s.apuntes.map((a) => [a.id, a]));
  const ficha = new Map(s.fichas.map((f) => [f.id, f]));
  const salida: Cita[] = [];
  for (const h of buscarEn(documentosDe(s, clases), consulta, maximo)) {
    const corte = h.id.indexOf(":");
    const clase = h.id.slice(0, corte) as ClaseDeFuente;
    const clave = h.id.slice(corte + 1);
    const n = salida.length + 1;
    if (clase === "papel") {
      const t = trozo.get(clave);
      const p = t && papel.get(t.papel);
      if (t && p) salida.push({ n, clase, id: p.id, titulo: p.titulo, pagina: p.paginas > 1 || p.clase === "pdf" ? t.pagina : null, frase: h.frase, texto: t.texto, certeza: p.certeza, cobertura: h.cobertura });
    } else if (clase === "recuerdo") {
      const r = recuerdo.get(clave);
      if (r) salida.push({ n, clase, id: r.id, titulo: "Tus recuerdos", pagina: null, frase: r.texto, texto: r.texto, certeza: r.certeza, cobertura: h.cobertura });
    } else if (clase === "nota") {
      const a = nota.get(clave);
      if (a) salida.push({ n, clase, id: a.id, titulo: "Tus notas", pagina: null, frase: h.frase, texto: a.texto, certeza: 10_000, cobertura: h.cobertura });
    } else {
      const f = ficha.get(clave);
      if (f) salida.push({ n, clase, id: f.id, titulo: "Tus pendientes", pagina: null, frase: f.titulo, texto: f.titulo, certeza: 10_000, cobertura: h.cobertura });
    }
  }
  return salida;
}

/** «Póliza del auto, página 2» o «Tus recuerdos»: de dónde salió, dicho para una persona. */
export const textoDeFuente = (c: Pick<Cita, "titulo" | "pagina">): string => (c.pagina ? `${c.titulo}, página ${c.pagina}` : c.titulo);

/** El papel que la frase nombra: por su título completo o por las palabras que lo distinguen. null = ninguno o más de uno. */
export function papelNombrado(s: Saber, frase: string): PapelSabido | null {
  const [uno, otro] = papelesPuntuados(s, frase);
  if (!uno) return null;
  return otro && otro.directas === uno.directas && otro.parte === uno.parte ? null : uno.papel;
}

/** Cuántas palabras del título de cada papel dice la frase. Si ninguna, se prueba con palabras que significan lo mismo. */
function papelesPuntuados(s: Saber, frase: string): { papel: PapelSabido; directas: number; parte: number }[] {
  const dichas = new Set(raicesDe(frase));
  const salida = s.papeles
    .map((papel) => {
      const suyas = [...new Set(raicesDe(papel.titulo))];
      const directas = suyas.filter((r) => dichas.has(r)).length;
      return { papel, directas, parte: suyas.length ? directas / suyas.length : 0 };
    })
    .filter((x) => x.directas > 0)
    .sort((a, b) => b.directas - a.directas || b.parte - a.parte);
  if (salida.length) return salida;
  return buscarEn(s.papeles.map((p) => ({ id: p.id, texto: p.titulo })), frase, 4)
    .map((h, i) => ({ papel: s.papeles.find((p) => p.id === h.id)!, directas: 0, parte: -i }))
    .filter((x) => !!x.papel);
}

/** Todos los papeles que la frase nombra, del que más al que menos. */
export const papelesNombrados = (s: Saber, frase: string): PapelSabido[] => papelesPuntuados(s, frase).map((x) => x.papel);

/** El texto completo de un papel, página por página. */
export function paginasDe(s: Saber, papel: string): { pagina: number; texto: string }[] {
  const salida = new Map<number, string[]>();
  for (const t of s.trozos) if (t.papel === papel) salida.set(t.pagina, [...(salida.get(t.pagina) ?? []), t.texto]);
  return [...salida.entries()].sort((a, b) => a[0] - b[0]).map(([pagina, partes]) => ({ pagina, texto: partes.join("\n") }));
}
