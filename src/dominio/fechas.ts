import { DateTime } from 'luxon';

export type Limite = { tipo: 'instante' | 'dia'; valor: string };

/** Formato unico de los instantes: AAAA-MM-DDTHH:mm:ssZ. Permite comparar como texto. */
export const aTextoUTC = (d: DateTime): string =>
  d.toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss'Z'");

/** Convierte una hora local ("2027-01-07T17:00") a UTC. Rechaza horas inexistentes. */
export function localAUTC(local: string, zona: string): string {
  const d = DateTime.fromISO(local, { zone: zona });
  if (!d.isValid || d.toFormat("yyyy-MM-dd'T'HH:mm") !== local) throw new Error('FECHA_INVALIDA');
  return aTextoUTC(d);
}

export const mostrarEn = (utc: string, zona: string): string =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).toFormat('yyyy-MM-dd HH:mm');

export const hoyLocal = (ahoraUTC: string, zona: string): string =>
  DateTime.fromISO(ahoraUTC, { zone: 'utc' }).setZone(zona).toISODate()!;

/** Instante: vence despues de ese segundo. Dia: vence al empezar el dia local siguiente. */
export function estaVencido(l: Limite, ahoraUTC: string, zona: string): boolean {
  return l.tipo === 'instante' ? ahoraUTC > l.valor : hoyLocal(ahoraUTC, zona) > l.valor;
}

/** Resta dias habiles. diasLaborales usa 1 = lunes ... 7 = domingo. */
export function restarHabiles(
  fecha: string, n: number, diasLaborales: number[], inhabiles: Set<string>): string {
  if (diasLaborales.length === 0) throw new Error('SIN_DIAS_LABORALES');
  let d = DateTime.fromISO(fecha, { zone: 'utc' });
  for (let i = 0; i < n;) {
    d = d.minus({ days: 1 });
    if (diasLaborales.includes(d.weekday) && !inhabiles.has(d.toISODate()!)) i++;
  }
  return d.toISODate()!;
}

/** Ocurrencia mensual: si el mes no tiene ese dia, usa el ultimo. */
export function ocurrenciaMensual(anio: number, mes: number, diaOriginal: number): string {
  const ultimo = DateTime.utc(anio, mes, 1).daysInMonth!;
  return DateTime.utc(anio, mes, Math.min(diaOriginal, ultimo)).toISODate()!;
}

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.5) ---

/** Instante UTC de un reloj del sistema. El proceso principal lo usa para poner la hora. */
export const instanteDe = (reloj: Date): string => aTextoUTC(DateTime.fromJSDate(reloj));

/** Hora local con segundos, para el registro de diagnostico. */
export const mostrarConSegundos = (utc: string, zona: string): string =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).toFormat('HH:mm:ss');

/** Un dia AAAA-MM-DD que existe en el calendario. Rechaza 2027-02-30. */
export function diaValido(d: string): string {
  const x = DateTime.fromISO(d, { zone: 'utc' });
  if (!x.isValid || x.toISODate() !== d) throw new Error('FECHA_INVALIDA');
  return d;
}
