// Corregir hablando lo que todavía no se guarda: «no, mejor a las siete», «mejor el viernes», «quita la segunda».
// Reglas puras. Una corrección solo cambia la propuesta que está en pantalla; nunca toca algo ya guardado.
import { horaLocal, localAUTC, textoDeDiaHablado } from "../dominio/fechas.ts";
import { coincidencia, type FichaVisible, type Propuesta } from "./captura.ts";
import { afinar } from "./oido.ts";
import { leerCuando, leerOrden, limpiar, planoAlineado, MAXIMO_DE_PARTES, type Borrador, type OpcionDeHora } from "./entender.ts";

/** Las propuestas que se pueden corregir con la voz. */
export type Corregible = Extract<Propuesta, { tipo: "revisar" | "elegir_hora" | "falta_hora" | "varias" }>;

export type Correccion =
  /** No era una corrección: se trata como una frase nueva. */
  | { tipo: "no_es" }
  | { tipo: "descartar" }
  /** «Guárdalo»: la pantalla guarda igual que con el botón. */
  | { tipo: "confirmar" }
  | { tipo: "cambio"; propuesta: Propuesta; dice: string }
  /** Era una corrección, pero no se pudo aplicar. La propuesta sigue como estaba. */
  | { tipo: "duda"; mensaje: string };

export const esCorregible = (p: Propuesta | null): p is Corregible => !!p && (p.tipo === "revisar" || p.tipo === "elegir_hora" || p.tipo === "falta_hora" || p.tipo === "varias");

export const MENSAJES_DE_CORRECCION = {
  varias: "Con varias tareas puedo quitar una («quita la segunda»), agregar otra («también comprar pan»), guardarlas o descartarlas.",
  faltaLaHora: "Antes dime la hora, o di «sin alarma».",
  yaExiste: "Ya tienes una igual. Confírmalo con el botón.",
  unaSola: "Solo hay una tarea. Di «descarta» para quitarla.",
  queCambio: "¿Qué cambio? Di, por ejemplo, «mejor a las siete» o «mejor el viernes».",
  queAgrego: "Di la tarea completa, por ejemplo «también comprar pan».",
  paraGuardar: "Para guardar di «guárdalo» o toca el botón.",
  esaYaPaso: "Esa hora ya pasó. Di otra.",
} as const;

const DESCARTAR =
  /^(?:no|no gracias|mejor no|ya no|nada|olvidalo|olvidala|descarta(?:r|lo|la|las)?|cancela(?:r|lo|la|las)?|borra(?:r|lo|la|las)?|elimina(?:r|lo|la|las)?|quita(?:lo|la|las)|quita es[ea]|no lo guardes|no guardes)$/;
const CONFIRMAR = /^(?:si |ok |va |sale )?(?:guarda(?:r|lo|la|las|los)?|confirma(?:r|lo|la)?|asi esta bien|esta bien asi|asi dejalo|dejalo asi)$/;
const SIN_ALARMA = /^(?:(?:no|mejor|pero) )*(?:sin (?:alarma|aviso|hora)|quita(?:le)? (?:la |el )?(?:alarma|aviso|hora)|no me avises|que no (?:me avise|suene))$/;
const QUITAR = /^quita(?:r|me)? (?:la |el )?(?:(primer[ao]?|segund[ao]|tercer[ao]?|cuart[ao]|quint[ao]|sext[ao]|septim[ao]|octav[ao]|noven[ao]|decim[ao]|ultim[ao])|(?:numero )?(\d{1,2}))$/;
const AGREGAR = /^(?:y )?(?:(?:agrega|anade|anota|pon|apunta)(?:me)? )?(?:tambien|ademas) +(.+)$/;
/** Lo que anuncia un cambio: «no», «mejor», «cámbialo a»… Puede venir vacío («a las siete» a secas también corrige). */
const MARCA = /^(?:(?:no|mejor|perdon|bueno|pero|ay)(?: |$))*(?:(?:cambia(?:lo|la|le)?|pon(?:lo|la|le)|pasa(?:lo|la)|mueve(?:lo|la)|deja(?:lo|la)|que sea|es|seria)(?: |$))?/;
/** Un «sí» suelto no guarda nada: guardar pide decirlo completo o tocar el botón. */
const AFIRMACION = /^(?:si|ok|okay|va|sale|listo|correcto|exacto|asi|aja|bueno|esta bien)$/;
/** La respuesta a «¿de mañana o de tarde?». */
const PARTE_DEL_DIA = /^(?:(?:es |la )?(?:de|en|por) )?la (manana|tarde|noche|madrugada)$|^(am|pm)$/;
const RELLENO = /\b(?:la hora|el dia|la fecha|la alarma|el aviso|que sea|por favor|para|a|al|el|la|en|de)\b/g;
const ORDEN = ["primer", "segund", "tercer", "cuart", "quint", "sext", "septim", "octav", "noven", "decim"];

