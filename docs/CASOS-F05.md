# Casos de cálculo hechos a mano (fase F05)

El documento pide: **«Antes de programar cada indicador escribe tres casos resueltos a mano, uno sin datos»** y, al final, que el programa dé exactamente lo mismo.

Este archivo son esos casos. Cada uno se resolvió **a mano, antes de escribir el cálculo**, y después se convirtió en una prueba automática que compara el resultado del programa con el de aquí. Todos los datos son ficticios.

## Cómo leerlo

- La semana de todos los ejemplos va del **lunes 1 al domingo 7 de marzo de 2027**.
- «Corte» es el momento en que se leen los datos. Se usan dos: el **lunes 8 a las 9:00** (la semana ya terminó) y el **miércoles 3 a las 12:00** (a media semana).
- Las horas son de Monterrey.
- Un porcentaje se escribe con un decimal: 2 de 3 es 66.7 %.
- **Sin denominador no hay porcentaje:** se escribe «Sin datos», nunca 0 %.

```mermaid
flowchart LR
    A["Arriba<br/>lo que sí cumplió"] --> D["÷"]
    B["Abajo<br/>todo lo que ya se decidió"] --> D
    D --> R["Porcentaje"]
    C["Aparte<br/>lo que no cuenta<br/>(se enseña, no se suma)"] -.-> R
```

## 1. Puntualidad interna

**Regla.** Arriba: fichas completadas dentro de su límite **original**. Abajo: fichas cuyo límite original cayó en el periodo y ya se decidieron (completadas, o abiertas con el límite ya pasado). Aparte: canceladas y las que todavía están a tiempo. Un límite por día vence al terminar ese día; uno con hora, pasada esa hora.

### Caso 1A · semana terminada (corte: lunes 8, 9:00)

| Ficha | Límite original | Qué pasó | Grupo |
|---|---|---|---|
| P-001 | martes 2 | Completada el martes 2 a las 17:00 | A tiempo |
| P-002 | miércoles 3 | Completada el jueves 4 | Tarde |
| P-003 | viernes 5 a las 12:00 | Completada el viernes 5 a las 11:30 | A tiempo |
| P-004 | jueves 4 | Sigue abierta | Vencida |
| P-005 | viernes 5 | Cancelada con motivo | Aparte: cancelada |
| P-006 | martes 2, después movido al viernes 5 | Completada el jueves 4 | Tarde (cuenta el original) |
| P-007 | lunes 8 | Sigue abierta | Fuera: es de otra semana |

A tiempo 2 · Tarde 2 · Vencida 1 → **2 de 5 = 40.0 %**. Aparte: 1 cancelada.

### Caso 1B · a media semana (corte: miércoles 3, 12:00)

| Ficha | Límite original | Qué pasó | Grupo |
|---|---|---|---|
| P-001 | martes 2 | Completada el martes 2 | A tiempo |
| P-002 | miércoles 3 | Sigue abierta (el día 3 no ha terminado) | Aparte: todavía a tiempo |
| P-003 | viernes 5 | Completada el martes 2 | A tiempo |
| P-004 | lunes 1 | Sigue abierta | Vencida |

A tiempo 2 · Vencida 1 → **2 de 3 = 66.7 %**. Aparte: 1 todavía a tiempo.

### Caso 1C · sin datos

Una ficha con límite el lunes 8, una ficha sin límite y una cancelada con límite el martes 2.

Nada que contar → **Sin datos**. Aparte: 1 cancelada.

## 2. Promesas cumplidas

**Regla.** Solo la **primera** promesa de cada persona en cada ficha. Arriba: cumplidas (la entrega llegó a tiempo). Abajo: cumplidas más incumplidas. Aparte: las renegociadas antes de vencer y las que todavía no vencen. Una promesa cae en el periodo por el día en que vencía.

### Caso 2A · semana terminada (corte: lunes 8, 9:00)

