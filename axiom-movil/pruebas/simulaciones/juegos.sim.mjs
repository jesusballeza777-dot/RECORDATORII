// Simulación de los juegos del compañero (0.17.0): cientos de partidas completas jugadas por jugadores de prueba.
// Lo que siempre debe cumplirse: toda pista de «A brincar» se puede pasar; nunca hay en pantalla más cosas de las que
// el tablero puede dibujar; quien juega descuidado dura menos que quien juega bien (no es un juego que se gane solo);
// «Lluvia de fruta» siempre deja la fruta al alcance; y las partidas guardadas, buenas y malas, nunca rompen la lectura
// ni cambian al compañero. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MEDIDAS, PASO, cajaDeEl, esObstaculo, holguraEn, nuevaCarrera, pasoDeCarrera, puntosDeCarrera, robotDeCarrera } from "../../nucleo/carrera.ts";
import { nuevaCosecha, pasoDeCosecha, robotDeCosecha } from "../../nucleo/cosecha.ts";
import { estadoDelCompanero } from "../../nucleo/companero.ts";
import { JUEGOS, marcasDe, medallaDe, retosCumplidos } from "../../nucleo/juegos.ts";
import { nuevosPares, puntosDePares, voltear } from "../../nucleo/pares.ts";
import { entradaDelCompanero } from "../../datos/companero.ts";
import { leer } from "../../datos/consultas.ts";
import { ejecutar } from "../../datos/ordenes.ts";
import { exportar, restaurar, leerContenido } from "../../datos/respaldo.ts";
import { base, a, DIA, ZONA } from "../apoyo.mjs";

