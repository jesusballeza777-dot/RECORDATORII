import { useRef, useState } from 'react';
import type { EntradaRegistro } from '../../compartido/tipos';
import { mostrarConSegundos } from '../../dominio/fechas';
import { textos } from '../textos';

const COLOR: Partial<Record<EntradaRegistro['tipo'], string>> = { enviado: 'verde', fallido: 'rojo' };

/** H01.3: lo que Windows respondio al aviso de prueba, incluido el texto crudo de "arguments". */
export function RespuestaDeWindows({ registro, zona }: { registro: EntradaRegistro[]; zona: string }) {
  const t = textos.respuesta;
  const area = useRef<HTMLTextAreaElement>(null);
  const [copiado, setCopiado] = useState(false);

  // El texto pegado o recibido se muestra siempre como texto, nunca como HTML (12.6).
  const plano = registro
    .map((e) => `${mostrarConSegundos(e.en, zona)}  ${e.tipo}${e.detalle ? `  ${e.detalle}` : ''}`)
    .join('\n');

  function copiar(): void {
    const a = area.current;
    if (!a) return;
    a.focus();
    a.select();
    setCopiado(document.execCommand('copy'));
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-respuesta">
      <h2 id="titulo-respuesta">{t.titulo}</h2>
      <p className="tenue">{t.ayuda}</p>
      {registro.length === 0 ? (
        <p className="tenue sin-margen" data-prueba="registro-vacio">{t.vacio}</p>
      ) : (
        <>
          <ol className="bitacora" data-prueba="registro">
            {registro.map((e, i) => (
              <li key={`${e.en}-${registro.length - i}`} data-tipo={e.tipo}>
                <time dateTime={e.en} title={e.en}>{mostrarConSegundos(e.en, zona)}</time>
                <div>
                  <span className={COLOR[e.tipo]}>{t.tipos[e.tipo]}</span>
                  {e.detalle && <code className="crudo">{e.detalle}</code>}
                </div>
              </li>
            ))}
          </ol>
          <label className="para-copiar">
            {t.paraCopiar}
            <textarea ref={area} readOnly value={plano} data-prueba="texto-para-copiar" />
          </label>
          <div className="botones">
            <button type="button" className="boton" onClick={copiar}>{t.copiar}</button>
            {copiado && <span className="marca marca-verde" role="status">{t.copiado}</span>}
          </div>
        </>
      )}
    </section>
  );
}
