import { useEffect, useRef, useState } from 'react';
import type { ParteDeUso, ResumenDeUso, SeccionDelMenu, SeccionOcultable } from '../../dominio/uso';
import { SECCIONES_OCULTABLES } from '../../dominio/uso';
import { nuevoId, ordenar, useConsulta } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.uso;

/** El nombre con el que Francisco conoce cada parte: el del menú, o «Plan · Proyecciones» para una pestaña. */
function nombreDe(parte: ParteDeUso): string {
  if (parte === 'captura' || parte === 'buscador' || parte === 'cierre') return t.herramientas[parte];
  const [seccion, pestana] = parte.split(':') as [SeccionDelMenu, string | undefined];
  if (pestana === undefined) return textos.nav[seccion];
  const pestanas: Record<string, string> = seccion === 'plan' ? textos.plan.pestanas : textos.rendimiento.pestanas;
  return `${textos.nav[seccion]} · ${pestanas[pestana] ?? pestana}`;
}
const esOcultable = (s: string): s is SeccionOcultable => (SECCIONES_OCULTABLES as readonly string[]).includes(s);

/**
 * H10.5 · «Lo que usas»: qué pantallas abres y cuáles no, para decidir qué quitar del menú. Solo sugiere.
 * Ocultar una pantalla no borra nada: sigue en el buscador y sus datos quedan igual. Se deshace con su casilla.
 */
export function LoQueUsas() {
  const { datos } = useConsulta<ResumenDeUso>('uso');
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  // Lo último que se pidió guardar. Manda sobre lo recibido hasta que llega la respuesta nueva: así dos clics seguidos no se pisan.
  // La referencia se actualiza en el mismo instante del clic: tres clics antes de que la pantalla se repinte parten uno del otro.
  const [pedidas, setPedidas] = useState<SeccionOcultable[] | null>(null);
  const ultimas = useRef<SeccionOcultable[] | null>(null);
  const pedir = (lista: SeccionOcultable[] | null): void => { ultimas.current = lista; setPedidas(lista); };
  // Se suelta solo cuando lo recibido ya dice lo mismo: una respuesta vieja que llega tarde no deshace el clic más reciente.
  useEffect(() => {
    const recibidas = (datos?.secciones ?? []).filter((s) => s.oculta).map((s) => s.parte as string);
    if (ultimas.current && SECCIONES_OCULTABLES.filter((s) => recibidas.includes(s)).join() === ultimas.current.join()) pedir(null);
  }, [datos]);
  if (!datos) return null;
  const ocultas = pedidas ?? datos.secciones.filter((s) => s.oculta).map((s) => s.parte).filter(esOcultable);
  const estaOculta = (s: string): boolean => (ocultas as string[]).includes(s);

  async function guardar(lista: SeccionOcultable[]): Promise<void> {
    const enOrden = SECCIONES_OCULTABLES.filter((s) => lista.includes(s));
    setOcupado(true);
    pedir(enOrden);
    const r = await ordenar('guardarConfiguracion', nuevoId(), { clave: 'menu', valor: { ocultas: enOrden } });
    // Si mientras tanto se pidió otra lista, esta respuesta ya no manda.
    if (ultimas.current !== enOrden) return;
    setOcupado(false);
    if (!r.ok) pedir(null);
    setFallas(r.ok ? [] : textosDeFalla(r.codigo, r.detalle));
  }
  const cambiar = (s: SeccionOcultable, visible: boolean): Promise<void> => {
    const base = ultimas.current ?? ocultas;
    return guardar(visible ? base.filter((o) => o !== s) : [...base, s]);
  };
  const sugeridas = datos.porOcultar.filter(esOcultable).filter((s) => !estaOculta(s));

  return (
    <section className="tarjeta" aria-labelledby="cfg-uso" data-prueba="uso">
      <h2 id="cfg-uso">{t.titulo}</h2>
      <p className="ayuda">{t.ayuda}</p>
      <div className={`franja ${sugeridas.length > 0 ? 'franja-ambar' : 'franja-azul'} sin-margen`} data-prueba="uso-estado" data-faltan={datos.faltan}>
        <span>
          <strong>{datos.diasAnotados === 0 ? t.sinAnotar : datos.faltan > 0 ? t.faltan(datos.diasAnotados, datos.faltan)
            : sugeridas.length > 0 ? t.sinAbrir(sugeridas.map(nombreDe)) : t.usasTodo(datos.diasAnotados)}</strong>
        </span>
        {sugeridas.length > 0 && (
          <button type="button" className="boton" disabled={ocupado} data-prueba="uso-ocultar-sugeridas" onClick={() => void guardar([...(ultimas.current ?? ocultas), ...sugeridas])}>
            {t.ocultarSugeridas(sugeridas.length)}
          </button>
        )}
      </div>
      <Fallas textos={fallas} prueba="uso-fallas" />
      <div className="tabla-envoltura">
        <table className="tabla-seguimiento tabla-uso" data-prueba="uso-tabla">
          <caption className="oculto-visual">{t.tabla}</caption>
          <thead>
            <tr><th scope="col">{t.columnas.pantalla}</th><th scope="col">{t.columnas.ultima}</th><th scope="col">{t.columnas.dias}</th><th scope="col">{t.columnas.menu}</th></tr>
          </thead>
          <tbody>
            {datos.secciones.map((s) => (
              <tr key={s.parte} data-prueba={`uso-fila-${s.parte}`} data-sugerencia={s.sugerencia} data-oculta={estaOculta(s.parte) ? 'si' : 'no'}>
                <th scope="row">
                  {nombreDe(s.parte)}
                  {s.sugerencia === 'ocultar' && !estaOculta(s.parte) && <span className="marca marca-ambar" data-prueba="uso-sin-abrir">{t.marcaSinAbrir}</span>}
                </th>
                <td data-prueba="uso-ultima">{t.hace(s.diasSinAbrir)}</td>
                <td data-prueba="uso-dias">{t.dias(s.diasUsados)}</td>
                <td>
                  {esOcultable(s.parte)
                    ? (
                      <label className="casilla">
                        <input type="checkbox" checked={!estaOculta(s.parte)} data-prueba={`uso-ver-${s.parte}`}
                          onChange={(e) => { if (esOcultable(s.parte)) void cambiar(s.parte, e.target.checked); }} />
                        <span>{t.visible}<span className="oculto-visual"> {t.visibleDe(nombreDe(s.parte))}</span></span>
                      </label>
                    )
                    : <span className="tenue">{t.siempre}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="plegable" data-prueba="uso-otras">
        <summary>{t.otras}</summary>
        <div className="tabla-envoltura">
          <table className="tabla-seguimiento tabla-uso">
            <caption className="oculto-visual">{t.otras}</caption>
            <thead><tr><th scope="col">{t.columnas.parte}</th><th scope="col">{t.columnas.ultima}</th><th scope="col">{t.columnas.dias}</th></tr></thead>
            <tbody>
              {datos.otras.map((o) => (
                <tr key={o.parte} data-prueba={`uso-fila-${o.parte}`}>
                  <th scope="row">{nombreDe(o.parte)}</th><td>{t.hace(o.diasSinAbrir)}</td><td>{t.dias(o.diasUsados)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="ayuda sin-margen">{t.noBorra}</p>
    </section>
  );
}
