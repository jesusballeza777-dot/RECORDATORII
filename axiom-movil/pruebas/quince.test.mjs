// Nemi 0.15.0: las respuestas del dueño a las diez preguntas. Todo con Haiku, títulos en el widget, anclas nuevas,
// apuntar en el calendario, recibir lo compartido, el diario del compañero y la búsqueda que perdona palabras.
import test from "node:test";
import assert from "node:assert/strict";
import { MODELO_DE_NEMI, ENTRADA_LARGA, costoEnMicros, costoEstimado, modeloPara } from "../nucleo/modelos.ts";
import { cuerpoDe, cuerpoDeLectura, cabecerasDe } from "../nucleo/peticion.ts";
import { ANCLAS, faltaEnPlan, leerPlanDicho, limpiarPlan } from "../nucleo/plan.ts";
import { MINUTOS_DE_EVENTO, eventoDe, textoDeEvento } from "../nucleo/cita.ts";
import { LARGO_DE_COMPARTIDO, avisoDeCompartido, leerCompartido } from "../nucleo/compartido.ts";
import { diarioDe } from "../nucleo/diario.ts";
import { armarReporte, tramoDe } from "../nucleo/reporte.ts";
import { GRUPOS, buscarEn, distancia, palabraParecida, raizDe } from "../nucleo/busqueda.ts";
import { proponer, abrirSesion, recibir } from "../nucleo/captura.ts";
import { buscar, buscarApuntes, guardarAjuste, leerAjustes, movimientosEntre } from "../datos/consultas.ts";
import { inicioDelDia, sumarDias } from "../dominio/fechas.ts";
import { ZONA, DIA, a, base, ejecutar, leer } from "./apoyo.mjs";

const alta = (b, id, titulo, dia = DIA, aviso = null, cuando = a("08:00")) => ejecutar(b, id, { tipo: "alta", titulo, dia, aviso, meta: null, origen: "teclado", zona: ZONA }, cuando);

test("Q01 todo lo de Claude va por el modelo chico, y la cuenta conoce su tarifa de entrada larga", () => {
  assert.equal(MODELO_DE_NEMI, "claude-haiku-5-5");
  for (const tarea of ["platica", "pregunta", "papel", "leer"]) assert.equal(modeloPara(tarea, "capaz"), "claude-haiku-5-5");
  // Hasta 100 mil tokens de entrada, la tarifa de siempre; un token más, cinco veces.
  const corta = costoEnMicros(MODELO_DE_NEMI, { entrada: ENTRADA_LARGA, salida: 0 });
  const larga = costoEnMicros(MODELO_DE_NEMI, { entrada: ENTRADA_LARGA + 1, salida: 0 });
  assert.equal(corta, 10_000);
  assert.equal(larga, 50_001);
  // Un PDF largo (más de 40 páginas) ya se estima con la tarifa larga: el aviso de costo no se queda corto.
  assert.ok(costoEstimado(MODELO_DE_NEMI, { paginas: 60 }) > 5 * costoEstimado(MODELO_DE_NEMI, { paginas: 10 }));
  // Al modelo chico no se le pide respaldo en el servidor (no lo tiene) ni su cabecera.
  const llamada = { modelo: MODELO_DE_NEMI, sistema: "s", momento: "m", mensajes: [{ role: "user", content: "hola" }], herramientas: [], salidaMaxima: 2000, esfuerzo: "low", plazo: 1000 };
  assert.equal("fallbacks" in cuerpoDe(llamada), false);
  assert.equal("anthropic-beta" in cabecerasDe("k", MODELO_DE_NEMI), false);
  assert.equal(cuerpoDeLectura(MODELO_DE_NEMI, { clase: "foto", tipo: "image/jpeg", base64: "QUJD" }).model, "claude-haiku-5-5");
});

test("Q02 las anclas nuevas: «Al salir del trabajo» y «Después del gym», en el orden del día, válidas y entendidas al dictarlas", () => {
  assert.deepEqual(ANCLAS, ["Al despertar", "Después de desayunar", "Después de comer", "Al salir del trabajo", "Al llegar del trabajo", "Después del gym", "Después de cenar", "Antes de dormir"]);
  for (const x of ANCLAS) assert.equal(faltaEnPlan(limpiarPlan({ cuando: x })), null, x);
  assert.deepEqual(leerPlanDicho("Al salir del trabajo voy a caminar en el parque"), { cuando: "Al salir del trabajo", accion: "caminar", donde: "en el parque" });
  assert.deepEqual(leerPlanDicho("Después del gym voy a estirar en casa"), { cuando: "Después del gym", accion: "estirar", donde: "en casa" });
});

