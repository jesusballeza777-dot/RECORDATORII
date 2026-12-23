import { useEffect, useRef, useState } from 'react';
import type { DetalleFicha, SolicitudDeFicha } from '../../compartido/tipos';
import { TONOS_DE_MENSAJE, type TonoDeMensaje } from '../../dominio/mensaje';
import { textos } from '../textos';
import { mensajeSugerido, tonoInicial } from './mensaje';

const t = textos.mensaje;

/**
 * Mensaje sugerido (H02.9): una plantilla local con los datos de la ficha. Se puede cambiar antes de copiar
 * y se copia exactamente lo que está a la vista. AXIOM no lo envía ni lo guarda: Francisco lo pega donde quiera.
 */
export function MensajeSugerido({ d, s, alTerminar, alRegistrar }: {
  d: DetalleFicha; s: SolicitudDeFicha; alTerminar: () => void; alRegistrar: () => void;
}) {
  const [tono, setTono] = useState<TonoDeMensaje>(() => tonoInicial(d, s));
  // null = el texto sugerido tal cual; con texto = lo que Francisco escribió encima.
  const [propio, setPropio] = useState<string | null>(null);
  const [aviso, setAviso] = useState<'copiado' | 'noCopio' | null>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const sugerido = mensajeSugerido(d, s, tono);
  const texto = propio ?? sugerido;
  useEffect(() => { zona.current?.scrollIntoView({ block: 'nearest' }); caja.current?.focus(); }, []);

  function copiar(): void {
    // Se copia desde el propio cuadro de texto: no pide permisos ni sale del programa.
    const c = caja.current;
    if (!c) return;
    c.focus(); c.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    setAviso(ok ? 'copiado' : 'noCopio');
  }

  return (
    <div className="forma-gestion mensaje-sugerido" ref={zona} data-prueba="mensaje">
      <strong>{t.titulo(s.contacto)}</strong>
      <p className="tenue sin-margen" data-prueba="mensaje-nota">{t.nota}</p>
      <fieldset className="chips" disabled={propio !== null}>
        <legend className="etiqueta-suave">{t.tono}</legend>
        {TONOS_DE_MENSAJE.map((x) => (
          <label key={x} className={`chip${tono === x ? ' chip-activo' : ''}`} data-prueba={`mensaje-tono-${x}`}>
            <input type="radio" name={`tono-${s.id}`} checked={tono === x} onChange={() => { setTono(x); setAviso(null); }} />
            {t.tonos[x]}
          </label>
        ))}
      </fieldset>
      <textarea ref={caja} className="entrada mensaje-texto" rows={Math.min(16, texto.split('\n').length + 4)} value={texto}
        aria-label={t.etiqueta} data-prueba="mensaje-texto"
        onChange={(e) => { setPropio(e.target.value === sugerido ? null : e.target.value); setAviso(null); }} />
      {propio !== null && <p className="tenue sin-margen" data-prueba="mensaje-editado">{t.editado}</p>}
      <div className="botones">
        <button type="button" className="boton boton-principal" data-prueba="mensaje-copiar" disabled={texto.trim() === ''} onClick={copiar}>{t.copiar}</button>
        {propio !== null && (
          <button type="button" className="boton" data-prueba="mensaje-restablecer" onClick={() => { setPropio(null); setAviso(null); }}>{t.restablecer}</button>
        )}
        <button type="button" className="boton boton-discreto" data-prueba="mensaje-cerrar" onClick={alTerminar}>{t.cerrar}</button>
      </div>
      {aviso && (
        <div className="botones" role="status">
          <span data-prueba="mensaje-copiado">{t[aviso]}</span>
          {aviso === 'copiado' && <button type="button" className="boton" data-prueba="mensaje-registrar" onClick={alRegistrar}>{t.registrar}</button>}
        </div>
      )}
    </div>
  );
}
