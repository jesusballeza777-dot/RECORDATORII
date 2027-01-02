// El diario del compañero (0.15.0): la semana contada por él, en primera persona. Regla pura: sin React, sin reloj y
// sin base. Cada frase sale de un número del reporte de la semana; no inventa nada y no regaña: lo que no se cumplió
// se dice sin rojo y la semana nueva empieza de cero. Se arma en el teléfono; no usa internet.
import { DIAS, type Reporte } from "./reporte.ts";

export interface Diario {
  titulo: string;
  parrafos: string[];
}

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;
const lista = (x: readonly string[]): string => (x.length <= 1 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} y ${x[x.length - 1]}`);
/** Cuántos hábitos se nombran antes de decir «y otros». */
const NOMBRADOS = 3;

/**
 * El diario de una semana. `nombre` es el del compañero («» si no tiene). `conPlan` son los hábitos que ya tienen su
 * plan «después de…»: a uno que no cumplió y no tiene plan se le propone ponerle uno, y nada más.
 */
export function diarioDe(r: Reporte, nombre: string, conPlan: readonly string[] = []): Diario {
  const titulo = nombre ? `Diario de ${nombre}` : "Diario de tu compañero";
  if (r.tramo.periodo !== "semana") return { titulo, parrafos: [] };
  if (r.vacio) return { titulo, parrafos: [r.enCurso ? "Esta semana todavía no apunto nada. Aquí estoy para cuando empieces." : "Esa semana no apunté nada. Estuvo tranquila, y está bien."] };
  const p: string[] = [];
  // 1. Los pendientes.
  if (r.hechas > 0) {
    const dia = r.mejorDia !== null && r.hechas >= 2 ? ` El ${DIAS[r.mejorDia]} fue tu mejor día, con ${r.porDia[r.mejorDia]}.` : "";
    p.push(`${r.enCurso ? "En lo que va de la semana te vi" : "Esta semana te vi"} completar ${plural(r.hechas, "pendiente", "pendientes")}.${dia}`);
  } else if (r.pendientes > 0 || r.anotadas > 0) {
    p.push(r.enCurso ? "En lo que va de la semana todavía no completas ningún pendiente. Hay tiempo." : "Esta semana no se completó ningún pendiente. Pasa; la que sigue empieza de cero.");
  }
  if (r.pendientes > 0) p.push(`${r.pendientes === 1 ? "Quedó 1 por hacer" : `Quedaron ${r.pendientes} por hacer`}. ${r.pendientes === 1 ? "Sigue" : "Siguen"} con su fecha hasta que tú ${r.pendientes === 1 ? "lo" : "los"} muevas: yo no muevo nada.`);
  // 2. Los hábitos, por semana: cumplidos y los que se quedaron cerca.
  const medibles = r.habitos.filter((h) => h.semanas > 0 || h.dias > 0);
  const cumplidos = medibles.filter((h) => h.cumplidas > 0);
  const otros = medibles.filter((h) => h.cumplidas === 0);
  const nombrar = (x: readonly { nombre: string }[]): string => {
    const n = x.slice(0, NOMBRADOS).map((h) => `«${h.nombre}»`);
    return x.length > NOMBRADOS ? `${n.join(", ")} y ${x.length - NOMBRADOS} más` : lista(n);
  };
  if (cumplidos.length) p.push(`${cumplidos.length === 1 ? "Cumplió su semana" : "Cumplieron su semana"}: ${nombrar(cumplidos)}. Eso me pone contento.`);
  if (otros.length && !r.enCurso) {
    const conDias = otros.filter((h) => h.dias > 0);
    p.push(conDias.length ? `${nombrar(conDias)} ${conDias.length === 1 ? "avanzó" : "avanzaron"} sin llegar a la semana completa. Cuenta lo hecho.` : `${nombrar(otros)} ${otros.length === 1 ? "descansó" : "descansaron"} esta semana.`);
  }
  // 3. Las metas que se movieron y las notas.
  const movidas = r.metas.filter((m) => m.avance !== null && m.avance > 0);
  if (movidas.length) p.push(`${movidas.length === 1 ? "Avanzó tu meta" : "Avanzaron tus metas"}: ${lista(movidas.slice(0, NOMBRADOS).map((m) => `«${m.nombre}» (+${m.avance} ${m.unidad})`))}.`);
  if (r.notas > 0) p.push(`Guardaste ${plural(r.notas, "nota", "notas")}.`);
  // 4. Una sola idea para la semana que sigue, y solo si sale de los números.
  const sinPlan = otros.find((h) => !conPlan.includes(h.id));
  if (!r.enCurso) {
    if (sinPlan) p.push(`Una idea para la semana nueva: ponle a «${sinPlan.nombre}» un plan de «después de…». Decidir desde antes cuándo y dónde ayuda a que sí ocurra.`);
    else if (r.franja && r.hechas >= 4) p.push(`Una idea para la semana nueva: tu mejor hora fue de ${r.franja.desde}:00 a ${r.franja.hasta}:00. Deja ahí lo que más te importa.`);
  }
  return { titulo, parrafos: p.length ? p : ["Esta semana no tengo mucho que contar. Aquí sigo contigo."] };
}
