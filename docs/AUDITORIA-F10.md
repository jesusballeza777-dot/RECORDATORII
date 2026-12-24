# Auditoría y entrega de la fase F10

Fecha: 24 de diciembre de 2026. Fase revisada: **F10 · Evaluación y mejora** (historias H10.1 a H10.5).

Este documento es la entrega que pide el apartado 20.12: **la tabla de cada prueba crítica con su resultado real, lo que recomiendo quitar y los riesgos que quedan.** Todo se hizo con datos ficticios.

## En una mirada

| Historia | Qué pedía el documento | Cómo quedó | ¿Cumple? |
|---|---|---|---|
| H10.1 | Actualizar dependencias y repetir todo. «Sin alertas críticas conocidas» | 16 dependencias revisadas una por una; solo una tenía versión nueva (Vite 8.4.6). **0 alertas críticas.** Lo que viaja dentro del programa: 0 alertas | **Sí** |
| H10.2 | Ensayo de recuperación en otra PC. «Francisco lo logra solo con la guía» | Guía con fotos y el ensayo hecho en automático en una «otra PC» simulada. Encontró un hueco y se corrigió | **A medias: falta que lo hagas tú** |
| H10.3 | 10,000 pendientes y 100,000 eventos. «Hoy abre en menos de 1 segundo en su PC» | Hoy lee en 42 ms y se dibuja en 0.12 a 0.14 s. Encontró y corrigió un defecto que hacía cada guardado más lento | **Aquí sí. En tu PC falta medir** |
| H10.4 | Accesibilidad y textos. «Todo el recorrido funciona con teclado» | 32 pantallas, 1,148 controles, 0 fallas; una jornada completa sin ratón; 3,570 frases revisadas. Seis hallazgos corregidos | **Sí** (falta Narrador y alto contraste en Windows) |
| H10.5 | Decidir qué quitar. «Lo que no se usó en 60 días se oculta o elimina» | El programa ahora anota qué pantallas abres y a los 60 días sugiere ocultar. **No se eliminó nada** | **La herramienta sí. La decisión es tuya** |

```mermaid
flowchart LR
    A["🔧 H10.1 a H10.5<br/>construidas"] --> B["🔍 Revisor independiente<br/>10 hallazgos"]
    B --> C["🛠️ 10 corregidos"]
    C --> D["🧪 11 pruebas nuevas<br/>T271 a T281"]
    D --> E["🔁 Todo otra vez:<br/>710 pruebas,<br/>3 vueltas de recorridos,<br/>40 simulaciones"]
    E --> F["🪟 Falta: tu PC<br/>con Windows"]
```

---

## 1. La puerta de salida de F10

El documento dice: «pruebas críticas aprobadas, restauración demostrada y guía de uso actualizada».

| Condición | Estado | Dónde se ve |
|---|---|---|
| Pruebas críticas aprobadas | **En automático, sí** (tabla del apartado 2). **A mano en Windows, falta** | Apartado 2 |
| Restauración demostrada | **En automático, sí**: T21, T45, T245, T246, T247. **En otra PC de verdad, falta** | `docs/GUIA-DE-RECUPERACION.md` |
| Guía de uso actualizada | **Sí** | `docs/GUIA-DE-USO.md` y las guías de cada tema |

**Mi conclusión:** F10 está terminada en todo lo que se puede hacer sin tu computadora. **No la doy por cerrada** hasta que tú hagas las pruebas de Windows: el documento dice que una prueba «solo cuenta como aprobada cuando se ejecuta sobre el programa construido», y varias solo existen en Windows.

---

## 2. Cada prueba crítica y su resultado real

Son las 47 del catálogo (apartado 18.2). Cuatro columnas de resultado, porque no es lo mismo:

- **Reglas, en Linux:** la regla se comprueba directo contra la base, sin ventana.
- **Programa abierto, en Linux:** se abre AXIOM de verdad y se usa con clics y teclas.
- **Programa abierto, en Windows (GitHub):** lo mismo, en una máquina con Windows de GitHub, sola, sin nadie mirando.
- **A mano en tu PC:** las que el documento marca como «W». Nadie las ha hecho.

«Aprobado (3 de 3)» quiere decir que hay tres pruebas con ese número y pasaron las tres. «—» quiere decir que no hay prueba de ese tipo para ese número.

