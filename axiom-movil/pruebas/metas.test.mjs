// Metas y logros: avance medido, totales, incrementos y correcciones con historial. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, base, dictar, DIA, cuenta, historial, leer, ejecutar } from "./apoyo.mjs";
import { guardarMedicion, guardarCaptura } from "../datos/capturar.ts";
import { lecturasDeMeta } from "../datos/consultas.ts";
import { avanceDe, logrosDe, textoDeAvance, textoDeValor, textoDeTramos, siguienteLogro } from "../nucleo/avance.ts";
import { serieDe, valorVigente, cuentaDeMedicion, unidadNormal } from "../nucleo/medicion.ts";
import { porcentaje } from "../motor.ts";

const AHORA = a("08:00");
function conMeta(fin = 240, extra = {}) {
  const b = base();
  ejecutar(b, "m", { tipo: "meta", nombre: "Leer Cien años de soledad", unidad: "páginas", fin, corte: "2027-03-15", ...extra }, AHORA);
  return b;
}
const meta = (b) => leer(b).metas.find((m) => m.id === "m");
const medir = (b, id, modo, cantidad) => ejecutar(b, id, { tipo: "medir", meta: "m", modo, cantidad }, AHORA);
const tramos = (b) => logrosDe(meta(b)).filter((l) => l.logrado).map((l) => l.tramo);
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debía fallar con «${codigo}»`);

test("M60 sin lectura dice «Sin datos»; un cero explícito es 0 %; 120 de 240 es 50 %", () => {
  const b = conMeta();
  assert.equal(avanceDe(meta(b)).conDatos, false);
  assert.equal(textoDeAvance(meta(b)), "Sin datos. Registra cuánto llevas.");
  assert.equal(tramos(b).length, 0);
  medir(b, "l0", "total", 0);
  assert.equal(avanceDe(meta(b)).porcentaje, 0);
  medir(b, "l1", "total", 120);
  assert.equal(avanceDe(meta(b)).porcentaje, 50);
  assert.equal(textoDeValor(meta(b)), "120 de 240 páginas");
  assert.equal(textoDeAvance(meta(b)), "50 % · Faltan 120 páginas");
  assert.equal(textoDeTramos(meta(b)), "2 de 4 tramos logrados");
  assert.equal(siguienteLogro(meta(b)), "Siguiente logro: 180 páginas · 75 % · Faltan 60 páginas");
});

test("M61 lectura 120/240 y cerrar la tarea vinculada: 50 % antes y después", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  ejecutar(b, "t", { tipo: "alta", titulo: "Leer 10 páginas", dia: DIA, aviso: null, meta: "m" }, AHORA);
  assert.equal(avanceDe(meta(b)).porcentaje, 50);
  ejecutar(b, "c", { tipo: "cerrar", id: "t" }, AHORA);
  assert.equal(avanceDe(meta(b)).porcentaje, 50, "completar una tarea no acredita la meta");
  assert.equal(meta(b).valor, 120);
  assert.equal(cuenta(b, "lectura"), 1);
});

test("M62 sumar 10 con dos reintentos da 130; otra sesión deliberada de 10 da 140", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  const s1 = dictar(b, "ses-1", "Leí 10 páginas más", AHORA);
  assert.equal(s1.propuesta.modo, "incremento");
  for (let i = 0; i < 3; i++) guardarMedicion(b, s1.s, "m", "incremento", 10, AHORA);
  assert.equal(meta(b).valor, 130, "el mismo incremento nunca se suma dos veces");
  const s2 = dictar(b, "ses-2", "Leí 10 páginas más", a("09:00"));
  guardarMedicion(b, s2.s, "m", "incremento", 10, a("09:00"));
  assert.equal(meta(b).valor, 140);
  assert.equal(cuenta(b, "lectura"), 3);
  assert.equal(historial(b, "tipo='medir'").length, 3, "el total inicial y dos incrementos");
});

test("M63 corregir el total a 110/240: 45 % truncado, el logro de 50 % se apaga y el historial se conserva", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  medir(b, "l2", "incremento", 10);
  assert.deepEqual(tramos(b), [25, 50]);
  medir(b, "l3", "total", 110);
  const m = meta(b);
  assert.equal(m.valor, 110);
  assert.equal(avanceDe(m).puntosBase, 4583);
  assert.equal(avanceDe(m).porcentaje, 45, "45.83 % se muestra 45 %");
  assert.deepEqual(tramos(b), [25], "el logro se decide con el valor vigente");
  assert.deepEqual(lecturasDeMeta(b, "m").map((l) => [l.modo, l.cantidad, l.valor]), [["total", 120, 120], ["incremento", 10, 130], ["total", 110, 110]]);
  assert.equal(historial(b, "meta='m'").length, 4, "la meta y sus tres movimientos");
});

test("M64 corregir una lectura no la borra y recalcula lo que venía después", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  medir(b, "l2", "incremento", 10);
  medir(b, "l3", "incremento", 10);
  const [total, primero] = lecturasDeMeta(b, "m");
  ejecutar(b, "k1", { tipo: "corregir", lectura: primero.id, modo: "incremento", cantidad: 5 }, AHORA); // eran 5, no 10
  assert.equal(meta(b).valor, 135);
  ejecutar(b, "k1", { tipo: "corregir", lectura: primero.id, modo: "incremento", cantidad: 5 }, AHORA); // reintento
  assert.equal(meta(b).valor, 135);
  ejecutar(b, "k2", { tipo: "corregir", lectura: total.id, modo: "total", cantidad: 100 }, AHORA);
  assert.equal(meta(b).valor, 115);
  assert.equal(cuenta(b, "lectura"), 5, "tres lecturas y dos correcciones");
  const serie = serieDe(lecturasDeMeta(b, "m"), 0);
  assert.deepEqual(serie.map((p) => [p.cantidad, p.total, p.corregida]), [[100, 100, true], [5, 105, true], [10, 115, false]]);
  falla(() => ejecutar(b, "k3", { tipo: "corregir", lectura: primero.id, modo: "incremento", cantidad: 7 }, AHORA), "cambio");
});

test("M65 anular una lectura la deja sin efecto pero visible", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  medir(b, "l2", "incremento", 10);
  const ultima = lecturasDeMeta(b, "m")[1];
  ejecutar(b, "k1", { tipo: "corregir", lectura: ultima.id, modo: "anulada", cantidad: 0 }, AHORA);
  assert.equal(meta(b).valor, 120);
  assert.equal(cuenta(b, "lectura"), 3);
  const unica = conMeta();
  medir(unica, "l1", "total", 30);
  ejecutar(unica, "k1", { tipo: "corregir", lectura: lecturasDeMeta(unica, "m")[0].id, modo: "anulada", cantidad: 0 }, AHORA);
  assert.equal(meta(unica).valor, null, "sin lecturas vigentes vuelve a «Sin datos», no a cero");
});

test("M66 pasar del objetivo conserva el valor real; 99.9 % nunca se muestra como logrado", () => {
  const b = conMeta(100);
  medir(b, "l1", "total", 115);
  const m = meta(b);
  assert.equal(m.valor, 115);
  assert.deepEqual([avanceDe(m).porcentaje, avanceDe(m).excedente, avanceDe(m).lograda], [100, 15, true]);
  assert.equal(textoDeAvance(m), "100 % · Objetivo logrado · 15 páginas de más");
  assert.equal(porcentaje(m), 10000);
  const casi = { unidad: "páginas", fin: 1000, valor: 999 };
  assert.deepEqual([avanceDe(casi).porcentaje, avanceDe(casi).lograda], [99, false]);
  assert.deepEqual(logrosDe(casi).map((l) => l.logrado), [true, true, true, false]);
  assert.deepEqual(logrosDe({ unidad: "km", fin: 10, valor: 2 }).map((l) => [l.umbral, l.logrado]), [[3, false], [5, false], [8, false], [10, false]], "el umbral no se regala");
});

test("M67 punto de partida distinto de cero: el avance va de la base al objetivo", () => {
  const b = conMeta(80, { base: 60 });
  falla(() => medir(b, "l0", "incremento", 2), "sin_base");
  medir(b, "l1", "total", 70);
  assert.equal(avanceDe(meta(b)).porcentaje, 50);
  assert.deepEqual(logrosDe(meta(b)).map((l) => l.umbral), [65, 70, 75, 80]);
});

test("M68 cantidades inválidas se rechazan y no dejan lectura", () => {
  const b = conMeta();
  falla(() => medir(b, "x1", "total", -1), "invalida");
  falla(() => medir(b, "x2", "total", 1.5), "invalida");
  falla(() => medir(b, "x3", "incremento", 5), "sin_base");
  medir(b, "l1", "total", 10);
  falla(() => medir(b, "x4", "incremento", 0), "invalida");
  falla(() => ejecutar(b, "x5", { tipo: "medir", meta: "no-existe", modo: "total", cantidad: 1 }, AHORA), "no_existe");
  assert.equal(cuenta(b, "lectura"), 1);
  assert.deepEqual(cuentaDeMedicion("incremento", 10, 120), { modo: "incremento", cantidad: 10, anterior: 120, nuevo: 130 });
});

test("M69 «Crear siguiente paso» conserva el vínculo con la meta y no la acredita", () => {
  const b = conMeta();
  medir(b, "l1", "total", 120);
  const s = { id: "paso-1", origen: "teclado", zona: "America/Monterrey" };
  guardarCaptura(b, s, { titulo: "Leer el capítulo 9", dia: DIA, aviso: null, meta: "m" }, AHORA);
  const f = leer(b).fichas[0];
  assert.equal(f.meta, "m");
  assert.equal(meta(b).valor, 120);
  ejecutar(b, "e1", { tipo: "editar", id: f.id, visto: { meta: "m" }, cambios: { meta: null } }, AHORA);
  assert.equal(leer(b).fichas[0].meta, null, "el vínculo se puede quitar");
  falla(() => ejecutar(b, "e2", { tipo: "editar", id: f.id, visto: { meta: null }, cambios: { meta: "no-existe" } }, AHORA), "no_existe");
});

test("M70 las unidades se comparan sin acentos ni plurales", () => {
  for (const [x, y] of [["páginas", "Página"], ["lecciones", "lección"], ["veces", "vez"], ["km", "KM"], ["paquetes", "paquete"], ["meses", "mes"]]) assert.equal(unidadNormal(x), unidadNormal(y), `${x} = ${y}`);
  assert.notEqual(unidadNormal("páginas"), unidadNormal("capítulos"));
  assert.equal(valorVigente([], 0), null);
});
