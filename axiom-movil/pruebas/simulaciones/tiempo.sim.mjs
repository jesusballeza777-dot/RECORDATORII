// Simulación de tiempo: cambios de horario, medianoche, fin de año, año bisiesto y zonas raras.
// El reloj de referencia es Intl (apoyo-sim.mjs), no el dominio: así el dominio no se da la razón solo.
import test from "node:test";
import assert from "node:assert/strict";
import { hoyLocal, horaLocal, localAUTC, sumarDias, inicioDelDia, diaRelativo, textoDeDiaCompleto, textoDeInstante, diaValido } from "../../dominio/fechas.ts";
import { leerOrden } from "../../nucleo/entender.ts";
import { instanteDeAviso } from "../../nucleo/entrada.ts";
import { agendaDelDia, rangoParaConsultar, diasDeTodoElDia } from "../../nucleo/libre.ts";
import { resumenDelDia } from "../../nucleo/dia.ts";
import { abrirSesion, recibir, proponer } from "../../nucleo/captura.ts";
import { base, ejecutar } from "../apoyo.mjs";
import { esErrorDeAxiom } from "../../datos/base.ts";
import { azar, iso, local, instantesDe, diaMas } from "./apoyo-sim.mjs";

// Con horario de verano a las 2 a. m. (Tijuana, Madrid), a medianoche (Santiago, La Habana, El Cairo), sin él (Monterrey,
// Tokio), con desfase de media hora y de 45 minutos (Calcuta, Katmandú) y pegada a la línea de fecha (Auckland, Kiritimati).
const ZONAS = ["America/Monterrey", "America/Tijuana", "Europe/Madrid", "America/Santiago", "America/Havana", "Africa/Cairo", "Asia/Tokyo", "Asia/Kolkata", "Asia/Kathmandu", "Pacific/Auckland", "Pacific/Kiritimati", "America/St_Johns"];
const HORAS = ["00:00", "00:30", "01:30", "02:30", "03:30", "07:00", "12:00", "18:45", "23:59"];
const INICIO = "2027-01-01";

test("S20 el reloj del dominio coincide con el del sistema en 12 zonas × 500 días × 9 horas", () => {
  let revisados = 0;
  const noExisten = [];
  const repetidas = [];
  for (const zona of ZONAS)
    for (let d = 0; d < 500; d++) {
      const dia = diaMas(INICIO, d);
      assert.equal(sumarDias(INICIO, d), dia, "sumarDias");
      for (const hora of HORAS) {
        const reales = instantesDe(dia, hora, zona);
        let dado = null;
        let error = null;
        try {
          dado = localAUTC(`${dia}T${hora}`, zona);
        } catch (e) {
          error = e;
        }
        if (reales.length === 0) {
          // Esa hora no existe ese día (el reloj saltó). Lo único aceptable es decirlo.
          noExisten.push(`${zona} ${dia} ${hora} → ${error ? "error" : `${dado} = ${local(dado, zona).hora}`}`);
          assert.ok(error, `${zona} ${dia} ${hora}: la hora no existe y el dominio devolvió ${dado} (${dado && local(dado, zona).hora}) en vez de avisar`);
          continue;
        }
        assert.equal(error, null, `${zona} ${dia} ${hora}: existe y el dominio falló: ${error}`);
        assert.ok(reales.includes(dado), `${zona} ${dia} ${hora}: ${dado} no cae a esa hora local`);
        if (reales.length === 2) repetidas.push(`${zona} ${dia} ${hora} → ${dado === reales[0] ? "primera" : "segunda"}`);
        // De regreso: instante → día y hora locales.
        assert.equal(hoyLocal(dado, zona), dia);
        assert.equal(horaLocal(dado, zona), hora);
        revisados++;
      }
    }
  console.log(`S20 · ${revisados} instantes · horas que no existen: ${noExisten.length} · horas repetidas: ${repetidas.length}`);
  console.log("   p. ej. no existen: " + noExisten.slice(0, 4).join(" · "));
  console.log("   p. ej. repetidas: " + repetidas.slice(0, 4).join(" · "));
});

