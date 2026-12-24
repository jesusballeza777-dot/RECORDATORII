# Casos de cálculo de F06, resueltos a mano

Cada cuenta de esta fase se resolvió aquí, a mano, **antes** de programarla. Después una prueba automática compara el programa contra estas cifras. Todos los datos son ficticios.

Una proyección **es un cálculo con un supuesto, no una probabilidad** (apartado 15.5). El supuesto siempre se dice: «si sigues al mismo ritmo».

---

# 1. Proyección en línea recta (H06.1)

**Regla (15.5).**

| Cifra | Cuenta |
|---|---|
| Ritmo | logrado ÷ meses transcurridos |
| Proyectado | ritmo × meses totales |
| Faltan | meta − logrado (nunca menos de 0) |
| Necesario por mes | faltan ÷ meses restantes |

Sin meses transcurridos no hay ritmo ni proyectado: «Sin datos». Sin meses restantes ya no se proyecta: se enseña el **resultado final**.

«Logrado» es lo avanzado desde el punto de partida. Si un objetivo parte de 20 y va en 52, lo logrado es 32.

## Caso 1A · el del documento (prueba T19)

Meta 120. Van 32 logrados en 4 de 12 meses.

| Cifra | Cuenta | Resultado |
|---|---|---|
| Ritmo | 32 ÷ 4 | **8 por mes** |
| Proyectado | 8 × 12 | **96** |
| Faltan | 120 − 32 | **88** |
| Meses restantes | 12 − 4 | 8 |
| Necesario | 88 ÷ 8 | **11 por mes** |

A este ritmo no se llega: 96 es menos que 120. Hay que subir de 8 a 11 por mes.

## Caso 1B · va sobrado

Meta 120. Van 90 en 6 de 12 meses.

Ritmo 90 ÷ 6 = **15**. Proyectado 15 × 12 = **180**. Faltan **30**. Necesario 30 ÷ 6 = **5 por mes**. A este ritmo sí se llega.

## Caso 1C · con decimales

Meta 100. Van 25 en 3 de 12 meses.

Ritmo 25 ÷ 3 = 8.333… → **8.33**. Proyectado 25 ÷ 3 × 12 = **100** (justo). Faltan **75**. Necesario 75 ÷ 9 = 8.333… → **8.34 por mes**. Los decimales se redondean a dos, una sola vez y al final; lo necesario se redondea **hacia arriba**, porque con 8.33 por mes se llegaría a 99.97 y no a 100 (caso 8A).

## Caso 1D · ya no quedan meses

Meta 120. Van 110 en 12 de 12 meses.

No hay meses restantes y ya pasó la fecha de corte: **resultado final 110**. Faltaron **10**. No hay «necesario por mes».
Si todavía no pasa el corte (por ejemplo, el 15 de diciembre con corte el 31), no se dice «resultado final»: ver el caso 8C.
Con 125 en 12 de 12: resultado final **125**, faltan **0**: se logró.

## Caso 1E · sin datos

1. Meta 120, 0 meses transcurridos: ritmo **«Sin datos»**, proyectado **«Sin datos»**. Faltan 120 y, con 12 meses por delante, necesario **10 por mes**.
2. Un objetivo que todavía no tiene ninguna lectura: toda la proyección dice **«Sin datos»**. No dice 0.
3. Un objetivo sin meta en dinero (crédito sin el estimado de compras del año): hay ritmo y proyectado, pero «faltan» y «necesario» dicen **«Sin datos»**.

## Caso 1F · una meta que es bajar

Días de espera: parte de 20, meta 8, hoy 17, en 3 de 12 meses.

Lo logrado es lo que ya bajó: 20 − 17 = **3**. La meta es bajar 20 − 8 = 12.
Ritmo 3 ÷ 3 = **1 por mes**. Proyectado: bajar 1 × 12 = 12 → llegaría a **8 días**. Faltan bajar **9**. Necesario 9 ÷ 9 = **1 por mes**. A este ritmo llega justo.

---

# 2. Proyección por curva planeada (H06.1)

No todos los meses pesan igual. La **curva** dice qué parte del camino se planeó para cada mes; los pesos suman 100 %.

