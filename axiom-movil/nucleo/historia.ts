// «Mi avance»: la historia del compañero, contada con lo que ya está guardado. Regla pura.
// Nada de esto se guarda aparte: se vuelve a contar cada vez a partir de las marcas y de los pendientes hechos, así que
// siempre coincide con la energía y el nivel que se ven (una prueba lo exige).
import { lunesDe, sumarDias } from "../dominio/fechas.ts";
import { ENERGIA_POR_MARCA, ENERGIA_POR_PENDIENTE, ENERGIA_POR_SEMANA, etapaDe, nivelDe, type EntradaDelCompanero } from "./companero.ts";
import { metaDeSemana } from "./habitos.ts";

export type Hito =
  | { tipo: "inicio"; dia: string }
  | { tipo: "nivel"; dia: string; nivel: number }
  | { tipo: "etapa"; dia: string; etapa: 1 | 2 }
  | { tipo: "semana"; dia: string; habito: string; nombre: string };

export interface SemanaDeHistoria {
  lunes: string;
  /** Energía ganada esa semana. */
  energia: number;
  marcas: number;
  pendientes: number;
}

export interface Historia {
  /** El primer día en que se cumplió algo. null = todavía nada. */
  desde: string | null;
  /** Días distintos con al menos una cosa cumplida. */
  diasActivos: number;
  marcas: number;
  pendientes: number;
  semanasCumplidas: number;
  energia: number;
  /** Del más nuevo al más viejo. */
  hitos: Hito[];
  /** Las últimas semanas, de la más vieja a la más nueva, terminando en la de hoy. */
  semanas: SemanaDeHistoria[];
  mejorDia: { dia: string; cosas: number } | null;
  mejorSemana: { lunes: string; energia: number } | null;
}

export const SEMANAS_EN_LA_HISTORIA = 8;

export function historiaDe(x: EntradaDelCompanero): Historia {
  const porHabito = new Map(x.habitos.map((h) => [h.id, h]));
  /** Energía que llegó cada día, y cuántas cosas se cumplieron. */
  const energiaDe = new Map<string, number>();
  const cosasDe = new Map<string, number>();
  const marcasDe = new Map<string, number>();
  const pendientesDe = new Map<string, number>();
  const sumar = (m: Map<string, number>, dia: string, n: number): void => void m.set(dia, (m.get(dia) ?? 0) + n);
  const dias = new Map<string, Set<string>>();
  let marcas = 0;
  for (const m of x.marcas) {
    if (m.dia > x.hoy) continue;
    const clave = porHabito.has(m.habito) ? m.habito : "";
    if (clave) {
      let suyos = dias.get(clave);
      if (!suyos) dias.set(clave, (suyos = new Set()));
      if (suyos.has(m.dia)) continue;
      suyos.add(m.dia);
    }
    marcas++;
    sumar(energiaDe, m.dia, ENERGIA_POR_MARCA);
    sumar(cosasDe, m.dia, 1);
    sumar(marcasDe, m.dia, 1);
  }
  const semanasDeHabito: Extract<Hito, { tipo: "semana" }>[] = [];
  for (const h of x.habitos) {
    const suyos = dias.get(h.id);
    if (!suyos) continue;
    const porSemana = new Map<string, string[]>();
    for (const d of [...suyos].sort()) porSemana.set(lunesDe(d), [...(porSemana.get(lunesDe(d)) ?? []), d]);
    for (const [lunes, hechos] of porSemana) {
      const meta = metaDeSemana(h, lunes, h.creadoEl);
      if (hechos.length < meta) continue;
      // La semana se cumplió el día de la marca que completó la meta.
      const dia = hechos[meta - 1]!;
      sumar(energiaDe, dia, ENERGIA_POR_SEMANA);
      semanasDeHabito.push({ tipo: "semana", dia, habito: h.id, nombre: h.nombre });
    }
  }
  let pendientes = 0;
  for (const d of x.cerrados) {
    if (d > x.hoy) continue;
    pendientes++;
    sumar(energiaDe, d, ENERGIA_POR_PENDIENTE);
    sumar(cosasDe, d, 1);
    sumar(pendientesDe, d, 1);
  }
  const ordenados = [...energiaDe.keys()].sort();
  const hitos: Hito[] = [];
  let energia = 0;
  let nivel = 1;
  if (ordenados.length) hitos.push({ tipo: "inicio", dia: ordenados[0]! });
  for (const dia of ordenados) {
    energia += energiaDe.get(dia)!;
    const nuevo = nivelDe(energia);
    for (let n = nivel + 1; n <= nuevo; n++) {
      hitos.push({ tipo: "nivel", dia, nivel: n });
      if (etapaDe(n) > etapaDe(n - 1)) hitos.push({ tipo: "etapa", dia, etapa: etapaDe(n) as 1 | 2 });
    }
    nivel = nuevo;
  }
  hitos.push(...semanasDeHabito);
  const peso = { etapa: 3, nivel: 2, semana: 1, inicio: 0 } as const;
  hitos.sort((a, b) => (a.dia === b.dia ? peso[b.tipo] - peso[a.tipo] || ("nivel" in a && "nivel" in b ? b.nivel - a.nivel : 0) : a.dia < b.dia ? 1 : -1));

  const esteLunes = lunesDe(x.hoy);
  const semanas: SemanaDeHistoria[] = [];
  for (let i = SEMANAS_EN_LA_HISTORIA - 1; i >= 0; i--) {
    const lunes = sumarDias(esteLunes, -7 * i);
    const s: SemanaDeHistoria = { lunes, energia: 0, marcas: 0, pendientes: 0 };
    for (let d = 0; d < 7; d++) {
      const dia = sumarDias(lunes, d);
      s.energia += energiaDe.get(dia) ?? 0;
      s.marcas += marcasDe.get(dia) ?? 0;
      s.pendientes += pendientesDe.get(dia) ?? 0;
    }
    semanas.push(s);
  }
  let mejorDia: Historia["mejorDia"] = null;
  for (const [dia, cosas] of cosasDe) if (!mejorDia || cosas > mejorDia.cosas || (cosas === mejorDia.cosas && dia > mejorDia.dia)) mejorDia = { dia, cosas };
  const porLunes = new Map<string, number>();
  for (const [dia, e] of energiaDe) sumar(porLunes, lunesDe(dia), e);
  let mejorSemana: Historia["mejorSemana"] = null;
  for (const [lunes, e] of porLunes) if (!mejorSemana || e > mejorSemana.energia || (e === mejorSemana.energia && lunes > mejorSemana.lunes)) mejorSemana = { lunes, energia: e };
  return { desde: ordenados[0] ?? null, diasActivos: cosasDe.size, marcas, pendientes, semanasCumplidas: semanasDeHabito.length, energia, hitos, semanas, mejorDia, mejorSemana };
}
