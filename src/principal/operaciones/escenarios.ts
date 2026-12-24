import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoEscenario } from '../../compartido/tipos';
import {
  baseDeEscenario, faltaEnSupuestos, MAXIMO_DE_ESCENARIOS_POR_OBJETIVO, resolverEscenario, supuestosCambiados, type BaseDeEscenario, type SupuestosDeEscenario,
} from '../../dominio/escenario';
import { hoyLocal } from '../../dominio/fechas';
import { nombreNormalizado } from '../../dominio/texto';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import { escenarioDelEspacio, fotoDe, type FilaEscenario } from '../datos/escenarios';
import { objetivoDelEspacio, type FilaObjetivo } from '../datos/plan';
import { baseDeProyeccion } from '../datos/proyecciones';
import type { Ctx } from './comun';

// F06 · H06.2 Escenarios: cambiar supuestos sin tocar datos (16.9).
// Estas operaciones solo escriben en la tabla `escenario` (y su renglon en el historial). Leen el objetivo, sus lecturas, sus hitos
// y las mediciones de credito para tomar la foto de los datos reales, y nunca los cambian. Un escenario no se borra: se archiva.

const vivosDe = (tx: Tx, objetivoId: string): { id: string; nombre: string }[] =>
  tx.db.prepare('SELECT id, nombre FROM escenario WHERE objetivo_id = ? AND archivado_en IS NULL').all(objetivoId) as { id: string; nombre: string }[];

function exigirNombre(tx: Tx, objetivoId: string, nombre: string, propio: string | null): void {
  if (nombre === '') throw new ErrorOperacion('FALTA_NOMBRE_DE_ESCENARIO');
  const otros = vivosDe(tx, objetivoId).filter((e) => e.id !== propio);
  if (otros.some((e) => nombreNormalizado(e.nombre) === nombreNormalizado(nombre))) throw new ErrorOperacion('ESCENARIO_REPETIDO');
  if (propio === null && otros.length >= MAXIMO_DE_ESCENARIOS_POR_OBJETIVO) throw new ErrorOperacion('DEMASIADOS_ESCENARIOS');
}

/** La foto de los datos reales del objetivo en este instante. */
function fotoReal(tx: Tx, f: FilaObjetivo, ctx: Ctx): BaseDeEscenario {
  return baseDeEscenario(baseDeProyeccion({ db: tx.db, espacioId: tx.o.espacioId, zona: ctx.zona }, f, tx.o.ahora, hoyLocal(tx.o.ahora, ctx.zona)));
}

/**
 * guardarEscenario: guarda un «¿que pasaria si…?» con su nombre, sus supuestos, su resultado y la foto de los datos reales que uso.
 * Con escenarioId cambia uno guardado (y vuelve a tomar la foto de hoy). Guardar lo mismo sobre los mismos datos no escribe nada.
 */
