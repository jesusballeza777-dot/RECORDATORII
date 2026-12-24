import type Database from 'better-sqlite3';
import { anioPorCerrar, cambioDeAnio } from './cierreAnual';
import type { InformeDePeriodo, InformeEmitido, VersionDeInforme } from '../../compartido/tipos';
import type { MedicionVigente } from '../../dominio/credito';
import { estaVencido, hoyLocal, mesDeUnDia } from '../../dominio/fechas';
import {
  conciliar, creditoDeInforme, diasDelInforme, notaDeInforme, periodoDeInforme, periodoVecinoDeInforme, type ContenidoDeInforme, type ObjetivoDeInforme, type TipoDeInforme,
} from '../../dominio/informe';
import type { Lector } from './consultas';
import { metaDelAnio } from './credito';
import { ErrorOperacion } from './ejecutar';
import { consultarIndicadores } from './indicadores';
import { hayPlan } from './plan';
import { consultarProyecciones } from './proyecciones';
import { tiempoDelPeriodo } from './tiempo';

// F06 · H06.3 Informe mensual y anual con corte. Aqui se LEE: lo que entra a un informe y los informes ya emitidos.
// Un informe emitido es una foto: se muestra tal como se guardo, sin volver a leer nada. Solo la conciliacion mira la base de hoy.

interface FilaInforme { id: string; tipo: TipoDeInforme; periodo: string; version: number; corte: string; contenido: string; creado_en: string }

/** Todas las versiones guardadas de las mediciones de un año. */
export const medicionesDelAnio = (db: Database.Database, espacioId: string, anio: string): MedicionVigente[] =>
  (db.prepare('SELECT mes, version, total_centavos, credito_centavos FROM medicion_credito WHERE espacio_id = ? AND mes BETWEEN ? AND ? ORDER BY mes, version')
    .all(espacioId, `${anio}-01`, `${anio}-12`) as { mes: string; version: number; total_centavos: number; credito_centavos: number }[])
    .map((m) => ({ mes: m.mes, version: m.version, totalCentavos: m.total_centavos, creditoCentavos: m.credito_centavos }));
