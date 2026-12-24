# Propuesta de la fase F05

Fase: **F05 · Rendimiento y tiempo** (apartados 15.3, 15.4 y 16.8 del documento).
Para qué sirve, en una frase: **ver con números cómo va el trabajo, sin capturar nada extra**.

Este documento explica, en simple, qué se va a construir, qué cambia en la base de datos, por qué se empieza sin esperar tu visto bueno y cómo se deshace si no te convence. Todo con datos ficticios.

## 1. La idea en un dibujo

Hasta hoy AXIOM guarda todo lo que pasa. Con F05 lo **cuenta** y te lo enseña.

```mermaid
flowchart LR
    H["📚 Lo que ya está guardado<br/>fichas, promesas, entregas,<br/>revisiones, etapas"] --> I["📊 Seis indicadores<br/>por semana y por mes"]
    H --> P["🏭 Avance de proveedores<br/>por etapa y días detenidos"]
    T["⏱️ Reloj de trabajo<br/>iniciar · detener · corregir"] --> R["Planeado contra real"]
    V["⭐ Valoración opcional<br/>seis valores de 0 a 5"] --> O["Orden por puntaje<br/>(apagado al inicio)"]
    I --> F["Cada cifra abre<br/>sus fichas"]
```

Una pantalla nueva, **«Rendimiento»**, con tres pestañas: Indicadores, Proveedores y Tiempo.

## 2. Lo que se construye, historia por historia

| Historia | Qué verás | Cómo se sabe que quedó bien |
|---|---|---|
| H05.1 Indicadores | Seis tarjetas con su cifra, por semana o por mes | Cada cifra abre las fichas que la forman. Un periodo vacío dice «Sin datos», nunca 0 % |
| H05.2 Proveedores | Una tabla: cada proveedor, sus seis etapas y cuántos días lleva detenido en cada una | Sale del historial: no pide capturar nada |
| H05.3 Tiempo | Un reloj para iniciar y detener, y la forma de corregir un tramo | Si dos tramos se enciman, se avisa y no se suman dos veces |
| H05.4 Puntaje | Seis valores de 0 a 5 por ficha y un orden por puntos | Viene **apagado**. Si falta un valor dice «sin calificar» y usa el orden por fecha |
| H05.5 Casos a mano | Un documento con cada cálculo resuelto a mano | El programa da exactamente lo mismo, incluido «Sin datos» |

Puerta de salida: la prueba T18 («Sin datos», nunca 0 % ni error) y **diez cifras reproducidas a mano**.

Lo que **no** se construye, porque el documento lo prohíbe: una calificación global y la comparación entre personas.

## 3. Los seis indicadores, como los entendí

El documento da la fórmula en una línea. Donde hacía falta decidir un detalle, elegí lo más conservador y lo marco con ✍️ para que lo revises.

| Indicador | Qué cuenta arriba | Entre cuántas | Aparte |
|---|---|---|---|
| **Puntualidad interna** | Fichas completadas dentro de su límite **original** | Fichas cuyo límite original cayó en el periodo, también las abiertas | Canceladas |
| **Promesas cumplidas** | Primeras promesas cumplidas | Primeras promesas que vencían en el periodo | Renegociadas antes de vencer |
| **Aceptación a la primera** | Primeras entregas aceptadas | Primeras entregas revisadas en el periodo | — |
| **Seguimiento oportuno** | Revisiones atendidas el mismo día que tocaban | Revisiones que llegaron a su hora | Retiradas por entrega o cierre |
| **Sin control** | Fichas abiertas sin siguiente acción, sin revisión y sin aviso | Es un conteo | Bandeja, por antigüedad |
| **Arrastre** | Resultados del día que siguieron abiertos al terminar ese día | Resultados fijados | — |

✍️ **Lo que todavía no se decide no cuenta.** Si hoy es miércoles y una ficha vence el viernes, todavía no se sabe si será puntual. No entra a la cuenta: se muestra aparte como «todavía a tiempo». Al terminar el periodo el número es exactamente el del documento.

✍️ **Reprogramar una revisión el mismo día cuenta como atenderla.** Es la misma lectura que usé en el piloto para «seguimiento omitido».

✍️ **«Sin control» es una foto de hoy.** No se puede reconstruir cómo estaba hace un mes sin inventar; se muestra siempre con la fecha de hoy.

## 4. Qué cambia en la base de datos

Dos tablas nuevas. **Ninguna tabla anterior se toca.** Los indicadores no guardan nada: se calculan al abrirlos.

