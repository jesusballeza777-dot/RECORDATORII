// Simulación de órdenes mal formadas: a la única puerta de escritura se le avienta de todo (campos que faltan, tipos
// equivocados, fechas imposibles, textos enormes, intentos de inyección). Dos salidas aceptables y solo dos:
//   1. la rechaza con un mensaje en español y la base queda idéntica, o
//   2. la acepta y todo lo guardado es válido.
// Lo que no puede pasar: que truene con un error técnico o que guarde algo que la app luego no sepa leer.
import test from "node:test";
import assert from "node:assert/strict";
import { base, ejecutar, leer } from "../apoyo.mjs";
import { esErrorDeAxiom } from "../../datos/base.ts";
import { resumenDelDia } from "../../nucleo/dia.ts";
import { avanceDe } from "../../nucleo/avance.ts";
import { buscar, canceladas, historialDeFicha, lecturasDeMeta } from "../../datos/consultas.ts";
import { azar, iso, foto, invariantes } from "./apoyo-sim.mjs";

const RONDAS = Number(process.env.RONDAS ?? 60);
const ZONA = "America/Monterrey";
const AHORA = "2027-01-04T14:00:00Z";
const HOY = "2027-01-04";

const MALOS = [
  undefined, null, "", " ", "\n\t", 0, -1, 1.5, NaN, Infinity, -Infinity, 1e20, 2 ** 53, true, false, [], {}, [1], { id: "x" },
  "x".repeat(221), "x".repeat(5000), "2027-02-30", "2027-13-01", "2027-00-00", "ayer", "27-1-4", "2027-01-04 ", "2027-1-4",
  "2027-01-04T25:00:00Z", "2027-01-04T10:00:00.000Z", "2027-01-04T10:00:00+02:00", "2027-01-04T10:00:00", "2027-02-30T10:00:00Z", "9999-12-31T23:59:59Z", "0000-01-01T00:00:00Z",
  "Marte/Olympus", "UTC+25", "otro", "TOTAL", "incremento ", "suma", "'; DROP TABLE ficha;--", "\u0000", "a\u0000b", "𝓐", "\ud83d", "-0", "1e3", "0x10", 999999999999, -0,
];

const BUENAS = {
  alta: () => ({ tipo: "alta", titulo: "Llamar a mamá", dia: HOY, aviso: "2027-01-05T01:00:00Z", meta: null, origen: "teclado", zona: ZONA, paso: null }),
  cerrar: (x) => ({ tipo: "cerrar", id: x.ficha }),
  abrir: (x) => ({ tipo: "abrir", id: x.hecha }),
  deshacer: (x) => ({ tipo: "deshacer", id: x.ficha }),
  canal: (x) => ({ tipo: "canal", id: x.ficha, valor: "programado" }),
  meta: () => ({ tipo: "meta", nombre: "Leer", unidad: "páginas", fin: 240, corte: "2027-03-15", base: 0 }),
  lectura: (x) => ({ tipo: "lectura", id: x.meta, valor: 10 }),
  editar: (x) => ({ tipo: "editar", id: x.ficha, visto: { titulo: x.titulo }, cambios: { titulo: "Otro título", nota: "una nota", paso: "un paso", meta: x.meta } }),
  mover: (x) => ({ tipo: "mover", id: x.ficha, version: x.version, dia: "2027-01-06", aviso: "mover", zona: ZONA }),
  aviso: (x) => ({ tipo: "aviso", id: x.ficha, version: x.version, instante: "2027-01-05T02:00:00Z" }),
  cancelar: (x) => ({ tipo: "cancelar", id: x.ficha, version: x.version, motivo: "Ya no hace falta" }),
  recuperar: (x) => ({ tipo: "recuperar", id: x.cancelada }),
  reabrir: (x) => ({ tipo: "reabrir", id: x.hecha, paso: "Falta enviarlo", dia: HOY }),
  medir: (x) => ({ tipo: "medir", meta: x.meta, modo: "incremento", cantidad: 5, origen: "voz" }),
  corregir: (x) => ({ tipo: "corregir", lectura: x.lectura, modo: "total", cantidad: 7 }),
};

