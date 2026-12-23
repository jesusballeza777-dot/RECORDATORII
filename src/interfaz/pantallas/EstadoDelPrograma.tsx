import { atajoLegible } from '../../dominio/configuracion';
import type { ReactNode } from 'react';
import type { Diagnostico } from '../../compartido/tipos';
import { nombreDeSistema, textos } from '../textos';

function Fila({ nombre, valor, bien, prueba }: {
  nombre: string; valor: ReactNode; bien?: boolean; prueba: string;
}) {
  const t = textos.estado;
  return (
    <div className="fila" data-prueba={prueba}>
      <dt>{nombre}</dt>
      <dd>
        <span>{valor}</span>
        {bien !== undefined && (
          <span className={bien ? 'marca marca-verde' : 'marca marca-ambar'}>
            <span aria-hidden="true">{bien ? '✓' : '!'}</span> {bien ? t.bien : t.revisar}
          </span>
        )}
      </dd>
    </div>
  );
}

/** H01.1: muestra que el programa, la base de datos y los avisos estan disponibles. */
export function EstadoDelPrograma({ d }: { d: Diagnostico }) {
  const t = textos.estado;
  return (
    <section className="tarjeta" aria-labelledby="titulo-estado">
      <h2 id="titulo-estado">{t.titulo}</h2>
      <p className="tenue">{t.ayuda}</p>
      <dl className="lista-filas">
        <Fila prueba="version" nombre={t.version}
          valor={`${d.version} · ${d.instalado ? t.instalado : t.enDesarrollo}`} />
        <Fila prueba="sistema" nombre={t.sistema}
          valor={`${nombreDeSistema(d.plataforma)} ${d.sistema} · ${d.arquitectura}`} />
        <Fila prueba="herramientas" nombre={t.herramientas} valor={`${d.electron} · ${d.node}`} />
        <Fila prueba="base" nombre={t.base} bien={d.sqlite !== null && d.base === 'lista'}
          valor={d.sqlite === null ? t.baseFalla : d.base === 'lista' ? t.baseLista(d.sqlite)
            : d.base === 'mas_nueva' ? t.baseMasNueva : t.baseDanada} />
        <Fila prueba="avisos" nombre={t.avisos} bien={d.avisosSoportados}
          valor={d.avisosSoportados ? t.avisosListos : t.avisosNo} />
        <Fila prueba="identificador" nombre={t.identificador} valor={d.appId} />
        <Fila prueba="atajo" nombre={t.atajo(atajoLegible(d.atajo))} bien={d.atajoListo}
          valor={d.atajoListo ? t.atajoListo : t.atajoOcupado} />
      </dl>
    </section>
  );
}
