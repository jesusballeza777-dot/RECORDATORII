import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  AvanceDeProveedores, DatosDeIndicadores, DatosDeTiempo, DetalleFicha, Indicador, ListaDeFichas, ResultadoCapturar, ResultadoGuardarProveedor,
  ResultadoSolicitar, ResultadoValoracion, TiempoDeFicha, ValoracionDeFicha,
} from '../../src/compartido/tipos';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H05.5 · Casos de cálculo hechos a mano y comparados. Aceptación (16.8): coinciden todos, incluido «sin datos».
// Puerta de salida de F05: diez cifras reproducidas a mano. La cuenta está en docs/CASOS-F05.md, sección 10
// («Una semana de Compras»): aquí se hace la misma semana con operaciones de verdad, en UNA sola base. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const indicadores = (entrada?: { tipo?: 'semana' | 'mes'; periodo?: string | null }) => b.datos.consultas.indicadores(entrada as never) as DatosDeIndicadores;
const de = (d: DatosDeIndicadores, clave: string): Indicador => d.indicadores.find((i) => i.clave === clave)!;
const avance = () => b.datos.consultas.avanceDeProveedores(undefined as never) as AvanceDeProveedores;
const tiempo = (dia?: string) => b.datos.consultas.tiempo((dia ? { dia } : undefined) as never) as DatosDeTiempo;
const abiertas = () => b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas;
const valoracion = (fichaId: string) => b.datos.consultas.valoracion({ fichaId } as never) as ValoracionDeFicha;
const fichasDe = (i: Indicador, grupo: string) => i.grupos.find((g) => g.clave === grupo)!.renglones.map((r) => r.fichaId);

