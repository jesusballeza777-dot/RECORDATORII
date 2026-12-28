// Simulación de vida diaria: muchas «historias» de semanas de uso con acciones al azar (válidas e inválidas),
// reintentos, cierres a media operación, permisos que van y vienen y cambios de zona. Un modelo independiente, escrito
// aquí, predice qué debe pasar; después de CADA paso se compara con la base y se revisan las reglas que no se rompen.
// Uso: npm run simular            (SEMILLAS=200 DIAS=120 npm run simular para una corrida larga)
import test from "node:test";
import assert from "node:assert/strict";
import { base, telefono, ejecutar, leer } from "../apoyo.mjs";
import { conciliar as vuelta } from "../../datos/conciliar.ts";
import { leerAjustes, guardarAjuste, fichaPorId, buscar, canceladas } from "../../datos/consultas.ts";
import { planear } from "../../nucleo/avisos.ts";
import { resumenDelDia } from "../../nucleo/dia.ts";
import { avanceDe, logrosDe } from "../../nucleo/avance.ts";
import { abrirSesion, recibir, proponer } from "../../nucleo/captura.ts";
import { guardarCaptura, deshacerCaptura, guardarMedicion } from "../../datos/capturar.ts";
import { esErrorDeAxiom } from "../../datos/base.ts";
import { exportar, restaurar, leerContenido } from "../../datos/respaldo.ts";
import { azar, iso, local, instantesDe, diaMas, foto, invariantes, valorIndependiente } from "./apoyo-sim.mjs";

const SEMILLAS = Number(process.env.SEMILLAS ?? 40);
const DIAS = Number(process.env.DIAS ?? 45);
const ZONAS = ["America/Monterrey", "America/Mexico_City", "America/Tijuana", "Europe/Madrid", "Asia/Tokyo"];
const TITULOS = ["Llamar a mamá", "Pagar la luz", "Comprar tornillos de 5/8", "Leer 10 páginas", "Ir al banco", "Cita con la Dra. Núñez", "Regar las plantas", "Enviar el paquete a José", "Caminar 30 minutos", "Ñandú 🦙 en el zoológico", "  Lavar   el   coche  ", "T".repeat(220)];
const TITULOS_MALOS = ["", "   ", "\n\t", "x".repeat(221)];
const DICHOS = ["llamar a mamá", "comprar café", "pagar la luz", "ir al banco", "regar las plantas", "llevar el coche al taller", "escribirle a José"];
const MAXIMO = 1_000_000_000;

const limpio = (x) => {
  const v = String(x ?? "").replace(/\s+/g, " ").trim();
  return v ? v : null;
};
const diaOk = (d) => {
  if (typeof d !== "string" || !/^\d{4}-\d\d-\d\d$/.test(d)) return false;
  const f = new Date(d + "T00:00:00Z");
  return !Number.isNaN(f.getTime()) && f.toISOString().slice(0, 10) === d;
};
const instanteOk = (i) => typeof i === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(i);
const plano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const NO = { ok: false };
const NADA = { ok: true, nada: true };
const si = (aplicar) => ({ ok: true, aplicar });

/**
 * Al final de cada historia la persona «cambia de teléfono»: respalda, restaura en uno nuevo y sigue.
 * El teléfono nuevo debe tener exactamente lo mismo, y los mismos avisos futuros que el viejo.
 */
async function mudanza(b, tel, ahora, zona, r, total) {
  const contenido = exportar(b, ahora, zona, "sim");
  const nuevo = base(ahora);
  // A veces el teléfono nuevo ya traía algo: debe desaparecer por completo.
  if (r.entero(0, 2) === 0) ejecutar(nuevo, "previo", { tipo: "alta", titulo: "Lo que había en el nuevo", dia: local(Date.parse(ahora), zona).dia, aviso: null, meta: null, origen: "teclado", zona }, ahora);
  restaurar(nuevo, leerContenido(JSON.stringify(contenido)), ahora);
  // Ningún aviso figura como programado hasta que este teléfono lo confirme.
  assert.equal(nuevo.getAllSync("SELECT 1 FROM aviso WHERE vigente=1 AND estado='programado'").length, 0, "un aviso restaurado figura como programado sin estarlo");
  const otro = telefono();
  await vuelta(nuevo, otro, () => ahora);
  assert.deepEqual(leer(nuevo), leer(b), "tras restaurar, las fichas y las metas no son las mismas");
  for (const t of ["meta", "ficha", "lectura"]) assert.deepEqual(nuevo.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`), b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`), `tras restaurar, cambió la tabla ${t}`);
  const [antes, despues] = [b, nuevo].map((x) => x.getAllSync("SELECT * FROM historial ORDER BY id").map((h) => JSON.stringify(h)));
  assert.deepEqual(despues.slice(0, -1), antes, "tras restaurar, el historial no llegó idéntico");
  assert.equal(JSON.parse(despues.at(-1)).tipo, "restauracion");
  invariantes(nuevo, ahora, { metas: leer(nuevo).metas });
  const futuros = (x) => [...x.guardados.entries()].filter(([, p]) => p.instante > ahora).map(([id, p]) => `${id}@${p.instante}@${p.titulo ?? ""}`).sort();
  assert.deepEqual(futuros(otro), futuros(tel), "el teléfono nuevo no quedó con los mismos avisos que el viejo");
  // Y el nuevo sigue sirviendo: se puede guardar y cerrar.
  const k = "tras-mudanza";
  ejecutar(nuevo, k, { tipo: "alta", titulo: "Primer pendiente en el teléfono nuevo", dia: local(Date.parse(ahora), zona).dia, aviso: null, meta: null, origen: "teclado", zona }, ahora);
  ejecutar(nuevo, k + "-c", { tipo: "cerrar", id: k }, ahora);
  invariantes(nuevo, ahora, { metas: leer(nuevo).metas });
  total.mudanzas = (total.mudanzas ?? 0) + 1;
  total.avisosMudados = (total.avisosMudados ?? 0) + futuros(otro).length;
}

