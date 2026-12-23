import { useEffect } from 'react';
import type { FilaDeSeguimiento, PestanaDeSeguimiento, Seguimiento as Datos } from '../../compartido/tipos';
import { esInstante } from '../../dominio/fechas';
import { PESTANAS_DE_SEGUIMIENTO } from '../../dominio/seguimiento';
import { useConsulta } from '../api';
import { cuando, cuandoCompleto, dia } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.seguimiento;
export type AgruparSeguimiento = 'proveedor' | 'persona';
/** Lo que la persona eligio ver. Lo guarda quien muestra la pantalla, para que «Volver» regrese al mismo lugar. */
export interface VistaDeSeguimiento { pestana?: PestanaDeSeguimiento; agrupar?: AgruparSeguimiento }

/** La primera pestaña que tiene algo, en su orden; si todas estan vacias, la primera. */
export const pestanaInicial = (cuentas: Record<PestanaDeSeguimiento, number>): PestanaDeSeguimiento =>
  PESTANAS_DE_SEGUIMIENTO.find((p) => cuentas[p] > 0) ?? 'vencido';

/**
 * Seguimiento (11.5): todo lo que se espera de otros. Pestañas Vencido, Hoy, Proximo y Por validar;
 * agrupado por proveedor o por persona. Una ficha con varios motivos ocupa una sola fila (T23).
 */
