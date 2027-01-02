# DISEÑO · Nemi 0.10.0 — «el agave del día» y el compañero

Última actualización: 1 de enero de 2027 · versión 0.10.0 (la app cambió de nombre en la 0.9.0: antes «AXIOM Personal»).

Este documento dice **cómo se ve Nemi y por qué**, para que quien cambie una pantalla no rompa el conjunto.
Lo de la 0.9.0 está en el apartado **4 bis** (el compañero, los objetivos y el repaso del día) y lo de la 0.10.0 en el **4 ter** (cuidarlo, que flote, lo que dice y «Mi avance»).
Sustituye al diseño «Órbita» (0.3.0–0.7.0): se quitaron la bruma animada, la órbita que giraba, el Pulso, los atajos y el anillo del día.

Las capturas están en `evidencia/pantallas/`. Las más útiles para entender el diseño:
`00-resumen-0.10.0.png` (flotante, cuidado, mensajes y «Mi avance»), `00-companeros-32.png` (los diez compañeros y los premios), `00-resumen-0.9.0.png` (compañero, objetivos y repaso), `00-resumen-0.8.0.png` (seis pantallas juntas), `52-hoy-honor-dia.png`, `54-hoy-honor-noche.png`, `57-*.png` (cinco tamaños, dos temas, letra al 130 %) y `58-mensaje-no-tapa.png`.
Las hojas `00-antes-y-ahora`, `00-paleta`, `00-resumen` y `00-tamanos` son del diseño anterior y se conservan solo como historia.

---

## 1. La idea en una frase

**Tú hablas, Nemi acomoda y te dice qué sigue; y lo que cumples hace crecer a tu compañero.** La pantalla Hoy contesta tres preguntas de un vistazo:
cuánto llevo (la cifra y el agave), qué sigue (una sola tarjeta) y qué más hay (filas finas). Todo lo demás se quitó de Hoy.

Cuando una función nueva compite con la sencillez, gana la sencillez. Por eso el compañero **no ocupa renglón en Hoy**: vive dentro del encabezado.

## 2. Color: día y noche, la misma calma

Los colores viven **solo** en `interfaz/paletas.ts`. Ninguna pantalla escribe un color a mano (lo vigila la prueba M136).
Se conserva el azul agave de la 0.4.0; no hay tema oscuro con neones.

**Desde la 0.11.0, «Agave suave».** El dueño pidió cambiar «un poco» la paleta por colores más amables. Es la misma familia con menos peso: el agave hondo del encabezado se aclaró (de `#0F4454` a `#1F6977`), la tinta dejó de ser casi negra (de `#10252C` a `#1A2F34`), el fondo perdió frío (de `#EFF4F6` a `#F2F6F6`) y el cempasúchil se volvió color miel (de `#F0BE5A` a `#F4C56E`). Nada perdió lectura: todas las parejas de letra y fondo pasan el contraste (M130), y M133 mide que el encabezado de verdad pesa menos.

| Pieza | De día | De noche | Para qué |
|---|---|---|---|
| Fondo | `#F2F6F6` | `#111C1F` | La página |
| Panel | `#FFFFFF` | `#19282C` | Tarjetas, barra de abajo, campos |
| Tinta | `#1A2F34` | `#E8F0F1` | Texto principal |
| Suave | `#4F6468` | `#A1B5B9` | Texto de apoyo |
| Agave | `#1F6C7E` | `#8FCAD8` | Botón principal, enlaces, lo elegido |
| Letra sobre agave | `#FFFFFF` | `#111C1F` | Texto del botón principal |
| Agave hondo | `#1F6977` | `#17393F` | Encabezado de Hoy, micrófono, icono |
| Agave claro | `#DCEEF1` | `#203F46` | Botón secundario, «Quedaron 2 de otros días» |
| Línea | `#D9E4E4` | `#283C41` | Separadores finos |
| Contorno | `#718689` | `#72898D` | Círculos que se tocan |
| Cempasúchil | `#F4C56E` | `#F4C56E` | **Solo** «lo que sigue» y el icono |
| Penca cumplida | `#9DD0D8` | `#78B7C2` | Lo ya hecho, en el agave |
| Penca que falta | `#2C7C8A` | `#1F4750` | Lo que falta, en el agave |
| Atención | `#7A5212` sobre `#FCF0DA` | `#EEC77C` sobre `#312714` | Avisos que piden algo |
| Error | `#A63D3B` sobre `#FDEDEC` | `#F39A97` sobre `#3B201F` | Lo que falló |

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

> **Desde la 0.16.0 el encabezado de Hoy ya no lleva este dibujo**: el dueño pidió quitarlo («El diseño que parece de agave… al principio elimínala»). Quedan la cifra y la frase. Lo que sigue describe cómo fue de la 0.8.0 a la 0.15.0 y cómo se sigue dibujando en el **widget de Hoy**, que no se tocó. Ver «Hoy sin el dibujo de pencas», al final.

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

