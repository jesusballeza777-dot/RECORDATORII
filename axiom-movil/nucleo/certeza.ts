// Qué tan seguro es lo que contesta el asistente. No lo decide el modelo: lo calculan estas reglas, mirando si cada
// dato de la respuesta está, de verdad, en la fuente que se cita. Salen del documento de Kora:
//   Verificado    = todo lo dicho lleva fuente, la fuente es confiable y cada número o fecha aparece en ella.
//   Probable      = lleva fuente, pero la fuente es dudosa (una foto borrosa, algo deducido) o algún dato no se pudo comprobar.
//   No verificado = no lleva ninguna fuente guardada: es conocimiento general o una suposición.
// Sin React, sin reloj y sin base.
import { fechasDe, montosDe } from "./extraer.ts";
import type { NivelDeCerteza } from "./memoria.ts";
import type { Cita } from "./saber.ts";

const MARCA = /\[c(\d{1,2})\]/g;

/** Los números de las fuentes que el texto cita, sin repetir y en orden de aparición. */
export function marcasDe(texto: string): number[] {
  const salida: number[] = [];
  for (const m of texto.matchAll(MARCA)) {
    const n = Number(m[1]);
    if (!salida.includes(n)) salida.push(n);
  }
  return salida;
}

/** El texto sin sus marcas, para leerlo en voz alta o medirlo. */
export const sinMarcas = (texto: string): string => texto.replace(/\s*\[c\d{1,2}\]/g, "").replace(/\s+([.,;:])/g, "$1").trim();

/**
 * Deja solo las marcas que señalan una fuente que existe y las numera de corrido desde 1, en el orden en que aparecen.
 * Devuelve el texto ya arreglado y las fuentes que de verdad se usaron.
 */
export function ordenarCitas(texto: string, fuentes: readonly Cita[]): { texto: string; citas: Cita[] } {
  const porNumero = new Map(fuentes.map((c) => [c.n, c]));
  const nuevo = new Map<number, number>();
  const citas: Cita[] = [];
  const arreglado = texto.replace(MARCA, (_, crudo: string) => {
    const fuente = porNumero.get(Number(crudo));
    if (!fuente) return "";
    let n = nuevo.get(fuente.n);
    if (n === undefined) {
      // La misma fuente citada con dos números (el mismo papel y página) se junta en una sola.
      const igual = citas.find((c) => c.clase === fuente.clase && c.id === fuente.id && c.pagina === fuente.pagina && c.frase === fuente.frase);
      n = igual ? igual.n : citas.length + 1;
      nuevo.set(fuente.n, n);
      if (!igual) citas.push({ ...fuente, n });
    }
    return `[c${n}]`;
  });
  return { texto: arreglado.replace(/(\[c\d{1,2}\])(?:\s*\1)+/g, "$1").replace(/[ \t]{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").trim(), citas };
}

/** Los datos duros de un texto: días, cantidades de dinero (en centavos) y números de dos cifras o más. */
function datosDurosDe(texto: string): Set<string> {
  const salida = new Set<string>();
  let resto = texto.normalize("NFC");
  const tapar = (inicio: number, largo: number): void => {
    resto = resto.slice(0, inicio) + " ".repeat(largo) + resto.slice(inicio + largo);
  };
  for (const f of fechasDe(resto, "2000-01-01")) {
    // Sin año, lo que cuenta es el día y el mes.
    salida.add(f.anioSupuesto ? `dia:${f.valor.slice(5)}` : `dia:${f.valor}`);
    if (!f.anioSupuesto) salida.add(`dia:${f.valor.slice(5)}`);
    tapar(f.inicio, f.texto.length);
  }
  for (const m of montosDe(resto)) {
    salida.add(`num:${Math.round(Number(m.valor) / 100)}`);
    if (Number(m.valor) % 100) salida.add(`num:${m.valor}`);
    tapar(m.inicio, m.texto.length);
  }
  for (const m of resto.replace(/(\d)[,\s](?=\d{3}\b)/g, "$1").matchAll(/\d+(?:\.\d+)?/g)) {
    const entero = m[0].split(".")[0]!;
    if (entero.length >= 2 || m[0].includes(".")) salida.add(`num:${m[0].replace(/\.0+$/, "")}`);
    if (m[0].includes(".")) salida.add(`num:${entero}`);
  }
  return salida;
}

export interface Veredicto {
  nivel: NivelDeCerteza;
  /** Por qué, en una frase que se puede enseñar. */
  motivo: string;
}

/** Por debajo de esto una fuente ya no alcanza para «Verificado». */
export const FUENTE_CONFIABLE = 9_000;

/**
 * La certeza de una respuesta. `texto` lleva sus marcas [c1]; `citas` son las fuentes que esas marcas señalan.
 * Las marcas que no señalan nada no cuentan como fuente.
 */
export function certezaDe(texto: string, citas: readonly Cita[]): Veredicto {
  const usadas = marcasDe(texto)
    .map((n) => citas.find((c) => c.n === n))
    .filter((c): c is Cita => !!c);
  if (!usadas.length) return { nivel: "no_verificado", motivo: "No sale de nada que tengas guardado." };
  const enFuentes = new Set<string>();
  for (const c of usadas) for (const d of datosDurosDe(`${c.titulo}\n${c.texto}`)) enFuentes.add(d);
  const dichos = [...datosDurosDe(sinMarcas(texto))];
  const sinRespaldo = dichos.filter((d) => !enFuentes.has(d) && !(d.startsWith("dia:") && d.length > 9 && enFuentes.has(`dia:${d.slice(9)}`)));
  // Un día con año se da por bueno si la fuente trae ese mismo día y mes con el año escrito aparte.
  const deVerdadSin = sinRespaldo.filter((d) => !(d.startsWith("dia:") && d.length === 14 && enFuentes.has(`dia:${d.slice(9)}`) && enFuentes.has(`num:${d.slice(4, 8)}`)));
  if (deVerdadSin.length) return { nivel: "probable", motivo: "Hay un número o una fecha que no pude comprobar en la fuente." };
  const debil = usadas.find((c) => c.certeza < FUENTE_CONFIABLE);
  if (debil) return { nivel: "probable", motivo: debil.clase === "papel" ? "Sale de un papel que no se leyó con toda claridad." : "Sale de algo que se dedujo, no de algo escrito." };
  // Cada frase con un dato tiene que llevar su marca: una frase suelta sin fuente baja la certeza.
  const frases = texto.split(/(?<=[.!?…\]])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/).map((f) => f.trim()).filter(Boolean);
  let vistoMarca = false;
  for (let i = frases.length - 1; i >= 0; i--) {
    const f = frases[i]!;
    if (/\[c\d{1,2}\]/.test(f)) vistoMarca = true;
    else if (datosDurosDe(f).size && !vistoMarca) return { nivel: "probable", motivo: "Una parte de la respuesta no dice de dónde salió." };
  }
  return { nivel: "verificado", motivo: "Está en lo que guardaste; toca la fuente para verlo." };
}

export const NO_LO_ENCONTRE = "No lo encontré en lo que has guardado.";
