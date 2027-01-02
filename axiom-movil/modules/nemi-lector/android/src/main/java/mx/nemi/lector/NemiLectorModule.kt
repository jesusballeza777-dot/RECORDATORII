package mx.nemi.lector

import android.content.Intent
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlinx.coroutines.launch

/**
 * Lee las letras de una foto dentro del teléfono. Entrega cada línea con el lugar que ocupa en la foto, para que la
 * app pueda volver a armar los renglones (en un recibo, el rótulo y su dato suelen venir en columnas distintas).
 * No guarda nada y no manda nada a ningún lado.
 *
 * Desde la 0.15.0 también recibe lo que otra app le comparte a Nemi (un texto o una foto): lo entrega a la app para
 * que la persona lo revise. La foto se copia a la carpeta temporal de Nemi mientras dura el permiso de leerla.
 */
class NemiLectorModule : Module() {
  /** El último «compartir» que ya se entregó, para no entregarlo dos veces dentro de la misma corrida. */
  @Volatile private var ultimoAtendido = 0

  /** ¿La app ya está escuchando «alCompartir»? Antes de eso no se entrega nada: lo recoge «compartidoAlAbrir». */
  @Volatile private var escuchando = false

  /** Marca este «compartir» como atendido. Falso si ya lo estaba: solo uno de los dos caminos lo entrega. */
  @Synchronized
  private fun tomar(intent: Intent): Boolean {
    val huella = System.identityHashCode(intent)
    if (huella == ultimoAtendido) return false
    ultimoAtendido = huella
    return true
  }

  /** Lo que trae un «compartir» de otra app, o null si no es uno, ya se atendió o viene de restaurar la app. */
  private fun compartidoDe(intent: Intent?): Map<String, Any?>? {
    if (intent == null || intent.action != Intent.ACTION_SEND) return null
    // Android vuelve a entregar el mismo «compartir» cuando abre la app desde «recientes»: ese no es un toque nuevo.
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
    if (!tomar(intent)) return null
    val tipo = intent.type ?: ""
    try {
      if (tipo.startsWith("image/")) {
        val contexto = appContext.reactContext ?: return null
        @Suppress("DEPRECATION")
        val origen = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: return null
        // Se borran las copias de veces anteriores y se guarda la nueva en la carpeta temporal de Nemi.
        contexto.cacheDir.listFiles()?.filter { it.name.startsWith("compartido-") }?.forEach { it.delete() }
        val extension = when (tipo) {
          "image/png" -> "png"
          "image/webp" -> "webp"
          else -> "jpg"
        }
        val destino = File(contexto.cacheDir, "compartido-" + System.currentTimeMillis() + "." + extension)
        val entrada = contexto.contentResolver.openInputStream(origen) ?: return null
        entrada.use { e -> destino.outputStream().use { s -> e.copyTo(s) } }
        return mapOf("clase" to "foto", "uri" to Uri.fromFile(destino).toString())
      }
      if (tipo.startsWith("text/")) {
        // Algunas apps mandan el texto con formato (no como texto simple): se toma igual, ya sin formato.
        val texto = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString() ?: return null
        return mapOf("clase" to "texto", "texto" to texto)
      }
    } catch (falla: Exception) {
      return null
    }
    return null
  }

  override fun definition() = ModuleDefinition {
    Name("NemiLector")

    Events("alCompartir")

    OnStartObserving { escuchando = true }
    OnStopObserving { escuchando = false }

    // Lo último que otra app compartió con Nemi y todavía no se entrega (al abrir, o al volver a la app). null si no hay.
    AsyncFunction("compartidoAlAbrir") {
      compartidoDe(appContext.currentActivity?.intent)
    }

    // Lo que otra app comparte con Nemi ya abierta. Si la app todavía no escucha (está cargando), no se toca: queda
    // como «lo último que llegó» (herramientas/llegada.plugin.cjs) y lo recoge «compartidoAlAbrir».
    // La copia de una foto puede tardar (una foto grande, o una que se baja de la nube): se hace fuera de la pantalla.
    OnNewIntent { intent ->
      if (escuchando) {
        appContext.backgroundCoroutineScope.launch {
          compartidoDe(intent)?.let { sendEvent("alCompartir", it) }
        }
      }
    }

    AsyncFunction("leer") { ruta: String, promise: Promise ->
      try {
        val contexto = appContext.reactContext
        if (contexto == null) {
          promise.reject("SIN_CONTEXTO", "La app todavía no está lista.", null)
          return@AsyncFunction
        }
        // Acepta file:// y content://. La foto se endereza sola con sus datos de giro.
        val imagen = InputImage.fromFilePath(contexto, Uri.parse(ruta))
        val ancho = imagen.width
        val alto = imagen.height
        val lector = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        lector.process(imagen)
          .addOnSuccessListener { leido ->
            val lineas = ArrayList<Map<String, Any>>()
            for (bloque in leido.textBlocks) {
              for (linea in bloque.lines) {
                val caja = linea.boundingBox
                lineas.add(
                  mapOf(
                    "texto" to linea.text,
                    "x" to (caja?.left ?: 0),
                    "y" to (caja?.top ?: 0),
                    "ancho" to (caja?.width() ?: 0),
                    "alto" to (caja?.height() ?: 0)
                  )
                )
              }
            }
            lector.close()
            promise.resolve(mapOf("ancho" to ancho, "alto" to alto, "lineas" to lineas))
          }
          .addOnFailureListener { falla ->
            lector.close()
            promise.reject("NO_SE_LEYO", falla.message ?: "No se pudo leer la foto.", falla)
          }
      } catch (falla: Exception) {
        promise.reject("NO_SE_LEYO", falla.message ?: "No se pudo leer la foto.", falla)
      }
    }
  }
}