test("Q03 los títulos en el widget vienen encendidos, se pueden apagar y no dependen de «ocultar contenido»", () => {
  const b = base();
  assert.equal(leerAjustes(b).titulosEnWidget, true);
  assert.equal(leerAjustes(b).ocultarContenido, true, "los avisos siguen ocultos de fábrica");
  guardarAjuste(b, "titulosEnWidget", false, a("08:00"));
  assert.equal(leerAjustes(b).titulosEnWidget, false);
  assert.equal(leerAjustes(b).ocultarContenido, true);
});

test("Q04 apuntar en el calendario: con hora, un evento de una hora; sin hora, de todo el día; nunca se inventa una hora", () => {
  const conHora = eventoDe({ titulo: "  Dentista   con la Dra. Ruiz ", dia: DIA, aviso: a("17:00"), paso: "Llevar estudios", nota: null }, ZONA);
  assert.deepEqual(conHora, { titulo: "Dentista con la Dra. Ruiz", inicio: a("17:00"), fin: a("18:00"), todoElDia: false, nota: "Siguiente paso: Llevar estudios\nApuntado desde Nemi." });
  assert.equal(MINUTOS_DE_EVENTO, 60);
  assert.match(textoDeEvento(conHora, "17:00"), /a las 17:00, con una hora/);
  // Sin aviso: todo el día, de medianoche a medianoche en UTC (así lo pide Android para «todo el día»).
  const sinHora = eventoDe({ titulo: "Comprar tóner", dia: DIA, aviso: null }, ZONA);
  assert.deepEqual([sinHora.todoElDia, sinHora.inicio, sinHora.fin], [true, "2027-01-04T00:00:00Z", "2027-01-05T00:00:00Z"]);
  assert.match(textoDeEvento(sinHora, ""), /todo el día/);
  // El aviso de un recibo suena días antes: esa hora NO es la del pendiente, así que va de todo el día en su día.
  const recibo = eventoDe({ titulo: "Pagar la luz", dia: "2027-01-20", aviso: a("09:00", "2027-01-16") }, ZONA);
  assert.deepEqual([recibo.todoElDia, recibo.inicio], [true, "2027-01-20T00:00:00Z"]);
  // Un aviso a las 11 de la noche de Monterrey ya es «mañana» en UTC: sigue siendo del día local.
  assert.equal(eventoDe({ titulo: "Llamar", dia: DIA, aviso: a("23:00") }, ZONA).todoElDia, false);
  assert.equal(eventoDe({ titulo: "x".repeat(400), dia: DIA, aviso: null }, ZONA).titulo.length, 120);
});

test("Q05 lo que comparte otra app se revisa y se recorta: texto en una línea, y de foto solo la copia que dejó Nemi", () => {
  assert.deepEqual(leerCompartido({ clase: "texto", texto: "  Junta con\nAna\tel jueves \u0000 a las 5 " }), { clase: "texto", texto: "Junta con Ana el jueves a las 5", recortado: false });
  const largo = leerCompartido({ clase: "texto", texto: "palabra ".repeat(200) });
  assert.equal(largo.recortado, true);
  assert.ok(largo.texto.length <= LARGO_DE_COMPARTIDO);
  assert.match(avisoDeCompartido(largo), /se recortó/);
  assert.deepEqual(leerCompartido({ clase: "foto", uri: "file:///data/user/0/mx.nemi/cache/compartido-1767500000000.jpg" }), { clase: "foto", uri: "file:///data/user/0/mx.nemi/cache/compartido-1767500000000.jpg" });
  assert.match(avisoDeCompartido({ clase: "foto", uri: "x" }), /tú decides si se guarda/);
  // Nada de esto pasa: vacío, otra clase, la dirección de otra app, una ruta que se sale, otro nombre u otra cosa.
  for (const malo of [null, 7, "hola", {}, { clase: "texto", texto: "   " }, { clase: "texto", texto: 5 }, { clase: "video", uri: "file:///a/compartido-1.jpg" }, { clase: "foto", uri: "content://com.whatsapp/foto.jpg" }, { clase: "foto", uri: "file:///cache/../databases/compartido-1.jpg" }, { clase: "foto", uri: "file:///cache/axiom.db" }, { clase: "foto", uri: "file:///cache/compartido-1.jpg?x=1" }, { clase: "foto", uri: "https://ejemplo.mx/compartido-1.jpg" }])
    assert.equal(leerCompartido(malo), null, JSON.stringify(malo));
});