async function historia(semilla, dias, total) {
  const r = azar(semilla);
  let t = Date.parse("2027-01-04T13:00:00Z") + r.entero(0, 330) * 86400000 + r.entero(0, 600) * 60000;
  let zona = "America/Monterrey";
  const ahora = () => iso(t);
  const hoy = () => local(t, zona).dia;
  const b = base(ahora());
  const tel = telefono();
  /** El modelo: lo que esta simulación cree que debe haber. */
  const F = new Map();
  const G = new Map();
  const sorpresas = [];
  let n = 0;
  let paso = 0;
  let ultima = "";
  const clave = (p) => `${p}${semilla}-${++n}`;
  let pasado = [];

  const anteriorEn = (m, nueva) => {
    // El total justo antes del lugar que ocupa la lectura original de esa cadena de correcciones.
    const todas = [...m.lecturas, nueva];
    let raiz = nueva;
    while (raiz.corrige !== null) raiz = todas.find((x) => x.id === raiz.corrige);
    return valorCrudo(todas.filter((x) => x.corrige !== null || x.id < raiz.id).filter((x) => x.id !== nueva.id && enCadenaAntes(todas, x, raiz)), m.base);
  };
  // Total acumulado (sin la regla de «sin datos»): solo para saber si había base antes de un incremento.
  const valorCrudo = (lecturas, basem) => {
    const v = valorIndependiente(lecturas, basem);
    return v;
  };
  // Una lectura cuenta «antes» si su original va antes que la raíz.
  const enCadenaAntes = (todas, x, raiz) => {
    let o = x;
    while (o.corrige !== null) o = todas.find((y) => y.id === o.corrige);
    return o.id < raiz.id;
  };

  function espera(id, o) {
    const f = "id" in o ? F.get(o.id) : undefined;
    const A = ahora();
    switch (o.tipo) {
      case "alta": {
        const titulo = limpio(o.titulo);
        if (!titulo || titulo.length > 220 || !diaOk(o.dia)) return NO;
        if (o.aviso !== null && (!instanteOk(o.aviso) || o.aviso <= A)) return NO;
        if (o.meta !== null && !G.has(o.meta)) return NO;
        if (F.has(id)) return NO;
        return si(() => F.set(id, { titulo, dia: o.dia, aviso: o.aviso, hecha: 0, cancelada: 0, meta: o.meta, zona: o.zona ?? null, paso: limpio(o.paso), nota: null }));
      }
      case "cerrar":
        return !f || f.hecha || f.cancelada ? NO : si(() => (f.hecha = 1));
      case "deshacer":
        return !f || f.hecha || f.cancelada ? NO : si(() => (f.cancelada = 1));
      case "abrir":
        return !f || !f.hecha || f.cancelada ? NO : si(() => ((f.hecha = 0), f.aviso && f.aviso > A ? 0 : (f.aviso = null)));
      case "cancelar":
        return !f || f.cancelada || !limpio(o.motivo) ? NO : si(() => ((f.cancelada = 1), (f.hecha = 0)));
      case "recuperar":
        return !f || !f.cancelada ? NO : si(() => ((f.cancelada = 0), f.aviso && f.aviso > A ? 0 : (f.aviso = null)));
      case "reabrir":
        return !f || !f.hecha || f.cancelada || !limpio(o.paso) || !diaOk(o.dia) ? NO : si(() => ((f.hecha = 0), (f.dia = o.dia), (f.paso = limpio(o.paso)), (f.aviso = null)));
      case "aviso":
        if (!f || f.hecha || f.cancelada) return NO;
        if (o.instante !== null && (!instanteOk(o.instante) || o.instante <= A)) return NO;
        return o.instante === f.aviso ? NADA : si(() => (f.aviso = o.instante));
      case "mover": {
        if (!f || f.hecha || f.cancelada || !diaOk(o.dia)) return NO;
        let aviso = f.aviso;
        let candidatos = null;
        if (o.aviso === "quitar") aviso = null;
        if (o.aviso === "mover" && f.aviso) {
          const z = o.zona ?? f.zona;
          if (!z) return NO;
          candidatos = instantesDe(o.dia, local(f.aviso, z).hora, z);
          if (!candidatos.length) return { ok: false, incierto: "hora que no existe ese día" };
          if (candidatos.every((c) => c <= A)) return NO;
          if (candidatos.some((c) => c <= A)) return { ok: true, incierto: "hora repetida, una ya pasó", aplicar: () => ((f.dia = o.dia), (f.aviso = candidatos)) };
          if (o.dia === f.dia && candidatos.includes(f.aviso)) return NADA;
        } else if (o.dia === f.dia && aviso === f.aviso) return NADA;
        return si(() => ((f.dia = o.dia), (f.aviso = candidatos ?? aviso)));
      }
      case "editar": {
        if (!f || f.cancelada) return NO;
        const nuevos = {};
        for (const campo of ["titulo", "nota", "paso", "meta"]) {
          if (!(campo in o.cambios)) continue;
          const crudo = o.cambios[campo];
          let valor;
          if (campo === "titulo") {
            valor = limpio(crudo);
            if (!valor || valor.length > 220) return NO;
          } else valor = campo === "meta" ? (crudo ?? null) : limpio(crudo);
          if (valor === f[campo]) continue;
          if (campo in o.visto && (o.visto[campo] ?? null) !== f[campo]) return NO; // conflicto
          if (campo === "meta" && valor !== null && !G.has(valor)) return NO;
          nuevos[campo] = valor;
        }
        return Object.keys(nuevos).length ? si(() => Object.assign(f, nuevos)) : NADA;
      }
      case "meta": {
        const basem = o.base ?? 0;
        if (!limpio(o.nombre) || !limpio(o.unidad) || !Number.isSafeInteger(o.fin) || o.fin < 1 || o.fin > MAXIMO) return NO;
        if (!Number.isSafeInteger(basem) || basem < 0 || basem >= o.fin || !diaOk(o.corte)) return NO;
        return si(() => G.set(id, { fin: o.fin, base: basem, unidad: limpio(o.unidad), lecturas: [] }));
      }
      case "medir": {
        const m = G.get(o.meta);
        if (!m || !Number.isSafeInteger(o.cantidad) || o.cantidad < 0) return NO;
        const anterior = valorIndependiente(m.lecturas, m.base);
        if (o.modo === "incremento" && (o.cantidad === 0 || anterior === null)) return NO;
        const nuevo = o.modo === "total" ? o.cantidad : anterior + o.cantidad;
        if (nuevo > MAXIMO) return NO;
        return si(() => m.lecturas.push({ id: null, modo: o.modo, cantidad: o.cantidad, corrige: null }));
      }
      case "corregir": {
        const m = [...G.values()].find((x) => x.lecturas.some((l) => l.id === o.lectura));
        if (!m || m.lecturas.some((x) => x.corrige === o.lectura)) return NO;
        const cantidad = o.modo === "anulada" ? 0 : o.cantidad;
        if (!Number.isSafeInteger(cantidad) || cantidad < 0 || cantidad > MAXIMO) return NO;
        if (o.modo === "incremento" && cantidad === 0) return NO;
        const nueva = { id: Number.MAX_SAFE_INTEGER, modo: o.modo, cantidad, corrige: o.lectura };
        if (o.modo === "incremento" && anteriorEn(m, nueva) === null) return { ok: false, incierto: "incremento sin base previa" };
        const despues = valorIndependiente([...m.lecturas, nueva], m.base);
        if (despues !== null && despues > MAXIMO) return NO;
        return si(() => m.lecturas.push({ id: null, modo: o.modo, cantidad, corrige: o.lectura }));
      }
    }
    throw new Error("orden sin modelo: " + o.tipo);
  }

  /** Vuelve a armar el modelo desde la base (solo tras una sorpresa, para que no se encadenen). */
  function resincronizar() {
    F.clear();
    for (const f of b.getAllSync("SELECT * FROM ficha")) F.set(f.id, { titulo: f.titulo, dia: f.dia, aviso: f.aviso, hecha: f.hecha, cancelada: f.cancelada, meta: f.meta, zona: f.zona, paso: f.paso, nota: f.nota });
    G.clear();
    for (const m of b.getAllSync("SELECT * FROM meta")) G.set(m.id, { fin: m.fin, base: m.base, unidad: m.unidad, lecturas: b.getAllSync("SELECT id, modo, cantidad, corrige FROM lectura WHERE meta=? ORDER BY id", m.id) });
  }

  function comparar() {
    const filas = b.getAllSync("SELECT * FROM ficha");
    assert.equal(filas.length, F.size, "número de fichas");
    for (const fila of filas) {
      const f = F.get(fila.id);
      assert.ok(f, `ficha ${fila.id} que el modelo no conoce`);
      if (Array.isArray(f.aviso)) {
        assert.ok(f.aviso.includes(fila.aviso), `${fila.id}: el aviso movido (${fila.aviso}) no cae a la misma hora local; opciones ${f.aviso}`);
        f.aviso = fila.aviso;
      }
      for (const c of ["titulo", "dia", "aviso", "hecha", "cancelada", "meta", "paso", "nota"]) assert.equal(fila[c], f[c], `${fila.id}: ${c} es «${fila[c]}» y debía ser «${f[c]}»`);
    }
    for (const [id, m] of G) {
      const filasL = b.getAllSync("SELECT id, modo, cantidad, corrige FROM lectura WHERE meta=? ORDER BY id", id);
      assert.equal(filasL.length, m.lecturas.length, `meta ${id}: número de lecturas`);
      filasL.forEach((l, i) => {
        if (m.lecturas[i].id === null) m.lecturas[i].id = l.id;
        assert.deepEqual({ ...l }, m.lecturas[i], `meta ${id}: lectura ${i}`);
      });
    }
  }

  function orden(id, o) {
    total.ordenes++;
    ultima = `${id} ${JSON.stringify(o)}`;
    const antes = foto(b);
    const cuantas = b.getAllSync("SELECT COUNT(*) n FROM historial")[0].n;
    const e = espera(id, o);
    let res = null;
    let err = null;
    try {
      res = ejecutar(b, id, o, ahora());
    } catch (x) {
      err = x;
    }
    if (err) {
      assert.ok(esErrorDeAxiom(err), `falló con un error que no es de AXIOM: ${err?.stack ?? err}`);
      assert.equal(foto(b), antes, "una orden rechazada dejó cambios a medias");
      total.rechazadas++;
      total.porCodigo[err.codigo] = (total.porCodigo[err.codigo] ?? 0) + 1;
      if (e.ok && !e.incierto) sorpresas.push(`paso ${paso}: RECHAZÓ algo que debía aceptar (${err.codigo}: ${err.message}) → ${ultima}`);
      return null;
    }
    assert.equal(res.repetida, false, "una orden nueva salió como repetida");
    if (res.sinCambios) {
      assert.equal(foto(b), antes, "«sin cambios» pero la base cambió");
      total.sinCambios++;
      if (!e.nada) sorpresas.push(`paso ${paso}: dijo «sin cambios» y se esperaba ${e.ok ? "un cambio" : "un rechazo"} → ${ultima}`);
      return res;
    }
    total.aceptadas++;
    assert.equal(b.getAllSync("SELECT COUNT(*) n FROM historial")[0].n, cuantas + 1, "una orden aceptada debe dejar exactamente un renglón de historial");
    if (!e.ok || e.nada) {
      if (!e.incierto) sorpresas.push(`paso ${paso}: ACEPTÓ algo que debía ${e.nada ? "no cambiar nada" : "rechazar"} → ${ultima}`);
      else total.inciertas[e.incierto] = (total.inciertas[e.incierto] ?? 0) + 1;
      resincronizar();
    } else e.aplicar();
    comparar();
    if (r.si(0.25)) {
      // Reintento técnico: misma clave, mismos datos, un poco después. No debe pasar nada.
      const f2 = foto(b);
      t += 3000;
      assert.equal(ejecutar(b, id, o, ahora()).repetida, true, "el reintento no se reconoció como repetido");
      assert.equal(foto(b), f2, "el reintento cambió algo");
      total.reintentos++;
    }
    if (r.si(0.06)) {
      // Misma clave con otros datos: se rechaza sin tocar nada.
      const f2 = foto(b);
      assert.throws(() => ejecutar(b, id, { ...o, otra: 1 }, ahora()), (x) => esErrorDeAxiom(x) && x.codigo === "repetida");
      assert.equal(foto(b), f2);
      total.clavesReusadas++;
    }
    return res;
  }

  // --- Quién recibe la acción ---
  const algun = (pred) => {
    const ids = [...F.entries()].filter(([, f]) => pred(f)).map(([id]) => id);
    return ids.length ? r.uno(ids) : null;
  };
  const cualquiera = () => (F.size && r.si(0.9) ? r.uno([...F.keys()]) : "no-existe-" + r.entero(1, 9));
  const objetivo = (pred) => (r.si(0.85) ? algun(pred) : null) ?? cualquiera();
  const activa = (f) => !f.hecha && !f.cancelada;
  const unDia = () => (r.si(0.07) ? r.uno(["2027-02-30", "mañana", "", "2027-13-01", "27-01-05"]) : diaMas(hoy(), r.entero(-3, 12)));
  const unAviso = () => (r.si(0.12) ? r.uno([iso(t - 300000), ahora(), "2027-01-05 10:00", "mañana"]) : iso(t + r.entero(1, 6000) * 60000));
  const unTitulo = () => (r.si(0.08) ? r.uno(TITULOS_MALOS) : r.uno(TITULOS));

  // --- Acciones ---
  const acciones = {
    alta: () =>
      orden(clave("f"), { tipo: "alta", titulo: unTitulo(), dia: unDia(), aviso: r.si(0.4) ? unAviso() : null, meta: r.si(0.2) && G.size ? r.uno([...G.keys()]) : r.si(0.03) ? "meta-fantasma" : null, origen: "teclado", zona, paso: r.si(0.2) ? "Buscar el teléfono" : null }),
    cerrar: () => orden(clave("o"), { tipo: "cerrar", id: objetivo(activa) }),
    abrir: () => orden(clave("o"), { tipo: "abrir", id: objetivo((f) => f.hecha) }),
    cancelar: () => orden(clave("o"), { tipo: "cancelar", id: objetivo((f) => !f.cancelada), motivo: r.si(0.12) ? "  " : "Ya no hace falta" }),
    recuperar: () => orden(clave("o"), { tipo: "recuperar", id: objetivo((f) => f.cancelada) }),
    reabrir: () => orden(clave("o"), { tipo: "reabrir", id: objetivo((f) => f.hecha), paso: r.si(0.1) ? "" : "Confirmar que quedó", dia: unDia() }),
    aviso: () => orden(clave("o"), { tipo: "aviso", id: objetivo(activa), instante: r.si(0.25) ? null : unAviso() }),
    mover: () => {
      const id = objetivo(activa);
      const o = { tipo: "mover", id, dia: unDia(), aviso: r.uno(["conservar", "mover", "quitar"]) };
      if (r.si(0.5)) o.zona = zona;
      return orden(clave("o"), o);
    },
    editar: () => {
      const id = objetivo((f) => !f.cancelada);
      const f = F.get(id);
      const cambios = {};
      if (r.si(0.6)) cambios.titulo = unTitulo();
      if (r.si(0.4)) cambios.nota = r.uno(["", "Llevar identificación", null, "  nota   con   espacios "]);
      if (r.si(0.3)) cambios.paso = r.uno(["Marcar primero", null, ""]);
      if (r.si(0.25)) cambios.meta = G.size && r.si(0.8) ? r.uno([...G.keys(), null]) : "meta-fantasma";
      const visto = {};
      for (const c of Object.keys(cambios)) visto[c] = f && r.si(0.9) ? f[c] : "lo que veía otra pantalla";
      return orden(clave("o"), { tipo: "editar", id, visto, cambios });
    },
    meta: () => {
      const fin = r.si(0.1) ? r.uno([0, -5, 1.5, MAXIMO + 1]) : r.uno([1, 3, 7, 10, 100, 240, 365, 1000, 999_999_999]);
      const o = { tipo: "meta", nombre: r.si(0.07) ? " " : r.uno(["Leer Pedro Páramo", "Caminar", "Ahorrar", "Dormir bien"]), unidad: r.uno(["páginas", "km", "pesos", "noches", "vez"]), fin, corte: unDia() };
      if (r.si(0.3)) o.base = r.uno([0, 1, 50, fin, fin + 1, -1]);
      return orden(clave("m"), o);
    },
    medir: () => {
      const meta = G.size && r.si(0.95) ? r.uno([...G.keys()]) : "meta-fantasma";
      return orden(clave("l"), { tipo: "medir", meta, modo: r.uno(["total", "incremento", "incremento"]), cantidad: r.si(0.1) ? r.uno([0, -1, 2.5, MAXIMO, MAXIMO + 1]) : r.entero(1, 130), origen: "teclado" });
    },
    corregir: () => {
      const todas = [...G.values()].flatMap((m) => m.lecturas.map((l) => l.id));
      const lectura = todas.length && r.si(0.92) ? r.uno(todas) : 999_999;
      return orden(clave("c"), { tipo: "corregir", lectura, modo: r.uno(["total", "incremento", "anulada"]), cantidad: r.si(0.1) ? r.uno([0, -3, MAXIMO + 1]) : r.entero(1, 200) });
    },
    dictar: () => {
      total.dictados++;
      const T = r.uno(DICHOS);
      const P = r.uno([
        { f: `Agrega a mis pendientes de hoy ${T}`, directa: true },
        { f: `Anota en mis pendientes de hoy ${T}.`, directa: true },
        { f: `Agrega a mis pendientes de hoy ${T}`, directa: true, finales: 2 },
        { f: `Anota para mañana ${T}` },
        { f: `Recuérdame mañana a las seis ${T}` },
        { f: `Recuérdame hoy a las 11 pm ${T}` },
        { f: `Recuérdame en 20 minutos ${T}` },
        { f: `Agrega a mis pendientes de hoy ${T} y ${r.uno(DICHOS)}` },
        { f: "Leí 10 páginas más" },
        { f: "Llevo 30 km" },
        { f: "¿Qué tengo hoy?" },
        { f: "¿Cómo voy con mis metas?" },
        { f: r.uno(["", "eh", "asdf qwer zxcv", "el viernes ir al dentista", "🦙🦙🦙", "y y y y"]) },
      ]);
      const sid = clave("v");
      const inicio = ahora();
      const diaInicio = hoy();
      let s = abrirSesion(sid, "voz", inicio, zona);
      const palabras = P.f.split(" ");
      for (let i = 1; i < palabras.length; i += 2) s = recibir(s, { sesion: sid, tipo: "parcial", texto: palabras.slice(0, i).join(" ") });
      // Un resultado de otra sesión (tardío) nunca entra.
      const intacta = JSON.stringify(s);
      assert.equal(JSON.stringify(recibir(s, { sesion: "sesion-vieja", tipo: "final", texto: "Agrega a mis pendientes de hoy borrar todo" })), intacta, "entró un resultado de otra sesión");
      for (let i = 0; i < (P.finales ?? 1); i++) s = recibir(s, { sesion: sid, tipo: "final", texto: P.f });
      s = recibir(s, { sesion: sid, tipo: "fin" });
      if (P.f.trim()) assert.equal(s.final, P.f, "el primer final no quedó como el definitivo");
      if (r.si(0.1)) t += r.entero(1, 30) * 60000; // la persona se tarda en mirar la pantalla
      const todo = leer(b);
      const revisarSiempre = leerAjustes(b).revisarSiempre;
      const p = proponer(s, s.final ?? s.parcial, { ahora: ahora(), zona, fichas: todo.fichas, metas: todo.metas, revisarSiempre });
      total.propuestas[p.tipo] = (total.propuestas[p.tipo] ?? 0) + 1;
      const yaHay = [...F.values()].some((f) => !f.cancelada && f.dia === diaInicio && plano(f.titulo) === plano(T));
      const debeGuardarSola = !!P.directa && !revisarSiempre && !yaHay && hoy() === diaInicio;
      if (p.tipo === "guardar") {
        if (!debeGuardarSola) sorpresas.push(`paso ${paso}: GUARDÓ SOLA una frase que debía revisarse: «${P.f}» (repetida=${yaHay}, revisar=${revisarSiempre})`);
        assert.equal(p.aviso, null, "un guardado directo nunca lleva hora");
        assert.equal(p.dia, diaInicio, "el guardado directo va al día en que se dictó");
        assert.equal(plano(p.titulo), plano(T), "el título guardado no es lo que se dictó");
        total.guardadosSolos++;
        orden(sid, { tipo: "alta", titulo: p.titulo, dia: p.dia, aviso: null, meta: null, origen: "voz", zona });
        // La pantalla puede volver a pedir el guardado (doble toque, reintento): no crea otra.
        const f2 = foto(b);
        assert.equal(guardarCaptura(b, s, { titulo: p.titulo, dia: p.dia, aviso: null }, ahora()).repetida, true);
        assert.equal(foto(b), f2, "el segundo guardado de la misma captura cambió algo");
        if (r.si(0.35)) {
          orden(`deshacer:${sid}`, { tipo: "deshacer", id: sid });
          const f3 = foto(b);
          deshacerCaptura(b, sid, ahora());
          assert.equal(foto(b), f3, "deshacer dos veces cambió algo");
          total.deshechos++;
        }
      } else {
        if (debeGuardarSola) sorpresas.push(`paso ${paso}: NO guardó sola una frase directa: «${P.f}» → ${p.tipo}`);
        if (p.tipo === "revisar" && r.si(0.7) && !(p.coincide && r.si(0.5)) && (p.aviso === null || p.aviso > ahora()))
          orden(sid, { tipo: "alta", titulo: p.titulo, dia: p.dia, aviso: p.aviso, meta: null, origen: "voz", zona });
        if (p.tipo === "elegir_hora") {
          assert.ok(p.opciones.length >= 1 && p.opciones.every((x) => x.aviso > inicio), "se ofreció una hora que ya pasó");
          const x = r.uno(p.opciones);
          if (x.aviso > ahora()) orden(sid, { tipo: "alta", titulo: p.titulo, dia: p.dia, aviso: x.aviso, meta: null, origen: "voz", zona });
        }
        if (p.tipo === "varias") p.partes.forEach((x, i) => (x.aviso === null || x.aviso > ahora()) && orden(i === 0 ? sid : `${sid}.${i + 1}`, { tipo: "alta", titulo: x.titulo, dia: x.dia, aviso: x.aviso, meta: null, origen: "voz", zona }));
        if (p.tipo === "medicion" && p.candidatas.length) {
          const meta = r.uno(p.candidatas);
          const hecho = orden(`medir:${sid}`, { tipo: "medir", meta, modo: p.modo, cantidad: p.cantidad, origen: "voz" });
          if (hecho) {
            const f2 = foto(b);
            assert.equal(guardarMedicion(b, s, meta, p.modo, p.cantidad, ahora()).repetida, true);
            assert.equal(foto(b), f2, "la misma medición dictada se sumó dos veces");
            total.mediciones++;
          }
        }
      }
    },
    abrirApp: async () => {
      total.conciliaciones++;
      tel.avanzar(ahora());
      await vuelta(b, tel, ahora);
      await revisarTelefono();
      revisarPantallas();
    },
    corte: async () => {
      // La app muere a media conciliación: el teléfono ya cambió, pero no alcanzó a anotarse.
      total.cortes++;
      tel.avanzar(ahora());
      const plan = planear(b.getAllSync("SELECT * FROM aviso"), tel.lista(), ahora());
      const hasta = r.entero(0, plan.acciones.length);
      for (const x of plan.acciones.slice(0, hasta)) {
        if (x.tipo === "retirar") await tel.retirar(x.id);
        if (x.tipo === "programar" && tel.permiso && x.instante > ahora()) await tel.programar({ id: x.id, instante: x.instante, ficha: fichaPorId(b, x.ficha), ocultar: leerAjustes(b).ocultarContenido });
      }
    },
    permiso: () => {
      tel.permiso = !tel.permiso;
    },
    ajuste: () => {
      const cual = r.uno(["ocultarContenido", "revisarSiempre"]);
      guardarAjuste(b, cual, r.si(0.5), ahora());
    },
    viaje: () => {
      zona = r.uno(ZONAS);
      total.viajes++;
    },
    reinicioDelTelefono: () => {
      // Android borra los avisos programados al reiniciar: al abrir la app deben volver, sin duplicarse.
      tel.guardados.clear();
      total.reinicios++;
    },
  };

  async function revisarTelefono() {
    const A = ahora();
    const cola = b.getAllSync("SELECT * FROM aviso");
    const debe = cola.filter((a) => a.vigente && a.instante > A);
    const ocultar = leerAjustes(b).ocultarContenido;
    const enTel = tel.lista().sort();
    if (tel.permiso) {
      assert.deepEqual(enTel, debe.map((a) => a.id).sort(), "con permiso, el teléfono debe tener exactamente los avisos vigentes futuros");
      for (const a of debe) assert.equal(a.estado, "programado", `${a.id}: está en el teléfono y la app no lo dice`);
    } else {
      for (const id of enTel) assert.ok(debe.some((a) => a.id === id), `${id}: quedó en el teléfono un aviso que ya no vale`);
      for (const a of debe) assert.equal(a.estado, enTel.includes(a.id) ? "programado" : "fallo", `${a.id}: sin permiso debe decir que no se programó`);
    }
    const fichasEnTel = new Set();
    for (const [id, x] of tel.guardados) {
      const a = cola.find((y) => y.id === id);
      assert.equal(x.instante, a.instante, `${id}: hora distinta en el teléfono`);
      assert.ok(x.instante > A, `${id}: programado en el pasado`);
      assert.ok(!fichasEnTel.has(a.ficha), `${a.ficha}: dos avisos en el teléfono para la misma tarea`);
      fichasEnTel.add(a.ficha);
      assert.equal(x.titulo, ocultar ? "AXIOM" : F.get(a.ficha).titulo, `${id}: el texto del aviso no corresponde (${ocultar ? "debía ocultarse" : "título viejo"})`);
    }
    for (const a of cola) {
      if (a.vigente && a.instante <= A) assert.equal(a.estado, "vencido", `${a.id}: ya pasó y no se marcó`);
      if (!a.vigente) assert.ok(["retirado", "vencido"].includes(a.estado), `${a.id}: sin vigencia y con estado ${a.estado}`);
    }
    total.avisosRevisados += cola.length;
    // Abrir otra vez enseguida no hace nada más (si hay permiso).
    if (tel.permiso) {
      const f1 = foto(b);
      const llamadas = JSON.stringify(tel.llamadas);
      await vuelta(b, tel, ahora);
      assert.equal(foto(b), f1, "conciliar dos veces seguidas cambió la base");
      assert.equal(JSON.stringify(tel.llamadas), llamadas, "conciliar dos veces seguidas volvió a tocar el teléfono");
    }
  }

  function revisarPantallas() {
    const H = hoy();
    const todo = leer(b);
    const res = resumenDelDia(todo.fichas, H, ahora());
    const vivas = [...F.entries()].filter(([, f]) => !f.cancelada);
    const ids = (lista) => lista.map((f) => f.id).sort();
    assert.deepEqual(ids(res.plan), vivas.filter(([, f]) => f.dia === H).map(([id]) => id).sort(), "plan de hoy");
    assert.deepEqual(ids(res.anteriores), vivas.filter(([, f]) => f.dia < H && !f.hecha).map(([id]) => id).sort(), "de días anteriores");
    assert.deepEqual(ids(res.proximas), vivas.filter(([, f]) => f.dia > H && !f.hecha).map(([id]) => id).sort(), "próximas");
    assert.equal(res.total, res.porHacer.length + res.hechas.length);
    assert.equal(res.completadas, res.hechas.length);
    assert.equal(res.porcentaje, res.total ? Math.floor((100 * res.completadas) / res.total) : null);
    assert.equal(res.estado, res.total === 0 ? "por_planear" : res.completadas === res.total ? "completo" : "en_curso");
    if (res.porHacer.length) assert.ok(res.porHacer.includes(res.siguiente), "«lo que sigue» no está entre lo pendiente de hoy");
    else assert.equal(res.siguiente, null);
    const conAviso = res.porHacer.filter((f) => f.aviso && f.aviso > ahora()).map((f) => f.aviso).sort();
    if (conAviso.length) assert.equal(res.siguiente.aviso, conAviso[0], "«lo que sigue» no es el aviso más cercano");
    // Las listas de la app nunca enseñan una cancelada; Cancelados y Buscar sí las encuentran.
    assert.ok(todo.fichas.every((f) => !f.cancelada));
    assert.equal(canceladas(b).length, Math.min(200, [...F.values()].filter((f) => f.cancelada).length));
    if (F.size) {
      const [id, f] = r.uno([...F.entries()]);
      const palabra = plano(f.titulo).split(" ").find((w) => w.length > 2 && /^[a-z0-9]+$/.test(w));
      if (palabra) assert.ok(buscar(b, palabra.toUpperCase()).length > 0 && (buscar(b, palabra).some((x) => x.id === id) || buscar(b, palabra).length >= 50), `Buscar no encontró «${palabra}» de ${id}`);
    }
    for (const m of todo.metas) {
      const av = avanceDe(m);
      const lg = logrosDe(m);
      if (m.valor === null) {
        assert.equal(av.porcentaje, null, "meta sin datos con porcentaje");
        assert.ok(lg.every((l) => !l.logrado), "logro sin datos");
        continue;
      }
      assert.ok(av.porcentaje >= 0 && av.porcentaje <= 100, `porcentaje fuera de rango: ${av.porcentaje}`);
      const exacto = Math.max(0, Math.min(100, Math.floor((100 * (m.valor - m.base)) / (m.fin - m.base))));
      assert.equal(av.porcentaje, exacto, `meta ${m.id}: ${m.valor} de ${m.fin} (base ${m.base})`);
      for (const l of lg) assert.equal(l.logrado, av.porcentaje >= l.tramo, `meta ${m.id}: logro ${l.tramo} % con ${av.porcentaje} %`);
      assert.equal(av.lograda, m.valor >= m.fin);
    }
    total.pantallas++;
  }

  const PESOS = [
    ["alta", 16], ["dictar", 14], ["cerrar", 12], ["abrir", 4], ["cancelar", 5], ["recuperar", 3], ["reabrir", 3], ["aviso", 8], ["mover", 8], ["editar", 7],
    ["meta", 2], ["medir", 8], ["corregir", 4], ["abrirApp", 12], ["corte", 3], ["permiso", 2], ["ajuste", 2], ["viaje", 1], ["reinicioDelTelefono", 1],
  ];
  const bolsa = PESOS.flatMap(([k, w]) => Array(w).fill(k));

  try {
    for (let d = 0; d < dias; d++) {
      await acciones.abrirApp();
      const pasos = r.entero(2, 14);
      for (let i = 0; i < pasos; i++) {
        paso++;
        t += r.entero(1, 150) * 60000;
        const cual = r.uno(bolsa);
        ultima = cual;
        await acciones[cual]();
        invariantes(b, ahora(), { metas: leer(b).metas });
        total.pasos++;
      }
      // El historial ya escrito no cambia nunca.
      const todoElHistorial = b.getAllSync("SELECT * FROM historial ORDER BY id").map((h) => JSON.stringify(h));
      assert.deepEqual(todoElHistorial.slice(0, pasado.length), pasado, "se editó o se borró historial");
      pasado = todoElHistorial;
      // Pasa la noche.
      const manana = instantesDe(diaMas(hoy(), 1), r.uno(["06:30", "07:00", "08:15", "09:45"]), zona)[0];
      if (manana) t = Math.max(t + 60000, Date.parse(manana));
      else t += 20 * 3600000;
    }
    tel.permiso = true;
    await acciones.abrirApp();
    await mudanza(b, tel, ahora(), zona, r, total);
  } catch (e) {
    e.message = `[semilla ${semilla}, paso ${paso}, ${ahora()} ${zona}] ${e.message}\n   última acción: ${ultima}`;
    throw e;
  }
  total.fichas += F.size;
  total.historial += pasado.length;
  return sorpresas.map((x) => `[semilla ${semilla}] ${x}`);
}

test(`S01 vida diaria: ${SEMILLAS} historias de ${DIAS} días con acciones al azar, reintentos, cortes y viajes`, async () => {
  const total = { ordenes: 0, aceptadas: 0, rechazadas: 0, sinCambios: 0, reintentos: 0, clavesReusadas: 0, dictados: 0, guardadosSolos: 0, deshechos: 0, mediciones: 0, conciliaciones: 0, cortes: 0, viajes: 0, reinicios: 0, pantallas: 0, avisosRevisados: 0, pasos: 0, fichas: 0, historial: 0, porCodigo: {}, propuestas: {}, inciertas: {} };
  const sorpresas = [];
  for (let s = 1; s <= SEMILLAS; s++) sorpresas.push(...(await historia(s, DIAS, total)));
  console.log("S01 · " + JSON.stringify(total));
  assert.deepEqual(sorpresas.slice(0, 25), [], `${sorpresas.length} sorpresas`);
});
