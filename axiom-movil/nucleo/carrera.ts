// «A brincar» (0.17.0): el compañero corre por el patio y brinca lo que se atraviesa. El dueño pidió «casi casi un
// juego dinámico con el personaje». Juego propio de Nemi: reglas, pista y dibujos hechos aquí.
// Regla pura: no conoce React, reloj ni base. El tiempo avanza a pasos fijos (PASO) y el azar sale de una semilla,
// así que la misma semilla con los mismos toques da siempre la misma carrera (se puede probar con robots).
//
// Lo que hace justo al juego (lo revisan las pruebas con un robot que juega miles de carreras):
// - El primer obstáculo tarda más de dos segundos y al principio solo salen obstáculos bajos.
// - Entre un grupo de obstáculos y el siguiente siempre cabe caer y volver a brincar.
// - La caja que choca es más chica que el dibujo: rozar no cuenta.
// - Un toque un instante antes de caer vale: brinca al tocar el piso.
// Nada de lo que pasa aquí cambia las barras del compañero ni marca hábitos.

export const PISTA = { ancho: 160, alto: 112, piso: 96 } as const;
/** Cada paso del juego, en segundos: 120 por segundo, igual en cualquier teléfono. */
export const PASO = 1 / 120;
/** Dónde corre el compañero (la orilla izquierda de su dibujo) y cuánto mide su dibujo. */
export const EL = { x: 18, lado: 36 } as const;
/** Su caja de choque dentro del dibujo: más angosta y más baja que el dibujo. Las alturas se miden desde el piso. */
const CAJA = { dx: 11, ancho: 14, pies: 2, alto: 31 } as const;
const GRAVEDAD = 640;
const BRINCO = 205;
const SEGUNDO_BRINCO = 170;
/** Bajando y a menos de esto del piso, un toque se guarda para el brinco que sigue (faltan unas siete centésimas para caer). */
const CASI_EN_EL_PISO = 12;
/** Lo que dura un brinco completo, en segundos. */
export const AIRE = (2 * BRINCO) / GRAVEDAD;
const VELOCIDAD = { inicio: 80, sube: 1.1, tope: 150 } as const;
const VIDAS_MAXIMAS = 3;
const IMAN = 8;

export type TipoDeCosa = "maceta" | "cubeta" | "tronco" | "nopal" | "pajaro" | "estrella" | "corazon" | "iman" | "burbuja";

/** Cuánto mide el dibujo de cada cosa, a qué altura va y su caja de choque (más chica que el dibujo). */
export const MEDIDAS: Readonly<Record<TipoDeCosa, { ancho: number; alto: number; caja: { dx: number; dy: number; ancho: number; alto: number } }>> = {
  maceta: { ancho: 14, alto: 16, caja: { dx: 2, dy: 2, ancho: 10, alto: 14 } },
  cubeta: { ancho: 12, alto: 12, caja: { dx: 2, dy: 2, ancho: 8, alto: 10 } },
  tronco: { ancho: 26, alto: 11, caja: { dx: 2, dy: 2, ancho: 22, alto: 9 } },
  nopal: { ancho: 14, alto: 24, caja: { dx: 3, dy: 3, ancho: 8, alto: 21 } },
  pajaro: { ancho: 18, alto: 12, caja: { dx: 2, dy: 3, ancho: 14, alto: 7 } },
  estrella: { ancho: 8, alto: 8, caja: { dx: 0, dy: 0, ancho: 8, alto: 8 } },
  corazon: { ancho: 12, alto: 12, caja: { dx: 0, dy: 0, ancho: 12, alto: 12 } },
  iman: { ancho: 12, alto: 12, caja: { dx: 0, dy: 0, ancho: 12, alto: 12 } },
  burbuja: { ancho: 12, alto: 12, caja: { dx: 0, dy: 0, ancho: 12, alto: 12 } },
};
const ES_OBSTACULO: Readonly<Record<TipoDeCosa, boolean>> = { maceta: true, cubeta: true, tronco: true, nopal: true, pajaro: true, estrella: false, corazon: false, iman: false, burbuja: false };
export const esObstaculo = (t: TipoDeCosa): boolean => ES_OBSTACULO[t];
/**
 * A qué altura vuela el pájaro (la orilla de abajo de su dibujo): parado se pasa por debajo; brincando, se choca.
 * Más alto que el dibujo del compañero más grande (36) con todo y sus pasitos: nadie lo atraviesa a la vista.
 */