/** De cada mes, la version mas nueva: la vigente. */
export function vigentes(todas: readonly MedicionVigente[]): MedicionVigente[] {
  const porMes = new Map<string, MedicionVigente>();
  for (const m of todas) if ((porMes.get(m.mes)?.version ?? 0) < m.version) porMes.set(m.mes, m);
  return [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}

/**
 * Lo que entra a un informe, leido en el instante del corte. Un periodo que no existe o que no ha empezado no se lee.
 * Los objetivos van ordenados por nombre: asi dos lecturas de los mismos datos dan exactamente el mismo informe.
 */
export function leerParaInforme(l: Lector, tipo: TipoDeInforme, periodo: string, ahora: string, nota: string | null | undefined): ContenidoDeInforme {
  if (!hayPlan(l.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const dias = diasDelInforme(tipo, periodo);
  if (!dias) throw new ErrorOperacion('PERIODO_INVALIDO');
  const hoy = hoyLocal(ahora, l.zona);
  if (dias.desde > hoy) throw new ErrorOperacion('PERIODO_FUTURO');
  const anio = periodo.slice(0, 4);
  const credito = creditoDeInforme(tipo, periodo, vigentes(medicionesDelAnio(l.db, l.espacioId, anio)), metaDelAnio(l.db, l.espacioId, Number(anio)).objetivoPb, mesDeUnDia(hoy));
  const indicadores = dias.meses.filter((m) => `${m}-01` <= hoy).map((mes) => ({
    mes, valores: consultarIndicadores(l, ahora, 'mes', mes).indicadores.map((i) => ({ clave: i.clave, numerador: i.numerador, denominador: i.denominador, pb: i.pb })),
  }));
  const objetivos = consultarProyecciones(l, ahora).objetivos.map((p): ObjetivoDeInforme => ({
    nombre: p.nombre, fuente: p.fuente, unidad: p.unidad,
    meta: p.meta === null ? null : p.partida + p.sentido * p.meta, actual: p.sinDatos !== null ? null : p.partida + p.sentido * p.logrado,
    proyectado: p.proyectadoComoValor, alcanza: p.alcanza, segunPlan: p.porCurva?.alcanza ?? null, terminado: p.lineal?.terminado ?? false,
    cierrePb: p.credito?.cierrePb ?? null, objetivoPb: p.credito?.objetivoPb ?? null,
  })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const fichas = l.db.prepare('SELECT estado, creada_en, cerrada_en, limite_tipo, limite_vigente FROM ficha WHERE espacio_id = ?').all(l.espacioId) as
    { estado: string; creada_en: string; cerrada_en: string | null; limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null }[];
  const enElPeriodo = (utc: string | null): boolean => { if (utc === null) return false; const d = hoyLocal(utc, l.zona); return d >= dias.desde && d <= dias.hasta; };
  const abiertas = fichas.filter((f) => f.estado !== 'completada' && f.estado !== 'cancelada');
  return {
    forma: 1, tipo, periodo, desde: dias.desde, hasta: dias.hasta, enCurso: dias.hasta >= hoy, nota: notaDeInforme(nota), credito, indicadores, objetivos,
    pendientes: {
      creados: fichas.filter((f) => enElPeriodo(f.creada_en)).length,
      completados: fichas.filter((f) => f.estado === 'completada' && enElPeriodo(f.cerrada_en)).length,
      cancelados: fichas.filter((f) => f.estado === 'cancelada' && enElPeriodo(f.cerrada_en)).length,
      abiertosAlCorte: abiertas.length,
      vencidosAlCorte: abiertas.filter((f) => f.limite_tipo !== null && f.limite_vigente !== null && estaVencido({ tipo: f.limite_tipo, valor: f.limite_vigente }, ahora, l.zona)).length,
    },
    tiempo: tiempoDelPeriodo(l, ahora, dias.desde, dias.hasta),
  };
}

const aVersion = (f: FilaInforme): VersionDeInforme => ({ id: f.id, version: f.version, origen: 'generado', corte: f.corte, creadoEn: f.creado_en });
export const versionesDe = (db: Database.Database, espacioId: string, tipo: TipoDeInforme, periodo: string): FilaInforme[] =>
  db.prepare('SELECT id, tipo, periodo, version, corte, contenido, creado_en FROM informe WHERE espacio_id = ? AND tipo = ? AND periodo = ? ORDER BY version DESC').all(espacioId, tipo, periodo) as FilaInforme[];

/**
 * El informe de un periodo (el de hoy si no se dice otro): su version mas nueva, o la que se pida; todas sus versiones;
 * su conciliacion con las mediciones de la base; y los periodos que ya tienen informe. Sin informe emitido, informe es null.
 */
export function consultarInforme(l: Lector, ahora: string, tipo: TipoDeInforme, pedido?: string | null, version?: number | null): InformeDePeriodo {
  const hoy = hoyLocal(ahora, l.zona), actual = periodoDeInforme(tipo, hoy), periodo = pedido ?? actual;
  const dias = diasDelInforme(tipo, periodo);
  if (!dias) throw new ErrorOperacion('PERIODO_INVALIDO');
  const base = { ahora, hoy, zona: l.zona, tipo, periodo, desde: dias.desde, hasta: dias.hasta, anterior: diasDelInforme(tipo, periodoVecinoDeInforme(tipo, periodo, -1)) ? periodoVecinoDeInforme(tipo, periodo, -1) : null,
    siguiente: periodo < actual ? periodoVecinoDeInforme(tipo, periodo, 1) : null, esActual: periodo === actual, futuro: dias.desde > hoy };
  if (!hayPlan(l.db)) return { ...base, disponible: false, versiones: [], informe: null, conciliacion: null, emitidos: [], cambioDeAnio: null, porCerrar: null };
  const filas = versionesDe(l.db, l.espacioId, tipo, periodo);
  const elegida = version === null || version === undefined ? filas[0] : filas.find((f) => f.version === version);
  if (version !== null && version !== undefined && !elegida) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
  const informe: InformeEmitido | null = elegida ? { ...aVersion(elegida), periodo, contenido: JSON.parse(elegida.contenido) as ContenidoDeInforme } : null;
  const emitidos = l.db.prepare('SELECT periodo, COUNT(*) AS versiones, MAX(corte) AS corte FROM informe WHERE espacio_id = ? AND tipo = ? GROUP BY periodo ORDER BY periodo DESC LIMIT 60')
    .all(l.espacioId, tipo) as { periodo: string; versiones: number; corte: string }[];
  return {
    ...base, disponible: true, versiones: filas.map(aVersion), informe,
    conciliacion: informe ? conciliar(tipo, periodo, informe.contenido.credito, medicionesDelAnio(l.db, l.espacioId, periodo.slice(0, 4))) : null,
    emitidos,
    cambioDeAnio: tipo === 'anual' ? cambioDeAnio(l.db, l.espacioId, Number(periodo), hoy) : null,
    porCerrar: anioPorCerrar(l.db, l.espacioId, hoy, l.zona),
  };
}
