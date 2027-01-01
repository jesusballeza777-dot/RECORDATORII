// Lo nuevo de la 0.10.0: cuidar al compañero con los premios, el reto de la semana, su historia, lo que dice en su
// burbuja, los datos curiosos, dictar un objetivo con sus días y la estructura 5. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { ATRIBUTOS, CUALIDAD_DE_PREMIO, OBJETIVOS, PREMIOS_RAROS } from "../nucleo/catalogo.ts";
import { ENERGIA_POR_MARCA, estadoDelCompanero, nivelDe } from "../nucleo/companero.ts";
import { BAJA_POR_DIA, BARRA_AL_EMPEZAR, PISO_DE_BARRA, SUBE_UNA_CHISPA, TOPE_DE_BARRA, cualidadesDe, esperadasDe, estadoDeCuidado, fraseDeVitalidad, loQueNecesita, subeCon } from "../nucleo/cuidado.ts";
import { DATOS_CURIOSOS } from "../nucleo/curiosos.ts";
import { ESPECIES } from "../nucleo/criaturas.ts";
import { leerHabitoNuevo } from "../nucleo/dichos.ts";
import { historiaDe, SEMANAS_EN_LA_HISTORIA } from "../nucleo/historia.ts";
import { horaDeReloj, mensajeAlCumplir, mensajeDe, mensajesPosibles } from "../nucleo/mensajes.ts";
import { avanceDelReto, retoCumplido, retoDe, SEMANAS_POR_TROFEO } from "../nucleo/retos.ts";
import { entradaDelCompanero } from "../datos/companero.ts";
import { premiosDe, registroDeCuidados } from "../datos/consultas.ts";
import { VERSION_DEL_ESQUEMA, versionDe } from "../datos/migraciones.ts";
import { exportar, leerContenido, restaurar } from "../datos/respaldo.ts";
import { ZONA, DIA, a, base, ejecutar, leer, historial, cuenta, preparar, antesDeLa7, SIN_LA_7 } from "./apoyo.mjs";