| Cifra | Cuenta |
|---|---|
| Planeado a la fecha | meta × (suma de los pesos de los meses transcurridos) |
| Desvío | logrado − planeado a la fecha |
| Proyectado por curva | logrado ÷ (suma de los pesos de los meses transcurridos) |
| Necesario en un mes que falta | faltan × (peso de ese mes ÷ suma de los pesos que faltan) |

Sin curva, el plan es parejo y la proyección por curva no se enseña: es la línea recta.

## Caso 2A · curva escrita

Meta 120, en 12 meses. Curva: 5, 5, 5, 10, 10, 10, 10, 10, 10, 10, 10 y 5 % (suman 100). Van 32 en 4 meses.

| Cifra | Cuenta | Resultado |
|---|---|---|
| Peso de los 4 meses | 5 + 5 + 5 + 10 | 25 % |
| Planeado a la fecha | 120 × 25 % | **30** |
| Desvío | 32 − 30 | **2 arriba del plan** |
| Proyectado por curva | 32 ÷ 0.25 | **128** |
| Faltan | 120 − 32 | 88 |
| Peso que falta | 100 − 25 | 75 % |
| Necesario en mayo (peso 10) | 88 × 10 ÷ 75 | **11.73** |
| Necesario en diciembre (peso 5) | 88 × 5 ÷ 75 | **5.87** |

La línea recta decía 96 (no llega). La curva dice 128 (sí llega), porque los primeros meses se habían planeado flojos. Las dos cuentas son correctas: cambian el supuesto.

## Caso 2B · la curva sale de los hitos

Objetivo «Crédito con cinco proveedores», por hitos, de enero a diciembre de 2027.

| Hito | Peso | Fecha |
|---|---|---|
| Diagnóstico | 20 % | 28 de febrero |
| Negociación | 30 % | 30 de junio |
| Firma | 30 % | 30 de septiembre |
| Arranque | 20 % | 15 de diciembre |

Curva por mes: febrero 20, junio 30, septiembre 30, diciembre 20; los demás meses, 0.

Se mira el 3 de mayo (4 meses completos). Solo está aceptado «Diagnóstico»: avance **20 %**.

| Cifra | Cuenta | Resultado |
|---|---|---|
| Planeado a la fecha | pesos de enero a abril | **20 %** |
| Desvío | 20 − 20 | **0: va en el plan** |
| Proyectado por curva | 20 ÷ 0.20 | **100 %** |
| En línea recta: ritmo | 20 ÷ 4 | 5 % por mes |
| En línea recta: proyectado | 5 × 12 | **60 %** |

Aquí la línea recta engaña: diría que no llega, cuando va exactamente como se planeó.

Un hito sin fecha pesa en el último mes. Uno con fecha anterior al inicio, en el primero; uno posterior al corte, en el último.

## Caso 2C · sin datos

1. Curva 0, 0, 50, 50 (4 meses) y va 1 mes: lo planeado a la fecha es 0 %. El desvío es lo logrado, y el proyectado por curva dice **«Sin datos»** (no se divide entre cero).
2. Una curva que no suma 100 % no se guarda: «Los pesos deben sumar 100 %».
3. Una curva con otro número de meses que el objetivo no se guarda: «La curva debe tener un peso por cada mes».
4. Un objetivo por hitos sin hitos: no hay curva; solo línea recta.

---

# 3. De dónde salen los meses y lo logrado

| Objetivo | Meses totales | Meses transcurridos | Logrado |
|---|---|---|---|
| Crédito del año | 12 (enero a diciembre) | De enero al último mes con medición | El crédito acumulado, en pesos. La meta es el porcentaje objetivo del estimado de compras del año |
| Con lecturas (a mano) | Del mes en que se creó al mes de su fecha de corte | Del mes en que se creó al mes de su última lectura | Lo avanzado desde el punto de partida |
| Por hitos | Del mes en que se creó al mes de su fecha de corte | Los meses completos hasta hoy | El avance por hitos, en % |

## Caso 3A · crédito

Meta 70 %. Estimado de compras de 2027: $1,200,000. Enero a abril medidos: compras $400,000, a crédito $240,000.

Meta en pesos: 70 % de 1,200,000 = **$840,000**.
Ritmo 240,000 ÷ 4 = **$60,000 por mes**. Proyectado 60,000 × 12 = **$720,000**. Faltan 840,000 − 240,000 = **$600,000**. Necesario 600,000 ÷ 8 = **$75,000 por mes**.
Compras proyectadas: 400,000 ÷ 4 × 12 = $1,200,000. A este ritmo el año cerraría en 720,000 ÷ 1,200,000 = **60.0 %**: no llega al 70 %.

