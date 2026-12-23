import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ListaDeFichas, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoGuardarTaller, ResultadoVista } from '../../src/compartido/tipos';
import { cumpleFiltro, type FiltroDeFichas } from '../../src/dominio/filtros';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.9 · Filtros y vistas guardadas (16.5): proveedor, tipo, taller, estado, etapa, persona y fecha. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const lista = (grupo: 'abiertas' | 'cerradas' = 'abiertas') => b.datos.consultas.fichas({ grupo }) as ListaDeFichas;
/** Los números de ficha que pasan un filtro, como los vería la pantalla. */
const pasan = (filtro: FiltroDeFichas, grupo: 'abiertas' | 'cerradas' = 'abiertas'): number[] => {
  const l = lista(grupo);
  return l.fichas.filter((f) => cumpleFiltro(l.filtros.porFicha[f.id]!, filtro, l.hoy)).map((f) => f.numero).sort((x, y) => x - y);
};
const eventosDeVista = () => (b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'vista' ORDER BY id").all() as { antes: string | null; despues: string }[])
  .map((e) => ({ antes: JSON.parse(e.antes ?? 'null') as unknown, despues: JSON.parse(e.despues) as unknown }));
const cuenta = (sql: string) => b.db.prepare(sql).pluck().get() as number;

function enLista(texto: string, planFecha: string, campos: object = {}): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Dar el siguiente paso', planFecha } });
  if (Object.keys(campos).length > 0) ord('editarFicha', { fichaId: f, version: 2, campos });
  return f;
}