// DIA es el lunes 4 de enero de 2027.
const dia = (n) => new Date(Date.UTC(2027, 0, 4 + n)).toISOString().slice(0, 10);
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debió fallar con «${codigo}»`);
const H = (id, nombre, extra = {}) => ({ id, nombre, ritmo: "diario", veces: 7, creadoEl: "2026-12-01", ...extra });
const GYM = H("gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, clase: "gimnasio" });
const LEER = H("leer", "Leer", { clase: "leer" });
const habito = (b, id, nombre, extra = {}, cuando = a("07:00")) => ejecutar(b, id, { tipo: "habito", nombre, ritmo: "diario", veces: 7, ...extra }, cuando);
const marcar = (b, id, h, d, cuando = a("20:00", d)) => ejecutar(b, id, { tipo: "marcar", habito: h, dia: d }, cuando);
const cuidar = (b, id, premios, d = DIA, cuando = a("21:00", d)) => ejecutar(b, id, { tipo: "cuidar", premios, dia: d, zona: ZONA, origen: "teclado" }, cuando);
const estado = (b, hoy) => estadoDelCompanero(entradaDelCompanero(leer(b), ZONA, hoy));
const cuidado = (b, hoy) => {
  const t = leer(b);
  const e = entradaDelCompanero(t, ZONA, hoy);
  return estadoDeCuidado({ habitos: e.habitos, cuidados: t.cuidados, ganados: estadoDelCompanero(e).premios, hoy });
};

test("M272 una barra sin alimentar no baja ni cuenta; el primer premio la despierta y después baja despacio, con piso", () => {
  const x = (cuidados, hoy) => estadoDeCuidado({ habitos: [GYM, LEER], cuidados, ganados: [], hoy });
  const nada = x([], dia(40));
  for (const { clave } of ATRIBUTOS) assert.deepEqual([nada.barras[clave].valor, nada.barras[clave].alimentada, nada.barras[clave].nivel], [BARRA_AL_EMPEZAR, false, "nueva"]);
  assert.deepEqual([nada.vitalidad, nada.estado, nada.necesita], [null, "nuevo", null], "sin darle nada nunca está «mal»: está esperando");
  // Una pesa el lunes: fuerza despierta y sube; las demás siguen esperando.
  const sube = subeCon("pesa", 4);
  const lunes = x([{ dia: dia(0), premios: { pesa: 1 } }], dia(0));
  assert.deepEqual([lunes.barras.fuerza.valor, lunes.barras.fuerza.alimentada], [BARRA_AL_EMPEZAR + sube, true]);
  assert.equal(lunes.barras.mente.alimentada, false);
  assert.equal(lunes.vitalidad, BARRA_AL_EMPEZAR + sube, "solo cuentan las barras que ya despertaron");
  // Baja 8 por día, nunca más, y se detiene en el piso.
  for (let n = 1; n <= 12; n++) assert.equal(x([{ dia: dia(0), premios: { pesa: 1 } }], dia(n)).barras.fuerza.valor, Math.max(PISO_DE_BARRA, BARRA_AL_EMPEZAR + sube - n * BAJA_POR_DIA), `día ${n}`);
  assert.equal(x([{ dia: dia(0), premios: { pesa: 1 } }], dia(400)).barras.fuerza.valor, PISO_DE_BARRA, "ni en un año baja del piso");
  // Un solo premio se nota y el tope es 100.
  const bajo = x([{ dia: dia(0), premios: { pesa: 1 } }], dia(30));
  assert.deepEqual([bajo.barras.fuerza.nivel, bajo.necesita, bajo.estado], ["baja", "fuerza", "cansado"]);
  const repuesto = x([{ dia: dia(0), premios: { pesa: 1 } }, { dia: dia(30), premios: { pesa: 1 } }], dia(30));
  assert.equal(repuesto.barras.fuerza.valor, PISO_DE_BARRA + sube);
  assert.equal(x([{ dia: dia(0), premios: { pesa: 50 } }], dia(0)).barras.fuerza.valor, TOPE_DE_BARRA);
  // Un cuidado de mañana todavía no cuenta.
  assert.equal(x([{ dia: dia(1), premios: { pesa: 1 } }], dia(0)).barras.fuerza.alimentada, false);
  // Sin objetivos vivos de una cualidad, su barra se queda en pausa y no pesa en el ánimo. El orden nunca se pausa.
  const soloLeer = estadoDeCuidado({ habitos: [{ ...GYM, archivado: true }, LEER], cuidados: [{ dia: dia(0), premios: { pesa: 1, libro: 1, chispa: 1 } }], ganados: [], hoy: dia(30) });
  assert.deepEqual([soloLeer.barras.fuerza.enPausa, soloLeer.barras.mente.enPausa, soloLeer.barras.orden.enPausa], [true, false, false]);
  assert.notEqual(soloLeer.necesita, "fuerza");
});

test("M273 cada premio sube según el plan de la persona: cumplir cuatro quintas partes de lo propuesto sostiene la barra", () => {
  assert.deepEqual([1, 2, 4, 5, 7, 12, 30].map((n) => subeCon("pesa", n)), [60, 35, 18, 14, 10, 6, 6], "un objetivo de una vez por semana llena tanto como uno diario en su semana");
  assert.equal(subeCon("pesa", 0), 60, "sin objetivos vivos se trata como uno por semana");
  assert.equal(subeCon("chispa", 0), SUBE_UNA_CHISPA, "las chispas llegan por montones y suben poco");
  assert.deepEqual(cualidadesDe("pesa"), ["fuerza"]);
  assert.deepEqual(cualidadesDe("medalla"), ["fuerza", "salud", "mente", "orden"]);
  assert.deepEqual(cualidadesDe("algo_raro"), ["orden"]);
  for (const raro of PREMIOS_RAROS) assert.equal(CUALIDAD_DE_PREMIO[raro], "todas");
  assert.equal(esperadasDe([GYM, LEER, H("yoga", "Yoga", { ritmo: "semanal", veces: 3, clase: "estirar" }), { ...GYM, id: "viejo", archivado: true }], "fuerza", dia(0)), 4);
  assert.equal(esperadasDe([{ ...GYM, creadoEl: dia(3) }], "fuerza", dia(0)), 0, "un objetivo que todavía no nacía no se esperaba ese día");
  // Ocho semanas con cada plan, dando el premio el mismo día que se gana: con el plan completo la barra termina alta;
  // con cuatro quintas partes (o lo más cercano) no se cae; sin hacer nada termina en el piso.
  for (const veces of [1, 2, 3, 4, 5, 7]) {
    const h = H("x", "Ir al gimnasio", { ritmo: veces === 7 ? "diario" : "semanal", veces, clase: "gimnasio" });
    const jugar = (porSemana) => {
      const cuidados = [];
      for (let s = 0; s < 8; s++) for (let d = 0; d < porSemana; d++) cuidados.push({ dia: dia(s * 7 + d), premios: { pesa: 1 } });
      return estadoDeCuidado({ habitos: [h], cuidados, ganados: [], hoy: dia(55) }).barras.fuerza.valor;
    };
    const completo = jugar(veces);
    const casi = jugar(Math.max(1, Math.ceil(veces * 0.8)));
    assert.ok(completo >= 40, `plan de ${veces}: cumpliéndolo completo termina el domingo en ${completo}`);
    assert.ok(casi >= 30, `plan de ${veces}: con cuatro quintas partes no se cae (${casi})`);
  }
  assert.equal(estadoDeCuidado({ habitos: [GYM], cuidados: [{ dia: dia(0), premios: { pesa: 1 } }], ganados: [], hoy: dia(55) }).barras.fuerza.valor, PISO_DE_BARRA);
});

test("M274 lo guardado es lo ganado menos lo dado (nunca menos de cero) y «darle lo que necesita» no gasta de más", () => {
  const x = { habitos: [GYM, LEER], cuidados: [{ dia: dia(0), premios: { pesa: 2 } }], ganados: [{ premio: "pesa", cuantos: 5 }, { premio: "libro", cuantos: 40 }, { premio: "chispa", cuantos: 3 }, { premio: "medalla", cuantos: 2 }], hoy: dia(0) };
  const e = estadoDeCuidado(x);
  assert.deepEqual(e.guardados, [{ premio: "libro", cuantos: 40 }, { premio: "chispa", cuantos: 3 }, { premio: "pesa", cuantos: 3 }, { premio: "medalla", cuantos: 2 }]);
  assert.equal(e.dados, 2);
  // Se deshizo una marca después de dar su premio: la cuenta no baja de cero.
  assert.deepEqual(estadoDeCuidado({ ...x, ganados: [{ premio: "pesa", cuantos: 1 }] }).guardados, []);
  // El plan llena cada barra sin pasarse: de los 40 libros solo usa los necesarios y deja el resto guardado.
  const plan = loQueNecesita(x);
  const despues = estadoDeCuidado({ ...x, cuidados: [...x.cuidados, { dia: dia(0), premios: plan }] });
  assert.equal(despues.barras.mente.valor, TOPE_DE_BARRA);
  assert.equal(plan.libro, Math.ceil((TOPE_DE_BARRA - BARRA_AL_EMPEZAR) / subeCon("libro", 7)));
  assert.ok(plan.libro < 40 && despues.guardados.find((g) => g.premio === "libro").cuantos === 40 - plan.libro);
  for (const [premio, n] of Object.entries(plan)) assert.ok(n >= 1 && n <= e.guardados.find((g) => g.premio === premio).cuantos, premio);
  // Con todo lleno ya no pide nada, y sin premios guardados tampoco.
  assert.deepEqual(loQueNecesita({ ...x, cuidados: [...x.cuidados, { dia: dia(0), premios: plan }], ganados: x.ganados.map((g) => ({ ...g, cuantos: g.cuantos + 50 })) }).libro, undefined);
  assert.deepEqual(loQueNecesita({ ...x, ganados: [] }), {});
  // Los premios raros no despiertan barras dormidas: solo suman a las que ya despertaron.
  const soloMedalla = estadoDeCuidado({ habitos: [GYM], cuidados: [{ dia: dia(0), premios: { medalla: 3 } }], ganados: [], hoy: dia(0) });
  for (const { clave } of ATRIBUTOS) assert.equal(soloMedalla.barras[clave].alimentada, false, clave);
  assert.match(fraseDeVitalidad({ estado: "nuevo", necesita: null }, "Pipo"), /primer premio/);
  assert.match(fraseDeVitalidad({ estado: "cansado", necesita: "salud" }, "Pipo"), /le falta salud/);
  for (const estado of ["nuevo", "cansado", "bien", "radiante"]) assert.doesNotMatch(fraseDeVitalidad({ estado, necesita: null }, "Pipo"), /fallaste|descuid|culpa|mal /i);
});

test("M275 «cuidar» pasa por la puerta de escritura: solo da lo que hay, no se duplica, deja historial y se puede deshacer", () => {
  const b = base();
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, clase: "gimnasio" });
  habito(b, "leer", "Leer", { clase: "leer" });
  marcar(b, "m1", "gym", DIA);
  marcar(b, "m2", "leer", DIA);
  assert.deepEqual(cuidado(b, DIA).guardados, [{ premio: "libro", cuantos: 1 }, { premio: "pesa", cuantos: 1 }]);
  // No se puede dar lo que no se ha ganado, ni un premio que no existe, ni nada, ni para un día que no llega.
  falla(() => cuidar(b, "c0", { pesa: 2 }), "invalida");
  falla(() => cuidar(b, "c0", { gota: 1 }), "invalida");
  falla(() => cuidar(b, "c0", { dragon: 1 }), "invalida");
  falla(() => cuidar(b, "c0", {}), "invalida");
  falla(() => cuidar(b, "c0", { pesa: 0 }), "invalida");
  falla(() => cuidar(b, "c0", { pesa: 1.5 }), "invalida");
  falla(() => cuidar(b, "c0", { pesa: 1 }, dia(3), a("21:00")), "invalida");
  falla(() => ejecutar(b, "c0", { tipo: "cuidar", premios: { pesa: 1 }, dia: DIA, zona: "Marte/Olimpo" }, a("21:00")), "invalida");
  assert.equal(cuenta(b, "cuidado"), 0, "ningún intento rechazado dejó rastro");
  // Se la da: la barra despierta y el premio sale de lo guardado. La energía y el nivel no cambian.
  const antes = estado(b, DIA);
  const r = cuidar(b, "c1", { pesa: 1 });
  assert.deepEqual([r.repetida, r.sinCambios], [false, false]);
  assert.deepEqual(cuidado(b, DIA).guardados, [{ premio: "libro", cuantos: 1 }]);
  assert.equal(cuidado(b, DIA).barras.fuerza.valor, BARRA_AL_EMPEZAR + subeCon("pesa", 4));
  assert.deepEqual([estado(b, DIA).energia, estado(b, DIA).nivel, estado(b, DIA).premios], [antes.energia, antes.nivel, antes.premios], "cuidar no toca lo ganado");
  // Repetir la misma orden no da dos veces; la misma clave con otros datos se rechaza.
  assert.equal(cuidar(b, "c1", { pesa: 1 }).repetida, true);
  falla(() => cuidar(b, "c1", { libro: 1 }), "repetida");
  assert.equal(cuenta(b, "cuidado"), 1);
  falla(() => cuidar(b, "c2", { pesa: 1 }), "invalida");
  const h = historial(b, "tipo='cuidar'");
  assert.deepEqual(h.map((x) => [x.orden, JSON.parse(x.despues), x.origen]), [["c1", { dia: DIA, premios: { pesa: 1 } }, "teclado"]]);
  // Deshacer: el renglón no se borra, queda anulado; el premio vuelve a estar guardado y la barra vuelve a dormir.
  assert.equal(ejecutar(b, "u1", { tipo: "descuidar", id: "c1" }, a("21:05")).sinCambios, false);
  assert.deepEqual([cuenta(b, "cuidado"), cuenta(b, "cuidado", "anulado=1")], [1, 1]);
  assert.deepEqual(cuidado(b, DIA).guardados, [{ premio: "libro", cuantos: 1 }, { premio: "pesa", cuantos: 1 }]);
  assert.equal(cuidado(b, DIA).barras.fuerza.alimentada, false);
  assert.equal(ejecutar(b, "u2", { tipo: "descuidar", id: "c1" }, a("21:06")).sinCambios, true, "deshacer dos veces no hace nada");
  falla(() => ejecutar(b, "u3", { tipo: "descuidar", id: "no-hay" }, a("21:06")), "no_existe");
  assert.deepEqual(registroDeCuidados(b).map((c) => [c.id, c.anulado]), [["c1", 1]], "el registro conserva también lo deshecho");
  // Dar el premio y después deshacer la marca que lo ganó: lo dado se queda dado y lo guardado no baja de cero.
  cuidar(b, "c3", { pesa: 1 }, DIA, a("21:10"));
  ejecutar(b, "d1", { tipo: "desmarcar", habito: "gym", dia: DIA }, a("21:20"));
  assert.deepEqual(cuidado(b, DIA).guardados, [{ premio: "libro", cuantos: 1 }]);
  assert.equal(cuidado(b, DIA).barras.fuerza.alimentada, true);
  falla(() => cuidar(b, "c4", { pesa: 1 }, DIA, a("21:30")), "invalida");
  // Un renglón ilegible vale por ningún premio: nunca inventa.
  assert.deepEqual([premiosDe("{"), premiosDe("[1]"), premiosDe('{"pesa":2,"X":1,"libro":-1,"gota":1.5}')], [{}, {}, { pesa: 2 }]);
});

test("M276 la estructura 5 agrega la tabla de cuidados sin tocar una sola fila, y deja constancia", () => {
  const b = base();
  // Desde la 0.12.0 la estructura vigente es la 7 (la biblioteca y el asistente); aquí se prueba el paso de la 4 a la 5, y que el 6 y el 7 no estorban.
  assert.equal(VERSION_DEL_ESQUEMA, 7);
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, dias: "1,2,4,5", clase: "gimnasio" });
  marcar(b, "m1", "gym", DIA);
  ejecutar(b, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("07:00"));
  // Se deja la base como la escribía la 0.9.1 (estructura 4): sin la tabla de cuidados.
  b.execSync(SIN_LA_7 + "ALTER TABLE ficha DROP COLUMN clase; DROP TABLE cuidado; PRAGMA user_version=4;");
  const TABLAS_DE_ANTES = ["meta", "ficha", "lectura", "aviso", "ajuste", "habito", "marca", "apunte"];
  // La columna nueva del pendiente (estructura 6) llega vacía: se compara todo lo demás, letra por letra.
  const foto = () => JSON.stringify(TABLAS_DE_ANTES.map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`).map(({ clase, ...f }) => (t === "ficha" ? f : { ...f, ...(clase === undefined ? {} : { clase }) }))));
  const antes = { foto: foto(), historial: JSON.stringify(historial(b)) };
  assert.deepEqual(preparar(b, a("08:00", dia(1))), { de: 4, a: VERSION_DEL_ESQUEMA });
  assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
  assert.equal(foto(), antes.foto);
  assert.deepEqual(b.getAllSync("SELECT clase FROM ficha").map((f) => f.clase), [null], "el tipo llega vacío: se deduce del título");
  assert.equal(JSON.stringify(historial(b).slice(0, -3).map(({ papel, recuerdo, ...h }) => h)), antes.historial, "el historial de antes sigue letra por letra (la 7 solo le agrega dos columnas vacías)");
  assert.deepEqual(historial(b, "tipo='migracion'").map((m) => [m.orden, m.origen]), [["migracion:5", "sistema"], ["migracion:6", "sistema"], ["migracion:7", "sistema"]]);
  assert.deepEqual(preparar(b, a("08:05", dia(1))), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA }, "repetirla no hace nada");
  assert.deepEqual(leer(b).cuidados, []);
  // Y lo nuevo funciona sobre esa base: lo que ya había ganado se le puede dar.
  cuidar(b, "c1", { pesa: 1 }, dia(1), a("09:00", dia(1)));
  assert.equal(leer(b).cuidados.length, 1);
  // Una base nueva y vacía no anota ninguna actualización.
  assert.equal(cuenta(base(), "historial", "tipo='migracion'"), 0);
});

