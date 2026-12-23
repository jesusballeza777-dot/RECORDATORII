import { useState } from 'react';
import type { ResultadoProbarAviso } from '../../compartido/tipos';
import { textos } from '../textos';

type Pedido = { clase: 'franja-azul' | 'franja-roja'; texto: string } | null;

/** H01.3: boton "Probar aviso". Manda un aviso real de Windows con datos ficticios. */
export function PruebaDeAviso({ soportado }: { soportado: boolean }) {
  const t = textos.prueba;
  // El identificador nace al abrir el formulario, no al enviar (12.4): un doble clic usa el mismo.
  const [operacionId, setOperacionId] = useState(() => crypto.randomUUID());
  const [ocupado, setOcupado] = useState(false);
  const [pedido, setPedido] = useState<Pedido>(null);

  async function probar(esperaSegundos: 0 | 10): Promise<void> {
    setOcupado(true);
    const r = await window.axiom.ordenar<ResultadoProbarAviso>('probarAviso', operacionId, { esperaSegundos });
    if (r.ok) {
      setPedido({ clase: 'franja-azul', texto: esperaSegundos === 10 ? t.pedidoEn10 : t.pedidoAhora });
      setOperacionId(crypto.randomUUID());            // la siguiente prueba es otra operacion
    } else {
      setPedido({ clase: 'franja-roja', texto: t.fallo });
    }
    setOcupado(false);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-prueba">
      <h2 id="titulo-prueba">{t.titulo}</h2>
      <p className="tenue">{t.ayuda}</p>
      {!soportado && (
        <div className="franja franja-ambar" role="status" data-prueba="sin-soporte">
          <span>{t.sinSoporte}</span>
        </div>
      )}
      <ol className="pasos">
        {t.pasos.map((paso) => <li key={paso}>{paso}</li>)}
      </ol>
      <div className="botones">
        <button type="button" className="boton boton-principal" disabled={ocupado}
          data-prueba="probar-en-10" onClick={() => void probar(10)}>
          {t.en10}
        </button>
        <button type="button" className="boton" disabled={ocupado}
          data-prueba="probar-ahora" onClick={() => void probar(0)}>
          {t.ahora}
        </button>
      </div>
      {pedido && (
        <div className={`franja ${pedido.clase} estado-pedido`} role="status" data-prueba="pedido">
          <span>{pedido.texto}</span>
        </div>
      )}
    </section>
  );
}
