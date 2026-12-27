# ESTADO_MOVIL · AXIOM Personal

Última actualización: 27 de diciembre de 2026 · versión 0.2.0 · rama `claude/jolly-feynman-g9ohu7`

Este archivo es la memoria del proyecto móvil. Quien continúe (persona o asistente) debe leerlo completo antes de tocar código, junto con `README.md` y `AXIOM_Prompt_Maestro_Claude_Code.md`.

## 1. En una frase

El piloto 0.1.0 se convirtió en una app con reglas probadas: dictar o escribir un pendiente, verlo en Hoy, deshacer, abrir su ficha, moverlo, cancelarlo, recuperarlo, ponerle aviso y medir metas, todo con historial. **Funciona en pruebas y en una vista previa de navegador. Todavía no se ha instalado en ningún teléfono.**

## 2. Diagnóstico con el que se empezó

- Lo que servía del piloto: la gramática de frases, el registro por órdenes con identificador y las 36 pruebas. Se conservaron y siguen pasando.
- Riesgo comprobado 1: todo vivía en un solo `App.tsx` de 1,043 líneas; pantallas, voz, avisos y base mezclados.
- Riesgo comprobado 2: un resultado tardío del micrófono o dos finales podían crear dos tareas; no había identidad de sesión.
- Riesgo comprobado 3: el aviso se daba por «programado» sin que el teléfono lo confirmara, y no se conciliaba al abrir.
- Riesgo comprobado 4: sin migraciones; cambiar la estructura habría perdido los datos de quien ya usaba el piloto.
- Riesgo comprobado 5: no se podía editar, mover, cancelar ni recuperar; una tarea de ayer no tenía trato propio.
- Lo primero que se modificó: el recorrido dictado → guardado → confirmación → deshacer, con una sola puerta de escritura.
- Lo que no se pudo verificar aquí: compilar el APK y probar micrófono, avisos y calendario reales.

## 3. Qué puede hacer hoy

| Zona | Qué hace |
|---|---|
| **Voz** | Micrófono con vista previa de lo que va oyendo. Frase directa y clara → se guarda sola con «Deshacer». Todo lo demás se revisa: hora ambigua (06:00 / 18:00), falta la hora, varias tareas, misma tarea repetida («Abrir la que ya existe» / «Crear otra igual»), cambio de día mientras dictabas (muestra las dos fechas), avance de meta («Leí 10 páginas más» → 120 → 130). Si el micrófono falla, lo dice y el texto queda en el teclado. Interruptor «Revisar siempre antes de guardar». Preguntas «¿Qué tengo hoy?» y «¿Cómo voy con mis metas?». |
| **Hoy** | Barra del día («Día por planear», «1 de 3 completados», «Plan del día completo»), «Lo que sigue», por hacer hoy, **De días anteriores** (conservan su fecha; botones Pasar a hoy / Mañana / Cancelar…), completadas. |
| **Ficha** | Tocar el título la abre; solo el círculo completa. Editar título, siguiente paso y nota; cambiar de día (y decidir qué pasa con el aviso); poner, cambiar o quitar aviso; vincular a una meta; cancelar con motivo; recuperar; reabrir con siguiente paso; historial completo en palabras. |
| **Avisos** | Se guarda la intención junto con el cambio; después se programa en el teléfono. Textos veraces: «Aviso programado · 18:00», «Aviso 18:00 · por programar», «Aviso sin programar · 18:00» (con Reintentar), «ya sonó». Se concilia al abrir, al volver al frente y si cambia el día, la zona o el reloj. Tocar un aviso abre su ficha, también con la app cerrada. Contenido oculto por defecto. |
| **Metas** | Crear meta (nombre, unidad, objetivo, fecha). «Sumar» (incremento) y «Fijar total», siempre mostrando anterior → nuevo antes de confirmar. Lecturas con Corregir / Anular sin perder historial. «Crear siguiente paso» (pendiente vinculado). Completar el pendiente no mueve la meta. |
| **Logros** | Cuatro tramos por meta (25, 50, 75, 100 %) con «Logrado» o «Faltan N», siguiente logro y tareas terminadas. Si corriges hacia abajo, el logro se apaga. |
| **Agenda** | Pendientes por día. Tarjeta «Tu tiempo de hoy» con un calendario del teléfono en **solo lectura**: une eventos encimados, ignora libres y cancelados, dice de qué calendario sale. Sin permiso dice «Sin permiso», nunca «Tiempo libre». |
| **Ajustes** | Revisar siempre, ocultar contenido de avisos, estado del permiso, reintentar avisos, Buscar (sin acentos, incluye hechas y canceladas), Cancelados. |