test("M277 el reto de la semana sale del lunes y del plan de la persona; cumplirlo da una medalla y no cambia la energía", () => {
  // Cuatro semanas seguidas, cuatro retos distintos; la misma semana siempre da el mismo.
  const cuatro = [0, 7, 14, 21].map((n) => retoDe(dia(n), 10).clave);
  assert.equal(new Set(cuatro).size, 4);
  assert.deepEqual(retoDe(dia(0), 10), retoDe(dia(0), 10));
  assert.deepEqual([retoDe(dia(0), 0).clave, retoDe(dia(7), 0).clave, retoDe(dia(14), 0).clave], ["pendientes", "pendientes", "pendientes"], "sin objetivos, el reto es de pendientes");
  // El reto nunca pide más de lo que el plan permite.
  for (let n = 0; n < 28; n += 7)
    for (const esperadas of [1, 2, 3, 4, 7, 19]) {
      const r = retoDe(dia(n), esperadas);
      if (r.clave === "dias") assert.ok(r.meta >= 2 && r.meta <= 5 && (r.meta <= esperadas || r.meta === 2), `${r.titulo} con plan de ${esperadas}`);
      if (r.clave === "marcas") assert.ok(r.meta >= 2 && r.meta <= 10 && (r.meta <= esperadas || r.meta === 2), `${r.titulo} con plan de ${esperadas}`);
      assert.ok(r.titulo.includes(String(r.meta)) || r.clave === "redonda", r.titulo);
    }
  const r = retoDe(dia(0), 7);
  assert.equal(avanceDelReto(r, { dias: 99, marcas: 99, pendientes: 99, redondas: 99 }), r.meta, "el avance no pasa de la meta");
  assert.equal(retoCumplido(r, { dias: 0, marcas: 0, pendientes: 0, redondas: 0 }), false);
  // En el compañero: leer todos los días. Se busca una semana cuyo reto sea «días distintos» y se cumple.
  let lunes = 0;
  while (retoDe(dia(lunes), 7).clave !== "dias") lunes += 7;
  const meta = retoDe(dia(lunes), 7).meta;
  const x = (marcas, hoy) => estadoDelCompanero({ habitos: [LEER], marcas, cerrados: [], hoy });
  const marcas = Array.from({ length: meta }, (_, i) => ({ habito: "leer", dia: dia(lunes + i) }));
  const casi = x(marcas.slice(0, -1), dia(lunes + 6));
  assert.deepEqual([casi.reto.clave, casi.reto.lleva, casi.reto.meta, casi.reto.cumplido, casi.medallas], ["dias", meta - 1, meta, false, 0]);
  const hecho = x(marcas, dia(lunes + 6));
  assert.deepEqual([hecho.reto.lleva, hecho.reto.cumplido, hecho.medallas], [meta, true, 1]);
  assert.deepEqual(hecho.premios.find((p) => p.premio === "medalla"), { premio: "medalla", cuantos: 1 });
  assert.equal(hecho.energia, meta * ENERGIA_POR_MARCA, "la medalla no da energía: es para cuidarlo");
  // La semana siguiente tiene otro reto, y la medalla de la anterior se conserva.
  const despues = x(marcas, dia(lunes + 7));
  assert.deepEqual([despues.medallas, despues.reto.lleva, despues.reto.cumplido], [1, 0, false]);
  // Deshacer una marca quita la medalla: nada se guarda aparte.
  assert.equal(x(marcas.slice(1), dia(lunes + 6)).medallas, 0);
  // Un trofeo por cada cuatro semanas de objetivo cumplidas.
  const semanas = (n) => Array.from({ length: n * 7 }, (_, i) => ({ habito: "leer", dia: dia(i) }));
  assert.deepEqual([3, 4, 7, 8].map((n) => x(semanas(n), dia(n * 7 - 1)).trofeos), [0, 1, 1, 2]);
  assert.equal(SEMANAS_POR_TROFEO, 4);
});

