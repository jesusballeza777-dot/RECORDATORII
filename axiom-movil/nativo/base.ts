// La base del teléfono: un archivo cifrado con SQLCipher. La decisión de cada caso vive en datos/apertura.ts;
// aquí solo están los archivos y SQLite de verdad.
// (La vista previa de navegador y las pruebas de Node NO cifran: usan nativo/base.web.ts y node:sqlite.)
import { backupDatabaseSync, defaultDatabaseDirectory, deleteDatabaseSync, openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { File } from "expo-file-system";
import { abrirCifrada, desbloquear, ARCHIVO_DE_LA_BASE, type MotivoDeRecuperar, type Puertos } from "../datos/apertura";
import type { Base } from "../datos/base";
import { crearLlave, leerLlave } from "./llave";
import { ahora } from "./reloj";

export type Arranque =
  | { tipo: "lista"; base: Base; cifrado: string | null }
  | { tipo: "recuperar"; motivo: MotivoDeRecuperar };

const carpeta = (): string => String(defaultDatabaseDirectory).replace(/\/+$/, "");
const archivoDe = (nombre: string): File => new File((carpeta().startsWith("file:") ? "" : "file://") + carpeta() + "/" + nombre);

const puertos: Puertos<SQLiteDatabase> = {
  existe: (nombre) => archivoDe(nombre).exists,
  abrir: (nombre) => openDatabaseSync(nombre),
  quitarVacia: (nombre) => deleteDatabaseSync(nombre),
  copiar(origen, nombre, llave) {
    // Una copia vieja con el mismo nombre se reemplaza: es de un intento anterior de esta misma actualización.
    if (archivoDe(nombre).exists) deleteDatabaseSync(nombre);
    const copia = openDatabaseSync(nombre);
    try {
      desbloquear(copia, llave);
      backupDatabaseSync({ sourceDatabase: origen, destDatabase: copia });
    } finally {
      copia.closeSync();
    }
  },
  llave: { leer: leerLlave, crear: crearLlave },
};

let abierta: { base: Base; cifrado: string } | null = null;

export async function abrirBase(): Promise<Arranque> {
  if (abierta) return { tipo: "lista", ...abierta };
  const r = abrirCifrada(puertos, ahora());
  if (r.tipo === "recuperar") return r;
  abierta = { base: r.base, cifrado: r.cifrado };
  return { tipo: "lista", ...abierta };
}

/** Lo que Diagnóstico enseña del cifrado. `enClaro` mira los primeros bytes del archivo: una base sin cifrar empieza con «SQLite format 3». */
export function estadoDelCifrado(): { version: string | null; enClaro: boolean | null } {
  let enClaro: boolean | null = null;
  try {
    const mano = archivoDe(ARCHIVO_DE_LA_BASE).open();
    try {
      const inicio = mano.readBytes(16);
      enClaro = inicio.length < 16 ? null : String.fromCharCode(...inicio.subarray(0, 15)) === "SQLite format 3";
    } finally {
      mano.close();
    }
  } catch {
    enClaro = null;
  }
  return { version: abierta?.cifrado ?? null, enClaro };
}

/**
 * Para la pantalla de recuperación, y solo cuando la persona lo confirma: aparta la base que no se puede abrir
 * (no la borra: la renombra) para poder empezar una nueva y restaurar un respaldo.
 */
export function apartarBaseIlegible(): string {
  const sello = ahora().replace(/[-:TZ]/g, "").slice(0, 14);
  const nuevo = `axiom-ilegible-${sello}.db`;
  for (const cola of ["", "-wal", "-shm"]) {
    const f = archivoDe(ARCHIVO_DE_LA_BASE + cola);
    if (f.exists) f.rename(nuevo + cola);
  }
  return nuevo;
}