/** La semana del 1 al 7 de marzo de 2027 y el lunes 8, día por día, como está escrita en docs/CASOS-F05.md (sección 10). */
function unaSemanaDeCompras() {
  b.reloj.poner('2027-03-01T08:00');
  const clasificar = (f: string, accion: string) => ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: accion, planFecha: '2027-03-01' } });
  const limite = (f: string, dia: string, motivo?: string) => ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'dia', dia }, ...(motivo ? { motivo } : {}) });
  const etapa = (proveedorId: string, clave: string, situacion: string, extra: object = {}) => ord('resolverEtapa', { proveedorId, etapa: clave, situacion, ...extra });
  const a = capturar('Renovar la póliza de la camioneta 3'), bb = capturar('Enviar comprobante de domicilio'), c = capturar('Pedir estado de cuenta a Llantas Muestra');
  const d = capturar('Cotizar rines nuevos'), e = capturar('Contar las cajas de balatas');
  for (const [f, accion] of [[a, 'Llamar a la aseguradora'], [bb, 'Escanear el recibo'], [c, 'Escribir al contacto'], [e, 'Ir al almacén']] as const) clasificar(f, accion);
  limite(a, '2027-03-02'); limite(bb, '2027-03-03'); limite(c, '2027-03-04'); limite(d, '2027-03-05');
  ord('programarRevision', { fichaId: c, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '10:00' } });
  ord('fijarPrioridades', { fecha: '2027-03-01', fichas: [e, a, bb] });
  const proveedor = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Neumáticos Ejemplo' }).proveedorId;
  const contacto = (nombre: string) => ord<{ contactoId: string }>('guardarContacto', { proveedorId: proveedor, nombre, zona: 'America/Monterrey' }).contactoId;
  const pedir = (texto: string, nombre: string, promesa: { dia: string; hora: string }, revision: { dia: string; hora: string }) => {
    const f = capturar(texto);
    const r = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: 1, personas: [{ contactoId: contacto(nombre), promesa: { cuando: promesa, de: 'mia' } }], queSePide: texto, revision });
    return { f, s: r.solicitudes[0]! };
  };
  const porRevisar = (f: string) => detalle(f).solicitudes[0]!.entregas.find((x) => x.resultado === 'por_revisar')!.id;
  // Lunes 1
  b.reloj.poner('2027-03-01T08:30');
  const ana = pedir('Carta de crédito', 'Ana', { dia: '2027-03-02', hora: '10:00' }, { dia: '2027-03-01', hora: '16:00' });
  const beto = pedir('Lista de precios', 'Beto', { dia: '2027-03-03', hora: '10:00' }, { dia: '2027-03-03', hora: '10:05' });
  b.reloj.poner('2027-03-01T10:00');
  etapa(proveedor, 'acercamiento', 'en_negociacion');
  b.reloj.poner('2027-03-01T15:00');
  ord('completar', { fichaId: e, version: version(e), resultado: 'Son 4 cajas' });
  b.reloj.poner('2027-03-01T16:30');
  ord('revisarReloj', {});
  ord('registrarGestion', { fichaId: ana.f, version: version(ana.f), solicitudId: ana.s, medio: 'whatsapp', respuesta: 'acuse', resumen: 'Dice que mañana la manda', revision: { dia: '2027-03-02', hora: '10:05' } });
  // Martes 2
  b.reloj.poner('2027-03-02T09:00');
  ord('registrarEntrega', { fichaId: ana.f, version: version(ana.f), solicitudId: ana.s, descripcion: 'Carta firmada' });
  b.reloj.poner('2027-03-02T09:30');
  ord('aceptarEntrega', { fichaId: ana.f, version: version(ana.f), entregaId: porRevisar(ana.f) });
  ord('cancelar', { fichaId: d, version: version(d), motivo: 'El taller ya no los necesita' });
  ord('reabrir', { fichaId: e, version: version(e), motivo: 'Faltó contar una caja', siguienteAccion: 'Contar de nuevo', planFecha: '2027-03-03' });
  b.reloj.poner('2027-03-02T17:00');
  ord('completar', { fichaId: a, version: version(a), resultado: 'Póliza pagada' });
  // Miércoles 3
  b.reloj.poner('2027-03-03T10:30');
  ord('revisarReloj', {});
  limite(c, '2027-03-05', 'El proveedor pidió dos días más');
  b.reloj.poner('2027-03-03T12:00');
  etapa(proveedor, 'acercamiento', 'detenida', { motivo: 'No contestan' });
  // Jueves 4
  b.reloj.poner('2027-03-04T10:00');
  ord('completar', { fichaId: bb, version: version(bb), resultado: 'Enviado' });
  b.reloj.poner('2027-03-04T11:00');
  ord('registrarEntrega', { fichaId: beto.f, version: version(beto.f), solicitudId: beto.s, descripcion: 'Lista sin fletes' });
  b.reloj.poner('2027-03-04T12:00');
  ord('devolver', { fichaId: beto.f, version: version(beto.f), entregaId: porRevisar(beto.f), motivo: 'Falta el flete', promesa: { cuando: { dia: '2027-03-05', hora: '10:00' }, de: 'mia' } });
  // Viernes 5
  b.reloj.poner('2027-03-05T09:00');
  etapa(proveedor, 'acercamiento', 'en_negociacion');
  // Lunes 8: la Agenda del día, el tiempo que de verdad se usó y el puntaje.
  b.reloj.poner('2027-03-08T08:30');
  ord('revisarReloj', {});
  ord('moverBloque', { tipo: 'trabajo', fichaId: c, fecha: '2027-03-08', inicio: '09:00', fin: '11:00' });
  ord('moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: '2027-03-08', inicio: '12:00', fin: '12:30' });
  b.reloj.poner('2027-03-08T14:10');
  ord('anotarTiempo', { dia: '2027-03-08', desde: '09:00', hasta: '10:30', categoria: 'trabajo', fichaId: c });
  ord('anotarTiempo', { dia: '2027-03-08', desde: '10:00', hasta: '11:00', categoria: 'reunion' });
  ord('anotarTiempo', { dia: '2027-03-08', desde: '13:00', hasta: '13:45', categoria: 'trabajo', fichaId: c });
  ord('anotarTiempo', { dia: '2027-03-08', desde: '13:30', hasta: '14:00', categoria: 'imprevisto', fichaId: e });
  ord('guardarConfiguracion', { clave: 'puntaje', valor: { activo: true } });
  ord<ResultadoValoracion>('valorarFicha', { fichaId: c, version: 0, valores: { impacto: 5, urgencia: 4, economico: 3, riesgo: 5, libera: 4, directivo: 5 } });
  ord('valorarFicha', { fichaId: e, version: 0, valores: { impacto: 3, urgencia: 3, economico: 3, riesgo: 3, libera: 3, directivo: null } });
  return { a, bb, c, d, e, ana: ana.f, beto: beto.f, proveedor };
}

