import { registerRootComponent } from "expo";
import App from "./App";
import { registrarWidgets } from "./widgets/registro";

// Los widgets se pintan aunque la app esté cerrada: su función se registra antes que la app.
registrarWidgets();
registerRootComponent(App);
