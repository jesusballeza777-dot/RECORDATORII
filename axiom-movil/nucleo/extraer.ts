// Los datos duros que trae un texto: fechas, cantidades de dinero, teléfonos, correos y folios. Se leen con reglas
// fijas, sin adivinar: lo que no tiene una forma clara no se toma. Sirve para «datos clave de un papel», para saber qué
// vence pronto y para comprobar que una respuesta no inventó un número. Sin React, sin reloj y sin base.
import { diaValido } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"] as const;
const MES_CORTO: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, sept: 9, oct: 10, nov: 11, dic: 12, setiembre: 9 };
MESES.forEach((m, i) => (MES_CORTO[m] = i + 1));

export type ClaseDeDato = "fecha" | "monto" | "telefono" | "correo" | "folio";

export interface Dato {
  clase: ClaseDeDato;
  /** Como venía escrito. */
  texto: string;
  /** Normalizado: el día AAAA-MM-DD, los centavos, los diez dígitos, el correo en minúsculas o el folio tal cual. */
  valor: string;
  /** Dónde empieza dentro del texto. */
  inicio: number;
  /** Solo en fechas: el texto no traía año y se tomó la próxima vez que cae ese día. */
  anioSupuesto?: boolean;
}

const dos = (n: number): string => String(n).padStart(2, "0");

function armarDia(anio: number, mes: number, dia: number): string | null {
  try {
    return diaValido(`${anio}-${dos(mes)}-${dos(dia)}`);
  } catch {
    return null;
  }
}

/** El año de cuatro cifras de uno escrito con dos: «27» es 2027. */
const anioDe = (t: string): number => (t.length === 2 ? 2000 + Number(t) : Number(t));

/** La próxima vez que cae un día y mes contando desde hoy (hoy mismo cuenta). */
export function proximaVez(mes: number, dia: number, hoy: string): string | null {
  const anio = Number(hoy.slice(0, 4));
  for (const a of [anio, anio + 1, anio + 2, anio + 3, anio + 4]) {
    const d = armarDia(a, mes, dia);
    if (d && d >= hoy) return d;
  }
  return null;
}

/**
 * Las fechas de un texto. Entiende «30 de junio de 2027», «30 de junio», «30/06/2027», «30-06-27», «2027-06-30» y
 * «30/jun/2027». El orden con barras es día/mes, como se escribe en México. Un día suelto («el 30») no se toma.
 */
export function fechasDe(crudo: string, hoy: string): Dato[] {
  const salida: Dato[] = [];
  // Con las letras acentuadas en una sola pieza, el texto sin acentos mide lo mismo y los índices coinciden.
  const texto = crudo.normalize("NFC");
  const plano = textoPlano(texto);
  const ocupado: [number, number][] = [];
  const poner = (inicio: number, largoCrudo: number, dia: string | null, anioSupuesto = false): void => {
    // El punto final de la frase no es parte de la fecha.
    const largo = texto[inicio + largoCrudo - 1] === "." ? largoCrudo - 1 : largoCrudo;
    if (!dia || ocupado.some(([a, b]) => inicio < b && inicio + largo > a)) return;
    ocupado.push([inicio, inicio + largo]);
    salida.push({ clase: "fecha", texto: texto.slice(inicio, inicio + largo), valor: dia, inicio, ...(anioSupuesto ? { anioSupuesto: true } : {}) });
  };
  let m: RegExpExecArray | null;
  const iso = /\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g;
  while ((m = iso.exec(plano))) poner(m.index, m[0].length, armarDia(Number(m[1]), Number(m[2]), Number(m[3])));
  const conPalabras = /\b(\d{1,2})(?:o|ro)?\s+(?:de\s+)?([a-z]{3,10})\.?(?:\s+(?:de|del)\s+(\d{4}|\d{2})\b|\s*,?\s+(20\d{2})\b)?/g;
  while ((m = conPalabras.exec(plano))) {
    const mes = MES_CORTO[m[2]!];
    if (!mes) continue;
    const dia = Number(m[1]);
    const anio = m[3] ?? m[4];
    if (anio) poner(m.index, m[0].length, armarDia(anioDe(anio), mes, dia));
    else poner(m.index, m[0].length, proximaVez(mes, dia, hoy), true);
  }
  const conBarras = /\b(\d{1,2})[/.-](\d{1,2}|[a-z]{3,4})[/.-](\d{4}|\d{2})\b/g;
  while ((m = conBarras.exec(plano))) {
    const mes = /^\d+$/.test(m[2]!) ? Number(m[2]) : MES_CORTO[m[2]!];
    if (mes) poner(m.index, m[0].length, armarDia(anioDe(m[3]!), mes, Number(m[1])));
  }
  return salida.sort((a, b) => a.inicio - b.inicio);
}

/** De «1,250.50» o «1250» a centavos enteros. null si no es una cantidad razonable. */
function aCentavos(entero: string, decimales: string | undefined): string | null {
  const pesos = Number(entero.replace(/[,\s]/g, ""));
  if (!Number.isSafeInteger(pesos) || pesos > 99_999_999_999) return null;
  return String(pesos * 100 + Number((decimales ?? "").padEnd(2, "0").slice(0, 2) || 0));
}

