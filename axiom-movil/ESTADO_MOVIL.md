# ESTADO_MOVIL · AXIOM Personal

Última actualización: 27 de diciembre de 2026 · versión 0.4.0 · rama `claude/jolly-feynman-g9ohu7`

Este archivo es la memoria del proyecto móvil. Quien continúe (persona o asistente) debe leerlo completo antes de tocar código, junto con `README.md`, `DISENO.md` y `AXIOM_Prompt_Maestro_Claude_Code.md`.

## 1. En una frase

El piloto 0.1.0 se convirtió en una app con reglas probadas: dictar o escribir un pendiente, verlo en Hoy, deshacer, abrir su ficha, moverlo, cancelarlo, recuperarlo, ponerle aviso y medir metas, todo con historial. En la 0.3.0 se rediseñó por completo lo visual (diseño «Órbita», sección 4 ter) sin tocar las reglas ni los datos. **Funciona en pruebas y en una vista previa de navegador. Todavía no se ha instalado en ningún teléfono.**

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

Detalle completo en `evidencia/resultados-0.4.0.txt` (y los de versiones anteriores en `resultados-0.3.0.txt` y `resultados-0.2.0.txt`). Capturas en `evidencia/pantallas/`; empieza por `00-paleta.png`, `00-antes-y-ahora.png`, `00-resumen.png` y `00-tamanos.png`.

| Comprobación | Resultado |
|---|---|
| `npm run tipos` | **Pasa**, sin errores |
| `npm test` | **142 de 142 pasan** (11 archivos; incluye las 36 del piloto sin cambios, las 12 de `hallazgos.test.mjs`, las 7 de `pulso.test.mjs` y las 6 nuevas de `tema.test.mjs`) |
| `npm run simular` | **19 de 19 simulaciones pasan** (ver sección 4 bis) |
| `npm run mono` | **12 de 12 recorridos al azar pasan** con la paleta nueva (4,800 pasos: 2,805 toques, 582 dictados, 344 reaperturas) |
| `npm run bundle` (Android) | **Pasa** · paquete de 4.4 MB (repetido con la paleta nueva) |
| `npx expo export --platform ios` | **Pasa** · paquete de 4.4 MB (repetido con la paleta nueva) |
| `npm run previa` | **Pasa** |
| `npm run pantallas` | **20 de 20 recorridos pasan** en Chromium con la paleta nueva, con micrófono, avisos y calendario simulados. P17 revisa el ancho de las cinco pestañas en 320 puntos y el nuevo **P20** mide siete tamaños de pantalla (de 320×568 a tableta 820×1180 y teléfono acostado) |
| `npx expo prebuild --platform android` | **Pasa** (repetido con la paleta nueva; fondo `#EFF4F6` aplicado); permisos: INTERNET, READ_CALENDAR, RECORD_AUDIO, VIBRATE; bloqueados: WRITE_CALENDAR, contactos, almacenamiento, SYSTEM_ALERT_WINDOW |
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
- `pantallas/recorrido.cjs` P01–P20: lo mismo, pero tocando las pantallas; P20 mide siete tamaños de pantalla.
- `hallazgos.test.mjs` M100–M111: cada fallo que encontraron las simulaciones, como prueba fija.
- `pulso.test.mjs` M120–M126: las tarjetas del Pulso no inventan, no prometen que el teléfono sonará, no mueven nada y nunca pasan de cuatro.
- `tema.test.mjs` M130–M135: cada pareja de letra y fondo se puede leer (contraste medido en las tres paletas), la paleta es clara y de un solo matiz, el acento no se parece al de otros asistentes, los estados se distinguen por matiz y cada hora del día tiene su bruma.
- `simulaciones/*.sim.mjs` S01–S41 y `simulaciones/mono.mjs` S50: ver sección 4 bis.

## 4 bis. Simulaciones (27-dic-2026)

Además de las pruebas fijas, la app se sometió a simulaciones: historias al azar (repetibles por semilla), con un revisor independiente que no usa las reglas de la app para comprobarlas. Salidas reales en `evidencia/simulaciones/resultados-simulaciones.txt`. Se corren con `npm run simular` (unos 3 minutos) y `npm run previa && npm run mono`.

