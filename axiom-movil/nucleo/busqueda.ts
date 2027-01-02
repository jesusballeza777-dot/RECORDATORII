// Buscar en lo guardado por palabras, como lo haría una persona con prisa: sin acentos, sin importar plurales ni
// conjugaciones, y dando más peso a las palabras raras que a las comunes. No hay nube ni «inteligencia»: son cuentas
// (la fórmula BM25 de los buscadores) que dan siempre el mismo resultado. Sin React, sin reloj y sin base.
import { textoPlano } from "../dominio/texto.ts";
import { frasesDe } from "./trozos.ts";
import { contactosDe, fechasDe, montosDe } from "./extraer.ts";

/** Palabras que no dicen de qué trata una frase. */
const VACIAS = new Set(
  "a al algo ante asi aun aunque cada como con contra cual cuales cuando cuanto cuanta cuantos cuantas de del desde donde el ella ellas ello ellos en entre era es esa esas ese eso esos esta estaba estan estar este esto estos fue ha han hasta hay la las le les lo los mas me mi mis mucho muy nada ni no nos o os otra otro para pero poco por porque que quien quienes se sea ser si sin sobre son su sus tambien te tiene tienen tengo todo todos tu tus un una uno unos unas y ya yo dime dame busca buscar encuentra muestra ver quiero saber necesito favor porfa nemi oye".split(
    " ",
  ),
);

/** Palabras que en la práctica preguntan por lo mismo. Cada renglón es un grupo. */
export const GRUPOS: readonly (readonly string[])[] = [
  ["vence", "vencimiento", "vigencia", "caduca", "caducidad", "expira", "expiracion", "termina", "limite"],
  ["pago", "pagar", "cobro", "cobrar", "cuota", "mensualidad", "abono"],
  ["costo", "cuesta", "precio", "vale", "cobra", "importe", "monto", "total"],
  ["telefono", "tel", "celular", "cel", "numero", "whatsapp"],
  ["correo", "email", "mail"],
  ["direccion", "domicilio", "calle", "ubicacion"],
  ["doctor", "doctora", "medico", "dr", "dra"],
  ["seguro", "poliza", "aseguradora"],
  ["auto", "carro", "coche", "vehiculo", "camioneta"],
  ["contrato", "acuerdo", "convenio"],
  ["recibo", "factura", "comprobante", "ticket", "nota"],
  ["cita", "consulta", "reunion", "junta"],
  ["cumpleanos", "cumple", "nacimiento", "nacio"],
  ["clave", "codigo", "folio"],
  ["renta", "alquiler", "arrendamiento"],
  ["luz", "cfe", "electricidad"],
  ["trabajo", "empleo", "oficina", "chamba"],
  ["talla", "medida"],
  // 0.15.0: más vida diaria, para encontrar aunque no se use la palabra exacta.
  ["internet", "wifi", "modem", "telmex", "izzi", "totalplay"],
  ["tarjeta", "plastico", "debito", "credito"],
  ["banco", "bancario", "sucursal"],
  ["deuda", "prestamo", "adeudo", "debo"],
  ["medicina", "medicamento", "receta", "pastilla", "tratamiento", "dosis"],
  ["dentista", "odontologo", "dental", "muela", "diente"],
  ["escuela", "colegio", "colegiatura", "inscripcion", "universidad"],
  ["gimnasio", "gym", "ejercicio", "rutina", "entrenamiento", "entrenar"],
  ["casa", "hogar", "departamento", "depa", "vivienda"],
  ["garantia", "devolucion", "reembolso"],
  ["impuesto", "sat", "predial", "tenencia", "declaracion"],
  ["viaje", "vuelo", "avion", "boleto", "hotel", "reservacion", "reserva"],
  ["mascota", "perro", "gato", "veterinario", "vacuna"],
  ["super", "supermercado", "despensa", "mandado"],
  ["licencia", "placa", "verificacion", "circulacion"],
  ["identificacion", "ine", "credencial", "pasaporte"],
  ["sueldo", "nomina", "salario", "quincena"],
  ["regalo", "obsequio", "detalle"],
];

