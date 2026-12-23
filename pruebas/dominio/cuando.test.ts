import { describe, expect, it } from 'vitest';
import { interpretarCuando } from '../../src/dominio/cuando';
import { localAUTC } from '../../src/dominio/fechas';

const ZONA = 'America/Monterrey';
const LUNES_8 = localAUTC('2027-01-04T08:00', ZONA);      // lunes 4 de enero de 2027, 08:00
const leer = (texto: string, ahora = LUNES_8) => {
  const r = interpretarCuando(texto, ahora, ZONA);
  return r ? `${r.dia} ${r.hora}` : null;
};

describe('Fechas escritas como se habla (captura rapida)', () => {
  it('dia y hora juntos', () => {
    expect(leer('Llamar a Carlos mañana 9')).toBe('2027-01-05 09:00');
    expect(leer('Llamar a Carlos mañana a las 9:30')).toBe('2027-01-05 09:30');
    expect(leer('pedir carta el viernes 5pm')).toBe('2027-01-08 17:00');
    expect(leer('Revisar lista vie 17:00')).toBe('2027-01-08 17:00');
    expect(leer('pasado mañana 10 am confirmar flete')).toBe('2027-01-06 10:00');
    expect(leer('hoy 16:30 marcar al taller')).toBe('2027-01-04 16:30');
    expect(leer('HOY A LAS 4 DE LA TARDE')).toBe('2027-01-04 16:00');
  });

  it('fechas con numero', () => {
    expect(leer('entregar contrato 15 ene 10:30')).toBe('2027-01-15 10:30');
    expect(leer('entregar contrato el 15 de enero a las 10')).toBe('2027-01-15 10:00');
    expect(leer('renovar 3 de marzo de 2028')).toBe('2028-03-03 09:00');
    expect(leer('junta 20/01 12:00')).toBe('2027-01-20 12:00');
    expect(leer('lo del 2 ene')).toBe('2028-01-02 09:00');            // ya paso este año: el siguiente
    expect(leer('el 31 feb')).toBeNull();                              // no existe
  });

  it('solo el dia: propone las 09:00; "hoy" solo, las 16:00', () => {
    expect(leer('mandar lista mañana')).toBe('2027-01-05 09:00');
    expect(leer('mandar lista el jueves')).toBe('2027-01-07 09:00');
    expect(leer('revisar esto hoy')).toBe('2027-01-04 16:00');
    expect(leer('revisar esto hoy', localAUTC('2027-01-04T17:00', ZONA))).toBeNull();
    expect(leer('junta del lunes')).toBe('2027-01-11 09:00');          // dicho en lunes, es el siguiente
  });

  it('solo la hora: hoy si falta, mañana si ya paso', () => {
    expect(leer('marcar a las 5')).toBe('2027-01-04 17:00');           // de 1 a 7 sin am/pm es de la tarde
    expect(leer('marcar a las 11')).toBe('2027-01-04 11:00');
    expect(leer('marcar 7am')).toBe('2027-01-05 07:00');               // las 7 ya pasaron
    expect(leer('marcar 07:30')).toBe('2027-01-05 07:30');
    expect(leer('comer al mediodía')).toBe('2027-01-04 12:00');
    expect(leer('llamar 9 de la noche')).toBe('2027-01-04 21:00');
  });

  it('plazos: en minutos, horas y dias', () => {
    expect(leer('volver a marcar en 3 min')).toBe('2027-01-04 08:03');
    expect(leer('volver a marcar en 2 horas')).toBe('2027-01-04 10:00');
    expect(leer('revisar en 3 dias')).toBe('2027-01-07 09:00');
    expect(leer('avisar en 20 horas')).toBe('2027-01-05 04:00');
  });

  it('nunca propone una hora que ya paso', () => {
    expect(leer('hoy 7am')).toBeNull();
    expect(leer('hoy a las 8')).toBeNull();                            // justo ahora no es futuro
  });

  it('no inventa fechas donde no las hay', () => {
    for (const texto of [
      'Pedir 5 llantas a Llantas Muestra', 'Cotizar balatas para 3 talleres', 'Folio 123 pendiente',
      'Descuento del 15% por volumen', 'Revisar por la mañana el pedido'.replace('por la mañana', 'el pedido de la mañana'),
      'Comprar aceite 20w50', 'Pagar factura 4521', 'Mar de Cortés, sucursal', '', '   ',
    ]) expect(leer(texto), texto).toBeNull();
  });

  it('RV04 piezas, medidas y nombres no son fechas', () => {
    for (const texto of [
      'Pedir 12 marchas a Bosch', 'Cotizar 2 juntas de cabeza', 'Pedir 6 abrazaderas', 'manguera de 5/8', 'tornillo 1/4 x 2',
      'Dom Pérez pidió precios', 'pasar a las 3 sucursales', 'Comprar 4 mayas', 'surtir 10 octanos',
    ]) expect(leer(texto), texto).toBeNull();
    expect(leer('entregar el 5/8')).toBe('2027-08-05 09:00');            // con "el" si es fecha
    expect(leer('junta 5/8 10:30')).toBe('2027-08-05 10:30');            // o si le sigue una hora
    expect(leer('visita 12 marzo')).toBe('2027-03-12 09:00');
    expect(leer('visita 12 mar')).toBe('2027-03-12 09:00');
    expect(leer('llamar el dom')).toBe('2027-01-10 09:00');
    expect(leer('llamar a las 3 para confirmar')).toBe('2027-01-04 15:00');
    expect(leer('llamar a las 5 horas')).toBe('2027-01-04 17:00');
  });

  it('RV04 una fecha escrita gana al dia de la semana, y las 12 de la noche es medianoche', () => {
    expect(leer('lunes 15 ene revisar')).toBe('2027-01-15 09:00');
    expect(leer('cerrar caja a las 12 de la noche')).toBe('2027-01-05 00:00');
    expect(leer('comida 12 pm')).toBe('2027-01-04 12:00');
  });

  it('RV05 una fecha que ya paso no se propone como recordatorio', () => {
    expect(leer('Factura del 15/01/2020 pagar a las 17:00')).toBeNull();
    expect(leer('Factura 15/01/2020 de Aceros')).toBeNull();
    expect(leer('Factura 03/01/2027 de Aceros')).toBeNull();
    expect(leer('Factura 15/01/2028 de Aceros')).toBe('2028-01-15 09:00');
  });

  it('devuelve la frase que entendio, para mostrarla', () => {
    expect(interpretarCuando('Llamar a Carlos mañana 9', LUNES_8, ZONA)?.frase).toBe('manana 9');
    expect(leer('pedir mañana 5 llantas')).toBe('2027-01-05 09:00');   // el 5 son llantas, no la hora
    expect(interpretarCuando('el viernes pedir carta a las 5pm', LUNES_8, ZONA)?.frase).toBe('el viernes a las 5pm');
  });
});
