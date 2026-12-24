import { describe, expect, it } from 'vitest';
import { escaparXml, letraDeColumna, neutralizar, nombreDeArchivoDeInforme, nombreSinEncimar, numeroParaExcel, pareceFormula, textoParaXml } from '../../src/dominio/exportacion';
import { celdaCSV } from '../../src/dominio/respaldos';

// H06.4 · Exportar a PDF y Excel: las reglas puras. Casos 6B y 6C de docs/CASOS-F06.md.
describe('H06.4 reglas de exportación', () => {
  it('T197 un texto que empieza con = + - @ lleva apóstrofo delante; lo demás queda igual (6B)', () => {
    expect(neutralizar('=SUMA(A1:A9)')).toBe("'=SUMA(A1:A9)");
    expect(neutralizar('+52 81 5550 0100')).toBe("'+52 81 5550 0100");
    expect(neutralizar('-10% contra febrero')).toBe("'-10% contra febrero");
    expect(neutralizar('@compras revisar')).toBe("'@compras revisar");
    expect(neutralizar('\t=1+1')).toBe("'\t=1+1");
    expect(neutralizar('\r=1+1')).toBe("'\r=1+1");
    expect(neutralizar('\n=1+1')).toBe("'\n=1+1");
    // No empieza con el signo: igual.
    for (const igual of ['Marzo cerró = bien', 'a+b', 'correo@ejemplo.mx', '', 'Visitas a proveedores', '100', '−5 con el signo largo', "'ya con apóstrofo", ' =con espacio']) expect(neutralizar(igual)).toBe(igual);
    expect(['=', '+', '-', '@'].every((s) => pareceFormula(`${s}x`))).toBe(true);
    // Dos veces no agrega otro apóstrofo.
    expect(neutralizar(neutralizar('=1+1'))).toBe("'=1+1");
    // La exportación a CSV de siempre usa la misma regla.
    expect(celdaCSV('=1+1')).toBe("'=1+1");
    expect(celdaCSV('@a,b')).toBe('"\'@a,b"');
    expect(celdaCSV(-5)).toBe('-5');   // un número negativo es un número
  });

  it('T198 nombre del archivo y no encimar uno que ya existe (6C)', () => {
    expect(nombreDeArchivoDeInforme('mensual', '2027-03', 1, 'pdf')).toBe('AXIOM informe 2027-03 v1.pdf');
    expect(nombreDeArchivoDeInforme('mensual', '2027-03', 2, 'xlsx')).toBe('AXIOM informe 2027-03 v2.xlsx');
    expect(nombreDeArchivoDeInforme('anual', '2027', 1, 'xlsx')).toBe('AXIOM informe anual 2027 v1.xlsx');
    const hay = new Set<string>();
    const uno = nombreSinEncimar('AXIOM informe 2027-03 v1.pdf', (n) => hay.has(n));
    expect(uno).toBe('AXIOM informe 2027-03 v1.pdf');
    hay.add(uno);
    const dos = nombreSinEncimar('AXIOM informe 2027-03 v1.pdf', (n) => hay.has(n));
    expect(dos).toBe('AXIOM informe 2027-03 v1 (2).pdf');
    hay.add(dos);
    expect(nombreSinEncimar('AXIOM informe 2027-03 v1.pdf', (n) => hay.has(n))).toBe('AXIOM informe 2027-03 v1 (3).pdf');
    expect(nombreSinEncimar('sin extension', () => false)).toBe('sin extension');
    expect(nombreSinEncimar('sin extension', (n) => n === 'sin extension')).toBe('sin extension (2)');
  });

  it('T199 columnas de Excel, números sin colas y textos que no rompen un XML', () => {
    expect([1, 2, 26, 27, 52, 53, 702, 703].map(letraDeColumna)).toEqual(['A', 'B', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
    expect(numeroParaExcel(5666 / 10_000)).toBe('0.5666');
    expect(numeroParaExcel(56.67 / 100)).toBe('0.5667');
    expect(numeroParaExcel(0.1 + 0.2)).toBe('0.3');
    expect(numeroParaExcel(17_000_000 / 100)).toBe('170000');
    expect(numeroParaExcel(123_456 / 100)).toBe('1234.56');
    expect(numeroParaExcel(-135)).toBe('-135');
    expect(numeroParaExcel(Number.NaN)).toBe('0');
    expect(numeroParaExcel(Number.POSITIVE_INFINITY)).toBe('0');
    expect(escaparXml('<b>Ana & "Luis"</b> \'x\'')).toBe('&lt;b&gt;Ana &amp; &quot;Luis&quot;&lt;/b&gt; &#39;x&#39;');
    expect(escaparXml('</t></is></c><c><f>1+1</f></c>')).not.toContain('<');
    expect(textoParaXml('a\u0000b\u0008c\u000Bd\u001Fe\tf\ng')).toBe('abcde\tf\ng');
    expect(textoParaXml('niño ✓ 😀')).toBe('niño ✓ 😀');
    expect(textoParaXml('mitad \uD83D suelta')).toBe('mitad  suelta');
  });
});
