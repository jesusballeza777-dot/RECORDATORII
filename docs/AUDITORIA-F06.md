# Auditoría de la fase F06

Fecha: 24 de diciembre de 2026. Fase revisada: **F06 · Proyecciones e informes completos** (historias H06.1 a H06.5).

Este documento dice, en simple, qué se revisó al terminar la fase, qué se encontró, qué se corrigió y qué sigue sin comprobarse. Todo se hizo con datos ficticios.

## En una mirada

| | |
|---|---|
| Quién revisó | Un revisor independiente (otra sesión, sin ver mis conclusiones) leyó todo el código de F06 y buscó cómo romperlo. Yo revisé aparte las reglas del proyecto |
| Lo más importante que buscó | Un camino por el que un escenario, una exportación, un informe o un cierre de año **cambiaran datos reales**, o por el que **un informe ya emitido cambiara**. **No encontró ninguno** |
| Qué sí encontró | **14 defectos**: cuentas y pantallas que se podían leer mal, y huecos en las pruebas |
| Qué se hizo | Los 14 se corrigieron y los 14 tienen prueba automática (18 pruebas nuevas, T214 a T231) |
| Reglas del proyecto | Sin faltas: ninguna escritura fuera de las operaciones, nada de `any`, fechas solo por su módulo, sin dependencias nuevas, las migraciones 001 a 010 no se tocaron |
| Cambio a la base | Uno, pequeño: la migración 011 agrega a cada objetivo una fecha opcional de inicio. No cambia ningún dato existente |
| Lo que NO está comprobado | Nada de Windows real: nadie ha instalado el programa en una PC. Ver el apartado 5 |

```mermaid
flowchart LR
    A["🔍 Revisor<br/>14 defectos"] --> B["🛠️ 14 correcciones"]
    B --> C["🧪 18 pruebas nuevas<br/>T214 a T231"]
    C --> D["🔁 Todo otra vez<br/>pruebas, recorridos<br/>y simulaciones"]
    D --> E["🧾 Conciliación<br/>con otra herramienta"]
    E --> F["✅ Puerta de salida<br/>de F06"]
```

## 1. Lo que se encontró y cómo quedó

La columna «Qué tanto afectaba» es mi lectura, en palabras simples. El revisor marcó el número 1 como el único grave.

| # | Qué pasaba | Qué tanto afectaba | Cómo quedó | Prueba que lo cuida |
|---|---|---|---|---|
| 1 | Un objetivo contaba sus meses **desde el mes en que lo creabas**. Si en diciembre preparabas «Visitas 2027», contaba 13 meses en vez de 12 y la proyección salía baja: 83.2 en lugar de 96 | **Cifra equivocada** en un caso muy común (preparar el año en diciembre) | El objetivo tiene un campo nuevo, **«Empieza (opcional)»**. El formulario dice cuántos meses va a contar antes de guardar y ofrece «Contar desde enero de…». Los objetivos que ya existían cuentan igual que antes | T217, T219, T220, T227, T231 |
| 2 | En el último mes, con el corte todavía por delante, la tarjeta ya decía **«Resultado final: no se logró»** | Mensaje falso: todavía quedaban días para anotar avance | Dice «Estás en el último mes: todavía no es el resultado final» y hasta qué día puedes anotar. «Resultado final» aparece cuando ya pasó el corte | T215, T221 |
| 3 | En el objetivo de crédito, un escenario **sin mover nada** decía «No llegas · cambia el resultado» junto a un «Sí» en la columna real. Comparaba porcentaje contra pesos | Pantalla contradictoria | Las dos columnas van en pesos y una nota explica la diferencia y cómo va el porcentaje del año | T229 |
| 4 | Señalar un mes en la gráfica y luego acortar el periodo en un escenario dejaba **la ventana en blanco** | Había que cerrar y abrir el programa (no se perdía nada) | La gráfica suelta el mes que ya no existe. Además hay una red nueva: si cualquier pantalla falla al dibujarse, el menú sigue y sale un aviso con «Intentar de nuevo» | T228, T230 |
| 5 | **«Usar el ritmo necesario» no alcanzaba la meta**: 75 entre 9 meses daba 8.33 por mes, y con eso se llega a 99.97, no a 100 | Cifra corta por centésimas, con veredicto «no llegas» | Lo necesario se redondea hacia arriba (8.34). Lo que divide exacto no cambia (11 sigue siendo 11) | T214, T228 |
| 6 | La línea recta podía dar **260 %** en un porcentaje o **−30 días** en una meta de bajar | Cifra imposible | La proyección se queda en el tope del indicador y lo dice | T216 |
| 7 | Un pendiente capturado el 31 de diciembre por la noche **no contaba** para ofrecer el cierre de ese año | El recordatorio de cerrar podía no salir | El año se decide con tu hora, no con la hora universal | T222 |
| 8 | Al cerrar el año mirando una versión vieja del informe, **se perdía la nota** de la versión nueva | Se perdía un texto tuyo en el informe del cierre (la versión anterior lo conservaba) | La nota se hereda; para quitarla hay que dejarla vacía a propósito | T223 |
| 9 | La columna «Vigente hoy» de la conciliación, en un PDF o Excel guardado, **no decía de qué día** | Un archivo viejo podía leerse como actual | «Vigente al lun 5 abr 2027» | T225, T200 |
| 10 | En el PDF, una nota de varios renglones salía **en un solo renglón** | Presentación | Cada renglón en su lugar | T225 |
| 11 | Un archivo a medias («.parcial») que quedara de un apagón **impedía exportar** con ese nombre y luego se borraba | Raro, pero confuso | Cada exportación usa su propio archivo temporal; el ajeno no estorba ni se toca | T225 |
| 12 | Con cifras enormes, la meta de crédito en pesos podía salir **un centavo abajo** | Solo con montos de decenas de miles de millones | La cuenta se hace con enteros exactos | T226 |
| 13 | Se aceptaba un informe mensual del año 1, y «← Anterior» desde el año 2000 llevaba a una pantalla de error | Detalle | Informes de 2000 a 2200; «Anterior» se apaga en el primero | T218, T224 |
| 14 | Con el teclado, la gráfica pedía una pulsación de Tab por cada mes; la confirmación de «Cerrar el año» no recibía el foco; y un choque entre dos ventanas en un escenario decía «Esta ficha cambió» | Incomodidad con teclado y un texto equivocado | Una sola parada en la gráfica y flechas para moverse; el foco pasa a la confirmación y Esc la cierra; el texto habla del escenario | T228 |

