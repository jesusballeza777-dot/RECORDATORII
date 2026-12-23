import type Database from 'better-sqlite3';
import type { Agenda, BloqueDeAgenda, DiaDeSemana, PlaneadaSinHorario, TipoDeBloque } from '../../compartido/tipos';
import { acomodar, capacidadDelDia, encimados, sugerirMovible, type BloqueDelDia } from '../../dominio/agenda';
import { aHora } from '../../dominio/calculos';
import { calendarioDe, esLaboral } from '../../dominio/calendario';
import { minutosDeComida, type ConfigJornada } from '../../dominio/configuracion';
import { estaCerrada, type Estado } from '../../dominio/estados';
import { diaDeSemanaDe, diaValido, hoyLocal, sumarDias } from '../../dominio/fechas';
import { leerConfiguracion } from './configuracion';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';
import { prioridadesDe } from './prioridades';

// La agenda del dia (H03.5, 11.8): bloques, lo planeado sin horario y la capacidad (15.2). Solo lee.

export interface FilaBloque {
  id: string; espacio_id: string; fecha: string; inicio_min: number; fin_min: number;
  tipo: TipoDeBloque; ficha_id: string | null; titulo: string | null;
}

/** La tabla llega con la migracion de F03. */
export const hayAgenda = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'bloque'").get() !== undefined;

/** Estados en los que el trabajo es de Francisco: lo planeado para un dia se cuenta en estos (igual que «para hoy»). */
const DE_TRABAJO = "('lista', 'en_curso')";

interface FilaDeBloque extends FilaBloque { numero: number | null; estado: Estado | null; titulo_ficha: string | null; texto_original: string | null }
interface FilaPlaneada {
  id: string; numero: number; version: number; titulo: string | null; texto_original: string; estado: Estado;
  duracion_min: number | null; limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null;
  en_otros_dias: number;
}

const tituloDe = (titulo: string | null, texto: string): string => (titulo && titulo.trim() !== '' ? titulo : texto.split('\n')[0]!.slice(0, 120));
const limiteEnDia = (f: { limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null }, zona: string): string | null =>
  (f.limite_vigente === null ? null : f.limite_tipo === 'dia' ? f.limite_vigente : hoyLocal(f.limite_vigente, zona));

interface Dia { bloques: BloqueDelDia[]; filas: FilaDeBloque[]; planeadas: FilaPlaneada[] }

function leerDia(l: Lector, fecha: string, hoy: string): Dia {
  const filas = l.db.prepare(`SELECT b.*, f.numero, f.estado, f.titulo AS titulo_ficha, f.texto_original FROM bloque b LEFT JOIN ficha f ON f.id = b.ficha_id
    WHERE b.espacio_id = ? AND b.fecha = ? ORDER BY b.inicio_min, b.fin_min, b.id`).all(l.espacioId, fecha) as FilaDeBloque[];
  const planeadas = l.db.prepare(`SELECT id, numero, version, titulo, texto_original, estado, duracion_min, limite_tipo, limite_vigente,
      (SELECT COALESCE(SUM(o.fin_min - o.inicio_min), 0) FROM bloque o WHERE o.ficha_id = ficha.id AND o.tipo = 'trabajo' AND o.fecha <> ?) AS en_otros_dias
    FROM ficha WHERE espacio_id = ? AND plan_fecha = ? AND estado IN ${DE_TRABAJO} ORDER BY numero`).all(fecha, l.espacioId, fecha) as FilaPlaneada[];
  const bloques = filas.map((b): BloqueDelDia => ({
    id: b.id, inicio: b.inicio_min, fin: b.fin_min, tipo: b.tipo, fichaId: b.ficha_id,
    cuenta: !(b.estado !== null && estaCerrada(b.estado) && fecha > hoy),
  }));
  return { bloques, filas, planeadas };
}

const calcular = (j: ConfigJornada, laboral: boolean, d: Dia) =>
  capacidadDelDia(j, laboral, d.bloques, d.planeadas.map((p) => ({ fichaId: p.id, duracionMin: p.duracion_min, enOtrosDias: p.en_otros_dias })));

