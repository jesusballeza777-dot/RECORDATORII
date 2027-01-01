// Preguntas sobre lo que ya está guardado, como se le hacen a un asistente: «¿qué tengo mañana?», «¿qué sigue?»,
// «¿cuándo es el dentista?», «¿cuántos pendientes tengo?». Todo se contesta con lo que hay en el teléfono: no se busca
// nada afuera y no se inventa nada. Si no hay con qué contestar, se dice. Sin React, sin reloj y sin base.
import { diaDeSemanaDe, horaLocal, hoyLocal, sumarDias, textoDeDiaHablado } from "../dominio/fechas.ts";
import { leerCuando, limpiar, planoAlineado } from "./entender.ts";
import { cuantoFalta } from "./dia.ts";

export type PreguntaDeAgenda =
  | { cual: "dia"; dia: string }
  | { cual: "semana" }
  | { cual: "sigue" }
  | { cual: "cuantos" }
  | { cual: "cuando"; buscado: string };

export interface FichaPreguntable {
  id: string;
  titulo: string;
  dia: string;
  hecha: number;
  aviso?: string | null;
}

export interface RespuestaDeAgenda {
  /** Una o dos frases cortas. */
  texto: string;
  /** Los pendientes de los que habla la respuesta, en orden, para mostrarlos y poder abrirlos. Como mucho ocho. */
  fichas: string[];
  /** true = no se encontró de qué habla la pregunta: se ofrece guardar la frase como pendiente para no perderla. */
  sinDatos: boolean;
}

const MAXIMO = 8;
const sinSignos = (frase: string): string => planoAlineado(limpiar(frase)).replace(/[¿?¡!.,;:]+/g, " ").replace(/\s+/g, " ").trim();
const QUE_TENGO = /^(?:y\s+)?(?:que\s+(?:tengo\s+pendiente|tengo\s+que\s+hacer|pendientes\s+tengo|pendientes\s+hay|tengo|hay|me\s+falta|me\s+toca)|(?:cuales\s+son\s+)?mis\s+pendientes|(?:como\s+esta\s+)?mi\s+agenda)(?:\s+(?:para|de|del|en))?\s+(.+)$/;
// El verbo es obligatorio: «cuando llegue a casa llamar a mamá» es un pendiente, no una pregunta.
const CUANDO = /^(?:y\s+)?(?:cuando|a\s+que\s+horas?|que\s+dia|para\s+cuando)\s+(?:es|son|sera|era|tengo\s+que|tengo|me\s+toca|toca|hay|quedo|quedamos|voy\s+a|voy)\s+(.+)$/;
const RELLENO = new Set(["el", "la", "los", "las", "lo", "de", "del", "al", "a", "un", "una", "mi", "mis", "con", "que", "en", "para", "por", "ir", "cita"]);

/** null = no es una de estas preguntas. «¿Qué tengo hoy?» no entra aquí: esa lleva a Hoy, como siempre. */
export function leerPreguntaDeAgenda(frase: string, ahora: string, zona: string): PreguntaDeAgenda | null {
  const t = sinSignos(frase);
  if (!t || t.length > 80) return null;
  if (/^(?:y\s+)?(?:que\s+sigue(?:\s+(?:hoy|ahora|despues))?|que\s+es\s+lo\s+que\s+sigue|que\s+hago\s+ahora|que\s+me\s+toca\s+ahora|cual\s+es\s+(?:mi|el)\s+siguiente(?:\s+pendiente)?)$/.test(t)) return { cual: "sigue" };
  if (/^(?:y\s+)?cuant[oa]s\s+(?:pendientes|cosas|tareas)\s+(?:tengo|me\s+quedan|me\s+faltan|hay|quedan|faltan)(?:\s+(?:hoy|para\s+hoy|por\s+hacer))?$/.test(t)) return { cual: "cuantos" };
  const que = QUE_TENGO.exec(t);
  if (que) {
    const resto = que[1]!;
    if (/^(?:esta|la|en\s+la|toda\s+la)\s+semana$/.test(resto)) return { cual: "semana" };
    const c = leerCuando(resto, ahora, zona);
    // Solo vale si TODO lo que sigue es un día y nada más: «qué tengo el viernes» sí; «qué tengo que llevar el viernes» no.
    if (!c.ok || !c.diaDicho || c.horaDicha || c.dias.length !== 1) return null;
    let sobra = resto;
    for (const [inicio, fin] of [...c.tramos].sort((a, b) => b[0] - a[0])) sobra = sobra.slice(0, inicio) + " " + sobra.slice(fin);
    if (sobra.replace(/\b(?:el|para|de|del|dia)\b/g, " ").trim()) return null;
    const dia = c.dias[0]!.dia;
    return dia === hoyLocal(ahora, zona) ? null : { cual: "dia", dia };
  }
  const cuando = CUANDO.exec(t);
  if (cuando) {
    const buscado = cuando[1]!.split(" ").filter((p) => !RELLENO.has(p)).join(" ");
    return buscado.length >= 3 ? { cual: "cuando", buscado } : null;
  }
  return null;
}

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
const enOrden = <T extends FichaPreguntable>(a: T, b: T): number =>
  a.dia !== b.dia ? (a.dia < b.dia ? -1 : 1) : a.aviso && b.aviso ? (a.aviso < b.aviso ? -1 : a.aviso > b.aviso ? 1 : 0) : a.aviso ? -1 : b.aviso ? 1 : 0;
const diaDicho = (dia: string, hoy: string): string => (dia === hoy ? "hoy" : dia === sumarDias(hoy, 1) ? `mañana ${textoDeDiaHablado(dia)}` : `el ${textoDeDiaHablado(dia)}`);

