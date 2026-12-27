# AXIOM Personal · piloto móvil 0.1.0

Proyecto React Native + Expo para probar el registro de tareas personales y su relación con objetivos. Android es la plataforma prioritaria. El ZIP contiene código fuente y un archivo de dependencias fijadas. No es un instalador. No necesita conectarse al AXIOM de escritorio.

## Preparación

Usa Node 24 y npm. Para Android se necesita un entorno Expo con Android Studio, el SDK y JDK compatibles, un dispositivo conectado y autorizado para depuración o un emulador. El reconocimiento local debe probarse en hardware compatible con español de México. Para iOS hace falta macOS con Xcode, configuración de firma para dispositivo y las herramientas de desarrollo de Expo. Usa una compilación de desarrollo porque el reconocedor de voz incorpora código nativo que no viene en Expo Go.

Desde la carpeta que contiene package.json ejecuta

```sh
npm ci
npm run tipos
npm test
npm run android
```

El último comando prepara el proyecto nativo si falta, lo compila localmente e intenta instalarlo en el dispositivo de desarrollo. Para iOS usa `npm run ios` en macOS. En sesiones posteriores, si ya instalaste esa misma compilación de desarrollo, usa `npm start`. Tras cambiar complementos nativos o permisos, vuelve a generar el proyecto y compila de nuevo. Conserva aparte cualquier cambio manual que hayas hecho en los directorios nativos.

Para comprobar solo el empaquetado del código de la aplicación puedes usar `npm run bundle` y `npx expo export --platform ios --output-dir dist-ios`. Ninguno genera un instalador nativo. No se publican versiones ni se incluyen cuentas de publicación, tokens o llaves. Los identificadores de paquete son provisionales. Revisa titularidad y firma antes de distribuir.

## Primer recorrido

1. En Metas crea Lectura, unidad páginas, objetivo 240 y una fecha futura. Registra 120 como total. En Logros se deben activar 25 % y 50 %.
2. En Voz toca el micrófono. Di “Agrega a mis pendientes de hoy llamar a mamá”. Si llega la transcripción final esperada, abre Hoy con una tarea y sin alarma. Prueba Deshacer último dictado. La reversión deja historial y solo se ofrece para el último dictado directo de la sesión.
3. Prueba “Agrega a mis pendientes de hoy leer 10 páginas” por teclado. Toca Interpretar, vincula Lectura y guarda. Completa la tarea en Hoy. La meta sigue en 120. En Metas registra 130 como nuevo total acumulado.
4. Dicta “Recuérdame en 5 minutos revisar mi agenda”. Revisa y guarda. Concede permisos si quieres probar la entrega. El estado programado solo indica que el sistema aceptó la solicitud.
5. Di “¿Qué tengo hoy?” o “¿Cómo voy con mis metas?”. La respuesta se presenta en pantalla.
6. En Agenda pulsa Consultar calendario, selecciona uno de prueba y revisa los tramos. Al ir a segundo plano se ocultan esos horarios. Consulta otra vez para actualizarlos.

## Mapa de código

- `App.tsx` contiene las vistas y las llamadas de voz, calendario y notificaciones. `index.ts` registra la raíz.
- `motor.ts` transforma transcripciones en propuestas, filtra las altas directas, valida y registra operaciones en SQLite. El identificador de orden evita aplicar dos veces un reintento idéntico.
- `dominio/` contiene nueve archivos extraídos del proyecto de escritorio, incluyendo dependencias transitivas. Se ajustaron las extensiones de importación para las pruebas directas de Node. Compartir el código en un paquete común antes de evolucionar ambas ramas.
- `pruebas/piloto.test.mjs` usa el ejecutor de Node, transcripciones ficticias y SQLite en memoria. No importa los módulos nativos.
- `evidencia/` incluye resultados y una prueba adicional para el proyecto de escritorio. Para reproducir solo ese diagnóstico copia el contenido de validar-movil.test.ts.txt en pruebas/operaciones/validar-movil.test.ts de una copia desechable del AXIOM original con las dependencias instaladas y ejecuta `npx vitest run pruebas/operaciones/validar-movil.test.ts`. No es parte de la aplicación móvil.

## Límites del piloto

- Únicamente datos ficticios. SQLite separado sin cifrado adicional, sin respaldo gestionado ni migración del escritorio. Desinstalar o borrar almacenamiento puede perder los datos. La aplicación no realiza peticiones a modelos, servicios de sincronización ni cuentas de correo. El entorno de desarrollo y el SO pueden utilizar red.
- El modo de voz exige reconocimiento local disponible con es-MX. En Android el código lo limita a Android 13 o posterior por la implementación de la biblioteca. Si falla, escribir. No se implementó lectura en voz alta, escucha permanente ni un asistente de lenguaje abierto. La aplicación no persiste grabaciones de audio.
- El intérprete entiende un conjunto acotado de órdenes, con hoy como día predeterminado, mañana, pasado mañana y plazos en minutos u horas. Puede malinterpretar nombres, frases complejas o puntuación. Solo una tarea por turno. Una orden de pago o mensajería nunca ejecuta una acción externa.
- En Android se bloquea WRITE_CALENDAR y se solicita READ_CALENDAR. En iOS la consulta requiere acceso de lectura completo de EventKit. Se listan los calendarios disponibles para elegir uno. Solo se presentan sus intervalos ocupados del día. Las estimaciones omiten traslados y otros calendarios. No hay sincronización directa de Google o Microsoft ni escritura en calendarios.
- Las notificaciones locales pueden retrasarse. Los toques con la app activa abren Hoy. No hay reconciliación completa de avisos, apertura garantizada de la ficha al arrancar en frío ni permisos de alarma exacta. No usar para obligaciones críticas.
- Las metas admiten totales enteros desde cero, con unidad libre. Los cambios se registran como nuevas lecturas. Los trofeos reflejan el valor vigente. La barra diaria solo considera tareas con la fecha planeada de hoy. No se implementó el ciclo completo de ocho estados, edición general, hábitos, reprogramación, revisión semanal ni conectores externos.
- Se comprobó el empaquetado de JavaScript. Sigue pendiente compilar el binario nativo, instalar y realizar pruebas de permisos, audio, rendimiento, notificaciones y accesibilidad en equipos reales.

Consulta también [compilaciones de desarrollo de Expo](https://docs.expo.dev/develop/) y [módulo de voz](https://github.com/jamsch/expo-speech-recognition).
