# Auditoría de la fase F04

Fecha: 24 de diciembre de 2026. Fase revisada: **F04 · Plan, proyectos, decisiones y resumen semanal** (historias H04.1 a H04.6).

Este documento dice, en simple, qué se revisó al terminar la fase, qué se encontró, qué se corrigió y qué sigue sin comprobarse. Todo se hizo con datos ficticios.

## En una mirada

| | |
|---|---|
| Quién revisó | Un revisor independiente (otra sesión, sin ver mis conclusiones) leyó todo el código de F04 y escribió sus propias pruebas |
| Qué encontró | **13 observaciones**: 1 grave, 4 medias y 8 menores |
| Qué se hizo | Las 13 se corrigieron. 11 quedaron con prueba automática; 2 (doble clic en pantalla) con un candado que no se puede probar sin una pantalla lenta de verdad |
| Reglas del proyecto | Sin faltas: ninguna escritura fuera de las operaciones, nada de `any`, fechas solo por su módulo, sin dependencias nuevas, la migración 008 no se tocó |
| Lo que NO está comprobado | Nada de Windows real: nadie ha instalado el programa en una PC. Ver el apartado 5 |

```mermaid
flowchart LR
    A["🔍 Revisor<br/>13 observaciones"] --> B["🛠️ 13 correcciones"]
    B --> C["🧪 10 pruebas nuevas<br/>T97 a T106"]
    C --> D["🔁 Todo otra vez<br/>pruebas, recorridos<br/>y simulaciones"]
    D --> E["✅ Puerta de salida<br/>de F04"]
```

## 1. Lo que se encontró y cómo quedó

| # | Qué pasaba | Gravedad | Cómo quedó | Prueba que lo cuida |
|---|---|---|---|---|
| 1 | El objetivo de crédito decía **«Logrado»** con solo ir arriba del 70 % en lo que va del año. Con $100,000 comprados en enero y $80,000 a crédito ya lo daba por logrado, y al mes siguiente podía regresar a «En curso» | **Grave** | «Logrado» solo cuando «Crédito» da la meta del año por asegurada (apartado 15.1 del documento). Si vas arriba sin asegurarla dice «En curso» y avisa: «Arriba de la meta, sin asegurar» | T97, T106 |
| 2 | Un objetivo de crédito aceptaba un punto de partida igual o mayor que la meta (partir de 80 % hacia 70 %): salía «Logrado» o «Sin datos» sin razón | Media | No se guarda: «El punto de partida debe ser menor que la meta que está en Crédito». Si después bajas la meta en «Crédito» y la cruza, se avisa | T99, T106 |
| 3 | En el resumen semanal, «Volver a leer los datos» perdía renglones escritos **a mano** si la parte llegaba a 60 renglones, aunque la pantalla prometía conservarlos | Media | Lo escrito a mano tiene su lugar asegurado; si no cabe todo, se recorta lo de AXIOM (que se puede volver a leer) | T90, T104 |
| 4 | Una decisión **ya evaluada** seguía avisando «Evaluar la decisión…» si su ficha-recordatorio estaba detenida o esperando a alguien | Media | Al evaluar, ese recordatorio se da por atendido y su aviso se apaga. La ficha sigue abierta por su otra razón y su historial lo dice | T101, T106 |
| 5 | Al quitar un hito de un objetivo, las fichas ligadas a ese hito **desaparecían del objetivo** sin dejar rastro, y ya no se podían desligar | Media | Las fichas pasan directo al objetivo; el historial de cada ficha lo cuenta y la pantalla lo dice al guardar | T102, T106 |
| 6 | El resumen de una semana que ya terminó ponía como «desvío» algo que venció o se detuvo **después** de esa semana | Menor | En una semana terminada solo entra lo que ya estaba así el domingo (y sigue así hoy) | T103 |
| 7 | El objetivo de crédito decía «No se logró a tiempo» el 1 de enero, antes de anotar las compras de diciembre | Menor | Sin diciembre sigue «En curso» y avisa: «Falta anotar diciembre» | T98 |
| 8 | Al editar un objetivo a mano, borrar la meta no hacía nada y no avisaba | Menor | Se dice: «Escribe la meta: a qué número hay que llegar» | T100, T106 |
| 9 | Si un proyecto o una decisión cambiaban de objetivo, el objetivo que los perdía no lo mostraba en su historial | Menor | El movimiento aparece en el historial de los dos | T105 |
| 10 | Con una orden armada a mano se podía hacer que un renglón «de AXIOM» apuntara a otra ficha (la pantalla no lo permitía, la regla sí) | Menor | A un renglón de AXIOM solo se le corrige el texto; su ficha no cambia | T90, T104 |
| 11 | «Volver a leer los datos» guardaba otra versión aunque nada hubiera cambiado: tres clics, tres versiones idénticas | Menor | Si los datos siguen igual no se guarda otra: «Tus datos siguen igual que en la versión 1» | T104, T106 |
| 12 | Al registrar una decisión, un segundo Enter muy rápido podía registrarla dos veces | Menor (probable) | Un candado mientras AXIOM contesta | Sin prueba automática |
| 13 | En «Pertenece a», dos clics seguidos sobre vínculos distintos podían estorbarse | Menor (probable) | Una orden a la vez | Sin prueba automática |

