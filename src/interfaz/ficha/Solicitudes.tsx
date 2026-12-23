import { useRef, useState } from 'react';
import type { DetalleFicha, PromesaDeSolicitud, SolicitudDeFicha } from '../../compartido/tipos';
import { ambasHoras, cuando, cuandoCompleto } from '../formato';
import { ciudadDe, numeroDeFicha, textos } from '../textos';
import { FormaDeGestion } from './FormaDeGestion';
import { FormaDeAceptar, FormaDeDescarte, FormaDeDevolver, FormaDeEntrega } from './FormasDeEntrega';
import { MensajeSugerido } from './MensajeSugerido';

const t = textos.solicitudes;
const tg = textos.gestion;
const te = textos.entrega;
const COLOR_DE_ENTREGA = { por_revisar: 'marca-azul', aceptada: 'marca-verde', devuelta: 'marca-ambar' } as const;
type Panel = { solicitud: string; que: 'gestion' | 'entrega' | 'aceptar' | 'devolver' | 'descartar' | 'mensaje' } | null;
const COLOR_DE_PROMESA: Record<PromesaDeSolicitud['resultado'], string> = {
  vigente: 'marca-azul', cumplida: 'marca-verde', incumplida: 'marca-rojo', renegociada: '',
};
const COLOR_DE_ESTADO: Record<SolicitudDeFicha['estado'], string> = {
  abierta: 'marca-ambar', recibida: 'marca-azul', aceptada: 'marca-verde', descartada: '',
};
const lugarDe = (s: SolicitudDeFicha): string => s.proveedor?.nombre ?? textos.pedir.interna;

/**
 * El historial de una solicitud, listo para copiar (R12). Solo lleva lo que Francisco ya ve en esta
 * pantalla: qué pidió, a quién, sus gestiones y sus promesas. AXIOM no lo envía.
 */
export function historialParaEscalar(d: DetalleFicha, s: SolicitudDeFicha): string {
  const x = tg.escalar.texto;
  const titulo = `${numeroDeFicha(d.ficha.numero)}${d.ficha.titulo ? ` · ${d.ficha.titulo}` : ''}`;
  return [
    titulo,
    `${x.pedido(s.contacto, lugarDe(s), cuandoCompleto(s.creadaEn, d))} ${s.queSePide}`,
    ...[...s.gestiones].reverse().map((g) => x.gestion(cuandoCompleto(g.ocurridaEn, d), textos.medios[g.medio],
      `${tg.respuestasCortas[g.respuesta]}${g.resumen ? `. ${g.resumen}` : ''}`)),
    ...(s.promesas.length === 0 ? [x.sinPromesa]
      : [...s.promesas].reverse().map((p) => x.promesa(p.version, cuandoCompleto(p.venceEn, d), t.resultados[p.resultado].toLowerCase()))),
    x.cierre(s.sinRespuesta),
  ].join('\n');
}

/** R12: dos gestiones seguidas sin respuesta. Propone escalar con el historial listo para copiar; Francisco decide y envía. */
function Escalar({ d, s }: { d: DetalleFicha; s: SolicitudDeFicha }) {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<'copiado' | 'noCopio' | null>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const texto = historialParaEscalar(d, s);

  function copiar(): void {
    // Se copia desde el propio cuadro de texto: no pide permisos ni sale del programa.
    const c = caja.current;
    if (!c) return;
    c.focus(); c.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    setAviso(ok ? 'copiado' : 'noCopio');
  }

  return (
    <div className="franja franja-ambar escalar" role="status" data-prueba="escalar">
      <div>
        <strong>{tg.escalar.titulo(s.sinRespuesta, s.contacto)}</strong>
        <p className="sin-margen">{tg.escalar.ayuda}</p>
        <div className="botones">
          <button type="button" className="boton" aria-expanded={abierto} data-prueba="escalar-ver"
            onClick={() => { setAbierto(!abierto); setAviso(null); }}>{abierto ? tg.escalar.ocultar : tg.escalar.ver}</button>
          {abierto && <button type="button" className="boton boton-principal" data-prueba="escalar-copiar" onClick={copiar}>{tg.escalar.copiar}</button>}
        </div>
        {abierto && (
          <textarea ref={caja} className="entrada escalar-texto" readOnly rows={Math.min(10, texto.split('\n').length + 1)} value={texto}
            aria-label={tg.escalar.ver} data-prueba="escalar-texto" />
        )}
        {aviso && <p className="sin-margen" data-prueba="escalar-copiado">{tg.escalar[aviso]}</p>}
      </div>
    </div>
  );
}

