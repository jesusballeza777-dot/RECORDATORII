import { useState } from 'react';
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
  if (!datos) return null;
  const ocultas = datos.secciones.filter((s) => s.oculta).map((s) => s.parte).filter(esOcultable);

  async function guardar(lista: SeccionOcultable[]): Promise<void> {
    setOcupado(true);
    const r = await ordenar('guardarConfiguracion', nuevoId(), { clave: 'menu', valor: { ocultas: SECCIONES_OCULTABLES.filter((s) => lista.includes(s)) } });
    setOcupado(false);
    setFallas(r.ok ? [] : textosDeFalla(r.codigo, r.detalle));
  }
  const cambiar = (s: SeccionOcultable, visible: boolean): Promise<void> => guardar(visible ? ocultas.filter((o) => o !== s) : [...ocultas, s]);
  const sugeridas = datos.porOcultar.filter(esOcultable);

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
          <button type="button" className="boton" disabled={ocupado} data-prueba="uso-ocultar-sugeridas" onClick={() => void guardar([...ocultas, ...sugeridas])}>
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
              <tr key={s.parte} data-prueba={`uso-fila-${s.parte}`} data-sugerencia={s.sugerencia} data-oculta={s.oculta ? 'si' : 'no'}>
                <th scope="row">
                  {nombreDe(s.parte)}
                  {s.sugerencia === 'ocultar' && !s.oculta && <span className="marca marca-ambar" data-prueba="uso-sin-abrir">{t.marcaSinAbrir}</span>}
                </th>
                <td data-prueba="uso-ultima">{t.hace(s.diasSinAbrir)}</td>
                <td data-prueba="uso-dias">{t.dias(s.diasUsados)}</td>
                <td>
                  {esOcultable(s.parte)
                    ? (
                      <label className="casilla">
                        <input type="checkbox" checked={!s.oculta} disabled={ocupado} data-prueba={`uso-ver-${s.parte}`}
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
