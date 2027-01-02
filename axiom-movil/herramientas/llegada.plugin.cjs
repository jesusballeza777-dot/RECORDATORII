// Que lo que llega de afuera no se pierda ni se repita (0.16.0). Cambia la pantalla principal de Android que genera
// `expo prebuild` (MainActivity.kt) en dos puntos:
//
// 1. Al llegar algo nuevo (otra app comparte con Nemi, o se toca el widget «Dictar») se anota como «lo último que
//    llegó» (`setIntent`). Sin esto, si Android había cerrado Nemi por memoria y la vuelve a levantar para entregarle
//    algo, lo nuevo llega antes de que la app esté lista, se descarta, y Nemi abre con lo viejo o con nada.
// 2. Al restaurar Nemi después de que Android la cerró, lo que otra app había compartido ANTES ya se atendió: se
//    quita, para que no vuelva a aparecer «para revisar» días después.
//
// Ninguno de los dos guarda ni manda nada. Nadie lo ha probado en un teléfono: está en «por probar en el teléfono».
const { withMainActivity } = require("expo/config-plugins");

const MARCA = "herramientas/llegada.plugin.cjs";
const AL_RESTAURAR = `    // Agregado por ${MARCA}: al restaurar la app, lo que otra app compartió antes ya se atendió.
    if (savedInstanceState != null && intent?.action == Intent.ACTION_SEND) {
      setIntent(Intent(Intent.ACTION_MAIN))
    }
`;
const AL_LLEGAR = `
  // Agregado por ${MARCA}: lo último que llegó de afuera es lo que vale, aunque la app todavía esté cargando.
  override fun onNewIntent(intent: Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }
`;

/** Texto de MainActivity.kt → el mismo con los dos cambios. Repetirlo no cambia nada. */
function conLlegada(kotlin) {
  if (kotlin.includes(MARCA)) return kotlin;
  if (/override\s+fun\s+onNewIntent/.test(kotlin)) throw new Error("llegada.plugin: MainActivity ya trae onNewIntent; revisa la plantilla");
  let salida = kotlin;
  if (!/^import android\.content\.Intent\s*$/m.test(salida)) {
    const paquete = salida.match(/^package .+\n/m);
    if (!paquete) throw new Error("llegada.plugin: no encontré la línea «package» en MainActivity");
    salida = salida.replace(paquete[0], `${paquete[0]}\nimport android.content.Intent\n`);
  }
  const crear = salida.match(/\n[ \t]*super\.onCreate\((null|savedInstanceState)\)/);
  if (!crear || !/fun onCreate\(savedInstanceState: Bundle\?\)/.test(salida)) throw new Error("llegada.plugin: no encontré onCreate(savedInstanceState) en MainActivity");
  salida = salida.replace(crear[0], `\n${AL_RESTAURAR.trimEnd()}${crear[0]}`);
  const fin = salida.lastIndexOf("}");
  if (fin < 0) throw new Error("llegada.plugin: MainActivity no cierra su clase");
  return `${salida.slice(0, fin).trimEnd()}\n${AL_LLEGAR}}\n`;
}

const plugin = (config) =>
  withMainActivity(config, (c) => {
    if (c.modResults.language !== "kt") throw new Error("llegada.plugin: se esperaba MainActivity.kt");
    c.modResults.contents = conLlegada(c.modResults.contents);
    return c;
  });

module.exports = plugin;
module.exports.conLlegada = conLlegada;
