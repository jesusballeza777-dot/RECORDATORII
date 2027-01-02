// El estado que comparten las pantallas: datos leídos de la base, reloj, navegación y el mensaje de confirmación.
// Las pantallas nunca escriben por su cuenta: piden una orden aquí y aquí se llama a la única puerta de escritura.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, BackHandler } from "react-native";
import { horaLocal, hoyLocal } from "../dominio/fechas";
import { ErrorDeAxiom, esErrorDeAxiom, type Aviso, type Base } from "../datos/base";
import { ejecutar, type Orden, type Resultado } from "../datos/ordenes";
import { avisosVigentes, guardarAjuste, leer, leerAjustes, type Ajustes, type Todo } from "../datos/consultas";
import { exportar, restaurar as restaurarBase, type Contenido } from "../datos/respaldo";
import { conciliarAvisos, alTocarAviso, estadoDeRecordatorios } from "../nativo/avisos";
import type { EstadoDeRecordatorios } from "../datos/conciliar";
import { cambioDelCompanero, type EstadoDelCompanero } from "../nucleo/companero";
import { ID_DE_REPASO } from "../nucleo/recordatorios";
import { ID_DE_PULSO } from "../nucleo/pulsos";
import { esEnlaceDeDictar, fotoDeWidget } from "../nucleo/widget";
import { dejarFoto } from "../nativo/widgets";
import { alAbrirConEnlace } from "../nativo/enlaces";
import { alRecibirCompartido } from "../nativo/compartido";
import type { Compartido } from "../nucleo/compartido";
import type { Propuesta } from "../nucleo/guardian";
import { aprobar as aprobarEnLaBase, deshacerAprobada, rechazar as rechazarEnLaBase, type Aprobacion, type OrdenConClave } from "../datos/aprobar";
import { claudeListo, preguntar as preguntarEnLaBase, type Contestado } from "../datos/platica";
import { hayInternetEnEstaInstalacion, llamarAClaude } from "../nativo/claude";
import { leerClaveDeRespaldo, leerLlaveDeClaude } from "../nativo/secreto";
import { sonar } from "../nativo/sonidos";
import { objetivoDe, textoDePremio } from "../nucleo/catalogo";
import type { EstadoDeCuidado } from "../nucleo/cuidado";
import { mensajeAlCumplir, type MensajeDelCompanero } from "../nucleo/mensajes";
import { companeroDe, cuidadoDe } from "./companero";
import type { GestoPedido, TipoDeGesto } from "./gestos";
import type { Ritmo } from "../nucleo/habitos";
import type { ClaveDeJuego } from "../nucleo/juegos";
import type { Periodo } from "../nucleo/reporte";
import type { PapelElegido } from "../nativo/papeles";
import { ahora as leerReloj, nuevaClave, zonaDelTelefono } from "../nativo/reloj";
import { VERSION_DE_AXIOM, type Marco } from "../nucleo/textos";
import { nombreDeCarpeta, TEXTO_DE_FALLO, tocaRespaldar } from "../nucleo/respaldoAuto";
import { gestoAlLlegar, gestoDeOrden } from "../nucleo/gestos";
import { respaldarSolo, type RespaldoSolo } from "./respaldoSolo";

// La barra de abajo desde la 0.12.0: cuatro lugares y el micrófono al centro. Cada lugar tiene sus secciones a la vista
// (nada queda escondido en el engrane): Plan junta Agenda, Metas y Hábitos; Biblioteca, los papeles, las notas y lo que
// Nemi recuerda; Progreso, el tablero, los logros y el avance. Al centro se guarda por voz o se platica con el compañero.
export const PESTANAS = ["Hoy", "Plan", "Voz", "Biblioteca", "Progreso"] as const;
export type Pestana = (typeof PESTANAS)[number];
export const SECCIONES = {
  Plan: ["Agenda", "Metas", "Hábitos"],
  Voz: ["Guardar", "Platicar"],
  Biblioteca: ["Papeles", "Notas", "Recuerdos"],
  Progreso: ["Tablero", "Logros", "Avance"],
} as const;
export type PestanaConSecciones = keyof typeof SECCIONES;
export type Seccion = (typeof SECCIONES)[PestanaConSecciones][number];
export type SeccionElegida = { [P in PestanaConSecciones]: (typeof SECCIONES)[P][number] };

