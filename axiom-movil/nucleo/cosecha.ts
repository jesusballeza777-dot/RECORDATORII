// «Lluvia de fruta» (0.17.0): cae fruta del árbol del patio y el compañero la atrapa en su canasta. Dura un minuto.
// Juego propio de Nemi. Regla pura: sin React, reloj ni base; pasos fijos y azar de semilla, para poder probarlo.
//
// Lo que lo hace justo (lo revisan las pruebas con un robot):
// - Cada fruta cae donde se alcanza a llegar desde la anterior.
// - El abejorro cae a un lado de TODA la fruta que viene (nunca en medio) y apartado: justo debajo de una fruta no
//   pica, y para ir de una fruta a la siguiente nunca hay que cruzarlo. Pica a quien se pasa de largo o se le arrima.
// - Fallar una fruta no quita nada: solo se corta la racha. El abejorro lo deja aturdido un momento y corta la racha.

export const HUERTO = { ancho: 160, alto: 104, piso: 100 } as const;
export const PASO_DE_COSECHA = 1 / 120;
/** El dibujo del compañero y la canasta que lleva sobre la cabeza. */
export const RECOLECTOR = { lado: 36, canasta: { ancho: 24, alto: 10 } } as const;
const VELOCIDAD = 165;
const ORILLA = 14;
const DURA = 60;
const POR_IMPULSO = 5;

export type TipoDeFruta = "manzana" | "naranja" | "pera" | "dorada" | "abejorro";
export const LADO_DE_FRUTA = 12;
const BUENAS: readonly TipoDeFruta[] = ["manzana", "naranja", "pera"];
/** El abejorro se mece esto a cada lado de donde salió. */
const MECE = 9;
/**
 * Lo más cerca que cae un abejorro de una fruta. Pica a menos de 11 de su centro y se mece 9: su franja llega a 20 de
 * donde salió. Con 28 de distancia, quien se para justo debajo de la fruta (o del lado contrario) no lo toca; quien la
 * atrapa de orilla, del lado del abejorro, sí se arriesga. Así el abejorro cuenta sin ser injusto.
 */
export const LEJOS_DEL_ABEJORRO = 28;

export interface Fruta {
  n: number;
  tipo: TipoDeFruta;
  /** Centro, en la pantalla. */
  x: number;
  /** Orilla de arriba del dibujo. */
  y: number;
  vy: number;
  /** De dónde salió (el abejorro se mece alrededor). */
  x0: number;
  viva: boolean;
}

export type SucesoDeCosecha = { tipo: "atrapa" | "dorada" | "cae" | "pica"; x: number; y: number; vale?: number } | { tipo: "fin" | "sube" };

export interface Cosecha {
  azar: number;
  t: number;
  dura: number;
  /** Dónde está (su centro) y a dónde va. */
  x: number;
  meta: number;
  aturdido: number;
  puntos: number;
  racha: number;
  mejorRacha: number;
  atrapadas: number;
  doradas: number;
  picadas: number;
  caidas: number;
  frutas: Fruta[];
  proximaFruta: number;
  proximoBicho: number;
  proximaDorada: number;
  /** Dónde y cuándo llega la última fruta buena que salió: la siguiente sale a su alcance. */
  /** Hasta dónde llega su cabeza, medida desde el piso: encima va la canasta (las crías son bajitas). */
  cabeza: number;
  ultimaX: number;
  ultimaLlegada: number;
  /** Dónde cayó la última fruta buena que ya no está (atrapada o no): por ahí anda quien juega bien. */
  ultimaIda: number;
  serie: number;
  fin: boolean;
  sucesos: SucesoDeCosecha[];
}

