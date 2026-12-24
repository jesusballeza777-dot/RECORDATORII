import { useEffect, useState } from 'react';
import type { ClaveDeEtapa, DetalleFicha } from '../../compartido/tipos';
import { estaResuelta } from '../../dominio/etapas';
import { useConsulta } from '../api';
import { Acciones } from '../ficha/Acciones';
import { Bloqueo, Dependencias } from '../ficha/Bloqueo';
import { Definicion } from '../ficha/Definicion';
import { NotasDeFicha } from '../ficha/NotasDeFicha';
import { ProntoPago } from '../ficha/ProntoPago';
import { Evidencias } from '../ficha/Evidencias';
import { Historial } from '../ficha/Historial';
import { Limite } from '../ficha/Limite';
import { Recordatorio } from '../ficha/Recordatorio';
import { Solicitudes } from '../ficha/Solicitudes';
import { Tarea360 } from '../ficha/Tarea360';
import { DecisionesDeFicha, RecordatorioDeDecision, type LugarDeDecision } from '../ficha/DecisionesDeFicha';
import { PuntajeDeLaFicha } from '../ficha/PuntajeDeLaFicha';
import { TiempoDeLaFicha } from '../ficha/TiempoDeLaFicha';
import { PerteneceA, type DestinoEnElPlan } from '../ficha/PerteneceA';
import { Vinculo } from '../ficha/Vinculo';
import { Icono } from '../componentes/Iconos';
import { cuando, dia } from '../formato';
import { numeroDeFicha, textoDeError, textos } from '../textos';

const COLOR: Record<string, string> = {
  completada: 'marca-verde', cancelada: 'marca-rojo', bloqueada: 'marca-rojo', bandeja: 'marca-ambar',
  en_espera: 'marca-ambar', por_validar: 'marca-ambar', lista: 'marca-azul', en_curso: 'marca-azul',
};

