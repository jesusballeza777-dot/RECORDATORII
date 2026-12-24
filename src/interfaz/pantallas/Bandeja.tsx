import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Bandeja as Datos, FichaDeBandeja } from '../../compartido/tipos';
import { nuevoId, ordenar, useConsulta } from '../api';
import { ElegirDia } from '../componentes/ElegirDia';
import { Fallas } from '../componentes/Fallas';
import { FormaDeBloqueo } from '../ficha/Bloqueo';
import { FormaDeSolicitud } from '../ficha/FormaDeSolicitud';
import { cuando, cuandoCompleto, escribiendo, textosDeFalla } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

type Destino = 'lista' | 'en_espera' | 'bloqueada' | 'completada' | 'cancelada';
/** «Depende de alguien» y «Algo lo impide» traen su propio formulario, con su propio boton de guardar. */
const CON_FORMA_PROPIA: Destino[] = ['en_espera', 'bloqueada'];
/** Tecla de cada destino (11.3, R02). */
const DESTINOS: { tecla: string; destino: Destino }[] = [
  { tecla: '1', destino: 'lista' }, { tecla: '2', destino: 'en_espera' }, { tecla: '3', destino: 'bloqueada' }, { tecla: '4', destino: 'completada' }, { tecla: '5', destino: 'cancelada' },
];

