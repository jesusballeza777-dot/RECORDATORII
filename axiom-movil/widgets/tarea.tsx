// Lo que corre cuando Android pide pintar un widget con la app cerrada: lee la foto guardada y pinta. No abre la base.
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { instanteDe } from "../dominio/fechas";
import { leerFoto } from "../nucleo/widget";
import { esquemaDeNemi, fotoGuardada } from "../nativo/widgets";
import { pintarWidget } from "./dibujos";

export async function tareaDeWidget(props: WidgetTaskHandlerProps): Promise<void> {
  // Los toques («abrir Nemi», «dictar») los atiende Android directamente; aquí solo se pinta.
  if (props.widgetAction === "WIDGET_DELETED" || props.widgetAction === "WIDGET_CLICK") return;
  const foto = leerFoto(await fotoGuardada());
  props.renderWidget(pintarWidget(props.widgetInfo.widgetName, foto, instanteDe(new Date()), esquemaDeNemi()));
}