export function guardarEscenario(tx: Tx, e: Entrada<'guardarEscenario'>, ctx: Ctx): ResultadoEscenario {
  const f = objetivoDelEspacio(tx.db, tx.o.espacioId, e.objetivoId);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  const nombre = e.nombre.trim().replace(/\s+/g, ' '), supuestos: SupuestosDeEscenario = { ...e.supuestos };
  const anterior: FilaEscenario | null = e.escenarioId === undefined ? null : escenarioDelEspacio(tx.db, tx.o.espacioId, e.escenarioId);
  if (anterior !== null) {
    if (anterior.objetivo_id !== f.id) throw new ErrorOperacion('ESCENARIO_NO_ENCONTRADO');
    if (anterior.version !== e.version) throw new ErrorOperacion('CONFLICTO_VERSION');
    if (anterior.archivado_en !== null) throw new ErrorOperacion('ESCENARIO_ARCHIVADO');
  }
  const base = fotoReal(tx, f, ctx);
  const faltas = faltaEnSupuestos(supuestos, base);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  exigirNombre(tx, f.id, nombre, anterior?.id ?? null);
  const resultado = resolverEscenario(base, supuestos, hoyLocal(tx.o.ahora, ctx.zona) <= f.corte);
  const enTexto = { supuestos: JSON.stringify(supuestos), resultado: JSON.stringify(resultado), base: fotoDe(base) };
  const paraElHistorial = { objetivo_id: f.id, objetivo: f.nombre, unidad: base.unidad, nombre, supuestos, cambiados: supuestosCambiados(supuestos, base), proyectado: resultado.proyectadoComoValor, alcanza: resultado.alcanza };
  if (anterior === null) {
    const id = nuevoId();
    tx.db.prepare(`INSERT INTO escenario (id, espacio_id, objetivo_id, nombre, supuestos, resultado, base_usada, corte, creado_en, actualizado_en) VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .run(id, tx.o.espacioId, f.id, nombre, enTexto.supuestos, enTexto.resultado, enTexto.base, tx.o.ahora, tx.o.ahora, tx.o.ahora);
    tx.evento({ tipo: 'escenario', despues: { accion: 'creado', escenario_id: id, ...paraElHistorial } });
    return { escenarioId: id, version: 1, cambio: true };
  }
  if (anterior.nombre === nombre && anterior.supuestos === enTexto.supuestos && anterior.base_usada === enTexto.base) return { escenarioId: anterior.id, version: anterior.version, cambio: false };
  tx.db.prepare('UPDATE escenario SET nombre = ?, supuestos = ?, resultado = ?, base_usada = ?, corte = ?, version = ?, actualizado_en = ? WHERE id = ?')
    .run(nombre, enTexto.supuestos, enTexto.resultado, enTexto.base, tx.o.ahora, anterior.version + 1, tx.o.ahora, anterior.id);
  const antes = JSON.parse(anterior.resultado) as { proyectadoComoValor: number | null };
  // «Recalculado»: el mismo nombre y los mismos supuestos puestos a proposito; solo se movieron los datos reales.
  const sAntes = JSON.parse(anterior.supuestos) as SupuestosDeEscenario, aProposito = supuestosCambiados(sAntes, JSON.parse(anterior.base_usada) as BaseDeEscenario);
  const mismos = anterior.nombre === nombre && anterior.base_usada !== enTexto.base && aProposito.join() === paraElHistorial.cambiados.join() && aProposito.every((k) => sAntes[k] === supuestos[k]);
  tx.evento({
    tipo: 'escenario', antes: { nombre: anterior.nombre, supuestos: sAntes, proyectado: antes.proyectadoComoValor },
    despues: { accion: mismos ? 'recalculado' : 'cambiado', escenario_id: anterior.id, ...paraElHistorial },
  });
  return { escenarioId: anterior.id, version: anterior.version + 1, cambio: true };
}

/** archivarEscenario: lo saca de la vista sin borrarlo; se puede regresar si su nombre sigue libre y el objetivo sigue vivo. */
export function archivarEscenario(tx: Tx, e: Entrada<'archivarEscenario'>): ResultadoEscenario {
  const x = escenarioDelEspacio(tx.db, tx.o.espacioId, e.escenarioId);
  if (x.version !== e.version) throw new ErrorOperacion('CONFLICTO_VERSION');
  if ((x.archivado_en !== null) === e.archivar) return { escenarioId: x.id, version: x.version, cambio: false };
  const f = objetivoDelEspacio(tx.db, tx.o.espacioId, x.objetivo_id);
  if (!e.archivar) {
    if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
    exigirNombre(tx, x.objetivo_id, x.nombre, null);
  }
  tx.db.prepare('UPDATE escenario SET archivado_en = ?, version = ?, actualizado_en = ? WHERE id = ?').run(e.archivar ? tx.o.ahora : null, x.version + 1, tx.o.ahora, x.id);
  tx.evento({ tipo: 'escenario', despues: { accion: e.archivar ? 'archivado' : 'restaurado', escenario_id: x.id, objetivo_id: f.id, objetivo: f.nombre, nombre: x.nombre } });
  return { escenarioId: x.id, version: x.version + 1, cambio: true };
}
