// Base de la vista previa en el navegador: SQLite compilado a JavaScript, guardado en el almacenamiento de la página.
// AQUÍ NO HAY CIFRADO: la vista previa solo lleva datos ficticios. El cifrado (SQLCipher) existe únicamente en el teléfono.
// Mismas reglas y mismas migraciones que en el teléfono. Solo datos ficticios.
import initSqlJs from "sql.js/dist/sql-asm.js";
import { guardarAjuste } from "../datos/consultas";
import { preparar } from "../datos/migraciones";
import { ejecutar } from "../datos/ordenes";
import type { Base, Param } from "../datos/base";
import type { MotivoDeRecuperar } from "../datos/apertura";
import { hoyLocal, localAUTC, lunesDe, sumarDias, sumarMinutos } from "../dominio/fechas";
import { HABILIDADES_EN_ORDEN } from "../nucleo/habilidades";
import { almacen, previa } from "./previa.web";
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

/**
 * ?datos=completo: los ejemplos de siempre más tres semanas de vida inventada (hábitos con sus marcas, notas y pendientes
 * ya completados), para ver con algo dentro las pantallas de Hábitos, Notas y Reporte. Todo ficticio.
 */
function sembrarCompleto(b: Base, hoy: string, zona: string, instante: string): void {
  sembrarDemo(b, hoy, zona, instante);
  const lunes = lunesDe(hoy);
  const inicio = localAUTC(`${sumarDias(lunes, -21)}T08:00`, zona);
  const habito = (id: string, nombre: string, ritmo: "diario" | "laborables" | "semanal", veces: number, extra: { detalle?: string; hora?: string } = {}) =>
    ejecutar(b, id, { tipo: "habito", nombre, ritmo, veces, detalle: extra.detalle ?? null, hora: extra.hora ?? null, origen: "teclado" }, inicio);
  habito("c-gym", "Ir al gym", "semanal", 4);
  habito("c-piano", "Practicar piano", "semanal", 3);
  habito("c-leer", "Leer 30 minutos o 10 hojas", "diario", 7, { detalle: "Pedro Páramo" });
  habito("c-trabajo", "Ir al trabajo", "laborables", 5);
  habito("c-comer", "Comer saludable", "laborables", 5);
  habito("c-meditar", "Meditar 30 minutos", "diario", 7, { hora: "21:30" });
  // Qué días de cada semana se cumplió (0 = lunes). Las tres semanas pasadas completas; la actual, hasta ayer.
  const patron: Record<string, number[][]> = {
    "c-gym": [[0, 2, 3, 5], [0, 1, 3, 4, 5], [1, 3, 4, 6], [0, 2]],
    "c-piano": [[1, 3, 5], [1, 4], [0, 2, 5], [1]],
    "c-leer": [[0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 6], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5]],
    "c-trabajo": [[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]],
    "c-comer": [[0, 1, 2, 3, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3]],
    "c-meditar": [[0, 2, 3, 4, 6], [0, 1, 2, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2]],
  };
  for (const [id, semanas] of Object.entries(patron))
    semanas.forEach((dias, s) => {
      for (const d of dias) {
        const dia = sumarDias(lunes, (s - 3) * 7 + d);
        if (dia < hoy) ejecutar(b, `c-m-${id}-${dia}`, { tipo: "marcar", habito: id, dia, origen: d % 2 ? "voz" : "teclado" }, localAUTC(`${dia}T20:15`, zona));
      }
    });
  // Pendientes ya completados en las semanas pasadas, a horas distintas, para que el reporte tenga qué contar.
  const hechos: [string, number, string][] = [
    ["Pagar el internet", -20, "09:10"], ["Llamar al dentista", -19, "10:40"], ["Comprar despensa", -18, "18:20"], ["Lavar el coche", -16, "11:05"],
    ["Enviar el reporte", -14, "09:30"], ["Pagar la luz", -13, "10:15"], ["Renovar la credencial", -12, "12:00"], ["Comprar despensa", -11, "18:45"],
    ["Ordenar el escritorio", -9, "09:50"], ["Llamar a mamá", -8, "19:10"], ["Enviar el reporte", -7, "09:20"], ["Pagar el agua", -6, "10:05"],
    ["Comprar despensa", -4, "18:30"], ["Agendar la cita", -3, "09:40"], ["Devolver el libro", -2, "17:15"], ["Enviar el reporte", -1, "09:25"],
  ];
  hechos.forEach(([titulo, hace, hora], i) => {
    const dia = sumarDias(hoy, hace);
    const creado = localAUTC(`${sumarDias(dia, -1)}T08:00`, zona);
    ejecutar(b, `c-f${i}`, { tipo: "alta", titulo, dia, aviso: null, meta: null, origen: i % 3 ? "voz" : "teclado", zona }, creado);
    ejecutar(b, `c-c${i}`, { tipo: "cerrar", id: `c-f${i}` }, localAUTC(`${dia}T${hora}`, zona));
  });
  const nota = (id: string, texto: string, hace: number) => ejecutar(b, id, { tipo: "apunte", texto, dia: sumarDias(hoy, hace), origen: hace % 2 ? "voz" : "teclado" }, localAUTC(`${sumarDias(hoy, hace)}T13:00`, zona));
  nota("c-n1", "El plomero cobra 500 pesos la visita", -5);
  nota("c-n2", "Idea: regalarle a Ana un libro de cocina", -2);
  nota("c-n3", "La clave del estacionamiento es la del recibo azul", -1);
}

