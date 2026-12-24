import type { AvanceDeProveedores, ClaveDeEtapa, EtapaDeAvance, SituacionDeEtapa } from '../../compartido/tipos';
import { SITUACIONES } from '../../dominio/avanceDeEtapas';
import { conUnDecimal } from '../../dominio/credito';
import { useConsulta } from '../api';
import { cuando, cuandoCompleto } from '../formato';
import { textoDeError, textos } from '../textos';
import type { LugarDeRendimiento } from './Rendimiento';

const t = textos.rendimiento, tp = t.proveedores, te = textos.proveedores.etapas;
const TONO: Record<SituacionDeEtapa, string> = { sin_iniciar: 'gris', en_negociacion: 'azul', lograda: 'verde', detenida: 'rojo', no_aplica: 'punteada' };

/** Lo que explica una celda al pasar el cursor: la situación, sus días y el motivo si está detenida o no aplica. */
const explicacion = (e: EtapaDeAvance): string => [
  `${te.situaciones[e.situacion]} ${tp.desde(e.diasEnLaActual)}`,
  ...(e.dias.detenida > 0 ? [tp.detenidaEnTotal(e.dias.detenida)] : []),
  ...(e.dias.en_negociacion > 0 ? [tp.negociando(e.dias.en_negociacion)] : []),
  ...(e.motivo ? [tp.motivo(e.motivo)] : []),
].join(' · ');

/**
 * La pestaña «Proveedores» (H05.2): cómo va cada proveedor en sus seis etapas y cuántos días ha estado detenida cada una.
 * Todo sale del historial de «Etapas»; aquí no se captura nada. Cada cifra del resumen abre los proveedores que la forman
 * y cada celda abre esa etapa en el expediente.
 */
