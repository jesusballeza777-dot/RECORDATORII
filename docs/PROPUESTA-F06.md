# Propuesta de la fase F06

Fase: **F06 · Proyecciones e informes completos** (apartados 15.5 y 16.9 del documento).
Para qué sirve, en una frase: **saber a dónde vas a llegar si sigues igual, probar «¿qué pasaría si…?» sin tocar tus datos, y entregar un informe que ya no cambia**.

Este documento explica, en simple, qué se va a construir, qué cambia en la base de datos, qué se necesita para PDF y Excel, por qué se empieza sin esperar tu visto bueno y cómo se deshace si no te convence. Todo con datos ficticios.

## 1. La idea en un dibujo

```mermaid
flowchart LR
    D["📚 Tus datos reales<br/>objetivos, crédito,<br/>indicadores, tiempo"] --> P["📈 Proyección<br/>«si sigo a este ritmo,<br/>llego a…»"]
    D --> E["🧪 Escenario<br/>«¿y si cambio<br/>este supuesto?»"]
    D --> I["🧾 Informe mensual<br/>y anual, con corte"]
    E -.->|nunca escribe en| D
    I --> X["📄 PDF y 📊 Excel"]
    I --> C["🗓️ Cerrar 2027<br/>y abrir 2028"]
```

Tres cosas nuevas en la pantalla **Plan**: una pestaña «Proyecciones» (con sus escenarios) y la pestaña de informes, que hoy solo tiene el resumen semanal, con el mensual y el anual.

## 2. Lo que se construye, historia por historia

| Historia | Qué verás | Cómo se sabe que quedó bien |
|---|---|---|
| H06.1 Proyección | Para cada objetivo: tu ritmo, a dónde llegas si sigues igual, cuánto falta y cuánto necesitas por mes. En línea recta y siguiendo la curva que planeaste | La prueba T19 del documento: meta 120, llevas 32 en 4 de 12 meses → ritmo 8, llegarías a 96, faltan 88 y necesitas 11 por mes |
| H06.2 Escenarios | Cambias un supuesto (la meta, el ritmo, los meses) y ves el resultado. Lo puedes guardar con nombre | Al cerrar el escenario, tus datos reales quedan **idénticos** |
| H06.3 Informes | Informe del mes y del año, con la hora de corte | Si después corriges un dato, el informe ya emitido **no cambia** |
| H06.4 Exportar | Botones «PDF» y «Excel» en cada informe | Las cifras son las mismas de la pantalla. En Excel, un texto que empiece con =, +, - o @ no se convierte en fórmula |
| H06.5 Cambio de año | Un paso guiado para cerrar 2027 y abrir 2028 | Los pendientes abiertos siguen siendo los mismos: no se copian ni se duplican |

Puerta de salida: **un informe mensual conciliado con las mediciones originales** (cada número del informe se vuelve a sacar de la base y coincide).

## 3. Cómo entendí cada cosa

Donde el documento no da el detalle, elegí lo más sencillo y lo marco con ✍️ para que lo revises.

**Proyección en línea recta (15.5).** Tal cual el documento: `ritmo = logrado ÷ meses transcurridos`; `proyectado = ritmo × meses totales`; `faltan = meta − logrado`; `necesario = faltan ÷ meses restantes`. Sin meses restantes muestra el resultado final. Siempre con la leyenda **«Es un cálculo con un supuesto, no una probabilidad»**.

**Proyección por curva planeada.** No todos los meses pesan igual. La «curva» dice qué parte del camino esperabas llevar en cada mes.

- ✍️ En un objetivo **por hitos**, la curva sale sola: de las fechas y los pesos de sus hitos.
- ✍️ En los demás objetivos puedes escribirla (un porcentaje por mes, que sumen 100). Si no la escribes, el plan es parejo y coincide con la línea recta.
- ✍️ Con curva: `proyectado = logrado ÷ parte planeada a la fecha`. Si planeabas llevar 25 % y llevas 32, llegarías a 128.

**Qué son «meses transcurridos».** ✍️ En el objetivo de crédito, de enero al último mes que ya tiene medición. En los demás, del mes en que se creó el objetivo al mes de su última lectura. Es un supuesto; en un escenario lo puedes cambiar.

**Escenario.** ✍️ Parte de los datos reales de un objetivo y te deja cambiar: la meta, lo logrado, los meses y el ritmo de aquí en adelante. Guarda sus propios números y la foto de los datos reales que usó. No tiene ningún camino para escribir en el objetivo.

**Informe mensual y anual.** ✍️ Lleva: crédito (del mes y acumulado), los seis indicadores del periodo, el avance de cada objetivo con su proyección, el tiempo planeado contra real, y los pendientes que se abrieron y se cerraron. Al emitirlo se guarda completo con su hora de corte. Volver a emitirlo crea una versión nueva; la anterior se conserva.

**Cerrar el año.** ✍️ Emite el informe anual, deja anotado que 2027 quedó cerrado y prepara la meta de crédito de 2028 con el mismo porcentaje. No mueve, copia ni cierra ningún pendiente.

## 4. Lo que cambia en la base de datos