/** Una base con un poco de todo, para que las órdenes tengan sobre qué caer. */
function escenario(k) {
  const b = base(AHORA);
  const e = (id, o) => ejecutar(b, `${id}-${k}`, o, AHORA);
  e("m", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" });
  e("l", { tipo: "medir", meta: `m-${k}`, modo: "total", cantidad: 100 });
  e("f", { tipo: "alta", titulo: "Pagar la luz", dia: HOY, aviso: "2027-01-05T00:00:00Z", meta: null, zona: ZONA });
  e("h", { tipo: "alta", titulo: "Leer 10 páginas", dia: HOY, aviso: null, meta: `m-${k}` });
  e("hc", { tipo: "cerrar", id: `h-${k}` });
  e("c", { tipo: "alta", titulo: "Comprar café", dia: HOY, aviso: null, meta: null });
  e("cc", { tipo: "cancelar", id: `c-${k}`, motivo: "Ya no" });
  const x = { ficha: `f-${k}`, hecha: `h-${k}`, cancelada: `c-${k}`, meta: `m-${k}`, titulo: "Pagar la luz", version: 1, lectura: b.getAllSync("SELECT id FROM lectura")[0].id };
  return { b, x };
}

/** Todas las pantallas que leen la base, de corrido. Si algo guardado no se puede leer, aquí truena. */
function mirarTodo(b) {
  const todo = leer(b);
  resumenDelDia(todo.fichas, HOY, AHORA);
  for (const m of todo.metas) {
    const a = avanceDe(m);
    assert.ok(a.porcentaje === null || (Number.isFinite(a.porcentaje) && a.porcentaje >= 0), `avance raro: ${JSON.stringify(a)}`);
    lecturasDeMeta(b, m.id);
  }
  for (const f of b.getAllSync("SELECT id FROM ficha")) historialDeFicha(b, f.id);
  canceladas(b);
  buscar(b, "a");
  for (const h of b.getAllSync("SELECT datos, antes, despues FROM historial")) {
    JSON.parse(h.datos);
    if (h.antes) JSON.parse(h.antes);
    if (h.despues) JSON.parse(h.despues);
  }
  return todo;
}

function mutar(r, o) {
  const copia = structuredClone(o);
  const rutas = [];
  const andar = (obj, ruta) => {
    for (const k of Object.keys(obj)) {
      rutas.push([...ruta, k]);
      if (obj[k] && typeof obj[k] === "object") andar(obj[k], [...ruta, k]);
    }
  };
  andar(copia, []);
  const veces = r.si(0.8) ? 1 : 2;
  const cambios = [];
  for (let i = 0; i < veces; i++) {
    const ruta = r.uno(rutas);
    const malo = r.uno(MALOS);
    let obj = copia;
    for (const k of ruta.slice(0, -1)) obj = obj?.[k];
    if (!obj || typeof obj !== "object") continue;
    if (malo === undefined && r.si(0.5)) delete obj[ruta.at(-1)];
    else obj[ruta.at(-1)] = malo;
    cambios.push(`${ruta.join(".")}=${typeof malo === "string" ? JSON.stringify(malo.slice(0, 20)) : String(malo)}`);
  }
  if (r.si(0.05)) copia[r.uno(["extra", "__proto__", "constructor", "id", "tipo"])] = r.uno(MALOS);
  return { orden: copia, cambios };
}

test(`S02 órdenes mal formadas: ${RONDAS} rondas × 15 tipos × 40 mutaciones contra la puerta de escritura`, () => {
  const cuenta = { enviadas: 0, rechazadas: 0, aceptadas: 0, sinCambios: 0 };
  const tecnicos = new Map();
  const guardoMal = new Map();
  for (let ronda = 1; ronda <= RONDAS; ronda++) {
    const r = azar(200 + ronda);
    for (const tipo of Object.keys(BUENAS)) {
      const { b, x } = escenario(`${ronda}${tipo}`);
      for (let i = 0; i < 40; i++) {
        const { orden, cambios } = mutar(r, BUENAS[tipo](x));
        const clave = r.si(0.03) ? r.uno(["", " ", `f-${ronda}${tipo}`, "x".repeat(3000)]) : `o-${ronda}-${tipo}-${i}`;
        const previa = foto(b);
        cuenta.enviadas++;
        try {
          const res = ejecutar(b, clave, orden, AHORA);
          if (res.sinCambios || res.repetida) {
            cuenta.sinCambios++;
            assert.equal(foto(b), previa);
            continue;
          }
          cuenta.aceptadas++;
          try {
            invariantes(b, AHORA, { metas: mirarTodo(b).metas });
          } catch (e) {
            const k = `${tipo}: ${cambios.join(", ")}`;
            if (!guardoMal.has(k)) guardoMal.set(k, String(e.message).split("\n")[0].slice(0, 160));
            break; // esta base ya quedó mal; se sigue con otra
          }
        } catch (e) {
          if (esErrorDeAxiom(e)) {
            cuenta.rechazadas++;
            assert.ok(typeof e.message === "string" && e.message.length > 3 && !/undefined|null|NaN|SQL|constraint/i.test(e.message), `mensaje poco claro: «${e.message}»`);
            assert.equal(foto(b), previa, `${tipo} ${cambios}: rechazada pero cambió la base`);
          } else {
            const k = `${tipo}: ${cambios.join(", ")}`;
            if (!tecnicos.has(k)) tecnicos.set(k, String(e.message).split("\n")[0].slice(0, 120));
            assert.equal(foto(b), previa, `${tipo} ${cambios}: tronó y además cambió la base`);
          }
        }
      }
    }
  }
  console.log(`S02 · ${JSON.stringify(cuenta)} · errores técnicos: ${tecnicos.size} · guardó algo inválido: ${guardoMal.size}`);
  const porTipo = (m) => {
    const g = {};
    for (const [k, v] of m) (g[k.split(":")[0]] ??= []).push(`${k.slice(k.indexOf(":") + 2)} → ${v}`);
    return g;
  };
  for (const [nombre, m] of [["TÉCNICO", tecnicos], ["GUARDÓ MAL", guardoMal]])
    for (const [tipo, casos] of Object.entries(porTipo(m))) console.log(`   ${nombre} · ${tipo} (${casos.length}): ${casos.slice(0, 5).join(" ¦ ")}`);
  assert.equal(tecnicos.size, 0, "hubo errores técnicos en vez de un rechazo claro");
  assert.equal(guardoMal.size, 0, "se guardó algo inválido");
});