| Persona | Primera promesa | Qué pasó | Grupo |
|---|---|---|---|
| Ana | martes 2 a las 10:00 | Entregó el martes 2 a las 9:00 | Cumplida |
| Beto | miércoles 3 a las 10:00 | No entregó | Incumplida |
| Carla | jueves 4 a las 10:00 | El miércoles 3 pidió cambiarla al viernes 5 | Aparte: renegociada. La segunda promesa no es «primera»: no cuenta |
| Dany | viernes 5 a las 10:00 | Entregó el sábado 6 | Incumplida |
| Eli | lunes 8 a las 10:00 | — | Fuera: es de otra semana |

Cumplidas 1 · Incumplidas 2 → **1 de 3 = 33.3 %**. Aparte: 1 renegociada.

### Caso 2B · a media semana (corte: miércoles 3, 12:00)

| Persona | Primera promesa | Qué pasó | Grupo |
|---|---|---|---|
| Ana | martes 2 a las 10:00 | Entregó el martes 2 a las 9:00 | Cumplida |
| Beto | viernes 5 a las 10:00 | Todavía no vence | Aparte: por vencer |

Cumplidas 1 → **1 de 1 = 100.0 %**. Aparte: 1 por vencer.

### Caso 2C · sin datos

Solo hay una promesa, del jueves 4, renegociada el miércoles 3.

Nada que contar → **Sin datos**. Aparte: 1 renegociada.

## 3. Aceptación a la primera

**Regla.** Solo la **primera** entrega de cada persona en cada ficha. Arriba: aceptadas. Abajo: revisadas (aceptadas más devueltas). Una entrega cae en el periodo por el día en que la revisaste. Aparte: las que llegaron en el periodo y siguen sin revisar.

### Caso 3A · semana terminada

| Persona | Primera entrega | Grupo |
|---|---|---|
| Ana | Revisada el martes 2: aceptada | Aceptada |
| Beto | Revisada el miércoles 3: devuelta. Su segunda entrega se aceptó el viernes 5 | Devuelta (la segunda no cuenta) |
| Carla | Revisada el jueves 4: aceptada | Aceptada |
| Dany | Llegó el viernes 5 y sigue sin revisar | Aparte: por revisar |

Aceptadas 2 · Devueltas 1 → **2 de 3 = 66.7 %**. Aparte: 1 por revisar.

### Caso 3B · una sola, devuelta

La única primera entrega de la semana se devolvió el miércoles 3.

Aceptadas 0 · Devueltas 1 → **0 de 1 = 0.0 %**. Aquí el cero sí es un resultado: hubo algo que contar.

### Caso 3C · sin datos

No se revisó ninguna primera entrega en la semana (solo una segunda entrega, aceptada el jueves 4).

Nada que contar → **Sin datos**.

## 4. Seguimiento oportuno

**Regla.** Una revisión es «exigible» cuando llega su hora y sigue pendiente. Arriba: las que se atendieron (o se reprogramaron) el mismo día en que tocaban. Abajo: todas las exigibles ya decididas. Aparte: las retiradas porque llegó la entrega o se cerró la ficha, y las que tocan hoy y todavía están a tiempo. Una revisión resuelta **antes** de su hora nunca fue exigible: no cuenta.

### Caso 4A · semana terminada (corte: lunes 8, 9:00)

| Revisión | Tocaba | Qué pasó | Grupo |
|---|---|---|---|
| R1 | martes 2 a las 10:00 | Atendida el martes 2 a las 16:00 | El mismo día |
| R2 | miércoles 3 a las 10:00 | Atendida el jueves 4 a las 9:00 | Después |
| R3 | jueves 4 a las 10:00 | Reprogramada el jueves 4 a las 11:00 | El mismo día |
| R4 | viernes 5 a las 10:00 | Sigue pendiente | Sin atender |
| R5 | viernes 5 a las 15:00 | La ficha se cerró el sábado 6 | Aparte: retirada |
| R6 | jueves 4 a las 10:00 | Atendida el miércoles 3 (adelantada) | No cuenta: nunca fue exigible |
| R7 | martes 2 a las 23:30 | Atendida el miércoles 3 a las 0:10 | Después (cambió el día, aunque solo pasaron 40 minutos) |

El mismo día 2 · Después 2 · Sin atender 1 → **2 de 5 = 40.0 %**. Aparte: 1 retirada.

### Caso 4B · a media semana (corte: miércoles 3, 12:00)

