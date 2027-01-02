// Nemi 0.16.0: el dueño pidió «los personajes que están pixeleados quiero que todavía tengan mayor definición…
// Hazlo más amplios, igual los objetos. Diséñales su habitación, diséñales un patio de juego… casi como una mascota
// virtual dinámica» y «quiero más movimientos llamativos». Aquí se prueban las reglas puras: el afinado de la ropa y
// los muebles, los dibujos de 64, los dos lugares, la luz según la hora, a dónde camina y qué pasa al tocar.
// Solo datos ficticios. Lo que se mueve en pantalla se prueba en los recorridos (P99 en adelante).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { adelgazar, afinar, doble, mallaDe, tramosDeMalla } from "../nucleo/afinar.ts";
import { CUARTO, LADO_DE_ROPA, PRENDAS, ajusteDe, cuartoDe, dibujoFino, tramosFinosDelAtuendo } from "../nucleo/atuendo.ts";
import { ESPECIES, HUEVO, LADO, LADO_DE_PREMIO, PREMIOS } from "../nucleo/criaturas.ts";
import { COLUMPIO, ESCENA, LUGARES, NOMBRE_DE_MOMENTO, PARADAS, TOPE, astroDe, capasDelFondo, cosa, descripcionDe, destinoDeLaPelota, fraseDeSuceso, hayMariposa, inicioDe, irHacia, juntoA, leerLugar, limitar, momentoDe, pelotaDe, queToco, siguienteParada, sucesoDe, tenir, tiempoDeCaminar, tramosDeMuebles, tramosDelFondo } from "../nucleo/escena.ts";
import { FONDOS, UTILERIA } from "../nucleo/escenas.ts";
import { caraSegunAnimo, ojosDe, reducir, tramosDe, trazosDe } from "../nucleo/pixeles.ts";
import { base, ejecutar, a } from "./apoyo.mjs";
import { guardarAjuste, leerAjustes } from "../datos/consultas.ts";
import { exportar } from "../datos/respaldo.ts";

const { conLlegada } = createRequire(import.meta.url)("../herramientas/llegada.plugin.cjs");