En crédito, «a este ritmo llegas» no se decide por los pesos: se compara el porcentaje con el que cerraría el año (60.0 %) contra el objetivo (70.0 %). Comprar más de lo estimado no acerca la meta.

Si falta un mes en medio (hay enero, febrero, marzo, abril y junio, pero no mayo), los meses transcurridos son 6 y la pantalla avisa: «Falta anotar mayo».

## Caso 3B · con lecturas

«Visitas a proveedores», creado el 11 de enero de 2027, corte 31 de diciembre. Parte de 0, meta 120. Última lectura: 32, con fecha 30 de abril.

Meses totales: enero a diciembre = 12. Transcurridos: enero a abril = 4. Es el caso 1A: **8, 96, 88 y 11**.

## Caso 3C · sin datos

1. Crédito sin ninguna medición en el año: **«Sin datos»**.
2. Crédito con mediciones pero sin estimado de compras: ritmo y proyectado sí; «faltan» y «necesario», **«Sin datos»** («Escribe el estimado de compras del año»).
3. Objetivo con lecturas, sin ninguna lectura: **«Sin datos»**.

---

# 4. Escenarios: cambiar supuestos sin tocar datos (H06.2)

Un escenario contesta «¿qué pasaría si…?». Parte de los datos reales de un objetivo y deja cambiar cinco supuestos:

| Supuesto | Ejemplo |
|---|---|
| La meta | «¿Y si la meta fuera 100?» |
| Dónde voy | «¿Y si ya llevara 40?» |
| Meses transcurridos | «¿Y si contara desde febrero?» |
| Meses en total | «¿Y si me dieran hasta marzo?» |
| Ritmo de aquí en adelante | «¿Y si hago 11 por mes?» |

Con el ritmo de aquí en adelante, la cuenta cambia en un renglón: `proyectado = logrado + ritmo nuevo × meses restantes`. Sin él, se sigue al ritmo que se lleva.

**Un escenario nunca escribe en el objetivo.** Guarda sus propios números y la foto de los datos reales que usó.

Los casos parten del 1A: meta 120, 32 logrados en 4 de 12 meses. Real: ritmo 8, proyectado 96, faltan 88, necesario 11. No llega.

## Caso 4A · «Si hago 11 por mes»

Ritmo de aquí en adelante: 11.

| Cifra | Cuenta | Real | Escenario |
|---|---|---|---|
| Proyectado | 32 + 11 × 8 | 96 | **120** |
| Faltan | 120 − 32 | 88 | **88** |
| Necesario | 88 ÷ 8 | 11 | **11** |
| ¿Llega? | 120 contra 120 | No | **Sí, justo** |

## Caso 4B · «Si la meta baja a 100»

Proyectado: 8 × 12 = **96** (igual). Faltan: 100 − 32 = **68**. Necesario: 68 ÷ 8 = **8.5 por mes**. Sigue sin llegar: 96 es menos que 100.

## Caso 4C · «Si me dan hasta marzo» (15 meses)

Proyectado: 8 × 15 = **120**. Faltan **88**. Meses restantes: 15 − 4 = 11. Necesario: 88 ÷ 11 = **8 por mes**. Llega justo.

Al cambiar el número de meses, la curva planeada (si la hay) deja de aplicarse en el escenario: se escribió para otros meses.

## Caso 4D · varios supuestos a la vez

«Si ya llevara 40 y la meta fuera 150, a 12 por mes».
Ritmo que llevaría: 40 ÷ 4 = **10**. Proyectado: 40 + 12 × 8 = **136**. Faltan: 150 − 40 = **110**. Necesario: 110 ÷ 8 = **13.75**. No llega: 136 es menos que 150.

## Caso 4E · sobre un objetivo sin datos

El objetivo no tiene ninguna lectura: su proyección real dice «Sin datos». En el escenario se supone «voy en 10, en 2 de 12 meses».
Ritmo 10 ÷ 2 = **5**. Proyectado 5 × 12 = **60**. Faltan **110**. Necesario 110 ÷ 10 = **11**. La columna «Real» sigue diciendo «Sin datos»: el supuesto no se vuelve dato.

## Caso 4F · lo que no se guarda