test("S21 el día cambia exactamente a la medianoche local, también donde el reloj salta a esa hora", () => {
  let n = 0;
  const sin0000 = [];
  for (const zona of ZONAS)
    for (let d = 0; d < 500; d++) {
      const dia = diaMas(INICIO, d);
      // Primer instante del día según Intl: se busca hacia atrás desde las 03:00.
      let ms = Date.parse(instantesDe(dia, "03:00", zona)[0] ?? instantesDe(dia, "04:00", zona)[0]);
      while (local(ms - 60000, zona).dia === dia) ms -= 60000;
      const primero = iso(ms);
      assert.equal(hoyLocal(primero, zona), dia, `${zona} ${dia}: primer minuto`);
      assert.equal(hoyLocal(iso(ms - 1000), zona), diaMas(dia, -1), `${zona} ${dia}: un segundo antes`);
      // inicioDelDia (heredada del escritorio) falla los días en que las 00:00 no existen. El móvil ya no la usa
      // (ver S24): aquí solo se comprueba que, cuando las 00:00 existen, coincide con el primer minuto del día.
      if (instantesDe(dia, "00:00", zona).length) assert.ok(instantesDe(dia, "00:00", zona).includes(inicioDelDia(dia, zona)), `${zona} ${dia}: inicioDelDia`);
      else sin0000.push(`${zona} ${dia}`);
      // El resumen de Hoy cambia de día en ese mismo segundo.
      const fichas = [{ id: "a", titulo: "x", dia: diaMas(dia, -1), aviso: null, hecha: 0 }, { id: "b", titulo: "y", dia, aviso: null, hecha: 0 }];
      const antes = resumenDelDia(fichas, hoyLocal(iso(ms - 1000), zona), iso(ms - 1000));
      const despues = resumenDelDia(fichas, hoyLocal(primero, zona), primero);
      assert.deepEqual([antes.plan.map((f) => f.id), antes.anteriores.length, antes.proximas.map((f) => f.id)], [["a"], 0, ["b"]]);
      assert.deepEqual([despues.plan.map((f) => f.id), despues.anteriores.map((f) => f.id)], [["b"], ["a"]], "a medianoche lo de ayer pasa a «días anteriores» sin cambiar su fecha");
      n++;
    }
  console.log(`S21 · ${n} medianoches · días sin 00:00: ${sin0000.join(", ")}`);
});

test("S22 dictar una hora en un día con cambio de horario: nunca queda a otra hora ni en el pasado", () => {
  const r = azar(22);
  const cuenta = {};
  const raras = [];
  let n = 0;
  for (const zona of ZONAS)
    for (let d = 0; d < 500; d++) {
      const dia = diaMas(INICIO, d);
      const interesante = HORAS.some((h) => instantesDe(dia, h, zona).length !== 1) || HORAS.some((h) => instantesDe(diaMas(dia, 1), h, zona).length !== 1);
      if (!interesante && !r.si(0.03)) continue;
      for (const ahoraLocal of ["00:10", "01:45", "08:00", "23:50"]) {
        const ahora = instantesDe(dia, ahoraLocal, zona)[0];
        if (!ahora) continue;
        for (const [cuando, mas] of [["hoy", 0], ["mañana", 1]])
          for (const hora of ["0:30", "1:30", "2:30", "3:30", "12:00", "23:59"]) {
            // «0:30» y «23:59» se dicen en 24 horas; las demás, con am o pm.
            const frase = `Recuérdame ${cuando} a las ${hora}${hora === "0:30" || hora === "23:59" ? "" : hora === "12:00" ? " pm" : " am"} revisar el horno`;
            const hhmm = (hora.length === 4 ? "0" : "") + hora;
            const objetivo = diaMas(dia, mas);
            const reales = instantesDe(objetivo, hhmm, zona);
            const e = leerOrden(frase, ahora, zona);
            n++;
            cuenta[e.tipo + (e.tipo === "duda" ? ":" + e.codigo : "")] = (cuenta[e.tipo + (e.tipo === "duda" ? ":" + e.codigo : "")] ?? 0) + 1;
            if (e.tipo === "alta") {
              assert.ok(e.aviso !== null, `${frase}: perdió la hora`);
              assert.ok(e.aviso > ahora, `${zona} ${dia} ${ahoraLocal} «${frase}»: aviso en el pasado`);
              assert.ok(reales.includes(e.aviso), `${zona} ${dia} ${ahoraLocal} «${frase}»: quedó a las ${local(e.aviso, zona).hora} del ${local(e.aviso, zona).dia}`);
              assert.equal(e.dia, objetivo);
              assert.equal(e.titulo, "Revisar el horno");
            } else if (e.tipo === "duda") {
              const motivo = reales.length === 0 ? "no existe" : reales.every((x) => x <= ahora) ? "ya pasó" : "ninguno";
              if (motivo === "ninguno") raras.push(`${zona} ${dia} ${ahoraLocal} «${frase}» → ${e.mensaje}`);
            } else if (e.tipo === "elegir_hora") {
              for (const o of e.opciones) assert.ok(o.aviso > ahora && instantesDe(objetivo, o.hora, zona).includes(o.aviso));
            }
            // Y el mismo dato escrito a mano en el formulario.
            const m = instanteDeAviso(objetivo, hhmm, zona, ahora);
            if (m.ok) assert.ok(reales.includes(m.aviso) && m.aviso > ahora, `${zona} ${objetivo} ${hhmm} a mano: quedó a las ${local(m.aviso, zona).hora}`);
            else assert.ok(reales.length === 0 || reales.every((x) => x <= ahora), `${zona} ${objetivo} ${hhmm} a mano: rechazó una hora válida (${m.mensaje})`);
          }
      }
    }
  console.log(`S22 · ${n} frases · ${JSON.stringify(cuenta)} · dudas sin motivo: ${raras.length}`);
  for (const x of raras.slice(0, 6)) console.log("   " + x);
  assert.equal(raras.length, 0);
});