## 4. Resultados reales (27-dic-2026, Linux, Node 24.24.0)

Detalle completo en `evidencia/resultados-0.2.0.txt`. Capturas en `evidencia/pantallas/`.

| Comprobación | Resultado |
|---|---|
| `npm run tipos` | **Pasa**, sin errores |
| `npm test` | **117 de 117 pasan** (8 archivos; incluye las 36 del piloto sin cambios) |
| `npm run bundle` (Android) | **Pasa** · paquete de 4.4 MB |
| `npx expo export --platform ios` | **Pasa** · paquete de 4.4 MB |
| `npm run previa` | **Pasa** |
| `npm run pantallas` | **19 de 19 recorridos pasan** en Chromium, con micrófono, avisos y calendario simulados |
| `npx expo prebuild --platform android` | **Pasa**; permisos: INTERNET, READ_CALENDAR, RECORD_AUDIO, VIBRATE; bloqueados: WRITE_CALENDAR, contactos, almacenamiento, SYSTEM_ALERT_WINDOW |
| `./gradlew assembleDebug` (APK) | **Falló**: no hay JDK 17 ni SDK de Android en esta máquina, y la red no deja bajarlos (`api.foojay.io`, `dl.google.com`) |
| Micrófono, notificaciones y calendario reales | **No ejecutado** (no hay teléfono ni emulador) |
| Lector de pantalla (TalkBack / VoiceOver) | **No ejecutado**; las etiquetas están puestas pero nadie las ha escuchado |

Qué cubren las pruebas (identificador en el nombre):

- `voz.test.mjs` M01–M18: frase central, parciales, dos finales, resultado tardío, cancelada, coincidencia, hora ambigua, falta hora, varias tareas, cambio de día, revisar siempre, fallos del micrófono, títulos con acentos y nombres.
- `fichas.test.mjs` M20–M33: editar, conflicto por campo, mover con aviso, cancelar con motivo, recuperar, reabrir, deshacer, orden repetida, versión.
- `avisos.test.mjs` M40–M52: cola, conciliación repetible, posponer, cerrar, permiso denegado, reintento, clave huérfana, cierre forzado, ocultar contenido.
- `metas.test.mjs` M60–M70: total contra incremento, no sumar dos veces, corrección, anular, logros, dos metas con la misma unidad.
- `migracion.test.mjs` M80–M86: base del piloto → versión 2 sin perder nada, base desconocida intacta, repetir no cambia.
- `agenda.test.mjs` M90–M94: unión de intervalos, libres y cancelados, día completo, hueco siguiente.
- `entrada.test.mjs` M95–M99: hora, día y cantidad escritos a mano; textos de renglón e historial.
- `piloto.test.mjs`: las 36 del piloto.
- `pantallas/recorrido.cjs` P01–P19: lo mismo, pero tocando las pantallas.

## 5. Decisiones tomadas (y por qué)

