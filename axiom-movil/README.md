# AXIOM Personal · móvil 0.5.0

Aplicación para el teléfono (Android primero, compatible con iOS) hecha con React Native, Expo, TypeScript estricto y SQLite. Sirve para registrar pendientes personales por voz o teclado, ver qué sigue hoy y medir el avance de tus metas. Funciona sin cuenta y sin internet. **Solo datos ficticios en esta etapa.**

La prueba central: tocar el micrófono, decir **«Agrega a mis pendientes de hoy llamar a mamá»** y ver **«Guardado en Hoy · Llamar a mamá»** con **Deshacer**.

> Dónde vamos, qué se probó de verdad y qué falta: **[ESTADO_MOVIL.md](ESTADO_MOVIL.md)**. Léelo antes de continuar el trabajo.
>
> Cómo se ve, de dónde salió cada idea y qué reglas cuidar al cambiar el diseño: **[DISENO.md](DISENO.md)** (diseño «Órbita» con la paleta «Agave», versión 0.4.0).

## Probarla en cinco minutos, sin teléfono

No es la app del teléfono: es una vista previa en el navegador con micrófono, avisos y calendario **simulados**. Sirve para ver y tocar las pantallas.

```sh
npm ci
npm run demo
```

Abre con doble clic el archivo `dist-web/axiom-demo.html`. Trae pendientes y metas de ejemplo. Cada vez que tocas el micrófono «escucha» una frase de ejemplo distinta.

1. Toca **Voz** y luego el micrófono: aparece «Guardado en Hoy · Llamar a mamá». Toca **Deshacer**.
2. Toca otra vez el micrófono: «Mañana a las seis correr» te pregunta **06:00 o 18:00**. No adivina.
3. Otra vez: «Leí 10 páginas más» te muestra **120 → 130 páginas** antes de sumar.
4. En **Hoy**, toca el título de un pendiente: se abre su ficha con historial. El círculo es lo único que lo completa.
5. En **Hoy**, mira «De días anteriores»: nada se pasa solo a hoy; tú decides.
6. En **Voz**, escribe «El viernes a las 5 de la tarde ir al dentista» y toca **Entender**: propone viernes, 17:00. Debajo está **Corregir con voz**.
7. Toca el engrane → **Respaldo en un archivo cifrado**: pon una contraseña dos veces y crea el archivo (en la vista previa se descarga).

## Instalarla en un teléfono Android (pendiente de comprobar)

Todavía no existe un APK: en la máquina donde se programó no hay SDK de Android (ver ESTADO_MOVIL.md). En una computadora con Android Studio, JDK 17 y un teléfono con depuración USB:

```sh
npm ci
npm run revisar      # tipos + 172 pruebas + paquete de Android
npm run android      # genera el proyecto nativo, compila e instala en el teléfono
```

Se necesita una compilación de desarrollo (no Expo Go) porque el reconocimiento de voz trae código nativo. El dictado exige Android 13 o posterior con el paquete de voz en español instalado para funcionar sin conexión; si no, la app lo dice y se usa el teclado.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run tipos` | Revisa los tipos de TypeScript. |
| `npm test` | 172 pruebas de reglas, datos, colores, gramática y respaldo (Node, SQLite en memoria). |
| `npm run simular` | 19 simulaciones con historias al azar repetibles: vida diaria, órdenes mal formadas, frases, tiempo y zonas, actualización desde el piloto y carga. Tarda unos 3 minutos. |
| `npm run mono` | Recorridos al azar sobre la vista previa (toques, texto, dictados, reaperturas). Requiere `npm run previa` antes. `SEMILLA=7 MONOS=1` repite una historia. |
| `npm run bundle` | Empaqueta el código para Android. No es un instalador. |
| `npm run revisar` | Los tres anteriores, en ese orden. |
| `npm run previa` | Compila la vista previa de navegador en `dist-web/`. |
| `npm run pantallas` | 24 recorridos automáticos sobre la vista previa (el último mide siete tamaños de pantalla); deja capturas en `evidencia/pantallas/`. Usa el Playwright del proyecto de escritorio (carpeta de arriba, `npm ci`). |
| `npm run demo` | Vista previa en un solo archivo: `dist-web/axiom-demo.html`. |
| `npx expo export --platform ios --output-dir dist-ios` | Empaqueta el código para iOS. |

## Cómo está hecha

```
dominio/     9 archivos tomados del AXIOM de escritorio (fechas, cálculos). No se tocan.
nucleo/      Reglas puras: no conocen reloj, pantalla ni base. Reciben la hora como dato.
             entender (frases) · correccion (corregir hablando) · captura (sesión de dictado) · medicion · avisos · dia · avance · libre · textos · entrada · pulso
             cofre (cifrado del respaldo: scrypt + AES-256-GCM)
