# Auditoría de la fase F03

Fecha: 23 de diciembre de 2026. Fase revisada: **F03 · 360, agenda, cierre del día y crédito** (historias H03.1 a H03.10).

Este documento dice, en simple, qué se revisó al terminar la fase, qué se encontró, qué se corrigió y qué sigue sin comprobarse. Todo se hizo con datos ficticios.

## En una mirada

| | |
|---|---|
| Quién revisó | Un revisor independiente (otra sesión, sin ver mis conclusiones) leyó todo el código de F03 y los dos documentos nuevos |
| Qué encontró | **13 observaciones**: 1 grave, 4 medias y 8 menores |
| Qué se hizo | Las 13 se atendieron: 12 con corrección y prueba nueva, 1 con una herramienta nueva (`npm run demo`) |
| Reglas del proyecto | Sin faltas: ninguna escritura fuera de las operaciones, nada de `any`, dinero en centavos, fechas solo por su módulo |
| Lo que NO está comprobado | Nada de Windows real: nadie ha instalado el programa en una PC. Ver el apartado 5 |

## 1. Lo que se encontró y cómo quedó

| # | Qué pasaba | Gravedad | Cómo quedó | Prueba que lo cuida |
|---|---|---|---|---|
| 1 | El piloto contaba como «aviso duplicado» pedir lo mismo a dos personas a la misma hora. Con los propios datos de ejemplo habría dicho «No cumple» sin motivo | Grave | Ahora solo cuenta dos avisos por lo mismo: misma ficha, misma persona y misma hora | PL12 |
| 2 | Un seguimiento que se te pasó el lunes dejaba de contar si el martes lo posponías | Media | Se guarda la primera vez que salió cada aviso; lo que hagas después no borra la omisión | PL11 |
| 3 | Al marcar un día como inhábil, las tareas de rutina ya creadas se quedaban en la fecha vieja | Media | Se mueven solas según la regla de la rutina; si regresas el día, regresan | RU16 |
| 4 | Una prueba decía en su nombre que revisaba los duplicados y no lo hacía | Media | Ahora sí provoca un duplicado y comprueba que se detecta | PL12 |
| 5 | Si dejabas el cierre del día a medias, al día siguiente ya no había cómo terminarlo | Media | El cierre de hoy te avisa y un botón te lleva a terminarlo | CD12, CD14 |
| 6 | Si AXIOM se cerraba justo al guardar una captura, al reabrir se podía crear la misma tarea dos veces | Menor | El reintento responde la misma tarea | PL09 |
| 7 | Se podían cambiar los «resultados del día» después de cerrar el día | Menor | Un día cerrado ya no se cambia | CD13 |
| 8 | Al cerrar un día atrasado se podía mandar una tarea a un día que también ya pasó | Menor | Solo de hoy en adelante | CD13, CD14 |
| 9 | En un caso raro el porcentaje de crédito se veía una décima arriba (43.0 % en vez de 42.9 %) | Menor | El número que ves es el redondeo del valor real | CR12 |
| 10 | Una tarea con un bloque hoy y otro el viernes contaba su tiempo dos veces | Menor | Se cuenta una sola vez | AG19, AG20 |
| 11 | Cuatro textos de la pantalla «Piloto» confundían (por ejemplo «Jornada 0 de 10») | Menor | Corregidos: «Empieza el lunes 11», «En curso», «Elige el día en que empiezas.» | PL17 |
| 12 | La guía del piloto describía la demostración con dos frases que no coincidían con lo que pasa | Menor | Frases corregidas en `docs/PILOTO.md` | Lectura contra SM03 y PL15 |
| 13 | Los datos de ejemplo solo existían dentro de las pruebas: no había cómo verlos en pantalla | Menor | `npm run demo` abre AXIOM con esos datos en una carpeta aparte | PL16 |

Así se ve la corrección 5 (retomar un cierre a medias):

![El cierre de hoy avisa de un cierre que quedó a medias](imagenes/auditoria-f03-cierre-a-medias.png)

## 2. La puerta de salida de F03

El documento pide cinco cosas para dar la fase por terminada.

| Lo que pide | ¿Se cumple? | Dónde se comprueba |
|---|---|---|
| Un día con 360 minutos planeados y 300 disponibles se ordena y se cierra | Sí, en automático | SM03 (reglas) y PL15 (en el programa abierto) |
| El ejemplo de crédito da 42.0 % y 79.3 % | Sí, en automático | T31 en tres niveles y SM02 |
| Una tarea del 360 no se cierra sin folio | Sí, en automático | T29 |
| La lista del apartado 17.1 está entregada a Francisco | **Entregada, falta que la leas** | `docs/PILOTO.md`, apartado 1, y la pantalla «Piloto» |
| Las pruebas de F01 y F02 siguen aprobadas | Sí, en Linux | Ver el apartado 3 |

Las siete pruebas obligatorias de la fase (T03, T12, T17, T24, T29, T31 y T32) existen y pasan.