/** Bandeja (11.3): decidir que es cada captura, de la mas antigua a la mas nueva. */
export function Bandeja({ alAbrir }: { alAbrir: (fichaId: string) => void }) {
  const t = textos.bandeja;
  const { datos, codigo } = useConsulta<Datos>('bandeja');
  const [elegida, setElegida] = useState<string | null>(null);
  const [destino, setDestino] = useState<Destino | null>(null);
  const [accion, setAccion] = useState('');
  const [fecha, setFecha] = useState('');
  const [nota, setNota] = useState('');                       // resultado o motivo, segun el destino
  const [fallas, setFallas] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [operacionId, setOperacionId] = useState(nuevoId);
  const primerCampo = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);

  const fichas = datos?.fichas ?? [];
  const actual: FichaDeBandeja | undefined = fichas.find((f) => f.id === elegida) ?? fichas[0];

  const limpiar = useCallback(() => {
    setDestino(null); setAccion(''); setFecha(''); setNota(''); setFallas([]); setOperacionId(nuevoId());
  }, []);
  const elegir = useCallback((id: string) => { setElegida(id); limpiar(); }, [limpiar]);
  const elegirDestino = useCallback((d: Destino) => { setDestino(d); setFallas([]); }, []);
  // Al elegir destino el cursor queda en su primer campo, listo para escribir.
  useEffect(() => { if (destino) primerCampo.current?.focus(); }, [destino, actual?.id]);
  const enviar = useRef<() => void>(() => undefined);

  // Teclado: flechas cambian de ficha, 1, 4 y 5 eligen destino. Dentro de un campo son texto.
  // El oyente se pone una sola vez y lee lo último que se pintó: así una tecla pulsada en el instante en que la
  // Bandeja aparece («Alt + 3, 1» de corrido) no se pierde (H10.4).
  const vivo = useRef({ actual, fichas, destino });
  useLayoutEffect(() => { vivo.current = { actual, fichas, destino }; });
  useEffect(() => {
    function tecla(e: KeyboardEvent): void {
      const { actual, fichas, destino } = vivo.current;
      if (e.key === 'Escape' && escribiendo(e)) { (e.target as HTMLElement).blur(); panel.current?.focus(); return; }
      if (escribiendo(e) || e.ctrlKey || e.altKey || e.metaKey || !actual) return;
      // Enter confirma aunque el cursor todavia no este en un campo (quien teclea rapido: "4, Enter").
      if (e.key === 'Enter' && destino && !CON_FORMA_PROPIA.includes(destino) && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); enviar.current(); return; }
      const d = DESTINOS.find((x) => x.tecla === e.key);
      if (d) { e.preventDefault(); elegirDestino(d.destino); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const i = fichas.findIndex((f) => f.id === actual.id);
        const otra = fichas[i + (e.key === 'ArrowDown' ? 1 : -1)];
        if (otra) { e.preventDefault(); elegir(otra.id); }
      }
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [elegir, elegirDestino]);

  /** "Clasificar y seguir": pasa a la siguiente de la lista. */
  function seguir(): void {
    if (!actual) return;
    const i = fichas.findIndex((f) => f.id === actual.id);
    const siguiente = fichas[i + 1] ?? fichas[i - 1];
    setElegida(siguiente?.id ?? null);
    limpiar();
    panel.current?.focus();
  }

  async function clasificar(): Promise<void> {
    if (!actual || !destino || CON_FORMA_PROPIA.includes(destino) || ocupado) return;
    setOcupado(true);
    const base = { fichaId: actual.id, version: actual.version };
    const r = destino === 'lista'
      ? await ordenar('moverEstado', operacionId, { ...base, destino: 'lista', datos: { siguienteAccion: accion, planFecha: fecha || null } })
      : destino === 'completada'
        ? await ordenar('completar', operacionId, { ...base, resultado: nota })
        : await ordenar('cancelar', operacionId, { ...base, motivo: nota });
    setOcupado(false);
    if (!r.ok) {
      if (r.codigo === 'OPERACION_REUTILIZADA') setOperacionId(nuevoId());
      setFallas(textosDeFalla(r.codigo, r.detalle));
      return;
    }
    seguir();
  }

  enviar.current = () => { void clasificar(); };

  if (codigo) return <Fallas textos={[textoDeError(codigo)]} />;
  if (!datos) return <p className="tenue">{textos.cargando}</p>;

  return (
    <>
      <h1 className="titulo-pantalla" data-prueba="titulo-bandeja">{t.titulo(fichas.length)}</h1>
      {fichas.length === 0 && <p className="vacio vacio-logro" data-prueba="bandeja-vacia">{t.vacia}</p>}
      {actual && (
        <div className="dos-columnas">
          <ul className="lista-fichas" aria-label={t.lista}>
            {fichas.map((f) => (
              <li key={f.id}>
                <button type="button" className={`renglon${f.id === actual.id ? ' renglon-activo' : ''}`}
                  aria-current={f.id === actual.id ? 'true' : undefined} data-prueba={`bandeja-${f.numero}`}
                  onClick={() => elegir(f.id)}>
                  <span className="renglon-cabeza">
                    <strong>{numeroDeFicha(f.numero)}</strong>
                    <span className="tenue sin-margen" title={cuandoCompleto(f.creadaEn, datos)}>
                      {textos.origenes[f.origen]} · {cuando(f.creadaEn, datos)}
                    </span>
                    {f.antigua && <span className="marca marca-ambar">{t.antigua}</span>}
                  </span>
                  <span className="renglon-texto">{f.texto}</span>
                </button>
              </li>
            ))}
          </ul>

          <section className="tarjeta" ref={panel} tabIndex={-1} aria-labelledby="titulo-clasificar" data-prueba="clasificar">
            <h2 id="titulo-clasificar">{t.pregunta(numeroDeFicha(actual.numero))}</h2>
            <p className="texto-original texto-acotado">{actual.texto}</p>
            <div className="botones destinos" role="group" aria-label={t.destino}>
              {DESTINOS.map((d) => (
                <button key={d.destino} type="button" aria-pressed={destino === d.destino}
                  className={`boton${destino === d.destino ? ' boton-principal' : ''}`}
                  data-prueba={`destino-${d.destino}`} onClick={() => elegirDestino(d.destino)}>
                  <kbd>{d.tecla}</kbd> {t.destinos[d.destino]}
                </button>
              ))}
            </div>

            {destino === 'en_espera' && (
              <FormaDeSolicitud key={actual.id} fichaId={actual.id} version={actual.version} m={datos} enfocar alGuardar={seguir} />
            )}
            {destino === 'bloqueada' && (
              <FormaDeBloqueo key={actual.id} fichaId={actual.id} version={actual.version} numero={actual.numero} hoy={datos.hoy} enfocar alGuardar={seguir} />
            )}
            {destino && !CON_FORMA_PROPIA.includes(destino) && (
              <form className="formulario" onSubmit={(e) => { e.preventDefault(); void clasificar(); }}>
                {destino === 'lista' && (
                  <>
                    <div className="campo">
                      <label htmlFor="b-accion">{t.accion}</label>
                      <input id="b-accion" ref={primerCampo} className="entrada" value={accion} maxLength={500}
                        placeholder={t.accionEjemplo} data-prueba="b-accion" onChange={(e) => setAccion(e.target.value)} />
                    </div>
                    <ElegirDia id="b-fecha" etiqueta={t.fecha} valor={fecha} hoy={datos.hoy} alCambiar={setFecha} />
                  </>
                )}
                {destino !== 'lista' && (
                  <div className="campo">
                    <label htmlFor="b-nota">{destino === 'completada' ? t.resultado : t.motivo}</label>
                    <input id="b-nota" ref={primerCampo} className="entrada" value={nota} maxLength={500}
                      data-prueba="b-nota" onChange={(e) => setNota(e.target.value)} />
                  </div>
                )}
                <Fallas textos={fallas} prueba="bandeja-fallas" />
                <div className="botones">
                  <button type="submit" className="boton boton-principal" disabled={ocupado} data-prueba="clasificar-y-seguir">
                    {t.clasificar}
                  </button>
                </div>
              </form>
            )}
            {!destino && <p className="tenue">{t.ayuda}</p>}
            <div className="arriba">
              <button type="button" className="enlace" onClick={() => alAbrir(actual.id)} data-prueba="bandeja-abrir">{t.abrir}</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
