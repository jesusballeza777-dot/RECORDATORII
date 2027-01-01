# DISEÑO · AXIOM Personal 0.8.0 — «el agave del día»

Última actualización: 1 de enero de 2027 · fase 1 del plan 1.0 (`referencias/AXIOM_Plan_1.0.md`, apartado «Lo visual»).

Este documento dice **cómo se ve AXIOM y por qué**, para que quien cambie una pantalla no rompa el conjunto.
Sustituye al diseño «Órbita» (0.3.0–0.7.0): se quitaron la bruma animada, la órbita que giraba, el Pulso, los atajos y el anillo del día.

Las capturas están en `evidencia/pantallas/`. Las más útiles para entender el diseño:
`00-resumen-0.8.0.png` (seis pantallas juntas), `52-hoy-honor-dia.png`, `54-hoy-honor-noche.png`, `57-*.png` (cinco tamaños, dos temas, letra al 130 %) y `58-mensaje-no-tapa.png`.
Las hojas `00-antes-y-ahora`, `00-paleta`, `00-resumen` y `00-tamanos` son del diseño anterior y se conservan solo como historia.

---

## 1. La idea en una frase

**Tú hablas, AXIOM acomoda y te dice qué sigue.** La pantalla Hoy contesta tres preguntas de un vistazo:
cuánto llevo (la cifra y el agave), qué sigue (una sola tarjeta) y qué más hay (filas finas). Todo lo demás se quitó de Hoy.

Cuando una función nueva compite con la sencillez, gana la sencillez.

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

Es la pieza que identifica a AXIOM. Sustituye al anillo.

- **Una penca por cada cosa que toca hoy.** Se llenan de izquierda a derecha. La que sigue va en cempasúchil; las que faltan, tenues.
- **Qué cuenta** (`nucleo/agave.ts`, puro y con pruebas M240–M250): los pendientes planeados para hoy, hechos o no; los hábitos diarios y de lunes a viernes que tocan hoy; y un hábito de N veces por semana **solo** si ya se marcó hoy o si hoy es indispensable para cumplir la semana. Lo de días anteriores no cuenta.
- **Geometría** (la del plan): ángulos repartidos de −78° a 78°; largo `0.92 × tamaño × (1 − 0.16 × |ángulo| / 90)`; ancho `mín(0.30 × tamaño, 2.15 × tamaño / n)`; se pintan primero las de afuera y al final la del centro; borde del color del fondo (3 puntos a tamaño 150).
- **Casos:** una sola cosa → una penca al centro. Cero → cinco pencas tenues y «Planea tu día». Más de doce → doce pencas en proporción, y la cifra dice la verdad.
- **Nunca va solo.** La cifra va escrita al lado («3 de 7») y el lector de pantalla oye «3 de 7 cumplidas hoy».
- Al cumplir, la penca cambia de cempasúchil a «cumplida» en 300 ms. Con «reducir movimiento», cambia sin animación.

## 5. Hoy, de arriba abajo (medido en 412 × 892)

| | Pieza | Detalle |
|---|---|---|
| a | **Encabezado en agave hondo**, hasta el borde de arriba | Fecha, buscar y ajustes · cifra «3 de 7» · «Te quedan cuatro para hoy» · el agave a la derecha, con la base detrás de la tarjeta. Unos 350 de alto. |
| b | **Tarjeta «Lo que sigue»**, montada sobre el encabezado | Título, hora, cuánto falta («en 10 horas»), el estado real del aviso, y dos botones: **Hecho** y **Mover**. |
| c | El resto de hoy | Filas con línea fina. Sin tarjeta por fila. El círculo completa; el texto abre. |
| d | Hábitos de hoy | Círculos de 56 con su icono, su nombre y su semana («2 de 4»). Lleno = hecho hoy. |
| e | **Una** fila: «Quedaron 2 de otros días» | Con «Decidir». Conservan su fecha; nada se pasa solo. |
| f | **Un** aviso, si aplica | Por este orden: aviso sin programar → respaldo pendiente → sugerencia de «AXIOM nota». |

- Con 3 pendientes y 4 hábitos, **a, b y e se ven sin deslizar** (recorrido P37).
- **Lo que sigue** es el pendiente de hoy con el aviso más cercano; si no hay avisos, el primero de la lista; si ya no quedan pendientes, el hábito de hoy que falta.
- **«Aviso programado» solo aparece cuando el teléfono lo confirmó.** Si no, la tarjeta dice lo que pasa («por programar», «sin programar»).
- **Mover:** si el pendiente tiene un aviso vivo, abre su ficha (día y hora se deciden juntos); si no, ofrece «Mañana» o «Elegir otro día». Todo se puede deshacer.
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
- **Lo único que late sin parar** son las barras y el halo del micrófono, y solo **mientras escucha**: avisan de que el micrófono está abierto.
- Con «reducir movimiento» del teléfono, todo cambia sin animación desde el primer instante (recorrido P41).
- La app no vibra al completar y no habla.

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

1. Un color nuevo entra por `interfaz/paletas.ts`, en los dos temas, con su pareja en `parejasDe()`.
2. Una letra nueva no entra: hay cinco archivos y alcanzan. Nunca `fontWeight`.
3. Nada por debajo de 12.5 ni en mayúsculas sostenidas.
4. Hoy no crece: si algo nuevo quiere vivir en Hoy, tiene que caber en una de las seis piezas (a–f) o quitar otra cosa.
5. El cempasúchil es solo para lo que sigue.
6. Todo lo que se toca mide 48 o más y dice exactamente lo que hace.
7. Ninguna animación pasa de 300 ms, ni corre sin parar, ni bloquea un toque.
8. Después de cambiar algo: `npm run previa && npm run pantallas`, **abrir las capturas** y corregir lo que se vea mal.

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

## 12. Diez preguntas para el dueño (sobre lo visual)

1. Al abrir Hoy en tu Honor, ¿se entiende en dos segundos qué sigue? ¿Qué fue lo primero que viste?
2. ¿El agave te dice algo (cuánto llevas), o lo ves solo como adorno?
3. ¿La cifra grande («3 de 7») te sirve así, o prefieres que diga cuántas **faltan**?
4. ¿Las letras se leen cómodas en tu teléfono, o las quieres más grandes o más delgadas?
5. ¿Prefieres el tema claro, el oscuro o que cambie solo con el teléfono?
6. ¿Extrañas algo que quité de Hoy (el Pulso, los atajos a hábitos, notas y reporte, el botón +)?
7. Los hábitos en círculos: ¿se entiende que el círculo se toca para marcar y el nombre para abrir?
8. ¿El icono nuevo te gusta en tu pantalla de inicio? ¿Se distingue entre tus demás apps?
9. «Quedaron 2 de otros días · Decidir»: ¿está bien que sea una sola fila, o quieres verlos siempre a la vista?
10. ¿Hay alguna pantalla que todavía se sienta «de otra app» o recargada?
