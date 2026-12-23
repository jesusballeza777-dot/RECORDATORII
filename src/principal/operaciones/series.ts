import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoSerie } from '../../compartido/tipos';
import type { Calendario } from '../../dominio/calendario';
import { diaValido, hoyLocal, sumarDias } from '../../dominio/fechas';
import { DIAS_DE_ANTICIPACION, faltantesDeRutina, planDe, tocaEn, type ReglaDeRutina } from '../../dominio/rutinas';
import { ErrorOperacion, cambiarFicha, huellaTexto, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { calendarioDelEspacio, hayRutinas, ocurrenciasQueFaltan, reglaDe, seriesActivas, type FilaSerie } from '../datos/rutinas';
import { textos } from '../../interfaz/textos';
import { cancelarFicha } from './cancelar';
import { conCodigo, type Ctx } from './comun';

// Rutinas (R10, H03.4): lo que se repite. Una rutina no es una ficha: crea una ficha por fecha, sin repetir
// (la pareja rutina + fecha es unica en la base). «Editar una» es editar esa ficha; «editar las futuras» es
// cambiar la rutina; terminar la detiene. Nada de lo ya hecho o ya tocado por Francisco se cambia.

/** Las operaciones que solo mueven rutinas: una ficha que solo ellas han tocado sigue «intacta». */
const DE_RUTINA = ['crearSerie', 'editarSerie', 'generarOcurrencias', 'guardarConfiguracion'];

function serieDelEspacio(tx: Tx, id: string): FilaSerie {
  if (!hayRutinas(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const s = tx.db.prepare('SELECT * FROM serie WHERE id = ? AND espacio_id = ?').get(id, tx.o.espacioId) as FilaSerie | undefined;
  if (!s) throw new ErrorOperacion('NO_ENCONTRADA');
  return s;
}

/** Deja la regla como se guarda: sin lo que no aplica a su frecuencia, con los dias ordenados y sin repetir. */
function reglaLimpia(e: { frecuencia: ReglaDeRutina['frecuencia']; diasSemana?: number[] | null | undefined; diaMes?: number | null | undefined;
  termina?: string | null | undefined; inhabil?: ReglaDeRutina['inhabil'] | undefined }, inicia: string): ReglaDeRutina {
  const regla: ReglaDeRutina = {
    frecuencia: e.frecuencia,
    diasSemana: e.frecuencia === 'semanal' ? [...new Set(e.diasSemana ?? [])].sort((a, b) => a - b) : null,
    diaMes: e.frecuencia === 'mensual' ? e.diaMes ?? null : null,
    inicia: conCodigo(() => diaValido(inicia)),
    termina: e.termina ? conCodigo(() => diaValido(e.termina!)) : null,
    // Diaria ya es «cada dia de trabajo»: no hay dia inhabil que mover.
    inhabil: e.frecuencia === 'diaria' ? 'respetar' : e.inhabil ?? 'respetar',
  };
  const faltantes = faltantesDeRutina(regla);
  if (faltantes.length > 0) throw new ErrorOperacion(faltantes[0]!, { faltantes });
  return regla;
}

const paraElHistorial = (titulo: string, r: ReglaDeRutina): Record<string, unknown> =>
  ({ titulo, frecuencia: r.frecuencia, dias_semana: r.diasSemana, dia_mes: r.diaMes, inicia: r.inicia, termina: r.termina, inhabil: r.inhabil });

/** Crea las fichas que faltan de una rutina dentro de la ventana. La llave rutina + fecha impide repetir (R10). */
function generarDe(tx: Tx, s: FilaSerie, hoy: string, hasta: string, c: Calendario): string[] {
  const fichas: string[] = [];
  for (const o of ocurrenciasQueFaltan({ db: tx.db, espacioId: tx.o.espacioId, zona: '' }, s, hoy, hasta, c)) {
    const { numero } = tx.db.prepare('SELECT COALESCE(MAX(numero), 0) + 1 AS numero FROM ficha WHERE espacio_id = ?').get(tx.o.espacioId) as { numero: number };
    const fichaId = nuevoId();
    // Un dia movido hacia atras que ya paso se planea para hoy: nada nace atrasado.
    const plan = o.plan < hoy ? hoy : o.plan;
    // La ficha nace lista para hacerse: con titulo, que sigue y dia planeado. No pasa por la Bandeja.
    tx.db.prepare(`INSERT INTO ficha (id, espacio_id, numero, texto_original, huella_texto, origen, titulo, estado, siguiente_accion, plan_fecha, creada_en, actualizada_en)
      VALUES (?,?,?,?,?,'manual',?,'lista',?,?,?,?)`).run(fichaId, tx.o.espacioId, numero, s.titulo, huellaTexto(s.titulo), s.titulo, s.titulo, plan, tx.o.ahora, tx.o.ahora);
    tx.db.prepare('INSERT INTO serie_ocurrencia (serie_id, fecha, ficha_id) VALUES (?,?,?)').run(s.id, o.fecha, fichaId);
    tx.evento({ fichaId, tipo: 'capturada', actor: 'sistema', despues: { origen: 'manual', numero, serie_id: s.id, rutina: s.titulo, fecha: o.fecha, plan_fecha: plan } });
    fichas.push(fichaId);
  }
  return fichas;
}

/** Las fichas futuras de la rutina que Francisco no ha tocado: en Lista y sin mas movimientos que los de la propia rutina. */
function futurasIntactas(tx: Tx, serieId: string, hoy: string): (FilaFicha & { fecha_de_rutina: string })[] {
  return tx.db.prepare(`SELECT f.*, o.fecha AS fecha_de_rutina FROM serie_ocurrencia o JOIN ficha f ON f.id = o.ficha_id
    WHERE o.serie_id = ? AND o.fecha > ? AND f.estado = 'lista'
      AND NOT EXISTS (SELECT 1 FROM evento e JOIN operacion op ON op.id = e.operacion_id
        WHERE e.ficha_id = f.id AND op.nombre NOT IN (${DE_RUTINA.map(() => '?').join(', ')}))
      AND NOT EXISTS (SELECT 1 FROM nota n WHERE n.ficha_id = f.id)
    ORDER BY o.fecha`).all(serieId, hoy, ...DE_RUTINA) as (FilaFicha & { fecha_de_rutina: string })[];
}

/** crearSerie (14.2): una rutina activa. Sus fichas de hoy y los 7 dias siguientes nacen en la misma operacion. */
export function crearSerie(tx: Tx, e: Entrada<'crearSerie'>, ctx: Ctx): ResultadoSerie {
  if (!hayRutinas(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const regla = reglaLimpia(e, e.inicia);
  const serieId = nuevoId();
  tx.db.prepare(`INSERT INTO serie (id, espacio_id, titulo, frecuencia, dias_semana, dia_mes, inicia, termina, inhabil) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(serieId, tx.o.espacioId, e.titulo, regla.frecuencia, regla.diasSemana ? JSON.stringify(regla.diasSemana) : null, regla.diaMes, regla.inicia, regla.termina, regla.inhabil);
  tx.evento({ tipo: 'rutina', despues: { accion: 'creada', serie_id: serieId, ...paraElHistorial(e.titulo, regla) } });
  const hoy = hoyLocal(tx.o.ahora, ctx.zona);
  const fichas = generarDe(tx, serieDelEspacio(tx, serieId), hoy, sumarDias(hoy, DIAS_DE_ANTICIPACION), calendarioDelEspacio(tx.db, tx.o.espacioId));
  return { serieId, creadas: fichas.length, fichas, canceladas: 0 };
}

/**
 * editarSerie («editar las futuras», R10): cambia la regla de hoy en adelante. Las fichas futuras que nadie ha tocado
 * siguen a la rutina: cambian de nombre o de dia, y las que ya no tocan se cancelan con su motivo. Las de hoy, las
 * pasadas y las que Francisco ya movio se quedan como estan.
 */
export function editarSerie(tx: Tx, e: Entrada<'editarSerie'>, ctx: Ctx): ResultadoSerie {
  const s = serieDelEspacio(tx, e.serieId);
  if (s.activa !== 1) throw new ErrorOperacion('RUTINA_TERMINADA');
  const antes = reglaDe(s);
  const regla = reglaLimpia(e, s.inicia);
  const [a, d] = [paraElHistorial(s.titulo, antes), paraElHistorial(e.titulo, regla)];
  const cambiados = Object.keys(d).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(d[k]));
  if (cambiados.length === 0) return { serieId: s.id, creadas: 0, fichas: [], canceladas: 0 };
  tx.db.prepare('UPDATE serie SET titulo = ?, frecuencia = ?, dias_semana = ?, dia_mes = ?, termina = ?, inhabil = ? WHERE id = ?')
    .run(e.titulo, regla.frecuencia, regla.diasSemana ? JSON.stringify(regla.diasSemana) : null, regla.diaMes, regla.termina, regla.inhabil, s.id);
  tx.evento({
    tipo: 'rutina', antes: Object.fromEntries(cambiados.map((k) => [k, a[k]])),
    despues: { accion: 'editada', serie_id: s.id, titulo: e.titulo, ...Object.fromEntries(cambiados.map((k) => [k, d[k]])) },
  });
  const hoy = hoyLocal(tx.o.ahora, ctx.zona), c = calendarioDelEspacio(tx.db, tx.o.espacioId);
  let canceladas = 0;
  const movidas: string[] = [];
  for (const f of futurasIntactas(tx, s.id, hoy)) {
    if (!tocaEn(regla, f.fecha_de_rutina, c)) { cancelarFicha(tx, f, e.motivo); canceladas += 1; movidas.push(f.id); continue; }
    const plan = planDe(regla, f.fecha_de_rutina, c);
    const cambios: Partial<FilaFicha> = {
      ...(e.titulo !== s.titulo ? { titulo: e.titulo, ...(f.siguiente_accion === s.titulo ? { siguiente_accion: e.titulo } : {}) } : {}),
      ...(plan !== f.plan_fecha && plan >= hoy ? { plan_fecha: plan } : {}),
    };
    if (Object.keys(cambios).length > 0) { cambiarFicha(tx, f, 'editada', cambios); movidas.push(f.id); }
  }
  const fichas = generarDe(tx, serieDelEspacio(tx, s.id), hoy, sumarDias(hoy, DIAS_DE_ANTICIPACION), c);
  return { serieId: s.id, creadas: fichas.length, fichas: [...movidas, ...fichas], canceladas };
}

/**
 * «Cambiar un dia inhabil recalcula lo futuro» (H03.1): al guardar la jornada, las fichas futuras de las rutinas que nadie
 * ha tocado siguen al calendario nuevo. Cambian de dia planeado segun la regla de la rutina; la de una rutina diaria cuyo dia
 * dejo de trabajarse se cancela con su motivo (queda en Archivo). Lo de hoy, lo pasado y lo que Francisco ya movio no se toca.
 */
export function recalcularRutinas(tx: Tx, ctx: Ctx): { movidas: number; canceladas: number } {
  if (!hayRutinas(tx.db)) return { movidas: 0, canceladas: 0 };
  const hoy = hoyLocal(tx.o.ahora, ctx.zona), c = calendarioDelEspacio(tx.db, tx.o.espacioId);
  let movidas = 0, canceladas = 0;
  for (const s of seriesActivas({ db: tx.db, espacioId: tx.o.espacioId, zona: ctx.zona })) {
    const regla = reglaDe(s);
    for (const f of futurasIntactas(tx, s.id, hoy)) {
      if (!tocaEn(regla, f.fecha_de_rutina, c)) { cancelarFicha(tx, f, textos.rutinas.motivoDiaSinTrabajo); canceladas += 1; continue; }
      const plan = planDe(regla, f.fecha_de_rutina, c);
      if (plan !== f.plan_fecha && plan >= hoy) { cambiarFicha(tx, f, 'editada', { plan_fecha: plan }); movidas += 1; }
    }
  }
  return { movidas, canceladas };
}

/** terminarSerie: la rutina deja de crear fichas. Las futuras que nadie ha tocado se cancelan con su motivo; lo demas se queda. */
export function terminarSerie(tx: Tx, e: Entrada<'terminarSerie'>, ctx: Ctx): ResultadoSerie {
  const s = serieDelEspacio(tx, e.serieId);
  if (s.activa !== 1) return { serieId: s.id, creadas: 0, fichas: [], canceladas: 0 };
  const hoy = hoyLocal(tx.o.ahora, ctx.zona);
  // Termina hoy; una rutina que aun no empezaba conserva sus fechas.
  const termina = s.inicia <= hoy && (s.termina === null || s.termina > hoy) ? hoy : s.termina;
  tx.db.prepare('UPDATE serie SET activa = 0, termina = ? WHERE id = ?').run(termina, s.id);
  tx.evento({ tipo: 'rutina', antes: { termina: s.termina }, despues: { accion: 'terminada', serie_id: s.id, titulo: s.titulo, termina }, motivo: e.motivo });
  const fichas: string[] = [];
  for (const f of futurasIntactas(tx, s.id, hoy)) { cancelarFicha(tx, f, e.motivo); fichas.push(f.id); }
  return { serieId: s.id, creadas: 0, fichas, canceladas: fichas.length };
}

/**
 * generarOcurrencias (14.2): crea las fichas de las rutinas activas, solo para hoy y los 7 dias siguientes.
 * Llamarla dos veces no crea nada la segunda (R10): la pide el programador al abrir y cuando cambia el dia.
 */
export function generarOcurrencias(tx: Tx, e: Entrada<'generarOcurrencias'>, ctx: Ctx): { creadas: number; fichas: string[] } {
  const hoy = hoyLocal(tx.o.ahora, ctx.zona), tope = sumarDias(hoy, DIAS_DE_ANTICIPACION);
  const hasta = e.hasta === undefined ? tope : conCodigo(() => diaValido(e.hasta!));
  if (hasta < hoy || hasta > tope) throw new ErrorOperacion('FUERA_DE_VENTANA');
  if (!hayRutinas(tx.db)) return { creadas: 0, fichas: [] };
  const c = calendarioDelEspacio(tx.db, tx.o.espacioId);
  const fichas = seriesActivas({ db: tx.db, espacioId: tx.o.espacioId, zona: ctx.zona }).flatMap((s) => generarDe(tx, s, hoy, hasta, c));
  return { creadas: fichas.length, fichas };
}