Así se ve la corrección 1: el objetivo va en 74 %, arriba de la meta de 70 %, y aun así dice «En curso», con su aviso.

![El objetivo de crédito arriba de la meta dice «En curso» y avisa que falta asegurarla](imagenes/auditoria-f04-credito.png)

Las observaciones 12 y 13 el revisor las marcó como «probables»: las vio leyendo el código, no las pudo provocar. Se corrigieron igual. No tienen prueba automática porque harían falta dos clics dentro del mismo instante en que el programa contesta.

Además de las correcciones, las simulaciones ahora vigilan cinco cosas nuevas en cada paso: que el objetivo de crédito diga lo mismo que «Crédito», que ninguna ficha quede ligada a un hito quitado, que al volver a leer no se pierda un renglón a mano, que volver a leer sin cambios no cree versiones, y que un límite solo cuente como vencido en la semana que le toca.

## 2. La puerta de salida de F04

El documento pide: **«partir de la meta del 70 % y llegar hasta la evidencia de una ficha sin buscar a mano»**.

```mermaid
flowchart LR
    P["Plan<br/>clic 1"] --> O["Objetivo<br/>70 % a crédito<br/>clic 2"]
    O --> R["Proyecto<br/>clic 3"]
    R --> F["Ficha<br/>clic 4"]
    F --> E["📎 Evidencia"]
```

| Lo que pide | ¿Se cumple? | Dónde se comprueba |
|---|---|---|
| De la meta del 70 % a la evidencia, sin buscador ni teclado | Sí, en automático: **cuatro clics** | T96 |
| El mismo destino por otros caminos (directo del objetivo, por una decisión, por el resumen de la semana) | Sí, en automático | T96 |
| El objetivo de crédito toma las mediciones de F03 sin volver a capturar | Sí | T56, T63 |
| Hitos del ejemplo (20, 30, 30 y 20): con solo el diagnóstico aceptado muestra 20 % | Sí | T67, T72 |
| Una ficha en varios vínculos cuenta una sola vez | Sí | T73, T77, T80 |
| Una decisión crea una revisión que recuerda evaluarla | Sí | T83, T88 |
| Cada renglón del resumen abre su ficha y editarlo no cambia los datos | Sí | T91 a T95 |
| No incluye Gantt ni presentación automática | Cierto: no se construyó ninguno | Lectura del código |
| Todas las pruebas de F01 a F03 siguen aprobadas | Sí, en Linux | Ver el apartado 3 |

## 3. Lo que se ejecutó al final

Todo en Linux, después de la última corrección:

| Qué | Resultado |
|---|---|
| `npm run revisar` (tipos, pruebas y compilación) | Aprobado: **569 de 569** pruebas, en 72 archivos |
| Recorridos sobre el programa abierto | **152 de 152**, tres vueltas seguidas, y una cuarta después del último ajuste de un texto |
| Simulaciones largas (historias al azar con candados en cada paso) | **120 historias de 400 acciones** (semillas 19001 a 19120): 27 017 operaciones guardadas y 19 421 rechazadas, sin faltas. Y 60 de 300 (semillas 18001 a 18060), sin faltas. Antes de corregir se habían corrido otras 120 de 400 (semillas 17001 a 17120) |
| Las 9 pruebas nuevas contra el código de **antes** de corregir | Fallan las 9 (así se sabe que sí vigilan lo que dicen) |
| Pruebas en Windows (GitHub) | El punto anterior (H04.6) pasó completo: 560 de 560 pruebas, 150 de 150 recorridos, instalador generado y prueba de instalar, actualizar y desinstalar. El resultado de este punto se anota en `ESTADO.md` cuando GitHub termine |