| Simulación | Qué hace | Resultado real |
|---|---|---|
| **S01 vida diaria** (`vida.sim.mjs`) | 40 historias de 45 días: altas, cierres, cancelaciones, avisos, mudanzas de día, metas, dictados completos, reintentos, la misma clave con otros datos, cortes a media conciliación, viajes de zona, reinicios del teléfono y permisos que van y vienen. Tras cada paso revisa ~40 reglas (un solo registro por tarea, historial que solo crece, avisos = cola, avance = recálculo desde cero…). | **Pasa.** 11,159 órdenes, 1,781 dictados, 3,322 conciliaciones, 0 desacuerdos. Una corrida larga (300 historias × 60 días: 112,168 órdenes, 949,088 avisos revisados) también pasó. |
| **S02 órdenes mal formadas** (`basura.sim.mjs`) | 36,000 órdenes con campos que faltan, tipos equivocados, fechas imposibles, textos enormes e intentos de inyección contra `ejecutar`. | **Pasa** tras corregir. Antes: 1,814 errores técnicos distintos y 78 formas de guardar algo inválido (ver hallazgos 7 y 8). |
| **S10–S12 frases** (`frases.sim.mjs`) | 79,520 frases armadas (verbo × día × hora × título × orden de palabras × hora del día) y 40,000 revoltijos al azar en 5 zonas. | **Pasa** tras corregir. Antes: 13,334 sorpresas (hallazgos 1 a 4). Nunca se inventó un aviso ni un guardado directo indebido. |
| **S20–S26 tiempo** (`tiempo.sim.mjs`) | 12 zonas × 500 días: cambios de horario, horas que no existen o se repiten, medianoche exacta, fin de año, 29 de febrero, agenda en días de 23 y 25 horas. El reloj de referencia es `Intl`, no el dominio. | **Pasa** tras corregir (hallazgos 5 y 6). 53,983 instantes, 6,000 medianoches, 10,740 frases con hora. |
| **S30–S32 actualización** (`migracion.sim.mjs`) | 400 bases del piloto generadas al azar (con rarezas), 100 cortes a media actualización, 5 bases ajenas. | **Pasa** tras corregir (hallazgo 9). 8,056 tareas, 3,292 lecturas y 19,477 movimientos conservados letra por letra; ningún aviso se volvió a pedir. |
| **S40–S41 carga** (`carga.sim.mjs`) | Cinco años de uso de golpe (20,000 tareas, 40,656 movimientos) y 700 avisos a la vez en teléfonos con cupo (64 silencioso, 500 con error, 20). | **Pasa** tras corregir (hallazgos 10 y 11). En esta máquina: leer todo 94 ms, buscar 70 ms, guardar 0.5 ms. Los 627 avisos sonaron una vez cada uno. |
| **S50 mono** (`mono.mjs`) | 12 recorridos de 400 pasos sobre las pantallas reales (vista previa): toques, doble toque, texto raro, dictados, cerrar y reabrir en otra hora, zona o sin permisos. Después saca la base del navegador y la revisa por fuera. | **Pasa.** 4,800 pasos, 2,850 toques, 574 dictados, 351 reaperturas, 230 revisiones a fondo. Límite: el mono crea pocos datos (máximo 12 tareas por recorrido). |
| **Prueba de las pruebas** | 14 errores metidos a propósito en el código (y retirados después) para ver si las simulaciones los notan. | **14 de 14 atrapados.** |

### Fallos que encontraron las simulaciones (todos corregidos y con prueba fija en `pruebas/hallazgos.test.mjs`, M100–M111)

