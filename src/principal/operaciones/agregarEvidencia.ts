import type { Entrada } from '../../compartido/esquemas';
import { fichaDelEspacio, nuevoId, type Tx } from '../datos/ejecutar';

/** agregarEvidencia (14.2): guarda la evidencia y su evento. No cambia la version de la ficha. */
export function agregarEvidencia(tx: Tx, e: Entrada<'agregarEvidencia'>): { fichaId: string; evidenciaId: string } {
  const f = fichaDelEspacio(tx, e.fichaId);
  const evidenciaId = nuevoId();
  tx.db.prepare('INSERT INTO evidencia (id, ficha_id, tipo, contenido, creada_en) VALUES (?,?,?,?,?)')
    .run(evidenciaId, f.id, e.tipo, e.contenido, tx.o.ahora);
  tx.evento({ fichaId: f.id, tipo: 'evidencia', despues: { tipo: e.tipo, contenido: e.contenido } });
  return { fichaId: f.id, evidenciaId };
}
