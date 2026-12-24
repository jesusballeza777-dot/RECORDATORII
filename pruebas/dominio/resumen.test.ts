import { describe, expect, it } from 'vitest';
import { lunesDe } from '../../src/dominio/fechas';
import {
  MAX_RENGLONES, aplicarEdicion, conLoEscritoAMano, cuentaDeRenglones, faltaEnResumen, mismaLectura, mismoResumen, notaLimpia, repartir, seccionesVacias, semanaQueContiene,
  type ClaseDeRenglon, type RenglonDeResumen, type SeccionesEditadas,
} from '../../src/dominio/resumen';

// H04.6 · Resumen semanal editable. Reglas puras: sin base, sin pantalla y sin reloj. Datos ficticios.
const r = (clase: ClaseDeRenglon, n: number): RenglonDeResumen =>
  ({ id: `${clase}:f${n}`, texto: `Ficha ${n}`, fichaId: `f${n}`, numero: n, decisionId: clase === 'decision' ? `d${n}` : null, de: 'programa', clase });
const editadas = (x: Partial<SeccionesEditadas>): SeccionesEditadas => ({ logros: [], desvios: [], bloqueos: [], decisiones: [], ...x });

describe('H04.6 reglas del resumen semanal', () => {
  it('T89 la semana va de lunes a domingo, también al cambiar de año; cada renglón del programa cae en su parte, en orden y hasta el tope', () => {
    expect(semanaQueContiene('2027-01-04')).toEqual({ lunes: '2027-01-04', domingo: '2027-01-10' });   // lunes
    expect(semanaQueContiene('2027-01-10')).toEqual({ lunes: '2027-01-04', domingo: '2027-01-10' });   // domingo
    expect(semanaQueContiene('2027-01-11')).toEqual({ lunes: '2027-01-11', domingo: '2027-01-17' });
    expect(semanaQueContiene('2027-01-01')).toEqual({ lunes: '2026-12-28', domingo: '2027-01-03' });   // viernes: la semana empezó el año anterior
    expect(semanaQueContiene('2028-02-29')).toEqual({ lunes: '2028-02-28', domingo: '2028-03-05' });   // año bisiesto
    expect(lunesDe('2027-04-08')).toBe('2027-04-05');
    expect(() => semanaQueContiene('2027-02-30')).toThrow('FECHA_INVALIDA');

    const s = repartir([r('completada', 1), r('vencida', 2), r('cancelada', 3), r('bloqueada', 4), r('decision', 5), r('por_validar', 6), r('completada', 7)]);
    expect(s.logros.map((x) => x.numero)).toEqual([1, 7]);
    expect(s.desvios.map((x) => x.numero)).toEqual([2, 3]);
    expect(s.bloqueos.map((x) => x.numero)).toEqual([4]);
    expect(s.decisiones.map((x) => x.numero)).toEqual([5, 6]);
    expect(cuentaDeRenglones(s)).toEqual({ logros: 2, desvios: 2, bloqueos: 1, decisiones: 2 });
    // Un renglón sin clase (escrito a mano) no lo reparte el programa.
    expect(repartir([{ ...r('completada', 1), clase: null, de: 'mano' }])).toEqual(seccionesVacias());
    // El tope: lo que no cabe no entra (las cifras, que se guardan aparte, dicen el total).
    const muchos = repartir(Array.from({ length: MAX_RENGLONES + 5 }, (_, n) => r('completada', n + 1)));
    expect(muchos.logros).toHaveLength(MAX_RENGLONES);
    expect(muchos.logros.at(-1)!.numero).toBe(MAX_RENGLONES);
  });

  it('T90 editar: lo que falta se dice por su código; un renglón conserva quién lo puso, uno nuevo es «a mano» y la pantalla no lo puede disfrazar', () => {
    expect(faltaEnResumen(editadas({ logros: [{ id: 'a', texto: 'Bien' }] }))).toEqual([]);
    expect(faltaEnResumen(editadas({ logros: [{ id: 'a', texto: '   ' }] }))).toEqual(['RENGLON_VACIO']);
    expect(faltaEnResumen(editadas({ desvios: [{ id: 'a', texto: 'x'.repeat(501) }] }))).toEqual(['RENGLON_LARGO']);
    expect(faltaEnResumen(editadas({ desvios: [{ id: 'a', texto: ` ${'x'.repeat(500)} ` }] }))).toEqual([]);       // se mide ya sin espacios
    expect(faltaEnResumen(editadas({ logros: [{ id: 'a', texto: 'Uno' }], bloqueos: [{ id: 'a', texto: 'Otra vez' }] }))).toEqual(['RENGLON_REPETIDO']);
    expect(faltaEnResumen(editadas({ decisiones: Array.from({ length: MAX_RENGLONES + 1 }, (_, n) => ({ id: `m${n}`, texto: 'x' })) }))).toEqual(['DEMASIADOS_RENGLONES']);
    expect(faltaEnResumen(editadas({ decisiones: Array.from({ length: MAX_RENGLONES }, (_, n) => ({ id: `m${n}`, texto: 'x' })) }))).toEqual([]);

    const base = repartir([r('completada', 1), r('completada', 2), r('decision', 5)]);
    const numeroDe = (id: string): number => ({ f1: 1, f2: 2, f5: 5, f9: 9 })[id]!;
    const nuevas = aplicarEdicion(base, editadas({
      // Se invierte el orden, se corrige un texto y se agrega uno a mano que apunta a la ficha 9.
      logros: [{ id: 'completada:f2', texto: '  Llegaron las llantas  ' }, { id: 'completada:f1', texto: 'Ficha 1' }, { id: 'mano:1', texto: 'Se firmó el contrato', fichaId: 'f9' }],
      // Un renglón del programa movido de parte sigue siendo del programa, con su ficha y su decisión.
      bloqueos: [{ id: 'decision:f5', texto: 'Evaluar la decisión' }],
      decisiones: [{ id: 'mano:2', texto: 'Pedir permiso para el pago' }],
    }), numeroDe);
    expect(nuevas.logros).toEqual([
      { id: 'completada:f2', texto: 'Llegaron las llantas', fichaId: 'f2', numero: 2, decisionId: null, de: 'programa', clase: 'completada' },
      { id: 'completada:f1', texto: 'Ficha 1', fichaId: 'f1', numero: 1, decisionId: null, de: 'programa', clase: 'completada' },
      { id: 'mano:1', texto: 'Se firmó el contrato', fichaId: 'f9', numero: 9, decisionId: null, de: 'mano', clase: null },
    ]);
    expect(nuevas.bloqueos).toEqual([{ id: 'decision:f5', texto: 'Evaluar la decisión', fichaId: 'f5', numero: 5, decisionId: 'd5', de: 'programa', clase: 'decision' }]);
    expect(nuevas.decisiones).toEqual([{ id: 'mano:2', texto: 'Pedir permiso para el pago', fichaId: null, numero: null, decisionId: null, de: 'mano', clase: null }]);
    expect(nuevas.desvios).toEqual([]);
    // A un renglón del programa solo se le corrige el texto: ni se le quita su ficha ni se le cambia por otra.
    expect(aplicarEdicion(base, editadas({ logros: [{ id: 'completada:f1', texto: 'Ficha 1', fichaId: null }] }), numeroDe).logros[0]).toMatchObject({ fichaId: 'f1', numero: 1, de: 'programa' });
    expect(aplicarEdicion(base, editadas({ logros: [{ id: 'completada:f1', texto: 'Inventado', fichaId: 'f2', decisionId: 'd9' }] }), numeroDe).logros[0])
      .toEqual({ id: 'completada:f1', texto: 'Inventado', fichaId: 'f1', numero: 1, decisionId: null, de: 'programa', clase: 'completada' });
    // En uno escrito a mano, null quita la liga; lo que no llega la conserva.
    expect(aplicarEdicion(nuevas, editadas({ logros: [{ id: 'mano:1', texto: 'Se firmó el contrato', fichaId: null }] }), numeroDe).logros[0]).toMatchObject({ fichaId: null, numero: null, de: 'mano' });
    expect(aplicarEdicion(nuevas, editadas({ logros: [{ id: 'mano:1', texto: 'Se firmó el contrato' }] }), numeroDe).logros[0]).toMatchObject({ fichaId: 'f9', numero: 9, de: 'mano' });
    // Un identificador nuevo que dice ser del programa entra como «a mano».
    expect(aplicarEdicion(base, editadas({ logros: [{ id: 'completada:inventada', texto: 'No salió de los datos' }] }), numeroDe).logros[0]).toMatchObject({ de: 'mano', clase: null });

    expect(notaLimpia('  ')).toBeNull();
    expect(notaLimpia(undefined)).toBeNull();
    expect(notaLimpia(' Semana corta ')).toBe('Semana corta');
    const igual = aplicarEdicion(base, { logros: base.logros, desvios: [], bloqueos: [], decisiones: base.decisiones }, numeroDe);
    expect(mismoResumen({ nota: null, secciones: base }, { nota: null, secciones: igual })).toBe(true);
    expect(mismoResumen({ nota: null, secciones: base }, { nota: 'Algo', secciones: igual })).toBe(false);
    expect(mismoResumen({ nota: null, secciones: base }, { nota: null, secciones: nuevas })).toBe(false);
    // Al volver a leer los datos, lo escrito a mano pasa a la versión nueva, al final de su parte; lo del programa se arma de nuevo.
    const releido = conLoEscritoAMano(repartir([r('completada', 1), r('bloqueada', 4)]), nuevas);
    expect(releido.logros.map((x) => x.id)).toEqual(['completada:f1', 'mano:1']);
    expect(releido.bloqueos.map((x) => x.id)).toEqual(['bloqueada:f4']);                  // la decisión movida a mano de parte era del programa: no se arrastra
    expect(releido.decisiones.map((x) => x.id)).toEqual(['mano:2']);
    expect(conLoEscritoAMano(base, null)).toEqual(base);
    const lleno = repartir(Array.from({ length: MAX_RENGLONES }, (_, n) => r('completada', n + 1)));
    // Con la parte llena, el tope sigue valiendo y lo que se recorta es lo del programa: lo escrito a mano no se pierde.
    const alTope = conLoEscritoAMano(lleno, nuevas).logros;
    expect(alTope).toHaveLength(MAX_RENGLONES);
    expect(alTope.at(-1)).toMatchObject({ id: 'mano:1', de: 'mano' });
    expect(alTope.filter((x) => x.de === 'programa')).toHaveLength(MAX_RENGLONES - 1);
    const todoAMano = { ...seccionesVacias(), logros: Array.from({ length: MAX_RENGLONES }, (_, n) => ({ id: `mano:${n}`, texto: `Mío ${n}`, fichaId: null, numero: null, decisionId: null, de: 'mano' as const, clase: null })) };
    expect(conLoEscritoAMano(lleno, todoAMano).logros.every((x) => x.de === 'mano')).toBe(true);
    // Volver a leer sin que nada cambie: misma lectura. Con otra cifra, ya no.
    const cifras = { completadas: 1, canceladas: 0, vencidas: 0, bloqueadas: 0, porValidar: 0, decisiones: 0 };
    const uno = { forma: 1 as const, lunes: '2027-01-04', domingo: '2027-01-10', nota: null, secciones: base, cifras };
    expect(mismaLectura(uno, { ...uno, secciones: igual })).toBe(true);
    expect(mismaLectura(uno, { ...uno, cifras: { ...cifras, vencidas: 1 } })).toBe(false);
    expect(mismaLectura(uno, { ...uno, nota: 'Algo' })).toBe(false);
    // Cambiar solo el orden ya es otro resumen.
    const alReves = aplicarEdicion(base, editadas({ logros: [...base.logros].reverse(), decisiones: base.decisiones }), numeroDe);
    expect(mismoResumen({ nota: null, secciones: base }, { nota: null, secciones: alReves })).toBe(false);
  });
});