export type Vista =
  | { tipo: "ficha"; id: string }
  | { tipo: "meta"; id: string }
  | { tipo: "nueva"; meta?: string | null; titulo?: string }
  | { tipo: "ajustes" }
  | { tipo: "buscar" }
  | { tipo: "canceladas" }
  | { tipo: "respaldo" }
  | { tipo: "diagnostico" }
  | { tipo: "widgets" }
  /** «Haz que tus avisos lleguen». `llego` = se abrió tocando el aviso de prueba. */
  | { tipo: "llegada"; llego?: boolean }
  | { tipo: "habitos" }
  | { tipo: "habito"; id: string }
  | { tipo: "habito_nuevo"; inicial?: HabitoInicial }
  | { tipo: "meta_nueva"; inicial?: MetaInicial }
  | { tipo: "notas" }
  | { tipo: "aprendido" }
  | { tipo: "companero" }
  | { tipo: "elegir_companero" }
  | { tipo: "juegos" }
  | { tipo: "juego"; cual: ClaveDeJuego }
  | { tipo: "objetivos" }
  | { tipo: "objetivo"; clave: string }
  | { tipo: "repaso" }
  | { tipo: "avance" }
  | { tipo: "reporte"; periodo?: Periodo; atras?: number }
  | { tipo: "papel"; id: string; pagina?: number | null }
  /** `foto`: la foto ya tomada desde el micrófono (0.13.0). */
  | { tipo: "papel_nuevo"; foto?: Extract<PapelElegido, { ok: true; clase: "pdf" | "foto" }> }
  | { tipo: "actividad" }
  | { tipo: "claude" }
  | { tipo: "funciones" }
  /** Pantalla interna con todos los colores y piezas. Solo se ofrece en la variante de desarrollo y en la vista previa. */
  | { tipo: "muestrario" };

/** Lo que ya se sabe de una meta nueva cuando se dictó. Lo que faltó llega en null y se pregunta en el formulario. */
export interface MetaInicial {
  nombre: string;
  unidad: string | null;
  fin: number | null;
  corte: string | null;
  anioSupuesto: boolean;
}

/** Lo que ya se sabe de un hábito nuevo cuando se dictó: el formulario se abre con eso puesto. */
export interface HabitoInicial {
  nombre: string;
  ritmo: Ritmo;
  veces: number;
  hora: string | null;
  dosHoras: string[] | null;
  /** Días de la semana que se dijeron (1 = lunes). */
  dias?: number[] | null;
  origen: "voz" | "teclado";
}

export interface Mensaje {
  texto: string;
  tono: "ok" | "alerta" | "error";
  /** Acción de un toque junto al mensaje, por ejemplo «Deshacer». */
  accion?: { t: string; fn: () => void };
  /** No se retira solo: se queda hasta que la persona lo cierra (para deshacer algo grande sin prisa). */
  fijo?: boolean;
}

export interface Festejo {
  nivel: number;
  /** true si además cambió de forma (de cría a joven, de joven a grande). */
  crecio: boolean;
}

/** Lo que el compañero flotante está diciendo. */
export interface Dicho {
  mensaje: MensajeDelCompanero;
  /** true si lo dijo porque se acaba de cumplir algo (se retira más pronto). */
  alCumplir: boolean;
}

export type Intento = { ok: true; r: Resultado } | { ok: false; error: ErrorDeAxiom };