/** Las cantidades de dinero de un texto: «$1,250.00», «1250 pesos», «MXN 1,250». En centavos. */
export function montosDe(texto: string): Dato[] {
  const salida: Dato[] = [];
  const numero = "(\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.(\\d{1,2}))?";
  const formas = [new RegExp(`(?:\\$|\\bMXN|\\bM\\.N\\.)\\s*${numero}`, "gi"), new RegExp(`\\b${numero}\\s*(?:pesos|mxn|m\\.n\\.)`, "gi")];
  for (const forma of formas) {
    let m: RegExpExecArray | null;
    while ((m = forma.exec(texto))) {
      const valor = aCentavos(m[1]!, m[2]);
      if (valor !== null && !salida.some((d) => m!.index < d.inicio + d.texto.length && m!.index + m![0].length > d.inicio)) salida.push({ clase: "monto", texto: m[0], valor, inicio: m.index });
    }
  }
  return salida.sort((a, b) => a.inicio - b.inicio);
}

/** Teléfonos de diez dígitos (con o sin lada entre paréntesis, espacios o guiones) y correos. */
export function contactosDe(texto: string): Dato[] {
  const salida: Dato[] = [];
  let m: RegExpExecArray | null;
  const correo = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  while ((m = correo.exec(texto))) salida.push({ clase: "correo", texto: m[0], valor: m[0].toLowerCase(), inicio: m.index });
  const telefono = /(?<![\d-])(?:\+?52[\s-]?)?(?:\(\d{2,3}\)|\d{2,3})[\s-]?\d{3,4}[\s-]?\d{4}(?![\d-])/g;
  while ((m = telefono.exec(texto))) {
    const digitos = m[0].replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "");
    if (digitos.length === 10) salida.push({ clase: "telefono", texto: m[0].trim(), valor: digitos, inicio: m.index });
  }
  return salida.sort((a, b) => a.inicio - b.inicio);
}

/** Folios, pólizas y números de contrato: una palabra que lo anuncia y, enseguida, la clave. */
export function foliosDe(texto: string): Dato[] {
  const salida: Dato[] = [];
  const forma = /\b(?:folio|p[oó]liza|contrato|referencia|n[uú]mero de (?:cliente|servicio|cuenta|socio)|no\. de (?:cliente|servicio)|orden|pedido|expediente)\s*(?:no\.?|n[uú]m\.?|n[uú]mero|#|:)?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{3,24})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = forma.exec(texto))) if (/\d/.test(m[1]!)) salida.push({ clase: "folio", texto: m[0], valor: m[1]!, inicio: m.index });
  return salida;
}

/** Todos los datos duros de un texto, en el orden en que aparecen. Un teléfono no se cuenta además como dinero ni como fecha. */
export function datosDe(crudo: string, hoy: string): Dato[] {
  const texto = crudo.normalize("NFC");
  const todos = [...fechasDe(texto, hoy), ...contactosDe(texto), ...foliosDe(texto)];
  for (const monto of montosDe(texto)) if (!todos.some((d) => monto.inicio < d.inicio + d.texto.length && monto.inicio + monto.texto.length > d.inicio)) todos.push(monto);
  return todos.sort((a, b) => a.inicio - b.inicio);
}

/** Palabras que anuncian que una fecha es un plazo: algo vence, se paga o se renueva. */
const DE_PLAZO = /\b(venc\w*|vigencia|vigente hasta|caduc\w*|expira\w*|fecha limite|limite de pago|pagar antes|pague antes|antes del?|renov\w*|corte|plazo|termina|finaliza|valido hasta|valida hasta)\b/;
/** Palabras que anuncian una fecha que se repite cada año. */
const DE_CADA_ANIO = /\b(cumple\w*|aniversario|santo)\b/;

export interface Plazo {
  dia: string;
  /** La frase donde se encontró, para citarla. */
  frase: string;
  /** true = se repite cada año (un cumpleaños): el día es la próxima vez que cae. */
  cadaAnio: boolean;
}

/** Las fechas de un texto que son un plazo o una fecha de cada año, con la frase que lo dice. */
export function plazosDe(texto: string, hoy: string): Plazo[] {
  const salida: Plazo[] = [];
  for (const frase of texto.split(/(?<=[.!?…])\s+|\n+/)) {
    const plano = textoPlano(frase);
    const cadaAnio = DE_CADA_ANIO.test(plano);
    if (!cadaAnio && !DE_PLAZO.test(plano)) continue;
    for (const f of fechasDe(frase, hoy)) {
      const dia = cadaAnio ? (proximaVez(Number(f.valor.slice(5, 7)), Number(f.valor.slice(8, 10)), hoy) ?? f.valor) : f.valor;
      if (!salida.some((p) => p.dia === dia && p.frase === frase.trim())) salida.push({ dia, frase: frase.replace(/\s+/g, " ").trim(), cadaAnio });
    }
  }
  return salida;
}

/** Cómo se dice un dato normalizado: «$1,250.50», «55 1234 5678». */
export function textoDeDato(d: Pick<Dato, "clase" | "valor" | "texto">): string {
  if (d.clase === "monto") {
    const c = Number(d.valor);
    const pesos = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return c % 100 ? `$${pesos}.${dos(c % 100)}` : `$${pesos}`;
  }
  if (d.clase === "telefono") return `${d.valor.slice(0, 2)} ${d.valor.slice(2, 6)} ${d.valor.slice(6)}`;
  return d.clase === "correo" || d.clase === "folio" ? d.valor : d.texto;
}