/** Contesta con lo guardado. `fichas` son las que no están canceladas. */
export function responder(p: PreguntaDeAgenda, fichas: readonly FichaPreguntable[], ahora: string, zona: string): RespuestaDeAgenda {
  const hoy = hoyLocal(ahora, zona);
  const vivas = fichas.filter((f) => !f.hecha).sort(enOrden);
  const lista = (v: readonly FichaPreguntable[]): string[] => v.slice(0, MAXIMO).map((f) => f.id);
  const conHora = (f: FichaPreguntable): string => (f.aviso ? ` a las ${horaLocal(f.aviso, zona)}` : "");

  if (p.cual === "dia") {
    const delDia = vivas.filter((f) => f.dia === p.dia);
    const hechas = fichas.filter((f) => f.hecha && f.dia === p.dia).length;
    const cola = hechas ? ` Ya ${hechas === 1 ? "completaste 1" : `completaste ${hechas}`} de ese día.` : "";
    if (!delDia.length) return { texto: `No tienes pendientes para ${diaDicho(p.dia, hoy)}.${cola}`, fichas: [], sinDatos: false };
    const primera = delDia.find((f) => f.aviso);
    return { texto: `Para ${diaDicho(p.dia, hoy)} tienes ${plural(delDia.length, "pendiente", "pendientes")}${primera ? `. El primero con hora: ${primera.titulo},${conHora(primera)}` : ""}.${cola}`, fichas: lista(delDia), sinDatos: false };
  }
  if (p.cual === "semana") {
    const domingo = sumarDias(hoy, 7 - diaDeSemanaDe(hoy));
    const deLaSemana = vivas.filter((f) => f.dia >= hoy && f.dia <= domingo);
    const atras = vivas.filter((f) => f.dia < hoy).length;
    const cola = atras ? ` Además ${atras === 1 ? "quedó 1" : `quedaron ${atras}`} de días anteriores.` : "";
    if (!deLaSemana.length) return { texto: `No tienes pendientes de aquí al domingo.${cola}`, fichas: [], sinDatos: false };
    return { texto: `De aquí al domingo tienes ${plural(deLaSemana.length, "pendiente", "pendientes")}.${cola}`, fichas: lista(deLaSemana), sinDatos: false };
  }
  if (p.cual === "cuantos") {
    const deHoy = vivas.filter((f) => f.dia === hoy).length;
    const atras = vivas.filter((f) => f.dia < hoy).length;
    const despues = vivas.filter((f) => f.dia > hoy).length;
    if (!vivas.length) return { texto: "No tienes ningún pendiente por hacer.", fichas: [], sinDatos: false };
    const partes = [`${deHoy} para hoy`, ...(atras ? [`${atras} de días anteriores`] : []), ...(despues ? [`${despues} para los próximos días`] : [])];
    return { texto: `Tienes ${plural(vivas.length, "pendiente", "pendientes")} por hacer: ${partes.join(", ")}.`, fichas: lista(vivas.filter((f) => f.dia === hoy)), sinDatos: false };
  }
  if (p.cual === "sigue") {
    const deHoy = vivas.filter((f) => f.dia === hoy);
    const sigue = deHoy.find((f) => f.aviso && f.aviso > ahora) ?? deHoy[0];
    if (!sigue) {
      const proxima = vivas.find((f) => f.dia > hoy);
      return { texto: proxima ? `Hoy ya no te queda nada. Lo siguiente es ${proxima.titulo}, ${diaDicho(proxima.dia, hoy)}${conHora(proxima)}.` : "No te queda nada pendiente.", fichas: proxima ? [proxima.id] : [], sinDatos: false };
    }
    const falta = sigue.aviso && sigue.aviso > ahora ? cuantoFalta(sigue.aviso, ahora) : null;
    return { texto: `Sigue ${sigue.titulo}${sigue.aviso ? `,${conHora(sigue)}${falta ? ` (${falta})` : ""}` : ". No tiene hora"}.`, fichas: [sigue.id], sinDatos: false };
  }
  // «¿Cuándo es el dentista?»: todas las palabras buscadas tienen que estar en el título (o empezar igual: «junta» y «juntas»).
  const buscadas = p.buscado.split(" ").filter((x) => x.length >= 3);
  const coincide = (f: FichaPreguntable): boolean => {
    const palabras = planoAlineado(f.titulo).split(/[^a-z0-9ñ]+/).filter(Boolean);
    return buscadas.length > 0 && buscadas.every((b) => palabras.some((x) => x.startsWith(b) || (b.length >= 5 && b.startsWith(x) && x.length >= 4)));
  };
  const halladas = vivas.filter(coincide);
  const proximas = halladas.filter((f) => f.dia >= hoy);
  if (!halladas.length) {
    const hecha = fichas.filter((f) => f.hecha && coincide(f)).sort(enOrden).at(-1);
    return { texto: hecha ? `No tienes pendiente nada con «${p.buscado}». Lo último, ${hecha.titulo}, ya está hecho (${diaDicho(hecha.dia, hoy)}).` : `No encontré ningún pendiente con «${p.buscado}».`, fichas: [], sinDatos: !hecha };
  }
  const una = proximas[0] ?? halladas[0]!;
  const otras = halladas.length - 1;
  const texto = una.dia < hoy ? `${una.titulo} quedó pendiente desde ${diaDicho(una.dia, hoy)}.` : `${una.titulo} es ${diaDicho(una.dia, hoy)}${una.aviso ? conHora(una) : ", sin hora"}.`;
  return { texto: otras ? `${texto} Hay ${otras === 1 ? "otro parecido" : `otros ${otras} parecidos`}.` : texto, fichas: lista([una, ...halladas.filter((f) => f.id !== una.id)]), sinDatos: false };
}
