# DISEÑO · AXIOM Personal «Órbita» con la paleta «Agave»

Versión 0.4.0 · 27 de diciembre de 2026 (nota de la 0.5.0 en la sección 7 bis)

Este archivo explica cómo se ve la app, por qué tiene esos colores y qué reglas debe respetar quien cambie el diseño. Las reglas de datos y de confianza siguen en `ESTADO_MOVIL.md`; este cambio no las tocó.

Para verlo de un vistazo: `evidencia/pantallas/00-paleta.png` (los colores), `00-antes-y-ahora.png`, `00-resumen.png` y `00-tamanos.png`.

## 1. La idea en una frase

AXIOM es **claro, callado y ordenado**: blanco de cal, una sola tinta, un solo color de marca (azul agave) y un punto de cempasúchil que marca el «ahora». Lo nuevo no está en que brille, sino en sus piezas propias: el orbe con su órbita, el día como un anillo de reloj y un glifo distinto para cada meta.

La versión 0.3.0 era oscura y con neones (violeta, cian, lima). Al dueño no le gustó: pidió algo minimalista, tranquilo, bien organizado y con identidad propia. Esta versión responde a eso.

## 2. Lo que dice la colorimetría (y cómo se usó)

| Lo que se encontró | De dónde sale | Qué se hizo en AXIOM |
|---|---|---|
| La **saturación** sube la activación (alerta, tensión) y la **claridad** la baja y aumenta el agrado. El tono (azul, verde…) pesa menos de lo que se cree. | Valdez y Mehrabian (1994); Wilms y Oberfeld (2018) | Casi toda la pantalla es muy clara y con muy poco color. El color fuerte se usa poco. Era justo lo contrario del diseño anterior: oscuro y saturado. |
| Con vista normal se lee mejor **letra oscura sobre fondo claro**, sobre todo la letra chica. | Resumen de NN/g de varios estudios | El tema es claro. Queda una versión oscura dibujada («Obsidiana») por si se quiere después. |
| Ni blanco puro ni negro puro: los grises deben llevar **una pizca del color de marca** para que todo se sienta de la misma familia. | Guías de sistemas de color en OKLCH | El fondo, las líneas y la letra llevan un toque del azul agave. No hay ningún gris neutro. |
| **OKLCH** es un espacio de color que imita al ojo: dos colores con la misma claridad se ven igual de claros. Con HSL eso no pasa. | Evil Martians; LogRocket | Cada color se calculó en OKLCH y luego se pasó a hexadecimal. La fórmula está anotada junto a cada color en `interfaz/paletas.ts`. |
| Regla **60 · 30 · 10**: 60 % un neutro, 30 % un secundario, 10 % el acento. El acento vale porque es escaso. | NN/g y guías de interfaz | 60 % cal, 30 % tarjetas y letra, 10 % agave. El cempasúchil ocupa menos del 1 %. |
| Azul y verde se asocian con confianza y calma, pero son **asociaciones culturales, no leyes**. | Interaction Design Foundation; Smashing Magazine | Se eligió el punto medio entre los dos y se apagó. No se promete que «calma» por sí solo: se decidió con la evidencia de saturación y claridad. |
| La tendencia va hacia la calma: Pantone eligió para 2026 un blanco («Cloud Dancer») como respuesta al exceso de estímulos; WGSN y Coloro, un azul para 2027. | Pantone; WGSN | Coincide con lo pedido. No se copió ninguno de esos colores; solo confirma el rumbo. |
| El morado con degradados ya significa «otra app de IA». El naranja terracota sobre crema y el verde esmeralda ya son de otros asistentes. | Notas de diseño sobre marcas de IA | Agave está lejos de los tres (ver la tabla de abajo). |
| **Tecnología en calma**: pedir la menor atención posible y avisar sin alarmar. | Amber Case; Weiser y Brown | Un solo punto cálido señala lo que sigue. Nada parpadea. Los errores llevan palabra, no solo color. |

**Qué tan sólido es esto.** Los estudios de saturación y claridad se hicieron con muestras de color, no con aplicaciones; indican la dirección, no garantizan el efecto. Las reglas 60 · 30 · 10 y de los grises teñidos son oficio de diseñadores, no ciencia. Lo único medido aquí es el contraste.

## 3. La paleta «Agave»

