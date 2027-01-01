# AXIOM Personal · móvil 0.8.0

Aplicación para el teléfono (Android primero, compatible con iOS) hecha con React Native, Expo, TypeScript estricto y SQLite. Sirve para registrar pendientes personales por voz o teclado, ver qué sigue hoy y medir el avance de tus metas. Funciona sin cuenta y sin internet. **Solo datos ficticios en esta etapa.**

La prueba central: tocar el micrófono, decir **«Agrega a mis pendientes de hoy llamar a mamá»** y ver **«Guardado en Hoy · Llamar a mamá»** con **Deshacer**.

> Dónde vamos, qué se probó de verdad y qué falta: **[ESTADO_MOVIL.md](ESTADO_MOVIL.md)**. Léelo antes de continuar el trabajo.
>
> Cómo se ve, de dónde salió cada idea y qué reglas cuidar al cambiar el diseño: **[DISENO.md](DISENO.md)** («el agave del día», versión 0.8.0: tema claro y oscuro, letras propias, Hoy con «Lo que sigue»).

## Probarla en cinco minutos, sin teléfono

No es la app del teléfono: es una vista previa en el navegador con micrófono, avisos y calendario **simulados**. Sirve para ver y tocar las pantallas.

```sh
npm ci
npm run demo
```

Abre con doble clic el archivo `dist-web/axiom-demo.html`. Trae pendientes, metas, hábitos y notas de ejemplo (tres semanas ficticias). Cada vez que tocas el micrófono «escucha» una frase de ejemplo distinta.

1. Mira **Hoy**: arriba dice cuántas llevas («1 de 7») y el agave tiene una penca por cada cosa de hoy. La tarjeta **Lo que sigue** trae dos botones: **Hecho** y **Mover**.
2. Toca **Hecho**: la penca se pinta, la tarjeta pasa a lo siguiente y abajo aparece **Deshacer**.
3. Toca el círculo de un hábito («Ir al gym»): dice «Hecho hoy · Ir al gym · … de 4 esta semana» con **Deshacer** (la cuenta depende del día en que la abras).
4. Si aparece **«Quedaron 2 de otros días»**, toca **Decidir**: nada se pasó solo a hoy; tú eliges «Pasar a hoy», «Mañana» o «Ya no».
5. Toca el **micrófono** de abajo y otra vez el micrófono grande: aparece «Guardado en Hoy · Llamar a mamá». Toca **Deshacer**.
6. Toca otra vez el micrófono: «Mañana a las seis correr» te pregunta **06:00 o 18:00**. No adivina.
7. En **Voz**, escribe «El viernes a las 5 de la tarde ir al dentista» y toca **Revisar y guardar**: propone viernes, 17:00. Debajo está **Corregir con voz**.
8. En **Voz**, escribe «Ya practiqué piano» y toca **Revisar y guardar**: propone marcar el hábito, con el botón **No, es un pendiente**.
9. Toca el **engrane** (arriba a la derecha): ahí están **Mis hábitos**, **Mis notas** y el **Reporte**, y en **Apariencia** puedes elegir **Automático, Claro u Oscuro**.
10. En el mismo engrane → **Respaldo en un archivo cifrado**: pon una contraseña dos veces y crea el archivo (en la vista previa se descarga).
11. Para ver el tema oscuro sin tocar Ajustes, pon tu computadora en modo oscuro y vuelve a abrir el archivo.

## Instalarla en un teléfono Android

GitHub compila la app cada vez que cambia esta carpeta (flujo **«APK de Android»**). Desde la 0.7.0 salen **dos archivos distintos**:

| Archivo | Para qué | Nombre en el teléfono | Internet | Firma |
|---|---|---|---|---|
| **AXIOM-Personal-apk** | El tuyo, el de verdad | AXIOM Personal (`mx.axiom.personal`) | **Sin permiso de internet** | Con **tu** llave |
| **AXIOM-desarrollo-PRUEBA-apk** | Solo para mirar y probar | AXIOM desarrollo (`mx.axiom.personal.dev`) | Con permiso | Llave pública de pruebas |

