// Lo nuevo de la 0.9.0 «Nemi»: días elegidos, catálogo de objetivos, compañero, repaso del día y la estructura 4.
// Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { diasDe, escribirDias, estadoDeHabito, textoDeDias, textoDeFalta, textoDeRitmo, tocaEseDia } from "../nucleo/habitos.ts";
import { cuentaDelDia, habitoCuentaHoy } from "../nucleo/agave.ts";
import { OBJETIVOS, OBJETIVO_LIBRE, PREMIOS_DEL_CATALOGO, CUALIDAD_DE_PREMIO, ATRIBUTOS, objetivoDe, textoDePremio } from "../nucleo/catalogo.ts";
import { DIAS_PARA_DORMIR, ENERGIA_POR_MARCA, ENERGIA_POR_PENDIENTE, ENERGIA_POR_SEMANA, cambioDelCompanero, energiaDelNivel, estadoDelCompanero, etapaDe, fraseDeAnimo, nivelDe } from "../nucleo/companero.ts";
import { ID_DE_REPASO, TEXTO_DE_REPASO, esDeHabito, esDeRepaso, habitoDeRecordatorio, recordatoriosDe, repasosDe } from "../nucleo/recordatorios.ts";
import { NOMBRE_DE_LA_APP } from "../nucleo/textos.ts";
import { VERSION_DEL_ESQUEMA, versionDe } from "../datos/migraciones.ts";
import { exportar, leerContenido, restaurar } from "../datos/respaldo.ts";
import { guardarAjuste, leerAjustes, REPASO_DE_FABRICA } from "../datos/consultas.ts";
import { ZONA, DIA, a, base, telefono, conciliar, conciliarHabitos, ejecutar, leer, historial, cuenta, preparar, antesDeLa7, SIN_LA_7 } from "./apoyo.mjs";