1. **Títulos mordidos.** «Agrega a mis pendientes **para hoy** llamar a mamá» guardaba «Mar a mamá». Causa: al quitar «para hoy» se recorrían mal los cortes. Ahora el título se arma por tramos sobre la frase original. Era el fallo más grave: afectaba a una variante de la frase central.
2. **Abreviaturas sin punto.** «Dra. Núñez» quedaba «Dra Núñez». Se conserva el punto de las abreviaturas comunes (Dr., Dra., Sr., Lic., Ing., Av.…).
3. **Nombres entre comillas.** «Ver «Mañana será otro día»» se iba a mañana con el título roto. Lo que va entre comillas ya no se lee como fecha ni hora.
4. **Tareas sin verbo de orden.** «Pagar la luz a las 7 pm», «Enviar fotos a Sofía» o «Pagar $1,500 de renta» respondían «Reformula». La lista de órdenes que AXIOM no ejecuta («paga», «envía», «borra») atrapaba también los infinitivos. Ahora «pagar…» es una tarea y «paga…» sigue sin ejecutarse. Además «Recuérdame que tengo que llamar a mamá» guarda «Llamar a mamá».
5. **Agenda desfasada el día del cambio de horario.** En zonas con horario de verano, ese día los eventos aparecían una hora corridos; donde el reloj salta a medianoche (Santiago, La Habana, El Cairo) la agenda tronaba. Ahora se usa la hora del reloj local, no los minutos desde medianoche.
6. **Eventos de todo el día en Android.** Android los guarda de medianoche a medianoche en UTC; en México un cumpleaños del día 5 habría ocupado también el día 4. Corregido (`diasDeTodoElDia`) y la consulta al calendario ahora pide con margen (`rangoParaConsultar`). *No se ha visto en un teléfono real.*
7. **La puerta de escritura confiaba en los tipos.** Una orden torcida daba un error técnico en inglés o, peor, guardaba un modo de medición o un canal que ninguna pantalla sabe leer. Nuevo `datos/forma.ts`: se revisa la forma de cada orden antes de tocar la base y se rechaza con un mensaje claro. Las pantallas nunca mandaban esas órdenes; es un segundo candado.
8. **Topes y caracteres invisibles.** Nota, siguiente paso, motivo, nombre y unidad no tenían tope en la base (sí en la pantalla); un «30 de febrero» pasaba como hora de aviso; los caracteres de control se guardaban. Corregido.
9. **Actualización desde el piloto.** Un renglón de historial que dijera `null` impedía actualizar (la base quedaba intacta, pero la app no abría). Ahora se conserva y se sigue.
10. **Más avisos de los que el teléfono guarda.** Un iPhone conserva 64 avisos por app y tira el resto sin avisar: con más de 64 la app habría dicho «programado» de avisos que no existían. Ahora al teléfono van los 60 más próximos (`TOPE_DE_AVISOS`); los demás dicen «se programará al acercarse la fecha» y entran solos cuando hay lugar. Al final de cada vuelta se le pregunta al teléfono qué tiene y lo que no confirmó queda como «sin programar».
11. **Listas recortadas en silencio.** Buscar enseña 100 resultados y Cancelados 200; si había más, no se decía. Ahora la pantalla lo avisa.

### Lo que las simulaciones no pueden decir

Micrófono real (ruido, acentos, cortes), notificaciones reales (retrasos, ahorro de batería), calendario real, lector de pantalla y el APK. Todo eso sigue **sin ejecutar** y solo se resuelve con un teléfono. Las simulaciones prueban las reglas, los datos y las pantallas en navegador.

### Observaciones que no son fallos (decisiones para el dueño)

- Una meta recién creada rechaza «Sumar» hasta que se registra un total («Primero registra cuánto llevas en total»). Es a propósito: sin datos no es lo mismo que cero. Si estorba, se puede hacer que el punto de partida cuente como primer total.
- Cancelar una tarea ya completada la deja como no completada; al recuperarla vuelve como pendiente.
- La app lee todas las tareas no canceladas cada vez que algo cambia. Con 20,000 tareas tardó 94 ms aquí; en un teléfono puede ser varias veces más. No urge, pero conviene leer solo lo reciente antes de que alguien junte años de historia.
- La gramática sigue sin entender «el viernes», «a mediodía» ni «5 de mayo» (ni como nombre de calle): pregunta en vez de adivinar.


## 4 ter. Rediseño visual «Órbita» (27-dic-2026, versión 0.3.0)

El dueño pidió un diseño innovador, futurista y distinto al de una app típica, tomando lo mejor de las apps líderes y de los asistentes de IA. El detalle (qué se tomó de cada una, qué no y por qué, colores con su contraste, reglas de diseño y diez preguntas) está en **`DISENO.md`**.

