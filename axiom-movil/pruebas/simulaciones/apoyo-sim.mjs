// Apoyo de las simulaciones: azar repetible, un reloj independiente del dominio y las reglas que SIEMPRE deben cumplirse.
// Todo con datos ficticios. Las simulaciones no usan dominio/fechas.ts para comprobar: usan Intl, para no darse la razón solas.
import assert from "node:assert/strict";

/** Azar repetible: la misma semilla da siempre la misma historia. */
export function azar(semilla) {
  let s = semilla >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.entero = (min, max) => min + Math.floor(r() * (max - min + 1));
  r.uno = (lista) => lista[Math.floor(r() * lista.length)];
  r.si = (p) => r() < p;
  return r;
}

export const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + "Z";

const formatos = new Map();
/** Día y hora locales de un instante, calculados con Intl (no con el dominio). */
export function local(instante, zona) {
  let f = formatos.get(zona);
  if (!f) formatos.set(zona, (f = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })));
  const p = Object.fromEntries(f.formatToParts(new Date(instante)).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Todos los instantes en que el reloj local marca ese día y esa hora: 0 (hora que no existe), 1 o 2 (hora repetida). */
const yaCalculados = new Map();
export function instantesDe(dia, hhmm, zona) {
  const k = `${dia} ${hhmm} ${zona}`;
  if (!yaCalculados.has(k)) yaCalculados.set(k, calcularInstantes(dia, hhmm, zona));
  return yaCalculados.get(k);
}
function calcularInstantes(dia, hhmm, zona) {
  const centro = Date.parse(`${dia}T${hhmm}:00Z`);
  const hallados = [];
  for (let k = -64; k <= 64; k++) {
    const ms = centro + k * 15 * 60000;
    const l = local(ms, zona);
    if (l.dia === dia && l.hora === hhmm) hallados.push(iso(ms));
  }
  return hallados;
}

export const diaMas = (dia, n) => {
  const ms = Date.parse(dia + "T00:00:00Z");
  return Number.isFinite(ms) ? new Date(ms + n * 86400000).toISOString().slice(0, 10) : "(fecha imposible)";
};

/** Una foto completa de la base. Si una orden falla, la foto de después debe ser idéntica a la de antes. */
export function foto(b) {
  return JSON.stringify(["ficha", "meta", "lectura", "historial", "aviso", "ajuste", "habito", "marca", "apunte"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY 1`)));
}

/** El valor de una meta, recalculado aquí de cero a partir de sus lecturas. */
export function valorIndependiente(lecturas, base) {
  const correccion = new Map();
  for (const l of lecturas) if (l.corrige !== null) correccion.set(l.corrige, l);
  let total = null;
  let hayVivas = false;
  for (const original of [...lecturas].sort((x, y) => x.id - y.id)) {
    if (original.corrige !== null) continue;
    let e = original;
    while (correccion.has(e.id)) e = correccion.get(e.id);
    if (e.modo === "anulada") continue;
    hayVivas = true;
    const cantidad = e.cantidad ?? e.valor;
    total = e.modo === "total" ? cantidad : (total ?? base) + cantidad;
  }
  return hayVivas ? total : null;
}

/**
 * Las reglas que no se rompen nunca, mire quien mire la base y en el momento que sea.
 * Devuelve cuántas cosas revisó. Lanza un error con el detalle si algo no cuadra.
 */
export function invariantes(b, ahora, { metas, heredada = false } = {}) {
  const q = (s, ...p) => b.getAllSync(s, ...p);
  assert.equal(q("PRAGMA integrity_check").map((x) => x.integrity_check).join(), "ok", "la base está dañada");
  assert.equal(q("PRAGMA foreign_key_check").length, 0, "hay referencias rotas");

  const fichas = q("SELECT * FROM ficha");
  const avisos = q("SELECT * FROM aviso");
  const porFicha = new Map();
  for (const a of avisos) porFicha.set(a.ficha, [...(porFicha.get(a.ficha) ?? []), a]);

  for (const f of fichas) {
    assert.ok(!(f.hecha && f.cancelada), `${f.id}: hecha y cancelada a la vez`);
    assert.ok(f.titulo.trim().length > 0 && f.titulo.length <= 220, `${f.id}: título vacío o demasiado largo`);
    assert.match(f.dia, /^\d{4}-\d\d-\d\d$/, `${f.id}: día mal formado`);
    assert.ok(f.version >= 1, `${f.id}: versión`);
    const suyos = porFicha.get(f.id) ?? [];
    const vigentes = suyos.filter((a) => a.vigente);
    assert.ok(vigentes.length <= 1, `${f.id}: ${vigentes.length} avisos vigentes`);
    const activa = !f.hecha && !f.cancelada;
    if (!activa) assert.equal(vigentes.length, 0, `${f.id}: está ${f.hecha ? "hecha" : "cancelada"} y conserva un aviso vigente`);
    if (vigentes[0]) assert.equal(vigentes[0].instante, f.aviso, `${f.id}: el aviso vigente no es el de la ficha`);
    if (activa && f.aviso !== null && f.aviso > ahora) assert.equal(vigentes.length, 1, `${f.id}: tiene aviso futuro y nadie lo va a programar`);
    if (activa && f.aviso === null) assert.equal(vigentes.length, 0, `${f.id}: sin aviso pero con uno vigente en la cola`);
    for (const a of suyos) assert.ok(a.n <= f.aviso_n, `${f.id}: aviso ${a.id} con número mayor que el de la ficha`);
    assert.equal(new Set(suyos.map((a) => a.n)).size, suyos.length, `${f.id}: números de aviso repetidos`);
    if (f.aviso !== null) assert.ok(typeof f.aviso === "string" && iso(Date.parse(f.aviso)) === f.aviso, `${f.id}: aviso mal formado (${f.aviso})`);
    // Tipos y catálogos: lo guardado es justo lo que las pantallas saben leer.
    assert.ok(typeof f.id === "string" && f.id.trim().length > 0 && f.id.length <= 200, `ficha con clave rara: ${JSON.stringify(f.id).slice(0, 40)}`);
    // (Lo heredado del piloto se conserva letra por letra, aunque traiga espacios de más.)
    assert.ok(typeof f.titulo === "string" && (heredada || (f.titulo === f.titulo.trim() && !/[\u0000-\u001f]/.test(f.titulo))), `${f.id}: título con espacios o caracteres de control`);
    assert.equal(diaMas(f.dia, 0), f.dia, `${f.id}: el día ${f.dia} no existe`);
    assert.ok((f.hecha === 0 || f.hecha === 1) && (f.cancelada === 0 || f.cancelada === 1), `${f.id}: hecha/cancelada`);
    for (const campo of ["paso", "nota", "motivo", "zona", "creada", "cerrada", "cancelada_en", "meta"]) assert.ok(f[campo] === null || typeof f[campo] === "string", `${f.id}: ${campo} no es texto (${typeof f[campo]})`);
    for (const campo of ["paso", "nota", "motivo"]) assert.ok(f[campo] === null || (f[campo].trim().length > 0 && f[campo].length <= 2000), `${f.id}: ${campo} vacío o enorme`);
    // (El piloto no guardaba motivo; la actualización no inventa uno y la pantalla dice «sin motivo».)
    if (f.cancelada && !heredada) assert.ok(f.motivo, `${f.id}: cancelada sin motivo`);
    if (!heredada) {
      assert.ok(["sin aviso", "pendiente", "programado", "falló"].includes(f.canal), `${f.id}: canal «${f.canal}»`);
      assert.ok(["voz", "teclado", "aviso", "sistema", "desconocido"].includes(f.origen), `${f.id}: origen «${f.origen}»`);
      if (f.zona !== null) assert.doesNotThrow(() => new Intl.DateTimeFormat("es-MX", { timeZone: f.zona }), `${f.id}: zona «${f.zona}»`);
    }
    assert.ok(Number.isSafeInteger(f.version) && Number.isSafeInteger(f.aviso_n), `${f.id}: versión o número de aviso`);
  }
  for (const a of avisos) {
    assert.ok(["pendiente", "programado", "fallo", "retirado", "vencido"].includes(a.estado), `${a.id}: estado ${a.estado}`);
  }

  // Historial: cada orden una sola vez, en orden, y cada ficha y cada meta con su alta.
  const historial = q("SELECT id, orden, tipo, ficha, meta, instante FROM historial ORDER BY id");
  assert.equal(new Set(historial.map((h) => h.orden)).size, historial.length, "órdenes repetidas en el historial");
  for (let i = 1; i < historial.length; i++) assert.ok(historial[i].id > historial[i - 1].id);
  const altas = new Set(historial.filter((h) => h.tipo === "alta").map((h) => h.ficha));
  // (Una base heredada del piloto guardaba sus altas con otro formato; ahí no se exige.)
  if (!heredada) for (const f of fichas) assert.ok(altas.has(f.id), `${f.id}: existe sin alta en el historial`);

  // Metas: el valor que muestra la app es el que sale de recalcular sus lecturas desde cero.
  const lecturas = q("SELECT * FROM lectura ORDER BY id");
  const corregidas = lecturas.filter((l) => l.corrige !== null).map((l) => l.corrige);
  assert.equal(new Set(corregidas).size, corregidas.length, "una lectura se corrigió dos veces");
  for (const m of q("SELECT * FROM meta")) {
    const suyas = lecturas.filter((l) => l.meta === m.id);
    assert.ok(typeof m.nombre === "string" && m.nombre.trim().length > 0 && m.nombre.length <= 220, `meta ${m.id}: nombre`);
    assert.ok(typeof m.unidad === "string" && m.unidad.trim().length > 0 && m.unidad.length <= 60, `meta ${m.id}: unidad`);
    assert.ok(Number.isSafeInteger(m.fin) && Number.isSafeInteger(m.base), `meta ${m.id}: objetivo o base no enteros`);
    assert.equal(diaMas(m.corte, 0), m.corte, `meta ${m.id}: fecha límite ${m.corte}`);
    for (const l of suyas) {
      assert.ok(["total", "incremento", "anulada"].includes(l.modo), `lectura ${l.id}: modo «${l.modo}»`);
      assert.ok(Number.isSafeInteger(l.valor) && l.valor >= 0 && (l.cantidad === null || (Number.isSafeInteger(l.cantidad) && l.cantidad >= 0)), `lectura ${l.id}: cantidad`);
      assert.ok(l.origen === null || ["voz", "teclado", "aviso", "sistema", "piloto"].includes(l.origen), `lectura ${l.id}: origen «${l.origen}»`);
    }
    for (const l of suyas) if (l.corrige !== null) assert.ok(suyas.some((x) => x.id === l.corrige), `lectura ${l.id}: corrige una lectura de otra meta`);
    const esperado = valorIndependiente(suyas, m.base);
    if (metas) assert.equal(metas.find((x) => x.id === m.id)?.valor ?? null, esperado, `meta ${m.id}: valor mostrado distinto del recalculado`);
    if (esperado !== null) assert.ok(esperado >= 0 && esperado <= 1_000_000_000, `meta ${m.id}: valor fuera de rango`);
    assert.ok(m.fin > 0 && m.base >= 0 && m.base < m.fin, `meta ${m.id}: objetivo o base inválidos`);
  }
  // Cuidados (0.10.0): bien formados, cada uno con su orden en el historial, y un deshecho con la orden que lo deshizo.
  const hayCuidados = q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cuidado'").length > 0;
  const cuidados = hayCuidados ? q("SELECT * FROM cuidado") : [];
  const ordenesDeCuidado = new Set(historial.filter((h) => h.tipo === "cuidar").map((h) => h.orden));
  const deshechos = hayCuidados ? q("SELECT COUNT(*) n FROM historial WHERE tipo='descuidar'")[0].n : 0;
  for (const c of cuidados) {
    assert.ok(typeof c.id === "string" && c.id.trim().length > 0, "cuidado sin clave");
    assert.equal(diaMas(c.dia, 0), c.dia, `cuidado ${c.id}: el día ${c.dia} no existe`);
    assert.ok(c.anulado === 0 || c.anulado === 1, `cuidado ${c.id}: anulado`);
    assert.ok(iso(Date.parse(c.instante)) === c.instante, `cuidado ${c.id}: instante mal formado`);
    const premios = Object.entries(JSON.parse(c.premios));
    assert.ok(premios.length > 0 && premios.every(([p, n]) => /^[a-z]{2,16}$/.test(p) && Number.isInteger(n) && n >= 1 && n <= 9999), `cuidado ${c.id}: premios ${c.premios}`);
    assert.ok(ordenesDeCuidado.has(c.id), `cuidado ${c.id}: existe sin su orden en el historial`);
  }
  assert.equal(ordenesDeCuidado.size, cuidados.length, "una orden de cuidar en el historial no dejó su renglón");
  assert.equal(cuidados.filter((c) => c.anulado).length, deshechos, "cuidados deshechos y órdenes de deshacer no cuadran");
  return fichas.length + avisos.length + historial.length + lecturas.length + cuidados.length;
}
