// Las piezas de caja y de lista de «Mercado vivo»: el bloque del tablero, la ficha de clase, el círculo de completar,
// la fila de un pendiente, el anillo del día, la tarjeta de un ajuste y el encabezado de una pantalla.
// Sin lógica de negocio y sin colores a mano: cada pieza recibe una clase o una intención.
// Medidas, estados y accesibilidad de cada una: referencias/visual/FASE_2.md.
import React, { type ReactNode } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react-native";
import { nombreDeClase, type Clase } from "../nucleo/clases";
import { DIBUJO } from "./clases";
import { arcosDe, trazoDeArco, type Segmento } from "./geometria";
import { coloresDe, type Intencion } from "./intenciones";
import { F, letra, radio, renglon, useTema } from "./tema";
import { Salto, Toque, chispear } from "./vivo";

export type { Segmento } from "./geometria";

/** El grosor del marco escalonado: dos puntos, como un pixel grande. */
const PIXEL = 2;

/** El marco escalonado: cuatro lados que no llegan a las esquinas y, en cada esquina, un cuadrito corrido hacia adentro. */
function MarcoDePixel() {
  const { color } = useTema();
  const c = color.tinta;
  const lado = { position: "absolute", backgroundColor: c } as const;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
      <View style={[lado, { top: 0, left: PIXEL * 2, right: PIXEL * 2, height: PIXEL }]} />
      <View style={[lado, { bottom: 0, left: PIXEL * 2, right: PIXEL * 2, height: PIXEL }]} />
      <View style={[lado, { left: 0, top: PIXEL * 2, bottom: PIXEL * 2, width: PIXEL }]} />
      <View style={[lado, { right: 0, top: PIXEL * 2, bottom: PIXEL * 2, width: PIXEL }]} />
      <View style={[lado, { top: PIXEL, left: PIXEL, width: PIXEL, height: PIXEL }]} />
      <View style={[lado, { top: PIXEL, right: PIXEL, width: PIXEL, height: PIXEL }]} />
      <View style={[lado, { bottom: PIXEL, left: PIXEL, width: PIXEL, height: PIXEL }]} />
      <View style={[lado, { bottom: PIXEL, right: PIXEL, width: PIXEL, height: PIXEL }]} />
    </View>
  );
}

/**
 * La caja de todo el tablero. Lisa (esquinas redondas) o de pixel (marco escalonado de 2 dp, solo donde vive el
 * personaje). Con `clase` lleva una banda lateral de su color. Con `alTocar`, todo el bloque es un botón.
 */
export function Bloque({ children, variante = "liso", tamano = "grande", intencion = "neutro", clase, alTocar, nombre, prueba, altoMinimo, relleno = 16, estilo }: {
  children: ReactNode;
  variante?: "liso" | "pixel";
  tamano?: "grande" | "mediano";
  intencion?: Intencion;
  /** Banda lateral de 8 dp del color de esta clase. */
  clase?: Clase;
  alTocar?: () => void;
  /** Lo que oye el lector de pantalla cuando el bloque se toca. */
  nombre?: string;
  prueba?: string;
  altoMinimo?: number;
  relleno?: number;
  /** Solo acomodo (flex, ancho). Nunca color. */
  estilo?: StyleProp<ViewStyle>;
}) {
  const { color } = useTema();
  const pixel = variante === "pixel";
  const caja: ViewStyle = {
    minHeight: altoMinimo,
    backgroundColor: pixel ? "transparent" : coloresDe(color, intencion).suave,
    borderRadius: pixel ? 0 : tamano === "grande" ? radio.grande : radio.mediano,
    borderWidth: pixel || intencion !== "neutro" ? 0 : 1,
    borderColor: color.linea,
    overflow: "hidden",
  };
  const dentro = (
    <>
      {pixel && <View pointerEvents="none" style={{ position: "absolute", top: PIXEL, left: PIXEL, right: PIXEL, bottom: PIXEL, backgroundColor: coloresDe(color, intencion).suave }} />}
      {!!clase && <View pointerEvents="none" testID={prueba ? prueba + "-banda" : undefined} style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 8, backgroundColor: color.clase[clase].color }} />}
      <View style={{ flexGrow: 1, padding: relleno, paddingLeft: relleno + (clase ? 8 : 0), gap: 8 }}>{children}</View>
      {pixel && <MarcoDePixel />}
    </>
  );
  if (!alTocar)
    return (
      <View testID={prueba} style={[caja, estilo]}>
        {dentro}
      </View>
    );
  return (
    <Toque accessibilityRole="button" accessibilityLabel={nombre} testID={prueba} onPress={alTocar} estiloExterior={estilo} style={[caja, { flexGrow: 1 }]}>
      {dentro}
    </Toque>
  );
}

/**
 * La clase de un pendiente, a la vista: su color, su icono y su nombre. En forma de ficha (icono y nombre sobre su tono
 * suave) o solo el icono en un círculo de su color. Con `alTocar` sirve de filtro.
 */
