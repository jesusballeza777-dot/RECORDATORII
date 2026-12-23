import type { ClaveDeEtapa, EtapaDeProveedor } from '../../compartido/tipos';
import { textos } from '../textos';

const t = textos.proveedores.etapas;

/** Las seis etapas de un vistazo: una pastilla por etapa, con color y texto segun su situacion (nunca solo color). */
export function TiraDeEtapas({ etapas, completa = false, resaltada = null }: { etapas: EtapaDeProveedor[]; completa?: boolean; resaltada?: ClaveDeEtapa | null }) {
  return (
    <span className={`tira-etapas${completa ? ' tira-completa' : ''}`} data-prueba="tira-etapas">
      {etapas.map((e) => (
        <span key={e.clave} className={`etapa etapa-${e.situacion}${resaltada === e.clave ? ' etapa-resaltada' : ''}`} data-etapa={e.clave} data-situacion={e.situacion}
          title={`${t.claves[e.clave]}: ${t.situaciones[e.situacion]}`}>
          <span className="etapa-nombre">{completa ? t.claves[e.clave] : t.cortas[e.clave]}</span>
          {completa && <span className="etapa-situacion">{t.situaciones[e.situacion]}</span>}
          {!completa && <span className="oculto-visual">: {t.situaciones[e.situacion]}</span>}
        </span>
      ))}
    </span>
  );
}
