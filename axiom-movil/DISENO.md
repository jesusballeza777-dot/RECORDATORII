# DISEÑO · Nemi 0.9.0 — «el agave del día» y el compañero

Última actualización: 1 de enero de 2027 · versión 0.9.0 (la app cambió de nombre: antes «AXIOM Personal»).

Este documento dice **cómo se ve Nemi y por qué**, para que quien cambie una pantalla no rompa el conjunto.
Lo nuevo de la 0.9.0 está en el apartado **4 bis** (el compañero, los objetivos y el repaso del día).
Sustituye al diseño «Órbita» (0.3.0–0.7.0): se quitaron la bruma animada, la órbita que giraba, el Pulso, los atajos y el anillo del día.

Las capturas están en `evidencia/pantallas/`. Las más útiles para entender el diseño:
`00-resumen-0.9.0.png` (lo nuevo: compañero, objetivos y repaso), `00-resumen-0.8.0.png` (seis pantallas juntas), `52-hoy-honor-dia.png`, `54-hoy-honor-noche.png`, `57-*.png` (cinco tamaños, dos temas, letra al 130 %) y `58-mensaje-no-tapa.png`.
Las hojas `00-antes-y-ahora`, `00-paleta`, `00-resumen` y `00-tamanos` son del diseño anterior y se conservan solo como historia.

---

## 1. La idea en una frase

**Tú hablas, Nemi acomoda y te dice qué sigue; y lo que cumples hace crecer a tu compañero.** La pantalla Hoy contesta tres preguntas de un vistazo:
cuánto llevo (la cifra y el agave), qué sigue (una sola tarjeta) y qué más hay (filas finas). Todo lo demás se quitó de Hoy.

Cuando una función nueva compite con la sencillez, gana la sencillez. Por eso el compañero **no ocupa renglón en Hoy**: vive dentro del encabezado.

## 2. Color: día y noche, la misma calma

Los colores viven **solo** en `interfaz/paletas.ts`. Ninguna pantalla escribe un color a mano (lo vigila la prueba M136).
Se conserva el azul agave de la 0.4.0; no hay tema oscuro con neones.

| Pieza | De día | De noche | Para qué |
|---|---|---|---|
| Fondo | `#EFF4F6` | `#0E191D` | La página |
| Panel | `#FFFFFF` | `#16252B` | Tarjetas, barra de abajo, campos |
| Tinta | `#10252C` | `#E6EFF1` | Texto principal |
| Suave | `#4C6068` | `#9DB2B9` | Texto de apoyo |
| Agave | `#1E6479` | `#86C6D8` | Botón principal, enlaces, lo elegido |
| Letra sobre agave | `#FFFFFF` | `#0E191D` | Texto del botón principal |
| Agave hondo | `#0F4454` | `#12323D` | Encabezado de Hoy, micrófono, icono |
| Agave claro | `#D6EAF1` | `#1D3C47` | Botón secundario, «Quedaron 2 de otros días» |
| Línea | `#D5E0E4` | `#24383F` | Separadores finos |
| Contorno | `#6F838A` | `#6E878F` | Círculos que se tocan |
| Cempasúchil | `#F0BE5A` | `#F0BE5A` | **Solo** «lo que sigue» y el icono |
| Penca cumplida | `#7FBBCB` | `#6FB0C2` | Lo ya hecho, en el agave |
| Penca que falta | `#1A5566` | `#1B424F` | Lo que falta, en el agave |
| Atención | `#7C500F` sobre `#FCEED6` | `#EEC474` sobre `#2F2512` | Avisos que piden algo |
| Error | `#A83634` sobre `#FEEBEB` | `#F4918E` sobre `#3A1D1C` | Lo que falló |

Reglas:

- **El cempasúchil es escaso a propósito.** Es el único color cálido fuerte; si aparece en más lugares deja de señalar «esto sigue».
- **Un hábito no lleva rojo nunca**, ni «fallaste», ni rachas diarias.
- **Contraste medido, no a ojo.** `parejasDe()` lista cada pareja real de letra y fondo; la prueba M130 exige 4.5 para texto y 3 para contornos y dibujos, en los dos temas. Al agregar una pareja nueva, se agrega ahí.
- **El tema sigue al teléfono.** En Ajustes → Apariencia se puede dejar fijo en Claro u Oscuro; la elección viaja con el respaldo.

## 3. Letra

