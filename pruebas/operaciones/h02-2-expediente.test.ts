import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, DetalleFicha, ExpedienteDeProveedor, ResultadoCapturar, ResultadoCondicion, ResultadoFicha, ResultadoGuardarProveedor,
  ResultadoGuardarTaller, Tablero,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.2 · Expediente y tablero. Datos ficticios (18.3). Lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const proveedor = (nombre: string, extra: object = {}) => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre, ...extra }).proveedorId;
const capturar = (texto: string, extra: object = {}) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual', ...extra });
const expediente = (id: string) => b.datos.consultas.proveedor({ proveedorId: id }) as ExpedienteDeProveedor;
const tablero = () => b.datos.consultas.tablero(undefined) as Tablero;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const bitacora = (e: object = {}) => b.datos.consultas.bitacora(e as never) as Bitacora;
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const editar = (fichaId: string, version: number, campos: object) => ord<ResultadoFicha>('editarFicha', { fichaId, version, campos });
/** Solo para armar el caso: las situaciones se cambian de verdad con resolverEtapa (H02.3). */
const situar = (proveedorId: string, clave: string, situacion: string, motivo: string | null = null) =>
  b.db.prepare("UPDATE etapa SET situacion = ?, motivo = ?, resuelta_en = CASE WHEN ? IN ('lograda','no_aplica') THEN '2027-01-04T14:00:00Z' END WHERE proveedor_id = ? AND clave = ?")
    .run(situacion, motivo, situacion, proveedorId, clave);
const columna = (t: Tablero, clave: string) => t.columnas.find((c) => c.clave === clave)!.tarjetas;

