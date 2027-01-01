// El agave de Hoy: qué cuenta hoy y cómo se dibuja. Reglas puras.
import test from "node:test";
import assert from "node:assert/strict";
import { bordeDelAgave, cuentaDelDia, etiquetaDelAgave, fraseDelDia, habitoCuentaHoy, lienzoDelAgave, MAXIMO_DE_PENCAS, pencasDelAgave, repartoDePencas, trazoDePenca } from "../nucleo/agave.ts";

// Semana de ejemplo: lunes 4 a domingo 10 de enero de 2027.
const LUN = "2027-01-04", MAR = "2027-01-05", MIE = "2027-01-06", JUE = "2027-01-07", VIE = "2027-01-08", SAB = "2027-01-09", DOM = "2027-01-10";
const ANTES = "2026-12-01";
const ficha = (dia, hecha = 0, cancelada = 0) => ({ dia, hecha, cancelada });
const habito = (id, ritmo, veces) => ({ id, ritmo, veces, creadoEl: ANTES });
const marcas = (o) => new Map(Object.entries(o).map(([id, dias]) => [id, new Set(dias)]));
const dias = (...d) => new Set(d);

test("M240 los pendientes de hoy cuentan, hechos o no; los de otros días y los cancelados no", () => {
  const fichas = [ficha(JUE), ficha(JUE, 1), ficha(JUE, 0, 1), ficha(MIE), ficha(MIE, 1), ficha(VIE)];
  const c = cuentaDelDia(fichas, [], new Map(), JUE);
  assert.deepEqual(c, { total: 2, hechas: 1, pendientes: { total: 2, hechas: 1 }, habitos: { total: 0, hechas: 0 } });
  // Completar el de ayer no cambia la cuenta de hoy.
  assert.deepEqual(cuentaDelDia([...fichas, ficha(MIE, 1)], [], new Map(), JUE).total, 2);
});

test("M241 hábito diario cuenta todos los días; de lunes a viernes, solo entre semana (o si se marcó)", () => {
  const diario = { ritmo: "diario", veces: 7 };
  const laboral = { ritmo: "laborables", veces: 5 };
  for (const d of [LUN, JUE, SAB, DOM]) assert.equal(habitoCuentaHoy(diario, dias(), d, ANTES), true, d);
  for (const d of [LUN, MAR, MIE, JUE, VIE]) assert.equal(habitoCuentaHoy(laboral, dias(), d, ANTES), true, d);
  for (const d of [SAB, DOM]) assert.equal(habitoCuentaHoy(laboral, dias(), d, ANTES), false, d);
  // Si se hizo en sábado, cuenta y cuenta como hecho: el agave no esconde lo que sí hiciste.
  assert.equal(habitoCuentaHoy(laboral, dias(SAB), SAB, ANTES), true);
  const c = cuentaDelDia([], [habito("trabajo", "laborables", 5)], marcas({ trabajo: [SAB] }), SAB);
  assert.deepEqual(c.habitos, { total: 1, hechas: 1 });
});

