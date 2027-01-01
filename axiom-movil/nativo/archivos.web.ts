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
  /** Lo que el respaldo automático ha dejado en «la carpeta» de la vista previa. */
  enCarpeta: { carpeta: string; nombre: string; texto: string }[];
  /** "falla" simula que la carpeta elegida ya no existe. */
  carpeta: "ok" | "falla";
}
const archivos: Archivos = { guardado: null, aElegir: null, alGuardar: "ok", enCarpeta: [], carpeta: "ok" };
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

export type CarpetaElegida = { ok: true; direccion: string } | { ok: false; motivo: "cancelado" | "error" };

/** En la vista previa no hay carpetas: se entrega una de mentira y lo escrito queda en window.axiom.archivos.enCarpeta. */
export async function elegirCarpeta(): Promise<CarpetaElegida> {
  if (archivos.alGuardar !== "ok") return { ok: false, motivo: archivos.alGuardar === "cancelar" ? "cancelado" : "error" };
  return { ok: true, direccion: "content://vista.previa/tree/primary%3ADocuments%2FRespaldos%20de%20Nemi" };
}

export async function guardarEnCarpeta(direccion: string, nombre: string, texto: string): Promise<Guardado> {
  if (archivos.carpeta !== "ok" || !direccion) return { ok: false, motivo: "error" };
  archivos.enCarpeta.push({ carpeta: direccion, nombre, texto });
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
