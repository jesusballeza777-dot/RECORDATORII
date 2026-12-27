// Fallos que encontraron las simulaciones (pruebas/simulaciones). Cada uno queda aquí como prueba fija para que no regrese.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { a, adaptar, base, ejecutar, telefono, conciliar, preparar, ESQUEMA_DEL_PILOTO, ZONA } from "./apoyo.mjs";
import { entender, leerOrden, esDirecta } from "../nucleo/entender.ts";
import { agendaDelDia, diasDeTodoElDia, rangoParaConsultar } from "../nucleo/libre.ts";
import { planear, avisoVisible, EN_ESPERA, TOPE_DE_AVISOS } from "../nucleo/avisos.ts";
import { SIN_CONFIRMAR } from "../datos/conciliar.ts";
import { avisosVigentes, colaDeAvisos } from "../datos/consultas.ts";
import { esErrorDeAxiom } from "../datos/base.ts";

const AHORA = a("08:00");
const HOY = "2027-01-04";
const titulo = (frase) => entender(frase, AHORA, ZONA).titulo;

test("M100 «para hoy» y «para mañana» después de «mis pendientes» no se comen letras del título", () => {
  assert.equal(titulo("Agrega a mis pendientes para hoy llamar a mamá"), "Llamar a mamá");
  assert.equal(titulo("Anota en mis pendientes para hoy comprar café"), "Comprar café");
  assert.equal(titulo("Pon en mis pendientes para mañana ir con José María"), "Ir con José María");
  const e = entender("Agrega a mis pendientes para hoy llamar a mamá", AHORA, ZONA);
  assert.ok(esDirecta("Agrega a mis pendientes para hoy llamar a mamá", e, HOY), "sigue siendo una orden directa");
});

test("M101 las abreviaturas conservan su punto: «Dra. Núñez», «Av. Juárez»", () => {
  assert.equal(titulo("Agrega escribirle a la Dra. Núñez mañana"), "Escribirle a la Dra. Núñez");
  assert.equal(titulo("Cita con el Dr. O'Brien-Núñez"), "Cita con el Dr. O'Brien-Núñez");
  assert.equal(titulo("Ir a la Av. Juárez"), "Ir a la Av. Juárez");
  assert.equal(titulo("Comprar pan. Luego leche."), "Comprar pan Luego leche", "el punto de una oración sí se quita");
});

test("M102 lo que va entre comillas es un nombre: ahí no se buscan días ni horas", () => {
  const e = entender("Ver «Mañana será otro día»", AHORA, ZONA);
  assert.deepEqual([e.tipo, e.titulo, e.dia, e.aviso], ["alta", "Ver «Mañana será otro día»", HOY, null]);
  // Una hora entre comillas nunca se vuelve alarma: o se guarda el nombre intacto o se pregunta.
  const f = entender("Agrega leer \"Hoy a las 5\" mañana", AHORA, ZONA);
  assert.ok(f.tipo === "duda" || (f.tipo === "alta" && f.aviso === null && f.titulo === "Leer \"Hoy a las 5\""));
});

test("M103 una tarea dicha sin verbo de orden también se entiende; una orden que AXIOM no ejecuta, no", () => {
  const e = leerOrden("pagar la luz a las 7 pm", AHORA, ZONA);
  assert.deepEqual([e.tipo, e.titulo, e.aviso], ["alta", "Pagar la luz", a("19:00")]);
  assert.equal(entender("Enviar fotos 📷 a Sofía", AHORA, ZONA).titulo, "Enviar fotos 📷 a Sofía");
  assert.equal(entender("Pagar $1,500.50 de renta", AHORA, ZONA).titulo, "Pagar $1,500.50 de renta");
  assert.equal(entender("Cancelar la suscripción", AHORA, ZONA).tipo, "alta");
  for (const orden of ["Paga la luz", "Págame la luz", "Envía fotos a Sofía", "Borra todo", "Cancela la cita"]) assert.equal(entender(orden, AHORA, ZONA).tipo, "duda", orden);
});

test("M104 «Recuérdame que tengo que llamar a mamá» guarda «Llamar a mamá»", () => {
  assert.equal(titulo("Recuérdame que tengo que llamar a mamá mañana a las 7 pm"), "Llamar a mamá");
  assert.equal(titulo("Recuérdame que debo pagar la renta hoy a las 6 pm"), "Pagar la renta");
});

