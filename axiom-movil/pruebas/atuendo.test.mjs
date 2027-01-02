// La ropa del compañero, su cuarto y los «días contigo» (0.12.0): nucleo/atuendo.ts. Regla pura; solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ESPECIES, LADO as LADO_DEL_DIBUJO } from "../nucleo/criaturas.ts";
import { ojosDe, reducir } from "../nucleo/pixeles.ts";
import {
  CUARTO,
  NOMBRE_DE_RANURA,
  PRENDAS,
  RANURAS,
  ajusteDe,
  alternarPrenda,
  comoSeGana,
  cuartoDe,
  diasContigo,
  escribirAtuendo,
  leerAtuendo,
  llevaEnLaCabeza,
  loQueFalta,
  loQueSigue,
  lugarDePrenda,
  prendaDe,
  prendasGanadas,
  prendasPuestas,
  tramosDelAtuendo,
  tramosDelCuarto,
  LADO_DE_ROPA,
} from "../nucleo/atuendo.ts";

// Desde la 0.16.0 los compañeros miden 64 × 64. La ropa y el cuarto siguen sus reglas de siempre en la rejilla de 32:
// el dibujo se reduce a la mitad para acomodarla (nucleo/pixeles.ts → reducir) y luego se dibuja al doble.
const LADO = LADO_DE_ROPA;
assert.equal(LADO_DEL_DIBUJO, 2 * LADO_DE_ROPA);

const NADA = { nivel: 1, retos: 0, dias: 1, logros: 0 };
const TODO = { nivel: 99, retos: 99, dias: 999, logros: 99 };
const COLOR = /^#[0-9A-F]{6}$/;
/** Las 30 combinaciones de especie y etapa. */
const FORMAS = ESPECIES.flatMap((e) => [0, 1, 2].map((etapa) => ({ e, etapa, filas: reducir(e.formas[etapa]), ajuste: ajusteDe(e.clave, etapa), de: `${e.clave} ${["cría", "joven", "grande"][etapa]}` })));
const deRanura = (r) => PRENDAS.filter((p) => p.ranura === r);

/** Un dibujo bien hecho: renglones del mismo largo y cada letra con su color. */
function dibujoSano(d, de) {
  assert.ok(d.filas.length > 0, `${de}: sin renglones`);
  const ancho = d.filas[0].length;
  assert.ok(ancho > 0, `${de}: renglón vacío`);
  for (const f of d.filas) assert.equal(f.length, ancho, `${de}: «${f}» no mide ${ancho}`);
  for (const [letra, c] of Object.entries(d.colores)) assert.match(c, COLOR, `${de}: el color de ${letra} es «${c}»`);
  for (const letra of new Set(d.filas.join(""))) if (letra !== ".") assert.ok(d.colores[letra], `${de}: la letra ${letra} no tiene color`);
  assert.ok(d.filas.some((f) => /[^.]/.test(f)), `${de}: dibujo en blanco`);
}

test("V01 el catálogo de prendas es coherente: claves únicas, ranuras válidas, dibujos rectangulares y colores válidos", () => {
  assert.ok(PRENDAS.length >= 12, `hay ${PRENDAS.length} prendas`);
  assert.equal(new Set(PRENDAS.map((p) => p.clave)).size, PRENDAS.length, "hay claves repetidas");
  assert.equal(new Set(PRENDAS.map((p) => p.nombre)).size, PRENDAS.length, "hay nombres repetidos");
  assert.deepEqual([...RANURAS], ["cabeza", "ojos", "cuello"]);
  for (const r of RANURAS) {
    assert.ok(NOMBRE_DE_RANURA[r], `la ranura ${r} no tiene nombre`);
    assert.ok(deRanura(r).length >= 2, `la ranura ${r} tiene menos de dos prendas`);
  }
  for (const p of PRENDAS) {
    assert.match(p.clave, /^[a-z]+$/, `clave «${p.clave}»`);
    assert.ok(RANURAS.includes(p.ranura), `${p.clave}: ranura «${p.ranura}»`);
    assert.ok(p.nombre.length >= 3 && p.nombre.length <= 20, `${p.clave}: nombre «${p.nombre}»`);
    dibujoSano(p.dibujo, p.clave);
    assert.ok(p.dibujo.filas.length <= 16 && p.dibujo.filas[0].length <= 16, `${p.clave}: no cabe en el ropero`);
    assert.ok(["nivel", "retos", "dias", "logros"].includes(p.pide.que) && Number.isInteger(p.pide.cuanto) && p.pide.cuanto >= 1, `${p.clave}: requisito raro`);
    assert.equal(p.como, comoSeGana(p.pide));
    assert.equal(prendaDe(p.clave), p);
  }
  assert.equal(prendaDe("no_existe"), null);
});

