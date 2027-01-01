// Las cuentas que el asistente hace sin ayuda de nadie: sumas y porcentajes, propinas, unidades y fechas.
// Todo exacto y siempre igual: una cuenta no se le encarga a un modelo de lenguaje. Sin React, sin reloj y sin base.
import { diaDeSemanaDe, diasDeUnDiaAOtro, sumarDias, sumarMeses, textoDeDiaCompleto, ultimoDiaDelMes } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";

/** Un número dicho para una persona: con comas de millar y, si hace falta, hasta dos decimales. */
export function numeroLegible(n: number, decimales = 2): string {
  if (!Number.isFinite(n)) return "un número que no puedo calcular";
  const redondo = Math.round(n * 10 ** decimales) / 10 ** decimales;
  const [entero, fraccion] = Math.abs(redondo).toFixed(decimales).split(".") as [string, string | undefined];
  const conComas = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cola = fraccion && Number(fraccion) ? `.${fraccion.replace(/0+$/, "")}` : "";
  return `${redondo < 0 ? "-" : ""}${conComas}${cola}`;
}

const aNumero = (t: string): number => Number(t.replace(/,(?=\d{3}\b)/g, "").replace(",", "."));
const NUMERO = "(-?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|-?\\d+(?:[.,]\\d+)?)";

// --- Cuentas de números ---

type Ficha = { tipo: "n"; v: number } | { tipo: "op"; v: "+" | "-" | "*" | "/" } | { tipo: "(" } | { tipo: ")" };

function fichasDe(expresion: string): Ficha[] | null {
  const salida: Ficha[] = [];
  const t = expresion.replace(/\s+/g, "");
  let i = 0;
  while (i < t.length) {
    const c = t[i]!;
    const previa = salida.at(-1);
    const puedeSerSigno = !previa || previa.tipo === "op" || previa.tipo === "(";
    const m = /^\d+(?:\.\d+)?/.exec(t.slice(i));
    if (m) {
      salida.push({ tipo: "n", v: Number(m[0]) });
      i += m[0].length;
    } else if (c === "-" && puedeSerSigno) {
      const n = /^-\d+(?:\.\d+)?/.exec(t.slice(i));
      if (!n) return null;
      salida.push({ tipo: "n", v: Number(n[0]) });
      i += n[0].length;
    } else if ("+-*/".includes(c)) {
      salida.push({ tipo: "op", v: c as "+" | "-" | "*" | "/" });
      i++;
    } else if (c === "(" || c === ")") {
      salida.push({ tipo: c });
      i++;
    } else return null;
  }
  return salida;
}

/** Resuelve una cuenta de suma, resta, multiplicación y división con paréntesis. null = no es una cuenta válida. */
export function resolver(expresion: string): number | null {
  const fichas = fichasDe(expresion);
  if (!fichas || !fichas.length || fichas.length > 60) return null;
  let i = 0;
  const factor = (): number | null => {
    const f = fichas[i];
    if (!f) return null;
    if (f.tipo === "n") {
      i++;
      return f.v;
    }
    if (f.tipo === "(") {
      i++;
      const v = suma();
      if (v === null || fichas[i]?.tipo !== ")") return null;
      i++;
      return v;
    }
    return null;
  };
  const producto = (): number | null => {
    let v = factor();
    for (;;) {
      const f = fichas[i];
      if (v === null || !f || f.tipo !== "op" || (f.v !== "*" && f.v !== "/")) return v;
      i++;
      const otro = factor();
      if (otro === null) return null;
      if (f.v === "/" && otro === 0) return null;
      v = f.v === "*" ? v * otro : v / otro;
    }
  };
  const suma = (): number | null => {
    let v = producto();
    for (;;) {
      const f = fichas[i];
      if (v === null || !f || f.tipo !== "op" || (f.v !== "+" && f.v !== "-")) return v;
      i++;
      const otro = producto();
      if (otro === null) return null;
      v = f.v === "+" ? v + otro : v - otro;
    }
  };
  const v = suma();
  return v !== null && i === fichas.length && Number.isFinite(v) ? v : null;
}

