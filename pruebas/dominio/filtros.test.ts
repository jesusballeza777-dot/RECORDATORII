import { describe, expect, it } from 'vitest';
import { cuantosFiltros, cumpleFiltro, faltaEnFiltro, faltaEnVista, filtroLimpio, mismoFiltro, type FichaFiltrable, type VistaGuardada } from '../../src/dominio/filtros';

// H03.9 · Filtros y vistas guardadas. Datos ficticios (18.3). Hoy es lunes 4 de enero de 2027.
const HOY = '2027-01-04', TIPOS = ['llantas', 'suspension', 'otro'];
const ficha = (cambios: Partial<FichaFiltrable> = {}): FichaFiltrable => ({
  estado: 'lista', proveedorId: 'frenos', tipoDeProveedor: 'suspension', etapaClave: 'credito', tallerId: 'norte', personas: ['carlos'], dia: HOY, tarea360: null, ...cambios,
});

describe('H03.9 reglas de filtros', () => {
  it('FV01 sin filtros pasan todas; cada filtro deja pasar solo lo suyo y juntos se suman', () => {
    expect(cumpleFiltro(ficha(), {}, HOY)).toBe(true);
    const casos: [object, Partial<FichaFiltrable>, Partial<FichaFiltrable>][] = [
      [{ proveedorId: 'frenos' }, {}, { proveedorId: 'llantas' }],
      [{ proveedorId: 'frenos' }, {}, { proveedorId: null }],
      [{ tipo: 'suspension' }, {}, { tipoDeProveedor: 'llantas' }],
      [{ tipo: 'suspension' }, {}, { tipoDeProveedor: null }],
      [{ tallerId: 'norte' }, {}, { tallerId: 'caribe' }],
      [{ estado: 'en_espera' }, { estado: 'en_espera' }, { estado: 'lista' }],
      [{ etapa: 'credito' }, {}, { etapaClave: 'contrato' }],
      [{ personaId: 'laura' }, { personas: ['carlos', 'laura'] }, { personas: ['carlos'] }],
      [{ personaId: 'laura' }, { personas: ['laura'] }, { personas: [] }],
    ];
    for (const [filtro, pasa, noPasa] of casos) {
      expect(cumpleFiltro(ficha(pasa), filtro, HOY), JSON.stringify(filtro)).toBe(true);
      expect(cumpleFiltro(ficha(noPasa), filtro, HOY), JSON.stringify(filtro)).toBe(false);
    }
    const todos = { proveedorId: 'frenos', tallerId: 'norte', estado: 'lista', etapa: 'credito', personaId: 'carlos', fecha: 'hoy', tipo: 'suspension', tarea360: 'sin_tarea' } as const;
    expect(cumpleFiltro(ficha(), todos, HOY)).toBe(true);
    expect(cumpleFiltro(ficha({ tallerId: 'caribe' }), todos, HOY)).toBe(false);          // basta que falle uno
  });

  it('FV02 por tarea del 360: su clase, «sin folio» y «sin tarea»', () => {
    const alta = { tipo: 'alta_proveedor', folio: null }, conFolio = { tipo: 'autorizar_compra', folio: 'F-123' };
    expect(cumpleFiltro(ficha({ tarea360: alta }), { tarea360: 'alta_proveedor' }, HOY)).toBe(true);
    expect(cumpleFiltro(ficha({ tarea360: conFolio }), { tarea360: 'alta_proveedor' }, HOY)).toBe(false);
    expect(cumpleFiltro(ficha(), { tarea360: 'alta_proveedor' }, HOY)).toBe(false);
    expect(cumpleFiltro(ficha({ tarea360: alta }), { tarea360: 'sin_folio' }, HOY)).toBe(true);
    expect(cumpleFiltro(ficha({ tarea360: { tipo: 'alta_proveedor', folio: '' } }), { tarea360: 'sin_folio' }, HOY)).toBe(true);
    expect(cumpleFiltro(ficha({ tarea360: conFolio }), { tarea360: 'sin_folio' }, HOY)).toBe(false);
    expect(cumpleFiltro(ficha(), { tarea360: 'sin_folio' }, HOY)).toBe(false);
    expect(cumpleFiltro(ficha(), { tarea360: 'sin_tarea' }, HOY)).toBe(true);
    expect(cumpleFiltro(ficha({ tarea360: alta }), { tarea360: 'sin_tarea' }, HOY)).toBe(false);
  });

  it('FV03 por fecha: hoy, atrasadas, próximos 7 días y sin fecha en Pendientes; hoy, últimos 7 y últimos 30 en Archivo', () => {
    const pasa = (dia: string | null, fecha: string) => cumpleFiltro(ficha({ dia }), { fecha: fecha as never }, HOY);
    expect([pasa(HOY, 'hoy'), pasa('2027-01-03', 'hoy'), pasa(null, 'hoy')]).toEqual([true, false, false]);
    expect([pasa('2027-01-03', 'atrasadas'), pasa('2026-12-31', 'atrasadas'), pasa(HOY, 'atrasadas'), pasa(null, 'atrasadas')]).toEqual([true, true, false, false]);
    expect([pasa(HOY, 'proximos7'), pasa('2027-01-11', 'proximos7'), pasa('2027-01-12', 'proximos7'), pasa('2027-01-03', 'proximos7')]).toEqual([true, true, false, false]);
    expect([pasa(null, 'sin_fecha'), pasa(HOY, 'sin_fecha')]).toEqual([true, false]);
    expect([pasa(HOY, 'ultimos7'), pasa('2026-12-29', 'ultimos7'), pasa('2026-12-28', 'ultimos7'), pasa('2027-01-05', 'ultimos7')]).toEqual([true, true, false, false]);
    expect([pasa('2026-12-06', 'ultimos30'), pasa('2026-12-05', 'ultimos30')]).toEqual([true, false]);
  });

  it('FV04 un filtro se limpia (sin vacíos, en su orden) y dos filtros iguales se reconocen aunque lleguen en otro orden', () => {
    expect(filtroLimpio({ fecha: 'hoy', proveedorId: 'frenos', estado: '', etapa: '  ', otra: 'x', tallerId: 5 })).toEqual({ proveedorId: 'frenos', fecha: 'hoy' });
    expect(Object.keys(filtroLimpio({ fecha: 'hoy', proveedorId: 'frenos' }))).toEqual(['proveedorId', 'fecha']);
    expect(filtroLimpio(null)).toEqual({});
    expect(cuantosFiltros({ proveedorId: 'frenos', estado: '' })).toBe(1);
    expect(mismoFiltro({ fecha: 'hoy', proveedorId: 'frenos' }, { proveedorId: 'frenos', fecha: 'hoy', estado: '' })).toBe(true);
    expect(mismoFiltro({ fecha: 'hoy' }, { fecha: 'atrasadas' })).toBe(false);
    expect(mismoFiltro({}, {})).toBe(true);
  });

  it('FV05 una vista necesita nombre, al menos un filtro válido para su lista y un nombre que no se repita; máximo 12', () => {
    const existentes: VistaGuardada[] = [{ id: 'v1', nombre: 'Frenos en espera', grupo: 'abiertas', filtro: { proveedorId: 'frenos', estado: 'en_espera' } }];
    const falta = (cambios: object, lista = existentes) => faltaEnVista({ nombre: 'Atrasadas del Norte', grupo: 'abiertas', filtro: { tallerId: 'norte', fecha: 'atrasadas' }, ...cambios }, lista, TIPOS);
    expect(falta({})).toBeNull();
    expect(falta({ nombre: '   ' })).toBe('FALTA_NOMBRE_DE_VISTA');
    expect(falta({ nombre: 'x'.repeat(41) })).toBe('NOMBRE_DE_VISTA_LARGO');
    expect(falta({ filtro: {} })).toBe('FILTRO_VACIO');
    expect(falta({ filtro: { estado: 'completada' } })).toBe('FILTRO_INVALIDO');              // ese estado es del Archivo
    expect(falta({ grupo: 'cerradas', filtro: { estado: 'completada', fecha: 'ultimos7' } })).toBeNull();
    expect(falta({ grupo: 'cerradas', filtro: { fecha: 'atrasadas' } })).toBe('FILTRO_INVALIDO');
    expect(falta({ filtro: { etapa: 'inventada' } })).toBe('FILTRO_INVALIDO');
    expect(falta({ filtro: { tipo: 'pinturas' } })).toBe('FILTRO_INVALIDO');
    expect(falta({ filtro: { tipo: 'llantas' } })).toBeNull();
    expect(falta({ filtro: { tarea360: 'transferir_dinero' } })).toBe('FILTRO_INVALIDO');
    expect(falta({ grupo: 'cerradas', filtro: { tarea360: 'sin_folio' } })).toBe('FILTRO_INVALIDO');       // en el Archivo no queda nada sin folio
    expect(falta({ grupo: 'cerradas', filtro: { tarea360: 'programar_pago' } })).toBeNull();
    expect(falta({ nombre: '  frenos EN espera ' })).toBe('VISTA_REPETIDA');
    expect(falta({ nombre: 'Frenos en espera', grupo: 'cerradas', filtro: { estado: 'cancelada' } })).toBeNull();   // el mismo nombre en la otra lista sí
    expect(falta({ id: 'v1', nombre: 'Frenos en espera' })).toBeNull();                       // cambiar la misma vista
    expect(falta({ id: 'v9' })).toBe('VISTA_NO_ENCONTRADA');
    const doce = Array.from({ length: 12 }, (_, i): VistaGuardada => ({ id: `v${i}`, nombre: `Vista ${i}`, grupo: 'abiertas', filtro: { fecha: 'hoy' } }));
    expect(falta({}, doce)).toBe('MAXIMO_DE_VISTAS');
    expect(falta({ id: 'v3', nombre: 'Otra' }, doce)).toBeNull();
    expect(faltaEnFiltro({ estado: 'lista', fecha: 'proximos7', tipo: 'otro', tarea360: 'sin_folio', etapa: 'contrato' }, 'abiertas', TIPOS)).toBeNull();
  });
});
