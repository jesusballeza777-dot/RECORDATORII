// Junta lo que el compañero necesita saber para decir algo (nucleo/mensajes.ts) con lo que ya está en pantalla.
// No guarda nada y no decide nada: solo arma el contexto.
import { horaLocal, hoyLocal } from "../dominio/fechas";
import { ATRIBUTOS, objetivoDe, type Atributo } from "../nucleo/catalogo";
import type { EstadoDeCuidado } from "../nucleo/cuidado";
import type { ContextoDeMensaje } from "../nucleo/mensajes";
import type { Hallazgo } from "../nucleo/patrones";
import { habitosVivos } from "./acciones";
import type { Axiom } from "./tienda";

export function contextoDeMensaje(a: Pick<Axiom, "datos" | "hoy" | "zona" | "ahora" | "ajustes" | "companero">, cuidado: EstadoDeCuidado, hallazgos: readonly Hallazgo[]): ContextoDeMensaje {
  const vivos = habitosVivos(a);
  const sinHacer = a.datos.fichas.filter((f) => !f.hecha);
  const cerradasHoy = a.datos.fichas.filter((f) => f.hecha && !!f.cerrada && hoyLocal(f.cerrada, a.zona) === a.hoy).length;
  const conObjetivo = new Set<Atributo>(a.datos.habitos.map((h) => objetivoDe(h).atributo));
  return {
    elegido: !!a.ajustes.companero,
    especie: a.ajustes.companero,
    hora: horaLocal(a.ahora, a.zona),
    pendientes: sinHacer.filter((f) => f.dia === a.hoy).map((f) => ({ id: f.id, titulo: f.titulo, hora: f.aviso ? horaLocal(f.aviso, a.zona) : null })),
    atrasados: sinHacer.filter((f) => f.dia < a.hoy).length,
    faltanHoy: vivos.filter((v) => !v.e.hechoHoy && v.e.tocaHoy && !v.e.cumplida).map((v) => ({ nombre: v.h.nombre, premio: objetivoDe(v.h).uno })),
    hechasHoy: vivos.filter((v) => v.e.hechoHoy).length + cerradasHoy,
    casi: vivos.filter((v) => !v.e.cumplida && v.e.faltan === 1 && v.e.hechas > 0).map((v) => v.h.nombre),
    objetivos: a.datos.habitos.length,
    sinObjetivo: ATRIBUTOS.map((x) => x.clave).filter((k) => !conObjetivo.has(k)),
    companero: a.companero,
    cuidado,
    hallazgos: hallazgos.map((h) => ({ clave: h.clave, titulo: h.titulo, detalle: h.detalle })),
  };
}
