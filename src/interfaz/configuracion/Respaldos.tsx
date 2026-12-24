import { useState } from 'react';
import type {
  EstadoDeRespaldos, FormatoDeExportacion, ResultadoElegirRespaldo, ResultadoExportar, ResultadoRespaldar,
} from '../../compartido/tipos';
import { LARGO_MINIMO_DE_FRASE } from '../../dominio/respaldos';
import { nuevoId, ordenar, useConsulta } from '../api';
import { Fallas } from '../componentes/Fallas';
import { cuando, textosDeFalla } from '../formato';
import { textoDeError, textos } from '../textos';

const t = textos.respaldos;
type Panel = 'frase' | 'restaurar' | 'csv' | 'json' | null;

/** Configuracion › Datos (17.3): frase, respaldar ahora, restaurar y exportar. */
export function Respaldos() {
  const { datos: e } = useConsulta<EstadoDeRespaldos>('respaldos');
  const [panel, setPanel] = useState<Panel>(null);
  const [fallas, setFallas] = useState<string[]>([]);
  const [nota, setNota] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [frase, setFrase] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [archivo, setArchivo] = useState<string | null>(null);
  if (!e) return null;

  const abrir = (p: Panel): void => { setPanel(p); setFallas([]); setNota(null); setFrase(''); setConfirmacion(''); setArchivo(null); };
  /** Ejecuta una orden mostrando "trabajando" y sus fallas. Devuelve los datos o null. */
  async function pedir<T>(nombre: string, entrada: unknown): Promise<T | null> {
    setOcupado(true); setFallas([]); setNota(null);
    const r = await ordenar<T>(nombre as never, nuevoId(), entrada as never);
    setOcupado(false);
    if (!r.ok) { setFallas(textosDeFalla(r.codigo, r.detalle)); return null; }
    return r.datos;
  }
  async function guardarFrase(): Promise<void> {
    if (await pedir('guardarFrase', { frase, confirmacion })) { abrir(null); setNota(t.fraseGuardada); }
  }
  async function respaldar(): Promise<void> {
    const r = await pedir<ResultadoRespaldar>('respaldar', {});
    if (r) setNota(t.hecho(r.archivo));
  }
  async function elegirArchivo(): Promise<void> {
    const r = await pedir<ResultadoElegirRespaldo>('elegirRespaldo', {});
    if (r?.archivo) setArchivo(r.archivo);
  }
  async function restaurar(): Promise<void> {
    if (!archivo) { setFallas([t.faltaArchivo]); return; }
    if (await pedir('restaurar', { archivo, frase })) { setPanel(null); setNota(t.reiniciando); }
  }
  async function exportar(formato: FormatoDeExportacion): Promise<void> {
    const r = await pedir<ResultadoExportar | null>('exportar', { formato, sinCifrar: true });
    if (r) { abrir(null); setNota(t.exportado(r.carpeta)); }
  }

  return (
    <section className="tarjeta" aria-labelledby="cfg-respaldos">
      <h2 id="cfg-respaldos">{t.titulo}</h2>
      <div className="formulario">
        <div className="opcion" data-prueba="resp-estado">
          {e.ultimo
            ? <p className="sin-margen"><strong>{t.ultimo(cuando(e.ultimo.creadoEn, e))}</strong> <span className="ruta">{e.ultimo.archivo}</span></p>
            : <p className="sin-margen"><strong>{t.ninguno}</strong></p>}
          {e.ultimaFalla && <p className="rojo sin-margen" data-prueba="resp-falla">{t.fallo(textoDeError(e.ultimaFalla.codigo))}</p>}
          <p className="ayuda">{t.automatico}</p>
        </div>

        <div className="opcion">
          <span className="etiqueta-fuerte">{t.frase}</span>
          <p className="sin-margen" data-prueba="resp-frase">{e.hayFrase ? t.hayFrase : t.sinFrase}</p>
          {!e.puedeGuardarFrase && <p className="rojo sin-margen">{textoDeError('FRASE_SIN_PROTECCION')}</p>}
        </div>

        <div className="botones">
          <button type="button" className="boton" onClick={() => abrir('frase')} data-prueba="resp-frase-abrir">{e.hayFrase ? t.cambiarFrase : t.crearFrase}</button>
          <button type="button" className="boton boton-principal" disabled={ocupado || !e.hayFrase || !e.carpeta} onClick={() => void respaldar()}
            data-prueba="resp-ahora">{ocupado && panel === null ? t.trabajando : t.ahora}</button>
          <button type="button" className="boton" onClick={() => abrir('restaurar')} data-prueba="resp-restaurar-abrir">{t.restaurar}</button>
          <button type="button" className="boton" onClick={() => abrir('csv')} data-prueba="resp-exportar-csv">{t.exportarCSV}</button>
          <button type="button" className="boton" onClick={() => abrir('json')} data-prueba="resp-exportar-json">{t.exportarJSON}</button>
        </div>
        {(!e.hayFrase || !e.carpeta) && <p className="ayuda" data-prueba="resp-falta">{t.falta(!e.carpeta, !e.hayFrase)}</p>}
        {e.carpeta && !e.carpetaExiste && <p className="rojo sin-margen" role="alert" data-prueba="resp-carpeta-falta">{t.carpetaNoEsta(e.carpeta)}</p>}

        {panel === 'frase' && (
          <form className="formulario panel" onSubmit={(x) => { x.preventDefault(); void guardarFrase(); }}>
            <div className="franja franja-ambar" role="note"><span>{t.avisoFrase}</span></div>
            {e.hayFrase && <p className="ayuda">{t.avisoCambio}</p>}
            <div className="campo">
              <label htmlFor="resp-frase-1">{t.fraseNueva(LARGO_MINIMO_DE_FRASE)}</label>
              <input id="resp-frase-1" type="password" className="entrada" autoComplete="new-password" value={frase} maxLength={200}
                data-prueba="resp-frase-1" onChange={(x) => setFrase(x.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="resp-frase-2">{t.fraseOtraVez}</label>
              <input id="resp-frase-2" type="password" className="entrada" autoComplete="new-password" value={confirmacion} maxLength={200}
                data-prueba="resp-frase-2" onChange={(x) => setConfirmacion(x.target.value)} />
            </div>
            <div className="botones">
              <button type="submit" className="boton boton-principal" disabled={ocupado || frase === ''} data-prueba="resp-frase-guardar">{t.guardarFrase}</button>
              <button type="button" className="boton" onClick={() => abrir(null)}>{textos.cancelar}</button>
            </div>
          </form>
        )}

        {panel === 'restaurar' && (
          <form className="formulario panel" onSubmit={(x) => { x.preventDefault(); void restaurar(); }}>
            <div className="franja franja-ambar" role="note"><span>{t.avisoRestaurar}</span></div>
            <div className="opcion">
              <span className="etiqueta-fuerte">{t.archivo}</span>
              {archivo ? <p className="sin-margen ruta" data-prueba="resp-archivo">{archivo}</p> : <p className="ayuda">{t.sinArchivo}</p>}
              <div className="botones">
                <button type="button" className="boton" onClick={() => void elegirArchivo()} data-prueba="resp-archivo-elegir">{t.elegirArchivo}</button>
              </div>
            </div>
            <div className="campo">
              <label htmlFor="resp-frase-r">{t.fraseDelRespaldo}</label>
              <input id="resp-frase-r" type="password" className="entrada" autoComplete="off" value={frase} maxLength={200}
                data-prueba="resp-frase-r" onChange={(x) => setFrase(x.target.value)} />
            </div>
            <div className="botones">
              <button type="submit" className="boton boton-principal" disabled={ocupado || frase === ''} data-prueba="resp-restaurar">
                {ocupado ? t.trabajando : t.restaurarYa}
              </button>
              <button type="button" className="boton" onClick={() => abrir(null)}>{textos.cancelar}</button>
            </div>
          </form>
        )}

        {(panel === 'csv' || panel === 'json') && (
          <div className="formulario panel" data-prueba="resp-confirmar-exportar">
            <div className="franja franja-ambar" role="alert"><span>{t.avisoExportar}</span></div>
            <div className="botones">
              <button type="button" className="boton boton-principal" disabled={ocupado} onClick={() => void exportar(panel)}
                data-prueba="resp-exportar">{t.exportarYa(panel === 'csv' ? 'CSV' : 'JSON')}</button>
              <button type="button" className="boton" onClick={() => abrir(null)}>{textos.cancelar}</button>
            </div>
          </div>
        )}

        <Fallas textos={fallas} prueba="resp-fallas" />
        {nota && <p className="marca marca-verde nota-larga" role="status" data-prueba="resp-nota">{nota}</p>}
      </div>
    </section>
  );
}