test("M278 «mi avance» cuenta la misma historia que el compañero: misma energía, niveles con su fecha y la semana el día en que se cumplió", () => {
  const b = base(a("08:00", dia(-40)));
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, clase: "gimnasio" }, a("07:00", dia(-40)));
  habito(b, "leer", "Leer", { clase: "leer" }, a("07:00", dia(-40)));
  let n = 0;
  for (let d = -35; d <= 6; d++) {
    if (d % 7 !== 0) marcar(b, "l" + d, "leer", dia(d));
    if ([0, 1, 3, 4].includes(((d % 7) + 7) % 7)) marcar(b, "g" + d, "gym", dia(d));
    if (d % 3 === 0) {
      ejecutar(b, "f" + d, { tipo: "alta", titulo: "Pendiente " + d, dia: dia(d), aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("09:00", dia(d)));
      ejecutar(b, "c" + d, { tipo: "cerrar", id: "f" + d }, a("10:00", dia(d)));
      n++;
    }
  }
  ejecutar(b, "des", { tipo: "desmarcar", habito: "leer", dia: dia(5) }, a("23:00", dia(6)));
  for (const hoy of [dia(-36), dia(-20), dia(0), dia(3), dia(6), dia(30)]) {
    const e = entradaDelCompanero(leer(b), ZONA, hoy);
    const c = estadoDelCompanero(e);
    const h = historiaDe(e);
    assert.equal(h.energia, c.energia, `${hoy}: la energía de la historia es la del compañero`);
    assert.equal(h.semanasCumplidas, c.semanas, hoy);
    const niveles = h.hitos.filter((x) => x.tipo === "nivel").map((x) => x.nivel);
    assert.deepEqual([...niveles].sort((x, y) => x - y), Array.from({ length: c.nivel - 1 }, (_, i) => i + 2), `${hoy}: un hito por cada nivel alcanzado`);
    assert.ok(h.hitos.every((x, i) => i === 0 || x.dia <= h.hitos[i - 1].dia), `${hoy}: del más nuevo al más viejo`);
    assert.ok(h.hitos.every((x) => x.dia <= hoy), `${hoy}: nada del futuro`);
    assert.equal(h.semanas.length, SEMANAS_EN_LA_HISTORIA);
    assert.equal(h.hitos.filter((x) => x.tipo === "etapa").length, c.etapa, `${hoy}: un hito por cada vez que creció`);
  }
  const e = entradaDelCompanero(leer(b), ZONA, dia(6));
  const h = historiaDe(e);
  assert.equal(h.desde, dia(-35));
  assert.equal(h.pendientes, n);
  // El gimnasio cumple su semana con 4: el hito cae el día de la cuarta marca (viernes), no el domingo.
  assert.ok(h.hitos.some((x) => x.tipo === "semana" && x.habito === "gym" && x.dia === dia(4)));
  // La fecha de un nivel es el primer día en que la energía acumulada lo alcanzó.
  const alNivel3 = h.hitos.find((x) => x.tipo === "nivel" && x.nivel === 3).dia;
  const hasta = (d) => estadoDelCompanero({ ...e, hoy: d }).nivel;
  assert.ok(hasta(alNivel3) >= 3 && nivelDe(0) === 1);
  assert.ok(h.mejorDia.cosas >= 2 && h.mejorSemana.energia > 0);
  assert.deepEqual(historiaDe({ habitos: [], marcas: [], cerrados: [], hoy: DIA }).hitos, []);
});