export function AvanceDeProveedoresPorEtapa({ lugar, alCambiar, alAbrirProveedor }: {
  lugar: LugarDeRendimiento; alCambiar: (lugar: LugarDeRendimiento) => void; alAbrirProveedor: (proveedorId: string, etapa?: ClaveDeEtapa) => void;
}) {
  const { datos, codigo } = useConsulta<AvanceDeProveedores>('avanceDeProveedores');
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const columna = lugar.etapa ? datos.resumen.findIndex((r) => r.etapa === lugar.etapa) : -1;
  const filtro = columna >= 0 && lugar.situacion ? { columna, etapa: lugar.etapa!, situacion: lugar.situacion } : null;
  // Con una cifra abierta: solo sus proveedores, primero el que más días lleva en esa situación.
  const filas = filtro
    ? datos.proveedores.filter((p) => p.etapas[filtro.columna]!.situacion === filtro.situacion)
      .sort((a, b) => b.etapas[filtro.columna]!.diasEnLaActual - a.etapas[filtro.columna]!.diasEnLaActual)
    : datos.proveedores;

  return (
    <section className="rendimiento" data-prueba="avance-de-proveedores" data-proveedores={datos.proveedores.length}>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="rendimiento-titulo">{t.titulo} · {t.pestanas.proveedores}</h1>
          <p className="tenue sin-margen">{tp.subtitulo}</p>
        </div>
      </div>
      <p className="tenue sin-margen" data-prueba="avance-corte" title={cuandoCompleto(datos.ahora, datos)}>
        {tp.corte(cuando(datos.ahora, datos))}{datos.inactivos > 0 ? ` ${tp.inactivos(datos.inactivos)}` : ''}
      </p>

      <div className="avance-rejilla">
        {datos.resumen.map((r) => {
          const nombre = te.claves[r.etapa], cifra = r.pb === null ? tp.sinDatos : tp.porcentaje(conUnDecimal(r.pb));
          return (
            <article key={r.etapa} className={`avance-etapa${r.pb === null ? ' indicador-sin-datos' : ''}`} data-prueba={`avance-etapa-${r.etapa}`}
              data-pb={r.pb === null ? 'sin-datos' : r.pb} data-logradas={r.logradas} data-aplican={r.aplican}>
              <h2>{nombre}</h2>
              <div className="avance-cuenta">
                <span className="indicador-cifra" data-prueba="avance-cifra">{cifra}</span>
                <span data-prueba="avance-de">{r.pb === null ? (datos.proveedores.length === 0 ? tp.sinProveedores : tp.sinDatosAyuda) : tp.logradas(r.logradas, r.aplican)}</span>
              </div>
              {r.pb !== null && (
                <div className="indicador-medidor" role="img" aria-label={tp.medidor(nombre, cifra)}><span style={{ width: `${Math.max(0, Math.min(100, r.pb / 100))}%` }} /></div>
              )}
              <div className="indicador-grupos">
                {SITUACIONES.filter((s) => r.cuentas[s] > 0).map((s) => {
                  const puesto = filtro?.etapa === r.etapa && filtro.situacion === s;
                  return (
                    <button key={s} type="button" className={`grupo${s === 'lograda' ? ' grupo-arriba' : s === 'no_aplica' ? ' grupo-aparte' : ''}`} aria-pressed={puesto}
                      data-prueba={`avance-grupo-${r.etapa}-${s}`} data-cuenta={r.cuentas[s]} title={tp.verGrupo(r.cuentas[s], te.situaciones[s], nombre)}
                      onClick={() => alCambiar(puesto ? {} : { etapa: r.etapa, situacion: s })}>
                      <strong>{r.cuentas[s]}</strong>{te.situaciones[s]}
                    </button>
                  );
                })}
              </div>
              {r.detenidaMasVieja !== null && <p className="texto-rojo sin-margen" data-prueba="avance-mas-vieja">{tp.masVieja(r.detenidaMasVieja)}</p>}
            </article>
          );
        })}
      </div>

      {datos.proveedores.length === 0 ? (
        <div className="tarjeta" data-prueba="avance-vacio">
          <p className="sin-margen"><strong>{tp.vacio}</strong></p>
          <p className="tenue sin-margen">{tp.vacioAyuda}</p>
        </div>
      ) : (
        <>
          {filtro && (
            <div className="franja franja-azul" data-prueba="avance-filtro">
              <span>{tp.filtro(filas.length, te.claves[filtro.etapa], te.situaciones[filtro.situacion])}</span>
              <button type="button" className="boton-enlace" data-prueba="avance-ver-todos" onClick={() => alCambiar({})}>{tp.verTodos}</button>
            </div>
          )}
          <div className="tabla-envoltura">
            <table className="avance-tabla" data-prueba="avance-tabla">
              <caption className="oculto-visual">{tp.tabla}</caption>
              <thead>
                <tr>
                  <th scope="col">{tp.proveedor}</th>
                  {datos.resumen.map((r) => <th key={r.etapa} scope="col" title={te.claves[r.etapa]}>{te.cortas[r.etapa]}</th>)}
                </tr>
              </thead>
              <tbody>
                {filas.map((p) => (
                  <tr key={p.proveedorId} data-prueba="avance-fila" data-proveedor={p.nombre}>
                    <th scope="row">
                      <button type="button" className="avance-nombre" data-prueba="avance-proveedor" title={tp.abrirProveedor(p.nombre)} onClick={() => alAbrirProveedor(p.proveedorId)}>
                        <strong>{p.nombre}</strong>
                        <small className="tenue">{tp.alta(p.diasDeAlta)}</small>
                      </button>
                    </th>
                    {p.etapas.map((e, i) => (
                      <td key={e.etapa}>
                        <button type="button" className={`avance-celda${filtro?.columna === i ? ' avance-celda-elegida' : ''}`} data-prueba={`avance-celda-${e.etapa}`}
                          data-situacion={e.situacion} data-dias={e.diasEnLaActual} data-detenida={e.dias.detenida}
                          title={explicacion(e)} aria-label={`${tp.abrirEtapa(p.nombre, te.claves[e.etapa])}. ${explicacion(e)}`}
                          onClick={() => alAbrirProveedor(p.proveedorId, e.etapa)}>
                          <span className={`marca marca-${TONO[e.situacion]}`}>{te.situaciones[e.situacion]}</span>
                          <small>{tp.hace(e.diasEnLaActual)}</small>
                          {e.dias.detenida > 0 && e.situacion !== 'detenida' && <small className="avance-detenida">{tp.detenidaEnTotal(e.dias.detenida)}</small>}
                          {e.situacion === 'detenida' && e.dias.detenida > e.diasEnLaActual && <small className="avance-detenida">{tp.detenidaEnTotal(e.dias.detenida)}</small>}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <details className="indicador-formula">
        <summary data-prueba="avance-como">{tp.comoSeCuenta}</summary>
        <p>{tp.formula}</p>
      </details>
    </section>
  );
}
