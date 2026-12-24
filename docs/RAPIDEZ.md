# Rapidez de AXIOM con 10,000 pendientes (F10 · H10.3)

**Qué pedía el documento:** medir el rendimiento con 10,000 fichas y 100,000 eventos ficticios, y que «Hoy» abra en menos de 1 segundo.

**Resultado en una línea:** con 10,000 pendientes y 100,000 renglones de historial, «Hoy» se dibuja en **0.13 segundos** y guardar tarda **lo mismo que con el programa vacío**. Para lograrlo hubo que corregir un defecto que solo aparece con mucho volumen.

> Todas las cifras de este documento se midieron en la computadora donde se construye AXIOM (Linux), no en tu PC. Tu PC puede ser más rápida o más lenta. Por eso el programa ahora trae su propia medición: **Diagnóstico › Rapidez**.

---

## 1. Lo que encontré: guardar se iba haciendo lento

Las pantallas siempre respondieron rápido. El problema estaba en **guardar**:

| Momento | Capturar un pendiente y agregarle un avance |
|---|---|
| Programa recién instalado | 2.3 milésimas de segundo |
| Con 10,000 pendientes, **antes** de corregir | **29.2 milésimas** (13 veces más lento, y seguía creciendo) |
| Con 10,000 pendientes, **después** de corregir | **1.1 milésimas** (igual que vacío) |

Nadie nota 29 milésimas. Pero crecía con cada pendiente guardado: llenar la base de prueba tardó **11 minutos 43 segundos**; ya corregido tarda **1 minuto 39 segundos**. Con los años se habría sentido.

### La causa, con un ejemplo

Cada renglón del historial apunta a la operación que lo creó. Al guardar, la base comprueba ese enlace. Para comprobarlo **repasaba el historial completo**, renglón por renglón, porque no tenía un índice.

Es como buscar un apellido en un directorio telefónico **sin orden alfabético**: con 100 nombres no importa; con 100,000 hay que leerlos todos. Un índice es el orden alfabético.

```mermaid
flowchart LR
    A[Guardas un avance] --> B{¿El enlace del historial<br/>es correcto?}
    B -->|Antes: sin índice| C[Lee los 100,000 renglones<br/>del historial]
    B -->|Ahora: con índice| D[Va directo al renglón]
    C --> E[Guardado lento]
    D --> F[Guardado inmediato]
```

### Lo que se corrigió

Una migración nueva (la **012**) agrega cinco índices. **No cambia ningún dato ni ninguna regla.** Antes de aplicarla, AXIOM saca una copia de tu base, como en cada migración.

| # | Índice | Qué acelera |
|---|---|---|
| 1 | Historial por operación | **Todos los guardados** (era la causa principal) |
| 2 | Evidencias por pendiente | Contar y listar las evidencias de un pendiente |
| 3 | Solo los pendientes abiertos | Vigilar límites y revisiones sin pasar por los miles ya cerrados |
| 4 | Historial por fecha | «Lo que hiciste hoy», en Hoy y en la burbuja |
| 5 | Bloques de agenda por pendiente | La agenda del día |

También se corrigieron tres consultas que empezaban por la tabla equivocada (primero todos los pendientes, y luego los pocos avisos o revisiones; ahora es al revés).

---

## 2. Las cifras, pantalla por pantalla

Base de prueba: **10,009 pendientes · 100,045 renglones de historial · 387 abiertos · 6,022 avisos**. Todo inventado por el programa con sus propias órdenes (ningún dato real).

Tiempo que tarda la base en entregar los datos de cada pantalla. **Mil milésimas hacen un segundo.**

| Pantalla | Milésimas | |
|---|---:|---|
| Hoy | 42.1 | ████████████████████ |
| Bitácora | 37.4 | ██████████████████ |
| Rendimiento | 23.9 | ███████████ |
| Avance de proveedores | 21.2 | ██████████ |
| Buscar | 19.9 | █████████ |
| Avisos | 19.4 | █████████ |
| Burbuja de próximos | 15.9 | ████████ |
| Agenda | 14.0 | ███████ |
| Archivo (cerrados) | 12.7 | ██████ |
| Seguimiento | 7.2 | ███ |
| Tablero | 5.8 | ███ |
| Informe del mes | 4.8 | ██ |
| Pendientes | 3.3 | ██ |
| Tiempo | 2.8 | █ |
| Bandeja | 1.4 | █ |
| Un pendiente | 0.8 | ▏ |
| Proveedores, Crédito, Plan, Proyecciones, Notas, Resumen semanal | menos de 0.5 | ▏ |

La más lenta usa **4 %** del segundo permitido.

### Y en la ventana, que es lo que tú ves

