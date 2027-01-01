// «El oído»: acomoda una frase dictada antes de entenderla. El dictado del teléfono y la gente al hablar dicen las horas
// de muchas formas («gym 6:30», «dentista mañana 10 am», «cena 8 de la noche», «a las seis treinta»). Aquí se pasan a la
// única forma que la gramática conoce («a las 6:30»). No inventa nada: un número suelto nunca se vuelve hora.
import { textoPlano } from "../dominio/texto.ts";

const NUMERO: Record<string, number> = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const MINUTOS: Record<string, string> = { "cero cinco": "05", cinco: "05", diez: "10", quince: "15", veinte: "20", veinticinco: "25", treinta: "30", "treinta y cinco": "35", cuarenta: "40", "cuarenta y cinco": "45", cincuenta: "50", "cincuenta y cinco": "55" };
const N = "una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce";
const MIN = "cero cinco|treinta y cinco|cuarenta y cinco|cincuenta y cinco|veinticinco|cincuenta|cuarenta|treinta|veinte|quince|diez|cinco";
const PARTE = "de la manana|de la tarde|de la noche|de la madrugada";

/** Cambia un tramo de la frase original usando posiciones del texto sin acentos (que mide lo mismo letra por letra). */
function cambiar(frase: string, patron: RegExp, con: (m: RegExpExecArray, antes: string) => string | null): string {
  let salida = frase;
  // De atrás hacia adelante, para que un cambio no mueva las posiciones de los que faltan.
  const plano = alineado(frase);
  const todos = Array.from(plano.matchAll(new RegExp(patron.source, "g"))) as RegExpExecArray[];
  for (const m of todos.reverse()) {
    const nuevo = con(m, plano.slice(0, m.index));
    if (nuevo === null) continue;
    salida = salida.slice(0, m.index) + nuevo + salida.slice(m.index + m[0].length);
  }
  return salida;
}

function alineado(s: string): string {
  let r = "";
  for (const c of s) {
    const p = textoPlano(c);
    r += p.length === c.length ? p : c;
  }
  return r;
}

const yaTieneALas = (antes: string): boolean => /(?:^|\s)(?:a|de|desde|hasta|para|son|como a) (?:las|la)\s*$/.test(antes) || /(?:^|\s)(?:las|la)\s*$/.test(antes);

/**
 * La misma frase con las horas dichas de la forma que la gramática entiende. Lo que no es una hora clara no se toca.
 * - «gym 6:30», «6:30 gym», «cine 8.30 pm» → «… a las 6:30 …»
 * - «dentista mañana 10 am», «junta 7pm» → «… a las 10 am»
 * - «cena 8 de la noche» → «cena a las 8 de la noche»
 * - «a las seis treinta», «a las siete cuarenta y cinco» → «a las 6:30», «a las 7:45»
 * - «19 horas», «19:00 hrs» con «a las» ya lo entiende la gramática; sin «a las», «a las 19:00».
 */
export function afinar(frase: string): string {
  let f = frase
    .normalize("NFC")
    .replace(/\b([ap])\.\s?m\.?(?=\s|$|[,;])/gi, "$1m")
    .replace(/(\d)\s*(?:hrs?\.?|horas)\b(?!\s+(?:de|y|para|antes|despues|después))/gi, "$1 horas");
  // «a las seis treinta» → «a las 6:30». Solo después de «a la(s)»: «seis treinta» suelto puede ser cualquier cosa.
  f = cambiar(f, new RegExp(`\\b(a las?) (${N}) (${MIN})\\b(?! (?:minutos?|horas?|pesos|dias?|anos?|veces|kilos?|paginas?|para las|para la))`), (m) => `${m[1]} ${NUMERO[m[2]!]}:${MINUTOS[m[3]!]}`);
  // «6.30 pm» → «6:30 pm».
  f = cambiar(f, /\b(\d{1,2})\.(\d{2}) ?(am|pm)\b/, (m) => `${m[1]}:${m[2]} ${m[3]}`);
  // Hora con minutos, sin «a las»: «gym 6:30», «6:30 gym», «cine 20:15».
  f = cambiar(f, /(?<![\d:.,/\-])(\d{1,2}):(\d{2})(?![\d:])(?: ?(am|pm)\b)?/, (m, antes) => {
    if (yaTieneALas(antes) || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return `a las ${m[1]}:${m[2]}${m[3] ? " " + m[3] : ""}`;
  });
  // Hora en punto con am o pm: «10 am», «7pm».
  f = cambiar(f, /(?<![\d:.,/\-])(\d{1,2}) ?(am|pm)\b/, (m, antes) => {
    if (yaTieneALas(antes) || Number(m[1]) < 1 || Number(m[1]) > 12) return null;
    return `a las ${m[1]} ${m[2]}`;
  });
  // Hora con la parte del día: «cena 8 de la noche», «junta cinco de la tarde».
  f = cambiar(f, new RegExp(`(?<![\\d:.,/\\-])\\b(\\d{1,2}|${N})( y media| y cuarto)? (${PARTE})\\b`), (m, antes) => {
    if (yaTieneALas(antes) || /(?:^|\s)(?:el|dia|del|al)\s*$/.test(antes)) return null;
    const n = /^\d/.test(m[1]!) ? Number(m[1]) : NUMERO[m[1]!]!;
    if (n < 1 || n > 12) return null;
    return `a las ${n}${m[2] ?? ""} ${m[3]}`;
  });
  // «19 horas» sin «a las»: solo de 13 a 23, que no se confunde con una duración («2 horas de estudio»).
  f = cambiar(f, /(?<![\d:.,/\-])\b(1[3-9]|2[0-3]) horas\b/, (m, antes) => (yaTieneALas(antes) || /(?:^|\s)(?:en|dentro de|por|durante|cada)\s*$/.test(antes) ? null : `a las ${m[1]}:00`));
  return f.replace(/\s+/g, " ").trim();
}
