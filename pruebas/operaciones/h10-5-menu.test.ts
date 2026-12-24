import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONFIGURACION_INICIAL, type Configuracion } from '../../src/dominio/configuracion';
import { codigoDe, contar, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });
const guardar = (ocultas: unknown) => b.datos.ordenar('guardarConfiguracion', uuid(), { clave: 'menu', valor: { ocultas } } as never);
const leer = () => (b.datos.consultas.configuracion(undefined) as Configuracion).menu;
/** Cuántos renglones tiene cada tabla, menos las tres que un cambio de configuración sí toca: la configuración, su evento y la orden recibida. */
const cuentas = () => {
  const tablas = b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
  return Object.fromEntries(tablas.filter((t) => !SE_TOCAN.includes(t)).map((t) => [t, contar(b.db, `SELECT COUNT(*) AS n FROM "${t}"`)]));
};
const SE_TOCAN = ['configuracion', 'evento', 'operacion'];

describe('H10.5 Decidir qué quitar: el menú', () => {
  it('T266 un programa que ya estaba instalado (sin nada guardado sobre el menú) enseña todas las pantallas', () => {
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM configuracion WHERE clave = 'menu'")).toBe(0);
    expect(leer()).toEqual({ ocultas: [] });
    expect(CONFIGURACION_INICIAL.menu).toEqual({ ocultas: [] });
  });

  it('T267 ocultar pantallas se guarda por la puerta única, queda en el historial, no borra ningún dato y se deshace', () => {
    b.datos.ordenar('capturar', uuid(), { texto: 'Pedir estado de cuenta a Frenos del Bajío', origen: 'manual' } as never);
    const antes = cuentas();
    guardar(['credito', 'piloto']);
    expect(leer()).toEqual({ ocultas: ['credito', 'piloto'] });
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(1);
    expect(cuentas()).toEqual(antes);
    guardar([]);
    expect(leer()).toEqual({ ocultas: [] });
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(2);       // el historial guarda las dos decisiones
    expect(cuentas()).toEqual(antes);
  });

  it('T268 no se pueden ocultar Hoy, Avisos, Bandeja, Pendientes, Bitácora, Configuración ni Diagnóstico; ni pantallas repetidas o inventadas', () => {
    for (const fija of ['hoy', 'avisos', 'bandeja', 'abiertas', 'bitacora', 'configuracion', 'diagnostico']) {
      expect(codigoDe(() => guardar([fija]))).toBe('ENTRADA_INVALIDA');
    }
    expect(codigoDe(() => guardar(['credito', 'credito']))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => guardar(['inventada']))).toBe('ENTRADA_INVALIDA');
    expect(leer()).toEqual({ ocultas: [] });
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(0);
    // Un valor dañado en la base (escrito por fuera) no rompe el menú: vuelve el inicial.
    b.db.prepare("INSERT INTO configuracion (espacio_id, clave, valor) SELECT id, 'menu', '{\"ocultas\":[\"hoy\"]}' FROM espacio LIMIT 1").run();
    expect(leer()).toEqual({ ocultas: [] });
  });
});