test("M242 «4 veces por semana» solo pesa hoy si ya se marcó o si hoy es indispensable para cumplir", () => {
  const gym = { ritmo: "semanal", veces: 4 };
  // Lunes, sin marcas: faltan 4 y quedan 7 días. Hoy no es indispensable.
  assert.equal(habitoCuentaHoy(gym, dias(), LUN, ANTES), false);
  // Jueves sin ninguna: faltan 4 y quedan 4 (jue, vie, sáb, dom). Hoy es indispensable.
  assert.equal(habitoCuentaHoy(gym, dias(), JUE, ANTES), true);
  // Miércoles sin ninguna: faltan 4, quedan 5. Todavía no.
  assert.equal(habitoCuentaHoy(gym, dias(), MIE, ANTES), false);
  // Jueves con dos hechas: faltan 2, quedan 4. No pesa.
  assert.equal(habitoCuentaHoy(gym, dias(LUN, MAR), JUE, ANTES), false);
  // Sábado con dos hechas: faltan 2, quedan 2. Indispensable.
  assert.equal(habitoCuentaHoy(gym, dias(LUN, MAR), SAB, ANTES), true);
  // Ya se marcó hoy: cuenta, aunque no fuera indispensable.
  assert.equal(habitoCuentaHoy(gym, dias(LUN), LUN, ANTES), true);
  // Semana ya cumplida y hoy sin marcar: no pesa.
  assert.equal(habitoCuentaHoy(gym, dias(LUN, MAR, MIE, JUE), VIE, ANTES), false);
  // Ya no alcanza (domingo, faltan 3 y queda 1): no se persigue lo imposible.
  assert.equal(habitoCuentaHoy(gym, dias(LUN), DOM, ANTES), false);
  // Un hábito creado a media semana pide solo lo que todavía se podía: «4 veces» creado el viernes pide 3 → viernes indispensable.
  assert.equal(habitoCuentaHoy(gym, dias(), VIE, VIE), true);
});

test("M243 la cuenta del día suma pendientes y hábitos por separado, y uno no marca al otro", () => {
  const fichas = [ficha(JUE), ficha(JUE), ficha(JUE, 1)];
  const habitos = [habito("gym", "semanal", 4), habito("piano", "semanal", 3), habito("leer", "diario", 7), habito("trabajo", "laborables", 5)];
  // Jueves: gym sin marcas (indispensable), piano con 1 (faltan 2, quedan 4: no pesa), leer marcado hoy, trabajo sin marcar.
  const c = cuentaDelDia(fichas, habitos, marcas({ piano: [LUN], leer: [LUN, MAR, JUE] }), JUE);
  assert.deepEqual(c, { total: 6, hechas: 2, pendientes: { total: 3, hechas: 1 }, habitos: { total: 3, hechas: 1 } });
  // Completar los tres pendientes no toca la cuenta de hábitos.
  const todo = cuentaDelDia([ficha(JUE, 1), ficha(JUE, 1), ficha(JUE, 1)], habitos, marcas({ piano: [LUN], leer: [LUN, MAR, JUE] }), JUE);
  assert.deepEqual(todo.habitos, { total: 3, hechas: 1 });
  assert.deepEqual([todo.total, todo.hechas], [6, 4]);
});

test("M244 la frase y la etiqueta dicen lo mismo que la cifra", () => {
  assert.equal(fraseDelDia({ total: 0, hechas: 0 }), "Planea tu día");
  assert.equal(fraseDelDia({ total: 7, hechas: 3 }), "Te quedan cuatro para hoy");
  assert.equal(fraseDelDia({ total: 7, hechas: 6 }), "Te queda una para hoy");
  assert.equal(fraseDelDia({ total: 7, hechas: 7 }), "Cumpliste todo lo de hoy");
  assert.equal(fraseDelDia({ total: 20, hechas: 2 }), "Te quedan 18 para hoy");
  assert.equal(etiquetaDelAgave({ total: 7, hechas: 3 }), "3 de 7 cumplidas hoy");
  assert.equal(etiquetaDelAgave({ total: 1, hechas: 0 }), "0 de 1 cumplida hoy");
  assert.equal(etiquetaDelAgave({ total: 0, hechas: 0 }), "Sin nada planeado para hoy");
});

test("M245 el trazo de la penca es el del plan: nace en la base, llega a la punta y es simétrico", () => {
  assert.equal(trazoDePenca(100, 40), "M 0 0 L 14.4 0 C 19.6 -12, 22.4 -34, 17.2 -54 C 12.4 -72, 3.2 -84, 0 -100 C -3.2 -84, -12.4 -72, -17.2 -54 C -22.4 -34, -19.6 -12, -14.4 0 Z");
  const numeros = trazoDePenca(137.3, 41.7).match(/-?\d+(\.\d+)?/g).map(Number);
  assert.ok(numeros.every(Number.isFinite));
  assert.ok(Math.min(...numeros.filter((_, i) => i % 2 === 1)) >= -137.3, "nada pasa de la punta");
});

