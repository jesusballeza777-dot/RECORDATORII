# ESTADO_MOVIL · AXIOM Personal

Última actualización: 28 de diciembre de 2026 · versión 0.5.0 · rama `claude/jolly-feynman-g9ohu7`

Este archivo es la memoria del proyecto móvil. Quien continúe (persona o asistente) debe leerlo completo antes de tocar código, junto con `README.md`, `DISENO.md` y `AXIOM_Prompt_Maestro_Claude_Code.md`.

## 1. En una frase

El piloto 0.1.0 se convirtió en una app con reglas probadas: dictar o escribir un pendiente, verlo en Hoy, deshacer, abrir su ficha, moverlo, cancelarlo, recuperarlo, ponerle aviso y medir metas, todo con historial. En la 0.3.0 se rediseñó por completo lo visual (diseño «Órbita», sección 4 ter) sin tocar las reglas ni los datos. **Funciona en pruebas y en una vista previa de navegador. Todavía no se ha instalado en ningún teléfono.**

En la **0.5.0** (sección 4 quinquies) la voz entiende días de la semana, fechas dichas y horas naturales, y la propuesta se puede **corregir hablando**; además hay **respaldo en un archivo cifrado** que el dueño guarda donde quiera y que se puede restaurar en otro teléfono. Sigue sin probarse en un teléfono real.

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
| **Voz · 0.5.0** | Entiende «el viernes», «el próximo lunes», «el 5 de abril», «en tres días», «a las 5 de la tarde», «a las siete y media», «al mediodía», «en dos horas». «En ocho días» pregunta cuál de los dos días. Hasta 10 tareas por dictado. En cada propuesta hay **«Corregir con voz»**: «mejor el sábado», «no, a las siete», «de la tarde», «sin alarma», «no, es ir al oculista», «quita la segunda», «también comprar pan», «guárdalo», «descarta». Lo que no se entiende como corrección deja la propuesta intacta. La app **solo escucha**: no habla. |
| **Hoy** | Barra del día («Día por planear», «1 de 3 completados», «Plan del día completo»), «Lo que sigue», por hacer hoy, **De días anteriores** (conservan su fecha; botones Pasar a hoy / Mañana / Cancelar…), completadas. |
| **Ficha** | Tocar el título la abre; solo el círculo completa. Editar título, siguiente paso y nota; cambiar de día (y decidir qué pasa con el aviso); poner, cambiar o quitar aviso; vincular a una meta; cancelar con motivo; recuperar; reabrir con siguiente paso; historial completo en palabras. |
| **Avisos** | Se guarda la intención junto con el cambio; después se programa en el teléfono. Textos veraces: «Aviso programado · 18:00», «Aviso 18:00 · por programar», «Aviso sin programar · 18:00» (con Reintentar), «ya sonó». Se concilia al abrir, al volver al frente y si cambia el día, la zona o el reloj. Tocar un aviso abre su ficha, también con la app cerrada. Contenido oculto por defecto. |
| **Metas** | Crear meta (nombre, unidad, objetivo, fecha). «Sumar» (incremento) y «Fijar total», siempre mostrando anterior → nuevo antes de confirmar. Lecturas con Corregir / Anular sin perder historial. «Crear siguiente paso» (pendiente vinculado). Completar el pendiente no mueve la meta. |
| **Logros** | Cuatro tramos por meta (25, 50, 75, 100 %) con «Logrado» o «Faltan N», siguiente logro y tareas terminadas. Si corriges hacia abajo, el logro se apaga. |
| **Agenda** | Pendientes por día. Tarjeta «Tu tiempo de hoy» con un calendario del teléfono en **solo lectura**: une eventos encimados, ignora libres y cancelados, dice de qué calendario sale. Sin permiso dice «Sin permiso», nunca «Tiempo libre». |
| **Ajustes** | Revisar siempre, ocultar contenido de avisos, estado del permiso, reintentar avisos, Buscar (sin acentos, incluye hechas y canceladas), Cancelados, Respaldo. |
| **Respaldo · 0.5.0** | Crea un archivo `axiom-respaldo-AAAA-MM-DD-HHmm.axiom` cifrado con una contraseña (mínimo 8), lo vuelve a abrir para comprobarlo y lo guarda en la carpeta que se elija. Restaurar: elegir archivo → contraseña → comparar lo del respaldo con lo del teléfono → reemplazar (todo o nada) → «Deshacer» sin prisa. Los avisos futuros se vuelven a encargar al teléfono nuevo. Sin cuenta, sin nube, sin permiso de almacenamiento. |

## 4. Resultados reales (28-dic-2026, Linux, Node 24.24.0)

