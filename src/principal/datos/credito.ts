import type Database from 'better-sqlite3';
import type { CreditoDelAnio, VersionDeMedicion } from '../../compartido/tipos';
import { ANIO_MAXIMO, ANIO_MINIMO, OBJETIVO_POR_DEFECTO_PB, mesesDelAnio, resumenDeCredito, tablaDeCredito } from '../../dominio/credito';
import { hoyLocal } from '../../dominio/fechas';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';

// Compras a credito (H03.8). Solo lee. Las mediciones no se editan ni se borran: corregir un mes agrega otra version.

/** Las tablas llegan con la migracion de F03. */
export const hayCredito = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'medicion_credito'").get() !== undefined;

interface FilaMedicion { mes: string; version: number; total_centavos: number; credito_centavos: number; fuente: string; registrada_en: string }

/** Todas las versiones de un mes, de la mas nueva a la mas vieja. */
export function versionesDelMes(db: Database.Database, espacioId: string, mes: string): VersionDeMedicion[] {
  return (db.prepare('SELECT mes, version, total_centavos, credito_centavos, fuente, registrada_en FROM medicion_credito WHERE espacio_id = ? AND mes = ? ORDER BY version DESC')
    .all(espacioId, mes) as FilaMedicion[]).map((f) => ({
    version: f.version, totalCentavos: f.total_centavos, creditoCentavos: f.credito_centavos, fuente: f.fuente, registradaEn: f.registrada_en,
  }));
}

/** La meta de un año. Sin fila: el objetivo del documento (70 %) y sin estimado. */
export function metaDelAnio(db: Database.Database, espacioId: string, anio: number): { objetivoPb: number; estimadoCentavos: number | null; fijada: boolean } {
  const f = db.prepare('SELECT objetivo_pb, estimado_centavos FROM meta_credito WHERE espacio_id = ? AND anio = ?').get(espacioId, anio) as { objetivo_pb: number; estimado_centavos: number | null } | undefined;
  return f ? { objetivoPb: f.objetivo_pb, estimadoCentavos: f.estimado_centavos, fijada: true } : { objetivoPb: OBJETIVO_POR_DEFECTO_PB, estimadoCentavos: null, fijada: false };
}

/** La pantalla «Crédito 70 %» (11.10): meta, tabla mensual con acumulado, avance y ritmo necesario. */
export function consultarCredito(l: Lector, ahora: string, pedido?: number): CreditoDelAnio {
  const hoy = hoyLocal(ahora, l.zona), mesActual = hoy.slice(0, 7), anio = pedido ?? Number(hoy.slice(0, 4));
  if (!Number.isInteger(anio) || anio < ANIO_MINIMO || anio > ANIO_MAXIMO) throw new ErrorOperacion('ANIO_INVALIDO');
  const base = { ahora, hoy, zona: l.zona, anio, mesActual };
  if (!hayCredito(l.db)) {
    const meta = { objetivoPb: OBJETIVO_POR_DEFECTO_PB, estimadoCentavos: null, fijada: false };
    return { ...base, disponible: false, meta, meses: [], resumen: resumenDeCredito([], meta, anio), porRegistrar: [] };
  }
  const meta = metaDelAnio(l.db, l.espacioId, anio);
  const meses = mesesDelAnio(anio);
  const versiones = new Map(meses.map((m) => [m, versionesDelMes(l.db, l.espacioId, m)]));
  const tabla = tablaDeCredito(meses.flatMap((mes) => {
    const v = versiones.get(mes)![0];
    return v ? [{ mes, version: v.version, totalCentavos: v.totalCentavos, creditoCentavos: v.creditoCentavos }] : [];
  }));
  return {
    ...base, disponible: true, meta,
    meses: tabla.map((f) => ({ ...f, fuente: versiones.get(f.mes)![0]!.fuente, registradaEn: versiones.get(f.mes)![0]!.registradaEn, versiones: versiones.get(f.mes)! })),
    resumen: resumenDeCredito(tabla, meta, anio),
    // Los meses que ya empezaron y todavia no tienen medicion.
    porRegistrar: meses.filter((m) => m <= mesActual && versiones.get(m)!.length === 0),
  };
}