1. **No se rehízo el proyecto.** Se conservó Expo 55, React Native 0.83, TypeScript estricto, SQLite, la carpeta `dominio/` y el archivo de base `personal-piloto-v1.db`. `motor.ts` quedó como fachada para que las pruebas del piloto sigan valiendo.
2. **Capas**: `nucleo/` (reglas puras) → `datos/` (SQLite) → `nativo/` (teléfono) → `interfaz/` → `pantallas/`. Las reglas no importan React, reloj ni base.
3. **Una sola puerta de escritura** (`ejecutar`), idempotente por identificador de orden. Excepciones anotadas: el estado técnico de la cola de avisos y los ajustes se escriben aparte y no generan historial.
4. **Migraciones numeradas** con `PRAGMA user_version` (hoy: 2). Una base que no se reconoce o es más nueva **no se toca** y la app muestra un error claro. Antes de migrar se guarda una copia local `personal-respaldo-antes-de-v2.db`.
5. **Identidad de captura**: la ficha nace con la clave de la sesión de dictado; por eso dos finales o un reintento no duplican. «Deshacer» es una orden que cancela con motivo «Captura deshecha»: queda en historial y en Cancelados.
6. **El guardado directo es la excepción**: solo micrófono + frase directa y completa + sin coincidencia + mismo día + sin «revisar siempre». Todo lo demás pasa por revisión.
7. **Avisos por cola**: clave estable `ficha~n`; los que dejó el piloto conservan su clave vieja para no sonar dos veces. `datos/conciliar.ts` es la misma función en teléfono, vista previa y pruebas.
8. **Sin alarma exacta**: no se pidió `SCHEDULE_EXACT_ALARM`; los avisos pueden retrasarse unos minutos. Decisión por revisar con el dueño.
9. **Fecha y hora con botones y un campo de texto** (Hoy, Mañana, Pasado mañana, Otra fecha; «18:30»). No se agregó un selector nativo para no sumar dependencias.
10. **Calendario**: no se guardan ni muestran títulos; solo intervalos. Ventana 07:00–22:00, hueco de 30 min. Un evento de día completo marcado como ocupado ocupa toda la ventana.
11. **Textos visibles dentro de cada pantalla** (no hay `textos.ts` central en el móvil). Pendiente si se quiere traducir o unificar.
12. **Vista previa en navegador** solo como herramienta de desarrollo y demostración; agrega 4 dependencias de desarrollo y la plataforma `web` en `app.json`. No sustituye la prueba en teléfono.
13. **Aplazado a propósito** (existe en el manual, no en esta entrega): límite original, próxima revisión y promesa de otra persona como campos propios; hábitos, áreas de vida, revisión semanal, cifrado, respaldo, widgets, asistente y conectores.

## 6. Archivos

Sin cambios: `dominio/*`, `index.ts`, `tsconfig.json`, `pruebas/piloto.test.mjs`, `referencias/*`, `AXIOM_Prompt_Maestro_Claude_Code.md`, `evidencia/resultados.txt` (resultados del piloto 0.1.0).

Reescritos: `App.tsx` (de 1,043 a ~160 líneas: solo el marco), `motor.ts` (fachada), `README.md`.

Modificados: `package.json` y `package-lock.json` (versión 0.2.0, comandos nuevos, 4 dependencias de desarrollo), `app.json` (versión, plataforma `web`), `SIGUIENTE_FASE.md` (nota al inicio).

Nuevos:

- `datos/` base, migraciones, ordenes, consultas, capturar, conciliar
- `nucleo/` entender, captura, medicion, avisos, dia, avance, libre, textos, entrada
- `nativo/` base, voz, avisos, calendario, reloj, y sus dobles `*.web.ts` más `previa.web.ts`
- `interfaz/` tema, piezas, selectores, tienda
- `pantallas/` Hoy, Agenda, Voz, Metas, Logros, DetalleDeFicha, NuevaTarea, Ajustes
- `pruebas/` apoyo.mjs, 7 archivos `*.test.mjs`, `pantallas/recorrido.cjs`
- `herramientas/demo.cjs`, `tipos/sql-js.d.ts`
- `evidencia/resultados-0.2.0.txt`, `evidencia/pantallas/*.png`, este archivo

