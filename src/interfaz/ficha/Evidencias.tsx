import { useEffect, useRef, useState } from 'react';
import type { DetalleFicha } from '../../compartido/tipos';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { cuando, textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.evidencia;

/** Evidencia de texto: notas y referencias (los archivos adjuntos no entran en esta fase). */
export function Evidencias({ d, pedirFoco }: { d: DetalleFicha; pedirFoco: number }) {
  const [tipo, setTipo] = useState<'nota' | 'referencia'>('nota');
  const [contenido, setContenido] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const campo = useRef<HTMLTextAreaElement>(null);
  // El boton "Agregar evidencia" de un cierre rechazado trae el cursor aqui (T08).
  useEffect(() => { if (pedirFoco > 0) { campo.current?.focus(); campo.current?.scrollIntoView({ block: 'center' }); } }, [pedirFoco]);

  async function agregar(): Promise<void> {
    if (contenido.trim() === '') { setFallas([t.vacia]); return; }
    const r = await ordenar('agregarEvidencia', operacionId, { fichaId: d.ficha.id, tipo, contenido });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setContenido(''); setFallas([]);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-evidencia">
      <h2 id="titulo-evidencia">{t.titulo}</h2>
      <p className="tenue" data-prueba="evidencia-estado">
        {d.ficha.requiereEvidencia ? (d.evidencias.length > 0 ? t.obligatoriaLista : t.obligatoriaFalta) : t.opcional}
      </p>
      {d.evidencias.length > 0 && (
        <ul className="lista-evidencias" data-prueba="evidencias">
          {d.evidencias.map((e) => (
            <li key={e.id}>
              <span className="marca marca-verde">{t.tipos[e.tipo]}</span>
              <span className="texto-original">{e.contenido}</span>
              <span className="tenue sin-margen">{cuando(e.creadaEn, d)}</span>
            </li>
          ))}
        </ul>
      )}
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <fieldset className="chips">
          <legend className="oculto-visual">{t.tipo}</legend>
          {(['nota', 'referencia'] as const).map((x) => (
            <label key={x} className={`chip${tipo === x ? ' chip-activo' : ''}`}>
              <input type="radio" name="evidencia-tipo" checked={tipo === x} onChange={() => setTipo(x)} />
              {t.tipos[x]}
            </label>
          ))}
        </fieldset>
        <label className="oculto-visual" htmlFor="e-contenido">{t.contenido}</label>
        <textarea id="e-contenido" ref={campo} className="entrada" rows={2} value={contenido} maxLength={10_000}
          placeholder={tipo === 'nota' ? t.ejemploNota : t.ejemploReferencia} data-prueba="evidencia-contenido"
          onChange={(e) => setContenido(e.target.value)} />
        <Fallas textos={fallas} prueba="evidencia-fallas" />
        <div className="botones">
          <button type="submit" className="boton" data-prueba="evidencia-agregar">{t.agregar}</button>
        </div>
      </form>
    </section>
  );
}