Dos familias, dentro de la app (no se descargan), con licencia SIL OFL en `assets/fuentes/`:

| Familia | Pesos | Para qué |
|---|---|---|
| **Bricolage Grotesque** | 600, 700 | Títulos y cifras: la cifra del día, «Lo que sigue», el nombre de cada pantalla |
| **Figtree** | 400, 600, 700 | Todo lo demás |

- Son **archivos estáticos, uno por peso**. El peso se elige con el nombre de la letra (`F.regular`, `F.semi`, `F.negrita`, `F.titulo`, `F.tituloSemi` en `interfaz/tema.tsx`), **nunca con `fontWeight`**: en Android una letra variable da pesos poco confiables (prueba M137).
- **Escala:** 76 la cifra del día · 38 el título de pantalla · 29 lo que sigue · 18 · 16 · 14.5. **Nada por debajo de 12.5.**
- **Sin mayúsculas sostenidas.** «Lo que sigue», no «LO QUE SIGUE» (prueba M138).
- Textos en español de México, de tú, cortos. Un botón dice exactamente lo que hace: «Hecho», «Mover», «Decidir», «Hacer respaldo».
- Se respeta la letra grande del sistema; la cifra y los títulos grandes tienen tope para no romper el encabezado.

## 4. El agave del día

Es la pieza que identifica a Nemi. Sustituye al anillo.

- **Una penca por cada cosa que toca hoy.** Se llenan de izquierda a derecha. La que sigue va en cempasúchil; las que faltan, tenues.
- **Qué cuenta** (`nucleo/agave.ts`, puro y con pruebas M240–M250): los pendientes planeados para hoy, hechos o no; los hábitos diarios y de lunes a viernes que tocan hoy; y un hábito de N veces por semana **solo** si ya se marcó hoy o si hoy es indispensable para cumplir la semana. Lo de días anteriores no cuenta.
- **Geometría** (la del plan): ángulos repartidos de −78° a 78°; largo `0.92 × tamaño × (1 − 0.16 × |ángulo| / 90)`; ancho `mín(0.30 × tamaño, 2.15 × tamaño / n)`; se pintan primero las de afuera y al final la del centro; borde del color del fondo (3 puntos a tamaño 150).
- **Casos:** una sola cosa → una penca al centro. Cero → cinco pencas tenues y «Planea tu día». Más de doce → doce pencas en proporción, y la cifra dice la verdad.
- **Nunca va solo.** La cifra va escrita al lado («3 de 7») y el lector de pantalla oye «3 de 7 cumplidas hoy».
- Al cumplir, la penca cambia de cempasúchil a «cumplida» en 300 ms. Con «reducir movimiento», cambia sin animación.

## 4 bis. El compañero, los objetivos y el repaso (0.9.0)

El dueño pidió que cumplir se sienta «casi como un juego», con personajes de pixeles «tipo Pokémon» que crecen. Antes de dibujar se revisó qué hacen las apps que lo logran y, sobre todo, **por qué la gente las abandona**.

### Lo que dice la investigación y cómo se usó

| Hallazgo | De dónde | Qué se hizo en Nemi |
|---|---|---|
| Una mascota que crece con el autocuidado engancha sin regañar | Finch (la mascota nunca se muere ni pierde nada) | El compañero **nunca pierde** energía, nivel ni premios |
| Castigar por fallar (perder vida, perder racha) desanima y hace mentir o abandonar | Habitica; estudio de Diefenbach y Müssig (2019) sobre efectos contraproducentes | Sin vida que baja, sin rachas diarias, sin rojo. Si un día no cumples, **amanece triste un rato** (lo eligió el dueño) y se le pasa con una sola cosa |
| La culpa por «dejar morir» a la mascota provoca abandono | Efecto Tamagotchi | Tras 3 días sin nada, **duerme tranquilo**; despierta con lo primero que cumplas |
| Los puntos pueden volverse el fin y tapar el objetivo | Cornell (Woolley y Sharif), «streak creep» | El premio tiene la **forma del objetivo** (una pesa por el gimnasio, un libro por leer); no hay moneda que gastar ni tienda |
| Premio chico y constante, y uno grande de vez en cuando | Pokémon Sleep, Pikmin Bloom | +2 de energía por marca, +5 al cumplir la semana, y **sube de nivel** con festejo y su sonido |

### El compañero

