import { describe, expect, it } from 'vitest';
import { faltantesSolicitar, horaAcordada, lecturasDe, minimoValido } from '../../src/dominio/solicitudes';

// H02.4 · Solicitar y esperar: reglas R02, R14 y R19. Datos ficticios.
const MTY = 'America/Monterrey';
const cuando = { dia: '2027-01-07', hora: '17:00' };

describe('H02.4 solicitudes (dominio)', () => {
  it('T27 las 17:00 de Cancún son las 16:00 de Monterrey; las 17:00 de Hermosillo, las 18:00', () => {
    const cancun = horaAcordada(cuando, 'contacto', MTY, 'America/Cancun');
    expect(cancun).toMatchObject({
      instante: '2027-01-07T22:00:00Z', zonaAcordada: 'America/Cancun',
      aqui: { dia: '2027-01-07', hora: '16:00' }, alla: { dia: '2027-01-07', hora: '17:00' }, distintas: true,
    });
    const hermosillo = horaAcordada(cuando, 'contacto', MTY, 'America/Hermosillo');
    expect(hermosillo).toMatchObject({
      instante: '2027-01-08T00:00:00Z', zonaAcordada: 'America/Hermosillo',
      aqui: { dia: '2027-01-07', hora: '18:00' }, alla: { dia: '2027-01-07', hora: '17:00' }, distintas: true,
    });
    // Mismo huso: una sola hora, no hace falta mostrar dos.
    expect(horaAcordada(cuando, 'contacto', MTY, MTY)).toMatchObject({ instante: '2027-01-07T23:00:00Z', distintas: false });
  });

  it('SD01 si la hora es mía, se guarda en mi zona y se muestra la de allá', () => {
    const r = horaAcordada(cuando, 'mia', MTY, 'America/Cancun');
    expect(r).toMatchObject({ instante: '2027-01-07T23:00:00Z', zonaAcordada: MTY, aqui: { hora: '17:00' }, alla: { hora: '18:00' } });
  });

  it('SD02 la conversión cambia de día cuando cruza la medianoche', () => {
    const r = horaAcordada({ dia: '2027-01-07', hora: '23:30' }, 'contacto', MTY, 'America/Hermosillo');
    expect(r.aqui).toEqual({ dia: '2027-01-08', hora: '00:30' });
    expect(r.alla).toEqual({ dia: '2027-01-07', hora: '23:30' });
    expect(lecturasDe(r.instante, MTY, 'America/Hermosillo')).toEqual({ aqui: r.aqui, alla: r.alla, distintas: true });
  });

  it('SD03 se guarda la zona y no una diferencia fija: en julio Ciudad Juárez va una hora adelante de Hermosillo', () => {
    const enero = horaAcordada({ dia: '2027-01-07', hora: '17:00' }, 'contacto', MTY, 'America/Ciudad_Juarez');
    const julio = horaAcordada({ dia: '2027-07-07', hora: '17:00' }, 'contacto', MTY, 'America/Ciudad_Juarez');
    expect(enero.aqui.hora).toBe('18:00');
    expect(julio.aqui.hora).toBe('17:00');
  });

  it('SD04 un día o una hora que no existen se rechazan', () => {
    expect(() => horaAcordada({ dia: '2027-02-30', hora: '10:00' }, 'mia', MTY, MTY)).toThrow('FECHA_INVALIDA');
    expect(() => horaAcordada({ dia: '2027-01-07', hora: '25:00' }, 'mia', MTY, MTY)).toThrow('FECHA_INVALIDA');
  });

  it('T02 esperar exige control: persona, qué se pide y revisión; la promesa no', () => {
    expect(faltantesSolicitar({ personas: 1, queSePide: 'Carta', revision: false })).toEqual(['FALTA_REVISION']);
    expect(faltantesSolicitar({ personas: 0, queSePide: '  ', revision: false })).toEqual(['FALTA_PERSONA', 'FALTA_SOLICITUD', 'FALTA_REVISION']);
    expect(faltantesSolicitar({ personas: 2, queSePide: 'Carta', revision: true })).toEqual([]);
  });

  it('SD05 el mínimo de respuestas va de 1 al número de personas', () => {
    expect(minimoValido(1, 1)).toBe(true);
    expect(minimoValido(2, 3)).toBe(true);
    expect(minimoValido(4, 3)).toBe(false);
    expect(minimoValido(0, 3)).toBe(false);
    expect(minimoValido(1.5, 3)).toBe(false);
  });
});
