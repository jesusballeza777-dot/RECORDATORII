// Le dice a Android qué función pinta los widgets. Se llama una vez, desde index.ts, antes de montar la app.
import { registerWidgetTaskHandler } from "react-native-android-widget";
import { tareaDeWidget } from "./tarea";

export function registrarWidgets(): void {
  registerWidgetTaskHandler(tareaDeWidget);
}
