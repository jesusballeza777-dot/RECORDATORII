# Propuesta de la fase F04

Fase: **F04 · Plan, proyectos, decisiones y resumen semanal** (apartado 16.7 del documento).
Para qué sirve, en una frase: **conectar el trabajo de cada día con las tres metas del año**.

Este documento explica, en simple, qué se va a construir, qué cambia en la base de datos, por qué se empieza sin esperar el piloto y cómo se deshace si no te convence. Todo con datos ficticios.

## 1. La idea en un dibujo

Hoy AXIOM sabe qué tienes pendiente. Con F04 también sabrá **para qué** es cada pendiente.

```mermaid
flowchart TD
    O["🎯 Objetivo<br/>70 % de compras a crédito"] --> H1["Hito · Diagnóstico (20 %)"]
    O --> H2["Hito · Negociación (30 %)"]
    O --> H3["Hito · Firma (30 %)"]
    O --> H4["Hito · Implementación (20 %)"]
    O --> P["📁 Proyecto<br/>Crédito con proveedores de llantas"]
    H1 --> F1["Pendiente P-012<br/>Pedir requisitos de crédito"]
    P --> F1
    P --> F2["Pendiente P-015<br/>Comparar condiciones"]
    F1 --> E["📎 Evidencia<br/>la nota o referencia guardada"]
    D["⚖️ Decisión<br/>Probar tres meses con Llantas Muestra"] -.recuerda evaluarla.-> F3["Pendiente P-020<br/>Evaluar la decisión"]
    R["🗓️ Resumen semanal"] -.cada renglón abre.-> F2
```

La puerta de salida de la fase es exactamente ese camino: **partir de la meta del 70 % y llegar hasta la evidencia de un pendiente sin buscar a mano**.

## 2. Lo que se construye, historia por historia

| Historia | Qué vas a poder hacer | Cómo se comprueba |
|---|---|---|
| H04.1 | (Nada visible.) Se agregan las tablas nuevas a la base, con respaldo previo | Los datos anteriores quedan intactos, fila por fila |
| H04.2 | Escribir un **objetivo**: qué se mide, de dónde parte, a dónde debe llegar y para cuándo | El de crédito toma solo los números que ya anotas en «Crédito»: no se capturan dos veces |
| H04.3 | Partir un objetivo en **hitos** con peso | Con pesos 20, 30, 30 y 20, al aceptar solo el primero muestra 20 % |
| H04.4 | Crear un **proyecto** y ver sus pendientes en lista y en tablero | Un pendiente ligado por varios caminos cuenta una sola vez |
| H04.5 | Anotar una **decisión**: qué se decidió, por qué y cuándo revisar si funcionó | AXIOM te avisa ese día para evaluarla |
| H04.6 | Un **resumen semanal** que se arma solo y que puedes editar: logros, desvíos, bloqueos y decisiones que se necesitan | Cada renglón abre su pendiente. Editar el resumen no cambia tus datos |

Lo que **no** incluye (lo dice el documento): diagrama de Gantt, presentación automática, inteligencia artificial ni conexiones.

## 3. Qué cambia en la base de datos

Se agregan **siete tablas nuevas**. No se modifica ni se borra ninguna tabla ni ningún dato anterior.

| Tabla | Qué guarda | De dónde sale |
|---|---|---|
| `objetivo` | Nombre, razón, qué se mide, unidad, punto de partida, meta, fecha de corte y fuente | Apartado 13.4 |
| `hito` | A qué objetivo pertenece, nombre, fecha, peso y cuándo se aceptó | Apartado 13.4 |
| `proyecto` | Nombre, alcance, resultado esperado, inicio, fin y situación | Apartado 13.4 |
| `decision` | Problema, alternativas, decisión, razón, resultado esperado, fecha de evaluación y aprendizaje | Apartado 13.4 |
| `informe` | Tipo, periodo, corte, contenido y versión | Apartado 13.4 |
| `vinculo_plan` | Qué pendiente sirve a qué objetivo, hito o proyecto | **Agregada por mí**: sin ella no hay cómo ligar un pendiente a un proyecto |
| `lectura_objetivo` | El valor de un indicador en una fecha, cuando lo anotas a mano | **Agregada por mí**: para que corregir un número no borre el anterior |

Candados que la base cuida aunque el programa tuviera un error:

- Nada de esto se borra: objetivos, hitos, proyectos, vínculos, decisiones, lecturas e informes.
- Un informe y una lectura no se cambian: corregir agrega otra versión.
- Una decisión ya evaluada queda como registro y no se edita.
- Un hito aceptado no se quita.
- Pausar o cancelar un proyecto exige decir por qué.
- Solo puede haber un objetivo de crédito por año, y su meta vive en un solo lugar: la pantalla «Crédito».