export interface Axiom extends Marco {
  base: Base;
  datos: Todo;
  avisos: Record<string, Aviso>;
  ajustes: Ajustes;
  /** Cómo quedaron los avisos de hábitos la última vez que se le preguntó al teléfono. */
  recordatorios: EstadoDeRecordatorios | null;
  /** El compañero, calculado con lo guardado: energía, nivel, ánimo y premios. */
  companero: EstadoDelCompanero;
  /** Lo que se acaba de ganar y todavía no se ha visto: subir de nivel o crecer. */
  festejo: Festejo | null;
  cerrarFestejo(): void;
  /** Cómo está de cuidado: sus cuatro barras, lo que necesita y los premios guardados (nucleo/cuidado.ts). */
  cuidado: EstadoDeCuidado;
  /** Cuántas veces se ha abierto la app en este teléfono: con eso rota lo que el compañero dice. */
  turno: number;
  /** El globo del compañero flotante: abierto o cerrado. */
  globo: boolean;
  /** Lo que dijo al cumplirse algo; null = dice el mensaje del turno. */
  dicho: Dicho | null;
  /** Abre o cierra el globo. Al cerrarlo, lo dicho al cumplir se olvida. */
  hablar(abierto: boolean): void;
  /** El gesto que hace ahora (saluda, come, festeja, bosteza). */
  gesto: GestoPedido | null;
  gesticular(tipo: TipoDeGesto): void;
  pestana: Pestana;
  ir(p: Pestana): void;
  /** La sección abierta de cada lugar de la barra (Plan: Agenda, Metas o Hábitos…). */
  seccion: SeccionElegida;
  /** Va a un lugar de la barra y a una de sus secciones. */
  irA<P extends PestanaConSecciones>(p: P, s: SeccionElegida[P]): void;
  /** Abre la plática con el compañero; con `frase`, la pregunta de una vez. */
  platicar(frase?: string): void;
  /** Lo que la plática debe preguntar en cuanto se abra (se consume una sola vez). */
  encargo: { frase: string; n: number } | null;
  /** true = se llegó desde el widget «Dictar»: la pantalla de voz debe empezar a escuchar (y avisar con `atenderDictado`). */
  porDictar: boolean;
  atenderDictado(): void;
  /** Lo que otra app compartió con Nemi y todavía no se atiende (0.15.0). La pantalla de voz lo lleva a revisión. */
  compartido: Compartido | null;
  atenderCompartido(): void;
  /** true = en esta instalación Claude está encendido, con llave y con permiso. */
  claudeListo: boolean;
  /** false = esta instalación se compiló sin permiso de internet: Claude no se puede encender aquí. */
  hayInternet: boolean;
  /** Le pregunta al compañero. Nunca falla: si Claude no puede, contestan las reglas. */
  preguntar(frase: string, clave: string, alAvance?: (texto: string) => void): Promise<Contestado>;
  /** La persona dijo que sí a una propuesta del asistente. Se guarda por la puerta de siempre. */
  aprobar(p: Propuesta): Aprobacion;
  rechazar(p: Propuesta): void;
  /** Deshace algo que se aprobó. */
  deshacerPropuesta(id: string, resumen: string, ordenes: readonly OrdenConClave[]): boolean;
  vista: Vista | null;
  abrir(v: Vista): void;
  cerrar(): void;
  mensaje: Mensaje | null;
  decir(m: Mensaje | null): void;
  refrescar(): void;
  /** Aplica una orden y devuelve el resultado o el error, sin mostrar nada. */
  intentar(o: Orden, clave?: string): Intento;
  /** Aplica una orden; si falla, lo dice en pantalla y devuelve null. */
  orden(o: Orden, clave?: string): Resultado | null;
  ajustar<K extends keyof Ajustes>(clave: K, valor: Ajustes[K]): void;
  conciliar(): void;
  /** Todo lo guardado, para hacer un respaldo. Solo lee. */
  exportar(): Contenido;
  /** Crea ahora el respaldo automático en la carpeta elegida (0.13.0). Devuelve el nombre del archivo o por qué no se pudo. */
  respaldarSolo(): Promise<RespaldoSolo>;
  /** Reemplaza lo guardado por un respaldo. Devuelve lo que había, por si se quiere deshacer; o el motivo si no se pudo. */
  restaurar(c: Contenido): { ok: true; previo: Contenido } | { ok: false; error: string };
}

const Contexto = createContext<Axiom | null>(null);