Detalle completo en `evidencia/resultados-0.5.0.txt` (y los de versiones anteriores en `resultados-0.4.0.txt`, `resultados-0.3.0.txt` y `resultados-0.2.0.txt`). Capturas en `evidencia/pantallas/`; empieza por `00-paleta.png`, `00-antes-y-ahora.png`, `00-resumen.png` y `00-tamanos.png`.

| Comprobación | Resultado |
|---|---|
| `npm run tipos` | **Pasa**, sin errores |
| `npm test` | **172 de 172 pasan** (13 archivos; a las 142 de la 0.4.0 se suman 17 de `gramatica.test.mjs`, 12 de `respaldo.test.mjs` y 1 en `piloto.test.mjs`; tres pruebas viejas que afirmaban «el viernes no se entiende» se actualizaron) |
| `npm run simular` | **19 de 19 simulaciones pasan**; S01 ahora termina cada una de sus 40 historias con una «mudanza de teléfono» (respaldar → restaurar → comparar todo y los avisos) |
| `npm run mono` | **12 de 12 recorridos al azar pasan (4,800 pasos: 2,800 toques, 572 dictados, 336 reaperturas); también la corrida corta por omisión, 6 de 6** |
| `npm run bundle` (Android) | **Pasa · paquete de 4.7 MB (eran 4.4; la diferencia es el cifrado)** |
| `npx expo export --platform ios` | **Pasa · paquete de 4.7 MB** |
| `npm run previa` | **Pasa** |
| `npm run pantallas` | **24 de 24 recorridos pasan** en Chromium, con micrófono, avisos, calendario y **archivos** simulados. Nuevos: P21 y P22 (corregir con voz), P23 y P24 (respaldo y restauración) |
| `npx expo prebuild --platform android` | **Pasa; permisos idénticos a los de la 0.4.0: INTERNET, READ_CALENDAR, RECORD_AUDIO, VIBRATE; bloqueados: WRITE_CALENDAR, contactos, almacenamiento, SYSTEM_ALERT_WINDOW. `versionName` 0.5.0** |
| `./gradlew assembleDebug` (APK) | **Falló**: no hay JDK 17 ni SDK de Android en esta máquina, y la red no deja bajarlos (`api.foojay.io`, `dl.google.com`) |
| Micrófono, notificaciones y calendario reales | **No ejecutado** (no hay teléfono ni emulador) |
| Selector de carpeta y de archivo del teléfono (respaldo) | **No ejecutado**. En la vista previa el archivo se descarga y se «elige» por código; el selector real de Android nunca se ha abierto |
| Tiempo de cifrado en el teléfono | **No medido.** En esta máquina: 0.08 s normal y **3.4 s con el motor en modo lento** (`node --jitless`), que es la mejor aproximación disponible a un teléfono |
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
- `pantallas/recorrido.cjs` P01–P24: lo mismo, pero tocando las pantallas; P20 mide siete tamaños de pantalla; P21–P22 corrigen con voz; P23–P24 respaldan y restauran.
- `gramatica.test.mjs` M140–M158: días de la semana, nombres que no son días («llamar a Domingo»), fechas dichas, horas naturales, plazos, «en ocho días», nunca inventa, hasta diez partes; correcciones de hora, día y título, correcciones fallidas que no tocan la propuesta, quitar y agregar en varias, y 1,000 correcciones al azar.
- `respaldo.test.mjs` M160–M171: el cofre abre letra por letra; otra contraseña o un byte cambiado no abre; **se abre con herramientas estándar ajenas a AXIOM** (`node:crypto`) y al revés; sal y nonce nuevos cada vez; archivos ajenos o armados para hacer daño se rechazan; restaurar es todo o nada; lo propio del teléfono no viaja; los avisos futuros se reprograman; versión de la app y de la estructura.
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

## 4 quinquies. Voz que conversa y respaldo cifrado (28-dic-2026, versión 0.5.0)

El dueño pidió una lista investigada de diez mejoras y contestó diez preguntas (sección 10). De la lista se construyeron las dos que se pueden hacer y probar sin teléfono: la **3** (voz) y la **2** (respaldo). Las otras ocho quedan especificadas en la sección 10.

### Voz

