import { useRef, useState } from 'react';
import type { DestinoDePlan, ResultadoVinculo, TipoDeDestino, VinculosDeFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.plan.vinculos;
const GRUPOS: readonly TipoDeDestino[] = ['proyecto', 'objetivo', 'hito'];
const clave = (d: { tipo: TipoDeDestino; id: string }): string => `${d.tipo}:${d.id}`;
const nombreDe = (d: DestinoDePlan): string => (d.tipo === 'hito' && d.de ? t.hitoDe(d.nombre, d.de) : d.nombre);

/** A dónde lleva un vínculo dentro de «Plan»: el hito abre su objetivo. */
export type DestinoEnElPlan = { tipo: TipoDeDestino; id: string; objetivoId: string | null };

/**
 * «Pertenece a» (F04, H04.4): a qué proyecto, objetivo o hito sirve la ficha. Puede servir a varios. Vincular no cambia la ficha.
 * No aparece mientras el plan esté vacío: no hay a qué ligarla.
 */
export function PerteneceA({ fichaId, alIr }: { fichaId: string; alIr: (destino: DestinoEnElPlan) => void }) {
  const { datos } = useConsulta<VinculosDeFicha>('vinculosDeFicha', { fichaId });
  const [elegido, setElegido] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [dicho, setDicho] = useState('');
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);
  if (!datos || !datos.disponible || (datos.vinculos.length === 0 && datos.opciones.length === 0)) return null;

  async function mandar(nombre: 'vincularFicha' | 'desvincularFicha', d: DestinoDePlan): Promise<void> {
    if (ocupado.current) return;
    ocupado.current = true;
    setDicho('');
    try {
      const r = await ordenar<ResultadoVinculo>(nombre, operacionId, { fichaId, destino: { tipo: d.tipo, id: d.id } });
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setFallas([]); setElegido(''); setDicho((nombre === 'vincularFicha' ? t.dicho.vinculada : t.dicho.desvinculada)(d.nombre));
    } finally { ocupado.current = false; }
  }
  const opcion = datos.opciones.find((o) => clave(o) === elegido);

  return (
    <section className="tarjeta" aria-labelledby="titulo-pertenece" data-prueba="pertenece-a">
      <h2 id="titulo-pertenece">{t.titulo}</h2>
      <p className="ayuda sin-margen">{t.ayuda}</p>
      {datos.vinculos.length === 0 ? <p className="tenue sin-margen" data-prueba="pertenece-vacio">{t.vacio}</p> : (
        <ul className="pertenece-lista" data-prueba="pertenece-lista">
          {datos.vinculos.map((v) => (
            <li key={clave(v)} className="pertenece-renglon" data-prueba={`pertenece-${v.tipo}`}>
              <span className={`marca marca-${v.tipo === 'proyecto' ? 'azul' : v.tipo === 'objetivo' ? 'verde' : 'ambar'}`}>{t.tipo[v.tipo]}</span>
              <button type="button" className="boton-enlace" aria-label={t.ir(v.nombre)} data-prueba="pertenece-ir" onClick={() => alIr({ tipo: v.tipo, id: v.id, objetivoId: v.objetivoId })}>{nombreDe(v)}</button>
              {!v.vigente && <span className="marca marca-gris">{t.cerrado}</span>}
              <button type="button" className="boton-enlace pertenece-quitar" aria-label={t.quitar(v.nombre)} data-prueba="pertenece-quitar" onClick={() => void mandar('desvincularFicha', v)}>×</button>
            </li>
          ))}
        </ul>
      )}
      {datos.opciones.length === 0 ? <p className="tenue sin-margen">{t.sinOpciones}</p> : (
        <form className="pertenece-forma" noValidate onSubmit={(e) => { e.preventDefault(); if (opcion) void mandar('vincularFicha', opcion); }}>
          <select className="entrada" aria-label={t.elegir} data-prueba="pertenece-elegir" value={elegido} onChange={(e) => { setElegido(e.target.value); setFallas([]); }}>
            <option value="">{t.elegir}</option>
            {GRUPOS.map((g) => {
              const suyas = datos.opciones.filter((o) => o.tipo === g);
              return suyas.length === 0 ? null : (
                <optgroup key={g} label={t.grupos[g]}>
                  {suyas.map((o) => <option key={clave(o)} value={clave(o)}>{nombreDe(o)}</option>)}
                </optgroup>
              );
            })}
          </select>
          <button type="submit" className="boton" disabled={!opcion} data-prueba="pertenece-vincular">{t.vincular}</button>
        </form>
      )}
      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="pertenece-dicho">{dicho}</p>}
      <Fallas textos={fallas} prueba="pertenece-fallas" />
    </section>
  );
}
