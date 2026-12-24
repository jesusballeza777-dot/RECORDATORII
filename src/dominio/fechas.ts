import { DateTime, IANAZone } from 'luxon';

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

/** Suma dias a un dia AAAA-MM-DD (negativo resta). */
export const sumarDias = (d: string, n: number): string =>
  DateTime.fromISO(d, { zone: 'utc' }).plus({ days: n }).toISODate()!;

/** Dias de calendario de un dia a otro (AAAA-MM-DD). Negativo si el segundo ya paso. */
export const diasDeUnDiaAOtro = (desde: string, hasta: string): number =>
  Math.round(DateTime.fromISO(hasta, { zone: 'utc' }).diff(DateTime.fromISO(desde, { zone: 'utc' }), 'days').days);

/** Dias de calendario completos entre dos instantes, vistos en la zona del espacio. */
export const diasEntre = (desdeUTC: string, hastaUTC: string): number =>
  Math.floor(DateTime.fromISO(hastaUTC, { zone: 'utc' }).diff(DateTime.fromISO(desdeUTC, { zone: 'utc' }), 'days').days);

/** Instante en que vence un limite: el propio instante, o las 00:00 del dia siguiente en la zona. */
export const vencimientoDe = (l: Limite, zona: string): string =>
  (l.tipo === 'instante' ? l.valor : localAUTC(`${sumarDias(l.valor, 1)}T00:00`, zona));

// Textos de fecha en español de Mexico. La pantalla nunca calcula fechas por su cuenta (7.2).
const ES = 'es-MX';
const sinPunto = (t: string): string => t.replace(/\./g, '');

/** "jue 7 ene" (o "jue 7 ene 2028" si no es el año de referencia). */
export function textoDeDia(d: string, anioDeReferencia?: string): string {
  const x = DateTime.fromISO(d, { zone: 'utc' }).setLocale(ES);
  const conAnio = anioDeReferencia !== undefined && d.slice(0, 4) !== anioDeReferencia.slice(0, 4);
  return sinPunto(x.toFormat(conAnio ? 'ccc d LLL yyyy' : 'ccc d LLL'));
}

/** "jueves 7 de enero de 2027": la fecha completa que se muestra al pasar el cursor. */
export const textoDeDiaCompleto = (d: string): string =>
  DateTime.fromISO(d, { zone: 'utc' }).setLocale(ES).toFormat("cccc d 'de' LLLL 'de' yyyy");

/** "viernes 8 de enero": un dia dicho como se le escribe a una persona (sin «hoy» ni «mañana», que caducan). */
export const textoDeDiaHablado = (d: string): string =>
  DateTime.fromISO(d, { zone: 'utc' }).setLocale(ES).toFormat("cccc d 'de' LLLL");

/** "jueves 7 de enero a las 17:00", leido en la zona que se indique. */
export const textoDeInstanteHablado = (utc: string, zona: string): string =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).setLocale(ES).toFormat("cccc d 'de' LLLL 'a las' HH:mm");

/** "hoy", "mañana", "ayer" o "jue 7 ene", segun el dia de hoy que entrega el programa. */
export function diaRelativo(d: string, hoy: string): string {
  if (d === hoy) return 'hoy';
  if (d === sumarDias(hoy, 1)) return 'mañana';
  if (d === sumarDias(hoy, -1)) return 'ayer';
  return textoDeDia(d, hoy);
}

/** "hoy 17:00" o "jue 7 ene, 17:00", en la zona indicada. */
export function textoDeInstante(utc: string, zona: string, hoy: string): string {
  const x = DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona);
  const d = x.toISODate()!;
  const dia = diaRelativo(d, hoy);
  return `${dia}${dia === textoDeDia(d, hoy) ? ',' : ''} ${x.toFormat('HH:mm')}`;
}

/** Fecha y hora completas en la zona: "jueves 7 de enero de 2027, 17:00". */
export const textoDeInstanteCompleto = (utc: string, zona: string): string => {
  const x = DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).setLocale(ES);
  return x.toFormat("cccc d 'de' LLLL 'de' yyyy, HH:mm");
};

/** "19 h 59 min", "3 d 2 h" o "45 min" entre dos instantes (siempre positivo). */
export function duracionEntre(desdeUTC: string, hastaUTC: string): string {
  const min = Math.abs(Math.floor(
    DateTime.fromISO(hastaUTC, { zone: 'utc' }).diff(DateTime.fromISO(desdeUTC, { zone: 'utc' }), 'minutes').minutes));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  if (d > 0) return `${d} d${h > 0 ? ` ${h} h` : ''}`;
  if (h > 0) return `${h} h${m > 0 ? ` ${m} min` : ''}`;
  return `${m} min`;
}

/** Hora local "HH:mm" de un instante. */
export const horaLocal = (utc: string, zona: string): string =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).toFormat('HH:mm');

/** Dia de la semana local: 1 = lunes ... 7 = domingo. */
export const diaDeSemana = (utc: string, zona: string): number =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).weekday;

/** Suma minutos a un instante. */
export const sumarMinutos = (utc: string, minutos: number): string =>
  aTextoUTC(DateTime.fromISO(utc, { zone: 'utc' }).plus({ minutes: minutos }));

/** Segundos entre dos instantes (negativo si "hasta" es anterior). */
export const segundosEntre = (desdeUTC: string, hastaUTC: string): number =>
  Math.round(DateTime.fromISO(hastaUTC, { zone: 'utc' }).diff(DateTime.fromISO(desdeUTC, { zone: 'utc' }), 'seconds').seconds);