// DIA es el lunes 4 de enero de 2027.
const dia = (n) => {
  const d = new Date(Date.UTC(2027, 0, 4 + n));
  return d.toISOString().slice(0, 10);
}; // dia(0) = lunes 4, dia(6) = domingo 10, dia(-1) = domingo 3
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debió fallar con «${codigo}»`);
const habito = (b, id, nombre, extra = {}, cuando = a("07:00")) => ejecutar(b, id, { tipo: "habito", nombre, ritmo: "diario", veces: 7, ...extra }, cuando);
const marcar = (b, id, h, d, cuando = a("20:00", d)) => ejecutar(b, id, { tipo: "marcar", habito: h, dia: d }, cuando);
const GYM = { ritmo: "semanal", veces: 4, dias: "1,2,4,5,6" }; // lun, mar, jue, vie, sáb; la semana cumple con 4
const PIANO = { ritmo: "semanal", veces: 3, dias: "1,3,5" };

test("M260 días elegidos: el hábito se espera solo esos días, se dice con sus nombres y la meta sigue siendo la de la semana", () => {
  assert.deepEqual(diasDe(PIANO), [1, 3, 5]);
  assert.deepEqual(diasDe({ ritmo: "semanal", veces: 2, dias: "5,1,5,9,x" }), [1, 5], "ordenados, sin repetir y sin basura");
  assert.deepEqual(diasDe({ ritmo: "diario", veces: 7, dias: "1,3" }), [], "solo «algunas veces por semana» lleva días");
  assert.deepEqual(diasDe({ ritmo: "semanal", veces: 4 }), [], "un hábito de antes no tiene días y se porta como siempre");
  assert.equal(escribirDias([5, 1, 3, 3]), "1,3,5");
  assert.equal(escribirDias([]), null);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => tocaEseDia(PIANO, dia(n))), [true, false, true, false, true, false, false]);
  assert.equal(textoDeDias([1, 3, 5]), "lun, mié y vie");
  assert.equal(textoDeRitmo(PIANO), "Lun, mié y vie");
  assert.equal(textoDeRitmo(GYM), "Lun, mar, jue, vie y sáb · cumple con 4", "cinco días elegidos, cumple con cuatro");
  assert.equal(textoDeRitmo({ ritmo: "semanal", veces: 1, dias: "7" }), "Dom");
  assert.equal(textoDeRitmo({ ritmo: "semanal", veces: 4 }), "4 veces por semana");
  // La semana del gym: fue lunes, martes y jueves; el viernes lleva 3 de 4 y le quedan viernes y sábado.
  const e = estadoDeHabito(GYM, new Set([dia(0), dia(1), dia(3)]), dia(4), "2026-12-01");
  assert.deepEqual([e.hechas, e.meta, e.faltan, e.quedan, e.alcanza, e.reponer, e.tocaHoy], [3, 4, 1, 2, true, false, true]);
  // Marcar un día que no estaba elegido cuenta igual (miércoles).
  const extra = estadoDeHabito(GYM, new Set([dia(0), dia(1), dia(2), dia(3)]), dia(3), "2026-12-01");
  assert.equal(extra.cumplida, true);
});

test("M261 faltar a un día elegido no cierra la semana: se puede reponer otro día, y se dice sin regaños", () => {
  // Piano lun-mié-vie. Es jueves y solo fue el lunes: le faltan 2 y solo queda el viernes elegido… pero puede reponer.
  const e = estadoDeHabito(PIANO, new Set([dia(0)]), dia(3), "2026-12-01");
  assert.deepEqual([e.faltan, e.quedan, e.alcanza, e.reponer], [2, 1, true, true]);
  assert.equal(textoDeFalta(e), "Te faltan 2. Puedes reponerlo otro día de esta semana.");
  // Domingo y sigue en 1 de 3: ya no alcanza ni reponiendo. Sin castigo: el lunes empieza otra.
  const yaNo = estadoDeHabito(PIANO, new Set([dia(0)]), dia(6), "2026-12-01");
  assert.deepEqual([yaNo.alcanza, yaNo.reponer], [false, false]);
  assert.equal(textoDeFalta(yaNo), "Esta semana ya no alcanza. El lunes empieza otra.");
  // En Hoy pesa solo en sus días, y deja de pesar cuando la semana ya se cumplió.
  const nada = new Set();
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => habitoCuentaHoy(PIANO, nada, dia(n), "2026-12-01")), [true, false, true, false, true, false, false]);
  const cumplida = new Set([dia(0), dia(1), dia(2), dia(3)]);
  assert.equal(habitoCuentaHoy(GYM, cumplida, dia(4), "2026-12-01"), false, "viernes con la semana cumplida: ya no pesa");
  assert.equal(habitoCuentaHoy(GYM, new Set([...cumplida, dia(4)]), dia(4), "2026-12-01"), true, "pero si va, cuenta como hecho");
  // Un hábito semanal SIN días elegidos conserva la regla anterior: solo pesa cuando ya es indispensable.
  assert.equal(habitoCuentaHoy({ ritmo: "semanal", veces: 4 }, nada, dia(0), "2026-12-01"), false);
  assert.equal(habitoCuentaHoy({ ritmo: "semanal", veces: 4 }, nada, dia(3), "2026-12-01"), true);
  const c = cuentaDelDia([], [{ id: "p", ...PIANO, creadoEl: "2026-12-01" }, { id: "g", ...GYM, creadoEl: "2026-12-01" }], new Map(), dia(0));
  assert.deepEqual(c.habitos, { total: 2, hechas: 0 });
});

test("M262 el repaso del día: un solo aviso por día, solo cuando queda algo por marcar, y nunca con la hora apagada", () => {
  const H = (id, extra = {}) => ({ id, nombre: "x", ritmo: "diario", veces: 7, creado: a("07:00", "2026-12-01"), ...extra });
  const ahora = a("08:00");
  const siete = repasosDe([H("leer")], [], ahora, ZONA, "21:30");
  assert.equal(siete.length, 7);
  assert.equal(siete[0].id, `habito:${ID_DE_REPASO}:${DIA}:2130-0`);
  assert.equal(siete[0].instante, "2027-01-05T03:30:00Z", "21:30 de Monterrey");
  assert.ok(esDeHabito(siete[0].id), "viaja con los avisos de hábitos: la vuelta de pendientes no lo toca");
  assert.ok(esDeRepaso(siete[0].id) && !esDeRepaso(`habito:leer:${DIA}:2130-1`) && !esDeRepaso("f1~1"));
  assert.equal(habitoDeRecordatorio(siete[0].id), ID_DE_REPASO);
  // Apagado, sin hábitos o con una hora que no es hora: nada.
  assert.deepEqual(repasosDe([H("leer")], [], ahora, ZONA, null), []);
  assert.deepEqual(repasosDe([H("leer")], [], ahora, ZONA, "25:00"), []);
  assert.deepEqual(repasosDe([], [], ahora, ZONA, "21:30"), []);
  // Hoy ya está todo marcado: hoy no suena; los demás días sí.
  const marcado = repasosDe([H("leer")], [{ habito: "leer", dia: DIA }], ahora, ZONA, "21:30");
  assert.deepEqual([marcado.length, marcado[0].dia], [6, dia(1)]);
  // Con dos hábitos, basta que falte uno.
  assert.equal(repasosDe([H("leer"), H("agua")], [{ habito: "leer", dia: DIA }], ahora, ZONA, "21:30")[0].dia, DIA);
  // Solo suena los días en que algo se espera: piano lun-mié-vie no pide repaso martes, jueves ni fin de semana.
  assert.deepEqual(repasosDe([H("piano", PIANO)], [], ahora, ZONA, "21:30").map((r) => r.dia), [dia(0), dia(2), dia(4)]);
  // Semana cumplida: ya no se insiste esa semana.
  const cumplida = [0, 1, 2].map((n) => ({ habito: "piano", dia: dia(n) }));
  assert.deepEqual(repasosDe([H("piano", PIANO)], cumplida, a("08:00", dia(3)), ZONA, "21:30").map((r) => r.dia), [dia(7), dia(9)]);
  // Después de la hora, el de hoy ya pasó. Un hábito creado mañana no pide repaso hoy.
  assert.equal(repasosDe([H("leer")], [], a("22:00"), ZONA, "21:30")[0].dia, dia(1));
  assert.equal(repasosDe([H("nuevo", { creado: a("07:00", dia(1)) })], [], ahora, ZONA, "21:30")[0].dia, dia(1));
  assert.deepEqual(TEXTO_DE_REPASO.titulo, "¿Cumpliste hoy?");
});

test("M263 la vuelta de avisos encarga el repaso, lo retira al marcar todo y lo deja de pedir si se apaga", async () => {
  const b = base();
  const t = telefono();
  assert.equal(leerAjustes(b).repaso, REPASO_DE_FABRICA);
  // 0.9.1: el dueño la pasó de las 21:30 a las 22:00 para que no llegue junto con su aviso de «Meditar 30 minutos».
  assert.equal(REPASO_DE_FABRICA, "22:00", "la hora que eligió el dueño");
  habito(b, "leer", "Leer"); // sin aviso propio
  // Desde la 0.12.0 la misma vuelta encarga el aviso de cada tres horas. Aquí se apaga para contar solo los repasos, que
  // es lo que esta prueba mide; cómo conviven los dos (a las 10 suena uno solo) lo prueban K42 y K44.
  guardarAjuste(b, "pulsos", false, a("07:00"));
  ejecutar(b, "f1", { tipo: "alta", titulo: "Ir al dentista", dia: DIA, aviso: a("18:00"), meta: null, origen: "voz", zona: ZONA }, a("07:00"));
  await conciliar(b, t, a("08:00"));
  const r = await conciliarHabitos(b, t, a("08:00"));
  assert.deepEqual([r.pedidos.length, r.confirmados.length, r.error], [7, 7, null]);
  const clave = `habito:${ID_DE_REPASO}:${DIA}:2200-0`;
  assert.deepEqual(t.guardados.get(clave).titulo, "¿Cumpliste hoy?");
  // La vuelta de los pendientes no se mete con el repaso.
  await conciliar(b, t, a("08:01"));
  assert.ok(t.lista().includes(clave) && t.lista().includes("f1~1"));
  // Se marca el único hábito de hoy: el repaso de hoy se retira. Se desmarca: vuelve.
  marcar(b, "m1", "leer", DIA, a("09:00"));
  await conciliarHabitos(b, t, a("09:00"));
  assert.ok(!t.lista().includes(clave));
  ejecutar(b, "d1", { tipo: "desmarcar", habito: "leer", dia: DIA }, a("09:05"));
  await conciliarHabitos(b, t, a("09:05"));
  assert.ok(t.lista().includes(clave));
  // Cambiar la hora reemplaza los siete; apagarlo los retira todos.
  guardarAjuste(b, "repaso", "22:00", a("09:10"));
  await conciliarHabitos(b, t, a("09:10"));
  assert.ok(t.lista().filter(esDeRepaso).every((id) => id.endsWith(":2200-0")));
  assert.equal(t.lista().filter(esDeRepaso).length, 7);
  guardarAjuste(b, "repaso", "", a("09:20"));
  assert.equal(leerAjustes(b).repaso, "", "apagado se queda apagado");
  await conciliarHabitos(b, t, a("09:20"));
  assert.equal(t.lista().filter(esDeRepaso).length, 0);
  assert.ok(t.lista().includes("f1~1"));
  // Un hábito archivado no pide repaso.
  guardarAjuste(b, "repaso", "21:30", a("09:30"));
  ejecutar(b, "ar", { tipo: "habito_archivar", id: "leer", archivado: true }, a("09:31"));
  await conciliarHabitos(b, t, a("09:32"));
  assert.equal(t.lista().filter(esDeRepaso).length, 0);
});

test("M264 la estructura 4 agrega días y clase al hábito sin tocar una sola fila, y deja constancia", () => {
  const b = base();
  habito(b, "gym", "Ir al gym", { ritmo: "semanal", veces: 4, hora: "07:00" });
  habito(b, "leer", "Leer 30 minutos o 10 hojas", { detalle: "Pedro Páramo" });
  marcar(b, "m1", "gym", DIA);
  ejecutar(b, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("07:00"));
  // Se deja la base como la escribía la 0.8.0 (estructura 3): sin las dos columnas.
  // (Desde la 0.10.0 también se quita la tabla de cuidados, que la 0.8.0 no tenía; aquí se prueba solo el paso a la 4.)
  // (Y desde la 0.11.0 se quita también el tipo del pendiente, que llegó con la estructura 6.)
  b.execSync(SIN_LA_7 + "ALTER TABLE habito DROP COLUMN dias; ALTER TABLE habito DROP COLUMN clase; ALTER TABLE ficha DROP COLUMN clase; DROP TABLE cuidado; PRAGMA user_version=3;");
  const foto = (t) => JSON.stringify(b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`));
  const filas = () => b.getAllSync("SELECT * FROM habito ORDER BY rowid").map((h) => ({ ...h }));
  const antes = { habito: filas(), marca: foto("marca"), ficha: foto("ficha"), historial: cuenta(b, "historial") };
  assert.deepEqual(preparar(b, a("08:00", dia(1))), { de: 3, a: VERSION_DEL_ESQUEMA });
  assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
  assert.deepEqual(filas(), antes.habito.map((h) => ({ ...h, dias: null, clase: null })));
  assert.equal(foto("marca"), antes.marca);
  assert.equal(JSON.stringify(b.getAllSync("SELECT * FROM ficha ORDER BY rowid").map(({ clase, ...f }) => f)), antes.ficha, "el pendiente llega igual; solo gana una columna vacía");
  // Un renglón por paso: el de la 4, desde la 0.10.0 el de la 5 (la tabla de cuidados), desde la 0.11.0 el de la 6 (el tipo del pendiente) y desde la 0.12.0 el de la 7 (la biblioteca y el asistente).
  assert.equal(cuenta(b, "historial"), antes.historial + 4);
  assert.deepEqual(historial(b, "tipo='migracion'").map((m) => [m.orden, m.origen]), [["migracion:4", "sistema"], ["migracion:5", "sistema"], ["migracion:6", "sistema"], ["migracion:7", "sistema"]]);
  assert.deepEqual(preparar(b, a("08:05", dia(1))), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA }, "repetirla no hace nada");
  // Lo de antes se porta igual que antes: el gym sin días sigue siendo «4 veces por semana».
  const gym = leer(b).habitos.find((h) => h.id === "gym");
  assert.equal(textoDeRitmo(gym), "4 veces por semana");
  assert.equal(objetivoDe(gym).clave, "gimnasio", "y su clase se deduce del nombre");
  // Y lo nuevo funciona sobre esa base.
  ejecutar(b, "e1", { tipo: "habito_editar", id: "gym", cambios: { dias: "1,2,4,5" } }, a("08:10", dia(1)));
  assert.equal(leer(b).habitos.find((h) => h.id === "gym").dias, "1,2,4,5");
});

