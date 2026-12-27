// La ficha: corregir, mover, avisar, cancelar, reabrir e historial. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, base, DIA, ZONA, historial, cuenta, leer, ejecutar } from "./apoyo.mjs";
import { fichaPorId, historialDeFicha, canceladas, buscar } from "../datos/consultas.ts";
import { resumenDelDia, textoDelPlan } from "../nucleo/dia.ts";

const AHORA = a("08:00");
const alta = (b, id, titulo = "Llamar a mamá", extra = {}) => ejecutar(b, id, { tipo: "alta", titulo, dia: DIA, aviso: null, meta: null, zona: ZONA, ...extra }, AHORA);
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debía fallar con «${codigo}»`);

test("M20 editar cambia solo lo que cambió, sube la versión y deja un renglón con antes y después", () => {
  const b = base();
  alta(b, "f");
  const r = ejecutar(b, "e1", { tipo: "editar", id: "f", visto: { titulo: "Llamar a mamá" }, cambios: { titulo: "Llamar a mamá y a papá", nota: "Preguntar por el viaje" } }, AHORA);
  assert.equal(r.sinCambios, false);
  const f = fichaPorId(b, "f");
  assert.equal(f.titulo, "Llamar a mamá y a papá");
  assert.equal(f.nota, "Preguntar por el viaje");
  assert.equal(f.version, 2);
  const h = historialDeFicha(b, "f")[0];
  assert.deepEqual(JSON.parse(h.antes), { titulo: "Llamar a mamá", nota: null });
  assert.deepEqual(JSON.parse(h.despues), { titulo: "Llamar a mamá y a papá", nota: "Preguntar por el viaje" });
});

test("M21 guardar sin cambios no deja un renglón vacío en el historial", () => {
  const b = base();
  alta(b, "f");
  const r = ejecutar(b, "e1", { tipo: "editar", id: "f", visto: { titulo: "Llamar a mamá" }, cambios: { titulo: "  Llamar a mamá ", nota: "" } }, AHORA);
  assert.equal(r.sinCambios, true);
  assert.equal(fichaPorId(b, "f").version, 1);
  assert.equal(historial(b).length, 1);
});

test("M22 conflicto: si otra pantalla cambió el mismo campo no se pisa; se compara campo por campo", () => {
  const b = base();
  alta(b, "f");
  ejecutar(b, "e1", { tipo: "editar", id: "f", visto: { titulo: "Llamar a mamá" }, cambios: { titulo: "Llamar a mamá hoy mismo" } }, AHORA);
  // La segunda pantalla todavía veía el título viejo.
  assert.throws(
    () => ejecutar(b, "e2", { tipo: "editar", id: "f", visto: { titulo: "Llamar a mamá", nota: null }, cambios: { titulo: "Marcarle a mamá", nota: "Urgente" } }, AHORA),
    (e) => e.codigo === "conflicto" && e.detalle.campos.length === 1 && e.detalle.campos[0].campo === "titulo" && e.detalle.campos[0].guardado === "Llamar a mamá hoy mismo" && e.detalle.campos[0].tuyo === "Marcarle a mamá",
  );
  assert.equal(fichaPorId(b, "f").nota, null, "el conflicto no guarda nada a medias");
  // Si el otro cambio tocó un campo distinto, los dos conviven.
  ejecutar(b, "e3", { tipo: "editar", id: "f", visto: { nota: null }, cambios: { nota: "Urgente" } }, AHORA);
  assert.equal(fichaPorId(b, "f").titulo, "Llamar a mamá hoy mismo");
  assert.equal(fichaPorId(b, "f").nota, "Urgente");
});

test("M23 una orden con la versión vieja se rechaza y devuelve cómo quedó la ficha", () => {
  const b = base();
  alta(b, "f");
  ejecutar(b, "x1", { tipo: "mover", id: "f", version: 1, dia: "2027-01-05", aviso: "conservar" }, AHORA);
  assert.throws(() => ejecutar(b, "x2", { tipo: "cancelar", id: "f", version: 1, motivo: "Ya no hace falta" }, AHORA), (e) => e.codigo === "cambio" && e.detalle.actual.dia === "2027-01-05");
  assert.equal(fichaPorId(b, "f").cancelada, 0);
});

test("M24 mover de día: el aviso solo se mueve si se pide de forma explícita", () => {
  const b = base();
  alta(b, "f", "Ir al banco", { aviso: a("18:00") });
  ejecutar(b, "x1", { tipo: "mover", id: "f", dia: "2027-01-06", aviso: "conservar" }, AHORA);
  assert.equal(fichaPorId(b, "f").aviso, a("18:00"), "conservar no toca el aviso");
  assert.equal(cuenta(b, "aviso"), 1);
  ejecutar(b, "x2", { tipo: "mover", id: "f", dia: "2027-01-07", aviso: "mover" }, AHORA);
  assert.equal(fichaPorId(b, "f").aviso, a("18:00", "2027-01-07"), "misma hora local, otro día");
  assert.deepEqual(b.getAllSync("SELECT id, vigente FROM aviso ORDER BY n").map((x) => [x.id, x.vigente]), [["f~1", 0], ["f~2", 1]]);
  ejecutar(b, "x3", { tipo: "mover", id: "f", dia: "2027-01-08", aviso: "quitar" }, AHORA);
  assert.equal(fichaPorId(b, "f").aviso, null);
  assert.equal(cuenta(b, "aviso", "vigente=1"), 0);
  falla(() => ejecutar(b, "x4", { tipo: "mover", id: "f", dia: "2027-13-40", aviso: "conservar" }, AHORA), "invalida");
});

test("M25 completar deja la tarea en el plan del día; cancelar la saca y exige motivo", () => {
  const b = base();
  for (const [id, t] of [["f1", "Llamar a mamá"], ["f2", "Caminar 30 minutos"], ["f3", "Leer 10 páginas"], ["f4", "Comprar café"]]) alta(b, id, t);
  for (const id of ["f1", "f2", "f3"]) ejecutar(b, "c-" + id, { tipo: "cerrar", id }, AHORA);
  let r = resumenDelDia(leer(b).fichas, DIA, AHORA);
  assert.deepEqual([r.completadas, r.total, r.porcentaje], [3, 4, 75]);
  falla(() => ejecutar(b, "k0", { tipo: "cancelar", id: "f4", motivo: "  " }, AHORA), "invalida");
  ejecutar(b, "k1", { tipo: "cancelar", id: "f4", motivo: "Ya había en casa" }, AHORA);
  r = resumenDelDia(leer(b).fichas, DIA, AHORA);
  assert.deepEqual([r.completadas, r.total, r.estado], [3, 3, "completo"]);
  assert.equal(canceladas(b)[0].motivo, "Ya había en casa");
  ejecutar(b, "k2", { tipo: "recuperar", id: "f4" }, AHORA);
  assert.equal(leer(b).fichas.length, 4, "una cancelada se puede recuperar");
});

test("M26 reabrir pide el siguiente paso y un día; el cierre anterior queda en el historial", () => {
  const b = base();
  alta(b, "f", "Entregar el reporte");
  ejecutar(b, "c1", { tipo: "cerrar", id: "f" }, a("10:00"));
  falla(() => ejecutar(b, "r0", { tipo: "reabrir", id: "f", paso: "", dia: DIA }, a("11:00")), "invalida");
  ejecutar(b, "r1", { tipo: "reabrir", id: "f", paso: "Corregir la tabla 3", dia: "2027-01-05" }, a("11:00"));
  const f = fichaPorId(b, "f");
  assert.deepEqual([f.hecha, f.paso, f.dia, f.cerrada], [0, "Corregir la tabla 3", "2027-01-05", null]);
  const h = historialDeFicha(b, "f");
  assert.deepEqual(h.map((x) => x.tipo), ["reabrir", "cerrar", "alta"]);
  assert.equal(JSON.parse(h[0].antes).cerrada, a("10:00"));
});

test("M27 el historial no se edita ni se borra con las órdenes: solo crece", () => {
  const b = base();
  alta(b, "f");
  ejecutar(b, "c1", { tipo: "cerrar", id: "f" }, AHORA);
  ejecutar(b, "o1", { tipo: "abrir", id: "f" }, AHORA);
  ejecutar(b, "k1", { tipo: "cancelar", id: "f", motivo: "Prueba" }, AHORA);
  assert.deepEqual(historial(b).map((h) => h.tipo), ["alta", "cerrar", "abrir", "cancelar"]);
  assert.equal(fichaPorId(b, "f").version, 4);
});

test("M28 si falla a la mitad no queda nada a medias (ficha, aviso e historial van juntos)", () => {
  const b = base();
  b.execSync("CREATE TRIGGER fallo BEFORE INSERT ON historial BEGIN SELECT RAISE(ABORT,'no'); END;");
  assert.throws(() => alta(b, "f", "Ir al banco", { aviso: a("18:00") }));
  assert.deepEqual([cuenta(b, "ficha"), cuenta(b, "aviso"), cuenta(b, "historial")], [0, 0, 0]);
});

test("M29 buscar «mama» encuentra «Llamar a mamá», también si está hecha o cancelada", () => {
  const b = base();
  alta(b, "f1");
  alta(b, "f2", "Comprar regalo de mamá");
  alta(b, "f3", "Pagar la luz");
  ejecutar(b, "c1", { tipo: "cerrar", id: "f1" }, AHORA);
  ejecutar(b, "k1", { tipo: "cancelar", id: "f2", motivo: "Ya lo compró mi hermana" }, AHORA);
  assert.deepEqual(buscar(b, "MAMA").map((f) => f.id).sort(), ["f1", "f2"]);
  assert.deepEqual(buscar(b, "  "), []);
});

test("M30 barra diaria: 1 de 3, agregar una cuarta da 1 de 4; completar una de ayer no cambia el denominador", () => {
  const b = base();
  assert.equal(textoDelPlan(resumenDelDia(leer(b).fichas, DIA, AHORA)), "Día por planear");
  assert.equal(resumenDelDia(leer(b).fichas, DIA, AHORA).porcentaje, null, "una lista vacía nunca es 100 %");
  for (const [id, t] of [["f1", "Llamar a mamá"], ["f2", "Caminar 30 minutos"], ["f3", "Leer 10 páginas"]]) alta(b, id, t);
  ejecutar(b, "ayer", { tipo: "alta", titulo: "Pagar la luz", dia: "2027-01-03", aviso: null, meta: null }, AHORA);
  ejecutar(b, "c1", { tipo: "cerrar", id: "f1" }, AHORA);
  assert.equal(textoDelPlan(resumenDelDia(leer(b).fichas, DIA, AHORA)), "1 de 3 completados");
  alta(b, "f4", "Comprar café");
  assert.equal(textoDelPlan(resumenDelDia(leer(b).fichas, DIA, AHORA)), "1 de 4 completados");
  ejecutar(b, "c2", { tipo: "cerrar", id: "ayer" }, AHORA);
  const r = resumenDelDia(leer(b).fichas, DIA, AHORA);
  assert.deepEqual([r.completadas, r.total, r.anteriores.length], [1, 4, 0]);
});

test("M31 un pendiente de ayer conserva su fecha: nunca se mueve solo a hoy", () => {
  const b = base();
  ejecutar(b, "ayer", { tipo: "alta", titulo: "Pagar la luz", dia: "2027-01-03", aviso: null, meta: null }, a("08:00", "2027-01-03"));
  // Pasan los días: leer y resumir no escriben nada.
  for (const dia of [DIA, "2027-01-05", "2027-01-09"]) {
    const r = resumenDelDia(leer(b).fichas, dia, a("08:00", dia));
    assert.deepEqual(r.anteriores.map((f) => [f.id, f.dia]), [["ayer", "2027-01-03"]]);
    assert.equal(r.total, 0);
  }
  assert.equal(fichaPorId(b, "ayer").version, 1);
  assert.equal(cuenta(b, "historial"), 1);
});

test("M32 el aviso nunca se guarda en el pasado ni con un formato raro", () => {
  const b = base();
  falla(() => alta(b, "f", "Ir al banco", { aviso: a("07:00") }), "invalida");
  alta(b, "g", "Ir al banco");
  falla(() => ejecutar(b, "v1", { tipo: "aviso", id: "g", instante: AHORA }, AHORA), "invalida");
  falla(() => ejecutar(b, "v2", { tipo: "aviso", id: "g", instante: "mañana" }, AHORA), "invalida");
  assert.equal(cuenta(b, "aviso"), 0);
});

test("M33 una ficha no puede quedar hecha y cancelada a la vez", () => {
  const b = base();
  alta(b, "f");
  ejecutar(b, "c1", { tipo: "cerrar", id: "f" }, AHORA);
  ejecutar(b, "k1", { tipo: "cancelar", id: "f", motivo: "Se registró por error" }, AHORA);
  assert.deepEqual([fichaPorId(b, "f").hecha, fichaPorId(b, "f").cancelada], [0, 1]);
  assert.throws(() => b.runSync("UPDATE ficha SET hecha=1 WHERE id='f'"));
});