El de prueba se puede instalar al lado del tuyo sin que se estorben. **No guardes nada real en el de prueba.**

**Nadie ha instalado todavía ninguna versión en un teléfono**: lo que sigue son los pasos, no un resultado.

### Paso 1 (una sola vez): crea tu llave de firma

Android solo deja actualizar una app si la versión nueva viene firmada con la misma llave. Esa llave es tuya: se crea **en tu computadora** y nadie más la ve (tampoco el asistente). Sin ella, el trabajo «APK local» de GitHub sale en rojo a propósito y no entrega nada.

1. Instala Java en tu PC: busca **«Temurin 17 JDK»**, descarga el instalador de Windows y dale siguiente a todo.
2. Abre **PowerShell** y entra a una carpeta tuya que **no** sea la del proyecto, por ejemplo `cd $HOME\Documents`.
3. Pega este comando y presiona Enter:

   ```
   keytool -genkeypair -v -keystore axiom-release.jks -alias axiom -keyalg RSA -keysize 4096 -validity 10000
   ```

4. Te pide una contraseña (dos veces). Escríbela tú y **anótala en papel o en tu gestor de contraseñas**. No se ve mientras la tecleas; es normal.
5. Te pregunta nombre, organización, ciudad: puedes poner lo que quieras o dejar en blanco con Enter. Al final escribe `si` (o `yes`).
6. Si pregunta por la contraseña de la llave, presiona Enter para usar la misma.
7. Queda el archivo `axiom-release.jks`. **Haz dos copias en lugares distintos** (por ejemplo, una USB y tu gestor de contraseñas). Si pierdes este archivo o su contraseña, nunca más podrás actualizar la app encima: tendrías que desinstalar, y los datos solo volverían con un respaldo.
8. Convierte el archivo a texto y cópialo al portapapeles:

   ```
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("axiom-release.jks")) | Set-Clipboard
   ```

9. En GitHub, abre el repositorio → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, y crea estos cuatro (el nombre exacto, en mayúsculas):

   | Nombre | Qué pegas |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | Lo que quedó en el portapapeles en el paso 8 |
   | `ANDROID_KEYSTORE_PASSWORD` | La contraseña del paso 4 |
   | `ANDROID_KEY_ALIAS` | `axiom` |
   | `ANDROID_KEY_PASSWORD` | La misma contraseña (si en el paso 6 diste Enter) |

10. En **Actions** → **APK de Android** → **Run workflow**. El trabajo «APK local» debe terminar en verde y decir «Firmado con la llave del dueño».

Nunca escribas la contraseña en un chat, en un correo ni en un archivo del proyecto. `*.jks` y `*.keystore` están en `.gitignore` para que no se suban por accidente.

### Paso 2: descarga e instala

1. Entra a GitHub **con tu cuenta** y abre el repositorio `RECORDATORII`.
2. **Actions** → a la izquierda **APK de Android** → la corrida más reciente.
3. Hasta abajo, en **Artifacts**, toca **AXIOM-Personal-apk** (o **AXIOM-desarrollo-PRUEBA-apk** si solo quieres mirar). Se descarga un `.zip` que se conserva 14 días.
4. Abre el `.zip` y saca el archivo `.apk`. Si lo bajaste en la computadora, pásalo al teléfono con el cable (carpeta Descargas).
5. En el teléfono, toca el `.apk`. Android pedirá permiso para **instalar apps de esta fuente**: acéptalo solo para el explorador de archivos que estés usando e instala.
6. Abre la app y acepta micrófono y notificaciones cuando los pida.
7. En un **Honor**: Ajustes → Aplicaciones → Inicio de aplicaciones → AXIOM Personal → apaga «Gestionar automáticamente» y deja encendidos inicio automático, inicio secundario y ejecución en segundo plano. Sin eso, MagicOS puede cerrar la app y los avisos no suenan.
8. En la app: engrane → **Diagnóstico del teléfono y de AXIOM**. Debe decir **«Cifrado de la base: activo (SQLCipher …); el archivo no se lee por fuera»**. Toca **Compartir resumen** si quieres mandarlo: no lleva nada de lo que guardaste.