- **Diez, a elegir uno:** ajolote, colibrí, xolo, jaguar, teporingo, tlacuache, tortuga, tecolote, monarca y nopal. Arte original de cuadritos (16 × 16 en la 0.9.0; **32 × 32 desde la 0.10.0**), con fauna y flora de México; ninguno copia a un personaje existente.
- **Tres etapas:** cría (nivel 1), joven (nivel 3) y grande (nivel 6). Cada etapa es un dibujo más grande y con más detalle.
- **Cuatro ánimos**, con la misma cara: *feliz* (hoy ya cumpliste algo; respira más alto), *tranquilo*, *triste* (ayer tocaba algo y no se marcó nada: chapitas apagadas y una lágrima) y *dormido* (tres días o más sin nada: ojos cerrados).
- **Antes de elegir es un huevo.** Lo cumplido antes de elegirlo también cuenta: nace con la energía que ya te ganaste.
- **Todo sale de lo guardado** (`nucleo/companero.ts`, puro): no hay tabla de puntos. Por eso Deshacer una marca también deshace su premio, y un respaldo trae al compañero idéntico.
- **Dónde vive:** desde la 0.10.0 **flota** en todas las pantallas (apartado 4 ter). Si el dueño lo guarda en Ajustes, vuelve a donde vivía en la 0.9.0: en el encabezado de Hoy, parado sobre la tarjeta «Lo que sigue», dentro de un disco claro para que se distinga del fondo hondo. Se toca y abre su pantalla. Si no cabe (teléfono bajo, acostado o letra muy grande) no se pinta ahí; su tarjeta sigue en Hábitos y en Logros.
- **Colores del dibujo:** viven en `nucleo/criaturas.ts`, junto al dibujo, como los de una foto. Es la única excepción a «los colores solo en `paletas.ts`». Premios y compañero se pintan sobre un disco o una tarjeta clara en los dos temas.

### Los objetivos

- **«¿Qué quieres lograr?»** ofrece veinte (catorce en la 0.9.0), agrupados por cualidad (fuerza, salud, mente y orden), más «Otro: lo escribo yo».
- Al tocar uno se eligen **los días** (siete botones redondos: L M X J V S D), **con cuántos cumple la semana** («con 4» si un día no se puede), **la hora aproximada** y si avisa. Abajo se lee el resumen antes de guardar.
- Un objetivo es un hábito de siempre con dos datos más (días y clase): todo lo que ya funcionaba (voz, avisos, reportes, respaldo) sigue igual.
- Con días elegidos, el objetivo aparece en Hoy **solo esos días**. Si un día no se pudo, dice «Puedes reponerlo otro día de esta semana».

### El repaso del día

- A las **10:00 pm** (se cambia o se apaga en Ajustes; era 9:30 pm y el dueño la recorrió para que no llegue junto con su aviso de meditar) llega un solo aviso: **«¿Cumpliste hoy?»**. No suena si ya marcaste todo.
- Al tocarlo se abre el repaso: tus objetivos de hoy con su círculo y, debajo, los pendientes de hoy. **Un toque por cada uno que sí hiciste.** Lo que no marques se queda así, sin regaños.

### Sonido

- Dos sonidos cortitos hechos para Nemi (menos de un segundo, tipo marimba): uno al ganar un premio y otro al subir de nivel. Se apagan en Ajustes. **Salen por el volumen de multimedia del teléfono (con ese volumen en cero no se oyen) y no interrumpen tu música.** Nemi sigue sin vibrar y sin hablar.

## 4 ter. Cuidarlo, que flote y lo que dice (0.10.0)

Lo pidió el dueño con sus palabras: «flotando en la aplicación, quiero que tenga gestos dinámicos y te dé mensajes sobre algo a mejorar o un pendiente», y que los premios sirvan para «mantenerlo saludable en diversos aspectos y que queden de registro de mi avance».

### El compañero flotante

- **Un disco de 72** con borde del color de acento, sobre el disco claro de siempre (los dibujos se pintan igual en los dos temas). Dentro, el compañero a 64.
- **Dónde puede estar:** pegado a la orilla izquierda o derecha (a 10 puntos), a la altura que el dueño elija dentro de una franja: debajo del encabezado (64 puntos libres) y encima de la barra, del micrófono y del mensaje con Deshacer. Las cuentas están en `nucleo/burbuja.ts` y se prueban en cinco tamaños (M284, P48).
- **No aparece** en su propia pantalla ni en la de elegirlo, ni con el teclado abierto.
- **Un toque** abre o cierra el globo. **Arrastrarlo** lo cambia de lugar y el lugar se recuerda. Arrastrar no es tocar.
- **Puntito ámbar:** tiene premios guardados que le hacen falta. Es el único aviso; no hay números ni rojo.
- **Se puede guardar** (Ajustes → «Compañero flotante»). Si compite con la sencillez, gana la sencillez.

