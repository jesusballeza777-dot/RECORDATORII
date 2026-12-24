import type Database from 'better-sqlite3';
import type { BloquePlaneado, RelojEnCurso, DatosDeTiempo, DiaDeTiempo, FichaDeTiempo, RenglonDeTiempo, TiempoDeFicha, TramoDeTiempo } from '../../compartido/tipos';
import { minutosOcupados, type Tramo } from '../../dominio/calculos';
import type { Estado } from '../../dominio/estados';
import { alMinuto, diaValido, horaLocal, hoyLocal, inicioDelDia, lunesDe, minutosEntre, sumarDias } from '../../dominio/fechas';
import { CATEGORIAS_DE_TIEMPO, diferenciaDeTiempo, minutosDeTramo, relojOlvidado, resumenDeTramos, type CategoriaDeTiempo, type TramoReal } from '../../dominio/tiempo';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';

// Registro de tiempo (F05, H05.3) y «planeado contra real» (M10). Aqui solo se LEE.
// Un tramo cuenta en el dia en que empezo. Lo planeado son los bloques de Trabajo y Reunion de la Agenda de ese dia.

const hayTabla = (db: Database.Database, nombre: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre) !== undefined;
const tituloDe = (titulo: string | null, texto: string): string => (titulo && titulo.trim() !== '' ? titulo : texto.split('\n')[0]!.slice(0, 120));

interface Fila {
  id: string; version: number; fecha: string; inicio: string; fin: string | null; categoria: CategoriaDeTiempo; ficha_id: string | null;
  nota: string | null; origen: 'reloj' | 'a_mano'; anulado_en: string | null; motivo_anulado: string | null;
  numero: number | null; titulo: string | null; texto_original: string | null; estado: Estado | null;
}
const SELECCION = `SELECT r.id, r.version, r.fecha, r.inicio, r.fin, r.categoria, r.ficha_id, r.nota, r.origen, r.anulado_en, r.motivo_anulado,
  f.numero, f.titulo, f.texto_original, f.estado FROM registro_tiempo r LEFT JOIN ficha f ON f.id = r.ficha_id`;
const fichaDe = (x: Fila): FichaDeTiempo | null =>
  (x.ficha_id === null || x.numero === null ? null : { id: x.ficha_id, numero: x.numero, titulo: tituloDe(x.titulo, x.texto_original ?? ''), estado: x.estado! });
const aTramo = (x: Fila, ahora: string, encimados: Set<string>, zona: string): TramoDeTiempo => ({
  id: x.id, version: x.version, fecha: x.fecha, inicio: x.inicio, fin: x.fin, minutos: minutosDeTramo(x, ahora), categoria: x.categoria, ficha: fichaDe(x),
  desde: horaLocal(x.inicio, zona), hasta: x.fin === null ? null : horaLocal(x.fin, zona),
  desdeMin: minutosEntre(inicioDelDia(x.fecha, zona), x.inicio), hastaMin: minutosEntre(inicioDelDia(x.fecha, zona), x.inicio) + minutosDeTramo(x, ahora),
  cruzaDia: hoyLocal(x.fin ?? alMinuto(ahora), zona) !== x.fecha,
  nota: x.nota, origen: x.origen, anulado: x.anulado_en === null ? null : { en: x.anulado_en, motivo: x.motivo_anulado ?? '' },
  seEncima: encimados.has(x.id), olvidado: relojOlvidado(x, ahora),
});
const real = (x: Fila): TramoReal => ({ id: x.id, inicio: x.inicio, fin: x.fin, categoria: x.categoria, fichaId: x.ficha_id });
/** null cuando no hay ninguno: «sin plan» no es lo mismo que «0 minutos planeados». */
const union = (t: Tramo[]): number | null => (t.length === 0 ? null : minutosOcupados(t));

/** El reloj que corre ahora, si corre. */
function enCurso(l: Lector, ahora: string): TramoDeTiempo | null {
  const x = l.db.prepare(`${SELECCION} WHERE r.espacio_id = ? AND r.fin IS NULL`).get(l.espacioId) as Fila | undefined;
  return x ? aTramo(x, ahora, new Set(), l.zona) : null;
}

interface Bloque { fecha: string; inicio_min: number; fin_min: number; tipo: 'trabajo' | 'reunion'; ficha_id: string | null; titulo: string | null }
const bloquesDe = (l: Lector, desde: string, hasta: string): Bloque[] => (hayTabla(l.db, 'bloque')
  ? l.db.prepare("SELECT fecha, inicio_min, fin_min, tipo, ficha_id, titulo FROM bloque WHERE espacio_id = ? AND fecha BETWEEN ? AND ? AND tipo IN ('trabajo', 'reunion') ORDER BY fecha, inicio_min, fin_min, id").all(l.espacioId, desde, hasta) as Bloque[]
  : []);
const aTramos = (b: Bloque[]): Tramo[] => b.map((x) => ({ inicio: x.inicio_min, fin: x.fin_min }));