| Se intenta | Respuesta |
|---|---|
| Guardar sin nombre | «Ponle un nombre al escenario» |
| Dos escenarios vivos con el mismo nombre en un objetivo | «Ya hay un escenario con ese nombre» |
| 13 meses transcurridos de 12 | «Los meses transcurridos no pueden pasar de los meses en total» |
| 0 meses en total | «Escribe cuántos meses son en total» |
| Una meta igual al punto de partida | «La meta no puede ser igual al punto de partida» |
| Un ritmo negativo | «Ese número no sirve» |
| Un escenario sobre un objetivo archivado | «Ese objetivo está archivado» |

## Qué queda idéntico

Antes y después de crear, cambiar, archivar o solo abrir y cerrar un escenario, estas tablas son **iguales byte por byte**: objetivos, lecturas, hitos, mediciones y meta de crédito, proyectos, decisiones, fichas, avisos e informes. Solo cambian la tabla de escenarios y el historial (que anota «Guardaste el escenario…»).

Un escenario guardado tampoco se mueve solo: si después anotas otra lectura, sus cifras siguen siendo las del día en que lo guardaste, y la pantalla avisa «Tus datos cambiaron desde que lo guardaste».

---

# 5. Informe mensual y anual con corte (H06.3)

Un informe es una **foto con fecha**. Al emitirlo, AXIOM lee los datos en ese instante (el **corte**) y guarda los números. Después puedes corregir lo que quieras: la foto no cambia. Si quieres los números nuevos, emites otra versión, y la anterior se conserva.

| Parte del informe | De dónde sale |
|---|---|
| Crédito | Las mediciones de «Crédito», con la versión de cada una |
| Indicadores | Los seis de «Rendimiento», mes por mes |
| Objetivos | Cómo iba cada objetivo al emitir, con su proyección |
| Pendientes | Creados, completados y cancelados en el periodo; abiertos y vencidos al emitir |
| Tiempo | Minutos registrados contra minutos planeados en el periodo |

Datos de los casos (ficticios):

| Mes de 2027 | Compras totales | A crédito | Del mes |
|---|---|---|---|
| Enero | $100,000.00 | $50,000.00 | 50.00% |
| Febrero | $100,000.00 | $55,000.00 | 55.00% |
| Marzo | $100,000.00 | $65,000.00 | 65.00% |

En los informes el dinero se escribe siempre con centavos y los porcentajes con dos decimales, **sin redondear** (se corta el tercer decimal). Así el número del informe es exactamente el que da la cuenta.

## Caso 5A · informe de marzo, emitido el 2 de abril

| Cifra | Cuenta | Resultado |
|---|---|---|
| Compras del mes | la medición de marzo | $100,000.00 |
| A crédito del mes | la medición de marzo | $65,000.00 |
| Porcentaje del mes | 65,000 ÷ 100,000 | **65.00%** |
| Compras acumuladas | 100,000 + 100,000 + 100,000 | $300,000.00 |
| A crédito acumulado | 50,000 + 55,000 + 65,000 | $170,000.00 |
| Porcentaje acumulado | 170,000 ÷ 300,000 = 56.666… | **56.66%** |
| Objetivo del año | el fijado en «Crédito» | 70.00% |

El informe anota qué medición usó de cada mes: enero versión 1, febrero versión 1, marzo versión 1.

## Caso 5B · corregir un dato después no cambia el informe

El 5 de abril se corrige marzo: a crédito fueron $70,000.00 (versión 2 de la medición).

| | Informe de marzo, versión 1 | Informe de marzo, versión 2 (emitida el 5 de abril) |
|---|---|---|
| A crédito del mes | $65,000.00 | $70,000.00 |
| Porcentaje del mes | 65.00% | 70.00% |
| A crédito acumulado | $170,000.00 | $175,000.00 |
| Porcentaje acumulado | 56.66% | 175,000 ÷ 300,000 = **58.33%** |
| Medición de marzo usada | versión 1 | versión 2 |

La versión 1 sigue ahí, igual que el 2 de abril, byte por byte.

## Caso 5C · conciliar el informe con las mediciones originales

Conciliar es comprobar, renglón por renglón, que cada número del informe es el de la medición que dice haber usado, y que las sumas dan.

Para la versión 1 del informe de marzo, después de la corrección del caso 5B:

| Mes | Total en el informe | A crédito en el informe | Medición usada | Total original | A crédito original | ¿Coincide? | Vigente al lun 5 abr 2027 |
|---|---|---|---|---|---|---|---|
| Enero | $100,000.00 | $50,000.00 | versión 1 | $100,000.00 | $50,000.00 | Sí | igual |
| Febrero | $100,000.00 | $55,000.00 | versión 1 | $100,000.00 | $55,000.00 | Sí | igual |
| Marzo | $100,000.00 | $65,000.00 | versión 1 | $100,000.00 | $65,000.00 | Sí | **cambió · versión 2: $100,000.00 · $70,000.00** |
| Suma | $300,000.00 | $170,000.00 | | $300,000.00 | $170,000.00 | Sí | |

Resultado: **«Concilia con las mediciones originales.»** y, aparte, «Un mes cambió después de emitir el informe: marzo».

La última columna es la única que no pertenece al informe: se lee el día que se consulta o se exporta, y por eso lleva su fecha (caso 8H).

## Caso 5D · un mes sin medición

Informe de febrero cuando febrero no se midió (solo hay enero): del mes dice **«Sin medición»**, no $0.00. El acumulado es el de enero ($100,000.00 · $50,000.00 · 50.00%) y el informe avisa «Falta medir: febrero».

## Caso 5E · informe anual de 2027, emitido con tres meses medidos

Doce renglones, uno por mes; de abril a diciembre dicen «Sin medición» (los que ya empezaron) o quedan en blanco (los que no han llegado). Total del año hasta hoy: $300,000.00 · $170,000.00 · 56.66%. El informe dice «Año en curso».

## Caso 5F · pendientes del periodo

En marzo: se crearon 4 pendientes; 2 se completaron en marzo; 1 se canceló en marzo; 1 sigue abierto y su límite ya pasó al emitir.

| Cifra | Resultado |
|---|---|
| Creados en el periodo | 4 |
| Completados en el periodo | 2 |
| Cancelados en el periodo | 1 |
| Abiertos al emitir | 1 |
| De ellos, vencidos | 1 |

Un pendiente creado en febrero y completado en marzo cuenta en «completados» de marzo y en «creados» de febrero.

## Caso 5G · lo que no se emite

| Se intenta | Respuesta |
|---|---|
| El informe de un mes que no ha empezado | «Ese periodo todavía no empieza» |
| «2027-13» o «27» | «Ese periodo no existe» |
| Emitir otra vez sin que nada haya cambiado | No se guarda otra versión: «No hay cambios desde la última versión» |
| Cambiar o borrar un informe emitido | No hay botón; y la base lo rechaza |

---

# 6. Exportar a PDF y Excel (H06.4)

Condición de la historia: **«Las cifras coinciden con pantalla. El Excel neutraliza textos que empiecen con = , + , - o @».**

Se exporta una versión ya emitida de un informe. Exportar solo lee: no cambia ningún dato ni crea otra versión.

## Caso 6A · las mismas celdas en los tres lugares

La pantalla, el PDF y el Excel salen de las mismas tablas. Para el informe de marzo del caso 5A:

| Tabla | Renglón | En pantalla | En el PDF | En el Excel (valor guardado · formato) |
|---|---|---|---|---|
| Crédito | Marzo · compras totales | $100,000.00 | $100,000.00 | 100000 · `"$"#,##0.00` |
| Crédito | Marzo · a crédito | $65,000.00 | $65,000.00 | 65000 · `"$"#,##0.00` |
| Crédito | Marzo · porcentaje | 65.00% | 65.00% | 0.65 · `0.00%` |
| Crédito | Acumulado · porcentaje | 56.66% | 56.66% | 0.5666 · `0.00%` |
| Pendientes | Creados en el periodo | 4 | 4 | 4 · `#,##0` |
| Tiempo | Registrado · minutos | 135 | 135 | 135 · `#,##0` |

En Excel las cifras son **números** (se pueden sumar), y con su formato se leen igual que en pantalla. El 56.66% se guarda como 0.5666, no como 0.566666…: es el mismo número truncado del informe, no uno recalculado.

## Caso 6B · textos que Excel podría tomar por fórmula

Un texto escrito por la persona (la nota del informe, el nombre de un objetivo) que empiece con `=`, `+`, `-` o `@` se guarda en Excel **como texto y con un apóstrofo delante**, para que nunca se ejecute:

| Lo que se escribió | Lo que queda en la celda de Excel |
|---|---|
| `=SUMA(A1:A9)` | `'=SUMA(A1:A9)` |
| `+52 81 5550 0100` | `'+52 81 5550 0100` |
| `-10% contra febrero` | `'-10% contra febrero` |
| `@compras revisar` | `'@compras revisar` |
| `Marzo cerró = bien` | `Marzo cerró = bien` (no empieza con el signo: queda igual) |
| un tabulador o salto de línea al inicio seguido de `=1+1` | con apóstrofo delante |

Las cifras negativas (un número, no un texto) no llevan apóstrofo: son números.

En pantalla y en el PDF el texto se ve tal cual se escribió (ahí no hay fórmulas); en el PDF los signos `<`, `>` y `&` se escriben como texto, no como parte de la página.

## Caso 6C · nombre y lugar del archivo

| Informe | Formato | Nombre |
|---|---|---|
| Mensual de marzo de 2027, versión 1 | PDF | `AXIOM informe 2027-03 v1.pdf` |
| Mensual de marzo de 2027, versión 2 | Excel | `AXIOM informe 2027-03 v2.xlsx` |
| Anual de 2027, versión 1 | Excel | `AXIOM informe anual 2027 v1.xlsx` |

Se guarda en la carpeta que la persona elige. Si ya hay un archivo con ese nombre **no se encima**: el nuevo se llama `… v1 (2).pdf`.

## Caso 6D · lo que no se exporta

| Se intenta | Respuesta |
|---|---|
| Exportar un periodo sin informe emitido | No hay botón; por dentro: «Ese resumen o informe no existe.» |
| Cancelar al elegir la carpeta | No se guarda nada y no hay aviso de error |
| Una carpeta donde no se puede escribir | «Esa carpeta no está disponible…» y no queda archivo a medias |

---

# 7. Cambio de año: cerrar 2027 y abrir 2028 (H06.5)

Condición de la historia: **«Los abiertos siguen visibles, sin copia».**

Cerrar un año hace tres cosas y nada más: (1) emite el informe anual, que queda como el oficial del cierre; (2) anota que ese año quedó cerrado; (3) prepara la meta de crédito del año siguiente con el mismo porcentaje. **No mueve, no copia y no cierra ningún pendiente.**

## Caso 7A · cerrar 2027 el 4 de enero de 2028

Datos (ficticios): meta 2027 de 70.00%; enero a marzo medidos como en el caso 5A. Cinco pendientes: dos cerrados en 2027 y tres sin cerrar (uno con límite 31 de diciembre de 2027, uno planeado para el 10 de enero de 2028 y uno todavía en la Bandeja).

| Qué | Antes de cerrar | Después de cerrar |
|---|---|---|
| Pendientes en total | 5 | 5 |
| Pendientes sin cerrar | 3 (P-3, P-4, P-5) | **los mismos 3**, con el mismo número, estado, plan y límite |
| Límite del pendiente vencido | 31 dic 2027 | 31 dic 2027 (el original no cambia) |
| Informe anual 2027 | no había | versión 1, emitida el 4 de enero de 2028, «Periodo cerrado» |
| Crédito 2027 en el informe | — | $300,000.00 · $170,000.00 · 56.66%; faltan por medir de abril a diciembre |
| 2027 | abierto | **cerrado el 4 de enero de 2028, con la versión 1** |
| Meta de crédito 2028 | no había | 70.00%, sin estimado de compras |

## Caso 7B · lo que no se puede

| Se intenta | Respuesta |
|---|---|
| Cerrar 2027 el 31 de diciembre de 2027 | «Ese año todavía no termina.» (se puede desde el 1 de enero de 2028) |
| Cerrar 2028 estando en enero de 2028 | «Ese año todavía no termina.» |
| Cerrar 2027 por segunda vez | «Ese año ya está cerrado.» |
| Cerrar el año 1999 o el 2101 | «Ese año no es válido.» |
| Deshacer o borrar un cierre | No hay botón; y la base lo rechaza |

Un rechazo no deja nada: ni informe, ni cierre, ni meta.

## Caso 7C · la meta del año que se abre

