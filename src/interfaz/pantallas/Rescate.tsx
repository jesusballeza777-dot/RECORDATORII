import { useState } from 'react';
import type { ResultadoElegirRespaldo } from '../../compartido/tipos';
import { nuevoId, ordenar } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

/**
 * Rescate (14.3, 17.4): la base de datos esta dañada. No se pierde el archivo dañado: se aparta entero
 * y un respaldo ocupa su lugar. Funciona aunque la base no se pueda ni leer.
 */
export function Rescate({ soloLectura }: { soloLectura: boolean }) {
  const t = textos.rescate;
  const [archivo, setArchivo] = useState('');
  const [frase, setFrase] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [listo, setListo] = useState(false);

  async function elegir(): Promise<void> {
    const r = await ordenar<ResultadoElegirRespaldo>('elegirRespaldo', nuevoId(), {});
    if (r.ok && r.datos.archivo) { setArchivo(r.datos.archivo); setFallas([]); }
  }
  async function restaurar(): Promise<void> {
    if (!archivo) { setFallas([textos.respaldos.faltaArchivo]); return; }
    setOcupado(true);
    const r = await ordenar('restaurar', nuevoId(), { archivo, frase });
    setOcupado(false);
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setFallas([]); setListo(true);
  }

  return (
    <section data-prueba="rescate">
      <h1 data-prueba="titulo-rescate">{t.titulo}</h1>
      <div className="tarjeta">
        <p className="sin-margen">{soloLectura ? t.sePuedeLeer : t.noSePuedeLeer}</p>
        <ol className="pasos">
          {t.pasos.map((p) => <li key={p}>{p}</li>)}
        </ol>
        <form className="formulario" onSubmit={(x) => { x.preventDefault(); void restaurar(); }}>
          <div className="opcion">
            <span className="etiqueta-fuerte">{textos.respaldos.archivo}</span>
            {archivo ? <p className="sin-margen ruta" data-prueba="rescate-archivo">{archivo}</p> : <p className="ayuda">{textos.respaldos.sinArchivo}</p>}
            <div className="botones">
              <button type="button" className="boton" onClick={() => void elegir()} data-prueba="rescate-elegir">{textos.respaldos.elegirArchivo}</button>
            </div>
          </div>
          <div className="campo">
            <label htmlFor="rescate-frase">{textos.respaldos.fraseDelRespaldo}</label>
            <input id="rescate-frase" type="password" className="entrada" autoComplete="off" value={frase} maxLength={200}
              data-prueba="rescate-frase" onChange={(x) => setFrase(x.target.value)} />
          </div>
          <Fallas textos={fallas} prueba="rescate-fallas" />
          {listo && <div className="franja franja-verde" role="status" data-prueba="rescate-listo"><span>{textos.respaldos.reiniciando}</span></div>}
          <div className="botones">
            <button type="submit" className="boton boton-principal" disabled={ocupado || listo || frase === ''} data-prueba="rescate-restaurar">
              {ocupado ? textos.respaldos.trabajando : textos.respaldos.restaurarYa}
            </button>
          </div>
        </form>
        <p className="ayuda">{t.sinRespaldo}</p>
      </div>
    </section>
  );
}