/** ?datos=kora: lo de «completo» más una Biblioteca de ejemplo (papeles inventados) y lo que el compañero recuerda. */
function sembrarKora(b: Base, hoy: string, zona: string, instante: string): void {
  sembrarCompleto(b, hoy, zona, instante);
  const cuando = (hace: number, hora: string) => localAUTC(`${sumarDias(hoy, hace)}T${hora}`, zona);
  const papel = (id: string, titulo: string, clase: "pdf" | "foto" | "texto", lector: "telefono" | "claude", certeza: number, paginas: string[], hace: number) =>
    ejecutar(b, id, { tipo: "papel", titulo, clase, lector, paginas, certeza, dia: sumarDias(hoy, hace), origen: "teclado" }, cuando(hace, "19:30"));
  papel("k-poliza", "Póliza del auto", "pdf", "claude", 9500, [
    "PÓLIZA DE SEGURO DE AUTO\nAseguradora Ficticia del Norte. Póliza No. AB-12345.\nAsegurado: Persona de Prueba. Vehículo: sedán 2021.",
    "Vigencia: del 12 de marzo de 2026 al 12 de marzo de 2027.\nPrima total: $12,450.50. Pagar antes del 15/02/2027.\nTeléfono de siniestros: (55) 1234-5678. Correo: ayuda@seguro-ficticio.mx",
  ], -12);
  papel("k-recibo", "Recibo de luz", "foto", "claude", 9500, ["Comisión Ficticia de Luz\nRecibo del periodo noviembre-diciembre.\nTotal a pagar: $684.00\nFecha límite de pago: 20 de enero de 2027.\nNúmero de servicio: 123 456 789 012"], -6);
  papel("k-cotizacion", "Cotización del seguro 2027", "pdf", "claude", 9500, ["COTIZACIÓN DE SEGURO 2027\nAseguradora Inventada del Sur. Folio COT-99887.", "Vigencia propuesta hasta el 12 de marzo de 2028. Prima total: $13,900.00. Teléfono: (55) 8765-4321."], -3);
  papel("k-receta", "Receta de la sopa de la abuela", "texto", "telefono", 10000, ["Sopa de fideo de la abuela\nIngredientes: 200 gramos de fideo, 3 jitomates, un cuarto de cebolla, 1 diente de ajo y 1 litro de caldo de pollo.\nSe dora el fideo, se licúa el jitomate con la cebolla y el ajo, se fríe y se agrega el caldo. Hierve 12 minutos."], -2);
  // Solo en la demostración (0.13.0): una rutina de gym inventada, leída «por el teléfono», para probar «¿Qué me toca hoy en el gym?».
  if (previa.demo)
    papel("k-rutina", "Rutina de gym", "foto", "telefono", 7500, ["RUTINA DE GYM (ejemplo)\nLunes y jueves: pecho y tríceps\nPress de banca 4x10\nFondos 3x12\nMartes y viernes: pierna\nSentadilla 4x12\nPeso muerto 3x8\nMiércoles: espalda y bíceps\nJalón al pecho 4x10\nCurl con mancuerna 3x12\nSábado: cardio 30 minutos"], -3);
  const recuerdo = (id: string, texto: string, fuente: "dicho" | "papel", hace: number, extra: { fuenteId?: string; pagina?: number; certeza?: number } = {}) =>
    ejecutar(b, id, { tipo: "recuerdo", texto, fuente, fuenteId: extra.fuenteId ?? null, pagina: extra.pagina ?? null, certeza: extra.certeza ?? 10000, sensible: false, dia: sumarDias(hoy, hace), origen: "asistente" }, cuando(hace, "20:05"));
  recuerdo("k-r1", "Mi talla de camisa es mediana", "dicho", -9);
  recuerdo("k-r2", "Prefiero las citas por la mañana, antes de las 11", "dicho", -7);
  recuerdo("k-r3", "La póliza del auto vence el 12 de marzo de 2027", "papel", -5, { fuenteId: "k-poliza", pagina: 2, certeza: 9500 });
  ejecutar(b, "k-o1", { tipo: "olvido", texto: "mi sueldo" }, cuando(-4, "20:10"));
}