test("V02 toda prenda cabe en el lienzo de 32 × 32 en las 30 combinaciones de especie y etapa", () => {
  assert.equal(FORMAS.length, 30);
  for (const { filas, ajuste, de } of FORMAS) {
    assert.ok(ajuste, `${de}: no tiene ajuste fino`);
    for (const p of PRENDAS) {
      const l = lugarDePrenda(p, filas, ajuste);
      assert.ok(l, `${de}: ${p.clave} no tiene lugar`);
      const ancho = l.filas[0].length;
      for (const f of l.filas) assert.equal(f.length, ancho, `${de}: ${p.clave} quedó chueca`);
      assert.ok(Number.isInteger(l.x) && Number.isInteger(l.y), `${de}: ${p.clave} cae entre cuadritos`);
      assert.ok(l.x >= 0 && l.y >= 0, `${de}: ${p.clave} queda en negativo (${l.x}, ${l.y})`);
      assert.ok(l.x + ancho <= LADO && l.y + l.filas.length <= LADO, `${de}: ${p.clave} se sale (${l.x}+${ancho}, ${l.y}+${l.filas.length})`);
      for (const letra of new Set(l.filas.join(""))) if (letra !== ".") assert.ok(p.dibujo.colores[letra], `${de}: ${p.clave} usa ${letra} sin color`);
    }
  }
});

test("V03 lo de los ojos cae sobre los ojos: los lentes de marco y el antifaz los dejan ver; los de sol los tapan", () => {
  for (const { filas, ajuste, de } of FORMAS) {
    const ojos = ojosDe(filas);
    assert.ok(ojos.length >= 2, `${de}: no tiene dos ojos`);
    for (const p of deRanura("ojos")) {
      const l = lugarDePrenda(p, filas, ajuste);
      const en = (x, y) => l.filas[y - l.y]?.[x - l.x] ?? ".";
      for (const o of [ojos[0], ojos[ojos.length - 1]]) {
        assert.ok(l.x <= o.x0 && l.x + l.filas[0].length > o.x1 && l.y <= o.y0 && l.y + l.filas.length > o.y1, `${de}: ${p.clave} no cubre el ojo`);
        let tapados = 0;
        let total = 0;
        for (let y = o.y0; y <= o.y1; y++)
          for (let x = o.x0; x <= o.x1; x++) {
            total++;
            if (en(x, y) !== ".") tapados++;
          }
        if (p.clave === "sol") assert.equal(tapados, total, `${de}: los lentes de sol dejan ver el ojo`);
        else assert.equal(tapados, 0, `${de}: ${p.clave} tapa el ojo`);
        // Y alrededor del ojo sí hay prenda: arriba y abajo de su caja.
        assert.notEqual(en(o.x0, o.y0 - 1), ".", `${de}: ${p.clave} no rodea el ojo por arriba`);
        assert.notEqual(en(o.x0, o.y1 + 1), ".", `${de}: ${p.clave} no rodea el ojo por abajo`);
      }
    }
  }
});

