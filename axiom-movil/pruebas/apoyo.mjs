// Apoyo de las pruebas: una base en memoria por prueba y un teléfono de mentira para los avisos. Solo datos ficticios.
import { DatabaseSync } from "node:sqlite";
import { preparar } from "../datos/migraciones.ts";
import { ejecutar } from "../datos/ordenes.ts";
import { leer, colaDeAvisos, anotarAviso, leerAjustes } from "../datos/consultas.ts";
import { planear } from "../nucleo/avisos.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";

export const ZONA = "America/Monterrey";
/** Lunes 4 de enero de 2027 en Monterrey (UTC−6, sin horario de verano). */
export const DIA = "2027-01-04";
export const a = (hhmm, dia = DIA) => {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)), h + 6, m));
  return d.toISOString().slice(0, 19) + "Z";
};

export function adaptar(db) {
  return {
    db,
    execSync: (s) => db.exec(s),
    runSync: (s, ...p) => db.prepare(s).run(...p),
    getAllSync: (s, ...p) => db.prepare(s).all(...p),
    withTransactionSync: (f) => {
      db.exec("BEGIN");
      try {
        f();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

export function base(ahora = a("08:00")) {
  const b = adaptar(new DatabaseSync(":memory:"));
  preparar(b, ahora);
  return b;
}

/** El esquema exacto del piloto 0.1.0 (cuatro tablas, sin número de versión). */
export const ESQUEMA_DEL_PILOTO = `PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS meta(id TEXT PRIMARY KEY,nombre TEXT NOT NULL,unidad TEXT NOT NULL,fin INTEGER NOT NULL CHECK(fin>0),corte TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS lectura(id INTEGER PRIMARY KEY,meta TEXT NOT NULL REFERENCES meta,valor INTEGER NOT NULL CHECK(valor>=0),instante TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ficha(id TEXT PRIMARY KEY,titulo TEXT NOT NULL,dia TEXT NOT NULL,aviso TEXT,hecha INTEGER NOT NULL DEFAULT 0,cancelada INTEGER NOT NULL DEFAULT 0,meta TEXT REFERENCES meta,canal TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS historial(id INTEGER PRIMARY KEY,orden TEXT UNIQUE NOT NULL,datos TEXT NOT NULL,instante TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS dia_ficha ON ficha(dia);
 CREATE INDEX IF NOT EXISTS lectura_meta ON lectura(meta,id);`;

export const titulos = (b) => leer(b).fichas.map((f) => f.titulo);
export const historial = (b, donde = "1=1", ...p) => b.getAllSync(`SELECT * FROM historial WHERE ${donde} ORDER BY id`, ...p);
export const cuenta = (b, tabla, donde = "1=1", ...p) => b.getAllSync(`SELECT COUNT(*) n FROM ${tabla} WHERE ${donde}`, ...p)[0].n;

/** Una sesión de dictado completa: parciales, uno o más finales y la propuesta resultante. */
export function dictar(b, id, frase, inicio, { fin = inicio, zona = ZONA, zonaFin = zona, parciales = [], finales = 1, revisarSiempre } = {}) {
  let s = abrirSesion(id, "voz", inicio, zona);
  for (const p of parciales) s = recibir(s, { sesion: id, tipo: "parcial", texto: p });
  for (let i = 0; i < finales; i++) s = recibir(s, { sesion: id, tipo: "final", texto: frase });
  const todo = leer(b);
  const propuesta = proponer(s, s.final ?? s.parcial, {
    ahora: fin,
    zona: zonaFin,
    fichas: todo.fichas,
    metas: todo.metas,
    revisarSiempre: revisarSiempre ?? leerAjustes(b).revisarSiempre,
  });
  return { s, propuesta };
}

/** Un teléfono de mentira: guarda lo programado y puede negar el permiso o fallar. */
export function telefono() {
  const t = {
    programados: new Map(),
    permiso: true,
    llamadas: { programar: 0, retirar: 0 },
    lista: () => [...t.programados.keys()],
    programar(id, instante, ficha) {
      t.llamadas.programar++;
      if (!t.permiso) throw new Error("Sin permiso de notificaciones");
      t.programados.set(id, { instante, ficha });
    },
    retirar(id) {
      t.llamadas.retirar++;
      t.programados.delete(id);
    },
    /** Simula el paso del tiempo: lo que ya sonó deja de estar programado. */
    avanzar(ahora) {
      for (const [id, x] of t.programados) if (x.instante <= ahora) t.programados.delete(id);
    },
  };
  return t;
}

/** Lo mismo que hace el adaptador nativo: planear, tocar el teléfono y anotar el resultado. Devuelve cuántas acciones hubo. */
export function conciliar(b, t, ahora) {
  const plan = planear(colaDeAvisos(b), t.lista(), ahora);
  for (const x of plan.acciones) {
    if (x.tipo === "programar") {
      try {
        t.programar(x.id, x.instante, x.ficha);
        anotarAviso(b, x.id, "programado", null, ahora);
      } catch (e) {
        anotarAviso(b, x.id, "fallo", e.message, ahora);
      }
    } else if (x.tipo === "retirar") t.retirar(x.id);
    else anotarAviso(b, x.id, x.estado, x.error, ahora);
  }
  return plan;
}

export { ejecutar, leer, preparar };
