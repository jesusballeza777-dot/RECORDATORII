// Archivos en la vista previa del navegador: «guardar» descarga el archivo y «elegir» abre el selector del navegador.
// Las pruebas de pantalla leen lo guardado en `window.axiom.archivos` y dejan ahí el archivo que se va a «elegir».
import { previa } from "./previa.web";

export const azar = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

export type Guardado = { ok: true; nombre: string } | { ok: false; motivo: "cancelado" | "error" };
export type Elegido = { ok: true; nombre: string; texto: string } | { ok: false; motivo: "cancelado" | "error" | "grande" };

interface Archivos {
  /** Lo último que la app guardó. */
  guardado: { nombre: string; texto: string } | null;
  /** Si existe, «elegir archivo» entrega este sin abrir el selector. */
  aElegir: { nombre: string; texto: string } | null;
  /** "cancelar" simula que la persona cerró el selector de carpeta. */
  alGuardar: "ok" | "cancelar" | "error";
}
const archivos: Archivos = { guardado: null, aElegir: null, alGuardar: "ok" };
(globalThis as unknown as { axiom: { archivos: Archivos } }).axiom.archivos = archivos;

export async function guardarArchivo(nombre: string, texto: string): Promise<Guardado> {
  if (archivos.alGuardar !== "ok") return { ok: false, motivo: archivos.alGuardar === "cancelar" ? "cancelado" : "error" };
  archivos.guardado = { nombre, texto };
  try {
    const url = URL.createObjectURL(new Blob([texto], { type: "application/octet-stream" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    /* sin descargas (vista incrustada): el archivo queda en window.axiom.archivos.guardado */
  }
  return { ok: true, nombre };
}

export function elegirArchivo(): Promise<Elegido> {
  if (archivos.aElegir) return Promise.resolve({ ok: true, ...archivos.aElegir });
  return new Promise((resolver) => {
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.onchange = () => {
      const archivo = entrada.files?.[0];
      if (!archivo) return resolver({ ok: false, motivo: "cancelado" });
      archivo.text().then(
        (texto) => resolver({ ok: true, nombre: archivo.name, texto }),
        () => resolver({ ok: false, motivo: "error" }),
      );
    };
    entrada.oncancel = () => resolver({ ok: false, motivo: "cancelado" });
    entrada.click();
  });
}

export const DONDE_QUEDA = previa.demo ? "en tus descargas (vista previa)" : "en tus descargas";
