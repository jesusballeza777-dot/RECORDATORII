// Simulación de la actualización desde el piloto 0.1.0: cientos de bases distintas, al azar, con datos ficticios.
// La pregunta es una sola: ¿alguien que usó el piloto pierde o ve cambiado algo al actualizar?
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { adaptar, ESQUEMA_DEL_PILOTO, telefono, conciliar, leer, ejecutar, preparar } from "../apoyo.mjs";
import { esErrorDeAxiom } from "../../datos/base.ts";
import { versionDe, VERSION_DEL_ESQUEMA } from "../../datos/migraciones.ts";
import { resumenDelDia } from "../../nucleo/dia.ts";
import { azar, iso, local, diaMas, foto, invariantes } from "./apoyo-sim.mjs";

const BASES = Number(process.env.BASES ?? 400);
const ZONA = "America/Monterrey";
const AHORA = "2027-01-04T14:00:00Z";
const HOY = "2027-01-04";
const TITULOS = ["Llamar a mamá", "Pagar la luz", "Comprar piñata y dulces", "Leer 10 páginas", "Ver «Mañana será otro día»", "Cita con el Dr. O'Brien-Núñez", "Enviar fotos 📷 a Sofía", "x", "Ñandú; DROP TABLE ficha;--", "  con espacios  ", "A".repeat(200), "한국어 공부", "Renta $1,500.50"];
const CANALES = ["sin aviso", "programado", "falló", "pendiente", "permiso negado", ""];

/** Una base como las que pudo dejar el piloto, incluidas rarezas: filas sin alta, renglones ilegibles, hecha y cancelada. */
function baseDelPiloto(r) {
  const db = new DatabaseSync(":memory:");
  db.exec(ESQUEMA_DEL_PILOTO);
  let n = 0;
  const cuando = () => iso(Date.parse(AHORA) - r.entero(0, 40 * 86400) * 1000);
  const mov = (orden, datos, crudo) => db.prepare("INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)").run(orden, crudo ?? JSON.stringify(datos), cuando());
  const metas = [];
  for (let i = r.entero(0, 4); i > 0; i--) {
    const id = `meta-${++n}`;
    const fin = r.entero(1, 5000);
    db.prepare("INSERT INTO meta VALUES(?,?,?,?,?)").run(id, r.uno(["Leer Pedro Páramo", "Ahorro", "Correr", "Agua"]), r.uno(["páginas", "pesos", "km", "vasos"]), fin, diaMas(HOY, r.entero(-20, 200)));
    if (r.si(0.9)) mov(id, { tipo: "meta", nombre: "x", unidad: "u", fin, corte: HOY });
    for (let k = r.entero(0, 8); k > 0; k--) {
      const valor = r.si(0.1) ? r.entero(fin, fin * 2) : r.entero(0, fin);
      db.prepare("INSERT INTO lectura(meta,valor,instante) VALUES(?,?,?)").run(id, valor, cuando());
      mov(`lec-${++n}`, { tipo: "lectura", id, valor });
    }
    metas.push(id);
  }
  for (let i = r.entero(0, 40); i > 0; i--) {
    const id = r.si(0.2) ? `voz-${++n}-${r.entero(1, 1e9)}` : `f-${++n}`;
    const dia = diaMas(HOY, r.entero(-30, 30));
    const aviso = r.si(0.4) ? iso(Date.parse(AHORA) + r.entero(-20 * 86400, 20 * 86400) * 1000) : null;
    const hecha = r.si(0.35) ? 1 : 0;
    const cancelada = r.si(0.15) ? 1 : 0;
    const meta = metas.length && r.si(0.3) ? r.uno(metas) : null;
    const canal = aviso ? r.uno(CANALES) : "sin aviso";
    const titulo = r.uno(TITULOS);
    db.prepare("INSERT INTO ficha(id,titulo,dia,aviso,hecha,cancelada,meta,canal) VALUES(?,?,?,?,?,?,?,?)").run(id, titulo, dia, aviso, hecha, cancelada, meta, canal);
    if (r.si(0.92)) mov(id, { tipo: "alta", titulo, dia, aviso, meta });
    if (hecha && r.si(0.9)) mov(`c-${++n}`, { tipo: "cerrar", id });
    if (r.si(0.1)) {
      mov(`a-${++n}`, { tipo: "abrir", id });
      mov(`c-${++n}`, { tipo: "cerrar", id });
    }
    if (cancelada && r.si(0.9)) mov(`d-${++n}`, { tipo: "deshacer", id });
    if (aviso && r.si(0.7)) mov(`k-${++n}`, { tipo: "canal", id, valor: canal });
  }
  // Rarezas: un renglón ilegible, uno con un tipo desconocido, uno que nombra una ficha que ya no existe.
  if (r.si(0.3)) mov(`raro-${++n}`, null, "{esto no es JSON");
  if (r.si(0.3)) mov(`raro-${++n}`, { tipo: "algo_nuevo", id: 7 });
  if (r.si(0.3)) mov(`raro-${++n}`, { tipo: "cerrar", id: "no-existe" });
  if (r.si(0.2)) mov(`raro-${++n}`, null, "null");
  return db;
}

