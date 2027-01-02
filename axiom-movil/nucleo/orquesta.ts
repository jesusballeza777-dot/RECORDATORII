// El director de una respuesta con Claude. Regla pura: no conoce la red ni el reloj; los recibe.
// Lo que garantiza, pase lo que pase del otro lado:
//  · siempre hay respuesta: si Claude falla, tarda, se pasa del gasto o se niega, contesta lo que dijeron las reglas;
//  · nada se guarda aquí: Claude solo deja propuestas, y el Guardián las revisa igual que las de las reglas;
//  · una pregunta no da más de seis vueltas, no gasta más de cinco centavos de dólar ni tarda más de 45 segundos;
//  · la certeza de lo dicho la calculan las reglas (nucleo/certeza.ts), no el modelo;
//  · si una fuente trae órdenes escondidas, no se acepta ninguna propuesta de esa vuelta y se le avisa a la persona.
import { diaValido, horaLocal, localAUTC } from "../dominio/fechas.ts";
import { AVISO_DE_ORDENES, LINEA_DE_LA_VIDA, traeOrdenes, type Ruta } from "./asistente.ts";
import { certezaDe, ordenarCitas } from "./certeza.ts";
import { proponerAccion, revisarPropuesta, type AccionPropuesta, type Propuesta } from "./guardian.ts";
import { textoDeAvance } from "./flujo.ts";
import { bloquesParaRegresar } from "./peticion.ts";
import { bloquesDe, HERRAMIENTAS, instruccionesFijas, mensajeCon, momentoDe, type Herramienta } from "./instrucciones.ts";
import { CERTEZA_DE_FUENTE, enSegundaPersona, NOMBRE_DE_SECRETO, valorarRecuerdo } from "./memoria.ts";
import { costoEnMicros, esfuerzoPara, modeloPara, salidaMaximaPara, TIEMPO_MAXIMO_MS, TOPE_POR_RESPUESTA, VUELTAS_MAXIMAS, type Esfuerzo, type Modelo, type Preferencia, type Uso } from "./modelos.ts";
import { buscarFuentes, respuestaDe, type Cita, type Respuesta, type Saber } from "./saber.ts";

// --- Lo que viaja ---

export type Bloque = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown } | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean } | { type: string; [k: string]: unknown };

export interface Mensaje {
  role: "user" | "assistant";
  content: string | Bloque[];
}

export interface Llamada {
  modelo: Modelo;
  /** Las instrucciones que no cambian entre preguntas. */
  sistema: string;
  /** Lo que cambia cada vez (el día y la hora). Va aparte para que lo fijo se pueda guardar en la memoria de la API. */
  momento?: string;
  mensajes: Mensaje[];
  herramientas: readonly Herramienta[];
  salidaMaxima: number;
  esfuerzo: Esfuerzo;
  /** Milisegundos que le quedan a esta llamada antes de cortarla. */
  plazo: number;
}

export type MotivoDeFalla = "sin_red" | "llave" | "saldo" | "permiso" | "limite" | "saturado" | "tiempo" | "grande" | "pedido" | "otro";

export type Contestacion = { ok: true; bloques: Bloque[]; paro: string; uso: Uso } | { ok: false; motivo: MotivoDeFalla; detalle?: string };

/** `alTexto`, si se da, recibe lo que va escrito de la respuesta conforme llega. Quien no sabe mandar por partes lo ignora. */
export type Llamar = (l: Llamada, alTexto?: (texto: string) => void) => Promise<Contestacion>;

/** Por qué no pudo Claude, en pocas palabras. Sirve para el registro y para cuando no hay respuesta de respaldo. */
export const CAUSA_DE_FALLA: Record<MotivoDeFalla, string> = {
  sin_red: "No hay internet.",
  llave: "La llave de Claude no funcionó.",
  saldo: "La cuenta de Claude no tiene saldo.",
  permiso: "La cuenta de Claude no tiene permiso para esto.",
  limite: "Claude pidió esperar un momento.",
  saturado: "Claude está muy ocupado ahora.",
  tiempo: "Claude tardó demasiado.",
  grande: "El archivo es demasiado grande para mandarlo.",
  pedido: "Claude no aceptó el archivo como se lo mandé.",
  otro: "Claude no pudo contestar.",
};

