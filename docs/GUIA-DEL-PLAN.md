# El Plan en una página

«Plan» (Alt + O) contesta una pregunta: **¿lo que hago cada día me acerca a mis metas del año?** Tiene seis pestañas. Todo lo que ves aquí usa datos ficticios.

## El mapa

```mermaid
flowchart LR
    O["🎯 Objetivo<br/>la meta del año<br/>(70 % a crédito)"] --> H["🪜 Hitos<br/>los pasos que pesan<br/>(suman 100 %)"]
    O --> P["📁 Proyecto<br/>un trabajo con<br/>principio y fin"]
    P --> F["📄 Ficha<br/>el pendiente<br/>de todos los días"]
    H --> F
    F --> E["📎 Evidencia<br/>lo que prueba<br/>que se hizo"]
    D["⚖️ Decisión<br/>qué elegiste y por qué"] -.se evalúa.-> F
    R["🗓️ Resumen semanal"] -.cada renglón abre.-> F
    I["🧾 Informe del mes o del año<br/>una foto con fecha"] -.lee sin tocar.-> O
```

De la meta a la evidencia son **cuatro clics**: Plan › objetivo › proyecto › ficha. No hace falta buscar nada.

## Las seis pestañas

| Pestaña | Para qué sirve | Lo que AXIOM hace solo |
|---|---|---|
| **Objetivos** | Las metas del año, con su avance | El de crédito toma el número de «Crédito»; el de hitos sube cuando aceptas un paso |
| **Proyectos** | Trabajos con principio y fin, con sus fichas en lista o en tablero | Cuenta cada ficha una sola vez, aunque sirva a varias cosas |
| **Decisiones** | Qué elegiste, por qué y cuándo revisar si funcionó | Crea una ficha que te avisa el día de evaluar |
| **Proyecciones** | A dónde llegas si sigues igual, cuánto te hace falta por mes y «¿qué pasaría si…?» | Hace la cuenta con tus datos y la rotula como supuesto; un escenario nunca cambia tus datos |
| **Resumen semanal** | Logros, desvíos, bloqueos y decisiones que se necesitan | Lo arma con tus fichas; tú lo corriges sin cambiar tus datos |
| **Informes** | El mes o el año en una hoja: crédito, indicadores, objetivos, pendientes y tiempo | Guarda la foto con su fecha y comprueba que concilie con tus mediciones |

### 1. Objetivos

![La lista de objetivos](imagenes/h04-2-objetivos.png)

Cada tarjeta dice cuánto llevas, cuál es la meta y si vas a tiempo. Al abrirla ves de dónde sale el número, sus proyectos, sus fichas y sus decisiones.

![Un objetivo abierto, con sus proyectos y fichas](imagenes/h04-4-objetivo.png)

#### ¿Desde cuándo se cuenta un objetivo?

![El formulario dice cuántos meses va a contar](imagenes/h06-6-empieza.png)

Un objetivo cuenta sus meses **desde el día en que lo creas** hasta su fecha de corte. Si lo creas antes de que empiece su periodo (por ejemplo, en diciembre preparas los de enero), escribe la fecha en **«Empieza (opcional)»**. Debajo de las fechas AXIOM te dice cuántos meses va a contar antes de guardar, y te ofrece un atajo: **«Contar desde enero de…»**.

| Creas «Visitas 2027» el 24 de diciembre de 2026 | Meses que cuenta |
|---|---|
| Sin «Empieza» | 13: de diciembre de 2026 a diciembre de 2027 |
| Con «Empieza: 1 de enero de 2027» | 12: de enero a diciembre de 2027 |

Un mes de más hace que el ritmo y la proyección salgan bajos. Puedes cambiar «Empieza» después con «Cambiar»; queda en el historial. El objetivo de crédito no lo usa: su periodo es su año.

### 2. Proyectos

![Un proyecto con sus fichas en tablero](imagenes/h04-4-tablero.png)

Una ficha entra a un proyecto desde la propia ficha, en «Pertenece a». El tablero se acomoda solo cuando la ficha cambia de estado.

### 3. Decisiones

![Una decisión abierta](imagenes/h04-5-decision.png)

Al guardar una decisión eliges un día para evaluarla. Ese día AXIOM te avisa. Evaluar es contestar dos cosas: **cómo salió** y **qué aprendiste**. Después queda como registro y ya no cambia.

### 4. Proyecciones