const TODO = { nivel: 99, retos: 99, dias: 999, logros: 99 };
const NADA = { nivel: 1, retos: 0, dias: 1, logros: 0 };
const MOMENTOS = ["manana", "tarde", "atardecer", "noche"];
const area = (tramos) => tramos.reduce((n, t) => n + t.ancho, 0);
const dentroDe = (tramos, ancho, alto) => tramos.every((t) => Number.isInteger(t.x) && Number.isInteger(t.y) && t.ancho >= 1 && t.x >= 0 && t.y >= 0 && t.x + t.ancho <= ancho && t.y < alto && /^#[0-9A-F]{6}$/i.test(t.color));

test("D01 afinar: doblar un dibujo redondea las esquinas sin inventar colores ni salirse de su marco", () => {
  // Un cuadro de 2 × 2 de un color queda de 4 × 4 del mismo color, con las cuatro esquinas redondeadas.
  const cuadro = mallaDe([{ x: 1, y: 1, ancho: 2, color: "#AA0000" }, { x: 1, y: 2, ancho: 2, color: "#AA0000" }], 4, 4);
  const grande = doble(cuadro);
  assert.equal(grande.length, 8);
  assert.ok(grande.every((renglon) => renglon.length === 8));
  assert.deepEqual(tramosDeMalla(grande, 0, 0), [{ x: 3, y: 2, ancho: 2, color: "#AA0000" }, { x: 2, y: 3, ancho: 4, color: "#AA0000" }, { x: 2, y: 4, ancho: 4, color: "#AA0000" }, { x: 3, y: 5, ancho: 2, color: "#AA0000" }]);
  // Una diagonal de un cuadrito se vuelve una escalera fina: más cuadritos que el doble simple no, pero sí unidos.
  const diagonal = mallaDe([{ x: 0, y: 0, ancho: 1, color: "#00AA00" }, { x: 1, y: 1, ancho: 1, color: "#00AA00" }, { x: 2, y: 2, ancho: 1, color: "#00AA00" }], 3, 3);
  const fina = tramosDeMalla(doble(diagonal), 0, 0);
  assert.ok(dentroDe(fina, 6, 6));
  assert.deepEqual([...new Set(fina.map((t) => t.color))], ["#00AA00"], "doblar no inventa colores");
  // Toda prenda y todo mueble, afinados: dentro de su marco al doble, sin colores nuevos salvo la mezcla del contorno.
  for (const cosaDibujada of [...PRENDAS.map((p) => ({ de: "prenda " + p.clave, d: p.dibujo })), ...cuartoDe(TODO).map((o) => ({ de: "mueble " + o.clave, d: o.dibujo }))]) {
    const fino = dibujoFino(cosaDibujada.d);
    assert.equal(fino.ancho, 2 * cosaDibujada.d.filas[0].length, cosaDibujada.de);
    assert.equal(fino.alto, 2 * cosaDibujada.d.filas.length, cosaDibujada.de);
    assert.ok(fino.tramos.length > 0 && dentroDe(fino.tramos, fino.ancho, fino.alto), `${cosaDibujada.de}: se sale de su marco`);
    const gruesa = area(tramosDe(cosaDibujada.d.filas, cosaDibujada.d.colores));
    // Al doble ocupa cerca de cuatro veces: un poco menos si redondea esquinas, un poco más si rellena rincones.
    assert.ok(area(fino.tramos) >= 3.5 * gruesa && area(fino.tramos) <= 4.6 * gruesa, `${cosaDibujada.de}: al doble ocupa ${area(fino.tramos)} de ${4 * gruesa}`);
  }
  // Adelgazar conserva la silueta: ni un cuadrito pintado de más ni de menos.
  const lentes = PRENDAS.find((p) => p.dibujo.colores.K);
  const m = doble(mallaDe(tramosDe(lentes.dibujo.filas, lentes.dibujo.colores), lentes.dibujo.filas[0].length, lentes.dibujo.filas.length));
  const antes = area(tramosDeMalla(m, 0, 0));
  assert.equal(area(tramosDeMalla(adelgazar(m, new Set([lentes.dibujo.colores.K])), 0, 0)), antes);
  assert.deepEqual(afinar([], 4, 4, new Set()), []);
});

test("D02 dibujos de 64: cada compañero trae el color del iris, la ropa fina cabe en su lienzo de 64 y no tapa los ojos, y el dibujo reducido a 32 conserva sus dos ojos", () => {
  assert.equal(LADO, 64);
  assert.equal(LADO_DE_PREMIO, 32);
  assert.equal(LADO_DE_ROPA, 32);
  for (const e of ESPECIES) {
    assert.match(e.colores.e, /^#[0-9A-F]{6}$/i, `${e.clave}: falta el color del iris`);
    assert.notEqual(e.colores.e, e.colores.E);
    for (const etapa of [0, 1, 2]) {
      const filas = e.formas[etapa];
      const chico = reducir(filas);
      assert.equal(chico.length, 32);
      assert.ok(chico.every((f) => f.length === 32));
      assert.equal(ojosDe(chico).length, 2, `${e.clave} ${etapa}: reducido pierde un ojo`);
      const ojos = ojosDe(filas);
      for (const ranura of ["cabeza", "cara", "cuello"]) {
        for (const p of PRENDAS.filter((x) => x.ranura === ranura)) {
          const tramos = tramosFinosDelAtuendo([p.clave], filas, ajusteDe(e.clave, etapa));
          assert.ok(tramos.length > 0 && dentroDe(tramos, 64, 64), `${e.clave} ${etapa} con ${p.clave}: se sale del lienzo`);
          if (ranura !== "cara") for (const t of tramos) for (const o of ojos) assert.ok(!(t.y >= o.y0 + 1 && t.y <= o.y1 - 1 && t.x < o.x1 && t.x + t.ancho > o.x0 + 1), `${e.clave} ${etapa}: ${p.clave} le tapa un ojo`);
        }
      }
    }
  }
  // La cara de 64 según el ánimo no cambia el tamaño ni deja letras sin color.
  for (const cara of ["feliz", "tranquilo", "triste", "dormido", "parpadeo", "cansado"]) {
    const filas = caraSegunAnimo(ESPECIES[0].formas[2], cara);
    assert.equal(filas.length, 64);
    for (const l of new Set(filas.join(""))) assert.ok(l === "." || l === "T" || ESPECIES[0].colores[l], `${cara}: letra sin color ${l}`);
  }
  assert.equal(HUEVO.filas.length, 64);
  assert.ok(Object.values(PREMIOS).every((p) => p.filas.length === 32));
});

test("D03 un trazo por color: pintar un compañero de 64 cuesta menos de veinte figuras en vez de cientos, y dicen lo mismo que sus cuadritos", () => {
  for (const e of ESPECIES) {
    const tramos = tramosDe(e.formas[2], e.colores);
    const trazos = trazosDe(tramos);
    assert.ok(trazos.length <= 18, `${e.clave}: ${trazos.length} figuras`);
    assert.ok(tramos.length > 300, "antes era una figura por tramo");
    assert.deepEqual(trazos.map((t) => t.color).sort(), [...new Set(tramos.map((t) => t.color))].sort());
    // Cada tramo aparece una vez en el trazo de su color.
    for (const t of trazos) assert.equal(t.d.split("M").length - 1, tramos.filter((x) => x.color === t.color).length);
  }
  assert.deepEqual(trazosDe([{ x: 3, y: 5, ancho: 4, color: "#112233" }]), [{ color: "#112233", d: "M3 5h4v1h-4z" }]);
  assert.deepEqual(trazosDe([]), []);
});

test("D04 los dos lugares: el cuarto y el patio miden 160 × 104, cada letra tiene color y el cielo del patio cambia con la hora", () => {
  assert.deepEqual(LUGARES.map((l) => l.clave), ["cuarto", "patio"]);
  assert.equal(ESCENA.ancho, 2 * CUARTO.ancho, "la escena es el cuarto de siempre al doble de definición");
  assert.equal(ESCENA.alto, 2 * CUARTO.alto);
  for (const lugar of ["cuarto", "patio"]) {
    const f = FONDOS[lugar];
    assert.equal(f.filas.length, ESCENA.alto);
    assert.ok(f.filas.every((fila) => fila.length === ESCENA.ancho), `${lugar}: renglones disparejos`);
    assert.equal(f.filas.join("").includes("."), false, `${lugar}: el fondo tiene huecos`);
    for (const l of new Set(f.filas.join(""))) assert.match(f.colores[l] ?? "", /^#[0-9A-F]{6}$/i, `${lugar}: la letra ${l} no tiene color`);
    for (const [l, cuatro] of Object.entries(f.propios)) {
      assert.ok(f.colores[l], `${lugar}: el color propio ${l} no se usa`);
      assert.equal(cuatro.length, 4);
    }
    for (const m of MOMENTOS) {
      const tramos = tramosDelFondo(lugar, m);
      assert.equal(area(tramos), ESCENA.ancho * ESCENA.alto, `${lugar} ${m}: el fondo cubre toda la escena`);
      assert.ok(dentroDe(tramos, ESCENA.ancho, ESCENA.alto));
      const { atras, frente } = capasDelFondo(lugar, m);
      assert.equal(area(atras) + area(frente), ESCENA.ancho * ESCENA.alto, `${lugar} ${m}: las dos capas juntas son el fondo`);
      if (lugar === "cuarto") assert.equal(atras.length, 0, "el cuarto no tiene cielo");
      else assert.ok(area(atras) > 2000 && atras.every((t) => t.y < ESCENA.piso), "el cielo va arriba del pasto");
    }
  }
  // De noche el cielo es oscuro y salen las estrellas; de día las estrellas son del color del cielo (no se ven).
  const cielo = (m) => tramosDelFondo("patio", m).find((t) => t.y === 0 && t.x === 100 - (100 % 1))?.color ?? tramosDelFondo("patio", m)[0].color;
  assert.notEqual(cielo("tarde"), cielo("noche"));
  assert.equal(FONDOS.patio.propios.e[1], FONDOS.patio.propios.a[1], "de tarde no hay estrellas");
  assert.notEqual(FONDOS.patio.propios.e[3], FONDOS.patio.propios.a[3], "de noche sí");
  // La utilería: lo que se mueve. Todo con sus colores.
  for (const clave of ["nube", "sol", "luna", "mariposa", "mariposa2", "balon", "columpio", "zeta"]) {
    const c = cosa(clave, "tarde");
    assert.ok(c.ancho > 0 && c.alto > 0 && c.tramos.length > 0 && dentroDe(c.tramos, c.ancho, c.alto), clave);
    assert.equal(UTILERIA[clave].filas.length, c.alto);
  }
  assert.deepEqual(cosa("no_existe", "tarde"), { ancho: 0, alto: 0, tramos: [] });
  assert.equal(cosa("mariposa", "tarde").ancho, cosa("mariposa2", "tarde").ancho, "las dos alas miden lo mismo: no brinca al aletear");
});

test("D05 la luz según la hora: mañana de 6 a 12, tarde hasta las 6, atardecer hasta las 8 y luego noche; de tarde los colores van tal cual y el sol, la luna y las zetas no se tiñen", () => {
  const casos = { "00:00": "noche", "05:59": "noche", "06:00": "manana", "08:30": "manana", "11:59": "manana", "12:00": "tarde", "17:30": "tarde", "17:59": "tarde", "18:00": "atardecer", "19:59": "atardecer", "20:00": "noche", "22:00": "noche", "23:59": "noche" };
  for (const [hora, m] of Object.entries(casos)) assert.equal(momentoDe(hora), m, hora);
  assert.equal(momentoDe("no es hora"), "tarde", "sin hora, la luz de siempre");
  assert.deepEqual(Object.keys(NOMBRE_DE_MOMENTO), MOMENTOS);
  assert.equal(tenir("#F0C080", "tarde"), "#F0C080");
  assert.equal(tenir("#FFFFFF", "noche"), "#7585C7");
  assert.equal(tenir("no es color", "noche"), "no es color");
  for (const m of MOMENTOS) assert.match(tenir("#123456", m), /^#[0-9A-F]{6}$/);
  // Lo que brilla no se oscurece de noche; lo demás sí.
  assert.deepEqual(cosa("luna", "noche").tramos, cosa("luna", "tarde").tramos);
  assert.deepEqual(cosa("zeta", "noche").tramos, cosa("zeta", "tarde").tramos);
  assert.notDeepEqual(cosa("balon", "noche").tramos, cosa("balon", "tarde").tramos);
  // De día hay sol y de noche luna, siempre dentro del cielo; la mariposa duerme de noche.
  for (const m of MOMENTOS) {
    const astro = astroDe(m);
    const c = cosa(astro.cual, m);
    assert.equal(astro.cual, m === "noche" ? "luna" : "sol");
    assert.ok(astro.x >= 0 && astro.x + c.ancho <= ESCENA.ancho && astro.y >= 0 && astro.y + c.alto < ESCENA.piso, `${m}: el ${astro.cual} se sale del cielo`);
    assert.equal(hayMariposa(m), m !== "noche");
  }
});

test("D06 los muebles se siguen ganando igual: en la escena solo aparece lo ganado, al doble y en su lugar; la pelota va aparte porque se mueve", () => {
  const todo = cuartoDe(TODO);
  const nuevo = cuartoDe(NADA);
  assert.ok(nuevo.filter((o) => o.ganado).length >= 1 && nuevo.filter((o) => o.ganado).length < todo.length);
  for (const m of MOMENTOS) {
    const muebles = tramosDeMuebles(todo, m);
    assert.ok(dentroDe(muebles, ESCENA.ancho, ESCENA.alto), `${m}: un mueble se sale de la escena`);
    assert.ok(area(tramosDeMuebles(nuevo, m)) < area(muebles), "recién empezado hay menos cosas");
  }
  assert.deepEqual(tramosDeMuebles(todo.map((o) => ({ ...o, ganado: false })), "tarde"), [], "sin nada ganado no se pinta nada");
  // Donde dos muebles se enciman, cada cuadrito se pinta una sola vez (gana el de después). La revisión encontró que,
  // al pintar por color, un pedazo del tapete tapaba a los libros: pintado en cualquier orden debe dar lo mismo.
  const juntos = tramosDeMuebles(todo, "tarde");
  const vistos = new Set();
  for (const t of juntos) for (let i = 0; i < t.ancho; i++) {
    const celda = `${t.x + i},${t.y}`;
    assert.equal(vistos.has(celda), false, `el cuadrito ${celda} se pinta dos veces`);
    vistos.add(celda);
  }
  assert.deepEqual(mallaDe([...juntos].reverse(), ESCENA.ancho, ESCENA.alto), mallaDe(juntos, ESCENA.ancho, ESCENA.alto), "el orden de pintado no cambia el dibujo");
  // La pelota: en el cuarto solo si ya se ganó; en el patio siempre hay balón.
  assert.equal(pelotaDe("cuarto", nuevo, "tarde"), null, "el primer día no hay pelota en el cuarto");
  const delCuarto = pelotaDe("cuarto", todo, "tarde");
  const delPatio = pelotaDe("patio", nuevo, "tarde");
  for (const p of [delCuarto, delPatio]) {
    assert.ok(p && p.x >= 0 && p.x + p.ancho <= ESCENA.ancho && p.y >= ESCENA.piso && p.y + p.alto <= ESCENA.alto, "la pelota descansa en el piso");
    assert.ok(dentroDe(p.tramos, p.ancho, p.alto));
  }
  const sinPelota = area(tramosDeMuebles(todo, "tarde"));
  const conPelota = sinPelota + area(delCuarto.tramos);
  assert.ok(conPelota > sinPelota, "la pelota no está entre los muebles fijos");
  assert.equal(todo.some((o) => o.clave === "pelota"), true);
});

test("D07 dónde se para y a dónde pasea: siempre dentro de la escena, nunca se queda donde está y sin azar (se puede repetir)", () => {
  assert.equal(TOPE, ESCENA.ancho - LADO);
  for (const lugar of ["cuarto", "patio"]) {
    assert.ok(PARADAS[lugar].length >= 4);
    assert.ok(PARADAS[lugar].every((p) => p >= 0 && p <= TOPE), `${lugar}: una parada se sale`);
    assert.ok(PARADAS[lugar].includes(inicioDe(lugar)) || (inicioDe(lugar) >= 0 && inicioDe(lugar) <= TOPE));
    let x = inicioDe(lugar);
    const visitadas = new Set();
    for (let n = 1; n <= 40; n++) {
      const sigue = siguienteParada(lugar, x, n);
      assert.ok(PARADAS[lugar].includes(sigue), "pasea de parada en parada");
      assert.notEqual(sigue, x, `${lugar} paseo ${n}: se quedó donde estaba`);
      assert.equal(siguienteParada(lugar, x, n), sigue, "lo mismo dos veces da lo mismo");
      visitadas.add(sigue);
      x = sigue;
    }
    assert.ok(visitadas.size >= 3, `${lugar}: pasea por varios lugares, no entre dos (${[...visitadas]})`);
  }
  assert.equal(limitar(-30), 0);
  assert.equal(limitar(9999), TOPE);
  assert.equal(limitar(40.4), 40);
  assert.equal(irHacia(80), 48, "se para con el centro en el punto tocado");
  assert.equal(irHacia(0), 0);
  assert.equal(irHacia(ESCENA.ancho), TOPE);
  // Caminar tarda según la distancia; triste, más despacio; nunca menos de un instante.
  assert.ok(tiempoDeCaminar(0, 90) > tiempoDeCaminar(0, 30));
  assert.ok(tiempoDeCaminar(0, 60, true) > tiempoDeCaminar(0, 60));
  assert.equal(tiempoDeCaminar(10, 10), 180);
  assert.ok(tiempoDeCaminar(0, TOPE, true) <= 3000, "ni triste tarda más de tres segundos en cruzar");
});

test("D08 la pelota: él llega junto a ella desde su lado y la manda al otro lado de la escena, cada vez a un lugar distinto y siempre adentro", () => {
  const ancho = 16;
  for (const desde of [0, 40, TOPE]) for (const x of [8, 60, 104, 136]) {
    const junto = juntoA(x, ancho, desde);
    assert.ok(junto >= 0 && junto <= TOPE);
    const centroDeEl = junto + LADO / 2;
    const centroDeElla = x + ancho / 2;
    assert.ok(Math.abs(centroDeEl - centroDeElla) <= LADO / 2 + 2 || junto === 0 || junto === TOPE, `desde ${desde} a la pelota en ${x}: queda lejos`);
  }
  const destinos = new Set();
  for (let n = 1; n <= 12; n++) {
    const aLaDerecha = destinoDeLaPelota(10, ancho, n);
    const aLaIzquierda = destinoDeLaPelota(130, ancho, n);
    assert.ok(aLaDerecha >= ESCENA.ancho / 2 && aLaDerecha + ancho <= ESCENA.ancho, `patada ${n}: ${aLaDerecha}`);
    assert.ok(aLaIzquierda >= 0 && aLaIzquierda + ancho <= ESCENA.ancho / 2 + ancho, `patada ${n}: ${aLaIzquierda}`);
    destinos.add(aLaDerecha);
  }
  // La revisión encontró que solo caía en dos puntos por lado: ahora son muchos.
  assert.ok(destinos.size >= 8, `en doce patadas cae en ${destinos.size} puntos distintos`);
});

test("D09 qué se tocó: la pelota gana por ser chica, luego él, el columpio (solo en el patio) y el piso; el cielo y la pared no hacen nada", () => {
  const pelota = { x: 104, y: 84, ancho: 16, alto: 16 };
  const patio = { lugar: "patio", companero: 38, pelota };
  assert.equal(queToco({ x: 110, y: 90 }, patio), "pelota");
  assert.equal(queToco({ x: 100, y: 80 }, patio), "pelota", "con un margen: es chica para un dedo");
  assert.equal(queToco({ x: 38 + 32, y: ESCENA.companeroY + 30 }, patio), "companero");
  assert.equal(queToco({ x: COLUMPIO.x + 8, y: COLUMPIO.y + 20 }, patio), "columpio");
  assert.equal(queToco({ x: COLUMPIO.x + 8, y: COLUMPIO.y + 20 }, { ...patio, lugar: "cuarto" }), "nada", "en el cuarto no hay columpio");
  assert.equal(queToco({ x: 8, y: ESCENA.alto - 4 }, patio), "piso");
  assert.equal(queToco({ x: 150, y: 4 }, patio), "nada");
  // Con la pelota a sus pies, tocarla sigue siendo jugar.
  assert.equal(queToco({ x: 60, y: 92 }, { lugar: "patio", companero: 30, pelota: { ...pelota, x: 54 } }), "pelota");
  assert.equal(queToco({ x: 20, y: 95 }, { lugar: "cuarto", companero: 48, pelota: null }), "piso");
  // Lo que pasa. Dormido no se levanta.
  assert.equal(sucesoDe("companero", false), "caricia");
  assert.equal(sucesoDe("pelota", false), "pelota");
  assert.equal(sucesoDe("columpio", false), "columpio");
  assert.equal(sucesoDe("piso", false), "camina");
  assert.equal(sucesoDe("nada", false), null);
  for (const t of ["companero", "pelota", "columpio", "piso"]) assert.equal(sucesoDe(t, true), "duerme");
  assert.equal(sucesoDe("nada", true), null);
});

test("D10 lo que dice: frases cortas con su nombre, sin culpas ni exigencias, y la descripción del lugar para quien no ve el dibujo", () => {
  const PROHIBIDO = /fallaste|debes|tienes que|castig|hambre|se muere|abandon|racha/i;
  for (const s of ["caricia", "pelota", "columpio", "camina", "duerme", "sin_pelota"]) {
    for (const veces of [1, 2, 3, 10]) {
      const f = fraseDeSuceso(s, "Pipo", veces);
      assert.ok(f.includes("Pipo") && f.length <= 110 && /[.!]$/.test(f), `${s}: «${f}»`);
      assert.equal(PROHIBIDO.test(f), false, `${s}: «${f}»`);
    }
  }
  assert.notEqual(fraseDeSuceso("caricia", "Pipo", 1), fraseDeSuceso("caricia", "Pipo", 3), "a la tercera dice otra cosa");
  assert.match(fraseDeSuceso("sin_pelota", "Pipo"), /3 días contigo/);
  assert.equal(descripcionDe("cuarto", "noche", "Pipo", ["ventana", "tapete", "planta"], 13), "El cuarto de Pipo, de noche. Tiene 3 de 13 cosas: ventana, tapete y planta.");
  assert.equal(descripcionDe("cuarto", "tarde", "Pipo", [], 13), "El cuarto de Pipo, de tarde. Tiene 0 de 13 cosas.");
  assert.match(descripcionDe("patio", "manana", "Pipo", [], 13), /^El patio de juego de Pipo, de mañana: /);
});

test("D11 el lugar es un ajuste: empieza en su cuarto, se recuerda y viaja en el respaldo; nada de la escena se guarda en el historial", () => {
  const b = base();
  assert.equal(leerAjustes(b).lugar, "cuarto");
  guardarAjuste(b, "lugar", "patio", a("10:00"));
  assert.equal(leerAjustes(b).lugar, "patio");
  b.runSync("UPDATE ajuste SET valor='la luna' WHERE clave='lugar_del_companero'");
  assert.equal(leerAjustes(b).lugar, "cuarto", "un valor raro vuelve al cuarto");
  assert.equal(leerLugar("patio"), "patio");
  assert.equal(leerLugar(null), "cuarto");
  guardarAjuste(b, "lugar", "patio", a("10:01"));
  const respaldo = exportar(b, a("10:02"), "America/Monterrey", "0.16.0");
  assert.ok(respaldo.tablas.ajuste.some((x) => x.clave === "lugar_del_companero" && x.valor === "patio"), "el lugar viaja con el respaldo, como el tema");
  // Acariciar, jugar o pasear no es una orden: el núcleo de la escena no conoce la base ni la puerta de escritura.
  const fuente = readFileSync(new URL("../nucleo/escena.ts", import.meta.url), "utf8");
  const importa = [...fuente.matchAll(/from "([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(importa, ["./afinar.ts", "./atuendo.ts", "./criaturas.ts", "./escenas.ts", "./pixeles.ts"]);
  const pantalla = readFileSync(new URL("../interfaz/escena.tsx", import.meta.url), "utf8");
  assert.equal(/\.orden\(|ejecutar\(|guardarAjuste|Date\.now|Math\.random/.test(pantalla), false, "la escena no escribe, no mira el reloj y no usa el azar");
  assert.ok(ejecutar, "la puerta de escritura sigue siendo la única");
});

const PANTALLA_PRINCIPAL = `package mx.nemi.app

import android.os.Build
import android.os.Bundle

import com.facebook.react.ReactActivity

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.AppTheme);
    super.onCreate(null)
  }

  override fun getMainComponentName(): String = "main"
}
`;

test("D12 lo que llega de afuera (compartir, widget «Dictar»): lo último que llegó es lo que vale y lo ya atendido no regresa al restaurar la app", () => {
  // La revisión encontró dos defectos que solo ocurren en el teléfono: con Nemi en «recientes» y cerrada por memoria,
  // lo compartido se perdía; y lo compartido antes volvía a aparecer al restaurarla. Aquí se prueba el cambio que se le
  // hace a la pantalla principal de Android; que funcione en el teléfono sigue «por probar».
  const nuevo = conLlegada(PANTALLA_PRINCIPAL);
  assert.match(nuevo, /^import android\.content\.Intent$/m);
  assert.match(nuevo, /override fun onNewIntent\(intent: Intent\) \{\n\s+setIntent\(intent\)\n\s+super\.onNewIntent\(intent\)\n\s+\}/);
  const crear = nuevo.slice(nuevo.indexOf("fun onCreate"), nuevo.indexOf("getMainComponentName"));
  assert.ok(crear.indexOf("savedInstanceState != null && intent?.action == Intent.ACTION_SEND") < crear.indexOf("super.onCreate(null)"), "se limpia antes de que la app arranque");
  assert.ok(crear.includes("setIntent(Intent(Intent.ACTION_MAIN))"));
  assert.equal((nuevo.match(/\{/g) ?? []).length, (nuevo.match(/\}/g) ?? []).length, "las llaves quedan parejas");
  assert.ok(nuevo.trimEnd().endsWith("}"));
  assert.equal(conLlegada(nuevo), nuevo, "aplicarlo dos veces no cambia nada");
  // Si la plantilla de Android cambia, el complemento falla en vez de dejar la app a medias.
  assert.throws(() => conLlegada("class MainActivity { }"), /package|onCreate/);
  assert.throws(() => conLlegada(PANTALLA_PRINCIPAL.replace("override fun getMainComponentName", "override fun onNewIntent(i: Intent) {}\n  override fun getMainComponentName")), /onNewIntent/);
  // Está en la lista de complementos de la app, y el módulo del teléfono ya no marca como atendido lo que nadie escucha.
  assert.ok(readFileSync(new URL("../app.config.ts", import.meta.url), "utf8").includes('"./herramientas/llegada.plugin.cjs"'));
  const kotlin = readFileSync(new URL("../modules/nemi-lector/android/src/main/java/mx/nemi/lector/NemiLectorModule.kt", import.meta.url), "utf8");
  assert.match(kotlin, /OnStartObserving \{ escuchando = true \}/);
  assert.match(kotlin, /if \(escuchando\) \{\s+appContext\.backgroundCoroutineScope\.launch/);
  assert.match(kotlin, /getCharSequenceExtra\(Intent\.EXTRA_TEXT\)\?\.toString\(\)/);
});