| Revisión | Tocaba | Qué pasó | Grupo |
|---|---|---|---|
| R1 | martes 2 a las 10:00 | Atendida el martes 2 | El mismo día |
| R2 | miércoles 3 a las 10:00 | Sigue pendiente | Aparte: toca hoy |
| R3 | miércoles 3 a las 16:00 | Todavía no llega su hora | No cuenta |

El mismo día 1 → **1 de 1 = 100.0 %**. Aparte: 1 que toca hoy.

### Caso 4C · sin datos

La única revisión de la semana tocaba el jueves 4 y se atendió el miércoles 3.

Nada que contar → **Sin datos**.

## 5. Arrastre

**Regla.** Arriba: resultados del día que seguían abiertos al terminar ese día. Abajo: todos los resultados fijados en días ya terminados. Aparte: los de hoy. **Aquí menos es mejor.**

### Caso 5A · semana terminada

| Día | Resultado | Qué pasó | Grupo |
|---|---|---|---|
| Lunes 1 | P-001 | Completado el lunes 1 | Cerrado ese día |
| Lunes 1 | P-002 | Completado el lunes 1 | Cerrado ese día |
| Lunes 1 | P-003 | Sigue abierto | Siguió abierto |
| Martes 2 | P-004 | Completado el miércoles 3 | Siguió abierto |
| Martes 2 | P-005 | Cancelado el martes 2 | Cerrado ese día |
| Martes 2 | P-006 | Completado el martes 2 y reabierto el miércoles 3 | Cerrado ese día (al terminar el martes estaba cerrado) |

Siguieron abiertos 2 · Cerrados 4 → **2 de 6 = 33.3 %**.

### Caso 5B · a media semana (corte: miércoles 3, 12:00)

Lunes 1: un resultado, completado ese día. Miércoles 3 (hoy): dos resultados fijados.

Siguieron abiertos 0 · Cerrados 1 → **0 de 1 = 0.0 %**. Aparte: 2 de hoy.

### Caso 5C · sin datos

No se fijó ningún resultado en la semana.

Nada que contar → **Sin datos**.

## 6. Sin control

**Regla.** Es una foto de **hoy**, no de un periodo. Cuenta las fichas abiertas y ya clasificadas que no tienen siguiente acción, ni revisión pendiente, ni aviso pendiente. La Bandeja va aparte, por antigüedad.

### Caso 6A

| Ficha | Estado | Siguiente acción | Revisión | Aviso | Grupo |
|---|---|---|---|---|---|
| P-001 | Lista | «Llamar a Ana» | — | — | Con control |
| P-002 | Lista | — | — | — | **Sin control** |
| P-003 | En curso | — | Pendiente | — | Con control |
| P-004 | En curso | — | — | Pendiente (límite vencido) | Con control |
| P-005 | En curso | — | — | — | **Sin control** |
| P-006 | Completada | — | — | — | No cuenta: está cerrada |

Bandeja: una ficha de hoy, una de hace 2 días, una de hace 5 días y una de hace 10 días.

**Sin control: 2** de 5 fichas abiertas. Bandeja aparte: de hoy 1 · de 1 a 3 días 1 · de 4 a 7 días 1 · de más de 7 días 1.

### Caso 6B · todo con control

Tres fichas abiertas, las tres con siguiente acción.

**Sin control: 0** de 3 fichas abiertas. Aquí el cero sí es un resultado.

### Caso 6C · sin datos

No hay fichas abiertas (solo dos completadas y una en Bandeja de hoy).

Nada que contar → **Sin datos**. Bandeja aparte: de hoy 1.

---

# Avance de proveedores por etapa (H05.2)

**Regla.** No se captura nada nuevo: todo sale del historial de «Etapas» de cada proveedor.

- Cada etapa de cada proveedor empieza en «Sin iniciar» el día en que el proveedor se dio de alta.
- Cada cambio de situación que ya está en el historial parte el tiempo en tramos. Un tramo dura **de la fecha en que empezó a la fecha en que terminó** (o a hoy, si es el último).
- Los días se cuentan por **fecha local**: de lunes a miércoles son 2 días. Dos cambios el mismo día dan 0 días.
- «Días detenida» es la suma de todos los tramos en situación «Detenida». Si hoy sigue detenida, el contador sigue corriendo.
- La suma de todos los tramos de una etapa siempre da los días que lleva el proveedor dado de alta. Si no, la cuenta está mal.

