import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONFIGURACION_INICIAL, type Configuracion } from '../../src/dominio/configuracion';
import { codigoDe, contar, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });
const guardar = (entrada: unknown, id = uuid()) => b.datos.ordenar('guardarConfiguracion', id, entrada as never);
const leer = () => b.datos.consultas.configuracion(undefined) as Configuracion;

describe('H01.10 guardarConfiguracion', () => {
  it('sin guardar nada, la configuracion es la inicial del documento', () => {
    expect(leer()).toEqual(CONFIGURACION_INICIAL);
  });

  it('guarda una clave sin tocar las demas y deja el cambio en el historial', () => {
    const jornada = { dias: [1, 2, 3, 4, 5, 6], inicio: '08:00', fin: '17:00', reservaMin: 30, inhabiles: ['2027-02-01'] };
    guardar({ clave: 'jornada', valor: jornada });
    expect(leer()).toEqual({ ...CONFIGURACION_INICIAL, jornada });
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(1);
  });

  it('repetir la misma orden no escribe dos veces (R01)', () => {
    const id = uuid();
    const valor = { ...CONFIGURACION_INICIAL.avisos, mostrarTitulo: true };
    guardar({ clave: 'avisos', valor }, id);
    guardar({ clave: 'avisos', valor }, id);
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(1);
  });

  it('un dia inhabil que no existe responde FECHA_INVALIDA y no guarda', () => {
    expect(codigoDe(() => guardar({ clave: 'jornada', valor: { ...CONFIGURACION_INICIAL.jornada, inhabiles: ['2027-02-30'] } }))).toBe('FECHA_INVALIDA');
    expect(leer().jornada.inhabiles).toEqual([]);
  });

  it('rechaza claves desconocidas y valores con campos de mas', () => {
    expect(codigoDe(() => guardar({ clave: 'secreta', valor: {} }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => guardar({ clave: 'respaldo', valor: { carpeta: null, frase: 'no va aqui' } }))).toBe('ENTRADA_INVALIDA');
  });

  it('un valor guardado que ya no pasa su esquema se ignora y vuelve el inicial', () => {
    guardar({ clave: 'avisos', valor: { ...CONFIGURACION_INICIAL.avisos, repasoManana: false } });
    expect(leer().avisos.repasoManana).toBe(false);
    // Simula un valor de una version futura o dañado, escrito por fuera de las operaciones.
    b.db.prepare("UPDATE configuracion SET valor = '{\"otro\":1}' WHERE clave = 'avisos'").run();
    expect(leer().avisos).toEqual(CONFIGURACION_INICIAL.avisos);
  });
});