| Prueba | Fase | Qué comprueba | Reglas, en Linux | Programa abierto, en Linux | Programa abierto, en Windows (GitHub) | A mano en tu PC |
|---|---|---|---|---|---|---|
| T01 | F01 | Guardar dos veces con el mismo identificador deja 1 pendiente | Aprobado (5 de 5) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T02 | F02 | Pasar a «En espera» sin revisión se rechaza y conserva lo escrito | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T03 | F03 | Mover un pendiente planeado solo cambia el día planeado | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T04 | F01 | Abrir y cerrar un aviso sin gestionar deja la revisión activa | Aprobado (1 de 1) | — | — | No hace falta |
| T05 | F02 | Una promesa nueva no borra la incumplida | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T06 | F02 | Un acuse no saca de «En espera» | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T07 | F02 | Devolver una entrega exige motivo y conserva la entrega | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T08 | F01 | Completar sin evidencia se rechaza y ofrece agregarla | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T09 | F01 | Reabrir pide motivo, acción y fecha; el cierre anterior sigue | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T10 | F01 | Límite exacto: 13:00:00 puntual, 13:00:01 tarde | Aprobado (3 de 3) | — | — | No hace falta |
| T11 | F01 | Límite de día completo: vigente a las 23:59, vencido a las 00:00 | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T12 | F03 | Rutina del día 31: una el 28 de febrero y una el 31 de marzo | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T13 | F02 | Dependencia circular rechazada | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T14 | F01 | Dos pantallas editando: conflicto de versión y comparación | Aprobado (1 de 1) | Aprobado (2 de 2) | Aprobado (2 de 2) | No hace falta |
| T15 | F01 | Tras dos días apagada: un aviso de la abierta, ninguno de la cerrada | Aprobado (2 de 2) | — | — | No hace falta |
| T16 | F01 | Un pendiente de otro espacio no se encuentra | Aprobado (7 de 7) | — | — | No hace falta |
| T17 | F03 | Agenda: 300 minutos disponibles, exceso 60, sin mover nada | Aprobado (3 de 3) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T18 | F05 | Periodo sin compromisos: «Sin datos», nunca 0 % | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T19 | F06 | Proyección: 96 proyectados y 11 por mes | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T20 | F07 | Con la IA caída todo funciona a mano | No existe: F07 no ha empezado | — | — | — |
| T21 | F01 | Respaldar y restaurar: tablas idénticas e integridad correcta | Aprobado (1 de 1) | — | — | No hace falta |
| T22 | F02 | Caso P-041 completo con todos sus conteos | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T23 | F02 | Hoy: una fila con 3 motivos; cada contador abre sus pendientes | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T24 | F03 | Un pendiente de 2027 sigue visible en 2028, sin copia | Aprobado (1 de 1) | — | — | No hace falta |
| T25 | F01 | Completar desde la Bandeja en una acción (o DEBE_VALIDARSE) | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T26 | F02 | Tres proveedores, mínimo dos entregas | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T27 | F02 | Horas de Cancún y Hermosillo vistas desde Monterrey | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T28 | F02 | Contrato firmado con crédito sin resolver se rechaza | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T29 | F03 | Alta en el 360 sin folio ni fecha se rechaza | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T30 | F01 | PC apagada dos días: un aviso atrasado con la hora original | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T31 | F03 | Crédito 70 %: avance 42.0 %, ritmo 79.3 %, alcanzable | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T32 | F03 | Pronto pago: revisión tres días hábiles antes | Aprobado (3 de 3) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T33 | F01 | Avisos apagados en Windows: queda en el centro de avisos y Hoy lo explica | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | **Falta** (tuya) |
| T34 | F01 | Texto ya capturado: avisa la coincidencia y permite guardar | Aprobado (1 de 1) | Aprobado (2 de 2) | Aprobado (2 de 2) | No hace falta |
| T35 | F01 | Cerrar con la X sigue avisando; tras «Salir», no | — | Aprobado (2 de 2) | Aprobado (2 de 2) | **Falta** (tuya) |
| T36 | F01 | Inicio con Windows: arranca oculto y muestra lo atrasado | — | Aprobado (1 de 1) | Aprobado (1 de 1) | **Falta** (tuya) |
| T37 | F01 | Suspender y reanudar: un solo aviso al volver | Aprobado (1 de 1) | — | — | **Falta** (tuya) |
| T38 | F01 | Clic, «Abrir» y «Posponer 15 min» en el aviso de Windows | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | **Falta** (tuya) |
| T39 | F01 | Con «No molestar»: queda en el centro de avisos y en el icono | — | — | — | **Falta** (tuya) |
| T40 | F01 | Abrirlo dos veces: no hay segundo proceso | — | Aprobado (1 de 1) | Aprobado (1 de 1) | **Falta** (tuya) |
| T41 | F01 | Adelantar y regresar la hora de Windows: un aviso, sin duplicado | Aprobado (1 de 1) | — | — | **Falta** (tuya) |
| T42 | F01 | Cinco pendientes vencen a la vez: un solo aviso resumen | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T43 | F01 | Instalar sobre la versión anterior y desinstalar: los datos se conservan | — | — | Aprobado (con el instalador de verdad, en un trabajo aparte) | **Falta** en tu PC |
| T44 | F01 | Atajo ocupado por otro programa: lo informa y deja elegir otro | — | Aprobado (2 de 2) | Aprobado (2 de 2) | **Falta** (tuya) |
| T45 | F01 | Restaurar con frase equivocada: rechaza y no toca la base | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T46 | F01 | Repaso de la mañana: uno solo por día | Aprobado (1 de 1) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |
| T47 | F02 | Dos gestiones sin respuesta: sugiere escalar | Aprobado (2 de 2) | Aprobado (1 de 1) | Aprobado (1 de 1) | No hace falta |