### El globo

- Tarjeta clara con borde de acento, junto al compañero, del lado donde haya espacio; arriba o abajo de él según dónde quepa. Nunca más ancha que la columna de lectura.
- Arriba, el nombre en versalitas; el texto (máximo 150 letras); un botón con lo que propone («Darle premios», «Marcar», «Verlo»…); y «Cómo está» cuando el botón no lleva ya a su pantalla. ✕ de 48×48.
- **Se va solo**: a los 14 segundos, a los 9 si es un festejo, y al cambiar de pantalla.
- **Tono:** motivador, de tú, con signos de admiración sin abusar. Nunca «fallaste», «deberías» ni «tienes que». Nunca promete avisar.

### Cómo está (las barras)

- Cuatro barras delgadas con su nombre y, a la derecha, el número y una palabra: «68 · Bien». **Nunca solo color:** Baja, Bien o Alta siempre se leen. Sin estrenar dice «Sin estrenar»; sin objetivos de esa cualidad, «En pausa» (atenuada).
- La barra baja **no se pinta de rojo**: usa el mismo color de acento que las demás, más corta. La frase de arriba lo dice con cariño («A Balam le falta fuerza. Con un premio se repone.»).
- Los premios guardados son discos de 32 con su cuenta. Tocar uno se lo da. «Darle lo que necesita» es el botón principal de la pantalla cuando hay algo que darle.
- **Radiante:** un brillo pequeño junto al dibujo. **Cansado:** ojos entrecerrados. **Corona:** desde el nivel 10, sobre la cabeza, calculada a partir de los ojos del dibujo.

### Mi avance

- Una sola columna, de lo general a lo particular: cuatro números grandes, las últimas ocho semanas en barras (una medida, un solo color, con el número encima), récords, premios ganados, la línea de tiempo de cómo ha crecido y el registro de lo que se le ha dado. Al final, las fuentes de los datos curiosos.
- Vacía, invita a empezar («Aquí se va a escribir tu historia»); no muestra ceros.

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
- **Barra de abajo:** plana, de orilla a orilla, con el micrófono al centro, más grande y un poco levantado. Desde la 0.12.0 son **cinco lugares: Hoy · Plan · micrófono · Biblioteca · Progreso**, y cada uno (menos Hoy) trae arriba sus secciones en una fila de opciones; ver «El asistente que se ve (0.12.0)» al final.
- **Mensaje con Deshacer:** flota justo encima de la barra. La página deja ese hueco al final, así nunca tapa un botón ni la última fila (recorrido P41).

## 7. Movimiento

- Máximo **300 ms** por paso (`MS` en `interfaz/vivo.tsx`) y nunca bloquea un toque: nada animado recibe toques.
- El movimiento vive en **dos archivos** y en ningún otro (M141): `interfaz/vivo.tsx` (pantalla que entra, palomita, penca, anillo, latido) e `interfaz/gestos.tsx` (gestos del compañero, parpadeo y el acomodo del flotante al soltarlo).
- Se mueve poco: la pantalla que entra (220 ms), la palomita al completar, la penca que se pinta, el anillo de una meta.
- **Lo que se mueve sin parar** son dos cosas, con el mismo ciclo (`useLatido`): las barras y el halo del micrófono **mientras escucha**, y el compañero, que **respira** apenas un par de puntos mientras está despierto. Triste o dormido se queda quieto.
- **Gestos (0.10.0):** de **un solo disparo**, 4 pasos de 220 ms: *saluda* al abrir, *bosteza* si es de noche, *festeja* al cumplir y *come* al recibir un premio. Ninguno se repite solo.
- **Parpadeo (0.10.0):** cada 2.6 a 5.4 segundos cierra los ojos 130 ms. Es un cambio de dibujo, no una animación.
- Al soltar el flotante se acomoda en su orilla en 200 ms.
- Con «reducir movimiento» del teléfono, todo cambia sin animación desde el primer instante: sin gestos, sin parpadeo y sin acomodo (P41, P48, M284).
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
- **El flotante con el dedo (0.10.0):** arrastrarlo, soltarlo, que se esconda con el teclado; gestos y parpadeo en la pantalla real; los dibujos de 32×32 dentro del disco de 72.

## 12. Diez preguntas para el dueño (sobre lo nuevo de la 0.10.0)

Las de la 0.9.0 ya se contestaron y con eso se hizo esta versión (`ESTADO_MOVIL.md`, sección 4 decies). Las de ahora:

1. ¿El compañero flotante te queda bien de tamaño, o lo quieres más chico o más grande?
2. ¿Dónde lo dejaste al final: abajo a la derecha, como viene, o en otro lado?
3. ¿El globo con su mensaje se queda el tiempo justo, o se va muy rápido o estorba?
4. De los gestos (saluda, bosteza, festeja, come, parpadea), ¿cuál te gustó y cuál sobra? ¿Qué otro gesto le pondrías?
5. Los dibujos de 32×32: ¿ya tienen el detalle que querías? ¿Cuál compañero mejorarías primero?
6. Las barras dicen «68 · Bien». ¿Prefieres ver el número, solo la palabra, o caritas?
7. Cuando una barra está baja no se pinta de rojo, solo se acorta. ¿Se entiende, o quieres que se note más?
8. Los premios nuevos (medalla, trofeo, corona, hoja, corazón): ¿se distinguen bien en chiquito?
9. «Mi avance»: ¿se lee fácil de arriba abajo? ¿Qué pondrías hasta arriba?
10. ¿El tema oscuro con el compañero flotante se ve bien de noche, o el disco claro brilla demasiado?

## La voz que se ve (0.11.0)

- **«Entendí»**: lo que Nemi leyó va en tres fichas (día, hora, tipo). Tocar una abre su panel ahí mismo; nada se guarda hasta confirmar. La idea viene de las apps que resaltan lo que entendieron de la frase.
- **El tipo** es una etiqueta chica con icono y palabra, en el color de apoyo. Nunca es solo color. «General» no se pinta: sin etiqueta también se entiende. En pantalla acostada no se pinta en «Lo que sigue», porque empuja los botones.
- **Una pregunta, dos botones**: «Hoy 18:30 / Mañana 06:30». Nunca una lista larga.
- **La respuesta a una pregunta** es una tarjeta con una frase y los pendientes de los que habla, para abrirlos. No es un mensaje que desaparece.
- **Partes del día** en Hoy: letreros «En la tarde · 2» solo cuando hay cuatro o más pendientes y al menos dos partes.
- **Posponer**: fichas «Mañana · El sábado · El lunes · Elegir otro día». Solo las que son un día distinto y cercano.
- **«Lo que Nemi sabe de ti»**: cada cosa aprendida dice de dónde salió y tiene su «Olvidar».

## El asistente que se ve (0.12.0)

El asistente no tiene cara nueva: **es el compañero**. Por eso no hay pantalla «de chat» con otro estilo; la plática usa las mismas tarjetas, letras y colores que el resto.

- **La barra y sus secciones.** Cinco lugares abajo. Al entrar a Plan, al micrófono, a Biblioteca o a Progreso aparece arriba una fila de opciones (Agenda · Metas · Hábitos, etc.). Es la misma pieza `Opciones` de Ajustes: se lee como un grupo donde solo una está elegida. Cada lugar recuerda en qué sección lo dejaste. El micrófono del centro **siempre** abre Guardar.
- **Platicar.** La caja para escribir va **arriba**, no abajo: así el teclado no la tapa y la respuesta más nueva queda pegada a ella. Los turnos van del más nuevo al más viejo. Vacía, enseña al compañero saludando y unas sugerencias que se tocan.
- **Una respuesta** es una tarjeta: la frase, los numeritos de sus fuentes, una etiqueta de certeza con palabra e icono (**Verificado**, **Probable**, **No verificado**; nunca solo color) y abajo las fuentes como renglones que se tocan («Póliza del auto · página 2»). «No verificado» va con el tono de cuidado, pero el texto sigue en tinta y lleva su icono: el color nunca es lo único que lo dice.
- **Una propuesta** es otra tarjeta, con borde de agave: dice qué quiere guardar con todas sus letras («Pagar la luz — el lunes 18 de enero, sin aviso») y dos botones del mismo tamaño, **Aprobar** y **No**. Aprobada, cambia a «Guardado» con **Deshacer**. Si salió de un papel, lo dice.
- **«Contestó Claude. La certeza la calculó Nemi.»** va en letra de apoyo bajo la respuesta cuando participó Claude. Arriba de la plática siempre se lee quién contesta: «Contesto dentro de tu teléfono. Nada sale a internet.»
- **La tarjeta «Esto va a salir de tu teléfono»** aparece antes de leer una foto o un PDF: qué sale, a dónde, cuánto cuesta más o menos, y dos botones. Es la única pantalla de Nemi que usa el tono de alerta sin que haya un error.
- **El tablero** son cuatro tarjetas grandes, una por pregunta («¿cómo voy?», «¿qué guarda Nemi?», «¿qué hizo el asistente?», «¿cómo está mi compañero?»). Cada una tiene **una cifra grande** y debajo sus detalles. Las barras de la semana son siete barras finas del mismo color, con el día de hoy marcado; no hay gráficas de pastel ni dos escalas.
- **El ropero** son fichas redondas de 56 con la prenda dibujada en cuadritos. La que trae puesta lleva anillo de agave y una palomita; las que faltan van tenues y **dicen cómo se ganan** («Día 7 contigo»), nunca un candado.
- **Su cuarto** es un dibujo de 80 × 52 cuadritos que se pinta a múltiplos enteros: pared, piso, ventana, y lo que vaya ganando. Empieza con tres cosas (ventana, tapete y planta), nunca vacío, y nunca pierde nada.
- **Los avisos de cada tres horas** (cada dos en la 0.12.0) usan el mismo icono y el mismo tono que los demás. Con «ocultar contenido» no nombran ningún pendiente («Tienes algo más tarde. Toca para verlo.»).