| Nombre | Color | Para qué | Contraste medido |
|---|---|---|---|
| Cal | `#EFF4F6` | El fondo de todo | — |
| Nube | `#FCFEFE` | Tarjetas, campos y la barra flotante | — |
| Obsidiana | `#10252C` | La letra principal y el mensaje de «Guardado» | 14.3 sobre cal · 15.7 sobre nube |
| Obsidiana suave | `#51646B` | Letra de apoyo | 5.6 sobre cal · 6.1 sobre nube |
| **Agave** | `#1E6479` | Lo que se toca y lo que avanza: botones, anillos, pestaña activa | 6.6 sobre nube · letra blanca encima: 6.6 |
| Agave claro | `#DEF1F8` | «Lo que sigue», chip elegido, notas | Agave encima: 5.7 |
| Cempasúchil | `#E9B95A` | Un punto: el que gira en el orbe y el de «Lo que sigue» | Solo adorno; nunca es letra |
| Ámbar | `#7C500F` sobre `#FCEED6` | Atención | 6.1 |
| Rojo teja | `#A83634` sobre `#FEEBEB` | Error | 5.6 |
| Contorno | `#71848B` | El círculo de un pendiente | 3.9 (el mínimo para contornos es 3) |

Toda la letra supera 4.5, que es el mínimo recomendado. La pareja más justa es el texto de ejemplo dentro de un campo: 4.8. La prueba **M130** revisa las 45 parejas de letra y fondo que la app usa, también encima de las brumas del fondo; si alguien cambia un color y una pareja baja del mínimo, la prueba falla.

**Identidad.** Medido en OKLCH (tono de 0 a 360):

| Color | Tono | Claridad | Croma (cuánto color) |
|---|---|---|---|
| Naranja terracota de otro asistente (`#D97757`) | 39 | 0.67 | 0.13 |
| Verde esmeralda de otro asistente (`#10A37F`, valor que se cita comúnmente; no lo confirmé en una fuente oficial) | 170 | 0.64 | 0.12 |
| **Agave** (`#1E6479`) | **222** | **0.47** | **0.075** |
| Azul eléctrico típico (`#2563EB`) | 263 | 0.55 | 0.22 |
| Morado típico de apps de IA (`#8B5CF6`) | 293 | 0.61 | 0.22 |

Agave queda entre el verde y el azul sin ser ninguno, y es más oscuro y mucho menos saturado que todos. La prueba **M133** cuida esa distancia.

**Por qué esos nombres.** El azul gris del agave, el blanco de la cal, el negro de la obsidiana y el dorado del cempasúchil: una paleta mexicana sin caer en lo folclórico.

**Dos alternativas ya dibujadas** (misma estructura, se cambian en un renglón de `interfaz/paletas.ts`): «Salvia» (verde gris) y «Obsidiana» (Agave de noche, sin neones). Las tres pasan las mismas pruebas de contraste. En la vista previa de navegador se pueden ver con `?paleta=salvia` o `?paleta=obsidiana`.

## 4. Orden

- **Una escala de espacios** (4, 8, 12, 16, 24) y **una de esquinas** (16 campos, 22 tarjetas, 28 el panel principal, 26 botones). Antes había esquinas desiguales; ahora todas son parejas.
- **Cada sección empieza igual**: letras espaciadas y una línea fina hasta el borde.
- **Un solo bloque de color por pantalla**: el botón principal, o el mosaico de Logros.
- **Sin degradados de colores**: los rellenos son planos. El único volumen es la esfera del orbe, hecha con tonos del mismo agave.
- **Lo que flota** (barra y mensajes) lleva una sombra muy suave; las tarjetas no llevan sombra, solo un borde claro.
- **El mensaje de «Guardado» va invertido** (obsidiana con letra clara): es el único bloque oscuro de la app y por eso no se puede pasar por alto.

## 5. Las pantallas en distintos tamaños

- El contenido nunca pasa de **560 puntos de ancho**: en tableta o con el teléfono acostado se centra en vez de estirarse. La barra flotante hace lo mismo.
- En el panel de Hoy, la frase del plan va junto al anillo solo si cabe la palabra más larga; si no, baja a todo lo ancho. Nunca se parte a media palabra. También se reacomoda con la letra del sistema grande.
- El recorrido **P20** mide siete tamaños (320×568, 360×740, 390×844, 430×932, 600×960, 820×1180 y acostado 844×390): que nada se salga, que las cinco pestañas queden dentro, midan al menos 44 puntos, no se encimen y la barra quede centrada.

## 6. Lo que se conserva del diseño «Órbita»

Las ideas de la versión anterior siguen; solo cambió su piel.