Notas:

- Las reglas también se corren en Windows de GitHub (710 de 710); ahí solo se imprime el total, por eso no hay columna aparte.
- La columna de Windows de la tabla es de la corrida del punto de H10.5 (191 recorridos). La corrida final, con las pruebas de esta auditoría, pasó 194 de 194.
- **T20** no existe porque F07 no ha empezado (necesita tu autorización).
- **T39** («No molestar») no se puede automatizar: depende de un ajuste de Windows. Solo a mano.
- **T43** se hace en GitHub con el instalador real: instala la versión anterior, guarda datos, instala la nueva encima, comprueba y desinstala.
- Donde dice «No hace falta» es porque el documento no la marca como prueba manual. Aun así, la primera vez que uses AXIOM en tu PC es la prueba que más cuenta.

**Totales de la última corrida** (no solo las 47 críticas, todas):

| Dónde | Resultado |
|---|---|
| Reglas, en Linux | **710 de 710** en 104 archivos (`npm run revisar`, con tipos y compilación) |
| Programa abierto, en Linux | **194 de 194, tres vueltas seguidas** (9.2, 8.9 y 8.8 min), sin fallas intermitentes. 1 se salta a propósito (T243: necesita la base de 10,000 pendientes; se corrió aparte en H10.3) |
| Simulaciones de uso al azar | **40 historias de 300 pasos, dos veces** (semillas 23301 y 23302): sin fallas. En la segunda el simulador ya sabe ocultar pantallas al azar (también las que no se pueden, para ver que se rechazan) |
| Windows en GitHub (este mismo punto) | **Aprobado:** 710 reglas, 194 recorridos de 194 (11.4 min), instalador generado, e instalar-actualizar-desinstalar (T43). En la corrida anterior falló 1 de 194 (T279): la prueba presionaba F1 antes de que el programa estuviera listo; se corrigió la prueba y pasó. Es una sola corrida buena: si vuelve a fallar, es del programa |
| A mano en tu PC | **0 hechas** |

---

## 3. Lo que encontró el revisor independiente

Otra sesión, sin ver mis conclusiones, leyó todo el código de F10 buscando cómo romperlo. Encontró **10 cosas, ninguna grave**. Las 10 quedaron corregidas.