test("M265 las órdenes guardan días y clase con sus reglas, y editar conserva la versión y el historial", () => {
  const b = base();
  const anotado = (orden) => {
    const m = historial(b, "orden=?", orden)[0];
    return { antes: JSON.parse(m.antes ?? "{}"), despues: JSON.parse(m.despues ?? "{}") };
  };
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, dias: "5,1,2,4", clase: "gimnasio", hora: "07:00" });
  assert.deepEqual([anotado("gym").despues.dias, anotado("gym").despues.clase], ["1,2,4,5", "gimnasio"], "en el historial quedan ordenados");
  const g = () => leer(b).habitos.find((h) => h.id === "gym");
  assert.deepEqual([g().dias, g().clase, g().veces], ["1,2,4,5", "gimnasio", 4]);
  // Repetir la misma orden no duplica.
  assert.equal(habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, dias: "5,1,2,4", clase: "gimnasio", hora: "07:00" }).repetida, true);
  assert.equal(leer(b).habitos.length, 1);
  // La meta no puede pedir más días de los elegidos: se ajusta.
  habito(b, "piano", "Practicar piano", { ritmo: "semanal", veces: 5, dias: "1,3,5", clase: "musica" });
  assert.equal(leer(b).habitos.find((h) => h.id === "piano").veces, 3);
  // Días mal escritos o una clase rara no pasan.
  falla(() => habito(b, "x1", "X", { ritmo: "semanal", veces: 2, dias: "1,8" }), "invalida");
  falla(() => habito(b, "x2", "X", { ritmo: "semanal", veces: 2, dias: "lunes" }), "invalida");
  falla(() => habito(b, "x3", "X", { clase: "Gimnasio 1" }), "invalida");
  // Con otro ritmo los días no aplican: se guardan vacíos.
  habito(b, "leer", "Leer", { ritmo: "diario", veces: 7, dias: "1,3", clase: "leer" });
  assert.equal(leer(b).habitos.find((h) => h.id === "leer").dias, null);
  // Editar los días queda en el historial con su antes y su después, y sube la versión.
  const antes = g().version;
  ejecutar(b, "e1", { tipo: "habito_editar", id: "gym", cambios: { dias: "1,3,5", veces: 3 } }, a("09:00"));
  const e = anotado("e1");
  assert.deepEqual([e.antes.dias, e.despues.dias, g().dias, g().veces, g().version], ["1,2,4,5", "1,3,5", "1,3,5", 3, antes + 1]);
  // Pasar a «todos los días» borra los días elegidos; quitar los días deja «N veces por semana».
  ejecutar(b, "e2", { tipo: "habito_editar", id: "gym", cambios: { ritmo: "diario" } }, a("09:05"));
  assert.deepEqual([g().ritmo, g().dias], ["diario", null]);
  ejecutar(b, "e3", { tipo: "habito_editar", id: "piano", cambios: { dias: null } }, a("09:10"));
  assert.deepEqual([leer(b).habitos.find((h) => h.id === "piano").dias, textoDeRitmo(leer(b).habitos.find((h) => h.id === "piano"))], [null, "3 veces por semana"]);
  // Cambiar solo el nombre no toca los días.
  ejecutar(b, "e4", { tipo: "habito_editar", id: "piano", cambios: { dias: "2,4" } }, a("09:15"));
  ejecutar(b, "e5", { tipo: "habito_editar", id: "piano", cambios: { nombre: "Piano" } }, a("09:20"));
  assert.equal(leer(b).habitos.find((h) => h.id === "piano").dias, "2,4");
});