/** Milisegundos desde 1970 de un instante, para el temporizador del programador. */
export const aMilisegundos = (utc: string): number => DateTime.fromISO(utc, { zone: 'utc' }).toMillis();

/**
 * Proximo instante en que el reloj local marca "HH:mm", estrictamente despues de "ahora".
 * Si esa hora no existe ese dia (cambio de horario), Luxon la recorre hacia adelante.
 */
export function proximaHoraLocal(ahoraUTC: string, zona: string, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const local = DateTime.fromISO(ahoraUTC, { zone: 'utc' }).setZone(zona);
  let x = local.set({ hour: h ?? 0, minute: m ?? 0, second: 0, millisecond: 0 });
  if (x <= local) x = x.plus({ days: 1 });
  return aTextoUTC(x);
}

/** Marca para nombres de archivo en hora local: "2027-01-08-1755". */
export const marcaDeArchivo = (utc: string, zona: string): string =>
  DateTime.fromISO(utc, { zone: 'utc' }).setZone(zona).toFormat('yyyy-MM-dd-HHmm');

/** Primer instante (UTC) de un dia local AAAA-MM-DD. */
export const inicioDelDia = (d: string, zona: string): string => localAUTC(`${d}T00:00`, zona);

/** true si el valor guardado es un instante ("...T...Z") y no un dia completo. */
export const esInstante = (valor: string): boolean => valor.includes('T');

/** Primer dia del año de un dia AAAA-MM-DD: "2027-01-01". */
export const primerDiaDelAnio = (d: string): string => `${d.slice(0, 4)}-01-01`;

/** Dia de la semana de un dia AAAA-MM-DD: 1 = lunes ... 7 = domingo. */
export const diaDeSemanaDe = (d: string): number => DateTime.fromISO(d, { zone: 'utc' }).weekday;

/** El lunes de la semana de un dia (AAAA-MM-DD). La semana va de lunes a domingo. */
export const lunesDe = (d: string): string => sumarDias(d, 1 - diaDeSemanaDe(d));

/** Marca con segundos, en la hora de la PC, para copias internas: "2027-01-08-175501". */
export const marcaConSegundos = (reloj: Date): string => DateTime.fromJSDate(reloj).toFormat('yyyy-MM-dd-HHmmss');

/** Semana ISO de un dia AAAA-MM-DD: "2027-W01". */
export const semanaDe = (d: string): string => {
  const x = DateTime.fromISO(d, { zone: 'utc' });
  return `${x.weekYear}-W${String(x.weekNumber).padStart(2, '0')}`;
};

/** Horas completas entre dos instantes. */
export const horasEntre = (desdeUTC: string, hastaUTC: string): number =>
  Math.floor(segundosEntre(desdeUTC, hastaUTC) / 3600);

/** true si la zona existe ("America/Cancun"). La hora de un contacto se convierte con SU zona (R19). */
export const zonaValida = (zona: string): boolean => /^[A-Za-z_]+\/[A-Za-z0-9_\/+-]+$/.test(zona) && IANAZone.isValidZone(zona);

/**
 * Minutos que faltan de un instante a otro, como los diria una persona: a 59 segundos todavia "falta 1 minuto";
 * en el minuto exacto, 0; despues, negativos (a 61 segundos de pasado, -1).
 */
export function minutosHasta(ahoraUTC: string, cuandoUTC: string): number {
  const s = segundosEntre(ahoraUTC, cuandoUTC);
  return s > 0 ? Math.ceil(s / 60) : 0 - Math.floor(-s / 60);            // 0 - x: nunca devuelve -0
}


/** true si es un mes AAAA-MM que existe. */
export const mesValido = (mes: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);

/** Ultimo dia de un mes AAAA-MM: "2027-02" da "2027-02-28". */
export const ultimoDiaDelMes = (mes: string): string => DateTime.fromISO(`${mes}-01`, { zone: 'utc' }).endOf('month').toISODate()!;

/** Suma meses a un mes AAAA-MM (negativo resta): "2027-01" menos 1 da "2026-12". */
export const sumarMeses = (mes: string, n: number): string => DateTime.fromISO(`${mes}-01`, { zone: 'utc' }).plus({ months: n }).toFormat('yyyy-MM');

/** Un instante sin sus segundos: «09:00:42» queda en «09:00:00». El registro de tiempo se guarda al minuto (H05.3). */
export const alMinuto = (utc: string): string => `${utc.slice(0, 17)}00Z`;

/** Minutos completos de un instante a otro (negativo si "hasta" es anterior). */
export const minutosEntre = (desdeUTC: string, hastaUTC: string): number => Math.floor(segundosEntre(desdeUTC, hastaUTC) / 60);

/** El mes AAAA-MM de un dia AAAA-MM-DD. */
export const mesDeUnDia = (dia: string): string => dia.slice(0, 7);

/** Cuantos meses hay de un mes AAAA-MM a otro, contando los dos: de "2027-01" a "2027-04" son 4. Si el segundo es anterior, 0. */
export function mesesDeUnMesAOtro(desde: string, hasta: string): number {
  const n = (Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4))) * 12 + (Number(hasta.slice(5, 7)) - Number(desde.slice(5, 7))) + 1;
  return Math.max(0, n);
}
