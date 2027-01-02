// El lugar donde vive el compañero (0.16.0): su cuarto y el patio de juego. El dueño pidió «diséñales su habitación,
// diséñales un patio de juego… casi como una mascota virtual dinámica». Regla pura: qué hora pinta el cielo, dónde se
// para, a dónde camina, qué se tocó y qué dice. No guarda nada y no conoce React ni el reloj: la hora le llega.
//
// Todo se mide en cuadritos finos: la escena tiene 160 × 104 y el compañero 64 × 64. Los muebles del cuarto siguen
// ganándose con lo logrado (nucleo/atuendo.ts); aquí solo se dibujan al doble de definición.
// Lo que NO hay, a propósito: hambre, castigos, monedas ni nada que se pierda por no entrar. Acariciarlo o jugar no
// suma energía ni cambia sus barras: eso solo lo mueve lo que cumples de verdad.
import { mallaDe, tramosDeMalla } from "./afinar.ts";
import { dibujoFino, type ObjetoDelCuarto } from "./atuendo.ts";
import { LADO, type Dibujo } from "./criaturas.ts";
import { FONDOS, UTILERIA } from "./escenas.ts";
import { tramosDe, type Tramo } from "./pixeles.ts";

export type Lugar = "cuarto" | "patio";
export type Momento = "manana" | "tarde" | "atardecer" | "noche";

export const LUGARES: readonly { clave: Lugar; nombre: string }[] = [
  { clave: "cuarto", nombre: "Su cuarto" },
  { clave: "patio", nombre: "Patio de juego" },
];

export const leerLugar = (texto: string | null | undefined): Lugar => (texto === "patio" ? "patio" : "cuarto");

/** La escena en cuadritos finos. `piso` es el renglón donde empieza el suelo y `companeroY` donde va la orilla de arriba del compañero. */
export const ESCENA = { ancho: 160, alto: 104, piso: 74, companeroY: 32 } as const;

const MOMENTOS: readonly Momento[] = ["manana", "tarde", "atardecer", "noche"];

/** La luz según la hora del teléfono («HH:MM»): mañana de 6 a 12, tarde hasta las 6, atardecer hasta las 8 y luego noche. */
export function momentoDe(hora: string): Momento {
  const h = Number(hora.slice(0, 2));
  if (!Number.isFinite(h)) return "tarde";
  return h >= 6 && h < 12 ? "manana" : h >= 12 && h < 18 ? "tarde" : h >= 18 && h < 20 ? "atardecer" : "noche";
}

export const NOMBRE_DE_MOMENTO: Readonly<Record<Momento, string>> = { manana: "de mañana", tarde: "de tarde", atardecer: "al atardecer", noche: "de noche" };

/** Cuánto queda de rojo, verde y azul en cada momento. De tarde, los colores tal cual. */
const TINTE: Readonly<Record<Momento, readonly [number, number, number]>> = {
  manana: [1, 0.98, 0.93],
  tarde: [1, 1, 1],
  atardecer: [1, 0.88, 0.78],
  noche: [0.46, 0.52, 0.78],
};

const aDos = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0").toUpperCase();

