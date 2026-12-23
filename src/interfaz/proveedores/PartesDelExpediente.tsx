import { useState } from 'react';
import {
  TEMAS_DE_RETRO, type Condicion, type ExpedienteDeProveedor, type FichaDeProveedor, type TemaDeRetro, type TipoDeCondicion,
} from '../../compartido/tipos';
import { aCentavos, aPuntosBase, TIPOS_DE_CONDICION, UNIDAD_DE } from '../../dominio/condiciones';
import { ordenar, seGuardoOSeGasto, useOperacionId } from '../api';
import { Fallas } from '../componentes/Fallas';
import { renglonesDeEvento, tituloDeEvento } from '../ficha/Historial';
import { cantidadDeCondicion, cuando, cuandoCompleto, diaCorto, textosDeFalla } from '../formato';
import { numeroDeFicha, textos } from '../textos';

const t = textos.proveedores;

// Las partes del expediente que llegan en H02.2 (11.7): pendientes, condiciones por version, retroalimentacion e historial.

function Renglon({ f, alAbrir }: { f: FichaDeProveedor; alAbrir: (fichaId: string) => void }) {
  return (
    <li>
      <button type="button" className="renglon renglon-corto" data-prueba="exp-ficha" data-numero={f.numero} onClick={() => alAbrir(f.id)}>
        <strong>{numeroDeFicha(f.numero)}</strong>
        <span className="renglon-texto">{f.texto}</span>
        {f.etapaClave && <span className="marca marca-azul">{t.etapas.cortas[f.etapaClave]}</span>}
        <span className="tenue sin-margen al-final">{textos.estados[f.estado]}</span>
      </button>
    </li>
  );
}

/** «Abierto»: los pendientes del proveedor. Los cerrados quedan a un clic, sin estorbar. */
export function FichasDelProveedor({ d, alAbrir }: { d: ExpedienteDeProveedor; alAbrir: (fichaId: string) => void }) {
  const tf = t.fichas;
  return (
    <section className="tarjeta" aria-labelledby="titulo-exp-fichas" data-prueba="exp-fichas">
      <h2 id="titulo-exp-fichas">{tf.titulo}</h2>
      {d.fichas.abiertas.length === 0 && <p className="tenue" data-prueba="exp-fichas-vacio">{tf.ninguna} {tf.ayuda}</p>}
      <ul className="lista-fichas" data-prueba="exp-abiertas">
        {d.fichas.abiertas.map((f) => <Renglon key={f.id} f={f} alAbrir={alAbrir} />)}
      </ul>
      {d.fichas.totalCerradas > 0 && (
        <details className="plegable" data-prueba="exp-cerradas">
          <summary>{tf.cerradas(d.fichas.totalCerradas)}</summary>
          {d.fichas.totalCerradas > d.fichas.cerradas.length && <p className="ayuda">{tf.masCerradas(d.fichas.cerradas.length)}</p>}
          <ul className="lista-fichas">
            {d.fichas.cerradas.map((f) => <Renglon key={f.id} f={f} alAbrir={alAbrir} />)}
          </ul>
        </details>
      )}
    </section>
  );
}

const tc = t.condiciones;
const vigenciaDe = (c: Condicion): string => tc.vigencia(diaCorto(c.vigenteDesde), c.vigenteHasta === null ? null : diaCorto(c.vigenteHasta));
/** Lo acordado, en una linea: la cantidad con su unidad y, si lo hay, el detalle. */
const acordado = (c: Condicion): string => [cantidadDeCondicion(c.valor, c.unidad), c.detalle].filter(Boolean).join(' · ');