| Antes (0.4.0) | Ahora (0.5.0) |
|---|---|
| «El viernes llama a Ana» → «No entendí la fecha» | → «Llama a Ana», viernes 8 de enero de 2027 (se muestra la fecha completa con año cuando no es hoy ni mañana) |
| «Pagar el 5 de abril» → duda | → «Pagar», 5 de abril. Sin año se toma la siguiente vez que ocurra; «jueves 8 de enero» que en realidad cae en viernes → lo dice y no guarda |
| Solo «a las 6», «18:30» | «5 de la tarde», «siete y media», «cuarto para las ocho», «al mediodía», «en la noche a las 8», «en dos horas», «en una hora y media» |
| Un error se arreglaba con el teclado | Botón **«Corregir con voz»** en cada propuesta |
| 5 tareas por dictado | 10 (el dueño calcula unos 10 pendientes al día) |

Reglas nuevas, todas en `nucleo/` y con prueba:

- **Sigue sin adivinar.** «A las siete» sin mañana o tarde pregunta. «En ocho días» y «en quince días» se pueden entender de dos maneras (contando hoy o no): muestra los dos días y espera. «12 de la noche», «el fin de semana», «en abril», «cada lunes», «todos los días» van a duda con un mensaje que dice qué decir.
- **Un nombre no es una fecha.** «Llamar a Domingo», «la junta del viernes», «tomar el 15 a la central» conservan el título completo.
- **Corregir no es dictar.** El orbe grande siempre significa «tarea nueva». La corrección tiene su propio botón y su propio modo: ahí, una frase que no se entiende solo muestra «Oí «…» y no supe qué corregir» y la propuesta queda igual. Un «sí» suelto **no guarda** (el micrófono puede oír un «sí» ajeno); hay que decir «guárdalo» o tocar el botón.
- **Una corrección nunca deja un estado a medias.** Si al cambiar de día la hora del aviso ya pasó, lo dice y no cambia nada.
- **La app no habla.** El dueño lo pidió así («que solo me escuche»); no se agregó síntesis de voz.

### Respaldo

- **Qué es.** Un archivo de texto (`.axiom`) con una cabecera legible (formato, versión, fecha, parámetros) y todo lo demás cifrado: tablas `meta`, `ficha`, `lectura`, `historial`, `aviso` y `ajuste`.
- **Cifrado.** Contraseña → llave con **scrypt** (N = 32,768, r = 8, p = 1, sal de 16 bytes al azar) → **AES-256-GCM** (nonce de 12 bytes al azar). La cabecera va sellada junto con el contenido: cambiar la fecha o los parámetros hace que no abra. Formato documentado en `nucleo/cofre.ts`; la prueba M162 lo abre con `node:crypto` sin usar código de AXIOM, para que el respaldo no dependa de que esta app exista.
- **Por qué esas piezas.** `@noble/hashes` y `@noble/ciphers` son JavaScript puro (sin código nativo, sin red), auditadas, y dan el mismo resultado en el teléfono, en la vista previa y en las pruebas. PBKDF2 se descartó: en modo lento tardaba 9.7 s por 3.4 s de scrypt, protegiendo menos.
- **Crear.** Cifra → vuelve a abrir con la misma contraseña y compara → pide carpeta → escribe → vuelve a leer el archivo y compara. Solo entonces dice «Guardado y comprobado» y anota la fecha. Si no se elige carpeta, lo dice claro: «El respaldo todavía no existe fuera de la app».
- **Restaurar.** Lee la cabecera (muestra de cuándo es) → contraseña → abre → valida la forma → muestra «en el respaldo» contra «en este teléfono» → reemplaza en **una sola transacción** (si una fila no cuadra, no cambia nada) → queda un renglón «Se restauró un respaldo» en el historial → el mensaje con **Deshacer** no se retira solo.
- **Qué no viaja.** El borrador a medio escribir, el calendario elegido y la fecha del último respaldo son de cada teléfono.
- **Avisos.** Al restaurar, ningún aviso figura como «programado»: vuelven a «por programar» y `conciliar` los encarga al teléfono nuevo. Los que ya pasaron quedan como vencidos.
- **Sin permisos nuevos.** El selector de carpetas y de archivos es del sistema (`expo-file-system`, que ya venía con Expo); el manifiesto no cambia.
- **Recordatorio discreto.** Solo en Ajustes, y solo si hay 5 o más cosas guardadas y no hay respaldo o tiene más de 30 días.

### Cómo se lleva el respaldo a la PC (para el dueño)