- **Diez, a elegir uno:** ajolote, colibrí, xolo, jaguar, teporingo, tlacuache, tortuga, tecolote, monarca y nopal. Arte original de cuadritos (16 × 16), con fauna y flora de México; ninguno copia a un personaje existente.
- **Tres etapas:** cría (nivel 1), joven (nivel 3) y grande (nivel 6). Cada etapa es un dibujo más grande y con más detalle.
- **Cuatro ánimos**, con la misma cara: *feliz* (hoy ya cumpliste algo; respira más alto), *tranquilo*, *triste* (ayer tocaba algo y no se marcó nada: chapitas apagadas y una lágrima) y *dormido* (tres días o más sin nada: ojos cerrados).
- **Antes de elegir es un huevo.** Lo cumplido antes de elegirlo también cuenta: nace con la energía que ya te ganaste.
- **Todo sale de lo guardado** (`nucleo/companero.ts`, puro): no hay tabla de puntos. Por eso Deshacer una marca también deshace su premio, y un respaldo trae al compañero idéntico.
- **Dónde vive:** en el encabezado de Hoy, parado sobre la tarjeta «Lo que sigue», dentro de un disco claro para que se distinga del fondo hondo. Se toca y abre su pantalla. Si no cabe (teléfono bajo, acostado o letra muy grande) no se pinta ahí; su tarjeta sigue en Hábitos y en Logros.
- **Colores del dibujo:** viven en `nucleo/criaturas.ts`, junto al dibujo, como los de una foto. Es la única excepción a «los colores solo en `paletas.ts`». Premios y compañero se pintan sobre un disco o una tarjeta clara en los dos temas.

### Los objetivos

- **«¿Qué quieres lograr?»** ofrece catorce, agrupados por cualidad (fuerza, salud, mente y orden), más «Otro: lo escribo yo».
- Al tocar uno se eligen **los días** (siete botones redondos: L M X J V S D), **con cuántos cumple la semana** («con 4» si un día no se puede), **la hora aproximada** y si avisa. Abajo se lee el resumen antes de guardar.
- Un objetivo es un hábito de siempre con dos datos más (días y clase): todo lo que ya funcionaba (voz, avisos, reportes, respaldo) sigue igual.
- Con días elegidos, el objetivo aparece en Hoy **solo esos días**. Si un día no se pudo, dice «Puedes reponerlo otro día de esta semana».

### El repaso del día

- A las **10:00 pm** (se cambia o se apaga en Ajustes; era 9:30 pm y el dueño la recorrió para que no llegue junto con su aviso de meditar) llega un solo aviso: **«¿Cumpliste hoy?»**. No suena si ya marcaste todo.
- Al tocarlo se abre el repaso: tus objetivos de hoy con su círculo y, debajo, los pendientes de hoy. **Un toque por cada uno que sí hiciste.** Lo que no marques se queda así, sin regaños.

### Sonido

- Dos sonidos cortitos hechos para Nemi (menos de un segundo, tipo marimba): uno al ganar un premio y otro al subir de nivel. Se apagan en Ajustes. **Salen por el volumen de multimedia del teléfono (con ese volumen en cero no se oyen) y no interrumpen tu música.** Nemi sigue sin vibrar y sin hablar.

## 5. Hoy, de arriba abajo (medido en 412 × 892)

| | Pieza | Detalle |
|---|---|---|
| a | **Encabezado en agave hondo**, hasta el borde de arriba | Fecha, buscar y ajustes · cifra «3 de 7» · «Te quedan cuatro para hoy» · el agave a la derecha, con la base detrás de la tarjeta · **el compañero a la izquierda**, parado sobre la tarjeta. Unos 350 de alto (no creció). |
| b | **Tarjeta «Lo que sigue»**, montada sobre el encabezado | Título, hora, cuánto falta («en 10 horas»), el estado real del aviso, y dos botones: **Hecho** y **Mover**. |
| c | El resto de hoy | Filas con línea fina. Sin tarjeta por fila. El círculo completa; el texto abre. |
| d | Hábitos de hoy | Círculos de 56 con su icono, su nombre y su semana («2 de 4»). Lleno = hecho hoy. |
| e | **Una** fila: «Quedaron 2 de otros días» | Con «Decidir». Conservan su fecha; nada se pasa solo. |
| f | **Un** aviso, si aplica | Por este orden: aviso sin programar → respaldo pendiente → sugerencia de «Nemi nota». |

