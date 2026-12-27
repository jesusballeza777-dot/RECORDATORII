// Simulación de carga: años de uso de golpe y más avisos de los que un teléfono acepta.
// Los tiempos son de esta computadora con la base en memoria; un teléfono es más lento. Sirven para ver el orden de
// magnitud y para notar si algo crece de más, no para prometer milisegundos.
import test from "node:test";
import assert from "node:assert/strict";
import { base, ejecutar, leer, conciliar } from "../apoyo.mjs";
import { resumenDelDia } from "../../nucleo/dia.ts";
import { avanceDe } from "../../nucleo/avance.ts";
import { TOPE_DE_AVISOS, EN_ESPERA } from "../../nucleo/avisos.ts";
import { buscar, canceladas, historialDeFicha, lecturasDeMeta, avisosVigentes, MAXIMO_DE_BUSQUEDA, MAXIMO_DE_CANCELADAS } from "../../datos/consultas.ts";
import { textoDeAviso, SIN_CONFIRMAR } from "../../datos/conciliar.ts";
import { azar, iso, diaMas, local, invariantes } from "./apoyo-sim.mjs";

const ZONA = "America/Monterrey";
const FICHAS = Number(process.env.FICHAS ?? 20000);

const medir = (f) => {
  const t = performance.now();
  const r = f();
  return [r, Math.round((performance.now() - t) * 10) / 10];
};

test(`S40 cinco años de uso de golpe: ${FICHAS} tareas y sus movimientos`, () => {
  const r = azar(40);
  const inicio = Date.parse("2027-01-04T14:00:00Z");
  let reloj = inicio;
  const b = base(iso(reloj));
  const PALABRAS = ["llamar", "pagar", "comprar", "revisar", "enviar", "mamá", "luz", "renta", "café", "contrato", "dentista", "Sofía", "reporte", "piñata", "coche"];
  const titulo = () => Array.from({ length: r.entero(2, 5) }, () => r.uno(PALABRAS)).join(" ");
  const metas = [];
  for (let i = 0; i < 30; i++) {
    ejecutar(b, `m${i}`, { tipo: "meta", nombre: `Meta ${i}`, unidad: "páginas", fin: 100000, corte: "2031-12-31" }, iso(reloj));
    // (Una meta sin ningún total rechaza «sumar»: sin datos no es lo mismo que cero. Por eso cada una empieza con su total.)
    ejecutar(b, `t${i}`, { tipo: "medir", meta: `m${i}`, modo: "total", cantidad: 0 }, iso(reloj));
    metas.push(`m${i}`);
  }
  const paso = (5 * 365 * 86400000) / FICHAS;
  const [, creacion] = medir(() => {
    for (let i = 0; i < FICHAS; i++) {
      reloj += paso;
      const ahora = iso(reloj);
      const hoy = local(ahora, ZONA).dia;
      const id = `f${i}`;
      ejecutar(b, id, { tipo: "alta", titulo: titulo(), dia: diaMas(hoy, r.entero(0, 2)), aviso: r.si(0.3) ? iso(reloj + r.entero(600, 86400) * 1000) : null, meta: r.si(0.2) ? r.uno(metas) : null, origen: r.uno(["voz", "teclado"]), zona: ZONA }, ahora);
      const dado = r();
      if (dado < 0.8) ejecutar(b, `c${i}`, { tipo: "cerrar", id }, ahora);
      else if (dado < 0.88) ejecutar(b, `x${i}`, { tipo: "cancelar", id, motivo: "Ya no hace falta" }, ahora);
      if (r.si(0.15)) ejecutar(b, `l${i}`, { tipo: "medir", meta: r.uno(metas), modo: r.si(0.2) ? "total" : "incremento", cantidad: r.entero(1, 40) }, ahora);
    }
  });
  const ahora = iso(reloj);
  const hoy = local(ahora, ZONA).dia;
  const filas = (t) => b.getAllSync(`SELECT COUNT(*) n FROM ${t}`)[0].n;
  const tamano = { fichas: filas("ficha"), historial: filas("historial"), lecturas: filas("lectura"), avisos: filas("aviso") };

  // Lo que hace la app cada vez que se abre una pantalla o se guarda algo. Se toma el peor de 5 intentos.
  const peor = (f) => Math.max(...Array.from({ length: 5 }, () => medir(f)[1]));
  const tiempos = {
    "leer todo (cada cambio)": peor(() => leer(b)),
    "resumen de Hoy": (() => { const todo = leer(b); return peor(() => resumenDelDia(todo.fichas, hoy, ahora)); })(),
    "avance de 30 metas": (() => { const todo = leer(b); return peor(() => todo.metas.map(avanceDe)); })(),
    "buscar «mamá»": peor(() => buscar(b, "mamá")),
    "buscar algo que no existe": peor(() => buscar(b, "xilófono")),
    "canceladas": peor(() => canceladas(b)),
    "historial de una tarea": peor(() => historialDeFicha(b, "f100")),
    "lecturas de una meta": peor(() => lecturasDeMeta(b, "m3")),
    "avisos vigentes": peor(() => avisosVigentes(b)),
    "guardar una tarea": peor(() => ejecutar(b, `nueva-${Math.random()}`, { tipo: "alta", titulo: "Llamar a mamá", dia: hoy, aviso: null, meta: null }, ahora)),
    "registrar avance": peor(() => ejecutar(b, `avance-${Math.random()}`, { tipo: "medir", meta: "m3", modo: "incremento", cantidad: 1 }, ahora)),
  };
  const todo = leer(b);
  const resumen = resumenDelDia(todo.fichas, hoy, ahora);
  console.log(`S40 · ${JSON.stringify(tamano)} · crear todo: ${Math.round(creacion)} ms`);
  console.log(`   en memoria al abrir: ${todo.fichas.length} tareas · Hoy muestra ${resumen.plan.length} del día + ${resumen.anteriores.length} de días anteriores + ${resumen.proximas.length} próximas`);
  for (const [k, v] of Object.entries(tiempos)) console.log(`   ${k.padEnd(28)} ${String(v).padStart(7)} ms`);
  invariantes(b, ahora, { metas: todo.metas });
  // Topes holgados: lo que importa es que nada se dispare. (En esta máquina; ver nota de arriba.)
  assert.ok(tiempos["leer todo (cada cambio)"] < 1500, "leer todo tarda demasiado");
  assert.ok(tiempos["guardar una tarea"] < 100 && tiempos["registrar avance"] < 200, "guardar tarda demasiado");
  assert.ok(tiempos["buscar «mamá»"] < 1500);
  assert.ok(buscar(b, "mamá").length <= MAXIMO_DE_BUSQUEDA, "buscar devuelve una lista manejable (y la pantalla avisa que hay más)");
  assert.ok(canceladas(b).length <= MAXIMO_DE_CANCELADAS);
});