test("M266 un respaldo de la 0.8.0 (estructura 3) se restaura en esta versión, y el de ahora lleva días, clase y compañero", () => {
  const origen = base();
  habito(origen, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, dias: "1,2,4,5", clase: "gimnasio" });
  marcar(origen, "m1", "gym", DIA);
  guardarAjuste(origen, "companero", "ajolote", a("07:00"));
  guardarAjuste(origen, "nombreDelCompanero", "Pipo", a("07:00"));
  guardarAjuste(origen, "sonidos", false, a("07:00"));
  guardarAjuste(origen, "repaso", "22:00", a("07:00"));
  const actual = exportar(origen, a("21:00"), ZONA, "0.9.0");
  assert.equal(actual.esquema, VERSION_DEL_ESQUEMA);
  // El de ahora vuelve idéntico: el compañero, su nombre, los sonidos y la hora del repaso viajan con el respaldo.
  const destino = base();
  restaurar(destino, leerContenido(JSON.stringify(actual)), a("21:10"));
  const h = leer(destino).habitos[0];
  assert.deepEqual([h.dias, h.clase], ["1,2,4,5", "gimnasio"]);
  const aj = leerAjustes(destino);
  assert.deepEqual([aj.companero, aj.nombreDelCompanero, aj.sonidos, aj.repaso], ["ajolote", "Pipo", false, "22:00"]);
  // Como lo escribía la 0.8.0: estructura 3 y hábitos sin las dos columnas.
  const viejo = antesDeLa7(JSON.parse(JSON.stringify({ ...actual, esquema: 3, app: "0.8.0" })));
  viejo.tablas.habito = viejo.tablas.habito.map(({ dias, clase, ...resto }) => resto);
  delete viejo.tablas.cuidado; // la 0.8.0 no tenía cuidados
  const leido = leerContenido(JSON.stringify(viejo));
  assert.equal(leido.esquema, VERSION_DEL_ESQUEMA);
  assert.deepEqual(leido.tablas.habito.map((x) => [x.dias, x.clase]), [[null, null]]);
  const otro = base();
  restaurar(otro, leido, a("21:20"));
  assert.deepEqual(leer(otro).habitos.map((x) => [x.nombre, x.dias, x.clase]), [["Ir al gimnasio", null, null]]);
  assert.equal(leer(otro).marcas.length, 1);
  assert.throws(() => leerContenido(JSON.stringify({ ...actual, esquema: VERSION_DEL_ESQUEMA + 1 })), /más nueva/);
});

