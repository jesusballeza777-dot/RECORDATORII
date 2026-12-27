# DISEÑO · AXIOM Personal «Órbita»

Versión 0.3.0 · 27 de diciembre de 2026

Este archivo explica cómo se ve y cómo se mueve la app, de dónde salió cada idea y qué reglas debe respetar quien cambie el diseño. Las reglas de datos y de confianza siguen en `ESTADO_MOVIL.md`; el rediseño no las tocó.

## 1. La idea en una frase

AXIOM deja de ser una lista sobre fondo blanco: ahora es un **espacio oscuro con luz propia, que gira alrededor de un orbe de voz**. Tu día es un anillo que se llena, tus metas son órbitas y lo que más tocas vive abajo, donde llega el pulgar.

## 2. Lo que se investigó y lo que se trajo de cada uno

| De dónde | Qué hacen bien | Cómo quedó en AXIOM |
|---|---|---|
| ChatGPT (modo voz) | Un orbe que respira en vez de un botón de micrófono | El **orbe**: una esfera de luz con un anillo que gira. Está al centro de la barra y, grande, en la pantalla Voz. Al escuchar lanza ondas y late más rápido. |
| Gemini Live | La onda de voz pequeña y el contenido primero | Cuando ya hay algo que revisar, el orbe **se encoge** y la propuesta sube a la vista. |
| ChatGPT Pulse | Unas pocas tarjetas con lo que conviene saber hoy | **Pulso** en Hoy: máximo 4 tarjetas (aviso que no quedó programado, lo siguiente con hora, meta más cercana, lo de mañana). Solo resume lo ya guardado. |
| Manus | Muestra su plan paso a paso mientras trabaja | **Escucho → Entiendo → Tú confirmas**: tres pasos a la vista en Voz. Siempre sabes en qué va y que nada se guarda sin ti. |
| Muse | Pensar en un espacio, no en una lista; tarjetas con cuerpo | Fondo con profundidad, tarjetas de formas desiguales y un **glifo** propio para cada meta (la misma meta siempre tiene la misma figura). |
| Tiimo y Structured | El día como una línea de tiempo con color | **Recorrido**: una línea une los círculos de los pendientes. **Cinta del día** en Agenda: lo ocupado, el siguiente hueco y la hora actual en una sola franja. |
| Things 3 | Calma: poco en pantalla y una sola cosa importante | **Lo que sigue** es la única tarjeta resaltada de Hoy. |
| Apple (Liquid Glass) | Profundidad, capas translúcidas, movimiento | Paneles tipo cristal sobre una **aurora** que se mueve despacio y cambia de color con la hora (amanecer, día, tarde, noche). |
| Google (Material 3 Expressive) | Movimiento con resorte y barra flotante en vez de barra pegada | Botones que se hunden y regresan, la palomita que salta al completar, el anillo que se llena con rebote y la **barra flotante**. |
| Ergonomía («zona del pulgar») | Lo frecuente abajo, lo raro arriba | Pestañas, orbe, mensaje de confirmación y «Deshacer» quedan en el tercio inferior. Buscar y Ajustes, arriba. |
| Bento (tableros tipo mosaico) | Cifras grandes en casillas de distinto tamaño | El resumen de **Logros**: una casilla grande y dos chicas. |

## 3. Lo que a propósito NO se copió

| Idea | Por qué no |
|---|---|
| Que el asistente actúe solo (como un agente que ejecuta tareas sin preguntar) | Rompe la regla central: nada se guarda, mueve ni reprograma sin ti. |
| Sugerencias inventadas por una IA en el Pulso | El Pulso solo cuenta lo que tú registraste. No hay servicio externo ni IA en esta entrega. |
| Desenfoque real del fondo (cristal «de verdad») | Pide una dependencia nueva. Se usó transparencia y un velo al pie, sin agregar nada. |
| Lienzo infinito con zoom (Muse completo) | Para pendientes diarios estorba más de lo que ayuda; se tomó la sensación, no el mecanismo. |
| Gestos escondidos (deslizar para completar) | Fáciles de activar por accidente; completar sigue siendo un círculo claro. |
| Vibración al tocar | El permiso ya viene con los avisos, pero no se puede sentir ni probar sin teléfono, y en iPhone la vibración básica es larga y tosca. Queda como decisión tuya (pregunta 6). |

## 4. El sistema

**Colores** (`interfaz/tema.ts`)

| Uso | Color | Contraste medido |
|---|---|---|
| Fondo | `#070914` | — |
| Paneles | `#111528` y `#1A1F38` | — |
| Texto principal | `#F3F5FF` | 14.9 a 18.3 sobre fondo y paneles |
| Texto secundario | `#A6ADCF` | 7.3 a 9.0 |
| Acento (menta) | `#6FF3D0` | 13.3 sobre panel |
| Letra sobre botón encendido | `#06101A` | 11.8 a 16.1 |
| Violeta, cian, lima | `#8F7CFF`, `#3FDDF7`, `#BBFF6B` | 5.6, 11.1 y 15.2 |
| Ámbar (atención) y rojo (error) | `#FFC76B`, `#FF8696` | 10.1 y 7.2 sobre su fondo |

