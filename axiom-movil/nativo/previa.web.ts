// Vista previa en el navegador: solo para desarrollo y pruebas de pantalla. Nunca entra a la app del teléfono.
// Sustituye lo nativo (micrófono, avisos, calendario, reloj) por dobles que se manejan desde la dirección de la página
// o desde `window.axiom`. Todo con datos ficticios.
import type { EventoDeVoz, FalloDeVoz } from "../nucleo/captura";

// La demostración de un solo archivo (npm run demo) fija sus opciones en window.__AXIOM_DEMO__.
const fijo = (globalThis as { __AXIOM_DEMO__?: string }).__AXIOM_DEMO__;
const q = new URLSearchParams((typeof location === "undefined" ? "" : location.search.slice(1)) || fijo || "");

/** Almacén de la página. Si el navegador no deja usarlo (vista incrustada), se queda en memoria hasta cerrar. */
const memoria = new Map<string, string>();
export const almacen = {
  leer(clave: string): string | null {
    try {
      return localStorage.getItem(clave);
    } catch {
      return memoria.get(clave) ?? null;
    }
  },
  guardar(clave: string, valor: string): void {
    try {
      localStorage.setItem(clave, valor);
    } catch {
      memoria.set(clave, valor);
    }
  },
  quitar(clave: string): void {
    try {
      localStorage.removeItem(clave);
    } catch {
      memoria.delete(clave);
    }
  },
};
const FALLOS: readonly string[] = ["sin_permiso", "sin_servicio", "sin_idioma", "sin_voz", "interrumpida", "otro"];

export const previa = {
  /** Reloj fijo (?ahora=2027-01-04T14:00:00Z). null = la hora real. */
  ahora: q.get("ahora"),
  zona: q.get("zona") ?? "America/Monterrey",
  /** ?voz=sin_permiso hace que el micrófono falle así. */
  voz: (FALLOS.includes(q.get("voz") ?? "") ? q.get("voz") : null) as FalloDeVoz | null,
  /** ?avisos=denegado niega las notificaciones. */
  avisos: q.get("avisos") !== "denegado",
  /** ?telefono=apagado simula que la app se cerró antes de tocar el teléfono: no se concilia nada. */
  telefonoApagado: q.get("telefono") === "apagado",
  /** ?calendario=sin_permiso (aún no se concede), ?calendario=negado (se niega al pedirlo) o ?calendario=roto (no hay app de calendario que abrir). */
  calendario: q.get("calendario") ?? "concedido",
  /** ?datos=kora agrega a «completo» una Biblioteca de ejemplo (papeles inventados) y recuerdos, para ver al asistente. */
  /** ?datos=completo siembra además tres semanas de hábitos, notas y pendientes hechos, para ver los reportes. */
  /** ?datos=demo siembra ejemplos; ?datos=piloto arranca con una base del piloto 0.1.0 para ver la actualización. */
  datos: q.get("datos") ?? "vacio",
  /** ?base=falta_llave | no_abre | sin_cifrado: la base no se puede abrir (pantalla de recuperación). */
  base: q.get("base"),
  /** ?marca=HONOR&modelo=…: lo que Diagnóstico enseña como teléfono. */
  marca: q.get("marca"),
  /** ?demo=1: el micrófono simulado «dice» solo frases de ejemplo, para probar la app a mano sin teléfono. */
  demo: q.has("demo"),
  /** ?reiniciar borra lo guardado en la página antes de abrir. */
  reiniciar: q.has("reiniciar"),
  /** ?claude=simulado: hay llave y un Claude de mentira contesta. ?claude=caido: hay llave pero «no hay internet». */
  claude: (["simulado", "caido"].includes(q.get("claude") ?? "") ? q.get("claude") : null) as "simulado" | "caido" | null,
  /** ?aviso=<clave> simula abrir la app tocando ese aviso. */
  avisoInicial: q.get("aviso"),
  sesion: null as string | null,
  alDictar: null as ((e: EventoDeVoz) => void) | null,
  alTocar: null as ((clave: string) => void) | null,
  /** (0.14.0) Quien atiende una dirección como nemi://dictar, y la que venía en ?enlace= al abrir. */
  alEnlace: null as ((url: string) => void) | null,
  enlaceInicial: q.get("enlace"),
  /** (0.15.0) Quien atiende lo que otra app comparte, y el texto que venía en ?compartido= al abrir. */
  alCompartir: null as ((crudo: unknown) => void) | null,
  compartidoInicial: q.get("compartido"),
};

/** Simula lo que entrega el micrófono: parciales, uno o más finales y el fin. `sesion` permite enviar resultados tardíos. */
function decir(frase: string, o: { parciales?: string[]; finales?: number; sesion?: string; sinFin?: boolean } = {}): boolean {
  const sesion = o.sesion ?? previa.sesion;
  if (!sesion || !previa.alDictar) return false;
  for (const texto of o.parciales ?? []) previa.alDictar({ sesion, tipo: "parcial", texto });
  for (let i = 0; i < (o.finales ?? 1); i++) previa.alDictar({ sesion, tipo: "final", texto: frase });
  if (!o.sinFin) previa.alDictar({ sesion, tipo: "fin" });
  if (sesion === previa.sesion && !o.sinFin) previa.sesion = null;
  return true;
}

(globalThis as unknown as { axiom: unknown }).axiom = {
  previa,
  decir,
  parcial: (texto: string) => (previa.sesion && previa.alDictar ? (previa.alDictar({ sesion: previa.sesion, tipo: "parcial", texto }), true) : false),
  fallar: (fallo: FalloDeVoz) => (previa.sesion && previa.alDictar ? (previa.alDictar({ sesion: previa.sesion, tipo: "fallo", fallo }), true) : false),
  tocarAviso: (clave: string) => previa.alTocar?.(clave),
  /** (0.14.0) Como tocar el widget «Dictar»: abre la app con esa dirección. */
  abrirEnlace: (url: string) => previa.alEnlace?.(url),
  /** (0.15.0) Como «Compartir → Nemi» desde otra app, con Nemi ya abierta. */
  compartir: (crudo: unknown) => previa.alCompartir?.(crudo),
  /** La foto que Nemi dejó para los widgets, y los ajustes del sistema que se pidieron abrir. */
  widget: () => JSON.parse(almacen.leer("axiom-widget") ?? "null") as unknown,
  ajustesAbiertos: () => JSON.parse(almacen.leer("axiom-ajustes-abiertos") ?? "[]") as unknown,
  /** (0.15.0) Los eventos con los que se habría abierto la app de calendario del teléfono. */
  calendarioAbierto: () => JSON.parse(almacen.leer("axiom-calendario-abierto") ?? "[]") as unknown,
  telefono: () => JSON.parse(almacen.leer("axiom-telefono") ?? "{}") as unknown,
  /** Lo mismo, sin los avisos de cada tres horas (0.12.0): los de los pendientes, los hábitos y el repaso. */
  avisos: () => Object.fromEntries(Object.entries(JSON.parse(almacen.leer("axiom-telefono") ?? "{}") as Record<string, unknown>).filter(([id]) => !id.startsWith("habito:@pulso:"))),
  /** Solo los avisos de cada tres horas. */
  pulsos: () => Object.fromEntries(Object.entries(JSON.parse(almacen.leer("axiom-telefono") ?? "{}") as Record<string, unknown>).filter(([id]) => id.startsWith("habito:@pulso:"))),
};