| Tabla nueva | Qué guarda | Candados |
|---|---|---|
| `registro_tiempo` | Un tramo de trabajo: día, inicio, fin, categoría y, si quieres, la ficha | Solo un reloj corre a la vez. Un tramo no se borra: se anula con su motivo. Lo anulado ya no cambia |
| `valoracion` | Los seis valores de 0 a 5 de una ficha y cuándo se pusieron | Valores solo de 0 a 5 o vacíos. No se borra |

✍️ **Categorías del tiempo.** El documento no las enumera. Propongo cuatro: **Trabajo**, **Reunión**, **Imprevisto** y **Otro**. Las dos primeras son las mismas que ya usa la Agenda, para poder comparar lo planeado contra lo real.

Detalle de numeración: el documento la llama «migración 005». En este proyecto es la **009**, porque los números 005 a 008 ya se usaron en F03 y F04.

## 5. Por qué se empieza sin esperar tu visto bueno

La instrucción del documento dice: *«propón la migración 005 para mi visto bueno»*. Tú pediste el 23 de diciembre de 2026 continuar con todas las fases sin detenerse, auditando cada una. Hago lo mismo que en F04:

| Lo que hice | Por qué |
|---|---|
| **Continúo con F05**, como pediste | Es tu instrucción más reciente y expresa |
| Dejo esta propuesta escrita **antes** de construir las pantallas | Para que puedas decir «no» o «cámbialo» con todo a la vista |
| Marco un punto de regreso (`antes-de-f05`) | Si decides no querer F05, se regresa ahí y no se pierde nada de F01 a F04 |
| Solo agrego tablas nuevas | Aunque F05 se quedara sin usar, lo que ya funciona sigue igual |

**Mi recomendación sincera** es la misma que en F04: esto se puede construir y probar aquí, pero no lo uses para trabajo real antes de hacer el piloto con F01 a F03. Además, los indicadores necesitan varias semanas de datos reales para decir algo.

## 6. Cómo se deshace

| Situación | Qué se hace |
|---|---|
| No has instalado nada con F05 | Se regresa el código al punto `antes-de-f05`. No hay nada más que hacer |
| Ya instalaste una versión con F05 | Al instalarla, AXIOM guardó sola una copia de tu base de antes (`axiom-antes-de-migrar-v8-…`). Se restaura esa copia con la versión anterior del programa |
| Quieres F05 pero con cambios | Una migración ya publicada no se edita. Los cambios van en una migración nueva, encima |

## 7. Lo probado y lo que falta

- **Probado en Linux:** una base con datos de F04 (20 pendientes, 6 proveedores, crédito, un objetivo con hitos, un proyecto, una decisión y un resumen) pasa a la versión nueva; antes se guarda una copia verificada; cada tabla anterior queda idéntica fila por fila; las dos tablas nuevas nacen vacías (prueba T107). Los candados de las tablas nuevas (prueba T108). Las 569 pruebas anteriores siguen pasando.
- **Falta:** todo lo visible (H05.1 a H05.5) y, como siempre, lo de Windows real.

## 8. Diez preguntas para ti

1. ¿Te parece bien que una ficha que vence el viernes no cuente en la puntualidad del miércoles, y se muestre aparte como «todavía a tiempo»?
2. Si el día que tocaba una revisión la reprogramas para después, ¿eso es «atenderla a tiempo» o debería contar como no atendida?
3. Una revisión que se retira porque cerraste la ficha tres días tarde no cuenta en contra (así lo dice el documento). ¿Quieres verlas aparte para que no se escondan?
4. ¿Las cuatro categorías de tiempo (Trabajo, Reunión, Imprevisto, Otro) te sirven, o en tu día hay otra que pese mucho (por ejemplo, llamadas o capturas en el 360)?
5. Si inicias el reloj en una ficha y ya había otro corriendo, AXIOM detendrá el anterior. ¿O prefieres que te pregunte?
6. Si olvidas detener el reloj y pasan muchas horas, ¿a partir de cuántas quieres que AXIOM te pida corregir la hora real? Propongo 16.
7. ¿Vas a medir todo tu día o solo el trabajo concentrado en fichas? Eso decide qué tan a la vista debe estar el reloj.
8. Del puntaje (impacto, urgencia, económico, riesgo, lo que libera, compromiso directivo): ¿crees que lo vas a usar, o lo dejamos apagado hasta que el piloto diga que hace falta?
9. De los seis indicadores, ¿cuál es el que tu jefe te pregunta más seguido?
10. ¿Prefieres ver los indicadores por semana o por mes cuando abras la pantalla?