![La proyección de un objetivo](imagenes/h06-1-proyeccion.png)

Cada objetivo trae cuatro cifras. Con una meta de 120 y 32 logrados en 4 de 12 meses:

| Cifra | Cuenta | Resultado |
|---|---|---|
| **Ritmo** | 32 entre 4 meses | 8 por mes |
| **Proyectado** | 8 por 12 meses | 96 |
| **Faltan** | 120 menos 32 | 88 |
| **Necesario** | 88 entre los 8 meses que quedan | 11 por mes |

Es **un cálculo con un supuesto, no una probabilidad**: supone que sigues al mismo ritmo. La pantalla siempre lo dice.

Tres detalles que conviene saber:

- **«Necesario» se redondea hacia arriba.** Si hacen falta 8.333… por mes, dice 8.34: con 8.33 te quedarías a tres centésimas.
- **Un indicador no se sale de su rango.** Un porcentaje no se proyecta arriba de 100 % ni una cuenta abajo de cero; si la línea recta se salía, AXIOM la deja en su tope y te lo dice.
- **El último mes todavía no es el final.** Mientras no pase la fecha de corte, la tarjeta no dice «Resultado final»: te recuerda hasta qué día puedes anotar otro avance.

![En el último mes: todavía no es el resultado final](imagenes/h06-6-ultimo-mes.png)

![La gráfica con la curva planeada y el detalle de un mes](imagenes/h06-1-proyeccion-curva.png)

En la gráfica, la línea llena es lo que ya lograste; la punteada, a dónde llegas si sigues igual; la gris, tu plan. Pasa el ratón por un mes para leer sus números.

Si tus meses no pesan igual, pulsa **«Escribir la curva»** y reparte el 100 % entre los meses. Entonces verás un segundo veredicto: «Según tu plan llegas» o «no llegas». En un objetivo por hitos la curva sale sola de las fechas y los pesos de sus hitos.

![Escribir la curva: un porcentaje por mes](imagenes/h06-1-escribir-curva.png)

La curva no cambia tus datos ni tu meta. Si después cambias la fecha de corte del objetivo, AXIOM te pide escribirla de nuevo.

#### Escenarios: «¿qué pasaría si…?»

![Un escenario: lo real contra lo supuesto](imagenes/h06-2-escenario.png)

Debajo de cada proyección está **«Probar un escenario»**. Se abre un recuadro punteado donde puedes mover cinco números:

| Puedes suponer | Ejemplo |
|---|---|
| La meta | «¿Y si la meta fuera 100?» |
| Dónde vas | «¿Y si ya llevara 40?» |
| Meses transcurridos y meses en total | «¿Y si me dieran hasta marzo?» |
| El ritmo desde hoy | «¿Y si hago 11 por mes?» |

La tabla compara, cifra por cifra, **lo real** contra **el escenario**. El campo que cambiaste queda marcado en azul. El botón **«Usar el ritmo necesario»** llena el ritmo con el que sí llegas.

En el objetivo de crédito, el escenario compara **pesos con pesos** (lo comprado a crédito contra tu objetivo por tus compras estimadas del año) y una nota te dice, aparte, cómo va el porcentaje del año, que es como se mide de verdad.

**Un escenario nunca cambia tus datos.** Puedes abrirlo, mover todo y cerrarlo: tu objetivo, tus valores anotados y tu meta quedan exactamente igual. Si le pones nombre y lo guardas, queda en una lista aparte:

![Los escenarios guardados de un objetivo](imagenes/h06-2-escenarios-guardados.png)

Un escenario guardado conserva las cifras del día en que lo guardaste. Si después anotas más avance, AXIOM te avisa «Tus datos reales cambiaron desde que lo guardaste» y te ofrece **«Recalcular con los datos de hoy»**: conserva lo que supusiste a propósito y toma lo demás de hoy. Los escenarios no se borran: se archivan, y se pueden regresar.

### 5. Resumen semanal

![El resumen de la semana](imagenes/h04-6-resumen.png)

Pulsa «Armar el resumen» y AXIOM lo llena con lo que pasó. Cada renglón abre su ficha. Con «Editar» corriges el texto, quitas renglones o agregas los tuyos; cada cambio guarda una **versión nueva** y las anteriores se conservan. «Ver como texto» lo deja listo para copiar.

![Las cuatro partes del resumen](imagenes/h04-6-partes.png)