test("V04 lo de la cabeza queda arriba de los ojos y lo del cuello debajo, sobre el cuerpo y sin tapar la cara", () => {
  for (const { filas, ajuste, de } of FORMAS) {
    const ojos = ojosDe(filas);
    const arriba = Math.min(...ojos.map((o) => o.y0));
    const abajo = Math.max(...ojos.map((o) => o.y1));
    const centro = (ojos[0].x0 + ojos[ojos.length - 1].x1 + 1) / 2;
    for (const p of deRanura("cabeza")) {
      const l = lugarDePrenda(p, filas, ajuste);
      assert.ok(l.y + l.filas.length <= arriba, `${de}: ${p.clave} le tapa los ojos`);
      assert.ok(l.x <= centro && l.x + l.filas[0].length >= centro, `${de}: ${p.clave} no queda sobre la cabeza`);
      // No flota: alguno de sus dos renglones de abajo se apoya en el personaje.
      const toca = l.filas.slice(-2).some((f, j) => [...f].some((c, i) => c !== "." && filas[l.y + l.filas.length - 2 + j][l.x + i] !== "."));
      assert.ok(toca, `${de}: ${p.clave} flota`);
    }
    for (const p of deRanura("cuello")) {
      const l = lugarDePrenda(p, filas, ajuste);
      assert.ok(l.y > abajo + 1, `${de}: ${p.clave} le tapa la cara (renglón ${l.y}, ojos hasta ${abajo})`);
      let sobre = 0;
      let total = 0;
      l.filas.forEach((f, j) =>
        [...f].forEach((c, i) => {
          if (c === ".") return;
          total++;
          if (filas[l.y + j][l.x + i] !== ".") sobre++;
        }),
      );
      assert.ok(sobre / total >= 0.6, `${de}: ${p.clave} queda en el aire (${sobre} de ${total})`);
    }
  }
});

test("V05 sin ajuste fino (un dibujo que no está en la tabla) la regla general también acomoda todo dentro del lienzo", () => {
  assert.equal(ajusteDe("dragon", 0), null);
  for (const { filas, de } of FORMAS)
    for (const p of PRENDAS) {
      const l = lugarDePrenda(p, filas);
      assert.ok(l && l.x >= 0 && l.y >= 0 && l.x + l.filas[0].length <= LADO && l.y + l.filas.length <= LADO, `${de}: ${p.clave} se sale sin ajuste`);
    }
  assert.equal(lugarDePrenda(PRENDAS[0], []), null, "sin dibujo no hay lugar");
  // Un dibujo sin ojos: los lentes no se ponen; lo demás no truena.
  const liso = Array.from({ length: 32 }, (_, y) => (y > 10 ? ".".repeat(8) + "A".repeat(16) + ".".repeat(8) : ".".repeat(32)));
  assert.equal(lugarDePrenda(prendaDe("lentes"), liso), null);
  for (const clave of ["gorra", "paliacate"]) assert.ok(lugarDePrenda(prendaDe(clave), liso));
});

test("V06 leerAtuendo aguanta basura: JSON roto, cosas que no son prendas y prendas en la ranura equivocada", () => {
  for (const basura of ["", "{", "null", "[]", "7", '"gorra"', "[\"gorra\"]", "{\"cabeza\":7}", "{\"cabeza\":null}", "{\"sombrero\":\"gorra\"}"]) assert.deepEqual(leerAtuendo(basura), {}, `con «${basura}»`);
  assert.deepEqual(leerAtuendo('{"cabeza":"gorra","ojos":"lentes","cuello":"paliacate"}'), { cabeza: "gorra", ojos: "lentes", cuello: "paliacate" });
  assert.deepEqual(leerAtuendo('{"cabeza":"lentes","ojos":"lentes"}'), { ojos: "lentes" }, "unos lentes no van en la cabeza");
  assert.deepEqual(leerAtuendo('{"cabeza":"casco","cuello":"bufanda","pies":"tenis"}'), { cuello: "bufanda" }, "lo que no existe se ignora");
  assert.deepEqual(leerAtuendo('{"cabeza":"Gorra"}'), {}, "las claves son exactas");
});

