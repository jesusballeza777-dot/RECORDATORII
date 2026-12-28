// La «inteligencia» de AXIOM: reglas que buscan patrones en lo que ya está guardado en el teléfono.
// No hay ningún servicio detrás, nada sale del teléfono y nada se decide solo: cada hallazgo dice en qué se basa
// (cuántas veces lo vio) y, cuando propone algo, la persona es quien lo acepta.
import { diaDeSemanaDe, diasDeUnDiaAOtro, horaLocal, hoyLocal, sumarDias, textoDeDia } from "../dominio/fechas.ts";
import { nombreNormalizado } from "../dominio/texto.ts";
import { estadoDeHabito, type HabitoMedible } from "./habitos.ts";
import { DIAS } from "./reporte.ts";

export type Hallazgo =
  /** Algo que se anota cada cierto tiempo y que ya toca otra vez. */
  | { tipo: "repetido"; clave: string; titulo: string; detalle: string; proponer: { titulo: string; dia: string } }
  /** Un pendiente que se ha cambiado de día varias veces. */
  | { tipo: "aplazado"; clave: string; titulo: string; detalle: string; ficha: string }
  | { tipo: "habito_hoy" | "habito_firme"; clave: string; titulo: string; detalle: string; habito: string }
  | { tipo: "mejor_dia" | "mejor_hora" | "carga"; clave: string; titulo: string; detalle: string };

export interface DatosDePatrones {
  /** Fichas que no están canceladas. */
  fichas: readonly { id: string; titulo: string; dia: string; hecha: number; cerrada: string | null; aviso: string | null }[];
  /** Cuántas veces se ha cambiado de día cada ficha. */
  movidas: Readonly<Record<string, number>>;
  habitos: readonly (HabitoMedible & { id: string; nombre: string; creado: string })[];
  marcas: readonly { habito: string; dia: string }[];
}

/** Mínimos para hablar: con menos datos que esto, AXIOM no saca conclusiones. */
export const MINIMOS = { repeticiones: 3, movidas: 3, completadas: 12, semanasDeRacha: 3, diasConDatos: 14 } as const;
const VENTANA = 56; // ocho semanas

const mediana = (v: readonly number[]): number => {
  const o = [...v].sort((a, b) => a - b);
  return o.length % 2 ? o[(o.length - 1) / 2]! : Math.round((o[o.length / 2 - 1]! + o[o.length / 2]!) / 2);
};

/** Títulos que vuelven cada cierto tiempo: «Pagar la luz» cada ~30 días. Devuelve cuándo tocaría el siguiente. */
export function repetidos(fichas: DatosDePatrones["fichas"], hoy: string): Extract<Hallazgo, { tipo: "repetido" }>[] {
  const grupos = new Map<string, { titulo: string; dias: Set<string> }>();
  for (const f of fichas) {
    const k = nombreNormalizado(f.titulo);
    const g = grupos.get(k) ?? { titulo: f.titulo, dias: new Set<string>() };
    g.dias.add(f.dia);
    g.titulo = f.titulo;
    grupos.set(k, g);
  }
  const salida: Extract<Hallazgo, { tipo: "repetido" }>[] = [];
  for (const [k, g] of grupos) {
    const dias = [...g.dias].sort();
    if (dias.length < MINIMOS.repeticiones) continue;
    // Si ya hay uno anotado de hoy en adelante, no hay nada que proponer.
    if (dias[dias.length - 1]! >= hoy) continue;
    const saltos = dias.slice(1).map((d, i) => diasDeUnDiaAOtro(dias[i]!, d));
    const paso = mediana(saltos);
    if (paso < 5 || paso > 100) continue;
    const margen = Math.max(2, Math.round(paso * 0.25));
    if (saltos.some((s) => Math.abs(s - paso) > margen)) continue;
    const siguiente = sumarDias(dias[dias.length - 1]!, paso);
    // Se avisa desde unos días antes y hasta dos semanas después; más tarde ya no es un patrón vivo.
    if (diasDeUnDiaAOtro(hoy, siguiente) > Math.min(7, margen + 2) || diasDeUnDiaAOtro(siguiente, hoy) > 14) continue;
    const dia = siguiente < hoy ? hoy : siguiente;
    salida.push({
      tipo: "repetido",
      clave: `repetido:${k}`,
      titulo: `«${g.titulo}» suele volver cada ${paso === 7 ? "semana" : `${paso} días`}`,
      detalle: `Lo has anotado ${dias.length} veces; la última, el ${textoDeDia(dias[dias.length - 1]!, hoy)}. El siguiente tocaría el ${textoDeDia(siguiente, hoy)}.`,
      proponer: { titulo: g.titulo, dia },
    });
  }
  return salida;
}

/** La hora a la que se le suele poner aviso a un título, si hay al menos dos avisos a la misma hora. */
export function horaHabitual(titulo: string, fichas: DatosDePatrones["fichas"], zona: string): { hora: string; veces: number } | null {
  const k = nombreNormalizado(titulo);
  if (!k) return null;
  const horas = new Map<string, number>();
  for (const f of fichas) if (f.aviso && nombreNormalizado(f.titulo) === k) horas.set(horaLocal(f.aviso, zona), (horas.get(horaLocal(f.aviso, zona)) ?? 0) + 1);
  let mejor: { hora: string; veces: number } | null = null;
  for (const [hora, veces] of horas) if (veces >= 2 && veces > (mejor?.veces ?? 0)) mejor = { hora, veces };
  // Solo vale si es claramente la costumbre: más de la mitad de las veces que tuvo aviso.
  const totalConAviso = [...horas.values()].reduce((a, b) => a + b, 0);
  return mejor && mejor.veces * 2 > totalConAviso ? mejor : null;
}