Todo el texto supera 4.5 (el mínimo recomendado). El contraste se calculó sobre colores planos; encima de las luces del fondo no se midió, por eso las luces se bajaron de intensidad y el texto pequeño del encabezado usa el tono claro.

**Formas**: esquinas grandes y, en lo importante, desiguales (el panel del día, «Lo que sigue», las propuestas de voz). Círculos para todo lo que se toca seguido.

**Movimiento** (`interfaz/vivo.tsx`): aurora lenta, orbe que respira, anillo que se llena con resorte, entrada suave de cada pantalla, botones con resorte, palomita que salta. Si el teléfono tiene activado «reducir movimiento», todo queda quieto.

**Piezas nuevas**: `Aurora`, `Orbe`, `Onda`, `Anillo`, `Glifo`, `Emblema`, `Filo`, `Relleno`, `Velo`, `Entrada`, `Toque`, `Salto` (en `vivo.tsx`); `Seccion` y `Recorrido` (en `piezas.tsx`); reglas del Pulso en `nucleo/pulso.ts`.

## 5. Reglas para quien cambie el diseño

1. Lo llamativo nunca le gana a lo legible: texto con contraste de 4.5 o más y botones de 48 puntos o más.
2. Un color nunca va solo: siempre lo acompaña una palabra («Logrado», «Ocupado», «Revisar»).
3. Lo que se mueve es adorno y no recibe toques; los botones no cambian de lugar.
4. No se cambian los identificadores de prueba (`testID`) ni los textos que revisan los recorridos sin actualizar `pruebas/pantallas/recorrido.cjs`.
5. Sin dependencias nuevas sin anotarlas. Este rediseño no agregó ninguna: usa `react-native-svg`, que ya estaba.
6. Ninguna pieza visual decide nada: las reglas viven en `nucleo/` y `datos/`.
7. Debe caber en 320 puntos de ancho; el recorrido P17 lo revisa en las cinco pestañas.

## 6. Lo que no se ha visto

- **En un teléfono real, nada.** Todo se revisó en la vista previa de navegador (390×844 y 320×568).
- La fluidez de las animaciones en un Android de gama baja.
- El lector de pantalla con las piezas nuevas (tienen etiquetas, nadie las ha escuchado).
- El fondo oscuro al abrir la app (`app.json`: `backgroundColor` y `splash`): se comprobó que queda escrito en el proyecto Android generado (`npx expo prebuild`), pero no se ha visto en un teléfono.
- Letra del sistema muy grande: el panel de Hoy se reacomoda, pero solo se probó por cálculo, no en equipo.

## 7. Fuentes consultadas

- Tendencias de interfaz móvil 2026: https://muz.li/blog/whats-changing-in-mobile-app-design-ui-patterns-that-matter-in-2026/ · https://uxpilot.ai/blogs/mobile-app-design-trends · https://www.wavespace.agency/blog/ui-design-trends
- Premios de Apple: https://www.apple.com/newsroom/2026/06/apple-reveals-winners-of-the-2026-apple-design-awards/ · https://apple.com/newsroom/2025/12/apple-unveils-the-winners-of-the-2025-app-store-awards
- Voz en asistentes: https://uxdesign.cc/8-voice-aiux-patterns-81324c8feaa0 · https://9to5google.com/2026/12/12/gemini-live-redesign-type-talk/
- ChatGPT Pulse: https://openai.com/index/introducing-chatgpt-pulse/
- Manus: https://manus.im/en/blog/manus-max-release
- Muse: https://inkandswitch.com/muse · https://museapp.com/personal
- Material 3 Expressive: https://developer.android.com/design/ui/wear/guides/get-started/design-language
- Planificadores: https://thesweetsetup.com/?p=2867 · https://toolradar.com/blog/best-daily-planner-apps
- Zona del pulgar: https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users · https://www.uxpin.com/studio/blog/mobile-navigation-examples/

Varias fuentes son blogs o páginas de las propias marcas; se tomaron como inspiración, no como datos.

## 8. Diez preguntas para el dueño

1. Cuando dijiste «Muse», ¿te referías a la app de tableros Muse o a un asistente como Manus? Investigué los dos.
2. ¿El tema oscuro te gusta como único, o quieres también una versión clara para usarla bajo el sol?
3. ¿Los colores (menta, violeta, cian, lima) van con tu gusto, o prefieres otra familia (por ejemplo dorado y azul)?
4. ¿El orbe al centro te parece bien como botón principal, o lo quieres todavía más grande o más discreto?
5. ¿Las tarjetas del Pulso te sirven, o prefieres Hoy más limpio, solo con el anillo y tus pendientes?
6. ¿Quieres una vibración corta al completar una tarea y al guardar por voz? Se puede probar cuando haya un teléfono; para que se sienta fina en iPhone haría falta una dependencia nueva.
7. ¿Te gustaría que el fondo cambie también según cómo va tu día (por ejemplo, más luz cuando completas todo)?
8. ¿Quieres poder elegir un color o un símbolo para cada meta, o está bien que el glifo salga solo del nombre?
9. ¿Las animaciones están en su punto, o las quieres más marcadas o más tranquilas?
10. ¿Qué pantalla de otra app te gusta tanto que quieres que AXIOM se le parezca? Mándame una captura y la estudio.