test("M267 el catálogo: veinte objetivos bien formados, cada uno con su premio, y la clase de un hábito viejo se deduce del nombre", () => {
  // Eran catorce en la 0.9.0. El dueño pidió más (piano, no refresco, ahorrar, tender la cama…): en la 0.10.0 son veinte.
  assert.equal(OBJETIVOS.length, 20);
  assert.equal(new Set(OBJETIVOS.map((o) => o.clave)).size, 20);
  // Cada dibujo de premio cuida una sola cualidad: así, al dárselo al compañero, no hay duda de qué barra sube.
  for (const o of [...OBJETIVOS, OBJETIVO_LIBRE]) assert.equal(CUALIDAD_DE_PREMIO[o.premio], o.atributo, `el premio ${o.premio} de ${o.clave} cuida otra cualidad`);
  const atributos = new Set(ATRIBUTOS.map((x) => x.clave));
  for (const o of [...OBJETIVOS, OBJETIVO_LIBRE]) {
    assert.match(o.clave, /^[a-z]{2,24}$/, o.clave);
    assert.ok(atributos.has(o.atributo), o.clave);
    assert.match(o.hora, /^([01]\d|2[0-3]):[0-5]\d$/, o.clave);
    assert.ok(o.veces >= 1 && o.veces <= 7, o.clave);
    if (o.ritmo === "semanal") assert.ok(o.dias.length >= o.veces && o.dias.every((d) => d >= 1 && d <= 7), `${o.clave}: los días sugeridos alcanzan para la meta`);
    else assert.deepEqual(o.dias, [], o.clave);
    assert.ok(o.nombre.length <= 24 && o.detalle.length <= 28, `${o.clave}: cabe en su tarjeta`);
  }
  for (const a of atributos) assert.ok(OBJETIVOS.some((o) => o.atributo === a), `hay objetivos de ${a}`);
  // Los hábitos que el dueño ya tenía caen en su clase sin que nadie los toque.
  const de = (nombre, clase = null) => objetivoDe({ nombre, clase }).clave;
  assert.equal(de("Ir al gym"), "gimnasio");
  assert.equal(de("Practicar piano"), "piano", "desde la 0.10.0 el piano tiene su propio objetivo (antes caía en «música»)");
  assert.equal(de("Practicar guitarra"), "musica");
  assert.equal(de("Tender la cama"), "cama");
  assert.equal(de("No tomar refresco"), "refresco");
  assert.equal(de("Ahorrar 200 pesos"), "ahorrar");
  assert.equal(de("Leer 30 minutos o 10 hojas"), "leer");
  assert.equal(de("Meditar 30 minutos"), "meditar");
  assert.equal(de("Ir al trabajo"), "trabajo");
  assert.equal(de("Comer saludable"), "comer");
  assert.equal(de("Llamar a la abuela"), "familia", "desde la 0.10.0 hay un objetivo de familia");
  assert.equal(de("Regar las plantas"), "otro");
  assert.equal(de("Releer mis notas"), "otro", "«releer» no es «leer»: se comparan palabras completas");
  assert.equal(de("Lo que sea", "agua"), "agua", "la clase elegida manda sobre el nombre");
  assert.equal(de("Ir al gym", "inventada"), "gimnasio", "una clase que ya no existe cae al nombre");
  assert.equal(textoDePremio(objetivoDe({ nombre: "Ir al gym" })), "+1 pesa");
  assert.equal(textoDePremio(objetivoDe({ nombre: "Tomar agua" }), 3), "+3 gotas");
  assert.equal(textoDePremio(OBJETIVO_LIBRE), "+1 estrella");
  assert.ok(PREMIOS_DEL_CATALOGO.includes("chispa") && PREMIOS_DEL_CATALOGO.includes("estrella"));
  assert.equal(NOMBRE_DE_LA_APP, "Nemi");
});

const HAB = (id, nombre, extra = {}) => ({ id, nombre, ritmo: "diario", veces: 7, creadoEl: "2026-12-01", ...extra });