/** Condiciones vigentes (11.7): una por tipo; lo que no se ha acordado se dice asi. Cada cambio es una version nueva. */
export function Condiciones({ d }: { d: ExpedienteDeProveedor }) {
  const [abierta, setAbierta] = useState(false);
  const otras = d.condiciones.filter((c) => !c.vigente);
  return (
    <section className="tarjeta" aria-labelledby="titulo-condiciones" data-prueba="condiciones">
      <h2 id="titulo-condiciones">{tc.titulo}</h2>
      <dl className="condiciones">
        {TIPOS_DE_CONDICION.map((tipo) => {
          const c = d.condiciones.find((x) => x.tipo === tipo && x.vigente);
          return (
            <div key={tipo} className="condicion" data-prueba="condicion" data-tipo={tipo} data-vigente={c ? 'si' : 'no'}>
              <dt>{tc.tipos[tipo]}</dt>
              <dd>
                {c ? <><strong>{acordado(c)}</strong> <span className="tenue sin-margen">{vigenciaDe(c)}{c.version > 1 ? ` · ${tc.version(c.version)}` : ''}</span></>
                  : <span className="tenue sin-margen">{tc.sinAcordar}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      {otras.length > 0 && (
        <details className="plegable" data-prueba="condiciones-otras">
          <summary>{tc.otras(otras.length)}</summary>
          <ul className="lista-catalogo">
            {otras.map((c) => (
              <li key={c.id} data-prueba="condicion-otra">
                <span><strong>{tc.tipos[c.tipo]}</strong> · {tc.version(c.version)}</span>
                <span>{acordado(c)}</span>
                <span className="tenue sin-margen">{vigenciaDe(c)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {abierta
        ? <FormaDeCondicion d={d} alCerrar={() => setAbierta(false)} />
        : <button type="button" className="boton" data-prueba="condicion-registrar" onClick={() => setAbierta(true)}>{tc.registrar}</button>}
    </section>
  );
}

function FormaDeCondicion({ d, alCerrar }: { d: ExpedienteDeProveedor; alCerrar: () => void }) {
  const [tipo, setTipo] = useState<TipoDeCondicion>('plazo_credito');
  const [valor, setValor] = useState('');
  const [detalle, setDetalle] = useState('');
  const [desde, setDesde] = useState(d.hoy);
  const [hasta, setHasta] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const unidad = UNIDAD_DE[tipo];

  async function guardar(): Promise<void> {
    // El texto se convierte aqui a dias, centavos o puntos base; las reglas las decide el programa.
    let numero: number | null = null;
    if (unidad !== null && valor.trim() !== '') {
      numero = unidad === 'dias' ? (/^\d{1,4}$/.test(valor.trim()) ? Number(valor.trim()) : null) : unidad === 'centavos' ? aCentavos(valor) : aPuntosBase(valor);
      if (numero === null) { setFallas([tc.valorInvalido[tipo]]); return; }
    }
    const r = await ordenar('registrarCondicion', operacionId, {
      proveedorId: d.proveedor.id, tipo, valor: numero, detalle, ...(desde ? { vigenteDesde: desde } : {}), ...(hasta ? { vigenteHasta: hasta } : {}),
    });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    alCerrar();
  }

  return (
    <form className="formulario arriba" data-prueba="forma-condicion" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <div className="campo">
        <label htmlFor="cond-tipo">{tc.tipo}</label>
        <select id="cond-tipo" className="entrada" value={tipo} data-prueba="cond-tipo" onChange={(e) => { setTipo(e.target.value as TipoDeCondicion); setValor(''); setFallas([]); }}>
          {TIPOS_DE_CONDICION.map((x) => <option key={x} value={x}>{tc.tipos[x]}</option>)}
        </select>
      </div>
      <div className="fila-campos">
        {unidad !== null && (
          <div className="campo">
            <label htmlFor="cond-valor">{tc.valor[tipo]}</label>
            <input id="cond-valor" className="entrada" value={valor} maxLength={20} inputMode="decimal" autoComplete="off" placeholder={tc.ejemploValor[tipo]}
              data-prueba="cond-valor" onChange={(e) => { setValor(e.target.value); setFallas([]); }} />
          </div>
        )}
        <div className="campo campo-ancho">
          <label htmlFor="cond-detalle">{tc.detalle[tipo]}</label>
          <input id="cond-detalle" className="entrada" value={detalle} maxLength={1000} autoComplete="off" placeholder={tc.ejemploDetalle[tipo]}
            data-prueba="cond-detalle" onChange={(e) => { setDetalle(e.target.value); setFallas([]); }} />
        </div>
      </div>
      <div className="fila-campos">
        <div className="campo">
          <label htmlFor="cond-desde">{tc.desde}</label>
          <input id="cond-desde" className="entrada" type="date" value={desde} data-prueba="cond-desde" onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="cond-hasta">{tc.hasta}</label>
          <input id="cond-hasta" className="entrada" type="date" value={hasta} data-prueba="cond-hasta" onChange={(e) => setHasta(e.target.value)} />
        </div>
      </div>
      <Fallas textos={fallas} prueba="cond-fallas" />
      <div className="botones">
        <button type="submit" className="boton boton-principal" data-prueba="cond-guardar">{tc.guardar}</button>
        <button type="button" className="boton" data-prueba="cond-cancelar" onClick={alCerrar}>{textos.cancelar}</button>
      </div>
    </form>
  );
}

/** Retroalimentacion (9.4): notas con fecha sobre como se porta el proveedor. No se editan ni se borran. */
export function Retroalimentacion({ d }: { d: ExpedienteDeProveedor }) {
  const tr = t.retro;
  const [tema, setTema] = useState<TemaDeRetro>('cumplimiento');
  const [nota, setNota] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();

  async function agregar(): Promise<void> {
    if (nota.trim() === '') { setFallas([tr.falta]); return; }
    const r = await ordenar('registrarRetro', operacionId, { proveedorId: d.proveedor.id, tema, nota });
    if (seGuardoOSeGasto(r)) renovar();
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
    setNota(''); setFallas([]);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-retro" data-prueba="retro">
      <h2 id="titulo-retro">{tr.titulo}</h2>
      {d.retro.length === 0 && <p className="tenue" data-prueba="retro-vacio">{tr.ninguna}</p>}
      <ul className="lista-catalogo" data-prueba="retro-lista">
        {d.retro.map((r) => (
          <li key={r.id} data-prueba="retro-nota" data-tema={r.tema}>
            <time className="tenue sin-margen" dateTime={r.creadaEn} title={cuandoCompleto(r.creadaEn, d)}>{cuando(r.creadaEn, d)}</time>
            <span className="marca marca-azul">{tr.temas[r.tema]}</span>
            <span className="retro-texto">{r.nota}</span>
          </li>
        ))}
      </ul>
      <form className="formulario" onSubmit={(e) => { e.preventDefault(); void agregar(); }}>
        <div className="fila-campos">
          <div className="campo">
            <label htmlFor="retro-tema">{tr.tema}</label>
            <select id="retro-tema" className="entrada" value={tema} data-prueba="retro-tema" onChange={(e) => setTema(e.target.value as TemaDeRetro)}>
              {TEMAS_DE_RETRO.map((x) => <option key={x} value={x}>{tr.temas[x]}</option>)}
            </select>
          </div>
          <div className="campo campo-ancho">
            <label htmlFor="retro-texto">{tr.nota}</label>
            <input id="retro-texto" className="entrada" value={nota} maxLength={2000} autoComplete="off" placeholder={tr.ejemplo}
              data-prueba="retro-texto" onChange={(e) => { setNota(e.target.value); setFallas([]); }} />
          </div>
        </div>
        <Fallas textos={fallas} prueba="retro-fallas" />
        <div className="botones">
          <button type="submit" className="boton" data-prueba="retro-agregar">{tr.agregar}</button>
        </div>
      </form>
    </section>
  );
}

/** Historial del proveedor: todo lo que lo nombra, con las mismas palabras que la Bitacora. */
export function HistorialDelProveedor({ d, alAbrir }: { d: ExpedienteDeProveedor; alAbrir: (fichaId: string) => void }) {
  const th = t.historial;
  return (
    <section className="tarjeta" aria-labelledby="titulo-exp-historial">
      <h2 id="titulo-exp-historial">{th.titulo}</h2>
      <p className="ayuda">{th.ayuda}</p>
      <ol className="linea-de-tiempo" data-prueba="exp-historial">
        {d.historial.map((e) => (
          <li key={e.id} data-tipo={e.tipo}>
            <time dateTime={e.ocurridoEn} title={cuandoCompleto(e.ocurridoEn, d)}>{cuando(e.ocurridoEn, d)}</time>
            <div>
              <strong>{tituloDeEvento(e)}</strong>
              {e.ficha && <> · <button type="button" className="enlace" data-prueba="exp-historial-ficha" onClick={() => alAbrir(e.ficha!.id)}>{numeroDeFicha(e.ficha.numero)}</button></>}
              {renglonesDeEvento(e, d).map((r) => <div key={r} className="cambio">{r}</div>)}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
