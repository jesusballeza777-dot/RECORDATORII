import type { DecisionResumen } from '../../compartido/tipos';
import { folioDeDecision, recortar, type MomentoDeDecision, type Valoracion } from '../../dominio/decisiones';
import { diaCorto } from '../formato';
import { textos } from '../textos';

const td = textos.plan.decisiones;
export const TONO_DE_MOMENTO: Record<MomentoDeDecision, string> = { evaluada: 'verde', toca: 'rojo', pronto: 'ambar', a_tiempo: 'azul' };
export const TONO_DE_VALORACION: Record<Valoracion, string> = { funciono: 'verde', a_medias: 'ambar', no_funciono: 'rojo' };

/** Una decisión de un vistazo: su folio, qué se decidió, y si ya toca evaluarla o cómo salió. */
export function TarjetaDeDecision({ d, alAbrir }: { d: DecisionResumen; alAbrir: () => void }) {
  const folio = folioDeDecision(d.numero);
  return (
    <button type="button" className={`tarjeta plan-decision plan-tono-${d.valoracion ? TONO_DE_VALORACION[d.valoracion] : TONO_DE_MOMENTO[d.momento]}`} data-prueba={`decision-${d.numero}`}
      data-momento={d.momento} aria-label={td.abrir(folio)} onClick={alAbrir}>
      <span className="plan-decision-cabeza">
        <strong>{folio}</strong>
        {d.valoracion
          ? <span className={`marca marca-${TONO_DE_VALORACION[d.valoracion]}`} data-prueba="decision-valoracion">{td.valoracion[d.valoracion]}</span>
          : <span className={`marca marca-${TONO_DE_MOMENTO[d.momento]}`} data-prueba="decision-momento">{td.momento[d.momento]}</span>}
        {!d.valoracion && <span className="tenue" data-prueba="decision-cuando">{td.cuando(d.dias)} · {diaCorto(d.evaluarEl)}</span>}
      </span>
      <span className="plan-decision-texto">{recortar(d.decision, 160)}</span>
      <span className="tenue plan-decision-problema">{recortar(d.problema, 160)}</span>
      {(d.objetivo || d.proyecto) && (
        <span className="plan-objetivo-pie">
          {d.objetivo && <span className="marca marca-gris">{d.objetivo.nombre}</span>}
          {d.proyecto && <span className="marca marca-gris">{d.proyecto.nombre}</span>}
        </span>
      )}
    </button>
  );
}

/** Las decisiones que se tomaron por un objetivo o por un proyecto. Sin decisiones, no se muestra. */
export function DecisionesDelPlan({ decisiones, ayuda, alAbrir }: { decisiones: DecisionResumen[]; ayuda: string; alAbrir: (decisionId: string) => void }) {
  if (decisiones.length === 0) return null;
  return (
    <section className="tarjeta" data-prueba="plan-decisiones" data-decisiones={decisiones.length}>
      <h2>{td.enPlan.titulo}</h2>
      <p className="tenue sin-margen">{ayuda}</p>
      <div className="plan-decisiones">
        {decisiones.map((d) => <TarjetaDeDecision key={d.id} d={d} alAbrir={() => alAbrir(d.id)} />)}
      </div>
    </section>
  );
}