export function consultarTiempo(l: Lector, ahora: string, pedido?: string | null): DatosDeTiempo {
  if (!hayTabla(l.db, 'registro_tiempo')) throw new ErrorOperacion('NO_ENCONTRADA');
  const hoy = hoyLocal(ahora, l.zona), dia = pedido ?? hoy;
  try { diaValido(dia); } catch { throw new ErrorOperacion('FECHA_INVALIDA'); }
  if (dia > hoy) throw new ErrorOperacion('FECHA_FUTURA');

  const filas = l.db.prepare(`${SELECCION} WHERE r.espacio_id = ? AND r.fecha = ? ORDER BY r.inicio, r.creado_en, r.id`).all(l.espacioId, dia) as Fila[];
  // La semana del dia que se mira, con un dia de mas a cada lado: un tramo puede terminar pasada la medianoche y encimarse
  // con los del dia siguiente. Ese rato cuenta una sola vez, en el dia del tramo que empezo primero.
  const lunes = lunesDe(dia), domingo = sumarDias(lunes, 6);
  const cerca = l.db.prepare(`${SELECCION} WHERE r.espacio_id = ? AND r.fecha BETWEEN ? AND ? AND r.anulado_en IS NULL`)
    .all(l.espacioId, sumarDias(lunes, -1), sumarDias(domingo, 1)) as Fila[];
  const delDia = (d: string): TramoReal[] => cerca.filter((x) => x.fecha === d).map(real);
  const vecinosDe = (d: string): { anteriores: TramoReal[]; siguientes: TramoReal[] } => ({ anteriores: delDia(sumarDias(d, -1)), siguientes: delDia(sumarDias(d, 1)) });
  const vivos = filas.filter((x) => x.anulado_en === null), r = resumenDeTramos(vivos.map(real), ahora, vecinosDe(dia));
  const bloques = bloquesDe(l, dia, dia), planeadoMin = union(aTramos(bloques));

  // Planeado contra real: un renglon por ficha y, para lo que no es de ninguna ficha, uno por categoria.
  const fichaPorId = new Map<string, FichaDeTiempo>();
  for (const x of vivos) { const f = fichaDe(x); if (f) fichaPorId.set(f.id, f); }
  const conBloque = [...new Set(bloques.flatMap((b) => (b.ficha_id === null ? [] : [b.ficha_id])))].filter((id) => !fichaPorId.has(id));
  if (conBloque.length > 0) {
    const leer = l.db.prepare('SELECT id, numero, titulo, texto_original, estado FROM ficha WHERE id = ? AND espacio_id = ?');
    for (const id of conBloque) {
      const f = leer.get(id, l.espacioId) as { id: string; numero: number; titulo: string | null; texto_original: string; estado: Estado } | undefined;
      if (f) fichaPorId.set(f.id, { id: f.id, numero: f.numero, titulo: tituloDe(f.titulo, f.texto_original), estado: f.estado });
    }
  }
  const renglon = (clave: string, ficha: FichaDeTiempo | null, categoria: CategoriaDeTiempo | null, planeado: number | null, hecho: number | null): RenglonDeTiempo =>
    ({ clave, ficha, categoria, planeadoMin: planeado, realMin: hecho, diferenciaMin: diferenciaDeTiempo(planeado, hecho) });
  const sinFicha = vivos.filter((x) => x.ficha_id === null);
  const comparacion: RenglonDeTiempo[] = [
    ...[...fichaPorId.values()].sort((a, b) => a.numero - b.numero)
      .map((f) => renglon(`ficha:${f.id}`, f, null, union(aTramos(bloques.filter((b) => b.ficha_id === f.id))), r.porFicha.get(f.id) ?? null)),
    ...CATEGORIAS_DE_TIEMPO.map((c) => renglon(`categoria:${c}`, null, c,
      c === 'trabajo' || c === 'reunion' ? union(aTramos(bloques.filter((b) => b.ficha_id === null && b.tipo === c))) : null,
      resumenDeTramos(sinFicha.filter((x) => x.categoria === c).map(real), ahora).realMin))
      .filter((x) => x.planeadoMin !== null || x.realMin !== null),
  ];

  // La semana del dia que se mira: planeado y real de cada dia. De un dia que no ha llegado solo se sabe lo planeado.
  const bloquesDeLaSemana = bloquesDe(l, lunes, domingo);
  const semana: DiaDeTiempo[] = Array.from({ length: 7 }, (_, i) => {
    const d = sumarDias(lunes, i);
    return {
      dia: d, planeadoMin: union(aTramos(bloquesDeLaSemana.filter((b) => b.fecha === d))),
      realMin: d > hoy ? null : resumenDeTramos(delDia(d), ahora, vecinosDe(d)).realMin,
    };
  });

  const fichas = (l.db.prepare(`SELECT id, numero, titulo, texto_original, estado FROM ficha
    WHERE espacio_id = ? AND estado NOT IN ('completada', 'cancelada') ORDER BY (estado = 'en_curso') DESC, numero DESC LIMIT 300`)
    .all(l.espacioId) as { id: string; numero: number; titulo: string | null; texto_original: string; estado: Estado }[])
    .map((f) => ({ id: f.id, numero: f.numero, titulo: tituloDe(f.titulo, f.texto_original), estado: f.estado }));

  return {
    ahora, hoy, zona: l.zona, dia, anterior: sumarDias(dia, -1), siguiente: dia < hoy ? sumarDias(dia, 1) : null, esHoy: dia === hoy,
    enCurso: enCurso(l, ahora),
    tramos: vivos.map((x) => aTramo(x, ahora, r.encimados, l.zona)), anulados: filas.filter((x) => x.anulado_en !== null).map((x) => aTramo(x, ahora, new Set(), l.zona)),
    realMin: r.realMin, brutoMin: r.brutoMin, traslapeMin: r.traslapeMin, porCategoria: r.porCategoria,
    encimaConElAnterior: r.conElAnterior, encimaConElSiguiente: r.conElSiguiente,
    planeadoMin, diferenciaMin: diferenciaDeTiempo(planeadoMin, r.realMin),
    bloques: bloques.map((x): BloquePlaneado => ({ inicioMin: x.inicio_min, finMin: x.fin_min, tipo: x.tipo, titulo: x.titulo, ficha: x.ficha_id === null ? null : fichaPorId.get(x.ficha_id) ?? null })),
    horaActual: horaLocal(ahora, l.zona),
    comparacion, semana, fichas,
  };
}