test("M268 el compañero crece con lo cumplido: energía, niveles, etapas, premios y cualidades salen del historial", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(energiaDelNivel), [0, 20, 80, 180, 320, 500]);
  assert.deepEqual([0, 19, 20, 79, 80, 499, 500].map(nivelDe), [1, 1, 2, 2, 3, 5, 6]);
  assert.deepEqual([1, 2, 3, 5, 6, 9].map(etapaDe), [0, 0, 1, 1, 2, 2]);
  const vacio = estadoDelCompanero({ habitos: [], marcas: [], cerrados: [], hoy: DIA });
  assert.deepEqual([vacio.energia, vacio.nivel, vacio.etapa, vacio.animo, vacio.premios], [0, 1, 0, "tranquilo", []]);
  assert.deepEqual(vacio.avance, { tiene: 0, pide: 20 });
  // Gym lunes y martes, un vaso de agua el lunes y un pendiente cerrado el lunes.
  const habitos = [HAB("gym", "Ir al gym", { ritmo: "semanal", veces: 4 }), HAB("agua", "Tomar agua")];
  const marcas = [{ habito: "gym", dia: dia(0) }, { habito: "gym", dia: dia(1) }, { habito: "agua", dia: dia(0) }];
  const e = estadoDelCompanero({ habitos, marcas, cerrados: [dia(0)], hoy: dia(1) });
  assert.equal(e.energia, 3 * ENERGIA_POR_MARCA + ENERGIA_POR_PENDIENTE);
  assert.deepEqual(e.atributos, { fuerza: 4, salud: 2, mente: 0, orden: 1 });
  assert.deepEqual(e.premios, [{ premio: "pesa", cuantos: 2 }, { premio: "chispa", cuantos: 1 }, { premio: "gota", cuantos: 1 }]);
  assert.equal(Object.values(e.atributos).reduce((x, y) => x + y, 0), e.energia, "la energía es la suma de las cualidades");
  // Cumplir la semana del gym (4 de 4) da el premio de la semana, una sola vez aunque vaya cinco días.
  const semana = [0, 1, 3, 4].map((n) => ({ habito: "gym", dia: dia(n) }));
  const cumplida = estadoDelCompanero({ habitos, marcas: semana, cerrados: [], hoy: dia(4) });
  assert.deepEqual([cumplida.semanas, cumplida.energia], [1, 4 * ENERGIA_POR_MARCA + ENERGIA_POR_SEMANA]);
  const cinco = estadoDelCompanero({ habitos, marcas: [...semana, { habito: "gym", dia: dia(5) }], cerrados: [], hoy: dia(5) });
  assert.deepEqual([cinco.semanas, cinco.energia], [1, 5 * ENERGIA_POR_MARCA + ENERGIA_POR_SEMANA]);
  // Lo que todavía no pasa no cuenta, y una marca de un hábito desconocido vale como estrella.
  const futuro = estadoDelCompanero({ habitos, marcas: [{ habito: "gym", dia: dia(3) }, { habito: "fantasma", dia: dia(0) }], cerrados: [dia(5)], hoy: dia(1) });
  assert.deepEqual([futuro.energia, futuro.premios], [ENERGIA_POR_MARCA, [{ premio: "estrella", cuantos: 1 }]]);
  // Archivar un hábito no le quita nada al compañero.
  const archivado = estadoDelCompanero({ habitos: habitos.map((h) => ({ ...h, archivado: true })), marcas: semana, cerrados: [], hoy: dia(4) });
  assert.equal(archivado.energia, cumplida.energia);
  // Un mes constante: cuatro semanas de gym cumplidas y agua todos los días → ya es joven, camino a grande.
  const mes = [];
  for (let s = 0; s < 4; s++) {
    for (const n of [0, 1, 3, 4]) mes.push({ habito: "gym", dia: dia(7 * s + n) });
    for (let n = 0; n < 7; n++) mes.push({ habito: "agua", dia: dia(7 * s + n) });
  }
  const alMes = estadoDelCompanero({ habitos, marcas: mes, cerrados: [], hoy: dia(27) });
  assert.equal(alMes.energia, 44 * ENERGIA_POR_MARCA + 8 * ENERGIA_POR_SEMANA);
  assert.deepEqual([alMes.nivel, alMes.etapa, alMes.semanas], [3, 1, 8]);
  assert.ok(alMes.avance.tiene >= 0 && alMes.avance.tiene < alMes.avance.pide);
  assert.deepEqual(cambioDelCompanero({ nivel: 2, etapa: 0 }, { nivel: 3, etapa: 1 }), { subio: true, crecio: true });
  assert.deepEqual(cambioDelCompanero({ nivel: 3, etapa: 1 }, { nivel: 3, etapa: 1 }), { subio: false, crecio: false });
});

test("M269 el ánimo no castiga: feliz si hoy cumpliste algo, triste solo un rato si ayer no se pudo, y dormido si pasan días", () => {
  const habitos = [HAB("agua", "Tomar agua")];
  const con = (marcas, hoy, cerrados = [], hs = habitos) => estadoDelCompanero({ habitos: hs, marcas, cerrados, hoy });
  assert.equal(con([{ habito: "agua", dia: dia(2) }], dia(2)).animo, "feliz");
  assert.equal(con([], dia(2), [dia(2)]).animo, "feliz", "cerrar un pendiente también lo alegra");
  assert.equal(con([{ habito: "agua", dia: dia(1) }], dia(2)).animo, "tranquilo", "ayer sí cumplió: amanece tranquilo");
  // Antier sí, ayer no (y tocaba): triste. Con una sola cosa de hoy se le pasa. No pierde nada.
  const triste = con([{ habito: "agua", dia: dia(0) }], dia(2));
  assert.equal(triste.animo, "triste");
  assert.equal(triste.energia, ENERGIA_POR_MARCA, "la energía no baja");
  assert.equal(con([{ habito: "agua", dia: dia(0) }, { habito: "agua", dia: dia(2) }], dia(2)).animo, "feliz");
  // Si ayer no tocaba nada (piano lun-mié-vie, ayer martes), no hay por qué estar triste.
  const piano = [HAB("piano", "Practicar piano", PIANO)];
  assert.equal(con([{ habito: "piano", dia: dia(0) }], dia(2), [], piano).animo, "tranquilo");
  // Un hábito archivado no entristece a nadie.
  assert.equal(con([{ habito: "agua", dia: dia(0) }], dia(2), [], [{ ...habitos[0], archivado: true }]).animo, "tranquilo");
  // Tres días sin nada: se duerme, y despierta en cuanto se cumple algo.
  assert.equal(DIAS_PARA_DORMIR, 3);
  assert.equal(con([{ habito: "agua", dia: dia(0) }], dia(3)).animo, "dormido");
  assert.equal(con([{ habito: "agua", dia: dia(0) }], dia(30)).energia, ENERGIA_POR_MARCA, "un mes después sigue con todo lo suyo");
  assert.equal(con([{ habito: "agua", dia: dia(0) }, { habito: "agua", dia: dia(30) }], dia(30)).animo, "feliz");
  // Nunca ha hecho nada: acaba de llegar.
  assert.equal(con([], dia(5)).animo, "tranquilo");
  // Las frases no regañan.
  for (const animo of ["feliz", "tranquilo", "triste", "dormido"]) {
    const f = fraseDeAnimo(animo, "Pipo");
    assert.ok(f.startsWith("Pipo "), f);
    assert.doesNotMatch(f, /fallaste|perdiste|castigo|racha|mal\b/i, f);
  }
});