test("V07 escribirAtuendo: vacío si no lleva nada, siempre en el mismo orden y sin basura; ida y vuelta", () => {
  assert.equal(escribirAtuendo({}), "");
  assert.equal(escribirAtuendo({ cuello: "bufanda", cabeza: "gorra" }), '{"cabeza":"gorra","cuello":"bufanda"}');
  assert.equal(escribirAtuendo({ cabeza: "lentes", ojos: "casco" }), "", "lo que no corresponde no se guarda");
  for (const a of [{}, { cabeza: "boina" }, { ojos: "sol", cuello: "collar" }, { cabeza: "flor", ojos: "antifaz", cuello: "corbata" }]) assert.deepEqual(leerAtuendo(escribirAtuendo(a)), a);
});

test("V08 solo se puede poner una prenda ganada; tocarla otra vez la quita; una por ranura", () => {
  const inicio = prendasGanadas(NADA).filter((x) => x.ganada).map((x) => x.prenda.clave);
  assert.ok(inicio.length >= 2 && inicio.length <= 4, `desde el primer día hay ${inicio.length} prendas`);
  assert.ok(inicio.includes("gorra") && inicio.includes("paliacate"));
  const noGanada = PRENDAS.find((p) => !inicio.includes(p.clave));
  assert.deepEqual(alternarPrenda({}, noGanada.clave, NADA), {}, "lo no ganado no se pone");
  assert.deepEqual(alternarPrenda({}, "no_existe", TODO), {}, "lo que no existe no se pone");
  let a = alternarPrenda({}, "gorra", NADA);
  assert.deepEqual(a, { cabeza: "gorra" });
  a = alternarPrenda(a, "paliacate", NADA);
  assert.deepEqual(a, { cabeza: "gorra", cuello: "paliacate" });
  assert.deepEqual(alternarPrenda(a, "gorra", NADA), { cuello: "paliacate" }, "tocarla otra vez la quita");
  assert.deepEqual(alternarPrenda(a, "sombrero", TODO), { cabeza: "sombrero", cuello: "paliacate" }, "una sola en la cabeza");
  assert.deepEqual(a, { cabeza: "gorra", cuello: "paliacate" }, "no cambia el atuendo que recibe");
  // Lo guardado puede traer algo que todavía no se gana (un respaldo de otro teléfono): no se ve puesto.
  const guardado = leerAtuendo('{"cabeza":"boina","ojos":"antifaz","cuello":"paliacate"}');
  assert.deepEqual(prendasPuestas(guardado, NADA), ["paliacate"]);
  assert.deepEqual(prendasPuestas(guardado, TODO), ["boina", "antifaz", "paliacate"]);
  assert.deepEqual(prendasPuestas({}, TODO), []);
  assert.equal(llevaEnLaCabeza(["lentes", "paliacate"]), false);
  assert.equal(llevaEnLaCabeza(["lentes", "gorro"]), true, "con algo en la cabeza no va la corona");
});