Resumen por etapa (solo proveedores activos): **logradas ÷ proveedores a los que les aplica**. A los que tienen la etapa en «No aplica» no se les cuenta. Si a ninguno le aplica, o no hay proveedores: **Sin datos**.

## Caso 7A · una etapa que se detuvo y se logró

Proveedor ficticio «Neumáticos Ejemplo», dado de alta el lunes 1 de marzo de 2027 a las 9:00. Etapa «Acercamiento». Hoy es lunes 15 de marzo.

| Cuándo | Cambio | Tramo que termina | Días |
|---|---|---|---|
| lun 1, 10:00 | Sin iniciar → En negociación | Sin iniciar: del 1 al 1 | 0 |
| mié 3, 12:00 | En negociación → Detenida («No contestan») | En negociación: del 1 al 3 | 2 |
| lun 8, 9:00 | Detenida → En negociación | Detenida: del 3 al 8 | 5 |
| mié 10, 16:00 | En negociación → Lograda | En negociación: del 8 al 10 | 2 |
| hoy, lun 15 | (sigue lograda) | Lograda: del 10 al 15 | 5 |

**Acercamiento: Lograda desde hace 5 días · en negociación 4 días · detenida 5 días.** Comprobación: 0 + 2 + 5 + 2 + 5 = 14, y del 1 al 15 de marzo hay 14 días. ✔

## Caso 7B · sigue detenida (y un cambio casi a medianoche)

Mismo proveedor, etapa «Crédito». Un solo cambio: el **viernes 5 a las 23:30** (hora de Monterrey) pasó de «Sin iniciar» a «Detenida» («Piden aval»). En la base ese instante es sábado 6 a las 05:30 UTC; la cuenta usa la fecha local, viernes 5.

| Tramo | Días |
|---|---|
| Sin iniciar: del 1 al 5 | 4 |
| Detenida: del 5 a hoy (15) | 10 |

**Crédito: Detenida desde hace 10 días · detenida 10 días (y contando) · en negociación 0 días.** Comprobación: 4 + 10 = 14. ✔

## Caso 7C · sin datos

1. Segundo proveedor ficticio, «Rines Muestra», dado de alta el lunes 8 de marzo y sin ningún cambio: sus seis etapas dicen **«Sin iniciar» desde hace 7 días**, con 0 días detenida y 0 en negociación.
2. Resumen con los dos proveedores, hoy lunes 15:

| Etapa | Situaciones | Cuenta |
|---|---|---|
| Acercamiento | 1 lograda, 1 sin iniciar | **1 de 2 = 50.0 %** |
| Crédito | 1 detenida, 1 sin iniciar | **0 de 2 = 0.0 %** · 1 detenida, la más vieja lleva 10 días |
| Descuento por volumen | las dos en «No aplica» | a ninguno le aplica → **Sin datos** |

3. Una base sin proveedores: las seis etapas dicen **Sin datos**. Nunca 0 %.

---

# Registro de tiempo (H05.3)

**Regla.** Un tramo es un rato de trabajo real: de una hora a otra, con su categoría (Trabajo, Reunión, Imprevisto u Otro) y, si quieres, su ficha.

- Los tramos se guardan **al minuto** (sin segundos). Un tramo dura los minutos que van de su inicio a su fin.
- **Tiempo real del día** = los minutos cubiertos por al menos un tramo. Si dos tramos se enciman, ese rato se cuenta **una sola vez**.
- «Se encima» = la diferencia entre la suma simple de los tramos y el tiempo real. Los tramos que se enciman se marcan.
- Por categoría y por ficha se hace lo mismo, pero solo con los tramos de esa categoría o de esa ficha.
- Un tramo anulado no cuenta (se queda guardado, aparte, con su motivo). El reloj que sigue corriendo cuenta hasta el momento en que se mira.
- **Planeado** = los minutos de los bloques de «Trabajo» y «Reunión» de la Agenda de ese día (también sin contar dos veces lo encimado).
- Un día sin tramos dice **«Sin registro»**, nunca «0 min»: no anotar no es lo mismo que no trabajar. Sin real no se calcula diferencia.

