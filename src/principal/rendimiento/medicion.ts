import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { MedicionDeRapidez, PantallaMedida } from '../../compartido/tipos';
import { aMilisegundos, localAUTC, sumarMinutos } from '../../dominio/fechas';
import { abrirBase } from '../datos/conexion';
import { crearDatos, type Datos } from '../datos/nucleo';
import { llenarPorPartes, type Volumen } from './llenado';

/**
 * H10.3 · Cuánto tarda la base en entregar los datos de cada pantalla.
 * Solo lee. Mide la consulta, no el dibujo en la ventana.
 */
const VECES = 5;
const mediana = (fn: () => unknown): number => {
  const t: number[] = [];
  for (let i = 0; i < VECES; i += 1) { const a = performance.now(); fn(); t.push(performance.now() - a); }
  return Math.round(t.sort((x, y) => x - y)[Math.floor(VECES / 2)]! * 10) / 10;
};

export function medirLecturas(datos: Datos): { pantalla: PantallaMedida; ms: number }[] {
  const c = datos.consultas;
  const pantallas: [PantallaMedida, () => unknown][] = [
    ['hoy', () => c.hoy(undefined)], ['bandeja', () => c.bandeja(undefined)], ['avisos', () => c.avisos(undefined)], ['seguimiento', () => c.seguimiento(undefined)],
    ['pendientes', () => c.fichas({ grupo: 'abiertas' })], ['archivo', () => c.fichas({ grupo: 'cerradas' })], ['agenda', () => c.agenda(undefined)],
    ['credito', () => c.credito(undefined)], ['plan', () => c.objetivos(undefined)], ['proyecciones', () => c.proyecciones(undefined)],
    ['rendimiento', () => c.indicadores(undefined)], ['proveedores', () => c.proveedores(undefined)], ['bitacora', () => c.bitacora(undefined)],
    ['notas', () => c.notas(undefined)], ['buscar', () => c.buscar({ texto: 'lámina', exacto: false })], ['burbuja', () => c.proximos(undefined)],
  ];
  return pantallas.map(([pantalla, fn]) => ({ pantalla, ms: mediana(fn) }));
}

const contar = (datos: Datos, tabla: 'ficha' | 'evento'): number => (datos.db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).get() as { n: number }).n;

/** Con los datos de la persona: solo se lee. No se guarda nada para medir. */
export function medirConMisDatos(datos: Datos): MedicionDeRapidez {
  return { con: 'mis_datos', fichas: contar(datos, 'ficha'), eventos: contar(datos, 'evento'), llenadoS: null, lecturas: medirLecturas(datos), guardarMs: null };
}

export interface OpcionesDeFicticios {
  dirSql: string;
  /** Carpeta temporal del sistema: ahí se crea (y se borra) la base de medir. Nunca la carpeta de datos del programa. */
  raizTemporal: string;
  volumen: Volumen;
  /** Devuelve el control al programa entre una parte y otra. */
  pausa(): Promise<void>;
  alAvanzar?(fraccion: number): void;
}

/**
 * Con datos ficticios en volumen: se crea una base APARTE en la carpeta temporal, se llena con las órdenes del programa,
 * se mide y se borra. La base de la persona no se abre, no se copia y no se toca.
 */
export async function medirConFicticios(o: OpcionesDeFicticios): Promise<MedicionDeRapidez> {
  const carpeta = mkdtempSync(join(o.raizTemporal, PREFIJO_DE_MEDIR));
  let db: ReturnType<typeof abrirBase>['db'] | null = null;
  try {
    db = abrirBase({ ruta: join(carpeta, 'medir.db'), dirSql: o.dirSql, dirCopias: join(carpeta, 'copias'), marca: 'medir' }).db;
    const base = db;
    // Es una base desechable: no hace falta esperar al disco en cada guardado. La del programa siempre usa FULL.
    base.pragma('synchronous = OFF');
    let ahora = localAUTC('2027-01-04T08:00', 'America/Monterrey');
    const datos = crearDatos(base, () => new Date(aMilisegundos(ahora)));
    const partes = llenarPorPartes({ datos, avanzar: (minutos) => { ahora = sumarMinutos(ahora, minutos); } }, o.volumen);
    for (;;) {
      const x = partes.next();
      if (x.done) {
        const lecturas = medirLecturas(datos);
        const unaFicha = base.prepare('SELECT id FROM ficha ORDER BY numero DESC LIMIT 1').pluck().get() as string;
        const guardarMs = mediana(() => {
          datos.ordenar('capturar', randomUUID(), { texto: `Captura de medición ${randomUUID()}`, origen: 'manual' });
          datos.ordenar('agregarEvidencia', randomUUID(), { fichaId: unaFicha, tipo: 'nota', contenido: 'Avance de medición' });
        });
        return { con: 'ficticios', fichas: x.value.fichas, eventos: x.value.eventos, llenadoS: x.value.segundos, lecturas, guardarMs };
      }
      o.alAvanzar?.(x.value);
      await o.pausa();
    }
  } finally {
    if (db?.open) db.close();
    rmSync(carpeta, { recursive: true, force: true });
  }
}

const PREFIJO_DE_MEDIR = 'axiom-medir-';
/**
 * Si el programa se cerró a media medición, su base de datos ficticios se quedó en la carpeta temporal. Al abrir se borra.
 * Solo toca carpetas «axiom-medir-…»; nunca falla (una carpeta en uso o sin permiso se deja para la próxima vez).
 * Devuelve cuántas borró.
 */
export function limpiarMedicionesViejas(raizTemporal: string): number {
  let borradas = 0;
  try {
    for (const x of readdirSync(raizTemporal, { withFileTypes: true })) {
      if (!x.isDirectory() || !x.name.startsWith(PREFIJO_DE_MEDIR)) continue;
      try { rmSync(join(raizTemporal, x.name), { recursive: true, force: true }); borradas++; } catch { /* la próxima vez */ }
    }
  } catch { /* sin carpeta temporal no hay nada que limpiar */ }
  return borradas;
}