/** Todo lo que AXIOM nota hoy, de lo más útil a lo menos. */
export function hallazgos(d: DatosDePatrones, hoy: string, zona: string): Hallazgo[] {
  const salida: Hallazgo[] = [];

  // 1. Hábitos: lo que hoy sí o sí toca para cumplir la semana, y las rachas que vale la pena ver.
  const marcados = new Map<string, Set<string>>();
  for (const m of d.marcas) marcados.set(m.habito, (marcados.get(m.habito) ?? new Set()).add(m.dia));
  for (const h of d.habitos) {
    const e = estadoDeHabito(h, marcados.get(h.id) ?? new Set(), hoy, hoyLocal(h.creado, zona));
    if (!e.cumplida && e.alcanza && e.faltan === e.quedan && !e.hechoHoy && e.tocaHoy && h.ritmo === "semanal")
      salida.push({ tipo: "habito_hoy", clave: `habito_hoy:${h.id}`, habito: h.id, titulo: `${h.nombre}: hoy toca para cumplir la semana`, detalle: `Llevas ${e.hechas} de ${e.meta} y ${e.quedan === 1 ? "queda 1 día" : `quedan ${e.quedan} días`}.` });
    else if (e.racha >= MINIMOS.semanasDeRacha)
      salida.push({ tipo: "habito_firme", clave: `habito_firme:${h.id}`, habito: h.id, titulo: `${h.nombre}: ${e.racha} semanas seguidas`, detalle: e.cumplida ? "Esta semana ya está cumplida." : `Esta semana llevas ${e.hechas} de ${e.meta}.` });
  }

  // 2. Lo que se repite y ya toca.
  salida.push(...repetidos(d.fichas, hoy));

  // 3. Pendientes que se han pateado varias veces.
  for (const f of d.fichas) {
    const n = d.movidas[f.id] ?? 0;
    if (!f.hecha && n >= MINIMOS.movidas)
      salida.push({ tipo: "aplazado", clave: `aplazado:${f.id}`, ficha: f.id, titulo: `«${f.titulo}» lleva ${n} cambios de día`, detalle: "Quizá conviene partirlo en un paso más chico, ponerle una hora o cancelarlo. Tú decides." });
  }

  // 4. Cuándo se completa más, con las últimas ocho semanas.
  const desde = sumarDias(hoy, -VENTANA);
  const cerradas = d.fichas.filter((f) => f.hecha && f.cerrada).map((f) => ({ dia: hoyLocal(f.cerrada!, zona), hora: Number(horaLocal(f.cerrada!, zona).slice(0, 2)) })).filter((c) => c.dia > desde && c.dia <= hoy);
  if (cerradas.length >= MINIMOS.completadas) {
    const porDia = [0, 0, 0, 0, 0, 0, 0];
    const porHora = new Array<number>(24).fill(0);
    for (const c of cerradas) {
      porDia[diaDeSemanaDe(c.dia) - 1]!++;
      porHora[c.hora]!++;
    }
    const cima = Math.max(...porDia);
    const promedio = cerradas.length / 7;
    if (porDia.filter((n) => n === cima).length === 1 && cima >= promedio * 1.5)
      salida.push({ tipo: "mejor_dia", clave: "mejor_dia", titulo: `Los ${DIAS[porDia.indexOf(cima)]} es cuando más completas`, detalle: `${cima} de ${cerradas.length} en las últimas ocho semanas.` });
    let franja = { desde: 0, n: 0 };
    for (let h = 0; h <= 21; h++) {
      const n = porHora[h]! + porHora[h + 1]! + porHora[h + 2]!;
      if (n > franja.n || (n === franja.n && porHora[franja.desde] === 0)) franja = { desde: h, n };
    }
    if (franja.n * 2 >= cerradas.length)
      salida.push({ tipo: "mejor_hora", clave: "mejor_hora", titulo: `Sueles completar entre las ${franja.desde}:00 y las ${franja.desde + 3}:00`, detalle: `${franja.n} de ${cerradas.length} en las últimas ocho semanas.` });

    // 5. La carga de hoy contra lo que se suele completar en un día con actividad.
    const diasActivos = new Set(cerradas.map((c) => c.dia)).size;
    if (diasActivos >= MINIMOS.diasConDatos) {
      const ritmo = cerradas.length / diasActivos;
      const paraHoy = d.fichas.filter((f) => !f.hecha && f.dia <= hoy).length;
      if (paraHoy >= 5 && paraHoy > ritmo * 2)
        salida.push({ tipo: "carga", clave: "carga", titulo: `Hoy tienes ${paraHoy} pendientes; sueles completar ${Math.max(1, Math.round(ritmo))} al día`, detalle: "No hace falta hacerlos todos hoy. Nada se mueve solo: tú eliges cuáles pasan a otro día." });
    }
  }
  return salida;
}
