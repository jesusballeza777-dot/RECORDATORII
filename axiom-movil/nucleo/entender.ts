// Entiende una frase dicha o escrita. Gramática deliberadamente corta: produce una propuesta, nunca un efecto.
// Reglas puras: reciben la hora y la zona; no conocen el reloj, la base ni la pantalla.
import { hoyLocal, sumarDias, localAUTC, sumarMinutos } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";

/** Lo que se entendió de una tarea. `diaDicho` distingue «hoy» pronunciado de «hoy» supuesto. */
export interface Borrador {
  titulo: string;
  dia: string;
  aviso: string | null;
  diaDicho: boolean;
}

export interface OpcionDeHora {
  /** "06:00" */
  hora: string;
  aviso: string;
}

export type CodigoDeDuda = "vacia" | "no_soportada" | "fecha" | "hora" | "titulo";

export type Entendido =
  | ({ tipo: "alta" } & Borrador)
  | { tipo: "elegir_hora"; titulo: string; dia: string; diaDicho: boolean; opciones: OpcionDeHora[] }
  | { tipo: "falta_hora"; titulo: string; dia: string; diaDicho: boolean }
  | { tipo: "varias"; partes: Borrador[]; unida: Borrador | null }
  | { tipo: "hoy" | "metas" }
  | { tipo: "duda"; codigo: CodigoDeDuda; mensaje: string };

export const TITULO_MAXIMO = 220;
export const TITULO_DIRECTO_MAXIMO = 110;

const duda = (codigo: CodigoDeDuda, mensaje: string): Entendido => ({ tipo: "duda", codigo, mensaje });

const NUMEROS = ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
const MESES = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre";
// Un mes solo cuenta como fecha cuando se dice como fecha: «5 de abril», «en mayo». «Escribir a Abril» es una persona.
const MES_COMO_FECHA = new RegExp(`(?:\\b\\d{1,2} de|\\bprimero de|\\ben|\\bpara|\\bhasta|\\beste|\\bel mes de|\\bfin de|\\bfinales de|\\bprincipios de) (?:${MESES})\\b`);
const FUERA_DE_ALCANCE =
  /\b(y luego|mejor|tambien|cada|lunes|martes|miercoles|jueves|viernes|sabado|domingo|proxim[oa]|semana|ayer|y media|y cuarto|mediodia|medianoche|temprano|al rato|en la tarde|por la tarde|por la noche|en la noche|esta noche|esta tarde|en un rato)\b|\d[/-]\d/;

export const MENSAJES = {
  noSoportada: "Puedo agregar pendientes o consultar Hoy y Metas. Reformula la instrucción.",
  fecha: "Usa una sola tarea con hoy o mañana y, si quieres aviso, una hora como 18:30.",
  revisaHora: "Revisa la hora.",
  mananaOTarde: "¿Mañana o tarde? Indica la hora, por ejemplo 06:00 o 18:00.",
  noExiste: "Esa hora no existe en tu zona.",
  yaPaso: "La hora ya pasó. Indica otra o agrega “mañana”.",
  plazoCero: "Indica un plazo mayor a cero.",
  aQueHora: "¿A qué hora? Prueba “Recuérdame hoy a las 18:00 llamar a mamá”.",
  titulo: "Escribe la acción y una sola fecha clara.",
} as const;

const ABREVIATURAS = new Set(["dr", "dra", "sr", "sra", "srta", "lic", "ing", "arq", "mtro", "mtra", "prof", "profa", "profr", "av", "col", "tel", "ext", "depto", "dpto", "num", "esq", "cd", "c"]);

/**
 * Igual que textoPlano, pero letra por letra: conserva el largo exacto. Así lo que se encuentra en el texto sin acentos
 * se puede cortar del texto original en el mismo lugar, con cualquier alfabeto.
 */
function planoAlineado(s: string): string {
  let r = "";
  for (const c of s) {
    const p = textoPlano(c);
    r += p.length === c.length ? p : c;
  }
  return r;
}