| 2027 tenía meta | 2028 ya tenía meta | Al cerrar 2027 |
|---|---|---|
| Sí, 70.00% | No | Se prepara 2028 con 70.00% y sin estimado. Queda en el historial |
| Sí, 70.00% | Sí, 80.00% y $2,000,000.00 | No se toca: 2028 sigue en 80.00% |
| No | No | No se inventa ninguna meta |

## Caso 7D · después de cerrar

Cerrar no congela los datos (el historial ya los protege). Si el 10 de enero se mide diciembre, se puede emitir la versión 2 del informe anual; el cierre sigue diciendo «cerrado con la versión 1» y la conciliación de la versión 1 avisa «Después de emitir se midió: diciembre».

Los tres pendientes sin cerrar siguen en «Hoy», «Pendientes» y la «Bandeja» de 2028 exactamente como estaban; el vencido sigue en «Intervén ahora» por su límite del 31 de diciembre.

---

# 8. Lo que corrigió la auditoría de F06

Una revisión independiente buscó errores en F06. No encontró ningún camino por el que un escenario, una exportación, un informe o un cierre de año cambien datos reales, ni uno por el que un informe emitido cambie. Sí encontró cuentas y pantallas que se podían leer mal. Estos son los casos, hechos a mano, que ahora tienen prueba.

## Caso 8A · con el ritmo «necesario» sí se llega

Meta 100. Van 25 en 3 de 12 meses. Faltan 75 en 9 meses: 75 ÷ 9 = 8.333…

| Si se hace por mes | Se llega a | ¿Alcanza? |
|---|---|---|
| 8.33 (redondeado hacia abajo, como estaba) | 25 + 8.33 × 9 = **99.97** | No |
| **8.34** (hacia arriba, como queda) | 25 + 8.34 × 9 = **100.06** | Sí |

El botón «Usar el ritmo necesario» de un escenario ahora llena 8.34 y el escenario dice «Con estos supuestos llegas». Lo que divide exacto no sube: 88 ÷ 8 = 11; 30 ÷ 6 = 5.

## Caso 8B · lo mismo en porcentaje

De 20.00 % a 70.00 %, sin avance, en 5 de 12 meses. Faltan 50 puntos en 7 meses: 50 ÷ 7 = 7.1428… puntos por mes.
Con 7.14 se llega a 20 + 7.14 × 7 = **69.98 %** (no alcanza). Con **7.15** se llega a **70.05 %** (alcanza). El botón llena 7.15.

## Caso 8C · el último mes todavía no es el resultado final

Meta 120, corte el 31 de diciembre de 2027. El 15 de diciembre se anota 110 (lectura del 10 de diciembre): van 12 de 12 meses.

| Hoy | Lo que dice la tarjeta |
|---|---|
| 15 de diciembre de 2027 | «A este ritmo no llegas» · Proyectado 110 · Faltan 10 · «Estás en el último mes: todavía no es el resultado final. Tienes hasta el viernes 31 de diciembre de 2027 para anotar otro avance.» |
| 31 de diciembre de 2027 | Lo mismo: el día del corte todavía cuenta |
| 1 de enero de 2028 | **«Resultado final: no se logró»** · 110 |

El informe de diciembre emitido el 15 guarda «no terminado»; el emitido en enero guarda «terminado». El primero no cambia.

## Caso 8D · un porcentaje no pasa de 100 %

De 20 % a 80 %. Va en 60 % en 2 de 12 meses. La cuenta en línea recta da 20 + (40 ÷ 2) × 12 = **260 %**, que no existe.
Queda en **100 %**, con la nota «La cuenta se salía de lo que puede valer el indicador; se dejó en su tope.» Sigue diciendo que llega (100 % es más que 80 %).

## Caso 8E · una meta de bajar no baja de cero

Días de respuesta: de 30 a 10. Va en 20 en 2 de 12 meses. La cuenta da 30 − (10 ÷ 2) × 12 = **−30 días**. Queda en **0 días**, con la misma nota.
En un escenario pasa igual: bajar de 20 a 8, va en 17, «¿y si bajo 2 por mes?» → 17 − 2 × 9 = −1 → **0**.

## Caso 8F · un objetivo creado antes de que empiece su periodo

El 24 de diciembre de 2026 se crea «Visitas 2027»: meta 120, corte el 31 de diciembre de 2027. El 3 de mayo de 2027 van 32 (lectura del 30 de abril).

