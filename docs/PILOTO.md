# Piloto de AXIOM: qué hacer antes, durante y al terminar

El piloto son **diez jornadas de trabajo** usando AXIOM de verdad. Sirve para decidir, con datos, si lo que sigue hace falta. Empieza cuando termina la fase F03 y solo lo puedes hacer tú, en tu PC.

Todo lo de esta hoja también está dentro del programa, en la pantalla **Piloto** (menú de la izquierda, o `Alt + P`).

![La pantalla Piloto](imagenes/h03-10-piloto.png)

```
 ANTES                      DURANTE (10 jornadas)                 AL TERMINAR
 ┌──────────────────┐       ┌────────────────────────────┐       ┌──────────────────────┐
 │ 7 puntos de la   │  ──►  │ Usas AXIOM cada día.       │  ──►  │ Revisas las 6 medidas│
 │ lista (parte 1)  │       │ Anotas 1 dato por día.     │       │ y decides qué sigue. │
 └──────────────────┘       └────────────────────────────┘       └──────────────────────┘
```

## 1. Antes de usar datos reales (los siete puntos)

Mientras falte alguno, usa solo datos ficticios. AXIOM **no puede comprobar** estos puntos: los marcas tú en la pantalla Piloto, y queda guardado cuándo marcaste cada uno.

| # | Punto | Cómo se hace | ¿Listo? |
|---|---|---|---|
| 1 | Autorización escrita de la empresa | Un correo o documento que diga **qué datos** puedes guardar, **dónde** quedan y **qué pasa si cambias de puesto**. Guárdalo | ☐ |
| 2 | La PC permite instalar AXIOM y mostrar avisos | Instala el programa y, en «Diagnóstico», usa la «Prueba de aviso» («Probar en 10 segundos»). Si la PC es de la empresa, pide el visto bueno de Sistemas. No desactives protecciones | ☐ |
| 3 | El disco está cifrado y la sesión pide contraseña | En Windows: Configuración › Privacidad y seguridad › «Cifrado de dispositivo» o «BitLocker» debe decir **Activado**. Tu usuario debe pedir contraseña o PIN al entrar | ☐ |
| 4 | Hay un respaldo reciente fuera de esta PC | En AXIOM: Configuración › Respaldos › «Respaldar ahora». Copia ese archivo a un lugar distinto de la PC que la empresa permita | ☐ |
| 5 | Restauraste un respaldo tú mismo, con tu frase | En AXIOM: Configuración › Respaldos › «Restaurar…». Hazlo una vez con datos ficticios para saber que puedes | ☐ |
| 6 | La frase está en un lugar seguro, fuera de la PC | Escrita en papel o en el gestor de contraseñas que la empresa permita. Sin la frase, un respaldo no se puede abrir | ☐ |
| 7 | Las pruebas manuales de la primera fase se hicieron en esta PC | Sigue `pruebas/manual-windows.md`. La más importante: que el aviso de Windows sí aparezca (sección H01.3) | ☐ |

Importante: la base que usas a diario **no** va cifrada por AXIOM; la protege el cifrado del disco y tu sesión de Windows. Los respaldos **sí** van cifrados con tu frase.

### Qué sí y qué nunca se guarda

| Sí, con autorización | Nunca |
|---|---|
| Nombre del proveedor y del contacto, puesto y medio | Cuentas bancarias, CLABE o tarjetas |
| Plazo, límite y descuentos | Contraseñas, e.firma o CSD |
| Folios del 360 y referencias a documentos | Identificaciones oficiales |
| Montos mensuales totales de compra | Facturas completas o datos de clientes |

## 2. Durante: diez jornadas

1. Abre la pantalla **Piloto**, elige el día en que empiezas y pulsa «Empezar piloto». AXIOM cuenta diez días de trabajo (se salta fines de semana y tus días inhábiles).
2. Usa AXIOM como en la guía de una página (`docs/GUIA-DE-USO.md`).
3. Una vez al día toca el cuadro de ese día y anota **cuántos minutos te tomó la revisión de la mañana** y, si quieres, **qué estorbó**. Es lo único que AXIOM no puede saber solo.

![Anotar una jornada](imagenes/h03-10-jornada.png)

## 3. Las seis medidas

| Se mide | Meta | Quién lo mide | Si no se cumple |
|---|---|---|---|
| Mediana del tiempo de captura | 10 segundos o menos | AXIOM: desde que empiezas a escribir en la captura rápida hasta que se guarda | Quitar pasos antes de agregar funciones |
| Revisión de la mañana | 5 minutos o menos | Tú: lo anotas cada día (se usa la mediana) | Simplificar Hoy |
| Seguimientos omitidos teniendo aviso | 0 | AXIOM: avisos de seguimiento o de promesa incumplida que salieron por primera vez un día y ese día ni atendiste, ni pospusiste, ni tocaste la ficha. Lo que hagas después no lo borra | Revisar textos, horario y repetición |
| Avisos duplicados | 0 | AXIOM: dos avisos mostrados por lo mismo (la misma ficha, la misma persona y la misma hora) | Corregir antes de seguir |
| Fichas perdidas | 0 | AXIOM: números de ficha que faltan o fichas sin su registro de captura | Detener el uso real y restaurar |
| Jornadas en que se usó | 9 de 10 | AXIOM: días del piloto en que hiciste algo en el programa | Preguntar qué estorbó y recortar |

