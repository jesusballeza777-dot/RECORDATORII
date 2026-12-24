import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAXIMO_DE_CAPTURA_S } from '../../dominio/piloto';
import {
  ORIGENES, type Borrador, type Diagnostico, type FichaResumen, type Momento, type Origen, type ResultadoCapturar,
} from '../../compartido/tipos';
import { atajoLegible } from '../../dominio/configuracion';
import { interpretarCuando } from '../../dominio/cuando';
import { horaLocal, sumarDias } from '../../dominio/fechas';
import { alCambiar, consultar, nuevoId, ordenar } from '../api';
import { ElegirCuando, type Cuando } from '../componentes/ElegirCuando';
import { dia as diaLegible } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const CLAVE_ORIGEN = 'axiom.captura.origen';
const origenRecordado = (): Origen => {
  const o = localStorage.getItem(CLAVE_ORIGEN);
  return (ORIGENES as readonly string[]).includes(o ?? '') ? (o as Origen) : 'manual';
};

/** "Recordarme" (11.2): opcional. Crea la revision sin salir de la captura. */
type Recordar = 'no' | 'hoy' | 'manana' | 'otra';
const HORA_HOY = '16:00';
const HORA_MANANA = '09:00';

type Estado =
  | { fase: 'escribiendo' }
  | { fase: 'guardando' }
  | { fase: 'repetido'; anteriores: FichaResumen[] }
  | { fase: 'guardado'; numero: number }
  | { fase: 'fallo'; codigo: string };