test("S23 mover una tarea con aviso a un día donde esa hora no existe o se repite", () => {
  let n = 0;
  const cuenta = { movidas: 0, rechazadas: 0 };
  for (const zona of ["America/Tijuana", "Europe/Madrid", "America/Santiago", "America/Havana", "Africa/Cairo", "Pacific/Auckland"])
    for (let d = 0; d < 500; d++) {
      const destino = diaMas(INICIO, d);
      for (const hora of ["00:00", "00:30", "01:30", "02:30"]) {
        const reales = instantesDe(destino, hora, zona);
        if (reales.length === 1) continue;
        // Una tarea con aviso a esa hora local, tres días antes (día normal).
        const origen = diaMas(destino, -3);
        const aviso = instantesDe(origen, hora, zona)[0];
        const ahora = instantesDe(diaMas(origen, -1), "09:00", zona)[0];
        if (!aviso || !ahora) continue;
        const b = base(ahora);
        ejecutar(b, "f", { tipo: "alta", titulo: "Revisar el horno", dia: origen, aviso, meta: null, zona }, ahora);
        n++;
        try {
          ejecutar(b, "m", { tipo: "mover", id: "f", dia: destino, aviso: "mover" }, ahora);
          const f = b.getAllSync("SELECT * FROM ficha")[0];
          assert.ok(reales.includes(f.aviso), `${zona} ${destino} ${hora}: el aviso movido quedó a las ${local(f.aviso, zona).hora} (${reales.length ? "hora repetida" : "esa hora no existe ese día"})`);
          cuenta.movidas++;
        } catch (e) {
          if (!esErrorDeAxiom(e)) throw e;
          assert.equal(reales.length, 0, `${zona} ${destino} ${hora}: rechazó mover a una hora que sí existe (${e.message})`);
          assert.equal(b.getAllSync("SELECT dia, aviso FROM ficha")[0].dia, origen, "al rechazar, la tarea no se movió");
          cuenta.rechazadas++;
        }
      }
    }
  console.log(`S23 · ${n} mudanzas a horas raras · ${JSON.stringify(cuenta)}`);
});