## 4. Lo que falló por el camino

- **Pruebas de Windows en GitHub, al subir H04.5.** Falló una prueba de filtros (FV11, de la fase anterior): se cortó a los 5 segundos por lentitud de esa máquina, no por un resultado equivocado (aquí tarda décimas de segundo). Se dio más margen de tiempo a las pruebas; ninguna se omitió ni se debilitó.
- **Un recorrido viejo (PL14, el del piloto).** Falló una vez de 150: la prueba revisaba una casilla en el mismo instante del clic. Se corrigió la prueba y se repitió 15 veces sin fallar.
- **Dos pruebas de hitos y una del resumen** dejaron de pasar con las correcciones, porque comprobaban el comportamiento anterior (por ejemplo, que volver a leer siempre creara una versión). Se actualizaron a la regla nueva.
- **Mi primer intento del recorrido T106** buscaba una decisión ya evaluada en la lista de pendientes. Era error mío al escribirlo.

## 5. Lo que sigue sin comprobarse

- **Windows de verdad.** Nadie ha instalado AXIOM en una PC. Los pasos de F04 están en `pruebas/manual-windows.md` (secciones H04.2 a H04.6 y «Puerta de salida de F04»).
- **El piloto.** F04 se construyó **sin esperar el piloto** porque lo pediste así; el documento recomendaba esperar. Mi recomendación sigue siendo no usar el Plan para trabajo real hasta terminar el piloto (decisión L256 y `docs/PROPUESTA-F04.md`).
- **Mis lecturas del documento.** Qué entra en cada parte del resumen semanal, qué significa «Logrado» en un objetivo y a dónde van las fichas de un hito quitado son decisiones mías donde el documento no da detalle. Están en las preguntas de abajo.
- **Los dos candados contra el doble clic** (observaciones 12 y 13) no tienen prueba automática.

## 6. Qué sigue

1. **F05 (rendimiento y tiempo).** Su instrucción pide proponer un cambio a la base y esperar tu visto bueno. Como pediste continuar con todas las fases, lo haré igual que en F04: dejo la propuesta escrita, con qué se construye y cómo se deshace, y sigo.
2. **F06 (proyecciones e informes)** necesita además dos dependencias nuevas (PDF y Excel), que explicaré antes de agregarlas.
3. **F07 (asistente con IA)** y **F08 (conexiones)** no las empiezo: el documento exige tu autorización por escrito y el permiso de la empresa.
4. **F09** está «en reserva».

## 7. Diez preguntas para ti

1. El objetivo de crédito ahora dice «Logrado» solo cuando el crédito del año ya asegura la meta. ¿Prefieres eso, o te gustaría además una marca intermedia como «Vas arriba de la meta»?
2. Para saber si la meta está asegurada hace falta el estimado de compras del año. ¿Ya tienes ese número para 2027?
3. Cuando quitas un hito, sus fichas pasan directo al objetivo. ¿Está bien, o preferirías que AXIOM te pregunte a cuál de los hitos que quedan moverlas?
4. Si evalúas una decisión y su ficha-recordatorio está detenida, la ficha se queda abierta. ¿Debería cerrarse sola de todos modos?
5. El resumen de una semana pasada ya no muestra lo que venció después. Pero tampoco muestra lo que estuvo detenido esa semana y ya se destrabó. ¿Te hace falta ver eso («estuvo detenida 3 días»)?
6. Cada parte del resumen admite hasta 60 renglones. ¿Tus semanas reales caben ahí, o una semana pesada tiene más de 60 pendientes cerrados?
7. Si vuelves a leer los datos y nada cambió, AXIOM ya no guarda otra versión. ¿Te sirve, o querías que quedara constancia de que lo revisaste ese día?
8. ¿Quién más va a leer el resumen semanal? Si es tu jefe, ¿qué parte lee primero: logros o desvíos?
9. De las cuatro pantallas del Plan (objetivos, proyectos, decisiones, resumen), ¿cuál crees que vas a usar todas las semanas y cuál casi nunca?
10. Antes de seguir con F05: ¿hay algún número que hoy calcules a mano cada semana o cada mes y que quieras ver primero en AXIOM?
