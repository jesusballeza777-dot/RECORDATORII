// Configuración de Nemi (antes AXIOM Personal). Sustituye a app.json desde la 0.7.0.
// Las variables de entorno conservan el prefijo AXIOM_ para no romper el flujo de compilación.
//
// La variable AXIOM_VARIANTE elige una de tres variantes:
//   desarrollo  para programar: permite INTERNET (lo necesita Metro), otro identificador y otro nombre visible.
//   local       la del dueño: SIN permiso de internet, firmada con la llave abierta del proyecto (o con la suya, si la carga).
//   nube        igual que local pero con INTERNET: «Nemi con Claude» (0.12.0). El permiso solo sirve para hablar con la
//               API de Claude cuando el dueño la enciende y escribe su llave. Mismo identificador y misma firma que local.
// Sin la variable se toma «desarrollo», para que `npm start` funcione; el flujo de GitHub siempre la fija.
//
// VERSION_CODE es el número interno que Android exige que suba en cada actualización.
import type { ExpoConfig } from "expo/config";

/** Debe coincidir con package.json y con nucleo/textos.ts (lo comprueba la prueba M220). */
export const VERSION = "0.17.0";

export const VARIANTES = ["desarrollo", "local", "nube"] as const;
export type Variante = (typeof VARIANTES)[number];

type Entorno = Record<string, string | undefined>;

export function leerVariante(valor: string | undefined): Variante {
  if (valor === undefined || valor === "") return "desarrollo";
  const hallada = VARIANTES.find((v) => v === valor);
  if (!hallada) throw new Error(`AXIOM_VARIANTE debe ser desarrollo, local o nube; llegó «${valor}».`);
  return hallada;
}

/** Android acepta hasta 2,100,000,000. Sin la variable vale 1 (compilación a mano). */
export function leerVersionCode(valor: string | undefined): number {
  if (valor === undefined || valor === "") return 1;
  const n = Number(valor);
  if (!/^[0-9]+$/.test(valor) || !Number.isSafeInteger(n) || n < 1 || n > 2_100_000_000) throw new Error(`VERSION_CODE debe ser un entero entre 1 y 2100000000; llegó «${valor}».`);
  return n;
}

const IDENTIFICADOR: Record<Variante, string> = {
  desarrollo: "mx.nemi.personal.dev",
  local: "mx.nemi.personal",
  nube: "mx.nemi.personal",
};
const NOMBRE: Record<Variante, string> = {
  desarrollo: "Nemi prueba",
  local: "Nemi",
  nube: "Nemi",
};

/** Las letras que van dentro de la app (SIL OFL; licencias en assets/fuentes). Un archivo estático por peso. */
export const LETRAS = ["Figtree-Regular", "Figtree-SemiBold", "Figtree-Bold", "BricolageGrotesque-SemiBold", "BricolageGrotesque-Bold"] as const;

/**
 * Colores del icono y del arranque: los mismos de interfaz/paletas.ts (lo comprueba la prueba M140).
 * Aquí van escritos porque este archivo lo lee Expo al compilar, antes de que exista la app.
 */
export const COLORES_DE_ARRANQUE = { hondo: "#1F6977", hondoDeNoche: "#17393F", fondoDeDia: "#F2F6F6", agave: "#1F6C7E" } as const;

/** Permisos que nunca debe tener ninguna variante. */
const BLOQUEADOS = [
  "android.permission.WRITE_CALENDAR",
  "android.permission.READ_CONTACTS",
  "android.permission.WRITE_CONTACTS",
  "android.permission.SYSTEM_ALERT_WINDOW",
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
];

