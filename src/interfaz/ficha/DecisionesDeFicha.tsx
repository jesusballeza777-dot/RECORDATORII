import type { DecisionesDeFicha as Datos } from '../../compartido/tipos';
import { folioDeDecision, recortar } from '../../dominio/decisiones';
import { useConsulta } from '../api';
import { textos } from '../textos';

const td = textos.plan.decisiones, tf = td.enFicha;

/** A dónde ir en la pestaña «Decisiones»: a una decisión, o a registrar una que nace en esta ficha. */
export interface LugarDeDecision { decisionId?: string; sobreFichaId?: string }

/** Arriba de la ficha: si es el recordatorio de una decisión, lo dice y lleva a evaluarla. Si no lo es, no se muestra. */
export function RecordatorioDeDecision({ fichaId, alIr }: { fichaId: string; alIr: (lugar: LugarDeDecision) => void }) {
  const r = useConsulta<Datos>('decisionesDeFicha', { fichaId }).datos?.recuerda;
  if (!r) return null;
  return (
    <div className={`franja franja-${r.evaluadaEn === null ? 'ambar' : 'verde'} ficha-recuerda`} data-prueba="ficha-recuerda" data-evaluada={r.evaluadaEn !== null}>
      <span>{r.evaluadaEn === null ? tf.recuerda(folioDeDecision(r.numero)) : tf.yaEvaluada(folioDeDecision(r.numero))} «{recortar(r.decision, 110)}»</span>
      <button type="button" className={`boton${r.evaluadaEn === null ? ' boton-principal' : ''}`} data-prueba="ficha-ir-a-decision" onClick={() => alIr({ decisionId: r.id })}>{r.evaluadaEn === null ? tf.evaluar : tf.ver}</button>
    </div>
  );
}

/** Las decisiones que nacieron en esta ficha, y la puerta para registrar otra. Sin plan (una base de antes de F04) no se muestra. */
export function DecisionesDeFicha({ fichaId, alIr }: { fichaId: string; alIr: (lugar: LugarDeDecision) => void }) {
  const { datos } = useConsulta<Datos>('decisionesDeFicha', { fichaId });
  if (!datos || !datos.disponible) return null;
  return (
    <section className="tarjeta" data-prueba="decisiones-de-ficha">
      <h2>{tf.titulo}</h2>
      {datos.nacidas.length === 0 && <p className="tenue sin-margen">{tf.ayuda}</p>}
      {datos.nacidas.length > 0 && (
        <>
          <p className="tenue sin-margen">{tf.nacidas}</p>
          <ul className="pertenece-lista" data-prueba="ficha-decisiones">
            {datos.nacidas.map((d) => (
              <li key={d.id} className="pertenece-renglon">
                <span className={`marca marca-${d.valoracion === null ? 'azul' : 'verde'}`}>{d.valoracion === null ? td.momento[d.momento] : td.valoracion[d.valoracion]}</span>
                <button type="button" className="boton-enlace" data-prueba={`ficha-decision-${d.numero}`} onClick={() => alIr({ decisionId: d.id })}>{folioDeDecision(d.numero)} · {recortar(d.decision, 70)}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="boton-enlace" data-prueba="ficha-registrar-decision" onClick={() => alIr({ sobreFichaId: fichaId })}>{tf.registrar}</button>
    </section>
  );
}