/** Captura rapida (11.2). El texto es el unico dato obligatorio. */
export function CapturaRapida() {
  const t = textos.captura;
  const [texto, setTexto] = useState('');
  const [origen, setOrigen] = useState<Origen>(origenRecordado);
  const [operacionId, setOperacionId] = useState(nuevoId);
  const [estado, setEstado] = useState<Estado>({ fase: 'escribiendo' });
  const [listo, setListo] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const cierrePendiente = useRef<{ reloj: ReturnType<typeof setTimeout>; despejar: () => void } | null>(null);
  const [recordar, setRecordar] = useState<Recordar>('no');
  const [otra, setOtra] = useState<Cuando>({ dia: '', hora: '' });
  const [momento, setMomento] = useState<Momento | null>(null);
  const [atajo, setAtajo] = useState('');
  // Piloto (16.6): de la primera letra a que se guarda. Lo recuperado de un borrador no se mide (no se sabe cuando empezo).
  const empezo = useRef<number | null>(null);
  const medido = useRef<{ operacionId: string; segundos: number } | null>(null);
  const pedirMomento = useCallback(() => {
    void consultar<Momento>('momento').then((r) => { if (r.ok) setMomento(r.datos); });
    void consultar<Diagnostico>('diagnostico').then((r) => { if (r.ok) setAtajo(r.datos.atajoListo ? atajoLegible(r.datos.atajo) : ''); });
  }, []);

  // Al abrir no pega solo (11.2): solo recupera lo que quedo a medio escribir.
  useEffect(() => {
    void consultar<Borrador | null>('borrador').then((r) => {
      if (r.ok && r.datos) { setTexto(r.datos.texto); setOrigen(r.datos.origen); setOperacionId(r.datos.operacionId); }
      setListo(true);
      area.current?.focus();
    });
    pedirMomento();
    return alCambiar((c) => {
      if (!c.vistas.includes('captura:mostrar')) return;
      // Si Francisco vuelve a abrir la captura durante el segundo de "Guardado", no se le cierra en la cara:
      // se cancela el cierre y queda lista para la siguiente.
      const pendiente = cierrePendiente.current;
      if (pendiente) { clearTimeout(pendiente.reloj); cierrePendiente.current = null; pendiente.despejar(); }
      area.current?.focus(); pedirMomento();
    });
  }, [pedirMomento]);

  // El borrador se guarda fuera de la interfaz: sobrevive a un cierre inesperado.
  useEffect(() => {
    if (!listo) return undefined;
    const espera = setTimeout(() => { void ordenar('guardarBorrador', operacionId, { texto, origen, operacionId }); }, 250);
    return () => clearTimeout(espera);
  }, [texto, origen, operacionId, listo]);

  const cerrar = useCallback(() => { void ordenar('cerrarCaptura', nuevoId()); }, []);

  // Si el texto dice cuando ("mañana 9", "viernes 5pm"), se PROPONE como recordatorio. Francisco decide: Tab o clic.
  // El texto no se toca. (Idea tomada de los gestores de tareas que leen la fecha de lo que escribes.)
  const sugerencia = useMemo(
    () => (momento && recordar === 'no' ? interpretarCuando(texto, momento.ahora, momento.zona) : null),
    [texto, momento, recordar]);
  const usarSugerencia = useCallback(() => {
    if (!sugerencia) return;
    setRecordar('otra'); setOtra({ dia: sugerencia.dia, hora: sugerencia.hora });
    area.current?.focus();
  }, [sugerencia]);

  const guardar = useCallback(async (aunqueSeRepita: boolean) => {
    if (texto.trim().length === 0 || estado.fase === 'guardando' || estado.fase === 'guardado') return;
    setEstado({ fase: 'guardando' });
    if (!aunqueSeRepita) {
      const previas = await consultar<FichaResumen[]>('buscar', { texto, exacto: true });
      if (previas.ok && previas.datos.length > 0) { setEstado({ fase: 'repetido', anteriores: previas.datos }); return; }
    }
    let cuando: Cuando | undefined;
    if (recordar === 'hoy' && momento) cuando = { dia: momento.hoy, hora: HORA_HOY };
    if (recordar === 'manana' && momento) cuando = { dia: sumarDias(momento.hoy, 1), hora: HORA_MANANA };
    if (recordar === 'otra') {
      if (!otra.dia || !otra.hora) { setEstado({ fase: 'fallo', codigo: 'FALTA_FECHA' }); return; }
      cuando = otra;
    }
    // Un reintento con el mismo identificador manda la misma medida: la orden sigue siendo la misma (14.3).
    if (medido.current?.operacionId !== operacionId) {
      const s = empezo.current === null ? null : Math.round((Date.now() - empezo.current) / 1000);
      medido.current = s !== null && s >= 0 && s <= MAXIMO_DE_CAPTURA_S ? { operacionId, segundos: s } : null;
    }
    const medida = medido.current ? { segundos: medido.current.segundos } : {};
    const r = await ordenar<ResultadoCapturar>('capturar', operacionId, cuando ? { texto, origen, recordar: cuando, ...medida } : { texto, origen, ...medida });
    if (!r.ok) {
      // Un identificador ya usado con otros datos se cambia por uno nuevo (14.3). El texto sigue aqui.
      if (r.codigo === 'OPERACION_REUTILIZADA') setOperacionId(nuevoId());
      setEstado({ fase: 'fallo', codigo: r.codigo });
      return;
    }
    void ordenar('anotarUso', nuevoId(), { parte: 'captura' });        // H10.5: la captura rápida se usó hoy
    localStorage.setItem(CLAVE_ORIGEN, origen);
    const siguiente = nuevoId();
    await ordenar('guardarBorrador', siguiente, { texto: '', origen, operacionId: siguiente });
    setEstado({ fase: 'guardado', numero: r.datos.numero });
    const despejar = (): void => {
      setTexto(''); setOperacionId(siguiente); setEstado({ fase: 'escribiendo' });
      empezo.current = null; medido.current = null;
      setRecordar('no'); setOtra({ dia: '', hora: '' });
    };
    cierrePendiente.current = { despejar, reloj: setTimeout(() => { cierrePendiente.current = null; despejar(); cerrar(); }, 1000) };
  }, [texto, origen, operacionId, estado.fase, cerrar, recordar, otra, momento]);

  function alTeclear(e: React.KeyboardEvent): void {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }            // conserva el borrador
    if (e.key === 'Tab' && !e.shiftKey && sugerencia && e.target === area.current) { e.preventDefault(); usarSugerencia(); }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void guardar(estado.fase === 'repetido'); }
  }

  const ocupado = estado.fase === 'guardando' || estado.fase === 'guardado';
  return (
    <form className="captura" onKeyDown={alTeclear}
      onSubmit={(e) => { e.preventDefault(); void guardar(estado.fase === 'repetido'); }}>
      <div className="captura-cabeza">
        <h1>{t.titulo}</h1>
        <span className="tenue sin-margen" data-prueba="captura-atajo">{atajo}</span>
      </div>
      <label className="oculto-visual" htmlFor="captura-texto">{t.texto}</label>
      <textarea id="captura-texto" ref={area} className="captura-texto" value={texto} maxLength={10_000}
        placeholder={t.ejemplo} disabled={ocupado} autoFocus data-prueba="captura-texto"
        onChange={(e) => {
          if (texto === '' && e.target.value !== '') empezo.current = Date.now();
          if (e.target.value === '') empezo.current = null;
          setTexto(e.target.value); if (estado.fase !== 'escribiendo') setEstado({ fase: 'escribiendo' });
        }} />
      <fieldset className="chips" disabled={ocupado}>
        <legend className="oculto-visual">{t.origen}</legend>
        {ORIGENES.map((o) => (
          <label key={o} className={`chip${origen === o ? ' chip-activo' : ''}`}>
            <input type="radio" name="origen" value={o} checked={origen === o} onChange={() => setOrigen(o)} />
            {textos.origenes[o]}
          </label>
        ))}
      </fieldset>

      {momento && (
        <fieldset className="chips" disabled={ocupado} data-prueba="recordarme">
          <legend className="etiqueta-chips">{textos.recordatorio.enCaptura}:</legend>
          {([
            ['no', textos.recordatorio.sinRecordar],
            ...(horaLocal(momento.ahora, momento.zona) < HORA_HOY ? [['hoy', textos.recordatorio.hoyA(HORA_HOY)]] : []),
            ['manana', textos.recordatorio.mananaA(HORA_MANANA)],
            ['otra', textos.recordatorio.otra],
          ] as [Recordar, string][]).map(([valor, etiqueta]) => (
            <label key={valor} className={`chip${recordar === valor ? ' chip-activo' : ''}`}>
              <input type="radio" name="recordar" value={valor} checked={recordar === valor} onChange={() => setRecordar(valor)} />
              {etiqueta}
            </label>
          ))}
        </fieldset>
      )}
      {sugerencia && momento && !ocupado && (
        <button type="button" className="sugerencia" onClick={usarSugerencia} title={textos.recordatorio.usarTitulo} data-prueba="captura-sugerencia">
          <span>{textos.recordatorio.entendi(diaLegible(sugerencia.dia, momento), sugerencia.hora)}</span>
          <kbd>{textos.recordatorio.usar}</kbd>
        </button>
      )}
      {recordar === 'otra' && momento && <ElegirCuando id="cap" valor={otra} hoy={momento.hoy} alCambiar={setOtra} />}

      {estado.fase === 'repetido' && (
        <div className="franja franja-ambar" role="alert" data-prueba="captura-repetido">
          <span>{t.repetido(estado.anteriores.map((f) => numeroDeFicha(f.numero)).join(', '))}</span>
          <button type="button" className="boton" data-prueba="captura-abrir-anterior"
            onClick={() => { void ordenar('abrirFicha', nuevoId(), { fichaId: estado.anteriores[0]!.id }); cerrar(); }}>
            {t.abrirAnterior(numeroDeFicha(estado.anteriores[0]!.numero))}
          </button>
        </div>
      )}
      {estado.fase === 'fallo' && (
        <div className="franja franja-roja" role="alert" data-prueba="captura-fallo">
          <span>{t.sinGuardar} {textoDeError(estado.codigo)}</span>
        </div>
      )}
      {estado.fase === 'guardado' && (
        <div className="franja franja-verde" role="status" data-prueba="captura-guardado">
          <span>{t.guardado(numeroDeFicha(estado.numero))}</span>
        </div>
      )}

      <div className="botones captura-pie">
        <button type="submit" className="boton boton-principal" disabled={ocupado || texto.trim().length === 0}
          data-prueba="captura-guardar">
          {estado.fase === 'fallo' ? t.reintentar : estado.fase === 'repetido' ? t.guardarDeTodosModos : t.guardar}
        </button>
        <button type="button" className="boton" onClick={cerrar} disabled={estado.fase === 'guardado'}>{t.cancelar}</button>
      </div>
    </form>
  );
}
