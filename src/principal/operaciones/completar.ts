import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoCierre } from '../../compartido/tipos';
import { TRANSICIONES } from '../../dominio/estados';
import { estaVencido } from '../../dominio/fechas';
import { cambiarFicha, fichaVigente, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { liberarDependientes } from './bloqueos';
import { contextoDe, exigir, invalidarPendientes, type Ctx } from './comun';
import { cerrarSolicitudes } from './entregas';
import { detenerRelojDeLaFicha } from './tiempo';

/** true = cerro dentro del limite (hasta ese segundo inclusive, 7.2). null = no tenia limite. */
export function fuePuntual(f: FilaFicha, ahora: string, zona: string): boolean | null {
  if (f.limite_tipo === null || f.limite_vigente === null) return null;
  return !estaVencido({ tipo: f.limite_tipo, valor: f.limite_vigente }, ahora, zona);
}

/**
 * completar (14.2): cierra, invalida revisiones y avisos.
 * Con evidencia es el boton "Adjuntar y confirmar" (6.3): registra la evidencia, pasa por
 * Por validar y completa, dejando los tres eventos en una sola operacion.
 */
export function completar(tx: Tx, e: Entrada<'completar'>, ctx: Ctx): ResultadoCierre {
  let f = fichaVigente(tx, e.fichaId, e.version);
  if (e.evidencia) {
    tx.db.prepare('INSERT INTO evidencia (id, ficha_id, tipo, contenido, creada_en) VALUES (?,?,?,?,?)')
      .run(nuevoId(), f.id, e.evidencia.tipo, e.evidencia.contenido, tx.o.ahora);
    tx.evento({ fichaId: f.id, tipo: 'evidencia', despues: { tipo: e.evidencia.tipo, contenido: e.evidencia.contenido } });
    // El atajo «entrego y cierro» es para trabajo propio. En espera se cierra cuando llega la entrega de quien la debe (R06, R07).
    if (f.estado !== 'en_espera' && TRANSICIONES[f.estado].includes('por_validar')) {
      exigir(f.estado, 'por_validar', contextoDe(tx, f));
      f = cambiarFicha(tx, f, 'estado', { estado: 'por_validar' });
    }
  }
  exigir(f.estado, 'completada', contextoDe(tx, f));
  const puntual = fuePuntual(f, tx.o.ahora, ctx.zona);
  const nueva = cambiarFicha(tx, f, 'completada',
    { estado: 'completada', cerrada_en: tx.o.ahora, resultado_real: e.resultado || null },
    puntual === null ? undefined : puntual ? 'puntual' : 'tarde');
  cerrarSolicitudes(tx, nueva, 'completada');
  detenerRelojDeLaFicha(tx, nueva.id);
  invalidarPendientes(tx, f.id);
  const liberadas = liberarDependientes(tx, nueva, 'completada');
  return { fichaId: nueva.id, version: nueva.version, puntual, liberadas };
}
