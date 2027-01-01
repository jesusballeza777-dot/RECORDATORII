// Los dibujos de cuadritos de Nemi: el compañero, el huevo y los premios. Solo pintan; las reglas viven en nucleo/.
// Los colores de estos dibujos son parte del dibujo (como los de una foto) y vienen de nucleo/criaturas.ts.
import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { Animo, EtapaDelCompanero } from "../nucleo/companero";
import { ESPECIES, HUEVO, PREMIOS } from "../nucleo/criaturas";
import { caraSegunAnimo, tramosDe } from "../nucleo/pixeles";
import { Brinco, Respiro } from "./vivo";

const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

/** Un dibujo de cuadritos, nítido: `lado` debe ser múltiplo de su número de cuadritos para que ninguno quede borroso. */
function Cuadritos({ filas, colores, lado }: { filas: readonly string[]; colores: Readonly<Record<string, string>>; lado: number }) {
  const tramos = useMemo(() => tramosDe(filas, colores), [filas, colores]);
  const n = filas.length;
  return (
    <Svg width={lado} height={lado} viewBox={`0 0 ${n} ${n}`} {...{ shapeRendering: "crispEdges" }}>
      {tramos.map((t) => (
        <Rect key={`${t.x}-${t.y}`} x={t.x} y={t.y} width={t.ancho} height={1} fill={t.color} />
      ))}
    </Svg>
  );
}

/**
 * El compañero. Sin especie elegida se ve el huevo. `energia` hace que brinque cuando sube.
 * `nombre` es lo que oye el lector de pantalla; sin él, el dibujo es solo adorno.
 */
export function Criatura({ especie, etapa, animo, lado, energia = 0, nombre }: { especie: string; etapa: EtapaDelCompanero; animo: Animo; lado: number; energia?: number; nombre?: string }) {
  const e = ESPECIES.find((x) => x.clave === especie);
  const filas = useMemo(() => (e ? caraSegunAnimo(e.formas[etapa], animo) : HUEVO.filas), [e, etapa, animo]);
  const despierto = !!e && (animo === "feliz" || animo === "tranquilo");
  return (
    <View testID={"criatura-" + (e?.clave ?? "huevo")} {...(nombre ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: nombre } : oculto)} style={{ width: lado, height: lado }}>
      <Brinco cuenta={energia}>
        <Respiro respira={despierto} alto={animo === "feliz" ? lado / 16 : lado / 32}>
          <Cuadritos filas={filas} colores={e ? e.colores : HUEVO.colores} lado={lado} />
        </Respiro>
      </Brinco>
    </View>
  );
}

/** El dibujo de un premio (pesa, libro, gota…). Si la clave no existe, la estrella. */
export function Premio({ premio, lado }: { premio: string; lado: number }) {
  const d = PREMIOS[premio] ?? PREMIOS.estrella!;
  return (
    <View {...oculto} style={{ width: lado, height: lado }}>
      <Cuadritos filas={d.filas} colores={d.colores} lado={lado} />
    </View>
  );
}