No viene de ninguna tienda y no se actualiza sola: para poner una versión nueva se instala el APK nuevo encima (los datos se conservan porque la firma es la misma). Antes de desinstalar, crea un respaldo.

### Si usabas el piloto (0.6.0 o anterior)

El piloto es **otra app** para Android (`mx.axiom.personal.piloto`): la nueva no lo reemplaza ni ve sus datos, y las dos pueden estar instaladas al mismo tiempo. Nada se borra solo. Para pasar tus datos:

1. En la app **vieja**: engrane → **Respaldo en un archivo cifrado** → crea el archivo con una contraseña y guárdalo.
2. En la app **nueva**: engrane → **Respaldo** → **Elegir el archivo de respaldo** → pon la contraseña → **Restaurar**.
3. Revisa en la nueva que estén tus pendientes, metas, hábitos y notas.
4. Solo entonces desinstala la vieja (mantén presionado su icono → Desinstalar).

Un respaldo hecho con la 0.6.0 se restaura completo en esta versión: lo comprueba la prueba M229 con un archivo real de la 0.6.0.

### Variantes (para quien compila)

`app.config.ts` lee la variable `AXIOM_VARIANTE`:

| Variante | Identificador | Internet | Uso |
|---|---|---|---|
| `desarrollo` (si no se pone nada) | `mx.axiom.personal.dev` | Sí (lo necesita Metro) | Programar y el APK de prueba |
| `local` | `mx.axiom.personal` | **Bloqueado** | El del dueño |
| `nube` | `mx.axiom.personal` | Sí | Solo la IA opcional (fase 7); **no se usa todavía** |

`VERSION_CODE` es el número interno de Android; en GitHub vale el número de corrida más 1000, para que siempre suba. Para compilar en una computadora propia (Android Studio y JDK 17): `npm ci && npm run revisar && AXIOM_VARIANTE=local npx expo prebuild --platform android && cd android && ./gradlew assembleRelease`, con `AXIOM_KEYSTORE_FILE`, `AXIOM_KEYSTORE_PASSWORD`, `AXIOM_KEY_ALIAS` y `AXIOM_KEY_PASSWORD` en el entorno. Sin ellas el APK sale **sin firmar**; nunca cae en la llave de pruebas.

El dictado exige Android 13 o posterior con el paquete de voz en español instalado para funcionar sin conexión; si no, la app lo dice y se usa el teclado.

### Recomendación: haz privado el repositorio