## 3. Lo que se ejecutó al final

Todo en Linux, después de la última corrección:

| Qué | Resultado |
|---|---|
| `npm run revisar` (tipos, pruebas y compilación) | Aprobado: **518 de 518** pruebas |
| Recorridos sobre el programa abierto | **144 de 144**, tres vueltas seguidas |
| Simulaciones largas (historias al azar con candados en cada paso) | **60 historias de 300 acciones** sin faltas |
| Simulaciones con semillas nuevas | **120 historias de 400 acciones** (semillas 9001 a 9120) y 30 de 300 (semillas 7001 a 7030), sin faltas |
| Pruebas en Windows (GitHub) | **518 de 518** pruebas y **144 de 144** recorridos; el instalador se generó y la prueba de instalar, actualizar y desinstalar pasó |

En la corrida más larga se guardaron 26 437 operaciones y se rechazaron 19 305 (cada rechazo con su texto en español), en 8 616 días simulados con 487 reinicios del programa. El piloto se revisa con una cuenta aparte: 633 cambios, 1 854 capturas medidas y 324 seguimientos omitidos contados, sin una sola diferencia.

## 4. Lo que falló por el camino

- **Pruebas de Windows en GitHub.** En los puntos de H03.8 y H03.9 falló un recorrido (T31: el atajo `Alt + C` no abrió «Crédito»). Las otras 138 pasaron. La causa más probable es de la prueba: pulsaba el atajo antes de que la pantalla terminara de dibujarse. Se corrigió la prueba y ahora GitHub guarda la pantalla cuando algo falla. En el punto de H03.10 GitHub pasó completo (una corrida), incluido T31.
- **Primera versión de varias pruebas nuevas.** Fallaron por errores míos al escribirlas (por ejemplo, esperar un renglón de historial de más). Se corrigieron y se volvieron a ejecutar; no eran fallas del programa.

## 5. Lo que sigue sin comprobarse

- **Windows de verdad.** Nadie ha instalado AXIOM en una PC. El aviso de Windows, el inicio con la sesión, el ícono junto al reloj y el atajo global solo se han probado en GitHub con un Windows de laboratorio, no en tu equipo. Los pasos están en `pruebas/manual-windows.md`.
- **El piloto.** Son diez días de trabajo usando AXIOM; solo tú puedes hacerlo. Antes hay que cumplir los siete puntos de `docs/PILOTO.md`.
- **Las definiciones del piloto.** «Seguimiento omitido» y «aviso duplicado» son una propuesta mía: el documento da la meta, no la fórmula.
- **Si Windows te enseña dos veces el mismo globo.** AXIOM revisa lo que tiene guardado; lo que aparece en tu pantalla solo lo ves tú. Por eso el registro en papel tiene esa columna.

## 6. Qué sigue

El documento pone tres candados después de F03, y los respeto:

1. **F04 (plan y proyectos)** empieza con los resultados del piloto. Su instrucción dice: «Si el piloto no se hizo o pidió simplificar, detente y dime qué recomiendas», y pide que apruebes su cambio a la base antes de aplicarlo.
2. **F07 (asistente con IA)** y **F08 (conexiones)** necesitan tu autorización por escrito y el permiso de la empresa.
3. **F09** está «en reserva».

Mi recomendación está en el mensaje que acompaña a este documento.

## 7. Diez preguntas para ti

1. ¿Te parece bien que un seguimiento cuente como «omitido» si el día que salió el aviso no lo atendiste, no lo pospusiste y no tocaste la tarea? ¿O posponerlo al día siguiente debería «perdonarlo»?
2. Cuando marcas un día como inhábil, la tarea de una rutina diaria de ese día se **cancela** (queda en Archivo). ¿Prefieres eso o que se quede a la vista para que tú decidas?
3. El aviso de «cierre a medias» se muestra durante 7 días. ¿Es mucho, poco, o debería quedarse hasta que lo termines o lo descartes?
4. ¿Quieres un botón «Descartar» para un cierre a medias que ya no te interesa terminar?
5. Después de cerrar el día ya no se pueden cambiar sus resultados. ¿Te ha pasado querer corregirlos después? Si sí, ¿debería poder reabrirse el cierre?
6. ¿Quién va a correr `npm run demo`? Si la respuesta es «nadie», puedo incluir un botón «Ver demostración» dentro del programa instalado, que abra los datos de ejemplo sin tocar los tuyos.
7. Para el piloto, ¿qué día piensas empezar y en qué PC? Eso decide qué pruebas de Windows urge hacer primero.
8. De los siete puntos previos al piloto, ¿cuál crees que va a tardar más (autorización, cifrado del disco, respaldo externo)?
9. ¿Quieres que mientras haces el piloto prepare la **propuesta** de F04 (sin construir nada) para que la revises con calma?
10. ¿Hay algo que hayas visto en las imágenes o en los documentos que no se entienda o que cambiarías antes de usarlo diez días?
