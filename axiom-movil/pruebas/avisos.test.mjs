// Avisos: la intención se guarda con la tarea; el teléfono se concilia después. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, base, DIA, ZONA, telefono, conciliar, cuenta, leer, ejecutar } from "./apoyo.mjs";
import { avisosVigentes, fichaDeAviso, fichaPorId, guardarAjuste, colaDeAvisos, anotarAviso } from "../datos/consultas.ts";
import { avisoVisible, planear } from "../nucleo/avisos.ts";

const AHORA = a("08:00");
const conAviso = (b, id = "f", hora = "18:00") => ejecutar(b, id, { tipo: "alta", titulo: "Ir al banco", dia: DIA, aviso: a(hora), meta: null, zona: ZONA }, AHORA);
const visible = (b, id, ahora = AHORA) => {
  const f = fichaPorId(b, id);
  return avisoVisible(f.aviso, avisosVigentes(b)[id] ?? null, "18:00", ahora);
};

test("M40 guardar y programar son dos pasos: primero «por programar», después «Aviso programado»", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  assert.equal(t.lista().length, 0, "guardar no toca el teléfono");
  assert.equal(visible(b, "f").clase, "pendiente");
  await conciliar(b, t, AHORA);
  assert.deepEqual(t.lista(), ["f~1"]);
  assert.deepEqual(visible(b, "f"), { clase: "programado", texto: "Aviso programado · 18:00" });
  assert.equal(fichaPorId(b, "f").canal, "programado");
});

test("M41 notificaciones denegadas: la tarea queda guardada y el aviso dice la verdad; se puede reintentar", async () => {
  const b = base();
  const t = telefono();
  t.permiso = false;
  conAviso(b);
  await conciliar(b, t, AHORA);
  assert.equal(leer(b).fichas.length, 1, "la tarea no se pierde");
  assert.deepEqual(visible(b, "f"), { clase: "fallo", texto: "Aviso sin programar · 18:00" });
  assert.equal(avisosVigentes(b).f.error, "Sin permiso de notificaciones");
  t.permiso = true;
  await conciliar(b, t, a("08:05")); // Reintentar
  assert.equal(visible(b, "f").clase, "programado");
  assert.equal(avisosVigentes(b).f.intentos, 2);
  assert.deepEqual(t.lista(), ["f~1"]);
});

test("M42 cierre forzado entre guardar y programar: la tarea reaparece y el aviso se concilia sin duplicarse", async () => {
  const b = base();
  const t = telefono();
  conAviso(b); // la app se cierra aquí, antes de tocar el teléfono
  assert.equal(leer(b).fichas[0].titulo, "Ir al banco");
  assert.equal(colaDeAvisos(b).length, 1, "la intención quedó guardada");
  await conciliar(b, t, a("08:10")); // al volver a abrir
  await conciliar(b, t, a("08:11"));
  await conciliar(b, t, a("08:12"));
  assert.deepEqual(t.lista(), ["f~1"]);
  assert.equal(t.llamadas.programar, 1, "exactamente un aviso");
  assert.equal(planear(colaDeAvisos(b), t.lista(), a("08:13")).acciones.length, 0, "conciliar otra vez no hace nada");
});

test("M43 posponer: la versión vieja deja de valer y solo suena la nueva", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  ejecutar(b, "v1", { tipo: "aviso", id: "f", instante: a("20:00") }, a("09:00"));
  const plan = await conciliar(b, t, a("09:00"));
  assert.deepEqual(plan.situaciones, { "f~1": "reemplazado", "f~2": "faltante" });
  assert.deepEqual([...t.guardados.entries()], [["f~2", { instante: a("20:00"), ficha: "f", titulo: "AXIOM", cuerpo: "Tienes un recordatorio. Toca para verlo." }]]);
  assert.deepEqual(b.getAllSync("SELECT id, estado, vigente FROM aviso ORDER BY n").map((x) => [x.id, x.estado, x.vigente]), [["f~1", "retirado", 0], ["f~2", "programado", 1]]);
});

test("M44 cerrar y conciliar dos veces: cero avisos; reabrir con el aviso aún futuro lo vuelve a pedir una sola vez", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  ejecutar(b, "c1", { tipo: "cerrar", id: "f" }, a("09:00"));
  await conciliar(b, t, a("09:00"));
  await conciliar(b, t, a("09:01"));
  assert.equal(t.lista().length, 0);
  assert.equal(cuenta(b, "aviso", "vigente=1"), 0);
  ejecutar(b, "o1", { tipo: "abrir", id: "f" }, a("09:05"));
  await conciliar(b, t, a("09:05"));
  await conciliar(b, t, a("09:06"));
  assert.deepEqual(t.lista(), ["f~2"]);
  assert.equal(fichaPorId(b, "f").hecha, 0);
});

test("M45 reabrir cuando el aviso ya pasó no inventa otro ni programa en el pasado", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  ejecutar(b, "c1", { tipo: "cerrar", id: "f" }, a("09:00"));
  await conciliar(b, t, a("09:00"));
  ejecutar(b, "o1", { tipo: "abrir", id: "f" }, a("19:00"));
  await conciliar(b, t, a("19:00"));
  assert.equal(fichaPorId(b, "f").aviso, null);
  assert.equal(t.lista().length, 0);
  assert.equal(t.llamadas.programar, 1);
});

