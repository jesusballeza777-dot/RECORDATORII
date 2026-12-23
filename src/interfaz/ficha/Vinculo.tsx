import { useEffect, useState } from 'react';
import type { CatalogoDeProveedores, ClaveDeEtapa, DetalleFicha } from '../../compartido/tipos';
import { ETAPAS } from '../../dominio/expediente';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.vinculo;

/** A que proveedor, etapa y taller pertenece la ficha (F02). Con eso aparece en el expediente y en el tablero. */
export function Vinculo({ d, alAbrirProveedor }: { d: DetalleFicha; alAbrirProveedor: (proveedorId: string) => void }) {
  const f = d.ficha;
  const catalogo = useConsulta<CatalogoDeProveedores>('proveedores').datos;
  const [proveedor, setProveedor] = useState(f.proveedorId ?? '');
  const [etapa, setEtapa] = useState<ClaveDeEtapa | ''>(f.etapaClave ?? '');
  const [taller, setTaller] = useState(f.tallerId ?? '');
  const [fallas, setFallas] = useState<string[]>([]);
  const [guardado, setGuardado] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  // Si la ficha cambia por fuera, se muestra lo guardado.
  useEffect(() => { setProveedor(f.proveedorId ?? ''); setEtapa(f.etapaClave ?? ''); setTaller(f.tallerId ?? ''); }, [f.version]);   // eslint-disable-line react-hooks/exhaustive-deps

  const sinCambios = proveedor === (f.proveedorId ?? '') && etapa === (f.etapaClave ?? '') && taller === (f.tallerId ?? '');
  async function guardar(): Promise<void> {
    setGuardado(false);
    const r = await ordenar('editarFicha', operacionId, {
      fichaId: f.id, version: f.version,
      campos: { proveedorId: proveedor || null, etapaClave: proveedor ? (etapa || null) : null, tallerId: taller || null },
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(r.codigo === 'CONFLICTO_VERSION' ? [t.cambio] : textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setGuardado(true);
  }
  const tocar = <T,>(fijar: (v: T) => void) => (v: T): void => { fijar(v); setGuardado(false); setFallas([]); };
  // El que ya esta ligado se sigue viendo aunque hoy este inactivo.
  const proveedores = (catalogo?.proveedores ?? []).filter((p) => p.activo || p.id === f.proveedorId);
  const talleres = (catalogo?.talleres ?? []).filter((x) => x.activo || x.id === f.tallerId);

  return (
    <section className="tarjeta" aria-labelledby="titulo-vinculo" data-prueba="vinculo">
      <h2 id="titulo-vinculo">{t.titulo}</h2>
      {!f.proveedorId && <p className="ayuda">{t.ayuda}</p>}
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="fila-campos">
          <div className="campo campo-ancho">
            <label htmlFor="vinculo-proveedor">{t.proveedor}</label>
            <select id="vinculo-proveedor" className="entrada" value={proveedor} data-prueba="vinculo-proveedor"
              onChange={(e) => { tocar(setProveedor)(e.target.value); if (e.target.value === '') setEtapa(''); }}>
              <option value="">{t.ninguno}</option>
              {/* Mientras llega el catalogo, el ligado se muestra con el nombre que trae la ficha. */}
              {!catalogo && d.proveedor && <option value={d.proveedor.id}>{d.proveedor.nombre}</option>}
              {proveedores.map((p) => <option key={p.id} value={p.id}>{p.activo ? p.nombre : t.inactivo(p.nombre)}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="vinculo-etapa">{t.etapa}</label>
            <select id="vinculo-etapa" className="entrada" value={etapa} disabled={proveedor === ''} data-prueba="vinculo-etapa"
              onChange={(e) => tocar(setEtapa)(e.target.value as ClaveDeEtapa | '')}>
              <option value="">{t.sinEtapa}</option>
              {ETAPAS.map((x) => <option key={x} value={x}>{textos.proveedores.etapas.claves[x]}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="vinculo-taller">{t.taller}</label>
            <select id="vinculo-taller" className="entrada" value={taller} data-prueba="vinculo-taller" onChange={(e) => tocar(setTaller)(e.target.value)}>
              <option value="">{t.sinTaller}</option>
              {!catalogo && d.taller && <option value={d.taller.id}>{d.taller.nombre}</option>}
              {talleres.map((x) => <option key={x.id} value={x.id}>{x.activo ? x.nombre : t.inactivo(x.nombre)}</option>)}
            </select>
          </div>
        </div>
        <Fallas textos={fallas} prueba="vinculo-fallas" />
        <div className="botones">
          <button type="submit" className="boton" disabled={sinCambios} data-prueba="vinculo-guardar">{t.guardar}</button>
          {d.proveedor && <button type="button" className="enlace" data-prueba="vinculo-abrir" onClick={() => alAbrirProveedor(d.proveedor!.id)}>{t.abrir} ›</button>}
          {guardado && sinCambios && <span className="marca marca-verde" role="status" data-prueba="vinculo-guardado">{t.guardado}</span>}
        </div>
      </form>
    </section>
  );
}