## 7. Fallos y riesgos pendientes

| Riesgo | Estado |
|---|---|
| El APK no se ha compilado nunca | Abierto. Un paquete de JavaScript no prueba que el APK compile. |
| Micrófono real: orden y contenido de los eventos de `expo-speech-recognition` | Sin probar. El adaptador `nativo/voz.ts` se escribió con cuidado (sesión viva solo tras «start», corte a los 4 s si el teléfono no contesta), pero no ha oído una voz. |
| Android < 13 o sin paquete de voz en español | La app avisa y deja el teclado. Sin probar en equipo real. |
| Notificaciones reales: retraso, modo ahorro, reinicio del teléfono | Sin probar. Tras reiniciar el teléfono, la app concilia al abrirse, no antes. |
| Permiso INTERNET presente en el manifiesto | Lo trae React Native (hace falta para desarrollo). La app no hace peticiones. Decidir si se quita en la versión final. |
| Base sin cifrar y sin respaldo | Conocido; fase posterior. |
| La gramática no entiende días de la semana ni fechas habladas («el viernes», «el 5 de abril») | Van a revisión con un mensaje; no se guardan mal. Mejora pendiente. |
| Texto muy grande del sistema y lector de pantalla | Solo se revisó una pantalla chica (320 px) en la vista previa. |
| El prompt maestro menciona el nombre de pila del dueño y el repositorio es público | Avisado al dueño (ya aparecía en `ESTADO.md`); decidir si se queda. |

## 8. Primer paso de la siguiente sesión

1. **Conseguir un APK y probarlo en un teléfono.** Dos caminos; el dueño elige:
   - En una computadora con Android Studio: `npm ci && npm run android` con el teléfono conectado.
   - Con autorización escrita del dueño, compilar en GitHub Actions (compilación remota) y bajar el APK de depuración.
2. Con el APK instalado, recorrer la matriz de `SIGUIENTE_FASE.md` y anotar cada caso como aprobado, fallido o no ejecutado. Empezar por: frase central por voz, micrófono denegado, aviso a 2 minutos con la app cerrada, tocar el aviso, calendario de prueba.
3. Corregir lo que el teléfono muestre distinto de la vista previa (lo más probable: eventos del micrófono y permisos de avisos).
4. Después, y solo después: días de la semana en la gramática, límite / revisión / promesa, y el resto de la sección 6 del prompt maestro.

Antes de cerrar cualquier cambio: `npm run revisar`, `npm run previa && npm run pantallas`, punto de Git y este archivo actualizado.

## 9. Diez preguntas para el dueño

1. ¿Autorizas que GitHub compile el APK de prueba (compilación remota), o prefieres hacerlo en una computadora con Android Studio?
2. ¿Qué teléfono usarás para probar (marca, modelo y versión de Android)? El dictado sin internet pide Android 13 o posterior.
3. ¿Quieres que los avisos suenen a la hora exacta? Eso pide un permiso especial de Android («alarmas y recordatorios»).
4. ¿El aviso debe seguir ocultando el título de la tarea por defecto, o prefieres verlo en la pantalla bloqueada?
5. ¿El día empieza a las 00:00 para ti, o una tarea de la 1 de la mañana todavía cuenta como «hoy» del día anterior?
6. ¿Qué frases usas tú de verdad para dictar? Dame cinco ejemplos y las agrego a las pruebas.
7. ¿Qué sigue en importancia para ti: «el viernes» y fechas habladas, hábitos diarios, o la revisión semanal?
8. ¿Quieres los campos «límite», «próxima revisión» y «promesa de otra persona» en el teléfono, como en el escritorio, o lo mantenemos simple?
9. ¿El manual en PDF y el prompt maestro (que menciona tu nombre de pila) pueden quedarse en el repositorio público?
10. ¿La app del teléfono y la de Windows deben seguir totalmente separadas, o más adelante quieres que compartan los pendientes personales?