export function configuracion(env: Entorno): ExpoConfig {
  const variante = leerVariante(env.AXIOM_VARIANTE);
  const conInternet = variante !== "local";
  const plugins: NonNullable<ExpoConfig["plugins"]> = [
    // La base va cifrada con SQLCipher (nativo/base.ts comprueba al abrir que de verdad esté).
    ["expo-sqlite", { useSQLCipher: true }],
    "expo-secure-store",
    ["expo-font", { fonts: LETRAS.map((l) => `./assets/fuentes/${l}.ttf`) }],
    // El icono chico del aviso: el agave en blanco sobre transparente; Android lo tiñe con el agave de la marca.
    ["expo-notifications", { icon: "./assets/aviso.png", color: COLORES_DE_ARRANQUE.agave }],
    ["expo-calendar", { calendarPermission: "Consulta horarios de los calendarios que elijas para encontrar tiempo libre.", remindersPermission: false }],
    ["expo-speech-recognition", { microphonePermission: "Dicta pendientes al tocar el micrófono.", speechRecognitionPermission: "Convierte tu voz en un pendiente." }],
    // La cámara solo se abre al tocar «Tomar una foto» (0.13.0). OJO: aquí el micrófono NO se pone en false, porque
    // este plugin bloquearía el permiso que usa el dictado.
    ["expo-image-picker", { cameraPermission: "Toma la foto de un recibo o de un papel para guardarlo.", photosPermission: "Elige la foto de un papel para guardarlo.", microphonePermission: "Dicta pendientes al tocar el micrófono." }],
    // El lector de letras (modules/nemi-lector) no manda estadísticas a nadie: se le quita su camino de salida.
    "./herramientas/sin-telemetria.plugin.cjs",
    // Lo que llega de afuera (compartir, widget «Dictar») no se pierde si Android había cerrado la app, ni se repite.
    "./herramientas/llegada.plugin.cjs",
    // Los widgets de la pantalla de inicio (0.14.0). Los nombres son los de nucleo/widget.ts (WIDGETS). El teléfono
    // los repinta solo cada media hora (el mínimo que Android permite) y Nemi, cada vez que algo cambia.
    [
      "react-native-android-widget",
      {
        widgets: [
          { name: "Dictar", label: `${NOMBRE[variante]} · Dictar`, description: "Un toque y Nemi te escucha.", minWidth: "110dp", minHeight: "40dp", targetCellWidth: 2, targetCellHeight: 1, resizeMode: "horizontal", previewImage: "./assets/widgets/dictar.png" },
          { name: "Hoy", label: `${NOMBRE[variante]} · Hoy`, description: "Tu día: cuánto falta y lo que sigue.", minWidth: "250dp", minHeight: "110dp", targetCellWidth: 4, targetCellHeight: 2, resizeMode: "horizontal|vertical", updatePeriodMillis: 1_800_000, previewImage: "./assets/widgets/hoy.png" },
          { name: "Companero", label: `${NOMBRE[variante]} · Mi compañero`, description: "Tu compañero y cómo está hoy.", minWidth: "110dp", minHeight: "110dp", targetCellWidth: 2, targetCellHeight: 2, resizeMode: "horizontal|vertical", updatePeriodMillis: 1_800_000, previewImage: "./assets/widgets/companero.png" },
        ],
      },
    ],
  ];
  // La firma propia va en las variantes que se instalan de verdad. «desarrollo» conserva la llave de pruebas.
  if (variante !== "desarrollo") plugins.push("./herramientas/firma.plugin.cjs");
  return {
    name: NOMBRE[variante],
    slug: "nemi",
    version: VERSION,
    platforms: ["android", "ios", "web"],
    // El tema sigue al teléfono (claro u oscuro); en Ajustes se puede dejar fijo.
    userInterfaceStyle: "automatic",
    icon: "./assets/icono.png",
    scheme: variante === "desarrollo" ? "nemiprueba" : "nemi",
    android: {
      package: IDENTIFICADOR[variante],
      versionCode: leerVersionCode(env.VERSION_CODE),
      allowBackup: false,
      // Alarma exacta: en Android 13 o posterior se concede sola. Si algún día se publica en Google Play, este permiso
      // está limitado a apps de alarmas, temporizadores y calendarios (ver README).
      permissions: ["android.permission.USE_EXACT_ALARM"],
      blockedPermissions: conInternet ? BLOQUEADOS : [...BLOQUEADOS, "android.permission.INTERNET"],
      // «Compartir → Nemi» desde otra app (0.15.0): un texto o una foto. Lo recibe modules/nemi-lector y siempre va a revisión.
      intentFilters: [{ action: "SEND", category: ["DEFAULT"], data: [{ mimeType: "text/plain" }, { mimeType: "image/*" }] }],
      // Icono adaptable: el agave de cinco pencas en cempasúchil sobre agave hondo, dentro de la zona segura,
      // con su versión de un color para los iconos temáticos de Android 13 o posterior.
      adaptiveIcon: { foregroundImage: "./assets/icono-frente.png", monochromeImage: "./assets/icono-un-color.png", backgroundColor: COLORES_DE_ARRANQUE.hondo },
      // La pantalla de inicio, a juego con el icono y con el encabezado de Hoy.
      splash: {
        image: "./assets/arranque.png",
        backgroundColor: COLORES_DE_ARRANQUE.hondo,
        resizeMode: "contain",
        dark: { image: "./assets/arranque-noche.png", backgroundColor: COLORES_DE_ARRANQUE.hondoDeNoche },
      },
    },
    ios: { bundleIdentifier: IDENTIFICADOR[variante] },
    plugins,
    web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png" },
    backgroundColor: COLORES_DE_ARRANQUE.fondoDeDia,
    splash: { image: "./assets/arranque.png", backgroundColor: COLORES_DE_ARRANQUE.hondo, resizeMode: "contain" },
    extra: { variante },
  };
}

export default (): ExpoConfig => configuracion(process.env);