«Mediana» es el valor de en medio: si un día dejaste la captura abierta media hora, ese dato raro no mueve el resultado.

Lo que se mide no sale de tu PC: no hay telemetría ni conexiones.

## 4. Registro en papel (opcional)

Por si prefieres llevarlo también a mano. La columna «¿Aviso repetido?» sí conviene llenarla: AXIOM revisa lo que tiene guardado, pero no puede ver si Windows te enseñó dos veces el mismo globo en la pantalla.

| Jornada | Fecha | ¿Usé AXIOM? | Minutos de revisión | ¿Se me pasó un seguimiento con aviso? | ¿Aviso repetido? | Qué estorbó |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |
| 9 | | | | | | |
| 10 | | | | | | |

## 5. Al terminar

Con las seis medidas a la vista, se decide una de cuatro cosas: **seguir con F04** (plan y proyectos), **pasar a F08** (conexiones autorizadas), **simplificar** o **detener**. También hay que revisar si el sistema 360 ya tiene recordatorios propios y si AXIOM debe reducirse.

## 6. Demostración: un día que no cabe

Hecha con datos ficticios (los del apartado 18.3 del documento: seis proveedores, cinco contactos, cuatro talleres y veinte fichas). Se repite sola en las pruebas automáticas, así que no depende de que alguien la haga a mano. Si alguien con el proyecto abierto quiere verla en pantalla: `npm run demo` abre AXIOM con estos datos en una carpeta aparte (no toca los datos reales) y deja el lunes saturado a la vista.

| Momento | Qué pasa | Qué muestra AXIOM |
|---|---|---|
| Lunes 8:00 | Hay cinco pendientes planeados (360 minutos) y dos juntas de una hora | Agenda: «Disponible 300 min», «Planeado 360 min», en rojo «Te pasas por 60 min. AXIOM no mueve nada: tú decides.» y sugiere cuál puede moverse |
| Se ordena | Se eligen tres resultados del día y se les da horario; el pendiente de llantas se pasa al martes; uno de 30 minutos se queda planeado sin hora | «Planeado 270 min: 240 con horario y 30 sin lugar» y «Te quedan 30 min libres.» |
| Se trabaja | Se completa la propuesta de crédito | Pasa al Archivo con su historial |
| 17:50 | Se cierra el día: lo que quedó en Lista se pasa al martes y lo que sigue en Bandeja se deja visible. Lo que espera a otra persona no pide decisión: tiene su propia fecha para volver a preguntar | El día queda cerrado, con su foto |
| Martes 8:00 | Se revisa | Las veinte fichas siguen ahí; ninguna quedó planeada para un día que ya pasó |

![El lunes saturado en la Agenda](imagenes/h03-10-dia-saturado.png)

## 7. Lo que todavía no está comprobado

- Nadie ha corrido AXIOM en una PC con Windows fuera de las pruebas automáticas de GitHub. El aviso real de Windows sigue sin confirmarse en tu PC.
- Las definiciones de «seguimiento omitido» y «aviso duplicado» son una propuesta: el documento da la meta, no la fórmula. Si no te convencen, se cambian.
- La «revisión de la mañana» se mide con lo que tú anotas; AXIOM no cronometra esa parte.

## 8. Diez preguntas para ti

1. ¿Qué día quieres empezar el piloto?
2. ¿La PC donde lo usarás es personal o de la empresa? (Si es de la empresa, hace falta el visto bueno de Sistemas.)
3. ¿Quién en la empresa puede darte la autorización escrita del punto 1?
4. ¿Dónde te permiten guardar el respaldo fuera de la PC (USB, carpeta de red, nube de la empresa)?
5. ¿Tu Windows ya tiene el disco cifrado? (Si no sabes, te digo cómo verlo.)
6. ¿Te parece bien medir la captura desde la primera letra hasta que se guarda, o prefieres desde que se abre la ventana?
7. ¿Un seguimiento que pospones a propósito debe contar como «omitido» o no? (Hoy no cuenta.)
8. ¿Qué haces primero cada mañana? Sirve para saber si «Hoy» muestra lo correcto en esos 5 minutos.
9. ¿Cuánto estimas comprar en 2027? (Lo necesita la pantalla Crédito para calcular el ritmo.)
10. Al terminar el piloto, ¿quién más debe ver los resultados para decidir qué sigue?