Qué cambió a la vista:

| Parte | Antes | Ahora |
|---|---|---|
| Ambiente | Fondo claro, paneles blancos | Fondo oscuro con una aurora que se mueve y cambia con la hora (amanecer, día, tarde, noche) |
| Navegación | Barra pegada abajo | Barra flotante con el orbe de voz al centro; el mensaje con «Deshacer» queda justo encima |
| Hoy | Panel con barra de avance | Anillo del día con la cifra adentro, saludo, tarjetas de Pulso, «Lo que sigue» resaltado y recorrido que une los pendientes |
| Voz | Botón redondo con micrófono | Orbe grande que respira, ondas al escuchar, tres pasos a la vista (Escucho → Entiendo → Tú confirmas); el orbe se encoge cuando hay algo que revisar |
| Metas | Tarjeta con barra | Glifo propio de cada meta y anillo con el porcentaje |
| Logros | Cuatro recuadros | Resumen en mosaico y los cuatro tramos como constelación unida por una línea |
| Agenda | Solo texto | Cinta del día (ocupado, siguiente hueco, ahora) además del texto |

Qué NO cambió: ninguna regla, ninguna orden, ninguna migración, ningún identificador de prueba ni texto que revisan los recorridos. No se agregó ninguna dependencia (se usa `react-native-svg`, que ya venía con los iconos).

Lo único nuevo que no es apariencia:

- `nucleo/pulso.ts`: reglas puras de las tarjetas del Pulso, con 7 pruebas.
- Logros decía «TAREAS TERMINADAS · 30» aunque hubiera más (cortaba la lista en 30 y contaba el corte). Ahora cuenta todas y avisa que muestra las 30 más recientes.
- La barra flotante se quita mientras el teclado está abierto.

Cómo se comprobó: capturas reales en `evidencia/pantallas/` (390×844 y 320×568), los 19 recorridos, el mono y toda la batería de la sección 4. Un fallo real apareció y se corrigió en el camino: en pantalla de 320 puntos el encabezado, la barra y los pasos de voz se salían del ancho.

## 4 quáter. Paleta «Agave» y orden visual (27-dic-2026, versión 0.4.0)

Al dueño no le gustaron los colores de la 0.3.0 (oscura, con neones). Pidió colores distintos, minimalistas, bien organizados, que den tranquilidad, con identidad propia y que no se parezcan a los de otros asistentes; además, que todo funcione y se adapte a las pantallas. El detalle (investigación de colorimetría con fuentes, tabla de colores con contraste medido, reglas y diez preguntas) está en **`DISENO.md`**.

Qué cambió a la vista:

| Parte | 0.3.0 | 0.4.0 |
|---|---|---|
| Ambiente | Fondo casi negro con aurora de colores | Blanco de cal con una bruma muy clara que cambia de tono con la hora |
| Color | Menta, violeta, cian y lima a la vez | Un solo color de marca (azul agave `#1E6479`) y un punto de cempasúchil |
| Formas | Esquinas desiguales, filos y rellenos con degradado | Esquinas parejas, rellenos planos, una línea fina por sección |
| Mensaje de «Guardado» | Panel oscuro con borde de color | Invertido (obsidiana con letra clara): el único bloque oscuro de la app |
| Orbe | Esfera de luz con arco de colores | Esfera tranquila en tonos de agave, órbita fina y un punto dorado que gira |
| Pantallas anchas | El contenido se estiraba | Se centra con un máximo de 560 puntos; la barra flotante también |
| Panel de Hoy | La frase del plan se podía partir a media palabra en 360 puntos | Baja a todo lo ancho cuando no cabe junto al anillo |

Qué NO cambió: ninguna regla, orden, migración, identificador de prueba ni texto que revisan los recorridos. No se agregó ninguna dependencia.

Lo nuevo que no es apariencia:

