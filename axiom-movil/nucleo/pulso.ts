// El pulso del día: unas pocas tarjetas con lo que conviene saber ahora. Reglas puras.
// Solo resume lo que ya está registrado; no propone, no mueve y no promete nada que el teléfono no haya confirmado.
import { horaLocal, minutosEntre, sumarDias } from "../dominio/fechas.ts";
import { avanceDe, textoDeAvance, type MetaMedida } from "./avance.ts";
import { textoDeMinutos } from "./libre.ts";
import type { FichaDelDia, ResumenDelDia } from "./dia.ts";

export type DestinoDeLatido = { tipo: "ficha"; id: string } | { tipo: "meta"; id: string } | { tipo: "agenda" };

export interface Latido {
  clave: string;
  /** revisar = pide atención; hora = lo siguiente con hora; meta y fecha = objetivos; manana = lo que viene. */
  clase: "revisar" | "hora" | "fecha" | "meta" | "manana";
  rotulo: string;
  texto: string;
  detalle: string;
  destino: DestinoDeLatido;
}

export interface MetaDelPulso extends MetaMedida {
  id: string;
  nombre: string;
  corte: string;
}

export const MAXIMO_DE_LATIDOS = 4;

export function pulsoDelDia<T extends FichaDelDia>(e: {
  resumen: ResumenDelDia<T>;
  metas: readonly MetaDelPulso[];
  hoy: string;
  ahora: string;
  zona: string;
  /** Tareas cuyo aviso no quedó programado en el teléfono. */
  fallidos: ReadonlySet<string>;
}): Latido[] {
  const { resumen: r, hoy, ahora, zona } = e;
  const latidos: Latido[] = [];

  const sinAviso = [...r.porHacer, ...r.anteriores, ...r.proximas].filter((f) => e.fallidos.has(f.id));
  if (sinAviso.length) {
    const f = sinAviso[0]!;
    latidos.push({
      clave: "revisar",
      clase: "revisar",
      rotulo: "REVISAR",
      texto: sinAviso.length === 1 ? "Un aviso no quedó programado" : `${sinAviso.length} avisos no quedaron programados`,
      detalle: sinAviso.length === 1 ? f.titulo : `${f.titulo} y ${sinAviso.length - 1} más`,
      destino: { tipo: "ficha", id: f.id },
    });
  }

  // Lo siguiente con hora. Dice la hora que tiene la tarea; no afirma que el teléfono vaya a sonar.
  const conHora = r.porHacer.find((f) => f.aviso !== null && f.aviso > ahora && !e.fallidos.has(f.id));
  if (conHora?.aviso) {
    const faltan = minutosEntre(ahora, conHora.aviso);
    latidos.push({
      clave: "hora:" + conHora.id,
      clase: "hora",
      rotulo: `HOY ${horaLocal(conHora.aviso, zona)}`,
      texto: conHora.titulo,
      detalle: faltan < 1 ? "Falta menos de 1 min" : `Faltan ${textoDeMinutos(faltan)}`,
      destino: { tipo: "ficha", id: conHora.id },
    });
  }

  const abiertas = e.metas.filter((m) => !avanceDe(m).lograda);
  const porCorte = (a: MetaDelPulso, b: MetaDelPulso): number => (a.corte < b.corte ? -1 : a.corte > b.corte ? 1 : a.nombre.localeCompare(b.nombre, "es"));
  const pasada = abiertas.filter((m) => m.corte < hoy).sort(porCorte)[0];
  if (pasada) latidos.push({ clave: "fecha:" + pasada.id, clase: "fecha", rotulo: "PASÓ SU FECHA", texto: pasada.nombre, detalle: textoDeAvance(pasada), destino: { tipo: "meta", id: pasada.id } });
  const cercana = abiertas.filter((m) => m.corte >= hoy).sort(porCorte)[0];
  if (cercana) latidos.push({ clave: "meta:" + cercana.id, clase: "meta", rotulo: "META", texto: cercana.nombre, detalle: textoDeAvance(cercana), destino: { tipo: "meta", id: cercana.id } });

  const manana = sumarDias(hoy, 1);
  const deManana = r.proximas.filter((f) => f.dia === manana);
  if (deManana.length) {
    latidos.push({
      clave: "manana",
      clase: "manana",
      rotulo: "MAÑANA",
      texto: deManana.length === 1 ? "1 pendiente" : `${deManana.length} pendientes`,
      detalle: deManana.length === 1 ? deManana[0]!.titulo : `${deManana[0]!.titulo} y ${deManana.length - 1} más`,
      destino: { tipo: "agenda" },
    });
  }

  return latidos.slice(0, MAXIMO_DE_LATIDOS);
}
