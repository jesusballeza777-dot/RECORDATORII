// Actualizar desde la base del piloto 0.1.0 sin perder nada. Se prueba sobre una copia ficticia del esquema anterior.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { a, adaptar, ESQUEMA_DEL_PILOTO, telefono, conciliar, cuenta, leer, ejecutar, preparar } from "./apoyo.mjs";
import { versionDe, VERSION_DEL_ESQUEMA } from "../datos/migraciones.ts";
import { fichaPorId, historialDeFicha, lecturasDeMeta, avisosVigentes } from "../datos/consultas.ts";
import { avanceDe } from "../nucleo/avance.ts";

const AYER = "2027-01-03T16:00:00Z";
const AHORA = a("08:00");

/** Una base como la que dejó el piloto: una meta con dos lecturas, una tarea cerrada, una abierta con aviso y una deshecha. */
function baseDelPiloto() {
  const db = new DatabaseSync(":memory:");
  db.exec(ESQUEMA_DEL_PILOTO);
  const mov = (orden, datos) => db.prepare("INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)").run(orden, JSON.stringify(datos), AYER);
  db.prepare("INSERT INTO meta VALUES(?,?,?,?,?)").run("meta-1", "Leer Pedro Páramo", "páginas", 240, "2027-03-15");
  mov("meta-1", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" });
  for (const [orden, valor] of [["lec-1", 100], ["lec-2", 120]]) {
    db.prepare("INSERT INTO lectura(meta,valor,instante) VALUES(?,?,?)").run("meta-1", valor, AYER);
    mov(orden, { tipo: "lectura", id: "meta-1", valor });
  }
  const ficha = (id, titulo, dia, aviso, hecha, cancelada, meta, canal) => {
    db.prepare("INSERT INTO ficha(id,titulo,dia,aviso,hecha,cancelada,meta,canal) VALUES(?,?,?,?,?,?,?,?)").run(id, titulo, dia, aviso, hecha, cancelada, meta, canal);
    mov(id, { tipo: "alta", titulo, dia, aviso, meta });
  };
  ficha("f-cerrada", "Leer 10 páginas", "2027-01-03", null, 1, 0, "meta-1", "sin aviso");
  mov("cierre-1", { tipo: "cerrar", id: "f-cerrada" });
  ficha("f-abierta", "Llamar a mamá", "2027-01-04", a("18:00"), 0, 0, null, "programado");
  mov("canal-1", { tipo: "canal", id: "f-abierta", valor: "programado" });
  ficha("f-deshecha", "Comprar café", "2027-01-03", null, 0, 1, null, "sin aviso");
  mov("des-1", { tipo: "deshacer", id: "f-deshecha" });
  return db;
}

test("M80 actualizar desde el piloto conserva identificadores, asociaciones, lecturas e historial", () => {
  const db = baseDelPiloto();
  const b = adaptar(db);
  const antes = { fichas: db.prepare("SELECT id,titulo,dia,aviso,hecha,cancelada,meta FROM ficha ORDER BY id").all(), lecturas: db.prepare("SELECT id,meta,valor,instante FROM lectura ORDER BY id").all(), movimientos: db.prepare("SELECT id,orden,datos,instante FROM historial ORDER BY id").all() };
  assert.deepEqual(preparar(b, AHORA), { de: 1, a: VERSION_DEL_ESQUEMA });
  assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
  assert.deepEqual(b.getAllSync("SELECT id,titulo,dia,aviso,hecha,cancelada,meta FROM ficha ORDER BY id"), antes.fichas);
  assert.deepEqual(b.getAllSync("SELECT id,meta,valor,instante FROM lectura ORDER BY id"), antes.lecturas);
  assert.deepEqual(b.getAllSync("SELECT id,orden,datos,instante FROM historial WHERE tipo<>'migracion' ORDER BY id"), antes.movimientos);
  const m = leer(b).metas[0];
  assert.equal(m.valor, 120, "el avance no se mueve");
  assert.equal(avanceDe(m).porcentaje, 50);
  assert.equal(fichaPorId(b, "f-cerrada").meta, "meta-1", "la asociación con la meta sigue");
  assert.deepEqual(lecturasDeMeta(b, "meta-1").map((l) => [l.modo, l.cantidad]), [["total", 100], ["total", 120]]);
  assert.equal(b.getAllSync("PRAGMA foreign_key_check").length, 0);
});

test("M81 la actualización recupera del historial lo que el piloto sí guardó y no inventa lo demás", () => {
  const b = adaptar(baseDelPiloto());
  preparar(b, AHORA);
  assert.equal(fichaPorId(b, "f-cerrada").creada, AYER);
  assert.equal(fichaPorId(b, "f-cerrada").cerrada, AYER);
  assert.equal(fichaPorId(b, "f-deshecha").motivo, "Captura deshecha");
  assert.equal(fichaPorId(b, "f-abierta").origen, "desconocido", "el piloto no guardó si fue voz o teclado");
  assert.equal(fichaPorId(b, "f-abierta").zona, null);
  assert.deepEqual(historialDeFicha(b, "f-cerrada").map((h) => h.tipo), ["cerrar", "alta"]);
  assert.equal(cuenta(b, "historial", "tipo='migracion'"), 6, "un renglón por cada paso: de la 1 a la 2, de la 2 a la 3, de la 3 a la 4, (0.10.0) de la 4 a la 5, (0.11.0) de la 5 a la 6 y (0.12.0) de la 6 a la 7");
});

test("M82 el aviso que el piloto ya programó conserva su clave: el teléfono no avisa dos veces", async () => {
  const b = adaptar(baseDelPiloto());
  const t = telefono();
  await t.programar({ id: "f-abierta", instante: a("18:00"), ficha: null, ocultar: true }); // así lo dejó el piloto: la clave era el id de la ficha
  t.llamadas.programar = 0;
  preparar(b, AHORA);
  assert.equal(avisosVigentes(b)["f-abierta"].id, "f-abierta");
  const plan = await conciliar(b, t, AHORA);
  assert.equal(plan.situaciones["f-abierta"], "correcto");
  assert.equal(t.llamadas.programar, 0);
  assert.deepEqual(t.lista(), ["f-abierta"]);
});

test("M83 una falla a media actualización no cambia nada y se puede repetir", () => {
  const db = baseDelPiloto();
  const b = adaptar(db);
  const sano = b.runSync;
  let llamadas = 0;
  b.runSync = (s, ...p) => {
    if (++llamadas === 6) throw new Error("se cortó la luz");
    return sano(s, ...p);
  };
  assert.throws(() => preparar(b, AHORA), /se cortó la luz/);
  assert.equal(versionDe(b), 0, "sigue siendo la base del piloto");
  assert.deepEqual(db.prepare("PRAGMA table_info(ficha)").all().map((c) => c.name), ["id", "titulo", "dia", "aviso", "hecha", "cancelada", "meta", "canal"]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('aviso','ajuste')").get().n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM historial").get().n, 9);
  b.runSync = sano;
  assert.deepEqual(preparar(b, AHORA), { de: 1, a: VERSION_DEL_ESQUEMA });
  assert.deepEqual(preparar(b, AHORA), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA }, "repetirla ya no hace nada");
  assert.equal(cuenta(b, "ficha"), 3);
  assert.equal(cuenta(b, "historial", "tipo='migracion'"), 6, "un renglón por cada paso: de la 1 a la 2, de la 2 a la 3, de la 3 a la 4, (0.10.0) de la 4 a la 5, (0.11.0) de la 5 a la 6 y (0.12.0) de la 6 a la 7");
});