| # | Qué encontró | Qué podía pasar | Cómo quedó | Prueba |
|---|---|---|---|---|
| 1 | Una fecha vieja en la PC adelantaba la cuenta de «Lo que usas» | Con la pila de la PC gastada, a los 2 días AXIOM podía decir «en 60 días no abriste nada» | Una fecha anterior al primer día anotado ya no se anota | T271, T272 |
| 2 | Una fecha futura dejaba una pantalla «congelada» | Una pantalla abierta a diario salía como «sin abrir en 60 días» | La fecha futura se borra al volver a abrir la pantalla | T273, T274 |
| 3 | La Bitácora decía «menu» y nada más | Un código en pantalla, y sin decir qué se ocultó | Dice «Menú · Pantallas ocultas: …» con los nombres del menú | T269 |
| 4 | Una pantalla que se quedaba abierta varios días contaba un solo día | Si vives en Seguimiento, a los 60 días salía como «sin abrir» | Se anota cada vez que vuelves a la ventana | T281 |
| 5 | La medición de rapidez podía dejar su base de ejemplo en la carpeta temporal | Si cerrabas AXIOM a media medición, quedaba una base de 10,000 pendientes inventados | Ya no queda si falla al abrir, y al iniciar AXIOM se borran las que hubiera | T276, T277 |
| 6 | Dos casillas marcadas muy rápido podían pisarse | La segunda deshacía la primera | Cada clic parte del anterior. **No logré reproducir la falla; el arreglo es preventivo** | T280 |
| 7 | La lista de atajos dejaba escapar el foco después de un clic | Con Tab se llegaba al menú de atrás, y Esc no cerraba | El foco se queda dentro y Esc cierra | T279 |
| 8 | «1 pendientes», «1 milésimas» | Mala gramática | «1 pendiente», «1 renglón», «1 milésima» | T275 |
| 9 | Un archivo de uso con una fecha imposible daba cuentas sin sentido | Solo si alguien edita el archivo a mano | Ese archivo se descarta entero | T265 |
| 10 | «La carpeta de respaldos está» era menos exigente que el respaldo mismo | Un archivo con el nombre de la carpeta pasaba por carpeta | Ahora usa la misma comprobación | T278 |

**Controles** (quité el arreglo a propósito para ver si la prueba lo nota): T279 y T281 fallan sin su arreglo, como deben. T280 **no** falla sin el suyo: comprueba que funciona, pero no demuestra que antes fallara.

**Lo que el revisor buscó y no encontró:** escrituras fuera de la puerta única, una pantalla fija que se pudiera ocultar, una pantalla oculta que quedara inalcanzable, el archivo de uso dentro de un respaldo o con algo más que nombres y días, y errores de un día en la ventana de 60. Tampoco encontró faltas a las reglas del proyecto, salvo los dos textos de los renglones 3 y 8.

---

## 4. Lo que recomiendo quitar

**No quité nada.** El documento dice «no elimines funciones ni datos sin mi confirmación». La tabla completa, con el porqué de cada una, está en `docs/QUE-QUITAR.md`. En corto:

| # | Qué | Qué propongo | Cuándo |
|---|---|---|---|
| 1 | Pantalla **Piloto** | Ocultarla | Al terminar las 10 jornadas |
| 2 | **Puntaje ponderado** | Quitarlo de Configuración | Si a los 60 días sigue apagado |
| 3 | **Plan › Proyecciones** | Ocultar la pestaña | Si no la abres en 60 días |
| 4 | **Reloj de tiempo** en el menú | Quitarlo | Si no registras tiempo en 60 días |
| 5 | Una de las **tres listas** (Hoy, Seguimiento, Pendientes) | Ocultar la que no abras | A los 60 días |
| 6 | **Archivo** | Ocultarla | Si no la abres en 60 días |
| 7 | **Menú de 16 pantallas** | Bajarlo a 10 o menos | A los 60 días, con un botón |

Lo que **no** recomiendo quitar aunque no se abra: Diagnóstico, los respaldos y la Bitácora.

Hoy **no hay nada que quitar por uso**: nadie ha usado AXIOM 60 días. La cuenta empieza el día que instales esta versión.

---

## 5. Los riesgos que quedan

