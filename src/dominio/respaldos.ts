import { neutralizar } from './exportacion';
import { diaValido, marcaDeArchivo, semanaDe } from './fechas';

// Respaldos (17.3). Reglas puras: nombres, que se conserva y cuando falta uno. Sin Electron ni archivos.

export const DIARIOS = 14;
export const SEMANALES = 8;
export const HORAS_SIN_RESPALDO = 48;
export const LARGO_MINIMO_DE_FRASE = 12;

const NOMBRE = /^axiom-(\d{4}-\d{2}-\d{2})-(\d{4})\.axbk$/;

/** "axiom-2027-01-08-1755.axbk": dia y hora locales del momento del respaldo. */
export const nombreDeRespaldo = (ahoraUTC: string, zona: string): string => `axiom-${marcaDeArchivo(ahoraUTC, zona)}.axbk`;

/** Dia local de un respaldo segun su nombre, o null si el archivo no es un respaldo de AXIOM. */
export function diaDeRespaldo(nombre: string): string | null {
  const m = NOMBRE.exec(nombre);
  if (!m) return null;
  try { return diaValido(m[1]!); } catch { return null; }
}

/**
 * Que archivos sobran en la carpeta de respaldos: se conserva el mas reciente de cada uno de los
 * ultimos 14 dias con respaldo y, de lo anterior, el mas reciente de cada una de las 8 semanas
 * mas recientes. Los archivos que no son respaldos de AXIOM nunca se tocan.
 */
export function respaldosQueSobran(nombres: string[], diarios = DIARIOS, semanales = SEMANALES): string[] {
  const propios = nombres.filter((n) => diaDeRespaldo(n) !== null).sort().reverse();   // el nombre ordena por fecha y hora
  const conservar = new Set<string>();
  const dias: string[] = [];
  const ultimoDelDia = new Map<string, string>();
  for (const n of propios) {
    const d = diaDeRespaldo(n)!;
    if (!ultimoDelDia.has(d)) { ultimoDelDia.set(d, n); dias.push(d); }
  }
  dias.slice(0, diarios).forEach((d) => conservar.add(ultimoDelDia.get(d)!));
  const semanas: string[] = [];
  for (const d of dias.slice(diarios)) {
    const s = semanaDe(d);
    if (semanas.includes(s)) continue;
    semanas.push(s);
    if (semanas.length <= semanales) conservar.add(ultimoDelDia.get(d)!);
  }
  return propios.filter((n) => !conservar.has(n)).sort();
}

/** La frase tiene 12 caracteres o mas y se escribe dos veces igual. Devuelve el codigo de lo que falta. */
export function revisarFrase(frase: string, confirmacion: string): 'FRASE_CORTA' | 'FRASES_DISTINTAS' | null {
  if ([...frase.normalize('NFC')].length < LARGO_MINIMO_DE_FRASE) return 'FRASE_CORTA';
  return frase === confirmacion ? null : 'FRASES_DISTINTAS';
}

/**
 * CSV que Excel abre bien (17.3, exportar): comillas dobles donde hace falta y, para que un texto
 * no se ejecute como formula, un apostrofo delante de lo que empieza con = + - @.
 */
export function celdaCSV(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  let t = String(v);
  t = neutralizar(t);
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const aCSV = (columnas: string[], filas: Record<string, unknown>[]): string =>
  '\uFEFF' + [columnas.map(celdaCSV).join(','), ...filas.map((f) => columnas.map((c) => celdaCSV(f[c])).join(','))].join('\r\n') + '\r\n';
