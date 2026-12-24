import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatosDeIndicadores, DetalleFicha, Indicador, ResultadoCapturar, ResultadoEntrega, ResultadoGuardarProveedor, ResultadoSolicitar } from '../../src/compartido/tipos';
import { esquemasDeConsulta } from '../../src/compartido/esquemas';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H05.1 · Indicadores del 15.3 por semana y mes. Aceptación (16.8): cada cifra abre las fichas que la forman.
// T18 (18.2): un periodo sin compromisos dice «sin datos», nunca 0 % ni error. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const indicadores = (entrada?: { tipo?: 'semana' | 'mes'; periodo?: string | null }) => b.datos.consultas.indicadores(entrada as never) as DatosDeIndicadores;
const de = (d: DatosDeIndicadores, clave: string): Indicador => d.indicadores.find((i) => i.clave === clave)!;
/** Como se lee en pantalla: «1 de 3», los puntos base y la cuenta de cada grupo que tiene algo. */
const leer = (i: Indicador) => ({ de: `${i.numerador} de ${i.denominador}`, pb: i.pb, grupos: Object.fromEntries(i.grupos.filter((g) => g.cuenta > 0).map((g) => [g.clave, g.cuenta])) });
const fichasDe = (i: Indicador, grupo: string) => i.grupos.find((g) => g.clave === grupo)!.renglones.map((r) => r.fichaId);
const PORCENTAJES = ['puntualidad', 'promesas', 'aceptacion', 'seguimiento', 'arrastre'];