test("M105 el título se corta bien con cualquier alfabeto", () => {
  assert.equal(titulo("Agrega a mis pendientes de hoy 한국어 공부 İstanbul"), "한국어 공부 İstanbul");
  assert.equal(titulo("Anota para mañana ﬁrmar el contrato"), "ﬁrmar el contrato".charAt(0).toUpperCase() + "ﬁrmar el contrato".slice(1));
});

const evento = (inicio, fin, extra = {}) => ({ titulo: "", inicio, fin, todoElDia: false, libre: false, cancelado: false, ...extra });
const VENTANA = { inicio: 7 * 60, fin: 22 * 60 };

test("M106 el día que cambia el horario, un evento de las 18:00 sigue a las 18:00 en la agenda", () => {
  // Tijuana, 14 de marzo de 2027: a las 2:00 el reloj salta a las 3:00 (día de 23 horas). 18:00 PDT = 01:00 UTC del 15.
  const r = agendaDelDia([evento("2027-03-15T01:00:00Z", "2027-03-15T02:00:00Z")], "2027-03-14", "America/Tijuana", VENTANA, 30, 0);
  assert.deepEqual(r.bloques, [{ inicio: 1080, fin: 1140 }]);
  // Santiago de Chile, 5 de septiembre de 2027: ese día no existen las 00:00. Antes la agenda tronaba.
  const s = agendaDelDia([evento("2027-09-05T21:00:00Z", "2027-09-05T22:00:00Z")], "2027-09-05", "America/Santiago", VENTANA, 30, 0);
  assert.deepEqual(s.bloques, [{ inicio: 1080, fin: 1140 }]);
  assert.doesNotThrow(() => rangoParaConsultar("2027-09-05", "America/Santiago"));
});

test("M107 un evento de todo el día guardado en UTC (Android) ocupa su día y no el anterior", () => {
  const cumple = evento("2027-01-05T00:00:00Z", "2027-01-06T00:00:00Z", { todoElDia: true });
  assert.deepEqual(diasDeTodoElDia(cumple, ZONA), ["2027-01-05", "2027-01-05"]);
  assert.equal(agendaDelDia([cumple], "2027-01-04", ZONA, VENTANA, 30, 0).minutosOcupados, 0, "el lunes 4 sigue libre");
  assert.equal(agendaDelDia([cumple], "2027-01-05", ZONA, VENTANA, 30, 0).minutosLibres, 0, "el martes 5 está ocupado");
  // El mismo evento guardado en hora local (iPhone): de 00:00 a 00:00 de Monterrey.
  const local = evento("2027-01-05T06:00:00Z", "2027-01-06T06:00:00Z", { todoElDia: true });
  assert.deepEqual(diasDeTodoElDia(local, ZONA), ["2027-01-05", "2027-01-05"]);
});

test("M108 la puerta de escritura rechaza órdenes mal formadas con un mensaje claro y sin cambiar nada", () => {
  const b = base(AHORA);
  ejecutar(b, "m", { tipo: "meta", nombre: "Leer", unidad: "páginas", fin: 240, corte: "2027-03-15" }, AHORA);
  ejecutar(b, "f", { tipo: "alta", titulo: "Pagar la luz", dia: HOY, aviso: null, meta: null }, AHORA);
  const antes = JSON.stringify(b.getAllSync("SELECT * FROM historial"));
  const malas = [
    ["o1", { tipo: "medir", meta: "m", modo: "suma", cantidad: 5 }],
    ["o2", { tipo: "corregir", lectura: 1, modo: "otro", cantidad: 5 }],
    ["o3", { tipo: "canal", id: "f", valor: "listo" }],
    ["o4", { tipo: "alta", titulo: 7, dia: HOY, aviso: null, meta: null }],
    ["o5", { tipo: "alta", titulo: "x", dia: HOY, aviso: null, meta: null, origen: "robot" }],
    ["o6", { tipo: "aviso", id: "f", instante: "2027-02-30T10:00:00Z" }],
    ["o7", { tipo: "cerrar" }],
    ["o8", { tipo: "inventada", id: "f" }],
    ["o9", null],
    ["", { tipo: "cerrar", id: "f" }],
    ["o10", { tipo: "cancelar", id: "f", motivo: "x".repeat(221) }],
    ["o11", { tipo: "meta", nombre: "n".repeat(65), unidad: "páginas", fin: 10, corte: "2027-03-15" }],
    ["o12", { tipo: "editar", id: "f", visto: {}, cambios: { nota: "n".repeat(2001) } }],
  ];
  for (const [clave, orden] of malas)
    assert.throws(() => ejecutar(b, clave, orden, AHORA), (e) => esErrorDeAxiom(e) && e.codigo === "invalida" && e.message.length > 10, JSON.stringify(orden));
  assert.equal(JSON.stringify(b.getAllSync("SELECT * FROM historial")), antes);
  // Los caracteres invisibles no llegan a la base.
  ejecutar(b, "g", { tipo: "alta", titulo: "Llamar\u0000 a\tmamá\n", dia: HOY, aviso: null, meta: null }, AHORA);
  assert.equal(b.getAllSync("SELECT titulo FROM ficha WHERE id='g'")[0].titulo, "Llamar a mamá");
});