| # | Riesgo | Qué tan grave | Qué lo quita |
|---|---|---|---|
| 1 | **Nadie ha instalado AXIOM en una PC con Windows.** Todo lo de Windows se probó en máquinas de GitHub, solas | **Alto** | Que instales y sigas `pruebas/manual-windows.md` |
| 2 | **El aviso de Windows** (T38): no está confirmado qué pasa al hacer clic con el programa cerrado en tu PC | **Alto**: es la función principal | Prueba T38 a mano |
| 3 | **La recuperación en otra PC** solo está demostrada con una carpeta vacía en la misma máquina | Medio | El ensayo de `docs/GUIA-DE-RECUPERACION.md` |
| 4 | **La rapidez** se midió en la computadora de construcción, no en la tuya | Medio | Diagnóstico › Rapidez, en tu PC |
| 5 | **Narrador, alto contraste y escala de Windows** sin probar | Bajo para ti, si no los usas | Sección «H10.4» del manual |
| 6 | **Herramienta que arma el instalador:** 1 alerta alta y 7 moderadas, sin corrección publicada. No viajan dentro del programa | Bajo | Revisar otra vez en tres meses |
| 7 | **«Abrir» no es «usar»:** una pantalla abierta por error cuenta como usada | Bajo | La tabla enseña cuántos días; tú juzgas |
| 8 | **Reloj adelantado el primer día:** si AXIOM se usa por primera vez con la fecha de la PC adelantada, la cuenta de «Lo que usas» tarda tres días en corregirse | Bajo | Se corrige solo |
| 9 | **El piloto no se ha hecho.** Todo se construyó sin esas 10 jornadas porque lo pediste así | Medio | Hacer el piloto (`docs/PILOTO.md`) |
| 10 | **El instalador no está firmado:** Windows mostrará «Editor desconocido» | Bajo, molesto | Un certificado de firma (cuesta) |

---

## 6. Lo que falta, y es tuyo

Todo está en `pruebas/manual-windows.md`. Lo de F10:

| Sección | Qué haces | Tiempo |
|---|---|---|
| Instalar sobre la versión anterior (T43) | Instalas la versión nueva encima y compruebas que tus datos siguen | 10 min |
| H10.2 | El ensayo de recuperación en otra PC, solo, con la guía | 20 min |
| H10.3 | Medir la rapidez en tu PC | 10 min |
| H10.4 | Una jornada sin ratón, Narrador, alto contraste, escala | 20 min |
| H10.5 | «Lo que usas» hoy, y otra mirada a los 60 días | 10 min |
| Las «W» del catálogo | T33, T35 a T41 y T44 | 40 min |

---

## 7. Qué sigue

```mermaid
flowchart TD
    F10["🔧 F10 terminada aquí<br/>falta tu PC"] --> W["🪟 Tus pruebas en Windows"]
    F10 --> F07["🔒 F07 Asistente con IA<br/>necesita tu autorización escrita<br/>y un límite de gasto"]
    F10 --> F08["🔒 F08 Conexiones<br/>necesita permiso de la empresa<br/>y un archivo de muestra del 360"]
    F10 --> F09["📄 F09 Colaboración<br/>diseño entregado, sin código"]
```

Con F10 se termina lo que el documento permite construir sin ti. Quedan dos fases que **no empiezo**:

1. **F07 (asistente con IA).** El documento dice: «Sin eso, la fase no inicia». Necesito (a) tu autorización escrita sobre qué datos pueden salir de la PC y (b) tu límite de gasto mensual. La llave del servicio la capturas tú en Configuración; nunca me la mandes por aquí.
2. **F08 (conexiones).** Necesito saber cuál conexión toca, quién la autorizó y con qué permisos, y un archivo de muestra del 360 **con datos ficticios** para conocer sus columnas. No las invento. WhatsApp no se conecta.

---

## 8. Diez preguntas para ti

1. ¿Cuándo puedes instalar AXIOM en tu PC y hacer las pruebas de Windows? Sin eso, ninguna fase queda cerrada de verdad.
2. ¿Tienes otra computadora con Windows para el ensayo de recuperación, o hay que conseguir una prestada?
3. De la tabla de «lo que recomiendo quitar», ¿hay algo que ya sepas que **no** vas a usar y pueda quitarse hoy?
4. ¿Estás de acuerdo con que AXIOM anote qué pantallas abres (solo en tu PC)? Si no, lo quito.
5. ¿Usas lector de pantalla, alto contraste o letra grande en Windows? Si no, esas pruebas pueden esperar.
6. ¿Quieres que AXIOM traiga su propio control para agrandar la letra, o te basta la escala de Windows?
7. Para F07: ¿tu empresa permite que el texto de un pendiente salga de tu PC hacia un servicio de IA? ¿Quién lo autoriza por escrito?
8. Para F08: ¿el sistema 360 deja exportar un archivo (Excel o CSV)? ¿Me puedes dar uno con datos inventados?
9. ¿Vale la pena pagar un certificado para que Windows no diga «Editor desconocido» al instalar?
10. Después de todo esto, ¿qué es lo primero que quieres que AXIOM haga mejor: avisar, capturar o enseñarte el avance?
