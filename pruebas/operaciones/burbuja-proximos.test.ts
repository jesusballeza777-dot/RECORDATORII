import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, CentroDeAvisos, Proximos, ResultadoCapturar } from '../../src/compartido/tipos';
import type { Configuracion } from '../../src/dominio/configuracion';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const proximos = () => b.datos.consultas.proximos(undefined) as Proximos;
const conRecordatorio = (texto: string, dia: string, hora: string): string =>
  ord<ResultadoCapturar>('capturar', { texto, origen: 'manual', recordar: { dia, hora } }).fichaId;
const resumen = () => proximos().proximos.map((p) => [p.numero, p.tipo, p.cuando, p.soloDia]);

describe('Burbuja: lo que viene', () => {
  it('B10 junta recordatorios, limites y avisos pospuestos, del mas cercano al mas lejano', () => {
    conRecordatorio('Llamar a Carlos', '2027-01-04', '16:00');                                    // P-001
    const dos = conRecordatorio('Enviar lista\nde precios', '2027-01-04', '09:30');               // P-002
    const tres = ord<ResultadoCapturar>('capturar', { texto: 'Con límite de hora', origen: 'manual' }).fichaId;   // P-003
    ord('fijarLimite', { fichaId: tres, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '12:00' } });
    const cuatro = ord<ResultadoCapturar>('capturar', { texto: 'Con límite de día', origen: 'manual' }).fichaId;  // P-004
    ord('fijarLimite', { fichaId: cuatro, version: 1, limite: { tipo: 'dia', dia: '2027-01-05' } });
    ord('editarFicha', { fichaId: dos, version: 1, campos: { titulo: 'Lista de precios' } });
    expect(resumen()).toEqual([
      [2, 'recordatorio', '2027-01-04T15:30:00Z', false],
      [3, 'limite', '2027-01-04T18:00:00Z', false],
      [1, 'recordatorio', '2027-01-04T22:00:00Z', false],
      [4, 'limite', '2027-01-06T06:00:00Z', true],                  // un dia vence al terminar ese dia (medianoche de Monterrey)
    ]);
    const p = proximos();
    expect(p.proximos[0]).toMatchObject({ texto: 'Lista de precios', version: 2 });               // el titulo manda
    expect(p.proximos[1]!.texto).toBe('Con límite de hora');
    expect(p).toMatchObject({ total: 4, vencidos: 0, paraHoy: 0, hechasHoy: 0, enBandeja: 4, hoy: '2027-01-04', burbuja: { activa: true, mostrarTexto: true } });
  });

  it('B11 lo que ya paso sale de la lista y cuenta como "por atender"; al posponerlo vuelve con su nueva hora', () => {
    const uno = conRecordatorio('Llamar a Carlos', '2027-01-04', '09:00');
    conRecordatorio('Más tarde', '2027-01-04', '17:00');
    const prog = crearProgramador({
      datos: b.datos, mostrar: (a, s) => s.resultado(a.avisoIds, 'enviado'), retirar: () => undefined,
      abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
      textos: { numero: (n) => `P-${n}`, motivos: { revision_exigible: 'x', promesa_incumplida: 'x', limite_vencido: 'x' }, varios: () => 'x', repasoTitulo: 'x', repaso: () => 'x' },
    });
    b.reloj.poner('2027-01-04T09:01');
    prog.revisar();
    expect(resumen()).toEqual([[2, 'recordatorio', '2027-01-04T23:00:00Z', false]]);
    expect(proximos().vencidos).toBe(1);
    const aviso = (b.datos.consultas.avisos(undefined) as CentroDeAvisos).avisos[0]!;
    expect(aviso.fichaId).toBe(uno);
    ord('posponerAviso', { avisoId: aviso.id, hasta: { minutos: 30 } });
    expect(resumen()).toEqual([[1, 'pospuesto', '2027-01-04T15:31:00Z', false], [2, 'recordatorio', '2027-01-04T23:00:00Z', false]]);
    expect(proximos().vencidos).toBe(0);
  });

  it('B12 las fichas cerradas no aparecen; lo de mas de 7 dias tampoco; el total cuenta aunque la lista se corte en 12', () => {
    const cerrada = conRecordatorio('Se va a completar', '2027-01-04', '10:00');
    ord('completar', { fichaId: cerrada, version: 1 });
    conRecordatorio('Dentro de 8 días', '2027-01-12', '10:00');
    conRecordatorio('Justo a los 7 días', '2027-01-11', '08:00');
    expect(resumen()).toEqual([[3, 'recordatorio', '2027-01-11T14:00:00Z', false]]);
    for (let i = 0; i < 14; i++) conRecordatorio(`Pendiente ${i}`, '2027-01-05', `${String(8 + i).padStart(2, '0')}:00`);
    const p = proximos();
    expect(p.proximos).toHaveLength(12);
    expect(p.total).toBe(15);
    expect(p.hechasHoy).toBe(1);
    expect(p.proximos.map((x) => x.cuando)).toEqual([...p.proximos.map((x) => x.cuando)].sort());
  });

  it('B13 "para hoy" cuenta lo planeado para hoy en Lista o En curso', () => {
    const a = ord<ResultadoCapturar>('capturar', { texto: 'Para hoy', origen: 'manual' }).fichaId;
    ord('moverEstado', { fichaId: a, version: 1, destino: 'lista', datos: { siguienteAccion: 'Hacer', planFecha: '2027-01-04' } });
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Para mañana', origen: 'manual' }).fichaId;
    ord('moverEstado', { fichaId: c, version: 1, destino: 'lista', datos: { siguienteAccion: 'Hacer', planFecha: '2027-01-05' } });
    expect(proximos()).toMatchObject({ paraHoy: 1, enBandeja: 0 });
    b.reloj.poner('2027-01-05T08:00');
    expect(proximos()).toMatchObject({ paraHoy: 1, hoy: '2027-01-05' });
  });

  it('B14 la configuracion de la burbuja se guarda, queda en el historial y una base vieja sin ella usa la de fabrica', () => {
    expect((b.datos.consultas.configuracion(undefined) as Configuracion).burbuja).toEqual({ activa: true, mostrarTexto: true });
    ord('guardarConfiguracion', { clave: 'burbuja', valor: { activa: false, mostrarTexto: false } });
    expect(proximos().burbuja).toEqual({ activa: false, mostrarTexto: false });
    expect((b.datos.consultas.bitacora({}) as Bitacora).eventos[0]!.tipo).toBe('configuracion');
    expect(codigoDe(() => ord('guardarConfiguracion', { clave: 'burbuja', valor: { activa: 'si' } }))).toBe('ENTRADA_INVALIDA');
    b.db.prepare("DELETE FROM configuracion WHERE clave = 'burbuja'").run();
    expect(proximos().burbuja).toEqual({ activa: true, mostrarTexto: true });
  });

  it('B15 T16 lo que viene de otro espacio no se mezcla', () => {
    conRecordatorio('Mío', '2027-01-04', '10:00');
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    const ajena = uuid();
    b.db.prepare(`INSERT INTO ficha (id, espacio_id, numero, texto_original, huella_texto, origen, creada_en, actualizada_en, limite_tipo, limite_original, limite_vigente)
      VALUES (?, 'otro', 1, 'Ajena', 'h', 'manual', '2027-01-04T14:00:00Z', '2027-01-04T14:00:00Z', 'dia', '2027-01-05', '2027-01-05')`).run(ajena);
    b.db.prepare("INSERT INTO revision (id, ficha_id, motivo, vence_en, creada_en) VALUES (?, ?, 'manual', '2027-01-04T17:00:00Z', '2027-01-04T14:00:00Z')").run(uuid(), ajena);
    expect(resumen()).toEqual([[1, 'recordatorio', '2027-01-04T16:00:00Z', false]]);
    expect(proximos().enBandeja).toBe(1);
  });
});