const VUELO = 38;

export interface Cosa {
  n: number;
  tipo: TipoDeCosa;
  /** Orilla izquierda del dibujo, en la pantalla. */
  x: number;
  /** Altura de la orilla de abajo del dibujo sobre el piso. */
  h: number;
  viva: boolean;
  /** Lo más cerca que pasó de él mientras lo cruzaba (para el «¡por poquito!»). */
  cerca: number;
}

export type Suceso =
  | { tipo: "brinco" | "doble" | "aterriza" | "fin" | "marca" | "cerquita" | "escudo" }
  | { tipo: "estrella" | "golpe" | "poder"; x: number; y: number; cual?: TipoDeCosa };

export interface Carrera {
  azar: number;
  /** Segundos jugados. */
  t: number;
  /** Lo recorrido, en cuadritos. Diez cuadritos son un metro. */
  avance: number;
  v: number;
  /** Altura de sus pies sobre el piso y su velocidad hacia arriba. */
  h: number;
  vh: number;
  /** Brincos usados desde que dejó el piso (0, 1 o 2). */
  brincos: number;
  /** Un toque guardado un instante: si cae antes de que se acabe, brinca. */
  pedido: number;
  vidas: number;
  /** Segundos que le quedan sin poder chocar (después de un golpe). */
  intocable: number;
  iman: number;
  escudo: boolean;
  estrellas: number;
  cerquitas: number;
  /** Qué tan alto es su cuerpo para los choques (las crías son bajitas: su caja también). */
  alto: number;
  /** La mejor marca anterior, en puntos: al pasarla se avisa una vez. */
  marca: number;
  superada: boolean;
  cosas: Cosa[];
  /** Dónde (en lo recorrido) empieza el siguiente grupo, cuántos grupos van y el número de la siguiente cosa. */
  proximo: number;
  grupos: number;
  serie: number;
  fin: boolean;
  /** Lo que pasó en este paso, para que la pantalla lo festeje. Quien dibuja lo vacía. */
  sucesos: Suceso[];
}