test("M279 lo que dice el compañero: cada apertura una clase distinta, tono motivador, sin regaños y sin promesas", () => {
  const C = {
    elegido: true, especie: "ajolote", hora: "09:00",
    pendientes: [{ id: "f1", titulo: "Ir al banco", hora: "18:00" }, { id: "f2", titulo: "Comprar pan", hora: null }, { id: "f3", titulo: "Ya pasó", hora: "07:00" }],
    atrasados: 2, faltanHoy: [{ nombre: "Ir al gimnasio", premio: "una pesa" }], hechasHoy: 1, casi: ["Leer"], objetivos: 2, sinObjetivo: ["orden"],
    companero: { nivel: 3, avance: { tiene: 96, pide: 100 }, animo: "feliz", reto: { clave: "dias", titulo: "Cumple algo en 5 días distintos", meta: 5, lleva: 2, cumplido: false } },
    cuidado: { estado: "bien", necesita: "salud", guardados: [{ premio: "gota", cuantos: 3 }] },
    hallazgos: [{ clave: "mejor_dia", titulo: "Los martes es cuando más completas", detalle: "9 de 20 en las últimas ocho semanas." }],
  };
  // Sin compañero elegido solo hay una cosa que decir.
  assert.deepEqual(mensajeDe({ ...C, elegido: false }, 7).accion, { t: "Elegir compañero", ir: "elegir" });
  // Veinte aperturas seguidas: nunca dos iguales seguidas, y en cinco seguidas salen las cinco clases.
  const veinte = Array.from({ length: 20 }, (_, t) => mensajeDe(C, t));
  for (let t = 1; t < 20; t++) assert.notEqual(veinte[t].clave, veinte[t - 1].clave, `apertura ${t}`);
  assert.deepEqual(new Set(veinte.slice(0, 5).map((m) => m.clase)), new Set(["sigue", "siente", "felicita", "mejorar", "dato"]));
  assert.deepEqual(new Set(veinte.slice(7, 12).map((m) => m.clase)).size, 5);
  assert.equal(mensajeDe(C, 3.9).clave, mensajeDe(C, 3).clave);
  assert.equal(mensajeDe(C, -5).clave, mensajeDe(C, 0).clave);
  const p = mensajesPosibles(C);
  // Lo que sigue: la hora se dice como en el reloj y un pendiente cuya hora ya pasó no se anuncia.
  assert.equal(p.sigue[0].texto, "A las 6:00 pm toca «Ir al banco». ¡Tú puedes!");
  assert.deepEqual(p.sigue[0].accion, { t: "Verlo", ir: "ficha:f1" });
  assert.ok(p.sigue.some((m) => m.texto.includes("¡Vamos por una pesa!")));
  assert.ok(p.sigue.some((m) => m.texto.includes("Te quedan 2 pendientes")), "el de las 7:00 ya no tiene hora por venir: cuenta como pendiente del día");
  assert.deepEqual([horaDeReloj("00:05"), horaDeReloj("12:00"), horaDeReloj("13:30"), horaDeReloj("23:59"), horaDeReloj("07:00")], ["12:05 am", "12:00 pm", "1:30 pm", "11:59 pm", "7:00 am"]);
  // Cómo se siente: pide lo que le falta y, si hay premios guardados, ofrece dárselos.
  assert.deepEqual(p.siente.map((m) => m.clave), ["falta:salud", "guardados"]);
  assert.deepEqual(p.siente[0].accion, { t: "Darle premios", ir: "cuidar" });
  assert.deepEqual(mensajesPosibles({ ...C, cuidado: { ...C.cuidado, guardados: [] } }).siente[0].accion, { t: "Ver cómo está", ir: "companero" });
  assert.deepEqual(mensajesPosibles({ ...C, companero: { ...C.companero, animo: "dormido" } }).siente[0].clave, "dormido");
  // Felicitaciones: lo de hoy, lo que está a una, el reto y el nivel que ya merito.
  assert.deepEqual(p.felicita.map((m) => m.clave), ["hoy", "casi:Leer", "reto", "nivel"]);
  assert.match(p.felicita[2].texto, /Llevas 2 de 5/);
  // Algo a mejorar: lo que Nemi nota va con su evidencia.
  assert.equal(p.mejorar[0].texto, "Los martes es cuando más completas. 9 de 20 en las últimas ocho semanas.");
  assert.deepEqual(p.mejorar.map((m) => m.clave), ["nota:mejor_dia", "sin:orden", "atrasados"]);
  // Datos curiosos: primero el de su especie.
  assert.equal(p.dato[0].clave, "dato:ajolote");
  assert.equal(p.dato.length, DATOS_CURIOSOS.length);
  // El tono: ninguna frase regaña, ninguna promete avisar, y todas caben en la burbuja.
  const todos = [C, { ...C, companero: { ...C.companero, animo: "triste" }, cuidado: { estado: "nuevo", necesita: null, guardados: [{ premio: "pesa", cuantos: 1 }] }, pendientes: [], faltanHoy: [], objetivos: 0, sinObjetivo: [], hechasHoy: 3 }, { ...C, cuidado: { estado: "radiante", necesita: null, guardados: [] }, faltanHoy: [C.faltanHoy[0], C.faltanHoy[0]], companero: { ...C.companero, reto: { ...C.companero.reto, cumplido: true } } }];
  for (const c of todos)
    for (const lista of Object.values(mensajesPosibles(c)))
      for (const m of lista) {
        assert.doesNotMatch(m.texto, /fallaste|no cumpliste|deber[ií]as|tienes que|te aviso|te recuerdo|te voy a recordar|culpa|flojo\b/i, m.texto);
        assert.ok(m.texto.length <= 150, `${m.texto.length}: ${m.texto}`);
        if (m.accion) assert.ok(m.accion.t.length <= 18, m.accion.t);
      }
  // Día completo y justo después de cumplir.
  assert.ok(mensajesPosibles({ ...C, pendientes: [], faltanHoy: [] }).sigue.some((m) => m.clave === "completo"));
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => mensajeAlCumplir({ premio: "+1 pesa", subioA: null, crecio: false, retoCumplido: false }, t).texto).filter((t, i, v) => v.indexOf(t) === i).length, 4);
  assert.match(mensajeAlCumplir({ premio: "+1 pesa", subioA: 4, crecio: false, retoCumplido: false }, 0).texto, /nivel 4/);
  assert.equal(mensajeAlCumplir({ premio: "+1 pesa", subioA: 6, crecio: true, retoCumplido: true }, 0).clave, "crecio");
  assert.equal(mensajeAlCumplir({ premio: "+1 pesa", subioA: null, crecio: false, retoCumplido: true }, 0).clave, "reto:ok");
});

