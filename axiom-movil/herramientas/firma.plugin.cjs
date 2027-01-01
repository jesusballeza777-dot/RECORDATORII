// Firma propia del APK. Cambia el proyecto de Android que genera `expo prebuild` para que la variante release
// se firme con la llave del dueño y NUNCA con la llave pública de pruebas (debug.keystore).
//
// Gradle recibe la llave por variables de entorno. Desde la 0.9.0 el flujo de GitHub pone ahí la llave abierta del
// proyecto (firma/nemi-abierta.jks) o, si el dueño cargó sus secretos, la suya:
//   AXIOM_KEYSTORE_FILE      ruta del archivo .jks (en GitHub, una carpeta temporal)
//   AXIOM_KEYSTORE_PASSWORD  contraseña del almacén
//   AXIOM_KEY_ALIAS          nombre de la llave dentro del almacén
//   AXIOM_KEY_PASSWORD       contraseña de la llave
// Si falta AXIOM_KEYSTORE_FILE, el APK release sale SIN FIRMAR (no se puede instalar). No hay salida a la llave de pruebas.
const { withAppBuildGradle } = require("expo/config-plugins");

const BLOQUE = `        axiom {
            // Agregado por herramientas/firma.plugin.cjs. Las contraseñas llegan por el entorno; no se escriben aquí.
            if (System.getenv("AXIOM_KEYSTORE_FILE")) {
                storeFile file(System.getenv("AXIOM_KEYSTORE_FILE"))
                storePassword System.getenv("AXIOM_KEYSTORE_PASSWORD")
                keyAlias System.getenv("AXIOM_KEY_ALIAS")
                keyPassword System.getenv("AXIOM_KEY_PASSWORD")
            }
        }
`;
const FIRMA = 'signingConfig System.getenv("AXIOM_KEYSTORE_FILE") ? signingConfigs.axiom : null';

/** Texto de android/app/build.gradle → el mismo texto con la firma propia. Repetirlo no cambia nada. */
function conFirmaPropia(gradle) {
  if (gradle.includes("signingConfigs.axiom")) return gradle;
  const inicio = gradle.match(/\n(\s*)signingConfigs\s*\{\s*\n/);
  if (!inicio) throw new Error("firma.plugin: no encontré el bloque signingConfigs en build.gradle");
  let salida = gradle.replace(inicio[0], inicio[0] + BLOQUE);
  // Solo el `signingConfig` del bloque release: el primero que aparece después de «release {».
  const release = salida.search(/\n\s*release\s*\{/);
  const tipos = salida.search(/\n\s*buildTypes\s*\{/);
  if (tipos < 0 || release < tipos) throw new Error("firma.plugin: no encontré buildTypes.release en build.gradle");
  const cola = salida.slice(release);
  const linea = cola.match(/signingConfig\s+signingConfigs\.debug/);
  if (!linea) throw new Error("firma.plugin: release ya no usa signingConfigs.debug; revisa la plantilla");
  salida = salida.slice(0, release) + cola.replace(linea[0], FIRMA);
  return salida;
}

const conFirma = (config) =>
  withAppBuildGradle(config, (c) => {
    if (c.modResults.language !== "groovy") throw new Error("firma.plugin: build.gradle no está en Groovy");
    c.modResults.contents = conFirmaPropia(c.modResults.contents);
    return c;
  });

module.exports = conFirma;
module.exports.conFirmaPropia = conFirmaPropia;