| | Meses contados | Transcurridos | Ritmo | Proyectado | Necesario |
|---|---|---|---|---|---|
| Sin fecha de inicio (cuenta desde que se creó: diciembre de 2026) | 13 | 5 | 32 ÷ 5 = 6.4 | 6.4 × 13 = **83.2** | 88 ÷ 8 = 11 |
| Con «Empieza: 1 de enero de 2027» | **12** | **4** | 32 ÷ 4 = **8** | 8 × 12 = **96** | 88 ÷ 8 = **11** |

El segundo renglón es el caso 1A (la prueba T19). El formulario dice cuántos meses se van a contar antes de guardar («Se cuentan 13 meses: de diciembre de 2026 a diciembre de 2027») y ofrece «Contar desde enero de 2027».

Reglas: el inicio es opcional; no puede ser después del corte («El objetivo no puede empezar después de su fecha de corte.»); el objetivo de crédito no lo usa (su periodo es su año); cambiarlo queda en el historial; si cambia el número de meses, una curva planeada escrita para los meses de antes deja de aplicarse (no se borra) hasta que los meses vuelvan a coincidir o se escriba otra.

## Caso 8G · crédito: pesos con pesos

Objetivo 70 % de $1,200,000 estimados: la meta en pesos es $840,000. En cuatro meses se compraron $200,000 y $160,000 fueron a crédito (80 %).

| | Vara | Va para | ¿Llega? |
|---|---|---|---|
| La tarjeta (dato real) | Porcentaje del año | 80.0 % contra 70.0 % | Sí |
| El escenario, columna «Real» | Pesos | $160,000 ÷ 4 × 12 = $480,000 de $840,000 | **No** |
| El escenario, sin mover nada | Pesos | $480,000 de $840,000 | **No** · diferencia «—» |

Antes, la columna «Real» repetía el «Sí» del porcentaje y el escenario sin cambios decía «No · cambia el resultado»: comparaba dos varas distintas. Ahora las dos columnas van en pesos y una nota explica: «Aquí se comparan pesos a crédito contra la meta en pesos (tu objetivo por tus compras estimadas del año). En porcentaje, tu año va para cerrar en 80.0% y el objetivo es 70.0%.» Con el ritmo necesario ($680,000 ÷ 8 = $85,000 al mes) el escenario dice «Sí · cambia el resultado».

## Caso 8H · lo demás

| Qué | Antes | Ahora |
|---|---|---|
| Señalar un mes en la gráfica y luego acortar el periodo en un escenario | La ventana quedaba en blanco | La gráfica suelta el mes que ya no existe |
| Una pantalla que falla al dibujarse (por lo que sea) | Ventana en blanco, sin menú | Aviso «Esta pantalla no se pudo mostrar. Tus datos están guardados y no cambiaron.», el menú sigue y hay «Intentar de nuevo» |
| Un pendiente capturado el 31 de diciembre a las 20:30 (ya es 1 de enero en hora universal) | No contaba para ofrecer el cierre de ese año | Cuenta: el año se decide con la hora de la persona |
| Cerrar el año viendo una versión vieja del informe | Se perdía la nota de la versión nueva | Se conserva; para quitarla hay que dejarla vacía a propósito |
| Columna «Vigente hoy» de la conciliación, en un archivo | No decía de qué día | «Vigente al lun 5 abr 2027» |
| Nota de varios renglones en el PDF | Se juntaban en uno | Cada renglón en su lugar |
| Un archivo «.parcial» que quedó de un apagón | Impedía exportar y se borraba | No estorba ni se toca |
| Meta de crédito en pesos con cifras enormes (70.01 % de $99,999,999,920.04) | Un centavo de menos | Exacta: $70,009,999,944.03 |
| Informe mensual de «0001-01»; «Anterior» desde el año 2000 | Se aceptaba; llevaba a una pantalla de error | De 2000 a 2200; «Anterior» se apaga en el primero |
| Gráfica con el teclado | Una parada de tabulador por mes (12 o más) | Una sola; flechas, Inicio y Fin van de mes en mes |
| Confirmación de «Cerrar el año» | El teclado se quedaba atrás | El foco pasa al botón y Esc la cierra |
| Dos ventanas cambiando el mismo escenario | «Esta ficha cambió mientras la editabas» | «Este escenario cambió mientras lo editabas. Ciérralo y ábrelo otra vez para ver cómo quedó.» |