/** Un azar repetible para las historias de esta simulación (no es el de los juegos). */
function dado(semilla) {
  let z = semilla | 0;
  return () => {
    z = (z + 0x6d2b79f5) | 0;
    let t = Math.imul(z ^ (z >>> 15), 1 | z);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cuántos dibujos de cada cosa tiene listos el tablero: se lee del propio tablero para que no se desfasen. */
function fondo(nombre) {
  const fuente = readFileSync(new URL("../../interfaz/juego.tsx", import.meta.url), "utf8");
  const renglon = new RegExp(`const ${nombre}: [^=]+= (\\[\\[.*\\]\\]);`).exec(fuente);
  assert.ok(renglon, `no encontré ${nombre} en interfaz/juego.tsx`);
  return Object.fromEntries(JSON.parse(renglon[1]));
}

function vivas(lista) {
  const c = {};
  for (const x of lista) if (x.viva) c[x.tipo] = (c[x.tipo] ?? 0) + 1;
  return c;
}

const PISTAS = 120;
const SEGUNDOS = 120;

test(`S66 A brincar: ${PISTAS} pistas de ${SEGUNDOS} segundos con quien brinca a tiempo — ni un golpe, y nunca más cosas de las que el tablero dibuja`, () => {
  const listos = fondo("FONDO_DE_COSAS");
  const tope = {};
  let puntos = 0;
  let masLarga = 0;
  for (let s = 1; s <= PISTAS; s++) {
    // De las tres estaturas: grande, joven y cría.
    const e = nuevaCarrera(s * 7919 + 13, 1, 0, [31, 28, 12][s % 3]);
    let golpes = 0;
    while (!e.fin && e.t < SEGUNDOS) {
      pasoDeCarrera(e, robotDeCarrera(e));
      for (const x of e.sucesos) if (x.tipo === "golpe") golpes++;
      e.sucesos.length = 0;
      const c = vivas(e.cosas);
      for (const k in c) tope[k] = Math.max(tope[k] ?? 0, c[k]);
      masLarga = Math.max(masLarga, e.cosas.length);
      assert.ok(Number.isFinite(e.h) && Number.isFinite(e.v) && Number.isFinite(e.avance), `pista ${s}: un número se perdió a los ${e.t} s`);
    }
    assert.equal(golpes, 0, `pista ${s}: hubo un golpe que no se podía evitar`);
    assert.equal(e.fin, false, `pista ${s}: terminó sola`);
    puntos += puntosDeCarrera(e);
  }
  for (const [tipo, n] of Object.entries(tope)) assert.ok(n <= listos[tipo], `llegó a haber ${n} de «${tipo}» a la vez y el tablero solo tiene ${listos[tipo]} dibujos`);
  assert.ok(masLarga <= 60, `la lista de cosas creció hasta ${masLarga}: no se está limpiando`);
  const promedio = puntos / PISTAS;
  assert.ok(promedio > 1500, `en dos minutos bien jugados se pasa del oro (promedio ${Math.round(promedio)})`);
});

test("S67 A brincar no se gana sola: sin tocar dura segundos, y quien brinca con descuido dura menos mientras más descuidado", () => {
  // Sin tocar nunca, con los tres corazones.
  for (let s = 1; s <= 60; s++) {
    const e = nuevaCarrera(s * 104729, 3);
    const listos = fondo("FONDO_DE_COSAS");
    while (!e.fin && e.t < 60) {
      pasoDeCarrera(e, false);
      e.sucesos.length = 0;
      const c = vivas(e.cosas);
      for (const k in c) assert.ok(c[k] <= listos[k], `sin tocar, pista ${s}: ${c[k]} de «${k}» a la vez`);
    }
    assert.equal(e.fin, true, `pista ${s}: sin tocar nunca, no terminó en un minuto`);
    assert.ok(e.t > 2.5 && e.t < 30, `pista ${s}: sin tocar duró ${e.t.toFixed(1)} s`);
  }
  // Con descuido: cada grupo de obstáculos se brinca un poco antes o un poco después de lo ideal.
  const mediana = (descuido) => {
    const duraciones = [];
    for (let s = 1; s <= 60; s++) {
      const azar = dado(s * 31 + 7);
      let actual = 0;
      let ultimo = -1;
      const e = nuevaCarrera(s * 104729, 2);
      while (!e.fin && e.t < 120) {
        if (e.grupos !== ultimo) {
          ultimo = e.grupos;
          actual = (azar() * 2 - 1) * descuido;
        }
        pasoDeCarrera(e, robotDeCarrera(e, actual));
        e.sucesos.length = 0;
      }
      duraciones.push(e.t);
    }
    duraciones.sort((x, y) => x - y);
    return duraciones[30];
  };
  const fino = mediana(0.03);
  const regular = mediana(0.12);
  const torpe = mediana(0.2);
  assert.ok(fino >= 119, `con tres centésimas de error se aguantan los dos minutos (mediana ${fino.toFixed(1)})`);
  assert.ok(regular < fino, `con doce centésimas ya se cae antes (mediana ${regular.toFixed(1)})`);
  assert.ok(torpe < regular && torpe < 45, `con dos décimas dura poco (mediana ${torpe.toFixed(1)})`);
});

test("S68 Lluvia de fruta: 200 lluvias completas — la fruta siempre queda al alcance, nada se sale ni se amontona, y moverse importa", () => {
  const listos = fondo("FONDO_DE_FRUTAS");
  const tope = {};
  let peor = 1;
  let conRobot = 0;
  let sinMoverse = 0;
  for (let s = 1; s <= 200; s++) {
    for (const lleva of [(e) => robotDeCosecha(e), () => null]) {
      // Con los tres empujones posibles y las tres estaturas (la canasta va más abajo en una cría).
      const e = nuevaCosecha(s * 7919, s % 3, [36, 28, 17][(s >> 2) % 3]);
      let fines = 0;
      while (!e.fin) {
        pasoDeCosecha(e, lleva(e));
        for (const x of e.sucesos) if (x.tipo === "fin") fines++;
        e.sucesos.length = 0;
        const c = vivas(e.frutas);
        for (const k in c) tope[k] = Math.max(tope[k] ?? 0, c[k]);
        assert.ok(Number.isFinite(e.x) && Number.isFinite(e.puntos), `lluvia ${s}: un número se perdió`);
      }
      assert.equal(fines, 1, `lluvia ${s}: el final se avisó ${fines} veces`);
      assert.ok(Math.abs(e.t - e.dura) < 0.05, `lluvia ${s}: duró ${e.t} de ${e.dura}`);
      const antes = JSON.stringify(e);
      pasoDeCosecha(e, 80);
      assert.equal(JSON.stringify(e), antes, "terminada, ya no pasa nada");
      if (lleva.length) {
        assert.equal(e.picadas, 0, `lluvia ${s}: un abejorro picó a quien iba derecho por la fruta`);
        const tasa = e.atrapadas / Math.max(1, e.atrapadas + e.caidas);
        peor = Math.min(peor, tasa);
        conRobot += e.puntos;
        assert.ok(e.puntos <= 700, `lluvia ${s}: ${e.puntos} puntos no son posibles en un minuto`);
      } else sinMoverse += e.puntos;
    }
  }
  for (const [tipo, n] of Object.entries(tope)) assert.ok(n <= listos[tipo], `llegó a haber ${n} de «${tipo}» a la vez y el tablero solo tiene ${listos[tipo]} dibujos`);
  assert.equal(peor, 1, "yendo derecho por la fruta no se cae ninguna");
  assert.ok(conRobot / 200 >= 300, `sin fallar se pasa del oro (promedio ${Math.round(conRobot / 200)})`);
  assert.ok(sinMoverse / 200 < conRobot / 200 / 3, `sin moverse se junta menos de la tercera parte (${Math.round(sinMoverse / 200)} contra ${Math.round(conRobot / 200)})`);
});

test("S69 mil quinientas partidas al azar por la puerta de escritura, buenas y malas: lo malo no entra, lo bueno queda tal cual, nada más cambia y el respaldo las trae idénticas", async () => {
  const azar = dado(2027);
  const b = base();
  ejecutar(b, "f1", { tipo: "alta", titulo: "Regar las plantas", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("08:10"));
  ejecutar(b, "f2", { tipo: "cerrar", id: "f1" }, a("08:20"));
  const companero = () => JSON.stringify(estadoDelCompanero(entradaDelCompanero(leer(b), ZONA, DIA)));
  const antes = companero();
  const fichas = JSON.stringify(leer(b).fichas);
  const esperadas = [];
  const claves = JUEGOS.map((j) => j.clave);
  for (let i = 0; i < 1500; i++) {
    const r = azar();
    const juego = r < 0.04 ? "ajedrez" : claves[Math.floor(azar() * claves.length)];
    // De todo: partidas que cuadran con su juego (las de Pares, jugadas de verdad), partidas que no cuadran y disparates.
    let orden;
    let cuadra = true;
    if (juego === "pares") {
      let p = nuevosPares(i);
      for (let k = 0; k < 2000 && !p.fin; k++) p = voltear(p, Math.floor(azar() * p.cartas.length));
      orden = { juego, puntos: puntosDePares(p.intentos), intentos: p.intentos };
      if (r > 0.7 && r <= 0.76) {
        orden.puntos = 100; // presume de perfecta con los intentos de verdad
        cuadra = p.intentos === 8;
      }
    } else if (juego === "cosecha") {
      orden = { juego, puntos: Math.floor(azar() * 700), racha: Math.floor(azar() * 90), doradas: Math.floor(azar() * 9) };
      if (r > 0.7 && r <= 0.76) {
        orden.puntos = 1001 + Math.floor(azar() * 90000);
        cuadra = false;
      }
    } else {
      const metros = Math.floor(azar() * 1800);
      const estrellas = Math.floor(azar() * 120);
      const cerquitas = Math.floor(azar() * 9);
      orden = { juego, puntos: metros + 5 * estrellas + 10 * cerquitas, metros, estrellas, cerquitas };
      if (r > 0.7 && r <= 0.73) {
        orden.puntos += 1 + Math.floor(azar() * 500);
        cuadra = false;
      } else if (r > 0.73 && r <= 0.76) {
        delete orden.metros;
        cuadra = false;
      }
    }
    let puntos = orden.puntos;
    if (r > 0.9) {
      puntos = [-5, 1.5, 2_000_000, Number.NaN, "cien"][Math.floor(azar() * 5)];
      orden.puntos = puntos;
    }
    if (r > 0.86 && r <= 0.9) {
      orden.racha = -1; // un dato del juego que baja de cero
      cuadra = false;
    }
    const dia = r > 0.78 && r <= 0.86 ? ["2027-01-20", "2026-11-01", "mañana", ""][Math.floor(azar() * 4)] : azar() < 0.1 ? "2027-01-03" : DIA;
    orden = { tipo: "partida", ...orden, dia };
    const valida = cuadra && claves.includes(juego) && Number.isInteger(puntos) && puntos >= 0 && puntos <= 1_000_000 && (dia === DIA || dia === "2027-01-03");
    let entro = true;
    try {
      ejecutar(b, `p${i}`, orden, a("12:00"));
      if (azar() < 0.2) ejecutar(b, `p${i}`, orden, a("12:01")); // repetida: no duplica
    } catch {
      entro = false;
    }
    assert.equal(entro, valida, `la partida ${JSON.stringify(orden)} ${valida ? "debía entrar" : "no debía entrar"}`);
    if (valida) {
      const { tipo: _, ...limpia } = orden;
      esperadas.push(limpia);
    }
  }
  const leidas = leer(b).partidas;
  assert.deepEqual(leidas, esperadas);
  assert.ok(leidas.length > 800, `entraron ${leidas.length}`);
  // Las marcas salen de lo guardado, sin sorpresas.
  const marcas = marcasDe(leidas, DIA);
  for (const j of JUEGOS) {
    const suyas = leidas.filter((p) => p.juego === j.clave);
    assert.equal(marcas[j.clave].veces, suyas.length);
    assert.equal(marcas[j.clave].mejor, Math.max(0, ...suyas.map((p) => p.puntos)));
    assert.equal(marcas[j.clave].medalla, medallaDe(j.clave, marcas[j.clave].mejor));
    assert.equal(marcas[j.clave].vecesHoy, suyas.filter((p) => p.dia === DIA).length);
  }
  assert.ok(retosCumplidos(leidas) <= 2, "solo hubo dos días de juego");
  // Nada más cambió.
  assert.equal(companero(), antes, "mil quinientas partidas no le dan ni le quitan nada al compañero");
  assert.equal(JSON.stringify(leer(b).fichas), fichas);
  // Un renglón dañado en el historial no rompe la lectura.
  b.runSync("UPDATE historial SET despues='{no es json' WHERE tipo='partida' AND id=(SELECT MIN(id) FROM historial WHERE tipo='partida')");
  b.runSync("UPDATE historial SET despues='{\"juego\":\"carrera\",\"puntos\":\"muchos\"}' WHERE tipo='partida' AND id=(SELECT MAX(id) FROM historial WHERE tipo='partida')");
  const conDano = leer(b).partidas;
  assert.equal(conDano.length, esperadas.length - 2);
  // El respaldo las lleva y las trae idénticas.
  const texto = JSON.stringify(exportar(b, a("13:00"), ZONA, "0.17.0"));
  const otra = base();
  restaurar(otra, leerContenido(texto), a("13:05"));
  assert.deepEqual(leer(otra).partidas, conDano);
});

test("S70 A brincar, con el paso de verdad: cada grupo de obstáculos deja para brincarlo al menos el rato que la regla promete", () => {
  // Las otras pruebas juegan «a la mitad del rato bueno» o lo calculan con la parábola ideal. Aquí se prueba a la
  // fuerza: para cada grupo que sale en ocho pistas, se brinca en cada paso posible con el motor de verdad y se
  // cuentan los pasos en que se libra. Ese rato tiene que ser, al menos, dos veces la holgura de ese momento.
  const cajaDe = (c) => {
    const m = MEDIDAS[c.tipo];
    const x0 = c.x + m.caja.dx;
    const h1 = c.h + m.alto - m.caja.dy;
    return { x0, x1: x0 + m.caja.ancho, h0: h1 - m.caja.alto, h1 };
  };
  const yo = cajaDeEl(0);
  let grupos = 0;
  let peor = Infinity;
  const clases = new Set();
  for (let s = 0; s < 8; s++) {
    const e = nuevaCarrera(s * 7919 + 9, 3);
    const medidos = new Set();
    while (!e.fin && e.t < 70) {
      const delante = e.cosas
        .filter((c) => c.viva && esObstaculo(c.tipo) && cajaDe(c).x1 > yo.x0)
        .sort((a, b) => a.x - b.x);
      if (delante.length && e.h <= 0 && e.vh <= 0) {
        const g = [delante[0]];
        for (let i = 1; i < delante.length; i++) {
          if (cajaDe(delante[i]).x0 - cajaDe(delante[i - 1]).x1 < e.v * 0.55) g.push(delante[i]);
          else break;
        }
        const falta = (cajaDe(g[0]).x0 - yo.x1) / e.v;
        if (!medidos.has(g[0].n) && falta < 0.9 && falta > 0.75 && g.some((c) => c.h === 0)) {
          medidos.add(g[0].n);
          const ids = new Set(g.map((c) => c.n));
          const tope = Math.round(Math.max(...g.filter((c) => c.h === 0).map((c) => (cajaDe(c).x0 - yo.x1) / e.v)) / PASO) + 2;
          const libra = [];
          for (let d = 0; d <= tope; d++) {
            const c = structuredClone(e);
            c.vidas = 99;
            c.proximo = Infinity;
            c.sucesos = [];
            let golpe = false;
            for (let k = 0; k < 400 && !golpe; k++) {
              pasoDeCarrera(c, k === d);
              golpe = c.sucesos.some((x) => x.tipo === "golpe");
              c.sucesos.length = 0;
              if (!c.cosas.some((x) => ids.has(x.n) && x.viva && cajaDe(x).x1 > yo.x0)) break;
            }
            if (!golpe) libra.push(d);
          }
          const rato = libra.length ? libra[libra.length - 1] - libra[0] + 1 : 0;
          const pide = (2 * holguraEn(e.t)) / PASO;
          const nombre = g.map((c) => c.tipo).join("+");
          assert.ok(rato >= pide - 1, `pista ${s}, segundo ${e.t.toFixed(1)}, ${nombre}: se puede brincar durante ${rato} pasos y la regla pide ${pide.toFixed(1)}`);
          peor = Math.min(peor, rato / pide);
          clases.add(nombre);
          grupos++;
        }
      }
      pasoDeCarrera(e, robotDeCarrera(e));
      e.sucesos.length = 0;
    }
  }
  assert.ok(grupos > 150, `se midieron ${grupos} grupos`);
  assert.ok(clases.size >= 6, `de ${clases.size} clases: ${[...clases].join(", ")}`);
  assert.ok(peor >= 0.95, `el más apretado deja ${peor.toFixed(2)} veces lo prometido`);
});
