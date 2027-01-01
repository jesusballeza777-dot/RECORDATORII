package mx.nemi.lector

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Lee las letras de una foto dentro del teléfono. Entrega cada línea con el lugar que ocupa en la foto, para que la
 * app pueda volver a armar los renglones (en un recibo, el rótulo y su dato suelen venir en columnas distintas).
 * No guarda nada y no manda nada a ningún lado.
 */
class NemiLectorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NemiLector")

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