describe('H05.1 indicadores por semana y mes', () => {
  it('T18 un periodo sin compromisos dice «sin datos» en todos los indicadores: nunca 0 % ni error', () => {
    // Base recién creada: no hay nada.
    for (const tipo of ['semana', 'mes'] as const) {
      const d = indicadores({ tipo });
      expect(d.indicadores.map((i) => i.clave)).toEqual([...PORCENTAJES, 'sin_control']);
      for (const i of d.indicadores) expect(i, i.clave).toMatchObject({ numerador: 0, denominador: 0, pb: null });
      expect(d.indicadores.flatMap((i) => i.grupos.map((g) => g.cuenta)).every((n) => n === 0)).toBe(true);
    }
    // Con trabajo capturado pero sin compromisos (sin límites, sin promesas, sin entregas, sin revisiones, sin resultados del día).
    capturar('Preguntar por el horario del almacén');
    const lista = capturar('Ordenar la carpeta de cotizaciones');
    ord('moverEstado', { fichaId: lista, version: 1, destino: 'lista', datos: { siguienteAccion: 'Empezar por enero', planFecha: '2027-01-05' } });
    const d = indicadores();
    expect(d).toMatchObject({ tipo: 'semana', periodo: '2027-01-04', desde: '2027-01-04', hasta: '2027-01-10', esActual: true, siguiente: null, anterior: '2026-12-28', hoy: '2027-01-04' });
    for (const clave of PORCENTAJES) expect(de(d, clave), clave).toMatchObject({ numerador: 0, denominador: 0, pb: null });
    // «Sin control» sí tiene qué contar: una ficha abierta, con su siguiente acción. Cero aquí es un resultado, no falta de datos.
    expect(leer(de(d, 'sin_control'))).toEqual({ de: '0 de 1', pb: 0, grupos: { con_control: 1, bandeja_hoy: 1 } });
    // Un periodo anterior, vacío: igual, sin datos.
    const antes = indicadores({ tipo: 'mes', periodo: '2026-11' });
    expect(antes).toMatchObject({ tipo: 'mes', periodo: '2026-11', desde: '2026-11-01', hasta: '2026-11-30', esActual: false, siguiente: '2026-12', anterior: '2026-10' });
    for (const clave of PORCENTAJES) expect(de(antes, clave).pb, clave).toBeNull();
    // Lo que no es un periodo, o todavía no empieza, se dice con su código.
    expect(codigoDe(() => indicadores({ tipo: 'semana', periodo: '2027-01-06' }))).toBe('PERIODO_INVALIDO');      // no es lunes
    expect(codigoDe(() => indicadores({ tipo: 'mes', periodo: '2027-13' }))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => indicadores({ tipo: 'mes', periodo: '2027-01-04' }))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => indicadores({ tipo: 'semana', periodo: '2027-01-11' }))).toBe('PERIODO_FUTURO');
    expect(codigoDe(() => indicadores({ tipo: 'mes', periodo: '2027-02' }))).toBe('PERIODO_FUTURO');
    // Un tipo de periodo que no existe no pasa el esquema (el puente lo rechaza antes de llegar aquí).
    expect(esquemasDeConsulta.indicadores.safeParse({ tipo: 'anio' }).success).toBe(false);
    expect(esquemasDeConsulta.indicadores.safeParse({ tipo: 'mes', periodo: '2027-03', otro: 1 }).success).toBe(false);
  });

  it('T116 una semana completa con operaciones de verdad: las seis cifras salen como la cuenta hecha a mano y cada una trae sus fichas', () => {
    // Semana del lunes 1 al domingo 7 de marzo de 2027. La cuenta a mano está junto a cada comprobación.
    b.reloj.poner('2027-03-01T08:00');
    const clasificar = (f: string, accion: string) => ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: accion, planFecha: '2027-03-01' } });
    const limite = (f: string, dia: string, motivo?: string) => ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'dia', dia }, ...(motivo ? { motivo } : {}) });
    const a = capturar('Renovar la póliza de la camioneta 3'), bb = capturar('Enviar comprobante de domicilio'), c = capturar('Pedir estado de cuenta a Llantas Muestra');
    const d = capturar('Cotizar rines nuevos'), e = capturar('Contar las cajas de balatas');
    for (const [f, accion] of [[a, 'Llamar a la aseguradora'], [bb, 'Escanear el recibo'], [c, 'Escribir al contacto'], [e, 'Ir al almacén']] as const) clasificar(f, accion);
    limite(a, '2027-03-02'); limite(bb, '2027-03-03'); limite(c, '2027-03-04'); limite(d, '2027-03-05');
    ord('programarRevision', { fichaId: c, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '10:00' } });
    ord('fijarPrioridades', { fecha: '2027-03-01', fichas: [e, a, bb] });
    // Dos personas a las que se les pide algo.
    const proveedor = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Neumáticos Ejemplo' }).proveedorId;
    const contacto = (nombre: string) => ord<{ contactoId: string }>('guardarContacto', { proveedorId: proveedor, nombre, zona: 'America/Monterrey' }).contactoId;
    const pedir = (texto: string, nombre: string, promesa: { dia: string; hora: string }, revision: { dia: string; hora: string }) => {
      const f = capturar(texto);
      const r = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: 1, personas: [{ contactoId: contacto(nombre), promesa: { cuando: promesa, de: 'mia' } }], queSePide: texto, revision });
      return { f, s: r.solicitudes[0]! };
    };
    b.reloj.poner('2027-03-01T08:30');
    const ana = pedir('Carta de crédito', 'Ana', { dia: '2027-03-02', hora: '10:00' }, { dia: '2027-03-01', hora: '16:00' });
    const beto = pedir('Lista de precios', 'Beto', { dia: '2027-03-03', hora: '10:00' }, { dia: '2027-03-03', hora: '10:05' });
    const porRevisar = (f: string) => detalle(f).solicitudes[0]!.entregas.find((x) => x.resultado === 'por_revisar')!.id;

    // Lunes: el resultado E se logra; a Ana se le da seguimiento el mismo día que tocaba.
    b.reloj.poner('2027-03-01T15:00');
    ord('completar', { fichaId: e, version: version(e), resultado: 'Son 4 cajas' });
    b.reloj.poner('2027-03-01T16:30');
    ord('revisarReloj', {});
    ord('registrarGestion', { fichaId: ana.f, version: version(ana.f), solicitudId: ana.s, medio: 'whatsapp', respuesta: 'acuse', resumen: 'Dice que mañana la manda', revision: { dia: '2027-03-02', hora: '10:05' } });
    // Martes: Ana entrega a tiempo y se acepta; A se completa en su día; D se cancela; E se reabre.
    b.reloj.poner('2027-03-02T09:00');
    ord<ResultadoEntrega>('registrarEntrega', { fichaId: ana.f, version: version(ana.f), solicitudId: ana.s, descripcion: 'Carta firmada' });
    b.reloj.poner('2027-03-02T09:30');
    ord('aceptarEntrega', { fichaId: ana.f, version: version(ana.f), entregaId: porRevisar(ana.f) });
    ord('cancelar', { fichaId: d, version: version(d), motivo: 'El taller ya no los necesita' });
    ord('reabrir', { fichaId: e, version: version(e), motivo: 'Faltó contar una caja', siguienteAccion: 'Contar de nuevo', planFecha: '2027-03-03' });
    b.reloj.poner('2027-03-02T17:00');
    ord('completar', { fichaId: a, version: version(a), resultado: 'Póliza pagada' });
    // Miércoles: la promesa de Beto vence sin entrega; el límite de C se mueve al viernes (el original sigue siendo el jueves).
    b.reloj.poner('2027-03-03T10:30');
    ord('revisarReloj', {});
    limite(c, '2027-03-05', 'El proveedor pidió dos días más');
    // Jueves: B se completa un día tarde; Beto entrega tarde y se le devuelve.
    b.reloj.poner('2027-03-04T10:00');
    ord('completar', { fichaId: bb, version: version(bb), resultado: 'Enviado' });
    b.reloj.poner('2027-03-04T11:00');
    ord('registrarEntrega', { fichaId: beto.f, version: version(beto.f), solicitudId: beto.s, descripcion: 'Lista sin fletes' });
    b.reloj.poner('2027-03-04T12:00');
    ord('devolver', { fichaId: beto.f, version: version(beto.f), entregaId: porRevisar(beto.f), motivo: 'Falta el flete', promesa: { cuando: { dia: '2027-03-05', hora: '10:00' }, de: 'mia' } });

    // Lunes 8, 9:00: la semana ya terminó.
    b.reloj.poner('2027-03-08T09:00');
    ord('revisarReloj', {});
    const semana = indicadores({ tipo: 'semana', periodo: '2027-03-01' });
    expect(semana).toMatchObject({ esActual: false, siguiente: '2027-03-08', hoy: '2027-03-08', corte: '2027-03-08T15:00:00Z' });

    // Puntualidad: A a tiempo; B tarde; C vencida (cuenta su límite original, el jueves); D cancelada, aparte → 1 de 3 = 33.3 %.
    const puntualidad = de(semana, 'puntualidad');
    expect(leer(puntualidad)).toEqual({ de: '1 de 3', pb: 3333, grupos: { a_tiempo: 1, tarde: 1, vencida: 1, cancelada: 1 } });
    expect([fichasDe(puntualidad, 'a_tiempo'), fichasDe(puntualidad, 'tarde'), fichasDe(puntualidad, 'vencida'), fichasDe(puntualidad, 'cancelada')]).toEqual([[a], [bb], [c], [d]]);
    expect(puntualidad.grupos[0]!.renglones[0]).toMatchObject({ numero: 1, titulo: 'Renovar la póliza de la camioneta 3', estado: 'completada', a: '2027-03-02', b: '2027-03-02T23:00:00Z' });
    expect(puntualidad.grupos.find((g) => g.clave === 'vencida')!.renglones[0]).toMatchObject({ a: '2027-03-04', b: null, estado: 'lista' });

    // Promesas: Ana cumplió; Beto no. La segunda promesa de Beto no es «primera» → 1 de 2 = 50.0 %.
    const promesas = de(semana, 'promesas');
    expect(leer(promesas)).toEqual({ de: '1 de 2', pb: 5000, grupos: { cumplida: 1, incumplida: 1 } });
    expect(promesas.grupos[0]!.renglones[0]).toMatchObject({ fichaId: ana.f, contacto: 'Ana', a: '2027-03-02T16:00:00Z', b: '2027-03-02T15:00:00Z' });
    expect(fichasDe(promesas, 'incumplida')).toEqual([beto.f]);

    // Aceptación: la primera entrega de Ana se aceptó; la de Beto se devolvió → 1 de 2 = 50.0 %.
    const aceptacion = de(semana, 'aceptacion');
    expect(leer(aceptacion)).toEqual({ de: '1 de 2', pb: 5000, grupos: { aceptada: 1, devuelta: 1 } });
    expect(aceptacion.grupos.find((g) => g.clave === 'devuelta')!.renglones[0]).toMatchObject({ fichaId: beto.f, contacto: 'Beto', nota: 'Falta el flete', a: '2027-03-04T18:00:00Z' });

    // Seguimiento: la revisión de Ana del lunes se atendió ese día. La de C (miércoles) y la nueva de Beto (viernes) siguen
    // pendientes. La de Beto del miércoles se retiró sola al llegar su entrega: va aparte. La segunda de Ana se resolvió antes
    // de su hora: no cuenta → 1 de 3 = 33.3 %.
    const seguimiento = de(semana, 'seguimiento');
    expect(leer(seguimiento)).toEqual({ de: '1 de 3', pb: 3333, grupos: { mismo_dia: 1, sin_atender: 2, retirada: 1 } });
    expect(fichasDe(seguimiento, 'mismo_dia')).toEqual([ana.f]);
    expect(fichasDe(seguimiento, 'sin_atender')).toEqual([c, beto.f]);
    expect(fichasDe(seguimiento, 'retirada')).toEqual([beto.f]);

    // Arrastre: el lunes se fijaron E, A y B. E se cerró ese día (reabrirlo el martes no lo cambia); A y B seguían abiertos → 2 de 3 = 66.7 %.
    const arrastre = de(semana, 'arrastre');
    expect(leer(arrastre)).toEqual({ de: '2 de 3', pb: 6667, grupos: { siguio_abierto: 2, cerrado: 1 } });
    expect([fichasDe(arrastre, 'cerrado'), fichasDe(arrastre, 'siguio_abierto')]).toEqual([[e], [a, bb]]);

    // Sin control (foto del lunes 8): abiertas C, E, la de Ana y la de Beto. La de Ana quedó esperando su cierre sin siguiente
    // acción, sin revisión y sin aviso → 1 de 4.
    const sinControl = de(semana, 'sin_control');
    expect(leer(sinControl)).toEqual({ de: '1 de 4', pb: 2500, grupos: { sin_control: 1, con_control: 3 } });
    expect(fichasDe(sinControl, 'sin_control')).toEqual([ana.f]);
    expect(sinControl.grupos[0]!.renglones[0]).toMatchObject({ dias: 7 });

    // El mes de marzo da las mismas cuentas; febrero no tiene nada: «sin datos».
    const marzo = indicadores({ tipo: 'mes', periodo: '2027-03' });
    expect(marzo.indicadores.map(leer)).toEqual(semana.indicadores.map(leer));
    const febrero = indicadores({ tipo: 'mes', periodo: '2027-02' });
    for (const clave of PORCENTAJES) expect(de(febrero, clave), clave).toMatchObject({ denominador: 0, pb: null });
    expect(leer(de(febrero, 'sin_control'))).toEqual(leer(sinControl));     // la foto de hoy no depende del periodo

    // La semana que empieza (lunes 8): nada decidido todavía.
    const actual = indicadores();
    expect(actual).toMatchObject({ periodo: '2027-03-08', esActual: true, siguiente: null });
    for (const clave of PORCENTAJES) expect(de(actual, clave).pb, clave).toBeNull();
    // Consultar no escribe nada.
    const eventos = b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get();
    indicadores({ tipo: 'mes', periodo: '2027-03' });
    expect(b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get()).toBe(eventos);
  });

  it('T117 a media semana lo que todavía no se decide va aparte y no baja el porcentaje', () => {
    b.reloj.poner('2027-03-01T08:00');
    const con = (texto: string, dia: string) => {
      const f = capturar(texto);
      ord('fijarLimite', { fichaId: f, version: 1, limite: { tipo: 'dia', dia } });
      return f;
    };
    const hecha = con('Pagar la tenencia', '2027-03-02'), deHoy = con('Mandar el reporte semanal', '2027-03-03'), adelantada = con('Renovar el dominio', '2027-03-05'), atrasada = con('Firmar el contrato', '2027-03-01');
    b.reloj.poner('2027-03-02T10:00');
    ord('completar', { fichaId: hecha, version: version(hecha) });
    ord('completar', { fichaId: adelantada, version: version(adelantada) });
    ord('programarRevision', { fichaId: deHoy, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '10:00' } });
    ord('programarRevision', { fichaId: atrasada, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '16:00' } });
    // Miércoles 3, 12:00 (caso 1B de docs/CASOS-F05.md).
    b.reloj.poner('2027-03-03T12:00');
    const d = indicadores();
    expect(d).toMatchObject({ periodo: '2027-03-01', esActual: true });
    const puntualidad = de(d, 'puntualidad');
    expect(leer(puntualidad)).toEqual({ de: '2 de 3', pb: 6667, grupos: { a_tiempo: 2, vencida: 1, en_plazo: 1 } });
    expect([fichasDe(puntualidad, 'en_plazo'), fichasDe(puntualidad, 'vencida')]).toEqual([[deHoy], [atrasada]]);
    // La revisión de las 10:00 ya es exigible y hoy todavía se puede atender: aparte. La de las 16:00 aún no llega: no aparece.
    expect(leer(de(d, 'seguimiento'))).toEqual({ de: '0 de 0', pb: null, grupos: { toca_hoy: 1 } });
    // Al día siguiente, sin haberla atendido, ya cuenta en contra; y la ficha del miércoles ya venció.
    b.reloj.poner('2027-03-04T09:00');
    const jueves = indicadores();
    expect(leer(de(jueves, 'seguimiento'))).toEqual({ de: '0 de 2', pb: 0, grupos: { sin_atender: 2 } });
    expect(leer(de(jueves, 'puntualidad'))).toEqual({ de: '2 de 4', pb: 5000, grupos: { a_tiempo: 2, vencida: 2 } });
  });
});
