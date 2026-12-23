import { useState } from 'react';
import type { DetalleFicha } from '../../compartido/tipos';
import { nuevoId, ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { Icono } from '../componentes/Iconos';
import { cuando, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.notas;

/** Notas que acompañan a esta ficha: datos sueltos que ayudan a recordarla. Quedan tambien en su historial. */
export function NotasDeFicha({ d }: { d: DetalleFicha }) {
  const [texto, setTexto] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function agregar(): Promise<void> {
    if (texto.trim() === '') { setFallas([t.falta]); return; }
    const r = await ordenar('guardarNota', operacionId, { texto, fichaId: d.ficha.id });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setTexto(''); setFallas([]);
  }
  async function archivar(notaId: string, version: number): Promise<void> {
    const r = await ordenar('archivarNota', nuevoId(), { notaId, version, archivada: true });
    if (!r.ok) setFallas(textosDeFalla(r.codigo, r.detalle));
  }
  return (
    <section className="tarjeta" aria-labelledby="titulo-notas-ficha">
      <h2 id="titulo-notas-ficha">{t.deLaFicha}</h2>
      {d.notas.length === 0 && <p className="tenue">{t.deLaFichaVacio}</p>}
      <ul className="notas-de-ficha" data-prueba="notas-de-ficha">
        {d.notas.map((n) => (
          <li key={n.id} className={`nota nota-chica nota-${n.color}`}>
            <span className="nota-texto">{n.texto}</span>
            <div className="nota-pie">
              <time className="nota-fecha" dateTime={n.actualizadaEn}>{cuando(n.actualizadaEn, d)}</time>
              <button type="button" className="nota-accion nota-icono" title={t.archivar} aria-label={t.archivar} data-prueba="nota-ficha-archivar"
                onClick={() => void archivar(n.id, n.version)}><Icono nombre="cerradas" tamano={15} /></button>
            </div>
          </li>
        ))}
      </ul>
      <form className="fila-campos" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <div className="campo campo-ancho">
          <label className="oculto-visual" htmlFor="nota-de-ficha">{t.nueva}</label>
          <input id="nota-de-ficha" className="entrada" value={texto} maxLength={2000} placeholder={t.ejemploDeFicha} autoComplete="off"
            data-prueba="nota-ficha-texto" onChange={(e) => { setTexto(e.target.value); setFallas([]); }} />
        </div>
        <button type="submit" className="boton" data-prueba="nota-ficha-agregar">{t.agregar}</button>
      </form>
      <Fallas textos={fallas} prueba="notas-ficha-fallas" />
    </section>
  );
}
