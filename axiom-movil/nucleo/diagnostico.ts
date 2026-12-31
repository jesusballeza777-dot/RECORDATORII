// El resumen de Diagnóstico: datos del teléfono y de la instalación, para saber por qué algo no funciona.
// Regla: aquí no entra NADA de lo que la persona guardó (ni títulos, ni notas, ni cuántas cosas tiene).
export type Permiso = "concedido" | "denegado" | "sin_preguntar" | "desconocido";

export interface Diagnostico {
  marca: string | null;
  modelo: string | null;
  sistema: string | null;
  axiom: string;
  variante: string;
  estructura: number;
  zona: string;
  /** Versión de SQLCipher. null = esta instalación no cifra (vista previa o pruebas). */
  cifrado: string | null;
  /** true = el archivo de la base se puede leer por fuera. null = no se pudo mirar. */
  baseEnClaro: boolean | null;
  avisos: Permiso;
  microfono: Permiso;
  voz: { estado: "instalada" | "disponible" | "falta" | "desconocido"; idioma: string | null };
  /** Día del último respaldo (AAAA-MM-DD) o null. */
  ultimoRespaldo: string | null;
  /** Instante de la última tarea en segundo plano, o null si nunca ha corrido ninguna. */
  ultimaTareaDeFondo: string | null;
}

const PERMISO: Record<Permiso, string> = {
  concedido: "permitido",
  denegado: "bloqueado",
  sin_preguntar: "aún no se ha pedido",
  desconocido: "no se pudo saber",
};

export const textoDeCifrado = (d: Pick<Diagnostico, "cifrado" | "baseEnClaro">): string =>
  d.cifrado === null
    ? "sin cifrado (vista previa)"
    : d.baseEnClaro === true
      ? `ERROR: SQLCipher ${d.cifrado} responde, pero el archivo se lee por fuera`
      : d.baseEnClaro === false
        ? `activo (SQLCipher ${d.cifrado}); el archivo no se lee por fuera`
        : `activo (SQLCipher ${d.cifrado}); no se pudo mirar el archivo`;

export const textoDeVoz = (v: Diagnostico["voz"]): string =>
  v.estado === "instalada"
    ? `instalada en el teléfono (${v.idioma})`
    : v.estado === "disponible"
      ? `disponible, pero no descargada (${v.idioma})`
      : v.estado === "falta"
        ? "no hay voz en español en este teléfono"
        : "no se pudo saber";

/** Renglones «nombre: valor», en el orden en que se enseñan y se copian. */
export function renglonesDeDiagnostico(d: Diagnostico): [string, string][] {
  return [
    ["Teléfono", [d.marca, d.modelo].filter(Boolean).join(" ") || "no se pudo saber"],
    ["Sistema", d.sistema ?? "no se pudo saber"],
    ["AXIOM", `${d.axiom} (${d.variante})`],
    ["Estructura de datos", `versión ${d.estructura}`],
    ["Zona horaria", d.zona],
    ["Cifrado de la base", textoDeCifrado(d)],
    ["Permiso de avisos", PERMISO[d.avisos]],
    ["Permiso de micrófono", PERMISO[d.microfono]],
    ["Voz en español", textoDeVoz(d.voz)],
    ["Último respaldo", d.ultimoRespaldo ?? "ninguno todavía"],
    ["Última tarea en segundo plano", d.ultimaTareaDeFondo ?? "ninguna todavía"],
  ];
}

export const resumenDeDiagnostico = (d: Diagnostico): string =>
  ["Diagnóstico de AXIOM Personal", ...renglonesDeDiagnostico(d).map(([n, v]) => `${n}: ${v}`)].join("\n");