/** El mismo aviso a la misma hora local, pero en otro día. null si esa hora no existe ese día o ya pasó. */
function mover(aviso: string, dia: string, zona: string, ahora: string): string | null {
  try {
    const nuevo = localAUTC(`${dia}T${horaLocal(aviso, zona)}`, zona);
    return nuevo > ahora ? nuevo : null;
  } catch {
    return null;
  }
}

const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * ¿Lo que se dijo corrige la propuesta que está en pantalla? Si sí, devuelve la propuesta corregida y qué cambió.
 * No guarda nada. `fichas` sirve para volver a avisar si el pendiente corregido ya existe ese día.
 */
export function corregir(p: Corregible, dicho: string, ahora: string, zona: string, fichas: readonly FichaVisible[] = []): Correccion {
  // «Mejor 7 pm», «a las seis treinta»: las horas se acomodan igual que en un dictado nuevo.
  const frase = afinar(dicho);
  const original = limpiar(frase);
  const t = planoAlineado(original);
  if (!t) return { tipo: "no_es" };
  const dudar = (mensaje: string): Correccion => ({ tipo: "duda", mensaje });
  const revisar = (titulo: string, dia: string, aviso: string | null, dice: string): Correccion => ({
    tipo: "cambio",
    propuesta: { tipo: "revisar", titulo, dia, aviso, coincide: coincidencia(fichas, titulo, dia) },
    dice,
  });

  if (DESCARTAR.test(t)) return { tipo: "descartar" };
  if (CONFIRMAR.test(t)) {
    if (p.tipo === "elegir_hora" || p.tipo === "falta_hora") return dudar(MENSAJES_DE_CORRECCION.faltaLaHora);
    if (p.tipo === "revisar" && p.coincide) return dudar(MENSAJES_DE_CORRECCION.yaExiste);
    return { tipo: "confirmar" };
  }
  if (SIN_ALARMA.test(t)) {
    if (p.tipo === "varias") return dudar(MENSAJES_DE_CORRECCION.varias);
    return revisar(p.titulo, p.dia, null, "Quedó sin alarma.");
  }

  if (AFIRMACION.test(t)) return dudar(MENSAJES_DE_CORRECCION.paraGuardar);
  const parte = t.match(PARTE_DEL_DIA);
  if (parte && p.tipo === "elegir_hora") {
    const deTarde = parte[2] ? parte[2] === "pm" : parte[1] === "tarde" || parte[1] === "noche";
    const elegida = p.opciones.find((o) => Number(o.hora.slice(0, 2)) >= 12 === deTarde);
    if (!elegida) return dudar(MENSAJES_DE_CORRECCION.esaYaPaso);
    return revisar(p.titulo, p.dia, elegida.aviso, `Quedó a las ${elegida.hora}.`);
  }

  const quitar = t.match(QUITAR);
  if (quitar) {
    if (p.tipo !== "varias") return dudar(MENSAJES_DE_CORRECCION.unaSola);
    const palabra = quitar[1];
    const n = palabra ? (palabra.startsWith("ultim") ? p.partes.length : ORDEN.findIndex((o) => palabra.startsWith(o)) + 1) : Number(quitar[2]);
    const fuera = p.partes[n - 1];
    if (!fuera) return dudar(`Solo hay ${p.partes.length} tareas.`);
    const quedan = p.partes.filter((_, i) => i !== n - 1);
    const dice = `Quité «${fuera.titulo}».`;
    if (quedan.length === 1) return revisar(quedan[0]!.titulo, quedan[0]!.dia, quedan[0]!.aviso, dice);
    return { tipo: "cambio", propuesta: { tipo: "varias", partes: quedan, unida: null }, dice };
  }

  const agregar = t.match(AGREGAR);
  if (agregar) {
    if (p.tipo === "elegir_hora" || p.tipo === "falta_hora") return dudar(MENSAJES_DE_CORRECCION.faltaLaHora);
    const partes: Borrador[] = p.tipo === "varias" ? p.partes : [{ titulo: p.titulo, dia: p.dia, aviso: p.aviso, diaDicho: true }];
    if (partes.length >= MAXIMO_DE_PARTES) return dudar(`Son muchas a la vez. Guarda estas ${partes.length} y sigue con las demás.`);
    const nueva = leerOrden(original.slice(original.length - agregar[1]!.length), ahora, zona);
    if (nueva.tipo !== "alta") return dudar(nueva.tipo === "duda" ? nueva.mensaje : MENSAJES_DE_CORRECCION.queAgrego);
    // Como al dictar varias seguidas: la que no dice día hereda el de la anterior.
    const parte: Borrador = { titulo: nueva.titulo, dia: nueva.diaDicho ? nueva.dia : partes[partes.length - 1]!.dia, aviso: nueva.aviso, diaDicho: nueva.diaDicho };
    return { tipo: "cambio", propuesta: { tipo: "varias", partes: [...partes, parte], unida: null }, dice: `Agregué «${parte.titulo}».` };
  }

  // --- Cambiar el día, la hora o el título ---
  const marca = t.match(MARCA)![0];
  const resto = t.slice(marca.length).trim();
  const restoOriginal = original.slice(original.length - resto.length);
  if (!resto) return marca.trim() ? dudar(MENSAJES_DE_CORRECCION.queCambio) : { tipo: "no_es" };
  const diaBase = p.tipo === "varias" ? undefined : p.dia;
  const c = leerCuando(resto, ahora, zona, diaBase);
  if (!c.ok) return marca ? dudar(c.duda.mensaje) : { tipo: "no_es" };
  const tramos = c.tramos.map(([ini, fin]) => [ini - (resto.slice(0, ini).match(/\bpara $/)?.[0].length ?? 0), fin] as const);
  let sobra = resto;
  for (const [ini, fin] of tramos) sobra = sobra.slice(0, ini) + " ".repeat(fin - ini) + sobra.slice(fin);
  sobra = sobra.replace(RELLENO, " ").trim();
  const hablaDeCuando = c.diaDicho || c.horaDicha;

  if (!sobra && hablaDeCuando) {
    if (p.tipo === "varias") return dudar(MENSAJES_DE_CORRECCION.varias);
    const [uno, otro] = c.dias;
    if (otro) {
      // «mejor en ocho días»: dos lecturas. Sin hora dicha, cada día conserva la hora que ya tenía el borrador.
      const conHora = (d: { dia: string; aviso: string | null }): { dia: string; aviso: string | null } | null => {
        if (c.horaDicha || p.tipo !== "revisar" || !p.aviso) return { dia: d.dia, aviso: d.aviso };
        const aviso = mover(p.aviso, d.dia, zona, ahora);
        return aviso ? { dia: d.dia, aviso } : null;
      };
      const a = conHora(uno!);
      const b = conHora(otro);
      if (!a || !b) return dudar("Esa hora no existe o ya pasó en uno de esos días. Di también la hora.");
      return { tipo: "cambio", propuesta: { tipo: "elegir_dia", titulo: p.titulo, opciones: [a, b], motivo: "dos_lecturas" }, dice: "¿Cuál de los dos días?" };
    }
    const { dia, aviso, opciones } = uno!;
    const elDia = mayuscula(textoDeDiaHablado(dia));
    if (c.horaDicha) {
      if (opciones) return { tipo: "cambio", propuesta: { tipo: "elegir_hora", titulo: p.titulo, dia, opciones }, dice: c.diaDicho ? `${elDia}. ¿De mañana o de tarde?` : "¿De mañana o de tarde?" };
      const hora = horaLocal(aviso!, zona);
      return revisar(p.titulo, dia, aviso, c.diaDicho ? `Cambié a ${textoDeDiaHablado(dia)}, ${hora}.` : `Cambié la hora: ${hora}.`);
    }
    // Solo cambió el día: la hora que ya había se conserva, si ese día existe y no ha pasado.
    const dice = `Cambié el día: ${textoDeDiaHablado(dia)}.`;
    if (p.tipo === "falta_hora") return { tipo: "cambio", propuesta: { ...p, dia }, dice };
    if (p.tipo === "elegir_hora") {
      // Todas las horas que se dijeron (las de hoy y las que se ofrecían para mañana) pasan al día nuevo. Lo de «mañana»
      // y «ya pasó» era del día anterior de la propuesta: no se arrastra.
      const movidas: OpcionDeHora[] = [];
      for (const o of [...p.opciones, ...(p.otroDia ?? [])]) {
        const nuevo = mover(o.aviso, dia, zona, ahora);
        if (nuevo && !movidas.some((x) => x.aviso === nuevo)) movidas.push({ hora: o.hora, aviso: nuevo });
      }
      movidas.sort((x, y) => (x.aviso < y.aviso ? -1 : 1));
      if (!movidas.length) return dudar(`${elDia} a esa hora ya pasó. Di también la hora.`);
      const { otroDia: _otroDia, yaPaso: _yaPaso, ...sinMananas } = p;
      return { tipo: "cambio", propuesta: { ...sinMananas, dia, opciones: movidas }, dice };
    }
    if (!p.aviso) return revisar(p.titulo, dia, null, dice);
    const movido = mover(p.aviso, dia, zona, ahora);
    if (!movido) return dudar(`${elDia} a las ${horaLocal(p.aviso, zona)} ya pasó o no existe. Di también la hora.`);
    return revisar(p.titulo, dia, movido, dice);
  }

  // Trae un título nuevo. Sin «no» o «mejor» por delante es otra frase, no una corrección.
  if (!marca.trim()) return { tipo: "no_es" };
  if (p.tipo === "varias") return dudar(MENSAJES_DE_CORRECCION.varias);
  const nueva = leerOrden(restoOriginal, ahora, zona, p.dia);
  if (nueva.tipo === "duda") return dudar(nueva.mensaje);
  if (nueva.tipo !== "alta" && nueva.tipo !== "elegir_hora" && nueva.tipo !== "falta_hora") return dudar(MENSAJES_DE_CORRECCION.queCambio);
  const dice = `Ahora dice «${nueva.titulo}».`;
  if (nueva.tipo === "elegir_hora") return { tipo: "cambio", propuesta: { tipo: "elegir_hora", titulo: nueva.titulo, dia: nueva.dia, opciones: nueva.opciones }, dice };
  if (nueva.tipo === "falta_hora") return { tipo: "cambio", propuesta: { tipo: "falta_hora", titulo: nueva.titulo, dia: nueva.dia }, dice };
  if (nueva.aviso || p.tipo === "falta_hora") return revisar(nueva.titulo, nueva.dia, nueva.aviso, dice);
  // No dijo hora: se conserva la que ya había (o la pregunta de mañana o tarde que seguía abierta).
  if (p.tipo === "elegir_hora") {
    const movidas = p.opciones.map((o) => ({ hora: o.hora, aviso: mover(o.aviso, nueva.dia, zona, ahora) })).filter((o): o is OpcionDeHora => !!o.aviso);
    if (!movidas.length) return dudar("Esa hora ya pasó ese día. Di también la hora.");
    return { tipo: "cambio", propuesta: { tipo: "elegir_hora", titulo: nueva.titulo, dia: nueva.dia, opciones: movidas }, dice };
  }
  if (!p.aviso) return revisar(nueva.titulo, nueva.dia, null, dice);
  const movido = mover(p.aviso, nueva.dia, zona, ahora);
  if (!movido) return dudar(`Ese día a las ${horaLocal(p.aviso, zona)} ya pasó o no existe. Di también la hora.`);
  return revisar(nueva.titulo, nueva.dia, movido, dice);
}