## Caso 8A · un día con dos traslapes

Lunes 15 de marzo de 2027.

| Tramo | De | A | Categoría | Ficha | Minutos |
|---|---|---|---|---|---|
| T1 | 09:00 | 10:30 | Trabajo | P-001 | 90 |
| T2 | 10:00 | 11:00 | Reunión | — | 60 |
| T3 | 13:00 | 13:45 | Trabajo | P-001 | 45 |
| T4 | 13:30 | 14:00 | Imprevisto | P-002 | 30 |

Suma simple: 90 + 60 + 45 + 30 = **225 min**.
Tiempo real: de 09:00 a 11:00 son 120 (T1 y T2 se enciman de 10:00 a 10:30) y de 13:00 a 14:00 son 60 (T3 y T4 se enciman de 13:30 a 13:45) → **180 min = 3 h**.
Se encima: 225 − 180 = **45 min** (30 + 15). Los cuatro tramos quedan marcados.
Por categoría: Trabajo 90 + 45 = **135**, Reunión **60**, Imprevisto **30**. Por ficha: P-001 **135**, P-002 **30**.

Agenda de ese día: un bloque de Trabajo para P-001 de 09:00 a 11:00 (120) y un bloque de Reunión de 12:00 a 12:30 (30).

| Renglón | Planeado | Real | Diferencia |
|---|---|---|---|
| Todo el día | 150 | 180 | **30 min más** |
| P-001 | 120 | 135 | 15 min más |
| Reuniones | 30 | 60 | 30 min más |
| P-002 (imprevisto) | Sin plan | 30 | — |

## Caso 8B · el reloj corriendo y un tramo anulado

Martes 16 de marzo, se mira a las 11:20.

| Tramo | De | A | Categoría | Ficha | Minutos |
|---|---|---|---|---|---|
| T5 | 09:00 | 09:50 | Trabajo | P-003 | 50 |
| T6 | 10:00 | 10:20 | Otro | — | anulado («Era de ayer») |
| T7 | 11:00 | sigue corriendo | Trabajo | P-003 | 20 hasta las 11:20 |

Tiempo real: 50 + 20 = **70 min**. No hay traslape. Anulados aparte: 1 (no cuenta sus 20 minutos).
P-003 tiene un estimado de 60 minutos en su ficha: real 70 → **10 min más de lo estimado**.
Diez minutos después (11:30) el real es 80.

## Caso 8C · sin datos

1. Un día sin tramos y sin bloques: real **«Sin registro»**, planeado **«Sin plan»**, sin diferencia.
2. Un día con un bloque de 120 minutos en la Agenda y ningún tramo: planeado 120, real **«Sin registro»**, sin diferencia. No dice «0 min» ni «120 min menos».
3. Una ficha sin tramos: **«Sin registro»**; si además no tiene duración estimada, «Sin estimado».

## Caso 8D · un rato de madrugada entre dos días (auditoría de F05)

Un tramo cuenta en el día en que **empieza**, aunque termine pasada la medianoche.

| Tramo | Empieza | Termina | Minutos | Cuenta en |
|---|---|---|---|---|
| T8 (reloj) | lunes 15, 23:30 | martes 16, 00:45 | 75 | lunes |
| T9 (a mano) | martes 16, 00:30 | martes 16, 01:00 | 30 | martes |

Los dos se enciman de 00:30 a 00:45: **15 minutos**. Ese rato ya se contó el lunes, así que el martes no se vuelve a contar.

| Día | Suma simple | Tiempo real | Encimado |
|---|---|---|---|
| Lunes 15 | 75 | **75** | 0 (su tramo se marca «Se encima», con uno del día siguiente) |
| Martes 16 | 30 | **15** | 15 (con uno que empezó el día anterior) |
| La semana | 105 | **90** | 15 |

De 23:30 a 01:00 son 90 minutos: lo mismo que dice la ficha del pendiente.

Otros tres que se resolvieron a mano en la auditoría:

1. **Hasta la medianoche.** Un tramo de 22:00 a 00:00 dura **120 min** y es del día en que empezó.
2. **Dos relojes en el mismo minuto.** Inicias un reloj a las 9:00 y cinco segundos, y otro a las 9:00 y cuarenta: el primero queda de 9:00 a 9:01 y el segundo empieza a las **9:01**. A las 9:30 la suma simple y el real son **30 min**; nada se encima.
3. **El reloj olvidado.** Un reloj iniciado el lunes a las 10:50 y olvidado hasta el miércoles a esa misma hora cuenta **16 h** (960 min, su tope), no 48. Sigue avisando hasta que digas a qué hora terminó de verdad.

---

# Puntaje ponderado opcional (H05.4)

**Regla (15.4).** Viene **apagado**. Si lo enciendes en Configuración, cada pendiente abierto puede llevar seis valores de 0 a 5:

| Criterio | Peso |
|---|---|
| Impacto | 30 |
| Urgencia | 20 |
| Efecto económico | 15 |
| Riesgo | 15 |
| Dependencias que libera | 10 |
| Compromiso directivo | 10 |

**Puntos = suma de (peso × valor ÷ 5).** Van de 0 a 100. Si falta **un solo** valor, el pendiente queda **«Sin calificar»** y no tiene puntos.

Al ordenar por puntaje: primero los calificados, de más a menos puntos; con los mismos puntos, el orden por fecha de siempre (día planeado y luego número). Los «Sin calificar» van después, **en su orden por fecha**.

El puntaje ordena pendientes. **No se usa para evaluar personas.**

## Caso 9A · el ejemplo del documento

Valores 5, 4, 3, 5, 4 y 5 (en el orden de la tabla):

| Criterio | Peso | Valor | Peso × valor ÷ 5 |
|---|---|---|---|
| Impacto | 30 | 5 | 30 |
| Urgencia | 20 | 4 | 16 |
| Efecto económico | 15 | 3 | 9 |
| Riesgo | 15 | 5 | 15 |
| Dependencias que libera | 10 | 4 | 8 |
| Compromiso directivo | 10 | 5 | 10 |

Total: 30 + 16 + 9 + 15 + 8 + 10 = **88 puntos**.

Otros dos, para los extremos: todo en 5 da **100**; todo en 0 da **0** (calificado con cero, que no es lo mismo que «Sin calificar»). Todo en 3 da 18 + 12 + 9 + 9 + 6 + 6 = **60**.

## Caso 9B · ordenar seis pendientes

| Pendiente | Día planeado | Valores | Puntos |
|---|---|---|---|
| P-001 | 8 de marzo | 5, 4, 3, 5, 4, 5 | 88 |
| P-002 | 9 de marzo | 3, 3, 3, 3, 3, 3 | 60 |
| P-003 | 12 de marzo | 5, 5, 5, 5, 5, 5 | 100 |
| P-004 | 10 de marzo | (ninguno) | Sin calificar |
| P-005 | 8 de marzo | 5, 5, 5, 5, 5 y falta el último | Sin calificar |
| P-006 | 11 de marzo | 3, 3, 3, 3, 3, 3 | 60 |

Orden por fecha (el de siempre): P-001, P-005, P-002, P-004, P-006, P-003.
Orden por puntaje: **P-003 (100), P-001 (88), P-002 (60), P-006 (60), P-005, P-004.**
P-002 va antes que P-006 porque empatan y su día planeado es anterior. P-005 va antes que P-004 por fecha: a los dos les faltan datos.

## Caso 9C · sin datos

1. Puntaje **apagado** (como viene): no se muestran puntos ni se puede calificar; la lista sale en su orden por fecha.
2. Puntaje encendido y **ningún** pendiente calificado: todos dicen «Sin calificar» y el orden por puntaje es idéntico al orden por fecha.

---

# 10. Una semana de Compras: las diez cifras de la puerta de salida (H05.5)

Todos los casos de arriba se probaron cada uno por separado. Aquí se juntan: **una sola semana ficticia, en una sola base**, y diez cifras calculadas a mano que el programa debe dar iguales. Es la «puerta de salida» de la fase: *T18 aprobada y diez cifras reproducidas a mano*.

