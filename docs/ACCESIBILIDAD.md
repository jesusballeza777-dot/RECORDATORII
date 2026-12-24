# Accesibilidad y textos de AXIOM (H10.4)

**Qué es esto:** el resultado de revisar que AXIOM se pueda usar **sin ratón**, que **se vea dónde estás parado**, que **las letras se lean** y que **los textos sean claros**. Lo pide el documento en dos lugares: «todo se puede hacer sin ratón, con foco visible y contraste mínimo de 4.5 a 1» (11) y «todo el recorrido funciona con teclado» (H10.4).

**Datos usados:** solo ficticios (la semilla de 20 pendientes y 6 proveedores).

---

## El resultado en una tabla

| Qué se revisó | Cómo | Resultado |
|---|---|---|
| **Nombres, etiquetas, roles, idioma** de cada control | Herramienta estándar (axe-core, reglas WCAG 2.1 A y AA) en **32 pantallas**, en tema claro y en tema oscuro | **0 fallas** (había 55; se corrigieron) |
| **Contraste de las letras** (mínimo 4.5 a 1) | La misma herramienta, más una medición propia donde ella no puede decidir (letras sobre fondos con degradado: **626 textos**) | **0 fallas** (había 15 en el panel azul de Hoy; se corrigieron) |
| **La burbuja flotante** | Lo mismo, en sus cuatro estados: vacía, falta mucho, falta menos de una hora, ya casi | **0 fallas** |
| **Se llega a todo con la tecla Tab** | Se pulsa Tab de principio a fin en cada pantalla: **1,148 controles** | **Todos se alcanzan** |
| **El foco se ve** (un contorno de al menos 2 px con contraste 3 a 1) | Se mide en cada una de las **1,122 paradas** de Tab | **Se ve en todas** (fallaba en 1 botón; se corrigió) |
| **Una jornada completa sin ratón** | Capturar con recordatorio, clasificar, posponer un aviso, buscar, completar con nota, cambiar el tema y ver los atajos: **sin un solo clic** | **Funciona** (8 de 8 repeticiones) |
| **Los textos** | Se leen las **3,570 frases** del programa buscando códigos, inglés, «usted», acentos y eñes faltantes, y frases escritas fuera de su lugar | **0 fallas** (3 frases se unificaron) |

```mermaid
flowchart LR
    A[32 pantallas<br/>claro y oscuro] --> B{axe-core<br/>WCAG 2.1 AA}
    B -->|decide| C[0 fallas]
    B -->|no puede decidir:<br/>626 textos sobre degradado| D[medición propia<br/>contra el peor punto del fondo]
    D --> C
    A --> E[Tab por los<br/>1,148 controles]
    E --> F[todos se alcanzan<br/>y el foco se ve]
```

---

## Lo que se encontró y se corrigió

Seis cosas. Ninguna era visible a simple vista; por eso se buscaron con herramienta.

| # | Qué pasaba | A quién le afectaba | Qué se hizo |
|---|---|---|---|
| 1 | En el panel azul de **Hoy**, los textos claros («Llevas 3 de 8 de hoy», «Lo que viene», las horas de los globos) daban entre **2.7 y 4.4 a 1** en la esquina más brillante | A quien ve poco, o trabaja con mucha luz en la pantalla | El brillo de la esquina es más oscuro, los globos ya no aclaran el fondo y los textos claros son más claros. Ahora todos dan 4.5 a 1 o más |
| 2 | **55 botones** tenían un nombre «para lector de pantalla» distinto de lo que se ve (tarjetas del tablero de proveedores, celdas de avance, días de la semana, etapas) | A quien usa control por voz («clic en Frenos Prueba») o lector de pantalla | El nombre es lo que se ve; la frase larga quedó como descripción (aparece al dejar el ratón encima) |
| 3 | El botón **+ Capturar** del menú mostraba el foco con un contorno azul sobre fondo azul oscuro: **2.2 a 1** | A quien navega con teclado | El contorno ahora es blanco, como en el resto del menú |
| 4 | Con la lista de **Atajos del teclado** abierta, Tab se salía a los botones de atrás | A quien navega con teclado | Tab da vueltas dentro de la lista; al cerrarla con Esc el foco regresa a donde estaba |
| 5 | En la **Bandeja**, si pulsabas «1» en el instante en que la pantalla aparecía («Alt + 3, 1» de corrido), la tecla se perdía (2 de cada 6 veces en la prueba) | A quien teclea rápido | La Bandeja atiende las teclas desde el primer instante. 8 de 8 después del cambio |
| 6 | Tres frases decían «pulsa» y dos «haz clic» | A todos: es la misma acción con dos palabras | En el programa se dice «presiona» para teclas y botones |

Así quedó el panel de Hoy:

![Panel de Hoy con los colores corregidos](imagenes/h10-4-hoy.png)