describe('H05.5 casos hechos a mano y comparados · puerta de salida de F05', () => {
  it('T140 una semana de Compras en una sola base: las diez cifras salen como la cuenta hecha a mano, y cada una trae lo que la forma', () => {
    const s = unaSemanaDeCompras();
    const semana = indicadores({ tipo: 'semana', periodo: '2027-03-01' });
    expect(semana).toMatchObject({ desde: '2027-03-01', hasta: '2027-03-07', hoy: '2027-03-08', esActual: false });
    const cifra = (clave: string) => { const i = de(semana, clave); return [i.numerador, i.denominador, i.pb]; };

    // 1 · Puntualidad interna: A a tiempo; B tarde; C vencida; D cancelada, aparte → 1 de 3 = 33.3 %.
    expect(cifra('puntualidad')).toEqual([1, 3, 3333]);
    expect([fichasDe(de(semana, 'puntualidad'), 'a_tiempo'), fichasDe(de(semana, 'puntualidad'), 'tarde'), fichasDe(de(semana, 'puntualidad'), 'vencida')]).toEqual([[s.a], [s.bb], [s.c]]);
    // 2 · Promesas cumplidas: Ana sí, Beto no → 1 de 2 = 50.0 %.
    expect(cifra('promesas')).toEqual([1, 2, 5000]);
    expect([fichasDe(de(semana, 'promesas'), 'cumplida'), fichasDe(de(semana, 'promesas'), 'incumplida')]).toEqual([[s.ana], [s.beto]]);
    // 3 · Aceptación a la primera: la de Ana se aceptó, la de Beto se devolvió → 1 de 2 = 50.0 %.
    expect(cifra('aceptacion')).toEqual([1, 2, 5000]);
    expect([fichasDe(de(semana, 'aceptacion'), 'aceptada'), fichasDe(de(semana, 'aceptacion'), 'devuelta')]).toEqual([[s.ana], [s.beto]]);
    // 4 · Seguimiento oportuno: una atendida el mismo día; dos sin atender; una retirada, aparte → 1 de 3 = 33.3 %.
    expect(cifra('seguimiento')).toEqual([1, 3, 3333]);
    expect([fichasDe(de(semana, 'seguimiento'), 'mismo_dia'), fichasDe(de(semana, 'seguimiento'), 'sin_atender')]).toEqual([[s.ana], [s.c, s.beto]]);
    // 5 · Arrastre: de E, A y B, el lunes solo se cerró E → 2 de 3 = 66.7 %.
    expect(cifra('arrastre')).toEqual([2, 3, 6667]);
    expect([fichasDe(de(semana, 'arrastre'), 'cerrado'), fichasDe(de(semana, 'arrastre'), 'siguio_abierto')]).toEqual([[s.e], [s.a, s.bb]]);
    // 6 · Sin control (foto del lunes 8): abiertas C, E, la de Ana y la de Beto; solo la de Ana no tiene acción, revisión ni aviso → 1 de 4.
    expect(cifra('sin_control')).toEqual([1, 4, 2500]);
    expect(fichasDe(de(semana, 'sin_control'), 'sin_control')).toEqual([s.ana]);

    // 7 · Avance del proveedor, etapa Acercamiento: en negociación del 1 al 3 (2 días), detenida del 3 al 5 (2 días) y otra vez en
    //     negociación del 5 al 8 (3 días). Detenida 2 días en total; 7 días de alta = 2 + 2 + 3.
    const pv = avance().proveedores.find((p) => p.proveedorId === s.proveedor)!;
    const acercamiento = pv.etapas.find((x) => x.etapa === 'acercamiento')!;
    expect(pv).toMatchObject({ nombre: 'Neumáticos Ejemplo', alta: '2027-03-01', diasDeAlta: 7 });
    expect(acercamiento).toMatchObject({ situacion: 'en_negociacion', desde: '2027-03-05', diasEnLaActual: 3, cambios: 3 });
    expect(acercamiento.dias).toMatchObject({ detenida: 2, en_negociacion: 5, lograda: 0 });
    expect(Object.values(acercamiento.dias).reduce((x, y) => x + y, 0)).toBe(7);
    expect(avance().resumen.find((r) => r.etapa === 'acercamiento')).toMatchObject({ logradas: 0, aplican: 1, pb: 0, detenidaMasVieja: null });

    // 8 · Tiempo real del lunes 8: 90 + 60 + 45 + 30 = 225 de suma simple; se enciman 30 + 15 = 45 → 180 min (3 h).
    const t = tiempo();
    expect(t).toMatchObject({ dia: '2027-03-08', brutoMin: 225, traslapeMin: 45, realMin: 180 });
    // 9 · Planeado contra real: 120 + 30 = 150 planeados → 180 − 150 = 30 min más.
    expect(t).toMatchObject({ planeadoMin: 150, diferenciaMin: 30 });
    expect(t.comparacion.map((r) => [r.ficha?.id ?? r.categoria, r.planeadoMin, r.realMin, r.diferenciaMin])).toEqual([[s.c, 120, 135, 15], [s.e, null, 30, null], ['reunion', 30, 60, 30]]);
    expect((b.datos.consultas.tiempoDeFicha({ fichaId: s.c } as never) as TiempoDeFicha).realMin).toBe(135);

    // 10 · Puntaje de C: 30 + 16 + 9 + 15 + 8 + 10 = 88. A E le falta un valor: «sin calificar», y va después, por fecha.
    expect(valoracion(s.c)).toMatchObject({ puntos: 88, puestos: 6 });
    expect(valoracion(s.c).desglose.map((x) => x.puntos)).toEqual([30, 16, 9, 15, 8, 10]);
    expect(valoracion(s.e)).toMatchObject({ puntos: null, puestos: 5 });
    const l = abiertas();
    expect(l.puntaje!.orden[0]).toBe(s.c);
    expect(l.puntaje!.orden.slice(1)).toEqual(l.fichas.map((f) => f.id).filter((id) => id !== s.c));   // los demás, en su orden por fecha

    // El mes de marzo da los mismos seis indicadores, y mirar todo esto no escribió nada.
    const marzo = indicadores({ tipo: 'mes', periodo: '2027-03' });
    expect(marzo.indicadores.map((i) => [i.clave, i.numerador, i.denominador, i.pb])).toEqual(semana.indicadores.map((i) => [i.clave, i.numerador, i.denominador, i.pb]));
    const eventos = b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get();
    indicadores(); avance(); tiempo(); abiertas(); valoracion(s.c);
    expect(b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get()).toBe(eventos);
  });

  it('T141 sin datos: en una base recién creada las diez cifras dicen «sin datos», nunca 0 ni error', () => {
    b.reloj.poner('2027-03-08T09:00');
    // 1 a 6 · Los seis indicadores, por semana y por mes.
    for (const tipo of ['semana', 'mes'] as const) {
      for (const i of indicadores({ tipo }).indicadores) expect(i, `${tipo} ${i.clave}`).toMatchObject({ numerador: 0, denominador: 0, pb: null });
    }
    // 7 · Avance de proveedores: sin proveedores, las seis etapas sin a quién aplicarle.
    const av = avance();
    expect(av.proveedores).toEqual([]);
    for (const r of av.resumen) expect(r, r.etapa).toMatchObject({ logradas: 0, aplican: 0, pb: null, detenidaMasVieja: null });
    // 8 y 9 · Tiempo: sin tramos no hay tiempo real, ni plan, ni diferencia.
    expect(tiempo()).toMatchObject({ realMin: null, planeadoMin: null, diferenciaMin: null, brutoMin: 0, traslapeMin: 0, tramos: [], comparacion: [] });
    // 10 · Puntaje: apagado no existe; encendido y sin valores, «sin calificar».
    const f = capturar('Pendiente de muestra');
    ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Empezar', planFecha: '2027-03-09' } });
    expect(abiertas().puntaje).toBeNull();
    expect(valoracion(f)).toMatchObject({ activo: false, puntos: null });
    ord('guardarConfiguracion', { clave: 'puntaje', valor: { activo: true } });
    expect(valoracion(f)).toMatchObject({ activo: true, puntos: null, puestos: 0 });
    expect(abiertas().puntaje).toEqual({ deFicha: { [f]: { puntos: null, puestos: 0 } }, orden: [f] });
    // Con plan y sin registro tampoco hay diferencia (no se inventa un «0 min»).
    ord('moverBloque', { tipo: 'trabajo', fichaId: f, fecha: '2027-03-08', inicio: '10:00', fin: '11:00' });
    expect(tiempo()).toMatchObject({ realMin: null, planeadoMin: 60, diferenciaMin: null });
  });
});
