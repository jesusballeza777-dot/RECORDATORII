import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { interpretar, preparar, ejecutar, leer, porcentaje } from "../motor.ts";
import { huecoLibre } from "../dominio/agenda.ts";
const ahora = "2027-01-04T14:00:00Z",
  zona = "America/Monterrey",
  dia = "2027-01-04";
const leerVoz = (t, fecha = ahora) => interpretar(t, fecha, zona);
const ejemplo = "Agrega a mis pendientes de hoy llamar a mamá";
for (const [t, titulo, d, a] of [
  [ejemplo, "Llamar a mamá", dia, null],
  [
    "Agrega a mis pendientes de hoy caminar 30 minutos",
    "Caminar 30 minutos",
    dia,
    null,
  ],
  [
    "Agrega a mis pendientes de hoy leer 10 páginas",
    "Leer 10 páginas",
    dia,
    null,
  ],
  ["Anota para mañana comprar café", "Comprar café", "2027-01-05", null],
  [
    "Recuérdame mañana a las seis de la mañana correr",
    "Correr",
    "2027-01-05",
    "2027-01-05T12:00:00Z",
  ],
  [
    "Recuérdame hoy a las 7 pm llamar a José",
    "Llamar a José",
    dia,
    "2027-01-05T01:00:00Z",
  ],
  ["Recuérdame en 20 minutos llamar", "Llamar", dia, "2027-01-04T14:20:00Z"],
  ["Recuérdame a las 19:30 leer", "Leer", dia, "2027-01-05T01:30:00Z"],
  [
    "Agrega comprar tornillos de 5 octavos",
    "Comprar tornillos de 5 octavos",
    dia,
    null,
  ],
  ["Llamar a mamá hoy", "Llamar a mamá", dia, null],
])
  test(t, () =>
    assert.deepEqual(leerVoz(t), { tipo: "alta", titulo, dia: d, aviso: a }),
  );
test("Hoy a las 23:59 sigue siendo hoy", () =>
  assert.equal(leerVoz(ejemplo, "2027-01-05T05:59:00Z").dia, dia));
test("Cruzar medianoche", () =>
  assert.equal(
    leerVoz("Recuérdame en 10 minutos leer", "2027-01-05T05:59:00Z").dia,
    "2027-01-05",
  ));
for (const t of [
  "Recuérdame llamar",
  "mañana a las 6 correr",
  "mañana a las seis correr",
  "hoy a las 07:00 correr",
  "hoy a las 25:00 leer",
  "anota hoy estudiar y mañana correr",
  "borra todo",
  "el fin de semana llama a Ana",
  "cada martes salir",
  "agrega a mis pendientes de hoy",
  "",
])
  test("Aclarar " + t, () => assert.equal(leerVoz(t).tipo, "duda"));
// Desde 0.5.0 un día de la semana se entiende: el piloto lo dejaba en duda.
test("El viernes ya se entiende", () =>
  assert.deepEqual(leerVoz("el viernes llama a Ana"), { tipo: "alta", titulo: "Llama a Ana", dia: "2027-01-08", aviso: null }));
test("Consulta de Hoy", () =>
  assert.equal(leerVoz("¿Qué tengo hoy?").tipo, "hoy"));
test("Consulta de metas", () =>
  assert.equal(leerVoz("¿Cómo voy con mis metas?").tipo, "metas"));
test("Agenda con traslapes", () =>
  assert.deepEqual(
    huecoLibre(
      { inicio: 1080, fin: 1200 },
      [
        { inicio: 1080, fin: 1110 },
        { inicio: 1090, fin: 1140 },
      ],
      30,
    ),
    { inicio: 1140, fin: 1170 },
  ));
function base() {
  const db = new DatabaseSync(":memory:");
  const b = {
    execSync: (s) => db.exec(s),
    runSync: (s, ...p) => db.prepare(s).run(...p),
    getAllSync: (s, ...p) => db.prepare(s).all(...p),
    withTransactionSync: (f) => {
      db.exec("BEGIN");
      try {
        f();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
  preparar(b);
  return b;
}
const alta = { ...leerVoz(ejemplo), meta: null };
test("Reintento idéntico y conflicto", () => {
  const b = base();
  ejecutar(b, "f", alta, ahora);
  ejecutar(b, "f", alta, ahora);
  assert.equal(leer(b).fichas.length, 1);
  assert.throws(() =>
    ejecutar(b, "f", { ...alta, titulo: "Diferente" }, ahora),
  );
});
test("Reversión si falla el historial", () => {
  const b = base();
  b.execSync(
    "CREATE TRIGGER fallo BEFORE INSERT ON historial BEGIN SELECT RAISE(ABORT,'no');END;",
  );
  assert.throws(() => ejecutar(b, "f", alta, ahora));
  assert.equal(leer(b).fichas.length, 0);
});
test("Meta inválida", () =>
  assert.throws(() =>
    ejecutar(base(), "f", { ...alta, meta: "inexistente" }, ahora),
  ));
test("Cerrar no aumenta el avance, corrección conserva lecturas", () => {
  const b = base();
  const run = (id, o) => ejecutar(b, id, o, ahora);
  run("m", {
    tipo: "meta",
    nombre: "Lectura",
    unidad: "páginas",
    fin: 100,
    corte: "2027-03-15",
  });
  run("t", { ...alta, meta: "m" });
  run("x", { tipo: "cerrar", id: "t" });
  assert.equal(porcentaje(leer(b).metas[0]), null);
  run("a", { tipo: "lectura", id: "m", valor: 50 });
  assert.equal(porcentaje(leer(b).metas[0]), 5000);
  run("b", { tipo: "lectura", id: "m", valor: 45 });
  assert.equal(porcentaje(leer(b).metas[0]), 4500);
  run("c", { tipo: "lectura", id: "m", valor: 115 });
  assert.equal(porcentaje(leer(b).metas[0]), 10000);
  assert.equal(b.getAllSync("select * from lectura").length, 3);
  run("y", { tipo: "abrir", id: "t" });
  assert.equal(leer(b).fichas[0].hecha, 0);
});
import { altaDirecta } from "../motor.ts";
test("Alta directa por voz con reversión e historial", () => {
  const b = base();
  assert.ok(altaDirecta(ejemplo, leerVoz(ejemplo), [], dia));
  ejecutar(b, "f", alta, ahora);
  assert.ok(!altaDirecta(ejemplo, leerVoz(ejemplo), leer(b).fichas, dia));
  ejecutar(b, "u", { tipo: "deshacer", id: "f" }, ahora);
  assert.equal(leer(b).fichas.length, 0);
  assert.equal(b.getAllSync("SELECT * FROM historial").length, 2);
});
for (const f of [
  ejemplo + " y comprar café",
  ejemplo + " a las 7 p. m.",
  ejemplo + " mejor mañana",
  "llamar a mamá",
])
  test("Solo vista previa o aclaración · " + f, () =>
    assert.equal(altaDirecta(f, leerVoz(f), [], dia), false),
  );
test("Hora abreviada", () =>
  assert.equal(
    leerVoz(ejemplo + " a las 7 p. m.").aviso,
    "2027-01-05T01:00:00Z",
  ));