test("Q06 un texto que llega de otra app nunca se guarda solo: entra como texto escrito y, además, con la revisión forzada", () => {
  const datos = { ahora: a("09:00"), zona: ZONA, fichas: [], metas: [], habitos: [{ id: "h1", nombre: "Leer", ritmo: "diario", veces: 7, detalle: null, hora: null, archivado: 0 }] };
  const FRASES = ["Agrega a mis pendientes de hoy comprar leche", "Nota: la clave del wifi es agave", "Ya leí"];
  const seGuardaSola = (p) => p.tipo === "guardar" || p.directa === true;
  // Candado 1: lo compartido entra como texto escrito, y un texto escrito nunca se guarda solo.
  for (const frase of FRASES) assert.equal(seGuardaSola(proponer(abrirSesion("s", "teclado", a("09:00"), ZONA), frase, { ...datos, revisarSiempre: false })), false, frase);
  // Candado 2: aunque algún día cambiara lo anterior, lo compartido fuerza la revisión. Con una frase dictada completa
  // (lo único que hoy se guarda solo) se ve la diferencia.
  const dictada = (frase, revisarSiempre) => proponer(recibir(abrirSesion("s", "voz", a("09:00"), ZONA), { sesion: "s", tipo: "final", texto: frase }), frase, { ...datos, revisarSiempre });
  assert.ok(FRASES.some((f) => seGuardaSola(dictada(f, false))), "dictadas y sin revisión, alguna sí se guardaría sola");
  for (const frase of FRASES) assert.equal(seGuardaSola(dictada(frase, true)), false, frase);
});

/** El reporte de una semana, armado igual que en la pantalla. */
function semana(b, hoy, atras = 0) {
  const tramo = tramoDe("semana", hoy, atras);
  const previo = tramoDe("semana", hoy, atras + 1);
  const t = leer(b);
  return armarReporte({ fichas: t.fichas, movimientos: movimientosEntre(b, inicioDelDia(previo.desde, ZONA), inicioDelDia(sumarDias(tramo.hasta, 1), ZONA)), habitos: t.habitos, marcas: t.marcas, metas: t.metas, apuntes: t.apuntes }, tramo, hoy, ZONA, previo);
}

test("Q07 el diario del compañero cuenta la semana con los números del reporte, en primera persona y sin regaños", () => {
  const b = base(a("07:00"));
  alta(b, "f1", "Ir al banco", DIA, null, a("07:10"));
  alta(b, "f2", "Comprar tóner", DIA, null, a("07:11"));
  alta(b, "f3", "Llamar a Ana", "2027-01-05", null, a("07:12"));
  alta(b, "f4", "Renovar licencia", "2027-01-06", null, a("07:13"));
  ejecutar(b, "c1", { tipo: "cerrar", id: "f1" }, a("10:00"));
  ejecutar(b, "c2", { tipo: "cerrar", id: "f2" }, a("11:00"));
  ejecutar(b, "c3", { tipo: "cerrar", id: "f3" }, a("10:00", "2027-01-05"));
  ejecutar(b, "h1", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7 }, a("07:20"));
  ejecutar(b, "h2", { tipo: "habito", nombre: "Piano", ritmo: "semanal", veces: 3 }, a("07:21"));
  for (let i = 0; i < 7; i++) ejecutar(b, "m" + i, { tipo: "marcar", habito: "h1", dia: sumarDias(DIA, i) }, a("21:00", sumarDias(DIA, i)));
  ejecutar(b, "mp", { tipo: "marcar", habito: "h2", dia: DIA }, a("21:05"));
  // Vista el lunes siguiente: la semana del 4 al 10 ya cerró.
  const cerrada = semana(b, "2027-01-11", 1);
  const d = diarioDe(cerrada, "Pipo", []);
  assert.equal(d.titulo, "Diario de Pipo");
  assert.equal(d.parrafos[0], "Esta semana te vi completar 3 pendientes. El lunes fue tu mejor día, con 2.");
  assert.equal(d.parrafos[1], "Quedó 1 por hacer. Sigue con su fecha hasta que tú lo muevas: yo no muevo nada.");
  assert.equal(d.parrafos[2], "Cumplió su semana: «Leer». Eso me pone contento.");
  assert.equal(d.parrafos[3], "«Piano» avanzó sin llegar a la semana completa. Cuenta lo hecho.");
  assert.match(d.parrafos.at(-1), /^Una idea para la semana nueva: ponle a «Piano» un plan de «después de…»/);
  // Si «Piano» ya tiene plan, no se le propone otro.
  assert.doesNotMatch(diarioDe(cerrada, "Pipo", ["h2"]).parrafos.join(" "), /ponle a «Piano»/);
  // Nunca regaña ni habla de rachas.
  for (const texto of [d.parrafos.join(" "), diarioDe(semana(base(), DIA), "", []).parrafos.join(" ")]) assert.doesNotMatch(texto, /fallaste|racha|mal|debiste|perdiste|flojo/i);
  // Sin compañero con nombre, una semana vacía y una en curso.
  assert.equal(diarioDe(cerrada, "", []).titulo, "Diario de tu compañero");
  assert.deepEqual(diarioDe(semana(base(), DIA), "Pipo").parrafos, ["Esta semana todavía no apunto nada. Aquí estoy para cuando empieces."]);
  const enCurso = diarioDe(semana(b, "2027-01-05"), "Pipo");
  assert.match(enCurso.parrafos[0], /^En lo que va de la semana te vi completar 3 pendientes/);
  assert.doesNotMatch(enCurso.parrafos.join(" "), /Una idea para la semana nueva/);
  // Solo hay diario en el reporte semanal.
  const t = leer(b);
  const mes = armarReporte({ fichas: t.fichas, movimientos: [], habitos: t.habitos, marcas: t.marcas, metas: t.metas, apuntes: t.apuntes }, tramoDe("mes", DIA), DIA, ZONA);
  assert.deepEqual(diarioDe(mes, "Pipo").parrafos, []);
});

