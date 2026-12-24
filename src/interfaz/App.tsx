import { BarreraDeErrores } from './BarreraDeErrores';
import { useEffect, useMemo, useState } from 'react';
import type { FiltroDeFichas } from '../dominio/filtros';
import type {
  Bandeja as DatosBandeja, CentroDeAvisos, ClaveDeEtapa, Diagnostico as DatosDeDiagnostico, EstadoDeRespaldos, Seguimiento as DatosDeSeguimiento,
} from '../compartido/tipos';
import { alCambiar, nuevoId, ordenar, useConsulta } from './api';
import { Burbuja } from './burbuja/Burbuja';
import { Icono } from './componentes/Iconos';
import { Tostadas } from './componentes/Tostadas';
import { RelojDelMarco } from './componentes/RelojDelMarco';
import { Notas } from './pantallas/Notas';
import { Agenda } from './pantallas/Agenda';
import { CapturaRapida } from './captura/CapturaRapida';
import { atajoLegible, type Configuracion as Ajustes } from '../dominio/configuracion';
import { SECCIONES_DEL_MENU, seccionesVisibles, type ParteDeUso } from '../dominio/uso';
import { AyudaDeAtajos, type Atajo } from './componentes/AyudaDeAtajos';
import { Buscador, type Accion } from './componentes/Buscador';
import { escribiendo } from './formato';
import { Bitacora } from './pantallas/Bitacora';
import { CierreDelDia } from './pantallas/CierreDelDia';
import { Credito } from './pantallas/Credito';
import { Piloto } from './pantallas/Piloto';
import { Plan, type LugarDelPlan } from './pantallas/Plan';
import { Rendimiento, type LugarDeRendimiento } from './pantallas/Rendimiento';
import { useTema } from './tema';
import { Avisos } from './pantallas/Avisos';
import { Bandeja } from './pantallas/Bandeja';
import { Configuracion } from './pantallas/Configuracion';
import { DetalleDeFicha } from './pantallas/DetalleDeFicha';
import { Diagnostico } from './pantallas/Diagnostico';
import { Expediente } from './pantallas/Expediente';
import { Fichas, type OrdenDeFichas } from './pantallas/Fichas';
import { Hoy } from './pantallas/Hoy';
import { Proveedores } from './pantallas/Proveedores';
import { Rescate } from './pantallas/Rescate';
import { Seguimiento, type VistaDeSeguimiento } from './pantallas/Seguimiento';
import { textos } from './textos';

/** Las pantallas del menu, en su orden. Alt + 1 abre la primera, Alt + 2 la segunda... */
// El orden fija Alt + 1 … Alt + 9. Notas llego despues: va con Alt + N para no mover los numeros ya aprendidos.
// Seguimiento (H02.8) tambien llego despues: Alt + S. Agenda (H03.4): Alt + A.
// La lista vive en dominio/uso.ts (H10.5): con ella se anota qué se usa y se decide qué enseñar en el menú.
const MENU = SECCIONES_DEL_MENU;
type Seccion = (typeof MENU)[number] | 'rescate' | 'cierre';
const teclaDe = (i: number): string => (MENU[i] === 'notas' ? 'Alt + N' : MENU[i] === 'seguimiento' ? 'Alt + S' : MENU[i] === 'agenda' ? 'Alt + A' : MENU[i] === 'credito' ? 'Alt + C' : MENU[i] === 'piloto' ? 'Alt + P' : MENU[i] === 'plan' ? 'Alt + O' : MENU[i] === 'rendimiento' ? 'Alt + R' : `Alt + ${i + 1}`);
export type Vista =
  | { nombre: Seccion; seguimiento?: VistaDeSeguimiento; plan?: LugarDelPlan; rendimiento?: LugarDeRendimiento }
  | { nombre: 'ficha'; fichaId: string; desde: Vista; mensajeDe?: string }
  | { nombre: 'proveedor'; proveedorId: string; etapa?: ClaveDeEtapa; desde?: Vista };

const INICIO: Vista = { nombre: 'hoy' };
/** Que boton del menu se marca: el expediente pertenece a Proveedores; una ficha, a la pantalla de donde se abrio. */
const seccionDe = (v: Vista): Seccion => (v.nombre === 'proveedor' ? (v.desde ? seccionDe(v.desde) : 'proveedores') : v.nombre === 'ficha' ? seccionDe(v.desde) : v.nombre);

