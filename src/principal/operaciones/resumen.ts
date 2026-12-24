import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoResumen } from '../../compartido/tipos';
import { hoyLocal, lunesDe } from '../../dominio/fechas';
import {
  SECCIONES_DE_RESUMEN, aplicarEdicion, conLoEscritoAMano, cuentaDeRenglones, faltaEnResumen, mismaLectura, mismoResumen, notaLimpia, repartir, semanaQueContiene,
  type ContenidoDeResumen, type SeccionesEditadas,
} from '../../dominio/resumen';
import { decisionDelEspacio } from '../datos/decisiones';
import { ErrorOperacion, fichaDelEspacio, nuevoId, type Tx } from '../datos/ejecutar';
import { hayPlan } from '../datos/plan';
import { informeDelEspacio, leerParaResumen, ultimaVersion } from '../datos/resumen';
import { conCodigo, type Ctx } from './comun';

// Resumen semanal (F04, H04.6): «Cada renglon abre su ficha. Editarlo no cambia los datos».
// Las dos ordenes solo AGREGAN una version del resumen y su renglon en el historial. Ninguna toca una ficha.
// «Cada informe guarda su corte y no se reescribe» (15.3): la base no deja cambiar ni borrar una version.

function guardar(tx: Tx, periodo: string, version: number, corte: string, origen: 'generado' | 'editado', contenido: ContenidoDeResumen): string {
  const id = nuevoId();
  tx.db.prepare("INSERT INTO informe (id, espacio_id, tipo, periodo, version, corte, origen, contenido, creado_en) VALUES (?,?,'semanal',?,?,?,?,?,?)")
    .run(id, tx.o.espacioId, periodo, version, corte, origen, JSON.stringify(contenido), tx.o.ahora);
  return id;
}

/**
 * generarResumen: lee los datos ahora (ese instante es el corte) y guarda una version nueva del resumen de la semana.
 * Sin semana, es la de hoy. Una semana que todavia no empieza no se puede resumir. Volver a generar no borra lo anterior:
 * agrega otra version, que conserva la nota y los renglones escritos a mano. Si los datos siguen igual que en la version
 * mas nueva, no se guarda otra identica: se dice que no hubo cambios.
 */
export function generarResumen(tx: Tx, e: Entrada<'generarResumen'>, ctx: Ctx): ResultadoResumen {
  if (!hayPlan(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const hoy = hoyLocal(tx.o.ahora, ctx.zona);
  const { lunes, domingo } = conCodigo(() => semanaQueContiene(e.semana ?? hoy));
  if (lunes > lunesDe(hoy)) throw new ErrorOperacion('SEMANA_FUTURA');
  const leido = leerParaResumen({ db: tx.db, espacioId: tx.o.espacioId, zona: ctx.zona }, lunes, domingo, tx.o.ahora);
  // Lo escrito a mano en la version anterior (la nota y los renglones propios) pasa a la nueva; lo del programa se vuelve a leer.
  const previa = tx.db.prepare("SELECT id, version, contenido FROM informe WHERE espacio_id = ? AND tipo = 'semanal' AND periodo = ? ORDER BY version DESC LIMIT 1")
    .get(tx.o.espacioId, lunes) as { id: string; version: number; contenido: string } | undefined;
  const anterior = previa === undefined ? null : JSON.parse(previa.contenido) as ContenidoDeResumen;
  const contenido: ContenidoDeResumen = {
    forma: 1, lunes, domingo, nota: anterior?.nota ?? null, secciones: conLoEscritoAMano(repartir(leido.renglones), anterior?.secciones ?? null), cifras: leido.cifras,
  };
  if (previa !== undefined && anterior !== null && mismaLectura(anterior, contenido)) return { informeId: previa.id, periodo: lunes, version: previa.version, cambio: false };
  const version = ultimaVersion(tx.db, tx.o.espacioId, lunes) + 1;
  const id = guardar(tx, lunes, version, tx.o.ahora, 'generado', contenido);
  tx.evento({ tipo: 'informe', despues: { accion: 'generado', informe_id: id, clase: 'semanal', periodo: lunes, domingo, version, renglones: cuentaDeRenglones(contenido.secciones) } });
  return { informeId: id, periodo: lunes, version, cambio: true };
}

/**
 * editarResumen: guarda lo editado como una version nueva, con el mismo corte que la version de la que parte (los datos no se
 * volvieron a leer). Se edita siempre la version mas nueva. Un renglon puede apuntar a una ficha o a una decision que existan.
 */
export function editarResumen(tx: Tx, e: Entrada<'editarResumen'>): ResultadoResumen {
  const base = informeDelEspacio(tx.db, tx.o.espacioId, e.informeId);
  if (base.version !== ultimaVersion(tx.db, tx.o.espacioId, base.periodo)) throw new ErrorOperacion('INFORME_VIEJO');
  const faltas = faltaEnResumen(e.secciones);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const antes = JSON.parse(base.contenido) as ContenidoDeResumen;
  // La pantalla puede decir la ficha por su numero (lo que la persona escribe): aqui se vuelve su identificador.
  const porNumero = (numero: number): string => {
    const id = tx.db.prepare('SELECT id FROM ficha WHERE espacio_id = ? AND numero = ?').pluck().get(tx.o.espacioId, numero) as string | undefined;
    if (id === undefined) throw new ErrorOperacion('FICHA_DE_RENGLON', { numero });
    return id;
  };
  const editadas = Object.fromEntries(SECCIONES_DE_RESUMEN.map((s) => [s, e.secciones[s].map((r) => ({
    id: r.id, texto: r.texto, decisionId: r.decisionId,
    fichaId: r.fichaNumero === undefined ? r.fichaId : r.fichaNumero === null ? null : porNumero(r.fichaNumero),
  }))])) as unknown as SeccionesEditadas;
  const numeroDe = (fichaId: string): number => {
    try { return fichaDelEspacio(tx, fichaId).numero; } catch { throw new ErrorOperacion('FICHA_DE_RENGLON'); }
  };
  const secciones = aplicarEdicion(antes.secciones, editadas, numeroDe);
  for (const r of Object.values(secciones).flat()) if (r.decisionId !== null) decisionDelEspacio(tx.db, tx.o.espacioId, r.decisionId);
  const nota = e.nota === undefined ? antes.nota : notaLimpia(e.nota);
  if (mismoResumen(antes, { nota, secciones })) return { informeId: base.id, periodo: base.periodo, version: base.version, cambio: false };
  const contenido: ContenidoDeResumen = { ...antes, nota, secciones };
  const version = base.version + 1;
  const id = guardar(tx, base.periodo, version, base.corte, 'editado', contenido);
  tx.evento({
    tipo: 'informe', antes: { version: base.version, renglones: cuentaDeRenglones(antes.secciones), nota: antes.nota },
    despues: { accion: 'editado', informe_id: id, clase: 'semanal', periodo: base.periodo, domingo: antes.domingo, version, renglones: cuentaDeRenglones(secciones), nota },
  });
  return { informeId: id, periodo: base.periodo, version, cambio: true };
}