| De dónde vino la idea | Cómo quedó en AXIOM |
|---|---|
| ChatGPT (modo voz) | El **orbe** al centro de la barra y, grande, en Voz. Ahora es una esfera tranquila con una órbita fina y un punto dorado que la recorre. |
| Gemini Live | Cuando hay algo que revisar, el orbe se encoge y la propuesta sube a la vista. |
| ChatGPT Pulse | **Pulso** en Hoy: máximo 4 tarjetas que solo resumen lo ya guardado. |
| Manus | **Escucho → Entiendo → Tú confirmas**, a la vista en Voz. |
| Muse | Un **glifo** propio para cada meta, que sale de su nombre. |
| Tiimo y Structured | **Recorrido** que une los pendientes y **cinta del día** en Agenda. |
| Things 3 | **Lo que sigue** es la única tarjeta resaltada de Hoy. Esta versión se acerca más a esa calma. |
| Material 3 Expressive | Botones con resorte, palomita que salta, anillo que se llena, barra flotante. |
| Zona del pulgar | Pestañas, orbe, mensaje y «Deshacer» abajo; Buscar y Ajustes arriba. |

Se retiraron: la aurora de colores (ahora es una **bruma** muy clara que cambia de tono con la hora), los filos y rellenos con degradado y los paneles de «cristal» oscuro.

## 7. Reglas para quien cambie el diseño

1. Los colores viven solo en `interfaz/paletas.ts`. Ninguna pantalla escribe un color a mano (la única excepción es el icono blanco sobre el orbe, y está probada).
2. Un solo color de marca. El cempasúchil es un punto, nunca letra ni fondo grande.
3. Un color nunca va solo: siempre lo acompaña una palabra («Logrado», «Ocupado», «Aviso sin programar»).
4. Texto con contraste de 4.5 o más; contornos que se tocan, 3 o más; botones de 48 puntos o más. Lo revisa M130.
5. Lo que se mueve es adorno y no recibe toques; los botones no cambian de lugar. Con «reducir movimiento» todo queda quieto.
6. No se cambian los identificadores de prueba ni los textos que revisan los recorridos sin actualizar `pruebas/pantallas/recorrido.cjs`.
7. Debe caber de 320 a 820 puntos de ancho y acostado; lo revisan P17 y P20.
8. Sin dependencias nuevas sin anotarlas. Este cambio no agregó ninguna.
9. Ninguna pieza visual decide nada: las reglas viven en `nucleo/` y `datos/`.

## 7 bis. Piezas nuevas de la 0.5.0 (28 de diciembre de 2026)

No cambió la paleta ni el orden. Se agregaron dos cosas, hechas con las piezas que ya existían:

- **«Corregir con voz»**: un botón de tono claro debajo del botón principal de cada propuesta, con una línea de ejemplos («mejor a las siete», «sin alarma»…). El orbe grande conserva su único significado: tarea nueva. Mientras se corrige, el rótulo dice «Escuchando tu corrección… toca para terminar». Fotos `26` a `29`.
- **Pantalla Respaldo** (Ajustes → «Respaldo en un archivo cifrado»): dos paneles, crear y restaurar. La advertencia de la contraseña va en ámbar y el botón que reemplaza datos en rojo suave; son los dos únicos acentos de la pantalla. El mensaje «Respaldo restaurado» con «Deshacer» no se retira solo. Fotos `30` a `34`.
- **Foco de los campos**: el borde toma el color de la marca. En el navegador se quitó el anillo negro que ponía Chromium.

## 7 ter. Piezas nuevas de la 0.6.0 (28 de diciembre de 2026)

No cambió la paleta. Todo se armó con las piezas existentes:

- **Tres accesos bajo el anillo de Hoy** (Hábitos, Notas, Reporte): pastillas del mismo alto, sin color propio, para no competir con el orbe de voz.
- **La semana de un hábito**: siete círculos de lunes a domingo. Lleno = hecho; contorno = pendiente; atenuado = día que todavía no llega. El estado también va en palabras («3 de 4 esta semana»), nunca solo en color. No hay rojo ni marcas de «fallado».
- **Fila de hábito**: el círculo de la izquierda marca hoy; el resto de la fila abre el detalle. Es la misma regla que en los pendientes (solo el círculo completa).
- **Reporte**: tres cifras grandes (Hechos, Por hacer, Cumplido), frases cortas y una sola gráfica de barras por día de la semana, de un solo matiz (el de la marca), con el número encima de cada barra y sin ejes que distraigan. Las barras son magnitud, no categoría: por eso no llevan colores distintos.
- **Tarjeta «AXIOM nota»**: borde fino, título en una línea y, debajo, la evidencia en letra menor. A lo más dos en Hoy. Sus dos botones son «Anotarlo» (cuando aplica) y «Ahora no».
- **Tarjeta de respaldo en Hoy**: aparece a los 7 días, con ámbar suave; se cierra con una equis y vuelve en 7 días.

## 8. Lo que no se ha visto

