import { useEffect, useState } from 'react';
import type { ClaveDeConfiguracion, Configuracion } from '../../dominio/configuracion';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

/**
 * Estado de un grupo de Configuracion: copia editable, si cambio, guardar y fallas.
 * Cada grupo se guarda con su boton; nada cambia hasta pulsarlo.
 */
export function useGrupo<K extends ClaveDeConfiguracion>(clave: K, guardado: Configuracion[K]) {
  const [valor, setValor] = useState(guardado);
  const [fallas, setFallas] = useState<string[]>([]);
  const [listo, setListo] = useState(false);
  const [operacionId, renovar] = useOperacionId();
  const huella = JSON.stringify(guardado);
  // Si lo guardado cambia por fuera (otra ventana), la copia se pone al dia.
  useEffect(() => { setValor(JSON.parse(huella) as Configuracion[K]); }, [huella]);
  const cambio = JSON.stringify(valor) !== huella;

  async function guardar(validar?: () => string | null): Promise<void> {
    const falta = validar?.() ?? null;
    if (falta) { setFallas([falta]); setListo(false); return; }
    const r = await ordenar('guardarConfiguracion', operacionId, { clave, valor });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); setListo(false); return; }
    setFallas([]); setListo(true);
  }
  const cambiar = (parte: Partial<Configuracion[K]>): void => { setValor((v) => ({ ...v, ...parte })); setListo(false); setFallas([]); };
  return { valor, cambiar, cambio, guardar, fallas, listo };
}

export function PieDeGrupo({ id, cambio, listo, fallas }: { id: string; cambio: boolean; listo: boolean; fallas: string[] }) {
  const t = textos.configuracion;
  return (
    <>
      <Fallas textos={fallas} prueba={`cfg-${id}-fallas`} />
      <div className="pie-grupo">
        <button type="submit" className="boton boton-principal" disabled={!cambio} data-prueba={`cfg-${id}-guardar`}>{t.guardar}</button>
        {listo && !cambio && <span className="marca marca-verde" role="status" data-prueba={`cfg-${id}-guardado`}>{t.guardado}</span>}
      </div>
    </>
  );
}

export function Casilla({ id, texto, ayuda, valor, alCambiar }: {
  id: string; texto: string; ayuda?: string; valor: boolean; alCambiar: (v: boolean) => void;
}) {
  return (
    <div className="opcion">
      <label className="casilla">
        <input type="checkbox" checked={valor} onChange={(e) => alCambiar(e.target.checked)} data-prueba={id} />
        <span>{texto}</span>
      </label>
      {ayuda && <p className="ayuda">{ayuda}</p>}
    </div>
  );
}