/**
 * A quién se le pidió (11.4): cada persona con lo que se le pidió, sus promesas —ninguna se borra—,
 * sus gestiones y cuándo toca volver a preguntar. Si su zona es otra, la hora se dice en las dos (R19).
 */
export function Solicitudes({ d, mensajeDe }: { d: DetalleFicha; /** Abre de entrada el mensaje sugerido de esta solicitud (desde Seguimiento). */ mensajeDe?: string }) {
  const [panel, setPanel] = useState<Panel>(mensajeDe ? { solicitud: mensajeDe, que: 'mensaje' } : null);
  if (d.solicitudes.length === 0) return null;
  const enPie = d.solicitudes.filter((s) => s.estado !== 'descartada').length;
  const llegaron = d.solicitudes.filter((s) => s.estado === 'recibida' || s.estado === 'aceptada').length;
  const cerrar = (): void => setPanel(null);
  const abierto = (s: SolicitudDeFicha, que: NonNullable<Panel>['que']): boolean => panel?.solicitud === s.id && panel.que === que;
  const cerrada = d.ficha.estado === 'completada' || d.ficha.estado === 'cancelada';
  return (
    <section className="tarjeta" aria-labelledby="titulo-solicitudes" data-prueba="solicitudes">
      <div className="cabeza-tarjeta">
        <h2 id="titulo-solicitudes">{t.titulo}</h2>
        {enPie > 0 && !cerrada && (
          <span className="tenue sin-margen" data-prueba="solicitudes-minimo">
            {t.minimo(d.minimoRespuestas, enPie)}{llegaron > 0 ? ` · ${te.llegaron(llegaron)}` : ''}
          </span>
        )}
      </div>
      <ul className="lista-solicitudes">
        {d.solicitudes.map((s) => (
          <li key={s.id} className="solicitud" data-prueba="solicitud" data-contacto={s.contacto} data-estado={s.estado}>
            <div className="persona-cabeza">
              <span>
                <strong>{s.contacto}</strong>
                <span className="tenue sin-margen"> · {lugarDe(s)}{s.zona !== d.zona ? ` · ${ciudadDe(s.zona)}` : ''}</span>
              </span>
              <span className={`marca ${COLOR_DE_ESTADO[s.estado]}`}>{t.estados[s.estado]}</span>
            </div>
            <p className="sin-margen"><span className="tenue sin-margen">{t.pide}:</span> {s.queSePide}</p>
            {s.promesas.length === 0 && <p className="tenue sin-margen" data-prueba="solicitud-sin-promesa">{t.sinPromesa}</p>}
            {s.promesas.map((p) => (
              <p key={p.id} className="sin-margen promesa" data-prueba="solicitud-promesa" data-resultado={p.resultado}>
                <span title={cuandoCompleto(p.venceEn, d)}>{t.promesa(p.version)} · {cuando(p.venceEn, d)}</span>{' '}
                <span className={`marca ${p.retirada ? '' : COLOR_DE_PROMESA[p.resultado]}`}>{p.retirada ? t.retirada : t.resultados[p.resultado]}</span>
                {p.distintas && <span className="ambas-horas" data-prueba="solicitud-ambas">{ambasHoras(p, d.zona, s.zona)}</span>}
              </p>
            ))}
            {s.entregas.map((e) => {
              const sinElegir = e.resultado === 'por_revisar' && s.estado === 'descartada';
              return (
                <div key={e.id} className={`entrega${e.resultado === 'por_revisar' && !sinElegir ? ' entrega-por-revisar' : ''}`} data-prueba="entrega" data-resultado={e.resultado}>
                  <p className="sin-margen">
                    <strong>{te.numero(e.numero)}</strong>{' '}
                    <span className="tenue sin-margen" title={cuandoCompleto(e.recibidaEn, d)}>· {cuando(e.recibidaEn, d)}</span>{' '}
                    <span className={`marca ${sinElegir ? '' : COLOR_DE_ENTREGA[e.resultado]}`}>{sinElegir ? te.sinElegir : te.resultados[e.resultado]}</span>
                  </p>
                  <p className="sin-margen entrega-texto">{e.descripcion}</p>
                  {e.resultado === 'devuelta' && e.motivo && <p className="sin-margen" data-prueba="entrega-motivo"><span className="tenue sin-margen">{te.falto}:</span> {e.motivo}</p>}
                  {e.resultado === 'por_revisar' && s.estado === 'recibida' && !cerrada && !abierto(s, 'aceptar') && !abierto(s, 'devolver') && (
                    <div className="botones" role="group" aria-label={te.completa}>
                      <span className="etiqueta-suave">{te.completa}</span>
                      <button type="button" className="boton boton-principal" data-prueba="entrega-aceptar" onClick={() => setPanel({ solicitud: s.id, que: 'aceptar' })}>{te.aceptar}</button>
                      <button type="button" className="boton" data-prueba="entrega-devolver" onClick={() => setPanel({ solicitud: s.id, que: 'devolver' })}>{te.devolver}</button>
                    </div>
                  )}
                  {e.resultado === 'por_revisar' && abierto(s, 'aceptar') && <FormaDeAceptar d={d} s={s} entrega={e} alTerminar={cerrar} />}
                  {e.resultado === 'por_revisar' && abierto(s, 'devolver') && <FormaDeDevolver d={d} s={s} entrega={e} alTerminar={cerrar} />}
                </div>
              );
            })}
            {s.gestiones.length > 0 && (
              <details className="gestiones" data-prueba="solicitud-gestiones" open={s.gestiones.length <= 3}>
                <summary>{tg.numero(s.gestiones.length)}</summary>
                <ol className="lista-gestiones">
                  {s.gestiones.map((g) => (
                    <li key={g.id} data-prueba="gestion" data-respuesta={g.respuesta}>
                      <span className="tenue sin-margen" title={cuandoCompleto(g.ocurridaEn, d)}>{cuando(g.ocurridaEn, d)}</span>
                      {' · '}{textos.medios[g.medio]}: {tg.respuestasCortas[g.respuesta]}{g.resumen ? ` · «${g.resumen}»` : ''}
                    </li>
                  ))}
                </ol>
              </details>
            )}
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
            {s.escalar && !cerrada && <Escalar d={d} s={s} />}
            {s.estado === 'abierta' && abierto(s, 'gestion') && <FormaDeGestion key={`g-${s.id}`} d={d} s={s} alTerminar={cerrar} />}
            {s.estado === 'abierta' && !cerrada && abierto(s, 'mensaje') && (
              <MensajeSugerido key={`m-${s.id}`} d={d} s={s} alTerminar={cerrar} alRegistrar={() => setPanel({ solicitud: s.id, que: 'gestion' })} />
            )}
            {s.estado === 'abierta' && abierto(s, 'entrega') && <FormaDeEntrega key={`e-${s.id}`} d={d} s={s} alTerminar={cerrar} />}
            {abierto(s, 'descartar') && <FormaDeDescarte key={`d-${s.id}`} d={d} s={s} alTerminar={cerrar} />}
            {(s.estado === 'abierta' || s.estado === 'recibida') && !cerrada && panel?.solicitud !== s.id && (
              <div className="botones">
                {s.estado === 'abierta' && (
                  <>
                    <button type="button" className={`boton${d.ficha.estado === 'en_espera' ? ' boton-principal' : ''}`}
                      data-prueba="solicitud-gestion" onClick={() => setPanel({ solicitud: s.id, que: 'gestion' })}>{tg.registrar}</button>
                    <button type="button" className="boton" data-prueba="solicitud-mensaje" onClick={() => setPanel({ solicitud: s.id, que: 'mensaje' })}>{textos.mensaje.boton}</button>
                    <button type="button" className="boton" data-prueba="solicitud-entrega" onClick={() => setPanel({ solicitud: s.id, que: 'entrega' })}>{te.registrar}</button>
                  </>
                )}
                <button type="button" className="boton boton-discreto" data-prueba="solicitud-descartar" onClick={() => setPanel({ solicitud: s.id, que: 'descartar' })}>{te.descartar}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