- **En un teléfono real, nada.** Todo se revisó en la vista previa de navegador.
- Cómo se ve el blanco de cal bajo el sol o con el brillo al mínimo de noche.
- Los colores en una pantalla de teléfono: cada pantalla los muestra un poco distinto, sobre todo las AMOLED.
- La fluidez de las animaciones en un Android de gama baja.
- El lector de pantalla con las piezas nuevas (tienen etiquetas; nadie las ha escuchado).
- El color de arranque (`app.json`): quedó escrito `#EFF4F6` en el proyecto Android generado, pero no se ha visto en equipo.
- Daltonismo: los estados se distinguen por palabra y por matiz (M134), pero no se probó con un simulador de visión.

## 9. Fuentes consultadas

- Color y emoción: [Valdez y Mehrabian, 1994](https://pubmed.ncbi.nlm.nih.gov/7996122/) · [Wilms y Oberfeld, 2018](https://pubmed.ncbi.nlm.nih.gov/28612080/)
- Claro contra oscuro: [NN/g, Dark Mode](https://www.nngroup.com/articles/dark-mode/) · [Material, estudio de legibilidad](https://material.io/blog/readability-research)
- OKLCH y grises teñidos: [Evil Martians](https://evilmartians.com/chronicles/exploring-the-oklch-ecosystem-and-its-tools) · [LogRocket](https://blog.logrocket.com/oklch-css-consistent-accessible-color-palettes) · [UX Collective](https://uxdesign.cc/oklch-explained-for-designers-dc6af4433611) · [guía de color y contraste](https://cdn.jsdelivr.net/npm/@nqlib/nqui@0.6.3/docs/nqui-skills/impeccable/reference/color-and-contrast.md)
- Regla 60 · 30 · 10: [NN/g, uso del color](https://www.nngroup.com/articles/color-enhance-design/) · [Hype4 Academy](https://hype4.academy/articles/design/60-30-10-rule-in-ui) · [Vision Australia](https://visionaustralia.org/business-consulting/digital-access/Creating-accessible-digital-colour-palettes-60-30-10-design-rule)
- Psicología del color en interfaces: [Smashing Magazine](https://smashingmagazine.com/2025/08/psychology-color-ux-design-digital-products/) · [Interaction Design Foundation](https://ixdf.org/literature/topics/color-psychology)
- Tendencias: [Pantone 2026, Cloud Dancer (NPR)](https://www.npr.org/2025/12/04/nx-s1-5632651/pantones-color-of-the-year-2026-white) · [WGSN y Coloro 2027, Luminous Blue](https://www.wgsn.com/en/wgsn/press/press-releases/wgsn-and-coloro-reveal-colour-year-2027-luminous-blue-and-s/s-27-key)
- Colores de otras marcas de IA: [el problema del morado](https://www.indiehackers.com/post/the-ai-purple-problem-why-every-ai-brand-looks-the-same-6cb0aa2a02) · [análisis del logo de Claude](https://www.designrush.com/best-designs/logo/claude-logo-design-the-ai-mark-built-to-look-none-of-its-rivals)
- Tecnología en calma: [Calm technology](https://en.wikipedia.org/wiki/Calm_technology) · [O'Reilly, principios](https://oreilly.com/content/principles-calm-technology-we-are-not-bad-at-technology-technology-is-bad-at-us)
- Las fuentes del diseño «Órbita» (voz, Pulse, Manus, Muse, zona del pulgar) están en el historial de este archivo, versión 0.3.0.

Varias fuentes son blogs o páginas de las propias marcas; se tomaron como guía de oficio, no como datos.

## 10. Diez preguntas para el dueño

1. De las tres opciones de `00-paleta.png`, ¿te quedas con **A · Agave**, o prefieres **B · Salvia** o **C · Obsidiana**?
2. ¿El azul agave tiene la fuerza justa, o lo quieres un poco más vivo o todavía más apagado?
3. ¿Te gusta el punto de cempasúchil, o prefieres otro toque cálido (durazno, coral suave) o ninguno?
4. ¿Quieres que la app cambie sola a la versión oscura de noche, o que siempre sea clara?
5. ¿La bruma del fondo que cambia con la hora (rosada al amanecer, dorada por la tarde) te gusta, o prefieres el fondo liso?
6. ¿El orden de Hoy es el correcto: anillo del día, Pulso, lo que sigue, lo de días anteriores? ¿Qué subirías o quitarías?
7. ¿Las tarjetas del Pulso te sirven, o prefieres Hoy todavía más limpio?
8. ¿La letra está de buen tamaño o la quieres más grande?
9. Cuando dijiste «Muse», ¿era la app de tableros Muse o un asistente como Manus? Sigue pendiente de la vez pasada.
10. ¿Hay alguna pantalla de otra app cuyos colores te encanten? Mándame una captura y la mido igual que medí estos.
