# Qué quitar de AXIOM (H10.5)

El documento pide: **«lo que no se usó en 60 días se oculta o elimina»**.

Para decidir eso con hechos y no de memoria, AXIOM ahora **anota qué pantallas abres** y, cuando ya tiene 60 días anotados, **te dice cuáles no abriste**. Tú decides si las ocultas. Nada se borra.

> **Lo importante en una línea:** hoy todavía no hay nada que quitar *por uso*, porque el programa no se ha usado 60 días en tu PC. Lo que sí hay es la herramienta lista, y mi recomendación (más abajo) de qué vigilar primero.

---

## Cómo funciona, en un dibujo

```mermaid
flowchart LR
    A[Abres una pantalla] --> B[AXIOM anota:<br/>«Plan · 4 de enero»]
    B --> C{¿Ya hay 60 días<br/>anotados?}
    C -- No --> D[Solo muestra la cuenta:<br/>«Llevas 12 días. Faltan 48»]
    C -- Sí --> E[Marca en ámbar lo que<br/>no abriste en 60 días]
    E --> F{Tú decides}
    F -- Ocultar --> G[Sale del menú.<br/>Sigue en el buscador<br/>y sus datos intactos]
    F -- Dejarla --> H[No cambia nada]
    G -- Marcas su casilla --> I[Vuelve al menú]
```

## Dónde está

**Configuración › «Lo que usas»** (casi al final de la pantalla).

Así se ve el día 60, cuando ya puede sugerir:

![El día 60: siete pantallas sin abrir, marcadas en ámbar](imagenes/h10-5-dia-60.png)

Y así después de presionar «Ocultar las 7 del menú»:

![Después de ocultar: las casillas quedan sin marcar](imagenes/h10-5-ocultas.png)

Los primeros 59 días solo lleva la cuenta:

![El día 1: lleva 1 día anotado, faltan 59](imagenes/h10-5-dia-1.png)

## Qué anota y qué no

| Sí anota | No anota |
|---|---|
| El nombre de la pantalla («Plan», «Notas»…) | Lo que escribes |
| El día en que la abriste | La hora |
| Las pestañas de Plan y de Rendimiento | Cuántas veces al día |
| Si usaste la captura rápida, el buscador o el cierre del día | Cuánto tiempo estuviste |
| | Qué pendiente o proveedor viste |

- Se guarda en **un archivo de tu computadora** (`uso.json`, en la carpeta de datos de AXIOM). **No sale de tu PC.**
- **No entra a la base ni a los respaldos**, y no aparece en la Bitácora: el historial es de tu trabajo, no de tus clics.
- Guarda solo los últimos 60 días. No crece.
- Si el archivo se borra o se daña, AXIOM abre igual y empieza a contar de nuevo.

## Qué se puede ocultar y qué no

| Siempre visibles (7) | Se pueden ocultar (9) |
|---|---|
| Hoy, Avisos, Bandeja, Pendientes | Seguimiento, Agenda, Crédito |
| Bitácora (tu historial) | Plan, Rendimiento |
| Configuración, Diagnóstico | Archivo, Notas, Proveedores, Piloto |

Las siete fijas son las que hacen falta para trabajar, ver el historial, pedir ayuda y **volver a mostrar lo que ocultaste**.

## Ocultar no es borrar

| Si ocultas una pantalla… | |
|---|---|
| ¿Se borran sus datos? | **No.** Quedan igual |
| ¿Puedo abrirla todavía? | Sí: con **Ctrl + K** y su nombre, o con su atajo (por ejemplo Alt + N para Notas). Mientras está abierta aparece en el menú |
| ¿Los avisos siguen llegando? | Sí. Ocultar solo cambia el menú |
| ¿Cómo la regreso? | Configuración › «Lo que usas» › marca su casilla |
| ¿Queda registro de que la oculté? | Sí, en la Bitácora, como cualquier cambio de Configuración |
| ¿Viaja en el respaldo? | El menú que elegiste **sí**. La cuenta de días **no**: en otra PC empieza de cero |

**AXIOM nunca oculta nada solo.** Solo sugiere.

---

## Lo que yo recomiendo quitar

Es mi opinión, no un hecho medido: todavía nadie ha usado AXIOM 60 días. **No quité nada.** Cada renglón espera tu respuesta.

