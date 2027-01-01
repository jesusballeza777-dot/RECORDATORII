// El tema de Nemi: convierte la paleta del momento (día o noche) en estilos listos para usar.
// Los colores viven en paletas.ts; las pantallas piden `const { color, s } = useTema()` y nunca escriben un color a mano.
// El tema sigue al teléfono, salvo que en Ajustes se elija claro u oscuro. Los estilos de cada paleta se crean una sola vez.
import React, { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { PALETAS, SOMBRA_DE_DIA, esPreferenciaDeTema, paletaPara, type NombreDePaleta, type Paleta, type PreferenciaDeTema } from "./paletas";

export { faseDe, SALUDO, type Fase, type PreferenciaDeTema } from "./paletas";

/**
 * Las letras van dentro de la app (SIL OFL, ver assets/fuentes): Bricolage Grotesque para títulos y cifras, Figtree para lo demás.
 * Cada peso es su propio archivo: se elige con `fontFamily` y NUNCA con `fontWeight` (Android inventaría una negrita falsa).
 */
export const F = {
  regular: "Figtree-Regular",
  semi: "Figtree-SemiBold",
  negrita: "Figtree-Bold",
  titulo: "BricolageGrotesque-Bold",
  tituloSemi: "BricolageGrotesque-SemiBold",
} as const;

/** La escala de letra: seis tamaños y nada por debajo de 12.5. El texto crece con el ajuste de letra del teléfono. */
export const letra = { cifra: 76, titulo: 38, sigue: 29, h: 18, cuerpo: 16, apoyo: 14.5, minima: 12.5 } as const;

/** Una sola escala de espacios y de radios, para que todo se vea ordenado. */
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const radio = { campo: 14, panel: 20, heroe: 24, pastilla: 16 } as const;

/** Ancho máximo del contenido: en una tableta o con el teléfono acostado no se estira, se centra. */
export const ANCHO_MAXIMO = 560;
/** Margen lateral de toda la app. */
export const MARGEN = 20;
/** Lo que mide la barra de abajo sin contar el margen seguro del teléfono. */
export const ALTO_DE_BARRA = 64;

function crear(color: Paleta) {
  return StyleSheet.create({
    fondo: { backgroundColor: color.fondo, flex: 1 },
    pagina: { paddingHorizontal: MARGEN, gap: 14, width: "100%", maxWidth: ANCHO_MAXIMO, alignSelf: "center" },
    /** Letrero pequeño en acento: «Lo que sigue», el título de una pantalla abierta. Sin mayúsculas sostenidas. */
    marca: { fontSize: letra.apoyo, fontFamily: F.negrita, color: color.acento },
    titulo: { color: color.tinta, fontSize: letra.titulo, lineHeight: 42, fontFamily: F.titulo, letterSpacing: -0.6 },
    h: { color: color.tinta, fontSize: letra.h, lineHeight: 24, fontFamily: F.negrita },
    seccion: { color: color.suave, fontSize: letra.apoyo, fontFamily: F.negrita },
    txt: { color: color.suave, fontSize: letra.apoyo, lineHeight: 21, fontFamily: F.regular },
    fuerte: { color: color.tinta, fontSize: letra.cuerpo, lineHeight: 22, fontFamily: F.semi },
    cifra: { color: color.tinta, fontFamily: F.titulo, letterSpacing: -1, fontVariant: ["tabular-nums"] },
    linea: { flexDirection: "row", gap: 10, alignItems: "center" },
    envuelve: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
    panel: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea },
    /** El panel protagonista de una pantalla: el avance en una meta, la semana de un hábito. */
    heroe: { borderRadius: radio.heroe, padding: 20, gap: 12, backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea },
    /** Lo que Nemi entendió y espera tu confirmación. */
    propuesta: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1.5, borderColor: color.acentoBorde },
    boton: { minHeight: 50, borderRadius: radio.pastilla, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 10, flexDirection: "row", gap: 8 },
    chip: { maxWidth: "100%", minWidth: 48, minHeight: 48, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.linea, backgroundColor: color.panel },
    campo: { padding: 14, borderWidth: 1.5, borderColor: color.linea, borderRadius: radio.campo, fontSize: letra.cuerpo, fontFamily: F.regular, color: color.tinta, backgroundColor: color.panel, minHeight: 52 },
    redondo: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    /** Una fila de lista con su línea fina abajo. Sin tarjeta. */
    renglon: { flexDirection: "row", alignItems: "center", minHeight: 56, borderBottomWidth: 1, borderBottomColor: color.linea },
  });
}

export type Estilos = ReturnType<typeof crear>;

export interface Tema {
  nombre: NombreDePaleta;
  color: Paleta;
  s: Estilos;
  /** Una sombra muy suave para lo que flota. De noche no hace falta. */
  sombra: string | undefined;
}

const TEMAS: Record<NombreDePaleta, Tema> = {
  dia: { nombre: "dia", color: PALETAS.dia, s: crear(PALETAS.dia), sombra: SOMBRA_DE_DIA },
  noche: { nombre: "noche", color: PALETAS.noche, s: crear(PALETAS.noche), sombra: undefined },
};

interface Valor {
  tema: Tema;
  preferencia: PreferenciaDeTema;
  preferir(p: PreferenciaDeTema): void;
}

const Contexto = createContext<Valor>({ tema: TEMAS.dia, preferencia: "automatico", preferir: () => undefined });

/** Solo la vista previa del navegador: «?tema=claro» u «?tema=oscuro» para tomar capturas. En el teléfono no existe. */
function pedidaEnLaDireccion(): PreferenciaDeTema | null {
  const direccion = (globalThis as { location?: { search?: string } }).location?.search ?? "";
  const pedida = /[?&]tema=([a-z]+)/.exec(direccion)?.[1];
  return esPreferenciaDeTema(pedida) ? pedida : null;
}

export function ProveedorDeTema({ children }: { children: ReactNode }) {
  const delTelefono = useColorScheme();
  const forzada = useMemo(pedidaEnLaDireccion, []);
  const [preferencia, preferir] = useState<PreferenciaDeTema>("automatico");
  const valor = useMemo<Valor>(() => ({ tema: TEMAS[paletaPara(forzada ?? preferencia, delTelefono)], preferencia, preferir }), [forzada, preferencia, delTelefono]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Colores y estilos del tema vigente. El objeto es el mismo mientras el tema no cambie. */
export const useTema = (): Tema => useContext(Contexto).tema;

/** Lo elegido en Ajustes (automático, claro u oscuro) y cómo cambiarlo. */
export function usePreferenciaDeTema(): [PreferenciaDeTema, (p: PreferenciaDeTema) => void] {
  const v = useContext(Contexto);
  return [v.preferencia, v.preferir];
}
