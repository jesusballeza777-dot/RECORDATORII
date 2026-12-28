// Reportes de la semana, el mes, el trimestre y el año. Reglas puras: se arman solos con lo que ya está guardado.
// Un reporte cuenta, no califica: dice qué pasó y deja las conclusiones a la persona.
import { diaDeSemanaDe, horaLocal, hoyLocal, lunesDe, mesDeUnDia, sumarDias, sumarMeses, ultimoDiaDelMes } from "../dominio/fechas.ts";
import { metaDeSemana, type HabitoMedible } from "./habitos.ts";

export type Periodo = "semana" | "mes" | "trimestre" | "anio";

export interface Tramo {
  periodo: Periodo;
  /** Primer y último día, los dos incluidos. */
  desde: string;
  hasta: string;
  titulo: string;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const mesDe = (dia: string): string => MESES[Number(dia.slice(5, 7)) - 1]!;
const numeroDe = (dia: string): number => Number(dia.slice(8, 10));

/** El tramo que contiene ese día; `atras` = 1 es el anterior, 2 el de antes, y así. */
export function tramoDe(periodo: Periodo, dia: string, atras = 0): Tramo {
  if (periodo === "semana") {
    const desde = sumarDias(lunesDe(dia), -7 * atras);
    const hasta = sumarDias(desde, 6);
    const inicio = desde.slice(0, 7) === hasta.slice(0, 7) ? `${numeroDe(desde)}` : `${numeroDe(desde)} de ${mesDe(desde)}`;
    return { periodo, desde, hasta, titulo: `Semana del ${inicio} al ${numeroDe(hasta)} de ${mesDe(hasta)} de ${hasta.slice(0, 4)}` };
  }
  if (periodo === "mes") {
    const mes = sumarMeses(mesDeUnDia(dia), -atras);
    return { periodo, desde: `${mes}-01`, hasta: ultimoDiaDelMes(mes), titulo: `${mayuscula(mesDe(`${mes}-01`))} de ${mes.slice(0, 4)}` };
  }
  if (periodo === "trimestre") {
    const primero = Math.floor((Number(dia.slice(5, 7)) - 1) / 3) * 3 + 1;
    const mes = sumarMeses(`${dia.slice(0, 4)}-${String(primero).padStart(2, "0")}`, -3 * atras);
    const ultimo = sumarMeses(mes, 2);
    return { periodo, desde: `${mes}-01`, hasta: ultimoDiaDelMes(ultimo), titulo: `${mayuscula(mesDe(`${mes}-01`))} a ${mesDe(`${ultimo}-01`)} de ${mes.slice(0, 4)}` };
  }
  const anio = Number(dia.slice(0, 4)) - atras;
  return { periodo, desde: `${anio}-01-01`, hasta: `${anio}-12-31`, titulo: `Año ${anio}` };
}

export const NOMBRE_DE_PERIODO: Record<Periodo, string> = { semana: "Semana", mes: "Mes", trimestre: "Trimestre", anio: "Año" };
const ANTERIOR: Record<Periodo, string> = { semana: "la semana anterior", mes: "el mes anterior", trimestre: "el trimestre anterior", anio: "el año anterior" };

export interface DatosDeReporte {
  /** Las fichas que no están canceladas. */
  fichas: readonly { dia: string; hecha: number; cerrada: string | null }[];
  /** Los movimientos del tramo y, si se compara, también los del tramo anterior. */
  movimientos: readonly { tipo: string | null; instante: string; meta: string | null; antes: string | null; despues: string | null }[];
  habitos: readonly (HabitoMedible & { id: string; nombre: string; creado: string })[];
  marcas: readonly { habito: string; dia: string }[];
  metas: readonly { id: string; nombre: string; unidad: string; fin: number }[];
  apuntes: readonly { dia: string }[];
}

export interface HabitoEnReporte {
  id: string;
  nombre: string;
  /** Días marcados dentro del tramo. */
  dias: number;
  /** Semanas del tramo que ya se pueden juzgar: las terminadas y las que ya se cumplieron. */
  semanas: number;
  cumplidas: number;
}

export interface MetaEnReporte {
  id: string;
  nombre: string;
  unidad: string;
  /** Cuánto subió en el tramo. null = es su primer registro: no hay con qué comparar. */
  avance: number | null;
  a: number;
  fin: number;
}

export interface Reporte {
  tramo: Tramo;
  /** Hoy cae dentro del tramo: los números todavía pueden cambiar. */
  enCurso: boolean;
  /** No hay nada que contar en ese tramo. */
  vacio: boolean;
  anotadas: number;
  hechas: number;
  canceladas: number;
  movidas: number;
  /** Planeadas para un día del tramo (hasta hoy, si está en curso) que siguen pendientes. */
  pendientes: number;
  /** Hechas entre hechas más pendientes, en por ciento. null si no hubo ninguna. */
  cumplimiento: number | null;
  /** Completadas por día de la semana, de lunes a domingo. */
  porDia: number[];
  mejorDia: number | null;
  /** Las tres horas seguidas en que más se completó. */
  franja: { desde: number; hasta: number; n: number } | null;
  habitos: HabitoEnReporte[];
  metas: MetaEnReporte[];
  notas: number;
  previo: { hechas: number; anotadas: number } | null;
  /** El resumen, dicho en frases cortas. */
  frases: string[];
}

const dentro = (dia: string, t: Tramo): boolean => dia >= t.desde && dia <= t.hasta;
const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
const total = (json: string | null): number | null => {
  if (!json) return null;
  try {
    const v = (JSON.parse(json) as { total?: unknown }).total;
    return typeof v === "number" ? v : null;
  } catch {
    return null;
  }
};

/** Arma el reporte de un tramo. `previo` es el tramo anterior, para comparar; sin él no se compara. */
export function armarReporte(d: DatosDeReporte, tramo: Tramo, hoy: string, zona: string, previo?: Tramo): Reporte {
  const enCurso = dentro(hoy, tramo);
  const tope = enCurso ? hoy : tramo.hasta;
  const diaDe = (instante: string): string => hoyLocal(instante, zona);

  const cerradas = d.fichas.filter((f) => f.hecha && f.cerrada).map((f) => ({ dia: diaDe(f.cerrada!), hora: Number(horaLocal(f.cerrada!, zona).slice(0, 2)) }));
  const hechasEn = (t: Tramo) => cerradas.filter((c) => dentro(c.dia, t));
  const hechas = hechasEn(tramo);
  const movs = d.movimientos.map((m) => ({ ...m, dia: diaDe(m.instante) }));
  const cuenta = (t: Tramo, tipo: string): number => movs.filter((m) => m.tipo === tipo && dentro(m.dia, t)).length;

  const porDia = [0, 0, 0, 0, 0, 0, 0];
  const porHora = new Array<number>(24).fill(0);
  for (const c of hechas) {
    porDia[diaDeSemanaDe(c.dia) - 1]!++;
    porHora[c.hora]!++;
  }
  // El mejor día solo se nombra si de verdad destaca: uno solo en la cima.
  const cima = Math.max(...porDia);
  const mejorDia = cima > 0 && porDia.filter((n) => n === cima).length === 1 ? porDia.indexOf(cima) : null;
  let franja: Reporte["franja"] = null;
  if (hechas.length >= 5)
    for (let h = 0; h <= 21; h++) {
      const n = porHora[h]! + porHora[h + 1]! + porHora[h + 2]!;
      // Con empate gana la franja que empieza en una hora con actividad: «de 9 a 12», no «de 8 a 11» con las 8 vacías.
      if (n > (franja?.n ?? 0) || (franja && n === franja.n && porHora[franja.desde] === 0)) franja = { desde: h, hasta: h + 3, n };
    }
  if (franja && franja.n * 2 < hechas.length) franja = null;

  const pendientes = d.fichas.filter((f) => !f.hecha && f.dia >= tramo.desde && f.dia <= tope).length;
  const cumplimiento = hechas.length + pendientes > 0 ? Math.round((hechas.length * 100) / (hechas.length + pendientes)) : null;

  const habitos: HabitoEnReporte[] = [];
  for (const h of d.habitos) {
    const creadoEl = diaDe(h.creado);
    const suyas = new Set(d.marcas.filter((m) => m.habito === h.id).map((m) => m.dia));
    const dias = [...suyas].filter((x) => dentro(x, tramo)).length;
    let semanas = 0;
    let cumplidas = 0;
    // Una semana pertenece al tramo donde cae su lunes; así ninguna se cuenta en dos meses.
    const primerLunes = tramo.periodo === "semana" ? tramo.desde : lunesDe(tramo.desde) < tramo.desde ? sumarDias(lunesDe(tramo.desde), 7) : tramo.desde;
    for (let l = primerLunes; l <= tramo.hasta && l <= hoy; l = sumarDias(l, 7)) {
      if (sumarDias(l, 6) < creadoEl) continue;
      let n = 0;
      for (let i = 0; i < 7; i++) if (suyas.has(sumarDias(l, i))) n++;
      const cumplida = n >= metaDeSemana(h, l, creadoEl);
      if (cumplida || sumarDias(l, 6) < hoy) semanas++;
      if (cumplida) cumplidas++;
    }
    if (dias || semanas) habitos.push({ id: h.id, nombre: h.nombre, dias, semanas, cumplidas });
  }

  const metas: MetaEnReporte[] = [];
  for (const m of d.metas) {
    const suyos = movs.filter((x) => x.meta === m.id && dentro(x.dia, tramo) && total(x.despues) !== null);
    if (!suyos.length) continue;
    const a = total(suyos[suyos.length - 1]!.despues)!;
    const de = total(suyos[0]!.antes);
    metas.push({ id: m.id, nombre: m.nombre, unidad: m.unidad, avance: de === null ? null : a - de, a, fin: m.fin });
  }

  const notas = d.apuntes.filter((p) => dentro(p.dia, tramo)).length;
  const r: Reporte = {
    tramo,
    enCurso,
    vacio: false,
    anotadas: cuenta(tramo, "alta"),
    hechas: hechas.length,
    canceladas: cuenta(tramo, "cancelar"),
    movidas: cuenta(tramo, "mover"),
    pendientes,
    cumplimiento,
    porDia,
    mejorDia,
    franja,
    habitos,
    metas,
    notas,
    previo: previo ? { hechas: hechasEn(previo).length, anotadas: cuenta(previo, "alta") } : null,
    frases: [],
  };
  r.vacio = r.anotadas + r.hechas + r.canceladas + r.pendientes + r.notas + habitos.length + metas.length === 0;
  r.frases = frasesDe(r);
  return r;
}

/** El reporte en palabras. Cada frase sale de un número del reporte; ninguna opina. */
export function frasesDe(r: Reporte): string[] {
  if (r.vacio) return [r.enCurso ? "Todavía no hay nada que contar en este tramo." : "No hay nada guardado de ese tramo."];
  const f: string[] = [];
  if (r.hechas + r.pendientes > 0)
    f.push(
      r.pendientes
        ? `Completaste ${plural(r.hechas, "pendiente", "pendientes")} y ${r.pendientes === 1 ? "queda 1 por hacer" : `quedan ${r.pendientes} por hacer`} (${r.cumplimiento} %).`
        : `Completaste ${plural(r.hechas, "pendiente", "pendientes")}. No quedó ninguno por hacer.`,
    );
  if (r.previo && (r.previo.hechas > 0 || r.hechas > 0) && !r.enCurso) {
    const dif = r.hechas - r.previo.hechas;
    f.push(dif === 0 ? `Lo mismo que ${ANTERIOR[r.tramo.periodo]}.` : `${plural(Math.abs(dif), "pendiente", "pendientes")} ${dif > 0 ? "más" : "menos"} que ${ANTERIOR[r.tramo.periodo]} (${r.previo.hechas}).`);
  }
  if (r.anotadas) f.push(`Anotaste ${plural(r.anotadas, "pendiente nuevo", "pendientes nuevos")}${r.canceladas ? ` y cancelaste ${r.canceladas}` : ""}.`);
  if (r.movidas) f.push(`Cambiaste de día ${plural(r.movidas, "vez", "veces")}.`);
  if (r.mejorDia !== null && r.hechas >= 4) f.push(`El día en que más completaste: ${DIAS[r.mejorDia]} (${r.porDia[r.mejorDia]}).`);
  if (r.franja) f.push(`Tu hora más activa: de ${r.franja.desde}:00 a ${r.franja.hasta}:00 (${r.franja.n} de ${r.hechas}).`);
  const juzgables = r.habitos.filter((h) => h.semanas > 0);
  if (r.tramo.periodo === "semana") {
    if (juzgables.length) f.push(`Hábitos: ${juzgables.filter((h) => h.cumplidas > 0).length} de ${juzgables.length} con la semana cumplida.`);
  } else if (juzgables.length) {
    const semanas = juzgables.reduce((n, h) => n + h.semanas, 0);
    const cumplidas = juzgables.reduce((n, h) => n + h.cumplidas, 0);
    f.push(`Hábitos: ${cumplidas} de ${plural(semanas, "semana cumplida", "semanas cumplidas")}, sumando todos.`);
  }
  for (const m of r.metas) {
    if (m.avance === null) f.push(`${m.nombre}: primer registro, ${m.a} de ${m.fin} ${m.unidad}.`);
    else if (m.avance !== 0) f.push(`${m.nombre}: ${m.avance > 0 ? "+" : ""}${m.avance} ${m.unidad} (vas en ${m.a} de ${m.fin}).`);
  }
  if (r.notas) f.push(`Guardaste ${plural(r.notas, "nota", "notas")}.`);
  return f;
}