describe('H02.2 ligar una ficha a su proveedor, etapa y taller', () => {
  it('E01 se liga con editarFicha, se ve en el detalle y queda en el historial con nombres, no con identificadores', () => {
    const p = proveedor('Suspensiones Ejemplo');
    const t = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' }).tallerId;
    const f = capturar('Pedir carta con plazo y límite');
    const r = editar(f.fichaId, 1, { proveedorId: p, etapaClave: 'credito', tallerId: t });
    expect(r.version).toBe(2);
    const d = detalle(f.fichaId);
    expect(d.ficha).toMatchObject({ proveedorId: p, etapaClave: 'credito', tallerId: t });
    expect(d.proveedor).toEqual({ id: p, nombre: 'Suspensiones Ejemplo', activo: true });
    expect(d.taller).toEqual({ id: t, nombre: 'Taller Norte' });
    expect(d.historial[0]).toMatchObject({
      tipo: 'editada', antes: { proveedor_id: null, etapa_clave: null, taller_id: null },
      despues: { proveedor_id: p, proveedor: 'Suspensiones Ejemplo', etapa_clave: 'credito', taller_id: t, taller: 'Taller Norte' },
    });
    expect(bitacora({ texto: 'suspensiones' }).eventos.some((e) => e.tipo === 'editada')).toBe(true);
    const n = eventos();
    expect(editar(f.fichaId, 2, { proveedorId: p, etapaClave: 'credito' }).version).toBe(2);      // sin cambios no hay movimiento
    expect(eventos()).toBe(n);
  });

  it('E02 sin proveedor no hay etapa; al quitar el proveedor la etapa se va con el', () => {
    const p = proveedor('Frenos Prueba');
    const f = capturar('Pedir lista vigente');
    expect(codigoDe(() => editar(f.fichaId, 1, { etapaClave: 'lista_precios' }))).toBe('FALTA_PROVEEDOR');
    editar(f.fichaId, 1, { proveedorId: p, etapaClave: 'lista_precios' });
    editar(f.fichaId, 2, { proveedorId: null });
    const d = detalle(f.fichaId);
    expect(d.ficha).toMatchObject({ proveedorId: null, etapaClave: null, version: 3 });
    expect(d.proveedor).toBeNull();
    expect(d.historial[0]).toMatchObject({ antes: { proveedor_id: p, proveedor: 'Frenos Prueba', etapa_clave: 'lista_precios' }, despues: { proveedor_id: null, etapa_clave: null } });
    expect(expediente(p).historial.filter((e) => e.tipo === 'editada')).toHaveLength(2);           // la liga y la desliga
  });

  it('E03 lo que se liga debe existir, estar activo y ser de este espacio (T16)', () => {
    const f = capturar('Algo');
    expect(codigoDe(() => editar(f.fichaId, 1, { proveedorId: uuid() }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(codigoDe(() => editar(f.fichaId, 1, { tallerId: uuid() }))).toBe('TALLER_NO_ENCONTRADO');
    expect(codigoDe(() => editar(f.fichaId, 1, { etapaClave: 'inventada' }))).toBe('ENTRADA_INVALIDA');
    const inactivo = proveedor('Motor Ficticio', { activo: false });
    expect(codigoDe(() => editar(f.fichaId, 1, { proveedorId: inactivo }))).toBe('PROVEEDOR_INACTIVO');
    const t = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Cerrado', estadoMx: 'Coahuila', activo: false }).tallerId;
    expect(codigoDe(() => editar(f.fichaId, 1, { tallerId: t }))).toBe('TALLER_INACTIVO');
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    const ajeno = uuid();
    b.db.prepare("INSERT INTO proveedor (id, espacio_id, nombre, nombre_norm, creado_en) VALUES (?, 'otro', 'Ajeno', 'ajeno', '2027-01-04T14:00:00Z')").run(ajeno);
    expect(codigoDe(() => editar(f.fichaId, 1, { proveedorId: ajeno }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(detalle(f.fichaId).ficha.version).toBe(1);
  });
});

describe('H02.2 expediente: fichas, condiciones por version, retroalimentacion e historial', () => {
  it('E04 el expediente lista las fichas abiertas del proveedor y, aparte, las cerradas', () => {
    const p = proveedor('Suspensiones Ejemplo'), otro = proveedor('Frenos Prueba');
    const a = capturar('Condiciones de crédito'); editar(a.fichaId, 1, { proveedorId: p, etapaClave: 'credito', titulo: 'P-041 Condiciones de crédito' });
    const c = capturar('Requisitos de crédito'); editar(c.fichaId, 1, { proveedorId: p });
    ord('completar', { fichaId: c.fichaId, version: 2, resultado: 'Entregados' });
    const ajena = capturar('Tramos por volumen'); editar(ajena.fichaId, 1, { proveedorId: otro });
    capturar('Sin proveedor');
    const e = expediente(p);
    expect(e.fichas.abiertas).toMatchObject([{ id: a.fichaId, numero: 1, texto: 'P-041 Condiciones de crédito', estado: 'bandeja', etapaClave: 'credito', cerradaEn: null }]);
    expect(e.fichas.cerradas).toMatchObject([{ id: c.fichaId, estado: 'completada' }]);
    expect(e.fichas.totalCerradas).toBe(1);
    expect(expediente(otro).fichas.abiertas.map((f) => f.id)).toEqual([ajena.fichaId]);
  });

  it('E05 una condicion nueva es una version nueva; la anterior termina su vigencia y se conserva', () => {
    const p = proveedor('Suspensiones Ejemplo');
    expect(expediente(p).condiciones).toEqual([]);
    const uno = ord<ResultadoCondicion>('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 30 });
    expect(uno.version).toBe(1);
    expect(expediente(p).condiciones).toMatchObject([{ tipo: 'plazo_credito', version: 1, valor: 30, unidad: 'dias', vigenteDesde: '2027-01-04', vigenteHasta: null, vigente: true }]);
    b.reloj.poner('2027-02-01T09:00');
    const dos = ord<ResultadoCondicion>('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 45, detalle: 'Carta del 1 de febrero' });
    expect(dos.version).toBe(2);
    expect(expediente(p).condiciones).toMatchObject([
      { version: 2, valor: 45, detalle: 'Carta del 1 de febrero', vigenteDesde: '2027-02-01', vigenteHasta: null, vigente: true },
      { version: 1, valor: 30, vigenteDesde: '2027-01-04', vigenteHasta: '2027-01-31', vigente: false },
    ]);
    expect(bitacora({ grupo: 'proveedores' }).eventos[0]).toMatchObject({
      tipo: 'condicion', antes: { version: 1, valor: 30 },
      despues: { proveedor_id: p, proveedor: 'Suspensiones Ejemplo', condicion: 'plazo_credito', version: 2, valor: 45, unidad: 'dias', anterior_termina: '2027-01-31' },
    });
    // Otra el mismo dia (una correccion): manda la mas nueva y nada se borra.
    ord('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 60 });
    const tres = expediente(p).condiciones;
    expect(tres.map((c) => [c.version, c.valor, c.vigente])).toEqual([[3, 60, true], [2, 45, false], [1, 30, false]]);
    expect(tres[1]!.vigenteHasta).toBe('2027-02-01');
  });

  it('E06 una condicion futura no es la vigente hasta que llega su dia, y cada tipo lleva su cuenta', () => {
    const p = proveedor('Suspensiones Ejemplo');
    ord('registrarCondicion', { proveedorId: p, tipo: 'limite_credito', valor: 15_000_000 });
    ord('registrarCondicion', { proveedorId: p, tipo: 'limite_credito', valor: 25_000_000, vigenteDesde: '2027-03-01', vigenteHasta: '2027-12-31' });
    ord('registrarCondicion', { proveedorId: p, tipo: 'lista_precios', detalle: 'Lista enero 2027.pdf' });
    ord('registrarCondicion', { proveedorId: p, tipo: 'descuento_pronto_pago', valor: 250, detalle: 'Pagando a 10 días' });
    const hoy = expediente(p).condiciones;
    expect(hoy.filter((c) => c.vigente).map((c) => [c.tipo, c.valor, c.unidad]).sort()).toEqual([
      ['descuento_pronto_pago', 250, 'puntos_base'], ['limite_credito', 15_000_000, 'centavos'], ['lista_precios', null, null]]);
    expect(hoy.find((c) => c.tipo === 'limite_credito' && c.version === 1)!.vigenteHasta).toBe('2027-02-28');
    b.reloj.poner('2027-03-01T09:00');
    expect(expediente(p).condiciones.find((c) => c.tipo === 'limite_credito' && c.vigente)).toMatchObject({ version: 2, valor: 25_000_000 });
    b.reloj.poner('2028-01-01T09:00');
    expect(expediente(p).condiciones.some((c) => c.tipo === 'limite_credito' && c.vigente)).toBe(false);    // ya termino: «sin acordar»
  });

  it('E07 rechazos de una condicion: nada se guarda y cada uno tiene su codigo', () => {
    const p = proveedor('Suspensiones Ejemplo');
    const n = eventos();
    const casos: [object, string][] = [
      [{ tipo: 'plazo_credito' }, 'FALTA_VALOR'],
      [{ tipo: 'plazo_credito', valor: 5000 }, 'VALOR_INVALIDO'],
      [{ tipo: 'limite_credito', valor: -100 }, 'VALOR_INVALIDO'],
      [{ tipo: 'lista_precios' }, 'FALTA_DETALLE'],
      [{ tipo: 'lista_precios', valor: 3, detalle: 'x' }, 'VALOR_INVALIDO'],
      [{ tipo: 'descuento_pronto_pago', valor: 250 }, 'FALTA_DETALLE'],
      [{ tipo: 'plazo_credito', valor: 30, vigenteDesde: '2027-02-30' }, 'FECHA_INVALIDA'],
      [{ tipo: 'plazo_credito', valor: 30, vigenteDesde: '2027-02-01', vigenteHasta: '2027-01-31' }, 'VIGENCIA_INVALIDA'],
      [{ tipo: 'plazo_credito', valor: 1.5 }, 'ENTRADA_INVALIDA'],
      [{ tipo: 'regalo', valor: 1 }, 'ENTRADA_INVALIDA'],
    ];
    for (const [entrada, codigo] of casos) expect([entrada, codigoDe(() => ord('registrarCondicion', { proveedorId: p, ...entrada }))]).toEqual([entrada, codigo]);
    expect(codigoDe(() => ord('registrarCondicion', { proveedorId: uuid(), tipo: 'plazo_credito', valor: 30 }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    ord('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 30, vigenteDesde: '2027-02-01' });
    expect(codigoDe(() => ord('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 45, vigenteDesde: '2027-01-15' }))).toBe('VIGENCIA_INVALIDA');
    expect(eventos()).toBe(n + 1);
    expect(expediente(p).condiciones).toHaveLength(1);
  });

  it('E08 la retroalimentacion es una nota fechada por tema; queda en el expediente y en la Bitacora', () => {
    const p = proveedor('Suspensiones Ejemplo');
    ord('registrarRetro', { proveedorId: p, tema: 'servicio', nota: 'Contestan el mismo día' });
    b.reloj.poner('2027-01-07T17:30');
    ord('registrarRetro', { proveedorId: p, tema: 'cumplimiento', nota: '  Prometió y no entregó a tiempo  ' });
    expect(expediente(p).retro).toMatchObject([
      { tema: 'cumplimiento', nota: 'Prometió y no entregó a tiempo', creadaEn: '2027-01-07T23:30:00Z' },
      { tema: 'servicio', nota: 'Contestan el mismo día' },
    ]);
    expect(bitacora({ texto: 'prometió' }).total).toBe(1);
    for (const mala of [{ tema: 'cumplimiento', nota: '   ' }, { tema: 'humor', nota: 'x' }, { tema: 'precio' }]) {
      expect(codigoDe(() => ord('registrarRetro', { proveedorId: p, ...mala }))).toBe('ENTRADA_INVALIDA');
    }
    expect(codigoDe(() => ord('registrarRetro', { proveedorId: uuid(), tema: 'precio', nota: 'x' }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(expediente(p).retro).toHaveLength(2);
  });

  it('E09 el historial del proveedor junta todo lo suyo, lo mas reciente primero, y nada de otros proveedores', () => {
    const p = proveedor('Suspensiones Ejemplo'), otro = proveedor('Frenos Prueba');
    ord('guardarContacto', { proveedorId: p, nombre: 'Carlos', puesto: 'Ventas', medio: 'whatsapp', zona: 'America/Monterrey' });
    const t = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' }).tallerId;
    ord('vincularTaller', { proveedorId: p, tallerId: t });
    ord('registrarCondicion', { proveedorId: p, tipo: 'plazo_credito', valor: 30 });
    ord('registrarRetro', { proveedorId: p, tema: 'precio', nota: 'Sostuvo el precio' });
    const f = capturar('Carta de crédito'); editar(f.fichaId, 1, { proveedorId: p, etapaClave: 'credito' });
    ord('registrarRetro', { proveedorId: otro, tema: 'precio', nota: 'De otro proveedor' });
    const h = expediente(p).historial;
    expect(h.map((e) => e.tipo)).toEqual(['editada', 'retro', 'condicion', 'cobertura', 'contacto', 'proveedor']);
    expect(h[0]!.ficha).toMatchObject({ id: f.fichaId, numero: 1 });
    expect(expediente(otro).historial.map((e) => e.tipo)).toEqual(['retro', 'proveedor']);
  });
});

describe('H02.2 tablero por etapa (11.6): donde va cada proveedor sin abrirlo', () => {
  it('E10 las seis columnas en su orden; cada proveedor donde le toca, con su situacion y su motivo', () => {
    const baterias = proveedor('Baterías Demo', { tipo: 'baterias' });
    const motor = proveedor('Motor Ficticio', { tipo: 'refacciones_motor' });
    const llantas = proveedor('Llantas Muestra', { tipo: 'llantas' });
    situar(motor, 'acercamiento', 'lograda');
    situar(motor, 'descuento_volumen', 'detenida', 'sin tramos');
    situar(motor, 'descuento_pronto_pago', 'en_negociacion');
    for (const c of ['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato']) situar(llantas, c, 'lograda');
    const t = tablero();
    expect(t.columnas.map((c) => c.clave)).toEqual(['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato']);
    expect(t.proveedores).toBe(3);
    expect(columna(t, 'acercamiento')).toMatchObject([{ proveedorId: baterias, nombre: 'Baterías Demo', tipo: 'baterias', situacion: 'sin_iniciar', abiertas: 0, senal: null }]);
    expect(columna(t, 'descuento_volumen')).toMatchObject([{ proveedorId: motor, situacion: 'detenida', motivo: 'sin tramos' }]);
    expect(columna(t, 'descuento_pronto_pago')).toMatchObject([{ proveedorId: motor, situacion: 'en_negociacion' }]);
    expect(columna(t, 'contrato')).toMatchObject([{ proveedorId: llantas, situacion: 'lograda' }]);
    expect(columna(t, 'credito')).toEqual([]);
    expect(t.columnas.flatMap((c) => c.tarjetas)).toHaveLength(4);       // Motor Ficticio aparece dos veces
  });

  it('E11 la tarjeta dice lo que pasa con las fichas de esa etapa: revisar, por validar o vencida', () => {
    const p = proveedor('Suspensiones Ejemplo');
    situar(p, 'acercamiento', 'lograda');
    situar(p, 'credito', 'en_negociacion');
    situar(p, 'lista_precios', 'en_negociacion');
    const carta = capturar('Carta de crédito', { recordar: { dia: '2027-01-05', hora: '09:00' } });
    editar(carta.fichaId, 1, { proveedorId: p, etapaClave: 'credito' });
    const lista = capturar('Pedir lista vigente'); editar(lista.fichaId, 1, { proveedorId: p, etapaClave: 'lista_precios' });
    const suelta = capturar('Presentar la empresa'); editar(suelta.fichaId, 1, { proveedorId: p });    // sin etapa: cuenta en la primera columna
    let t = tablero();
    expect(columna(t, 'credito')).toMatchObject([{ abiertas: 2, senal: { clase: 'revisar', cuando: '2027-01-05T15:00:00Z' } }]);
    expect(columna(t, 'lista_precios')).toMatchObject([{ abiertas: 1, senal: null }]);
    ord('fijarLimite', { fichaId: lista.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-05' } });
    b.reloj.poner('2027-01-06T09:00');
    t = tablero();
    expect(columna(t, 'lista_precios')[0]!.senal).toEqual({ clase: 'vencida' });
    // Al cerrarse la ficha deja de contar.
    ord('cancelar', { fichaId: lista.fichaId, version: 3, motivo: 'Ya no se necesita' });
    expect(columna(tablero(), 'lista_precios')).toMatchObject([{ abiertas: 0, senal: null }]);
  });

  it('E12 T16: los proveedores de otro espacio no aparecen en el tablero', () => {
    proveedor('Suspensiones Ejemplo');
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    b.db.prepare("INSERT INTO proveedor (id, espacio_id, nombre, nombre_norm, creado_en) VALUES ('p-otro', 'otro', 'Ajeno', 'ajeno', '2027-01-04T14:00:00Z')").run();
    b.db.prepare("INSERT INTO etapa (id, proveedor_id, clave) VALUES ('e-otro', 'p-otro', 'acercamiento')").run();
    const t = tablero();
    expect(t.proveedores).toBe(1);
    expect(t.columnas.flatMap((c) => c.tarjetas).map((x) => x.nombre)).toEqual(['Suspensiones Ejemplo']);
  });
});
