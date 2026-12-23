import { useEffect } from 'react';
import type { Proximos } from '../../compartido/tipos';
import { horaLocal, minutosHasta, mostrarEn, sumarMinutos } from '../../dominio/fechas';
import { faltaDe, porcionDelAnillo, urgenciaDe } from '../../dominio/proximos';
import { useConsulta } from '../api';
import { Anillo, Icono } from '../componentes/Iconos';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textos } from '../textos';

const t = textos.panel;

/**
 * Cabecera viva de Hoy: saludo, avance del dia en un anillo, lo que viene con su cuenta regresiva
 * y las notas fijadas. Solo lee (la misma consulta que la burbuja); no cambia ninguna regla de Hoy.
 */
export function PanelDelDia({ alAbrir, alIrANotas, alIrAAgenda }: { alAbrir: (fichaId: string) => void; alIrANotas: () => void; alIrAAgenda: () => void }) {
  const { datos, recargar } = useConsulta<Proximos>('proximos');
  useEffect(() => { const r = setInterval(recargar, 30_000); return () => clearInterval(r); }, [recargar]);
  if (!datos) return null;

  const hora = Number(horaLocal(datos.ahora, datos.zona).slice(0, 2));
  const saludo = hora < 12 ? t.dias : hora < 19 ? t.tardes : t.noches;
  const total = datos.hechasHoy + datos.paraHoy;
  const avance = total === 0 ? 0 : datos.hechasHoy / total;
  const resumen = total === 0 ? t.sinPlan : datos.paraHoy === 0 ? t.todoHecho(datos.hechasHoy) : t.avance(datos.hechasHoy, total);
  const horaDe = (p: Proximos['proximos'][number]): string =>
    (p.soloDia ? textos.burbuja.venceEl(dia(mostrarEn(sumarMinutos(p.cuando, -1), datos.zona).slice(0, 10), datos)) : cuando(p.cuando, datos));

  return (
    <section className="panel-dia" aria-label={t.titulo} data-prueba="panel-dia">
      <div className={`panel-avance${total > 0 && datos.paraHoy === 0 ? ' panel-logrado' : ''}`}>
        <Anillo porcion={avance} tamano={76}><span data-prueba="panel-anillo">{total === 0 ? '—' : `${Math.round(avance * 100)}%`}</span></Anillo>
        <div>
          <strong className="panel-saludo" data-prueba="panel-saludo">{saludo}</strong>
          <span className="panel-resumen" data-prueba="panel-resumen">{resumen}</span>
          {datos.vencidos > 0 && <span className="panel-alerta">{textos.burbuja.vencidos(datos.vencidos)}</span>}
        </div>
      </div>

      <div className="panel-viene">
        <h2 className="panel-titulo"><Icono nombre="reloj" tamano={15} />{textos.burbuja.titulo}</h2>
        {datos.proximos.length === 0 && <p className="tenue sin-margen" data-prueba="panel-vacio">{textos.burbuja.vacio}</p>}
        <ol className="panel-lista" data-prueba="panel-proximos">
          {datos.proximos.slice(0, 4).map((p) => {
            const min = minutosHasta(datos.ahora, p.cuando);
            return (
              <li key={`${p.fichaId ?? p.bloque?.id}:${p.tipo}:${p.cuando}`}>
                <button type="button" className={`globo urgencia-${urgenciaDe(min)}`} data-prueba={p.numero !== null ? `proximo-${p.numero}` : 'proximo-bloque'} data-tipo={p.tipo}
                  onClick={() => (p.fichaId ? alAbrir(p.fichaId) : alIrAAgenda())}>
                  <Anillo porcion={porcionDelAnillo(min)} tamano={34} />
                  <span className="globo-datos">
                    <strong className="globo-falta">{textos.falta(faltaDe(min))}</strong>
                    <span className="globo-texto">{p.numero !== null ? `${numeroDeFicha(p.numero)} · ` : ''}{p.texto}</span>
                    <span className="globo-hora">{p.bloque ? textos.agenda.tipos[p.bloque.tipo] : textos.burbuja.tipos[p.tipo]} · {horaDe(p)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {datos.total > 4 && <span className="tenue sin-margen">{textos.burbuja.mas(datos.total - 4)}</span>}
      </div>

      {datos.notas.length > 0 && (
        <div className="panel-notas">
          <h2 className="panel-titulo"><Icono nombre="alfiler" tamano={15} />{textos.notas.fijadas}</h2>
          <ul className="panel-papelitos" data-prueba="panel-notas">
            {datos.notas.map((n) => (
              <li key={n.id}><button type="button" className={`nota nota-chica nota-${n.color}`} onClick={alIrANotas} title={textos.notas.verTodas}><span className="nota-texto">{n.texto}</span></button></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
