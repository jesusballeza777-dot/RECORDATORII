import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AvanceDeProveedores, EtapaDeAvance, ResultadoGuardarProveedor } from '../../src/compartido/tipos';
import { ETAPAS } from '../../src/dominio/expediente';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H05.2 · Avance de proveedores por etapa y días detenidos en cada una. Aceptación (16.8): usa el historial; no pide captura extra.
// Los casos son los de docs/CASOS-F05.md (7A, 7B y 7C), hechos con operaciones de verdad. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const avance = () => b.datos.consultas.avanceDeProveedores(undefined as never) as AvanceDeProveedores;
const alta = (nombre: string) => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre }).proveedorId;
const etapa = (proveedorId: string, clave: string, situacion: string, extra: object = {}) => ord('resolverEtapa', { proveedorId, etapa: clave, situacion, ...extra });
const de = (d: AvanceDeProveedores, nombre: string, clave: string): EtapaDeAvance => d.proveedores.find((p) => p.nombre === nombre)!.etapas.find((e) => e.etapa === clave)!;
const resumen = (d: AvanceDeProveedores, clave: string) => d.resumen.find((r) => r.etapa === clave)!;
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;

describe('H05.2 avance de proveedores por etapa', () => {
  it('T121 sin proveedores: las seis etapas dicen «sin datos», nunca 0 %', () => {
    const d = avance();
    expect(d.proveedores).toEqual([]);
    expect(d.inactivos).toBe(0);
    expect(d.resumen.map((r) => r.etapa)).toEqual([...ETAPAS]);
    for (const r of d.resumen) expect(r).toMatchObject({ logradas: 0, aplican: 0, pb: null, detenidaMasVieja: null });
  });

  it('T122 los casos 7A, 7B y 7C con operaciones reales: días por situación, días detenida y resumen por etapa', () => {
    b.reloj.poner('2027-03-01T09:00');
    const n = alta('Neumáticos Ejemplo');
    // 7A · Acercamiento: se trabaja, se detiene, se retoma y se logra.
    b.reloj.poner('2027-03-01T10:00'); etapa(n, 'acercamiento', 'en_negociacion');
    b.reloj.poner('2027-03-02T10:00'); etapa(n, 'descuento_volumen', 'no_aplica', { motivo: 'No compra por volumen' });
    b.reloj.poner('2027-03-03T12:00'); etapa(n, 'acercamiento', 'detenida', { motivo: 'No contestan' });
    // 7B · Crédito: se detiene un viernes a las 23:30 (en la base ya es sábado).
    b.reloj.poner('2027-03-05T23:30'); etapa(n, 'credito', 'detenida', { motivo: 'Piden aval' });
    b.reloj.poner('2027-03-08T09:00'); etapa(n, 'acercamiento', 'en_negociacion');
    // 7C · Un proveedor sin movimientos (solo «no aplica» en volumen, un día después).
    b.reloj.poner('2027-03-08T11:00');
    const r = alta('Rines Muestra');
    b.reloj.poner('2027-03-09T10:00'); etapa(r, 'descuento_volumen', 'no_aplica', { motivo: 'Vende por pieza' });
    b.reloj.poner('2027-03-10T16:00'); etapa(n, 'acercamiento', 'lograda', { evidencia: 'Correo de bienvenida del 10 de marzo' });
    b.reloj.poner('2027-03-15T09:00');

    const antes = eventos();
    const d = avance();
    expect(d.hoy).toBe('2027-03-15');
    expect(d.proveedores.map((p) => [p.nombre, p.alta, p.diasDeAlta])).toEqual([['Neumáticos Ejemplo', '2027-03-01', 14], ['Rines Muestra', '2027-03-08', 7]]);
    for (const p of d.proveedores) expect(p.etapas.map((e) => e.etapa)).toEqual([...ETAPAS]);

    // 7A: lograda desde hace 5 días · en negociación 4 · detenida 5.
    expect(de(d, 'Neumáticos Ejemplo', 'acercamiento')).toEqual({
      etapa: 'acercamiento', situacion: 'lograda', desde: '2027-03-10', diasEnLaActual: 5, cambios: 4, motivo: null,
      dias: { sin_iniciar: 0, en_negociacion: 4, detenida: 5, lograda: 5, no_aplica: 0 },
    });
    // 7B: detenida desde hace 10 días y contando; el motivo es el del expediente.
    expect(de(d, 'Neumáticos Ejemplo', 'credito')).toEqual({
      etapa: 'credito', situacion: 'detenida', desde: '2027-03-05', diasEnLaActual: 10, cambios: 1, motivo: 'Piden aval',
      dias: { sin_iniciar: 4, en_negociacion: 0, detenida: 10, lograda: 0, no_aplica: 0 },
    });
    // 7C: sin movimientos, «sin iniciar» desde el alta.
    expect(de(d, 'Rines Muestra', 'contrato')).toMatchObject({ situacion: 'sin_iniciar', desde: '2027-03-08', diasEnLaActual: 7, cambios: 0, motivo: null });
    expect(de(d, 'Rines Muestra', 'descuento_volumen')).toMatchObject({ situacion: 'no_aplica', diasEnLaActual: 6, motivo: 'Vende por pieza' });
    // La comprobación de cada caso: los días de cada etapa suman los días de alta del proveedor.
    for (const p of d.proveedores) for (const e of p.etapas) expect(Object.values(e.dias).reduce((x, y) => x + y, 0), `${p.nombre} ${e.etapa}`).toBe(p.diasDeAlta);

    // Resumen por etapa.
    expect(resumen(d, 'acercamiento')).toEqual({ etapa: 'acercamiento', cuentas: { sin_iniciar: 1, en_negociacion: 0, lograda: 1, detenida: 0, no_aplica: 0 }, logradas: 1, aplican: 2, pb: 5000, detenidaMasVieja: null });
    expect(resumen(d, 'credito')).toMatchObject({ logradas: 0, aplican: 2, pb: 0, detenidaMasVieja: 10 });
    expect(resumen(d, 'descuento_volumen')).toMatchObject({ logradas: 0, aplican: 0, pb: null });      // a ninguno le aplica: sin datos
    expect(resumen(d, 'contrato')).toMatchObject({ logradas: 0, aplican: 2, pb: 0, detenidaMasVieja: null });

    // No pide captura extra ni escribe: mirar no agrega nada al historial.
    expect(eventos()).toBe(antes);
    // Un día después, el contador de la detenida sigue corriendo; lo logrado no cambia sus días de trabajo.
    b.reloj.poner('2027-03-16T08:00');
    const m = avance();
    expect(de(m, 'Neumáticos Ejemplo', 'credito')).toMatchObject({ diasEnLaActual: 11, dias: { sin_iniciar: 4, en_negociacion: 0, detenida: 11, lograda: 0, no_aplica: 0 } });
    expect(de(m, 'Neumáticos Ejemplo', 'acercamiento').dias).toMatchObject({ en_negociacion: 4, detenida: 5, lograda: 6 });
    expect(resumen(m, 'credito').detenidaMasVieja).toBe(11);
  });

  it('T123 un proveedor dado de baja sale del avance y se cuenta aparte; al regresar conserva su historia', () => {
    b.reloj.poner('2027-03-01T09:00');
    const n = alta('Neumáticos Ejemplo');
    etapa(n, 'acercamiento', 'lograda', { evidencia: 'Visita del 1 de marzo' });
    const r = alta('Rines Muestra');
    b.reloj.poner('2027-03-04T09:00');
    etapa(r, 'acercamiento', 'detenida', { motivo: 'Cambió el contacto' });
    expect(resumen(avance(), 'acercamiento')).toMatchObject({ logradas: 1, aplican: 2, pb: 5000, detenidaMasVieja: 0 });
    // Baja de Rines: ya no cuenta en el resumen ni aparece en la tabla.
    b.reloj.poner('2027-03-06T09:00');
    const version = (b.db.prepare('SELECT version FROM proveedor WHERE id = ?').pluck().get(r) as number);
    ord('guardarProveedor', { proveedorId: r, version, nombre: 'Rines Muestra', activo: false });
    const d = avance();
    expect(d.proveedores.map((p) => p.nombre)).toEqual(['Neumáticos Ejemplo']);
    expect(d.inactivos).toBe(1);
    expect(resumen(d, 'acercamiento')).toMatchObject({ logradas: 1, aplican: 1, pb: 10000, detenidaMasVieja: null });
    // Regresa: su etapa sigue detenida desde el día 4, con los días que corrieron mientras tanto.
    b.reloj.poner('2027-03-10T09:00');
    ord('guardarProveedor', { proveedorId: r, version: version + 1, nombre: 'Rines Muestra', activo: true });
    const e = avance();
    expect(e.inactivos).toBe(0);
    expect(de(e, 'Rines Muestra', 'acercamiento')).toMatchObject({ situacion: 'detenida', desde: '2027-03-04', diasEnLaActual: 6, motivo: 'Cambió el contacto' });
    expect(resumen(e, 'acercamiento')).toMatchObject({ logradas: 1, aplican: 2, pb: 5000, detenidaMasVieja: 6 });
  });
});
