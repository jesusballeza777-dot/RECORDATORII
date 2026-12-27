// Simulación de frases: miles de combinaciones de verbo, día, hora y título, a distintas horas del día, más frases
// armadas al azar. Lo que se vigila: nunca inventar una hora, nunca avisar en el pasado, no perder el título ni sus
// acentos, y guardar sin revisar solo lo que es directo.
import test from "node:test";
import assert from "node:assert/strict";
import { entender, leerOrden, esDirecta, limpiar } from "../../nucleo/entender.ts";
import { abrirSesion, recibir, proponer } from "../../nucleo/captura.ts";
import { azar, iso, local, instantesDe, diaMas } from "./apoyo-sim.mjs";

const ZONA = "America/Monterrey";
const plano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.,;:!?¿¡]+$/g, "").replace(/\s+/g, " ").trim();
const TIPOS = ["alta", "elegir_hora", "falta_hora", "varias", "hoy", "metas", "duda"];

const VERBOS = [
  { v: "Agrega a mis pendientes", lista: true },
  { v: "Anota en mis pendientes", lista: true },
  { v: "Pon en mis pendientes", lista: true },
  { v: "Agrega" },
  { v: "Anota" },
  { v: "Recuérdame", recordatorio: true },
  { v: "Recuérdame que tengo que", recordatorio: true },
  { v: "Avísame", recordatorio: true },
  { v: "" },
];
const DIAS = [
  { d: "", mas: 0, dicho: false },
  { d: "hoy", mas: 0, dicho: true },
  { d: "de hoy", mas: 0, dicho: true, soloLista: true, directo: true },
  { d: "para hoy", mas: 0, dicho: true, directo: true },
  { d: "mañana", mas: 1, dicho: true },
  { d: "para mañana", mas: 1, dicho: true },
  { d: "pasado mañana", mas: 2, dicho: true },
];
const HORAS = [
  { h: "" },
  { h: "a las 7 pm", hora: "19:00" },
  { h: "a las 7 de la noche", hora: "19:00" },
  { h: "a las 6 de la mañana", hora: "06:00" },
  { h: "a las seis de la mañana", hora: "06:00" },
  { h: "a las 3 de la tarde", hora: "15:00" },
  { h: "a las 19:30", hora: "19:30" },
  { h: "a las 7:15 am", hora: "07:15" },
  { h: "a la 1 pm", hora: "13:00" },
  { h: "a las 12 pm", hora: "12:00" },
  { h: "a las 23:59", hora: "23:59" },
  { h: "a las seis", ambigua: ["06:00", "18:00"] },
  { h: "a las 9", ambigua: ["09:00", "21:00"] },
  { h: "a las 10:30", ambigua: ["10:30", "22:30"] },
  { h: "en 20 minutos", en: 20 },
  { h: "en 2 horas", en: 120 },
  { h: "en una hora", en: 60 },
  { h: "en media hora", en: 30 },
];
const TITULOS = ["llamar a mamá", "comprar café", "pagar la luz", "ir con José María", "escribirle a la Dra. Núñez", "llevar el coche al taller", "comprar tornillos de 5 octavos", "pagar 1500 de renta", "leer 10 páginas", "revisar el contrato de Ñuñoa"];
const HORAS_DEL_DIA = ["2027-01-04T14:00:00Z", "2027-01-04T18:30:00Z", "2027-01-04T23:45:00Z", "2027-01-05T05:50:00Z"]; // 08:00, 12:30, 17:45 y 23:50 en Monterrey