/** Detalle de ficha (11.4). El texto original y el historial no se editan. */
export function DetalleDeFicha({ fichaId, mensajeDe, alVolver, alAbrirProveedor, alAbrirFicha, alIrAlPlan, alIrADecision, alIrAlTiempo }: {
  fichaId: string; mensajeDe?: string; alVolver: () => void; alAbrirProveedor: (proveedorId: string, etapa?: ClaveDeEtapa) => void; alAbrirFicha: (fichaId: string) => void;
  alIrAlPlan: (destino: DestinoEnElPlan) => void; alIrADecision: (lugar: LugarDeDecision) => void; alIrAlTiempo: () => void;
}) {
  const { datos, codigo, recargar } = useConsulta<DetalleFicha>('ficha', { fichaId });
  const [focoEvidencia, setFocoEvidencia] = useState(0);
  const [foco360, setFoco360] = useState(0);
  const t = textos.ficha;
  // "Faltan 19 h 50 min" se vuelve a pedir al programa cada minuto: la pantalla no lleva su propio reloj.
  useEffect(() => { const r = setInterval(recargar, 60_000); return () => clearInterval(r); }, [recargar]);

  return (
    <>
      <div><button type="button" className="enlace" onClick={alVolver} data-prueba="volver">← {t.volver}</button></div>
      {codigo && <div className="franja franja-roja" role="alert"><span>{textoDeError(codigo)}</span></div>}
      {datos && (
        <div data-prueba="detalle-ficha" className="detalle">
          <div className="cabeza-ficha">
            <h1>{numeroDeFicha(datos.ficha.numero)}{datos.ficha.titulo ? ` · ${datos.ficha.titulo}` : ''}</h1>
            <span className={`marca ${COLOR[datos.ficha.estado] ?? ''}`} data-prueba="estado-ficha">{textos.estados[datos.ficha.estado]}</span>
          </div>
          <RecordatorioDeDecision fichaId={fichaId} alIr={alIrADecision} />
          {datos.rutina && (
            <p className="tenue sin-margen de-rutina" data-prueba="de-rutina">
              <Icono nombre="repetir" tamano={14} /> {textos.rutinas.enFicha(datos.rutina.titulo, dia(datos.rutina.fecha, datos))}
              {!datos.rutina.activa && ` · ${textos.rutinas.enFichaTerminada}`}
            </p>
          )}
          {datos.resultadoDeHoy !== null && (
            <p className="tenue sin-margen de-rutina" data-prueba="es-resultado">
              <Icono nombre="listo" tamano={14} /> {textos.resultados.enFicha(datos.resultadoDeHoy)}
            </p>
          )}
          {datos.bloques.length > 0 && (
            <p className="tenue sin-margen de-rutina" data-prueba="en-agenda">
              <Icono nombre="agenda" tamano={14} /> {textos.agenda.enFicha(datos.bloques.map((b) => `${dia(b.fecha, datos)}, ${b.inicio} – ${b.fin}`).join(' · '))}
            </p>
          )}
          {datos.ficha.cerradaEn && (
            <p className="tenue sin-margen" data-prueba="cierre">
              {t.cerrada(cuando(datos.ficha.cerradaEn, datos))}
              {datos.ficha.resultadoReal ? ` · ${datos.ficha.resultadoReal}` : ''}
              {datos.ficha.motivoCierre ? ` · ${datos.ficha.motivoCierre}` : ''}
            </p>
          )}
          {/* 5.3: al completar se propone marcar lograda la etapa del proveedor. Solo se propone: la decide Francisco en el expediente. */}
          {datos.ficha.estado === 'completada' && datos.proveedor && datos.etapa && !estaResuelta(datos.etapa.situacion) && (
            <div className="franja franja-azul" role="status" data-prueba="proponer-etapa">
              <div>
                <strong>{t.etapa.titulo(textos.proveedores.etapas.claves[datos.etapa.clave], datos.proveedor.nombre)}</strong>
                <p className="sin-margen">{t.etapa.ayuda}</p>
                <div className="botones">
                  <button type="button" className="boton boton-principal" data-prueba="proponer-etapa-ir"
                    onClick={() => alAbrirProveedor(datos.proveedor!.id, datos.etapa!.clave)}>{t.etapa.ir}</button>
                </div>
              </div>
            </div>
          )}
          <div className="dos-columnas">
            <div className="columna">
              <Acciones d={datos} alPedirEvidencia={() => setFocoEvidencia((n) => n + 1)} alPedirFolio={() => setFoco360((n) => n + 1)} />
              <Bloqueo d={datos} />
              <Solicitudes d={datos} {...(mensajeDe ? { mensajeDe } : {})} />
              <Tarea360 d={datos} pedirFoco={foco360} />
              <ProntoPago d={datos} />
              <Recordatorio d={datos} />
              <Definicion ficha={datos.ficha} />
              <TiempoDeLaFicha fichaId={fichaId} estado={datos.ficha.estado} alVerElDia={alIrAlTiempo} />
              <PuntajeDeLaFicha fichaId={fichaId} />
              <Vinculo d={datos} alAbrirProveedor={alAbrirProveedor} />
              <PerteneceA fichaId={fichaId} alIr={alIrAlPlan} />
              <DecisionesDeFicha fichaId={fichaId} alIr={alIrADecision} />
              <Dependencias d={datos} alAbrir={alAbrirFicha} />
              <Limite d={datos} />
              <Evidencias d={datos} pedirFoco={focoEvidencia} />
              <NotasDeFicha d={datos} />
            </div>
            <div className="columna">
              <Historial d={datos} />
              <section className="tarjeta" aria-labelledby="titulo-texto-original">
                <h2 id="titulo-texto-original">{t.textoOriginal}</h2>
                <p className="tenue">{datos.rutina ? textos.rutinas.evento.creadaPor(datos.rutina.titulo) : t.capturadaDesde(textos.origenes[datos.ficha.origen])} · {cuando(datos.ficha.creadaEn, datos)}</p>
                <p className="texto-original" data-prueba="texto-original">{datos.ficha.textoOriginal}</p>
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