## La historia

Semana del **lunes 1 al domingo 7 de marzo de 2027**. Se mira el **lunes 8 a las 14:10**.

**Pendientes** (todos se capturan el lunes 1 a las 8:00):

| Ficha | Qué es | Límite original | Qué pasó |
|---|---|---|---|
| P-001 (A) | Renovar la póliza de la camioneta 3 | martes 2 | Se completó el martes 2 a las 17:00 |
| P-002 (B) | Enviar comprobante de domicilio | miércoles 3 | Se completó el jueves 4 (un día tarde) |
| P-003 (C) | Pedir estado de cuenta a Llantas Muestra | jueves 4 | Sigue abierta. El miércoles su límite se movió al viernes 5 (el original no cambia). Tenía un recordatorio el miércoles 3 a las 10:00 que nadie atendió |
| P-004 (D) | Cotizar rines nuevos | viernes 5 | Se canceló el martes 2, con motivo |
| P-005 (E) | Contar las cajas de balatas | (sin límite) | Se completó el lunes 1 a las 15:00; el martes se reabrió |
| P-006 | Carta de crédito (se le pidió a Ana) | — | Ana prometió para el martes 10:00. Entregó el martes 9:00 y se aceptó |
| P-007 | Lista de precios (se le pidió a Beto) | — | Beto prometió para el miércoles 10:00. Entregó el jueves 11:00 y se le devolvió («Falta el flete») |

El lunes 1 se fijaron como **resultados del día**: E, A y B.
**Seguimientos:** el de Ana tocaba el lunes 16:00 y se atendió el lunes 16:30. El de Beto del miércoles 10:05 se retiró solo cuando llegó su entrega. Al devolverle, se creó otro para el viernes 10:00, que sigue pendiente.

**Proveedor** «Neumáticos Ejemplo» (alta: lunes 1). Etapa *Acercamiento*: lunes 1 → en negociación; miércoles 3 → detenida («No contestan»); viernes 5 → en negociación otra vez.

**Lunes 8.** En la Agenda: Trabajo para P-003 de 9:00 a 11:00 y «Junta de Compras» de 12:00 a 12:30. Tramos de tiempo anotados: 9:00–10:30 Trabajo (P-003), 10:00–11:00 Reunión, 13:00–13:45 Trabajo (P-003) y 13:30–14:00 Imprevisto (P-005). Se enciende el puntaje y P-003 se califica con 5, 4, 3, 5, 4 y 5; a P-005 se le ponen cinco valores (falta el último).

## Las diez cifras, a mano

| # | Cifra | Cuenta | Resultado |
|---|---|---|---|
| 1 | Puntualidad interna | Con límite en la semana: A (a tiempo), B (tarde), C (vencida). D se canceló: va aparte. 1 ÷ 3 | **33.3 %** (1 de 3) |
| 2 | Promesas cumplidas | Primeras promesas que vencían en la semana: Ana (cumplió) y Beto (no). 1 ÷ 2 | **50.0 %** (1 de 2) |
| 3 | Aceptación a la primera | Primeras entregas revisadas: la de Ana (aceptada) y la de Beto (devuelta). 1 ÷ 2 | **50.0 %** (1 de 2) |
| 4 | Seguimiento oportuno | Tocaban tres: Ana (atendido el mismo día), el recordatorio de C y el nuevo de Beto (sin atender). El de Beto que se retiró solo va aparte. 1 ÷ 3 | **33.3 %** (1 de 3) |
| 5 | Arrastre | Resultados del lunes: E (se cerró ese día), A y B (seguían abiertos). 2 ÷ 3 | **66.7 %** (2 de 3) |
| 6 | Sin control | Abiertas el lunes 8: P-003, P-005, P-006 y P-007. Solo P-006 no tiene siguiente acción, revisión ni aviso | **1** (de 4) |
| 7 | Días detenida, etapa Acercamiento | Detenida del miércoles 3 al viernes 5 = 2 días. (En negociación: 2 + 3 = 5 días. Total 7 = días de alta) | **2 días** |
| 8 | Tiempo real del lunes 8 | Suma simple: 90 + 60 + 45 + 30 = 225 min. Se enciman 30 min (10:00–10:30) y 15 min (13:30–13:45) = 45. 225 − 45 | **180 min** (3 h) |
| 9 | Diferencia contra lo planeado | Planeado: 120 + 30 = 150 min. 180 − 150 | **30 min más** |
| 10 | Puntaje de P-003 | 30×5÷5 + 20×4÷5 + 15×3÷5 + 15×5÷5 + 10×4÷5 + 10×5÷5 = 30 + 16 + 9 + 15 + 8 + 10 | **88 puntos** |

