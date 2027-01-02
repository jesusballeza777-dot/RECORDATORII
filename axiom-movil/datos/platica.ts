// El motor de la plática con el compañero: una pregunta entra y una respuesta sale, siempre.
//  · Primero contestan las reglas, dentro del teléfono. Solo si Claude está encendido, hay llave, hay permiso y las reglas
//    dicen que conviene, se le pregunta a Claude; si falla, queda la respuesta de las reglas.
//  · Lo que la persona dice y lo que se le contesta se anota en la plática; lo que hizo el asistente, en la actividad.
//  · Un secreto (contraseña, NIP, tarjeta, CLABE) nunca se anota ni sale del teléfono.
//  · Aquí no se guarda ningún dato de negocio: las propuestas esperan su sí (datos/aprobar.ts).
import { hoyLocal, localAUTC, sumarMinutos } from "../dominio/fechas.ts";
import { rutear } from "../nucleo/asistente.ts";
import type { Propuesta } from "../nucleo/guardian.ts";
import { secretoEn, taparSecretos } from "../nucleo/memoria.ts";
import { microsDeCentavos, type Modelo } from "../nucleo/modelos.ts";
import { conClaude, type Llamar, type Resultado } from "../nucleo/orquesta.ts";
import type { Cita, Respuesta } from "../nucleo/saber.ts";
import type { Base, Charla } from "./base.ts";
import type { OrdenConClave } from "./aprobar.ts";
import { anotarActividad, anotarCharla, gastoEntre, leerCharla } from "./charla.ts";
import { leerAjustes } from "./consultas.ts";
import { saberDe } from "./saber.ts";

/** El primer y el último instante del mes en que cae ese día, en la zona de la persona. */
export function mesDe(hoy: string, zona: string): { desde: string; hasta: string } {
  const anio = Number(hoy.slice(0, 4));
  const mes = Number(hoy.slice(5, 7));
  const sigue = mes === 12 ? `${anio + 1}-01` : `${anio}-${String(mes + 1).padStart(2, "0")}`;
  return { desde: localAUTC(`${hoy.slice(0, 7)}-01T00:00`, zona), hasta: localAUTC(`${sigue}-01T00:00`, zona) };
}

/** Lo que queda del tope del mes para Claude, en millonésimas de dólar. */
export function disponibleDeClaude(b: Base, ahora: string, zona: string): { gastado: number; tope: number; disponible: number } {
  const { desde, hasta } = mesDe(hoyLocal(ahora, zona), zona);
  const gastado = gastoEntre(b, desde, hasta);
  const tope = microsDeCentavos(leerAjustes(b).topeDeClaude);
  return { gastado, tope, disponible: Math.max(0, tope - gastado) };
}

/** Una respuesta como queda anotada: sin el texto completo de las fuentes (ese vive en la Biblioteca, y se borra con ella). */
export type RespuestaAnotada = Omit<Respuesta, "citas"> & { citas: Omit<Cita, "texto">[] };

export type EstadoDePropuesta = "espera" | "aprobada" | "rechazada" | "deshecha";

export interface RenglonDePlatica {
  clave: string;
  rol: Charla["rol"];
  texto: string;
  instante: string;
  /** Solo en los renglones del compañero. */
  respuesta: RespuestaAnotada | null;
}

const leerExtra = (extra: string | null): RespuestaAnotada | null => {
  if (!extra) return null;
  try {
    const x = JSON.parse(extra) as Partial<RespuestaAnotada>;
    return { texto: "", citas: x.citas ?? [], certeza: x.certeza ?? null, propuestas: x.propuestas ?? [], fichas: x.fichas ?? [], sugerencias: x.sugerencias ?? [], habilidad: x.habilidad ?? null, cerebro: x.cerebro ?? "reglas", ir: x.ir ?? null, nota: x.nota ?? null };
  } catch {
    return null;
  }
};

/** La plática, del renglón más viejo al más nuevo. */
export const leerPlatica = (b: Base, maximo = 60): RenglonDePlatica[] =>
  leerCharla(b, maximo).map((c) => {
    const respuesta = c.rol === "nemi" ? leerExtra(c.extra) : null;
    return { clave: c.clave, rol: c.rol, texto: c.texto, instante: c.instante, respuesta: respuesta ? { ...respuesta, texto: c.texto } : null };
  });

/** Qué pasó con cada propuesta y, si se aprobó, cómo se deshace. */
export function propuestasVistas(b: Base, ids: readonly string[]): Record<string, { estado: EstadoDePropuesta; deshacer: OrdenConClave[] }> {
  const salida: Record<string, { estado: EstadoDePropuesta; deshacer: OrdenConClave[] }> = {};
  if (!ids.length) return salida;
  const buscadas = ids.flatMap((k) => [`si:${k}`, `no:${k}`, `deshecha:${k}`]);
  const filas = b.getAllSync<{ clave: string; detalle: string | null }>(`SELECT clave, detalle FROM actividad WHERE clave IN (${buscadas.map(() => "?").join(",")}) ORDER BY id`, ...buscadas);
  for (const f of filas) {
    const corte = f.clave.indexOf(":");
    const id = f.clave.slice(corte + 1);
    const que = f.clave.slice(0, corte);
    const previo = salida[id] ?? { estado: "espera" as EstadoDePropuesta, deshacer: [] };
    if (que === "si") {
      let deshacer: OrdenConClave[] = [];
      try {
        deshacer = ((JSON.parse(f.detalle ?? "{}") as { deshacer?: OrdenConClave[] }).deshacer ?? []) as OrdenConClave[];
      } catch {
        deshacer = [];
      }
      salida[id] = { estado: previo.estado === "deshecha" ? "deshecha" : "aprobada", deshacer };
    } else if (que === "no") salida[id] = { ...previo, estado: previo.estado === "espera" ? "rechazada" : previo.estado };
    else salida[id] = { ...previo, estado: "deshecha" };
  }
  return salida;
}

