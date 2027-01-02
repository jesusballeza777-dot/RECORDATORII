// Los avisos del compañero. Historia: «De 8:30 a 10 pm, siempre» (0.12.0, cada dos horas), «Cada tres horas» (0.13.0)
// y, desde la 0.14.0, de fábrica **uno o dos al día**: el de la mañana (8:30, siempre) y uno por la tarde (5:30) solo
// si ese día todavía queda algo. El dueño pidió aplicar la investigación que lo recomienda (un aviso sirve para el
// momento, y muchos avisos fijos no ayudan a volver); «cada tres horas» sigue disponible en Ajustes. En ese ritmo
// suena aunque no haya nada pendiente, y entonces el compañero da un ánimo o cuenta un dato. Regla pura.
// Silencio solo: se preparan tres días y se renuevan al abrir Nemi; si no se abre en tres días, deja de avisar.
// Viaja con los avisos de hábitos (misma vuelta, mismo prefijo) con un «hábito» reservado, igual que el repaso.
// El texto de un aviso queda fijo cuando se le encarga al teléfono, así que la clave lleva una huella del texto: si
// cambia lo que hay que decir (se completó el pendiente, se agregó otro), el aviso viejo se retira y se encarga el nuevo.
// Se preparan tres días; se renuevan cada vez que se abre Nemi.
import { horaLocal, hoyLocal, localAUTC, sumarDias } from "../dominio/fechas.ts";
import { nuevoComienzo } from "./comienzo.ts";
import { DATOS_CURIOSOS } from "./curiosos.ts";
import { tocaEseDia, type HabitoMedible } from "./habitos.ts";
import { PREFIJO_DE_HABITO, type Recordatorio } from "./recordatorios.ts";

export const ID_DE_PULSO = "@pulso";
/** De 8:30 de la mañana a 8:30 de la noche, cada tres horas. A las 10 de la noche va el cierre. Seis avisos al día. */
export const HORAS_DE_PULSO: readonly string[] = ["08:30", "11:30", "14:30", "17:30", "20:30"];
export const HORA_DE_CIERRE = "22:00";
/** Con pocos avisos: el de la mañana va siempre; el de la tarde, solo si ese día queda algo por hacer. */
export const HORA_DE_MANANA = "08:30";
export const HORA_DE_TARDE = "17:30";
export type RitmoDeAvisos = "pocos" | "tres_horas";
export const RITMO_DE_FABRICA: RitmoDeAvisos = "pocos";
export const DIAS_DE_PULSO = 3;

export const esDePulso = (clave: string): boolean => clave.startsWith(`${PREFIJO_DE_HABITO}${ID_DE_PULSO}:`);

export interface Pulso extends Recordatorio {
  titulo: string;
  cuerpo: string;
}

export const ANIMOS: readonly string[] = [
  "Vas bien. Un paso chico también cuenta.",
  "Respira hondo y toma agua. Luego seguimos.",
  "Estira la espalda un minuto. Tu cuerpo lo agradece.",
  "Lo que hagas hoy, aunque sea poco, ya es avance.",
  "Si algo se atoró, empieza por la parte más fácil.",
  "No tienes que poder con todo hoy. Elige una cosa.",
  "Levanta la vista de la pantalla un momento. Aquí sigo.",
  "Hecho es mejor que perfecto.",
];