/** Un teléfono que solo guarda `cupo` avisos. `silencioso`: tira los más lejanos sin avisar (iPhone). Si no, da error (Android). */
function telefonoConCupo(cupo, silencioso) {
  const t = {
    guardados: new Map(),
    sonaron: [],
    maximo: 0,
    llamadas: { programar: 0, retirar: 0 },
    lista: () => [...t.guardados.keys()],
    programados: async () => t.lista(),
    async programar({ id, instante, ficha, ocultar }) {
      t.llamadas.programar++;
      if (!silencioso && t.guardados.size >= cupo) throw new Error("Maximum limit of concurrent alarms reached");
      t.guardados.set(id, { instante, ...textoDeAviso(ficha, ocultar) });
      if (t.guardados.size > cupo) {
        const lejano = [...t.guardados].sort((x, y) => (x[1].instante < y[1].instante ? 1 : -1))[0][0];
        t.guardados.delete(lejano);
      }
      t.maximo = Math.max(t.maximo, t.guardados.size);
    },
    async retirar(id) {
      t.llamadas.retirar++;
      t.guardados.delete(id);
    },
    avanzar(ahora) {
      for (const [id, x] of t.guardados)
        if (x.instante <= ahora) {
          t.sonaron.push(id);
          t.guardados.delete(id);
        }
    },
  };
  return t;
}