test("V09 las prendas llegan poco a poco, dicen cuánto falta con palabras y nunca se pierden cuando los números suben", () => {
  assert.ok(prendasGanadas(TODO).every((x) => x.ganada && x.falta === ""), "con todo logrado, todo es suyo");
  const alMes = prendasGanadas({ nivel: 3, retos: 2, dias: 30, logros: 1 }).filter((x) => x.ganada).length;
  assert.ok(alMes > prendasGanadas(NADA).filter((x) => x.ganada).length && alMes < PRENDAS.length, "al mes hay más que al principio y todavía falta");
  for (const x of prendasGanadas(NADA)) {
    assert.equal(x.ganada, x.falta === "", x.prenda.clave);
    if (!x.ganada) assert.match(x.falta, /^faltan? \d+ (nivel(es)?|retos? semanal(es)?|días? contigo|logros?)$/, `${x.prenda.clave}: «${x.falta}»`);
  }
  assert.equal(loQueFalta({ que: "nivel", cuanto: 3 }, { ...NADA, nivel: 2 }), "falta 1 nivel");
  assert.equal(loQueFalta({ que: "retos", cuanto: 3 }, NADA), "faltan 3 retos semanales");
  assert.equal(loQueFalta({ que: "dias", cuanto: 30 }, { ...NADA, dias: 18 }), "faltan 12 días contigo");
  assert.equal(loQueFalta({ que: "logros", cuanto: 4 }, { ...NADA, logros: 4 }), "");
  assert.equal(comoSeGana({ que: "nivel", cuanto: 3 }), "Llega al nivel 3");
  assert.equal(comoSeGana({ que: "retos", cuanto: 2 }), "Cumple 2 retos semanales");
  assert.equal(comoSeGana({ que: "dias", cuanto: 30 }), "30 días contigo");
  assert.equal(comoSeGana({ que: "dias", cuanto: 1 }), "Desde el primer día");
  // Subir cualquier número nunca quita una prenda.
  let x = { ...NADA };
  let antes = new Set();
  for (let paso = 0; paso < 60; paso++) {
    x = { nivel: x.nivel + (paso % 4 === 0 ? 1 : 0), retos: x.retos + (paso % 5 === 0 ? 1 : 0), dias: x.dias + 2, logros: x.logros + (paso % 7 === 0 ? 1 : 0) };
    const ahora = new Set(prendasGanadas(x).filter((p) => p.ganada).map((p) => p.prenda.clave));
    for (const clave of antes) assert.ok(ahora.has(clave), `se perdió ${clave} en el paso ${paso}`);
    antes = ahora;
  }
  assert.equal(antes.size, PRENDAS.length, "con constancia se gana todo el ropero");
  // Números raros no truenan ni regalan nada.
  assert.ok(prendasGanadas({ nivel: NaN, retos: -3, dias: 0, logros: 1.9 }).every((p) => !p.ganada || p.prenda.pide.cuanto <= 1));
});

test("V10 días contigo: el primer día es el 1, cruza mes y año, y nunca es menor que 1", () => {
  assert.equal(diasContigo("2027-01-04", "2027-01-04"), 1);
  assert.equal(diasContigo("2027-01-04", "2027-01-05"), 2);
  assert.equal(diasContigo("2027-01-04", "2027-01-15"), 12);
  assert.equal(diasContigo("2027-01-31", "2027-02-01"), 2, "cruza el mes");
  assert.equal(diasContigo("2026-12-31", "2027-01-01"), 2, "cruza el año");
  assert.equal(diasContigo("2026-01-04", "2027-01-04"), 366, "un año después");
  assert.equal(diasContigo("2028-02-28", "2028-03-01"), 3, "año bisiesto");
  assert.equal(diasContigo("2027-03-13", "2027-03-15"), 3, "sin horas: el cambio de horario no quita días");
  assert.equal(diasContigo("", "2027-01-04"), 1, "si no se sabe desde cuándo, empieza hoy");
  assert.equal(diasContigo("2027-01-10", "2027-01-04"), 1, "una fecha de mañana no da días negativos");
  for (const mala of ["ayer", "2027-1-4", "04/01/2027", "2027-13-40"]) assert.equal(diasContigo(mala, "2027-01-04"), 1, `con «${mala}»`);
});

