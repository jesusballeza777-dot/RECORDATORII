// El estado que comparten las pantallas: datos leídos de la base, reloj, navegación y el mensaje de confirmación.
// Las pantallas nunca escriben por su cuenta: piden una orden aquí y aquí se llama a la única puerta de escritura.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, BackHandler } from "react-native";
import { hoyLocal } from "../dominio/fechas";
import { ErrorDeAxiom, esErrorDeAxiom, type Aviso, type Base } from "../datos/base";
import { ejecutar, type Orden, type Resultado } from "../datos/ordenes";
import { avisosVigentes, guardarAjuste, leer, leerAjustes, type Ajustes, type Todo } from "../datos/consultas";
import { exportar, restaurar as restaurarBase, type Contenido } from "../datos/respaldo";
import { conciliarAvisos, alTocarAviso, estadoDeRecordatorios } from "../nativo/avisos";
import type { EstadoDeRecordatorios } from "../datos/conciliar";
import { cambioDelCompanero, type EstadoDelCompanero } from "../nucleo/companero";
import { ID_DE_REPASO } from "../nucleo/recordatorios";
import { sonar } from "../nativo/sonidos";
import { companeroDe } from "./companero";
import type { Ritmo } from "../nucleo/habitos";
import type { Periodo } from "../nucleo/reporte";
import { ahora as leerReloj, nuevaClave, zonaDelTelefono } from "../nativo/reloj";
import { VERSION_DE_AXIOM, type Marco } from "../nucleo/textos";

export const PESTANAS = ["Hoy", "Agenda", "Voz", "Metas", "Logros"] as const;
export type Pestana = (typeof PESTANAS)[number];

export type Vista =
  | { tipo: "ficha"; id: string }
  | { tipo: "meta"; id: string }
  | { tipo: "nueva"; meta?: string | null; titulo?: string }
  | { tipo: "ajustes" }
  | { tipo: "buscar" }
  | { tipo: "canceladas" }
  | { tipo: "respaldo" }
  | { tipo: "diagnostico" }
  | { tipo: "habitos" }
  | { tipo: "habito"; id: string }
  | { tipo: "habito_nuevo"; inicial?: HabitoInicial }
  | { tipo: "notas" }
  | { tipo: "companero" }
  | { tipo: "elegir_companero" }
  | { tipo: "objetivos" }
  | { tipo: "objetivo"; clave: string }
  | { tipo: "repaso" }
  | { tipo: "reporte"; periodo?: Periodo; atras?: number };

/** Lo que ya se sabe de un hábito nuevo cuando se dictó: el formulario se abre con eso puesto. */
export interface HabitoInicial {
  nombre: string;
  ritmo: Ritmo;
  veces: number;
  hora: string | null;
  dosHoras: string[] | null;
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
  pestana: Pestana;
  ir(p: Pestana): void;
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
  const [vistas, ponerVistas] = useState<Vista[]>(() => (vistaInicial ? [vistaInicial] : []));
  const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
  const [recordatorios, ponerRecordatorios] = useState<EstadoDeRecordatorios | null>(null);
  const [festejo, ponerFestejo] = useState<Festejo | null>(null);
  const cerrarFestejo = useCallback(() => ponerFestejo(null), []);
  const reloj0 = useRef(reloj);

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
          if (despues.energia > antes.energia && leerAjustes(base).sonidos) sonar(cambio.subio ? "nivel" : "premio");
        }
        refrescar();
        conciliar();
        return { ok: true, r };
      } catch (e) {
        refrescar();
        return { ok: false, error: esErrorDeAxiom(e) ? e : new ErrorDeAxiom("invalida", "No se pudo guardar. Tus datos siguen como estaban.") };
      }
    },
    [base, refrescar, conciliar],
  );

  const orden = useCallback(
    (o: Orden, clave?: string): Resultado | null => {
      const i = intentar(o, clave);
      if (i.ok) return i.r;
      ponerMensaje({ texto: i.error.message, tono: "error" });
      return null;
    },
    [intentar],
  );

  const ajustar = useCallback(
    <K extends keyof Ajustes>(clave: K, valor: Ajustes[K]) => {
      try {
        guardarAjuste(base, clave, valor, leerReloj());
      } catch {
        ponerMensaje({ texto: "No se pudo guardar el ajuste.", tono: "error" });
      }
      refrescar();
      if (clave === "ocultarContenido" || clave === "repaso") conciliar();
    },
    [base, refrescar, conciliar],
  );

  const exportarTodo = useCallback(() => exportar(base, leerReloj(), zonaDelTelefono(), VERSION_DE_AXIOM), [base]);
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
    const sub = AppState.addEventListener("change", (v) => {
      if (v === "active") conciliar();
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
        ponerVistas([{ tipo: habito === ID_DE_REPASO ? "repaso" : "habitos" }]);
      },
    );
    return () => {
      clearInterval(cadaTanto);
      sub.remove();
      soltar();
    };
  }, [base, conciliar, refrescar]);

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

  const valor = useMemo<Axiom>(
    () => ({
      base,
      ...estado,
      recordatorios,
      companero,
      festejo,
      cerrarFestejo,
      ...reloj,
      hoy,
      pestana,
      ir,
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
      restaurar,
    }),
    [base, estado, recordatorios, companero, festejo, cerrarFestejo, reloj, hoy, pestana, ir, vistas, abrir, cerrar, mensaje, decir, refrescar, intentar, orden, ajustar, conciliar, exportarTodo, restaurar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
