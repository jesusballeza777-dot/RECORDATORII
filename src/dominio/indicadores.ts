// Indicadores del apartado 15.3 (F05, H05.1). Solo reglas: reciben filas ya leidas y la hora como parametro.
// Cada caso de docs/CASOS-F05.md se resolvio a mano antes de escribir estas funciones.
// No hay calificacion global ni comparacion entre personas (16.8).
import { puntosBase } from './credito';
import { diasDeUnDiaAOtro, esInstante, estaVencido, hoyLocal, lunesDe, mesValido, sumarDias, sumarMeses, ultimoDiaDelMes } from './fechas';

export const INDICADORES = ['puntualidad', 'promesas', 'aceptacion', 'seguimiento', 'arrastre', 'sin_control'] as const;
export type ClaveDeIndicador = (typeof INDICADORES)[number];

/** Dias locales AAAA-MM-DD, los dos incluidos. */
export interface Periodo { desde: string; hasta: string }
/** El momento en que se leen los datos y la zona con la que se miran los dias. */
export interface Corte { ahora: string; zona: string }

export const TIPOS_DE_PERIODO = ['semana', 'mes'] as const;
export type TipoDePeriodo = (typeof TIPOS_DE_PERIODO)[number];

/** La clave de un periodo: el lunes de la semana (AAAA-MM-DD) o el mes (AAAA-MM). */
export const periodoQueContiene = (tipo: TipoDePeriodo, dia: string): string => (tipo === 'semana' ? lunesDe(dia) : dia.slice(0, 7));
/** Los dias que abarca. Una semana va de lunes a domingo. Devuelve null si la clave no es un periodo de ese tipo. */
export function diasDelPeriodo(tipo: TipoDePeriodo, clave: string): Periodo | null {
  if (tipo === 'mes') return mesValido(clave) ? { desde: `${clave}-01`, hasta: ultimoDiaDelMes(clave) } : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clave)) return null;
  let lunes: string;
  try { lunes = lunesDe(clave); } catch { return null; }
  return lunes === clave ? { desde: lunes, hasta: sumarDias(lunes, 6) } : null;
}
export const periodoVecino = (tipo: TipoDePeriodo, clave: string, paso: -1 | 1): string =>
  (tipo === 'semana' ? sumarDias(clave, 7 * paso) : sumarMeses(clave, paso));

/**
 * En puntos base. Sin denominador no hay porcentaje: null es «sin datos», nunca 0 % (15.3, T18).
 * Se trunca, igual que en Credito: asi el decimal que se enseña es el redondeo del valor real y coincide con la cuenta
 * hecha a mano. Redondear dos veces hacia que 6 de 11 (54.545 %) se viera como 54.6 %.
 */
export const razonPb = (numerador: number, denominador: number): number | null => (denominador <= 0 ? null : puntosBase(numerador, denominador));

const dentro = (dia: string, p: Periodo): boolean => dia >= p.desde && dia <= p.hasta;

// ---------------------------------------------------------------------------
// 1. Puntualidad interna: cerradas dentro de su limite ORIGINAL entre las que ya se decidieron.
// ---------------------------------------------------------------------------
export type GrupoDePuntualidad = 'a_tiempo' | 'tarde' | 'vencida' | 'en_plazo' | 'cancelada';
export function grupoDePuntualidad(
  f: { estado: string; limiteOriginal: string; cerradaEn: string | null }, p: Periodo, c: Corte,
): GrupoDePuntualidad | null {
  const tipo = esInstante(f.limiteOriginal) ? 'instante' as const : 'dia' as const;
  if (!dentro(tipo === 'dia' ? f.limiteOriginal : hoyLocal(f.limiteOriginal, c.zona), p)) return null;
  if (f.estado === 'cancelada') return 'cancelada';
  const limite = { tipo, valor: f.limiteOriginal };
  if (f.estado === 'completada' && f.cerradaEn) return estaVencido(limite, f.cerradaEn, c.zona) ? 'tarde' : 'a_tiempo';
  return estaVencido(limite, c.ahora, c.zona) ? 'vencida' : 'en_plazo';
}

