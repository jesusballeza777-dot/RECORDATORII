// Los tres widgets de Nemi, dibujados con las piezas que Android permite fuera de la app (react-native-android-widget).
// Aquí no hay reglas: solo se pinta lo que nucleo/widget.ts ya decidió. Cada uno va en versión de día y de noche.
import React from "react";
import { FlexWidget, SvgWidget, TextWidget, type ColorProp, type WidgetRepresentation } from "react-native-android-widget";
import { PALETAS, PALETA_DE_FABRICA, type Paleta } from "../interfaz/paletas";
import { enlaceDeDictar, svgDeAgave, svgDeCompanero, vistaDeCompanero, vistaDeHoy, type FotoDeWidget, type NombreDeWidget, type VistaDeCompanero, type VistaDeHoy } from "../nucleo/widget";

const c = (v: string): ColorProp => v as ColorProp;
const RADIO = 24;

const microfono = (color: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/></svg>`;

/** «Dictar»: un toque abre Nemi ya escuchando. */
function Dictar({ p, enlace }: { p: Paleta; enlace: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: enlace }}
      accessibilityLabel="Dictar a Nemi"
      style={{ height: "match_parent", width: "match_parent", backgroundColor: c(p.acento), borderRadius: RADIO, flexDirection: "row", alignItems: "center", justifyContent: "center", flexGap: 10, padding: 12 }}
    >
      <SvgWidget svg={microfono(p.sobre)} style={{ height: 30, width: 30 }} />
      <TextWidget text="Dictar" maxLines={1} style={{ color: c(p.sobre), fontSize: 18, fontWeight: "700" }} />
    </FlexWidget>
  );
}

/** «Hoy»: el agave del día, lo que falta y lo que sigue. Tocarlo abre Nemi. */
function Hoy({ p, v }: { p: Paleta; v: VistaDeHoy }) {
  if (!v.vigente)
    return (
      <FlexWidget clickAction="OPEN_APP" accessibilityLabel={v.voz} style={{ height: "match_parent", width: "match_parent", backgroundColor: c(p.acento), borderRadius: RADIO, alignItems: "center", justifyContent: "center", padding: 16 }}>
        <TextWidget text="Nemi" style={{ color: c(p.sobre), fontSize: 13, fontWeight: "600" }} />
        <TextWidget text={v.frase} maxLines={2} style={{ color: c(p.sobre), fontSize: 16, fontWeight: "700", textAlign: "center" }} />
      </FlexWidget>
    );
  return (
    <FlexWidget clickAction="OPEN_APP" accessibilityLabel={v.voz} style={{ height: "match_parent", width: "match_parent", backgroundColor: c(p.acento), borderRadius: RADIO, flexDirection: "row", alignItems: "center", flexGap: 12, padding: 14 }}>
      <FlexWidget style={{ alignItems: "center", justifyContent: "center", width: 84 }}>
        <SvgWidget svg={svgDeAgave(v.total, v.hechas, 34, { cumplida: p.sobre, falta: p.contorno, sigue: p.secundario, borde: p.acento })} style={{ width: 74, height: 43 }} />
        {!!v.cifra && <TextWidget text={v.cifra} maxLines={1} style={{ color: c(p.sobre), fontSize: 30, fontWeight: "700" }} />}
      </FlexWidget>
      <FlexWidget style={{ flex: 1, justifyContent: "center", flexGap: 2 }}>
        <TextWidget text={`Nemi · ${v.fecha}`} maxLines={1} style={{ color: c(p.sobre), fontSize: 12, fontWeight: "600" }} />
        <TextWidget text={v.frase} maxLines={1} truncate="END" style={{ color: c(p.sobre), fontSize: 16, fontWeight: "700" }} />
        {v.renglones.map((t, i) => (
          <TextWidget key={i} text={t} maxLines={1} truncate="END" style={{ color: c(i === 0 ? p.sobre : p.sobre), fontSize: 13 }} />
        ))}
      </FlexWidget>
    </FlexWidget>
  );
}

/** «Mi compañero»: su dibujo, su nombre y cómo está. Tocarlo abre Nemi. */
function Companero({ p, v }: { p: Paleta; v: VistaDeCompanero }) {
  return (
    <FlexWidget clickAction="OPEN_APP" accessibilityLabel={v.voz} style={{ height: "match_parent", width: "match_parent", backgroundColor: c(p.panel), borderRadius: RADIO, borderWidth: 1, borderColor: c(p.linea), alignItems: "center", justifyContent: "center", flexGap: 4, padding: 12 }}>
      <SvgWidget svg={svgDeCompanero(v.especie, v.etapa, v.animo, 64)} style={{ width: 64, height: 64 }} />
      <TextWidget text={v.nombre} maxLines={1} truncate="END" style={{ color: c(p.tinta), fontSize: 15, fontWeight: "700" }} />
      <TextWidget text={v.frase} maxLines={2} truncate="END" style={{ color: c(p.tintaSuave), fontSize: 12, textAlign: "center" }} />
    </FlexWidget>
  );
}

/** El widget pedido, de día y de noche, con lo que dice la foto en este momento. Un nombre desconocido pinta «Hoy». */
export function pintarWidget(nombre: string, foto: FotoDeWidget | null, ahora: string, esquema: string): WidgetRepresentation {
  const cual = nombre as NombreDeWidget;
  const uno = (p: Paleta): React.JSX.Element => {
    if (cual === "Dictar") return <Dictar p={p} enlace={enlaceDeDictar(esquema, ahora)} />;
    if (cual === "Companero") return <Companero p={p} v={vistaDeCompanero(foto, ahora)} />;
    return <Hoy p={p} v={vistaDeHoy(foto, ahora)} />;
  };
  // Hasta la fase 8 del giro visual los widgets van con la paleta de fábrica; ahí pasan a usar la elegida.
  const paleta = PALETAS[PALETA_DE_FABRICA];
  return { light: uno(paleta.claro), dark: uno(paleta.oscuro) };
}