/** Un color visto a esa hora. */
export function tenir(color: string, momento: Momento): string {
  const f = TINTE[momento];
  if (momento === "tarde" || !/^#[0-9a-fA-F]{6}$/.test(color)) return color;
  return "#" + [0, 1, 2].map((i) => aDos(parseInt(color.slice(1 + 2 * i, 3 + 2 * i), 16) * f[i]!)).join("");
}

const tenidos = (colores: Readonly<Record<string, string>>, momento: Momento): Record<string, string> => Object.fromEntries(Object.entries(colores).map(([k, v]) => [k, tenir(v, momento)]));

/** Los cuadritos del fondo (pared y piso, o cielo, cerca y pasto) a esa hora. El cielo y la luz traen su propio color por momento. */
export function tramosDelFondo(lugar: Lugar, momento: Momento): Tramo[] {
  const f = FONDOS[lugar];
  const n = MOMENTOS.indexOf(momento);
  const colores = tenidos(f.colores, momento);
  for (const [letra, cuatro] of Object.entries(f.propios)) colores[letra] = cuatro[n]!;
  return tramosDe(f.filas, colores);
}

/**
 * El fondo en dos capas: atrás el cielo, y al frente todo lo demás (lomas, cerca, árbol, pasto). Entre las dos pasan
 * el sol, la luna y las nubes. El cuarto no tiene cielo: todo va al frente.
 */
export function capasDelFondo(lugar: Lugar, momento: Momento): { atras: Tramo[]; frente: Tramo[] } {
  const f = FONDOS[lugar];
  const n = MOMENTOS.indexOf(momento);
  const colores = tenidos(f.colores, momento);
  for (const [letra, cuatro] of Object.entries(f.propios)) colores[letra] = cuatro[n]!;
  const solo = (deCielo: boolean): Tramo[] => tramosDe(f.filas.map((fila) => [...fila].map((l) => (f.cielo.includes(l) === deCielo ? l : ".")).join("")), colores);
  return { atras: solo(true), frente: solo(false) };
}

/** La pelota del cuarto se dibuja aparte, porque se mueve. */
const SE_MUEVE: readonly string[] = ["pelota"];

/** Los muebles ya ganados, al doble de definición y en su lugar. */
export function tramosDeMuebles(objetos: readonly ObjetoDelCuarto[], momento: Momento): Tramo[] {
  const salida: Tramo[] = [];
  for (const o of objetos) {
    if (!o.ganado || SE_MUEVE.includes(o.clave)) continue;
    for (const t of dibujoFino(o.dibujo).tramos) salida.push({ x: t.x + 2 * o.x, y: t.y + 2 * o.y, ancho: t.ancho, color: tenir(t.color, momento) });
  }
  // Se aplanan en una sola malla: donde dos muebles se enciman gana el de después, se pinte en el orden que se pinte
  // (al pintar por color, el orden de los tramos ya no decide quién tapa a quién).
  return salida.length ? tramosDeMalla(mallaDe(salida, ESCENA.ancho, ESCENA.alto)) : salida;
}

export interface Cosa {
  ancho: number;
  alto: number;
  tramos: Tramo[];
}

/** Lo que brilla con luz propia no se tiñe. */
const BRILLA: readonly string[] = ["sol", "luna", "zeta"];

/** Una cosa de utilería (nube, sol, luna, mariposa, balón, columpio, zeta), lista para pintarse. */
export function cosa(clave: string, momento: Momento): Cosa {
  const d: Dibujo | undefined = UTILERIA[clave];
  if (!d) return { ancho: 0, alto: 0, tramos: [] };
  return { ancho: d.filas[0]?.length ?? 0, alto: d.filas.length, tramos: tramosDe(d.filas, BRILLA.includes(clave) ? d.colores : tenidos(d.colores, momento)) };
}

/** La pelota: en el patio siempre hay balón; en el cuarto, la pelota que se gana a los tres días contigo. */
export function pelotaDe(lugar: Lugar, objetos: readonly ObjetoDelCuarto[], momento: Momento): (Cosa & { x: number; y: number }) | null {
  if (lugar === "patio") {
    const c = cosa("balon", momento);
    return { ...c, x: 104, y: ESCENA.alto - c.alto - 6 };
  }
  const o = objetos.find((x) => x.clave === "pelota");
  if (!o?.ganado) return null;
  const fino = dibujoFino(o.dibujo);
  return { ancho: fino.ancho, alto: fino.alto, tramos: fino.tramos.map((t) => ({ ...t, color: tenir(t.color, momento) })), x: 2 * o.x, y: ESCENA.alto - fino.alto - 2 };
}

/** El columpio del patio: dónde cuelga su asiento. */
export const COLUMPIO = { x: 125, y: 27, ancho: 16, alto: 40 } as const;

/** El sol o la luna: cuál se ve y dónde, según la hora. Solo en el patio. */
export function astroDe(momento: Momento): { cual: "sol" | "luna"; x: number; y: number } {
  return momento === "manana" ? { cual: "sol", x: 60, y: 18 } : momento === "tarde" ? { cual: "sol", x: 82, y: 0 } : momento === "atardecer" ? { cual: "sol", x: 68, y: 26 } : { cual: "luna", x: 80, y: 2 };
}

export const hayMariposa = (momento: Momento): boolean => momento !== "noche";

// ───────────────────────── Dónde se para y a dónde camina ─────────────────────────

/** Lo más a la derecha que puede ir la orilla izquierda del compañero. */
export const TOPE = ESCENA.ancho - LADO;

export const limitar = (x: number): number => Math.max(0, Math.min(TOPE, Math.round(x)));

/** Los lugares donde se detiene cuando pasea solo (la orilla izquierda del compañero). */
export const PARADAS: Readonly<Record<Lugar, readonly number[]>> = { cuarto: [8, 28, 48, 68, 88], patio: [14, 38, 62, 90] };

/** Donde empieza: al centro de su cuarto (sobre el tapete) o a media cancha en el patio. */
export const inicioDe = (lugar: Lugar): number => (lugar === "cuarto" ? 48 : 38);

/**
 * A dónde pasea después. No usa el azar: sale de dónde está y de cuántos paseos lleva (`n`), así una prueba lo puede
 * repetir. Nunca se queda en la parada donde ya está.
 */
export function siguienteParada(lugar: Lugar, x: number, n: number): number {
  const paradas = PARADAS[lugar];
  const aqui = paradas.reduce((mejor, p, i) => (Math.abs(p - x) < Math.abs(paradas[mejor]! - x) ? i : mejor), 0);
  const otras = paradas.filter((_, i) => i !== aqui);
  return otras[Math.abs(Math.trunc(n) * 7 + aqui * 3) % otras.length]!;
}

/** Para pararse con el centro en el punto tocado. */
export const irHacia = (xTocado: number): number => limitar(xTocado - LADO / 2);

/** Para pararse junto a la pelota, del lado desde donde llega. */
export function juntoA(xDeLaPelota: number, anchoDeLaPelota: number, desde: number): number {
  const centro = xDeLaPelota + anchoDeLaPelota / 2;
  return limitar(desde + LADO / 2 <= centro ? centro - LADO + 14 : centro - 14);
}

/** A dónde sale la pelota cuando la patea: al otro lado de la escena, cada vez a un lugar distinto. */
export function destinoDeLaPelota(x: number, ancho: number, n: number): number {
  const salto = (Math.abs(Math.trunc(n)) * 11) % 35;
  return x + ancho / 2 < ESCENA.ancho / 2 ? ESCENA.ancho - ancho - 8 - salto : 8 + salto;
}

/** Cuánto tarda en caminar de un punto a otro, en milisegundos: despacio si está triste. */
export const tiempoDeCaminar = (de: number, a: number, triste = false): number => Math.max(180, Math.round(Math.abs(a - de) * (triste ? 30 : 18)));

// ───────────────────────── Qué se tocó y qué pasa ─────────────────────────

export type Tocado = "companero" | "pelota" | "columpio" | "piso" | "nada";

/** Qué se tocó en el punto (x, y) de la escena. Primero la pelota (es chica), luego él, el columpio y el piso. */
export function queToco(p: { x: number; y: number }, e: { lugar: Lugar; companero: number; pelota: { x: number; y: number; ancho: number; alto: number } | null }): Tocado {
  const dentro = (x: number, y: number, ancho: number, alto: number, margen: number): boolean => p.x >= x - margen && p.x < x + ancho + margen && p.y >= y - margen && p.y < y + alto + margen;
  if (e.pelota && dentro(e.pelota.x, e.pelota.y, e.pelota.ancho, e.pelota.alto, 6)) return "pelota";
  if (dentro(e.companero + 8, ESCENA.companeroY + 6, LADO - 16, LADO - 8, 0)) return "companero";
  if (e.lugar === "patio" && dentro(COLUMPIO.x, COLUMPIO.y, COLUMPIO.ancho, COLUMPIO.alto, 4)) return "columpio";
  return p.y >= ESCENA.piso - 6 ? "piso" : "nada";
}

export type Suceso = "caricia" | "pelota" | "columpio" | "camina" | "duerme" | "sin_pelota";

/** Lo que pasa al tocar algo. Dormido no se levanta: se le deja descansar. */
export function sucesoDe(tocado: Tocado, dormido: boolean): Suceso | null {
  if (tocado === "nada") return null;
  if (dormido) return "duerme";
  return tocado === "companero" ? "caricia" : tocado === "piso" ? "camina" : tocado;
}

/** Lo que se dice debajo de la escena (y lo que oye el lector de pantalla). Corto y sin culpas. */
export function fraseDeSuceso(suceso: Suceso, nombre: string, veces = 1): string {
  switch (suceso) {
    case "caricia":
      return veces >= 3 ? `${nombre} está feliz de que estés aquí.` : `A ${nombre} le gustó el cariño.`;
    case "pelota":
      return veces >= 3 ? `${nombre} no se cansa de la pelota.` : `${nombre} fue por la pelota.`;
    case "columpio":
      return `${nombre} mira cómo vuela el columpio.`;
    case "camina":
      return `${nombre} caminó hasta ahí.`;
    case "duerme":
      return `${nombre} duerme. Mañana juegan.`;
    case "sin_pelota":
      return `${nombre} todavía no tiene pelota en su cuarto: llega a los 3 días contigo. En el patio hay un balón.`;
  }
}

/** Lo que oye el lector de pantalla al llegar a la escena. */
export function descripcionDe(lugar: Lugar, momento: Momento, nombre: string, ganados: readonly string[], total: number): string {
  if (lugar === "patio") return `El patio de juego de ${nombre}, ${NOMBRE_DE_MOMENTO[momento]}: un árbol, un columpio, un arenero y un balón.`;
  const lista = ganados.length < 2 ? ganados.join("") : `${ganados.slice(0, -1).join(", ")} y ${ganados[ganados.length - 1]}`;
  return `El cuarto de ${nombre}, ${NOMBRE_DE_MOMENTO[momento]}. Tiene ${ganados.length} de ${total} cosas${ganados.length ? `: ${lista}` : ""}.`;
}