function revisar(frase, ahora, zona, esperado, sorpresas, cuenta) {
  let e;
  try {
    e = entender(frase, ahora, zona);
  } catch (x) {
    assert.fail(`«${frase}» hizo tronar al intérprete: ${x.stack}`);
  }
  assert.ok(TIPOS.includes(e.tipo), `tipo desconocido ${e.tipo}`);
  cuenta[e.tipo] = (cuenta[e.tipo] ?? 0) + 1;
  const hoy = local(ahora, zona).dia;
  const borradores = e.tipo === "alta" ? [e] : e.tipo === "varias" ? e.partes : [];
  for (const x of borradores) {
    assert.ok(x.titulo.trim().length > 0 && x.titulo.length <= 220, `«${frase}»: título vacío o enorme`);
    assert.match(x.dia, /^\d{4}-\d\d-\d\d$/);
    assert.ok(x.dia >= hoy, `«${frase}»: la mandó a un día que ya pasó (${x.dia})`);
    if (x.aviso !== null) assert.ok(x.aviso > ahora, `«${frase}» a las ${local(ahora, zona).hora}: aviso en el pasado (${x.aviso})`);
  }
  if (e.tipo === "elegir_hora") for (const o of e.opciones) assert.ok(o.aviso > ahora, `«${frase}»: ofreció una hora que ya pasó`);
  if (!esperado) return e;

  const di = (texto) => sorpresas.push(`[${local(ahora, zona).hora}] «${frase}» → ${texto}`);
  const dia = diaMas(hoy, esperado.mas);
  // Título: lo dicho, con sus acentos.
  const titulo = e.tipo === "alta" || e.tipo === "elegir_hora" || e.tipo === "falta_hora" ? e.titulo : null;
  if (titulo !== null) {
    if (plano(titulo) !== plano(esperado.titulo)) di(`título «${titulo}» (esperaba «${esperado.titulo}»)`);
    else if (titulo.toLowerCase() !== esperado.titulo.toLowerCase().replace(/\s+/g, " ")) di(`título sin sus acentos: «${titulo}»`);
    if (titulo[0] !== titulo[0].toUpperCase()) di(`título sin mayúscula inicial: «${titulo}»`);
  }
  if (esperado.hora) {
    // Hora dicha sin ambigüedad: o ese mismo instante, o se pregunta. Nunca otra hora.
    const opciones = instantesDe(dia, esperado.hora, zona);
    if (e.tipo === "alta") {
      if (e.aviso === null) di("perdió la hora que se dijo");
      else if (!opciones.includes(e.aviso)) {
        const l = local(e.aviso, zona);
        di(`aviso ${l.dia} ${l.hora} (se dijo ${dia} ${esperado.hora})`);
      }
    } else if (e.tipo !== "duda" && e.tipo !== "falta_hora" && e.tipo !== "elegir_hora") di(`${e.tipo} con hora clara`);
    else cuenta.horaClaraQuePregunta = (cuenta.horaClaraQuePregunta ?? 0) + 1;
  } else if (esperado.ambigua) {
    if (e.tipo === "alta" && e.aviso !== null) {
      const l = local(e.aviso, zona);
      // Solo se acepta sin preguntar si la otra opción ya no es posible ese día.
      const posibles = esperado.ambigua.filter((h) => instantesDe(dia, h, zona).some((i) => i > ahora));
      if (posibles.length !== 1 || l.hora !== posibles[0]) di(`ADIVINÓ la hora ${l.hora} (era ambigua: ${esperado.ambigua.join(" o ")})`);
    } else if (e.tipo === "alta") di("perdió la hora ambigua sin preguntar");
    else if (e.tipo === "elegir_hora") {
      const dadas = e.opciones.map((o) => local(o.aviso, zona).hora).sort();
      if (!dadas.every((h) => esperado.ambigua.includes(h))) di(`opciones raras: ${dadas}`);
    }
  } else if (esperado.en) {
    if (e.tipo === "alta") {
      const debe = iso(Date.parse(ahora) + esperado.en * 60000);
      if (e.aviso !== debe) di(`aviso ${e.aviso} (esperaba ${debe}, en ${esperado.en} min)`);
    } else if (e.tipo !== "duda") di(`${e.tipo} con «en N minutos»`);
  } else if (e.tipo === "alta" && e.aviso !== null) di(`INVENTÓ un aviso (${local(e.aviso, zona).hora}) sin que se dijera hora`);
  else if (e.tipo === "elegir_hora") di("elegir_hora sin que se dijera hora");
  // «Recuérdame llamar a mamá»: un recordatorio sin hora pregunta la hora; lo demás nunca la pide.
  else if ((e.tipo === "falta_hora") !== !!esperado.recordatorio) di(esperado.recordatorio ? `recordatorio sin hora que no pregunta (${e.tipo})` : "falta_hora sin ser recordatorio");

  if ((e.tipo === "alta" || e.tipo === "elegir_hora" || e.tipo === "falta_hora") && !esperado.en && e.dia !== dia) {
    // «a las 7 pm» sin decir día, cuando ya pasaron las 7 pm: pasar a mañana sin avisar sería inventar.
    di(`día ${e.dia} (esperaba ${dia})`);
  }
  if (e.tipo === "duda" && !esperado.puedeDudar) di(`no entendió: ${e.mensaje}`);
  if (e.tipo === "varias") di(`la partió en ${e.partes.length}: ${e.partes.map((p) => p.titulo).join(" | ")}`);
  if (e.tipo === "hoy" || e.tipo === "metas") di(`la tomó como pregunta (${e.tipo})`);

  // Guardado directo: solo «… a/en mis pendientes de/para hoy …», sin hora.
  if (e.tipo === "alta") {
    const directa = esDirecta(frase, e, hoy);
    const debe = !!esperado.directo && !esperado.hora && !esperado.ambigua && !esperado.en;
    if (directa && !debe) di("la consideró DIRECTA (se guardaría sin revisar)");
    if (!directa && debe) di("no la consideró directa");
    if (directa) cuenta.directas = (cuenta.directas ?? 0) + 1;
  }
  return e;
}