export function FichaDeClase({ clase, forma = "ficha", tamano = 32, elegida = false, alTocar, prueba }: { clase: Clase; forma?: "ficha" | "icono"; tamano?: 24 | 32 | 40; elegida?: boolean; alTocar?: () => void; prueba?: string }) {
  const { color } = useTema();
  const k = color.clase[clase];
  const Dibujo = DIBUJO[clase];
  const nombre = nombreDeClase(clase);
  if (forma === "icono")
    return (
      <View accessible accessibilityLabel={`Clase: ${nombre}`} testID={prueba} style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: k.color, alignItems: "center", justifyContent: "center" }}>
        <Dibujo size={tamano === 40 ? 20 : tamano === 32 ? 16 : 14} color={k.sobre} strokeWidth={2.25} />
      </View>
    );
  const llena = elegida && !!alTocar;
  // En «Alto contraste» el tono suave es el panel: la ficha se distingue por su borde.
  const conBorde = k.suave === color.panel && !llena;
  const ficha = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 28, borderRadius: 14, paddingHorizontal: 10, backgroundColor: llena ? k.color : k.suave, borderWidth: conBorde ? 2 : 0, borderColor: color.tinta }}>
      <Dibujo size={14} color={llena ? k.sobre : k.color} strokeWidth={2.25} />
      <Text style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.semi, color: llena ? k.sobre : k.color }}>{nombre}</Text>
    </View>
  );
  if (!alTocar)
    return (
      <View accessible accessibilityLabel={`Clase: ${nombre}`} testID={prueba} style={{ alignSelf: "flex-start" }}>
        {ficha}
      </View>
    );
  return (
    <Toque accessibilityRole="button" accessibilityLabel={nombre} accessibilityState={{ selected: elegida }} aria-selected={elegida} testID={prueba} onPress={alTocar} style={{ minHeight: 48, justifyContent: "center", borderRadius: 14 }}>
      {ficha}
    </Toque>
  );
}

/**
 * El círculo que completa un pendiente (o deshace el cierre). Al completar se rellena del color de su clase, la
 * palomita da un salto y salen chispas; al desmarcar, nada. No vibra: solo se ve.
 */
export function CirculoDeCompletar({ hecha, alMarcar, titulo, clase, prueba }: { hecha: boolean; alMarcar: () => void; titulo: string; clase?: Clase; prueba?: string }) {
  const { color } = useTema();
  const relleno = clase ? color.clase[clase].color : color.acento;
  const palomita = clase ? color.clase[clase].sobre : color.sobre;
  return (
    <Toque
      accessibilityRole="checkbox"
      accessibilityState={{ checked: hecha }}
      aria-checked={hecha}
      accessibilityLabel={(hecha ? "Marcar como pendiente: " : "Completar: ") + titulo}
      testID={prueba}
      onPress={(e) => {
        if (!hecha) chispear(e);
        alMarcar();
      }}
      hitSlop={4}
      style={{ width: 48, minHeight: 56, alignItems: "center", justifyContent: "center", borderRadius: 24 }}
    >
      <Salto senal={hecha}>
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: hecha ? 0 : 2, borderColor: color.contorno, backgroundColor: hecha ? relleno : "transparent" }}>
          {hecha && <Check size={16} color={palomita} strokeWidth={3} />}
        </View>
      </Salto>
    </Toque>
  );
}

/**
 * Un pendiente en una lista. El círculo completa (o deshace el cierre); tocar el texto abre el detalle. Son dos
 * botones distintos a propósito: abrir una tarea nunca la completa por accidente. Con `clase` lleva su ficha de icono
 * con su color. `derecha` es un dato corto al final de la fila (la hora, por ejemplo).
 */
export function FilaDePendiente({ titulo, detalle, hecha, alMarcar, alAbrir, alerta, children, prueba, etiqueta, derecha, tipo, clase }: {
  titulo: string;
  detalle?: string;
  hecha: boolean;
  alMarcar: () => void;
  alAbrir: () => void;
  alerta?: string | null;
  children?: ReactNode;
  prueba?: string;
  etiqueta?: string;
  derecha?: string | null;
  /** El tipo del pendiente, ya dibujado (pantallas de la 0.17.0). Con `clase` no hace falta. */
  tipo?: ReactNode;
  /** La clase del pendiente: dibuja su ficha de icono y pinta el círculo al completar. */
  clase?: Clase;
}) {
  const { color, s } = useTema();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.linea }} testID={prueba}>
      <View style={[s.linea, { gap: 0, minHeight: clase ? 64 : 56 }]}>
        <View style={{ marginLeft: -8 }}>
          <CirculoDeCompletar hecha={hecha} alMarcar={alMarcar} titulo={titulo} clase={clase} prueba={prueba ? prueba + "-marcar" : undefined} />
        </View>
        <Toque accessibilityRole="button" accessibilityLabel={`Abrir ${titulo}${detalle ? ". " + detalle : ""}`} testID={prueba ? prueba + "-abrir" : undefined} onPress={alAbrir} estiloExterior={{ flex: 1 }} style={[s.linea, { minHeight: clase ? 64 : 56, paddingVertical: 10, paddingLeft: 6, borderRadius: 12 }]}>
          {!!clase && (
            <View testID={prueba ? prueba + "-tipo" : undefined}>
              <FichaDeClase clase={clase} forma="icono" />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            {!!etiqueta && <Text style={[s.marca, { fontSize: letra.minima }]}>{etiqueta}</Text>}
            <Text numberOfLines={clase ? 2 : undefined} style={[s.fuerte, hecha && { textDecorationLine: "line-through", color: color.tintaSuave, fontFamily: F.regular }]}>
              {titulo}
            </Text>
            {!clase && !!tipo && <View testID={prueba ? prueba + "-tipo" : undefined}>{tipo}</View>}
            {!!detalle && <Text style={s.txt}>{detalle}</Text>}
            {!!alerta && <Text style={[s.txt, { color: color.atencion, fontFamily: F.negrita }]}>{alerta}</Text>}
          </View>
          {!!derecha && <Text style={[s.txt, { color: hecha ? color.tintaSuave : color.acento, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }]}>{derecha}</Text>}
        </Toque>
      </View>
      {children}
    </View>
  );
}