### 6. Informes

![El informe de marzo, emitido](imagenes/h06-3-informe.png)

Un informe es **una foto con fecha**. Eliges «Mensual» o «Anual», te mueves con «Anterior» y «Siguiente», y pulsas **«Emitir informe»**. AXIOM lee tus datos en ese momento y guarda:

| Parte | Qué trae | De dónde sale |
|---|---|---|
| **Crédito** | Cada mes medido, el acumulado y el objetivo del año | De «Crédito», con la versión de la medición que usó |
| **Indicadores** | Los seis de «Rendimiento», con cuántos cumplen y de cuántos | De «Rendimiento › Indicadores» |
| **Objetivos** | Va en, meta, proyectado y si llega | De «Proyecciones» (rotulado como supuesto) |
| **Pendientes** | Creados, completados y cancelados en el periodo; abiertos y vencidos al emitir | De tus fichas |
| **Tiempo** | Lo registrado contra lo planeado | De «Rendimiento › Tiempo» |

```mermaid
flowchart LR
    A["2 abr · Emites<br/>el informe de marzo<br/>65.00 %"] --> B["5 abr · Corriges<br/>marzo en «Crédito»<br/>70.00 %"]
    B --> C["Versión 1<br/>sigue diciendo 65.00 %"]
    B --> D["Emites otra vez:<br/>versión 2 dice 70.00 %"]
```

**Lo emitido no cambia.** Si después corriges una medición, cierras fichas o mueves una meta, la versión emitida sigue diciendo lo que valía ese día. Para tener los números nuevos pulsas «Emitir una versión nueva»: se guarda la versión 2 y la 1 se conserva. Si nada cambió, AXIOM te lo dice y no guarda otra.

![La conciliación, renglón por renglón](imagenes/h06-3-conciliacion.png)

Abajo de cada informe está la **conciliación**: compara cada número de crédito con la medición original que usó. Si después corregiste un mes, lo dice («Después de emitir se corrigió: marzo») sin tocar el informe. Un mes sin medir sale como «Sin medición», nunca como cero.

#### Guardarlo como PDF o como Excel

![Los botones para guardar el informe](imagenes/h06-4-exportar.png)

Debajo del sello de cada informe hay dos botones: **«Guardar como PDF»** y **«Guardar como Excel»**. Eliges una carpeta y AXIOM deja ahí el archivo de la versión que estás viendo.

| | PDF | Excel |
|---|---|---|
| Para qué | Enviarlo o imprimirlo: una hoja carta | Seguir trabajando los números |
| Qué trae | Las mismas tablas de la pantalla | Una hoja por tabla, más la conciliación |
| Las cifras | Como se ven en pantalla | Son números de verdad (se pueden sumar) y se leen igual |
| Nombre | `AXIOM informe 2027-03 v1.pdf` | `AXIOM informe 2027-03 v1.xlsx` |

![Así se ve el PDF](imagenes/h06-4-pdf.png)

Tres cuidados que AXIOM tiene por ti:

1. **Las cifras son las de la pantalla**, porque las tres cosas salen de las mismas tablas.
2. **Nada se encima.** Si ya hay un archivo con ese nombre, el nuevo se llama `… v1 (2).pdf`.
3. **Ningún texto se ejecuta en Excel.** Si una nota o un nombre empieza con `=`, `+`, `-` o `@`, en Excel queda como texto con un apóstrofo delante (`'=SUMA(A1)`). Es una protección conocida contra archivos que ejecutan fórmulas sin que te des cuenta.

Exportar solo lee: no cambia tus datos ni crea otra versión del informe. AXIOM no envía el archivo a nadie; tú decides qué hacer con él.

#### Cerrar el año y abrir el siguiente

Cuando un año termina (desde el 1 de enero del siguiente), en **Informes › Anual** de ese año aparece la tarjeta **«Cerrar 2027 y abrir 2028»**. Antes de pulsar nada te dice, con tus números, las tres cosas que va a hacer:

![Cerrar 2027 y abrir 2028](imagenes/h06-5-cerrar.png)