/** Tras restaurar (sobre todo en otra computadora): dice si aquí falta algo para que AXIOM siga respaldando (H10.2). */
function FaltaParaRespaldar() {
  const e = useConsulta<EstadoDeRespaldos>('respaldos').datos;
  const sinCarpeta = !e?.carpeta || !e.carpetaExiste;
  if (!e || (e.hayFrase && !sinCarpeta)) return null;
  return <strong data-prueba="franja-restauracion-falta"> {textos.rescate.faltaAqui(sinCarpeta, !e.hayFrase)}</strong>;
}

/** La misma pagina sirve a las dos ventanas: la principal y la de captura rapida (#captura). */
export function App() {
  useTema();
  if (window.location.hash === '#burbuja') return <Burbuja />;
  return window.location.hash === '#captura' ? <CapturaRapida /> : <Principal />;
}

function Principal() {
  const [vista, setVista] = useState<Vista>(INICIO);
  // H03.9: el filtro de cada lista sigue puesto mientras el programa esté abierto (al abrir una ficha y volver, al cambiar de pantalla).
  const [filtros, setFiltros] = useState<{ abiertas: FiltroDeFichas; cerradas: FiltroDeFichas }>({ abiertas: {}, cerradas: {} });
  // H05.4: el orden de Pendientes (por fecha o por puntaje) también sigue puesto mientras el programa esté abierto.
  const [ordenDePendientes, setOrdenDePendientes] = useState<OrdenDeFichas>('fecha');

  useEffect(() => alCambiar((c) => {
    const id = c.fichas[0];
    if (c.vistas.includes('ir:ficha') && id) {
      setVista((actual) => ({ nombre: 'ficha', fichaId: id, desde: actual.nombre === 'ficha' ? actual.desde : actual }));
    }
    if (c.vistas.includes('ir:avisos')) setVista({ nombre: 'avisos' });
    if (c.vistas.includes('ir:hoy')) setVista({ nombre: 'hoy' });
    if (c.vistas.includes('ir:bandeja')) setVista({ nombre: 'bandeja' });
    if (c.vistas.includes('ir:notas')) setVista({ nombre: 'notas' });
    if (c.vistas.includes('ir:agenda')) setVista({ nombre: 'agenda' });
    if (c.vistas.includes('ir:cierre')) setVista({ nombre: 'cierre' });
  }), []);

  const seccion: Seccion = vista.nombre === 'ficha' ? seccionDe(vista.desde) : seccionDe(vista);
  const bandeja = useConsulta<DatosBandeja>('bandeja');
  const avisos = useConsulta<CentroDeAvisos>('avisos');
  const seguimiento = useConsulta<DatosDeSeguimiento>('seguimiento');
  // Estado de la base y de la ultima restauracion (14.3, 17.4): se dice arriba de todas las pantallas.
  const diag = useConsulta<DatosDeDiagnostico>('diagnostico').datos;
  const [avisoVisto, setAvisoVisto] = useState(false);
  // H10.5: se anota qué pantalla se abre (una vez por día, en esta computadora) y el menú no enseña las que Francisco ocultó.
  const parteAbierta: ParteDeUso | null = seccion === 'rescate' ? null : seccion;
  const pestanaAbierta: ParteDeUso | null = vista.nombre === 'plan' ? `plan:${vista.plan?.pestana ?? 'objetivos'}`
    : vista.nombre === 'rendimiento' ? `rendimiento:${vista.rendimiento?.pestana ?? 'indicadores'}` : null;
  useEffect(() => { if (parteAbierta) void ordenar('anotarUso', nuevoId(), { parte: parteAbierta }); }, [parteAbierta]);
  useEffect(() => { if (pestanaAbierta) void ordenar('anotarUso', nuevoId(), { parte: pestanaAbierta }); }, [pestanaAbierta]);
  // AXIOM suele quedarse abierto días enteros en la misma pantalla: al volver a la ventana se anota otra vez (el programa ya sabe si hoy estaba anotada).
  useEffect(() => {
    const alVolver = (): void => {
      if (document.visibilityState !== 'visible') return;
      if (parteAbierta) void ordenar('anotarUso', nuevoId(), { parte: parteAbierta });
      if (pestanaAbierta) void ordenar('anotarUso', nuevoId(), { parte: pestanaAbierta });
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => { window.removeEventListener('focus', alVolver); document.removeEventListener('visibilitychange', alVolver); };
  }, [parteAbierta, pestanaAbierta]);
  const ocultas = useConsulta<Ajustes>('configuracion').datos?.menu.ocultas ?? [];
  const enElMenu = new Set<string>(seccionesVisibles(ocultas, seccion === 'cierre' ? 'hoy' : seccion));
  const sinLectura = diag?.base === 'danada' && !diag.soloLectura;
  useEffect(() => { if (sinLectura) setVista({ nombre: 'rescate' }); }, [sinLectura]);

  // Teclado (ideas de los programas que se manejan sin raton): Alt + numero cambia de pantalla,
  // C captura, ? o F1 muestran los atajos. Las letras solas no actuan mientras se escribe en un campo.
  const [verAtajos, setVerAtajos] = useState(false);
  useEffect(() => {
    const tecla = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey) return;
      if (e.altKey) {
        // Alt + numeros del teclado numerico es como se escribe ñ o @ en algunos teclados: no es un atajo.
        if (e.code.startsWith('Numpad')) return;
        if (e.key.toLowerCase() === 'n' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'notas' }); return; }
        if (e.key.toLowerCase() === 's' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'seguimiento' }); return; }
        if (e.key.toLowerCase() === 'a' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'agenda' }); return; }
        if (e.key.toLowerCase() === 'c' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'credito' }); return; }
        if (e.key.toLowerCase() === 'p' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'piloto' }); return; }
        if (e.key.toLowerCase() === 'o' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'plan' }); return; }
        if (e.key.toLowerCase() === 'r' && !sinLectura) { e.preventDefault(); setVista({ nombre: 'rendimiento' }); return; }
        const destino = MENU[Number(e.key) - 1];
        if (destino && /^[1-9]$/.test(e.key) && !sinLectura) { e.preventDefault(); setVista({ nombre: destino }); }
        return;
      }
      if (e.key === 'F1') { e.preventDefault(); setVerAtajos(true); return; }
      if (escribiendo(e)) return;
      if (e.key === '?') { e.preventDefault(); setVerAtajos(true); }
      if (e.key.toLowerCase() === 'c' && !e.shiftKey) { e.preventDefault(); void ordenar('abrirCaptura', nuevoId()); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [sinLectura]);
  const acciones = useMemo<Accion[]>(() => [
    ...MENU.map((nombre, i) => ({ id: nombre, texto: textos.paleta.irA(textos.nav[nombre]), atajo: teclaDe(i), hacer: () => setVista({ nombre }) })),
    { id: 'tiempo', texto: textos.paleta.irA(`${textos.rendimiento.titulo} · ${textos.rendimiento.pestanas.tiempo}`), hacer: () => setVista({ nombre: 'rendimiento', rendimiento: { pestana: 'tiempo' } }) },
    { id: 'capturar', texto: textos.paleta.capturar, atajo: 'C', hacer: () => { void ordenar('abrirCaptura', nuevoId()); } },
    { id: 'atajos', texto: textos.paleta.atajos, atajo: '?', hacer: () => setVerAtajos(true) },
  ], []);
  const atajos: Atajo[] = [
    { teclas: 'Ctrl + K  ·  /', que: textos.atajos.lista.buscar },
    { teclas: 'C', que: textos.atajos.lista.capturar },
    ...(diag?.atajoListo ? [{ teclas: atajoLegible(diag.atajo), que: textos.atajos.lista.capturarGlobal }] : []),
    ...MENU.map((nombre, i) => ({ teclas: teclaDe(i), que: textos.paleta.irA(textos.nav[nombre]) })),
    { teclas: textos.atajos.teclasBandeja, que: textos.atajos.lista.bandeja },
    { teclas: '?  ·  F1', que: textos.atajos.lista.ayuda },
    { teclas: 'Esc', que: textos.atajos.lista.cerrar },
  ];
  /** mensajeDe: abre la ficha con el mensaje sugerido de esa solicitud ya a la vista. */
  const abrirFicha = (fichaId: string, mensajeDe?: string): void =>
    setVista((actual) => ({ nombre: 'ficha', fichaId, desde: actual.nombre === 'ficha' ? actual.desde : actual, ...(mensajeDe ? { mensajeDe } : {}) }));
  const abrirProveedor = (proveedorId: string, etapa?: ClaveDeEtapa): void => setVista({ nombre: 'proveedor', proveedorId, ...(etapa ? { etapa } : {}) });
  /** Como abrirProveedor, pero «Volver» regresa a la pantalla desde la que se abrió (Rendimiento) y no al catálogo. */
  const abrirProveedorYVolver = (proveedorId: string, etapa?: ClaveDeEtapa): void =>
    setVista((actual) => ({ nombre: 'proveedor', proveedorId, ...(etapa ? { etapa } : {}), desde: actual }));
  const boton = (nombre: Seccion, texto: string, cuenta?: number) => enElMenu.has(nombre) && (
    <button type="button" className="lateral-boton" data-prueba={`nav-${nombre}`}
      aria-current={(seccion === 'cierre' ? 'hoy' : seccion) === nombre ? 'page' : undefined} onClick={() => setVista({ nombre })}>
      <Icono nombre={nombre === 'rescate' ? 'diagnostico' : nombre} />
      <span className="lateral-texto">{texto}</span>
      {cuenta !== undefined && cuenta > 0 && <span className="lateral-cuenta" data-prueba={`cuenta-${nombre}`}>{cuenta}</span>}
    </button>
  );
  return (
    <div className="aplicacion">
      <aside className="lateral">
        <div className="lateral-marca">
          <span className="barra-nombre">{textos.programa}</span>
        </div>
        <nav aria-label={textos.nav.principal}>
          {boton('hoy', textos.nav.hoy)}
          {boton('avisos', textos.nav.avisos, avisos.datos?.avisos.length)}
          {boton('bandeja', textos.nav.bandeja, bandeja.datos?.fichas.length)}
          {/* El numero es lo vencido: lo que abre la pantalla al entrar (cada contador abre exactamente sus fichas). */}
          {boton('seguimiento', textos.nav.seguimiento, seguimiento.datos?.cuentas.vencido)}
          {boton('abiertas', textos.nav.abiertas)}
          {boton('agenda', textos.nav.agenda)}
          {boton('credito', textos.nav.credito)}
          {boton('plan', textos.nav.plan)}
          {boton('rendimiento', textos.nav.rendimiento)}
          {boton('cerradas', textos.nav.cerradas)}
          {boton('notas', textos.nav.notas)}
          {boton('proveedores', textos.nav.proveedores)}
          {boton('bitacora', textos.nav.bitacora)}
          {boton('configuracion', textos.nav.configuracion)}
          {boton('diagnostico', textos.nav.diagnostico)}
          {boton('piloto', textos.nav.piloto)}
        </nav>
        <RelojDelMarco alIr={() => setVista({ nombre: 'rendimiento', rendimiento: { pestana: 'tiempo' } })} />
        <button type="button" className="lateral-capturar" data-prueba="nav-capturar"
          onClick={() => void ordenar('abrirCaptura', nuevoId())}>
          {textos.nav.capturar}
        </button>
        <button type="button" className="lateral-ayuda" data-prueba="nav-atajos" onClick={() => setVerAtajos(true)}>
          <kbd>?</kbd>{textos.atajos.titulo}
        </button>
      </aside>
      <main className="principal">
        <div className="contenido">
          {diag?.base === 'danada' && vista.nombre !== 'rescate' && (
            <div className="franja franja-roja" role="alert" data-prueba="franja-base">
              <span><strong>{textos.rescate.franja}</strong> {diag.soloLectura ? textos.rescate.franjaLectura : textos.rescate.franjaSinLectura}</span>
              <button type="button" className="boton" data-prueba="franja-base-boton" onClick={() => setVista({ nombre: 'rescate' })}>{textos.rescate.boton}</button>
            </div>
          )}
          {diag?.base === 'mas_nueva' && <div className="franja franja-roja" role="alert" data-prueba="franja-base"><span>{textos.rescate.masNueva}</span></div>}
          {diag?.restauracion && !avisoVisto && (
            <div className={`franja ${diag.restauracion === 'aplicada' ? 'franja-verde' : 'franja-roja'}`} role="status" data-prueba="franja-restauracion">
              <span>{diag.restauracion === 'aplicada' ? textos.rescate.restaurado : textos.rescate.noRestaurado}{diag.restauracion === 'aplicada' && <FaltaParaRespaldar />}</span>
              {diag.restauracion === 'aplicada' && <button type="button" className="boton" data-prueba="franja-restauracion-respaldos" onClick={() => setVista({ nombre: 'configuracion' })}>{textos.rescate.irARespaldos}</button>}
              <button type="button" className="boton" data-prueba="franja-restauracion-cerrar" onClick={() => setAvisoVisto(true)}>{textos.rescate.entendido}</button>
            </div>
          )}
          {vista.nombre !== 'rescate' && <Buscador alAbrir={abrirFicha} acciones={acciones} />}
          <BarreraDeErrores key={vista.nombre}>
          {vista.nombre === 'rescate' && <Rescate soloLectura={diag?.soloLectura ?? false} />}
          {vista.nombre === 'hoy' && <Hoy alAbrir={abrirFicha} alIr={(nombre) => setVista({ nombre })} alVerSeguimiento={(pestana) => setVista({ nombre: 'seguimiento', seguimiento: { pestana } })} />}
          {vista.nombre === 'seguimiento' && (
            <Seguimiento alAbrir={abrirFicha} vista={vista.seguimiento ?? {}} alCambiar={(seguimiento) => setVista({ nombre: 'seguimiento', seguimiento })} />
          )}
          {vista.nombre === 'avisos' && <Avisos alAbrir={abrirFicha} />}
          {vista.nombre === 'bandeja' && <Bandeja alAbrir={abrirFicha} />}
          {(vista.nombre === 'abiertas' || vista.nombre === 'cerradas') && <Fichas grupo={vista.nombre} filtro={filtros[vista.nombre]} alFiltrar={(f) => setFiltros((x) => ({ ...x, [vista.nombre]: f }))} alAbrir={abrirFicha}
            {...(vista.nombre === 'abiertas' ? { orden: ordenDePendientes, alOrdenar: setOrdenDePendientes } : {})} />}
          {vista.nombre === 'proveedores' && <Proveedores alAbrir={abrirProveedor} />}
          {vista.nombre === 'proveedor' && <Expediente key={vista.proveedorId} proveedorId={vista.proveedorId} etapa={vista.etapa ?? null} volverA={vista.desde ? textos.rendimiento.titulo : undefined} alVolver={() => setVista(vista.desde ?? { nombre: 'proveedores' })} alAbrir={abrirProveedor} alAbrirFicha={abrirFicha} />}
          {vista.nombre === 'notas' && <Notas alAbrir={abrirFicha} />}
          {vista.nombre === 'agenda' && <Agenda alAbrir={abrirFicha} />}
          {vista.nombre === 'credito' && <Credito />}
          {vista.nombre === 'piloto' && <Piloto />}
          {vista.nombre === 'plan' && <Plan lugar={vista.plan ?? {}} alCambiar={(plan) => setVista({ nombre: 'plan', plan })} alIr={(nombre) => setVista({ nombre })} alAbrir={abrirFicha} />}
          {vista.nombre === 'rendimiento' && <Rendimiento lugar={vista.rendimiento ?? {}} alCambiar={(rendimiento) => setVista({ nombre: 'rendimiento', rendimiento })} alAbrir={abrirFicha} alAbrirProveedor={abrirProveedorYVolver} />}
          {vista.nombre === 'cierre' && <CierreDelDia alAbrir={abrirFicha} alVolver={() => setVista({ nombre: 'hoy' })} />}
          {vista.nombre === 'bitacora' && <Bitacora alAbrir={abrirFicha} />}
          {vista.nombre === 'configuracion' && <Configuracion />}
          {vista.nombre === 'diagnostico' && <Diagnostico />}
          {vista.nombre === 'ficha' && <DetalleDeFicha key={vista.fichaId} fichaId={vista.fichaId} {...(vista.mensajeDe ? { mensajeDe: vista.mensajeDe } : {})} alVolver={() => setVista(vista.desde)} alAbrirProveedor={abrirProveedor} alAbrirFicha={abrirFicha}
            alIrAlPlan={(d) => setVista({ nombre: 'plan', plan: d.tipo === 'proyecto' ? { pestana: 'proyectos', proyectoId: d.id } : { pestana: 'objetivos', objetivoId: d.objetivoId ?? d.id } })}
            alIrADecision={(lugar) => setVista({ nombre: 'plan', plan: { pestana: 'decisiones', ...lugar } })}
            alIrAlTiempo={() => setVista({ nombre: 'rendimiento', rendimiento: { pestana: 'tiempo' } })} />}
          </BarreraDeErrores>
        </div>
      </main>
      <Tostadas />
      {verAtajos && <AyudaDeAtajos atajos={atajos} alCerrar={() => setVerAtajos(false)} />}
    </div>
  );
}
