import Database from 'better-sqlite3';
import { createHash, randomUUID } from 'node:crypto';
import {
  accessSync, constants, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import type { EstadoDeRespaldos, FormatoDeExportacion, Momento, ResultadoExportar, ResultadoRespaldar } from '../../compartido/tipos';
import { hoyLocal, horasEntre, marcaDeArchivo } from '../../dominio/fechas';
import { aCSV, HORAS_SIN_RESPALDO, nombreDeRespaldo, respaldosQueSobran, revisarFrase } from '../../dominio/respaldos';
import { ErrorOperacion } from '../datos/ejecutar';
import { respaldar, restaurarEn, revisarBase } from '../datos/respaldo';

/**
 * Respaldos, restauracion y exportacion (17.3). Sin Electron: la frase llega por un almacen que el
 * escritorio protege con Windows (safeStorage). La frase nunca se guarda en la base ni en el registro.
 */
export interface AlmacenDeFrase {
  /** false si la computadora no puede proteger la frase: entonces no se guarda. */
  disponible(): boolean;
  leer(): string | null;
  guardar(frase: string): void;
}

export interface OpcionesDeRespaldos {
  db: Database.Database;
  momento: () => Momento;
  carpeta: () => string | null;            // la de Configuracion › Datos
  frase: AlmacenDeFrase;
  carpetaDeDatos: string;                  // donde vive axiom.db
  versionConocida: number;                 // ultima migracion que este programa entiende
}

export interface Restauracion { nueva: string; copiaDeLaActual: string }

const esCodigo = (e: unknown): string | null => (e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : null);
/** Los errores del apartado 21.10 traen el codigo como mensaje: aqui se vuelven errores esperados. */
function conCodigo<T>(fn: () => T): T {
  try { return fn(); } catch (e) {
    if (e instanceof ErrorOperacion) throw e;
    throw new ErrorOperacion(esCodigo(e) ?? codigoDeArchivo(e));
  }
}
function codigoDeArchivo(e: unknown): string {
  const c = (e as { code?: unknown }).code;
  if (c === 'ENOSPC') return 'BASE_OCUPADA';
  if (typeof c === 'string' && /^(ENOENT|EACCES|EPERM|EROFS|ENOTDIR|EEXIST)$/.test(c)) return 'CARPETA_NO_DISPONIBLE';
  if (typeof c === 'string' && c.startsWith('SQLITE_')) return 'BASE_DANADA';
  throw e;
}
function exigirCarpeta(carpeta: string | null): string {
  if (!carpeta) throw new ErrorOperacion('FALTA_CARPETA_DE_RESPALDO');
  try {
    if (!statSync(carpeta).isDirectory()) throw new Error('no es carpeta');
    accessSync(carpeta, constants.W_OK);
  } catch { throw new ErrorOperacion('CARPETA_NO_DISPONIBLE'); }
  return carpeta;
}

/** Al revisar una base SQLite pueden quedar a su lado dos archivos de trabajo (-wal y -shm). No guardan nada: se quitan. */
function colas(ruta: string): void { for (const c of ['-wal', '-shm']) rmSync(ruta + c, { force: true }); }
function limpiar(ruta: string): void { rmSync(ruta, { force: true }); colas(ruta); }

export function crearRespaldos(o: OpcionesDeRespaldos) {
  let enCurso: Promise<ResultadoRespaldar> | null = null;
  let ultimaFalla: { codigo: string; en: string } | null = null;

  const ultimo = (): { ruta: string; bytes: number; creado_en: string } | undefined =>
    o.db.prepare("SELECT ruta, bytes, creado_en FROM respaldo WHERE resultado = 'verificado' ORDER BY creado_en DESC, rowid DESC LIMIT 1")
      .get() as { ruta: string; bytes: number; creado_en: string } | undefined;

  async function hacer(): Promise<ResultadoRespaldar> {
    const carpeta = exigirCarpeta(o.carpeta());
    const frase = o.frase.leer();
    if (!frase) throw new ErrorOperacion('FALTA_FRASE');
    const m = o.momento();
    const destino = join(carpeta, nombreDeRespaldo(m.ahora, m.zona));
    let bytes: number;
    try {
      // Copia, revisa, cifra y vuelve a abrir (21.10). Lo que no va cifrado nunca sale de la carpeta de datos.
      bytes = await respaldar(o.db, destino, frase, o.carpetaDeDatos);
    } catch (e) {
      throw new ErrorOperacion(esCodigo(e) ?? codigoDeArchivo(e));
    }
    const huella = createHash('sha256').update(readFileSync(destino)).digest('hex');
    o.db.prepare("INSERT INTO respaldo (id, ruta, huella, bytes, resultado, creado_en) VALUES (?,?,?,?,'verificado',?)")
      .run(randomUUID(), destino, huella, bytes, m.ahora);
    // Conservar 14 diarios y 8 semanales. Solo se borran respaldos de AXIOM de esa carpeta.
    const borrados = respaldosQueSobran(readdirSync(carpeta));
    for (const n of borrados) rmSync(join(carpeta, n), { force: true });
    ultimaFalla = null;
    return { archivo: basename(destino), carpeta, creadoEn: m.ahora, borrados: borrados.length };
  }

  return {
    estado(): EstadoDeRespaldos {
      const m = o.momento();
      const u = ultimo();
      return {
        ...m,
        carpeta: o.carpeta(),
        hayFrase: o.frase.leer() !== null,
        puedeGuardarFrase: o.frase.disponible(),
        ultimo: u ? { archivo: basename(u.ruta), carpeta: u.ruta.slice(0, -basename(u.ruta).length - 1), creadoEn: u.creado_en, bytes: u.bytes } : null,
        atrasado: !u || horasEntre(u.creado_en, m.ahora) >= HORAS_SIN_RESPALDO,
        ultimaFalla,
      };
    },

    guardarFrase(frase: string, confirmacion: string): { guardada: true } {
      const falta = revisarFrase(frase, confirmacion);
      if (falta) throw new ErrorOperacion(falta);
      if (!o.frase.disponible()) throw new ErrorOperacion('FRASE_SIN_PROTECCION');
      o.frase.guardar(frase.normalize('NFC'));
      return { guardada: true };
    },

    /** Boton "Respaldar ahora". Dos clics seguidos hacen un solo respaldo. */
    respaldar(): Promise<ResultadoRespaldar> {
      enCurso ??= hacer().finally(() => { enCurso = null; });
      return enCurso;
    },

    /**
     * Respaldo automatico del primer uso del dia (17.3). No hace nada si falta carpeta o frase, si ya hay
     * uno de hoy o si el ultimo intento fallo hace menos de una hora. Nunca lanza: anota la falla.
     */
    async siToca(): Promise<ResultadoRespaldar | null> {
      if (enCurso || !o.carpeta() || o.frase.leer() === null) return null;
      const m = o.momento();
      const u = ultimo();
      if (u && hoyLocal(u.creado_en, m.zona) === m.hoy) return null;
      if (ultimaFalla && horasEntre(ultimaFalla.en, m.ahora) < 1) return null;
      try { return await this.respaldar(); } catch (e) {
        ultimaFalla = { codigo: e instanceof ErrorOperacion ? e.codigo : 'ERROR_INTERNO', en: m.ahora };
        return null;
      }
    },

    /**
     * Restaurar, primera mitad (17.3): abre el respaldo con la frase en un archivo NUEVO, lo revisa y
     * saca una copia verificada de la base actual. Si algo falla, la base actual no se toca (T45).
     * El cambio de base lo hace cambiarDeBase() cuando el programa ya cerro la suya.
     */
    prepararRestauracion(archivo: string, frase: string): Restauracion {
      const m = o.momento();
      const marca = `${marcaDeArchivo(m.ahora, m.zona)}-${randomUUID().slice(0, 8)}`;
      const nueva = join(o.carpetaDeDatos, `axiom-restaurada-${marca}.db`);
      if (!existsSync(archivo)) throw new ErrorOperacion('RESPALDO_INVALIDO');
      try { conCodigo(() => restaurarEn(archivo, frase, nueva)); } catch (e) { limpiar(nueva); throw e; }
      try {
        const x = new Database(nueva, { readonly: true });
        let version: number;
        try { version = x.pragma('user_version', { simple: true }) as number; } finally { x.close(); }
        if (version > o.versionConocida) throw new ErrorOperacion('BASE_MAS_NUEVA');
        if (version < 1) throw new ErrorOperacion('RESPALDO_INVALIDO');
        const carpetaCopias = join(o.carpetaDeDatos, 'copias-antes-de-restaurar');
        mkdirSync(carpetaCopias, { recursive: true });
        const copiaDeLaActual = join(carpetaCopias, `axiom-antes-de-restaurar-${marca}.db`);
        conCodigo(() => { o.db.prepare('VACUUM INTO ?').run(copiaDeLaActual); revisarBase(copiaDeLaActual); });
        colas(nueva); colas(copiaDeLaActual);
        return { nueva, copiaDeLaActual };
      } catch (e) {
        limpiar(nueva);
        throw e;
      }
    },

    /** Exportar (17.3): todas las tablas y el historial, SIN cifrar, en una carpeta nueva dentro de la elegida. */
    exportar(formato: FormatoDeExportacion, carpetaElegida: string): ResultadoExportar {
      const m = o.momento();
      const destino = join(exigirCarpeta(carpetaElegida), `axiom-exportacion-${marcaDeArchivo(m.ahora, m.zona)}`);
      return conCodigo(() => {
        mkdirSync(destino, { recursive: true });
        const tablas = (o.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
          .pluck().all() as string[]);
        const leer = (t: string): Record<string, unknown>[] => o.db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all() as Record<string, unknown>[];
        if (formato === 'json') {
          const todo = { programa: 'AXIOM', exportadoEn: m.ahora, zona: m.zona, tablas: Object.fromEntries(tablas.map((t) => [t, leer(t)])) };
          writeFileSync(join(destino, 'axiom.json'), JSON.stringify(todo, null, 2), 'utf8');
          return { carpeta: destino, archivos: 1, tablas: tablas.length };
        }
        for (const t of tablas) {
          const columnas = (o.db.prepare(`SELECT name FROM pragma_table_info(?)`).pluck().all(t) as string[]);
          writeFileSync(join(destino, `${t}.csv`), aCSV(columnas, leer(t)), 'utf8');
        }
        return { carpeta: destino, archivos: tablas.length, tablas: tablas.length };
      });
    },
  };
}
export type Respaldos = ReturnType<typeof crearRespaldos>;

/**
 * Restaurar, segunda mitad: con la base YA CERRADA, pone la restaurada en su lugar.
 * La anterior ya tiene copia verificada (prepararRestauracion). Despues el programa se reinicia.
 */
export function cambiarDeBase(rutaDeLaBase: string, r: Restauracion): void {
  colas(rutaDeLaBase); colas(r.nueva);
  renameSync(r.nueva, rutaDeLaBase);
}
