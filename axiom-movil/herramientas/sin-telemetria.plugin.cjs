// Sin telemetría, también en las piezas de otros. El lector de letras (ML Kit, modules/nemi-lector) trae una pieza
// que manda estadísticas de uso a Google cuando la app tiene internet. Nemi no manda estadísticas a nadie, así que
// aquí se le quita a esa pieza su único camino de salida («cct»): lo que intente mandar se descarta dentro del teléfono.
// En «Nemi» (sin permiso de internet) ya no podía salir nada; esto cubre también «Nemi con Claude».
// El flujo de GitHub revisa el APK terminado y falla si ese camino reaparece.
const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const SERVICIO = "com.google.android.datatransport.runtime.backends.TransportBackendDiscovery";
const CAMINO = "backend:com.google.android.datatransport.cct.CctBackendFactory";

/** El manifiesto (ya leído como objeto) → el mismo con el camino de salida quitado. Repetirlo no cambia nada. */
function sinCaminoDeSalida(manifiesto) {
  AndroidConfig.Manifest.ensureToolsAvailable(manifiesto);
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifiesto);
  app.service = app.service ?? [];
  let servicio = app.service.find((s) => s.$?.["android:name"] === SERVICIO);
  if (!servicio) {
    servicio = { $: { "android:name": SERVICIO, "android:exported": "false" } };
    app.service.push(servicio);
  }
  servicio["meta-data"] = (servicio["meta-data"] ?? []).filter((m) => m.$?.["android:name"] !== CAMINO);
  servicio["meta-data"].push({ $: { "android:name": CAMINO, "tools:node": "remove" } });
  return manifiesto;
}

const plugin = (config) =>
  withAndroidManifest(config, (c) => {
    c.modResults = sinCaminoDeSalida(c.modResults);
    return c;
  });

module.exports = plugin;
module.exports.sinCaminoDeSalida = sinCaminoDeSalida;
module.exports.SERVICIO = SERVICIO;
module.exports.CAMINO = CAMINO;