test("V11 la ropa puesta se pinta dentro del lienzo, en su lugar y en orden: cuello, ojos y arriba la cabeza", () => {
  for (const { filas, ajuste, de } of FORMAS) {
    const tramos = tramosDelAtuendo(["sombrero", "sol", "bufanda"], filas, ajuste);
    assert.ok(tramos.length > 0);
    for (const t of tramos) {
      assert.ok(t.x >= 0 && t.y >= 0 && t.ancho >= 1 && t.x + t.ancho <= LADO && t.y < LADO, `${de}: un tramo se sale (${t.x}, ${t.y}, ${t.ancho})`);
      assert.match(t.color, COLOR);
    }
    const renglones = tramos.map((t) => t.y);
    const ojos = ojosDe(filas);
    assert.ok(Math.min(...renglones) < ojos[0].y0 && Math.max(...renglones) > ojos[0].y1, `${de}: la ropa no rodea la cara`);
  }
  const filas = reducir(ESPECIES[0].formas[1]);
  const ajuste = ajusteDe(ESPECIES[0].clave, 1);
  assert.deepEqual(tramosDelAtuendo([], filas, ajuste), []);
  assert.deepEqual(tramosDelAtuendo(["no_existe"], filas, ajuste), []);
  const primero = (claves) => tramosDelAtuendo(claves, filas, ajuste)[0].color;
  assert.equal(primero(["gorra", "paliacate"]), primero(["paliacate", "gorra"]), "el orden de pintado no depende del orden en que se piden");
  assert.equal(tramosDelAtuendo(["gorra", "boina"], filas, ajuste).length, tramosDelAtuendo(["gorra"], filas, ajuste).length, "dos de la misma ranura: solo se pinta una");
});

test("V12 el cuarto: al menos diez cosas con dibujos sanos, dentro de su rejilla y sin encimarse con el compañero", () => {
  const cuarto = cuartoDe(TODO);
  assert.ok(cuarto.length >= 10, `hay ${cuarto.length} cosas`);
  assert.equal(new Set(cuarto.map((o) => o.clave)).size, cuarto.length);
  assert.equal(new Set(cuarto.map((o) => o.nombre)).size, cuarto.length);
  assert.ok(CUARTO.companero.x >= 0 && CUARTO.companero.x + LADO <= CUARTO.ancho && CUARTO.companero.y >= 0 && CUARTO.companero.y + LADO <= CUARTO.alto, "el compañero cabe en su cuarto");
  for (const o of cuarto) {
    assert.match(o.clave, /^[a-z]+$/);
    dibujoSano(o.dibujo, o.clave);
    const ancho = o.dibujo.filas[0].length;
    const alto = o.dibujo.filas.length;
    assert.ok(Number.isInteger(o.x) && Number.isInteger(o.y) && o.x >= 0 && o.y >= 0 && o.x + ancho <= CUARTO.ancho && o.y + alto <= CUARTO.alto, `${o.clave} se sale del cuarto`);
    assert.equal(o.como, comoSeGana(o.pide));
    // Lo de la pared no queda escondido detrás del compañero (el tapete sí va bajo sus pies).
    const libre = o.x + ancho <= CUARTO.companero.x || o.x >= CUARTO.companero.x + LADO || o.y + alto <= CUARTO.companero.y || o.y >= CUARTO.companero.y + LADO;
    if (o.clave !== "tapete") assert.ok(libre, `${o.clave} queda detrás del compañero`);
  }
  for (const t of tramosDelCuarto(cuarto)) {
    assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.ancho <= CUARTO.ancho && t.y < CUARTO.alto, "un tramo del cuarto se sale");
    assert.match(t.color, COLOR);
  }
  // Pared y piso siempre; lo no ganado no se pinta.
  assert.ok(tramosDelCuarto(cuartoDe(NADA)).length >= CUARTO.alto);
  assert.ok(tramosDelCuarto(cuartoDe(NADA)).length < tramosDelCuarto(cuarto).length);
});