1. En el teléfono: **Ajustes → Respaldo en un archivo cifrado**. Escribe una contraseña dos veces y toca **Crear archivo cifrado**.
2. El teléfono abre su selector de carpetas. Elige, por ejemplo, **Descargas** (o crea una carpeta «AXIOM») y acepta.
3. Conecta el teléfono a la PC con el cable. En el teléfono, en el aviso de USB, elige **Transferir archivos**.
4. En la PC abre **Este equipo → tu teléfono → Almacenamiento interno → Descargas** y copia el archivo `axiom-respaldo-….axiom` a una carpeta de la PC.
5. Apunta la contraseña en papel o en tu gestor de contraseñas. Sin ella el archivo no se puede abrir.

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
24. **La gramática crece sin dejar de preguntar** (0.5.0): cada forma nueva de decir un día o una hora tiene su prueba, y lo que admite dos lecturas se pregunta con las dos opciones a la vista.
25. **Corregir con voz es un modo explícito**, con su botón. Así una frase cualquiera nunca destruye una propuesta ni se guarda como tarea por accidente, y un «sí» suelto no confirma.
26. **Sin voz de respuesta.** El dueño pidió que la app solo escuche.
27. **Respaldo = archivo cifrado que el dueño mueve a mano.** Cumple «sin cuenta, sin nube, sin conexiones externas» y resuelve el riesgo más grave que quedaba (perder todo con el teléfono). No hay respaldo automático: necesitaría un lugar fijo donde escribir, y eso es una decisión del dueño.
28. **Restaurar reemplaza, no mezcla.** Mezclar dos historias exigiría decidir qué versión de cada pendiente gana; reemplazar es comprobable y se puede deshacer.
29. **El respaldo es la segunda vía de escritura que no pasa por `ejecutar()`**, igual que en el escritorio (regla del proyecto: «operaciones, programador o respaldos»). Vive en `datos/respaldo.ts`, valida todo antes de confirmar y deja su renglón en el historial.
30. **Formato de respaldo con versión.** Hoy solo se acepta la estructura 2. Cuando exista la 3, `datos/respaldo.ts` debe aprender a subir un respaldo de la 2 antes de publicarse (la prueba M171 lo recuerda).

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
- 0.5.0: `nucleo/correccion.ts`, `nucleo/cofre.ts`, `datos/respaldo.ts`, `nativo/archivos.ts` y `archivos.web.ts`, `pantallas/Respaldo.tsx`, `pruebas/gramatica.test.mjs`, `pruebas/respaldo.test.mjs`, `evidencia/resultados-0.5.0.txt`; `nucleo/entender.ts` reescrito en su parte de fechas y horas; dependencias `@noble/hashes` 2.5.1 y `@noble/ciphers` 2.5.0 (JavaScript puro) y `expo-file-system` declarada (ya venía con Expo)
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
| Base sin cifrar dentro del teléfono | Conocido. El respaldo sí va cifrado (0.5.0); la base del teléfono la protege el bloqueo del propio teléfono. |
| El respaldo es manual | Si el dueño no lo hace, no existe. Ajustes lo recuerda a los 30 días. Respaldo automático: pendiente de decidir dónde escribiría. |
| Selector de carpetas y archivos de Android (`expo-file-system`) | **Sin probar en teléfono.** Es la parte del respaldo con más riesgo: nombres de archivo, permisos de la carpeta elegida y lectura de vuelta pueden portarse distinto en un Honor. Si falla, la app dice «No se pudo escribir ahí» y los datos siguen intactos. |
| Tiempo de cifrado en el teléfono | Sin medir. Estimado 1 a 4 s; hay barra de avance. Si en el Honor pasa de 8 s, bajar N a 16,384 en `nucleo/cofre.ts` (los respaldos viejos siguen abriendo: el costo va escrito en cada archivo). |
| Contraseña olvidada | Sin remedio, a propósito. La pantalla lo advierte antes de crear. |
| La gramática no entiende repeticiones ni fechas vagas («cada lunes», «el fin de semana», «en abril», «pasado mañana en la tarde» sin hora) | Van a revisión con un mensaje que dice qué decir; no se guardan mal. Las repeticiones llegan con los hábitos (mejora 7). |
| El reconocedor de voz real escribe los números y las horas a su manera («5:00 p. m.», «17 h», «las cinco») | Se cubrieron las formas conocidas, pero **nadie ha visto qué escribe el dictado de un Honor**. Lo primero a revisar con el APK. |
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
4. Después: las mejoras de la sección 10 en el orden que diga el dueño. Las que no necesitan teléfono para construirse y probarse aquí: 4 (pendientes de días anteriores), 5 (duración), 7 (hábitos), 8 (metas con hora) y 9 (cierre del día). Las que sí lo necesitan: 1 (alarmas confiables en Honor) y 6 (widget).

Antes de cerrar cualquier cambio: `npm run revisar`, `npm run simular`, `npm run previa && npm run pantallas && npm run mono`, punto de Git y este archivo actualizado.

## 9. Diez preguntas para el dueño (28-dic-2026)

