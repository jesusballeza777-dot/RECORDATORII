# Auditoría de la fase F05

Fecha: 24 de diciembre de 2026. Fase revisada: **F05 · Rendimiento y tiempo** (historias H05.1 a H05.5).

Este documento dice, en simple, qué se revisó al terminar la fase, qué se encontró, qué se corrigió y qué sigue sin comprobarse. Todo se hizo con datos ficticios.

## En una mirada

| | |
|---|---|
| Quién revisó | Un revisor independiente (otra sesión, sin ver mis conclusiones) leyó todo el código de F05 y escribió sus propias pruebas. Yo revisé aparte las reglas del proyecto |
| Qué encontró | **8 observaciones**: ninguna grave, 2 medias y 6 menores (7 del revisor y 1 mía) |
| Qué se hizo | Las 8 se corrigieron y las 8 tienen prueba automática |
| Reglas del proyecto | Sin faltas: ninguna escritura fuera de las operaciones, nada de `any`, fechas solo por su módulo, sin dependencias nuevas, la migración 009 no se tocó |
| Lo que NO está comprobado | Nada de Windows real: nadie ha instalado el programa en una PC. Ver el apartado 5 |

```mermaid
flowchart LR
    A["🔍 Revisor<br/>8 observaciones"] --> B["🛠️ 8 correcciones"]
    B --> C["🧪 9 pruebas nuevas<br/>T144 a T152"]
    C --> D["🔁 Todo otra vez<br/>pruebas, recorridos<br/>y simulaciones"]
    D --> E["✅ Puerta de salida<br/>de F05"]
```

## 1. Lo que se encontró y cómo quedó

| # | Qué pasaba | Gravedad | Cómo quedó | Prueba que lo cuida |
|---|---|---|---|---|
| 1 | La pantalla de Rendimiento se iba haciendo **lenta con los meses**. Para la cifra «Sin control» el programa repasaba todos los avisos guardados una vez por cada pendiente abierto, y los avisos nunca se borran. Con 3 000 pendientes abiertos y 60 000 avisos tardaba casi 10 segundos aquí | Media | Los avisos se cuentan en una sola pasada. Con ese mismo volumen ahora tarda décimas de segundo | T145 |
| 2 | Un **rato de madrugada se contaba dos veces**. Si un tramo empezaba el lunes a las 23:30 y terminaba el martes a las 00:45, y el martes anotabas otro de 00:30 a 01:00, la semana sumaba 105 minutos cuando lo trabajado eran 90. Además ninguno de los dos se marcaba «Se encima» | Media | Ese rato cuenta una sola vez, en el día en que empezó el primer tramo. Los dos tramos se marcan y la pantalla dice con qué día se enciman | T146, T152 |
| 3 | **6 de 11 salía 54.6 %** y a mano da 54.5 %. El programa redondeaba dos veces | Menor | Se redondea una sola vez, igual que ya se hacía en Crédito. Las cifras de siempre (33.3 %, 66.7 %, 50.0 %) se ven igual | T147 |
| 4 | Si iniciabas un reloj y, **en el mismo minuto**, otro (por equivocarte de pendiente), quedaban dos tramos encimados un minuto y un aviso ámbar permanente | Menor | El segundo reloj empieza donde termina el primero. Nada se encima | T148 |
| 5 | A un tramo que pasaba de la medianoche **no se le podía corregir** la categoría ni la nota: decía «La hora de fin debe ser después de la de inicio» sin haber tocado las horas, y la única salida era recortarlo | Menor | Se corrige tal cual y conserva su duración | T149, T152 |
| 6 | Un **reloj olvidado** varios días inflaba su día (un lunes de 49 horas) y aplastaba la gráfica de la semana. Y al completar un pendiente con el reloj corriendo, el reloj seguía sumándole tiempo | Menor | El reloj que corre cuenta como máximo 16 horas (su tope) y sigue avisando hasta que digas a qué hora terminó. Al completar o cancelar un pendiente, su reloj se detiene solo y el historial lo dice | T150, T152 |
| 7 | **No se podía anotar un tramo que terminara a la medianoche** (22:00 a 00:00) | Menor | Escribir 00:00 en «A» significa la medianoche en que termina ese día | T151, T152 |
| 8 | Un rechazo del programa (cuando ya existe una copia de seguridad con el mismo nombre al actualizar la base) no tenía texto propio: solo habría dicho «Algo falló» | Menor | Ya tiene su texto, y una prueba nueva exige que **todos** los rechazos lo tengan | T144 |