test("M246 una penca por cosa, de izquierda a derecha; la que sigue es la primera sin llenar", () => {
  const p = pencasDelAgave(7, 3, 150, true);
  assert.equal(p.length, 7);
  const enOrden = [...p].sort((a, b) => a.i - b.i);
  assert.deepEqual(enOrden.map((x) => x.estado), ["cumplida", "cumplida", "cumplida", "sigue", "falta", "falta", "falta"]);
  assert.deepEqual(enOrden.map((x) => Math.round(x.angulo)), [-78, -52, -26, 0, 26, 52, 78]);
  // Sin algo que siga (todo lo que falta son hábitos sin hora, por ejemplo), no hay penca dorada.
  assert.ok(!pencasDelAgave(7, 3, 150, false).some((x) => x.estado === "sigue"));
  // Todo cumplido: ninguna dorada aunque se pida.
  assert.deepEqual(new Set(pencasDelAgave(4, 4, 150, true).map((x) => x.estado)), new Set(["cumplida"]));
  // Medidas del plan: largo 0.92·tamaño al centro y más corto hacia afuera; ancho min(0.30·t, 2.15·t/n).
  const centro = enOrden[3], orilla = enOrden[0];
  assert.equal(centro.largo, 0.92 * 150);
  assert.ok(Math.abs(orilla.largo - 0.92 * 150 * (1 - (0.16 * 78) / 90)) < 1e-9);
  assert.ok(Math.abs(centro.ancho - Math.min(0.3 * 150, (2.15 * 150) / 7)) < 1e-9);
  // Nacen sobre un arco de radio 0.10·tamaño.
  assert.deepEqual([centro.x, centro.y], [0, 0]);
  assert.ok(Math.abs(orilla.x - 15 * Math.sin((-78 * Math.PI) / 180)) < 1e-9 && Math.abs(orilla.y - 15 * (1 - Math.cos((78 * Math.PI) / 180))) < 1e-9);
});

test("M247 se pinta de afuera hacia el centro: la del centro queda encima", () => {
  const p = pencasDelAgave(7, 3, 150, true);
  const lejos = p.map((x) => Math.abs(x.angulo));
  assert.deepEqual(lejos, [...lejos].sort((a, b) => b - a));
  assert.equal(p.at(-1).angulo, 0);
  // Con número par no hay penca central: las dos del medio van al final.
  const par = pencasDelAgave(4, 0, 150, true);
  assert.deepEqual(par.slice(-2).map((x) => x.i).sort(), [1, 2]);
});

test("M248 una sola cosa: una penca al centro. Nada planeado: cinco pencas tenues", () => {
  const una = pencasDelAgave(1, 0, 150, true);
  assert.deepEqual(una.map((x) => [x.angulo, x.estado, x.ancho]), [[0, "sigue", 45]]);
  assert.deepEqual(pencasDelAgave(1, 1, 150, true).map((x) => x.estado), ["cumplida"]);
  const vacio = pencasDelAgave(0, 0, 150, true);
  assert.equal(vacio.length, 5);
  assert.deepEqual(new Set(vacio.map((x) => x.estado)), new Set(["tenue"]));
});

