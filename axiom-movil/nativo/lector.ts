// Leer las letras de una foto dentro del teléfono (0.13.0). Usa el módulo propio modules/nemi-lector (ML Kit con el
// modelo dentro del APK): sin internet, sin cuenta y sin costo. La foto no sale del teléfono.
// Si el módulo no está (una compilación vieja), se dice y la persona puede escribir o usar Claude.
import { requireOptionalNativeModule } from "expo";
import type { LineaLeida } from "../nucleo/renglones";

export type Lectura = { ok: true; lineas: LineaLeida[] } | { ok: false; motivo: "sin_lector" | "error" };

interface Modulo {
  leer(ruta: string): Promise<{ ancho: number; alto: number; lineas: LineaLeida[] }>;
}
const modulo = requireOptionalNativeModule<Modulo>("NemiLector");

export const hayLector = (): boolean => !!modulo;

export async function leerFoto(uri: string): Promise<Lectura> {
  if (!modulo) return { ok: false, motivo: "sin_lector" };
  try {
    const r = await modulo.leer(uri);
    const lineas = Array.isArray(r?.lineas) ? r.lineas.filter((l) => l && typeof l.texto === "string") : [];
    return { ok: true, lineas: lineas.map((l) => ({ texto: l.texto, x: Number(l.x) || 0, y: Number(l.y) || 0, ancho: Number(l.ancho) || 0, alto: Number(l.alto) || 0 })) };
  } catch {
    return { ok: false, motivo: "error" };
  }
}
