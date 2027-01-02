// El tema de Nemi: convierte la paleta elegida (una de seis, en claro o en oscuro) en estilos listos para usar.
// Los colores viven en paletas.ts; las pantallas piden `const { color, s } = useTema()` y nunca escriben un color a mano.
// El modo sigue al teléfono, salvo que en Ajustes se elija claro u oscuro. La paleta es la guardada en Ajustes.
// Los estilos de cada combinación se crean UNA sola vez (se memorizan por «clave:modo»), no en cada pintado.
import React, { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { PALETA_DE_FABRICA, SOMBRA, esClaveDePaleta, esPreferenciaDeTema, modoPara, paletaDe, type ClaveDePaleta, type Modo, type Paleta, type PreferenciaDeTema } from "./paletas";

export { faseDe, SALUDO, type Fase, type PreferenciaDeTema, type ClaveDePaleta, type Modo } from "./paletas";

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

/**
 * La escala de letra de «Mercado vivo»: siete tamaños y nada por debajo de 12.5. El texto crece con el ajuste de letra
 * del teléfono. Cifra grande 48, título de pantalla 32, título de bloque protagonista 24, título de bloque 18,
 * texto 16, apoyo 14.5 y mínimo 12.5 (etiquetas de la barra, unidades).
 */
export const letra = { cifra: 48, titulo: 32, protagonista: 24, h: 18, cuerpo: 16, apoyo: 14.5, minima: 12.5 } as const;
/** El alto de renglón que le toca a cada tamaño. */
export const renglon = { cifra: 52, titulo: 38, protagonista: 30, h: 24, cuerpo: 24, fuerte: 22, apoyo: 21, minima: 17 } as const;

/** Una sola escala de espacios y de radios, para que todo se vea ordenado: 4, 8, 12, 16, 24 y 32. */
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
/** Radios: 24 en bloques grandes, 20 en medianos, 16 en botones y campos; las fichas son circulares. */
export const radio = { campo: 16, boton: 16, mediano: 20, grande: 24, panel: 20, heroe: 24, pastilla: 16 } as const;

/** Ancho máximo del contenido: en una tableta o con el teléfono acostado no se estira, se centra. */
export const ANCHO_MAXIMO = 560;
/** Margen lateral de toda la app. */
export const MARGEN = 16;
/** Separación entre bloques. */
export const SEPARACION = 12;
/** Lo que mide la barra de abajo sin contar el margen seguro del teléfono. */
export const ALTO_DE_BARRA = 64;

function crear(color: Paleta) {
  return StyleSheet.create({
    fondo: { backgroundColor: color.fondo, flex: 1 },
    pagina: { paddingHorizontal: MARGEN, gap: SEPARACION, width: "100%", maxWidth: ANCHO_MAXIMO, alignSelf: "center" },
    /** Letrero pequeño en acento: «Lo que sigue», el título de una pantalla abierta. Sin mayúsculas sostenidas. */
    marca: { fontSize: letra.apoyo, fontFamily: F.negrita, color: color.acento },
    titulo: { color: color.tinta, fontSize: letra.titulo, lineHeight: renglon.titulo, fontFamily: F.titulo, letterSpacing: -0.4 },
    h: { color: color.tinta, fontSize: letra.h, lineHeight: renglon.h, fontFamily: F.tituloSemi },
    seccion: { color: color.tintaSuave, fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.negrita },
    txt: { color: color.tintaSuave, fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.regular },
    fuerte: { color: color.tinta, fontSize: letra.cuerpo, lineHeight: renglon.fuerte, fontFamily: F.semi },
    cifra: { color: color.tinta, fontFamily: F.titulo, letterSpacing: -1, fontVariant: ["tabular-nums"] },
    linea: { flexDirection: "row", gap: 10, alignItems: "center" },
    envuelve: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
    panel: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea },
    /** El panel protagonista de una pantalla: el avance en una meta, la semana de un hábito. */
    heroe: { borderRadius: radio.heroe, padding: 20, gap: 12, backgroundColor: color.panel, borderWidth: 1, borderColor: color.linea },
    /** Lo que Nemi entendió y espera tu confirmación. */
    propuesta: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1.5, borderColor: color.acento },
    boton: { minHeight: 52, borderRadius: radio.boton, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 10, flexDirection: "row", gap: 8 },
    chip: { maxWidth: "100%", minWidth: 48, minHeight: 48, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: color.contorno, backgroundColor: color.panel },
    campo: { padding: 14, borderWidth: 1.5, borderColor: color.contorno, borderRadius: radio.campo, fontSize: letra.cuerpo, fontFamily: F.regular, color: color.tinta, backgroundColor: color.panel, minHeight: 52 },
    redondo: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    /** Una fila de lista con su línea fina abajo. Sin tarjeta. */
    renglon: { flexDirection: "row", alignItems: "center", minHeight: 56, borderBottomWidth: 1, borderBottomColor: color.linea },
  });
}

