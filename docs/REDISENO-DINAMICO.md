# AXIOM · El cambio de 360 grados

**Qué es esta hoja:** lo que se revisó, se simuló, se corrigió y se rediseñó a petición de Francisco.
**Fecha:** 23 de diciembre de 2026 · **Datos usados:** solo ficticios · **Probado en:** Linux (falta tu PC con Windows).

> **En una frase:** AXIOM dejó de ser una lista seria. Ahora tiene una **burbuja flotante** que te dice
> «tienes esto en 1 hora», **notas de colores**, un **panel del día** con tu avance, y **confirmaciones
> animadas**. Por dentro se revisó todo dos veces, se corrigieron 30 detalles (16 + 14) y se simularon más de
> 46 000 días de uso sin perder un solo dato.

---

## 1. De un vistazo

```
   LO QUE PEDISTE                              LO QUE SE HIZO                                ¿PROBADO?
 ┌──────────────────────────────┐
 │ 1. Revisar que no falte nada │ ──►  Revisión independiente: 16 hallazgos, 16 corregidos   ✔ 13 pruebas + 4 recorridos
 │ 2. Muchas simulaciones       │ ──►  Simulador: 800 historias, 240 000 acciones al azar    ✔ ningún candado roto
 │ 3. Burbuja «en 1 hora»       │ ──►  Burbuja flotante, siempre encima, 3 tamaños           ✔ 11 pruebas + 9 recorridos
 │    Notas                     │ ──►  Papelitos de colores: fijar, ligar, convertir         ✔ 13 pruebas + 5 recorridos
 │    Más visual y dinámico     │ ──►  Panel del día, iconos, movimiento, confirmaciones     ✔ 1 recorrido + fotos
 │ 4. Auditar y simular de nuevo│ ──►  Segunda revisión: 14 hallazgos, 14 corregidos         ✔ 6 pruebas + 3 recorridos
 └──────────────────────────────┘
```

---

## 2. La burbuja flotante · «Lo que viene»

Una ventana pequeña que se queda **encima de todo**, abajo a la derecha. No tienes que abrir AXIOM para saber qué sigue.

| Normal | Con la lista abierta | Pequeña |
|---|---|---|
| ![Burbuja normal](imagenes/burbuja-normal.png) | ![Burbuja con lista](imagenes/burbuja-lista.png) | ![Burbuja pequeña](imagenes/burbuja-mini.png) |

**Qué hace:**

- **Cuenta regresiva.** «en 58 min», con un anillo que se va vaciando. Cambia de color: azul (falta), ámbar (menos de 2 horas), rojo (15 minutos o menos).
- **Te avisa al cruzar cada marca:** 2 horas, 1 hora, 30, 15 y 5 minutos, y cuando llega la hora. Aparece un letrero blanco: «Falta 1 hora · P-001 · Llamar a Carlos».
- **Dos botones rápidos:** **Hecho ✓** (completa el pendiente) y **+1 h** (te lo recuerda una hora después). Los dos quedan en el historial.
- **Tres tamaños:** la flechita abre la lista de lo siguiente; la rayita la hace pequeña; un clic en la pequeña la agranda.
- **Se mueve:** arrástrala de la parte de arriba. Recuerda dónde la dejaste.
- **Privacidad:** el ojo oculta los textos y deja solo el número (P-001), por si compartes pantalla.
- **Se apaga con la ×** y se enciende de nuevo en *Configuración › Burbuja flotante*.
- **A prueba de dedos rápidos:** un doble clic en **Hecho** completa solo ese pendiente, no el que sigue.
- **Si la PC estuvo dormida,** al despertar dice lo que falta de verdad («Viene en 31 min»), no una marca vieja.

**Lo que NO hace (a propósito):** no crea avisos de Windows ni cambia sus reglas. Los avisos de Windows siguen igual; la burbuja es un recordatorio extra, a la vista.

---

## 3. Notas · papelitos de colores

Para lo que **no es un pendiente**: un teléfono, una idea, un dato que no quieres olvidar.

![Pantalla de Notas](imagenes/rediseno-notas.png)

