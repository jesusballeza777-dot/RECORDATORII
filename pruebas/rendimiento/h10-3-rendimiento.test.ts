import { copyFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearBaseDePrueba, type BaseDePrueba } from '../operaciones/ayuda';
import { llenar, type Llenado } from './generador';

/**
 * H10.3 · Rendimiento con 10,000 fichas y 100,000 eventos ficticios (16.13).
 * Mide lo que tarda la base en responder cada pantalla. No mide el dibujo en la ventana: eso lo hace el recorrido H10.3.
 * `npm run medir` (tarda unos minutos). El volumen se puede cambiar con AXIOM_FICHAS y AXIOM_EVENTOS.
 */
const FICHAS = Number(process.env.AXIOM_FICHAS ?? 10_000), EVENTOS = Number(process.env.AXIOM_EVENTOS ?? 100_000);
/** Tope para la consulta de «Hoy»: muy por debajo del segundo que pide el documento para la pantalla completa. */
const TOPE_DE_HOY_MS = 250;
/** Ninguna pantalla debe tardar más que esto en leer sus datos. */
const TOPE_DE_CUALQUIERA_MS = 1000;

let b: BaseDePrueba, lleno: Llenado, vacia = 0;
const medidas: { pantalla: string; ms: number }[] = [];
/** La mediana de cinco lecturas, en milisegundos con un decimal. */
function medir(pantalla: string, fn: () => unknown): number {
  const t: number[] = [];
  for (let i = 0; i < 5; i += 1) { const a = performance.now(); fn(); t.push(performance.now() - a); }
  const ms = Math.round(t.sort((x, y) => x - y)[2]! * 10) / 10;
  medidas.push({ pantalla, ms });
  return ms;
}

/** Mediana de nueve veces «capturar un pendiente y agregarle un avance», en milisegundos. */
function guardar(): number {
  const t: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    const a = performance.now();
    const n = (b.datos.ordenar('capturar', crypto.randomUUID(), { texto: `Captura de medición ${crypto.randomUUID()}`, origen: 'manual' }) as { fichaId: string }).fichaId;
    b.datos.ordenar('agregarEvidencia', crypto.randomUUID(), { fichaId: n, tipo: 'nota', contenido: 'Avance de medición' });
    t.push(performance.now() - a);
  }
  return Math.round(t.sort((x, y) => x - y)[4]! * 100) / 100;
}

describe('H10.3 rendimiento con datos ficticios en volumen', () => {
  beforeAll(() => { b = crearBaseDePrueba(); vacia = guardar(); lleno = llenar(b, { fichas: FICHAS, eventos: EVENTOS }); }, 1_800_000);
  afterAll(() => {
    console.log(`Rendimiento: ${lleno.fichas} fichas · ${lleno.eventos} eventos · ${lleno.abiertas} abiertas · ${lleno.avisos} avisos (${lleno.avisosPendientes} sin atender) · ${lleno.rechazos} rechazos · llenado en ${lleno.segundos} s`);
    console.log(medidas.map((m) => `${m.pantalla}: ${m.ms} ms`).join(' · '));
    // Para medir también en la ventana (recorrido T243): se guarda una copia de la base llena donde se pida.
    if (process.env.AXIOM_GUARDAR_BASE) { b.db.pragma('wal_checkpoint(TRUNCATE)'); copyFileSync(b.ruta, process.env.AXIOM_GUARDAR_BASE); }
    b.cerrar();
  });

  it('T232 la base tiene el volumen pedido y sigue sana', () => {
    expect(lleno.fichas).toBeGreaterThanOrEqual(FICHAS);
    expect(lleno.rechazos).toBe(0);
    expect(lleno.eventos).toBeGreaterThanOrEqual(EVENTOS);
    expect(lleno.abiertas).toBeGreaterThan(FICHAS / 100);
    expect(lleno.avisos).toBeGreaterThan(FICHAS / 100);
    expect(b.db.pragma('integrity_check', { simple: true })).toBe('ok');
    expect(b.db.pragma('foreign_key_check')).toEqual([]);
  });

  it('T233 «Hoy» lee sus datos muy por debajo de un segundo', () => {
    expect(medir('Hoy', () => b.datos.consultas.hoy(undefined))).toBeLessThan(TOPE_DE_HOY_MS);
  });

  it('T234 ninguna pantalla tarda más de un segundo en leer sus datos', () => {
    const c = b.datos.consultas;
    const abiertas = (c.fichas({ grupo: 'abiertas' }) as { fichas: { id: string }[] }).fichas;
    const pantallas: [string, () => unknown][] = [
      ['Bandeja', () => c.bandeja(undefined)], ['Avisos', () => c.avisos(undefined)], ['Seguimiento', () => c.seguimiento(undefined)],
      ['Pendientes', () => c.fichas({ grupo: 'abiertas' })], ['Cerradas', () => c.fichas({ grupo: 'cerradas' })], ['Agenda', () => c.agenda(undefined)],
      ['Crédito', () => c.credito(undefined)], ['Plan', () => c.objetivos(undefined)], ['Proyecciones', () => c.proyecciones(undefined)],
      ['Rendimiento', () => c.indicadores(undefined)], ['Proveedores', () => c.proveedores(undefined)], ['Avance de proveedores', () => c.avanceDeProveedores(undefined)],
      ['Bitácora', () => c.bitacora(undefined)], ['Notas', () => c.notas(undefined)], ['Tablero', () => c.tablero(undefined)],
      ['Buscar', () => c.buscar({ texto: 'lámina', exacto: false })], ['Una ficha', () => c.ficha({ fichaId: abiertas[0]!.id })], ['Próximos (burbuja)', () => c.proximos(undefined)],
      ['Informe del mes', () => c.informe({ tipo: 'mensual' })], ['Resumen semanal', () => c.resumenSemanal({})], ['Tiempo', () => c.tiempo(undefined)],
    ];
    for (const [nombre, fn] of pantallas) expect(medir(nombre, fn), nombre).toBeLessThan(TOPE_DE_CUALQUIERA_MS);
  });

  it('T235 guardar tarda lo mismo con la base llena que con la base vacía: una captura y un avance', () => {
    const llena = guardar();
    medidas.push({ pantalla: 'Capturar + avance (base vacía)', ms: vacia }, { pantalla: 'Capturar + avance (base llena)', ms: llena });
    // Antes de la migración 012 la base llena tardaba 13 veces más que la vacía (29.2 ms contra 2.3). Se deja un margen de 3
    // veces más 2 ms: mide si guardar CRECE con el volumen, no qué tan rápido es el disco de quien corre la prueba.
    expect(llena).toBeLessThan(vacia * 3 + 2);
  });
});
