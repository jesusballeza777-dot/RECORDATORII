import type { CentroDeAvisos } from '../../compartido/tipos';
import { useConsulta } from '../api';
import { FilaDeAviso } from '../componentes/FilaDeAviso';
import { textoDeError, textos } from '../textos';

/** Centro de avisos: todo lo que sono y sigue sin atender, con su hora original (R18). */
export function Avisos({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const t = textos.avisos;
  const { datos, codigo } = useConsulta<CentroDeAvisos>('avisos');
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  return (
    <>
      <h1 className="titulo-pantalla" data-prueba="titulo-avisos">{t.titulo(datos.avisos.length)}</h1>
      <p className="tenue sin-margen">{t.ayuda}</p>
      {datos.fallidos > 0 && <div className="franja franja-ambar" role="alert" data-prueba="franja-fallidos"><span>{t.franjaFallidos}</span></div>}
      {datos.avisos.length === 0 && <p className="vacio" data-prueba="avisos-vacio">{t.vacio}</p>}
      <ul className="lista-avisos" data-prueba="avisos">
        {datos.avisos.map((a) => <FilaDeAviso key={a.id} a={a} m={datos} alAbrir={alAbrir} />)}
      </ul>
    </>
  );
}