// ---------------------------------------------------------------------------
// 2. Promesas cumplidas: solo la primera promesa de cada solicitud; cae en el periodo por el dia en que vencia.
// ---------------------------------------------------------------------------
export type GrupoDePromesa = 'cumplida' | 'incumplida' | 'renegociada' | 'por_vencer';
export function grupoDePromesa(
  pr: { venceEn: string; resultado: 'vigente' | 'cumplida' | 'incumplida' | 'renegociada' }, p: Periodo, c: Corte,
): GrupoDePromesa | null {
  if (!dentro(hoyLocal(pr.venceEn, c.zona), p)) return null;
  // Vigente con la hora ya pasada: el reloj todavia no la marca, pero ya no se cumplio.
  if (pr.resultado === 'vigente') return c.ahora > pr.venceEn ? 'incumplida' : 'por_vencer';
  return pr.resultado;
}

// ---------------------------------------------------------------------------
// 3. Aceptacion a la primera: solo la primera entrega de cada solicitud; cae en el periodo por el dia en que se reviso.
// ---------------------------------------------------------------------------
export type GrupoDeEntrega = 'aceptada' | 'devuelta' | 'por_revisar';
export function grupoDeEntrega(
  e: { resultado: 'por_revisar' | 'aceptada' | 'devuelta'; recibidaEn: string; revisadaEn: string | null }, p: Periodo, c: Corte,
): GrupoDeEntrega | null {
  if (e.resultado === 'por_revisar') return dentro(hoyLocal(e.recibidaEn, c.zona), p) ? 'por_revisar' : null;
  return e.revisadaEn !== null && dentro(hoyLocal(e.revisadaEn, c.zona), p) ? e.resultado : null;
}

// ---------------------------------------------------------------------------
// 4. Seguimiento oportuno: revisiones atendidas el mismo dia local en que se volvieron exigibles.
//    Reprogramarla ese mismo dia cuenta como atenderla. Resuelta antes de su hora: nunca fue exigible.
// ---------------------------------------------------------------------------
export type GrupoDeSeguimiento = 'mismo_dia' | 'despues' | 'sin_atender' | 'toca_hoy' | 'retirada';
export function grupoDeSeguimiento(
  r: { venceEn: string; estado: 'activa' | 'atendida' | 'sustituida' | 'invalidada'; resueltaEn: string | null }, p: Periodo, c: Corte,
): GrupoDeSeguimiento | null {
  const dia = hoyLocal(r.venceEn, c.zona);
  if (!dentro(dia, p) || r.venceEn > c.ahora) return null;
  if (r.estado === 'activa') return dia === hoyLocal(c.ahora, c.zona) ? 'toca_hoy' : 'sin_atender';
  if (r.resueltaEn === null || r.resueltaEn < r.venceEn) return null;
  if (r.estado === 'invalidada') return 'retirada';
  return hoyLocal(r.resueltaEn, c.zona) === dia ? 'mismo_dia' : 'despues';
}

// ---------------------------------------------------------------------------
// 5. Arrastre: resultados del dia que seguian abiertos al terminar ese dia. Menos es mejor.
// ---------------------------------------------------------------------------
export type GrupoDeArrastre = 'siguio_abierto' | 'cerrado' | 'de_hoy';
export function grupoDeArrastre(r: { fecha: string; cerradaAlTerminar: boolean }, p: Periodo, c: Corte): GrupoDeArrastre | null {
  const hoy = hoyLocal(c.ahora, c.zona);
  if (!dentro(r.fecha, p) || r.fecha > hoy) return null;
  if (r.fecha === hoy) return 'de_hoy';
  return r.cerradaAlTerminar ? 'cerrado' : 'siguio_abierto';
}

