import { useEffect, useMemo, useState } from 'react';
import type { CandidataAResultado, ResultadoPrioridades, ResultadosDelDia } from '../../compartido/tipos';
import { MAXIMO_DE_RESULTADOS, moverResultado, ponerResultado } from '../../dominio/prioridades';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, dia, textosDeFalla } from '../formato';
import { numeroDeFicha, textos } from '../textos';

const t = textos.resultados;
const GRUPOS = ['del_dia', 'atrasada', 'otra'] as const;
const sinAcentos = (x: string): string => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * «Tus tres resultados» y «Despues» (11.1, H03.6). Hasta tres fichas abiertas, en orden.
 * Elegir, subir, bajar, cambiar o quitar guarda la lista completa con fijarPrioridades: la ficha no cambia.
 */
export function TresResultados({ alAbrir, alIrAAgenda, alCerrarDia }: { alAbrir: (fichaId: string) => void; alIrAAgenda: () => void; alCerrarDia: () => void }) {
  const { datos, recargar } = useConsulta<ResultadosDelDia>('resultados');
  const [lugar, setLugar] = useState<number | null>(null);          // el lugar (1 a 3) para el que se esta eligiendo
  const [busca, setBusca] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [dicho, setDicho] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  useEffect(() => { const r = setInterval(recargar, 60_000); return () => clearInterval(r); }, [recargar]);

  const elegibles = useMemo(() => {
    const q = sinAcentos(busca.trim());
    return (datos?.candidatas ?? []).filter((c) => q === '' || sinAcentos(`${numeroDeFicha(c.numero)} ${c.titulo}`).includes(q));
  }, [datos, busca]);
  if (!datos) return null;

  const actuales = datos.resultados.map((r) => r.fichaId);
  const logrados = datos.resultados.filter((r) => r.lograda).length;
  async function fijar(fichas: string[], mensaje: string): Promise<void> {
    if (ocupado) return;
    setOcupado(true); setFallas([]); setDicho(null);
    const r = await ordenar<ResultadoPrioridades>('fijarPrioridades', operacionId, { fecha: datos!.hoy, fichas });
    if (seGuardoOSeGasto(r)) renovar();
    setOcupado(false);
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setLugar(null); setBusca(''); setDicho(mensaje);
  }
  const elegir = (c: CandidataAResultado): void => { void fijar(ponerResultado(actuales, lugar ?? actuales.length + 1, c.fichaId), t.guardado.elegido(numeroDeFicha(c.numero))); };
  const abrirElegir = (n: number): void => { setLugar(lugar === n ? null : n); setBusca(''); setFallas([]); setDicho(null); };
  const minutos = (n: number | null): string => (n === null ? t.sinDuracion : t.minutos(n));

  return (
    <section className="metas" aria-labelledby="titulo-resultados" data-prueba="tres-resultados">
      <div className="metas-cabeza">
        <h2 id="titulo-resultados" className="titulo-seccion">{t.titulo}</h2>
        <span className="tenue sin-margen" data-prueba="metas-avance">
          {datos.resultados.length === 0 ? t.ayuda : logrados === datos.resultados.length ? t.todos(logrados) : t.avance(logrados, datos.resultados.length)}
        </span>
      </div>

      <ol className="metas-lista" data-prueba="metas-lista">
        {Array.from({ length: MAXIMO_DE_RESULTADOS }, (_, i) => {
          const r = datos.resultados[i];
          const n = i + 1;
          if (!r) {
            // Solo el primer lugar vacio se puede elegir: los resultados no dejan huecos.
            const siguiente = i === datos.resultados.length;
            return (
              <li key={n} className="meta meta-vacia" data-prueba={`meta-${n}`} data-vacio="si">
                <span className="meta-numero" aria-hidden="true">{n}</span>
                <button type="button" className="meta-elegir" data-prueba={`meta-elegir-${n}`} disabled={!siguiente || ocupado} aria-expanded={lugar === n}
                  onClick={() => abrirElegir(n)}>
                  <Icono nombre="mas" tamano={15} />{t.elegir}
                </button>
              </li>
            );
          }
          return (
            <li key={r.fichaId} className={`meta${r.lograda ? ' meta-lograda' : ''}${r.cancelada ? ' meta-cancelada' : ''}`} data-prueba={`meta-${n}`} data-numero={r.numero} data-logrado={r.lograda ? 'si' : 'no'}>
              <span className="meta-numero" aria-hidden="true">{r.lograda ? <Icono nombre="listo" tamano={16} /> : n}</span>
              <button type="button" className="meta-texto" data-prueba={`meta-abrir-${n}`} onClick={() => alAbrir(r.fichaId)} title={textos.agenda.bloque.abrir(numeroDeFicha(r.numero))}>
                <span className="meta-titulo"><strong>{numeroDeFicha(r.numero)}</strong> {r.titulo}</span>
                <span className="meta-detalle">
                  {r.lograda ? <span className="marca marca-verde">{t.logrado}</span> : r.cancelada ? <span className="marca marca-gris">{t.cancelado}</span> : <span data-prueba={`meta-min-${n}`}>{minutos(r.duracionMin)}</span>}
                  {!r.lograda && !r.cancelada && r.siguienteAccion && r.siguienteAccion !== r.titulo && <span className="tenue">{textos.hoy.sigue(r.siguienteAccion)}</span>}
                </span>
              </button>
              <span className="meta-acciones">
                <button type="button" className="boton-icono" data-prueba={`meta-subir-${n}`} disabled={i === 0 || ocupado} title={t.subir} aria-label={t.subirDe(numeroDeFicha(r.numero))}
                  onClick={() => void fijar(moverResultado(actuales, i, -1), t.guardado.ordenado)}><Icono nombre="arriba" tamano={15} /></button>
                <button type="button" className="boton-icono" data-prueba={`meta-bajar-${n}`} disabled={i === datos.resultados.length - 1 || ocupado} title={t.bajar} aria-label={t.bajarDe(numeroDeFicha(r.numero))}
                  onClick={() => void fijar(moverResultado(actuales, i, 1), t.guardado.ordenado)}><Icono nombre="abajo" tamano={15} /></button>
                <button type="button" className="boton-enlace" data-prueba={`meta-cambiar-${n}`} disabled={ocupado} aria-expanded={lugar === n} onClick={() => abrirElegir(n)}>{t.cambiar}</button>
                <button type="button" className="boton-enlace" data-prueba={`meta-quitar-${n}`} disabled={ocupado}
                  onClick={() => void fijar(actuales.filter((x) => x !== r.fichaId), t.guardado.quitado(numeroDeFicha(r.numero)))}>{t.quitar}</button>
              </span>
            </li>
          );
        })}
      </ol>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="metas-dicho">{dicho}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="metas-fallas">{fallas.map((f) => <span key={f}>{f}</span>)}</div>}

      {lugar !== null && (
        <div className="metas-elegir tarjeta" data-prueba="metas-elegir">
          <div className="metas-cabeza">
            <strong>{lugar <= datos.resultados.length ? t.cambiando(lugar) : t.eligiendo(lugar)}</strong>
            <button type="button" className="boton-enlace" data-prueba="metas-cancelar" onClick={() => setLugar(null)}>{t.cancelar}</button>
          </div>
          {datos.candidatas.length > 6 && (
            <input className="entrada" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t.buscar} aria-label={t.buscar} data-prueba="metas-buscar" autoFocus />
          )}
          {datos.candidatas.length === 0 && <p className="tenue sin-margen" data-prueba="metas-sin-candidatas">{t.sinCandidatas}</p>}
          {datos.candidatas.length > 0 && elegibles.length === 0 && <p className="tenue sin-margen">{t.nadaConEso}</p>}
          {GRUPOS.map((g) => {
            const lista = elegibles.filter((c) => c.grupo === g);
            if (lista.length === 0) return null;
            return (
              <div key={g} className="metas-grupo" data-prueba={`candidatas-${g}`}>
                <span className="tenue sin-margen">{t.grupos[g]}</span>
                <ul className="lista-candidatas">
                  {lista.slice(0, 30).map((c) => (
                    <li key={c.fichaId}>
                      <button type="button" className="candidata" data-prueba={`candidata-${c.numero}`} disabled={ocupado} onClick={() => elegir(c)}>
                        <span><strong>{numeroDeFicha(c.numero)}</strong> {c.titulo}</span>
                        <span className="tenue">
                          {c.puntos !== undefined && <span data-prueba={`candidata-puntos-${c.numero}`} data-puntos={c.puntos ?? 'sin-calificar'}>{c.puntos === null ? textos.puntaje.sinCalificar : textos.puntaje.puntos(c.puntos)} · </span>}
                          {minutos(c.duracionMin)}{g !== 'del_dia' && c.planFecha ? ` · ${textos.fichas.plan(dia(c.planFecha, datos))}` : ''} · {textos.estados[c.estado]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {lista.length > 30 && <span className="tenue sin-margen">{t.hayMas(lista.length - 30)}</span>}
              </div>
            );
          })}
        </div>
      )}

      {(datos.despues.length > 0 || (datos.cierre?.hora && !datos.cierre.cerradoEn)) && (
        <div className="despues" data-prueba="despues">
          <div className="metas-cabeza">
            <h3 className="titulo-menor">{t.despues}</h3>
            <button type="button" className="boton-enlace" data-prueba="despues-agenda" onClick={alIrAAgenda}>{t.verAgenda}</button>
          </div>
          <ul className="despues-lista">
            {datos.despues.map((b) => (
              <li key={b.bloqueId} className={`despues-bloque despues-${b.tipo}${b.enCurso ? ' despues-ahora' : ''}`} data-prueba="despues-bloque" data-hora={b.inicio} data-ahora={b.enCurso ? 'si' : 'no'}>
                <strong>{b.enCurso ? t.ahora(b.fin) : b.inicio}</strong>
                {b.fichaId
                  ? <button type="button" className="boton-enlace" onClick={() => alAbrir(b.fichaId!)}>{b.numero !== null ? `${numeroDeFicha(b.numero)} · ` : ''}{b.titulo}</button>
                  : <span>{textos.agenda.tipos[b.tipo]}: {b.titulo}</span>}
              </li>
            ))}
            {datos.cierre?.hora && !datos.cierre.cerradoEn && (
              <li className="despues-bloque despues-cierre" data-prueba="despues-cierre">
                <strong>{datos.cierre.hora}</strong>
                <button type="button" className="boton-enlace" onClick={alCerrarDia}>{textos.cierre.enHoy.hora}</button>
              </li>
            )}
          </ul>
        </div>
      )}

      {datos.cierre && (
        <div className="cierre-en-hoy" data-prueba="cierre-en-hoy">
          {datos.cierre.cerradoEn ? (
            <>
              <span className="texto-verde" data-prueba="dia-cerrado"><Icono nombre="listo" tamano={15} /> {textos.cierre.enHoy.cerrado(cuando(datos.cierre.cerradoEn, datos))}</span>
              <button type="button" className="boton-enlace" data-prueba="ver-cierre" onClick={alCerrarDia}>{textos.cierre.enHoy.verResumen}</button>
            </>
          ) : (
            <>
              <button type="button" className="boton" data-prueba="cerrar-dia" onClick={alCerrarDia}>{textos.cierre.enHoy.boton}</button>
              <span className="tenue" data-prueba="cerrar-dia-cuenta">
                {datos.cierre.decididas > 0 ? textos.cierre.enHoy.avance(datos.cierre.decididas, datos.cierre.decididas + datos.cierre.porDecidir)
                  : datos.cierre.porDecidir > 0 ? textos.cierre.enHoy.porDecidir(datos.cierre.porDecidir) : ''}
              </span>
            </>
          )}
        </div>
      )}
    </section>
  );
}