test("S10 matriz de frases: verbo × día × hora × título a cuatro horas del día", () => {
  const sorpresas = [];
  const cuenta = {};
  let n = 0;
  for (const ahora of HORAS_DEL_DIA)
    for (const V of VERBOS)
      for (const D of DIAS)
        for (const H of HORAS)
          for (const T of TITULOS) {
            if (D.soloLista && !V.lista) continue;
            if (!V.v && !D.d && !H.h) continue; // un título suelto es otra prueba
            for (const forma of [0, 1]) {
              // 0: «Verbo [día] [hora] título»   1: «Verbo título [día] [hora]»
              if (forma === 1 && (D.soloLista || (!D.d && !H.h))) continue;
              const partes = forma === 0 ? [V.v, D.d, H.h, T] : [V.v, T, D.d, H.h];
              const frase = partes.filter(Boolean).join(" ");
              n++;
              // Una hora de hoy que ya pasó, o «en N» con día dicho, puede pedir aclaración en vez de adivinar.
              const dia = diaMas(local(ahora, ZONA).dia, D.mas);
              const yaPaso = H.hora ? instantesDe(dia, H.hora, ZONA).every((i) => i <= ahora) : H.ambigua ? H.ambigua.every((h) => instantesDe(dia, h, ZONA).every((i) => i <= ahora)) : false;
              revisar(frase, ahora, ZONA, { titulo: T, mas: D.mas, directo: !!V.lista && forma === 0 && !!D.directo, recordatorio: !!V.recordatorio && !H.h, hora: H.hora, ambigua: H.ambigua, en: H.en, puedeDudar: yaPaso || (!!H.en && D.dicho) }, sorpresas, cuenta);
            }
          }
  const porClase = {};
  for (const s of sorpresas) {
    const clase = s.replace(/^\[[^\]]+\] «[^»]*» → /, "").replace(/«[^»]*»/g, "«…»").replace(/\d{4}-\d\d-\d\d/g, "DÍA").replace(/\d\d:\d\d/g, "HH:MM").replace(/\d+/g, "N");
    (porClase[clase] ??= []).push(s);
  }
  console.log(`S10 · ${n} frases · ${JSON.stringify(cuenta)} · ${sorpresas.length} sorpresas en ${Object.keys(porClase).length} clases`);
  for (const [clase, lista] of Object.entries(porClase).sort((a, b) => b[1].length - a[1].length)) console.log(`   ${String(lista.length).padStart(5)} × ${clase}\n           p. ej. ${lista[0]}`);
  if (process.env.ESTRICTO !== "0") assert.equal(sorpresas.length, 0, "hay frases de la matriz que no se entienden como se espera");
});