| Quieres… | Haz esto |
|---|---|
| Escribir una nota | **Alt + N**, escribe, elige color, **Ctrl + Enter** |
| Tenerla siempre a la vista | El **alfiler**: sale en Hoy y en la burbuja |
| Cambiarla | Clic en el texto |
| Que se vuelva un pendiente | El **rayo**: a la Bandeja, «recordármelo en 1 hora» o «mañana 9:00» |
| Guardar un dato de un pendiente | Dentro de la ficha, sección **Notas** |
| Quitarla | La **cajita** la archiva. No se borra: sigue en «Archivadas» y se puede restaurar |

Cada nota que escribes, cambias o archivas queda en la **Bitácora** (filtro «Notas»).

---

## 4. Hoy · el panel del día

![Hoy con el panel del día](imagenes/rediseno-hoy.png)

- **Saludo y avance:** el anillo dice cuánto llevas de lo planeado para hoy (25 % = 1 de 4).
- **Lo que viene:** los cuatro siguientes recordatorios o límites, con su cuenta regresiva. Un clic abre la ficha.
- **Notas fijadas:** tus papelitos importantes, sin salir de Hoy.
- Todo lo de antes (Intervén ahora, Planeado para hoy, Hecho hoy) sigue igual, debajo.

También funciona con el tema oscuro:

![Tema oscuro](imagenes/rediseno-oscuro.png)

---

## 5. Pequeños detalles que dan vida

![Confirmación al completar](imagenes/rediseno-confirmacion.png)

- **Confirmaciones:** al completar algo aparece «¡Completada! Una menos.» y se va sola. No hay que cerrarla.
- **Iconos** en el menú, y el contador de Avisos **late** en rojo cuando hay algo por atender.
- **Movimiento suave:** las pantallas entran, las tarjetas se levantan al pasar el ratón, los papelitos están un poco chuecos como en un corcho.
- **Respeta tu PC:** si en Windows tienes activado «reducir movimiento», todo aparece sin animación.

---

## 6. Lo que se revisó y corrigió por dentro

Una revisión independiente leyó todos los módulos. Encontró **16 detalles, ninguno grave** (ninguno perdía datos). Los más importantes:

| Qué pasaba | Cómo quedó |
|---|---|
| Escribías «Pedir 12 marchas» y AXIOM proponía recordarte el **12 de marzo** | Piezas y medidas («5/8», «2 juntas») ya no se leen como fechas |
| Una factura vieja («15/01/2020») creaba un aviso al instante | Una fecha que ya pasó no se propone ni se acepta como recordatorio |
| Un texto a medio escribir en una ficha podía guardarse en **otra** ficha | Cada ficha empieza con sus formularios limpios |
| Una ficha en Lista podía quedarse sin «qué sigue» y desaparecer de Hoy | AXIOM ya no deja borrar esos datos fuera de la Bandeja |
| Guardar sin cambiar nada dejaba renglones vacíos en el historial | Sin cambios no hay renglón |
| «Cambio en la configuración» no decía qué cambió | Ahora dice: «Silencio desde: 21:00 → 22:00» |
| Buscar «nombre» en la Bitácora devolvía todo | Busca solo en lo que tú escribiste |
| No se podía corregir el nombre de un taller | Botón **Editar** |

La lista completa está en `ESTADO.md` (decisiones L86 a L89).

**Segunda revisión (ya con la burbuja y las notas hechas):** otros **14 detalles, ninguno grave**. Los cuatro que más importaban:

| Qué pasaba | Cómo quedó |
|---|---|
| Un doble clic en **Hecho** de la burbuja completaba también el pendiente siguiente | Los botones descansan un instante tras cada clic |
| Con Notas abierta desde hace rato, «recordármelo en 1 hora» contaba desde la hora vieja | La hora se pregunta en el momento del clic |
| En tema oscuro, un rótulo del menú de la nota no se leía sobre el papel | Letra oscura fija sobre el papel |
| La burbuja saltaba a la esquina si rozaba la barra de tareas | Se acomoda en su misma pantalla |

Además: la tabla de notas ahora tiene candado en la base (no se puede borrar una nota ni por error del programa), y el
respaldo automático ya se hace aunque solo tengas notas. Detalle en `ESTADO.md` (L99 a L101).

---

## 7. Las simulaciones

Un «simulador» inventa historias de uso: captura, mueve, cierra, reabre, pospone avisos, apaga y enciende el programa, deja pasar días, repite clics, manda datos mal hechos… y **después de cada paso revisa los candados**:

```
 nada se pierde · el historial solo crece · un rechazo no cambia nada ·
 lo cerrado no conserva recordatorios · los números de ficha no se saltan ·
 las pantallas siempre se pueden abrir · las notas no desaparecen
```

| Corrida | Tamaño | Resultado |
|---|---|---|
| Antes del rediseño | 400 historias × 300 acciones (23 282 días simulados, 16 584 fichas) | Ningún candado roto |
| Con notas y burbuja | 400 historias × 300 acciones (23 413 días simulados, 15 669 fichas, 8 325 avisos) | Ningún candado roto |
| Prueba del simulador | Se rompieron 4 cosas a propósito | Las detectó las 4 |

Puedes repetirlas cuando quieras: `npm run simular` (tarda unos 17 minutos).

---

## 8. Pruébalo en 5 minutos (en tu PC)

| Paso | Haz esto | Debes ver |
|---|---|---|
| 1 | Abre AXIOM | La burbuja abajo a la derecha, encima de todo |
| 2 | Pulsa **C** y escribe `Llamar a Carlos en 62 minutos`, **Tab**, **Enter** | La burbuja dice «en 1 h 2 min» |
| 3 | Espera 2 minutos | Letrero blanco: «Falta 1 hora» |
| 4 | En la burbuja pulsa **+1 h** | «en 1 h 59 min» o parecido |
| 5 | **Alt + N**, escribe una nota, marca **Fijar**, **Ctrl + Enter** | El papelito, y también en Hoy |
| 6 | En la burbuja pulsa **Hecho** | «P-001 completada». En AXIOM, la ficha en Archivo |
| 7 | Cierra AXIOM con la X | La burbuja sigue a la vista |

Los pasos completos para Windows están en `pruebas/manual-windows.md`.

---

## 9. De dónde salieron las ideas

- Los relojes de cuenta regresiva y los avisos «faltan 45 minutos» hacen el tiempo visible: [Macaron](https://macaron.im/blog/countdown-timer-application), [AFFiNE](https://affine.pro/blog/iphone-planner-widgets-adhd).
- Las microinteracciones deben ser breves, confirmar lo que hiciste y no estorbar: [Nielsen Norman Group](https://www.nngroup.com/articles/microinteractions/), [UX Collective](https://uxdesign.cc/micro-interactions-why-when-and-how-to-use-them-to-boost-the-ux-17094b3baaa0), [Wix Studio](https://www.wix.com/studio/blog/microinteractions-ux-design).
- Las notas adhesivas con colores y alfiler: [Sticky Notes de Microsoft](https://support.microsoft.com/windows/apps/stickynotes/get-started-with-sticky-notes).
- Ventanas sin marco y siempre encima en Electron (y por qué no es transparente): [Electron · estilos de ventana](https://electronjs.org/docs/latest/tutorial/custom-window-styles).

---

## 10. Diez preguntas para ti

1. ¿La burbuja debe aparecer **siempre** al encender la PC, o solo cuando abras AXIOM?
2. ¿Te sirven las marcas de 2 h, 1 h, 30, 15 y 5 minutos, o prefieres otras (por ejemplo, 1 día antes)?
3. ¿Quieres que la burbuja haga un **sonido** suave al cruzar una marca, o la prefieres muda?
4. ¿El lugar de la burbuja (abajo a la derecha) te estorba con algún programa que uses todo el día?
5. ¿Los botones **Hecho** y **+1 h** son los correctos, o cambiarías alguno (por ejemplo, «+15 min» o «mañana»)?
6. ¿Seis colores de notas alcanzan? ¿Quieres que cada color signifique algo fijo (rojo = urgente, verde = dinero)?
7. ¿Las notas fijadas deben verse también cuando la burbuja está en tamaño normal, no solo en la lista?
8. ¿El texto del pendiente en la burbuja debe venir **visible** de fábrica (como está) u **oculto** (solo el número)?
9. ¿Las animaciones te gustan así, las quieres más discretas, o más vistosas (por ejemplo, confeti al completar)?
10. ¿Qué te gustaría ver en el panel del día que hoy no está: el clima, una frase, tu racha de días cumplidos, la semana completa?