test("M280 los datos curiosos son una lista fija: uno por cada compañero, todos con su fuente y ninguno repetido", () => {
  assert.ok(DATOS_CURIOSOS.length >= 14);
  assert.equal(new Set(DATOS_CURIOSOS.map((d) => d.clave)).size, DATOS_CURIOSOS.length);
  assert.equal(new Set(DATOS_CURIOSOS.map((d) => d.texto)).size, DATOS_CURIOSOS.length);
  for (const d of DATOS_CURIOSOS) {
    assert.ok(d.fuente.length >= 8, `${d.clave}: sin fuente no se dice`);
    assert.ok(d.texto.length >= 30 && d.texto.length <= 135 && d.texto.endsWith("."), `${d.clave}: ${d.texto.length}`);
    if (d.especie) assert.ok(ESPECIES.some((e) => e.clave === d.especie), `${d.clave}: la especie ${d.especie} no existe`);
  }
  for (const e of ESPECIES) assert.equal(DATOS_CURIOSOS.filter((d) => d.especie === e.clave).length, 1, `${e.clave} tiene su dato`);
  assert.ok(DATOS_CURIOSOS.filter((d) => !d.especie).length >= 4, "también hay datos de hábitos");
});

test("M281 dictar un objetivo con sus días: «nuevo objetivo gimnasio lunes, miércoles y viernes a las 7 de la mañana»", () => {
  const C = { ahora: a("10:00"), zona: ZONA };
  const h = (f) => leerHabitoNuevo(f, C);
  assert.deepEqual(h("Nuevo objetivo gimnasio lunes, miércoles y viernes a las 7 de la mañana"), { tipo: "habito_nuevo", nombre: "Gimnasio", ritmo: "semanal", veces: 3, hora: "07:00", dosHoras: null, ritmoDicho: true, dias: [1, 3, 5] });
  assert.deepEqual([h("Nuevo hábito correr los martes y jueves").nombre, h("Nuevo hábito correr los martes y jueves").dias, h("Nuevo hábito correr los martes y jueves").veces], ["Correr", [2, 4], 2]);
  assert.deepEqual([h("Objetivo los sábados y domingos llamar a mi mamá").nombre, h("Objetivo los sábados y domingos llamar a mi mamá").dias], ["Llamar a mi mamá", [6, 7]]);
  assert.deepEqual([h("Nuevo objetivo ordenar la casa cada sábado").dias, h("Nuevo objetivo ordenar la casa cada sábado").veces, h("Nuevo objetivo ordenar la casa cada sábado").nombre], [[6], 1, "Ordenar la casa"]);
  // Con «veces por semana» y días: la semana cumple con el menor; nunca pide más días de los elegidos.
  const gym = h("Nuevo objetivo ir al gym 4 veces por semana lunes martes jueves viernes y sábado");
  assert.deepEqual([gym.nombre, gym.veces, gym.dias, gym.ritmo], ["Ir al gym", 4, [1, 2, 4, 5, 6], "semanal"]);
  assert.deepEqual([h("Objetivo piano 5 veces por semana lunes y miércoles").veces, h("Objetivo piano 5 veces por semana lunes y miércoles").dias], [2, [1, 3]]);
  // Los siete días son «todos los días»; «de lunes a viernes» sigue siendo su propio ritmo, sin días sueltos.
  const todos = h("Nuevo objetivo tomar agua lunes martes miércoles jueves viernes sábado y domingo");
  assert.deepEqual([todos.ritmo, todos.veces, todos.dias, todos.nombre], ["diario", 7, null, "Tomar agua"]);
  const laborables = h("Nuevo objetivo ir al trabajo de lunes a viernes a las 8:30 de la mañana");
  assert.deepEqual([laborables.ritmo, laborables.veces, laborables.dias, laborables.hora, laborables.nombre], ["laborables", 5, null, "08:30", "Ir al trabajo"]);
  // Lo de antes sigue igual: sin días dichos no se inventa ninguno, y «objetivo» vale lo mismo que «hábito».
  assert.deepEqual([h("Nuevo objetivo leer todos los días").ritmo, h("Nuevo objetivo leer todos los días").dias, h("Nuevo objetivo leer todos los días").nombre], ["diario", null, "Leer"]);
  assert.equal(h("Nuevo hábito ir al gym 4 o 5 veces por semana").dias, null);
  assert.equal(h("Nuevo objetivo").tipo, "duda");
  assert.equal(h("Llamar a mamá el lunes"), null, "un pendiente con día no es un objetivo");
  for (const o of OBJETIVOS) assert.ok(o.clave, o.clave);
});