export function useAxiom(): Axiom {
  const a = useContext(Contexto);
  if (!a) throw new Error("Falta el proveedor de Nemi");
  return a;
}

/** Una clave que no cambia mientras el formulario siga abierto: reintentar no repite el efecto. */
export function useClave(): [string, () => void] {
  const [clave, poner] = useState(nuevaClave);
  return [clave, useCallback(() => poner(nuevaClave()), [])];
}

const leerTodo = (base: Base) => ({ datos: leer(base), avisos: avisosVigentes(base), ajustes: leerAjustes(base) });

export function Proveedor({ base, vistaInicial, children }: { base: Base; vistaInicial?: Vista; children: ReactNode }) {
  const [estado, ponerEstado] = useState(() => leerTodo(base));
  const [reloj, ponerReloj] = useState(() => ({ ahora: leerReloj(), zona: zonaDelTelefono() }));
  const [pestana, ponerPestana] = useState<Pestana>("Hoy");
  const [seccion, ponerSeccion] = useState<SeccionElegida>({ Plan: "Agenda", Voz: "Guardar", Biblioteca: "Papeles", Progreso: "Tablero" });
  const [encargo, ponerEncargo] = useState<{ frase: string; n: number } | null>(null);
  const [porDictar, ponerPorDictar] = useState(false);
  const atenderDictado = useCallback(() => ponerPorDictar(false), []);
  const [compartido, ponerCompartido] = useState<Compartido | null>(null);
  const atenderCompartido = useCallback(() => ponerCompartido(null), []);
  const [vistas, ponerVistas] = useState<Vista[]>(() => (vistaInicial ? [vistaInicial] : []));
  const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
  const [recordatorios, ponerRecordatorios] = useState<EstadoDeRecordatorios | null>(null);
  const [festejo, ponerFestejo] = useState<Festejo | null>(null);
  const cerrarFestejo = useCallback(() => ponerFestejo(null), []);
  const [turno, ponerTurno] = useState(() => leerAjustes(base).turno);
  const [globo, ponerGlobo] = useState(false);
  const [dicho, ponerDicho] = useState<Dicho | null>(null);
  const [gesto, ponerGesto] = useState<GestoPedido | null>(null);
  const gesticular = useCallback((tipo: TipoDeGesto) => ponerGesto((g) => ({ tipo, n: (g?.n ?? 0) + 1 })), []);
  const hablar = useCallback((abierto: boolean) => {
    ponerGlobo(abierto);
    if (!abierto) ponerDicho(null);
  }, []);
  // El globo es de la pantalla donde apareció: al pasar a otra se cierra, para no tapar un formulario. El festejo por
  // cumplir algo sí acompaña (dura poco y trae el premio recién ganado).
  const lugarDelGlobo = `${pestana}|${vistas.length}|${vistas[vistas.length - 1]?.tipo ?? ""}`;
  const lugarPrevio = useRef(lugarDelGlobo);
  const festejando = !!dicho?.alCumplir;
  useEffect(() => {
    if (lugarPrevio.current === lugarDelGlobo) return;
    lugarPrevio.current = lugarDelGlobo;
    if (!festejando) ponerGlobo(false);
  }, [lugarDelGlobo, festejando]);
  const reloj0 = useRef(reloj);
  /** Cuántas cosas se han cumplido en esta sesión: rota la frase de festejo. */
  const cuenta = useRef(0);

  const refrescar = useCallback(() => {
    ponerEstado(leerTodo(base));
    ponerReloj({ ahora: leerReloj(), zona: zonaDelTelefono() });
  }, [base]);

  const conciliar = useCallback(() => {
    void conciliarAvisos(base).then(() => {
      ponerRecordatorios(estadoDeRecordatorios());
      refrescar();
    });
  }, [base, refrescar]);

  const decir = useCallback((m: Mensaje | null) => ponerMensaje(m), []);
  const ir = useCallback((p: Pestana) => {
    ponerVistas([]);
    ponerPestana(p);
  }, []);
  const irA = useCallback(<P extends PestanaConSecciones>(p: P, sec: SeccionElegida[P]) => {
    ponerVistas([]);
    ponerPestana(p);
    ponerSeccion((s) => ({ ...s, [p]: sec }));
  }, []);
  const platicar = useCallback(
    (frase?: string) => {
      if (frase) ponerEncargo((e) => ({ frase, n: (e?.n ?? 0) + 1 }));
      irA("Voz", "Platicar");
    },
    [irA],
  );
  const abrir = useCallback((v: Vista) => ponerVistas((pila) => [...pila, v]), []);
  const cerrar = useCallback(() => ponerVistas((pila) => pila.slice(0, -1)), []);

  const intentar = useCallback(
    (o: Orden, clave?: string): Intento => {
      try {
        // Marcar un hábito o completar un pendiente le da energía al compañero: se compara antes y después para festejar.
        const premia = o.tipo === "marcar" || o.tipo === "cerrar";
        const medir = () => companeroDe(leer(base), zonaDelTelefono(), hoyLocal(leerReloj(), zonaDelTelefono()));
        const antes = premia ? medir() : null;
        const r = ejecutar(base, clave ?? nuevaClave(), o, leerReloj());
        if (antes && !r.repetida && !r.sinCambios) {
          const despues = medir();
          const cambio = cambioDelCompanero(antes, despues);
          if (cambio.subio) ponerFestejo({ nivel: despues.nivel, crecio: cambio.crecio });
          const ajustes = leerAjustes(base);
          if (despues.energia > antes.energia && ajustes.sonidos) sonar(cambio.subio ? "nivel" : "premio");
          // El compañero lo festeja con un brinco y una frase corta (el dueño pidió un mensaje «al cumplir algo»).
          if (despues.energia > antes.energia && ajustes.companero) {
            const habito = o.tipo === "marcar" ? leer(base).habitos.find((h) => h.id === o.habito) : null;
            const premio = habito ? textoDePremio(objetivoDe(habito)) : "+1 chispa";
            cuenta.current += 1;
            ponerDicho({ alCumplir: true, mensaje: mensajeAlCumplir({ premio, subioA: cambio.subio ? despues.nivel : null, crecio: cambio.crecio, retoCumplido: !antes.reto.cumplido && despues.reto.cumplido }, cuenta.current) });
            ponerGlobo(true);
            gesticular("festeja");
          }
        }
        // Guardar algo nuevo: el compañero asiente. Elegir el reto: da una vuelta. (Cumplir ya tiene su festejo.)
        const gesto = r.repetida || r.sinCambios ? null : gestoDeOrden(o.tipo);
        if (gesto) gesticular(gesto);
        refrescar();
        conciliar();
        return { ok: true, r };
      } catch (e) {
        refrescar();
        return { ok: false, error: esErrorDeAxiom(e) ? e : new ErrorDeAxiom("invalida", "No se pudo guardar. Tus datos siguen como estaban.") };
      }
    },
    [base, refrescar, conciliar, gesticular],
  );

  const orden = useCallback(
    (o: Orden, clave?: string): Resultado | null => {
      const i = intentar(o, clave);
      if (i.ok) return i.r;
      gesticular("duda");
      ponerMensaje({ texto: i.error.message, tono: "error" });
      return null;
    },
    [intentar, gesticular],
  );

  const ajustar = useCallback(
    <K extends keyof Ajustes>(clave: K, valor: Ajustes[K]) => {
      try {
        guardarAjuste(base, clave, valor, leerReloj());
      } catch {
        ponerMensaje({ texto: "No se pudo guardar el ajuste.", tono: "error" });
      }
      refrescar();
      if (clave === "ocultarContenido" || clave === "repaso" || clave === "pulsos" || clave === "ritmoDeAvisos" || clave === "nombreDelCompanero") conciliar();
    },
    [base, refrescar, conciliar],
  );

  // --- El asistente ---
  const listo = useMemo(() => claudeListo(base, { llamar: hayInternetEnEstaInstalacion() ? llamarAClaude : null, hayLlave: leerLlaveDeClaude() !== null }), [base, estado]);
  const preguntar = useCallback(
    async (frase: string, clave: string, alAvance?: (texto: string) => void): Promise<Contestado> => {
      gesticular("piensa");
      const r = await preguntarEnLaBase(base, frase, clave, { llamar: hayInternetEnEstaInstalacion() ? llamarAClaude : null, hayLlave: leerLlaveDeClaude() !== null, reloj: () => Date.now(), ahora: leerReloj, zona: zonaDelTelefono(), alAvance });
      refrescar();
      return r;
    },
    [base, refrescar],
  );
  const aprobar = useCallback(
    (p: Propuesta): Aprobacion => {
      const ahora = leerReloj();
      const zona = zonaDelTelefono();
      // Cada orden pasa por `intentar`: así el compañero festeja, los avisos se concilian y la pantalla se refresca.
      const r = aprobarEnLaBase(base, p, ahora, hoyLocal(ahora, zona), zona, (clave, o) => {
        const i = intentar(o, clave);
        if (!i.ok) throw i.error;
        return i.r;
      });
      refrescar();
      return r;
    },
    [base, intentar, refrescar],
  );
  const rechazar = useCallback(
    (p: Propuesta) => {
      rechazarEnLaBase(base, p, leerReloj());
      refrescar();
    },
    [base, refrescar],
  );
  const deshacerPropuesta = useCallback(
    (id: string, resumen: string, ordenes: readonly OrdenConClave[]): boolean => {
      const r = deshacerAprobada(base, id, resumen, ordenes, leerReloj(), (clave, o) => {
        const i = intentar(o, clave);
        if (!i.ok) throw i.error;
        return i.r;
      });
      refrescar();
      if (!r.ok) ponerMensaje({ texto: r.mensaje, tono: "error" });
      return r.ok;
    },
    [base, intentar, refrescar],
  );

  const exportarTodo = useCallback(() => exportar(base, leerReloj(), zonaDelTelefono(), VERSION_DE_AXIOM), [base]);

  // --- El respaldo automático de cada semana ---
  const respaldando = useRef(false);
  const respaldar = useCallback(async (): Promise<RespaldoSolo> => {
    if (respaldando.current) return { ok: false, fallo: "otro" };
    respaldando.current = true;
    try {
      return await respaldarSolo(base, zonaDelTelefono());
    } finally {
      respaldando.current = false;
      refrescar();
    }
  }, [base, refrescar]);
  /** Al abrir o volver al frente: si ya pasó una semana del último respaldo, se crea el de esta. */
  const revisarRespaldo = useCallback(() => {
    let ajustes: Ajustes;
    try {
      ajustes = leerAjustes(base);
    } catch {
      return;
    }
    if (!tocaRespaldar({ activo: ajustes.respaldoAuto, carpeta: ajustes.carpetaDeRespaldo, hayClave: leerClaveDeRespaldo() !== null, ultimo: ajustes.ultimoRespaldo, intento: ajustes.intentoDeRespaldo, ahora: leerReloj() })) return;
    void respaldar().then((r) => {
      if (r.ok) ponerMensaje({ texto: `Respaldo de la semana guardado en ${nombreDeCarpeta(ajustes.carpetaDeRespaldo)}`, tono: "ok" });
      else ponerMensaje({ texto: TEXTO_DE_FALLO[r.fallo], tono: "alerta", accion: { t: "Revisar", fn: () => ponerVistas([{ tipo: "respaldo" }]) } });
    });
  }, [base, respaldar]);
  useEffect(() => {
    // Unos segundos después de abrir: primero se pinta la app y se concilian los avisos.
    let espera: ReturnType<typeof setTimeout> | null = setTimeout(revisarRespaldo, 3000);
    const sub = AppState.addEventListener("change", (v) => {
      if (v !== "active") return;
      if (espera) clearTimeout(espera);
      espera = setTimeout(revisarRespaldo, 3000);
    });
    return () => {
      if (espera) clearTimeout(espera);
      sub.remove();
    };
  }, [revisarRespaldo]);
  const restaurar = useCallback(
    (c: Contenido): { ok: true; previo: Contenido } | { ok: false; error: string } => {
      try {
        const previo = exportar(base, leerReloj(), zonaDelTelefono(), VERSION_DE_AXIOM);
        restaurarBase(base, c, leerReloj());
        refrescar();
        conciliar(); // los avisos del respaldo se le encargan a este teléfono
        return { ok: true, previo };
      } catch (e) {
        refrescar();
        return { ok: false, error: esErrorDeAxiom(e) ? e.message : "No se pudo restaurar. Tus datos siguen como estaban." };
      }
    },
    [base, refrescar, conciliar],
  );

  // Cada vez que se abre la app (o vuelve al frente) el compañero dice algo nuevo: sube el turno, abre su globo y saluda.
  // El turno se guarda como ajuste de este teléfono; no es un dato de negocio y no viaja en el respaldo.
  const llegar = useCallback(() => {
    let nuevo = 0;
    try {
      nuevo = leerAjustes(base).turno + 1;
      guardarAjuste(base, "turno", nuevo, leerReloj());
    } catch {
      return; // sin poder guardar el turno, el compañero se queda con lo que ya decía
    }
    ponerTurno(nuevo);
    ponerDicho(null);
    ponerGlobo(true);
    const hora = Number(horaLocal(leerReloj(), zonaDelTelefono()).slice(0, 2));
    gesticular(gestoAlLlegar(hora));
  }, [base, gesticular]);
  useEffect(() => llegar(), [llegar]);

  // Al abrir, al volver al frente y cuando cambia el día o la zona: datos frescos y avisos conciliados.
  useEffect(() => {
    conciliar();
    const cadaTanto = setInterval(() => {
      const nuevo = { ahora: leerReloj(), zona: zonaDelTelefono() };
      const previo = reloj0.current;
      reloj0.current = nuevo;
      ponerReloj(nuevo);
      if (nuevo.zona !== previo.zona || hoyLocal(nuevo.ahora, nuevo.zona) !== hoyLocal(previo.ahora, previo.zona) || nuevo.ahora < previo.ahora) conciliar();
    }, 15000);
    let afuera = false;
    const sub = AppState.addEventListener("change", (v) => {
      if (v === "active") {
        conciliar();
        if (afuera) llegar();
        afuera = false;
      } else if (v === "background") afuera = true;
    });
    const soltar = alTocarAviso(
      base,
      (id) => {
        refrescar();
        ponerVistas([{ tipo: "ficha", id }]);
      },
      // El aviso de un hábito abre la lista de hábitos, y el del repaso, el repaso. No marcan nada: ver un aviso no es cumplirlo.
      (habito) => {
        refrescar();
        // El aviso de cada tres horas abre Hoy: ahí está lo que sigue y cómo va el día.
        if (habito === ID_DE_PULSO) {
          ponerVistas([]);
          ponerPestana("Hoy");
        } else ponerVistas([{ tipo: habito === ID_DE_REPASO ? "repaso" : "habitos" }]);
      },
      // El aviso de prueba abre su pantalla y queda anotado que llegó.
      () => {
        refrescar();
        ponerVistas([{ tipo: "llegada", llego: true }]);
      },
    );
    return () => {
      clearInterval(cadaTanto);
      sub.remove();
      soltar();
    };
  }, [base, conciliar, refrescar, llegar]);

  // El botón de regresar de Android cierra la pantalla de encima antes de salir.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!vistas.length) return false;
      cerrar();
      return true;
    });
    return () => sub.remove();
  }, [vistas.length, cerrar]);

  // El mensaje de confirmación se retira solo; el de error se queda hasta que se cierra.
  useEffect(() => {
    if (!mensaje || mensaje.tono === "error" || mensaje.fijo) return;
    const t = setTimeout(() => ponerMensaje((m) => (m === mensaje ? null : m)), 9000);
    return () => clearTimeout(t);
  }, [mensaje]);

  const hoy = hoyLocal(reloj.ahora, reloj.zona);
  const companero = useMemo(() => companeroDe(estado.datos, reloj.zona, hoy), [estado.datos, reloj.zona, hoy]);
  const cuidado = useMemo(() => cuidadoDe(estado.datos, reloj.zona, hoy, companero), [estado.datos, reloj.zona, hoy, companero]);

  // Los widgets de la pantalla de inicio (0.14.0): cada vez que algo cambia se les deja una foto nueva de hoy y de los
  // dos días que siguen. Sin «títulos en el widget» la foto no lleva títulos. Espera un momento para no repintar de más.
  const especie = estado.ajustes.companero;
  const nombreDelCompanero = estado.ajustes.nombreDelCompanero;
  const ocultar = !estado.ajustes.titulosEnWidget;
  useEffect(() => {
    const t = setTimeout(() => {
      void dejarFoto(
        fotoDeWidget({
          ahora: leerReloj(),
          zona: reloj.zona,
          ocultar,
          fichas: estado.datos.fichas,
          habitos: estado.datos.habitos,
          marcas: estado.datos.marcas,
          companero: especie ? { especie, etapa: companero.etapa, animo: companero.animo, nombre: nombreDelCompanero, nivel: companero.nivel } : null,
        }),
      );
    }, 600);
    return () => clearTimeout(t);
  }, [estado.datos.fichas, estado.datos.habitos, estado.datos.marcas, especie, nombreDelCompanero, ocultar, companero.etapa, companero.animo, companero.nivel, hoy, reloj.zona]);

  // El widget «Dictar» abre Nemi con la dirección nemi://dictar: se va a Guardar y se empieza a escuchar.
  useEffect(() => {
    return alAbrirConEnlace((url) => {
      if (!esEnlaceDeDictar(url)) return;
      ponerMensaje(null);
      irA("Voz", "Guardar");
      ponerPorDictar(true);
    });
  }, [irA]);

  // «Compartir → Nemi» desde otra app (0.15.0): se va a Guardar y ahí se revisa. Nada de lo que llega se guarda solo.
  useEffect(() => {
    return alRecibirCompartido((c) => {
      ponerMensaje(null);
      irA("Voz", "Guardar");
      ponerCompartido(c);
    });
  }, [irA]);

  // El globo se retira solo: lo dicho al cumplir, a los 9 segundos (como la confirmación); el mensaje del turno, a los 14.
  useEffect(() => {
    if (!globo) return;
    const t = setTimeout(() => hablar(false), dicho?.alCumplir ? 9000 : 14000);
    return () => clearTimeout(t);
  }, [globo, dicho, turno, hablar]);

  const valor = useMemo<Axiom>(
    () => ({
      base,
      ...estado,
      recordatorios,
      companero,
      festejo,
      cerrarFestejo,
      cuidado,
      turno,
      globo,
      dicho,
      hablar,
      gesto,
      gesticular,
      ...reloj,
      hoy,
      pestana,
      ir,
      seccion,
      irA,
      platicar,
      encargo,
      porDictar,
      atenderDictado,
      compartido,
      atenderCompartido,
      claudeListo: listo,
      hayInternet: hayInternetEnEstaInstalacion(),
      preguntar,
      aprobar,
      rechazar,
      deshacerPropuesta,
      vista: vistas[vistas.length - 1] ?? null,
      abrir,
      cerrar,
      mensaje,
      decir,
      refrescar,
      intentar,
      orden,
      ajustar,
      conciliar,
      exportar: exportarTodo,
      respaldarSolo: respaldar,
      restaurar,
    }),
    [base, respaldar, estado, recordatorios, companero, festejo, cerrarFestejo, cuidado, turno, globo, dicho, hablar, gesto, gesticular, reloj, hoy, pestana, ir, seccion, irA, platicar, encargo, compartido, atenderCompartido, porDictar, atenderDictado, listo, preguntar, aprobar, rechazar, deshacerPropuesta, vistas, abrir, cerrar, mensaje, decir, refrescar, intentar, orden, ajustar, conciliar, exportarTodo, restaurar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