Reglas nuevas para quien cambie esto:

11. **Un dato sin fuente no se pinta como dato.** Si una respuesta no puede decir de dónde salió, va como «No verificado» o como «No lo encontré».
12. **Nada del asistente se guarda sin una tarjeta con Aprobar.** Ni «por esta vez», ni con Claude.
13. **Lo que sale del teléfono se anuncia antes, no después**, con su botón de «No».
14. **El asistente nunca regaña ni presume**: no dice «como IA», no dice «fallaste», y si no sabe, lo dice corto.

## Fotos, recibos y lo demás de la 0.13.0

- **La foto no es el protagonista: lo es lo que se entendió.** Después de tomarla, la pantalla enseña primero el texto («Esto leyó tu teléfono», en un campo que se corrige) y luego un panel **«Lo que entendí»** con tres renglones cortos: qué papel es, cuándo vence y cuánto es. La foto misma no se guarda ni se muestra.
- **El pendiente de pago se propone, no se impone.** Va en el mismo panel, con su interruptor encendido y su porqué en una línea («Vence el 20 de enero: te lo propongo 4 días antes»). Al guardar, el mensaje trae **«Deshacer el pendiente»**.
- **Si hay dos fechas, se pregunta con fichas** (una por fecha). Nunca se elige sola.
- **«Leído en tu teléfono»** acompaña al papel en la lista, igual que «leído con Claude»: siempre se sabe quién lo leyó.
- **Platicar abre con un panel de saludo** («Buenos días.» y el resumen en un párrafo). Es del mismo tono que una respuesta, sin burbuja ni botón: no pide nada. Con plática previa, debajo ofrece tres preguntas de un toque.
- **La meta dictada** usa el formulario de siempre con una nota arriba: «Esto entendí. Falta…». Lo que faltó queda vacío, no con un valor inventado.
- **El reto a elegir** son dos fichas dentro de la tarjeta del reto; la elegida lleva la palomita. Sin elegir queda la primera: no hay pantalla que estorbe el lunes.
- **Sus gestos**: diez fichas; al tocar una, el compañero la hace una vez y abajo dice cuándo ocurre. Siguen las reglas de movimiento de siempre (una vez, menos de un segundo, nada con «reducir movimiento»).
- **Respaldo automático**: una sola tarjeta con interruptor. Apagado explica en una línea qué hará; encendido dice dónde guarda y cuándo toca el siguiente. Los fallos se dicen en ámbar, sin rojo.

## Widgets, la guía de avisos y el plan (0.14.0)

- **Los widgets son el agave y el compañero, no una app chiquita.** Tres piezas: **Dictar** (una pastilla del color de acento con el micrófono: un toque y se abre escuchando), **Hoy** (el agave del día a la izquierda con la cifra que falta; a la derecha la frase y hasta tres renglones) y **Mi compañero** (su dibujo de pixeles, su nombre y una línea de cómo está). Mismo fondo de acento, esquinas redondas de 22 y letras blancas: se reconocen como de Nemi sin leer.
- **El widget dice cuánto falta, no cuánto llevas mal.** «Te quedan dos para hoy», «Cumpliste todo lo de hoy», «Planea tu día». Sin rojo y sin rachas (regla 6).
- **Con «ocultar contenido» el widget dice cuántos, no cuáles.** Es el mismo interruptor de los avisos: un solo lugar decide qué se ve con el teléfono en la mesa.
- **Si no sabe, lo dice:** «Abre Nemi para ponerlo al día». Nunca enseña el día de ayer como si fuera hoy.
- **Siguen el claro u oscuro del teléfono**, no el tema de Nemi: viven en la pantalla de inicio, junto a los demás.
- **La pantalla «Widgets»** los enseña dibujados con los datos del momento, cada uno en su tarjeta con una línea de para qué sirve, y al final cómo ponerlos a mano. En el teléfono, además, un botón «Ponerlo en mi pantalla de inicio».
- **«Haz que tus avisos lleguen» es una lista numerada, no un asistente de pasos.** Cuatro tarjetas con su número, un botón que abre el ajuste y «Ya lo hice», que se vuelve «✓ Hecho». Se puede hacer en desorden y dejar a medias. El aviso de prueba va abajo, en su propia tarjeta, con un solo botón; su resultado se dice en una frase («Tus avisos sí llegan») y, si no llegó, en ámbar y con qué revisar.
- **El plan de un hábito se escribe con fichas y se lee como frase.** Seis momentos de un toque llenan el «cuándo»; debajo, el lugar. Lo de «qué podría estorbar» está más abajo y es opcional: quien no lo quiere ni lo ve como obligación. Ya guardado no es un formulario: es una frase en la ficha del hábito, con «Cambiar» y «Quitar».
- **La respuesta de Claude que llega** ocupa el lugar de «lo está viendo…», con la misma letra de una respuesta y sin las marcas de fuente; al terminar, se cambia por la respuesta completa con sus fuentes y su certeza. No parpadea ni trae cursor: respeta «reducir movimiento» porque no hay animación, solo texto que crece.
- **Avisos en Ajustes:** un interruptor y, debajo, dos opciones («Uno o dos al día», «Cada tres horas») con una línea que explica la elegida. Apagados, las opciones se esconden.