/**
 * El anillo del día: un segmento por cosa, del color de su clase si ya se cumplió y del color del riel si falta.
 * Con más de 12 cosas el aro es proporcional por clase. La cifra va escrita en el centro: el anillo acompaña, no
 * sustituye al texto.
 */
export function AnilloSegmentado({ segmentos, nombre, tamano = 92, grosor = 12, children, prueba }: { segmentos: readonly Segmento[]; nombre: string; tamano?: number; grosor?: number; children?: ReactNode; prueba?: string }) {
  const { color } = useTema();
  const r = (tamano - grosor) / 2;
  const centro = tamano / 2;
  const hechos = segmentos.filter((x) => x.hecho).length;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={{ min: 0, max: segmentos.length, now: hechos }} testID={prueba} style={{ width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }}>
      <Svg width={tamano} height={tamano} style={{ position: "absolute" }}>
        {arcosDe(segmentos).map((a, i) => (
          <Path key={i} d={trazoDeArco(centro, centro, r, a.desde, a.hasta)} fill="none" stroke={a.lleno && a.clase ? color.clase[a.clase].color : color.riel} strokeWidth={grosor} strokeLinecap={a.suelto ? "round" : "butt"} />
        ))}
      </Svg>
      {children}
    </View>
  );
}

/** Una tarjeta de Ajustes: su icono, su nombre y su estado en un renglón («Respaldo: hace 3 días»). Se toca entera. */
export function TarjetaDeAjuste({ icono: Icono, titulo, estado, alAbrir, prueba, intencion = "accion" }: { icono: LucideIcon; titulo: string; estado: string; alAbrir: () => void; prueba: string; intencion?: "accion" | "atencion" }) {
  const { color, s } = useTema();
  const { fuerte, suave } = coloresDe(color, intencion);
  return (
    <Bloque tamano="mediano" alTocar={alAbrir} nombre={`${titulo}. ${estado}`} prueba={prueba} altoMinimo={72} relleno={12}>
      <View style={[s.linea, { gap: 12, flexGrow: 1 }]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: suave, alignItems: "center", justifyContent: "center" }}>
          <Icono size={20} color={fuerte} strokeWidth={2.25} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.fuerte}>{titulo}</Text>
          <Text testID={prueba + "-estado"} style={[s.txt, intencion === "atencion" && { color: fuerte, fontFamily: F.negrita }]}>
            {estado}
          </Text>
        </View>
        <ChevronRight size={20} color={color.tintaSuave} />
      </View>
    </Bloque>
  );
}

/** El encabezado de una pantalla: «Regresar» arriba (si se puede regresar) y, debajo, el título grande. */
export function EncabezadoDePantalla({ titulo, atras, derecha, apoyo }: { titulo: string; atras?: () => void; derecha?: ReactNode; apoyo?: string }) {
  const { color, s } = useTema();
  return (
    <View style={{ gap: 2 }}>
      {(!!atras || !!derecha) && (
        <View style={[s.linea, { justifyContent: atras ? "space-between" : "flex-end", minHeight: 48 }]}>
          {!!atras && (
            <Toque accessibilityRole="button" accessibilityLabel="Regresar" testID="regresar" onPress={atras} hitSlop={6} estiloExterior={{ marginLeft: -8 }} style={[s.linea, { minHeight: 48, paddingRight: 14, gap: 0, borderRadius: 12 }]}>
              <ChevronLeft size={24} color={color.acento} />
              <Text style={{ fontSize: letra.cuerpo, lineHeight: renglon.fuerte, fontFamily: F.semi, color: color.acento }}>Regresar</Text>
            </Toque>
          )}
          {derecha}
        </View>
      )}
      <Text accessibilityRole="header" testID="titulo-de-pantalla" style={s.titulo}>
        {titulo}
      </Text>
      {!!apoyo && <Text style={s.txt}>{apoyo}</Text>}
    </View>
  );
}