export type Arranque =
  | { tipo: "lista"; base: Base; cifrado: string | null }
  | { tipo: "recuperar"; motivo: MotivoDeRecuperar };

/** ?base=falta_llave | no_abre | sin_cifrado enseña la pantalla de recuperación. Se apaga al «apartar» la base. */
let simulada: MotivoDeRecuperar | null = (["falta_llave", "no_abre", "sin_cifrado"] as const).find((m) => m === previa.base) ?? null;

export const estadoDelCifrado = (): { version: string | null; enClaro: boolean | null } => ({ version: null, enClaro: null });

export function apartarBaseIlegible(): string {
  simulada = null;
  almacen.quitar(CLAVE);
  almacen.quitar("axiom-telefono");
  return "axiom-ilegible-simulada.db";
}

export async function abrirBase(): Promise<Arranque> {
  if (simulada) return { tipo: "recuperar", motivo: simulada };
  const SQL = await initSqlJs();
  if (previa.reiniciar) {
    almacen.quitar(CLAVE);
    almacen.quitar("axiom-telefono");
  }
  const guardada = almacen.leer(CLAVE);
  const db = guardada ? new SQL.Database(aBytes(guardada)) : new SQL.Database();
  let abiertas = 0;
  const guardar = () => {
    if (abiertas) return;
    almacen.guardar(CLAVE, aTexto(db.export()));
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
  if (!guardada && previa.datos === "completo") sembrarCompleto(b, hoy, zona, instante);
  if (!guardada && previa.datos === "kora") sembrarKora(b, hoy, zona, instante);
  // ?claude=simulado o caido: Claude ya está encendido y con permiso, con una llave de mentira (nada toca la red).
  if (!guardada && previa.claude) {
    guardarAjuste(b, "permisoDeClaude", instante, instante);
    guardarAjuste(b, "claude", true, instante);
  }
  // Para los recorridos de pantalla: leer la base (solo SELECT) y la lista de funciones del asistente.
  const axiom = (globalThis as unknown as { axiom: Record<string, unknown> }).axiom;
  axiom.consulta = (sql: string): unknown[] => (/^\s*select\b/i.test(sql) && !sql.includes(";") ? b.getAllSync<Record<string, unknown>>(sql) : []);
  axiom.habilidades = () => HABILIDADES_EN_ORDEN.map((h) => ({ id: h.id, ejemplo: h.ejemplo }));
  return { tipo: "lista", base: b, cifrado: null };
}