const SUFIJOS = ["imientos", "imiento", "amientos", "amiento", "aciones", "acion", "iciones", "icion", "idades", "idad", "mente", "ando", "iendo", "aron", "ieron", "aban", "aba", "ados", "adas", "idos", "idas", "ado", "ada", "ido", "ida", "ues", "ue", "es", "an", "en", "ar", "er", "ir", "as", "os", "s", "a", "o", "e"];

/** La raíz de una palabra: «vencimiento», «vence» y «vencen» dan «venc». Los números se quedan como están. */
export function raizDe(palabra: string): string {
  if (/\d/.test(palabra) || palabra.length <= 3) return palabra;
  for (const s of SUFIJOS) if (palabra.endsWith(s) && palabra.length - s.length >= 3) return palabra.slice(0, -s.length);
  return palabra;
}

const GRUPO_DE = new Map<string, number>();
GRUPOS.forEach((g, i) => g.forEach((p) => GRUPO_DE.set(raizDe(p), i)));
const RAICES_DEL_GRUPO: string[][] = GRUPOS.map((g) => [...new Set(g.map(raizDe))]);

/** Las palabras de un texto, en orden, ya sin acentos ni mayúsculas. Los números con separador se juntan: «1,250» → «1250». */
export const palabrasCrudas = (texto: string): string[] =>
  textoPlano(texto)
    .replace(/(\d)[,.](?=\d{3}\b)/g, "$1")
    .split(/[^a-z0-9ñ]+/)
    .filter(Boolean);

/** Las raíces que cuentan de un texto (sin las palabras vacías). */
export const raicesDe = (texto: string): string[] =>
  palabrasCrudas(texto)
    .filter((p) => !VACIAS.has(p) && (p.length > 1 || /\d/.test(p)))
    .map(raizDe);

export interface Documento {
  /** Clave de lo guardado, con su clase delante: «trozo:12», «recuerdo:abc», «nota:xyz», «pendiente:…». */
  id: string;
  texto: string;
  /** El título de donde viene (el nombre del papel): encontrar la palabra ahí también cuenta. */
  titulo?: string;
}

export interface Hallazgo {
  id: string;
  puntos: number;
  /** La frase del texto que mejor contesta: lo que se cita. */
  frase: string;
  /** Qué parte de lo preguntado aparece en este texto, de 0 a 1. */
  cobertura: number;
}

const K1 = 1.4;
const B = 0.75;
const PESO_DE_SINONIMO = 0.6;
const PESO_DE_TITULO = 0.5;
/** Una palabra que solo se parece (un dedazo) vale menos que la palabra exacta y un poco más que un sinónimo. */
const PESO_DE_PARECIDA = 0.7;

/**
 * ¿Cuántas letras hay que cambiar para pasar de una palabra a otra? (agregar, quitar, cambiar una, o voltear dos
 * vecinas). Se detiene en cuanto pasa del tope: devuelve `tope + 1`.
 */
export function distancia(a: string, b: string, tope = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let antes: number[] = [];
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(fila[j]! + 1, nueva[j - 1]! + 1, fila[j - 1]! + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes[j - 2]! + 1);
      nueva.push(v);
      if (v < menor) menor = v;
    }
    if (menor > tope) return tope + 1;
    antes = fila;
    fila = nueva;
  }
  return fila[b.length]!;
}

/**
 * La palabra guardada que más se parece a una que no aparece en ningún lado («polisa» → «poliza»). Solo palabras de 5
 * letras o más, sin números: con una letra de diferencia, o dos si la palabra es larga. null si nada se parece, o si
 * dos palabras distintas se parecen igual (más vale no adivinar).
 */
export function palabraParecida(raiz: string, conocidas: Iterable<string>): string | null {
  if (raiz.length < 5 || /\d/.test(raiz)) return null;
  const tope = raiz.length >= 8 ? 2 : 1;
  let mejor: string | null = null;
  let menor = tope + 1;
  let empate = false;
  for (const c of conocidas) {
    if (c.length < 4 || /\d/.test(c) || c[0] !== raiz[0]) continue;
    const d = distancia(raiz, c, tope);
    if (d < menor) {
      menor = d;
      mejor = c;
      empate = false;
    } else if (d === menor && d <= tope && c !== mejor) empate = true;
  }
  return mejor && menor <= tope && !empate ? mejor : null;
}

