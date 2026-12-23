import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, CentroDeAvisos, DetalleFicha, Hoy, ResultadoCapturar, ResultadoFicha } from '../../src/compartido/tipos';
import { zonaValida } from '../../src/dominio/fechas';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// Pruebas de lo que encontro la revision independiente de todos los modulos (RVnn = numero del hallazgo).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const detalle = (id: string) => b.datos.consultas.ficha({ fichaId: id }) as DetalleFicha;
const bitacora = (e: object = {}) => b.datos.consultas.bitacora(e as never) as Bitacora;
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const programador = () => crearProgramador({
  datos: b.datos, mostrar: (a, s) => s.resultado(a.avisoIds, 'enviado'), retirar: () => undefined,
  abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
  textos: { numero: (n) => `P-${n}`, motivos: { revision_exigible: 'x', promesa_incumplida: 'x', limite_vencido: 'x' }, varios: () => 'x', repasoTitulo: 'x', repaso: () => 'x' },
});

describe('Revisión de módulos', () => {
  it('RV03 una ficha en Lista no puede quedarse sin "qué sigue" ni sin fecha', () => {
    const id = capturar('Pedir carta');
    ord('moverEstado', { fichaId: id, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar', planFecha: '2027-01-04' } });
    expect(codigoDe(() => ord('editarFicha', { fichaId: id, version: 2, campos: { siguienteAccion: null } }))).toBe('FALTA_SIGUIENTE_ACCION');
    expect(codigoDe(() => ord('editarFicha', { fichaId: id, version: 2, campos: { planFecha: null } }))).toBe('FALTA_FECHA');
    expect(detalle(id).ficha).toMatchObject({ version: 2, siguienteAccion: 'Llamar', planFecha: '2027-01-04' });
    expect((b.datos.consultas.hoy(undefined) as Hoy).planeadas).toHaveLength(1);
    // Con un recordatorio activo, la fecha del plan si puede quitarse: la ficha no se pierde de vista.
    ord('programarRevision', { fichaId: id, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '10:00' } });
    expect(ord<ResultadoFicha>('editarFicha', { fichaId: id, version: 2, campos: { planFecha: null } }).version).toBe(3);
    // En la Bandeja todo es opcional.
    const otra = capturar('Otra');
    expect(ord<ResultadoFicha>('editarFicha', { fichaId: otra, version: 1, campos: { siguienteAccion: 'x' } }).version).toBe(2);
    expect(ord<ResultadoFicha>('editarFicha', { fichaId: otra, version: 2, campos: { siguienteAccion: null } }).version).toBe(3);
  });

  it('RV05 capturar con un recordatorio que ya paso se rechaza y no guarda nada', () => {
    const antes = eventos();
    expect(codigoDe(() => ord('capturar', { texto: 'Factura vieja', origen: 'manual', recordar: { dia: '2020-01-15', hora: '17:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => ord('capturar', { texto: 'Justo ahora', origen: 'manual', recordar: { dia: '2027-01-04', hora: '08:00' } }))).toBe('FECHA_PASADA');
    expect(eventos()).toBe(antes);
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(0);
    expect(ord<ResultadoCapturar>('capturar', { texto: 'En un minuto', origen: 'manual', recordar: { dia: '2027-01-04', hora: '08:01' } }).numero).toBe(1);
  });

  it('RV06 el alta de un proveedor deja en el historial todo lo que se escribio', () => {
    ord('guardarProveedor', { nombre: 'Llantas Muestra', tipo: 'llantas', abasto: 'origen', folio360: 'F-123', activo: false });
    expect(bitacora().eventos[0]).toMatchObject({ tipo: 'proveedor', despues: { nombre: 'Llantas Muestra', tipo: 'llantas', abasto: 'origen', folio_360: 'F-123', activo: 0 } });
    ord('guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León', activo: false });
    expect(bitacora().eventos[0]).toMatchObject({ tipo: 'taller', despues: { nombre: 'Taller Norte', activo: false } });
  });

  it('RV07 guardar sin cambios no deja movimientos vacios ni reactiva lo inactivo', () => {
    const { proveedorId } = ord<{ proveedorId: string }>('guardarProveedor', { nombre: 'Aceros Muestra' });
    const { contactoId } = ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre: 'Luis', zona: 'America/Monterrey', activo: false });
    const { tallerId } = ord<{ tallerId: string }>('guardarTaller', { nombre: 'Taller Sur', estadoMx: 'Jalisco', activo: false });
    const id = capturar('Ficha');
    const n = eventos();
    ord('guardarContacto', { contactoId, proveedorId, nombre: 'Luis', zona: 'America/Monterrey' });
    ord('guardarTaller', { tallerId, nombre: 'Taller Sur', estadoMx: 'Jalisco' });
    expect(ord<ResultadoFicha>('editarFicha', { fichaId: id, version: 1, campos: { titulo: null, requiereEvidencia: false } }).version).toBe(1);
    expect(eventos()).toBe(n);
    expect(b.db.prepare('SELECT activo FROM contacto WHERE id = ?').pluck().get(contactoId)).toBe(0);
    expect(b.db.prepare('SELECT activo FROM taller WHERE id = ?').pluck().get(tallerId)).toBe(0);
    // Un cambio real solo anota lo que cambio.
    ord('guardarContacto', { contactoId, proveedorId, nombre: 'Luis Soto', zona: 'America/Monterrey' });
    expect(bitacora().eventos[0]).toMatchObject({ tipo: 'contacto', antes: { nombre: 'Luis' }, despues: { nombre: 'Luis Soto', proveedor: 'Aceros Muestra' } });
    expect(Object.keys(bitacora().eventos[0]!.antes as object)).toEqual(['nombre']);
    ord('guardarTaller', { tallerId, nombre: 'Taller del Sur', estadoMx: 'Jalisco' });
    expect(bitacora().eventos[0]).toMatchObject({ tipo: 'taller', antes: { nombre: 'Taller Sur' }, despues: { nombre: 'Taller del Sur' } });
    expect(b.db.prepare('SELECT activo FROM taller WHERE id = ?').pluck().get(tallerId)).toBe(0);
  });

  it('RV08 la busqueda de la Bitacora no encuentra nombres internos y si el valor anterior', () => {
    const { proveedorId, version } = ord<{ proveedorId: string; version: number }>('guardarProveedor', { nombre: 'Balatas Muestra' });
    ord('guardarContacto', { proveedorId, nombre: 'Laura', zona: 'America/Monterrey' });
    capturar('Pedir precios');
    for (const interno of ['nombre', 'activo', 'zona', 'proveedor_id', 'true', 'null', '2027', '\\', proveedorId.slice(0, 8)]) {
      expect(bitacora({ texto: interno }).total, interno).toBe(0);
    }
    ord('guardarProveedor', { proveedorId, version, nombre: 'Balatas del Norte' });
    expect(bitacora({ texto: 'muestra' }).eventos.map((e) => e.tipo)).toEqual(['proveedor', 'contacto', 'proveedor']);   // el cambio de nombre tambien
    expect(bitacora({ texto: 'laura' }).total).toBe(1);
    expect(bitacora({ texto: 'precios' }).total).toBe(1);
  });

  it('RV11 un limite que regresa a un valor que ya aviso, avisa otra vez', () => {
    const id = capturar('Con límite');
    ord('fijarLimite', { fichaId: id, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:00' } });
    const prog = programador();
    const centro = () => (b.datos.consultas.avisos(undefined) as CentroDeAvisos).avisos;
    b.reloj.poner('2027-01-04T09:01'); prog.revisar();
    expect(centro()).toHaveLength(1);
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'instante', dia: '2027-01-04', hora: '12:00' }, motivo: 'Me dieron más tiempo' });
    prog.revisar();
    expect(centro()).toHaveLength(0);
    ord('fijarLimite', { fichaId: id, version: 3, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:00' }, motivo: 'Siempre no' });
    prog.revisar();
    expect(centro().map((a) => a.motivo)).toEqual(['limite_vencido']);
    prog.revisar();
    expect(centro()).toHaveLength(1);                                     // y no se repite
  });

  it('RV16 zonaValida no depende de la hora y acepta zonas con digitos', () => {
    expect([zonaValida('America/Monterrey'), zonaValida('Etc/GMT+6'), zonaValida('America/Nada'), zonaValida('Monterrey'), zonaValida('')])
      .toEqual([true, true, false, false, false]);
  });
});