/** Una huella corta y estable de un texto (no es de seguridad: solo distingue un aviso de otro). */
export function huellaCorta(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export interface EntradaDePulsos {
  ahora: string;
  zona: string;
  /** El dueño puede apagarlos en Ajustes. */
  activos: boolean;
  /** Uno o dos al día (de fábrica) o cada tres horas. */
  ritmo: RitmoDeAvisos;
  /** «Ocultar contenido»: el aviso no dice de qué pendiente se trata. */
  ocultar: boolean;
  /** Cómo se llama el compañero: firma el aviso. */
  nombre: string;
  /** Pendientes sin hacer y sin cancelar. */
  fichas: readonly { titulo: string; dia: string; aviso: string | null }[];
  habitos: readonly (HabitoMedible & { id: string; nombre: string })[];
  marcas: readonly { habito: string; dia: string }[];
  /** Los días que ya llevan repaso («¿Cumpliste hoy?»): ahí el cierre no se repite. */
  diasConRepaso: ReadonlySet<string>;
  /** La hora del repaso, si está encendido. El cierre suena a esa misma hora. */
  horaDeRepaso: string | null;
}

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** Lo que dice el aviso de un día y una hora. Con `ocultar` no nombra ningún pendiente. */
export function textoDePulso(x: EntradaDePulsos, dia: string, hora: string, turno: number): { titulo: string; cuerpo: string } {
  const firma = x.nombre || "Nemi";
  if (hora === "cierre") return { titulo: `${firma}: cierre del día`, cuerpo: "Toca para ver cómo te fue hoy y dejar listo mañana." };
  const delDia = x.fichas.filter((f) => f.dia === dia);
  const instante = localAUTC(`${dia}T${hora}`, x.zona);
  const conHora = delDia.filter((f) => f.aviso && f.aviso > instante).sort((a, b) => (a.aviso! < b.aviso! ? -1 : 1));
  const sinHora = delDia.filter((f) => !f.aviso);
  const sigue = conHora[0];
  const marcadas = new Set(x.marcas.filter((m) => m.dia === dia).map((m) => m.habito));
  const habitos = x.habitos.filter((h) => tocaEseDia(h, dia) && !marcadas.has(h.id));

  if (hora === HORAS_DE_PULSO[0]) {
    // (0.14.0) En un «nuevo comienzo» (lunes, primero de mes, año nuevo) el aviso de la mañana lo dice al empezar.
    const inicio = nuevoComienzo(dia);
    const conComienzo = (y: { titulo: string; cuerpo: string }): { titulo: string; cuerpo: string } => (inicio ? { titulo: y.titulo, cuerpo: `${inicio.corto}. ${y.cuerpo}` } : y);
    if (!delDia.length) return conComienzo({ titulo: `Buenos días, de parte de ${firma}`, cuerpo: habitos.length ? `Hoy no tienes pendientes. Te ${habitos.length === 1 ? "espera un hábito" : `esperan ${habitos.length} hábitos`}.` : "Hoy no tienes pendientes. Buen día para adelantar algo." });
    if (x.ocultar) return conComienzo({ titulo: `Buenos días, de parte de ${firma}`, cuerpo: `Hoy tienes ${plural(delDia.length, "pendiente", "pendientes")}. Toca para ${delDia.length === 1 ? "verlo" : "verlos"}.` });
    return conComienzo({ titulo: `Buenos días: hoy tienes ${plural(delDia.length, "pendiente", "pendientes")}`, cuerpo: sigue ? `Primero: ${sigue.titulo}, a las ${horaLocal(sigue.aviso!, x.zona)}.` : `Empieza por: ${sinHora[0]?.titulo ?? delDia[0]!.titulo}.` });
  }
  if (sigue) return x.ocultar ? { titulo: firma, cuerpo: "Tienes algo más tarde. Toca para verlo." } : { titulo: `Sigue: ${sigue.titulo}`, cuerpo: `A las ${horaLocal(sigue.aviso!, x.zona)}. ${firma} te avisa a su hora.` };
  if (sinHora.length && turno % 2 === 0) return x.ocultar ? { titulo: firma, cuerpo: `Te ${sinHora.length === 1 ? "queda 1 pendiente" : `quedan ${sinHora.length} pendientes`} por hoy. Toca para ${sinHora.length === 1 ? "verlo" : "verlos"}.` } : { titulo: `Te ${sinHora.length === 1 ? "queda 1 pendiente" : `quedan ${sinHora.length} pendientes`} por hoy`, cuerpo: `Por ejemplo: ${sinHora[0]!.titulo}.` };
  if (habitos.length && turno % 3 === 1 && hora >= "17:30") return x.ocultar ? { titulo: firma, cuerpo: "Te falta un hábito por hoy. Toca para verlo." } : { titulo: `¿Ya hiciste «${habitos[0]!.nombre}»?`, cuerpo: "Si ya, toca para marcarlo. Si no, todavía hay tiempo." };
  // Nada que recordar: un ánimo o un dato, alternados. Los datos son de una lista comprobada, nunca inventados.
  if (turno % 2 === 0) return { titulo: `${firma} dice`, cuerpo: ANIMOS[turno % ANIMOS.length]! };
  return { titulo: `${firma}: ¿sabías que…?`, cuerpo: DATOS_CURIOSOS[turno % DATOS_CURIOSOS.length]!.texto };
}

/**
 * El aviso de la tarde cuando hay pocos avisos: dice lo que queda de ese día, o null si no queda nada (y entonces no
 * suena). Nunca es un ánimo ni un dato: si suena, es porque hay algo tuyo que recordar.
 */
export function textoDeTarde(x: EntradaDePulsos, dia: string): { titulo: string; cuerpo: string } | null {
  const firma = x.nombre || "Nemi";
  const delDia = x.fichas.filter((f) => f.dia === dia);
  const instante = localAUTC(`${dia}T${HORA_DE_TARDE}`, x.zona);
  const sigue = delDia.filter((f) => f.aviso && f.aviso > instante).sort((a, b) => (a.aviso! < b.aviso! ? -1 : 1))[0];
  const sinHora = delDia.filter((f) => !f.aviso);
  const marcadas = new Set(x.marcas.filter((m) => m.dia === dia).map((m) => m.habito));
  const habitos = x.habitos.filter((h) => tocaEseDia(h, dia) && !marcadas.has(h.id));
  const quedan = `Te ${sinHora.length === 1 ? "queda 1 pendiente" : `quedan ${sinHora.length} pendientes`} por hoy`;
  if (x.ocultar) {
    if (sinHora.length) return { titulo: firma, cuerpo: `${quedan}. Toca para ${sinHora.length === 1 ? "verlo" : "verlos"}.` };
    if (sigue) return { titulo: firma, cuerpo: "Tienes algo más tarde. Toca para verlo." };
    return habitos.length ? { titulo: firma, cuerpo: "Te falta un hábito por hoy. Toca para verlo." } : null;
  }
  if (sinHora.length) return { titulo: quedan, cuerpo: sigue ? `Por ejemplo: ${sinHora[0]!.titulo}. Y a las ${horaLocal(sigue.aviso!, x.zona)}, ${sigue.titulo}.` : `Por ejemplo: ${sinHora[0]!.titulo}.` };
  if (sigue) return { titulo: `Sigue: ${sigue.titulo}`, cuerpo: `A las ${horaLocal(sigue.aviso!, x.zona)}. ${firma} te avisa a su hora.` };
  return habitos.length ? { titulo: `¿Ya hiciste «${habitos[0]!.nombre}»?`, cuerpo: "Si ya, toca para marcarlo. Si no, todavía hay tiempo." } : null;
}

/** Los avisos del compañero de los próximos días, del más cercano al más lejano. */
export function pulsosDe(x: EntradaDePulsos, dias: number = DIAS_DE_PULSO): Pulso[] {
  if (!x.activos) return [];
  const hoy = hoyLocal(x.ahora, x.zona);
  const salida: Pulso[] = [];
  const cierre = x.horaDeRepaso && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.horaDeRepaso) ? x.horaDeRepaso : HORA_DE_CIERRE;
  for (let i = 0; i < dias; i++) {
    const dia = sumarDias(hoy, i);
    const numero = Number(dia.replace(/-/g, ""));
    const poner = (hora: string, clase: string, turno: number, texto?: { titulo: string; cuerpo: string } | null): void => {
      const instante = localAUTC(`${dia}T${hora}`, x.zona);
      if (instante <= x.ahora) return;
      const t = texto ?? textoDePulso(x, dia, clase, turno);
      salida.push({ id: `${PREFIJO_DE_HABITO}${ID_DE_PULSO}:${dia}:${hora.replace(":", "")}-${huellaCorta(`${t.titulo}|${t.cuerpo}`)}`, habito: ID_DE_PULSO, dia, instante, ...t });
    };
    if (x.ritmo === "pocos") {
      // Uno o dos: el de la mañana siempre, el de la tarde solo si ese día queda algo. Sin cierre: para eso está el repaso.
      poner(HORA_DE_MANANA, HORA_DE_MANANA, numero);
      const tarde = textoDeTarde(x, dia);
      if (tarde) poner(HORA_DE_TARDE, HORA_DE_TARDE, numero, tarde);
      continue;
    }
    HORAS_DE_PULSO.forEach((hora, n) => poner(hora, hora, numero + n));
    // A las diez: si ese día ya lleva repaso, suena el repaso; si no, el cierre.
    if (!x.diasConRepaso.has(dia) && cierre > HORAS_DE_PULSO[HORAS_DE_PULSO.length - 1]!) poner(cierre, "cierre", numero);
  }
  return salida;
}
