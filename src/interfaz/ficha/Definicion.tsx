import { useEffect, useState } from 'react';
import type { Ficha } from '../../compartido/tipos';
import { nuevoId, ordenar } from '../api';
import { Fallas } from '../componentes/Fallas';
import { textosDeFalla } from '../formato';
import { textos } from '../textos';

const t = textos.definicion;

/** Lo que Francisco puede editar. Todo como texto mientras se escribe. */
interface Borrador {
  titulo: string; resultadoEsperado: string; criterio: string; siguienteAccion: string;
  duracionMin: string; planFecha: string; requiereValidacion: boolean; requiereEvidencia: boolean;
}
type Campo = keyof Borrador;
const CAMPOS: Campo[] = ['titulo', 'resultadoEsperado', 'criterio', 'siguienteAccion', 'duracionMin', 'planFecha',
  'requiereValidacion', 'requiereEvidencia'];

const aBorrador = (f: Ficha): Borrador => ({
  titulo: f.titulo ?? '', resultadoEsperado: f.resultadoEsperado ?? '', criterio: f.criterio ?? '',
  siguienteAccion: f.siguienteAccion ?? '', duracionMin: f.duracionMin === null ? '' : String(f.duracionMin),
  planFecha: f.planFecha ?? '', requiereValidacion: f.requiereValidacion, requiereEvidencia: f.requiereEvidencia,
});

/** Convierte el borrador al valor que guarda la base. undefined = no es valido. */
function aValor(c: Campo, b: Borrador): string | number | boolean | null | undefined {
  const v = b[c];
  if (typeof v === 'boolean') return v;
  const limpio = v.trim();
  if (limpio === '') return null;
  if (c === 'duracionMin') { const n = Number(limpio); return Number.isInteger(n) && n >= 1 && n <= 1440 ? n : undefined; }
  return limpio;
}
const mostrar = (c: Campo, v: string | boolean): string =>
  (typeof v === 'boolean' ? (v ? textos.historial.si : textos.historial.no) : v.trim() === '' ? textos.historial.vacio : c === 'duracionMin' ? textos.minutos(v) : v);

interface Conflicto { vigente: Ficha; campos: Campo[]; mios: Set<Campo> }

/**
 * Definicion de la ficha. Guarda solo lo que cambio (editarFicha).
 * Si la ficha cambio mientras se escribia, muestra las dos versiones y deja elegir campo por campo (R11).
 */
