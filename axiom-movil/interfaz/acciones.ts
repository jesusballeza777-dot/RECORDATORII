// Acciones de un toque que se usan desde varias pantallas (Hoy, Hábitos, Voz): hacen la orden y lo dicen con «Deshacer».
import { diaDeSemanaDe, hoyLocal, sumarDias } from "../dominio/fechas";
import { opcionesDePosponer, type OpcionDePosponer } from "../nucleo/dia";
import type { Ficha, Habito } from "../datos/base";
import { diasMarcados, estadoDeHabito, textoDeSemana, type EstadoDeHabito } from "../nucleo/habitos";
import { objetivoDe, textoDePremio } from "../nucleo/catalogo";
import { textoDeDiaCorto } from "../nucleo/textos";
import type { Axiom } from "./tienda";

export interface HabitoVivo {
  h: Habito;
  e: EstadoDeHabito;
}

/** Cada hábito vigente con su semana. */
export function habitosVivos(a: Pick<Axiom, "datos" | "hoy" | "zona">): HabitoVivo[] {
  const dias = diasMarcados(a.datos.marcas);
  return a.datos.habitos.map((h) => ({ h, e: estadoDeHabito(h, dias.get(h.id) ?? new Set(), a.hoy, hoyLocal(h.creado, a.zona)) }));
}

const diaDicho = (dia: string, hoy: string): string => (dia === hoy ? "hoy" : dia === sumarDias(hoy, -1) ? "ayer" : textoDeDiaCorto(dia, hoy).toLowerCase());

/** Marca un hábito como hecho ese día y lo confirma con la cuenta de la semana. Devuelve si quedó marcado. */
export function marcarHabito(a: Axiom, h: Habito, dia: string, origen: "voz" | "teclado", nota: string | null = null, clave?: string): boolean {
  const i = a.intentar({ tipo: "marcar", habito: h.id, dia, nota, origen }, clave);
  if (!i.ok) {
    a.decir({ texto: i.error.message, tono: "error" });
    return false;
  }
  const dias = new Set(a.datos.marcas.filter((m) => m.habito === h.id).map((m) => m.dia)).add(dia);
  const e = estadoDeHabito(h, dias, a.hoy, hoyLocal(h.creado, a.zona));
  a.decir({
    texto: i.r.sinCambios ? `Ya estaba marcado ${diaDicho(dia, a.hoy)} · ${h.nombre}` : `Hecho ${diaDicho(dia, a.hoy)} · ${h.nombre} · ${textoDeSemana(e)} · ${textoDePremio(objetivoDe(h))}`,
    tono: "ok",
    accion: i.r.sinCambios ? undefined : { t: "Deshacer", fn: () => a.orden({ tipo: "desmarcar", habito: h.id, dia }) },
  });
  return true;
}

/** Quita la marca de ese día. Se puede volver a poner. */
export function desmarcarHabito(a: Axiom, h: Habito, dia: string): void {
  if (a.orden({ tipo: "desmarcar", habito: h.id, dia })) a.decir({ texto: `Se quitó la marca de ${diaDicho(dia, a.hoy)} · ${h.nombre}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "marcar", habito: h.id, dia, origen: "teclado" }) } });
}

/** A dónde se puede pasar un pendiente con un toque, según el día que es hoy. */
export const posponerDesde = (hoy: string): OpcionDePosponer[] => opcionesDePosponer(hoy, diaDeSemanaDe(hoy), sumarDias);

/**
 * Pasar un pendiente a otro día: lo decide la persona y se puede deshacer. Con un aviso que todavía no suena se abre la
 * ficha, porque ahí se eligen juntos el día y la hora. Devuelve true si se movió aquí mismo.
 */
export function pasarDeDia(a: Pick<Axiom, "orden" | "decir" | "abrir" | "ahora">, f: Ficha, dia: string, dicho: string): boolean {
  if (f.aviso && f.aviso > a.ahora) {
    a.abrir({ tipo: "ficha", id: f.id });
    return false;
  }
  const hecho = a.orden({ tipo: "mover", id: f.id, version: f.version, dia, aviso: f.aviso ? "quitar" : "conservar" });
  if (hecho) a.decir({ texto: `${f.titulo} · pasó ${dicho}`, tono: "ok", accion: { t: "Deshacer", fn: () => a.orden({ tipo: "mover", id: f.id, dia: f.dia, aviso: "conservar" }) } });
  return !!hecho;
}