test("M84 una base que no se reconoce no se toca, y una más nueva tampoco", () => {
  const rara = new DatabaseSync(":memory:");
  rara.exec("CREATE TABLE proveedor(id TEXT PRIMARY KEY, nombre TEXT)");
  assert.throws(() => preparar(adaptar(rara), AHORA), (e) => e.codigo === "esquema");
  assert.deepEqual(rara.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name), ["proveedor"]);
  const parecida = new DatabaseSync(":memory:");
  parecida.exec(ESQUEMA_DEL_PILOTO + "ALTER TABLE ficha ADD COLUMN extra TEXT;");
  assert.throws(() => preparar(adaptar(parecida), AHORA), (e) => e.codigo === "esquema", "cuatro tablas con otras columnas no es el piloto");
  const futura = new DatabaseSync(":memory:");
  futura.exec(`PRAGMA user_version=${VERSION_DEL_ESQUEMA + 1}`);
  assert.throws(() => preparar(adaptar(futura), AHORA), (e) => e.codigo === "esquema");
});

test("M85 una base nueva queda en la versión vigente, vacía y sin renglones inventados", () => {
  const b = adaptar(new DatabaseSync(":memory:"));
  assert.deepEqual(preparar(b, AHORA), { de: 0, a: VERSION_DEL_ESQUEMA });
  assert.deepEqual([cuenta(b, "ficha"), cuenta(b, "meta"), cuenta(b, "lectura"), cuenta(b, "historial"), cuenta(b, "aviso")], [0, 0, 0, 0, 0]);
});

test("M86 después de actualizar, las órdenes nuevas funcionan sobre los registros viejos", () => {
  const b = adaptar(baseDelPiloto());
  preparar(b, AHORA);
  ejecutar(b, "n1", { tipo: "medir", meta: "meta-1", modo: "incremento", cantidad: 10 }, AHORA);
  assert.equal(leer(b).metas[0].valor, 130);
  ejecutar(b, "n2", { tipo: "editar", id: "f-abierta", visto: { titulo: "Llamar a mamá" }, cambios: { paso: "Preguntar por el viaje" } }, AHORA);
  ejecutar(b, "n3", { tipo: "reabrir", id: "f-cerrada", paso: "Leer otras 10", dia: "2027-01-05" }, AHORA);
  ejecutar(b, "n4", { tipo: "recuperar", id: "f-deshecha" }, AHORA);
  assert.equal(leer(b).fichas.length, 3);
  // Un reintento de una orden del piloto sigue reconociéndose como la misma.
  assert.equal(ejecutar(b, "cierre-1", { tipo: "cerrar", id: "f-cerrada" }, AHORA).repetida, true);
});