| # | Qué | Qué propongo | Por qué | Qué necesito de ti |
|---|---|---|---|---|
| 1 | Pantalla **Piloto** | Ocultarla al terminar las 10 jornadas del piloto | Sirve para decidir si AXIOM se queda. Después de decidir, estorba | Avísame cuando termines el piloto |
| 2 | **Puntaje ponderado** (Configuración) | Quitarlo si a los 60 días sigue apagado | Viene apagado y es opcional en el documento. Una opción que nadie enciende es ruido | ¿Lo vas a usar? (pregunta 3) |
| 3 | **Plan › Proyecciones** | Ocultar la pestaña si no la abres en 60 días | Es la parte más compleja del programa y la que menos se necesita a diario | Mira su renglón en «Lo que usas» al día 60 |
| 4 | **Rendimiento › Tiempo** y el reloj del menú | Quitar el reloj del menú si no registras tiempo en 60 días | Medir tiempo exige disciplina diaria; si no se usa, el reloj solo ocupa lugar | Mira «Rendimiento · Tiempo» al día 60 |
| 5 | **Tres listas de lo mismo:** Hoy, Seguimiento y Pendientes | Dejar las que abras; ocultar Seguimiento si no la usas | Las tres enseñan tus pendientes con distinto orden. Quizá te baste con dos | Mira cuál abres más |
| 6 | **Archivo** (pendientes cerrados) | Ocultarla si no la abres | Lo cerrado también se encuentra con Ctrl + K y en la Bitácora | Mira su renglón al día 60 |
| 7 | Menú de **16 pantallas** | Bajarlo a 10 o menos | Un menú corto se recorre de un vistazo | Al día 60, presiona «Ocultar las … del menú» |

Lo que **no** recomiendo quitar aunque no se abra: Diagnóstico y los respaldos (se usan poco, pero el día que hacen falta, hacen mucha falta), y la Bitácora (es tu historial).

## Qué hacer tú

1. Usa AXIOM normal. No tienes que hacer nada para que anote.
2. Cuando quieras, entra a **Configuración › «Lo que usas»** y mira la cuenta.
3. A los 60 días aparecerá una franja ámbar con lo que no abriste. Decide: **ocultar** o dejar.
4. Cuéntame qué ocultaste. Con eso decidimos qué se **elimina** de verdad del programa. **Eliminar es otra decisión y solo se hace con tu confirmación.**

---

## Lo probado, lo que falló y lo que falta

| | |
|---|---|
| **Probado y aprobado** | Las reglas (T260 a T263), el archivo local (T264, T265), el guardado del menú (T266 a T268) y el recorrido en el programa real, del día 1 al día 61 (T269, T270) |
| **Falló y se corrigió** | Nada en el programa. Tres detalles de la prueba misma (el nombre «Archivo», la hora del reloj al comparar datos y una ventana cerrada) |
| **Falta** | Verlo en Windows (sección «H10.5» de `pruebas/manual-windows.md`) y, sobre todo, **60 días de uso real**: sin eso no hay nada que quitar por uso |

| Prueba | Qué comprueba |
|---|---|
| T260 | Se anota pantalla y día, una vez por día; guarda 60 días; no retrocede si el reloj se atrasa |
| T261 | Límite exacto: con 59 días espera, con 60 sugiere; abierta hace 59 días se conserva, hace 60 no |
| T262 | Sin registro no sugiere; lo ya oculto no se vuelve a sugerir |
| T263 | Las 7 fijas no se pueden ocultar; la configuración rechaza pantallas repetidas o inventadas |
| T264 | El archivo se escribe una vez por pantalla y día, y sobrevive a cerrar el programa |
| T265 | Un archivo dañado se descarta; si no se puede escribir, el programa sigue |
| T266 | Un programa ya instalado enseña todas las pantallas |
| T267 | Ocultar pasa por la puerta única, queda en el historial, **no borra ningún renglón de ninguna tabla** y se deshace |
| T268 | Ni por fuera se pueden ocultar las fijas |
| T269 | En el programa: día 1, día 59, día 60, ocultar, atajo, buscador, deshacer, cerrar y abrir, día 61 |
| T270 | El registro no entra a la Bitácora; con el archivo dañado abre sin errores |

---

## Diez preguntas para ti

1. ¿Estás de acuerdo con que AXIOM anote **qué pantallas abres y qué días**, sabiendo que no sale de tu PC? Si no, lo quito y decidimos qué quitar platicando.
2. ¿Las siete pantallas «siempre visibles» son las correctas? ¿Quitarías o agregarías alguna a esa lista?
3. ¿Vas a usar el **puntaje ponderado**? Si no, lo quito de Configuración.
4. ¿Prefieres que AXIOM **oculte solo** lo que no usas a los 60 días (avisándote), o que solo sugiera, como ahora?
5. ¿60 días te parece bien, o prefieres 30 para decidir más pronto?
6. ¿Quieres poder ocultar también **pestañas** (por ejemplo Plan › Proyecciones) y no solo pantallas completas?
7. Además de las pantallas, ¿te sirve que cuente **qué funciones dejaron de tener movimiento** (notas, decisiones, objetivos, tiempo registrado) leyendo tu historial?
8. Cuando termines el piloto, ¿ocultamos la pantalla Piloto o la quieres conservar como recuerdo de esas 10 jornadas?
9. ¿Qué pantalla, hoy, sientes que **sobra**? Tu impresión también cuenta, aunque no haya 60 días.
10. ¿Qué te **falta** en el menú que hoy tienes que buscar con Ctrl + K?
