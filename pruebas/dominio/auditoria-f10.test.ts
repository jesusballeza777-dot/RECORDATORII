import { describe, expect, it } from 'vitest';
import { sumarDias } from '../../src/dominio/fechas';
import { anotarUso, REGISTRO_VACIO, resumirUso, type ParteDeUso, type RegistroDeUso } from '../../src/dominio/uso';
import { textos } from '../../src/interfaz/textos';

const D1 = '2027-01-04';
const d = (n: number): string => sumarDias(D1, n);
/** Usa AXIOM `dias` días seguidos desde `desde`, abriendo esas pantallas cada día. */
const usar = (r: RegistroDeUso, desde: number, dias: number, ...partes: ParteDeUso[]): RegistroDeUso =>
  Array.from({ length: dias }, (_, i) => desde + i).reduce((a, n) => partes.reduce((b, p) => anotarUso(b, p, d(n)), a), r);

describe('Auditoría de F10: «Lo que usas» con el reloj de la PC equivocado', () => {
  it('T271 un arranque con una fecha vieja (pila gastada) no adelanta la cuenta: ni con una pantalla nueva, ni tres veces con la misma fecha', () => {
    const bien = usar(REGISTRO_VACIO, 0, 2, 'hoy', 'plan');
    // La PC arranca en 2025 y se abre una pantalla que nunca se había abierto.
    const mal = anotarUso(anotarUso(bien, 'hoy', '2025-11-30'), 'piloto', '2025-11-30');
    expect(mal.desde).toBe(D1);
    expect(mal.partes.piloto).toBeUndefined();
    // Al día siguiente, con la fecha buena: 3 días anotados, no 402. Nada que sugerir.
    const despues = anotarUso(mal, 'hoy', d(2));
    expect(resumirUso(despues, [], d(2))).toMatchObject({ diasAnotados: 3, faltan: 57, porOcultar: [] });
    expect(despues.atrasos).toBeUndefined();                                    // un día bueno borra la sospecha
    // La pila sigue gastada: cada arranque trae la MISMA fecha vieja. Nunca se reinicia la cuenta.
    let r = bien;
    for (let n = 2; n < 30; n++) { r = anotarUso(r, 'hoy', '2025-11-30'); r = anotarUso(r, 'hoy', d(n)); }
    expect(r.desde).toBe(D1);
    expect(resumirUso(r, [], d(29)).diasAnotados).toBe(30);
  });

  it('T272 si el PRIMER día se anotó con una fecha vieja, al corregirse el reloj la cuenta empieza de nuevo (no «ya pasaron 2,561 días»)', () => {
    const primerDia = anotarUso(REGISTRO_VACIO, 'hoy', '2020-01-01');
    const corregido = anotarUso(primerDia, 'hoy', D1);
    expect(corregido).toEqual({ desde: D1, partes: { hoy: { ultima: D1, dias: [D1] } } });
    expect(resumirUso(corregido, [], D1)).toMatchObject({ diasAnotados: 1, faltan: 59, porOcultar: [] });
    // Lo mismo si AXIOM no se abrió en más de 60 días: no hay con qué comparar, se empieza de nuevo.
    const antes = usar(REGISTRO_VACIO, 0, 5, 'hoy', 'credito');
    expect(anotarUso(antes, 'hoy', d(4 + 59)).desde).toBe(D1);                  // justo dentro de la ventana: sigue
    expect(anotarUso(antes, 'hoy', d(4 + 60))).toEqual({ desde: d(64), partes: { hoy: { ultima: d(64), dias: [d(64)] } } });
  });

  it('T273 una fecha futura anotada por error no congela la pantalla: al volver a abrirla con la fecha buena, cuenta', () => {
    let r = usar(REGISTRO_VACIO, 0, 1, 'hoy', 'credito');
    r = anotarUso(r, 'credito', '2028-02-08');                                  // un día, el reloj marcó 2028
    r = usar(r, 1, 80, 'hoy', 'credito');                                       // 80 días de uso diario
    const x = resumirUso(r, [], d(80)).secciones.find((s) => s.parte === 'credito');
    expect(x).toMatchObject({ ultima: d(80), diasSinAbrir: 0, diasUsados: 60, sugerencia: 'conservar' });
    expect(r.partes.credito?.dias).not.toContain('2028-02-08');
    expect(r.partes.credito?.dias).toHaveLength(60);
  });

  it('T274 si el reloj de ahora es el bueno y lo anotado estaba en el futuro, al tercer día distinto la cuenta empieza de nuevo', () => {
    const futuro = anotarUso(REGISTRO_VACIO, 'hoy', '2029-06-01');             // primer día con el reloj adelantado dos años
    const dia1 = anotarUso(futuro, 'hoy', d(0));
    expect(dia1.desde).toBe('2029-06-01');
    expect(dia1.atrasos).toEqual([d(0)]);
    expect(anotarUso(dia1, 'plan', d(0))).toBe(dia1);                           // el mismo día no cuenta dos veces
    const dia2 = anotarUso(dia1, 'hoy', d(1));
    expect(dia2.atrasos).toEqual([d(0), d(1)]);
    expect(resumirUso(dia2, [], d(1))).toMatchObject({ diasAnotados: 1, porOcultar: [] });     // mientras tanto, no sugiere nada
    const dia3 = anotarUso(dia2, 'plan', d(2));
    expect(dia3).toEqual({ desde: d(2), partes: { plan: { ultima: d(2), dias: [d(2)] } } });
  });

  it('T275 los textos de Rapidez dicen «1 pendiente», «1 renglón» y «1 milésima»', () => {
    const t = textos.rapidez;
    expect(t.conLosMios(1, 1)).toBe('Medido con tus datos: 1 pendiente y 1 renglón de historial.');
    expect(t.conLosMios(3, 12)).toBe('Medido con tus datos: 3 pendientes y 12 renglones de historial.');
    expect(t.conEjemplo(10000, 100000)).toBe('Medido con datos de ejemplo: 10,000 pendientes y 100,000 renglones de historial.');
    expect(t.guardar(1)).toBe('Guardar un pendiente con un avance tardó 1 milésima de segundo.');
    expect(t.bien('Hoy', 42)).toContain('Hoy: 42 milésimas de segundo.');
  });
});