| Paso | Qué hace | Qué **no** hace |
|---|---|---|
| 1. El informe | Emite el informe anual con los datos de hoy. Queda como **el oficial del cierre** | No congela tus datos: si después mides diciembre, emites otra versión |
| 2. Tus pendientes | Nada. Los que no has cerrado **siguen siendo los mismos**, con su número, su plan y su límite original | No los copia, no los mueve y no los cierra |
| 3. El año nuevo | Prepara la meta de crédito del año siguiente con el mismo porcentaje | No inventa el estimado de compras: ese lo pones tú en «Crédito». Si el año nuevo ya tenía meta, no la toca |

AXIOM pide confirmar, porque **un cierre no se deshace**. Después, arriba del informe queda la franja verde:

![2027 cerrado](imagenes/h06-5-cerrado.png)

Cuatro cosas que conviene saber:

- **No hay prisa.** Puedes cerrar el 2 de enero o en marzo. Mientras no cierres, todo funciona igual.
- **AXIOM te lo recuerda sin estorbar.** En enero, en «Informes» aparece una línea azul: «2027 ya terminó. Cuando tengas sus números, puedes cerrarlo». No sale en «Hoy» ni manda avisos.
- **Puedes cerrar aunque falten meses por medir.** La tarjeta te avisa cuántos hay («11 de 12 meses medidos») y el informe dice cuáles faltan.
- **Un año se cierra una sola vez.** Si luego emites otra versión del informe, el cierre sigue diciendo con cuál se cerró; en la lista de versiones esa lleva la marca «la del cierre».
- **Queda en la Bitácora** como «Cerraste 2027 y abriste 2028», con el informe, cuántos pendientes siguieron igual y qué pasó con la meta.

## Un ritmo que funciona

| Cuándo | Qué hacer | Cuánto tarda |
|---|---|---|
| Al empezar un trabajo grande | Crear el proyecto y decir a qué objetivo sirve | 1 minuto |
| Al capturar o clasificar una ficha | Decir a qué pertenece («Pertenece a») | 10 segundos |
| Al elegir entre dos caminos | Registrar la decisión con su día de evaluación | 2 minutos |
| Viernes por la tarde | Armar el resumen, corregirlo y copiarlo | 5 minutos |
| Fin de mes | Anotar las compras en «Crédito»: el objetivo se actualiza solo | 2 minutos |
| Primeros días del mes | Emitir el informe del mes que cerró | 1 minuto |

## Seis reglas que AXIOM cuida por ti

1. **Nada del plan se borra.** Un objetivo se archiva, un proyecto se termina o se cancela, y todo deja historial.
2. **Una ficha cuenta una vez**, aunque llegue al objetivo por el proyecto, por un hito y directo.
3. **Los pasos de un objetivo suman 100 %.** Si no suman, no se guarda.
4. **Una decisión evaluada ya no cambia.** Si te equivocaste, se registra otra.
5. **Un resumen guardado es una foto.** Editarlo o volver a armarlo crea otra versión; ninguna cambia tus fichas.
6. **Un informe emitido no cambia.** Ni desde la pantalla ni por dentro: la base rechaza cualquier intento de editarlo o borrarlo.

## Lo que el Plan no hace

No dibuja diagramas de Gantt, no arma presentaciones y no envía nada a nadie. El resumen se copia y tú decides dónde pegarlo; el informe se guarda como PDF o Excel y tú decides a quién dárselo.

## Diez preguntas para ti

1. ¿Cuáles son tus dos o tres metas reales de 2027, además del 70 % de compras a crédito?
2. Para cada meta, ¿el avance es un número que alguien te da (como las compras) o son pasos que se van cumpliendo?
3. ¿Qué trabajos de hoy tienen principio y fin claros y merecen ser un proyecto?
4. «Decisiones que se necesitan» en el resumen hoy junta lo que espera tu visto bueno y las decisiones por evaluar. ¿Es eso lo que esperabas, o son las decisiones que debe tomar tu jefe?
5. ¿Para quién es el resumen semanal: solo para ti o lo entregas a alguien? Eso cambia qué tan formal debe leerse.
6. ¿Tu semana de trabajo cierra el viernes, el sábado o el domingo? AXIOM la cuenta de lunes a domingo.
7. ¿Te sirve que la decisión cree una ficha que te avise, o preferirías solo verla en la lista de «Decisiones»?
8. Seis pestañas dentro de «Plan», ¿se entienden a la primera o alguna debería llamarse distinto?
9. ¿Qué le falta a la tarjeta de un objetivo para que de un vistazo sepas si vas bien?
10. ¿Hay algo del plan que hoy llevas en papel o en Excel y que no encontraste aquí?