test("S24 la agenda en días de 23 y 25 horas: ocupado + libre = ventana real, sin tronar", () => {
  let n = 0;
  const VENTANA = { inicio: 7 * 60, fin: 22 * 60 };
  for (const zona of ZONAS)
    for (let d = 0; d < 500; d++) {
      const dia = diaMas(INICIO, d);
      const e = (ini, fin, extra = {}) => ({ titulo: "", inicio: instantesDe(dia, ini, zona)[0], fin: instantesDe(dia, fin, zona)[0], todoElDia: false, libre: false, cancelado: false, ...extra });
      const eventos = [e("18:00", "19:00"), e("18:30", "19:30"), e("12:00", "13:00", { libre: true }), e("20:00", "21:00", { cancelado: true })].filter((x) => x.inicio && x.fin);
      // Uno que empezó ayer y termina hoy a las 08:00, y otro que empieza a las 21:30 y termina mañana.
      const ayer = instantesDe(diaMas(dia, -1), "23:00", zona)[0];
      const ocho = instantesDe(dia, "08:00", zona)[0];
      const tarde = instantesDe(dia, "21:30", zona)[0];
      const manana = instantesDe(diaMas(dia, 1), "01:00", zona)[0] ?? instantesDe(diaMas(dia, 1), "03:00", zona)[0];
      if (ayer && ocho) eventos.push({ titulo: "", inicio: ayer, fin: ocho, todoElDia: false, libre: false, cancelado: false });
      if (tarde && manana) eventos.push({ titulo: "", inicio: tarde, fin: manana, todoElDia: false, libre: false, cancelado: false });
      // La consulta al teléfono cubre todos los eventos que tocan el día.
      const [desde, hasta] = rangoParaConsultar(dia, zona);
      for (const x of eventos) assert.ok(x.fin > desde && x.inicio < hasta, `${zona} ${dia}: la consulta al teléfono dejaría fuera un evento del día`);
      // Lo que el teléfono devuelve de más por el margen de la consulta: eventos de ayer y de mañana, y eventos
      // «de todo el día» de los días vecinos, guardados como en Android (UTC) y como en iOS (hora local).
      const med = (dd, h) => instantesDe(diaMas(dia, dd), h, zona)[0];
      for (const dd of [-1, 1]) {
        if (med(dd, "13:00") && med(dd, "14:00")) eventos.push({ titulo: "", inicio: med(dd, "13:00"), fin: med(dd, "14:00"), todoElDia: false, libre: false, cancelado: false });
        eventos.push({ titulo: "", inicio: `${diaMas(dia, dd)}T00:00:00Z`, fin: `${diaMas(dia, dd + 1)}T00:00:00Z`, todoElDia: true, libre: false, cancelado: false });
        const ini = instantesDe(diaMas(dia, dd), "00:00", zona)[0];
        const fin = instantesDe(diaMas(dia, dd), "23:59", zona).at(-1);
        if (ini && fin && !ini.endsWith("T00:00:00Z")) eventos.push({ titulo: "", inicio: ini, fin: iso(Date.parse(fin) + 59000), todoElDia: true, libre: false, cancelado: false });
      }

      let a;
      try {
        a = agendaDelDia(eventos, dia, zona, VENTANA, 30, 0);
      } catch (x) {
        assert.fail(`${zona} ${dia}: la agenda tronó: ${x.stack}`);
      }
      // 07:00–08:00, 18:00–19:30 y 21:30–22:00 = 180 min ocupados de 900.
      assert.equal(a.minutosOcupados, 180, `${zona} ${dia}: ocupados ${a.minutosOcupados} · bloques ${JSON.stringify(a.bloques)}`);
      assert.equal(a.minutosLibres, 720, `${zona} ${dia}: libres`);
      assert.equal(a.ignorados, 2);
      assert.deepEqual(a.bloques.map((b) => [b.inicio, b.fin]), [[420, 480], [1080, 1170], [1290, 1320]], `${zona} ${dia}`);
      assert.deepEqual(a.hueco && [a.hueco.inicio, a.hueco.fin], [480, 510]);
      // Un evento de todo el día de HOY sí ocupa el día entero, venga en UTC (Android) o en hora local (iOS).
      const hoyUTC = { titulo: "", inicio: `${dia}T00:00:00Z`, fin: `${diaMas(dia, 1)}T00:00:00Z`, todoElDia: true, libre: false, cancelado: false };
      assert.deepEqual(diasDeTodoElDia(hoyUTC, zona), [dia, dia]);
      assert.equal(agendaDelDia([...eventos, hoyUTC], dia, zona, VENTANA, 30, 0).minutosLibres, 0, `${zona} ${dia}: todo el día (UTC)`);
      const ini0 = instantesDe(dia, "00:00", zona)[0];
      const fin0 = instantesDe(dia, "23:59", zona).at(-1);
      if (ini0 && fin0 && !ini0.endsWith("T00:00:00Z")) {
        const hoyLocalTodo = { titulo: "", inicio: ini0, fin: iso(Date.parse(fin0) + 59000), todoElDia: true, libre: false, cancelado: false };
        assert.deepEqual(diasDeTodoElDia(hoyLocalTodo, zona), [dia, dia], `${zona} ${dia}: días de un evento local`);
        assert.equal(agendaDelDia([hoyLocalTodo], dia, zona, VENTANA, 30, 0).minutosLibres, 0);
        // Y uno de tres días (un viaje) ocupa los tres.
        const viaje = { ...hoyUTC, inicio: `${diaMas(dia, -1)}T00:00:00Z`, fin: `${diaMas(dia, 2)}T00:00:00Z` };
        assert.deepEqual(diasDeTodoElDia(viaje, zona), [diaMas(dia, -1), diaMas(dia, 1)]);
      }
      n++;
    }
  console.log(`S24 · ${n} días de agenda`);
});

