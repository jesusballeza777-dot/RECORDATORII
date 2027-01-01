// El tablero: cuatro cuadros que el dueño pidió. Aquí se arman los tres primeros con puras cuentas; el cuarto (el
// compañero) lo arma la pantalla con lo que ya calcula nucleo/companero.ts y nucleo/atuendo.ts. Regla pura.
import { diaDeSemanaDe, hoyLocal, lunesDe, sumarDias } from "../dominio/fechas.ts";
import { metaDeSemana, tocaEseDia, type HabitoMedible } from "./habitos.ts";
import { nivelDe } from "./memoria.ts";
import { microsDeCentavos, porcentajeDelTope, textoDeMicros } from "./modelos.ts";

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];

export interface DiaDeLaSemana {
  dia: string;
  letra: string;
  /** Pendientes de ese día: cuántos había y cuántos se hicieron. */
  total: number;
  hechos: number;
  /** Hábitos marcados ese día. */
  marcas: number;
  esHoy: boolean;
  yaPaso: boolean;
}

export interface CuadroDeSemana {
  hoy: { total: number; hechos: number; faltan: number };
  atrasados: number;
  /** El próximo pendiente con hora, si hay. */
  sigue: { id: string; titulo: string; aviso: string } | null;
  dias: DiaDeLaSemana[];
  semana: { total: number; hechos: number; marcas: number; esperadas: number };
  /** Una frase que resume, sin regaños. */
  frase: string;
}

export function cuadroDeSemana(x: {
  ahora: string;
  zona: string;
  fichas: readonly { id: string; titulo: string; dia: string; hecha: number; aviso: string | null }[];
  habitos: readonly (HabitoMedible & { id: string; creado: string })[];
  marcas: readonly { habito: string; dia: string }[];
}): CuadroDeSemana {
  const hoy = hoyLocal(x.ahora, x.zona);
  const lunes = lunesDe(hoy);
  const vivos = new Set(x.habitos.map((h) => h.id));
  const dias: DiaDeLaSemana[] = [];
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lunes, i);
    const suyas = x.fichas.filter((f) => f.dia === dia);
    dias.push({ dia, letra: LETRAS[i]!, total: suyas.length, hechos: suyas.filter((f) => f.hecha).length, marcas: x.marcas.filter((m) => m.dia === dia && vivos.has(m.habito)).length, esHoy: dia === hoy, yaPaso: dia < hoy });
  }
  const deHoy = x.fichas.filter((f) => f.dia === hoy);
  const hechosHoy = deHoy.filter((f) => f.hecha).length;
  const sigue = x.fichas.filter((f) => !f.hecha && f.aviso && f.aviso > x.ahora).sort((a, b) => (a.aviso! < b.aviso! ? -1 : 1))[0] ?? null;
  const esperadas = x.habitos.reduce((n, h) => n + metaDeSemana(h, lunes, hoyLocal(h.creado, x.zona)), 0);
  const marcas = dias.reduce((n, d) => n + d.marcas, 0);
  const total = dias.reduce((n, d) => n + d.total, 0);
  const hechos = dias.reduce((n, d) => n + d.hechos, 0);
  const faltan = deHoy.length - hechosHoy;
  const frase = !deHoy.length
    ? "Hoy no tienes pendientes."
    : faltan === 0
      ? "Hoy ya quedó todo. Bien hecho."
      : hechosHoy === 0
        ? `Hoy tienes ${deHoy.length === 1 ? "1 pendiente" : `${deHoy.length} pendientes`}.`
        : `Llevas ${hechosHoy} de ${deHoy.length} de hoy.`;
  return {
    hoy: { total: deHoy.length, hechos: hechosHoy, faltan },
    atrasados: x.fichas.filter((f) => !f.hecha && f.dia < hoy).length,
    sigue: sigue ? { id: sigue.id, titulo: sigue.titulo, aviso: sigue.aviso! } : null,
    dias,
    semana: { total, hechos, marcas, esperadas },
    frase,
  };
}

/** Cuántos hábitos se esperan hoy y cuántos ya están marcados. */
export function habitosDeHoy(habitos: readonly (HabitoMedible & { id: string })[], marcas: readonly { habito: string; dia: string }[], hoy: string): { esperados: number; marcados: number } {
  const deHoy = new Set(marcas.filter((m) => m.dia === hoy).map((m) => m.habito));
  const esperados = habitos.filter((h) => tocaEseDia(h, hoy));
  return { esperados: esperados.length, marcados: esperados.filter((h) => deHoy.has(h.id)).length };
}