const vieja = (db) => ({
  fichas: db.prepare("SELECT id,titulo,dia,aviso,hecha,cancelada,meta,canal FROM ficha ORDER BY id").all(),
  metas: db.prepare("SELECT id,nombre,unidad,fin,corte FROM meta ORDER BY id").all(),
  lecturas: db.prepare("SELECT id,meta,valor,instante FROM lectura ORDER BY id").all(),
  movimientos: db.prepare("SELECT id,orden,datos,instante FROM historial ORDER BY id").all(),
});
const plano = (x) => JSON.parse(JSON.stringify(x));

test(`S30 actualizar ${BASES} bases del piloto al azar: nada se pierde, nada cambia, nada suena dos veces`, async () => {
  const total = { fichas: 0, metas: 0, lecturas: 0, movimientos: 0, avisosConservados: 0, ordenes: 0, rechazadas: 0, hechaYCancelada: 0 };
  for (let semilla = 1; semilla <= BASES; semilla++) {
    const r = azar(3000 + semilla);
    const db = baseDelPiloto(r);
    const antes = plano(vieja(db));
    const b = adaptar(db);
    const donde = `base ${semilla}`;

    // El teléfono ya tenía programado lo que el piloto dijo que programó (con el id de la ficha).
    const t = telefono();
    for (const f of antes.fichas) if (f.aviso && f.aviso > AHORA && !f.hecha && !f.cancelada && f.canal === "programado") t.guardados.set(f.id, { instante: f.aviso, ficha: f.id });
    const yaEstaban = new Set(t.lista());

    assert.deepEqual(preparar(b, AHORA), { de: 1, a: VERSION_DEL_ESQUEMA }, donde);
    assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);

    // 1. Los datos del piloto siguen ahí, letra por letra.
    const despues = plano(vieja(db));
    const esperadas = antes.fichas.map((f) => (f.hecha && f.cancelada ? { ...f, hecha: 0 } : f));
    total.hechaYCancelada += antes.fichas.filter((f) => f.hecha && f.cancelada).length;
    assert.deepEqual(despues.fichas, esperadas, `${donde}: fichas`);
    assert.deepEqual(despues.metas, antes.metas, `${donde}: metas`);
    assert.deepEqual(despues.lecturas, antes.lecturas, `${donde}: lecturas`);
    const sinNota = plano(db.prepare("SELECT id,orden,datos,instante FROM historial WHERE tipo IS NULL OR tipo<>'migracion' ORDER BY id").all());
    assert.deepEqual(sinNota, antes.movimientos, `${donde}: historial`);
    const vacia = antes.fichas.length + antes.metas.length + antes.lecturas.length + antes.movimientos.length === 0;
    assert.equal(db.prepare("SELECT COUNT(*) n FROM historial WHERE tipo='migracion'").get().n, vacia ? 0 : 6, `${donde}: una nota por cada paso de la actualización (a la 2, a la 3, desde la 0.9.0 a la 4, desde la 0.10.0 a la 5, desde la 0.11.0 a la 6 y desde la 0.12.0 a la 7)`);

    // 2. Lo que se ve: cada meta muestra su último total; cada tarea, su mismo día y estado.
    const todo = leer(b);
    for (const m of antes.metas) {
      const suyas = antes.lecturas.filter((l) => l.meta === m.id);
      assert.equal(todo.metas.find((x) => x.id === m.id).valor, suyas.length ? suyas.at(-1).valor : null, `${donde}: avance de ${m.id}`);
    }
    const resumen = resumenDelDia(todo.fichas, HOY, AHORA);
    const activas = (f) => !f.hecha && !f.cancelada;
    assert.equal(resumen.plan.length, esperadas.filter((f) => f.dia === HOY && !f.cancelada).length, `${donde}: Hoy`);
    assert.equal(resumen.hechas.length, esperadas.filter((f) => f.dia === HOY && !f.cancelada && f.hecha).length, `${donde}: hechas hoy`);
    assert.equal(resumen.anteriores.length, esperadas.filter((f) => f.dia < HOY && activas(f)).length, `${donde}: días anteriores`);
    invariantes(b, AHORA, { metas: todo.metas, heredada: true });

    // 3. Abrir la app otra vez no vuelve a migrar ni cambia nada.
    const f1 = foto(b);
    assert.deepEqual(preparar(b, iso(Date.parse(AHORA) + 5000)), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA });
    assert.equal(foto(b), f1, `${donde}: la segunda vez cambió algo`);

    // 4. Los avisos: los que el piloto ya había programado no se vuelven a pedir; los demás se programan una vez.
    await conciliar(b, t, AHORA);
    const debenSonar = esperadas.filter((f) => f.aviso && f.aviso > AHORA && activas(f));
    assert.deepEqual(t.lista().sort(), debenSonar.map((f) => f.id).sort(), `${donde}: avisos en el teléfono`);
    assert.equal(t.llamadas.programar, debenSonar.filter((f) => !yaEstaban.has(f.id)).length, `${donde}: se volvió a programar algo que ya estaba`);
    assert.equal(t.llamadas.retirar, 0, `${donde}: se retiró un aviso válido`);
    total.avisosConservados += debenSonar.filter((f) => yaEstaban.has(f.id)).length;
    const llamadas = { ...t.llamadas };
    await conciliar(b, t, AHORA);
    assert.deepEqual(t.llamadas, llamadas, `${donde}: la segunda vuelta tocó el teléfono`);

    // 5. Y se puede seguir usando: órdenes al azar sobre lo heredado.
    let reloj = Date.parse(AHORA);
    const intactos = JSON.stringify(sinNota);
    for (let k = 0; k < 40; k++) {
      reloj += r.entero(1, 3600) * 1000;
      const ahora = iso(reloj);
      const fichas = b.getAllSync("SELECT * FROM ficha");
      const f = fichas.length ? r.uno(fichas) : null;
      const metas = b.getAllSync("SELECT * FROM meta");
      const dado = r.entero(0, 9);
      const orden =
        !f || dado === 0
          ? { tipo: "alta", titulo: r.uno(TITULOS).trim(), dia: diaMas(HOY, r.entero(0, 5)), aviso: r.si(0.4) ? iso(reloj + r.entero(60, 5 * 86400) * 1000) : null, meta: null, zona: ZONA }
          : dado === 1
            ? { tipo: "cerrar", id: f.id }
            : dado === 2
              ? { tipo: "abrir", id: f.id }
              : dado === 3
                ? { tipo: "cancelar", id: f.id, motivo: "Ya no hace falta" }
                : dado === 4
                  ? { tipo: "recuperar", id: f.id }
                  : dado === 5
                    ? { tipo: "mover", id: f.id, dia: diaMas(local(ahora, ZONA).dia, r.entero(0, 6)), aviso: r.uno(["conservar", "mover", "quitar"]), zona: ZONA }
                    : dado === 6
                      ? { tipo: "aviso", id: f.id, instante: r.si(0.3) ? null : iso(reloj + r.entero(60, 86400) * 1000) }
                      : dado === 7
                        ? { tipo: "editar", id: f.id, visto: f.version, cambios: { titulo: f.titulo.trim() + " (bis)" } }
                        : metas.length
                          ? { tipo: "medir", meta: r.uno(metas).id, modo: r.uno(["total", "incremento"]), cantidad: r.entero(0, 300) }
                          : { tipo: "cerrar", id: f.id };
      const previa = foto(b);
      try {
        ejecutar(b, `post-${semilla}-${k}`, orden, ahora);
        total.ordenes++;
      } catch (e) {
        if (!esErrorDeAxiom(e)) throw new Error(`${donde}: ${JSON.stringify(orden)} tronó: ${e.stack}`);
        assert.equal(foto(b), previa, `${donde}: una orden rechazada cambió algo`);
        total.rechazadas++;
      }
      invariantes(b, ahora, { metas: leer(b).metas, heredada: true });
      t.avanzar(ahora);
      await conciliar(b, t, ahora);
      const deben = b.getAllSync("SELECT id FROM aviso WHERE vigente=1 AND instante>?", ahora).map((x) => x.id).sort();
      assert.deepEqual(t.lista().sort(), deben, `${donde}: teléfono y cola distintos tras ${orden.tipo}`);
    }
    assert.equal(JSON.stringify(b.getAllSync("SELECT id,orden,datos,instante FROM historial WHERE origen='piloto' ORDER BY id")), intactos, `${donde}: el historial del piloto cambió al seguir usando la app`);

    for (const k of ["fichas", "metas", "lecturas", "movimientos"]) total[k] += antes[k].length;
  }
  console.log(`S30 · ${BASES} bases · ${JSON.stringify(total)}`);
});