- Con 3 pendientes y 4 hábitos, **a, b y e se ven sin deslizar** (recorrido P37).
- **Lo que sigue** es el pendiente de hoy con el aviso más cercano; si no hay avisos, el primero de la lista; si ya no quedan pendientes, el hábito de hoy que falta.
- **«Aviso programado» solo aparece cuando el teléfono lo confirmó.** Si no, la tarjeta dice lo que pasa («por programar», «sin programar»).
- **Mover:** si el pendiente tiene un aviso vivo, abre su ficha (día y hora se deciden juntos); si no, ofrece «Mañana» o «Elegir otro día». Todo se puede deshacer.
- **Sin hábitos todavía**, debajo de la tarjeta aparece un solo botón: «Elegir mi primer objetivo».
- **Se quitó de Hoy:** el Pulso, los tres atajos, los botones Dictar y Escribir y el botón +. Hábitos, notas y reportes se abren desde Ajustes (arriba de todo) hasta que llegue la navegación de la fase 2. El + sigue en Agenda, Metas y Logros.

## 6. Las demás pantallas

El mismo sistema, para que no parezcan dos apps:

- **Título grande** (38) arriba a la izquierda; buscar, ajustes y + a la derecha.
- **Pantallas interiores:** «‹ Regresar» arriba y el título (32) debajo.
- **Secciones** con un letrero chico en agave («Día planeado», «Aviso», «Historial · 3»), sin línea ni mayúsculas.
- **Tarjetas** solo para lo que agrupa de verdad (una meta, un formulario). Las listas van en filas finas.
- **Botones:** uno principal por pantalla (agave lleno), los demás en agave claro o con contorno. Radio 16.
- **Interruptores:** se toca toda la fila, no solo la palanca.
- **Barra de abajo:** plana, de orilla a orilla, con el micrófono al centro, más grande y un poco levantado. En esta fase sigue teniendo Hoy, Agenda, Voz, Metas y Logros; los cuatro lugares (Hoy, Plan, Notas, Progreso) son la fase 2.
- **Mensaje con Deshacer:** flota justo encima de la barra. La página deja ese hueco al final, así nunca tapa un botón ni la última fila (recorrido P41).

## 7. Movimiento

- Máximo **300 ms** (`MS` en `interfaz/vivo.tsx`) y nunca bloquea un toque: nada animado recibe toques.
- Se mueve poco: la pantalla que entra (220 ms), la palomita al completar, la penca que se pinta, el anillo de una meta.
- **Lo único que se mueve sin parar** son dos cosas, con el mismo ciclo (`useLatido`): las barras y el halo del micrófono **mientras escucha**, y el compañero, que **respira** apenas un par de puntos mientras está despierto (feliz o tranquilo). Triste o dormido se queda quieto.
- Al ganar energía el compañero da **un brinquito** (260 ms), una sola vez.
- Con «reducir movimiento» del teléfono, todo cambia sin animación desde el primer instante (recorrido P41).
- La app no vibra y no habla. Desde la 0.9.0 puede hacer dos sonidos cortos, que se apagan en Ajustes.

## 8. Icono y arranque

- **Icono adaptable:** el agave de cinco pencas en cempasúchil sobre agave hondo, dentro de la zona segura, con su «piña» (el corazón redondo) cerrando la base.
- **Versión de un color** para los iconos temáticos de Android 13 o posterior.
- **Icono de aviso:** el mismo agave en blanco sobre transparente; Android lo tiñe con el agave de la marca.
- **Pantalla de inicio:** agave hondo con el agave en cempasúchil; de noche, el hondo de noche.
- Todo sale del mismo dibujo que la app: `npm run iconos` (`herramientas/iconos.mjs`) usa la geometría de `nucleo/agave.ts` y los colores de `interfaz/paletas.ts`. La prueba M140 comprueba que la configuración use esos archivos y esos colores.

## 9. Tamaños y accesibilidad

- De borde a borde, respetando los márgenes seguros (barra de estado arriba, barra de gestos abajo).
- **Zonas de toque de 48 o más** en todas las pantallas (recorrido P40).
- Contenido con ancho máximo de 560: en tableta o plegable se centra.
- Probado en la vista previa en **320×568, 360×740, 412×892, 600×960 y acostado (892×412)**, en los dos temas, con letra normal y al 130 % (recorrido P39): nada se sale a lo ancho y «Lo que sigue» conserva sus dos botones.
- Cada dibujo tiene su etiqueta para el lector de pantalla; los adornos están ocultos para él.