export function Definicion({ ficha }: { ficha: Ficha }) {
  const [base, setBase] = useState(ficha);                    // la version sobre la que se esta escribiendo
  const [b, setB] = useState(() => aBorrador(ficha));
  const [fallas, setFallas] = useState<string[]>([]);
  const [conflicto, setConflicto] = useState<Conflicto | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [operacionId, setOperacionId] = useState(nuevoId);

  const original = aBorrador(base);
  const cambiados = CAMPOS.filter((c) => b[c] !== original[c]);
  const sucio = cambiados.length > 0;

  // Llega una version nueva: si no hay nada a medio escribir, se toma. Si lo hay, se respeta lo escrito.
  useEffect(() => {
    if (ficha.id !== base.id || (!sucio && !conflicto && ficha.version !== base.version)) {
      setBase(ficha); setB(aBorrador(ficha)); setConflicto(null); setFallas([]);
    }
  }, [ficha, base, sucio, conflicto]);

  const poner = <K extends Campo>(c: K, v: Borrador[K]): void => { setB((x) => ({ ...x, [c]: v })); setGuardado(false); };

  /** Guarda "campos" tomados de "desde", sobre la version "sobre" de la ficha. */
  async function guardar(sobre: Ficha, campos: Campo[], desde: Borrador): Promise<void> {
    const valores: Record<string, unknown> = {};
    for (const c of campos) {
      const v = aValor(c, desde);
      if (v === undefined) { setFallas([t.duracionInvalida]); return; }
      valores[c] = v;
    }
    if (campos.length === 0) return;
    const r = await ordenar<{ version: number }>('editarFicha', operacionId, { fichaId: sobre.id, version: sobre.version, campos: valores });
    setOperacionId(nuevoId());
    if (r.ok) {
      const nueva = { ...sobre, ...valores, version: r.datos.version } as Ficha;
      setBase(nueva); setB(aBorrador(nueva)); setFallas([]); setConflicto(null); setGuardado(true);
      return;
    }
    const vigente = (r.detalle as { vigente?: Ficha } | undefined)?.vigente;
    if (r.codigo === 'CONFLICTO_VERSION' && vigente) {
      const actual = aBorrador(vigente);
      const distintos = campos.filter((c) => desde[c] !== actual[c]);
      // Lo escrito ya coincide con lo guardado: no hay nada que elegir.
      if (distintos.length === 0) { setBase(vigente); setB(actual); setConflicto(null); return; }
      setConflicto({ vigente, campos: distintos, mios: new Set(distintos) });
      setFallas([]);
      return;
    }
    setFallas(textosDeFalla(r.codigo, r.detalle));
  }

  function resolver(): void {
    if (!conflicto) return;
    const mezcla = aBorrador(conflicto.vigente);
    for (const c of conflicto.mios) (mezcla as unknown as Record<Campo, string | boolean>)[c] = b[c];
    const elegidos = [...conflicto.mios];
    if (elegidos.length === 0) { setBase(conflicto.vigente); setB(mezcla); setConflicto(null); return; }
    void guardar(conflicto.vigente, elegidos, mezcla);
  }

  const texto = (c: 'titulo' | 'siguienteAccion', max: number) => (
    <div className="campo">
      <label htmlFor={`d-${c}`}>{t.campos[c]}</label>
      <input id={`d-${c}`} className="entrada" value={b[c]} maxLength={max} data-prueba={`d-${c}`}
        onChange={(e) => poner(c, e.target.value)} />
    </div>
  );
  const largo = (c: 'resultadoEsperado' | 'criterio') => (
    <div className="campo">
      <label htmlFor={`d-${c}`}>{t.campos[c]}</label>
      <textarea id={`d-${c}`} className="entrada" value={b[c]} maxLength={10_000} rows={2} data-prueba={`d-${c}`}
        onChange={(e) => poner(c, e.target.value)} />
    </div>
  );

  return (
    <section className="tarjeta" aria-labelledby="titulo-definicion">
      <h2 id="titulo-definicion">{t.titulo}</h2>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void guardar(base, cambiados, b); }}>
        {texto('titulo', 500)}
        {largo('resultadoEsperado')}
        {largo('criterio')}
        {texto('siguienteAccion', 500)}
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="d-planFecha">{t.campos.planFecha}</label>
            <input id="d-planFecha" type="date" className="entrada entrada-fecha" value={b.planFecha} data-prueba="d-planFecha"
              min="2000-01-01" max="2100-12-31" onChange={(e) => poner('planFecha', e.target.value)} />
          </div>
          <div className="campo">
            <label htmlFor="d-duracionMin">{t.campos.duracionMin}</label>
            <input id="d-duracionMin" className="entrada entrada-corta" inputMode="numeric" value={b.duracionMin}
              data-prueba="d-duracionMin" onChange={(e) => poner('duracionMin', e.target.value.replace(/\D/g, '').slice(0, 4))} />
          </div>
        </div>
        <label className="casilla">
          <input type="checkbox" checked={b.requiereEvidencia} data-prueba="d-requiereEvidencia"
            onChange={(e) => poner('requiereEvidencia', e.target.checked)} />
          {t.campos.requiereEvidencia}
        </label>
        <label className="casilla">
          <input type="checkbox" checked={b.requiereValidacion} data-prueba="d-requiereValidacion"
            onChange={(e) => poner('requiereValidacion', e.target.checked)} />
          {t.campos.requiereValidacion}
        </label>

        {conflicto && (
          <div className="conflicto" role="alert" data-prueba="conflicto">
            <p><strong>{t.conflicto.titulo}</strong> {t.conflicto.ayuda}</p>
            <table>
              <thead><tr><th>{t.conflicto.campo}</th><th>{t.conflicto.guardado}</th><th>{t.conflicto.escrito}</th></tr></thead>
              <tbody>
                {conflicto.campos.map((c) => (
                  <tr key={c}>
                    <th scope="row">{t.campos[c]}</th>
                    {([false, true] as const).map((mio) => (
                      <td key={String(mio)}>
                        <label className="casilla">
                          <input type="radio" name={`conflicto-${c}`} checked={conflicto.mios.has(c) === mio}
                            data-prueba={`conflicto-${c}-${mio ? 'escrito' : 'guardado'}`}
                            onChange={() => setConflicto((x) => {
                              if (!x) return x;
                              const mios = new Set(x.mios);
                              if (mio) mios.add(c); else mios.delete(c);
                              return { ...x, mios };
                            })} />
                          {mostrar(c, mio ? b[c] : aBorrador(conflicto.vigente)[c])}
                        </label>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className="boton boton-principal" onClick={resolver} data-prueba="conflicto-guardar">
              {t.conflicto.guardar}
            </button>
          </div>
        )}
        <Fallas textos={fallas} prueba="definicion-fallas" />
        {!conflicto && (
          <div className="botones">
            <button type="submit" className="boton boton-principal" disabled={!sucio} data-prueba="definicion-guardar">{t.guardar}</button>
            {sucio && <button type="button" className="boton" onClick={() => { setB(original); setFallas([]); }}>{t.descartar}</button>}
            {guardado && !sucio && <span className="marca marca-verde" role="status" data-prueba="definicion-guardado">{t.guardado}</span>}
          </div>
        )}
      </form>
    </section>
  );
}