Así se ve la corrección 1. El formulario avisa cuántos meses va a contar y ofrece el atajo:

![El formulario de un objetivo dice cuántos meses va a contar y ofrece contar desde enero](imagenes/h06-6-empieza.png)

Y la corrección 2. Es 15 de diciembre y el corte es el 31:

![En el último mes la tarjeta avisa que todavía no es el resultado final](imagenes/h06-6-ultimo-mes.png)

Las 13 pruebas nuevas de dominio y de operaciones que existían en ese momento se ejecutaron también contra el código **de antes** de corregir: fallan las 13. Así se sabe que sí vigilan lo que dicen.

Además, las simulaciones ahora vigilan en cada paso: que lo proyectado no se salga del rango del indicador, que con el ritmo «necesario» sí se llegue, que «resultado final» solo aparezca cuando ya no quedan meses y ya pasó el corte, y que la fecha de inicio, el primer mes contado y el número de meses siempre digan lo mismo.

## 2. La puerta de salida de F06

El documento pide: **«Un informe mensual conciliado con las mediciones originales.»** y, en su instrucción, «T19, conciliación de un informe contra la base y todas las anteriores».

Conciliar es comprobar, renglón por renglón, que cada número del informe es el de la medición que dice haber usado. Para que no fuera el programa calificándose a sí mismo, la comprobación final se hizo **con otra herramienta**, que no usa ni una línea del código de AXIOM:

```mermaid
flowchart LR
    P["💻 AXIOM abierto<br/>6 meses ficticios,<br/>2 correcciones"] --> I["🧾 9 informes<br/>emitidos"]
    P --> X["📊 3 archivos<br/>de Excel"]
    I --> H["🔎 Otra herramienta<br/>lee la base y los Excel<br/>y vuelve a sumar"]
    X --> H
    H --> OK["✅ Ninguna<br/>diferencia"]
```

Se cargaron seis meses, se emitió el informe de cada mes, después se corrigieron febrero y marzo y se emitieron versiones nuevas. Cada informe se comparó contra las versiones de medición que dice haber usado:

| Informe | Versión | Mediciones usadas | Total | A crédito | % recalculado | % en el informe | ¿Concilia? |
|---|---|---|---|---|---|---|---|
| Enero | 1 | ene v1 | $312,345.67 | $93,703.70 | 29.99% | 29.99% | Sí |
| Febrero | 1 | ene v1 · feb v1 | $600,000.00 | $208,765.43 | 34.79% | 34.79% | Sí |
| **Marzo** | **1** | ene v1 · feb v1 · mar v1 | $1,000,000.01 | $418,765.43 | 41.87% | 41.87% | Sí |
| **Marzo** | **2** | ene v1 · feb v2 · mar v3 | $1,010,000.01 | $438,703.70 | 43.43% | 43.43% | Sí |
| Abril | 1 | ene a abr, v1 | $1,355,123.46 | $618,765.42 | 45.66% | 45.66% | Sí |
| Mayo | 1 | ene a may, v1 | $1,654,123.56 | $798,165.48 | 48.25% | 48.25% | Sí |
| Junio | 1 | ene a jun, v1 | $1,987,456.89 | $1,031,498.81 | 51.90% | 51.90% | Sí |
| Junio | 2 | ene v1 · feb v2 · mar v3 · abr a jun v1 | $1,997,456.89 | $1,051,437.08 | 52.63% | 52.63% | Sí |
| Anual 2027 | 1 | las mismas de junio v2 | $1,997,456.89 | $1,051,437.08 | 52.63% | 52.63% | Sí |