function azar(e: { azar: number }): number {
  e.azar = (e.azar + 0x6d2b79f5) | 0;
  let t = Math.imul(e.azar ^ (e.azar >>> 15), 1 | e.azar);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * `impulsos`: lo cumplido hoy (0, 1 o 2) regala cinco segundos cada uno. `cabeza`: la estatura de quien juega; con
 * una canasta más baja la fruta tarda un poco más en llegar, y todo lo demás se calcula con esa altura.
 */
export function nuevaCosecha(semilla: number, impulsos = 0, cabeza: number = RECOLECTOR.lado): Cosecha {
  return {
    cabeza: Math.max(14, Math.min(RECOLECTOR.lado, cabeza)),
    azar: semilla | 0,
    t: 0,
    dura: DURA + POR_IMPULSO * Math.max(0, Math.min(2, Math.round(impulsos))),
    x: HUERTO.ancho / 2,
    meta: HUERTO.ancho / 2,
    aturdido: 0,
    puntos: 0,
    racha: 0,
    mejorRacha: 0,
    atrapadas: 0,
    doradas: 0,
    picadas: 0,
    caidas: 0,
    frutas: [],
    proximaFruta: 1,
    proximoBicho: 7,
    proximaDorada: 9,
    ultimaX: HUERTO.ancho / 2,
    ultimaLlegada: 0,
    ultimaIda: HUERTO.ancho / 2,
    serie: 0,
    fin: false,
    sucesos: [],
  };
}

/** Por cuánto se multiplica lo atrapado: sube uno cada cinco seguidas, hasta cuatro. */
export const multiplicadorDe = (racha: number): number => 1 + Math.min(3, Math.floor(racha / 5));
export const quedaDe = (e: Pick<Cosecha, "t" | "dura">): number => Math.max(0, Math.ceil(e.dura - e.t));

const caida = (t: number): number => Math.min(108, 52 + t);
const cadaCuanto = (t: number): number => Math.max(0.44, 1 - 0.011 * t);
/**
 * A dónde apunta el dedo, en las medidas del juego: su lugar en la pantalla menos la orilla izquierda del tablero.
 * (No se usa «dónde cayó dentro de lo que tocó»: en el teléfono eso se mide contra el letrero o el botón que quede
 * debajo del dedo, y el compañero se iría a otro lado.) Sin datos no se inventa un lugar.
 */
export function xDelDedo(enPantalla: number, orilla: number, px: number): number | null {
  if (!Number.isFinite(enPantalla) || !Number.isFinite(orilla) || !(px > 0)) return null;
  return Math.max(0, Math.min(HUERTO.ancho, (enPantalla - orilla) / px));
}

/** Dónde queda la orilla de arriba de la canasta de alguien de esa estatura. */
export const bordeDeCanasta = (cabeza: number): number => HUERTO.piso - cabeza - RECOLECTOR.canasta.alto + 2;
/** La altura (orilla de arriba de la fruta) a la que entra en la canasta. */
const alturaDeCanasta = (e: Pick<Cosecha, "cabeza">): number => bordeDeCanasta(e.cabeza) - LADO_DE_FRUTA;

function suelta(e: Cosecha, tipo: TipoDeFruta, x: number, vy: number): void {
  e.frutas.push({ n: e.serie++, tipo, x, y: -LADO_DE_FRUTA, vy, x0: x, viva: true });
}

/** Suelta una fruta buena donde se alcanza a llegar desde la anterior. */
function sueltaBuena(e: Cosecha, tipo: TipoDeFruta, vy: number): void {
  const llega = e.t + (alturaDeCanasta(e) + LADO_DE_FRUTA) / vy;
  const alcance = Math.max(12, 0.7 * VELOCIDAD * Math.max(0.15, llega - e.ultimaLlegada));
  let desde = Math.max(ORILLA, e.ultimaX - alcance);
  let hasta = Math.min(HUERTO.ancho - ORILLA, e.ultimaX + alcance);
  // Mientras caiga un abejorro, la fruta sigue saliendo del mismo lado que la anterior, y lejos de él.
  for (const f of e.frutas) {
    if (!f.viva || f.tipo !== "abejorro") continue;
    if (f.x0 < e.ultimaX) desde = Math.max(desde, f.x0 + LEJOS_DEL_ABEJORRO);
    else hasta = Math.min(hasta, f.x0 - LEJOS_DEL_ABEJORRO);
  }
  // En lugares enteros y sin salirse del tramo (la anterior, que también es entera, siempre queda dentro).
  desde = Math.ceil(desde);
  hasta = Math.floor(hasta);
  const x = Math.round(desde + azar(e) * (hasta - desde));
  suelta(e, tipo, x, vy);
  e.ultimaX = x;
  e.ultimaLlegada = Math.max(llega, e.ultimaLlegada);
}

/** Avanza un paso. `meta` = a dónde se le pidió ir (el dedo), o null si no se ha tocado. */
export function pasoDeCosecha(e: Cosecha, meta: number | null): void {
  if (e.fin) return;
  const dt = PASO_DE_COSECHA;
  e.t += dt;
  if (meta !== null) e.meta = Math.max(ORILLA, Math.min(HUERTO.ancho - ORILLA, meta));
  if (e.aturdido > 0) e.aturdido = Math.max(0, e.aturdido - dt);
  else {
    const falta = e.meta - e.x;
    const paso = VELOCIDAD * dt;
    e.x = Math.abs(falta) <= paso ? e.meta : e.x + Math.sign(falta) * paso;
  }

  if (e.t >= e.proximaFruta && e.t < e.dura - 1.2) {
    sueltaBuena(e, BUENAS[Math.floor(azar(e) * BUENAS.length)]!, caida(e.t));
    e.proximaFruta = e.t + cadaCuanto(e.t) * (0.85 + 0.3 * azar(e));
  }
  if (e.t >= e.proximaDorada && e.t < e.dura - 1.5) {
    sueltaBuena(e, "dorada", caida(e.t) * 1.3);
    e.proximaDorada = e.t + 8 + 4 * azar(e);
  }
  if (e.t >= e.proximoBicho && e.t < e.dura - 1.5) {
    // A un lado de todo lo que hay que atrapar (lo que cae, lo último que salió y lo último que se fue) y lejos: así
    // nunca queda entre dos frutas. Si la fruta está tan repartida que no cabe, espera un momento y vuelve a ver.
    let izquierda = Math.min(e.ultimaX, e.ultimaIda);
    let derecha = Math.max(e.ultimaX, e.ultimaIda);
    for (const f of e.frutas) {
      if (!f.viva) continue;
      // Otro abejorro ya tiene a la fruta de un lado: este no se le pone del otro.
      izquierda = Math.min(izquierda, f.tipo === "abejorro" ? f.x0 - LEJOS_DEL_ABEJORRO : f.x);
      derecha = Math.max(derecha, f.tipo === "abejorro" ? f.x0 + LEJOS_DEL_ABEJORRO : f.x);
    }
    // Lo más a la orilla que puede salir para que, meciéndose, su dibujo no se salga del patio.
    const orilla = LADO_DE_FRUTA / 2 + MECE;
    const porIzquierda = izquierda - LEJOS_DEL_ABEJORRO >= orilla;
    const porDerecha = derecha + LEJOS_DEL_ABEJORRO <= HUERTO.ancho - orilla;
    if (!porIzquierda && !porDerecha) e.proximoBicho = e.t + 0.25;
    else {
      const aLaIzquierda = porIzquierda && (!porDerecha || azar(e) < 0.5);
      // Cerquita del límite: que se note y haya que cuidarse de no pasarse de largo.
      const separa = LEJOS_DEL_ABEJORRO + 10 * azar(e);
      const x = aLaIzquierda ? Math.max(orilla, izquierda - separa) : Math.min(HUERTO.ancho - orilla, derecha + separa);
      suelta(e, "abejorro", x, caida(e.t) * 0.8);
      e.proximoBicho = e.t + Math.max(1.7, 4.6 - 0.05 * e.t) * (0.8 + 0.4 * azar(e));
    }
  }

  const arriba = bordeDeCanasta(e.cabeza);
  const medio = RECOLECTOR.canasta.ancho / 2;
  for (const f of e.frutas) {
    if (!f.viva) continue;
    f.y += f.vy * dt;
    if (f.tipo === "abejorro") f.x = f.x0 + MECE * Math.sin((e.t + f.n) * 3.2);
    const abajo = f.y + LADO_DE_FRUTA;
    if (f.tipo === "abejorro") {
      // Pica si toca la canasta o el cuerpo.
      if (abajo > arriba + 3 && f.y < HUERTO.piso - 4 && Math.abs(f.x - e.x) < medio - 1) {
        f.viva = false;
        e.picadas += 1;
        e.racha = 0;
        e.aturdido = 0.7;
        e.sucesos.push({ tipo: "pica", x: f.x, y: f.y });
        continue;
      }
    } else if (abajo >= arriba && abajo <= arriba + 12 && Math.abs(f.x - e.x) <= medio + 1) {
      f.viva = false;
      e.ultimaIda = f.x;
      const antes = multiplicadorDe(e.racha);
      const vale = (f.tipo === "dorada" ? 5 : 1) * antes;
      e.puntos += vale;
      e.racha += 1;
      e.mejorRacha = Math.max(e.mejorRacha, e.racha);
      e.atrapadas += 1;
      if (f.tipo === "dorada") e.doradas += 1;
      e.sucesos.push({ tipo: f.tipo === "dorada" ? "dorada" : "atrapa", x: f.x, y: arriba, vale });
      if (multiplicadorDe(e.racha) > antes) e.sucesos.push({ tipo: "sube" });
      continue;
    }
    if (abajo >= HUERTO.piso) {
      f.viva = false;
      if (f.tipo !== "abejorro") {
        e.ultimaIda = f.x;
        e.caidas += 1;
        e.racha = 0;
        e.sucesos.push({ tipo: "cae", x: f.x, y: HUERTO.piso - 4 });
      }
    }
  }
  if (e.frutas.length > 40) e.frutas = e.frutas.filter((f) => f.viva);
  if (e.t >= e.dura) {
    e.fin = true;
    e.sucesos.push({ tipo: "fin" });
  }
}

/**
 * Un jugador de prueba: va derecho por la fruta buena que llega primero a la canasta y, si no cae ninguna, se queda
 * donde está. No esquiva nada: si las reglas de arriba se cumplen, así no lo pica ningún abejorro. No se usa en la app.
 */
export function robotDeCosecha(e: Cosecha): number | null {
  let mejor: Fruta | null = null;
  let llega = Infinity;
  for (const f of e.frutas) {
    if (!f.viva || f.tipo === "abejorro") continue;
    const falta = (alturaDeCanasta(e) - f.y) / f.vy;
    if (falta < llega) {
      llega = falta;
      mejor = f;
    }
  }
  return mejor ? mejor.x : null;
}
