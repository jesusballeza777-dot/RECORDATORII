import type { ClaveDeEtapa, EtapaDeProveedor } from '../../compartido/tipos';
import { textos } from '../textos';

const t = textos.proveedores.etapas;

/**
 * Las seis etapas de un vistazo: una pastilla por etapa, con color y texto segun su situacion (nunca solo color).
 * En el expediente cada una es un boton que abre su panel (H02.3).
 */
export function TiraDeEtapas({ etapas, completa = false, resaltada = null, alElegir }: {
  etapas: EtapaDeProveedor[]; completa?: boolean; resaltada?: ClaveDeEtapa | null; alElegir?: (clave: ClaveDeEtapa) => void;
}) {
  return (
    <span className={`tira-etapas${completa ? ' tira-completa' : ''}`} data-prueba="tira-etapas">
      {etapas.map((e) => {
        const clase = `etapa etapa-${e.situacion}${resaltada === e.clave ? ' etapa-resaltada' : ''}`;
        const dentro = (
          <>
            <span className="etapa-nombre">{completa ? t.claves[e.clave] : t.cortas[e.clave]}</span>
            {completa && <span className="etapa-situacion">{t.situaciones[e.situacion]}</span>}
            {!completa && <span className="oculto-visual">: {t.situaciones[e.situacion]}</span>}
          </>
        );
        return alElegir
          ? (
            <button key={e.clave} type="button" className={`${clase} etapa-boton`} data-etapa={e.clave} data-situacion={e.situacion}
              aria-expanded={resaltada === e.clave} aria-label={t.abrir(t.claves[e.clave], t.situaciones[e.situacion])} onClick={() => alElegir(e.clave)}>
              {dentro}
            </button>
          )
          : (
            <span key={e.clave} className={clase} data-etapa={e.clave} data-situacion={e.situacion} title={`${t.claves[e.clave]}: ${t.situaciones[e.situacion]}`}>
              {dentro}
            </span>
          );
      })}
    </span>
  );
}