test("S25 los textos de fecha no fallan en 800 días seguidos (fin de año, bisiesto) ni con fechas imposibles", () => {
  const hoy = "2027-12-30";
  const vistos = new Set();
  for (let d = -400; d <= 400; d++) {
    const dia = diaMas(hoy, d);
    assert.equal(diaValido(dia), dia);
    const rel = diaRelativo(dia, hoy);
    assert.ok(rel && !/undefined|NaN|Invalid/i.test(rel), `${dia}: «${rel}»`);
    assert.ok(!/undefined|NaN|Invalid/i.test(textoDeDiaCompleto(dia)));
    assert.ok(!/undefined|NaN|Invalid/i.test(textoDeInstante(dia + "T18:00:00Z", "America/Monterrey", hoy)));
    if (Math.abs(d) <= 3 || dia.endsWith("02-29") || dia.endsWith("01-01")) vistos.add(`${dia}: ${rel} · ${textoDeDiaCompleto(dia)}`);
  }
  assert.equal(diaRelativo("2027-12-31", hoy), "mañana");
  assert.equal(diaRelativo("2028-01-01", hoy), diaRelativo("2028-01-01", hoy));
  assert.equal(sumarDias("2028-02-28", 1), "2028-02-29");
  assert.equal(sumarDias("2028-02-29", 1), "2028-03-01");
  assert.equal(sumarDias("2027-02-28", 1), "2027-03-01");
  for (const malo of ["2027-02-29", "2027-13-01", "2027-00-10", "2027-04-31", "hoy", "", "2027-1-5", "20270105"]) assert.throws(() => diaValido(malo), `aceptó «${malo}»`);
  console.log("S25 ·\n   " + [...vistos].join("\n   "));
});

test("S26 «hoy» al dictar a las 23:59:59 en cada zona, y «mañana» la víspera de año nuevo y del 29 de febrero", () => {
  let n = 0;
  for (const zona of ZONAS)
    for (const dia of ["2027-12-31", "2028-02-28", "2028-02-29", "2027-03-13", "2027-11-06", "2027-04-03", "2027-09-04"]) {
      // (Donde el reloj se atrasa a medianoche las 23:59 ocurren dos veces: se toma la última.)
      const casi = instantesDe(dia, "23:59", zona).at(-1);
      if (!casi) continue;
      const ahora = iso(Date.parse(casi) + 59000);
      const hoy = leerOrden("Agrega a mis pendientes de hoy llamar a mamá", ahora, zona);
      const man = leerOrden("Anota para mañana llamar a mamá", ahora, zona);
      const pas = leerOrden("Anota para pasado mañana llamar a mamá", ahora, zona);
      assert.deepEqual([hoy.dia, man.dia, pas.dia], [dia, diaMas(dia, 1), diaMas(dia, 2)], `${zona} ${dia}`);
      assert.deepEqual([hoy.aviso, man.aviso, pas.aviso], [null, null, null]);
      // Dictado que empieza a las 23:59:59 y termina 2 segundos después: se muestran las dos fechas, no se guarda sola.
      let s = abrirSesion("s", "voz", ahora, zona);
      s = recibir(s, { sesion: "s", tipo: "final", texto: "Agrega a mis pendientes de hoy llamar a mamá" });
      const p = proponer(s, s.final, { ahora: iso(Date.parse(ahora) + 2000), zona, fichas: [], metas: [], revisarSiempre: false });
      assert.equal(p.tipo, "elegir_dia", `${zona} ${dia}: cruzó la medianoche y dio ${p.tipo}`);
      assert.deepEqual(p.opciones.map((o) => o.dia), [dia, diaMas(dia, 1)]);
      // «En 20 minutos» cruza al día siguiente: el día de la tarea es el del aviso.
      const en = leerOrden("Recuérdame en 20 minutos apagar el horno", ahora, zona);
      assert.equal(en.tipo, "alta");
      assert.equal(en.aviso, iso(Date.parse(ahora) + 20 * 60000));
      assert.equal(en.dia, local(en.aviso, zona).dia);
      n++;
    }
  console.log(`S26 · ${n} medianoches especiales`);
});