Lo que importa está en los dos renglones de marzo: la versión 1 **sigue diciendo $1,000,000.01** aunque febrero y marzo se corrigieron después. La corrección vive en la versión 2. Un informe emitido no cambió.

Los tres Excel exportados (marzo v1, marzo v2 y junio v2) se abrieron con la misma herramienta: sus 15 renglones (cada mes y cada acumulado) coinciden al centavo con las mediciones originales.

| Lo que pide | ¿Se cumple? | Dónde se comprueba |
|---|---|---|
| T19: meta 120, 32 logrados en 4 de 12 meses → 96 proyectados y 11 por mes | Sí: en la cuenta sola, con la base y en el programa abierto | T19 (cuenta y programa), T160, T169 |
| Un informe mensual conciliado con las mediciones originales | Sí, por el programa y por una herramienta aparte | T187, T190, T194 y la tabla de arriba |
| Un escenario nunca modifica datos reales | Sí. El revisor buscó cómo y no encontró camino; las simulaciones comparan todas las tablas antes y después | T174 a T176, T181, T182 y simulaciones |
| Un informe emitido no cambia | Sí | T189, T191, T195, T221 y la tabla de arriba |
| Las proyecciones se rotulan como supuestos | Sí: «Esto es un supuesto. Una proyección es un cálculo, no una probabilidad.» en la pantalla, y «“Proyectado” es un supuesto» en el informe | T19 (programa) |
| El plan real queda idéntico al cerrar el escenario (H06.2) | Sí | T181, T182 |
| Las cifras exportadas coinciden con pantalla; el Excel neutraliza `=`, `+`, `-` y `@` (H06.4) | Sí | T197 a T205 |
| Los abiertos siguen visibles, sin copia, al cambiar de año (H06.5) | Sí | T208 a T213 |
| Todas las pruebas de F01 a F05 siguen aprobadas | Sí, en Linux | Ver el apartado 3 |

## 3. Lo que se ejecutó al final

Todo en Linux, después de la última corrección:

| Qué | Resultado |
|---|---|
| `npm run revisar` (tipos, pruebas y compilación) | Aprobado: **679 de 679** pruebas, en 97 archivos |
| Recorridos sobre el programa abierto | **179 de 179**, tres vueltas seguidas (6.2, 6.4 y 6.2 minutos) |
| Simulación larga (historias al azar con candados en cada paso) | **40 historias de 300 acciones** (semillas 23201 a 23240): 10 153 operaciones guardadas y 6 941 rechazadas, sin faltas. Ahí se revisaron 4 721 proyecciones (717 topadas en su rango, 6 en su último mes sin resultado final, 44 objetivos con fecha de inicio), 708 exportaciones con 64 458 celdas comparadas y 137 cierres de año |
| Conciliación con una herramienta aparte | 9 informes y 3 Excel: ninguna diferencia |
| Las 13 pruebas nuevas contra el código de **antes** de corregir | Fallan las 13 |
| Recorridos antes de corregir (para saber de dónde se partía) | 175 de 175, tres vueltas seguidas |
| Pruebas en Windows (GitHub) | El punto anterior (H06.5) pasó completo: 665 de 665 pruebas, 175 de 175 recorridos, instalador generado y prueba de instalar, actualizar y desinstalar. El resultado de este punto se anota en `ESTADO.md` cuando GitHub termine |

## 4. Lo que falló por el camino

- **Trece pruebas que ya existían dejaron de pasar al corregir**, como se esperaba: esperaban «8.33», una proyección de −1, o dos Excel idénticos en días distintos. Se actualizaron a las reglas nuevas y cada cambio está explicado en `docs/CASOS-F06.md`, sección 8.
- **Los cuatro recorridos nuevos pasaron hasta el tercer intento.** En el primero pasó 1 de 4 y en el segundo 3 de 4. Tres fallas eran errores míos al escribir la prueba (una cuenta mal hecha: lo necesario era $85,000 y no $45,000). La cuarta sí era del programa: el detalle del objetivo decía «Empieza: vie 1 ene» **sin el año**. Ahora dice «viernes 1 de enero de 2027».
- **La herramienta de conciliación se detuvo la primera vez**: encontró otros archivos que Electron guarda en la misma carpeta y no supo cuál era la base. Era un error de la herramienta, no del programa. Se le dijo cuál leer y terminó sin diferencias.
- **En Windows (GitHub) falló una prueba del punto H06.4** (T205, la que lee el PDF por dentro): los acentos llegaban en otra codificación. Se corrigió la prueba en el punto H06.5 y ese punto ya pasó completo en Windows.