for (const [nombre, cupo, silencioso] of [["iPhone (guarda 64 y tira el resto sin avisar)", 64, true], ["Android (500 y después da error)", 500, false], ["un teléfono con cupo menor al esperado (20)", 20, true]])
  test(`S41 700 avisos a la vez en ${nombre}: ninguno se promete en falso y todos suenan una vez`, async () => {
    const r = azar(41);
    let reloj = Date.parse("2027-01-04T14:00:00Z");
    const b = base(iso(reloj));
    const t = telefonoConCupo(cupo, silencioso);
    const N = 700;
    const instantes = new Map();
    for (let i = 0; i < N; i++) {
      const cuando = iso(reloj + r.entero(3600, 60 * 86400) * 1000);
      ejecutar(b, `f${i}`, { tipo: "alta", titulo: `Tarea ${i}`, dia: local(cuando, ZONA).dia, aviso: cuando, meta: null, zona: ZONA }, iso(reloj));
      instantes.set(`f${i}~1`, cuando);
    }
    const revisar = (ahora, cuando) => {
      const cola = b.getAllSync("SELECT * FROM aviso WHERE vigente=1 AND instante>? ORDER BY instante, id", ahora);
      const enTelefono = new Set(t.lista());
      // Nada de lo que la app dice «programado» falta en el teléfono, y nada de lo que hay en el teléfono sobra.
      for (const a of cola) if (a.estado === "programado") assert.ok(enTelefono.has(a.id), `${cuando}: ${a.id} dice programado y el teléfono no lo tiene`);
      for (const id of enTelefono) assert.ok(cola.some((a) => a.id === id), `${cuando}: el teléfono tiene ${id} y la cola no`);
      assert.ok(enTelefono.size <= Math.min(cupo, TOPE_DE_AVISOS), `${cuando}: ${enTelefono.size} avisos en el teléfono`);
      // Los que están en el teléfono son justo los más próximos.
      const proximos = cola.slice(0, Math.min(cupo, TOPE_DE_AVISOS, cola.length)).map((a) => a.id);
      if (cupo >= TOPE_DE_AVISOS) assert.deepEqual([...enTelefono].sort(), [...proximos].sort(), `${cuando}: no están los más próximos`);
      else for (const id of enTelefono) assert.ok(cola.findIndex((a) => a.id === id) < TOPE_DE_AVISOS, `${cuando}: en el teléfono hay uno que no es de los próximos`);
      // Los que esperan turno lo dicen; los que el teléfono no confirmó, también.
      for (const a of cola.slice(TOPE_DE_AVISOS)) assert.deepEqual([a.estado, a.error], ["pendiente", EN_ESPERA], `${cuando}: ${a.id} debería estar en espera`);
      if (cupo < TOPE_DE_AVISOS) for (const a of cola.slice(0, TOPE_DE_AVISOS)) if (!enTelefono.has(a.id)) assert.deepEqual([a.estado, a.error], ["fallo", SIN_CONFIRMAR], `${cuando}: ${a.id} no está y no lo dice`);
      return cola.length;
    };
    await conciliar(b, t, iso(reloj));
    revisar(iso(reloj), "al inicio");
    const llamadas = { ...t.llamadas };
    await conciliar(b, t, iso(reloj));
    if (cupo >= TOPE_DE_AVISOS) assert.deepEqual(t.llamadas, llamadas, "la segunda vuelta no debe tocar el teléfono");

    // Pasan 61 días. La app se abre cada 2 horas (como quien la usa a diario); entre una y otra suenan avisos.
    let aperturas = 0;
    const fin = reloj + 61 * 86400000;
    while (reloj < fin) {
      reloj += 2 * 3600000;
      const ahora = iso(reloj);
      t.avanzar(ahora);
      // De vez en cuando la persona completa una tarea, o agrega una urgente que se cuela al frente.
      if (r.si(0.2)) {
        const f = b.getAllSync("SELECT id FROM ficha WHERE hecha=0 AND cancelada=0 AND aviso>? LIMIT 1 OFFSET ?", ahora, r.entero(0, 50))[0];
        if (f) {
          ejecutar(b, `c${aperturas}`, { tipo: "cerrar", id: f.id }, ahora);
          instantes.delete(`${f.id}~1`);
        }
      }
      if (r.si(0.1)) {
        const cuando = iso(reloj + r.entero(600, 7000) * 1000);
        ejecutar(b, `u${aperturas}`, { tipo: "alta", titulo: "Urgente", dia: local(cuando, ZONA).dia, aviso: cuando, meta: null, zona: ZONA }, ahora);
        instantes.set(`u${aperturas}~1`, cuando);
      }
      await conciliar(b, t, ahora);
      revisar(ahora, ahora);
      aperturas++;
    }
    t.avanzar(iso(reloj));
    // Balance final: cada aviso que debía sonar sonó una sola vez.
    const sonaron = new Map();
    for (const id of t.sonaron) sonaron.set(id, (sonaron.get(id) ?? 0) + 1);
    const dobles = [...sonaron].filter(([, n]) => n > 1);
    const debian = [...instantes].filter(([, cuando]) => cuando <= iso(reloj)).map(([id]) => id);
    const faltaron = debian.filter((id) => !sonaron.has(id));
    const deMas = [...sonaron.keys()].filter((id) => !instantes.has(id));
    console.log(`S41 · ${nombre} · debían sonar ${debian.length} · sonaron ${sonaron.size} · faltaron ${faltaron.length} · dobles ${dobles.length} · de más ${deMas.length} · máximo en el teléfono ${t.maximo} · aperturas ${aperturas} · llamadas ${JSON.stringify(t.llamadas)}`);
    assert.equal(dobles.length, 0, "un aviso sonó dos veces");
    assert.equal(deMas.length, 0, "sonó el aviso de una tarea ya completada");
    if (cupo >= TOPE_DE_AVISOS) assert.equal(faltaron.length, 0, `faltaron: ${faltaron.slice(0, 5)}`);
    invariantes(b, iso(reloj), { metas: leer(b).metas });
  });
