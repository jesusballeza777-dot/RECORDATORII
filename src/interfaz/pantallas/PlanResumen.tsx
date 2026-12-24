import { useRef, useState } from 'react';
import type { InformeSemanal, Momento, ResultadoResumen, ResumenSemanal as DatosDelResumen } from '../../compartido/tipos';
import { sumarDias } from '../../dominio/fechas';
import { SECCIONES_DE_RESUMEN, type RenglonDeResumen, type SeccionDeResumen } from '../../dominio/resumen';
import { nuevoId, ordenar, seGuardoOSeGasto, useConsulta, useOperacionId } from '../api';
import { Icono } from '../componentes/Iconos';
import { cuando, cuandoCompleto, diaCorto, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const t = textos.plan, tr = t.resumen;

const TONO_DE_SECCION: Record<SeccionDeResumen, 'verde' | 'rojo' | 'ambar' | 'azul'> = { logros: 'verde', desvios: 'rojo', bloqueos: 'ambar', decisiones: 'azul' };

/** El resumen dicho en texto simple, para copiarlo. Las fechas van completas: «hoy» y «ayer» caducan. */
function textoDelResumen(i: InformeSemanal, m: Momento): string {
  const c = i.contenido;
  const partes = [tr.texto.titulo(diaCorto(c.lunes, m.hoy), diaCorto(c.domingo, m.hoy)), tr.texto.corte(cuandoCompleto(i.corte, m)), ''];
  if (c.nota) partes.push(c.nota, '');
  for (const s of SECCIONES_DE_RESUMEN) {
    partes.push(tr.secciones[s].toUpperCase());
    if (c.secciones[s].length === 0) partes.push(tr.texto.nada);
    for (const r of c.secciones[s]) partes.push(`- ${r.texto}${r.numero !== null ? ` (${numeroDeFicha(r.numero)})` : ''}`);
    partes.push('');
  }
  return partes.join('\n').trimEnd();
}

/**
 * La pestaña «Resumen semanal»: la semana elegida (lunes a domingo), su resumen guardado y sus versiones.
 * Cada renglón abre su ficha. Editar guarda una versión nueva del resumen y no toca ninguna ficha.
 */
export function ResumenSemanal({ semana, alCambiarSemana, alAbrirFicha, alAbrirDecision }: {
  semana?: string | undefined; alCambiarSemana: (lunes: string | null) => void;
  alAbrirFicha: (fichaId: string) => void; alAbrirDecision: (decisionId: string) => void;
}) {
  const [version, setVersion] = useState<number | null>(null);
  const { datos, codigo } = useConsulta<DatosDelResumen>('resumenSemanal', { semana: semana ?? null, version });
  const [editando, setEditando] = useState(false);
  const [verTexto, setVerTexto] = useState(false);
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const [dicho, setDicho] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const areaDeTexto = useRef<HTMLTextAreaElement>(null);
  const ocupado = useRef(false);

  if (codigo) return <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;
  if (!datos.disponible) return <p className="tenue" data-prueba="plan-no-disponible">{t.noDisponible}</p>;
  const i = datos.informe, laNueva = datos.versiones[0]?.version ?? 0, esLaNueva = i !== null && i.version === laNueva;
  const limpiar = (): void => { setDicho(''); setFallas([]); setCopiado(null); };
  const irA = (lunes: string | null): void => { setVersion(null); setEditando(false); setVerTexto(false); limpiar(); alCambiarSemana(lunes); };

  async function armar(): Promise<void> {
    if (ocupado.current) return;
    ocupado.current = true;
    limpiar();
    try {
      const r = await ordenar<ResultadoResumen>('generarResumen', operacionId, { semana: datos!.lunes });
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      setVersion(null);
      setDicho(r.datos.cambio ? tr.dicho.armado(r.datos.version) : tr.dicho.mismosDatos(r.datos.version));
    } finally { ocupado.current = false; }
  }
  async function copiar(texto: string): Promise<void> {
    try { await navigator.clipboard.writeText(texto); setCopiado('si'); } catch {
      // Sin permiso para el portapapeles: se intenta con la selección; si tampoco, se dice.
      areaDeTexto.current?.select();
      setCopiado(document.execCommand('copy') ? 'si' : 'no');
    }
  }

  return (
    <section className="plan" data-prueba="resumen" data-semana={datos.lunes} data-version={i?.version ?? 0}>
      <div className="cabeza-ficha">
        <div>
          <h1 className="titulo-pantalla" data-prueba="plan-titulo">{t.titulo} · {t.pestanas.resumen}</h1>
          <p className="tenue sin-margen">{tr.subtitulo}</p>
        </div>
      </div>

      <div className="resumen-semana">
        <button type="button" className="boton boton-chico" data-prueba="resumen-anterior" onClick={() => irA(sumarDias(datos.lunes, -7))}>← {tr.anterior}</button>
        <strong data-prueba="resumen-de-la-semana">{tr.semana(diaCorto(datos.lunes, datos.hoy), diaCorto(datos.domingo, datos.hoy))}</strong>
        <button type="button" className="boton boton-chico" data-prueba="resumen-siguiente" disabled={datos.esActual || datos.futura} onClick={() => irA(sumarDias(datos.lunes, 7))}>{tr.siguiente} →</button>
        {!datos.esActual && <button type="button" className="boton-enlace" data-prueba="resumen-esta-semana" onClick={() => irA(null)}>{tr.estaSemana}</button>}
      </div>

      {dicho && <p className="texto-verde sin-margen" role="status" data-prueba="plan-dicho"><Icono nombre="listo" tamano={15} /> {dicho}</p>}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="resumen-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}

      {i === null && (
        <div className="tarjeta resumen-vacio" data-prueba="resumen-vacio">
          <p className="sin-margen"><strong>{datos.futura ? tr.futura : tr.vacio}</strong></p>
          {!datos.futura && <p className="tenue sin-margen">{tr.vacioAyuda}</p>}
          {!datos.futura && <div><button type="button" className="boton boton-principal" data-prueba="resumen-armar" onClick={() => void armar()}>{tr.armar}</button></div>}
        </div>
      )}

      {i !== null && !editando && (
        <>
          <div className="resumen-barra">
            <div className="resumen-sello">
              <span className="marca marca-azul" data-prueba="resumen-version">{tr.version(i.version)}</span>
              <span className={`marca marca-${i.origen === 'editado' ? 'ambar' : 'gris'}`} data-prueba="resumen-origen">{tr.origen[i.origen]}</span>
              <span className="tenue" data-prueba="resumen-corte" title={cuandoCompleto(i.corte, datos)}>{tr.corte(cuando(i.corte, datos))}</span>
            </div>
            <div className="botones">
              {esLaNueva && <button type="button" className="boton boton-principal" data-prueba="resumen-editar" onClick={() => { limpiar(); setVerTexto(false); setEditando(true); }}>{tr.editar}</button>}
              {esLaNueva && <button type="button" className="boton" data-prueba="resumen-releer" title={tr.releerAyuda} onClick={() => void armar()}>{tr.releer}</button>}
              <button type="button" className="boton" data-prueba="resumen-ver-texto" aria-expanded={verTexto} onClick={() => { setVerTexto(!verTexto); setCopiado(null); }}>{verTexto ? tr.ocultarTexto : tr.verTexto}</button>
            </div>
          </div>

          {datos.versiones.length > 1 && (
            <div className="resumen-versiones" data-prueba="resumen-versiones">
              <span className="tenue">{tr.versiones}:</span>
              {datos.versiones.map((v) => (
                <button key={v.id} type="button" className={`boton boton-chico${v.version === i.version ? ' resumen-version-elegida' : ''}`} aria-pressed={v.version === i.version}
                  title={`${tr.origen[v.origen]} · ${tr.guardada(cuandoCompleto(v.creadoEn, datos))}`}
                  data-prueba={`resumen-ver-version-${v.version}`} onClick={() => { limpiar(); setVersion(v.version === laNueva ? null : v.version); }}>
                  {tr.version(v.version)}{v.version === laNueva ? ` · ${tr.laMasNueva}` : ''}
                </button>
              ))}
            </div>
          )}
          {!esLaNueva && (
            <div className="franja franja-ambar" data-prueba="resumen-version-vieja">
              <span>{tr.versionVieja}</span>
              <button type="button" className="boton-enlace" data-prueba="resumen-ver-la-nueva" onClick={() => setVersion(null)}>{tr.verLaNueva}</button>
            </div>
          )}

          {verTexto && (
            <div className="tarjeta formulario" data-prueba="resumen-como-texto">
              <textarea ref={areaDeTexto} className="entrada resumen-texto" data-prueba="resumen-texto" readOnly rows={14} value={textoDelResumen(i, datos)} aria-label={tr.verTexto} />
              <div className="cierre-forma-botones">
                <button type="button" className="boton boton-principal" data-prueba="resumen-copiar" onClick={() => void copiar(textoDelResumen(i, datos))}>{tr.copiar}</button>
                <span className={copiado === 'si' ? 'texto-verde' : 'tenue'} role="status" data-prueba="resumen-copiado">{copiado === 'si' ? tr.copiado : copiado === 'no' ? tr.noCopiado : tr.textoAyuda}</span>
              </div>
            </div>
          )}

          <div className="credito-cifras resumen-cifras" data-prueba="resumen-cifras" title={tr.cifrasAyuda}>
            {([['completadas', i.contenido.cifras.completadas], ['vencidas', i.contenido.cifras.vencidas], ['bloqueadas', i.contenido.cifras.bloqueadas],
              ['porDecidir', i.contenido.cifras.porValidar + i.contenido.cifras.decisiones], ['canceladas', i.contenido.cifras.canceladas]] as const).map(([k, n]) => (
              <div key={k} className="cifra" data-prueba={`resumen-cifra-${k}`}>
                <span className="cifra-nombre">{tr.cifras[k]}</span>
                <strong className="cifra-valor">{n}</strong>
              </div>
            ))}
          </div>

          {i.contenido.nota && (
            <section className="tarjeta" data-prueba="resumen-nota">
              <h2>{tr.nota}</h2>
              <p className="sin-margen resumen-nota-texto">{i.contenido.nota}</p>
            </section>
          )}

          <div className="resumen-secciones">
            {SECCIONES_DE_RESUMEN.map((s) => (
              <section key={s} className={`tarjeta resumen-seccion resumen-seccion-${TONO_DE_SECCION[s]}`} data-prueba={`resumen-seccion-${s}`} data-renglones={i.contenido.secciones[s].length}>
                <h2>{tr.secciones[s]} <span className={`marca marca-${TONO_DE_SECCION[s]}`}>{i.contenido.secciones[s].length}</span></h2>
                <p className="tenue sin-margen">{tr.ayudaDeSeccion[s]}</p>
                {i.contenido.secciones[s].length === 0 && <p className="vacio sin-margen">{tr.seccionVacia}</p>}
                <ul className="resumen-renglones">
                  {i.contenido.secciones[s].map((r) => <Renglon key={r.id} r={r} alAbrirFicha={alAbrirFicha} alAbrirDecision={alAbrirDecision} />)}
                </ul>
              </section>
            ))}
          </div>
          <p className="tenue sin-margen" data-prueba="resumen-no-cambia">{tr.noCambia}</p>
        </>
      )}

      {i !== null && editando && (
        <FormaDeResumen informe={i} alCancelar={() => setEditando(false)}
          alGuardar={(texto) => { setEditando(false); setVersion(null); setDicho(texto); }} />
      )}

      {datos.semanas.length > 0 && !editando && (
        <div className="resumen-versiones" data-prueba="resumen-semanas">
          <span className="tenue">{tr.semanas}:</span>
          {datos.semanas.map((x) => (
            <button key={x.lunes} type="button" className={`boton boton-chico${x.lunes === datos.lunes ? ' resumen-version-elegida' : ''}`} aria-pressed={x.lunes === datos.lunes}
              title={tr.cuantasVersiones(x.versiones)} data-prueba={`resumen-ir-a-${x.lunes}`} onClick={() => irA(x.lunes)}>
              {diaCorto(x.lunes, datos.hoy)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Un renglón del resumen. Si salió de una ficha, todo el renglón la abre. */
function Renglon({ r, alAbrirFicha, alAbrirDecision }: { r: RenglonDeResumen; alAbrirFicha: (id: string) => void; alAbrirDecision: (id: string) => void }) {
  const aMano = r.de === 'mano' && <span className="marca marca-gris" data-prueba="resumen-a-mano">{tr.aMano}</span>;
  return (
    <li className="resumen-renglon" data-prueba="resumen-renglon" data-de={r.de} data-clase={r.clase ?? ''}>
      {r.fichaId !== null && r.numero !== null ? (
        <button type="button" className="resumen-renglon-boton" data-prueba="resumen-abrir-ficha" title={tr.abrir(numeroDeFicha(r.numero))} onClick={() => alAbrirFicha(r.fichaId!)}>
          <span className="marca marca-azul">{numeroDeFicha(r.numero)}</span>
          <span className="resumen-renglon-texto">{r.texto}</span>
          {aMano}
          <span className="resumen-renglon-flecha" aria-hidden="true">→</span>
        </button>
      ) : (
        <div className="resumen-renglon-boton resumen-renglon-suelto">
          <span className="resumen-renglon-texto">{r.texto}</span>
          {aMano}
        </div>
      )}
      {r.decisionId !== null && <button type="button" className="boton-enlace" data-prueba="resumen-abrir-decision" onClick={() => alAbrirDecision(r.decisionId!)}>{tr.abrirDecision}</button>}
    </li>
  );
}

interface FilaDeForma { id: string; texto: string; de: 'programa' | 'mano'; numero: number | null; ficha: string }
type FilasDeForma = Record<SeccionDeResumen, FilaDeForma[]>;

/** Editar el resumen: corregir, quitar, ordenar y agregar renglones. Guarda una versión nueva; no toca ninguna ficha. */
function FormaDeResumen({ informe, alGuardar, alCancelar }: { informe: InformeSemanal; alGuardar: (dicho: string) => void; alCancelar: () => void }) {
  const tf = tr.forma;
  const [nota, setNota] = useState(informe.contenido.nota ?? '');
  const [filas, setFilas] = useState<FilasDeForma>(() => Object.fromEntries(SECCIONES_DE_RESUMEN.map((s) => [s, informe.contenido.secciones[s].map((r): FilaDeForma => (
    { id: r.id, texto: r.texto, de: r.de, numero: r.numero, ficha: r.de === 'mano' && r.numero !== null ? String(r.numero) : '' }))])) as FilasDeForma);
  const [fallas, setFallas] = useState<string[]>([]);
  const [operacionId, renovar] = useOperacionId();
  const ocupado = useRef(false);

  const cambiar = (s: SeccionDeResumen, hacer: (lista: FilaDeForma[]) => FilaDeForma[]): void => { setFilas((f) => ({ ...f, [s]: hacer(f[s]) })); setFallas([]); };
  const mover = (s: SeccionDeResumen, de: number, a: number): void => cambiar(s, (lista) => {
    if (a < 0 || a >= lista.length) return lista;
    const copia = [...lista], [x] = copia.splice(de, 1);
    copia.splice(a, 0, x!);
    return copia;
  });

  async function guardar(): Promise<void> {
    const numeros = SECCIONES_DE_RESUMEN.flatMap((s) => filas[s]).filter((r) => r.de === 'mano' && r.ficha.trim() !== '').map((r) => /\d+/.exec(r.ficha));
    if (numeros.some((n) => n === null || Number(n[0]) < 1)) { setFallas([textoDeError('FICHA_DE_RENGLON')]); return; }
    const secciones = Object.fromEntries(SECCIONES_DE_RESUMEN.map((s) => [s, filas[s].map((r) => (r.de === 'mano'
      ? { id: r.id, texto: r.texto, fichaNumero: r.ficha.trim() === '' ? null : Number(/\d+/.exec(r.ficha)![0]) }
      : { id: r.id, texto: r.texto }))]));
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      const r = await ordenar<ResultadoResumen>('editarResumen', operacionId, { informeId: informe.id, nota, secciones });
      if (seGuardoOSeGasto(r)) renovar();
      if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return; }
      alGuardar(r.datos.cambio ? tr.dicho.editado(r.datos.version) : tr.dicho.sinCambio);
    } finally { ocupado.current = false; }
  }

  return (
    <form className="tarjeta formulario" noValidate data-prueba="resumen-forma" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h2>{tf.titulo}</h2>
      <p className="tenue sin-margen">{tf.ayuda}</p>
      <p className="franja franja-azul sin-margen"><span>{tr.noCambia}</span></p>
      <div className="campo campo-ancho">
        <label htmlFor="resumen-nota">{tr.nota}</label>
        <textarea id="resumen-nota" className="entrada" data-prueba="resumen-nota-entrada" rows={2} maxLength={4000} value={nota} onChange={(e) => { setNota(e.target.value); setFallas([]); }} />
        <span className="ayuda">{tr.notaAyuda}</span>
      </div>
      {SECCIONES_DE_RESUMEN.map((s) => (
        <fieldset key={s} className={`resumen-edicion resumen-seccion-${TONO_DE_SECCION[s]}`} data-prueba={`resumen-editar-${s}`}>
          <legend>{tr.secciones[s]}</legend>
          {filas[s].length === 0 && <p className="tenue sin-margen">{tr.seccionVacia}</p>}
          {filas[s].map((r, n) => (
            <div key={r.id} className="resumen-fila" data-prueba="resumen-fila" data-de={r.de}>
              {r.de === 'programa' && r.numero !== null && <span className="marca marca-azul">{numeroDeFicha(r.numero)}</span>}
              {r.de === 'mano' && <span className="marca marca-gris">{tr.aMano}</span>}
              <textarea className="entrada" data-prueba="resumen-entrada" rows={2} maxLength={2000} aria-label={`${tf.renglon} ${n + 1} · ${tr.secciones[s]}`}
                autoFocus={r.texto === ''} value={r.texto} onChange={(e) => cambiar(s, (lista) => lista.map((x) => (x.id === r.id ? { ...x, texto: e.target.value } : x)))} />
              {r.de === 'mano' && (
                <label className="resumen-ficha-campo" title={tf.fichaAyuda}>
                  <span>{tf.ficha}</span>
                  <input className="entrada resumen-ficha" data-prueba="resumen-ficha-entrada" inputMode="numeric" maxLength={8} placeholder={tf.fichaEjemplo} aria-label={tf.fichaAyuda}
                    value={r.ficha} onChange={(e) => cambiar(s, (lista) => lista.map((x) => (x.id === r.id ? { ...x, ficha: e.target.value } : x)))} />
                </label>
              )}
              <div className="resumen-fila-botones">
                <button type="button" className="boton boton-chico" data-prueba="resumen-subir" aria-label={tf.subir} title={tf.subir} disabled={n === 0} onClick={() => mover(s, n, n - 1)}>↑</button>
                <button type="button" className="boton boton-chico" data-prueba="resumen-bajar" aria-label={tf.bajar} title={tf.bajar} disabled={n === filas[s].length - 1} onClick={() => mover(s, n, n + 1)}>↓</button>
                <button type="button" className="boton boton-chico" data-prueba="resumen-quitar" aria-label={tf.quitar} title={tf.quitar} onClick={() => cambiar(s, (lista) => lista.filter((x) => x.id !== r.id))}>✕</button>
              </div>
            </div>
          ))}
          <div>
            <button type="button" className="boton-enlace" data-prueba={`resumen-agregar-${s}`}
              onClick={() => cambiar(s, (lista) => [...lista, { id: `mano:${nuevoId()}`, texto: '', de: 'mano', numero: null, ficha: '' }])}>{tf.agregar}</button>
          </div>
        </fieldset>
      ))}
      {fallas.length > 0 && <div className="franja franja-roja" role="alert" data-prueba="resumen-fallas">{fallas.map((x) => <span key={x}>{x}</span>)}</div>}
      <div className="cierre-forma-botones">
        <button type="submit" className="boton boton-principal" data-prueba="resumen-guardar">{tf.guardar}</button>
        <button type="button" className="boton-enlace" data-prueba="resumen-cancelar" onClick={alCancelar}>{tf.cancelar}</button>
      </div>
    </form>
  );
}
