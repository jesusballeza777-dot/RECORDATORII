// Simulación de la voz que entiende (0.11.0): miles de frases dichas de prisa («gym 6:30», «dentista mañana 10 am») a
// distintas horas del día, frases con números que NO son horas, y dictados armados al azar. Lo que se vigila: nunca
// inventar una hora ni un día, nunca avisar en el pasado, nunca cambiar de día sin preguntar, no perder el título ni sus
// acentos, que el tipo sea el esperado, y que guardar con su tipo deje la base en regla. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { afinar } from "../../nucleo/oido.ts";
import { CLASES, aprendidasDe, claseDe, claseDeFicha } from "../../nucleo/clases.ts";
import { abrirSesion, recibir, proponer } from "../../nucleo/captura.ts";
import { leerApunte, leerHabitoNuevo, seRepite } from "../../nucleo/dichos.ts";
import { planoAlineado } from "../../nucleo/entender.ts";
import { sugerenciasDeVoz } from "../../nucleo/sugerencias.ts";
import { ejecutar } from "../../datos/ordenes.ts";
import { leer } from "../../datos/consultas.ts";
import { base } from "../apoyo.mjs";
import { azar, local, instantesDe, diaMas, invariantes } from "./apoyo-sim.mjs";

const ZONA = "America/Monterrey";
const HOY = "2027-01-04"; // lunes
const plano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const dicha = (frase, ahora, extra = {}) => {
  let s = abrirSesion("s", "voz", ahora, ZONA);
  s = recibir(s, { sesion: "s", tipo: "final", texto: frase });
  return proponer(s, frase, { ahora, zona: ZONA, fichas: [], metas: [], revisarSiempre: true, habitos: [], ...extra });
};

const COSAS = [
  ["gym", "ejercicio"], ["salir a correr", "ejercicio"], ["clase de yoga", "ejercicio"], ["salida con mis amigos", "personas"], ["cena con mi mamá", "personas"], ["café con Ángel", "personas"],
  ["dentista", "salud"], ["cita con la doctora Núñez", "salud"], ["tomar la pastilla", "salud"], ["pagar la luz", "dinero"], ["ir al banco", "dinero"], ["comprar leche", "compras"],
  ["ir al super", "compras"], ["junta con Pedro", "trabajo"], ["enviar correo al cliente", "trabajo"], ["estudiar inglés", "estudio"], ["clase de piano", "estudio"], ["lavar el carro", "casa"],
  ["sacar la basura", "casa"], ["meditar", "otro"],
];
// («Necesito» ya solo se quita ante un verbo —auditoría de la 0.11.0—, así que aquí va «me toca», que vale ante todo.)
const PREFIJOS = ["", "tengo que ", "no olvidar ", "me toca ", "hay que ", "recuérdame "];
const DIAS = [
  { d: "", mas: 0, dicho: false },
  { d: "hoy", mas: 0, dicho: true },
  { d: "mañana", mas: 1, dicho: true },
  { d: "pasado mañana", mas: 2, dicho: true },
  { d: "el viernes", mas: 4, dicho: true },
];
// Cada manera de decir una hora de prisa, con las horas de reloj que puede querer decir.
const HORAS = [
  { h: "6:30", son: ["06:30", "18:30"] },
  { h: "7 pm", son: ["19:00"] },
  { h: "7pm", son: ["19:00"] },
  { h: "10 am", son: ["10:00"] },
  { h: "8 de la noche", son: ["20:00"] },
  { h: "a las seis treinta", son: ["06:30", "18:30"] },
  { h: "a las 5 y media", son: ["05:30", "17:30"] },
  { h: "19:00", son: ["19:00"] },
  { h: "20:15 hrs", son: ["20:15"] },
  { h: "a las 9 p. m.", son: ["21:00"] },
];
const RELOJES = ["05:00", "09:30", "14:00", "19:30", "22:40"];
const titulosIguales = (titulo, cosa) => plano(titulo) === plano(cosa);