test("V13 el cuarto no empieza vacío, crece con lo logrado y nunca pierde cosas cuando los números suben", () => {
  const ganadas = (x) => cuartoDe(x).filter((o) => o.ganado).map((o) => o.clave);
  const inicio = ganadas(NADA);
  assert.ok(inicio.length >= 2 && inicio.length <= 4, `empieza con ${inicio.length} cosas`);
  for (const clave of ["ventana", "tapete", "planta"]) assert.ok(inicio.includes(clave), `falta ${clave} de inicio`);
  assert.equal(ganadas(TODO).length, cuartoDe(TODO).length);
  // Cada medida, sola, agrega algo.
  for (const medida of ["nivel", "retos", "dias", "logros"]) assert.ok(ganadas({ ...NADA, [medida]: 50 }).length > inicio.length, `subir ${medida} no agrega nada`);
  // Los trofeos van saliendo con los retos semanales, y nunca sin su repisa.
  const trofeos = (retos) => ganadas({ ...NADA, retos }).filter((c) => ["bronce", "plata", "oro"].includes(c)).length;
  assert.deepEqual([0, 1, 2, 4, 8].map(trofeos), [0, 0, 1, 2, 3]);
  for (let retos = 0; retos <= 10; retos++) if (trofeos(retos)) assert.ok(ganadas({ ...NADA, retos }).includes("repisa"), "un trofeo sin repisa");
  const cuarto = cuartoDe(TODO);
  const repisa = cuarto.find((o) => o.clave === "repisa");
  for (const clave of ["bronce", "plata", "oro"]) {
    const t = cuarto.find((o) => o.clave === clave);
    assert.equal(t.y + t.dibujo.filas.length, repisa.y, `${clave} no se para en la repisa`);
    assert.ok(t.x >= repisa.x && t.x + t.dibujo.filas[0].length <= repisa.x + repisa.dibujo.filas[0].length, `${clave} se sale de la repisa`);
  }
  // Subiendo de a poco, lo ganado se queda.
  let x = { ...NADA };
  let antes = new Set(inicio);
  for (let paso = 0; paso < 80; paso++) {
    x = { nivel: x.nivel + (paso % 6 === 0 ? 1 : 0), retos: x.retos + (paso % 7 === 0 ? 1 : 0), dias: x.dias + 1, logros: x.logros + (paso % 11 === 0 ? 1 : 0) };
    const ahora = new Set(ganadas(x));
    for (const clave of antes) assert.ok(ahora.has(clave), `el cuarto perdió ${clave} en el paso ${paso}`);
    assert.ok(ahora.size >= antes.size);
    antes = ahora;
  }
  assert.equal(antes.size, cuartoDe(TODO).length, "con constancia el cuarto se llena");
});

test("V14 lo que sigue se dice en una línea, primero lo más cercano, y sin regaños", () => {
  assert.equal(loQueSigue(cuartoDe(TODO), TODO), "");
  assert.equal(loQueSigue(PRENDAS, TODO), "");
  const linea = loQueSigue(cuartoDe(NADA), { ...NADA, dias: 2 });
  assert.match(linea, /^Sigue: pelota \(falta 1 día contigo\) y .+\(faltan? .+\)\.$/, linea);
  assert.ok(linea.length <= 90, `muy larga: «${linea}»`);
  assert.equal(loQueSigue([{ nombre: "Cuadro", pide: { que: "nivel", cuanto: 4 } }], NADA), "Sigue: cuadro (faltan 3 niveles).");
  assert.equal(loQueSigue(PRENDAS, NADA, 1).split(" y ").length, 1);
  const textos = [...PRENDAS.map((p) => p.como), ...cuartoDe(NADA).flatMap((o) => [o.nombre, o.como, o.falta]), ...prendasGanadas(NADA).map((p) => p.falta), linea].join(" · ");
  assert.doesNotMatch(textos, /fallaste|perdiste|racha|castigo|debes|nunca|[A-Z]{3,}|_/, "hay regaños o códigos en los textos");
});

test("V15 nucleo/atuendo.ts es regla pura: no conoce React, el reloj ni la base", () => {
  const fuente = readFileSync(new URL("../nucleo/atuendo.ts", import.meta.url), "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(fuente, /\bDate\b|from "react|expo-|\.\.\/datos\/|\.\.\/interfaz\/|Math\.random/);
  const importa = [...fuente.matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(importa.sort(), ["../dominio/fechas.ts", "./afinar.ts", "./criaturas.ts", "./pixeles.ts"]);
});