export type Estilos = ReturnType<typeof crear>;

export interface Tema {
  clave: ClaveDePaleta;
  modo: Modo;
  color: Paleta;
  s: Estilos;
  /** La única sombra, muy suave, para la hoja de crear y la franja de Deshacer. En oscuro no hay: hay borde. */
  sombra: string | undefined;
}

/** Los temas ya armados, por «clave:modo». Cada combinación crea sus estilos la primera vez que se pide y nunca más. */
const TEMAS = new Map<string, Tema>();

/** El tema de una paleta en un modo. Devuelve siempre el mismo objeto para la misma combinación. */
export function temaDe(clave: ClaveDePaleta, modo: Modo): Tema {
  const llave = `${clave}:${modo}`;
  let tema = TEMAS.get(llave);
  if (!tema) {
    const color = paletaDe(clave, modo);
    tema = { clave, modo, color, s: crear(color), sombra: SOMBRA[modo] };
    TEMAS.set(llave, tema);
  }
  return tema;
}

interface Valor {
  tema: Tema;
  preferencia: PreferenciaDeTema;
  preferir(p: PreferenciaDeTema): void;
  paleta: ClaveDePaleta;
  elegirPaleta(c: ClaveDePaleta): void;
}

const Contexto = createContext<Valor>({ tema: temaDe(PALETA_DE_FABRICA, "claro"), preferencia: "automatico", preferir: () => undefined, paleta: PALETA_DE_FABRICA, elegirPaleta: () => undefined });

/** Solo la vista previa del navegador: «?tema=oscuro» y «?paleta=nopal» para tomar capturas. En el teléfono no existen. */
function pedidoEnLaDireccion(nombre: string): string | undefined {
  const direccion = (globalThis as { location?: { search?: string } }).location?.search ?? "";
  return new RegExp(`[?&]${nombre}=([a-z]+)`).exec(direccion)?.[1];
}

export function ProveedorDeTema({ children }: { children: ReactNode }) {
  const delTelefono = useColorScheme();
  const forzado = useMemo(() => {
    const tema = pedidoEnLaDireccion("tema");
    const paleta = pedidoEnLaDireccion("paleta");
    return { tema: esPreferenciaDeTema(tema) ? tema : null, paleta: esClaveDePaleta(paleta) ? paleta : null };
  }, []);
  const [preferencia, preferir] = useState<PreferenciaDeTema>("automatico");
  const [paleta, elegirPaleta] = useState<ClaveDePaleta>(PALETA_DE_FABRICA);
  const valor = useMemo<Valor>(
    () => ({ tema: temaDe(forzado.paleta ?? paleta, modoPara(forzado.tema ?? preferencia, delTelefono)), preferencia, preferir, paleta, elegirPaleta }),
    [forzado, preferencia, paleta, delTelefono],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Colores y estilos del tema vigente. El objeto es el mismo mientras la paleta y el modo no cambien. */
export const useTema = (): Tema => useContext(Contexto).tema;

/** Lo elegido en Ajustes (automático, claro u oscuro) y cómo cambiarlo. */
export function usePreferenciaDeTema(): [PreferenciaDeTema, (p: PreferenciaDeTema) => void] {
  const v = useContext(Contexto);
  return [v.preferencia, v.preferir];
}

/** La paleta elegida en Ajustes y cómo cambiarla. */
export function usePaleta(): [ClaveDePaleta, (c: ClaveDePaleta) => void] {
  const v = useContext(Contexto);
  return [v.paleta, v.elegirPaleta];
}
