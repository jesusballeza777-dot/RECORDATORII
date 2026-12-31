// Configuración de AXIOM Personal. Sustituye a app.json desde la 0.7.0.
//
// La variable AXIOM_VARIANTE elige una de tres variantes:
//   desarrollo  para programar: permite INTERNET (lo necesita Metro), otro identificador y otro nombre visible.
//   local       la del dueño: SIN permiso de internet, firmada con su llave.
//   nube        igual que local pero con INTERNET. Solo para la IA opcional (fase 7); todavía no se usa.
// Sin la variable se toma «desarrollo», para que `npm start` funcione; el flujo de GitHub siempre la fija.
//
// VERSION_CODE es el número interno que Android exige que suba en cada actualización.
import type { ExpoConfig } from "expo/config";

/** Debe coincidir con package.json y con nucleo/textos.ts (lo comprueba la prueba M220). */
export const VERSION = "0.7.0";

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
  desarrollo: "mx.axiom.personal.dev",
  local: "mx.axiom.personal",
  nube: "mx.axiom.personal",
};
const NOMBRE: Record<Variante, string> = {
  desarrollo: "AXIOM desarrollo",
  local: "AXIOM Personal",
  nube: "AXIOM Personal",
};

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
    "expo-notifications",
    ["expo-calendar", { calendarPermission: "Consulta horarios de los calendarios que elijas para encontrar tiempo libre.", remindersPermission: false }],
    ["expo-speech-recognition", { microphonePermission: "Dicta pendientes al tocar el micrófono.", speechRecognitionPermission: "Convierte tu voz en un pendiente." }],
  ];
  // La firma propia va en las variantes que se instalan de verdad. «desarrollo» conserva la llave de pruebas.
  if (variante !== "desarrollo") plugins.push("./herramientas/firma.plugin.cjs");
  return {
    name: NOMBRE[variante],
    slug: "axiom-personal",
    version: VERSION,
    platforms: ["android", "ios", "web"],
    scheme: variante === "desarrollo" ? "axiompersonaldev" : "axiompersonal",
    android: {
      package: IDENTIFICADOR[variante],
      versionCode: leerVersionCode(env.VERSION_CODE),
      allowBackup: false,
      // Alarma exacta: en Android 13 o posterior se concede sola. Si algún día se publica en Google Play, este permiso
      // está limitado a apps de alarmas, temporizadores y calendarios (ver README).
      permissions: ["android.permission.USE_EXACT_ALARM"],
      blockedPermissions: conInternet ? BLOQUEADOS : [...BLOQUEADOS, "android.permission.INTERNET"],
    },
    ios: { bundleIdentifier: IDENTIFICADOR[variante] },
    plugins,
    web: { bundler: "metro", output: "single" },
    backgroundColor: "#EFF4F6",
    splash: { backgroundColor: "#EFF4F6" },
    extra: { variante },
  };
}

export default (): ExpoConfig => configuracion(process.env);
