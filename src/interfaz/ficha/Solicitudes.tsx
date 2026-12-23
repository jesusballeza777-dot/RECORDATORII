import type { DetalleFicha, PromesaDeSolicitud, SolicitudDeFicha } from '../../compartido/tipos';
import { ambasHoras, cuando, cuandoCompleto } from '../formato';
import { ciudadDe, textos } from '../textos';

const t = textos.solicitudes;
const COLOR_DE_PROMESA: Record<PromesaDeSolicitud['resultado'], string> = {
  vigente: 'marca-azul', cumplida: 'marca-verde', incumplida: 'marca-rojo', renegociada: '',
};
const COLOR_DE_ESTADO: Record<SolicitudDeFicha['estado'], string> = {
  abierta: 'marca-ambar', recibida: 'marca-azul', aceptada: 'marca-verde', descartada: '',
};

/**
 * A quién se le pidió (11.4): cada persona con lo que se le pidió, sus promesas —ninguna se borra—
 * y cuándo toca volver a preguntar. Si su zona es otra, la hora se dice en las dos (R19).
 */
export function Solicitudes({ d }: { d: DetalleFicha }) {
  if (d.solicitudes.length === 0) return null;
  const abiertas = d.solicitudes.filter((s) => s.estado === 'abierta').length;
  return (
    <section className="tarjeta" aria-labelledby="titulo-solicitudes" data-prueba="solicitudes">
      <div className="cabeza-tarjeta">
        <h2 id="titulo-solicitudes">{t.titulo}</h2>
        {abiertas > 0 && <span className="tenue sin-margen" data-prueba="solicitudes-minimo">{t.minimo(d.minimoRespuestas, abiertas)}</span>}
      </div>
      <ul className="lista-solicitudes">
        {d.solicitudes.map((s) => (
          <li key={s.id} className="solicitud" data-prueba="solicitud" data-contacto={s.contacto} data-estado={s.estado}>
            <div className="persona-cabeza">
              <span>
                <strong>{s.contacto}</strong>
                <span className="tenue sin-margen"> · {s.proveedor?.nombre ?? textos.pedir.interna}{s.zona !== d.zona ? ` · ${ciudadDe(s.zona)}` : ''}</span>
              </span>
              <span className={`marca ${COLOR_DE_ESTADO[s.estado]}`}>{t.estados[s.estado]}</span>
            </div>
            <p className="sin-margen"><span className="tenue sin-margen">{t.pide}:</span> {s.queSePide}</p>
            {s.promesas.length === 0 && <p className="tenue sin-margen" data-prueba="solicitud-sin-promesa">{t.sinPromesa}</p>}
            {s.promesas.map((p) => (
              <p key={p.id} className="sin-margen promesa" data-prueba="solicitud-promesa" data-resultado={p.resultado}>
                <span title={cuandoCompleto(p.venceEn, d)}>{t.promesa(p.version)} · {cuando(p.venceEn, d)}</span>{' '}
                <span className={`marca ${COLOR_DE_PROMESA[p.resultado]}`}>{t.resultados[p.resultado]}</span>
                {p.distintas && <span className="ambas-horas" data-prueba="solicitud-ambas">{ambasHoras(p, d.zona, s.zona)}</span>}
              </p>
            ))}
            {s.estado === 'abierta' && (
              <p className="sin-margen" data-prueba="solicitud-revision">
                {s.revision ? (
                  <>
                    <span className="tenue sin-margen">{t.volver}:</span>{' '}
                    <strong title={cuandoCompleto(s.revision.venceEn, d)}>{cuando(s.revision.venceEn, d)}</strong>{' '}
                    {s.revision.exigible && <span className="marca marca-ambar">{t.yaToca}</span>}
                  </>
                ) : <span className="tenue sin-margen">{t.sinRevision}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
