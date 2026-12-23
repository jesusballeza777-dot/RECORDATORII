import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, DetalleFicha, ExpedienteDeProveedor, ResultadoCapturar, ResultadoEtapa, ResultadoGuardarProveedor, Tablero,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.3 · Etapas: situaciones, evidencia, «no aplica», pendientes sugeridos y condiciones por version. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const proveedor = (nombre = 'Suspensiones Ejemplo') => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre }).proveedorId;
const expediente = (id: string) => b.datos.consultas.proveedor({ proveedorId: id }) as ExpedienteDeProveedor;
const etapa = (id: string, clave: string) => expediente(id).etapas.find((e) => e.clave === clave)!;
const resolver = (proveedorId: string, clave: string, situacion: string, extra: object = {}) =>
  ord<ResultadoEtapa>('resolverEtapa', { proveedorId, etapa: clave, situacion, ...extra });
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const bitacora = (e: object = {}) => b.datos.consultas.bitacora(e as never) as Bitacora;
const lograr = (p: string, clave: string) => resolver(p, clave, 'lograda', { evidencia: `Evidencia de ${clave}` });

describe('H02.3 resolverEtapa (14.2, R15)', () => {
  it('T28 el contrato no avanza con el crédito sin resolver; con «no aplica» y motivo, sí', () => {
    const p = proveedor();
    for (const c of ['acercamiento', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago']) lograr(p, c);
    resolver(p, 'credito', 'en_negociacion');
    const n = eventos();
    let detalle: unknown;
    try { resolver(p, 'contrato', 'lograda', { evidencia: 'Contrato CT-2027-01' }); } catch (e) { detalle = e; }
    expect(detalle).toMatchObject({ codigo: 'ETAPA_PENDIENTE:credito', detalle: { faltantes: ['ETAPA_PENDIENTE:credito'] } });
    expect(etapa(p, 'contrato').situacion).toBe('sin_iniciar');
    expect(eventos()).toBe(n);                                         // el rechazo no guardó nada
    // «No aplica» sin motivo tampoco pasa.
    expect(codigoDe(() => resolver(p, 'credito', 'no_aplica'))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => resolver(p, 'credito', 'no_aplica', { motivo: '   ' }))).toBe('FALTA_MOTIVO');
    resolver(p, 'credito', 'no_aplica', { motivo: 'Solo vende de contado' });
    const r = resolver(p, 'contrato', 'lograda', { evidencia: 'Contrato CT-2027-01' });
    expect(r).toMatchObject({ situacion: 'lograda', siguiente: null });
    expect(expediente(p).etapas.map((e) => e.situacion)).toEqual(['lograda', 'no_aplica', 'lograda', 'lograda', 'lograda', 'lograda']);
    expect(etapa(p, 'contrato')).toMatchObject({ evidencia: 'Contrato CT-2027-01', resueltaEn: '2027-01-04T14:00:00Z' });
    expect(etapa(p, 'credito')).toMatchObject({ motivo: 'Solo vende de contado', resueltaEn: '2027-01-04T14:00:00Z', evidencia: null });
  });

  it('G01 cada cambio deja su movimiento con la situacion anterior, la nueva y la evidencia o el motivo', () => {
    const p = proveedor();
    expect(resolver(p, 'acercamiento', 'en_negociacion')).toMatchObject({ situacion: 'en_negociacion', siguiente: 'acercamiento', condiciones: 0 });
    expect(resolver(p, 'acercamiento', 'detenida', { motivo: 'No contestan' }).siguiente).toBeNull();
    expect(etapa(p, 'acercamiento')).toMatchObject({ situacion: 'detenida', motivo: 'No contestan', resueltaEn: null });
    b.reloj.poner('2027-01-05T10:00');
    expect(resolver(p, 'acercamiento', 'lograda', { evidencia: 'Carlos confirma interés por WhatsApp', motivo: 'se ignora' }).siguiente).toBe('credito');
    expect(etapa(p, 'acercamiento')).toMatchObject({ situacion: 'lograda', motivo: null, resueltaEn: '2027-01-05T16:00:00Z', evidencia: 'Carlos confirma interés por WhatsApp' });
    const tres = bitacora({ grupo: 'proveedores' }).eventos.filter((e) => e.tipo === 'etapa');
    expect(tres.map((e) => [e.antes, e.despues])).toEqual([
      [{ situacion: 'detenida', motivo: 'No contestan' }, { proveedor_id: p, proveedor: 'Suspensiones Ejemplo', etapa: 'acercamiento', situacion: 'lograda', evidencia: 'Carlos confirma interés por WhatsApp' }],
      [{ situacion: 'en_negociacion' }, { proveedor_id: p, proveedor: 'Suspensiones Ejemplo', etapa: 'acercamiento', situacion: 'detenida', motivo: 'No contestan' }],
      [{ situacion: 'sin_iniciar' }, { proveedor_id: p, proveedor: 'Suspensiones Ejemplo', etapa: 'acercamiento', situacion: 'en_negociacion' }],
    ]);
    expect(expediente(p).historial.filter((e) => e.tipo === 'etapa')).toHaveLength(3);
    expect(bitacora({ texto: 'whatsapp' }).total).toBe(1);
  });

  it('G02 rechazos: nada se guarda y cada uno dice por que', () => {
    const p = proveedor();
    const n = eventos();
    expect(codigoDe(() => resolver(p, 'credito', 'lograda'))).toBe('FALTA_EVIDENCIA');
    expect(codigoDe(() => resolver(p, 'credito', 'lograda', { evidencia: '  ' }))).toBe('FALTA_EVIDENCIA');
    expect(codigoDe(() => resolver(p, 'credito', 'detenida'))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => resolver(p, 'acercamiento', 'no_aplica', { motivo: 'No interesa' }))).toBe('ETAPA_OBLIGATORIA');
    expect(codigoDe(() => resolver(p, 'credito', 'sin_iniciar'))).toBe('ENTRADA_INVALIDA');           // nunca se regresa a «sin iniciar»
    expect(codigoDe(() => resolver(p, 'inventada', 'lograda', { evidencia: 'x' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => resolver(uuid(), 'credito', 'en_negociacion'))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(codigoDe(() => resolver(p, 'contrato', 'lograda', { evidencia: 'Contrato' }))).toBe('ETAPA_PENDIENTE:acercamiento');
    resolver(p, 'credito', 'en_negociacion');
    expect(codigoDe(() => resolver(p, 'credito', 'en_negociacion'))).toBe('ETAPA_SIN_CAMBIO');
    const inactivo = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Motor Ficticio' }).proveedorId;
    ord('guardarProveedor', { proveedorId: inactivo, version: 1, nombre: 'Motor Ficticio', activo: false });
    expect(codigoDe(() => resolver(inactivo, 'credito', 'en_negociacion'))).toBe('PROVEEDOR_INACTIVO');
    expect(eventos()).toBe(n + 3);                                     // el unico cambio valido y las dos altas del inactivo
    // T16: un proveedor de otro espacio no existe.
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    const ajeno = uuid();
    b.db.prepare("INSERT INTO proveedor (id, espacio_id, nombre, nombre_norm, creado_en) VALUES (?, 'otro', 'Ajeno', 'ajeno', '2027-01-04T14:00:00Z')").run(ajeno);
    expect(codigoDe(() => resolver(ajeno, 'credito', 'en_negociacion'))).toBe('PROVEEDOR_NO_ENCONTRADO');
  });

  it('G03 al lograrse, la etapa guarda su condicion como version nueva en la misma operacion', () => {
    const p = proveedor();
    const r = resolver(p, 'credito', 'lograda', {
      evidencia: 'Carta del 4 de enero', condiciones: [{ tipo: 'plazo_credito', valor: 30 }, { tipo: 'limite_credito', valor: 15_000_000, detalle: 'Límite inicial' }],
    });
    expect(r).toMatchObject({ condiciones: 2, siguiente: 'lista_precios' });       // se propone la que sigue hacia adelante
    expect(expediente(p).condiciones.map((c) => [c.tipo, c.version, c.valor, c.unidad, c.detalle, c.vigente])).toEqual([
      ['limite_credito', 1, 15_000_000, 'centavos', 'Límite inicial', true],
      ['plazo_credito', 1, 30, 'dias', 'Carta del 4 de enero', true],             // sin detalle propio lleva la evidencia como referencia
    ]);
    expect(bitacora({ grupo: 'proveedores' }).eventos.slice(0, 3).map((e) => e.tipo)).toEqual(['condicion', 'condicion', 'etapa']);
    // Mapa 6: volver a negociar conserva la condicion; al resolverla de nuevo nace otra version.
    resolver(p, 'credito', 'en_negociacion');
    expect(etapa(p, 'credito')).toMatchObject({ situacion: 'en_negociacion', resueltaEn: null, evidencia: null });
    expect(expediente(p).condiciones.filter((c) => c.vigente)).toHaveLength(2);
    b.reloj.poner('2027-02-01T09:00');
    resolver(p, 'credito', 'lograda', { evidencia: 'Carta del 1 de febrero', condiciones: [{ tipo: 'plazo_credito', valor: 45 }] });
    expect(expediente(p).condiciones.filter((c) => c.tipo === 'plazo_credito').map((c) => [c.version, c.valor, c.vigenteDesde, c.vigenteHasta, c.vigente])).toEqual([
      [2, 45, '2027-02-01', null, true], [1, 30, '2027-01-04', '2027-01-31', false],
    ]);
    expect(etapa(p, 'credito').evidencia).toBe('Carta del 1 de febrero');
  });

  it('G04 una condicion mala o ajena rechaza todo: la etapa no cambia', () => {
    const p = proveedor();
    const n = eventos();
    const casos: [object, string][] = [
      [{ condiciones: [{ tipo: 'lista_precios' }] }, 'CONDICION_DE_OTRA_ETAPA'],
      [{ condiciones: [{ tipo: 'plazo_credito', valor: 30 }, { tipo: 'plazo_credito', valor: 45 }] }, 'CONDICION_DE_OTRA_ETAPA'],
      [{ condiciones: [{ tipo: 'plazo_credito' }] }, 'FALTA_VALOR'],
      [{ condiciones: [{ tipo: 'plazo_credito', valor: 99_999 }] }, 'VALOR_INVALIDO'],
      [{ condiciones: [{ tipo: 'plazo_credito', valor: 30, vigenteDesde: '2027-02-30' }] }, 'FECHA_INVALIDA'],
      [{ condiciones: [{ tipo: 'plazo_credito', valor: 30 }, { tipo: 'limite_credito', valor: -5 }] }, 'VALOR_INVALIDO'],
    ];
    for (const [extra, codigo] of casos) expect([extra, codigoDe(() => resolver(p, 'credito', 'lograda', { evidencia: 'Carta', ...extra }))]).toEqual([extra, codigo]);
    expect(codigoDe(() => resolver(p, 'credito', 'en_negociacion', { condiciones: [{ tipo: 'plazo_credito', valor: 30 }] }))).toBe('CONDICION_SIN_LOGRAR');
    expect(codigoDe(() => resolver(p, 'acercamiento', 'lograda', { evidencia: 'Nota', condiciones: [{ tipo: 'plazo_credito', valor: 30 }] }))).toBe('CONDICION_DE_OTRA_ETAPA');
    expect(eventos()).toBe(n);
    expect(etapa(p, 'credito').situacion).toBe('sin_iniciar');
    expect(expediente(p).condiciones).toEqual([]);
    // La lista de precios se logra con su referencia: esa misma queda como condicion.
    resolver(p, 'lista_precios', 'lograda', { evidencia: 'Lista enero 2027.pdf', condiciones: [{ tipo: 'lista_precios', vigenteHasta: '2027-06-30' }] });
    expect(expediente(p).condiciones).toMatchObject([{ tipo: 'lista_precios', valor: null, detalle: 'Lista enero 2027.pdf', vigenteHasta: '2027-06-30', vigente: true }]);
  });

  it('G05 el tablero se mueve con las etapas: el proveedor aparece en cada una que negocia o tiene detenida', () => {
    const p = proveedor();
    const columnas = () => (b.datos.consultas.tablero(undefined) as Tablero).columnas.filter((c) => c.tarjetas.length > 0).map((c) => [c.clave, c.tarjetas[0]!.situacion, c.tarjetas[0]!.motivo]);
    expect(columnas()).toEqual([['acercamiento', 'sin_iniciar', null]]);
    lograr(p, 'acercamiento');
    expect(columnas()).toEqual([['credito', 'sin_iniciar', null]]);
    resolver(p, 'credito', 'en_negociacion');
    resolver(p, 'descuento_volumen', 'detenida', { motivo: 'Sin tramos por escrito' });
    expect(columnas()).toEqual([['credito', 'en_negociacion', null], ['descuento_volumen', 'detenida', 'Sin tramos por escrito']]);
  });
});

describe('H02.3 pendientes sugeridos (9.3): nacen ligados y nada se crea solo', () => {
  it('G06 capturar con proveedor y etapa deja la ficha ligada desde su nacimiento, con nombres en el historial', () => {
    const p = proveedor();
    const antes = b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get();
    resolver(p, 'credito', 'en_negociacion');
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(antes);                 // resolver una etapa no crea pendientes
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir requisitos — Suspensiones Ejemplo', origen: 'manual', proveedorId: p, etapaClave: 'credito' });
    const d = b.datos.consultas.ficha({ fichaId: f.fichaId }) as DetalleFicha;
    expect(d.ficha).toMatchObject({ proveedorId: p, etapaClave: 'credito', estado: 'bandeja', version: 1 });
    expect(d.historial[0]).toMatchObject({ tipo: 'capturada', despues: { origen: 'manual', numero: 1, proveedor_id: p, proveedor: 'Suspensiones Ejemplo', etapa_clave: 'credito' } });
    const e = expediente(p);
    expect(e.fichas.abiertas).toMatchObject([{ id: f.fichaId, etapaClave: 'credito' }]);
    expect(e.fichas.originales).toEqual(['Pedir requisitos — Suspensiones Ejemplo']);
    expect(e.historial[0]).toMatchObject({ tipo: 'capturada', ficha: { numero: 1 } });
    expect((b.datos.consultas.tablero(undefined) as Tablero).columnas.find((c) => c.clave === 'credito')!.tarjetas[0]).toMatchObject({ abiertas: 1 });
  });
  it('G07 capturar ligado: la etapa pide proveedor, y el proveedor debe existir y estar activo', () => {
    const p = proveedor();
    const n = eventos();
    expect(codigoDe(() => ord('capturar', { texto: 'x', origen: 'manual', etapaClave: 'credito' }))).toBe('FALTA_PROVEEDOR');
    expect(codigoDe(() => ord('capturar', { texto: 'x', origen: 'manual', proveedorId: uuid() }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(codigoDe(() => ord('capturar', { texto: 'x', origen: 'manual', proveedorId: p, etapaClave: 'otra' }))).toBe('ENTRADA_INVALIDA');
    ord('guardarProveedor', { proveedorId: p, version: 1, nombre: 'Suspensiones Ejemplo', activo: false });
    expect(codigoDe(() => ord('capturar', { texto: 'x', origen: 'manual', proveedorId: p }))).toBe('PROVEEDOR_INACTIVO');
    expect(eventos()).toBe(n + 1);
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(0);
  });
});
