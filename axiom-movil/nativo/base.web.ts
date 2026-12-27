// Base de la vista previa en el navegador: SQLite compilado a JavaScript, guardado en el almacenamiento de la página.
// Mismas reglas y mismas migraciones que en el teléfono. Solo datos ficticios.
import initSqlJs from "sql.js/dist/sql-asm.js";
import { preparar } from "../datos/migraciones";
import { ejecutar } from "../datos/ordenes";
import type { Base, Param } from "../datos/base";
import { hoyLocal, localAUTC, sumarDias, sumarMinutos } from "../dominio/fechas";
import { previa } from "./previa.web";
import { ahora, zonaDelTelefono } from "./reloj.web";

const CLAVE = "axiom-base";

const aTexto = (bytes: Uint8Array): string => {
  let t = "";
  for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(t);
};
const aBytes = (texto: string): Uint8Array => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

/** Una base como la que dejó el piloto 0.1.0, para ver en pantalla que la actualización conserva todo. */
const PILOTO = `
 CREATE TABLE meta(id TEXT PRIMARY KEY,nombre TEXT NOT NULL,unidad TEXT NOT NULL,fin INTEGER NOT NULL CHECK(fin>0),corte TEXT NOT NULL);
 CREATE TABLE lectura(id INTEGER PRIMARY KEY,meta TEXT NOT NULL REFERENCES meta,valor INTEGER NOT NULL CHECK(valor>=0),instante TEXT NOT NULL);
 CREATE TABLE ficha(id TEXT PRIMARY KEY,titulo TEXT NOT NULL,dia TEXT NOT NULL,aviso TEXT,hecha INTEGER NOT NULL DEFAULT 0,cancelada INTEGER NOT NULL DEFAULT 0,meta TEXT REFERENCES meta,canal TEXT NOT NULL);
 CREATE TABLE historial(id INTEGER PRIMARY KEY,orden TEXT UNIQUE NOT NULL,datos TEXT NOT NULL,instante TEXT NOT NULL);
 CREATE INDEX dia_ficha ON ficha(dia);
 CREATE INDEX lectura_meta ON lectura(meta,id);`;

function sembrarPiloto(b: Base, hoy: string, antes: string): void {
  b.execSync(PILOTO);
  const mov = (orden: string, datos: object) => b.runSync("INSERT INTO historial(orden,datos,instante) VALUES(?,?,?)", orden, JSON.stringify(datos), antes);
  b.runSync("INSERT INTO meta VALUES(?,?,?,?,?)", "p-meta", "Leer Pedro Páramo", "páginas", 240, sumarDias(hoy, 70));
  mov("p-meta", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: sumarDias(hoy, 70) });
  for (const [orden, valor] of [["p-l1", 100], ["p-l2", 120]] as const) {
    b.runSync("INSERT INTO lectura(meta,valor,instante) VALUES(?,?,?)", "p-meta", valor, antes);
    mov(orden, { tipo: "lectura", id: "p-meta", valor });
  }
  const ficha = (id: string, titulo: string, dia: string, hecha: number, meta: string | null) => {
    b.runSync("INSERT INTO ficha(id,titulo,dia,aviso,hecha,cancelada,meta,canal) VALUES(?,?,?,NULL,?,0,?,'sin aviso')", id, titulo, dia, hecha, meta);
    mov(id, { tipo: "alta", titulo, dia, aviso: null, meta });
  };
  ficha("p-f1", "Leer 10 páginas", sumarDias(hoy, -1), 1, "p-meta");
  mov("p-c1", { tipo: "cerrar", id: "p-f1" });
  ficha("p-f2", "Llamar a mamá", hoy, 0, null);
}

function sembrarDemo(b: Base, hoy: string, zona: string, instante: string): void {
  const antes = sumarMinutos(instante, -60 * 26);
  const alta = (id: string, titulo: string, dia: string, cuando = antes, extra: { aviso?: string; meta?: string } = {}) =>
    ejecutar(b, id, { tipo: "alta", titulo, dia, aviso: extra.aviso ?? null, meta: extra.meta ?? null, origen: "teclado", zona }, cuando);
  ejecutar(b, "d-meta", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: sumarDias(hoy, 70) }, antes);
  ejecutar(b, "d-l1", { tipo: "medir", meta: "d-meta", modo: "total", cantidad: 120 }, antes);
  ejecutar(b, "d-meta2", { tipo: "meta", nombre: "Caminar 100 km", unidad: "km", fin: 100, corte: sumarDias(hoy, 40) }, antes);
  ejecutar(b, "d-l2", { tipo: "medir", meta: "d-meta2", modo: "total", cantidad: 80 }, antes);
  alta("d-a1", "Pagar la luz", sumarDias(hoy, -2));
  alta("d-a2", "Regar las plantas", sumarDias(hoy, -1));
  alta("d-h1", "Caminar 30 minutos", hoy);
  alta("d-h2", "Leer 10 páginas", hoy, antes, { meta: "d-meta" });
  const tarde = localAUTC(`${hoy}T18:00`, zona);
  if (tarde > instante) alta("d-h3", "Ir al banco", hoy, instante, { aviso: tarde });
  alta("d-m1", "Comprar café", sumarDias(hoy, 1));
  alta("d-m2", "Llevar el coche al taller", sumarDias(hoy, 3));
  ejecutar(b, "d-c1", { tipo: "cerrar", id: "d-h1" }, instante);
}

export async function abrirBase(): Promise<Base> {
  const SQL = await initSqlJs();
  if (new URLSearchParams(location.search).has("reiniciar")) {
    localStorage.removeItem(CLAVE);
    localStorage.removeItem("axiom-telefono");
  }
  const guardada = localStorage.getItem(CLAVE);
  const db = guardada ? new SQL.Database(aBytes(guardada)) : new SQL.Database();
  let abiertas = 0;
  const guardar = () => {
    if (abiertas) return;
    localStorage.setItem(CLAVE, aTexto(db.export()));
    db.exec("PRAGMA foreign_keys=ON;"); // exportar reabre la base y pierde este ajuste
  };
  const b: Base = {
    execSync: (s) => {
      db.exec(s);
      guardar();
    },
    runSync: (s, ...p: Param[]) => {
      db.run(s, p);
      const changes = db.getRowsModified();
      guardar();
      return { changes };
    },
    getAllSync: <T,>(s: string, ...p: Param[]): T[] => {
      const st = db.prepare(s);
      const filas: T[] = [];
      try {
        st.bind(p);
        while (st.step()) filas.push(st.getAsObject() as T);
      } finally {
        st.free();
      }
      return filas;
    },
    withTransactionSync: (f) => {
      db.exec("BEGIN");
      abiertas++;
      try {
        f();
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      } finally {
        abiertas--;
      }
      guardar();
    },
  };
  const instante = ahora();
  const zona = zonaDelTelefono();
  const hoy = hoyLocal(instante, zona);
  if (!guardada && previa.datos === "piloto") sembrarPiloto(b, hoy, sumarMinutos(instante, -60 * 20));
  preparar(b, instante);
  if (!guardada && previa.datos === "demo") sembrarDemo(b, hoy, zona, instante);
  return b;
}