test("M46 cancelar, deshacer y mover con «quitar» retiran el aviso del teléfono", async () => {
  for (const orden of [{ tipo: "cancelar", id: "f", motivo: "Ya no voy" }, { tipo: "deshacer", id: "f" }, { tipo: "mover", id: "f", dia: "2027-01-06", aviso: "quitar" }, { tipo: "aviso", id: "f", instante: null }]) {
    const b = base();
    const t = telefono();
    conAviso(b);
    await conciliar(b, t, AHORA);
    ejecutar(b, "x", orden, a("09:00"));
    await conciliar(b, t, a("09:00"));
    assert.equal(t.lista().length, 0, orden.tipo);
    assert.equal(cuenta(b, "aviso", "vigente=1"), 0, orden.tipo);
  }
});

test("M47 tocar un aviso viejo abre su ficha y no cambia nada", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  ejecutar(b, "v1", { tipo: "aviso", id: "f", instante: a("20:00") }, a("09:00"));
  await conciliar(b, t, a("09:00"));
  const antes = JSON.stringify([fichaPorId(b, "f"), cuenta(b, "historial")]);
  assert.equal(fichaDeAviso(b, "f~1"), "f", "la clave vieja todavía lleva a la ficha correcta");
  assert.equal(fichaDeAviso(b, "f~2"), "f");
  assert.equal(fichaDeAviso(b, "no-existe"), null);
  assert.equal(JSON.stringify([fichaPorId(b, "f"), cuenta(b, "historial")]), antes, "ver un aviso no es atenderlo");
});

test("M48 un aviso que ya sonó queda como «ya sonó» y la tarea sigue pendiente", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  t.avanzar(a("18:30"));
  await conciliar(b, t, a("18:30"));
  assert.deepEqual(visible(b, "f", a("18:30")), { clase: "vencido", texto: "Aviso de las 18:00 · ya sonó" });
  assert.equal(fichaPorId(b, "f").hecha, 0);
  assert.equal(planear(colaDeAvisos(b), t.lista(), a("18:31")).acciones.length, 0);
});

test("M49 si no se alcanzó a programar antes de su hora, no se programa en el pasado y se dice", async () => {
  const b = base();
  const t = telefono();
  t.permiso = false;
  conAviso(b);
  await conciliar(b, t, AHORA);
  t.permiso = true;
  await conciliar(b, t, a("18:30"));
  assert.equal(t.llamadas.programar, 1, "solo el intento que falló");
  assert.equal(t.lista().length, 0);
  assert.deepEqual(visible(b, "f", a("18:30")), { clase: "fallo", texto: "El aviso de las 18:00 no se programó" });
});

test("M50 una clave que el teléfono tiene y AXIOM no conoce se retira", async () => {
  const b = base();
  const t = telefono();
  await t.programar({ id: "huerfana", instante: a("12:00"), ficha: null, ocultar: true });
  const plan = await conciliar(b, t, AHORA);
  assert.equal(plan.situaciones.huerfana, "obsoleto");
  assert.equal(t.lista().length, 0);
});

test("M51 cambiar «ocultar contenido» o el título vuelve a pedir el aviso con otra clave, sin duplicarlo", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  await conciliar(b, t, AHORA);
  guardarAjuste(b, "ocultarContenido", false, a("09:00"));
  await conciliar(b, t, a("09:00"));
  assert.deepEqual(t.lista(), ["f~2"]);
  assert.equal(t.guardados.get("f~2").titulo, "Ir al banco", "con el contenido visible, el aviso lleva el título");
  guardarAjuste(b, "ocultarContenido", false, a("09:01")); // sin cambio real
  await conciliar(b, t, a("09:01"));
  assert.deepEqual(t.lista(), ["f~2"]);
  ejecutar(b, "e1", { tipo: "editar", id: "f", visto: { titulo: "Ir al banco" }, cambios: { titulo: "Ir al banco con el recibo" } }, a("09:02"));
  await conciliar(b, t, a("09:02"));
  assert.deepEqual(t.lista(), ["f~3"]);
});

test("M52 un resultado tardío del teléfono no revive un aviso que ya se reemplazó", async () => {
  const b = base();
  const t = telefono();
  conAviso(b);
  const plan = planear(colaDeAvisos(b), t.lista(), AHORA);
  // Mientras el teléfono programa f~1, la persona cambia la hora.
  ejecutar(b, "v1", { tipo: "aviso", id: "f", instante: a("20:00") }, AHORA);
  for (const x of plan.acciones)
    if (x.tipo === "programar") {
      await t.programar({ id: x.id, instante: x.instante, ficha: fichaPorId(b, x.ficha), ocultar: true });
      anotarAviso(b, x.id, "programado", null, AHORA);
    }
  assert.equal(b.getAllSync("SELECT estado FROM aviso WHERE id='f~1'")[0].estado, "pendiente", "no queda como programado: falta retirarlo");
  await conciliar(b, t, a("08:01"));
  await conciliar(b, t, a("08:02"));
  assert.deepEqual(t.lista(), ["f~2"]);
});