test("M270 «Deshacer» también deshace el premio: nada del compañero se guarda aparte del historial", () => {
  const b = base();
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, dias: "1,2,4,5", clase: "gimnasio" });
  ejecutar(b, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("07:00"));
  const estado = (hoy = DIA) => {
    const t = leer(b);
    return estadoDelCompanero({
      habitos: [...t.habitos, ...t.habitosDeAntes].map((h) => ({ ...h, creadoEl: DIA, archivado: !!h.archivado })),
      marcas: t.marcas,
      cerrados: t.fichas.filter((f) => f.hecha).map(() => DIA),
      hoy,
    });
  };
  assert.equal(estado().energia, 0);
  marcar(b, "m1", "gym", DIA);
  ejecutar(b, "c1", { tipo: "cerrar", id: "f1" }, a("10:00"));
  assert.deepEqual([estado().energia, estado().animo], [ENERGIA_POR_MARCA + ENERGIA_POR_PENDIENTE, "feliz"]);
  assert.deepEqual(estado().premios.map((p) => p.premio), ["chispa", "pesa"]);
  ejecutar(b, "d1", { tipo: "desmarcar", habito: "gym", dia: DIA }, a("10:05"));
  assert.deepEqual(estado().premios, [{ premio: "chispa", cuantos: 1 }]);
  ejecutar(b, "r1", { tipo: "abrir", id: "f1" }, a("10:06"));
  assert.deepEqual([estado().energia, estado().premios], [0, []]);
  // Archivado, sigue contando lo que dio.
  marcar(b, "m2", "gym", DIA, a("11:00"));
  ejecutar(b, "ar", { tipo: "habito_archivar", id: "gym", archivado: true }, a("11:05"));
  assert.equal(leer(b).habitos.length, 0);
  assert.equal(leer(b).habitosDeAntes.length, 1);
  assert.deepEqual(estado().premios, [{ premio: "pesa", cuantos: 1 }]);
  // No existe ninguna tabla ni ajuste de «puntos»: lo único guardado del compañero es cuál es y cómo se llama.
  const claves = b.getAllSync("SELECT clave FROM ajuste").map((x) => x.clave);
  assert.ok(!claves.some((c) => /energia|nivel|premio|punto/.test(c)));
});

// --- Los dibujos --------------------------------------------------------------------------------------------------------

