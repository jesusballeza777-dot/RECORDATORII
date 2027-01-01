// De lo guardado en la base a lo que el asistente puede mirar (nucleo/saber.ts). Solo lee.
import { hoyLocal, sumarMinutos } from "../dominio/fechas.ts";
import type { Saber } from "../nucleo/saber.ts";
import type { Base } from "./base.ts";
import { aprobadasDesde } from "./charla.ts";
import { leer, trozosVigentes, type Todo } from "./consultas.ts";

/** Una foto de lo guardado, en este instante, para contestar con ella. `t` evita leer dos veces si la pantalla ya lo tiene. */
export function saberDe(b: Base, ahora: string, zona: string, nombre: string, t: Todo = leer(b)): Saber {
  return {
    ahora,
    zona,
    hoy: hoyLocal(ahora, zona),
    nombre,
    fichas: t.fichas.map((f) => ({ id: f.id, titulo: f.titulo, dia: f.dia, hecha: f.hecha, aviso: f.aviso })),
    metas: t.metas.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, fin: m.fin, base: m.base, valor: m.valor, corte: m.corte })),
    habitos: t.habitos.map((h) => ({ id: h.id, nombre: h.nombre, detalle: h.detalle, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, zona) })),
    marcas: t.marcas.map((m) => ({ habito: m.habito, dia: m.dia })),
    apuntes: t.apuntes.map((a) => ({ id: a.id, texto: a.texto, dia: a.dia })),
    papeles: t.papeles.map((p) => ({ id: p.id, titulo: p.titulo, clase: p.clase, lector: p.lector, paginas: p.paginas, letras: p.letras, certeza: p.certeza, dia: p.dia })),
    trozos: trozosVigentes(b).map((x) => ({ id: x.id, papel: x.papel, pagina: x.pagina, texto: x.texto })),
    recuerdos: t.recuerdos.map((r) => ({ id: r.id, texto: r.texto, fuente: r.fuente, fuenteId: r.fuente_id, pagina: r.fuente_pagina, certeza: r.certeza, sensible: !!r.sensible, dia: r.dia })),
    olvidos: t.olvidos.map((o) => ({ id: o.id, texto: o.texto })),
    accionesEnLaHora: aprobadasDesde(b, sumarMinutos(ahora, -60)),
  };
}
