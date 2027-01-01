// Los dibujos de cuadritos de Nemi: el compañero, el huevo y los premios. Solo pintan; las reglas viven en nucleo/.
// Los colores de estos dibujos son parte del dibujo (como los de una foto) y vienen de nucleo/criaturas.ts.
import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import type { Animo, EtapaDelCompanero } from "../nucleo/companero";
import { ESPECIES, HUEVO, LADO_DE_PREMIO, PREMIOS } from "../nucleo/criaturas";
import { caraSegunAnimo, coronillaDe, tramosDe, type Cara } from "../nucleo/pixeles";
import { Gesto, useDuranteGesto, useParpadeo, type GestoPedido } from "./gestos";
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
 * `lado` debe ser múltiplo del lado del dibujo (32 desde la 0.10.0) para que los cuadritos queden parejos.
 * - `gesto`: saluda, come, festeja o bosteza una vez (interfaz/gestos.tsx).
 * - `cansado`: ojos a medio cerrar cuando le falta cuidado (solo si no está feliz, triste ni dormido).
 * - `corona`: la lleva desde el nivel 10. `radiante`: un brillo a su lado cuando está muy bien cuidado.
 * - `quieto`: sin respirar ni parpadear (para las miniaturas).
 */
export function Criatura({ especie, etapa, animo, lado, energia = 0, nombre, gesto, cansado = false, corona = false, radiante = false, quieto = false }: { especie: string; etapa: EtapaDelCompanero; animo: Animo; lado: number; energia?: number; nombre?: string; gesto?: GestoPedido | null; cansado?: boolean; corona?: boolean; radiante?: boolean; quieto?: boolean }) {
  const e = ESPECIES.find((x) => x.clave === especie);
  const despierto = !!e && (animo === "feliz" || animo === "tranquilo");
  const parpadea = useParpadeo(despierto && !quieto);
  const bosteza = useDuranteGesto(gesto, "bosteza");
  const cara: Cara = !despierto ? animo : parpadea || bosteza ? "parpadeo" : cansado && animo === "tranquilo" ? "cansado" : animo;
  const filas = useMemo(() => (e ? caraSegunAnimo(e.formas[etapa], cara) : HUEVO.filas), [e, etapa, cara]);
  const px = lado / (e ? e.formas[etapa].length : HUEVO.filas.length);
  const cima = useMemo(() => (e ? coronillaDe(e.formas[etapa]) : null), [e, etapa]);
  // La corona es un dibujo de premio (la mitad de cuadritos por lado): al dibujarla a la mitad del lado, sus cuadritos
  // miden lo mismo que los del compañero. Su base (renglón 12 de 16) se apoya un cuadrito dentro de la cabeza.
  const ladoDeCorona = LADO_DE_PREMIO * px;
  return (
    <View testID={"criatura-" + (e?.clave ?? "huevo")} {...(nombre ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: nombre } : oculto)} style={{ width: lado, height: lado }}>
      <Gesto gesto={gesto} alto={lado}>
        <Brinco cuenta={energia}>
          <Respiro respira={despierto && !quieto} alto={animo === "feliz" ? lado / 16 : lado / 32}>
            <Cuadritos filas={filas} colores={e ? e.colores : HUEVO.colores} lado={lado} />
            {corona && !!cima && (
              <View testID="corona" style={{ position: "absolute", left: Math.round((cima.x - LADO_DE_PREMIO / 2) * px), top: Math.round((cima.y + 1 - BASE_DE_LA_CORONA) * px) }}>
                <Premio premio="corona" lado={ladoDeCorona} />
              </View>
            )}
          </Respiro>
        </Brinco>
      </Gesto>
      {radiante && despierto && (
        <View testID="radiante" style={{ position: "absolute", right: -Math.round(ladoDeCorona / 4), top: 0 }}>
          <Premio premio="brillo" lado={Math.max(16, ladoDeCorona / 2)} />
        </View>
      )}
    </View>
  );
}

/** El renglón (contando desde arriba, de 16) donde termina la base de la corona en su dibujo. */
const BASE_DE_LA_CORONA = 12;

/** El dibujo de un premio (pesa, libro, gota…). Si la clave no existe, la estrella. */
export function Premio({ premio, lado }: { premio: string; lado: number }) {
  const d = PREMIOS[premio] ?? PREMIOS.estrella!;
  return (
    <View {...oculto} style={{ width: lado, height: lado }}>
      <Cuadritos filas={d.filas} colores={d.colores} lado={lado} />
    </View>
  );
}
