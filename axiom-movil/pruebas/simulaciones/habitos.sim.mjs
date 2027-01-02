// Simulación de hábitos, notas, avisos de hábito y reportes: meses de uso al azar, comprobados contra un modelo
// independiente que se lleva aquí mismo (con Intl y aritmética simple, sin usar las reglas de Nemi para darse la razón).
import test from "node:test";
import assert from "node:assert/strict";
import { ejecutar } from "../../datos/ordenes.ts";
import { leer, cambiosDeDia, movimientosEntre, guardarAjuste, REPASO_DE_FABRICA } from "../../datos/consultas.ts";
import { conciliar, conciliarHabitos } from "../../datos/conciliar.ts";
import { exportar, restaurar, leerContenido } from "../../datos/respaldo.ts";
import { estadoDeHabito } from "../../nucleo/habitos.ts";
import { armarReporte, tramoDe } from "../../nucleo/reporte.ts";
import { hallazgos } from "../../nucleo/patrones.ts";
import { DIAS_DE_REPASO, TOPE_DE_RECORDATORIOS, esDeRepaso } from "../../nucleo/recordatorios.ts";
import { DIAS_DE_PULSO, HORA_DE_CIERRE, HORA_DE_MANANA, HORA_DE_TARDE, HORAS_DE_PULSO, esDePulso } from "../../nucleo/pulsos.ts";
import { base, telefono } from "../apoyo.mjs";
import { azar, diaMas, foto, instantesDe, local } from "./apoyo-sim.mjs";