/** Quita signos sin romper lo que importa: «1.5 litros» conserva su punto, «19:30» sus dos puntos y «Dra.» su abreviatura. */
export function limpiar(frase: string): string {
  return frase
    .normalize("NFC")
    .replace(/([ap])\.\s*m\./gi, "$1m")
    .replace(/\b(a las? \d{1,2})\.(\d\d)\b/gi, "$1:$2")
    .replace(/[¿?¡!;]+/g, " ")
    .replace(/[.,]+/g, (m: string, i: number, s: string) => {
      if (m.length !== 1) return " ";
      if (/\d/.test(s[i - 1] ?? "") && /\d/.test(s[i + 1] ?? "")) return m;
      // «Dra. Núñez», «Av. Juárez»: el punto de una abreviatura es parte del nombre.
      const palabra = m === "." ? (s.slice(0, i).match(/(?:^|[\s(])([^\s.,()]{1,5})$/)?.[1] ?? "") : "";
      return palabra && /\S/.test(s[i + 1] ?? "") === false && i + 1 < s.length && ABREVIATURAS.has(textoPlano(palabra)) ? m : " ";
    })
    .replace(/\s+/g, " ")
    .trim();
}

const dosDigitos = (n: number): string => String(n).padStart(2, "0");

/** Una sola instrucción. Para frases con varias tareas usa `entender`. */
export function leerOrden(frase: string, ahora: string, zona: string): Entendido {
  const original = limpiar(frase);
  const t = planoAlineado(original);
  if (!t) return duda("vacia", MENSAJES.titulo);
  if (/^(que (tengo|me falta|pendientes tengo|hay)( para)? hoy|mis pendientes( de hoy)?|que sigue|que me falta)$/.test(t)) return { tipo: "hoy" };
  if (/^(como voy( con mis metas)?|como van mis metas|mis (metas|avances)|ver mis metas)$/.test(t)) return { tipo: "metas" };
  // Órdenes que AXIOM no ejecuta («paga la luz», «borra todo»). El infinitivo es una tarea: «pagar la luz», «enviar fotos».
  if (/^(?:(?:borra|elimina|cancela|mueve|cambia|envia|paga|manda|quita)(?:me|le|lo|la|los|las|selo|sela)?\b|no |mejor |cuanto|que |cuando |como )/.test(t))
    return duda("no_soportada", MENSAJES.noSoportada);

  const hoy = hoyLocal(ahora, zona);
  const recordatorio = /^recuerdame\b/.test(t);
  // Lo que va entre comillas es un nombre («Mañana será otro día»): ahí no se buscan días ni horas.
  const citas = Array.from(t.matchAll(/«[^»]*»|"[^"]*"|“[^”]*”/g)).map((x) => [x.index, x.index + x[0].length] as const);
  const fueraDeCitas = (x: RegExpMatchArray): boolean => !citas.some(([ini, fin]) => x.index! >= ini && x.index! < fin);
  const dias = Array.from(t.matchAll(/\b(pasado manana|manana|hoy)\b/g)).filter((x) => !t.slice(0, x.index).endsWith("de la ") && fueraDeCitas(x));
  const horas = [
    ...t.matchAll(
      /\ba (?:las|la) (\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?::(\d\d))? *(am|pm|de la manana|de la tarde|de la noche)?\b/g,
    ),
  ].filter(fueraDeCitas);
  const relativo = t.match(/\ben (?:(\d{1,3}) (minutos?|horas?)|(una hora|media hora))\b/);
  if (dias.length > 1 || horas.length > 1 || ((dias.length || horas.length) && relativo) || FUERA_DE_ALCANCE.test(t) || MES_COMO_FECHA.test(t))
    return duda("fecha", MENSAJES.fecha);

  const d = dias[0];
  const h = horas[0];
  let dia = hoy;
  let aviso: string | null = null;
  let opciones: OpcionDeHora[] | null = null;
  let faltaHora = false;
  if (d) dia = sumarDias(hoy, d[1] === "hoy" ? 0 : d[1] === "manana" ? 1 : 2);
  if (h) {
    const n = h[1]!;
    const mm = h[2];
    const marca = h[3];
    const hora = /^\d/.test(n) ? Number(n) : NUMEROS.indexOf(n);
    if (hora > 23 || Number(mm ?? 0) > 59 || (marca && (hora > 12 || hora < 1))) return duda("hora", MENSAJES.revisaHora);
    const min = mm ?? "00";
    const ambigua = !marca && hora >= 1 && hora <= 12 && !n.startsWith("0");
    const candidatas = marca
      ? [(hora % 12) + (marca === "am" || marca === "de la manana" ? 0 : 12)]
      : ambigua
        ? [hora % 12, (hora % 12) + 12]
        : [hora];
    const posibles: OpcionDeHora[] = [];
    for (const c of candidatas) {
      const hhmm = `${dosDigitos(c)}:${min}`;
      try {
        posibles.push({ hora: hhmm, aviso: localAUTC(`${dia}T${hhmm}`, zona) });
      } catch {
        /* una hora que no existe ese día (cambio de horario) no se ofrece */
      }
    }
    if (!posibles.length) return duda("hora", MENSAJES.noExiste);
    const futuras = posibles.filter((p) => p.aviso > ahora);
    if (!futuras.length) return duda("hora", MENSAJES.yaPaso);
    if (ambigua) opciones = futuras;
    else aviso = futuras[0]!.aviso;
  } else if (relativo) {
    const minutos = relativo[3] ? (relativo[3] === "una hora" ? 60 : 30) : Number(relativo[1]) * (relativo[2]!.startsWith("hora") ? 60 : 1);
    if (minutos === 0) return duda("hora", MENSAJES.plazoCero);
    aviso = sumarMinutos(ahora, minutos);
    dia = hoyLocal(aviso, zona);
  } else if (/\ba las? \d|\d:\d|\d *(am|pm)\b/.test(t)) return duda("hora", MENSAJES.aQueHora);
  else if (recordatorio || /\bavisame\b/.test(t)) faltaHora = true;

  const prefijo = t.match(
    /^(?:(?:agrega(?:r)?|anade|anota|pon|apunta|recuerdame|avisame)(?:me)?\b\s*)(?:(?:a |en )?(?:mis |los )?pendientes?\b(?: de| para)?\s*)?/,
  );
  // El título es la frase original menos el verbo, el día, la hora y el plazo (cada uno con su «para» o «el día de»).
  // Se marcan los tramos sobre la frase sin tocar y se quitan de una vez: ningún corte mueve a otro.
  const tramos = [prefijo, d, h, relativo]
    .filter((x): x is RegExpMatchArray => !!x)
    .map((m) => {
      const previo = t.slice(0, m.index).match(/\b(?:para|el dia de) $/);
      return [m.index! - (previo ? previo[0].length : 0), m.index! + m[0].length] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  let titulo = "";
  let desde = 0;
  for (const [inicio, fin] of tramos) {
    if (inicio > desde) titulo += original.slice(desde, inicio) + " ";
    desde = Math.max(desde, fin);
  }
  titulo = (titulo + original.slice(desde))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:que (?:tengo que|hay que|debo) |que |de |para |: )/i, "")
    .trim();
  if (!titulo || titulo.length > TITULO_MAXIMO || /\b(?:a las|a la una|[ap] m|en \d+ (dias?|horas?|minutos?))\b/i.test(titulo))
    return duda(faltaHora && !titulo ? "hora" : "titulo", faltaHora && !titulo ? MENSAJES.aQueHora : MENSAJES.titulo);
  titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  const diaDicho = !!d || !!relativo;
  if (opciones) return { tipo: "elegir_hora", titulo, dia, diaDicho, opciones };
  if (faltaHora) return { tipo: "falta_hora", titulo, dia, diaDicho };
  return { tipo: "alta", titulo, dia, aviso, diaDicho };
}

const SEPARADOR =
  /\s+y (?:luego|despues|tambien)\s+|\s*;\s*|\s+y\s+(?=(?:hoy|manana|pasado manana)\b|[a-z]{2,}(?:ar|er|ir)(?:me|te|le|lo|la|los|las|nos|se)?\b)/g;

/** Corta una frase donde parece empezar otra tarea. Solo propone: quien decide si eran dos es la persona. */
export function partir(frase: string): string[] {
  const original = frase.normalize("NFC").replace(/\s+/g, " ").trim();
  const t = planoAlineado(original);
  const trozos: string[] = [];
  let desde = 0;
  for (const m of t.matchAll(SEPARADOR)) {
    trozos.push(original.slice(desde, m.index));
    desde = m.index! + m[0].length;
  }
  trozos.push(original.slice(desde));
  return trozos.map((x) => x.trim()).filter(Boolean);
}

const MAXIMO_DE_PARTES = 5;

/** Entiende una frase completa. Si trae varias tareas, las devuelve separadas para revisarlas; nunca guarda una mezcla. */
export function entender(frase: string, ahora: string, zona: string): Entendido {
  const trozos = partir(frase);
  if (trozos.length < 2 || trozos.length > MAXIMO_DE_PARTES) return leerOrden(frase, ahora, zona);
  const partes: Borrador[] = [];
  for (const trozo of trozos) {
    const p = leerOrden(trozo, ahora, zona);
    if (p.tipo !== "alta") return leerOrden(frase, ahora, zona);
    const previa = partes[partes.length - 1];
    partes.push({ titulo: p.titulo, dia: !p.diaDicho && previa ? previa.dia : p.dia, aviso: p.aviso, diaDicho: p.diaDicho });
  }
  const entera = leerOrden(frase, ahora, zona);
  const unida = entera.tipo === "alta" ? { titulo: entera.titulo, dia: entera.dia, aviso: entera.aviso, diaDicho: entera.diaDicho } : null;
  return { tipo: "varias", partes, unida };
}

/**
 * ¿La frase es una orden directa, completa y sin ambigüedad para guardar en Hoy sin revisar?
 * Solo «Agrega a mis pendientes de hoy …» (y sus variantes) sin hora, sin otra fecha y sin una segunda instrucción.
 */
export function esDirecta(frase: string, p: { titulo: string; dia: string; aviso: string | null }, hoy: string): boolean {
  if (p.aviso || p.dia !== hoy || p.titulo.length > TITULO_DIRECTO_MAXIMO) return false;
  const f = textoPlano(frase.normalize("NFC")).trim().replace(/[.!]$/, "");
  if (!/^(?:agrega|anade|anota|pon|apunta)(?:me)? (?:a|en) mis pendientes (?:de|para) hoy[, :]* +\S/.test(f)) return false;
  return !/\b(y|pero|no|mejor|despues|antes|luego|tarde|noche|hora|horas|avisa|avisame|recuerdame|programa|alarma|madrugada|medio|mediodia|domingo|lunes|manana|cancelar|borra|elimina|tambien)\b|\d[:/]|[?¿;]/.test(
    f,
  );
}

export const mismoTitulo = (a: string, b: string): boolean =>
  textoPlano(a).trim().replace(/\s+/g, " ") === textoPlano(b).trim().replace(/\s+/g, " ");