/**
 * Lo guardado que mejor contesta una pregunta, de mayor a menor. Devuelve vacío si nada se parece lo suficiente:
 * más vale decir «no lo encontré» que enseñar algo que no tiene que ver.
 */
export function buscarEn(documentos: readonly Documento[], consulta: string, maximo = 6): Hallazgo[] {
  const pedidas = [...new Set(raicesDe(consulta))];
  if (!pedidas.length || !documentos.length) return [];
  const pista = pistaDe(consulta);
  const listos = documentos.map((d) => {
    const cuerpo = raicesDe(d.texto);
    const cuenta = new Map<string, number>();
    for (const r of cuerpo) cuenta.set(r, (cuenta.get(r) ?? 0) + 1);
    return { d, cuenta, largo: cuerpo.length, titulo: new Set(d.titulo ? raicesDe(d.titulo) : []) };
  });
  const largoMedio = listos.reduce((s, x) => s + x.largo, 0) / listos.length || 1;
  const enCuantos = (r: string): number => listos.reduce((n, x) => n + (x.cuenta.has(r) || x.titulo.has(r) ? 1 : 0), 0);
  const idf = new Map<string, number>();
  const pesoDe = (r: string): number => {
    let v = idf.get(r);
    if (v === undefined) {
      const n = enCuantos(r);
      idf.set(r, (v = Math.log(1 + (listos.length - n + 0.5) / (n + 0.5))));
    }
    return v;
  };
  // Dedazos (0.15.0): una palabra pedida que no está en ningún texto, ni ella ni sus sinónimos, se cambia por la
  // guardada que más se le parece. Así «polisa del carro» encuentra la póliza.
  const parecida = new Map<string, string>();
  const esta = (r: string): boolean => enCuantos(r) > 0;
  const faltantes = pedidas.filter((r) => !esta(r) && !(GRUPO_DE.get(r) !== undefined && RAICES_DEL_GRUPO[GRUPO_DE.get(r)!]!.some(esta)));
  if (faltantes.length) {
    const conocidas = new Set<string>();
    for (const x of listos) {
      for (const r of x.cuenta.keys()) conocidas.add(r);
      for (const r of x.titulo) conocidas.add(r);
    }
    for (const r of faltantes) {
      const p = palabraParecida(r, conocidas);
      if (p) parecida.set(r, p);
    }
  }
  const paraCitar = pedidas.map((r) => parecida.get(r) ?? r);
  const salida: Hallazgo[] = [];
  for (const x of listos) {
    let puntos = 0;
    let halladas = 0;
    for (const r of pedidas) {
      const bm = (t: string): number => {
        const f = x.cuenta.get(t) ?? 0;
        return f ? (pesoDe(t) * (f * (K1 + 1))) / (f + K1 * (1 - B + (B * x.largo) / largoMedio)) : 0;
      };
      let propio = bm(r) + (x.titulo.has(r) ? pesoDe(r) * PESO_DE_TITULO : 0);
      if (!propio) {
        const g = GRUPO_DE.get(r);
        if (g !== undefined) for (const otra of RAICES_DEL_GRUPO[g]!) if (otra !== r) propio = Math.max(propio, (bm(otra) + (x.titulo.has(otra) ? pesoDe(otra) * PESO_DE_TITULO : 0)) * PESO_DE_SINONIMO);
      }
      if (!propio) {
        const p = parecida.get(r);
        if (p) propio = (bm(p) + (x.titulo.has(p) ? pesoDe(p) * PESO_DE_TITULO : 0)) * PESO_DE_PARECIDA;
      }
      if (propio > 0) halladas++;
      puntos += propio;
    }
    if (!halladas) continue;
    const cobertura = halladas / pedidas.length;
    // Con una o dos palabras basta una; con más, al menos la mitad: así una sola palabra común no cuela un texto ajeno.
    if (pedidas.length > 2 && cobertura < 0.5) continue;
    // Si la pregunta espera una fecha (o un teléfono, o una cantidad), vale más el texto que sí trae una.
    const conDato = pista ? frasesDe(x.d.texto).some(pista) : null;
    salida.push({ id: x.d.id, puntos: puntos * (0.5 + cobertura / 2) * (conDato === null ? 1 : conDato ? 2 : 0.4), frase: mejorFrase(x.d.texto, paraCitar, pista), cobertura });
  }
  salida.sort((a, b) => b.puntos - a.puntos || (a.id < b.id ? -1 : 1));
  // Lo que queda muy por debajo del mejor es ruido.
  const mejor = salida[0]?.puntos ?? 0;
  return salida.filter((h) => h.puntos >= mejor * 0.35).slice(0, Math.max(1, maximo));
}