## Lo que llegó con las diez respuestas (0.15.0)

- **El widget de Hoy enseña los títulos.** El dueño los quiso ver. Es un interruptor propio de la pantalla «Widgets» («Mostrar los títulos»), encendido de fábrica; apagado, el widget dice cuántos y no cuáles, y tampoco el nombre del compañero.
- **«Tu calendario» es una tarjeta en el detalle de un pendiente con hora**, con un solo botón: abre la app de calendario del teléfono con el evento ya escrito. Nemi no dice «apuntado»: quien guarda es el dueño, allá.
- **Lo que llega desde otra app se anuncia con una nota** («Llegó un texto desde otra app. Revísalo antes de guardar.») y entra a la revisión de siempre. Nunca se guarda solo.
- **El diario del compañero** va en el reporte de la semana: tres o cuatro renglones en primera persona, con lo que sí pasó. Sin regaños y sin adornos que no salgan de los datos.
- **Claude no se elige:** la pantalla dice qué modelo usa y por qué (el más económico). Un control menos.

## Más definición, su cuarto, su patio y más movimiento (0.16.0)

El dueño pidió: «la estética me gusta y los colores son más o menos los que me gustan, pero… quiero más movimientos llamativos. Y los personajes… mayor definición… Hazlo más amplios, igual los objetos. Diséñales su habitación, diséñales un patio de juego… casi como una mascota virtual dinámica». Los colores y la letra no se tocaron.

### Los dibujos

- **Los compañeros miden 64 × 64** (antes 32 × 32) y los premios 32 × 32 (antes 16 × 16). No se estiraron: se volvieron a dibujar con el mismo molde, así que son los mismos diez personajes con curvas suaves, ojos redondos con iris y dos brillos, chapas redondas y contorno delgado. El molde está en `herramientas/arte64/` y escribe `nucleo/criaturas.ts`.
- **El ojo cerrado es un arco** y **la lágrima es una gota**: con más cuadritos, los gestos se leen mejor.
- **La ropa y los muebles se afinan al doble** (`nucleo/afinar.ts`): se dibujaron en la rejilla de 32 y al pintarlos se redondean las esquinas y se adelgaza el contorno. Son los mismos dibujos, más finos; no se volvieron a dibujar uno por uno.
- **Un trazo por color.** Un compañero de 64 son cientos de cuadritos; se pintan juntos por color (menos de veinte figuras), en la app y en el widget. No cambia cómo se ve: cambia lo que le cuesta al teléfono.
- **Tamaños:** siempre múltiplos del dibujo para que cada cuadrito mida lo mismo. Flotando y en Hoy, 64; en el tablero, 96; el huevo, 192; en su escena, lo que dé el ancho del teléfono.

### Su hogar: el cuarto y el patio de juego

- **La pantalla del compañero empieza con su hogar**, no con una estampa: dos pestañas («Su cuarto», «Patio de juego») y una escena de 160 × 104 cuadritos donde él vive. Debajo, lo que acaba de pasar dicho con palabras y dos botones («Acariciar», «Jugar pelota») que hacen lo mismo que tocar el dibujo.
- **Su cuarto** tiene pared tapizada, duela, un reloj y un rayo de luz que entra por la ventana. Los muebles son los de siempre y se siguen ganando igual (con nivel, retos, logros y días contigo): la escena solo enseña lo ganado.
- **El patio** tiene un manzano, una cerca, lomas al fondo, un arenero con su cubeta, un columpio, un caminito de piedras y un balón. Todo está desde el primer día: el patio no se «desbloquea».
- **La luz es la de tu hora**: mañana, tarde, atardecer y noche. De noche salen la luna y las estrellas, la mariposa duerme y el cuarto se pone azul.
- **Qué hace él:** pasea solo de un lado a otro con brinquitos, voltea hacia donde camina, va a donde tocas el piso, recibe caricias (tres corazones), va por la pelota y la manda al otro lado, y mira el columpio cuando lo empujas.
- **Qué NO hay, a propósito:** hambre, castigos, monedas, tienda ni nada que se pierda por no entrar. Acariciarlo o jugar no suma energía ni cambia sus barras; eso solo lo mueve lo que cumples (reglas 5 y 6). Es un lugar para verlo contento, no una segunda lista de pendientes.
- **Dormido no se le despierta:** cualquier toque dice «duerme, mañana juegan» y salen sus zetas.
- **Para quien no ve el dibujo:** la escena se describe («El cuarto de Pipo, de noche. Tiene 4 de 13 cosas: …») y cada suceso se dice con palabras.

