import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, DetalleFicha, ResultadoCapturar, ResultadoDecision, ResultadoResumen, ResumenSemanal } from '../../src/compartido/tipos';
import type { RenglonDeResumen } from '../../src/dominio/resumen';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H04.6 · Resumen semanal editable: logros, desvíos, bloqueos y decisiones que se necesitan.
// Aceptación (16.7): «Cada renglón abre su ficha. Editarlo no cambia los datos». 15.3: «Cada informe guarda su corte y no se reescribe». Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const resumen = (entrada: { semana?: string; version?: number } = {}) => b.datos.consultas.resumenSemanal(entrada as never) as ResumenSemanal;
const ficha = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => ficha(fichaId).ficha.version;
const cuenta = (sql: string, ...p: unknown[]) => b.db.prepare(sql).pluck().get(...p) as number;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const generar = (semana?: string) => ord<ResultadoResumen>('generarResumen', semana ? { semana } : {});
const de = (s: RenglonDeResumen[]) => s.map((x) => x.texto);
const VACIAS = { logros: [], desvios: [], bloqueos: [], decisiones: [] };

/** Todo lo que hay en la base, menos lo que un resumen sí puede agregar: sus versiones, su renglón de historial y la orden guardada. */
function fotoDeLosDatos(): string {
  const tablas = (b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[])
    .filter((t) => !['informe', 'evento', 'operacion'].includes(t));
  expect(tablas).toContain('ficha');
  return JSON.stringify([
    ...tablas.map((t) => [t, b.db.prepare(`SELECT * FROM ${t} ORDER BY 1`).all()]),
    ['eventos de fichas', b.db.prepare('SELECT * FROM evento WHERE ficha_id IS NOT NULL ORDER BY id').all()],
  ]);
}

/** Una semana de trabajo ficticia. Termina el miércoles 6 de enero a las 10:00. */
function semanaDeTrabajo() {
  const lograda = capturar('Comprar 8 llantas para el camión 12');                      // P-001
  ord('completar', { fichaId: lograda, version: 1, resultado: 'Llegaron las 8 llantas' });
  const noProcedio = capturar('Cotizar rines nuevos');                                    // P-002
  ord('cancelar', { fichaId: noProcedio, version: 1, motivo: 'El taller ya no los necesita' });
  const vencida = capturar('Pedir estado de cuenta a Llantas Muestra');                   // P-003
  ord('fijarLimite', { fichaId: vencida, version: 1, limite: { tipo: 'dia', dia: '2027-01-05' } });
  const aTiempo = capturar('Revisar garantía de baterías');                               // P-004: su límite todavía no llega
  ord('fijarLimite', { fichaId: aTiempo, version: 1, limite: { tipo: 'dia', dia: '2027-01-08' } });
  const detenida = capturar('Pagar la factura 123 (ficticia)');                           // P-005
  ord('bloquear', { fichaId: detenida, version: 1, causa: 'Falta la firma de autorización', responsable: 'Dirección (ficticio)', revision: { dia: '2027-01-07', hora: '10:00' } });
  const porValidar = capturar('Recibir las balatas del pedido 77');                       // P-006
  ord('moverEstado', { fichaId: porValidar, version: 1, destino: 'lista', datos: { siguienteAccion: 'Contar las cajas', planFecha: '2027-01-05' } });
  ord('agregarEvidencia', { fichaId: porValidar, tipo: 'nota', contenido: 'Llegaron 4 cajas' });
  ord('moverEstado', { fichaId: porValidar, version: version(porValidar), destino: 'por_validar', datos: {} });
  // Dos decisiones: una se evalúa dentro de la semana (viernes 8) y la otra hasta febrero.
  const d1 = ord<ResultadoDecision>('registrarDecision', { problema: 'El proveedor solo vende de contado', decision: 'Comprar con otro que da 30 días', razon: 'Libera efectivo', evaluarEl: '2027-01-08' });   // P-007
  const d2 = ord<ResultadoDecision>('registrarDecision', { problema: 'Hay dos talleres para alinear', decision: 'Usar el taller del centro', razon: 'Está más cerca', evaluarEl: '2027-02-15' });      // P-008
  b.reloj.poner('2027-01-06T10:00');
  return { lograda, noProcedio, vencida, aTiempo, detenida, porValidar, d1, d2 };
}