Lo anterior mide la base. Esto mide el programa completo, del clic a la pantalla ya dibujada, con la misma base de 10,000 pendientes (tres corridas):

| Qué | Tiempo |
|---|---|
| Ir a **Hoy** desde otra pantalla (mediana de 7 veces) | **0.12 a 0.14 segundos** |
| Ir a Bitácora | 0.30 segundos |
| Ir a Archivo | 0.11 segundos |
| Ir a Avisos | 0.09 segundos |
| Abrir el programa hasta tener Hoy listo, medido por el propio programa | **0.69 segundos** (de ellos, 0.17 en revisar que la base esté sana) |

---

## 3. Cómo lo mides tú, en tu PC

En **Diagnóstico**, hasta abajo, hay una tarjeta nueva: **Rapidez**.

![Diagnóstico › Rapidez](imagenes/h10-3-rapidez.png)

- **La línea en negritas** dice cuánto tardó AXIOM en abrir *esta vez*. No hay que pulsar nada.
- **«Medir con mis datos»** responde al instante. Solo lee: no guarda nada.
- **«Medir con 10,000 pendientes de ejemplo»** tarda unos minutos. Crea una base **aparte** con datos inventados, la mide y la borra. **Tus datos no se tocan.** Puedes seguir trabajando mientras tanto.

Si todo va bien verás una franja verde. Si alguna pantalla pasa de un segundo, la franja sale en ámbar y dice cuál.

Los pasos para hacerlo en Windows están en `pruebas/manual-windows.md`, sección «H10.3».

---

## 4. Cómo se cuida que no vuelva a pasar

| Prueba | Qué vigila | Cuándo corre |
|---|---|---|
| T236 | La migración 012 sobre una base con datos: copia previa, ningún dato cambia, aparecen los cinco índices | Siempre (`npm run revisar`) |
| T237 | Todo enlace que se comprueba al final de un guardado tiene su índice | Siempre |
| T238 | Al guardar, ninguna consulta recorre completos el historial, las evidencias ni las operaciones | Siempre |
| T239–T241 | La medición con tus datos no guarda nada; la de ejemplo trabaja aparte y se borra aunque falle | Siempre |
| T242, T244 | La tarjeta Rapidez en la pantalla; se puede seguir trabajando mientras mide | Siempre (recorridos) |
| T232–T235 | Las cifras de este documento, con 10,000 pendientes | A pedido: `npm run medir` (2 minutos) |
| T243 | Hoy en la ventana con 10,000 pendientes | A pedido (necesita la base grande) |

Dato útil: T238 **falla** si se corre contra la base de antes de la migración 012. Lo comprobé a propósito: una prueba que no puede fallar no sirve.

---

## 5. Lo que no se probó y lo que queda como riesgo

- **Nadie lo ha medido en Windows.** Las cifras son de la computadora de construcción. Falta tu medición (sección 3).
- **Disco lento.** Al abrir, AXIOM revisa que la base esté sana. Con 10,000 pendientes eso costó 0.17 segundos aquí. En un disco duro antiguo (no de estado sólido), justo después de encender la PC, puede costar más. No lo quité: prefiero un arranque un poco más lento a no detectar una base dañada.
- **La base de prueba es exagerada pero no es tu uso.** No tiene bloques de agenda, lecturas de objetivos ni registros de tiempo en volumen. Esas pantallas se midieron casi vacías.
- **Más allá de 10,000.** No se midió con 50,000 o 100,000 pendientes.

---

## Diez preguntas para ti

1. ¿Tu PC tiene disco de estado sólido (SSD) o disco duro tradicional? Si no lo sabes, dímelo y te explico cómo verlo.
2. ¿Cuántos pendientes calculas capturar al día? Con eso sé en cuántos años llegarías a 10,000.
3. Cuando hagas la medición en tu PC, ¿me compartes la cifra de «Hoy» y la de «Guardar»?
4. ¿Cuántos segundos tarda AXIOM en abrir en tu PC, con cronómetro, desde el doble clic?
5. ¿Hay alguna pantalla que hoy sientas lenta, aunque la medición diga que no?
6. ¿Dejas AXIOM abierto todo el día o lo abres y lo cierras varias veces?
7. ¿Prefieres que el programa abra un poco más rápido, o que revise siempre que tus datos estén sanos al abrir? (Hoy revisa siempre.)
8. ¿Te sirve la tarjeta «Rapidez» o prefieres que esa información esté escondida y solo aparezca si algo va lento?
9. ¿Las «milésimas de segundo» se entienden, o prefieres verlo de otra forma (por ejemplo «rápido / normal / lento»)?
10. ¿Quieres que AXIOM te avise solo si algún día tarda más de un segundo en abrir?