/** De «2,400 por 3 más 50» a «2400*3+50». */
function aExpresion(plano: string): string {
  return plano
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\b(?:mas)\b/g, "+")
    .replace(/\b(?:menos)\b/g, "-")
    .replace(/\b(?:por|x|multiplicado por|veces)\b|[×·]/g, "*")
    .replace(/\b(?:entre|dividido entre|dividido por|sobre)\b|[÷]/g, "/")
    .replace(/\$/g, "");
}

export interface Cuenta {
  /** La respuesta en una frase. */
  texto: string;
  valor: number;
}

/**
 * Entiende y resuelve una cuenta dicha en palabras: «15% de 2400», «2400 más 16%», «qué porcentaje es 30 de 120»,
 * «propina del 10% sobre 850», «divide 1250 entre 4 con 10% de propina», «1200 por 3 más 50». null = no es una cuenta.
 */
export function cuentaDe(frase: string): Cuenta | null {
  const plano = textoPlano(frase).replace(/[¿?¡!]/g, " ").replace(/\bpor ciento\b/g, "%").replace(/\s+/g, " ").trim();
  let m: RegExpExecArray | null;
  const pesos = (n: number): string => `$${numeroLegible(n)}`;

  if ((m = new RegExp(`(?:divide|dividir|reparte|repartir|dividimos)\\s+\\$?${NUMERO}\\s+entre\\s+${NUMERO}(?:\\s+(?:personas|amigos|partes))?(?:.*?${NUMERO}\\s?%(?:\\s+de\\s+propina)?)?`).exec(plano))) {
    const total = aNumero(m[1]!);
    const entre = aNumero(m[2]!);
    if (entre <= 0) return null;
    const propina = m[3] ? (total * aNumero(m[3])) / 100 : 0;
    const cadaUno = (total + propina) / entre;
    return { valor: cadaUno, texto: propina ? `A cada quien le tocan ${pesos(cadaUno)}. La cuenta con propina queda en ${pesos(total + propina)} (${pesos(propina)} de propina).` : `A cada quien le tocan ${pesos(cadaUno)}.` };
  }
  if ((m = new RegExp(`propina\\s+(?:de|del)\\s+(?:el\\s+)?${NUMERO}\\s?%\\s+(?:sobre|de|para|en)\\s+\\$?${NUMERO}`).exec(plano))) {
    const propina = (aNumero(m[2]!) * aNumero(m[1]!)) / 100;
    return { valor: propina, texto: `La propina es de ${pesos(propina)}. En total serían ${pesos(aNumero(m[2]!) + propina)}.` };
  }
  if ((m = new RegExp(`que\\s+(?:porcentaje|tanto por ciento|%)\\s+(?:es|son|representa)\\s+\\$?${NUMERO}\\s+(?:de|del|sobre)\\s+\\$?${NUMERO}`).exec(plano))) {
    const todo = aNumero(m[2]!);
    if (todo === 0) return null;
    const p = (aNumero(m[1]!) / todo) * 100;
    return { valor: p, texto: `${numeroLegible(aNumero(m[1]!))} es el ${numeroLegible(p)}% de ${numeroLegible(todo)}.` };
  }
  if ((m = new RegExp(`${NUMERO}\\s?%\\s+(?:de|del|sobre)\\s+\\$?${NUMERO}`).exec(plano))) {
    const v = (aNumero(m[1]!) * aNumero(m[2]!)) / 100;
    return { valor: v, texto: `El ${numeroLegible(aNumero(m[1]!))}% de ${numeroLegible(aNumero(m[2]!))} es ${numeroLegible(v)}.` };
  }
  if ((m = new RegExp(`\\$?${NUMERO}\\s+(mas|menos|\\+|-)\\s+(?:el\\s+|un\\s+)?${NUMERO}\\s?%`).exec(plano))) {
    const base = aNumero(m[1]!);
    const parte = (base * aNumero(m[3]!)) / 100;
    const suma = m[2] === "mas" || m[2] === "+";
    const v = suma ? base + parte : base - parte;
    return { valor: v, texto: `${numeroLegible(base)} ${suma ? "más" : "menos"} el ${numeroLegible(aNumero(m[3]!))}% da ${numeroLegible(v)} (el ${numeroLegible(aNumero(m[3]!))}% son ${numeroLegible(parte)}).` };
  }
  // Una cuenta corrida: tiene que traer al menos una operación entre dos números.
  const cuerpo = plano.replace(/^(?:cuanto (?:es|son|da|dan)|calcula|calculame|saca la cuenta de|haz la cuenta de|cuanto seria|cuanto serian)\s+/, "").replace(/\s+(?:pesos|mxn)$/, "");
  const expresion = aExpresion(cuerpo);
  if (/^[\d\s.+\-*/()]+$/.test(expresion) && /\d\s*[+\-*/]\s*\(?-?\d/.test(expresion)) {
    const v = resolver(expresion);
    if (v !== null) return { valor: v, texto: `${cuerpo.replace(/\s+/g, " ")} = ${numeroLegible(v, 4)}.` };
  }
  return null;
}

// --- Unidades ---

type Magnitud = "largo" | "peso" | "volumen" | "temperatura";
interface Unidad {
  magnitud: Magnitud;
  /** Cuánto vale en la unidad base (metro, gramo, litro). La temperatura va aparte. */
  factor: number;
  uno: string;
  varios: string;
  formas: string[];
}

const UNIDADES: Unidad[] = [
  { magnitud: "largo", factor: 1000, uno: "kilómetro", varios: "kilómetros", formas: ["km", "kms", "kilometro", "kilometros"] },
  { magnitud: "largo", factor: 1, uno: "metro", varios: "metros", formas: ["m", "mts", "metro", "metros"] },
  { magnitud: "largo", factor: 0.01, uno: "centímetro", varios: "centímetros", formas: ["cm", "cms", "centimetro", "centimetros"] },
  { magnitud: "largo", factor: 1609.344, uno: "milla", varios: "millas", formas: ["mi", "milla", "millas"] },
  { magnitud: "largo", factor: 0.3048, uno: "pie", varios: "pies", formas: ["ft", "pie", "pies"] },
  { magnitud: "largo", factor: 0.0254, uno: "pulgada", varios: "pulgadas", formas: ["in", "pulgada", "pulgadas", "pulg"] },
  { magnitud: "largo", factor: 0.9144, uno: "yarda", varios: "yardas", formas: ["yd", "yarda", "yardas"] },
  { magnitud: "peso", factor: 1000, uno: "kilo", varios: "kilos", formas: ["kg", "kgs", "kilo", "kilos", "kilogramo", "kilogramos"] },
  { magnitud: "peso", factor: 1, uno: "gramo", varios: "gramos", formas: ["g", "gr", "grs", "gramo", "gramos"] },
  { magnitud: "peso", factor: 453.59237, uno: "libra", varios: "libras", formas: ["lb", "lbs", "libra", "libras"] },
  { magnitud: "peso", factor: 28.349523125, uno: "onza", varios: "onzas", formas: ["oz", "onza", "onzas"] },
  { magnitud: "volumen", factor: 1, uno: "litro", varios: "litros", formas: ["l", "lt", "lts", "litro", "litros"] },
  { magnitud: "volumen", factor: 0.001, uno: "mililitro", varios: "mililitros", formas: ["ml", "mililitro", "mililitros"] },
  { magnitud: "volumen", factor: 3.785411784, uno: "galón", varios: "galones", formas: ["gal", "galon", "galones"] },
  { magnitud: "volumen", factor: 0.2365882365, uno: "taza", varios: "tazas", formas: ["taza", "tazas"] },
  { magnitud: "temperatura", factor: 1, uno: "grado Celsius", varios: "grados Celsius", formas: ["c", "°c", "celsius", "centigrados", "grados celsius", "grados centigrados", "grados c"] },
  { magnitud: "temperatura", factor: 2, uno: "grado Fahrenheit", varios: "grados Fahrenheit", formas: ["f", "°f", "fahrenheit", "farenheit", "grados fahrenheit", "grados farenheit", "grados f"] },
];
const FORMAS = UNIDADES.flatMap((u) => u.formas.map((f) => [f, u] as const)).sort((a, b) => b[0].length - a[0].length);
const unidadDe = (t: string): Unidad | null => FORMAS.find(([f]) => f === t.trim())?.[1] ?? null;
const UNA_UNIDAD = `(${FORMAS.map(([f]) => f.replace(/[°]/g, "°")).join("|")})`;

/** «Convierte 5 km a millas», «cuánto son 70 kilos en libras», «30 grados celsius a fahrenheit». null = no es una conversión. */
export function conversionDe(frase: string): Cuenta | null {
  const plano = textoPlano(frase).replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim();
  const m = new RegExp(`${NUMERO}\\s*${UNA_UNIDAD}\\s+(?:a|en|son cuantos|son cuantas|cuantos|cuantas)\\s+(?:cuantos\\s+|cuantas\\s+)?${UNA_UNIDAD}\\b`).exec(plano);
  // También al revés: «¿cuántos kilómetros son 5 millas?».
  const alReves = m ? null : new RegExp(`cuant[oa]s\\s+${UNA_UNIDAD}\\s+(?:son|hay en|tienen?|hacen)\\s+${NUMERO}\\s*${UNA_UNIDAD}\\b`).exec(plano);
  if (!m && !alReves) return null;
  const cantidad = aNumero(m ? m[1]! : alReves![2]!);
  const de = unidadDe(m ? m[2]! : alReves![3]!);
  const a = unidadDe(m ? m[3]! : alReves![1]!);
  if (!de || !a || de.magnitud !== a.magnitud || de === a) return null;
  const valor = de.magnitud === "temperatura" ? (de.factor === 1 ? (cantidad * 9) / 5 + 32 : ((cantidad - 32) * 5) / 9) : (cantidad * de.factor) / a.factor;
  const nombre = (u: Unidad, n: number): string => (Math.abs(n) === 1 ? u.uno : u.varios);
  return { valor, texto: `${numeroLegible(cantidad)} ${nombre(de, cantidad)} son ${numeroLegible(valor)} ${nombre(a, Math.round(valor * 100) / 100)}.` };
}

// --- Fechas ---

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/** Días de un día a otro, dicho para una persona: «faltan 12 días», «es hoy», «fue hace 3 días». */
export function faltaDicha(hoy: string, dia: string, conSemanas = false): string {
  const n = diasDeUnDiaAOtro(hoy, dia);
  if (n === 0) return "es hoy";
  if (n === 1) return "es mañana";
  if (n === -1) return "fue ayer";
  if (n < 0) return `fue hace ${-n} días`;
  if (n < 14 || !conSemanas) return `faltan ${n} días`;
  const semanas = Math.floor(n / 7);
  const resto = n % 7;
  return `faltan ${n} días (${semanas} semanas${resto ? ` y ${resto} ${resto === 1 ? "día" : "días"}` : ""})`;
}

/** El día que resulta de sumar o restar un plazo a hoy. Los meses se cuentan por calendario. */
export function diaConPlazo(hoy: string, cantidad: number, unidad: "dias" | "semanas" | "meses" | "anios"): string {
  if (unidad === "dias") return sumarDias(hoy, cantidad);
  if (unidad === "semanas") return sumarDias(hoy, cantidad * 7);
  // Por calendario: un mes después del 31 de enero es el último día de febrero.
  const mes = sumarMeses(hoy.slice(0, 7), unidad === "meses" ? cantidad : cantidad * 12);
  const tope = ultimoDiaDelMes(mes);
  const mismoDia = `${mes}-${hoy.slice(8, 10)}`;
  return mismoDia > tope ? tope : mismoDia;
}

export const diaDeLaSemana = (dia: string): string => DIAS[diaDeSemanaDe(dia) - 1]!;

/** «lunes 4 de enero de 2027», con mayúscula inicial. */
export const diaCompleto = (dia: string): string => {
  const t = textoDeDiaCompleto(dia);
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Fechas que todo mundo conoce por su nombre: día y mes. */
export const FECHAS_CONOCIDAS: Record<string, [number, number]> = {
  navidad: [12, 25],
  nochebuena: [12, 24],
  "ano nuevo": [1, 1],
  "fin de ano": [12, 31],
  "dia de reyes": [1, 6],
  reyes: [1, 6],
  "dia de la candelaria": [2, 2],
  "san valentin": [2, 14],
  "dia del amor": [2, 14],
  "dia de las madres": [5, 10],
  "dia del maestro": [5, 15],
  "dia de la independencia": [9, 16],
  "el grito": [9, 15],
  "dia de muertos": [11, 2],
  halloween: [10, 31],
  "dia de la revolucion": [11, 20],
  "dia de la virgen": [12, 12],
};