## 10. Reglas para quien cambie el diseño

1. Un color nuevo entra por `interfaz/paletas.ts`, en los dos temas, con su pareja en `parejasDe()`. La única excepción son los dibujos de cuadritos (`nucleo/criaturas.ts`).
2. Una letra nueva no entra: hay cinco archivos y alcanzan. Nunca `fontWeight`.
3. Nada por debajo de 12.5 ni en mayúsculas sostenidas.
4. Hoy no crece: si algo nuevo quiere vivir en Hoy, tiene que caber en una de las seis piezas (a–f) o quitar otra cosa.
5. El cempasúchil es solo para lo que sigue.
6. Todo lo que se toca mide 48 o más y dice exactamente lo que hace.
7. Ninguna animación pasa de 300 ms, ni corre sin parar (salvo el micrófono que escucha y el compañero que respira), ni bloquea un toque.
8. El compañero **nunca castiga**: no pierde energía, nivel ni premios, y ningún texto dice «fallaste». Si una idea nueva necesita quitarle algo, no entra.
9. Un dibujo de cuadritos se pinta a un tamaño múltiplo de 16 (8 los premios): si no, los cuadritos salen borrosos.
10. Después de cambiar algo: `npm run previa && npm run pantallas`, **abrir las capturas** y corregir lo que se vea mal.

## 11. Lo que no se ha visto (solo el teléfono lo dice)

- Las dos letras en un Honor real: grosor, tamaño y que Android las tome por su nombre de archivo.
- El tema automático al cambiar el teléfono a oscuro (no se instaló `expo-system-ui`; el proyecto usa el tema DayNight de Android, que sigue al teléfono, pero nadie lo ha visto).
- El icono adaptable en el lanzador de MagicOS (círculo, cuadrado redondeado o temático) y el icono chico del aviso.
- La pantalla de inicio y el paso de ella al encabezado de Hoy.
- El dibujo de borde a borde con la barra de gestos y con la de tres botones.
- Los colores en una pantalla AMOLED, de noche con poco brillo y bajo el sol.
- La sombra de la tarjeta «Lo que sigue» (`boxShadow`). Si Android no la dibuja, de día la tarjeta se distingue por ser blanca sobre el encabezado y, de noche, por su borde.
- La letra grande del sistema de verdad (aquí se simuló agrandando cada texto al 130 %).
- TalkBack leyendo el agave, los círculos de hábitos y los interruptores.
- **Los cuadritos del compañero en la pantalla del Honor:** que se vean nítidos (no borrosos) y que respire suave.
- **Los dos sonidos:** volumen, que con multimedia en cero no se oigan y que no corten la música.
- **El aviso «¿Cumpliste hoy?»** a las 10:00 pm y que al tocarlo abra el repaso.

## 12. Diez preguntas para el dueño (sobre lo nuevo de la 0.9.0)

El dueño ya contestó varias en tarjetas (tamaño, detalle del dibujo, premios, tono, repaso). Sus respuestas y lo que cambian están en `ESTADO_MOVIL.md`, sección 4 decies.

1. De los diez compañeros, ¿cuál elegiste y por qué? ¿Hay alguno que no te guste o que cambiarías por otro animal?
2. ¿El estilo de cuadritos es lo que imaginabas, o lo quieres más detallado (dibujos más grandes, más colores)?
3. ¿Está bien que el compañero viva en el encabezado de Hoy, chiquito, o lo quieres más grande y protagonista?
4. ¿El ritmo de crecer te parece bien? Hoy, cumpliendo unas cinco cosas al día, pasa a «joven» en unas dos semanas y a «grande» en unas seis.
5. Cuando se pone triste, ¿se siente como un empujoncito amable o como regaño?
6. ¿Los premios (pesa, libro, gota…) te dicen algo, o prefieres que además sirvan para algo: darle de comer, vestirlo, decorar su cuarto?
7. ¿Los dos sonidos te gustan? ¿Más fuertes, más suaves, otro tipo de sonido?
8. El repaso llegaba a las 9:30 pm, la misma hora que tu aviso de «Meditar 30 minutos». **Contestado: pasa a las 10:00 pm (0.9.1).**
9. ¿Faltan objetivos en la lista? Dime cuáles usarías tú (por ejemplo: piano, tender la cama, no refresco, ahorrar).
10. ¿El nombre «Nemi» se queda, o después de verlo en tu teléfono quieres probar otro?
