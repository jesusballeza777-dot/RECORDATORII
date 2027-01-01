// Apoyo de las pruebas: una base en memoria por prueba y un teléfono de mentira para los avisos. Solo datos ficticios.
import { DatabaseSync } from "node:sqlite";
import { preparar } from "../datos/migraciones.ts";
import { ejecutar } from "../datos/ordenes.ts";
import { leer, leerAjustes } from "../datos/consultas.ts";
import { conciliar as vuelta, conciliarHabitos as vueltaDeHabitos, textoDe } from "../datos/conciliar.ts";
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

/** Un teléfono de mentira: guarda lo programado y puede negar el permiso. Cumple la interfaz `Telefono`. */
export function telefono() {
  const t = {
    guardados: new Map(),
    permiso: true,
    llamadas: { programar: 0, retirar: 0 },
    lista: () => [...t.guardados.keys()],
    programados: async () => t.lista(),
    async programar({ id, instante, ficha, ocultar, habito, repaso, pulso }) {
      t.llamadas.programar++;
      if (!t.permiso) throw new Error("Sin permiso de notificaciones");
      t.guardados.set(id, { instante, ficha: ficha?.id ?? null, ...(habito ? { habito: habito.id } : {}), ...textoDe({ ficha, habito, repaso, pulso, ocultar }) });
    },
    async retirar(id) {
      t.llamadas.retirar++;
      t.guardados.delete(id);
    },
    /** Simula el paso del tiempo: lo que ya sonó deja de estar programado. */
    avanzar(ahora) {
      for (const [id, x] of t.guardados) if (x.instante <= ahora) t.guardados.delete(id);
    },
  };
  return t;
}

/** La misma vuelta que corre en el teléfono real (datos/conciliar.ts), con el reloj detenido en `ahora`. */
export const conciliar = (b, t, ahora) => vuelta(b, t, () => ahora);

export { ejecutar, leer, preparar };

/** La vuelta de los avisos de hábitos, con el reloj detenido. */
export const conciliarHabitos = (b, t, ahora, zona = ZONA) => vueltaDeHabitos(b, t, () => ahora, zona);

/**
 * Deja un respaldo (ya copiado con JSON) como lo escribía una versión anterior a la 0.12.0: sin las seis tablas de la
 * biblioteca y del asistente, y con un historial que todavía no señalaba papeles ni recuerdos. Las pruebas que arman
 * respaldos viejos (M187, M266, M283, M290) parten del de ahora y le quitan lo que entonces no existía.
 */
export function antesDeLa7(contenido) {
  for (const t of ["papel", "trozo", "recuerdo", "olvido", "charla", "actividad"]) delete contenido.tablas[t];
  contenido.tablas.historial = contenido.tablas.historial.map(({ papel, recuerdo, ...resto }) => resto);
  return contenido;
}

/** Lo que hay que quitarle a una base de ahora para dejarla como antes de la 0.12.0 (estructura 6). Va antes de lo que cada prueba quita por su cuenta. */
export const SIN_LA_7 = "DROP TABLE trozo; DROP TABLE papel; DROP TABLE recuerdo; DROP TABLE olvido; DROP TABLE charla; DROP TABLE actividad; ALTER TABLE historial DROP COLUMN papel; ALTER TABLE historial DROP COLUMN recuerdo; ";