test("M271 dibujos: diez compañeros con tres etapas de 64×64, el huevo y un premio de 32×32 por cada premio del catálogo; cada cara tiene sus dos ojos", async () => {
  // Hasta la 0.9.1 eran de 16×16 (premios de 8×8) y un ojo eran dos «E» en vertical. El dueño pidió más detalle:
  // desde la 0.10.0 fueron de 32×32 (premios de 16×16). En la 0.16.0 pidió «mucha más definición»: ahora son de 64×64
  // (premios de 32×32), un ojo es un bloque redondeado de 4 a 6 de ancho por 6 a 8 de alto con iris «e» y brillos «W»,
  // el ojo cerrado es un arco y la lágrima es una gota.
  const { ESPECIES, HUEVO, PREMIOS, LADO, LADO_DE_PREMIO } = await import("../nucleo/criaturas.ts");
  const { caraSegunAnimo, coronillaDe, ojosDe, tramosDe } = await import("../nucleo/pixeles.ts");
  const { NOMBRE_DE_PREMIO } = await import("../nucleo/premios.ts");
  assert.equal(LADO, 64);
  assert.equal(LADO_DE_PREMIO, 32);
  assert.deepEqual(ESPECIES.map((e) => e.clave), ["ajolote", "colibri", "xolo", "jaguar", "conejo", "tlacuache", "tortuga", "tecolote", "monarca", "nopal"]);
  assert.equal(new Set(ESPECIES.map((e) => e.nombre)).size, 10);
  const revisar = (dibujo, lado, quien) => {
    assert.equal(dibujo.filas.length, lado, `${quien}: ${dibujo.filas.length} filas`);
    for (const f of dibujo.filas) assert.equal(f.length, lado, `${quien}: una fila mide ${f.length}`);
    const letras = new Set(dibujo.filas.join("").replaceAll(".", ""));
    for (const l of letras) assert.match(dibujo.colores[l] ?? "", /^#[0-9A-Fa-f]{6}$/, `${quien}: la letra ${l} no tiene color`);
    assert.ok(letras.size >= 2, `${quien}: dibujo vacío`);
    // Los tramos cubren exactamente los pixeles pintados.
    const pintados = dibujo.filas.join("").replaceAll(".", "").length;
    assert.equal(tramosDe(dibujo.filas, dibujo.colores).reduce((n, t) => n + t.ancho, 0), pintados, `${quien}: los tramos no cubren el dibujo`);
  };
  const cuenta = (filas, letra) => filas.join("").split(letra).length - 1;
  for (const e of ESPECIES) {
    assert.ok(e.nombre && e.lema && e.lema.length <= 60, `${e.clave}: nombre y lema`);
    assert.equal(e.formas.length, 3, `${e.clave}: tres etapas`);
    const pintados = e.formas.map((filas) => filas.join("").replaceAll(".", "").length);
    assert.ok(pintados[0] < pintados[1] && pintados[1] < pintados[2], `${e.clave}: cada etapa es más grande que la anterior (${pintados.join(", ")})`);
    e.formas.forEach((filas, i) => {
      const quien = `${e.clave} etapa ${i}`;
      revisar({ filas, colores: e.colores }, 64, quien);
      assert.equal(cuenta(filas, "T"), 0, `${quien}: la «T» es de la lágrima y no se dibuja`);
      const ojos = ojosDe(filas);
      assert.equal(ojos.length, 2, `${quien}: debe tener dos ojos y tiene ${ojos.length}`);
      assert.equal(ojos[0].y0, ojos[1].y0, `${quien}: los ojos van a la misma altura`);
      let deOjos = 0;
      for (const o of ojos) {
        const [ancho, alto] = [o.x1 - o.x0 + 1, o.y1 - o.y0 + 1];
        assert.ok(ancho >= 4 && ancho <= 6 && alto >= 6 && alto <= 8, `${quien}: un ojo mide ${ancho}×${alto}`);
        // El bloque del ojo está completo: todo es «E», «e» o «W», salvo sus cuatro esquinas, que van redondeadas.
        for (let y = o.y0; y <= o.y1; y++)
          for (let x = o.x0; x <= o.x1; x++) {
            const esquina = (x === o.x0 || x === o.x1) && (y === o.y0 || y === o.y1);
            if (esquina) assert.ok(!"EWe".includes(filas[y][x]), `${quien}: la esquina ${x},${y} del ojo no está redondeada`);
            else assert.ok("EWe".includes(filas[y][x]), `${quien}: el ojo tiene un hueco en ${x},${y}`);
          }
        deOjos += ancho * alto - 4;
        // Bajo cada ojo hay piel: ahí cae la lágrima.
        assert.ok(!".KEWe".includes(filas[o.y1 + 2][o.x0 + 1]), `${quien}: bajo el ojo no hay piel`);
      }
      assert.equal(cuenta(filas, "E") + cuenta(filas, "W") + cuenta(filas, "e"), deOjos, `${quien}: «E», «e» y «W» solo se usan en los ojos`);
      // Cada cara conserva el tamaño y cambia el dibujo; feliz y tranquilo son el dibujo tal cual.
      for (const cara of ["triste", "dormido", "cansado", "parpadeo"]) {
        const otra = caraSegunAnimo(filas, cara);
        assert.equal(otra.length, 64);
        assert.ok(otra.every((f) => f.length === 64));
        assert.notDeepEqual(otra, filas, `${quien}: ${cara} se ve igual que contento`);
        revisar({ filas: otra, colores: { ...e.colores, T: "#6FB7E9" } }, 64, `${quien} ${cara}`);
      }
      assert.deepEqual(caraSegunAnimo(filas, "feliz"), filas);
      assert.deepEqual(caraSegunAnimo(filas, "tranquilo"), filas);
      // Dormido y parpadeo: de cada ojo queda un arco (la raya de abajo y sus dos puntas), sin iris ni brillo, en los
      // dos renglones de abajo de donde estaba el ojo. Cansado: queda la mitad de abajo, sin brillo.
      for (const cara of ["dormido", "parpadeo"]) {
        const cerrada = caraSegunAnimo(filas, cara);
        assert.equal(cuenta(cerrada, "W") + cuenta(cerrada, "e"), 0, `${quien}: ${cara} no deja brillo ni iris`);
        assert.equal(cuenta(cerrada, "E"), ojos.reduce((n, o) => n + (o.x1 - o.x0 + 1), 0), `${quien}: ${cara} deja un arco por ojo`);
        cerrada.forEach((f, y) => [...f].forEach((l, x) => l === "E" && assert.ok(ojos.some((o) => x >= o.x0 && x <= o.x1 && y >= o.y1 - 1 && y <= o.y1), `${quien}: ${cara} pinta fuera del ojo`)));
      }
      const cansado = caraSegunAnimo(filas, "cansado");
      assert.ok(ojosDe(cansado).every((o, k) => o.y1 - o.y0 + 1 < ojos[k].y1 - ojos[k].y0 + 1 && o.y1 === ojos[k].y1), `${quien}: cansado entrecierra los ojos`);
      assert.equal(cuenta(cansado, "W"), 0, `${quien}: un ojo entrecerrado no brilla`);
      // El parpadeo no cambia nada más que los ojos (las chapitas se quedan); triste, dormido y cansado las pierden.
      assert.equal(cuenta(caraSegunAnimo(filas, "parpadeo"), "P"), cuenta(filas, "P"), `${quien}: parpadear no quita las chapitas`);
      for (const cara of ["triste", "dormido", "cansado"]) assert.equal(cuenta(caraSegunAnimo(filas, cara), "P"), 0, `${quien}: ${cara} no lleva chapitas`);
      const gota = cuenta(caraSegunAnimo(filas, "triste"), "T");
      assert.ok(gota >= 4 && gota <= 7, `${quien}: triste lleva su lágrima (una gota de hasta siete cuadritos) y tiene ${gota}`);
      // La corona se apoya a media cabeza, sobre cuadritos pintados y dentro del dibujo.
      const cima = coronillaDe(filas);
      assert.ok(cima.y >= 0 && cima.y < ojos[0].y0 && cima.x > ojos[0].x1 && cima.x <= ojos[1].x0, `${quien}: la corona quedaría en ${cima.x},${cima.y}`);
    });
  }
  revisar(HUEVO, 64, "huevo");
  for (const clave of PREMIOS_DEL_CATALOGO) {
    assert.ok(PREMIOS[clave], `falta el dibujo del premio ${clave}`);
    assert.ok(NOMBRE_DE_PREMIO[clave], `falta el nombre del premio ${clave}`);
  }
  for (const [clave, dibujo] of Object.entries(PREMIOS)) {
    revisar(dibujo, 32, "premio " + clave);
    assert.ok(NOMBRE_DE_PREMIO[clave], `el premio ${clave} no tiene nombre`);
  }
  // La corona (nivel 10) es un premio que se lleva puesto: ancha, baja y con la base en el renglón 24 (de 32).
  const corona = PREMIOS.corona.filas;
  const pintadas = corona.map((f, y) => (f.replaceAll(".", "").length ? y : -1)).filter((y) => y >= 0);
  assert.equal(pintadas[pintadas.length - 1], 24, "la base de la corona");
  assert.ok(pintadas.length <= 18, "la corona es baja");
});