// ---------------------------------------------------------------------------
// 6. Sin control: foto de hoy. Abierta y clasificada, sin siguiente accion, sin revision y sin aviso. La Bandeja va aparte.
// ---------------------------------------------------------------------------
export const TRAMOS_DE_BANDEJA = ['bandeja_hoy', 'bandeja_1_a_3', 'bandeja_4_a_7', 'bandeja_mas_de_7'] as const;
export type TramoDeBandeja = (typeof TRAMOS_DE_BANDEJA)[number];
export type GrupoDeControl = 'sin_control' | 'con_control' | TramoDeBandeja;
export function grupoDeControl(
  f: { estado: string; siguienteAccion: string | null; revisionesActivas: number; avisosActivos: number; creadaEn: string }, c: Corte,
): GrupoDeControl | null {
  if (f.estado === 'completada' || f.estado === 'cancelada') return null;
  if (f.estado === 'bandeja') {
    const dias = Math.max(0, diasDeUnDiaAOtro(hoyLocal(f.creadaEn, c.zona), hoyLocal(c.ahora, c.zona)));
    return dias === 0 ? 'bandeja_hoy' : dias <= 3 ? 'bandeja_1_a_3' : dias <= 7 ? 'bandeja_4_a_7' : 'bandeja_mas_de_7';
  }
  const conAccion = (f.siguienteAccion ?? '').trim() !== '';
  return conAccion || f.revisionesActivas > 0 || f.avisosActivos > 0 ? 'con_control' : 'sin_control';
}

// ---------------------------------------------------------------------------
// Como se arma cada indicador: que grupos van arriba, cuales solo abajo y cuales aparte.
// ---------------------------------------------------------------------------
/** 'arriba' entra al numerador y al denominador; 'abajo' solo al denominador; 'aparte' se enseña y no se suma. */
export type PapelDeGrupo = 'arriba' | 'abajo' | 'aparte';
/** 'mas': entre mas alto, mejor. 'menos': entre mas bajo, mejor. 'conteo': se lee el numero de arriba, no el porcentaje. */
export type SentidoDeIndicador = 'mas' | 'menos' | 'conteo';
export const FORMA_DE_INDICADOR: { [K in ClaveDeIndicador]: { sentido: SentidoDeIndicador; grupos: readonly (readonly [string, PapelDeGrupo])[] } } = {
  puntualidad: { sentido: 'mas', grupos: [['a_tiempo', 'arriba'], ['tarde', 'abajo'], ['vencida', 'abajo'], ['en_plazo', 'aparte'], ['cancelada', 'aparte']] },
  promesas: { sentido: 'mas', grupos: [['cumplida', 'arriba'], ['incumplida', 'abajo'], ['por_vencer', 'aparte'], ['renegociada', 'aparte']] },
  aceptacion: { sentido: 'mas', grupos: [['aceptada', 'arriba'], ['devuelta', 'abajo'], ['por_revisar', 'aparte']] },
  seguimiento: { sentido: 'mas', grupos: [['mismo_dia', 'arriba'], ['despues', 'abajo'], ['sin_atender', 'abajo'], ['toca_hoy', 'aparte'], ['retirada', 'aparte']] },
  arrastre: { sentido: 'menos', grupos: [['siguio_abierto', 'arriba'], ['cerrado', 'abajo'], ['de_hoy', 'aparte']] },
  sin_control: { sentido: 'conteo', grupos: [['sin_control', 'arriba'], ['con_control', 'abajo'], ...TRAMOS_DE_BANDEJA.map((t) => [t, 'aparte'] as const)] },
};

export interface GrupoArmado<T> { clave: string; papel: PapelDeGrupo; cuenta: number; renglones: T[] }
export interface IndicadorArmado<T> {
  clave: ClaveDeIndicador; sentido: SentidoDeIndicador; numerador: number; denominador: number; pb: number | null; grupos: GrupoArmado<T>[];
}
/** Reparte los renglones en sus grupos, en el orden fijo de la forma, y saca la razon. `tope` limita los renglones que viajan, no la cuenta. */
export function armarIndicador<T>(clave: ClaveDeIndicador, renglones: readonly (readonly [string | null, T])[], tope = 500): IndicadorArmado<T> {
  const forma = FORMA_DE_INDICADOR[clave];
  const grupos = forma.grupos.map(([g, papel]): GrupoArmado<T> => {
    const suyos = renglones.filter(([k]) => k === g).map(([, r]) => r);
    return { clave: g, papel, cuenta: suyos.length, renglones: suyos.slice(0, tope) };
  });
  const suma = (papeles: PapelDeGrupo[]): number => grupos.filter((g) => papeles.includes(g.papel)).reduce((s, g) => s + g.cuenta, 0);
  const numerador = suma(['arriba']), denominador = suma(['arriba', 'abajo']);
  return { clave, sentido: forma.sentido, numerador, denominador, pb: razonPb(numerador, denominador), grupos };
}