test("S64 frases de prisa: 20 cosas × 6 maneras de empezar × 5 días × 11 horas × 2 órdenes × 5 relojes, sin inventar hora ni día", () => {
  let total = 0;
  const cuenta = { revisar: 0, elegir_hora: 0, falta_hora: 0, duda: 0, manana: 0 };
  for (const reloj of RELOJES) {
    const ahora = instantesDe(HOY, reloj, ZONA)[0];
    for (const [cosa, clase] of COSAS)
      for (const prefijo of PREFIJOS)
        for (const dia of DIAS)
          for (const hora of [{ h: "", son: [] }, ...HORAS])
            for (const orden of [0, 1]) {
              // «recuérdame» con la hora por delante no es como se habla; el prefijo va siempre al principio.
              const partes = orden === 0 ? [dia.d, cosa, hora.h] : [dia.d, hora.h, cosa];
              if (orden === 1 && (!hora.h || prefijo)) continue;
              const frase = (prefijo + partes.filter(Boolean).join(" ")).trim();
              total++;
              const p = dicha(frase, ahora);
              assert.equal(afinar(afinar(frase)), afinar(frase), `afinar dos veces da lo mismo: ${frase}`);
              const esperado = diaMas(HOY, dia.mas);
              const ctx = `«${frase}» a las ${reloj} → ${JSON.stringify(p).slice(0, 260)}`;
              if (!hora.h) {
                // Sin hora dicha no hay aviso. «Recuérdame…» sin hora pregunta la hora; lo demás va a revisar.
                if (prefijo.startsWith("recuérdame")) assert.equal(p.tipo, "falta_hora", ctx);
                else assert.deepEqual([p.tipo, p.aviso], ["revisar", null], ctx);
                assert.equal(p.dia, esperado, ctx);
                assert.ok(titulosIguales(p.titulo, cosa), ctx);
                cuenta[p.tipo]++;
                continue;
              }
              if (p.tipo === "duda") {
                // Solo se rechaza cuando la persona SÍ dijo «hoy» y esa hora ya pasó: ahí no se le cambia el día.
                assert.ok(dia.d === "hoy" && hora.son.every((h) => instantesDe(HOY, h, ZONA)[0] <= ahora), ctx);
                cuenta.duda++;
                continue;
              }
              assert.ok(p.tipo === "revisar" || p.tipo === "elegir_hora", ctx);
              assert.ok(titulosIguales(p.titulo, cosa), ctx);
              assert.ok(!/\d|\b(?:a las|am|pm|hrs|horas)\b/.test(plano(p.titulo)), `la hora no se queda en el título: ${ctx}`);
              assert.equal(claseDe(p.titulo).clase, clase, ctx);
              const avisos = p.tipo === "revisar" ? [{ dia: p.dia, aviso: p.aviso }] : [...p.opciones.map((o) => ({ dia: p.dia, aviso: o.aviso })), ...(p.otroDia ?? []).map((o) => ({ dia: o.dia, aviso: o.aviso }))];
              assert.ok(avisos.length >= 1 && avisos.every((x) => x.aviso), ctx);
              for (const x of avisos) {
                assert.ok(x.aviso > ahora, `nunca en el pasado: ${ctx}`);
                const l = local(x.aviso, ZONA);
                assert.ok(hora.son.includes(l.hora), `la hora es una de las dichas: ${ctx}`);
                assert.equal(l.dia, x.dia, ctx);
              }
              if (dia.dicho) {
                // Con el día dicho, ese es el día. Nunca se ofrece otro.
                assert.equal(p.dia, esperado, ctx);
                assert.equal(p.otroDia, undefined, ctx);
                assert.equal(p.yaPaso, undefined, ctx);
              } else if (p.tipo === "elegir_hora" && p.yaPaso) {
                // Sin día dicho y con la hora ya pasada: se pregunta por mañana; no se guarda sola.
                assert.equal(p.dia, diaMas(HOY, 1), ctx);
                assert.ok(hora.son.every((h) => instantesDe(HOY, h, ZONA)[0] <= ahora), ctx);
                cuenta.manana++;
              } else {
                assert.equal(p.dia, HOY, ctx);
                for (const o of p.otroDia ?? []) assert.equal(o.dia, diaMas(HOY, 1), ctx);
                // Lo que se ofrece para mañana es justo lo que hoy ya pasó.
                if (p.tipo === "elegir_hora") assert.deepEqual([...p.opciones.map((o) => o.hora), ...(p.otroDia ?? []).map((o) => o.hora)].sort(), [...hora.son].sort(), ctx);
              }
              // Una sola lectura posible y todavía futura → a revisar con su aviso. Si hay que elegir, se pregunta.
              if (p.tipo === "revisar") assert.equal(hora.son.length, 1, ctx);
              cuenta[p.tipo]++;
            }
  }
  assert.ok(total > 25000, `se probaron ${total}`);
  assert.ok(cuenta.revisar > 5000 && cuenta.elegir_hora > 3000 && cuenta.manana > 500 && cuenta.duda > 100, JSON.stringify(cuenta));
  console.log(`S64: ${total} frases · ${JSON.stringify(cuenta)}`);
});