Hoy el repositorio es público. No trae datos reales ni llaves, pero cualquiera puede ver el código y descargar los APK de prueba. Para hacerlo privado: GitHub → **Settings** → hasta abajo, **Change repository visibility** → **Make private**. Es tu decisión; nadie la cambió por ti.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run tipos` | Revisa los tipos de TypeScript. |
| `npm test` | 226 pruebas de reglas, datos, colores de los dos temas, letras, gramática, respaldo, hábitos, frases, reportes, cimientos y el agave del día (Node, SQLite en memoria y sin cifrado). |
| `npm run simular` | 21 simulaciones con historias al azar repetibles: vida diaria, órdenes mal formadas, frases, tiempo y zonas, actualización desde el piloto, carga, y meses de hábitos, avisos y reportes. Tarda unos 4 minutos. |
| `npm run mono` | Recorridos al azar sobre la vista previa (toques, texto, dictados, reaperturas). Requiere `npm run previa` antes. `SEMILLA=7 MONOS=1` repite una historia. |
| `npm run bundle` | Empaqueta el código para Android. No es un instalador. |
| `npm run revisar` | Los tres anteriores, en ese orden. |
| `npm run previa` | Compila la vista previa de navegador en `dist-web/`. |
| `npm run pantallas` | 41 recorridos automáticos sobre la vista previa (P37–P41 miden Hoy en 412×892, los dos temas, cinco tamaños con letra al 130 %, zonas de toque y movimiento); deja capturas en `evidencia/pantallas/`. `SOLO=P37,P39 npm run pantallas` corre solo esos. Usa el Playwright del proyecto de escritorio (carpeta de arriba, `npm ci`). |
| `npm run demo` | Vista previa en un solo archivo, con las letras dentro: `dist-web/axiom-demo.html`. |
| `npm run iconos` | Vuelve a dibujar el icono, el icono de aviso y la pantalla de inicio (`assets/*.png`) con la geometría del agave y los colores de la paleta. Solo hace falta si cambia alguno de los dos. |
| `npx expo export --platform ios --output-dir dist-ios` | Empaqueta el código para iOS. |

## Cómo está hecha

```
dominio/     9 archivos tomados del AXIOM de escritorio (fechas, cálculos). No se tocan.
nucleo/      Reglas puras: no conocen reloj, pantalla ni base. Reciben la hora como dato.
             entender (frases) · correccion (corregir hablando) · captura (sesión de dictado) · medicion · avisos · dia · avance · libre · textos · entrada · pulso
             agave (qué cuenta hoy, la frase y la geometría de las pencas) · diagnostico
             habitos (semana y meta) · dichos (notas, «ya lo hice», hábito nuevo, preguntas) · recordatorios (avisos de hábito) · reporte · patrones («AXIOM nota»)
             cofre (cifrado del respaldo: scrypt + AES-256-GCM)
datos/       SQLite. migraciones (numeradas) · ordenes (la puerta para escribir) · consultas · capturar · conciliar · respaldo (exportar y restaurar)
nativo/      Adaptadores del teléfono: base, voz, avisos, calendario, reloj, archivos. Los *.web.ts son dobles para la vista previa.
interfaz/    paletas (los colores de día y de noche, el único lugar donde viven) · tema (letras, tamaños y estilos por tema) · piezas · vivo (agave, orbe de voz, anillo y movimiento) · selectores · tienda (estado de la app).
pantallas/   Hoy · Agenda · Voz · Metas · Logros · DetalleDeFicha · NuevaTarea · Ajustes · Respaldo · Habitos · Notas · Reporte
assets/      Letras (Bricolage Grotesque y Figtree, con su licencia) e iconos.
App.tsx      El marco: carga las letras, abre la base, sigue el tema del teléfono, barra de abajo con el micrófono y el mensaje con «Deshacer».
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
- **Un hábito se mide por semana y nada lo marca solo.** Ni el aviso ni un pendiente con el mismo nombre.
- **«AXIOM nota» sugiere, no actúa.** Cada patrón muestra su evidencia y se calcula en el teléfono.
- Fechas solo con `dominio/fechas.ts`; instantes en UTC; días como AAAA-MM-DD.

## Privacidad y límites de esta entrega

- Sin cuenta, sin nube, sin telemetría, sin envío de mensajes ni pagos. La app no hace peticiones a ningún servicio, y la variante del dueño (`local`) **ni siquiera tiene permiso de internet**: el flujo de GitHub lo revisa en el APK final.
- La voz se reconoce **en el teléfono** (`requiresOnDeviceRecognition`). No se graba ni se envía audio. Si el teléfono no puede, se usa el teclado.
- Calendario: **solo lectura** (`WRITE_CALENDAR` bloqueado). Se leen horarios del calendario que elijas; los títulos no se guardan ni se muestran. No se reserva nada.
- Avisos: por defecto el aviso no muestra el título de la tarea («Tienes un recordatorio») ni el nombre del hábito («Tienes un hábito por hoy»). Se cambia en Ajustes o desde el formulario del hábito.
- Reportes y patrones: se calculan en el teléfono con los datos de la propia app. No hay modelo de lenguaje ni servicio externo.
- La base (`axiom.db`) va **cifrada con SQLCipher**. Su llave son 32 bytes al azar guardados en el almacén seguro del teléfono (Android Keystore), sin pedir huella: así los avisos se pueden conciliar con la pantalla bloqueada. Al abrir, la app comprueba que el cifrado de verdad esté activo; si no, no guarda nada. Si la base está pero la llave se perdió, no crea otra por su cuenta: enseña una pantalla de recuperación. La vista previa del navegador y las pruebas en Node **no cifran** (solo llevan datos ficticios). Desinstalar la app borra los datos, salvo que hayas creado un **respaldo**: un archivo cifrado con tu contraseña (scrypt + AES-256-GCM) que tú guardas donde quieras. La app no lo sube a ningún lado y no pide permiso de almacenamiento. Si olvidas la contraseña, no hay forma de abrirlo.
- No importa nada del AXIOM de escritorio (ni `axiom.db`, ni proveedores, ni facturas).
- Avisos a la hora exacta: se declara `USE_EXACT_ALARM`, que Android 13 o posterior concede solo. Aun así un Honor puede retrasarlos si no se ajusta el inicio de aplicaciones (paso 7 de la instalación). **Ojo si algún día se publica en Google Play:** ese permiso está reservado a apps cuya función central es alarma, temporizador o calendario, y Google pide declararlo; AXIOM no se publica en tiendas, así que hoy no aplica.

## Dependencias y letras agregadas en 0.8.0

| Qué | Para qué | Licencia |
|---|---|---|
| `expo-font` ~55.0.8 | Meter las letras dentro de la app (complemento de configuración) y cargarlas en la vista previa. | MIT |
| **Bricolage Grotesque** 600 y 700 (`assets/fuentes/`) | Títulos y cifras. Archivos estáticos, uno por peso. | SIL Open Font License 1.1 (`LICENCIA-BricolageGrotesque-OFL.txt`) |
| **Figtree** 400, 600 y 700 (`assets/fuentes/`) | Todo el texto. Archivos estáticos, uno por peso. | SIL Open Font License 1.1 (`LICENCIA-Figtree-OFL.txt`) |

Las letras van dentro del APK: la app no descarga nada. No se agregó `expo-system-ui` ni `expo-splash-screen` (no están en la lista del plan): el tema automático usa el tema DayNight de Android y la pantalla de inicio se configura con lo que ya trae Expo.

## Dependencias agregadas en 0.7.0

| Paquete | Para qué | Licencia |
|---|---|---|
| `expo-secure-store` | Guardar la llave de la base en el almacén seguro del teléfono. | MIT |
| `expo-device` | Marca, modelo y versión de Android para Diagnóstico. | MIT |
| `expo-constants` | Saber con qué variante se compiló (ya venía con Expo; ahora se declara). | MIT |

Además, `expo-sqlite` se compila con **SQLCipher** (`useSQLCipher: true`); no es un paquete nuevo, es otra forma de compilar el mismo.

## Dependencias agregadas en 0.6.0

Ninguna.

## Dependencias agregadas en 0.5.0

Estas sí entran en la app del teléfono; las tres son para el respaldo y ninguna usa la red:

- `@noble/hashes` 2.5.1 y `@noble/ciphers` 2.5.0: cifrado en JavaScript puro (sin código nativo), versión exacta.
- `expo-file-system` ~55.0.26: ya venía instalada con Expo; ahora se declara porque se usa su selector de carpetas y de archivos.

## Dependencias de desarrollo agregadas en 0.2.0

Solo para la vista previa en navegador; **no entran en la app del teléfono**: `react-dom`, `react-native-web`, `@expo/metro-runtime` (versiones que pide Expo 55) y `sql.js` (SQLite compilado a JavaScript). En `app.json` se agregó la plataforma `web` por la misma razón.