/** Seis fichas: cuatro abiertas con distinto proveedor, taller, etapa, persona, fecha y tarea del 360; una en Bandeja y una completada. */
function escenario() {
  const frenos = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Frenos Prueba', tipo: 'suspension' }).proveedorId;
  const llantas = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Llantas Muestra', tipo: 'llantas' }).proveedorId;
  const motor = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Motor Ficticio', tipo: 'refacciones_motor' }).proveedorId;       // sin fichas
  const norte = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Norte', estadoMx: 'Nuevo León' }).tallerId;
  const caribe = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Caribe', estadoMx: 'Quintana Roo' }).tallerId;
  ord('guardarTaller', { nombre: 'Centro', estadoMx: 'Ciudad de México' });                                             // sin fichas
  const carlos = ord<{ contactoId: string }>('guardarContacto', { proveedorId: frenos, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
  const laura = ord<{ contactoId: string }>('guardarContacto', { proveedorId: llantas, nombre: 'Laura', zona: 'America/Cancun' }).contactoId;
  ord('guardarContacto', { proveedorId: null, nombre: 'Raúl', zona: 'America/Hermosillo' });                             // a nadie se le pidió nada

  const f1 = enLista('Cotizar balatas', '2027-01-06', { proveedorId: frenos, etapaClave: 'credito', tallerId: norte });
  const f2 = enLista('Lista de precios de llantas', '2027-01-04', { proveedorId: llantas, etapaClave: 'lista_precios', tallerId: caribe });
  const f3 = ord<ResultadoCapturar>('capturar', { texto: 'Pedir cotización de amortiguadores', origen: 'whatsapp' }).fichaId;
  ord('solicitar', {
    fichaId: f3, version: 1, queSePide: 'Cotización', revision: { dia: '2027-01-06', hora: '10:00' },
    personas: [{ contactoId: carlos, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }, { contactoId: laura }],
  });
  ord('editarFicha', { fichaId: f3, version: version(f3), campos: { proveedorId: frenos, etapaClave: 'credito' } });
  const f4 = enLista('Alta en el 360 · Motor Ficticio', '2027-01-04');
  ord('ligar360', { fichaId: f4, version: 2, tipo: 'alta_proveedor' });
  ord<ResultadoCapturar>('capturar', { texto: 'Sin clasificar', origen: 'manual' });                                   // 5: Bandeja
  const f6 = enLista('Confirmar descuento', '2027-01-04', { proveedorId: llantas });
  ord('completar', { fichaId: f6, version: version(f6), resultado: 'Confirmado' });
  b.reloj.poner('2027-01-05T09:00');                                                                                    // martes: lo del lunes ya va atrasado
  return { frenos, llantas, motor, norte, caribe, carlos, laura, f1, f2, f3, f4, f6 };
}

describe('H03.9 filtros y vistas guardadas', () => {
  it('FV06 la lista trae lo necesario para filtrar por los siete criterios y ofrece solo lo que aparece en ella', () => {
    const e = escenario();
    const l = lista();
    expect(l.fichas.map((f) => f.numero).sort()).toEqual([1, 2, 3, 4]);
    expect(Object.keys(l.filtros.porFicha).sort()).toEqual(l.fichas.map((f) => f.id).sort());
    expect(l.filtros.proveedores.map((p) => p.nombre)).toEqual(['Frenos Prueba', 'Llantas Muestra']);      // Motor Ficticio no tiene pendientes
    expect(l.filtros.talleres.map((t) => t.nombre)).toEqual(['Caribe', 'Norte']);                          // Centro tampoco
    expect(l.filtros.personas.map((p) => p.nombre)).toEqual(['Carlos', 'Laura']);                          // a Raúl no se le pidió nada
    expect(l.filtros.vistas).toEqual([]);

    expect(pasan({})).toEqual([1, 2, 3, 4]);
    expect(pasan({ proveedorId: e.frenos })).toEqual([1, 3]);
    expect(pasan({ proveedorId: e.llantas })).toEqual([2]);
    expect(pasan({ tipo: 'suspension' })).toEqual([1, 3]);                                                  // lo que vende su proveedor
    expect(pasan({ tipo: 'llantas' })).toEqual([2]);
    expect(pasan({ tipo: 'baterias' })).toEqual([]);
    expect(pasan({ tallerId: e.norte })).toEqual([1]);
    expect(pasan({ estado: 'en_espera' })).toEqual([3]);
    expect(pasan({ estado: 'lista' })).toEqual([1, 2, 4]);
    expect(pasan({ etapa: 'credito' })).toEqual([1, 3]);
    expect(pasan({ etapa: 'lista_precios' })).toEqual([2]);
    expect(pasan({ personaId: e.carlos })).toEqual([3]);
    expect(pasan({ personaId: e.laura })).toEqual([3]);
    expect(pasan({ tarea360: 'alta_proveedor' })).toEqual([4]);
    expect(pasan({ tarea360: 'sin_folio' })).toEqual([4]);
    expect(pasan({ tarea360: 'sin_tarea' })).toEqual([1, 2, 3]);
    expect(pasan({ fecha: 'atrasadas' })).toEqual([2, 4]);                                                  // planeadas para el lunes
    expect(pasan({ fecha: 'proximos7' })).toContain(1);
    expect(pasan({ fecha: 'hoy' })).toEqual([]);
    expect(pasan({ proveedorId: e.frenos, etapa: 'credito', estado: 'en_espera', personaId: e.carlos })).toEqual([3]);
    expect(pasan({ proveedorId: e.llantas, personaId: e.carlos })).toEqual([]);

    // Con folio deja de ser «sin folio» pero sigue siendo del 360.
    ord('registrarFolio360', { fichaId: e.f4, version: version(e.f4), folio: 'ALT-0042', fecha: '2027-01-05' });
    expect(pasan({ tarea360: 'sin_folio' })).toEqual([]);
    expect(pasan({ tarea360: 'alta_proveedor' })).toEqual([4]);
  });

  it('FV07 el Archivo se filtra por estado, proveedor y por el día local en que se cerró', () => {
    const e = escenario();
    ord('cancelar', { fichaId: e.f2, version: version(e.f2), motivo: 'Ya no se necesita' });                // martes 5
    const l = lista('cerradas');
    expect(l.fichas.map((f) => f.numero).sort()).toEqual([2, 6]);
    expect(l.filtros.porFicha[e.f6]!.dia).toBe('2027-01-04');
    expect(l.filtros.porFicha[e.f2]!.dia).toBe('2027-01-05');
    expect(pasan({ estado: 'cancelada' }, 'cerradas')).toEqual([2]);
    expect(pasan({ estado: 'completada' }, 'cerradas')).toEqual([6]);
    expect(pasan({ fecha: 'hoy' }, 'cerradas')).toEqual([2]);
    expect(pasan({ fecha: 'ultimos7' }, 'cerradas')).toEqual([2, 6]);
    expect(pasan({ proveedorId: e.llantas }, 'cerradas')).toEqual([2, 6]);
    expect(l.filtros.proveedores.map((p) => p.nombre)).toEqual(['Llantas Muestra']);
    // Una ficha cerrada tarde por la noche cuenta en su día de Monterrey, no en el de UTC.
    b.reloj.poner('2027-01-05T22:30');
    ord('completar', { fichaId: e.f1, version: version(e.f1), resultado: 'Hecho' });
    expect(lista('cerradas').filtros.porFicha[e.f1]!.dia).toBe('2027-01-05');
  });

  it('FV08 guardar una vista: queda en su lista, con su filtro, en el historial con nombres, y no cambia ninguna ficha', () => {
    const e = escenario();
    const antes = cuenta('SELECT SUM(version) FROM ficha'), eventosDeFicha = cuenta('SELECT COUNT(*) FROM evento WHERE ficha_id IS NOT NULL');
    const id = uuid();
    const r = ord<ResultadoVista>('guardarVista', { nombre: '  Frenos en espera ', grupo: 'abiertas', filtro: { estado: 'en_espera', proveedorId: e.frenos, etapa: '' } }, id);
    expect(r.cambio).toBe(true);
    expect(lista().filtros.vistas).toEqual([{ id: r.vistaId, nombre: 'Frenos en espera', grupo: 'abiertas', filtro: { proveedorId: e.frenos, estado: 'en_espera' } }]);
    expect(lista('cerradas').filtros.vistas).toEqual([]);                                                   // cada lista tiene las suyas
    expect(pasan(lista().filtros.vistas[0]!.filtro)).toEqual([3]);
    expect(eventosDeVista()).toEqual([{ antes: null, despues: { accion: 'guardada', nombre: 'Frenos en espera', grupo: 'abiertas', filtro: { proveedor: 'Frenos Prueba', estado: 'en_espera' } } }]);
    expect(cuenta('SELECT SUM(version) FROM ficha')).toBe(antes);
    expect(cuenta('SELECT COUNT(*) FROM evento WHERE ficha_id IS NOT NULL')).toBe(eventosDeFicha);

    // El mismo pedido repetido (doble clic) no crea otra.
    expect(ord<ResultadoVista>('guardarVista', { nombre: '  Frenos en espera ', grupo: 'abiertas', filtro: { estado: 'en_espera', proveedorId: e.frenos, etapa: '' } }, id).vistaId).toBe(r.vistaId);
    expect(lista().filtros.vistas).toHaveLength(1);

    // Cambiarla: otro nombre y otro filtro; guardar lo mismo no escribe nada.
    const c = ord<ResultadoVista>('guardarVista', { vistaId: r.vistaId, nombre: 'Frenos con Carlos', grupo: 'abiertas', filtro: { proveedorId: e.frenos, personaId: e.carlos } });
    expect(c).toEqual({ vistaId: r.vistaId, cambio: true });
    expect(lista().filtros.vistas).toEqual([{ id: r.vistaId, nombre: 'Frenos con Carlos', grupo: 'abiertas', filtro: { proveedorId: e.frenos, personaId: e.carlos } }]);
    expect(eventosDeVista()[1]).toEqual({
      antes: { nombre: 'Frenos en espera', grupo: 'abiertas', filtro: { proveedor: 'Frenos Prueba', estado: 'en_espera' } },
      despues: { accion: 'cambiada', nombre: 'Frenos con Carlos', grupo: 'abiertas', filtro: { proveedor: 'Frenos Prueba', persona: 'Carlos' } },
    });
    expect(ord<ResultadoVista>('guardarVista', { vistaId: r.vistaId, nombre: 'Frenos con Carlos', grupo: 'abiertas', filtro: { personaId: e.carlos, proveedorId: e.frenos } }).cambio).toBe(false);
    expect(eventosDeVista()).toHaveLength(2);

    // Una vista del Archivo, con el mismo nombre: sí se puede.
    ord('guardarVista', { nombre: 'Frenos con Carlos', grupo: 'cerradas', filtro: { estado: 'completada', fecha: 'ultimos7' } });
    expect(lista('cerradas').filtros.vistas.map((v) => v.nombre)).toEqual(['Frenos con Carlos']);
    expect(lista().filtros.vistas).toHaveLength(1);
  });

  it('FV09 lo que no se guarda: sin nombre, sin filtro, filtro de la otra lista, nombre repetido, algo que no existe y más de doce', () => {
    const e = escenario();
    const guardar = (cambios: object = {}) => ord<ResultadoVista>('guardarVista', { nombre: 'Atrasadas', grupo: 'abiertas', filtro: { fecha: 'atrasadas' }, ...cambios });
    expect(codigoDe(() => guardar({ nombre: '   ' }))).toBe('FALTA_NOMBRE_DE_VISTA');
    expect(codigoDe(() => guardar({ nombre: 'x'.repeat(41) }))).toBe('NOMBRE_DE_VISTA_LARGO');
    expect(codigoDe(() => guardar({ filtro: {} }))).toBe('FILTRO_VACIO');
    expect(codigoDe(() => guardar({ filtro: { estado: '', etapa: '' } }))).toBe('FILTRO_VACIO');
    expect(codigoDe(() => guardar({ filtro: { estado: 'completada' } }))).toBe('FILTRO_INVALIDO');
    expect(codigoDe(() => guardar({ grupo: 'cerradas' }))).toBe('FILTRO_INVALIDO');
    expect(codigoDe(() => guardar({ filtro: { etapa: 'inventada' } }))).toBe('FILTRO_INVALIDO');
    expect(codigoDe(() => guardar({ filtro: { tarea360: 'transferir_dinero' } }))).toBe('FILTRO_INVALIDO');
    expect(codigoDe(() => guardar({ filtro: { tipo: 'pinturas' } }))).toBe('FILTRO_INVALIDO');
    expect(codigoDe(() => guardar({ filtro: { proveedorId: uuid() } }))).toBe('FILTRO_YA_NO_EXISTE');
    expect(codigoDe(() => guardar({ filtro: { tallerId: e.frenos } }))).toBe('FILTRO_YA_NO_EXISTE');             // un proveedor no es un taller
    expect(codigoDe(() => guardar({ filtro: { personaId: uuid() } }))).toBe('FILTRO_YA_NO_EXISTE');
    expect(codigoDe(() => guardar({ vistaId: uuid() }))).toBe('VISTA_NO_ENCONTRADA');
    expect(codigoDe(() => guardar({ grupo: 'bandeja' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => guardar({ filtro: { color: 'azul' } }))).toBe('ENTRADA_INVALIDA');
    expect(lista().filtros.vistas).toEqual([]);
    expect(eventosDeVista()).toEqual([]);

    guardar();
    expect(codigoDe(() => guardar({ nombre: ' ATRASADAS ' }))).toBe('VISTA_REPETIDA');
    for (let i = 2; i <= 12; i += 1) guardar({ nombre: `Vista ${i}` });
    expect(codigoDe(() => guardar({ nombre: 'La trece' }))).toBe('MAXIMO_DE_VISTAS');
    expect(lista().filtros.vistas).toHaveLength(12);
    expect(eventosDeVista()).toHaveLength(12);
  });

  it('FV10 quitar una vista la borra de la lista, deja huella y no toca las fichas; quitarla dos veces no se puede', () => {
    const e = escenario();
    const a = ord<ResultadoVista>('guardarVista', { nombre: 'Del Norte', grupo: 'abiertas', filtro: { tallerId: e.norte } }).vistaId;
    const o = ord<ResultadoVista>('guardarVista', { nombre: 'Sin folio de Llantas', grupo: 'abiertas', filtro: { tarea360: 'sin_folio', proveedorId: e.llantas } }).vistaId;
    const antes = cuenta('SELECT SUM(version) FROM ficha');
    expect(ord<ResultadoVista>('quitarVista', { vistaId: a })).toEqual({ vistaId: a, cambio: true });
    expect(lista().filtros.vistas.map((v) => v.id)).toEqual([o]);
    expect(eventosDeVista().at(-1)).toEqual({ antes: { nombre: 'Del Norte', grupo: 'abiertas', filtro: { taller: 'Norte' } }, despues: { accion: 'quitada', nombre: 'Del Norte', grupo: 'abiertas' } });
    expect(codigoDe(() => ord('quitarVista', { vistaId: a }))).toBe('VISTA_NO_ENCONTRADA');
    expect(cuenta('SELECT SUM(version) FROM ficha')).toBe(antes);
    expect(pasan({})).toEqual([1, 2, 3, 4]);
    // El nombre queda libre para otra vista.
    expect(ord<ResultadoVista>('guardarVista', { nombre: 'Del Norte', grupo: 'abiertas', filtro: { tallerId: e.norte, fecha: 'proximos7' } }).cambio).toBe(true);
  });

  it('FV11 una vista sigue sirviendo aunque lo que nombra ya no tenga pendientes; si se guardó mal en el disco, se ignora', () => {
    const e = escenario();
    ord('guardarVista', { nombre: 'Llantas', grupo: 'abiertas', filtro: { proveedorId: e.llantas } });
    ord('cancelar', { fichaId: e.f2, version: version(e.f2), motivo: 'Ya no se necesita' });
    const l = lista();
    expect(l.filtros.proveedores.map((p) => p.nombre)).toEqual(['Frenos Prueba']);                         // Llantas ya no aparece en Pendientes
    expect(l.filtros.vistas.map((v) => v.nombre)).toEqual(['Llantas']);                                    // la vista sigue ahí
    expect(pasan(l.filtros.vistas[0]!.filtro)).toEqual([]);
    b.db.prepare("UPDATE configuracion SET valor = '{no es una lista' WHERE clave = 'vistas'").run();
    expect(lista().filtros.vistas).toEqual([]);
    expect(pasan({})).toEqual([1, 3, 4]);
  });

  it('FV12 en una base de F01 (sin proveedores) la lista se filtra por estado y fecha, y se pueden guardar vistas', () => {
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 1 });
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Llamar al contador', origen: 'manual' }).fichaId;
    ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Marcarle', planFecha: '2027-01-04' } });
    const l = lista();
    expect(l.filtros.porFicha[f]).toEqual({ estado: 'lista', proveedorId: null, tipoDeProveedor: null, etapaClave: null, tallerId: null, personas: [], dia: '2027-01-04', tarea360: null });
    expect([l.filtros.proveedores, l.filtros.talleres, l.filtros.personas, l.filtros.vistas]).toEqual([[], [], [], []]);
    expect(pasan({ fecha: 'hoy', estado: 'lista' })).toEqual([1]);
    ord('guardarVista', { nombre: 'Para hoy', grupo: 'abiertas', filtro: { fecha: 'hoy' } });
    expect(lista().filtros.vistas.map((v) => v.nombre)).toEqual(['Para hoy']);
    expect(codigoDe(() => ord('guardarVista', { nombre: 'De un proveedor', grupo: 'abiertas', filtro: { proveedorId: uuid() } }))).toBe('FILTRO_YA_NO_EXISTE');
  });
});