const SIN_HORA = [
  "comprar 3 kilos de tortillas", "pagar 500 pesos a Luis", "leer 20 páginas", "llamar al 81 1234 5678", "tomar la ruta 15", "recoger 2 paquetes", "ver el capítulo 7", "pedir talla 28",
  "caminar 30 minutos", "estudiar 2 horas", "recoger los 15 reportes", "depositar 1,500 a mi hermana", "comprar 12 huevos", "hacer 3 series de 10", "llevar 2 sillas", "revisar la factura 4512",
  "cambiar el foco del cuarto 3", "comprar pintura para 40 metros", "apartar mesa para 6", "tomar 2 litros de agua", "ir a la calle 5 de mayo", "pagar el 50% del anticipo", "comprar 1.5 litros de leche",
];

test("S65 números que no son horas, tipos, repeticiones y notas: nada se vuelve alarma por un número, y guardar con tipo deja todo en regla", () => {
  const r = azar(650);
  const ahora = instantesDe(HOY, "14:00", ZONA)[0];
  let vistas = 0;
  for (const cosa of SIN_HORA)
    for (const prefijo of PREFIJOS)
      for (const dia of DIAS) {
        const frase = (prefijo + [dia.d, cosa].filter(Boolean).join(" ")).trim();
        const p = dicha(frase, ahora);
        const ctx = `«${frase}» → ${JSON.stringify(p).slice(0, 240)}`;
        vistas++;
        assert.equal(afinar(frase), frase.replace(/\s+/g, " "), `un número suelto no se toca: ${frase}`);
        if (prefijo.startsWith("recuérdame")) {
          assert.equal(p.tipo, "falta_hora", ctx);
          continue;
        }
        assert.deepEqual([p.tipo, p.aviso], ["revisar", null], ctx);
        assert.equal(p.dia, diaMas(HOY, dia.mas), ctx);
        assert.ok(titulosIguales(p.titulo, cosa), ctx);
      }
  assert.ok(vistas > 600);

  // Lo que se repite nunca termina como un pendiente con fecha: va a objetivos (o se explica), y su nombre no pierde la cosa.
  const RITMOS = ["cada lunes", "todos los martes", "los viernes", "lunes miércoles y viernes", "de lunes a viernes", "todos los días", "3 veces por semana", "cada semana", "diario", "todas las noches"];
  let objetivos = 0;
  for (const [cosa] of COSAS)
    for (const ritmo of RITMOS)
      for (const orden of [0, 1])
        for (const hora of ["", "a las 7 de la mañana", "7 am"]) {
          const frase = [orden ? ritmo : cosa, orden ? cosa : ritmo, hora].filter(Boolean).join(" ");
          assert.equal(seRepite(planoAlineado(frase)), true, frase);
          const p = dicha(frase, ahora);
          const ctx = `«${frase}» → ${JSON.stringify(p).slice(0, 240)}`;
          assert.equal(p.tipo, "habito_nuevo", ctx);
          assert.ok(titulosIguales(p.nombre, cosa), ctx);
          assert.equal(p.hora, hora ? "07:00" : null, ctx);
          assert.ok(p.veces >= 1 && p.veces <= 7, ctx);
          if (p.dias) assert.ok(p.dias.every((d) => d >= 1 && d <= 7) && p.dias.length === p.veces, ctx);
          objetivos++;
        }
  // …y sin ritmo dicho, ninguna de esas cosas se vuelve objetivo ni nota.
  for (const [cosa] of COSAS) {
    assert.equal(leerHabitoNuevo(cosa, { ahora, zona: ZONA }), null, cosa);
    assert.equal(leerApunte(cosa), null, cosa);
  }

  // Dictados armados al azar con pedazos de todo: nunca truena, y nunca sale un aviso sin una hora o un plazo dichos.
  const PEDAZOS = ["gym", "6:30", "7", "pm", "am", "a las", "mañana", "hoy", "el", "viernes", "cada", "lunes", "y", "de la", "noche", "tarde", "comprar", "leche", "15", "500 pesos", "nota", "idea:", "es", "la", "no olvidar", "tengo que", "en", "20 minutos", "8.30", "19 horas", "diario", "mi", "«", "»", "…", "🙂", "a la una", "cuarto para las", "3", ":", ".", ","];
  let azarosas = 0;
  for (let i = 0; i < 6000; i++) {
    const n = 1 + Math.floor(r() * 8);
    const frase = Array.from({ length: n }, () => PEDAZOS[Math.floor(r() * PEDAZOS.length)]).join(" ");
    const reloj = instantesDe(HOY, RELOJES[Math.floor(r() * RELOJES.length)], ZONA)[0];
    let p;
    assert.doesNotThrow(() => (p = dicha(frase, reloj)), frase);
    assert.equal(afinar(afinar(frase)), afinar(frase), frase);
    assert.ok(CLASES.some((c) => c.clave === claseDe(frase).clase), frase);
    const hablaDeHora = /\d|a la una|cuarto para|mediodia/.test(plano(afinar(frase)));
    const avisos = p.tipo === "revisar" ? [p.aviso] : p.tipo === "elegir_hora" ? p.opciones.map((o) => o.aviso) : p.tipo === "varias" ? p.partes.map((b) => b.aviso) : [];
    for (const x of avisos.filter(Boolean)) {
      assert.ok(hablaDeHora, `aviso sin hora dicha: «${frase}» → ${JSON.stringify(p).slice(0, 200)}`);
      assert.ok(x > reloj, `aviso en el pasado: «${frase}»`);
    }
    if (p.tipo === "apunte" && !/\b(?:nota|idea)\b/.test(plano(frase))) assert.equal(p.directa, false, `un dato sin «nota» no se guarda solo: «${frase}»`);
    azarosas++;
  }

  // Guardar de verdad: cada pendiente con un tipo elegido al azar (o ninguno), cambiarlo, y la base sigue en regla.
  const b = base(ahora);
  const claves = [null, ...CLASES.map((c) => c.clave)];
  let t = Date.parse(ahora);
  const iso = () => new Date((t += 60000)).toISOString().slice(0, 19) + "Z";
  COSAS.forEach(([cosa], i) => {
    const clase = claves[Math.floor(r() * claves.length)];
    ejecutar(b, "v" + i, { tipo: "alta", titulo: cosa, dia: HOY, aviso: null, meta: null, origen: "voz", zona: ZONA, ...(clase ? { clase } : {}) }, iso());
    assert.equal(ejecutar(b, "v" + i, { tipo: "alta", titulo: cosa, dia: HOY, aviso: null, meta: null, origen: "voz", zona: ZONA, ...(clase ? { clase } : {}) }, iso()).repetida, true);
  });
  for (let i = 0; i < 200; i++) {
    const f = leer(b).fichas[Math.floor(r() * COSAS.length)];
    const nueva = claves[Math.floor(r() * claves.length)];
    const res = ejecutar(b, "e" + i, { tipo: "editar", id: f.id, visto: { clase: f.clase }, cambios: { clase: nueva } }, iso());
    const ahoraEs = leer(b).fichas.find((x) => x.id === f.id).clase;
    assert.equal(ahoraEs, nueva, `${f.titulo}: ${f.clase} → ${nueva}`);
    assert.equal(res.sinCambios, (f.clase ?? null) === nueva, "cambiar al mismo tipo no escribe nada");
    assert.equal(claseDeFicha({ titulo: f.titulo, clase: ahoraEs }), nueva ?? claseDe(f.titulo).clase);
  }
  assert.equal(leer(b).fichas.length, COSAS.length, "ni una de más ni una de menos");
  const aprendidas = aprendidasDe(leer(b).fichas);
  for (const [palabra, clase] of Object.entries(aprendidas)) assert.ok(palabra.length > 1 && CLASES.some((c) => c.clave === clase), palabra);
  invariantes(b, iso());
  // Las sugerencias siempre son tres, distintas, con cualquier uso.
  for (let i = 0; i < 300; i++) {
    const uso = { pendientes: Math.floor(r() * 12), conAviso: Math.floor(r() * 6), notas: Math.floor(r() * 3), objetivos: Math.floor(r() * 3), marcas: Math.floor(r() * 4), metas: Math.floor(r() * 2) };
    const s = sugerenciasDeVoz(uso, Math.floor(r() * 400));
    assert.equal(new Set(s).size, 3, JSON.stringify(uso));
  }
  console.log(`S65: ${vistas} frases con números que no son horas · ${objetivos} repeticiones · ${azarosas} dictados al azar · 200 cambios de tipo`);
});