const HORAS_DE_ESPERA = 24;

/** Las propuestas recientes que siguen esperando un sí o un no. */
export function porAprobar(b: Base, ahora: string): Propuesta[] {
  const desde = sumarMinutos(ahora, -60 * HORAS_DE_ESPERA);
  const todas = leerPlatica(b, 30)
    .filter((r) => r.instante >= desde)
    .flatMap((r) => r.respuesta?.propuestas ?? []);
  const vistas = propuestasVistas(b, todas.map((p) => p.id));
  return todas.filter((p) => !vistas[p.id]);
}

export const MENSAJE_CON_SECRETO = "(Este mensaje traía un dato secreto y no lo guardé.)";

const MINUTOS_DE_HILO = 30;

/** Los renglones que Claude necesita para no perder el hilo: los de la última media hora y posteriores al último «olvida…». */
function hiloReciente(b: Base, ahora: string): { rol: "persona" | "nemi"; texto: string }[] {
  const olvido = b.getAllSync<{ instante: string }>("SELECT instante FROM actividad WHERE tipo='aprobada' AND instr(COALESCE(detalle,''), '\"accion\":\"olvidar\"')>0 ORDER BY id DESC LIMIT 1")[0]?.instante ?? "";
  const media = sumarMinutos(ahora, -MINUTOS_DE_HILO);
  const desde = olvido > media ? olvido : media;
  return leerCharla(b, 12)
    .filter((c) => c.instante > desde)
    .map((c) => ({ rol: c.rol, texto: c.texto }));
}

export interface Medios {
  /** La puerta a Claude (nativo/claude.ts). null = esta instalación no tiene. */
  llamar: Llamar | null;
  hayLlave: boolean;
  /** Milisegundos de un reloj que solo avanza. */
  reloj: () => number;
  /** El instante de ahora (se lee al empezar y otra vez al terminar: Claude puede tardar). */
  ahora: () => string;
  zona: string;
  /** Para enseñar la respuesta de Claude mientras llega. Solo es para la vista. */
  alAvance?: (texto: string) => void;
}

export interface Contestado {
  respuesta: Respuesta;
  /** true = esta respuesta la escribió Claude. */
  conClaude: boolean;
  micros: number;
  modelo: Modelo | null;
  falla: Resultado["falla"];
}

/** true = con estos ajustes y estos medios, Claude puede usarse ahora. */
export function claudeListo(b: Base, m: Pick<Medios, "llamar" | "hayLlave">): boolean {
  const aj = leerAjustes(b);
  return !!m.llamar && m.hayLlave && aj.claude && !!aj.permisoDeClaude;
}

/**
 * Contesta lo que la persona dijo. Nunca lanza: si algo falla con Claude, responde con las reglas y lo explica.
 * `clave` identifica la pregunta; repetirla no anota dos veces.
 */
export async function preguntar(b: Base, cruda: string, clave: string, m: Medios): Promise<Contestado> {
  const inicio = m.ahora();
  const aj = leerAjustes(b);
  const nombre = aj.nombreDelCompanero || "Nemi";
  const traeSecreto = secretoEn(cruda) !== null;
  const hilo = hiloReciente(b, inicio);
  const s = { ...saberDe(b, inicio, m.zona, nombre), porAprobar: porAprobar(b, inicio).map((p) => ({ resumen: p.resumen })) };
  // Con un secreto adentro, lo dicho no se anota: ni tapado a medias. Queda solo la constancia de que hubo un mensaje.
  anotarCharla(b, clave, "persona", traeSecreto ? MENSAJE_CON_SECRETO : taparSecretos(cruda), null, inicio);
  const ruta = rutear(s, cruda, clave);

  let respuesta = ruta.local;
  let micros = 0;
  let modelo: Modelo | null = null;
  let falla: Resultado["falla"] = null;
  if (ruta.claude && !traeSecreto && m.llamar && claudeListo(b, m)) {
    const r = await conClaude(s, cruda, clave, ruta, { llamar: m.llamar, reloj: m.reloj, preferencia: aj.modeloDeClaude, disponible: disponibleDeClaude(b, inicio, m.zona).disponible, previas: hilo, alAvance: m.alAvance });
    respuesta = r.respuesta;
    micros = r.micros;
    modelo = r.modelo;
    falla = r.falla;
    if (r.llamadas || r.falla) anotarActividad(b, `claude:${clave}`, r.respuesta.cerebro === "claude" ? "claude" : "claude_fallo", { modelo: r.modelo, llamadas: r.llamadas, fuentes: r.fuentesEnviadas, falla: r.falla }, r.micros, m.ahora());
  }

  const fin = m.ahora();
  const anotada: RespuestaAnotada = { ...respuesta, citas: respuesta.citas.map(({ texto: _texto, ...c }) => c) };
  const { texto: _t, ...extra } = anotada;
  anotarCharla(b, `${clave}.r`, "nemi", respuesta.texto, extra, fin);
  anotarActividad(b, `p:${clave}`, "pregunta", { habilidad: respuesta.habilidad, cerebro: respuesta.cerebro }, 0, fin);
  for (const p of respuesta.propuestas) anotarActividad(b, `prop:${p.id}`, "propuesta", { resumen: p.resumen, origen: p.origen, riesgo: p.riesgo }, 0, fin);
  return { respuesta, conClaude: respuesta.cerebro === "claude", micros, modelo, falla };
}