/**
 * Lo que la pregunta espera encontrar: «¿cuándo…?» espera una fecha; «¿cuánto…?», una cantidad; «teléfono», un teléfono.
 * Devuelve una prueba para las frases, o null si la pregunta no da pista.
 */
export function pistaDe(consulta: string): ((frase: string) => boolean) | null {
  const q = textoPlano(consulta);
  if (/\b(telefono|celular|cel|whatsapp|numero de tel)\b/.test(q)) return (f) => contactosDe(f).some((d) => d.clase === "telefono");
  if (/\b(correo|email|mail)\b/.test(q)) return (f) => contactosDe(f).some((d) => d.clase === "correo");
  if (/\b(cuando|que dia|que fecha|fecha|venc\w*|caduc\w*|vigencia|hasta cuando)\b/.test(q)) return (f) => fechasDe(f, "2000-01-01").length > 0;
  if (/\b(precio|cuesta|cuestan|costo|costos|cobra|cobran|importe|monto|total|pago|pague|pagar|debo|vale|prima|renta|mensualidad)\b/.test(q)) return (f) => montosDe(f).length > 0;
  if (/\b(cuanto|cuanta|cuantos|cuantas)\b/.test(q)) return (f) => montosDe(f).length > 0 || /\d/.test(f);
  if (/\b(clave|codigo|folio|talla|numero|placas?)\b/.test(q)) return (f) => /\d/.test(f);
  return null;
}

/** Cuánto suma a una frase traer la clase de dato que la pregunta espera. */
const PESO_DE_PISTA = 1.5;

/** La frase de un texto que trae más de las palabras pedidas (contando sinónimos) y el dato que se espera. Si empatan, la primera. */
export function mejorFrase(texto: string, pedidas: readonly string[], pista: ((frase: string) => boolean) | null = null): string {
  const frases = frasesDe(texto);
  if (frases.length <= 1) return recortar(texto.trim());
  const equivalentes = new Set(pedidas);
  for (const r of pedidas) {
    const g = GRUPO_DE.get(r);
    if (g !== undefined) for (const otra of RAICES_DEL_GRUPO[g]!) equivalentes.add(otra);
  }
  let mejor = 0;
  let cual = 0;
  frases.forEach((f, i) => {
    const suyas = new Set(raicesDe(f));
    let n = 0;
    for (const r of equivalentes) if (suyas.has(r)) n += pedidas.includes(r) ? 1 : PESO_DE_SINONIMO;
    if (pista?.(f)) n += PESO_DE_PISTA;
    if (n > mejor) {
      mejor = n;
      cual = i;
    }
  });
  // Una frase muy corta («Vence:») se acompaña de la que sigue, que suele traer el dato.
  const frase = frases[cual]!;
  return recortar(frase.length < 40 && frases[cual + 1] ? `${frase} ${frases[cual + 1]}` : frase);
}

const recortar = (t: string, largo = 280): string => {
  const una = t.replace(/\s+/g, " ").trim();
  return una.length > largo ? `${una.slice(0, largo - 1).trimEnd()}…` : una;
};

/** Qué tanto se parecen dos textos, de 0 a 1 (raíces en común entre raíces en total). Sirve para no guardar dos veces lo mismo. */
export function parecido(a: string, b: string): number {
  const x = new Set(raicesDe(a));
  const y = new Set(raicesDe(b));
  if (!x.size || !y.size) return 0;
  let comunes = 0;
  for (const r of x) if (y.has(r)) comunes++;
  return comunes / (x.size + y.size - comunes);
}
