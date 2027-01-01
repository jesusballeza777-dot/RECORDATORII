// Una meta dicha de corrido (0.13.0): «nueva meta leer 240 páginas de Pedro Páramo para el 15 de marzo».
// De la frase se saca lo que se pueda: el nombre, el número, en qué se mide y la fecha límite. Lo que no se dijo queda
// vacío y se pregunta en el formulario: aquí nunca se inventa una fecha ni un número. Nada de esto guarda: solo propone.
import { ocurrenciaMensual } from "../dominio/fechas.ts";
import { planoAlineado } from "./entender.ts";
import { fechasDe } from "./extraer.ts";

export interface MetaDicha {
  tipo: "meta_nueva";
  nombre: string;
  /** En qué se mide («páginas»). Null si no se dijo un número con su unidad. */
  unidad: string | null;
  fin: number | null;
  /** Fecha límite, AAAA-MM-DD. Null si no se dijo o no quedó clara. */
  corte: string | null;
  /** Qué faltó, para decirlo en el formulario. */
  falta: ("cantidad" | "fecha")[];
  /** El año no se dijo y se tomó la próxima vez que cae ese día. */
  anioSupuesto: boolean;
}

export const NOMBRE_DE_META_MAXIMO = 64;
export const UNIDAD_DE_META_MAXIMA = 24;

// Tiene que decirse «meta»: sin esa palabra, la frase sigue su camino de siempre (un pendiente, un hábito, una nota).
const INICIO =
  /^(?:(?:por favor\s+)?(?:crea|crear|creame|agrega|agregar|agregame|pon|ponme|anota|anotame|guarda|quiero|quiero crear|quiero poner|quiero ponerme)\s+(?:una\s+|la\s+|otra\s+)?(?:nueva\s+)?meta(?:\s+nueva)?(?:\s+de)?|(?:una\s+)?nueva\s+meta|meta\s+nueva|mi\s+(?:nueva\s+)?meta\s+es|tengo\s+(?:la|una)\s+meta\s+de|meta)\b[\s:,.\-]*(?:(?:que\s+(?:es|sea)|de|para)\s+)?/;

const ANTES_DE_FECHA = /(?:^|\s)(?:para|antes|a mas tardar|hasta|con fecha limite|con limite|fecha limite)\s*(?:de\s+|del\s+|el\s+|al\s+)?(?:dia\s+)?$/;
const FIN_DE = /(?:^|\s)(?:para|antes de|antes del|a|al|hasta)\s+(?:el\s+)?(?:fin|final|finales|fines)\s+(?:de|del)\s+(ano|mes)\b/;
// «5 mil pesos», «1,200 páginas», «240 páginas», «20 km».
const CANTIDAD = /(?:^|\s)(\d{1,3}(?:[.,]\d{3})+|\d+)(\s+mil)?\s+(?:de\s+)?([a-zñ]{1,24})\b/;
const NO_ES_UNIDAD = new Set(["de", "del", "para", "antes", "en", "a", "al", "el", "la", "los", "las", "y", "o", "por", "con", "am", "pm"]);

const mayuscula = (t: string): string => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

export function leerMetaNueva(frase: string, hoy: string): MetaDicha | null {
  const original = frase.normalize("NFC").replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
  const plano = planoAlineado(original).toLowerCase();
  const inicio = INICIO.exec(plano);
  if (!inicio) return null;
  let cuerpo = original.slice(inicio[0].length);
  let cuerpoPlano = plano.slice(inicio[0].length);
  if (cuerpoPlano.trim().length < 3) return null;
  // «meta» a secas al principio solo vale si sigue algo que se puede medir o fechar; si no, es un pendiente cualquiera.
  const soloMeta = /^meta\b/.test(inicio[0].trim()) && inicio[0].trim().split(/\s+/).length === 1;

  const quitar = (desde: number, hasta: number): void => {
    cuerpo = `${cuerpo.slice(0, desde)} ${cuerpo.slice(hasta)}`;
    cuerpoPlano = `${cuerpoPlano.slice(0, desde)} ${cuerpoPlano.slice(hasta)}`;
  };

  let corte: string | null = null;
  let anioSupuesto = false;
  const fin = FIN_DE.exec(cuerpoPlano);
  if (fin) {
    const anio = Number(hoy.slice(0, 4));
    corte = fin[1] === "ano" ? `${anio}-12-31` : ocurrenciaMensual(anio, Number(hoy.slice(5, 7)), 31);
    quitar(fin.index, fin.index + fin[0].length);
  } else {
    const fechas = fechasDe(cuerpo, hoy);
    // Con dos fechas no se elige ninguna: se pregunta en el formulario.
    if (fechas.length === 1) {
      const f = fechas[0]!;
      const antes = ANTES_DE_FECHA.exec(cuerpoPlano.slice(0, f.inicio));
      corte = f.valor;
      anioSupuesto = !!f.anioSupuesto;
      quitar(antes ? antes.index : f.inicio, f.inicio + f.texto.length);
    }
  }
  // Una fecha que ya pasó no sirve de límite: se pregunta.
  if (corte && corte < hoy) corte = null;

  let unidad: string | null = null;
  let cuanto: number | null = null;
  const c = CANTIDAD.exec(cuerpoPlano);
  if (c && !NO_ES_UNIDAD.has(c[3]!)) {
    const numero = Number(c[1]!.replace(/[.,]/g, "")) * (c[2] ? 1000 : 1);
    if (Number.isSafeInteger(numero) && numero >= 1 && numero <= 1_000_000_000) {
      cuanto = numero;
      const desde = c.index + c[0].length - c[3]!.length;
      unidad = cuerpo.slice(desde, desde + c[3]!.length).toLowerCase();
    }
  }
  if (soloMeta && cuanto === null && corte === null) return null;

  const nombre = mayuscula(cuerpo.replace(/\s+/g, " ").replace(/^[\s,:;.\-]+|[\s,:;.\-]+$/g, "")).slice(0, NOMBRE_DE_META_MAXIMO).trim();
  if (nombre.length < 3) return null;
  const falta: MetaDicha["falta"] = [...(cuanto === null ? (["cantidad"] as const) : []), ...(corte === null ? (["fecha"] as const) : [])];
  return { tipo: "meta_nueva", nombre, unidad, fin: cuanto, corte, falta, anioSupuesto };
}