Así se ve la corrección 2. Es martes: de los 30 minutos anotados en la madrugada, 15 ya se habían contado el lunes.

![El martes avisa que un tramo se encima con otro que empezó el día anterior y cuenta ese rato una sola vez](imagenes/auditoria-f05-madrugada.png)

Las ocho pruebas de operaciones se ejecutaron también contra el código **de antes** de corregir: fallan las ocho. Así se sabe que sí vigilan lo que dicen.

Además de las correcciones, las simulaciones ahora vigilan cuatro cosas nuevas en cada paso: que el tiempo de un día no vuelva a contar lo que ya cubrió un tramo del día anterior, que ningún reloj siga corriendo en un pendiente cerrado (salvo el olvidado), que un reloj iniciado justo después de otro no se encime, y que lo que avisa una orden al guardar («se encima») sea lo mismo que enseña la pantalla de ese día. También aprendieron a encimar tramos a propósito, incluso pasando la medianoche.

## 2. La puerta de salida de F05

El documento pide: **«T18 aprobada y diez cifras reproducidas a mano. No incluye calificación global ni comparación entre personas.»**

```mermaid
flowchart LR
    S["📅 Una semana<br/>de Compras<br/>(ficticia)"] --> M["✍️ Diez cifras<br/>a mano"]
    S --> P["💻 Las mismas diez<br/>en el programa"]
    M --> C{"¿Coinciden?"}
    P --> C
    C --> OK["✅ Las diez,<br/>con datos y sin datos"]
```

| Lo que pide | ¿Se cumple? | Dónde se comprueba |
|---|---|---|
| T18: sin compromisos en el periodo, los indicadores dicen «Sin datos» y no 0 % | Sí, en operaciones y en el programa abierto | T18 (dos niveles) |
| Diez cifras reproducidas a mano | Sí: 33.3 %, 50.0 %, 50.0 %, 33.3 %, 66.7 %, 1 de 4, 2 días detenida, 180 min reales, 30 min más y 88 puntos. La cuenta está en `docs/CASOS-F05.md`, sección 10 | T140 (operaciones), T143 (programa) |
| Las mismas diez sin datos | Sí: «Sin datos», «Sin registro», «Sin comparación», «Sin calificar» | T141, T142 (programa) |
| Cada cifra abre las fichas que la forman (H05.1) | Sí | T118, T143 |
| El avance de proveedores usa el historial y no pide captura extra (H05.2) | Sí | T119 a T124 |
| Los traslapes se detectan y no se suman dos veces (H05.3) | Sí; la auditoría encontró un caso que faltaba (el de madrugada) y quedó corregido | T125 a T132, T146 |
| El puntaje viene apagado y, con datos faltantes, usa el orden por fecha (H05.4) | Sí | T133 a T139 |
| Todos los casos a mano coinciden, incluido «sin datos» (H05.5) | Sí; la tabla de comparación está al final de `docs/CASOS-F05.md` | T109 a T143 |
| No incluye calificación global ni comparación entre personas | Cierto: no se construyó ninguna | Lectura del código, del revisor y mía |
| Todas las pruebas de F01 a F04 siguen aprobadas | Sí, en Linux | Ver el apartado 3 |

## 3. Lo que se ejecutó al final

Todo en Linux, después de la última corrección:

| Qué | Resultado |
|---|---|
| `npm run revisar` (tipos, pruebas y compilación) | Aprobado: **614 de 614** pruebas, en 84 archivos |
| Recorridos sobre el programa abierto | **162 de 162**, tres vueltas seguidas (5.7, 5.7 y 5.4 minutos) |
| Simulaciones largas (historias al azar con candados en cada paso) | Con el código ya corregido: **80 historias de 400 acciones** (semillas 22401 a 22480): 19 926 operaciones guardadas y 13 851 rechazadas, sin faltas; ahí hubo 85 días con tramos encimados, 6 encimados con otro día, 28 tramos hasta la medianoche y 4 relojes seguidos en el mismo minuto. Y 40 de 300 (semillas 22301 a 22340) y 60 de 300 (22201 a 22260), sin faltas del programa. Antes de corregir: 80 de 400 (semillas 22001 a 22020 y 22041 a 22100), sin faltas |
| Las 8 pruebas nuevas de operaciones contra el código de **antes** de corregir | Fallan las 8 (así se sabe que sí vigilan lo que dicen) |
| Pruebas en Windows (GitHub) | El punto anterior (H05.5) pasó completo: 606 de 606 pruebas, 161 de 161 recorridos, instalador generado y prueba de instalar, actualizar y desinstalar. El resultado de este punto se anota en `ESTADO.md` cuando GitHub termine |

