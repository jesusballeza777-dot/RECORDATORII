// La ropa y el cuarto del compañero, dibujados. Solo pintan: qué se ganó y dónde va cada cosa lo decide nucleo/atuendo.ts.
// Los colores de estos dibujos son parte del dibujo (como los de una foto); lo demás sale del tema.
import React, { useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { CUARTO, prendaDe, tramosDelCuarto, type ObjetoDelCuarto } from "../nucleo/atuendo";
import type { Animo, EtapaDelCompanero } from "../nucleo/companero";
import { tramosDe, type Tramo } from "../nucleo/pixeles";
import { Criatura } from "./criatura";
import type { GestoPedido } from "./gestos";
import { ANCHO_MAXIMO, MARGEN, radio, useTema } from "./tema";

const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/** Cuadritos ya acomodados, en un lienzo de `ancho` × `alto`; cada cuadrito mide `px` puntos enteros para que salga nítido. */
function Lienzo({ tramos, ancho, alto, px }: { tramos: readonly Tramo[]; ancho: number; alto: number; px: number }) {
  return (
    <Svg width={ancho * px} height={alto * px} viewBox={`0 0 ${ancho} ${alto}`} {...{ shapeRendering: "crispEdges" }}>
      {tramos.map((t, i) => (
        <Rect key={i} x={t.x} y={t.y} width={t.ancho} height={1} fill={t.color} />
      ))}
    </Svg>
  );
}

/** Una prenda sola, para el ropero: centrada en un cuadro de `lado` puntos. Si la clave no existe, no pinta nada. */
export function Prenda({ clave, lado }: { clave: string; lado: number }) {
  const p = prendaDe(clave);
  const tramos = useMemo(() => (p ? tramosDe(p.dibujo.filas, p.dibujo.colores) : []), [p]);
  if (!p) return <View style={{ width: lado, height: lado }} />;
  const ancho = p.dibujo.filas[0]?.length ?? 1;
  const alto = p.dibujo.filas.length;
  const px = Math.max(1, Math.floor(lado / Math.max(ancho, alto)));
  return (
    <View {...oculto} style={{ width: lado, height: lado, alignItems: "center", justifyContent: "center" }}>
      <Lienzo tramos={tramos} ancho={ancho} alto={alto} px={px} />
    </View>
  );
}

/** Las cosas de una lista, dichas de corrido: «ventana, tapete y planta». */
const enLista = (nombres: readonly string[]): string => (nombres.length < 2 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`);

/**
 * El cuarto del compañero, con él adentro y con lo que ya se ganó. Se ajusta al ancho de la pantalla en cuadritos
 * enteros. El lector de pantalla oye cuántas cosas tiene y cuáles; los dibujos de adentro son adorno.
 */
export function Cuarto({ objetos, nombre, especie, etapa, animo, prendas, corona = false, cansado = false, gesto }: { objetos: readonly ObjetoDelCuarto[]; nombre: string; especie: string; etapa: EtapaDelCompanero; animo: Animo; prendas?: readonly string[]; corona?: boolean; cansado?: boolean; gesto?: GestoPedido | null }) {
  const { color } = useTema();
  const ventana = useWindowDimensions();
  // Lo que mide la columna de la página: la pantalla (o el ancho máximo) menos los dos márgenes.
  const px = Math.max(2, Math.floor((Math.min(ventana.width, ANCHO_MAXIMO) - 2 * MARGEN) / CUARTO.ancho));
  const tramos = useMemo(() => tramosDelCuarto(objetos), [objetos]);
  const ganados = objetos.filter((o) => o.ganado);
  const cuenta = `${ganados.length} de ${objetos.length} cosas`;
  return (
    <View
      testID="cuarto"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`El cuarto de ${nombre} tiene ${cuenta}${ganados.length ? `: ${enLista(ganados.map((o) => o.nombre.toLowerCase()))}` : ""}.`}
      style={{ alignSelf: "center", width: CUARTO.ancho * px, height: CUARTO.alto * px, borderRadius: radio.panel, overflow: "hidden", borderWidth: 1, borderColor: color.linea }}
    >
      <Lienzo tramos={tramos} ancho={CUARTO.ancho} alto={CUARTO.alto} px={px} />
      <View style={{ position: "absolute", left: CUARTO.companero.x * px, top: CUARTO.companero.y * px }}>
        <Criatura especie={especie} etapa={etapa} animo={animo} lado={32 * px} prendas={prendas} corona={corona} cansado={cansado} gesto={gesto} />
      </View>
    </View>
  );
}
