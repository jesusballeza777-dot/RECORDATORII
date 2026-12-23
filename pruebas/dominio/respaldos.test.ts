import { describe, expect, it } from 'vitest';
import { aCSV, celdaCSV, diaDeRespaldo, nombreDeRespaldo, respaldosQueSobran, revisarFrase } from '../../src/dominio/respaldos';
import { sumarDias } from '../../src/dominio/fechas';

const ZONA = 'America/Monterrey';
const nombre = (dia: string, hhmm = '0900') => `axiom-${dia}-${hhmm}.axbk`;

describe('H01.11 reglas de respaldo', () => {
  it('el archivo se nombra con el dia y la hora locales: axiom-2027-01-08-1755.axbk', () => {
    expect(nombreDeRespaldo('2027-01-08T23:55:00Z', ZONA)).toBe('axiom-2027-01-08-1755.axbk');
    expect(nombreDeRespaldo('2027-01-09T03:10:00Z', ZONA)).toBe('axiom-2027-01-08-2110.axbk');   // sigue siendo dia 8 en Monterrey
    expect(diaDeRespaldo('axiom-2027-01-08-1755.axbk')).toBe('2027-01-08');
    expect([diaDeRespaldo('notas.txt'), diaDeRespaldo('axiom-2027-02-30-0900.axbk'), diaDeRespaldo('axiom-2027-01-08-1755.axbk.tmp')])
      .toEqual([null, null, null]);
  });

  it('conserva 14 diarios: con 20 dias seguidos sobran los que no son el ultimo de su semana', () => {
    const dias = Array.from({ length: 20 }, (_, i) => sumarDias('2027-03-01', i));          // 1 al 20 de marzo
    const sobran = respaldosQueSobran(dias.map((d) => nombre(d)));
    // Se conservan del 7 al 20 (14 diarios). Del 1 al 6: semana del 1 al 7 (queda el 6) y nada mas.
    expect(sobran).toEqual(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05'].map((d) => nombre(d)));
  });

  it('de lo anterior a los 14 diarios conserva uno por semana, hasta 8 semanas', () => {
    const dias = Array.from({ length: 120 }, (_, i) => sumarDias('2027-01-01', i));         // 1 de enero al 30 de abril
    const todos = dias.map((d) => nombre(d));
    const quedan = todos.filter((n) => !respaldosQueSobran(todos).includes(n));
    expect(quedan).toHaveLength(14 + 8);
    expect(quedan.slice(-14)).toEqual(dias.slice(-14).map((d) => nombre(d)));
    // Diarios: 17 al 30 de abril. Semanales: el viernes 16 (su semana quedo partida por los diarios)
    // y los siete domingos anteriores, que son el ultimo dia de cada semana.
    expect(quedan.slice(0, 8).map((n) => diaDeRespaldo(n))).toEqual(
      ['2027-02-28', '2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04', '2027-04-11', '2027-04-16']);
  });

  it('de varios respaldos del mismo dia queda el mas reciente; lo que no es de AXIOM no se toca', () => {
    const nombres = [nombre('2027-01-08', '0900'), nombre('2027-01-08', '1755'), nombre('2027-01-08', '1200'), 'fotos.zip', 'axiom-viejo.axbk'];
    expect(respaldosQueSobran(nombres)).toEqual([nombre('2027-01-08', '0900'), nombre('2027-01-08', '1200')]);
    expect(respaldosQueSobran([])).toEqual([]);
  });

  it('la frase necesita 12 caracteres y escribirse dos veces igual', () => {
    expect(revisarFrase('corta', 'corta')).toBe('FRASE_CORTA');
    expect(revisarFrase('doce letras!', 'doce letras?')).toBe('FRASES_DISTINTAS');
    expect(revisarFrase('doce letras!', 'doce letras!')).toBeNull();
    expect(revisarFrase('ñandú árbol 1', 'ñandú árbol 1')).toBeNull();
  });

  it('CSV: comillas donde hacen falta y sin formulas ejecutables', () => {
    expect([celdaCSV(null), celdaCSV(12), celdaCSV('hola'), celdaCSV('a,b'), celdaCSV('dijo "ya"'), celdaCSV('dos\nrenglones')])
      .toEqual(['', '12', 'hola', '"a,b"', '"dijo ""ya"""', '"dos\nrenglones"']);
    expect([celdaCSV('=1+1'), celdaCSV('+52 81'), celdaCSV('-5'), celdaCSV('@usuario')]).toEqual(["'=1+1", "'+52 81", "'-5", "'@usuario"]);
    expect(aCSV(['id', 'texto'], [{ id: 1, texto: 'a,b' }, { id: 2, texto: null }])).toBe('\uFEFFid,texto\r\n1,"a,b"\r\n2,\r\n');
  });
});