- `interfaz/paletas.ts`: los colores como datos puros (tres paletas: Agave, Salvia y Obsidiana), con la lista de parejas de letra y fondo que la app usa de verdad.
- `pruebas/tema.test.mjs` (M130–M135): el contraste ya no se mide a mano; lo revisa una prueba. Atrapó un fallo real al escribirla: en la paleta oscura alterna el contorno medía 2.9 y necesita 3; se corrigió.
- Recorrido P20: siete tamaños de pantalla con medidas reales.
- Los campos de texto pintan su borde de agave mientras se escribe.

Fallos reales que aparecieron y se corrigieron en el camino:

1. En 360 puntos de ancho, «completados» se partía en dos renglones («completad / os»). Lo mostró la foto del recorrido P20. Ahora la frase baja a todo lo ancho si no cabe.
2. La sombra de la barra flotante estaba escrita en un formato que el navegador ignora; se corrigió para que sirva en teléfono y en vista previa.

Cómo se comprobó: capturas reales de cada pantalla, las hojas `00-*.png`, los 20 recorridos, el mono y toda la batería de la sección 4.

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
14. **Tope de 60 avisos en el teléfono** (`TOPE_DE_AVISOS`): por debajo de los 64 que conserva un iPhone. Los demás esperan en la cola de AXIOM y entran por orden de hora. Costo: si alguien tiene más de 60 avisos futuros y no abre la app mientras suenan los primeros 60, los siguientes no se programan hasta que la abra.
15. **Segundo candado en la puerta de escritura** (`datos/forma.ts`): forma, catálogos y topes se revisan antes de aplicar cualquier orden. Los topes son los mismos de las pantallas (título 220, paso 220, nota 2000, motivo 220, nombre de meta 64, unidad 24).
16. **La agenda usa la hora del reloj local**, no minutos desde medianoche; los eventos de todo el día guardados en UTC se asignan a su fecha UTC.
17. **Las simulaciones son parte del proyecto**: azar con semilla (la misma semilla repite la misma historia), revisor independiente (`pruebas/simulaciones/apoyo-sim.mjs`) y cada hallazgo convertido en prueba fija.
18. **Tema claro único** (paleta «Agave», 0.4.0). Sustituye al tema oscuro con neones de la 0.3.0, que al dueño no le gustó. Quedan dibujadas y probadas dos alternativas («Salvia» y «Obsidiana», esta última oscura); cambiar es un renglón en `interfaz/paletas.ts`. La app todavía no cambia sola entre claro y oscuro: es pregunta para el dueño en `DISENO.md`.
19. **Movimiento solo como adorno**: nada que se mueve recibe toques, los botones no cambian de lugar y con «reducir movimiento» todo queda quieto. Las animaciones usan la `Animated` de React Native; no se agregó biblioteca.
20. **El Pulso solo resume**: no sugiere, no reprograma y dice la hora de la tarea, no que «sonará». Sus reglas están en `nucleo/` con pruebas, no en la pantalla.
21. **Sin desenfoque real, sin vibración y sin gestos escondidos**: el desenfoque pide una dependencia; la vibración no se puede probar sin teléfono (el permiso ya viene con los avisos); los gestos se activan por accidente.
22. **Los colores son datos con prueba**: viven solo en `interfaz/paletas.ts`, calculados en OKLCH; ninguna pantalla escribe un color a mano y la prueba M130 falla si alguna pareja de letra y fondo deja de leerse.
23. **Contenido con ancho máximo de 560 puntos**: en tableta o acostado se centra en vez de estirarse.

## 6. Archivos

Sin cambios: `dominio/*`, `index.ts`, `tsconfig.json`, `pruebas/piloto.test.mjs`, `referencias/*`, `AXIOM_Prompt_Maestro_Claude_Code.md`, `evidencia/resultados.txt` (resultados del piloto 0.1.0).

Reescritos: `App.tsx` (de 1,043 a ~160 líneas: solo el marco), `motor.ts` (fachada), `README.md`.

Modificados: `package.json` y `package-lock.json` (versión 0.2.0, comandos nuevos, 4 dependencias de desarrollo), `app.json` (versión, plataforma `web`), `SIGUIENTE_FASE.md` (nota al inicio).

Nuevos:

- `datos/` base, migraciones, ordenes, consultas, capturar, conciliar, forma (segundo candado; agregado tras las simulaciones)
- `pruebas/simulaciones/` apoyo-sim, vida, basura, frases, tiempo, migracion, carga (`*.sim.mjs`) y `mono.mjs`; `pruebas/hallazgos.test.mjs`; `evidencia/simulaciones/resultados-simulaciones.txt`
- `nucleo/` entender, captura, medicion, avisos, dia, avance, libre, textos, entrada
- `nativo/` base, voz, avisos, calendario, reloj, y sus dobles `*.web.ts` más `previa.web.ts`
- `interfaz/` tema, piezas, selectores, tienda, vivo (0.3.0: fondo, orbe, anillo, glifo y movimiento)
- `nucleo/pulso.ts`, `pruebas/pulso.test.mjs`, `DISENO.md` (0.3.0)
- `interfaz/paletas.ts`, `pruebas/tema.test.mjs`, `evidencia/resultados-0.4.0.txt`, hojas `evidencia/pantallas/00-paleta.png` y `00-tamanos.png` (0.4.0; `DISENO.md` reescrito)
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
| Texto muy grande del sistema y lector de pantalla | Se midieron siete tamaños de pantalla en la vista previa (P20), pero la letra grande del sistema solo por cálculo. Las piezas nuevas del diseño tienen etiquetas, pero nadie las ha escuchado con TalkBack. |
| Animaciones del diseño nuevo en un teléfono real | Sin probar. En la vista previa van fluidas; en un Android de gama baja no se sabe. Si pesan, apagar la bruma del fondo es un cambio de una línea en `interfaz/vivo.tsx`. |
| Color al abrir (`app.json`: `backgroundColor`, `splash`) | `npx expo prebuild` lo deja escrito en el proyecto Android (`#EFF4F6`). No se ha visto en un teléfono. |
| Los colores en una pantalla real | Sin probar. Cada pantalla muestra el color un poco distinto (sobre todo las AMOLED) y el blanco de cal no se ha visto bajo el sol ni de noche con poco brillo. |
| La sombra de la barra flotante y de los mensajes (`boxShadow`) | Sin ver en teléfono. Si no se dibuja, la barra conserva su borde y sigue distinguiéndose. |
| Más de 60 avisos futuros a la vez | Mitigado con el tope y la confirmación con el teléfono (decisión 14). El comportamiento real de iOS y Android con muchos avisos **no se ha visto en un teléfono**. |
| Eventos de todo el día y cambio de horario en el calendario real | Corregido en reglas y simulado; falta verlo con un calendario real en Android e iPhone. |
| Años de historia hacen más lenta cada lectura | Medido (94 ms con 20,000 tareas en esta máquina). Sin corregir; ver observaciones de la sección 4 bis. |
| El prompt maestro menciona el nombre de pila del dueño y el repositorio es público | Avisado al dueño (ya aparecía en `ESTADO.md`); decidir si se queda. |

## 8. Primer paso de la siguiente sesión

1. **Conseguir un APK y probarlo en un teléfono.** Dos caminos; el dueño elige:
   - En una computadora con Android Studio: `npm ci && npm run android` con el teléfono conectado.
   - Con autorización escrita del dueño, compilar en GitHub Actions (compilación remota) y bajar el APK de depuración.
2. Con el APK instalado, recorrer la matriz de `SIGUIENTE_FASE.md` y anotar cada caso como aprobado, fallido o no ejecutado. Empezar por: frase central por voz, micrófono denegado, aviso a 2 minutos con la app cerrada, tocar el aviso, calendario de prueba.
3. Corregir lo que el teléfono muestre distinto de la vista previa (lo más probable: eventos del micrófono, permisos de avisos y fluidez de las animaciones del diseño nuevo).
3 bis. Recoger las respuestas del dueño a las diez preguntas de `DISENO.md` (la primera: cuál de las tres paletas se queda) y ajustar.
4. Después, y solo después: días de la semana en la gramática, límite / revisión / promesa, y el resto de la sección 6 del prompt maestro.

Antes de cerrar cualquier cambio: `npm run revisar`, `npm run simular`, `npm run previa && npm run pantallas && npm run mono`, punto de Git y este archivo actualizado.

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