datos/       SQLite. migraciones (numeradas) · ordenes (la puerta para escribir) · consultas · capturar · conciliar · respaldo (exportar y restaurar)
nativo/      Adaptadores del teléfono: base, voz, avisos, calendario, reloj, archivos. Los *.web.ts son dobles para la vista previa.
interfaz/    Tema, piezas, vivo (fondo, orbe, anillo y movimiento), selectores y la tienda (estado de la app).
pantallas/   Hoy · Agenda · Voz · Metas · Logros · DetalleDeFicha · NuevaTarea · Ajustes · Respaldo
App.tsx      El marco: abre la base, fondo vivo, encabezado, barra flotante con el orbe de voz y el mensaje con «Deshacer».
motor.ts     Fachada que conserva las 36 pruebas del piloto 0.1.0.
pruebas/     *.test.mjs (reglas y datos) y pantallas/recorrido.cjs (recorridos de pantalla).
```

Reglas que no se rompen:

- **Un solo registro por compromiso.** Hoy, Agenda, Metas y Logros leen la misma ficha.
- **Toda escritura pasa por `ejecutar()`** (`datos/ordenes.ts`): una transacción, con identificador de orden, versión e historial. Repetir la misma orden no hace nada; el historial no se edita ni se borra. La única otra vía es restaurar un respaldo (`datos/respaldo.ts`): reemplaza todo en una transacción y lo anota en el historial.
- **Primero se guarda, después se toca el teléfono.** El aviso queda en una cola; `conciliar` lo programa y solo entonces dice «Aviso programado».
- **Nada se mueve solo.** Un pendiente de ayer conserva su fecha y aparece en «De días anteriores».
- **Ver un aviso no es atenderlo. Completar una tarea no suma a la meta.**
- **Nunca se inventa una hora ni un día.** «A las seis» pregunta 06:00 o 18:00; «en ocho días» muestra los dos días posibles.
- **Corregir no es dictar.** La corrección por voz tiene su botón; lo que no se entiende deja la propuesta intacta y un «sí» suelto no guarda.
- Fechas solo con `dominio/fechas.ts`; instantes en UTC; días como AAAA-MM-DD.

## Privacidad y límites de esta entrega

- Sin cuenta, sin nube, sin telemetría, sin envío de mensajes ni pagos. La app no hace peticiones a ningún servicio.
- La voz se reconoce **en el teléfono** (`requiresOnDeviceRecognition`). No se graba ni se envía audio. Si el teléfono no puede, se usa el teclado.
- Calendario: **solo lectura** (`WRITE_CALENDAR` bloqueado). Se leen horarios del calendario que elijas; los títulos no se guardan ni se muestran. No se reserva nada.
- Avisos: por defecto el aviso no muestra el título de la tarea («Tienes un recordatorio»). Se cambia en Ajustes.
- La base es un archivo SQLite sin cifrado en el teléfono, sin respaldo en la nube. Desinstalar la app borra los datos, salvo que hayas creado un **respaldo**: un archivo cifrado con tu contraseña (scrypt + AES-256-GCM) que tú guardas donde quieras. La app no lo sube a ningún lado y no pide permiso de almacenamiento. Si olvidas la contraseña, no hay forma de abrirlo.
- No importa nada del AXIOM de escritorio (ni `axiom.db`, ni proveedores, ni facturas).
- Los avisos pueden llegar con algunos minutos de retraso: no se pidió el permiso de alarma exacta. No usar para obligaciones críticas.

## Dependencias agregadas en 0.5.0

Estas sí entran en la app del teléfono; las tres son para el respaldo y ninguna usa la red:

- `@noble/hashes` 2.5.1 y `@noble/ciphers` 2.5.0: cifrado en JavaScript puro (sin código nativo), versión exacta.
- `expo-file-system` ~55.0.26: ya venía instalada con Expo; ahora se declara porque se usa su selector de carpetas y de archivos.

## Dependencias de desarrollo agregadas en 0.2.0

Solo para la vista previa en navegador; **no entran en la app del teléfono**: `react-dom`, `react-native-web`, `@expo/metro-runtime` (versiones que pide Expo 55) y `sql.js` (SQLite compilado a JavaScript). En `app.json` se agregó la plataforma `web` por la misma razón.