## 4. Lo que falló por el camino

- **Una tanda de simulaciones largas se cortó por tiempo.** De 100 historias de 400 acciones (semillas 22001 a 22100), 80 terminaron sin faltas y 20 (22021 a 22040) se cortaron al llegar al límite de 5 minutos de la prueba, porque la máquina estaba ocupada con el revisor al mismo tiempo. No fue un error del programa. Las 20 se repitieron solas, ya con el código corregido: 5 010 operaciones guardadas y 3 421 rechazadas, sin faltas.
- **Una comprobación del simulador dejó de cumplirse después de corregir.** El simulador exige que en sus historias aparezcan «tramos encimados». Antes salían casi siempre de dos relojes iniciados en el mismo minuto, que es justo el defecto 4. Al corregirlo ya no aparecían. Se enseñó al simulador a encimar tramos a propósito.
- **Cinco pruebas de indicadores** esperaban «6667» para dos tercios (el redondeo anterior). Se actualizaron a la regla nueva (6666, que en pantalla sigue siendo 66.7 %).
- **Mi primer caso para la prueba T145** usaba pendientes recién capturados, que van aparte de «Sin control». Era error mío al escribirlo, no del programa.

## 5. Lo que sigue sin comprobarse

- **Windows de verdad.** Nadie ha instalado AXIOM en una PC. Los pasos de F05 están en `pruebas/manual-windows.md` (secciones H05.1 a H05.4, «Puerta de salida de F05» y «Auditoría de F05»).
- **El piloto.** F05 se construyó **sin esperar el piloto** porque lo pediste así. Los indicadores solo dicen algo cuando hay semanas reales de uso; con datos ficticios solo se comprueba que la cuenta está bien hecha.
- **La rapidez en tu PC.** La corrección 1 se midió aquí con datos inventados. En tu máquina solo se sabrá con el uso.
- **Mis lecturas del documento.** Qué entra en cada indicador, en qué día cuenta un tramo que pasa de la medianoche y cuándo se detiene solo un reloj son decisiones mías donde el documento no da detalle. Están en `ESTADO.md` (L294 a L330) y en las preguntas de abajo.
- **El informe con corte que «no se reescribe»** (apartado 15.3) queda para F06, que es la fase de informes.

## 6. Qué sigue

1. **F06 (proyecciones e informes).** Su instrucción pide proponer un cambio a la base y esperar tu visto bueno, y necesita dos dependencias nuevas (para exportar PDF y Excel). Como pediste continuar con todas las fases y agregar lo que haga falta, lo haré igual que en F04 y F05: dejo la propuesta escrita, con qué se construye y cómo se deshace, y sigo.
2. **F07 (asistente con IA)** y **F08 (conexiones)** no las empiezo: el documento exige tu autorización por escrito y el permiso de la empresa.
3. **F09** está «en reserva».

## 7. Diez preguntas para ti

1. Un rato trabajado de madrugada cuenta en el día en que empezó el tramo (el lunes, si empezaste el lunes a las 23:30). ¿Así lo piensas tú, o para ti ese trabajo ya es «del martes»?
2. Al completar o cancelar un pendiente, su reloj se detiene solo. ¿Te sirve, o a veces sigues trabajando en él después de marcarlo como completado?
3. El reloj olvidado cuenta 16 horas como máximo mientras no lo arregles. ¿Preferirías que no contara nada hasta que digas a qué hora terminaste?
4. ¿Con qué frecuencia trabajas pasada la medianoche? Si es casi nunca, estos casos te tocarán poco; si es seguido, dime y lo hago más visible.
5. Los porcentajes se muestran con un decimal (54.5 %). ¿Te basta, o prefieres números enteros (55 %)?
6. ¿Cuántos pendientes abiertos crees que llegarás a tener a la vez: decenas, cientos o miles? Con eso sé qué tan lejos probar la rapidez.
7. De los seis indicadores, ¿cuál mirarías cada lunes y cuál crees que no vas a usar?
8. «Sin control» cuenta los pendientes clasificados que no tienen siguiente acción, revisión ni aviso. ¿Esa es tu idea de «se me puede olvidar»?
9. ¿Vas a usar el reloj mientras trabajas, o prefieres anotar los tramos al final del día?
10. Antes de F06: ¿qué informe entregas hoy cada mes, a quién, y en qué formato (PDF, Excel, correo)?
