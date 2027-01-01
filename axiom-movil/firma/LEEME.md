# La llave abierta de Nemi

`nemi-abierta.jks` es la llave con la que GitHub firma el APK de Nemi. **Está guardada aquí a propósito**, con su
contraseña a la vista, para que nadie tenga que crear llaves ni cargar secretos: cada APK que sale de este repositorio
queda firmado igual, así que **una versión nueva se instala encima de la anterior y conserva todo lo guardado**.

| Dato | Valor |
|---|---|
| Archivo | `firma/nemi-abierta.jks` (PKCS12) |
| Nombre de la llave (alias) | `nemi` |
| Contraseña del almacén y de la llave | `nemi-abierta` |
| Huella SHA-256 del certificado | `95:E6:87:7A:FF:66:25:4F:C4:1B:77:25:4F:32:BC:5D:03:3C:E2:15:0F:39:43:82:0E:88:71:B0:F6:27:50:62` |

## Qué significa «abierta»

- No protege nada: quien tenga este repositorio puede firmar un APK con el mismo nombre de paquete.
- El riesgo real es pequeño para una app personal que no está en ninguna tienda: para hacer daño, alguien tendría que
  lograr que instales a mano un APK suyo. **Instala solo los APK que bajes de tu propio GitHub.**
- Tus datos no dependen de esta llave: van cifrados con otra llave, al azar, que vive en el almacén seguro del teléfono.
- Si el repositorio se hace privado, la llave deja de estar a la vista y este riesgo desaparece.

## Si algún día quieres una llave solo tuya

El flujo de GitHub la usa en cuanto existan estos cuatro secretos del repositorio: `ANDROID_KEYSTORE_BASE64`,
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Android no deja instalar encima un APK firmado
con otra llave: antes de cambiar, crea un respaldo en la app, desinstala, instala el nuevo y restaura el respaldo.

**No cambies ni borres `nemi-abierta.jks`**: un APK firmado con otra llave ya no se puede instalar encima del anterior.