test("M249 más de 12 cosas: 12 pencas en proporción, sin mentir en los extremos", () => {
  assert.equal(MAXIMO_DE_PENCAS, 12);
  assert.deepEqual(repartoDePencas(12, 5), { pencas: 12, llenas: 5 });
  assert.deepEqual(repartoDePencas(24, 12), { pencas: 12, llenas: 6 });
  assert.deepEqual(repartoDePencas(30, 0), { pencas: 12, llenas: 0 });
  assert.deepEqual(repartoDePencas(30, 1), { pencas: 12, llenas: 1 }, "algo hecho siempre se ve");
  assert.deepEqual(repartoDePencas(30, 29), { pencas: 12, llenas: 11 }, "no se ve completo si falta una");
  assert.deepEqual(repartoDePencas(30, 30), { pencas: 12, llenas: 12 });
  assert.deepEqual(repartoDePencas(5, 9), { pencas: 5, llenas: 5 }, "nunca más llenas que pencas");
  for (let total = 0; total <= 60; total++) {
    for (let hechas = 0; hechas <= total; hechas++) {
      const p = pencasDelAgave(total, hechas, 150, true);
      assert.ok(p.length <= 12 && (total === 0 ? p.length === 5 : p.length === Math.min(total, 12)));
      const llenas = p.filter((x) => x.estado === "cumplida").length;
      if (total) assert.equal(llenas === p.length, hechas === total, `${hechas}/${total}`);
      if (total) assert.equal(llenas === 0, hechas === 0, `${hechas}/${total}`);
      assert.ok(p.filter((x) => x.estado === "sigue").length <= 1);
    }
  }
});

test("M250 todas las pencas caben en su lienzo, a cualquier tamaño y con cualquier cantidad", () => {
  for (const tamano of [56, 96, 150, 210]) {
    const l = lienzoDelAgave(tamano);
    const borde = bordeDelAgave(tamano);
    for (let n = 0; n <= 14; n++) {
      for (const p of pencasDelAgave(n, 0, tamano, true)) {
        const rad = (p.angulo * Math.PI) / 180;
        // Esquinas que importan: la punta y los dos hombros (lo más ancho, a 0.34 del largo).
        for (const [x0, y0] of [[0, -p.largo], [0.56 * p.ancho, -0.34 * p.largo], [-0.56 * p.ancho, -0.34 * p.largo], [0.36 * p.ancho, 0], [-0.36 * p.ancho, 0]]) {
          const x = l.cx + p.x + x0 * Math.cos(rad) - y0 * Math.sin(rad);
          const y = l.cy + p.y + x0 * Math.sin(rad) + y0 * Math.cos(rad);
          assert.ok(x >= borde / 2 - 0.01 && x <= l.ancho - borde / 2 + 0.01, `x fuera: t=${tamano} n=${n} i=${p.i} x=${x} ancho=${l.ancho}`);
          assert.ok(y >= borde / 2 - 0.01 && y <= l.alto - borde / 2 + 0.01, `y fuera: t=${tamano} n=${n} i=${p.i} y=${y} alto=${l.alto}`);
        }
      }
    }
  }
  assert.equal(bordeDelAgave(150), 3);
});

test("M251 cuánto falta: se dice en minutos, horas o días, sin inventar nada cuando no hay aviso", async () => {
  const { cuantoFalta } = await import("../nucleo/dia.ts");
  const AHORA = "2027-01-07T14:00:00Z";
  assert.equal(cuantoFalta(null, AHORA), null);
  assert.equal(cuantoFalta("no es una fecha", AHORA), null);
  assert.equal(cuantoFalta("2027-01-07T14:00:20Z", AHORA), "ahora");
  assert.equal(cuantoFalta("2027-01-07T14:01:00Z", AHORA), "en 1 minuto");
  assert.equal(cuantoFalta("2027-01-07T14:25:00Z", AHORA), "en 25 minutos");
  assert.equal(cuantoFalta("2027-01-07T15:00:00Z", AHORA), "en 1 hora");
  assert.equal(cuantoFalta("2027-01-08T00:00:00Z", AHORA), "en 10 horas");
  assert.equal(cuantoFalta("2027-01-08T14:00:00Z", AHORA), "en 1 día");
  assert.equal(cuantoFalta("2027-01-10T14:00:00Z", AHORA), "en 3 días");
  // Si la hora ya pasó se dice así; nunca se acomoda sola.
  assert.equal(cuantoFalta("2027-01-07T12:00:00Z", AHORA), "hace 2 horas");
  assert.equal(cuantoFalta("2027-01-07T13:50:00Z", AHORA), "hace 10 minutos");
});
