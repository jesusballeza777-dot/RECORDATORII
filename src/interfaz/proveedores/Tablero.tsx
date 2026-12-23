import { useState } from 'react';
import { TIPOS_DE_PROVEEDOR, type ClaveDeEtapa, type Tablero as Datos, type TarjetaDeTablero, type TipoDeProveedor } from '../../compartido/tipos';
import { textoPlano } from '../../dominio/texto';
import { useConsulta } from '../api';
import { cuando } from '../formato';
import { textoDeError, textos } from '../textos';

const t = textos.proveedores;
const tt = t.tablero;
type Estado = 'activos' | 'inactivos' | 'todos';

/**
 * Tablero por etapa (11.6): seis columnas y, en cada una, los proveedores que la estan negociando.
 * Se ve donde va cada proveedor sin abrirlo. Arrastrar NO cambia la etapa: abre el expediente en esa etapa.
 */
export function Tablero({ buscado, alAbrir }: { buscado: string; alAbrir: (proveedorId: string, etapa?: ClaveDeEtapa) => void }) {
  const { datos, codigo } = useConsulta<Datos>('tablero');
  const [tipo, setTipo] = useState<TipoDeProveedor | ''>('');
  const [taller, setTaller] = useState('');
  const [estado, setEstado] = useState<Estado>('activos');
  const [sobre, setSobre] = useState<ClaveDeEtapa | null>(null);       // la columna sobre la que se arrastra
  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  const pasa = (x: TarjetaDeTablero): boolean =>
    (tipo === '' || x.tipo === tipo) && (taller === '' || x.talleres.includes(taller))
    && (estado === 'todos' || x.activo === (estado === 'activos')) && (buscado === '' || textoPlano(x.nombre).includes(buscado));
  const columnas = datos.columnas.map((c) => ({ clave: c.clave, tarjetas: c.tarjetas.filter(pasa) }));
  const hay = columnas.some((c) => c.tarjetas.length > 0);
  const tiposEnUso = TIPOS_DE_PROVEEDOR.filter((x) => datos.columnas.some((c) => c.tarjetas.some((y) => y.tipo === x)));

  const situacionDe = (x: TarjetaDeTablero): string =>
    (x.situacion === 'detenida' && x.motivo ? tt.detenida(x.motivo) : t.etapas.situaciones[x.situacion]);
  const senalDe = (x: TarjetaDeTablero): { texto: string; clase: string } | null => {
    if (x.senal === null) return null;
    if (x.senal.clase === 'vencida') return { texto: tt.senales.vencida, clase: 'marca-rojo' };
    if (x.senal.clase === 'por_validar') return { texto: tt.senales.por_validar, clase: 'marca-ambar' };
    return { texto: tt.senales.revisar(cuando(x.senal.cuando, datos)), clase: 'marca-azul' };
  };

  return (
    <section aria-label={t.vistas.tablero} data-prueba="tablero">
      <div className="tablero-filtros">
        <p className="ayuda sin-margen">{tt.ayuda}</p>
        <label className="oculto-visual" htmlFor="tablero-tipo">{tt.filtros.tipo}</label>
        <select id="tablero-tipo" className="entrada" value={tipo} data-prueba="tablero-tipo" onChange={(e) => setTipo(e.target.value as TipoDeProveedor | '')}>
          <option value="">{tt.filtros.todos}</option>
          {tiposEnUso.map((x) => <option key={x} value={x}>{t.tipos[x]}</option>)}
        </select>
        <label className="oculto-visual" htmlFor="tablero-taller">{tt.filtros.taller}</label>
        <select id="tablero-taller" className="entrada" value={taller} data-prueba="tablero-taller" onChange={(e) => setTaller(e.target.value)}>
          <option value="">{tt.filtros.todosLosTalleres}</option>
          {datos.talleres.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </select>
        <label className="oculto-visual" htmlFor="tablero-estado">{tt.filtros.estado}</label>
        <select id="tablero-estado" className="entrada" value={estado} data-prueba="tablero-estado" onChange={(e) => setEstado(e.target.value as Estado)}>
          <option value="activos">{tt.filtros.activos}</option>
          <option value="inactivos">{tt.filtros.inactivos}</option>
          <option value="todos">{tt.filtros.todosLosEstados}</option>
        </select>
      </div>
      {!hay && <p className="vacio vacio-busqueda" data-prueba="tablero-nada">{tt.nada}</p>}
      <div className="tablero" role="list">
        {columnas.map((c, i) => (
          <div key={c.clave} role="listitem" className={`tablero-columna${sobre === c.clave ? ' tablero-sobre' : ''}`} data-prueba="tablero-columna" data-etapa={c.clave}
            onDragOver={(e) => { e.preventDefault(); if (sobre !== c.clave) setSobre(c.clave); }}
            onDragLeave={() => setSobre((s) => (s === c.clave ? null : s))}
            onDrop={(e) => {
              e.preventDefault(); setSobre(null);
              const [id, origen] = e.dataTransfer.getData('text/plain').split('|');
              if (id && origen !== c.clave) alAbrir(id, c.clave);
            }}>
            <h2 className="tablero-titulo">
              <span className="tablero-numero">{i + 1}</span>
              <span>{t.etapas.cortas[c.clave]}</span>
              <span className="tablero-cuenta" data-prueba="tablero-cuenta">{c.tarjetas.length}</span>
            </h2>
            {c.tarjetas.length === 0 && <p className="tablero-vacia">{tt.vacia}</p>}
            <ul className="tablero-tarjetas">
              {c.tarjetas.map((x) => {
                const senal = senalDe(x);
                return (
                  <li key={x.proveedorId}>
                    <button type="button" draggable className={`tarjeta-proveedor situacion-${x.situacion}${x.activo ? '' : ' renglon-apagado'}`}
                      data-prueba="tablero-tarjeta" data-nombre={x.nombre} data-situacion={x.situacion}
                      aria-label={tt.tarjeta(x.nombre, t.etapas.claves[c.clave], situacionDe(x))}
                      onClick={() => alAbrir(x.proveedorId)}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', `${x.proveedorId}|${c.clave}`); e.dataTransfer.effectAllowed = 'move'; }}
                      onDragEnd={() => setSobre(null)}>
                      <strong className="tarjeta-nombre">{x.nombre}</strong>
                      <span className="tarjeta-situacion" data-prueba="tarjeta-situacion">{situacionDe(x)}</span>
                      {senal && <span className={`marca ${senal.clase}`} data-prueba="tarjeta-senal" data-senal={x.senal?.clase}>{senal.texto}</span>}
                      {x.abiertas > 0 && <span className="tarjeta-abiertas" data-prueba="tarjeta-abiertas">{tt.abiertas(x.abiertas)}</span>}
                      {!x.activo && <span className="marca marca-ambar">{t.inactivo}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