---

## Cómo se usa AXIOM sin ratón

| Quiero… | Tecla |
|---|---|
| Ver todos los atajos | **F1** o **?** |
| Buscar un pendiente o ir a una pantalla | **Ctrl + K** o **/** |
| Capturar un pendiente | **C** (o tu atajo global, desde cualquier programa) |
| Ir a Hoy, Avisos, Bandeja, Pendientes… | **Alt + 1**, **Alt + 2**, **Alt + 3**, **Alt + 4**… |
| Clasificar en la Bandeja | **↑ ↓** para moverte, **1 a 5** para elegir, **Enter** para guardar |
| Pasar al siguiente control / al anterior | **Tab** / **Mayús + Tab** |
| Elegir entre opciones de un grupo (tema, recordarme…) | **← →** |
| Activar un botón o marcar una casilla | **Enter** o **Espacio** |
| Cerrar lo que esté abierto o salir de un campo | **Esc** |

Los atajos de una letra (C, 1 a 5, ?) funcionan cuando **no** estás escribiendo en un campo. Si estás escribiendo, primero **Esc**.

---

## Lo que NO cubre esta revisión

Una herramienta mide lo que se puede medir. Esto no lo puede decir una máquina y **falta probarlo en tu PC**:

| Falta | Por qué no se pudo aquí |
|---|---|
| **El atajo global** (Ctrl + Alt + A desde otro programa) con teclado real | Aquí no hay un Windows con otros programas abiertos |
| **El Narrador de Windows** (lector de pantalla) leyendo las pantallas | Solo existe en Windows. La herramienta comprueba que cada control tenga nombre, no cómo suena |
| **El modo de alto contraste de Windows** | Solo existe en Windows |
| **La escala de Windows al 125 % y 150 %** (letra grande) | Depende de tu pantalla |
| **Que los textos se entiendan** a la primera | Eso solo lo dices tú |

Los pasos están en `pruebas/manual-windows.md`, sección «H10.4».

### Sobre agrandar la letra

AXIOM **no tiene un botón propio para agrandar la letra**, y decidí no agregarlo: Windows ya lo hace para todos los programas (Configuración de Windows › Pantalla › Escala) y AXIOM respeta esa escala. Agregar un segundo control daría dos lugares para lo mismo. Si lo quieres dentro de AXIOM, es la pregunta 4.

---

## Las pruebas que quedaron guardando esto

Se corren solas con todas las demás. Si alguien mete un botón sin nombre, un texto gris claro o una frase con un código, fallan.

| Prueba | Qué cuida |
|---|---|
| **T248** (dos veces: claro y oscuro) | Las 32 pantallas sin fallas de nombres, etiquetas, roles ni contraste |
| **T249** | La burbuja flotante en sus cuatro estados, y que se maneja con Tab |
| **T250** | **Control:** si se pone a propósito un botón sin nombre, un texto gris sobre gris y uno blanco sobre un brillo claro, la revisión los encuentra los tres |
| **T251** | Tab llega a los 1,148 controles y el foco se ve en cada parada |
| **T252** | La jornada completa sin un clic |
| **T253** | Que la prueba anterior de verdad no usa el ratón (se revisa su propio texto) |
| **T254 a T259** | Los textos: sin códigos, sin inglés, de «tú», con acentos, sin frases fuera de su archivo |

**Una dependencia nueva, solo para pruebas:** `axe-core` 4.14.1 (la herramienta de revisión de accesibilidad más usada; licencia MPL-2.0). **No va dentro del programa instalado** y no se conecta a internet: se lee desde la carpeta del proyecto durante las pruebas.

---

## Diez preguntas para ti

1. ¿Usas más el teclado o el ratón? Si usas el teclado, ¿qué atajo te falta?
2. ¿Los atajos «Alt + número» chocan con algún otro programa que uses?
3. ¿Trabajas con mucha luz, o con la pantalla en brillo bajo? ¿Algún texto te cuesta leerlo?
4. ¿Quieres un control para agrandar la letra dentro de AXIOM, o te basta la escala de Windows?
5. ¿Prefieres el tema claro, el oscuro, o que siga al de Windows?
6. En los textos y en las guías: ¿prefieres «presiona», «pulsa» o «haz clic»? (El programa dice «presiona»; las guías todavía dicen «pulsa».)
7. ¿Hay alguna palabra del programa que no usarías tú? (por ejemplo «ficha», «bandeja», «gestión», «bitácora»)
8. ¿Las animaciones (los globos que entran, el anillo que late) te ayudan o te distraen? Windows tiene un ajuste para quitarlas y AXIOM lo respeta.
9. ¿Alguien más va a usar AXIOM en tu PC que necesite lector de pantalla o alto contraste?
10. ¿Hay algún texto demasiado largo que preferirías en una línea?