1. ¿Autorizas que GitHub compile el APK de prueba (compilación remota)? Sigue siendo lo que más frena: sin APK no se prueban el micrófono, los avisos, el respaldo real ni el widget.
2. De tu Honor: ¿qué modelo es y qué versión de Android o MagicOS tiene (Ajustes → Acerca del teléfono)? ¿Tiene los servicios de Google (Play Store)?
3. ¿Con qué orden seguimos? Mi propuesta: hábitos (7) → cierre del día (9) → duración (5) → días anteriores (4) → metas con hora (8).
4. Hábitos «4 o 5 días a la semana»: ¿la semana cumple con 4 y el quinto es extra, o quieres ver «4 de 5»?
5. «Leer 30 minutos o 10 hojas»: ¿se marca como hecho con cualquiera de las dos, o quieres anotar cuántas hojas para que sume a una meta de lectura?
6. «Ir al trabajo» y «comer saludable»: ¿son de lunes a viernes, o todos los días? ¿Comer saludable es un sí o no al final del día?
7. Cierre del día a las 9:30 pm: ¿quieres un aviso a esa hora que diga «cierra tu día», o prefieres abrirlo tú?
8. La duración de una tarea, ¿para qué la quieres primero: ver cuánto suma tu día, o que la agenda te diga si te alcanza el tiempo libre?
9. El respaldo: ¿te basta hacerlo a mano cuando Ajustes te lo recuerde (cada 30 días), o prefieres otro plazo (7 o 15 días)?
10. Paleta: ¿se queda «Agave» (la actual), o quieres ver «Salvia» u «Obsidiana» en la vista previa antes de decidir?

## 10. Lo que el dueño contestó y cómo queda especificada cada mejora (28-dic-2026)

Lista de diez mejoras entregada el 28-dic-2026 tras investigar las mejores apps del ramo. Hechas: **2** y **3** (versión 0.5.0). Las demás **no están construidas**; esto es su especificación de partida.

| # | Mejora | Lo que dijo el dueño | Cómo queda especificado |
|---|---|---|---|
| 1 | Alarmas que sí suenan | Su teléfono es **Honor** | Honor (MagicOS) cierra apps en segundo plano con mucha agresividad. Pantalla «Que tus avisos sí suenen» con los pasos de Honor: inicio de apps en manual (inicio automático, inicio secundario y ejecución en segundo plano), sin optimización de batería, permiso de alarmas exactas, y una **prueba de aviso a 1 minuto con la app cerrada**. Necesita APK y el teléfono. |
| 2 | Respaldo | **Sí, a una PC** | **Hecho en 0.5.0**: archivo cifrado que se copia por cable. |
| 3 | Voz que conversa | **«Que solo me escuche»** | **Hecho en 0.5.0**, sin voz de respuesta. |
| 4 | Pendientes que se acumulan | **Unos 10 por día** | Con 10 al día, «De días anteriores» crece rápido. Repaso de un toque por pendiente (hoy / mañana / elegir día / ya no), nunca movimiento automático; tope visible («llevas 3 días con esto»). |
| 5 | Duración | **Sí, opcional** | Campo opcional «duración» (minutos) por ficha; por voz «de 30 minutos», «de una hora». Hoy suma lo planeado y lo compara con el tiempo libre de la agenda. Requiere migración 3 (estructura de datos) y subir respaldos de la 2. |
| 6 | Widget | **Dictar y ver lo de hoy: los dos «sumamente importantes»** | Dos widgets de Android: botón de dictado (abre directo escuchando) y lista de hoy con «lo que sigue». Necesita código nativo, APK y teléfono. |
| 7 | Hábitos | Gym 4–5 días/semana · piano 3 veces/semana · leer 30 min o 10 hojas diario · ir al trabajo · comer saludable | Un hábito es un compromiso con **frecuencia** (diario, N veces por semana, o un rango 4–5) y, opcional, una medida (minutos u hojas). La semana se muestra como «3 de 4», sin rachas que castiguen. Cada cumplimiento es un registro con historial, igual que una ficha. Aquí entran las repeticiones de la gramática («cada lunes»). |
| 8 | Metas con hora | **Pueden tener una hora aproximada** | La meta admite una hora sugerida para su siguiente paso («leer a las 9 de la noche»): se propone, no se impone, y el aviso se pide aparte. |
| 9 | Cierre e inicio del día | **Cierra 9:30–10 pm; empieza 8:30 am** | Resumen de la mañana a las 8:30 (qué hay hoy, qué viene de antes) y cierre a las 21:30 (qué se hizo, qué pasa a mañana **solo si él lo decide**). Horas ajustables. |
| 10 | Vibración al completar | **No** | No se agrega. |