export interface CuadroDeLoGuardado {
  renglones: { clave: string; nombre: string; cuantos: number; detalle: string | null }[];
  /** De los recuerdos: cuántos son seguros, cuántos probables y cuántos delicados. */
  recuerdos: { verificados: number; probables: number; delicados: number };
  reglasDeOlvido: number;
  borrados: { papeles: number; recuerdos: number };
  /** Cuántos papeles leyó Claude (salieron del teléfono para leerse) y cuántos se leyeron aquí. */
  leidosPorClaude: number;
  leidosAqui: number;
  total: number;
}

export function cuadroDeLoGuardado(x: {
  pendientes: number;
  hechos: number;
  metas: number;
  habitos: number;
  notas: number;
  papeles: readonly { paginas: number; lector: string }[];
  recuerdos: readonly { certeza: number; sensible: number | boolean }[];
  olvidos: number;
  borrados: { papeles: number; recuerdos: number };
  movimientos: number;
}): CuadroDeLoGuardado {
  const paginas = x.papeles.reduce((n, p) => n + p.paginas, 0);
  const renglones = [
    { clave: "pendientes", nombre: "Pendientes", cuantos: x.pendientes, detalle: x.hechos ? `y ${x.hechos} ya hechos` : null },
    { clave: "habitos", nombre: "Hábitos", cuantos: x.habitos, detalle: null },
    { clave: "metas", nombre: "Metas", cuantos: x.metas, detalle: null },
    { clave: "notas", nombre: "Notas", cuantos: x.notas, detalle: null },
    { clave: "papeles", nombre: "Papeles", cuantos: x.papeles.length, detalle: paginas ? `${paginas} ${paginas === 1 ? "página" : "páginas"}` : null },
    { clave: "recuerdos", nombre: "Recuerdos", cuantos: x.recuerdos.length, detalle: null },
    { clave: "historial", nombre: "Movimientos en el historial", cuantos: x.movimientos, detalle: "nada se borra" },
  ];
  return {
    renglones,
    recuerdos: {
      verificados: x.recuerdos.filter((r) => nivelDe(r.certeza) === "verificado").length,
      probables: x.recuerdos.filter((r) => nivelDe(r.certeza) !== "verificado").length,
      delicados: x.recuerdos.filter((r) => !!r.sensible).length,
    },
    reglasDeOlvido: x.olvidos,
    borrados: x.borrados,
    leidosPorClaude: x.papeles.filter((p) => p.lector === "claude").length,
    leidosAqui: x.papeles.filter((p) => p.lector !== "claude").length,
    total: x.pendientes + x.hechos + x.metas + x.habitos + x.notas + x.papeles.length + x.recuerdos.length,
  };
}

export interface CuadroDelAsistente {
  /** Desde el primer día del mes. */
  preguntas: number;
  propuestas: number;
  aprobadas: number;
  rechazadas: number;
  frenadas: number;
  /** Veces que algo salió del teléfono hacia Claude, y las que fallaron. */
  conClaude: number;
  fallas: number;
  papelesLeidos: number;
  gasto: { micros: number; texto: string; tope: string | null; porcentaje: number | null; queda: string | null };
  /** Una frase sobre dónde se contestó. */
  frase: string;
}

export function cuadroDelAsistente(x: { cuenta: Readonly<Record<string, number>>; gastoDelMes: number; topeEnCentavos: number; claudeEncendido: boolean }): CuadroDelAsistente {
  const n = (k: string): number => x.cuenta[k] ?? 0;
  const conClaude = n("claude") + n("papel_leido");
  const preguntas = n("pregunta");
  const tope = x.topeEnCentavos > 0 ? microsDeCentavos(x.topeEnCentavos) : 0;
  return {
    preguntas,
    propuestas: n("propuesta"),
    aprobadas: n("aprobada"),
    rechazadas: n("rechazada"),
    frenadas: n("frenada"),
    conClaude,
    fallas: n("claude_fallo"),
    papelesLeidos: n("papel_leido"),
    gasto: {
      micros: x.gastoDelMes,
      texto: textoDeMicros(x.gastoDelMes),
      tope: tope ? textoDeMicros(tope) : null,
      porcentaje: porcentajeDelTope(x.gastoDelMes, x.topeEnCentavos),
      queda: tope ? textoDeMicros(Math.max(0, tope - x.gastoDelMes)) : null,
    },
    frase: !x.claudeEncendido
      ? "Todo se contestó dentro de tu teléfono. Nada salió a internet."
      : conClaude === 0
        ? "Claude está conectado, pero este mes todo se contestó dentro de tu teléfono."
        : `Este mes ${conClaude === 1 ? "1 respuesta usó" : `${conClaude} respuestas usaron`} a Claude. Lo demás se contestó dentro de tu teléfono.`,
  };
}

/** El día de la semana de hoy, de 0 (lunes) a 6: para resaltar su barra. */
export const indiceDeHoy = (hoy: string): number => diaDeSemanaDe(hoy) - 1;