test("M283 un respaldo de la 0.9.1 (estructura 4) se restaura en esta versión, y el de ahora lleva los cuidados, también los deshechos", () => {
  const origen = base();
  habito(origen, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 4, clase: "gimnasio" });
  marcar(origen, "m1", "gym", DIA);
  marcar(origen, "m2", "gym", dia(1));
  cuidar(origen, "c1", { pesa: 1 });
  cuidar(origen, "c2", { pesa: 1 }, dia(1));
  ejecutar(origen, "u1", { tipo: "descuidar", id: "c2" }, a("22:00", dia(1)));
  const actual = exportar(origen, a("23:00", dia(1)), ZONA, "0.10.0");
  assert.equal(actual.esquema, VERSION_DEL_ESQUEMA);
  assert.equal(actual.tablas.cuidado.length, 2);
  const destino = base();
  restaurar(destino, leerContenido(JSON.stringify(actual)), a("23:10", dia(1)));
  const foto = (b) => JSON.stringify(b.getAllSync("SELECT * FROM cuidado ORDER BY rowid"));
  assert.equal(foto(destino), foto(origen));
  assert.deepEqual(cuidado(destino, dia(1)), cuidado(origen, dia(1)), "el compañero llega igual de cuidado");
  // Como lo escribía la 0.9.1: estructura 4 y sin la tabla de cuidados. Lo nuevo llega vacío.
  const viejo = antesDeLa7(JSON.parse(JSON.stringify({ ...actual, esquema: 4, app: "0.9.1" })));
  delete viejo.tablas.cuidado;
  for (const f of viejo.tablas.ficha) delete f.clase; // la 0.9.1 tampoco guardaba el tipo del pendiente
  viejo.tablas.historial = viejo.tablas.historial.filter((h) => h.tipo !== "cuidar" && h.tipo !== "descuidar");
  const leido = leerContenido(JSON.stringify(viejo));
  assert.equal(leido.esquema, VERSION_DEL_ESQUEMA);
  assert.deepEqual(leido.tablas.cuidado, []);
  const otro = base();
  restaurar(otro, leido, a("23:20", dia(1)));
  assert.equal(leer(otro).marcas.length, 2);
  assert.deepEqual(cuidado(otro, dia(1)).guardados, [{ premio: "pesa", cuantos: 2 }], "lo ganado sigue ahí, listo para dárselo");
  // Uno de la 4 que trae cuidados, o uno de la 5 sin ellos, no se acepta.
  assert.throws(() => leerContenido(JSON.stringify({ ...viejo, tablas: { ...viejo.tablas, cuidado: [] } })), /no se reconoce/);
  const cojo = JSON.parse(JSON.stringify(actual));
  delete cojo.tablas.cuidado;
  assert.throws(() => leerContenido(JSON.stringify(cojo)), /no se reconoce/);
  // Un cuidado torcido dentro del respaldo no truena ni inventa premios.
  const torcido = JSON.parse(JSON.stringify(actual));
  torcido.tablas.cuidado[0].premios = "{no es json";
  const raro = base();
  restaurar(raro, leerContenido(JSON.stringify(torcido)), a("23:30", dia(1)));
  assert.deepEqual(leer(raro).cuidados[0].premios, {});
});