export function Seguimiento({ vista, alCambiar, alAbrir }: {
  vista: VistaDeSeguimiento; alCambiar: (vista: VistaDeSeguimiento) => void; alAbrir: (fichaId: string, mensajeDe?: string) => void;
}) {
  const { datos, codigo, recargar } = useConsulta<Datos>('seguimiento');
  const agrupar = vista.agrupar ?? 'proveedor';
  // Lo vencido cambia con la hora: se vuelve a pedir al programa cada minuto.
  useEffect(() => { const r = setInterval(recargar, 60_000); return () => clearInterval(r); }, [recargar]);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const pestana = vista.pestana ?? pestanaInicial(datos.cuentas);
  const filas = datos.filas.filter((f) => f.pestana === pestana);
  const grupoDe = (f: FilaDeSeguimiento): string =>
    (agrupar === 'persona' ? f.quien : f.proveedor?.nombre ?? (f.tipo === 'bloqueo' ? t.grupoBloqueos : t.sinProveedor));
  const grupos = [...new Set(filas.map(grupoDe))];
  const total = datos.filas.length;

  return (
    <>
      <h1 className="titulo-pantalla" data-prueba="titulo-seguimiento">{t.titulo}</h1>
      <div className="seguimiento-barra">
        <div className="pestanas" role="tablist" aria-label={t.pestanasEtiqueta}>
          {PESTANAS_DE_SEGUIMIENTO.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={p === pestana} data-prueba={`pestana-${p}`} data-cuenta={datos.cuentas[p]}
              className={`pestana${p === pestana ? ' pestana-activa' : ''}${p === 'vencido' && datos.cuentas[p] > 0 ? ' pestana-alerta' : ''}`}
              onClick={() => alCambiar({ ...vista, pestana: p })}>
              {t.pestanas[p]} · <strong>{datos.cuentas[p]}</strong>
            </button>
          ))}
        </div>
        <label className="seguimiento-agrupar">
          <span>{t.agrupar}</span>
          <select className="entrada" value={agrupar} data-prueba="seguimiento-agrupar" onChange={(e) => alCambiar({ ...vista, pestana, agrupar: e.target.value === 'persona' ? 'persona' : 'proveedor' })}>
            <option value="proveedor">{t.porProveedor}</option>
            <option value="persona">{t.porPersona}</option>
          </select>
        </label>
      </div>

      {total === 0 && <p className="vacio vacio-logro" data-prueba="seguimiento-vacio">{t.vacio}</p>}
      {total > 0 && filas.length === 0 && <p className="vacio" data-prueba="seguimiento-pestana-vacia">{t.vacias[pestana]}</p>}
      {filas.length > 0 && (
        <div className="tabla-envoltura" role="tabpanel">
          <table className="tabla-seguimiento" data-prueba="seguimiento-tabla">
            <thead>
              <tr><th scope="col">{t.columnas.quien}</th><th scope="col">{t.columnas.meDebe}</th><th scope="col">{t.columnas.prometio}</th>
                <th scope="col">{t.columnas.volver}</th><th scope="col">{t.columnas.sinRespuesta}</th>
                <th scope="col"><span className="oculto-visual">{t.columnas.acciones}</span></th></tr>
            </thead>
            {grupos.map((g) => {
              const suyas = filas.filter((f) => grupoDe(f) === g);
              return (
                <tbody key={g} data-prueba="seguimiento-grupo" data-grupo={g}>
                  <tr className="fila-grupo"><th scope="rowgroup" colSpan={6}>{g} <span className="tenue sin-margen">· {suyas.length}</span></th></tr>
                  {suyas.map((f) => (
                    <tr key={f.clave} data-prueba="seguimiento-fila" data-numero={f.ficha.numero} data-quien={f.quien} data-tipo={f.tipo}>
                      <td data-prueba="seg-quien">
                        <strong>{f.quien}</strong>
                        {agrupar === 'persona' && f.proveedor && <span className="tenue sin-margen"> · {f.proveedor.nombre}</span>}
                        {f.tipo === 'bloqueo' && <span className="marca marca-rojo">{textos.estados.bloqueada}</span>}
                      </td>
                      <td data-prueba="seg-me-debe">
                        <button type="button" className="enlace" onClick={() => alAbrir(f.ficha.id)} data-prueba="seg-abrir">
                          {numeroDeFicha(f.ficha.numero)} · {f.meDebe}
                        </button>
                        {/* El nombre de la ficha solo si dice algo distinto de lo que se pidio. */}
                        {f.ficha.texto.trim() !== f.meDebe.trim() && <div className="tenue sin-margen">{f.ficha.texto}</div>}
                        {f.pestana === 'por_validar' && <div><span className="marca marca-azul">{t.porRevisar}</span></div>}
                        {f.motivos.length > 0 && (
                          <div className="motivos" data-prueba="seg-motivos">
                            {f.motivos.map((m) => (
                              <span key={m.motivo + m.desde} title={esInstante(m.desde) ? cuandoCompleto(m.desde, datos) : undefined}>{textos.avisosPC.motivos[m.motivo]} ({esInstante(m.desde) ? cuando(m.desde, datos) : dia(m.desde, datos)})</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td data-prueba="seg-prometio">
                        {f.promesa ? <span className="sin-corte" title={cuandoCompleto(f.promesa.venceEn, datos)}>{cuando(f.promesa.venceEn, datos)}</span> : <span className="tenue sin-margen">{t.sinPromesa}</span>}
                        {f.promesa?.incumplida && <span className="marca marca-rojo">{t.incumplida}</span>}
                      </td>
                      <td data-prueba="seg-volver" className="sin-corte" title={f.volverEn ? cuandoCompleto(f.volverEn, datos) : undefined}>{f.volverEn ? cuando(f.volverEn, datos) : <span className="tenue sin-margen">{t.sinFecha}</span>}</td>
                      <td data-prueba="seg-sin-respuesta">
                        {f.tipo === 'bloqueo' ? <span className="tenue sin-margen">{t.noAplica}</span> : f.sinRespuesta}
                        {f.escalar && <span className="marca marca-ambar" data-prueba="seg-escalar">{t.escalar}</span>}
                      </td>
                      <td>
                        {f.tipo === 'solicitud' && f.pestana !== 'por_validar' && (
                          <button type="button" className="boton boton-chico" data-prueba="seg-mensaje" onClick={() => alAbrir(f.ficha.id, f.clave)}>{textos.mensaje.boton}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </>
  );
}
