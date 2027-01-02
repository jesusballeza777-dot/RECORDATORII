// Elegir un papel en la vista previa del navegador. Las pruebas de pantalla dejan en `window.axiom.papeles.aElegir` el
// archivo que se va a «elegir» y en `aTomar` la foto que «toma la cámara»; a mano se abre el selector del navegador.
// Una foto de mentira lleva escrito lo que «dice» (ver lector.web.ts). Nada se manda a ningún lado: ver claude.web.ts.
import { MAXIMO_DE_FOTO, MAXIMO_DE_PDF, type ArchivoParaLeer } from "../nucleo/peticion";
import { PREFIJO_DE_FOTO } from "./lector.web";
import { previa } from "./previa.web";

export type PapelElegido =
  | { ok: true; nombre: string; clase: "texto"; texto: string }
  | { ok: true; nombre: string; clase: "pdf" | "foto"; archivo: ArchivoParaLeer; bytes: number; uri?: string }
  | { ok: false; motivo: "cancelado" | "error" | "grande" | "desconocido" | "sin_permiso" };

interface Papeles {
  /** Si existe, «elegir papel» entrega este sin abrir el selector. `clase` foto o pdf lleva un contenido de mentira. */
  aElegir: { nombre: string; clase: "texto" | "pdf" | "foto"; texto?: string } | null;
  /** La foto que «toma la cámara»: lo que dice. `permiso: false` = la persona negó la cámara. */
  aTomar: { texto: string; nombre?: string; permiso?: boolean } | null;
}
const papeles: Papeles = { aElegir: null, aTomar: null };
(globalThis as unknown as { axiom: { papeles: Papeles } }).axiom.papeles = papeles;

const aBase64 = (b: ArrayBuffer): string => {
  let s = "";
  const v = new Uint8Array(b);
  for (let i = 0; i < v.length; i += 0x8000) s += String.fromCharCode(...v.subarray(i, i + 0x8000));
  return btoa(s);
};

const fotoDeMentira = (texto: string): string => PREFIJO_DE_FOTO + encodeURIComponent(texto);

/** El recibo que «fotografía» la demostración: así se puede ver el camino completo sin teléfono. */
export const RECIBO_DE_MUESTRA = ["CFE  Comisión Federal de Electricidad", "Suministrador de Servicios Básicos", "TOTAL A PAGAR:  $842", "LÍMITE DE PAGO:  20 ENE 27", "CORTE A PARTIR:  21 ENE 27", "PERIODO FACTURADO: 18 NOV 26 - 18 ENE 27", "Consumo 312 kWh", "No. de servicio: 123 456 789 012"].join("\n");

export function tomarFoto(): Promise<PapelElegido> {
  const fija = papeles.aTomar ?? (previa.demo ? { texto: RECIBO_DE_MUESTRA } : null);
  if (!fija) return elegirPapel();
  if (fija.permiso === false) return Promise.resolve({ ok: false, motivo: "sin_permiso" });
  return Promise.resolve({ ok: true, nombre: fija.nombre ?? "Foto", clase: "foto", archivo: { clase: "foto", tipo: "image/jpeg", base64: btoa("foto de mentira de la vista previa") }, bytes: 52_000, uri: fotoDeMentira(fija.texto) });
}

export const elegirFoto = tomarFoto;
/** Una foto compartida desde otra app: en la vista previa es la misma foto de mentira (`aTomar` dice lo que trae). */
export const fotoCompartida = (_uri: string): Promise<PapelElegido> => tomarFoto();

export function elegirPapel(): Promise<PapelElegido> {
  const fijo = papeles.aElegir;
  if (fijo) {
    if (fijo.clase === "texto") return Promise.resolve({ ok: true, nombre: fijo.nombre, clase: "texto", texto: fijo.texto ?? "" });
    const tipo = fijo.clase === "pdf" ? "application/pdf" : "image/jpeg";
    return Promise.resolve({ ok: true, nombre: fijo.nombre, clase: fijo.clase, archivo: { clase: fijo.clase, tipo, base64: btoa("contenido de mentira de la vista previa") }, bytes: 48_000, ...(fijo.clase === "foto" ? { uri: fotoDeMentira(fijo.texto ?? "") } : {}) });
  }
  return new Promise((resolver) => {
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.accept = ".pdf,.txt,.md,.csv,image/*";
    entrada.onchange = () => {
      const archivo = entrada.files?.[0];
      if (!archivo) return resolver({ ok: false, motivo: "cancelado" });
      const nombre = archivo.name;
      const esPdf = archivo.type === "application/pdf" || /\.pdf$/i.test(nombre);
      const esFoto = archivo.type.startsWith("image/");
      if (!esPdf && !esFoto) {
        if (!archivo.type.startsWith("text/") && !/\.(txt|md|csv|tsv|json|log)$/i.test(nombre)) return resolver({ ok: false, motivo: "desconocido" });
        archivo.text().then(
          (texto) => resolver({ ok: true, nombre, clase: "texto", texto }),
          () => resolver({ ok: false, motivo: "error" }),
        );
        return;
      }
      if (archivo.size > (esPdf ? MAXIMO_DE_PDF : MAXIMO_DE_FOTO)) return resolver({ ok: false, motivo: "grande" });
      archivo.arrayBuffer().then(
        (b) => resolver({ ok: true, nombre, clase: esPdf ? "pdf" : "foto", archivo: { clase: esPdf ? "pdf" : "foto", tipo: esPdf ? "application/pdf" : archivo.type, base64: aBase64(b) }, bytes: archivo.size }),
        () => resolver({ ok: false, motivo: "error" }),
      );
    };
    entrada.oncancel = () => resolver({ ok: false, motivo: "cancelado" });
    entrada.click();
  });
}