/** Lo que se le dice a la persona cuando Claude no pudo. Sin códigos. */
export const TEXTO_DE_FALLA: Record<MotivoDeFalla, string> = {
  sin_red: "No hay internet, así que contesté solo con lo que hay en tu teléfono.",
  llave: "La llave de Claude no funcionó. Revísala en Ajustes de Claude. Contesté con lo que hay en tu teléfono.",
  saldo: "La cuenta de Claude no tiene saldo. Contesté con lo que hay en tu teléfono.",
  permiso: "La cuenta de Claude no tiene permiso para esto. Contesté con lo que hay en tu teléfono.",
  limite: "Claude pidió esperar un momento. Contesté con lo que hay en tu teléfono.",
  saturado: "Claude está muy ocupado ahora. Contesté con lo que hay en tu teléfono.",
  tiempo: "Claude tardó demasiado. Contesté con lo que hay en tu teléfono.",
  grande: "Era demasiado texto para mandarlo. Contesté con lo que hay en tu teléfono.",
  pedido: "Claude no aceptó la pregunta como se la mandé. Contesté con lo que hay en tu teléfono.",
  otro: "No pude hablar con Claude. Contesté con lo que hay en tu teléfono.",
};

export interface Opciones {
  llamar: Llamar;
  /** Milisegundos de un reloj que solo avanza. */
  reloj: () => number;
  preferencia: Preferencia;
  /** Lo que queda del tope del mes, en millonésimas de dólar. */
  disponible: number;
  /** Los últimos renglones de la plática, del más viejo al más nuevo, para no perder el hilo. */
  previas?: readonly { rol: "persona" | "nemi"; texto: string }[];
  /** Para enseñar la respuesta mientras llega. Es solo para la vista: lo que cuenta es lo que se regresa al final. */
  alAvance?: (texto: string) => void;
}

export interface Resultado {
  respuesta: Respuesta;
  /** Lo gastado en esta respuesta, en millonésimas de dólar. */
  micros: number;
  llamadas: number;
  modelo: Modelo | null;
  falla: MotivoDeFalla | "tope_del_mes" | "rechazo" | null;
  /** Cuántas fuentes (fragmentos de lo guardado) salieron del teléfono. */
  fuentesEnviadas: number;
}

const MAXIMO_DE_PREVIAS = 6;
const LETRAS_DE_PREVIA = 500;