## 5. Lo que sigue sin comprobarse

- **Windows de verdad.** Nadie ha instalado AXIOM en una PC. Los pasos de F06 están en `pruebas/manual-windows.md` (secciones H06.1 a H06.5 y «Auditoría de F06: lo corregido»).
- **Cómo se ven el PDF y el Excel en tu PC.** Aquí se comprobaron sus cifras y su texto. La letra, los márgenes y cómo los abre tu Excel solo se ven en tu máquina.
- **El piloto.** F06 se construyó sin esperar el piloto porque lo pediste así. Una proyección solo dice algo cuando hay meses reales anotados.
- **Mis lecturas del documento.** Que la fecha de inicio sea opcional (y no obligatoria), que lo necesario se redondee hacia arriba, que la proyección tenga tope y que los informes vayan de 2000 a 2200 son decisiones mías donde el documento no da detalle. Están en `ESTADO.md` (L372 a L383) y en las preguntas de abajo.
- **Las preguntas de `docs/PROPUESTA-F06.md`** siguen sin respuesta; se construyó con la opción más conservadora en cada una.

## 6. Qué sigue

```mermaid
flowchart TD
    F06["✅ F06 auditada"] --> F07["🔒 F07 Asistente con IA<br/>necesita tu autorización escrita<br/>y un límite de gasto"]
    F06 --> F08["🔒 F08 Conexiones<br/>necesita permiso de la empresa<br/>y un archivo de muestra del 360"]
    F06 --> F09["📄 F09 Colaboración<br/>solo un diseño para decidir"]
    F06 --> F10["🔧 F10 Evaluación y mejora<br/>lo que se pueda sin tu PC"]
```

1. **F07 (asistente con IA)** no la empiezo. El documento dice: «Sin eso, la fase no inicia». Necesito que me digas (a) si tienes la autorización escrita sobre qué datos pueden salir de la PC y (b) tu límite de gasto mensual.
2. **F08 (conexiones)** tampoco. Necesito saber cuál conexión toca, quién la autorizó, y un archivo de muestra del 360 **con datos ficticios** para conocer sus columnas (no las puedo inventar).
3. **F09 (colaboración)** está «en reserva»: el documento pide solo un diseño de una a tres páginas para decidir, sin código.
4. **F10 (evaluación y mejora)**: puedo actualizar dependencias una por una, medir la rapidez con 10 000 fichas ficticias y revisar el teclado y los textos. El ensayo de recuperación en otra PC y las pruebas de Windows solo las puedes hacer tú.

## 7. Diez preguntas para ti

1. Cuando preparas los objetivos de un año, ¿lo haces antes de que empiece (en diciembre) o ya empezado? Si es antes, ¿prefieres que AXIOM proponga solo «Empieza: 1 de enero» en vez de dejarlo vacío?
2. «Necesario por mes» ahora se redondea hacia arriba (8.34 en lugar de 8.33). ¿Te parece bien, o prefieres ver el número «normal» aunque se quede corto por centésimas?
3. En el último mes la tarjeta ya no dice «Resultado final» hasta que pasa el corte. ¿Tus cortes son siempre fin de mes, o a veces a media quincena?
4. Un porcentaje proyectado se queda en 100 % aunque la línea recta diga más. ¿Hay algún indicador tuyo que sí pueda pasar de 100 % (por ejemplo, «cumplimiento contra presupuesto»)?
5. En el objetivo de crédito, el escenario trabaja en pesos y la tarjeta en porcentaje. ¿Cuál de las dos formas usas tú cuando lo platicas con tu jefe?
6. Al cerrar el año, la nota del informe se conserva sola. ¿Sueles escribir notas en los informes, y para quién?
7. ¿A quién le entregas el informe mensual y qué mira primero: el porcentaje, los pesos o los pendientes?
8. La conciliación ahora dice «Vigente al (día)». ¿Guardas los informes en una carpeta para consultarlos después, o los mandas y ya?
9. ¿Usas el teclado para moverte (Tab, flechas) o casi todo lo haces con el ratón? Con eso sé cuánto más cuidar el teclado en F10.
10. Para seguir con F07 y F08: ¿tienes ya, por escrito, la autorización de la empresa sobre qué datos pueden salir de tu PC? Si no, ¿a quién habría que pedírsela?