test("M285 una medalla ganada no se pierde al cambiar de semana, aunque esa semana se haya archivado un objetivo", () => {
  // Se busca una semana cuyo reto sea «marca N veces»: su meta sale de lo que la persona se propuso.
  let lunes = 0;
  while (retoDe(dia(lunes), 10).clave !== "marcas") lunes += 7;
  const b = base(a("08:00", dia(lunes - 7)));
  habito(b, "leer", "Leer", { clase: "leer" }, a("07:00", dia(lunes - 7)));
  habito(b, "gym", "Ir al gimnasio", { ritmo: "semanal", veces: 3, clase: "gimnasio" }, a("07:00", dia(lunes - 7)));
  // Con los dos objetivos la semana pide 10 marcas y el reto, 8.
  assert.deepEqual([estado(b, dia(lunes)).reto.clave, estado(b, dia(lunes)).reto.meta], ["marcas", 8]);
  for (let d = 0; d < 3; d++) marcar(b, "g" + d, "gym", dia(lunes + d));
  assert.equal(estado(b, dia(lunes + 2)).reto.cumplido, false, "con 3 de 8 todavía no");
  // El miércoles se archiva «leer»: la semana ya solo pide las 3 del gimnasio, y con 3 marcas el reto queda cumplido.
  ejecutar(b, "arch", { tipo: "habito_archivar", id: "leer", archivado: true }, a("21:00", dia(lunes + 2)));
  const enLaSemana = estado(b, dia(lunes + 4));
  assert.deepEqual([enLaSemana.reto.meta, enLaSemana.reto.cumplido, enLaSemana.medallas], [3, true, 1]);
  // El lunes siguiente, y un mes después, la medalla sigue ahí: el reto de esa semana pide lo mismo que pidió mientras corría.
  assert.equal(estado(b, dia(lunes + 7)).medallas, 1, "el lunes siguiente");
  assert.equal(estado(b, dia(lunes + 35)).medallas, 1, "un mes después");
  // Y se le puede dar: darla y que luego desapareciera sería perder algo ganado.
  cuidar(b, "dar-medalla", { medalla: 1 }, dia(lunes + 8));
  assert.equal(cuidado(b, dia(lunes + 8)).guardados.find((p) => p.premio === "medalla"), undefined);
  // La semana anterior al archivo sí esperaba los dos objetivos: lo archivado cuenta mientras estuvo vivo.
  const e = entradaDelCompanero(leer(b), ZONA, dia(lunes + 7));
  assert.deepEqual(e.habitos.map((h) => [h.id, h.archivado, h.archivadoEl]), [["gym", false, null], ["leer", true, dia(lunes + 2)]]);
  // Recuperarlo y volverlo a archivar después toma la fecha más reciente.
  ejecutar(b, "rec", { tipo: "habito_archivar", id: "leer", archivado: false }, a("09:00", dia(lunes + 20)));
  assert.equal(entradaDelCompanero(leer(b), ZONA, dia(lunes + 21)).habitos.find((h) => h.id === "leer").archivadoEl, null);
  ejecutar(b, "arch2", { tipo: "habito_archivar", id: "leer", archivado: true }, a("09:00", dia(lunes + 22)));
  assert.equal(entradaDelCompanero(leer(b), ZONA, dia(lunes + 23)).habitos.find((h) => h.id === "leer").archivadoEl, dia(lunes + 22));
});