### Hoy sin el dibujo de pencas

- A media auditoría el dueño pidió quitar «el diseño que parece de agave» del principio. Se quitó el abanico de pencas del encabezado de Hoy.
- **Quedan la cifra grande («1 de 7») y la frase («Te quedan seis para hoy»)**, que siempre dijeron lo mismo que el dibujo. El lector de pantalla las oye igual.
- **El encabezado mide lo que su texto** (unos 285 en un teléfono alto, antes 350): la tarjeta «Lo que sigue» sube y la lista gana ese espacio.
- **Cuando el compañero no flota**, se para sobre la tarjeta a la derecha de la cifra, donde estaba el dibujo (antes iba a la izquierda, debajo de la frase).
- **No se tocaron** (falta que el dueño diga): el widget de Hoy, el icono, la pantalla de arranque y el adorno chico de las metas.

### El movimiento

Reglas nuevas (las revisa la prueba M141, que se volvió a escribir):

- **Lo que responde a un toque**: 300 ms como mucho, igual que antes.
- **Los festejos ocurren una vez y duran menos de un segundo**: chispas de cuadritos donde tocaste al completar algo (nunca al desmarcar), confeti al subir de nivel, y las barras de avance que se llenan desde la izquierda.
- **La pestaña a la que llegas rebota** y se subraya; las pantallas entran subiendo un poco más que antes.
- **Lo único que se repite**: el micrófono mientras escucha, el compañero mientras respira y el ambiente de su escena (nubes, columpio, mariposa, zetas), que solo corre con la escena a la vista.
- **Nada vibra** y nada bloquea un toque. Con «reducir movimiento» en el teléfono no hay festejos ni ambiente: el compañero aparece donde iba y la frase dice lo que pasó.
- El movimiento vive en tres archivos (`interfaz/vivo.tsx`, `gestos.tsx`, `escena.tsx`); ninguna pantalla anima por su cuenta.

## Los juegos del compañero (0.17.0)

El dueño pidió: «quiero que hagas casi casi un juego dinámico con el personaje y sea increíble; investiga uno similar y hazlo excepcional». Se investigó cómo lo hacen los juegos de mascota virtual, las apps de autocuidado con mascota y los juegos de correr sin fin, y se hicieron **tres juegos propios** (arte y niveles de Nemi, sin copiar a ninguno).

### Dónde están y cómo se ven

- **Se entra desde la pantalla del compañero**, con el botón «Jugar con Pipo» debajo de su hogar. El menú enseña quién juega, cuántas medallas lleva, el reto de hoy y los tres juegos con su mejor marca.
- **En los juegos el compañero no flota encima**: ya está jugando, y la burbuja taparía la pista.
- **El tablero mide lo ancho de la columna**, con cuadritos del mismo tamaño que en su hogar (160 de ancho). Las cosas (maceta, fruta, pájaro) van al doble de definición, igual que él.
- **La luz es la de tu hora**, como en su patio: mañana, tarde, atardecer o noche. Lo que brilla (estrellas, corazón, burbuja) no se oscurece de noche.

### A brincar

- Corre solo por el patio; se brinca **tocando el botón grande o el dibujo**. Un segundo toque en el aire da un segundo brinco.
- **Perdona el toque adelantado**: hasta siete centésimas antes de caer, el toque es el brinco que sigue (completo), no un brinquito a ras del piso.
- **La primera vez** que alguien juega, un letrero dice «¡Toca ahora!» justo cuando conviene brincar lo primero que viene.
- **El botón responde al tocar, no al soltar**: en un juego de brincar, esas centésimas se sienten. Por eso no es un botón común. Cada dedo que llega brinca, aunque el otro siga apoyado.
- **Cada compañero juega con su estatura**: la canasta va en su cabeza (una cría la lleva más abajo) y choca con su cuerpo, no con el cuadro de su dibujo.
- **Al terminar, el dibujo queda limpio**: sin pedacitos, sin sacudida y con el compañero entero, antes de enseñar el resultado.
- Fondo en tres capas que corren a distinta velocidad (lomas, cerca y suelo), nubes lentas y el sol o la luna.
- Lo que se brinca: maceta, cubeta, tronco, nopal; el pájaro vuela y se pasa por debajo (vuela más alto que el dibujo del compañero más grande: nadie lo atraviesa a la vista). Lo que ayuda: estrellas, corazón, burbuja (aguanta un golpe) e imán (atrae estrellas).
- **Se siente vivo**: se estira al subir y se aplasta al caer, levanta polvo, las estrellas sueltan destellos, un golpe detiene todo seis centésimas y sacude el dibujo, y pasar rozando dice «¡Por poquito! +10».
- **Es justo**: la primera cosa tarda más de dos segundos, la dificultad sube poco a poco, y cada grupo de obstáculos deja siempre un rato para brincarlo (una prueba lo juega un minuto entero en 24 pistas sin un golpe).