test("M109 con más avisos de los que caben, al teléfono van los más próximos y los demás dicen que esperan", async () => {
  const b = base(AHORA);
  const t = telefono();
  const N = TOPE_DE_AVISOS + 15;
  for (let i = 0; i < N; i++) ejecutar(b, `f${String(i).padStart(3, "0")}`, { tipo: "alta", titulo: `Tarea ${i}`, dia: "2027-01-05", aviso: `2027-01-05T${String(10 + Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00Z`, meta: null }, AHORA);
  await conciliar(b, t, AHORA);
  assert.equal(t.lista().length, TOPE_DE_AVISOS);
  assert.deepEqual(t.lista().sort(), Array.from({ length: TOPE_DE_AVISOS }, (_, i) => `f${String(i).padStart(3, "0")}~1`));
  const ultimo = avisosVigentes(b)[`f${String(N - 1).padStart(3, "0")}`];
  assert.deepEqual([ultimo.estado, ultimo.error], ["pendiente", EN_ESPERA]);
  assert.equal(avisoVisible(ultimo.instante, ultimo, "05:14", AHORA).texto, "Aviso 05:14 · se programará al acercarse la fecha");
  assert.equal(planear(colaDeAvisos(b), t.lista(), AHORA).acciones.length, 0, "repetir la vuelta no hace nada");
  // Al completar la primera, entra la siguiente de la fila.
  ejecutar(b, "c", { tipo: "cerrar", id: "f000" }, AHORA);
  await conciliar(b, t, AHORA);
  assert.equal(t.lista().length, TOPE_DE_AVISOS);
  assert.ok(t.lista().includes(`f${String(TOPE_DE_AVISOS).padStart(3, "0")}~1`) && !t.lista().includes("f000~1"));
});

test("M110 si el teléfono acepta un aviso y no lo guarda, la app no dice «programado»", async () => {
  const b = base(AHORA);
  const t = telefono();
  t.programar = async () => {}; // lo acepta y lo pierde, sin error
  ejecutar(b, "f", { tipo: "alta", titulo: "Llamar a mamá", dia: HOY, aviso: a("18:00"), meta: null }, AHORA);
  await conciliar(b, t, AHORA);
  const v = avisosVigentes(b).f;
  assert.deepEqual([v.estado, v.error], ["fallo", SIN_CONFIRMAR]);
  assert.equal(avisoVisible(v.instante, v, "18:00", AHORA).clase, "fallo");
});

test("M111 un renglón «null» en el historial del piloto no impide actualizar", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(ESQUEMA_DEL_PILOTO);
  db.prepare("INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)").run("raro-1", "null", AHORA);
  db.prepare("INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)").run("raro-2", "42", AHORA);
  const b = adaptar(db);
  assert.doesNotThrow(() => preparar(b, AHORA));
  assert.deepEqual(b.getAllSync("SELECT orden, datos FROM historial WHERE origen='piloto' ORDER BY id").map((x) => [x.orden, x.datos]), [["raro-1", "null"], ["raro-2", "42"]]);
});