Detalle de numeración: el documento la llama «migración 004». En este proyecto es la **008**, porque los números 004 a 007 ya se usaron en ajustes de F02 y F03.

## 4. Por qué se empieza sin esperar el piloto

La instrucción del documento para esta fase dice: *«Si el piloto no se hizo o pidió simplificar, detente y dime qué recomiendas. Propón la migración completa y espera mi visto bueno antes de aplicarla.»*

El piloto no se ha hecho: son diez días de trabajo tuyo con el programa instalado. Por otro lado, tú pediste el 23 de diciembre de 2026 continuar con todas las fases sin detenerse. Las dos cosas chocan, así que elegí esto:

| Lo que hice | Por qué |
|---|---|
| **Continúo con F04**, como pediste | Es tu instrucción más reciente y expresa |
| Dejo esta propuesta escrita **antes** de construir las pantallas | Para que puedas decir «no» o «cámbialo» con todo a la vista |
| Marco un punto de regreso (`antes-de-f04`) | Si decides no querer F04, se regresa a ese punto y no se pierde nada de F01 a F03 |
| No toco ninguna tabla anterior | Aunque F04 se quedara sin usar, lo que ya funciona sigue igual |

**Mi recomendación sincera:** F04 se puede construir y probar aquí, pero **no la instales para trabajo real antes de hacer el piloto con F01 a F03**. El piloto existe para saber si lo básico te sirve (capturar en 10 segundos, revisar la mañana en 5 minutos, que no se pierda nada). Si el piloto dijera «esto es demasiado», lo sensato sería simplificar antes de usar objetivos y proyectos. El riesgo de continuar es solo tiempo de construcción: tus datos no corren peligro.

## 5. Cómo se deshace

| Situación | Qué se hace |
|---|---|
| No has instalado nada con F04 | Se regresa el código al punto `antes-de-f04`. No hay nada más que hacer |
| Ya instalaste una versión con F04 | Al instalarla, AXIOM guardó solo una copia de tu base de antes (`axiom-antes-de-migrar-v7-…`). Se restaura esa copia con la versión anterior del programa |
| Quieres F04 pero con cambios | Una migración ya publicada no se edita (regla del proyecto). Los cambios van en una migración nueva, encima |

## 6. Lo probado y lo que falta (H04.1)

- **Probado en Linux:** la base con los datos de ejemplo (20 pendientes, 6 proveedores, crédito de enero a marzo) pasa a la versión nueva; antes se guarda una copia verificada; cada tabla anterior queda idéntica fila por fila; las tablas nuevas nacen vacías; el crédito se lee igual (prueba T48). Los candados de la lista anterior, uno por uno (T49). Una base que se quedó en F03 sigue funcionando (T50).
- **Falta:** todo lo visible (H04.2 a H04.6) y, como siempre, lo de Windows real.

## 7. Diez preguntas para ti

1. De las tres metas de 2027, solo la de crédito tiene número (70 %). ¿Qué número le pondrías a «Buenas negociaciones»? (por ejemplo: «12 contratos firmados» o «8 % de descuento promedio»)
2. ¿Y a «360 casi automático»? (por ejemplo: «10 tareas repetidas que dejo de hacer a mano»)
3. ¿De qué porcentaje de compras a crédito partes hoy, aproximadamente? Es el «punto de partida» del objetivo.
4. Cuando una meta se mide a mano, ¿cada cuánto actualizarías el número: cada semana, cada mes?
5. ¿Qué proyectos tienes ahora mismo que agrupen varios pendientes? Dime dos o tres nombres (ficticios si prefieres) para usarlos de ejemplo.
6. El recordatorio para evaluar una decisión será un pendiente normal («Evaluar la decisión: …») que aparece ese día. ¿Te parece bien o preferirías un aviso aparte que no ocupe lugar en tus pendientes?
7. El resumen semanal, ¿para quién es: solo para ti o se lo enseñas o envías a alguien? Eso cambia qué tan formal debe leerse.
8. ¿Qué día y a qué hora te serviría armarlo: viernes por la tarde, lunes temprano?
9. En «desvíos», ¿qué te importa más ver: lo que venció, las promesas que no te cumplieron o lo que llevas posponiendo?
10. ¿Prefieres que objetivos, proyectos, decisiones y resumen vivan en **una sola** entrada del menú («Plan», con pestañas) o en cuatro entradas separadas? El menú ya tiene 14.