test("S31 la actualización interrumpida en cualquier paso no deja nada a medias y se puede repetir", () => {
  let cortes = 0;
  let enLaDos = 0;
  let enLaTres = 0;
  let enLaCuatro = 0;
  let enLaCinco = 0;
  let enLaSeis = 0;
  for (let semilla = 1; semilla <= 25; semilla++) {
    const db = baseDelPiloto(azar(3100 + semilla));
    const antes = JSON.stringify(vieja(db));
    const b = adaptar(db);
    // Se cuenta cuántas escrituras hace una actualización completa (sobre una copia) y luego se corta en cada una.
    const copia = baseDelPiloto(azar(3100 + semilla));
    const c = adaptar(copia);
    let pasos = 0;
    const contar = c.runSync;
    c.runSync = (...x) => (pasos++, contar(...x));
    preparar(c, AHORA);
    const final = JSON.stringify(vieja(copia));
    // Primero, cortes dentro del primer paso (la base vuelve a ser el piloto cada vez). Después, un corte en la
    // antepenúltima escritura: el paso a la 2 ya quedó completo y se corta el de la 3. Luego, dos veces, un corte en la
    // segunda escritura de lo que falta: el paso a la 3 termina y se corta el de la 4; y (desde la 0.10.0, que agregó el
    // paso a la 5) el paso a la 4 termina y se corta el de la 5; y (desde la 0.11.0, que agregó el paso a la 6, el tipo de
    // cada pendiente) el paso a la 5 termina y se corta el de la 6; y (desde la 0.12.0, que agregó el paso a la 7, la
    // Biblioteca) el paso a la 6 termina y se corta el de la 7. Las escrituras se cuentan desde donde quedó la base.
    // Por eso el corte «largo» pasó de la cuarta a la quinta escritura contando desde el final: hay un paso más.
    const delPrimerPaso = [...new Set([0, 1, Math.floor(pasos / 2)].filter((x) => x >= 0 && x < pasos - 5))];
    for (const corte of [...delPrimerPaso, pasos - 5, 1, 1, 1, 1]) {
      let n = 0;
      const real = b.runSync;
      b.runSync = (...x) => {
        if (n++ === corte) throw new Error("se apagó el teléfono");
        return real(...x);
      };
      assert.throws(() => preparar(b, AHORA), /se apagó/);
      b.runSync = real;
      // La actualización va por pasos completos (de la 1 a la 2, de la 2 a la 3, de la 3 a la 4). Un corte deja la base en
      // el último paso que terminó entero: o sigue siendo el piloto, intacto, o es una versión 2 completa, o (desde la
      // 0.9.0, que agregó el paso a la 4) una versión 3 completa, o (desde la 0.10.0) una versión 4 completa. Nunca algo a medias.
      const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((x) => x.name);
      if (versionDe(b) === 0) {
        assert.equal(JSON.stringify(vieja(db)), antes, `base ${semilla}, corte ${corte}: quedó a medias`);
        assert.deepEqual(tablas, ["ficha", "historial", "lectura", "meta"]);
      } else if (versionDe(b) === 2) {
        assert.deepEqual(tablas, ["ajuste", "aviso", "ficha", "historial", "lectura", "meta"], "la 2 completa y nada de la 3");
        assert.ok(!db.prepare("PRAGMA table_info(historial)").all().some((c) => c.name === "habito"), "ninguna columna de la 3");
        enLaDos++;
      } else if (versionDe(b) === 3) {
        assert.deepEqual(tablas, ["ajuste", "apunte", "aviso", "ficha", "habito", "historial", "lectura", "marca", "meta"], "la 3 completa");
        const columnas = db.prepare("PRAGMA table_info(habito)").all().map((c) => c.name);
        assert.ok(!columnas.includes("dias") && !columnas.includes("clase"), "ninguna columna de la 4");
        enLaTres++;
      } else if (versionDe(b) === 4) {
        assert.deepEqual(tablas, ["ajuste", "apunte", "aviso", "ficha", "habito", "historial", "lectura", "marca", "meta"], "la 4 completa y nada de la 5 (sin tabla de cuidados)");
        const columnas = db.prepare("PRAGMA table_info(habito)").all().map((c) => c.name);
        assert.ok(columnas.includes("dias") && columnas.includes("clase"), "las dos columnas de la 4");
        enLaCuatro++;
      } else if (versionDe(b) === 5) {
        // Desde la 0.11.0: la 5 completa (con su tabla de cuidados) y nada de la 6 (los pendientes todavía sin su tipo).
        assert.ok(tablas.includes("cuidado"), "la 5 completa");
        assert.ok(!db.prepare("PRAGMA table_info(ficha)").all().some((c) => c.name === "clase"), "ninguna columna de la 6");
        enLaCinco++;
      } else {
        // Desde la 0.12.0: la 6 completa (cada pendiente con su tipo) y nada de la 7 (sin Biblioteca, recuerdos ni plática).
        assert.equal(versionDe(b), 6, `base ${semilla}, corte ${corte}: quedó en una versión que no existe`);
        assert.ok(db.prepare("PRAGMA table_info(ficha)").all().some((c) => c.name === "clase"), "la 6 completa");
        for (const t of ["papel", "trozo", "recuerdo", "olvido", "charla", "actividad"]) assert.ok(!tablas.includes(t), `ninguna tabla de la 7 (${t})`);
        assert.ok(!db.prepare("PRAGMA table_info(historial)").all().some((c) => c.name === "papel" || c.name === "recuerdo"), "ninguna columna de la 7");
        enLaSeis++;
      }
      cortes++;
    }
    const reanudada = preparar(b, AHORA);
    // Se reanuda desde donde quedó el último corte: el piloto (1), la 2, la 3, la 4, la 5 o, desde la 0.12.0, la 6.
    assert.ok(reanudada.a === VERSION_DEL_ESQUEMA && [1, 2, 3, 4, 5, 6].includes(reanudada.de));
    assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
    assert.equal(JSON.stringify(vieja(db)), final, `base ${semilla}: tras el corte el resultado es otro`);
  }
  console.log(`S31 · ${cortes} cortes a media actualización (${enLaDos} con el primer paso ya completo, ${enLaTres} con dos, ${enLaCuatro} con tres, ${enLaCinco} con cuatro, ${enLaSeis} con cinco)`);
  assert.ok(enLaDos > 0 && enLaTres > 0 && enLaCuatro > 0 && enLaCinco > 0 && enLaSeis > 0, "hubo cortes en cada paso de la actualización");
});

