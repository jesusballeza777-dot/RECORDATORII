// La ropa del compañero, dibujada suelta para el ropero. Solo pinta: qué se ganó lo decide nucleo/atuendo.ts.
// Los colores de estos dibujos son parte del dibujo (como los de una foto); lo demás sale del tema.
// Su cuarto, desde la 0.16.0, es una escena viva: interfaz/escena.tsx.
import React, { useMemo } from "react";
import { View } from "react-native";
import { dibujoFino, prendaDe } from "../nucleo/atuendo";
import { Pintura } from "./criatura";

const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/**
 * Una prenda sola, para el ropero: centrada en un cuadro de `lado` puntos y al doble de definición, como se ve puesta.
 * Si la clave no existe, no pinta nada.
 */
export function Prenda({ clave, lado }: { clave: string; lado: number }) {
  const p = prendaDe(clave);
  const fino = useMemo(() => (p ? dibujoFino(p.dibujo) : null), [p]);
  if (!fino) return <View style={{ width: lado, height: lado }} />;
  // Medio punto por cuadrito como mínimo: en un teléfono son dos o tres pixeles.
  const px = Math.max(0.5, Math.floor((2 * lado) / Math.max(fino.ancho, fino.alto)) / 2);
  return (
    <View {...oculto} style={{ width: lado, height: lado, alignItems: "center", justifyContent: "center" }}>
      <Pintura tramos={fino.tramos} ancho={fino.ancho} alto={fino.alto} px={px} />
    </View>
  );
}