/** Los renglones anteriores como mensajes alternados que empiezan por la persona. Sin fuentes: solo lo que se dijo. */
function previasComoMensajes(previas: Opciones["previas"]): Mensaje[] {
  const salida: Mensaje[] = [];
  for (const p of (previas ?? []).slice(-MAXIMO_DE_PREVIAS)) {
    const role = p.rol === "persona" ? "user" : "assistant";
    const texto = p.texto.replace(/\s*\[c\d{1,2}\]/g, "").slice(0, LETRAS_DE_PREVIA).trim();
    if (!texto) continue;
    const ultimo = salida[salida.length - 1];
    if (ultimo && ultimo.role === role) ultimo.content = `${ultimo.content as string}\n${texto}`;
    else salida.push({ role, content: texto });
  }
  while (salida.length && salida[0]!.role !== "user") salida.shift();
  while (salida.length && salida[salida.length - 1]!.role !== "assistant") salida.pop();
  return salida;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texto = (x: unknown): string => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");

/** Contesta con Claude lo que las reglas decidieron que conviene preguntarle. Si algo sale mal, devuelve lo de las reglas. */
export async function conClaude(s: Saber, frase: string, clave: string, ruta: Ruta, o: Opciones): Promise<Resultado> {
  const pedido = ruta.claude;
  const sinClaude = (falla: Resultado["falla"], nota: string | null, micros = 0, llamadas = 0, modelo: Modelo | null = null): Resultado => ({
    respuesta: nota ? { ...ruta.local, nota: ruta.local.nota ? `${ruta.local.nota} ${nota}` : nota } : ruta.local,
    micros,
    llamadas,
    modelo,
    falla,
    fuentesEnviadas: llamadas ? fuentes.length : 0,
  });
  const fuentes: Cita[] = pedido ? pedido.fuentes.map((c, i) => ({ ...c, n: i + 1 })) : [];
  if (!pedido) return sinClaude(null, null);
  if (o.disponible <= 0) return sinClaude("tope_del_mes", "Ya llegaste al tope del mes que pusiste para Claude, así que contesté con lo que hay en tu teléfono.");

  const tarea = pedido.motivo;
  const modelo = modeloPara(tarea, o.preferencia);
  const sistema = instruccionesFijas({ nombre: s.nombre, lineaDeLaVida: LINEA_DE_LA_VIDA });
  const momento = momentoDe({ hoy: s.hoy, hora: horaLocal(s.ahora, s.zona) });
  const mensajes: Mensaje[] = [...previasComoMensajes(o.previas), { role: "user", content: mensajeCon(s, frase, fuentes, tarea !== "papel") }];
  const inicio = o.reloj();
  const tope = Math.min(TOPE_POR_RESPUESTA, o.disponible);
  const propuestas: Propuesta[] = [];
  let micros = 0;
  let llamadas = 0;
  let dicho = "";
  let cortada = false;
  let busquedas = 0;

  const proponer = (accion: AccionPropuesta, resumen: string, procedencia: string | null): string => {
    const p = proponerAccion(`${clave}.c${propuestas.length + 1}`, accion, resumen, "claude", procedencia);
    const v = revisarPropuesta(p, s.accionesEnLaHora + propuestas.length);
    if (!v.pasa) return `No se pudo proponer: ${v.mensaje}`;
    if (propuestas.length >= 5) return "Ya hay cinco propuestas esperando. No propongas más en esta respuesta.";
    propuestas.push(p);
    return "Quedó como propuesta. NO está guardada: la persona tiene que aprobarla en su pantalla.";
  };

  const usar = (nombre: string, entrada: unknown): { contenido: string; error: boolean } => {
    const e = esObjeto(entrada) ? entrada : {};
    const cita = typeof e.cita === "number" ? fuentes.find((c) => c.n === e.cita) ?? null : null;
    const bien = (contenido: string): { contenido: string; error: boolean } => ({ contenido, error: contenido.startsWith("No se pudo") });
    switch (nombre) {
      case "buscar": {
        const consulta = texto(e.consulta);
        if (!consulta) return { contenido: "Falta la consulta.", error: true };
        if (++busquedas > 2) return { contenido: "Ya buscaste dos veces. Contesta con lo que tienes o di que no lo encontraste.", error: true };
        const nuevas = buscarFuentes(s, consulta, 4).filter((n) => !fuentes.some((c) => c.clase === n.clase && c.id === n.id && c.pagina === n.pagina && c.texto === n.texto));
        if (!nuevas.length) return { contenido: "No hay nada más guardado que se parezca.", error: false };
        const numeradas = nuevas.map((c, i) => ({ ...c, n: fuentes.length + i + 1 }));
        fuentes.push(...numeradas);
        return { contenido: bloquesDe(numeradas), error: false };
      }
      case "proponer_pendiente": {
        const titulo = texto(e.titulo).slice(0, 120);
        const dia = texto(e.dia);
        const hora = e.hora === null || e.hora === undefined ? null : texto(e.hora);
        if (!titulo) return { contenido: "Falta el título.", error: true };
        try {
          diaValido(dia);
        } catch {
          return { contenido: "El día no es una fecha válida. Pregúntale a la persona qué día.", error: true };
        }
        if (dia < s.hoy) return { contenido: "Ese día ya pasó. Pregúntale a la persona qué día.", error: true };
        if (hora !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { contenido: "La hora no se entiende. Si la persona no dijo una hora, manda null.", error: true };
        const aviso = hora ? localAUTC(`${dia}T${hora}`, s.zona) : null;
        if (aviso && aviso <= s.ahora) return { contenido: "Esa hora ya pasó. Pregúntale a la persona.", error: true };
        return bien(proponer({ accion: "pendiente", titulo, dia, aviso }, `${titulo} — ${dia}${hora ? ` a las ${hora}` : ", sin aviso"}`, cita ? procedenciaDe(cita) : null));
      }
      case "proponer_recuerdo": {
        const crudo = texto(e.texto);
        if (!crudo) return { contenido: "Falta el texto.", error: true };
        const origen = e.origen === "de_una_fuente" && cita && (cita.clase === "papel" || cita.clase === "nota") ? (cita.clase === "papel" ? "papel" : "apunte") : e.origen === "lo_dijo" ? "dicho" : "deducido";
        const dato = enSegundaPersona(crudo);
        const certeza = origen === "papel" ? Math.min(CERTEZA_DE_FUENTE.papel, cita!.certeza) : CERTEZA_DE_FUENTE[origen];
        const v = valorarRecuerdo(dato, origen, s.recuerdos, s.olvidos, certeza);
        if (v.tipo === "secreto") return { contenido: `No se pudo proponer: parece ${NOMBRE_DE_SECRETO[v.cual]} y Nemi no guarda eso. Díselo a la persona.`, error: true };
        if (v.tipo === "regla") return { contenido: "No se pudo proponer: la persona pidió no recordar nada de ese tema.", error: true };
        if (v.tipo === "repetido") return { contenido: "Eso ya lo recuerda Nemi. No hace falta proponerlo.", error: false };
        if (v.tipo === "vacio" || v.tipo === "dudoso") return { contenido: "No se pudo proponer: no hay suficiente certeza de ese dato.", error: true };
        const cambia = v.tipo === "cambia" ? v.recuerdo.id : null;
        return bien(
          proponer(
            { accion: "recuerdo", texto: v.texto, fuente: origen, fuenteId: origen === "papel" || origen === "apunte" ? cita!.id : null, pagina: origen === "papel" ? cita!.pagina : null, certeza: v.certeza, sensible: v.sensible, cambia },
            cambia ? `Cambiar un recuerdo por: ${v.texto}` : `Recordar: ${v.texto}`,
            cita ? procedenciaDe(cita) : null,
          ),
        );
      }
      case "proponer_nota": {
        const nota = typeof e.texto === "string" ? e.texto.trim().slice(0, 2000) : "";
        if (!nota) return { contenido: "Falta el texto.", error: true };
        return bien(proponer({ accion: "nota", texto: nota }, `Guardar la nota: ${nota.replace(/\s+/g, " ").slice(0, 80)}`, null));
      }
      default:
        return { contenido: "Esa herramienta no existe en Nemi.", error: true };
    }
  };

  for (let vuelta = 0; vuelta < VUELTAS_MAXIMAS; vuelta++) {
    const restante = TIEMPO_MAXIMO_MS - (o.reloj() - inicio);
    if (restante <= 1_000 || micros >= tope) break;
    const yaDicho = dicho;
    const alTexto = o.alAvance ? (t: string): void => o.alAvance!(textoDeAvance([yaDicho, t].filter(Boolean).join("\n\n"))) : undefined;
    const r = await o.llamar({ modelo, sistema, momento, mensajes, herramientas: HERRAMIENTAS, salidaMaxima: salidaMaximaPara(tarea), esfuerzo: esfuerzoPara(tarea), plazo: restante }, alTexto);
    llamadas++;
    if (!r.ok) {
      if (!dicho) return { ...sinClaude(r.motivo, TEXTO_DE_FALLA[r.motivo], micros, llamadas, modelo), fuentesEnviadas: fuentes.length };
      break;
    }
    micros += costoEnMicros(modelo, r.uso);
    if (r.paro === "refusal") return { ...sinClaude("rechazo", "Claude prefirió no contestar eso. Te dejo lo que hay en tu teléfono.", micros, llamadas, modelo), fuentesEnviadas: fuentes.length };
    const textos = r.bloques.filter((b): b is { type: "text"; text: string } => b.type === "text" && typeof (b as { text?: unknown }).text === "string").map((b) => b.text.trim());
    if (textos.join("")) dicho = [dicho, ...textos].filter(Boolean).join("\n\n");
    if (r.paro === "max_tokens") cortada = true;
    // Si a media respuesta contestó otro modelo, lo de antes del cambio no se regresa ni se ejecuta (así lo pide la API).
    const deVuelta = bloquesParaRegresar(r.bloques);
    const usos = deVuelta.filter((b): b is { type: "tool_use"; id: string; name: string; input: unknown } => b.type === "tool_use" && typeof (b as { id?: unknown }).id === "string");
    if (r.paro !== "tool_use" || !usos.length) break;
    mensajes.push({ role: "assistant", content: deVuelta });
    mensajes.push({
      role: "user",
      content: usos.map((u) => {
        const x = usar(u.name, u.input);
        return { type: "tool_result" as const, tool_use_id: u.id, content: x.contenido, ...(x.error ? { is_error: true } : {}) };
      }),
    });
  }

  if (!dicho.trim() && !propuestas.length) return { ...sinClaude("otro", TEXTO_DE_FALLA.otro, micros, llamadas, modelo), fuentesEnviadas: fuentes.length };

  // Una fuente con órdenes escondidas: lo que se propuso en esta vuelta no se acepta, venga de donde venga.
  const contaminada = fuentes.some((c) => c.clase === "papel" && traeOrdenes(c.texto));
  const aceptadas = contaminada ? [] : propuestas;
  const crudo = dicho.trim() || "Lo dejé listo para que lo apruebes.";
  const { texto: ordenado, citas } = ordenarCitas(crudo, fuentes);
  const veredicto = citas.length || tarea !== "platica" ? certezaDe(ordenado, citas) : null;
  const notas: string[] = [];
  if (contaminada) notas.push(AVISO_DE_ORDENES);
  if (cortada) notas.push("La respuesta se cortó por larga. Pregúntame la parte que te falte.");
  if (veredicto?.motivo) notas.push(veredicto.motivo);
  if (!veredicto) notas.push("Esto no salió de lo que guardaste: es conocimiento general de Claude.");
  return {
    respuesta: respuestaDe(ordenado, {
      citas,
      certeza: veredicto?.nivel ?? null,
      propuestas: aceptadas,
      fichas: [],
      sugerencias: [],
      habilidad: ruta.local.habilidad,
      cerebro: "claude",
      ir: citas[0]?.clase === "papel" ? { a: "papel", id: citas[0].id, rotulo: `Abrir ${citas[0].titulo}${citas[0].pagina ? `, página ${citas[0].pagina}` : ""}` } : null,
      nota: notas.length ? notas.join(" ") : null,
    }),
    micros,
    llamadas,
    modelo,
    falla: null,
    fuentesEnviadas: fuentes.length,
  };
}

const procedenciaDe = (c: Cita): string => (c.clase === "papel" ? `«${c.titulo}»${c.pagina ? `, página ${c.pagina}` : ""}` : c.clase === "nota" ? "Una nota tuya" : c.clase === "recuerdo" ? "Un recuerdo" : "Un pendiente");