export function consultarAgenda(l: Lector, ahora: string, pedida?: string): Agenda {
  const hoy = hoyLocal(ahora, l.zona);
  let fecha = hoy;
  if (pedida !== undefined) { try { fecha = diaValido(pedida); } catch { throw new ErrorOperacion('FECHA_INVALIDA'); } }
  const jornada = leerConfiguracion(l.db, l.espacioId).jornada;
  const calendario = calendarioDe(jornada);
  const base = {
    ahora, hoy, zona: l.zona, fecha, laboral: esLaboral(fecha, calendario), inhabil: jornada.nombres?.[fecha] ?? null,
    jornada: { inicio: jornada.inicio, fin: jornada.fin, comidaMin: minutosDeComida(jornada) },
  };
  const lunes = sumarDias(fecha, 1 - diaDeSemanaDe(fecha));
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  if (!hayAgenda(l.db)) {
    const vacio = capacidadDelDia(jornada, base.laboral, [], []).capacidad;
    return { ...base, bloques: [], sinHorario: [], capacidad: vacio, sugerencia: null, atrasadas: { cuantas: 0, minutos: 0 },
      semana: dias.map((d) => ({ fecha: d, laboral: esLaboral(d, calendario), disponibles: 0, planeados: 0, exceso: 0, bloques: 0 })), abiertas: [] };
  }
  const d = leerDia(l, fecha, hoy);
  const { capacidad, reparto } = calcular(jornada, base.laboral, d);
  const carriles = acomodar(d.bloques), encima = encimados(d.bloques);
  const bloques = d.filas.map((b, i): BloqueDeAgenda => ({
    id: b.id, fecha: b.fecha, inicio: aHora(b.inicio_min), fin: aHora(b.fin_min), inicioMin: b.inicio_min, finMin: b.fin_min, tipo: b.tipo,
    titulo: b.titulo && b.titulo.trim() !== '' ? b.titulo : tituloDe(b.titulo_ficha, b.texto_original ?? ''),
    ficha: b.ficha_id && b.numero !== null && b.estado !== null ? { id: b.ficha_id, numero: b.numero, estado: b.estado, cerrada: estaCerrada(b.estado) } : null,
    encimado: encima.has(b.id), cuenta: d.bloques[i]!.cuenta,
    carril: carriles.get(b.id)?.carril ?? 0, carriles: carriles.get(b.id)?.carriles ?? 1,
  }));
  const porFicha = new Map(reparto.map((x) => [x.fichaId, x]));
  const sinHorario = d.planeadas.filter((p) => porFicha.get(p.id)!.falta !== 0).map((p): PlaneadaSinHorario => ({
    fichaId: p.id, numero: p.numero, version: p.version, titulo: tituloDe(p.titulo, p.texto_original), estado: p.estado,
    duracionMin: p.duracion_min, enBloquesMin: porFicha.get(p.id)!.enBloques, faltaMin: porFicha.get(p.id)!.falta, limiteDia: limiteEnDia(p, l.zona),
  }));
  // Si el dia se pasa, primero se propone mover algo que todavia no tiene horario; si todo lo tiene, cualquiera de las planeadas.
  const resultados = new Set(prioridadesDe(l.db, l.espacioId, fecha));                    // un resultado del dia no se propone mover
  const movibles = (lista: FilaPlaneada[]) => sugerirMovible(fecha, lista.filter((p) => !resultados.has(p.id)).map((p) => ({ fichaId: p.id, limiteDia: limiteEnDia(p, l.zona), enCurso: p.estado === 'en_curso' })));
  const movible = capacidad.exceso > 0
    ? movibles(d.planeadas.filter((p) => (porFicha.get(p.id)!.falta ?? 0) > 0)) ?? movibles(d.planeadas.filter((p) => porFicha.get(p.id)!.falta === 0))
    : null;
  const elegida = movible ? d.planeadas.find((p) => p.id === movible.fichaId)! : null;
  const atrasadas = fecha === hoy
    ? l.db.prepare(`SELECT COUNT(*) AS cuantas, COALESCE(SUM(duracion_min), 0) AS minutos FROM ficha WHERE espacio_id = ? AND plan_fecha < ? AND estado IN ${DE_TRABAJO}`)
      .get(l.espacioId, hoy) as { cuantas: number; minutos: number }
    : { cuantas: 0, minutos: 0 };
  const semana = dias.map((dia): DiaDeSemana => {
    const x = dia === fecha ? d : leerDia(l, dia, hoy);
    const laboral = esLaboral(dia, calendario);
    const c = dia === fecha ? capacidad : calcular(jornada, laboral, x).capacidad;
    return { fecha: dia, laboral, disponibles: c.disponibles, planeados: c.planeados, exceso: c.exceso, bloques: x.bloques.length };
  });
  const abiertas = (l.db.prepare(`SELECT id, numero, titulo, texto_original, duracion_min, plan_fecha FROM ficha
    WHERE espacio_id = ? AND estado NOT IN ('bandeja', 'completada', 'cancelada') ORDER BY (plan_fecha IS NULL), plan_fecha, numero LIMIT 300`).all(l.espacioId) as
    { id: string; numero: number; titulo: string | null; texto_original: string; duracion_min: number | null; plan_fecha: string | null }[])
    .map((f) => ({ id: f.id, numero: f.numero, titulo: tituloDe(f.titulo, f.texto_original), duracionMin: f.duracion_min, planFecha: f.plan_fecha }));
  return {
    ...base, bloques, sinHorario, capacidad,
    sugerencia: elegida && movible ? { fichaId: elegida.id, numero: elegida.numero, limiteDia: movible.limiteDia } : null,
    atrasadas, semana, abiertas,
  };
}

/** Los bloques de una ficha de hoy en adelante, para decirlo en su ficha. */
export function bloquesDeFicha(l: Lector, fichaId: string, hoy: string): { id: string; fecha: string; inicio: string; fin: string }[] {
  if (!hayAgenda(l.db)) return [];
  return (l.db.prepare('SELECT id, fecha, inicio_min, fin_min FROM bloque WHERE ficha_id = ? AND espacio_id = ? AND fecha >= ? ORDER BY fecha, inicio_min')
    .all(fichaId, l.espacioId, hoy) as { id: string; fecha: string; inicio_min: number; fin_min: number }[])
    .map((b) => ({ id: b.id, fecha: b.fecha, inicio: aHora(b.inicio_min), fin: aHora(b.fin_min) }));
}