test("S32 bases que no son de Nemi o son de una versión futura: se rechazan sin tocar un solo byte", () => {
  const casos = {
    "otra aplicación": "CREATE TABLE usuarios(id INTEGER PRIMARY KEY, nombre TEXT); INSERT INTO usuarios VALUES(1,'x');",
    "piloto con una columna de más": ESQUEMA_DEL_PILOTO + "ALTER TABLE ficha ADD COLUMN extra TEXT;",
    "piloto con una tabla de más": ESQUEMA_DEL_PILOTO + "CREATE TABLE proveedor(id TEXT);",
    "piloto sin una tabla": ESQUEMA_DEL_PILOTO + "DROP TABLE lectura;",
    "versión futura": "PRAGMA user_version=99; CREATE TABLE ficha(id TEXT);",
  };
  for (const [nombre, sql] of Object.entries(casos)) {
    const db = new DatabaseSync(":memory:");
    db.exec(sql);
    const antes = JSON.stringify(db.prepare("SELECT * FROM sqlite_master ORDER BY name").all());
    const version = db.prepare("PRAGMA user_version").get().user_version;
    assert.throws(() => preparar(adaptar(db), AHORA), (e) => esErrorDeAxiom(e) && e.codigo === "esquema", nombre);
    assert.equal(JSON.stringify(db.prepare("SELECT * FROM sqlite_master ORDER BY name").all()), antes, `${nombre}: se tocó la base`);
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, version);
  }
});