/**
 * El tiempo de un periodo (informes, H06.3): lo registrado y lo planeado, dia por dia, de `desde` a `hasta` sin pasar de hoy.
 * Un rato encimado cuenta una sola vez, igual que en la pantalla «Tiempo». null = «sin registro» o «sin plan».
 */
export function tiempoDelPeriodo(l: Lector, ahora: string, desde: string, hasta: string): { realMin: number | null; planeadoMin: number | null; diasConRegistro: number } {
  const hoy = hoyLocal(ahora, l.zona), fin = hasta < hoy ? hasta : hoy;
  if (!hayTabla(l.db, 'registro_tiempo') || fin < desde) return { realMin: null, planeadoMin: null, diasConRegistro: 0 };
  const filas = l.db.prepare(`${SELECCION} WHERE r.espacio_id = ? AND r.fecha BETWEEN ? AND ? AND r.anulado_en IS NULL ORDER BY r.inicio, r.creado_en, r.id`)
    .all(l.espacioId, sumarDias(desde, -1), sumarDias(fin, 1)) as Fila[];
  const porDia = new Map<string, TramoReal[]>();
  for (const x of filas) porDia.set(x.fecha, [...(porDia.get(x.fecha) ?? []), real(x)]);
  const delDia = (d: string): TramoReal[] => porDia.get(d) ?? [];
  const bloques = bloquesDe(l, desde, fin);
  let realMin: number | null = null, planeadoMin: number | null = null, diasConRegistro = 0;
  for (let d = desde; d <= fin; d = sumarDias(d, 1)) {
    const r = resumenDeTramos(delDia(d), ahora, { anteriores: delDia(sumarDias(d, -1)), siguientes: delDia(sumarDias(d, 1)) }).realMin;
    if (r !== null) { realMin = (realMin ?? 0) + r; diasConRegistro += 1; }
    const p = union(aTramos(bloques.filter((b) => b.fecha === d)));
    if (p !== null) planeadoMin = (planeadoMin ?? 0) + p;
  }
  return { realMin, planeadoMin, diasConRegistro };
}

/** Solo el reloj que corre: lo pide el marco del programa cada medio minuto. */
export const consultarRelojEnCurso = (l: Lector, ahora: string): RelojEnCurso =>
  ({ ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona, enCurso: hayTabla(l.db, 'registro_tiempo') ? enCurso(l, ahora) : null });

/** Lo estimado de una ficha (su duracion) contra lo real: todos sus tramos vivos, del dia que sean. */
export function consultarTiempoDeFicha(l: Lector, ahora: string, fichaId: string): TiempoDeFicha {
  const hoy = hoyLocal(ahora, l.zona);
  const f = l.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?').get(fichaId, l.espacioId) as { duracion_min?: number | null } | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  const estimadoMin = f.duracion_min ?? null;
  if (!hayTabla(l.db, 'registro_tiempo')) return { ahora, hoy, zona: l.zona, disponible: false, estimadoMin, realMin: null, diferenciaMin: null, tramos: 0, enCurso: null, deEstaFicha: false };
  const suyos = l.db.prepare(`${SELECCION} WHERE r.espacio_id = ? AND r.ficha_id = ? AND r.anulado_en IS NULL`).all(l.espacioId, fichaId) as Fila[];
  const realMin = resumenDeTramos(suyos.map(real), ahora).realMin, corre = enCurso(l, ahora);
  return {
    ahora, hoy, zona: l.zona, disponible: true, estimadoMin, realMin, diferenciaMin: diferenciaDeTiempo(estimadoMin, realMin), tramos: suyos.length,
    enCurso: corre, deEstaFicha: corre?.ficha?.id === fichaId,
  };
}