const SEMILLAS = Number(process.env.SEMILLAS ?? 24);
const DIAS = Number(process.env.DIAS ?? 120);
const ZONAS = ["America/Monterrey", "America/Tijuana", "Europe/Madrid", "Asia/Tokyo"];
const NOMBRES = ["Ir al gym", "Practicar piano", "Leer 30 minutos o 10 hojas", "Ir al trabajo", "Comer saludable", "Meditar 30 minutos", "Caminar", "Estudiar inglés"];
const HORAS = [null, null, "07:00", "08:30", "13:00", "21:30", "22:00"];
/** 1 = lunes … 7 = domingo, sin usar el dominio. */
const diaDeSemana = (dia) => ((new Date(dia + "T12:00:00Z").getUTCDay() + 6) % 7) + 1;
const lunesDe = (dia) => diaMas(dia, 1 - diaDeSemana(dia));
const instante = (dia, hhmm, zona) => instantesDe(dia, hhmm, zona)[0] ?? instantesDe(dia, "12:00", zona)[0];
const todo = (b) => JSON.stringify(["habito", "marca", "apunte"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`))) + foto(b);

test(`S60 hábitos y notas: ${SEMILLAS} historias de ${DIAS} días; las marcas, las semanas, los avisos y el respaldo siempre cuadran`, async () => {
  let ordenes = 0;
  let rechazos = 0;
  let avisosVistos = 0;
  let repasosVistos = 0;
  let pulsosVistos = 0;
  let pocosVistos = 0;
  for (let semilla = 1; semilla <= SEMILLAS; semilla++) {
    const r = azar(7000 + semilla);
    const zona = ZONAS[semilla % ZONAS.length];
    const inicio = diaMas("2027-01-04", r.entero(0, 400)); // cualquier día del año, cruza cambios de horario y fin de año
    const b = base(instante(inicio, "06:00", zona));
    const t = telefono();
    // (0.14.0) De fábrica el compañero avisa una o dos veces al día. La mitad de las historias corre así y la otra
    // mitad con «cada tres horas», que sigue siendo una opción: las dos formas se revisan.
    const ritmo = semilla % 2 ? "tres_horas" : "pocos";
    if (ritmo === "tres_horas") guardarAjuste(b, "ritmoDeAvisos", "tres_horas", instante(inicio, "06:00", zona));
    /** El modelo: lo que debería haber, llevado a mano. */
    const modelo = { habitos: new Map(), notas: new Map() };
    let n = 0;
    const orden = (o, cuando, debeFallar = false) => {
      const id = `o${semilla}-${++n}`;
      const antes = debeFallar ? todo(b) : null;
      try {
        const res = ejecutar(b, id, o, cuando);
        assert.ok(!debeFallar, `debió rechazarse: ${JSON.stringify(o)}`);
        ordenes++;
        // Repetir la misma orden con la misma clave nunca cambia nada.
        if (r.si(0.15)) {
          const foto1 = todo(b);
          assert.equal(ejecutar(b, id, o, cuando).repetida || res.sinCambios, true);
          assert.equal(todo(b), foto1, "una orden repetida no cambia la base");
        }
        return { id, ...res };
      } catch (e) {
        if (!debeFallar) throw e;
        rechazos++;
        assert.equal(todo(b), antes, "una orden rechazada no cambia nada");
        return null;
      }
    };

    for (let d = 0; d < DIAS; d++) {
      const hoy = diaMas(inicio, d);
      const manana = instante(hoy, "09:00", zona);
      const noche = instante(hoy, "20:00", zona);
      // Crear, cambiar, archivar o recuperar hábitos.
      const vivos = () => [...modelo.habitos.values()].filter((h) => !h.archivado);
      if (vivos().length < 6 && r.si(d < 5 ? 0.7 : 0.03)) {
        const ritmo = r.uno(["diario", "laborables", "semanal"]);
        const veces = ritmo === "semanal" ? r.entero(1, 6) : ritmo === "diario" ? 7 : 5;
        const hora = r.uno(HORAS);
        const res = orden({ tipo: "habito", nombre: r.uno(NOMBRES), ritmo, veces, detalle: r.si(0.3) ? "Pedro Páramo" : null, hora, origen: r.uno(["voz", "teclado"]) }, manana);
        modelo.habitos.set(res.habito, { id: res.habito, ritmo, veces, hora, archivado: false, creadoEl: hoy, dias: new Set() });
      }
      for (const h of [...modelo.habitos.values()]) {
        if (!h.archivado && r.si(0.02)) {
          h.hora = r.uno(HORAS);
          orden({ tipo: "habito_editar", id: h.id, cambios: { hora: h.hora } }, manana);
        }
        if (r.si(0.01)) {
          h.archivado = !h.archivado;
          orden({ tipo: "habito_archivar", id: h.id, archivado: h.archivado }, manana);
        }
      }
      // Marcar hoy, un día olvidado, desmarcar… y pedir cosas que deben rechazarse.
      for (const h of vivos()) {
        const toca = h.ritmo !== "laborables" || diaDeSemana(hoy) <= 5;
        if (r.si(toca ? 0.62 : 0.05)) {
          const res = orden({ tipo: "marcar", habito: h.id, dia: hoy, nota: r.si(0.2) ? "10 hojas" : null, origen: r.uno(["voz", "teclado"]) }, noche);
          assert.equal(res.sinCambios, h.dias.has(hoy));
          h.dias.add(hoy);
        }
        if (r.si(0.08)) {
          const olvidado = diaMas(hoy, -r.entero(1, 3));
          orden({ tipo: "marcar", habito: h.id, dia: olvidado }, noche);
          h.dias.add(olvidado);
        }
        if (r.si(0.04)) {
          const quitar = diaMas(hoy, -r.entero(0, 2));
          assert.equal(orden({ tipo: "desmarcar", habito: h.id, dia: quitar }, noche).sinCambios, !h.dias.has(quitar));
          h.dias.delete(quitar);
        }
        if (r.si(0.03)) orden({ tipo: "marcar", habito: h.id, dia: diaMas(hoy, r.entero(3, 40)) }, noche, true);
        if (r.si(0.01)) orden({ tipo: "marcar", habito: h.id, dia: "2027-02-30" }, noche, true);
      }
      for (const h of modelo.habitos.values()) if (h.archivado && r.si(0.05)) orden({ tipo: "marcar", habito: h.id, dia: hoy }, noche, true);
      if (r.si(0.01)) orden({ tipo: "marcar", habito: "no-existe", dia: hoy }, noche, true);
      // Notas.
      if (r.si(0.12)) {
        const texto = `Nota ${n} de la historia ${semilla}\nsegundo renglón`;
        const res = orden({ tipo: "apunte", texto, dia: hoy, origen: r.uno(["voz", "teclado"]) }, manana);
        modelo.notas.set(res.apunte, { texto, archivado: false });
      }
      for (const [id, nota] of modelo.notas) {
        if (r.si(0.01)) {
          nota.texto = `Editada ${n} ${d}`;
          orden({ tipo: "apunte_editar", id, texto: nota.texto }, noche);
        }
        if (r.si(0.01)) {
          nota.archivado = !nota.archivado;
          orden({ tipo: "apunte_archivar", id, archivado: nota.archivado }, noche);
        }
      }
      if (r.si(0.01)) orden({ tipo: "apunte", texto: "   ", dia: hoy }, noche, true);

      // --- Lo que SIEMPRE debe cumplirse al final del día ---
      const leido = leer(b);
      const deBase = new Map();
      for (const m of leido.marcas) deBase.set(m.habito, (deBase.get(m.habito) ?? new Set()).add(m.dia));
      for (const h of modelo.habitos.values()) assert.deepEqual([...(deBase.get(h.id) ?? [])].sort(), [...h.dias].sort(), `marcas de ${h.id} el ${hoy}`);
      assert.deepEqual(leido.habitos.map((h) => h.id).sort(), vivos().map((h) => h.id).sort());
      assert.deepEqual(leido.apuntes.map((p) => [p.id, p.texto]).sort(), [...modelo.notas].filter(([, x]) => !x.archivado).map(([id, x]) => [id, x.texto]).sort());
      // La semana de cada hábito, contada aquí a mano.
      const lunes = lunesDe(hoy);
      for (const h of leido.habitos) {
        const m = modelo.habitos.get(h.id);
        const e = estadoDeHabito(h, m.dias, hoy, m.creadoEl);
        let hechas = 0;
        for (let i = 0; i < 7; i++) if (m.dias.has(diaMas(lunes, i))) hechas++;
        const meta = h.ritmo === "diario" ? 7 : h.ritmo === "laborables" ? 5 : h.veces;
        assert.equal(e.hechas, hechas);
        assert.ok(e.meta >= 1 && e.meta <= meta);
        if (m.creadoEl <= lunes) assert.equal(e.meta, meta);
        assert.equal(e.cumplida, hechas >= e.meta);
        assert.equal(e.extra, Math.max(0, hechas - e.meta));
        assert.equal(e.hechoHoy, m.dias.has(hoy));
        assert.ok(e.racha >= (e.cumplida ? 1 : 0));
      }
      // Los avisos de hábito en el teléfono, después de la vuelta de la noche (a las 20:00) y de que pase el tiempo.
      t.avanzar(noche);
      await conciliar(b, t, () => noche);
      const estado = await conciliarHabitos(b, t, () => noche, zona);
      const todosLosDeHabito = t.lista().filter((id) => id.startsWith("habito:"));
      assert.deepEqual([...todosLosDeHabito].sort(), [...estado.pedidos].sort(), "el teléfono tiene exactamente lo pedido");
      assert.deepEqual([...estado.confirmados].sort(), [...estado.pedidos].sort());
      assert.equal(estado.error, null);
      // Desde la 0.9.0 la misma vuelta lleva el repaso del día («¿Cumpliste hoy?»): uno por día como mucho, siete días,
      // siempre en el futuro, a la hora de fábrica (22:00 locales), y nunca en un día en que ya está todo marcado.
      const losDeRepaso = todosLosDeHabito.filter(esDeRepaso);
      // Desde la 0.12.0 la misma vuelta lleva también el aviso de cada tres horas. No es de ningún hábito: se cuenta aparte
      // y no entra en el tope de los avisos de hábito. Siempre en el futuro, a sus horas locales, uno por día y hora,
      // y como mucho los de tres días (siete al día, más el cierre de las diez si ese día no hay repaso).
      const losDePulso = todosLosDeHabito.filter(esDePulso);
      assert.ok(losDePulso.length > 0 && losDePulso.length <= DIAS_DE_PULSO * (HORAS_DE_PULSO.length + 1), `avisos de cada tres horas: ${losDePulso.length}`);
      const vistosDePulso = new Set();
      for (const id of losDePulso) {
        const x = t.guardados.get(id);
        const l = local(x.instante, zona);
        assert.ok(x.instante > noche, "ningún aviso de cada tres horas en el pasado");
        assert.ok(HORAS_DE_PULSO.includes(l.hora) || l.hora === HORA_DE_CIERRE, `aviso de cada tres horas a una hora rara: ${id} · ${l.hora}`);
        // Con pocos avisos solo existen el de la mañana y el de la tarde: nunca el cierre ni los de en medio.
        if (ritmo === "pocos") assert.ok(l.hora === HORA_DE_MANANA || l.hora === HORA_DE_TARDE, `con pocos avisos sonó uno a las ${l.hora}: ${id}`);
        assert.ok(!vistosDePulso.has(`${l.dia} ${l.hora}`), `dos avisos de cada tres horas a la misma hora: ${id}`);
        vistosDePulso.add(`${l.dia} ${l.hora}`);
        // A las diez suena uno solo: si ese día hay repaso, no hay cierre.
        if (l.hora === HORA_DE_CIERRE) assert.ok(!losDeRepaso.some((r) => local(t.guardados.get(r).instante, zona).dia === l.dia), `cierre y repaso el mismo día: ${id}`);
        pulsosVistos++;
      }
      if (ritmo === "pocos") assert.ok(losDePulso.length <= DIAS_DE_PULSO * 2, `con pocos avisos hay ${losDePulso.length} en tres días`);
      if (ritmo === "pocos") pocosVistos += losDePulso.length;
      const enTelefono = todosLosDeHabito.filter((id) => !esDeRepaso(id) && !esDePulso(id));
      assert.ok(losDeRepaso.length <= DIAS_DE_REPASO);
      assert.equal(new Set(losDeRepaso.map((id) => local(t.guardados.get(id).instante, zona).dia)).size, losDeRepaso.length, "un solo repaso por día");
      for (const id of losDeRepaso) {
        const x = t.guardados.get(id);
        const l = local(x.instante, zona);
        assert.ok(x.instante > noche, "ningún repaso en el pasado");
        assert.equal(l.hora, REPASO_DE_FABRICA);
        assert.equal(x.titulo, "¿Cumpliste hoy?");
        assert.ok([...modelo.habitos.values()].some((h) => !h.archivado && !h.dias.has(l.dia)), `repaso en un día sin nada por marcar: ${id}`);
        repasosVistos++;
      }
      assert.ok(enTelefono.length <= TOPE_DE_RECORDATORIOS);
      avisosVistos += enTelefono.length;
      for (const id of enTelefono) {
        const x = t.guardados.get(id);
        const h = modelo.habitos.get(x.habito);
        const l = local(x.instante, zona);
        assert.ok(h && !h.archivado && h.hora, `aviso de un hábito que no debe avisar: ${id}`);
        assert.ok(x.instante > noche, "ningún aviso en el pasado");
        assert.equal(l.hora, h.hora, "suena a la hora local del hábito");
        assert.ok(!h.dias.has(l.dia), `aviso en un día ya marcado: ${id}`);
        if (h.ritmo === "laborables") assert.ok(diaDeSemana(l.dia) <= 5, "de lunes a viernes no suena en fin de semana");
        assert.ok(l.dia >= hoy && l.dia <= diaMas(hoy, 13));
      }
      // Un hábito con hora, sin marcar hoy, vivo y que hoy toca, tiene su aviso de mañana o de hoy si aún no pasa (salvo tope o semana cumplida).
      // Preguntar por patrones nunca cambia nada.
      if (d % 15 === 0) {
        const antes = todo(b);
        hallazgos({ fichas: leido.fichas, movidas: cambiosDeDia(b), habitos: leido.habitos, marcas: leido.marcas }, hoy, zona);
        assert.equal(todo(b), antes);
      }
    }

    // El reporte del último mes completo cuadra con el modelo: días marcados de cada hábito vivo dentro del mes.
    const fin = diaMas(inicio, DIAS - 1);
    const leido = leer(b);
    const tramo = tramoDe("mes", fin, 1);
    const rep = armarReporte({ fichas: leido.fichas, movimientos: movimientosEntre(b, "2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z"), habitos: leido.habitos, marcas: leido.marcas, metas: leido.metas, apuntes: leido.apuntes }, tramo, fin, zona);
    for (const h of leido.habitos) {
      const dias = [...modelo.habitos.get(h.id).dias].filter((x) => x >= tramo.desde && x <= tramo.hasta).length;
      const enReporte = rep.habitos.find((x) => x.id === h.id);
      assert.equal(enReporte?.dias ?? 0, dias, `días de ${h.id} en ${tramo.titulo}`);
      if (enReporte) assert.ok(enReporte.cumplidas <= enReporte.semanas && enReporte.semanas <= 5);
    }
    // Mudanza: respaldo → teléfono nuevo. Todo vuelve igual y el teléfono nuevo recibe los mismos avisos.
    const ahora = instante(fin, "21:00", zona);
    const nuevo = base(ahora);
    restaurar(nuevo, leerContenido(JSON.stringify(exportar(b, ahora, zona, "0.6.0"))), ahora);
    assert.equal(JSON.stringify(["habito", "marca", "apunte"].map((x) => nuevo.getAllSync(`SELECT * FROM ${x} ORDER BY rowid`))), JSON.stringify(["habito", "marca", "apunte"].map((x) => b.getAllSync(`SELECT * FROM ${x} ORDER BY rowid`))));
    const otro = telefono();
    const viejo = await conciliarHabitos(b, t, () => ahora, zona);
    const mudado = await conciliarHabitos(nuevo, otro, () => ahora, zona);
    assert.deepEqual(mudado.pedidos, viejo.pedidos);
    assert.deepEqual(otro.lista().filter((id) => id.startsWith("habito:")).sort(), t.lista().filter((id) => id.startsWith("habito:")).sort());
  }
  console.log(`    ${ordenes} órdenes aplicadas, ${rechazos} rechazadas sin dejar rastro, ${avisosVistos} avisos de hábito, ${repasosVistos} repasos del día y ${pulsosVistos} avisos de cada tres horas comprobados`);
  assert.ok(ordenes > SEMILLAS * DIAS && rechazos > SEMILLAS && avisosVistos > 0 && repasosVistos > 0 && pulsosVistos > 0 && pocosVistos > 0 && pulsosVistos > pocosVistos * 2);
});

test("S61 reportes: los doce meses, los cuatro trimestres y el año suman lo mismo, y cada completado cae en un solo día", () => {
  const r = azar(4141);
  const zona = "America/Monterrey";
  const b = base(instante("2026-12-20", "08:00", zona));
  let hechas = 0;
  const porMes = new Array(12).fill(0);
  for (let i = 0; i < 600; i++) {
    const dia = diaMas("2027-01-01", r.entero(0, 364));
    const creado = instante(diaMas(dia, -r.entero(0, 3)), "08:00", zona);
    ejecutar(b, "f" + i, { tipo: "alta", titulo: "Tarea " + (i % 40), dia, aviso: null, meta: null, origen: "teclado", zona }, creado);
    if (r.si(0.7)) {
      // Se completa ese día o hasta 2 días después, a cualquier hora (también de madrugada, donde el día UTC ya es otro).
      const cuando = diaMas(dia, r.entero(0, 2));
      if (cuando > "2027-12-31") continue;
      ejecutar(b, "c" + i, { tipo: "cerrar", id: "f" + i }, instante(cuando, `${String(r.entero(0, 23)).padStart(2, "0")}:${r.uno(["00", "15", "30", "45"])}`, zona));
      hechas++;
      porMes[Number(cuando.slice(5, 7)) - 1]++;
    }
  }
  const leido = leer(b);
  const movimientos = movimientosEntre(b, "2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z");
  const hoy = "2028-01-15";
  const de = (periodo, atras) => armarReporte({ fichas: leido.fichas, movimientos, habitos: [], marcas: [], metas: [], apuntes: [] }, tramoDe(periodo, hoy, atras), hoy, zona);
  const anio = de("anio", 1);
  assert.equal(anio.hechas, hechas);
  assert.equal(anio.anotadas + 0, 600 - movimientos.filter((m) => m.tipo === "alta" && local(m.instante, zona).dia < "2027-01-01").length);
  const meses = Array.from({ length: 12 }, (_, i) => de("mes", 12 - i)); // enero … diciembre de 2027
  assert.deepEqual(meses.map((m) => m.hechas), porMes);
  assert.equal(meses.reduce((s, m) => s + m.hechas, 0), hechas);
  assert.equal([4, 3, 2, 1].map((n) => de("trimestre", n).hechas).reduce((s, x) => s + x, 0), hechas);
  for (const m of [...meses, anio]) {
    assert.equal(m.porDia.reduce((s, x) => s + x, 0), m.hechas, "cada completado cae en un solo día de la semana");
    assert.ok(m.cumplimiento === null || (m.cumplimiento >= 0 && m.cumplimiento <= 100));
    assert.equal(m.enCurso, false);
  }
  // Las 53 semanas que tocan 2027 cubren todo el año sin contar nada dos veces.
  let porSemanas = 0;
  for (let n = 0; n < 60; n++) {
    const t = tramoDe("semana", "2028-01-09", n);
    if (t.hasta < "2027-01-01") break;
    const rep = armarReporte({ fichas: leido.fichas, movimientos, habitos: [], marcas: [], metas: [], apuntes: [] }, t, hoy, zona);
    porSemanas += rep.hechas;
  }
  assert.equal(porSemanas, hechas);
});