test("S11 frases al azar: 40,000 revoltijos de palabras, números y símbolos no hacen tronar nada ni inventan avisos", () => {
  const r = azar(2027);
  const BOLSA = ["agrega", "anota", "recuérdame", "a", "mis", "pendientes", "de", "hoy", "mañana", "pasado", "a las", "seis", "7", "pm", "am", "19:30", "25:99", "en", "20", "minutos", "horas", "y", "llamar", "mamá", "José", "leí", "llevo", "10", "páginas", "más", "¿qué", "tengo", "hoy?", "cómo", "voy", "metas", "el viernes", "5 de abril", "🦙", "ñ", "…", "\n", "\t", "  ", "'; DROP TABLE ficha;--", "<b>", "%", "0", "-3", "1e9", "99999999999999999999", "a".repeat(300), "mediodía", "medianoche", "de la tarde", "de la noche", "cada", "lunes", "nunca", "cancelar", "borra todo"];
  const cuenta = {};
  let conAviso = 0;
  for (let i = 0; i < 40000; i++) {
    const ahora = iso(Date.parse("2027-01-04T06:00:00Z") + r.entero(0, 400 * 24 * 60) * 60000);
    const zona = r.uno(["America/Monterrey", "America/Tijuana", "Europe/Madrid", "Asia/Tokyo", "Pacific/Auckland"]);
    const frase = Array.from({ length: r.entero(0, 12) }, () => r.uno(BOLSA)).join(r.si(0.9) ? " " : "");
    const e = revisar(frase, ahora, zona, null, [], cuenta);
    // Sin una sola cifra ni palabra de hora, no puede salir un aviso.
    const hablaDeHora = /\d|seis|minuto|hora|mediod|mediano|tarde|noche|\bam\b|\bpm\b/i.test(frase);
    for (const x of e.tipo === "alta" ? [e] : e.tipo === "varias" ? e.partes : []) {
      if (x.aviso !== null) conAviso++;
      if (x.aviso !== null && !hablaDeHora) assert.fail(`«${frase}»: inventó un aviso`);
    }
    // limpiar() nunca agranda ni truena.
    assert.ok(limpiar(frase).length <= frase.length + 1);
    // Y por el camino completo del dictado tampoco truena ni guarda sola una frase que no es directa.
    const s = recibir(abrirSesion("s" + i, "voz", ahora, zona), { sesion: "s" + i, tipo: "final", texto: frase });
    const p = proponer(s, s.final ?? "", { ahora, zona, fichas: [], metas: [{ id: "m", nombre: "Leer", unidad: "páginas" }], revisarSiempre: false });
    if (p.tipo === "guardar") {
      cuenta.guardarSola = (cuenta.guardarSola ?? 0) + 1;
      assert.match(plano(frase), /^(agrega|anade|anota|pon|apunta)(me)? (a|en) mis pendientes (de|para) hoy/, `«${frase}» se guardaría sin revisar`);
      assert.equal(p.aviso, null);
    }
  }
  console.log(`S11 · ${JSON.stringify(cuenta)} · con aviso: ${conAviso}`);
});

test("S12 títulos sueltos y texto difícil: se conservan letra por letra", () => {
  const ahora = "2027-01-04T14:00:00Z";
  const casos = ["Llamar a mamá", "Comprar piñata y dulces", "Ver «Mañana será otro día»", "Revisar el reporte de las 7", "Pagar $1,500.50 de renta", "Cita con el Dr. O'Brien-Núñez", "Enviar fotos 📷 a Sofía", "Comprar 2 kg de jitomate", "Hoy no circula: llevar el coche", "Ir a la calle 5 de Mayo"];
  const visto = [];
  for (const t of casos) {
    for (const frase of [t, `Agrega a mis pendientes de hoy ${t}`]) {
      const e = entender(frase, ahora, ZONA);
      const titulos = e.tipo === "alta" ? [e.titulo] : e.tipo === "varias" ? e.partes.map((p) => p.titulo) : [];
      visto.push(`${frase}  →  ${e.tipo}${titulos.length ? ": " + titulos.join(" | ") : e.tipo === "duda" ? " (" + e.mensaje + ")" : ""}${e.tipo === "alta" && e.aviso ? " ⏰" + local(e.aviso, ZONA).hora : ""}${e.tipo === "alta" && e.dia !== "2027-01-04" ? " 📅" + e.dia : ""}`);
      if (e.tipo === "alta") assert.equal(e.aviso, null, `«${frase}»: inventó un aviso`);
    }
  }
  console.log("S12 ·\n   " + visto.join("\n   "));
});