Y lo que acompaña: P-005 queda «Sin calificar» (le falta un valor) y va después de P-003 en el orden por puntaje. Por pendiente, P-003 tenía 120 min planeados y lleva 135 (15 más).

## Las mismas diez, sin datos

En una base recién creada (lunes 8 de marzo, 9:00):

| # | Cifra | Debe decir |
|---|---|---|
| 1 a 5 | Los cinco porcentajes | «Sin datos» (nunca 0 %) |
| 6 | Sin control | «Sin datos» (no hay fichas abiertas) |
| 7 | Avance de proveedores | «Sin datos» en las seis etapas («No hay proveedores activos») |
| 8 | Tiempo real | «Sin registro» (nunca «0 min») |
| 9 | Diferencia | «Sin comparación» |
| 10 | Puntaje | Apagado: no aparece. Encendido y sin valores: «Sin calificar» |

---

# Comparación: cada caso contra el programa

«Coincide» quiere decir que una prueba automática compara la cifra de este documento con la que da el programa, y pasa. El resultado de cada corrida está en `ESTADO.md`.

**Cómo se redondea un porcentaje.** Se divide y el resultado se redondea **una sola vez**, a un decimal: 6 ÷ 11 = 54.5454… → **54.5 %**; 2 ÷ 3 = 66.666… → **66.7 %**. (La auditoría encontró que antes se redondeaba dos veces y 6 de 11 salía 54.6 %. Prueba T147.)

| Caso | Qué calcula | Cifra a mano | Dónde se compara |
|---|---|---|---|
| 1A, 1B, 1C | Puntualidad interna | 40.0 %, 66.7 %, sin datos | T109 |
| 2A, 2B, 2C | Promesas cumplidas | 33.3 %, 100.0 %, sin datos | T110 |
| 3A, 3B, 3C | Aceptación a la primera | 66.7 %, 0.0 %, sin datos | T111 |
| 4A, 4B, 4C | Seguimiento oportuno | 40.0 %, 100.0 %, sin datos | T112 |
| 5A, 5B, 5C | Arrastre | 33.3 %, 0.0 %, sin datos | T113 |
| 6A, 6B, 6C | Sin control | 2 de 5, 0, sin datos | T114 |
| Semana completa | Los seis indicadores con operaciones reales | 33.3 %, 50.0 %, 50.0 %, 33.3 %, 66.7 %, 1 de 4 | T116, T118 (programa) |
| Sin compromisos | Los seis indicadores | Sin datos | **T18**, T18 (programa) |
| 7A, 7B, 7C | Días por etapa de un proveedor | 4 / 5 / 5 días; 10 días detenida; sin iniciar | T119, T122, T124 (programa) |
| 8A, 8B, 8C | Tiempo real con traslapes | 180 de 225; 70 y 80; sin registro | T125, T127 a T129, T132 (programa) |
| 8D | Un rato de madrugada entre dos días, hasta la medianoche, dos relojes en un minuto y el reloj olvidado | 75 y 15 (90 en la semana); 120; 30 sin encimar; 960 | T146, T148, T150, T151, T152 (programa) |
| 9A, 9B, 9C | Puntaje y su orden | 88; 100, 88, 60, 60 y dos sin calificar; apagado | T133 a T137, T139 (programa) |
| 10 | Las diez cifras en una sola base | Las de la tabla de arriba | **T140**, **T143 (programa)** |
| 10, sin datos | Las diez cifras en una base vacía | «Sin datos», «Sin registro», «Sin calificar» | **T141**, **T142 (programa)** |