/** Un número entre 0 y 1 que sale de la semilla (mulberry32): mismo orden siempre. */
function azar(e: { azar: number }): number {
  e.azar = (e.azar + 0x6d2b79f5) | 0;
  let t = Math.imul(e.azar ^ (e.azar >>> 15), 1 | e.azar);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * `alto`: hasta dónde llega el cuerpo de quien corre, medido desde sus pies. Nunca pasa de la caja con la que se arman
 * las pistas (así, lo que se puede pasar con el más alto se puede pasar con cualquiera).
 */
export function nuevaCarrera(semilla: number, vidas: number, marca = 0, alto: number = CAJA.alto): Carrera {
  return {
    azar: semilla | 0,
    t: 0,
    avance: 0,
    v: VELOCIDAD.inicio,
    h: 0,
    vh: 0,
    brincos: 0,
    pedido: 0,
    vidas: Math.max(1, Math.min(VIDAS_MAXIMAS, Math.round(vidas))),
    intocable: 0,
    iman: 0,
    escudo: false,
    estrellas: 0,
    cerquitas: 0,
    alto: Math.max(10, Math.min(CAJA.alto, alto)),
    marca: Math.max(0, marca),
    superada: false,
    cosas: [],
    // El primero llega con calma: más de dos segundos para entender qué pasa.
    proximo: 90,
    grupos: 0,
    serie: 0,
    fin: false,
    sucesos: [],
  };
}

export const metrosDe = (e: Pick<Carrera, "avance">): number => Math.floor(e.avance / 10);
/** Cuánto vale una carrera: un punto por metro, cinco por estrella y diez por cada «por poquito». */
export const puntosPor = (metros: number, estrellas: number, cerquitas: number): number => metros + 5 * estrellas + 10 * cerquitas;
export const puntosDeCarrera = (e: Pick<Carrera, "avance" | "estrellas" | "cerquitas">): number => puntosPor(metrosDe(e), e.estrellas, e.cerquitas);

function pon(e: Carrera, tipo: TipoDeCosa, x: number, h: number): void {
  e.cosas.push({ n: e.serie++, tipo, x, h, viva: true, cerca: 99 });
}

/** Tres estrellas en arco sobre un obstáculo: enseñan por dónde va el brinco. */
function arco(e: Carrera, centro: number, alto: number): void {
  const paso = e.v * 0.17;
  pon(e, "estrella", centro - paso - 4, alto + 12);
  pon(e, "estrella", centro - 4, alto + 19);
  pon(e, "estrella", centro + paso - 4, alto + 12);
}

/** Cuánto tiempo (en segundos, a cada lado) se le deja a la persona para acertar un brinco difícil: generoso al principio. */
export const holguraEn = (t: number): number => Math.max(0.05, 0.11 - t / 700);

/**
 * Pone un grupo de dos cosas que se pasan con un solo brinco. `separaciones` va de la más difícil a la más fácil: se
 * queda con la primera que deja tiempo suficiente para acertar (dos veces la holgura del momento). Así la dificultad
 * sube con el tiempo, pero cada grupo se puede pasar por construcción.
 */
function dupla(e: Carrera, x: number, primera: TipoDeCosa, h1: number, segunda: TipoDeCosa, separaciones: readonly number[]): number {
  const pide = 2 * holguraEn(e.t);
  let sep = separaciones[separaciones.length - 1]!;
  for (const s of separaciones) {
    const m = margenDe([cajaDe({ n: 0, tipo: primera, x, h: h1, viva: true, cerca: 99 }), cajaDe({ n: 0, tipo: segunda, x: x + s, h: 0, viva: true, cerca: 99 })], e.v);
    if (m && m.hasta - m.desde >= pide) {
      sep = s;
      break;
    }
  }
  sep = Math.round(sep);
  pon(e, primera, x, h1);
  pon(e, segunda, x + sep, 0);
  return sep + MEDIDAS[segunda].ancho;
}

/** Arma el siguiente grupo a partir de `x` (en la pantalla) y devuelve cuánto mide. */
function grupo(e: Carrera, x: number): number {
  const n = e.grupos++;
  const v = e.v;
  // Cada seis grupos, un respiro: estrellas al ras del piso y, a veces, una ayuda.
  if (n % 6 === 5) {
    for (let i = 0; i < 6; i++) pon(e, "estrella", x + i * 13, 6);
    const r = azar(e);
    const cual: TipoDeCosa = e.vidas < VIDAS_MAXIMAS && r < 0.45 ? "corazon" : !e.escudo && r < 0.75 ? "burbuja" : "iman";
    pon(e, cual, x + 84, 26);
    return 100;
  }
  const r = azar(e);
  const opciones: [string, number][] = [["bajo", 4]];
  // El tronco (ancho) y el nopal (alto) piden más puntería que una maceta: llegan cuando, a esa velocidad, ya dejan
  // para brincarlos el doble de la holgura del momento, igual que los grupos de dos (lo revisa la prueba J05).
  if (e.t > 4) opciones.push(["altas", 1]);
  if (e.t > 14) opciones.push(["tronco", 3]);
  if (e.t > 18) opciones.push(["nopal", 3]);
  if (e.t > 20) opciones.push(["pajaro", 2], ["pareja", 2]);
  // Más adelante, lo que pide puntería: el nopal con su cubeta, el tronco con maceta y el pájaro con algo detrás.
  if (e.t > 30) opciones.push(["muro", 2]);
  if (e.t > 38) opciones.push(["largo", 2], ["sorpresa", 2]);
  const total = opciones.reduce((s, o) => s + o[1], 0);
  let cual = "bajo";
  let resto = r * total;
  for (const [clave, peso] of opciones) {
    if (resto < peso) {
      cual = clave;
      break;
    }
    resto -= peso;
  }
  if (cual === "tronco") {
    pon(e, "tronco", x, 0);
    arco(e, x + 13, 9);
    return 26;
  }
  if (cual === "nopal") {
    pon(e, "nopal", x, 0);
    arco(e, x + 7, 16);
    return 14;
  }
  if (cual === "pajaro") {
    pon(e, "pajaro", x, VUELO);
    for (let i = 0; i < 3; i++) pon(e, "estrella", x - 6 + i * 12, 5);
    return 18;
  }
  if (cual === "pareja") {
    const largo = dupla(e, x, "cubeta", 0, "maceta", [v * 0.36, v * 0.31, v * 0.26, v * 0.21, v * 0.16, 13]);
    arco(e, x + largo / 2, 12);
    return largo;
  }
  if (cual === "muro") {
    const largo = dupla(e, x, "nopal", 0, "cubeta", [13 + v * 0.16, 13 + v * 0.11, 13 + v * 0.06, 13]);
    arco(e, x + 9, 17);
    return largo;
  }
  if (cual === "largo") {
    const largo = dupla(e, x, "tronco", 0, "maceta", [26 + v * 0.2, 26 + v * 0.14, 26 + v * 0.08, 27]);
    arco(e, x + largo / 2, 13);
    return largo;
  }
  if (cual === "sorpresa") {
    // Pasa el pájaro (sin brincar) y enseguida hay que brincar: el hueco alcanza para las dos cosas.
    const largo = dupla(e, x, "pajaro", VUELO, "maceta", [18 + v * 0.1, 18 + v * 0.16, 18 + v * 0.23, 18 + v * 0.32, 18 + v * 0.45, 18 + v * 0.62]);
    arco(e, x + largo - 7, 13);
    return largo;
  }
  if (cual === "altas") {
    // Sin obstáculo: cuatro estrellas altas, para quien se anime al segundo brinco.
    for (let i = 0; i < 4; i++) pon(e, "estrella", x + i * 12, 40 + (i === 1 || i === 2 ? 8 : 0));
    return 44;
  }
  const bajo: TipoDeCosa = azar(e) < 0.5 ? "maceta" : "cubeta";
  pon(e, bajo, x, 0);
  arco(e, x + MEDIDAS[bajo].ancho / 2, MEDIDAS[bajo].alto - 3);
  return MEDIDAS[bajo].ancho;
}

export interface Caja {
  x0: number;
  x1: number;
  h0: number;
  h1: number;
}

/**
 * Cuándo hay que brincar para pasar esas cajas con un solo brinco, a velocidad `v`: desde cuántos segundos a partir
 * de ahora y hasta cuántos. null = no hay manera (o no hace falta: solo hay cosas que vuelan). Con esto se arman los
 * grupos (siempre queda margen) y decide el robot de las pruebas.
 */
export function margenDe(cajas: readonly Caja[], v: number): { desde: number; hasta: number } | null {
  const yo = cajaDeEl(0);
  const enPiso = cajas.filter((c) => c.h0 < yo.h1);
  if (!enPiso.length) return null;
  // Lo más tarde: justo antes de tocar la primera cosa del piso.
  const tope = Math.min(...enPiso.map((c) => (c.x0 - yo.x1) / v));
  const ultima = Math.max(...enPiso.map((c) => c.x1));
  let desde = -1;
  let hasta = -1;
  const fino = 1 / 120;
  for (let d = Math.max(0, tope - AIRE - 0.1); d <= tope; d += fino) {
    let bien = true;
    for (let tau = fino; tau <= AIRE && bien; tau += fino) {
      const h = BRINCO * tau - (GRAVEDAD * tau * tau) / 2;
      const corre = v * (d + tau);
      for (const c of cajas) {
        if (c.x0 - corre < yo.x1 && c.x1 - corre > yo.x0 && c.h0 < h + CAJA.pies + CAJA.alto && c.h1 > h + CAJA.pies) {
          bien = false;
          break;
        }
      }
    }
    // Al caer, todo lo del piso ya quedó atrás.
    if (bien && ultima - v * (d + AIRE) > yo.x0) bien = false;
    if (bien) {
      if (desde < 0) desde = d;
      hasta = d;
    } else if (desde >= 0) break;
  }
  return desde < 0 ? null : { desde, hasta };
}

/** La caja de choque de una cosa, en la pantalla: izquierda, derecha y alturas de abajo y de arriba. */
function cajaDe(c: Cosa): Caja {
  const m = MEDIDAS[c.tipo];
  const x0 = c.x + m.caja.dx;
  const h1 = c.h + m.alto - m.caja.dy;
  return { x0, x1: x0 + m.caja.ancho, h0: h1 - m.caja.alto, h1 };
}

/** La caja de choque del compañero a esa altura. Sin `alto`, la del más alto: con esa se arman las pistas. */
export function cajaDeEl(h: number, alto: number = CAJA.alto): Caja {
  const x0 = EL.x + CAJA.dx;
  return { x0, x1: x0 + CAJA.ancho, h0: h + CAJA.pies, h1: h + CAJA.pies + alto };
}

/** Cuánto mide la caja de choque de un dibujo que llega a esa altura: un poco menos que el dibujo. */
export const cuerpoDe = (estatura: number): number => Math.max(10, Math.min(CAJA.alto, Math.round(estatura) - CAJA.pies - 3));

/**
 * Avanza la carrera un paso. `brinca` = en este paso se tocó la pantalla. Cambia el mismo objeto (un juego da 120 pasos
 * por segundo) y deja en `sucesos` lo que pasó.
 */
export function pasoDeCarrera(e: Carrera, brinca: boolean): void {
  if (e.fin) return;
  const dt = PASO;
  e.t += dt;
  e.v = Math.min(VELOCIDAD.tope, VELOCIDAD.inicio + VELOCIDAD.sube * e.t);
  const dx = e.v * dt;
  e.avance += dx;
  if (e.intocable > 0) e.intocable = Math.max(0, e.intocable - dt);
  if (e.iman > 0) e.iman = Math.max(0, e.iman - dt);
  if (e.pedido > 0) e.pedido = Math.max(0, e.pedido - dt);

  // Brincar: desde el piso, una vez más en el aire, o guardado un instante si todavía no cae.
  const enPiso = e.h <= 0 && e.vh <= 0;
  if (brinca) {
    if (enPiso) {
      e.vh = BRINCO;
      e.brincos = 1;
      e.sucesos.push({ tipo: "brinco" });
    } else if (e.brincos === 1 && e.vh < 0 && e.h < CASI_EN_EL_PISO) {
      // Ya casi cae de su primer brinco: ese toque quiere ser el brinco que sigue (completo, desde el piso), no un
      // segundo brinco a ras del suelo que no libra nada.
      e.pedido = 0.12;
    } else if (e.brincos < 2) {
      // Nunca frena: dos toques casi juntos, al despegar, suben al menos lo que un solo brinco.
      e.vh = Math.max(e.vh, SEGUNDO_BRINCO);
      e.brincos = 2;
      e.sucesos.push({ tipo: "doble" });
    } else e.pedido = 0.12;
  }
  if (!(e.h <= 0 && e.vh <= 0)) {
    e.vh -= GRAVEDAD * dt;
    e.h += e.vh * dt;
    if (e.h <= 0) {
      e.h = 0;
      e.vh = 0;
      e.brincos = 0;
      e.sucesos.push({ tipo: "aterriza" });
      if (e.pedido > 0) {
        e.pedido = 0;
        e.vh = BRINCO;
        e.brincos = 1;
        e.sucesos.push({ tipo: "brinco" });
      }
    }
  }

  // Lo que viene: un grupo nuevo cuando el anterior ya dejó lugar para caer y volver a brincar.
  if (e.avance >= e.proximo) {
    const largo = grupo(e, PISTA.ancho + 12);
    // El respiro entre grupos se acorta con el tiempo, pero siempre alcanza para caer y volver a brincar.
    e.proximo = e.avance + largo + e.v * (AIRE + Math.max(0.16, 0.32 - e.t / 500)) + azar(e) * 30;
  }

  // Lo bueno se junta con la caja grande (generosa); los choques se miden con su cuerpo de verdad.
  const grande = cajaDeEl(e.h);
  const yo = cajaDeEl(e.h, e.alto);
  const cx = (yo.x0 + yo.x1) / 2;
  const ch = (yo.h0 + yo.h1) / 2;
  for (const c of e.cosas) {
    if (!c.viva) continue;
    c.x -= dx;
    const m = MEDIDAS[c.tipo];
    if (c.x + m.ancho < -4) {
      c.viva = false;
      continue;
    }
    const k = cajaDe(c);
    if (!esObstaculo(c.tipo)) {
      // Con imán, las estrellas cercanas vuelan hacia él.
      if (c.tipo === "estrella" && e.iman > 0) {
        const ax = cx - (c.x + 4);
        const ah = ch - (c.h + 4);
        const d = Math.hypot(ax, ah);
        if (d < 64 && d > 0.01) {
          c.x += (ax / d) * 190 * dt;
          c.h += (ah / d) * 190 * dt;
        }
      }
      // Lo bueno se junta con una caja generosa.
      if (k.x0 < grande.x1 + 4 && k.x1 > grande.x0 - 4 && k.h0 < grande.h1 + 4 && k.h1 > grande.h0 - 4) {
        c.viva = false;
        const y = PISTA.piso - c.h - m.alto / 2;
        if (c.tipo === "estrella") {
          e.estrellas += 1;
          e.sucesos.push({ tipo: "estrella", x: c.x + 4, y });
        } else {
          if (c.tipo === "corazon") e.vidas = Math.min(VIDAS_MAXIMAS, e.vidas + 1);
          else if (c.tipo === "burbuja") e.escudo = true;
          else e.iman = IMAN;
          e.sucesos.push({ tipo: "poder", x: c.x + 6, y, cual: c.tipo });
        }
      }
      continue;
    }
    const cruza = k.x0 < yo.x1 && k.x1 > yo.x0;
    if (cruza) {
      // Qué tan cerca pasa: por arriba de lo que está en el piso, o por abajo (o por arriba) del pájaro.
      const toca = k.h0 < yo.h1 && k.h1 > yo.h0;
      // Si lo atravesó (recién golpeado, no cuenta como choque) tampoco cuenta como «por poquito».
      const hueco = toca ? -1 : c.tipo === "pajaro" ? Math.min(Math.abs(k.h0 - yo.h1), Math.abs(yo.h0 - k.h1)) : yo.h0 - k.h1;
      if (hueco < c.cerca) c.cerca = hueco;
      if (toca && e.intocable <= 0) {
        c.viva = false;
        const y = PISTA.piso - c.h - m.alto / 2;
        if (e.escudo) {
          e.escudo = false;
          e.intocable = 0.8;
          e.sucesos.push({ tipo: "escudo" });
          e.sucesos.push({ tipo: "golpe", x: c.x + m.ancho / 2, y, cual: c.tipo });
        } else {
          e.vidas -= 1;
          e.intocable = 1.4;
          e.sucesos.push({ tipo: "golpe", x: c.x + m.ancho / 2, y, cual: c.tipo });
          if (e.vidas <= 0) {
            e.fin = true;
            e.sucesos.push({ tipo: "fin" });
          }
        }
      }
    } else if (k.x1 <= yo.x0 && c.cerca < 99) {
      // Ya lo pasó sin tocarlo: si fue por un pelo, cuenta.
      if (c.cerca >= 0 && c.cerca < 4 && e.intocable <= 0) {
        e.cerquitas += 1;
        e.sucesos.push({ tipo: "cerquita" });
      }
      c.cerca = 99;
    }
  }
  // De vez en cuando se tiran las que ya no están, para que la lista no crezca.
  if (e.cosas.length > 40) e.cosas = e.cosas.filter((c) => c.viva);
  if (!e.superada && e.marca > 0 && puntosDeCarrera(e) > e.marca) {
    e.superada = true;
    e.sucesos.push({ tipo: "marca" });
  }
}

/**
 * Un jugador de prueba: decide si toca en este paso. Mira el grupo que viene, calcula cuándo se puede brincar y
 * brinca a la mitad de ese rato. Con `descuido` (en segundos) lo hace después (positivo) o antes (negativo), como una
 * persona. Sirve para comprobar que toda pista se puede pasar y qué tan difícil es. En la app no juega por nadie: solo
 * decide cuándo sale el «¡Toca ahora!» de la primera partida.
 */
export function robotDeCarrera(e: Carrera, descuido = 0): boolean {
  if (!(e.h <= 0 && e.vh <= 0)) return false;
  const yo = cajaDeEl(0);
  const delante = e.cosas
    .filter((c) => c.viva && esObstaculo(c.tipo))
    .map(cajaDe)
    .filter((k) => k.x1 > yo.x0)
    .sort((a, b) => a.x0 - b.x0);
  if (!delante.length) return false;
  // El grupo: lo primero que viene y lo que le sigue de cerca.
  const grupo: Caja[] = [delante[0]!];
  for (let i = 1; i < delante.length; i++) {
    if (delante[i]!.x0 - delante[i - 1]!.x1 < e.v * 0.55) grupo.push(delante[i]!);
    else break;
  }
  // Todavía falta: no hay nada que decidir.
  if ((grupo[0]!.x0 - yo.x1) / e.v > AIRE + 0.5) return false;
  // Cuánto dura el rato bueno para brincar (visto de lejos) y cuánto le queda ahora.
  const todo = margenDe(grupo.map((c) => ({ ...c, x0: c.x0 + e.v, x1: c.x1 + e.v })), e.v);
  const m = margenDe(grupo, e.v);
  if (!todo || !m) return false;
  return m.hasta <= (todo.hasta - todo.desde) / 2 - descuido + PASO;
}