describe('H04.6 resumen semanal', () => {
  it('T91 armar el resumen lee los datos en ese momento (su corte): logros, desvíos, bloqueos y decisiones que se necesitan; cada renglón apunta a su ficha', () => {
    expect(resumen()).toMatchObject({ disponible: true, hoy: '2027-01-04', lunes: '2027-01-04', domingo: '2027-01-10', esActual: true, futura: false, informe: null, versiones: [], semanas: [] });
    expect(resumen({ semana: '2027-01-13' })).toMatchObject({ lunes: '2027-01-11', domingo: '2027-01-17', esActual: false, futura: true, informe: null });
    expect(codigoDe(() => resumen({ semana: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    const x = semanaDeTrabajo();
    // Rechazos: una semana que no ha empezado y un día que no existe. Nada se guarda.
    expect(codigoDe(() => generar('2027-01-11'))).toBe('SEMANA_FUTURA');
    expect(codigoDe(() => generar('2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(cuenta('SELECT COUNT(*) FROM informe')).toBe(0);

    const antes = fotoDeLosDatos();
    const id = uuid();
    const r = ord<ResultadoResumen>('generarResumen', {}, id);
    expect(r).toMatchObject({ periodo: '2027-01-04', version: 1, cambio: true });
    expect(ord<ResultadoResumen>('generarResumen', {}, id)).toEqual(r);                  // la misma orden repetida no arma otro
    expect(cuenta('SELECT COUNT(*) FROM informe')).toBe(1);
    expect(fotoDeLosDatos()).toBe(antes);                                                // armar el resumen no tocó ningún dato

    const i = resumen().informe!;
    // El corte: miércoles 6 de enero, 10:00 de Monterrey (16:00 UTC).
    expect(i).toMatchObject({ id: r.informeId, periodo: '2027-01-04', version: 1, origen: 'generado', corte: '2027-01-06T16:00:00Z', creadoEn: '2027-01-06T16:00:00Z' });
    const c = i.contenido;
    expect(c).toMatchObject({ forma: 1, lunes: '2027-01-04', domingo: '2027-01-10', nota: null });
    expect(de(c.secciones.logros)).toEqual(['Comprar 8 llantas para el camión 12 · Resultado: Llegaron las 8 llantas']);
    expect(de(c.secciones.desvios)).toEqual([
      'Pedir estado de cuenta a Llantas Muestra · Sigue abierta y venció el mar 5 ene',
      'Cotizar rines nuevos · No procedió: El taller ya no los necesita',
    ]);
    expect(de(c.secciones.bloqueos)).toEqual(['Pagar la factura 123 (ficticia) · Lo impide: Falta la firma de autorización · Depende de Dirección (ficticio)']);
    expect(de(c.secciones.decisiones)).toEqual([
      'Evaluar la decisión D-001: «Comprar con otro que da 30 días» · Toca el vie 8 ene',
      'Falta tu visto bueno: Recibir las balatas del pedido 77',
    ]);
    expect(c.cifras).toEqual({ completadas: 1, canceladas: 1, vencidas: 1, bloqueadas: 1, porValidar: 1, decisiones: 1 });
    // «Cada renglón abre su ficha»: todos llevan la ficha de la que salieron, con su folio.
    expect(c.secciones.logros[0]).toEqual({ id: `completada:${x.lograda}`, texto: de(c.secciones.logros)[0], fichaId: x.lograda, numero: 1, decisionId: null, de: 'programa', clase: 'completada' });
    expect(c.secciones.desvios.map((y) => [y.fichaId, y.numero, y.clase])).toEqual([[x.vencida, 3, 'vencida'], [x.noProcedio, 2, 'cancelada']]);
    expect(c.secciones.bloqueos.map((y) => [y.fichaId, y.numero, y.clase])).toEqual([[x.detenida, 5, 'bloqueada']]);
    // La decisión abre la ficha que la recuerda y, además, sabe cuál decisión es.
    expect(c.secciones.decisiones.map((y) => [y.fichaId, y.numero, y.decisionId, y.clase])).toEqual([[x.d1.fichaId, 7, x.d1.decisionId, 'decision'], [x.porValidar, 6, null, 'por_validar']]);

    expect(resumen()).toMatchObject({ versiones: [{ id: r.informeId, version: 1, origen: 'generado' }], semanas: [{ lunes: '2027-01-04', versiones: 1 }] });
    // Queda anotado en la Bitácora, en el grupo del plan, sin pertenecer a ninguna ficha.
    const bit = b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora;
    expect(bit.eventos[0]).toMatchObject({ tipo: 'informe', despues: { accion: 'generado', informe_id: r.informeId, periodo: '2027-01-04', domingo: '2027-01-10', version: 1, renglones: { logros: 1, desvios: 2, bloqueos: 1, decisiones: 2 } } });
    expect(cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'informe' AND ficha_id IS NULL")).toBe(1);
  });

  it('T92 volver a armar no reescribe: agrega otra versión con su propio corte, la anterior queda igual y la base no deja cambiarla ni borrarla', () => {
    const x = semanaDeTrabajo();
    const uno = generar();
    const primera = JSON.stringify(resumen().informe);

    // Jueves: se destraba y se completa lo detenido, y se le cambia el título a lo logrado.
    b.reloj.poner('2027-01-07T12:00');
    ord('moverEstado', { fichaId: x.detenida, version: version(x.detenida), destino: 'lista', datos: { siguienteAccion: 'Pagar', planFecha: '2027-01-07' } });
    ord('completar', { fichaId: x.detenida, version: version(x.detenida), resultado: 'Pagada' });
    ord('editarFicha', { fichaId: x.lograda, version: version(x.lograda), campos: { titulo: 'Llantas del camión 12' } });
    // «Editar datos después no cambia un informe ya emitido»: el resumen guardado dice lo mismo.
    expect(JSON.stringify(resumen().informe)).toBe(primera);

    const dos = generar();
    expect(dos).toMatchObject({ periodo: '2027-01-04', version: 2, cambio: true });
    const nueva = resumen();
    expect(nueva.informe).toMatchObject({ id: dos.informeId, version: 2, origen: 'generado', corte: '2027-01-07T18:00:00Z' });
    expect(de(nueva.informe!.contenido.secciones.logros)).toEqual(['Llantas del camión 12 · Resultado: Llegaron las 8 llantas', 'Pagar la factura 123 (ficticia) · Resultado: Pagada']);
    expect(nueva.informe!.contenido.secciones.bloqueos).toEqual([]);
    expect(nueva.informe!.contenido.cifras).toMatchObject({ completadas: 2, bloqueadas: 0 });
    expect(nueva.versiones.map((v) => [v.version, v.origen, v.corte])).toEqual([[2, 'generado', '2027-01-07T18:00:00Z'], [1, 'generado', '2027-01-06T16:00:00Z']]);
    expect(nueva.semanas).toEqual([{ lunes: '2027-01-04', versiones: 2 }]);
    // La versión 1 sigue ahí, idéntica, y se puede volver a leer.
    expect(JSON.stringify(resumen({ version: 1 }).informe)).toBe(primera);
    expect(resumen({ version: 1 }).informe!.id).toBe(uno.informeId);
    expect(codigoDe(() => resumen({ version: 9 }))).toBe('INFORME_NO_ENCONTRADO');

    // Ni siquiera a mano, directo en la base.
    expect(() => b.db.prepare("UPDATE informe SET contenido = '{}' WHERE id = ?").run(uno.informeId)).toThrow('INFORME_INMUTABLE');
    expect(() => b.db.prepare('UPDATE informe SET corte = ? WHERE id = ?').run('2027-01-01T00:00:00Z', uno.informeId)).toThrow('INFORME_INMUTABLE');
    expect(() => b.db.prepare('DELETE FROM informe WHERE id = ?').run(uno.informeId)).toThrow('INFORME_INMUTABLE');
    expect(cuenta('SELECT COUNT(*) FROM informe')).toBe(2);
  });

  it('T93 editar el resumen guarda otra versión con el mismo corte y no cambia ningún dato: ni fichas, ni decisiones, ni avisos, ni su historial', () => {
    const x = semanaDeTrabajo();
    const uno = generar();
    const base = resumen().informe!.contenido.secciones;
    const todo = { logros: base.logros.map((r) => ({ id: r.id, texto: r.texto })), desvios: base.desvios.map((r) => ({ id: r.id, texto: r.texto })),
      bloqueos: base.bloqueos.map((r) => ({ id: r.id, texto: r.texto })), decisiones: base.decisiones.map((r) => ({ id: r.id, texto: r.texto })) };
    const editar = (secciones: unknown, extra: Record<string, unknown> = {}, informeId = uno.informeId) => ord<ResultadoResumen>('editarResumen', { informeId, secciones, ...extra });
    b.reloj.poner('2027-01-08T17:00');
    const antes = fotoDeLosDatos();
    const eventos = cuenta('SELECT COUNT(*) FROM evento');

    // Rechazos: nada se guarda.
    expect(codigoDe(() => editar({ ...todo, logros: [{ id: 'mano:1', texto: '   ' }] }))).toBe('RENGLON_VACIO');
    expect(codigoDe(() => editar({ ...todo, logros: [{ id: 'mano:1', texto: 'x'.repeat(501) }] }))).toBe('RENGLON_LARGO');
    expect(codigoDe(() => editar({ ...todo, bloqueos: [...todo.bloqueos, todo.logros[0]] }))).toBe('RENGLON_REPETIDO');
    expect(codigoDe(() => editar({ ...todo, logros: Array.from({ length: 61 }, (_, n) => ({ id: `mano:${n}`, texto: 'x' })) }))).toBe('DEMASIADOS_RENGLONES');
    expect(codigoDe(() => editar({ ...todo, logros: [{ id: 'mano:1', texto: 'Apunta a una ficha que no existe', fichaNumero: 999 }] }))).toBe('FICHA_DE_RENGLON');
    expect(codigoDe(() => editar({ ...todo, logros: [{ id: 'mano:1', texto: 'Apunta a una ficha que no existe', fichaId: uuid() }] }))).toBe('FICHA_DE_RENGLON');
    expect(codigoDe(() => editar({ ...todo, logros: [{ id: 'mano:1', texto: 'Apunta a una decisión que no existe', decisionId: uuid() }] }))).toBe('DECISION_NO_ENCONTRADA');
    expect(codigoDe(() => editar(todo, {}, uuid()))).toBe('INFORME_NO_ENCONTRADO');
    // Guardar sin haber cambiado nada no crea una versión.
    expect(editar(todo)).toEqual({ informeId: uno.informeId, periodo: '2027-01-04', version: 1, cambio: false });
    expect(editar(todo, { nota: '   ' })).toMatchObject({ version: 1, cambio: false });
    expect([cuenta('SELECT COUNT(*) FROM informe'), cuenta('SELECT COUNT(*) FROM evento')]).toEqual([1, eventos]);

    // La edición: se corrige un logro, se quita lo que no procedió, se sube la decisión y se agregan dos renglones a mano (uno abre la ficha P-004).
    const dos = editar({
      logros: [{ id: todo.logros[0]!.id, texto: '  Llegaron las llantas del camión 12 y ya están montadas ' }, { id: 'mano:a', texto: 'Se revisó la garantía de las baterías', fichaNumero: 4 }],
      desvios: [todo.desvios[0]],
      bloqueos: todo.bloqueos,
      decisiones: [todo.decisiones[1], todo.decisiones[0], { id: 'mano:b', texto: 'Definir quién firma los pagos en vacaciones' }],
    }, { nota: ' Semana corta por inventario. ' });
    expect(dos).toMatchObject({ periodo: '2027-01-04', version: 2, cambio: true });
    expect(dos.informeId).not.toBe(uno.informeId);

    // «Editarlo no cambia los datos»: todas las tablas quedaron idénticas, y el historial de las fichas también.
    expect(fotoDeLosDatos()).toBe(antes);
    expect(cuenta('SELECT COUNT(*) FROM evento')).toBe(eventos + 1);
    expect(cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'informe' AND ficha_id IS NULL")).toBe(2);

    const i = resumen().informe!;
    // Misma foto de los datos (mismo corte), guardada el viernes.
    expect(i).toMatchObject({ id: dos.informeId, version: 2, origen: 'editado', corte: '2027-01-06T16:00:00Z', creadoEn: '2027-01-08T23:00:00Z' });
    expect(i.contenido.nota).toBe('Semana corta por inventario.');
    expect(i.contenido.cifras).toEqual({ completadas: 1, canceladas: 1, vencidas: 1, bloqueadas: 1, porValidar: 1, decisiones: 1 });   // lo contado no se edita
    expect(i.contenido.secciones.logros).toEqual([
      { id: `completada:${x.lograda}`, texto: 'Llegaron las llantas del camión 12 y ya están montadas', fichaId: x.lograda, numero: 1, decisionId: null, de: 'programa', clase: 'completada' },
      { id: 'mano:a', texto: 'Se revisó la garantía de las baterías', fichaId: x.aTiempo, numero: 4, decisionId: null, de: 'mano', clase: null },
    ]);
    expect(i.contenido.secciones.desvios.map((r) => r.clase)).toEqual(['vencida']);
    expect(i.contenido.secciones.decisiones.map((r) => [r.de, r.clase, r.numero, r.decisionId])).toEqual([
      ['programa', 'por_validar', 6, null], ['programa', 'decision', 7, x.d1.decisionId], ['mano', null, null, null],
    ]);
    // La ficha de lo logrado sigue diciendo lo que decía: el texto corregido vive solo en el resumen.
    expect(ficha(x.lograda).ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Llegaron las 8 llantas', version: 2 });
    expect(ficha(x.noProcedio).ficha.estado).toBe('cancelada');                          // quitarla del resumen no la borró ni la reabrió
    // La versión 1 quedó como estaba.
    expect(resumen({ version: 1 }).informe!.contenido.secciones).toEqual(base);
    expect(resumen().versiones.map((v) => [v.version, v.origen])).toEqual([[2, 'editado'], [1, 'generado']]);

    // Siempre se edita la más nueva: partir de la 1 cuando ya existe la 2 se rechaza.
    expect(codigoDe(() => editar({ ...VACIAS, logros: [{ id: 'mano:z', texto: 'Tarde' }] }))).toBe('INFORME_VIEJO');
    // Solo la nota: sin mandar renglones distintos, cambia la nota y es otra versión.
    const actual = { logros: i.contenido.secciones.logros.map((r) => ({ id: r.id, texto: r.texto })), desvios: i.contenido.secciones.desvios.map((r) => ({ id: r.id, texto: r.texto })),
      bloqueos: i.contenido.secciones.bloqueos.map((r) => ({ id: r.id, texto: r.texto })), decisiones: i.contenido.secciones.decisiones.map((r) => ({ id: r.id, texto: r.texto })) };
    expect(editar(actual, {}, dos.informeId)).toMatchObject({ version: 2, cambio: false });            // sin nota en la orden, la nota se conserva
    const tres = editar(actual, { nota: null }, dos.informeId);
    expect(tres).toMatchObject({ version: 3, cambio: true });
    expect(resumen().informe!.contenido).toMatchObject({ nota: null, secciones: i.contenido.secciones });
    expect(resumen().informe!.contenido.secciones.logros[1]).toMatchObject({ fichaId: x.aTiempo, numero: 4 });   // la liga a mano se conserva
    const bit = b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora;
    expect(bit.eventos.filter((e) => e.tipo === 'informe').map((e) => [(e.despues as { accion: string }).accion, (e.despues as { version: number }).version])).toEqual([['editado', 3], ['editado', 2], ['generado', 1]]);
    expect(bit.eventos.find((e) => (e.despues as { version?: number }).version === 2)).toMatchObject({
      antes: { version: 1, renglones: { logros: 1, desvios: 2, bloqueos: 1, decisiones: 2 }, nota: null },
      despues: { renglones: { logros: 2, desvios: 1, bloqueos: 1, decisiones: 3 }, nota: 'Semana corta por inventario.' },
    });
    expect(fotoDeLosDatos()).toBe(antes);

    // Volver a leer los datos después de editar: lo del programa se arma de nuevo (regresa lo quitado y el texto original)
    // y lo escrito a mano se conserva, con la ficha que abre. La nota también (aquí ya se había quitado).
    editar(actual, { nota: 'Pendiente de revisar con Dirección' }, tres.informeId);
    b.reloj.poner('2027-01-09T11:00');
    const cinco = generar();
    expect(cinco).toMatchObject({ version: 5, cambio: true });
    const n = resumen().informe!;
    expect(n).toMatchObject({ origen: 'generado', corte: '2027-01-09T17:00:00Z' });
    expect(n.contenido.nota).toBe('Pendiente de revisar con Dirección');
    expect(de(n.contenido.secciones.logros)).toEqual(['Comprar 8 llantas para el camión 12 · Resultado: Llegaron las 8 llantas', 'Se revisó la garantía de las baterías']);
    expect(n.contenido.secciones.logros[1]).toMatchObject({ id: 'mano:a', de: 'mano', fichaId: x.aTiempo, numero: 4 });
    expect(n.contenido.secciones.desvios.map((r) => r.clase)).toEqual(['vencida', 'vencida', 'cancelada']);      // el sábado 9 ya venció también la del viernes 8
    expect(n.contenido.secciones.decisiones.map((r) => [r.de, r.clase])).toEqual([['programa', 'decision'], ['programa', 'por_validar'], ['mano', null]]);
    expect(de(n.contenido.secciones.decisiones)[0]).toBe('Evaluar la decisión D-001: «Comprar con otro que da 30 días» · Toca desde el vie 8 ene');
    expect(fotoDeLosDatos()).toBe(antes);
  });

  it('T94 cada semana tiene su resumen: lo cerrado cuenta en la semana en que se cerró, de lunes 00:00 a domingo 23:59; una base de antes de F04 contesta sin romperse', () => {
    const domingo = capturar('Inventario de aceites');                                    // P-001
    const lunes = capturar('Pedido de filtros');                                          // P-002
    b.reloj.poner('2027-01-10T23:30');
    ord('completar', { fichaId: domingo, version: 1, resultado: 'Contado' });             // domingo 10, 23:30 de Monterrey: todavía es la primera semana
    b.reloj.poner('2027-01-11T00:10');
    ord('completar', { fichaId: lunes, version: 1 });                                     // lunes 11, 00:10: ya es la segunda
    b.reloj.poner('2027-01-13T09:00');

    const pasada = generar('2027-01-07');                                                 // cualquier día de la semana sirve para decir cuál es
    expect(pasada).toMatchObject({ periodo: '2027-01-04', version: 1 });
    const actual = generar();
    expect(actual).toMatchObject({ periodo: '2027-01-11', version: 1 });
    const p = resumen({ semana: '2027-01-04' }), a = resumen();
    expect(p).toMatchObject({ lunes: '2027-01-04', domingo: '2027-01-10', esActual: false, futura: false });
    expect(a).toMatchObject({ lunes: '2027-01-11', domingo: '2027-01-17', esActual: true });
    expect(de(p.informe!.contenido.secciones.logros)).toEqual(['Inventario de aceites · Resultado: Contado']);
    expect(de(a.informe!.contenido.secciones.logros)).toEqual(['Pedido de filtros']);
    // El resumen de una semana pasada se arma con los datos de hoy: lo dice su corte.
    expect(p.informe!.corte).toBe('2027-01-13T15:00:00Z');
    expect(a.semanas).toEqual([{ lunes: '2027-01-11', versiones: 1 }, { lunes: '2027-01-04', versiones: 1 }]);
    // Volver a leer sin que nada haya cambiado no guarda otra versión idéntica: contesta la que ya está.
    expect(generar('2027-01-04')).toMatchObject({ periodo: '2027-01-04', version: 1, cambio: false, informeId: pasada.informeId });
    expect(resumen({ semana: '2027-01-04' }).versiones).toHaveLength(1);
    // Las versiones se cuentan por semana.
    expect(ord<ResultadoResumen>('editarResumen', { informeId: pasada.informeId, nota: 'Semana de inventario', secciones: { ...VACIAS, logros: p.informe!.contenido.secciones.logros.map((x) => ({ id: x.id, texto: x.texto })) } }))
      .toMatchObject({ periodo: '2027-01-04', version: 2, cambio: true });
    expect(resumen({ semana: '2027-01-04' }).versiones).toHaveLength(2);
    expect(resumen().versiones).toHaveLength(1);
    // Una semana vacía también se puede resumir: queda en ceros.
    const vacia = crearBaseDePrueba();
    try {
      const r = vacia.datos.ordenar('generarResumen' as never, uuid(), {} as never) as ResultadoResumen;
      const v = (vacia.datos.consultas.resumenSemanal({} as never) as ResumenSemanal).informe!;
      expect(v.id).toBe(r.informeId);
      expect(v.contenido).toMatchObject({ secciones: VACIAS, cifras: { completadas: 0, canceladas: 0, vencidas: 0, bloqueadas: 0, porValidar: 0, decisiones: 0 } });
    } finally { vacia.cerrar(); }

    const vieja = crearBaseDePrueba({ hasta: 7 });
    try {
      expect(vieja.datos.consultas.resumenSemanal({} as never)).toMatchObject({ disponible: false, lunes: '2027-01-04', informe: null, versiones: [], semanas: [] });
      expect(codigoDe(() => vieja.datos.ordenar('generarResumen' as never, uuid(), {} as never))).toBe('NO_ENCONTRADA');
      expect(codigoDe(() => vieja.datos.ordenar('editarResumen' as never, uuid(), { informeId: uuid(), secciones: VACIAS } as never))).toBe('INFORME_NO_ENCONTRADO');
    } finally { vieja.cerrar(); }
  });
});