### Lluvia de fruta

- En su patio de siempre, con la canasta en la cabeza. **Va a donde pones el dedo**: en el dibujo o en la franja ancha de abajo («Desliza aquí»), caminando, no de golpe. El dedo se mide contra la orilla del tablero (no contra el letrero o el botón que quede debajo), y manda el primer dedo que tocó.
- A los cinco segundos del final avisa «¡Últimos 5!».
- Dura un minuto. Cada cinco seguidas valen más (×2, ×3, ×4); la estrella dorada vale cinco. El abejorro lo aturde un momento y corta la racha.
- **El abejorro nunca estorba una fruta**: cae a un lado de todas las que vienen, apartado. Justo debajo de una fruta no pica; pica a quien se pasa de largo o se le arrima.
- Arriba se ven los puntos, el tiempo que queda y el multiplicador.

### Pares

- Dieciséis cartas con los dibujos de los premios. **Sin reloj y sin nada que se mueva solo**: sirve igual con «reducir movimiento».
- Lo que no es pareja se queda a la vista un momento (menos de un segundo) y se esconde; si tocas otra carta antes, se esconde ya.
- Cien puntos si no hay un solo error; seis menos por cada intento de más. **Oro con 12 intentos o menos**, plata con 15 y bronce con 20: el oro se gana con memoria, no con suerte.

### Pausa y regreso

- **«Atrás» a media partida pone pausa** (botón del teléfono, gesto desde la orilla o la flecha de arriba) en los dos juegos que corren; desde la pausa se sale. Si la app se va al fondo, se pausa sola.
- **Al seguir cuenta «3, 2, 1»**: nada arranca de golpe.
- **«Empezar» va arriba de las instrucciones**, para que se vea sin bajar en una pantalla chica.

### Medallas, reto y empujón

- **Bronce, plata y oro** por puntos en cada juego (nueve medallas en total). El resultado dice una sola frase: medalla nueva, marca nueva o cuánto falta para la siguiente. Nunca regaña.
- **Reto de hoy**: uno de siete, el mismo todo el día. No da premio; queda la palomita y la cuenta de retos cumplidos.
- **El empujón**: lo que cumples hoy (pendientes u objetivos) le da ventaja en el juego: un corazón más en «A brincar» o cinco segundos más en «Lluvia de fruta», hasta dos. «Pares» no lleva.
- **Qué NO hay, a propósito:** monedas, tienda, anuncios, vidas que se recargan con el tiempo ni rachas diarias que se rompen. **Jugar no cambia sus barras ni su energía**; eso solo lo mueve lo que cumples.
- Una medalla nueva suelta confeti y, si los sonidos están encendidos, suena el de «nivel»; una marca nueva, el de «premio». Nada vibra.

### El movimiento (regla nueva)

- Un juego se mueve cuadro por cuadro. Es la **única excepción** a «nada se repite»: vive en `interfaz/juego.tsx`, con un solo motor que corre **solo mientras se juega** y se apaga al pausar, al terminar, al salir y cuando la app se va al fondo (ahí se pone en pausa sola).
- Con «reducir movimiento» el menú lo avisa. «A brincar» y «Lluvia de fruta» se juegan igual (son de moverse), pero **sin polvo, destellos, sacudidas ni estirones**; el confeti tampoco sale, el golpe no detiene nada y el «recién golpeado» se ve a media tinta fija en vez de parpadear.
- **Las reglas avanzan a pasos iguales y el dibujo se adelanta lo que sobró del último paso**: el camino avanza lo mismo en cada cuadro, en pantallas de 60, 90 o 120 cuadros por segundo.
- **Poco trabajo por cuadro**: las cosas de «A brincar» van en una sola capa que se recorre con el camino; el marcador se repinta por piezas, unas siete veces por segundo; las alas solo se mueven si hay un pájaro a la vista.
- Para quien no ve el dibujo: cada tablero se describe con una frase, y aparte quedan la pausa, los puntos y los corazones con su etiqueta; «Brincar» se activa como cualquier botón; la franja de «Lluvia de fruta» se mueve con los gestos de subir y bajar; cada carta dice su número y su dibujo, y el resultado se anuncia.

