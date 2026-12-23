import { describe, expect, it } from 'vitest';
import { esquemasDeConfiguracion } from '../../src/compartido/esquemas';
import { atajoLegible, CONFIGURACION_INICIAL, minutosUtiles } from '../../src/dominio/configuracion';

describe('H01.10 configuracion', () => {
  it('jornada util: de 09:00 a 18:00 con una hora de comida son 480 minutos (11.11)', () => {
    expect(minutosUtiles(CONFIGURACION_INICIAL.jornada)).toBe(480);
    // Desde H03.5 la comida y la reserva son dos cosas (15.2): la jornada útil descuenta la comida; la reserva se resta al planear.
    expect(minutosUtiles({ ...CONFIGURACION_INICIAL.jornada, reservaMin: 0 })).toBe(480);
    expect(minutosUtiles({ ...CONFIGURACION_INICIAL.jornada, comidaMin: 0 })).toBe(540);
    expect(minutosUtiles({ ...CONFIGURACION_INICIAL.jornada, inicio: '09:00', fin: '09:30', reservaMin: 60 })).toBe(0);
  });

  it('los valores iniciales son los del documento y pasan su propio esquema', () => {
    expect(CONFIGURACION_INICIAL.avisos).toEqual({ mostrarTitulo: false, silencioDesde: '20:00', silencioHasta: '07:30', repasoManana: true });
    expect(CONFIGURACION_INICIAL.programa).toEqual({ iniciarConWindows: true, atajo: 'Control+Alt+A', tema: 'sistema' });
    for (const clave of ['avisos', 'programa', 'jornada', 'respaldo'] as const) {
      expect(esquemasDeConfiguracion[clave].safeParse(CONFIGURACION_INICIAL[clave]).success).toBe(true);
    }
  });

  it('el atajo se lee como en el teclado y solo acepta combinaciones con tecla', () => {
    expect(atajoLegible('Control+Alt+A')).toBe('Ctrl + Alt + A');
    expect(atajoLegible('Control+Shift+F9')).toBe('Ctrl + Mayús + F9');
    const valido = (atajo: string) => esquemasDeConfiguracion.programa.safeParse({ ...CONFIGURACION_INICIAL.programa, atajo }).success;
    expect([valido('Control+Alt+Q'), valido('Alt+F4'), valido('A'), valido('Control+Alt'), valido('Control+Alt+quit')]).toEqual([true, true, false, false, false]);
  });

  it('la jornada rechaza salida antes de la entrada y dias repetidos', () => {
    const j = CONFIGURACION_INICIAL.jornada;
    expect(esquemasDeConfiguracion.jornada.safeParse({ ...j, inicio: '18:00', fin: '09:00' }).success).toBe(false);
    expect(esquemasDeConfiguracion.jornada.safeParse({ ...j, dias: [1, 1] }).success).toBe(false);
  });
});
