// Elegir un papel en la vista previa del navegador. Las pruebas de pantalla dejan en `window.axiom.papeles.aElegir` el
// archivo que se va a «elegir»; a mano se abre el selector del navegador. Nada se manda a ningún lado: ver claude.web.ts.
import { MAXIMO_DE_FOTO, MAXIMO_DE_PDF, type ArchivoParaLeer } from "../nucleo/peticion";

export type PapelElegido =
  | { ok: true; nombre: string; clase: "texto"; texto: string }
  | { ok: true; nombre: string; clase: "pdf" | "foto"; archivo: ArchivoParaLeer; bytes: number }
  | { ok: false; motivo: "cancelado" | "error" | "grande" | "desconocido" };

interface Papeles {
  /** Si existe, «elegir papel» entrega este sin abrir el selector. `clase` foto o pdf lleva un contenido de mentira. */
  aElegir: { nombre: string; clase: "texto" | "pdf" | "foto"; texto?: string } | null;
}
const papeles: Papeles = { aElegir: null };
(globalThis as unknown as { axiom: { papeles: Papeles } }).axiom.papeles = papeles;

const aBase64 = (b: ArrayBuffer): string => {
  let s = "";
  const v = new Uint8Array(b);
  for (let i = 0; i < v.length; i += 0x8000) s += String.fromCharCode(...v.subarray(i, i + 0x8000));
  return btoa(s);
};

export function elegirPapel(): Promise<PapelElegido> {
  const fijo = papeles.aElegir;
  if (fijo) {
    if (fijo.clase === "texto") return Promise.resolve({ ok: true, nombre: fijo.nombre, clase: "texto", texto: fijo.texto ?? "" });
    const tipo = fijo.clase === "pdf" ? "application/pdf" : "image/jpeg";
    return Promise.resolve({ ok: true, nombre: fijo.nombre, clase: fijo.clase, archivo: { clase: fijo.clase, tipo, base64: btoa("contenido de mentira de la vista previa") }, bytes: 48_000 });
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