test("Q08 la búsqueda perdona un dedazo: una letra de más, de menos, cambiada o dos volteadas; y no adivina si hay duda", () => {
  assert.deepEqual([distancia("poliza", "poliza"), distancia("polisa", "poliza"), distancia("rutnia", "rutina"), distancia("vigencia", "vijenca"), distancia("gato", "perro")], [0, 1, 1, 2, 3]);
  assert.equal(palabraParecida("polis", ["poliz", "recib"]), "poliz");
  assert.equal(palabraParecida("polis", ["poliz", "polit"]), null, "dos se parecen igual: no se adivina");
  assert.equal(palabraParecida("gat", ["gato"]), null, "palabras cortas no se corrigen");
  assert.equal(palabraParecida("12345", ["12346"]), null, "los números nunca se corrigen");
  const papeles = [
    { id: "poliza", texto: "Póliza del auto con vigencia al 12 de marzo de 2027", titulo: "Póliza del auto" },
    { id: "gym", texto: "Rutina de gimnasio: pierna los viernes" },
    { id: "medico", texto: "Cita con el médico el martes a las 10" },
  ];
  const halla = (q) => buscarEn(papeles, q).map((h) => h.id);
  assert.deepEqual(halla("polisa del carro"), ["poliza"], "dedazo + sinónimo");
  assert.deepEqual(halla("vijencia"), ["poliza"]);
  assert.deepEqual(halla("rutnia"), ["gym"]);
  assert.deepEqual(halla("gym"), ["gym"], "gym = gimnasio");
  assert.deepEqual(halla("doctor"), ["medico"]);
  assert.deepEqual(halla("zapatos"), [], "lo que no está, no está");
  // La frase citada es la del texto, no la del dedazo.
  assert.match(buscarEn(papeles, "vijencia")[0].frase, /vigencia al 12 de marzo/);
});

test("Q09 los grupos de palabras no se pisan entre sí (una palabra pertenece a un solo grupo)", () => {
  const visto = new Map();
  const repetidas = [];
  GRUPOS.forEach((g, i) => g.forEach((p) => { const r = raizDe(p); if (visto.has(r) && visto.get(r) !== i) repetidas.push(r); visto.set(r, i); }));
  // «cobra» (cuánto cobra) y «cobrar» (pagar) ya compartían raíz desde la 0.12.0; nada nuevo se repite.
  assert.deepEqual(repetidas, ["cobr"]);
  assert.ok(GRUPOS.length >= 36);
});

test("Q10 «Buscar en todos mis pendientes» y en las notas: primero lo exacto, después lo que habla de lo mismo", () => {
  const b = base();
  alta(b, "f1", "Cita con el médico");
  alta(b, "f2", "Pagar la póliza del carro");
  alta(b, "f3", "Doctor: pedir resultados");
  alta(b, "f4", "Comprar pan");
  const titulos = (q) => buscar(b, q).map((f) => f.titulo);
  assert.deepEqual(titulos("doctor"), ["Doctor: pedir resultados", "Cita con el médico"], "lo exacto primero; luego el sinónimo");
  assert.deepEqual(titulos("polisa"), ["Pagar la póliza del carro"], "con dedazo");
  assert.deepEqual(titulos("seguro del auto"), ["Pagar la póliza del carro"], "con otras palabras");
  assert.deepEqual(titulos("pan"), ["Comprar pan"]);
  assert.deepEqual(titulos("doctor pan"), [], "lo parecido solo entra si cubre todo lo buscado");
  assert.deepEqual(titulos("   "), []);
  ejecutar(b, "n1", { tipo: "apunte", texto: "La rutina del gimnasio cambia en febrero", dia: DIA }, a("09:00"));
  assert.deepEqual(buscarApuntes(b, "gym").map((n) => n.texto), ["La rutina del gimnasio cambia en febrero"]);
});