La instrucción la llama «migración 006». En AXIOM es la **010**, porque los números 006 a 009 ya se usaron.

| Cambio | Para qué |
|---|---|
| Tabla nueva `escenario` | Guardar cada escenario: nombre, supuestos, resultado y la base usada. No se borra: se archiva |
| Columna nueva y opcional `curva` en los objetivos | La curva planeada. Nace vacía en todos |
| Tabla nueva `cierre_anual` | Un renglón por año cerrado, con su informe. Ya no se cambia |
| Un índice en los avisos | Que buscar los avisos de un pendiente siga siendo rápido con los años (lo pidió la auditoría de F05) |

Los informes mensual y anual **no** necesitan cambio: la tabla de informes de F04 ya los admite y ya impide modificarlos.

Antes de aplicar la migración, AXIOM guarda solo una copia de tu base (`axiom-antes-de-migrar-v9-…`). Ningún dato anterior cambia: lo comprueba la prueba T153, fila por fila.

## 5. PDF y Excel: sin dependencias nuevas

La instrucción pide proponer las dependencias para PDF y Excel «con su razón». Mi propuesta es **no agregar ninguna**:

| Formato | Cómo se hace | Por qué así |
|---|---|---|
| PDF | Con la función de imprimir a PDF que **ya trae** el programa (Electron) | No hay nada nuevo que instalar ni que mantener |
| Excel (.xlsx) | Un escritor propio y pequeño, hecho con lo que ya trae Node | Un archivo de Excel es un comprimido con textos adentro. Las bibliotecas que lo hacen son grandes y traen decenas de paquetes ajenos; aquí solo se escriben tablas sencillas |

Menos paquetes ajenos es menos riesgo en un programa que guarda datos de tu trabajo. Lo que se pierde: gráficas y formatos elaborados dentro del Excel. Si los necesitas, lo vemos (pregunta 6).

El archivo se guarda donde tú elijas, con la ventana normal de «Guardar como». AXIOM no lo envía a ningún lado.

## 6. Por qué empiezo sin esperar tu visto bueno

La instrucción de F06 dice «Espera mi visto bueno». Tú pediste: *«Continúa con todas las demás fases hasta terminar el documento»* y *«agrega todo lo que necesites»*. Hago lo mismo que en F04 y F05: dejo la propuesta por escrito, marco el punto de regreso y sigo. Si algo de aquí no te gusta, se deshace.

## 7. Cómo se deshace

| Qué quieres deshacer | Cómo |
|---|---|
| Toda la fase F06 | El código vuelve a la etiqueta `antes-de-f06`. La base vuelve con la copia `axiom-antes-de-migrar-v9-…` que AXIOM guardó solo |
| Un escenario | Se archiva. Nunca tocó tus datos |
| Un informe emitido | No se borra (es historial), pero puedes emitir otra versión |
| El cierre de un año | No se deshace desde la pantalla. No cambió ningún pendiente; solo dejó el informe anual y la marca de «cerrado» |

## 8. Lo que no voy a poder comprobar yo

- Que el PDF y el Excel **se abran bien en tu Excel y tu lector de PDF**. Aquí reviso el contenido del archivo por dentro; abrirlo en Windows solo lo puedes hacer tú. Los pasos estarán en `pruebas/manual-windows.md`.
- Que la ventana de «Guardar como» de Windows se comporte como espero.
- Que los informes digan lo que tu jefe necesita leer. Eso se ajusta con tus respuestas.

## 9. Lo que F06 no incluye

- Probabilidades o pronósticos «inteligentes»: solo cuentas con un supuesto a la vista.
- Enviar el informe por correo o WhatsApp. AXIOM no envía mensajes.
- F07 (asistente con IA) y F08 (conexiones): siguen detenidas hasta tu autorización por escrito.

## 10. Diez preguntas para ti

1. ¿Qué informe entregas hoy cada mes, a quién y en qué formato? Con eso ordeno el informe mensual.
2. Del informe mensual que propongo (crédito, indicadores, objetivos, tiempo y pendientes), ¿qué parte sobra y cuál falta?
3. ¿Tus compras son parejas todo el año o hay meses fuertes (por ejemplo, antes de vacaciones o de fin de año)? De eso depende si la «curva» te sirve.
4. «Meses transcurridos» se cuentan hasta el último mes con datos. ¿Te parece bien, o prefieres contar hasta el día de hoy?
5. En un escenario puedes cambiar la meta, lo logrado, los meses y el ritmo. ¿Qué otra cosa te gustaría poder mover?
6. ¿Te basta un Excel con tablas sencillas, o necesitas gráficas y colores dentro del archivo?
7. ¿El PDF lo vas a imprimir o solo a mandar? (Cambia el tamaño de letra y los márgenes.)
8. Al cerrar el año, ¿quieres que los objetivos que no se lograron se copien a 2028 como propuesta, o prefieres escribirlos de nuevo?
9. ¿Cuándo sueles tener los números de diciembre: la primera semana de enero o más tarde? Con eso sé cuándo recordarte cerrar el año.
10. ¿Hay algún número que tu jefe te pregunte seguido y que hoy tengas que calcular a mano para contestarle?
