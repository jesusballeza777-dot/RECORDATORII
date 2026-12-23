import type { Estado } from '../../dominio/estados';
import type { ClaveDeEtapa, Ficha, FichaResumen, LigaAl360, Origen, Tarea360 } from '../../compartido/tipos';

/** Renglon de la tabla ficha tal como lo guarda SQLite (apartado 21.1). */
export interface FilaFicha {
  id: string; espacio_id: string; numero: number; version: number;
  texto_original: string; huella_texto: string; origen: Origen;
  titulo: string | null; resultado_esperado: string | null; criterio: string | null;
  estado: Estado; requiere_validacion: number; requiere_evidencia: number;
  siguiente_accion: string | null; duracion_min: number | null; plan_fecha: string | null;
  limite_tipo: 'instante' | 'dia' | null; limite_original: string | null; limite_vigente: string | null;
  resultado_real: string | null; cerrada_en: string | null; motivo_cierre: string | null;
  archivada_en: string | null; creada_en: string; actualizada_en: string;
  // F02 (migracion 002)
  proveedor_id: string | null; etapa_clave: ClaveDeEtapa | null; taller_id: string | null;
  minimo_respuestas?: number;
  bloqueo_causa?: string | null; bloqueo_responsable?: string | null;
  // F03 (migracion 005)
  tarea360_tipo?: Tarea360 | null; tarea360_folio?: string | null; tarea360_fecha?: string | null;
  pronto_pago_vence?: string | null;
}

/** La tarea del 360 de una ficha, o null. Una base anterior a la 005 no tiene esas columnas. */
export const ligaAl360 = (f: FilaFicha): LigaAl360 | null =>
  (f.tarea360_tipo ? { tipo: f.tarea360_tipo, folio: f.tarea360_folio ?? null, fecha: f.tarea360_fecha ?? null } : null);

/** Lo que viaja a la interfaz: mismos datos, con nombres de TypeScript y sin la huella. */
export const aFicha = (f: FilaFicha): Ficha => ({
  id: f.id, numero: f.numero, version: f.version, textoOriginal: f.texto_original, origen: f.origen,
  titulo: f.titulo, resultadoEsperado: f.resultado_esperado, criterio: f.criterio, estado: f.estado,
  requiereValidacion: f.requiere_validacion === 1, requiereEvidencia: f.requiere_evidencia === 1,
  siguienteAccion: f.siguiente_accion, duracionMin: f.duracion_min, planFecha: f.plan_fecha,
  limiteTipo: f.limite_tipo, limiteOriginal: f.limite_original, limiteVigente: f.limite_vigente,
  resultadoReal: f.resultado_real, cerradaEn: f.cerrada_en, motivoCierre: f.motivo_cierre,
  archivadaEn: f.archivada_en, creadaEn: f.creada_en, actualizadaEn: f.actualizada_en,
  proveedorId: f.proveedor_id ?? null, etapaClave: f.etapa_clave ?? null, tallerId: f.taller_id ?? null,
  tarea360: ligaAl360(f), prontoPagoVence: f.pronto_pago_vence ?? null,
});

const RECORTE_DE_NOMBRE = 80;
/** Como se nombra una ficha dentro de otra: su titulo o el principio de lo capturado. */
export const nombreCorto = (f: Pick<FilaFicha, 'titulo' | 'texto_original'>): string => {
  const t = (f.titulo ?? f.texto_original).replace(/\s+/g, ' ').trim();
  return t.length > RECORTE_DE_NOMBRE ? `${t.slice(0, RECORTE_DE_NOMBRE)}…` : t;
};

const RECORTE = 240;
export const aResumen = (f: FilaFicha): FichaResumen => ({
  id: f.id, numero: f.numero, version: f.version, titulo: f.titulo,
  texto: f.texto_original.length > RECORTE ? `${f.texto_original.slice(0, RECORTE)}…` : f.texto_original,
  origen: f.origen, estado: f.estado, siguienteAccion: f.siguiente_accion, planFecha: f.plan_fecha,
  limiteTipo: f.limite_tipo, limiteVigente: f.limite_vigente,
  creadaEn: f.creada_en, cerradaEn: f.cerrada_en, archivadaEn: f.archivada_en,
  tarea360: ligaAl360(f), prontoPagoVence: f.pronto_pago_vence ?? null,
});
