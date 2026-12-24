# Pruebas a mano en Windows (marcadas W)

Estas pruebas solo cuentan si Francisco las hizo en su PC y vio el resultado con sus ojos.
Que el programa no marque error **no** demuestra que el aviso se vio.

Cómo anotar: en la columna "Resultado real" escribe **Sí**, **No** o lo que pasó, con la fecha.

## 0. Antes de empezar

| Paso | Qué hacer | Resultado real |
|---|---|---|
| 0.1 | Tecla Windows + R, escribe `winver`, Enter. Anota edición y versión | |
| 0.2 | Descarga el instalador `AXIOM Setup 0.1.2.exe` que se entregó en el chat y guárdalo en el Escritorio. Pesa unos 120 MB | |
| 0.3 | Si el navegador avisa que el archivo "no se descarga habitualmente", elige **Conservar**. Es normal en un programa nuevo y sin firma digital | |
| 0.4 | Doble clic en `AXIOM Setup 0.1.2.exe`. Si Windows muestra "Windows protegió su PC", haz clic en **Más información** y luego en **Ejecutar de todas formas**. Es la advertencia normal de un programa sin firma digital; no desactives nada | |
| 0.5 | Al terminar se abre AXIOM solo. En "Estado del programa" todo debe decir **Bien** y la primera fila debe decir "Programa instalado" | |

## H01.2 Programa en segundo plano

### T35 · Cerrar con la X no apaga
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Con AXIOM abierto, cierra la ventana con la X | La ventana desaparece | |
| 2 | Mira junto al reloj (si no lo ves, haz clic en la flechita ^) | Está el icono azul con una A | |
| 3 | Haz clic en el icono | La ventana vuelve | |
| 4 | Clic derecho en el icono | Menú: Abrir AXIOM, Capturar, Salir (sin avisos hasta volver a abrir) | |
| 5 | Elige "Salir (sin avisos hasta volver a abrir)" | El icono desaparece. El menú ya advirtió que no habrá avisos | |

### T40 · Abrirlo otra vez no lo duplica
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Abre AXIOM desde el menú Inicio y cierra la ventana con la X | Queda el icono junto al reloj | |
| 2 | Abre AXIOM otra vez desde el menú Inicio | Aparece la misma ventana. Sigue habiendo un solo icono junto al reloj | |

## H01.3 Aviso real en Windows (la prueba que decide si se puede continuar)

### T38 · El aviso aparece con la ventana cerrada y responde al clic
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | En AXIOM pulsa **Probar en 10 segundos** | Franja azul: "El aviso llegará en 10 segundos…" | |
| 2 | Cierra la ventana con la X y espera | A los 10 segundos aparece junto al reloj un aviso que dice **P-000** y "Aviso de prueba de AXIOM", con los botones **Abrir** y **Posponer 15 min**. Arriba debe decir **AXIOM** | |
| 3 | Toma una captura de pantalla del aviso (Windows + Mayús + S) | Guárdala para enviarla | |
| 4 | Haz clic en el cuerpo del aviso | La ventana de AXIOM vuelve | |
| 5 | Repite 1 y 2, y ahora pulsa el botón **Abrir** | La ventana vuelve | |
| 6 | Repite 1 y 2, y ahora pulsa **Posponer 15 min** | La ventana NO se abre. Al abrirla tú, en "Lo que respondió Windows" aparece "Clic en «Posponer 15 min»" una sola vez | |
| 7 | En "Lo que respondió Windows" pulsa **Copiar todo** y pega el texto en el chat | Ese texto se anota en `ESTADO.md` | |
| 8 | **Con el programa cerrado:** pulsa **Probar aviso ahora** y NO hagas clic en el aviso; espera a que se guarde solo. Luego clic derecho en el icono › Salir. Abre el centro de avisos (clic en la hora) y haz clic en el aviso guardado de AXIOM | AXIOM se abre solo. En "Lo que respondió Windows" aparece "Texto que entregó Windows". Copia todo y pégalo en el chat | |

### T33 · Avisos de AXIOM apagados en Windows
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Configuración de Windows › Sistema › Notificaciones › busca AXIOM y apágalo | | |
| 2 | En AXIOM pulsa **Probar aviso ahora** | No aparece aviso. Anota qué muestra "Lo que respondió Windows" | |
| 3 | Vuelve a encender los avisos de AXIOM | | |

La franja con instrucciones en la pantalla Hoy llega en la historia H01.9. Aquí solo se anota qué responde Windows.

### T39 · No molestar activado
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Clic en la hora › activa **No molestar** (la campana) | | |
| 2 | En AXIOM pulsa **Probar aviso ahora** | No aparece el aviso flotante, pero queda guardado en el centro de avisos | |
| 3 | Desactiva No molestar | | |

## Si el aviso NO aparece (no sigas a H01.4)
Revisa en este orden y anota lo que encuentres:

1. **Acceso directo:** abre el menú Inicio y escribe AXIOM. ¿Aparece? Si no aparece, el instalador no creó el acceso directo y Windows no puede mostrar avisos.
2. **Programa instalado:** en "Estado del programa", ¿la primera fila dice "Programa instalado"? Si dice "Abierto desde el código", no es la versión instalada.
3. **Identificador:** la fila "Identificador para Windows" debe decir `mx.axiom.escritorio`.
4. **Permisos:** Configuración › Sistema › Notificaciones. Deben estar encendidas en general y para AXIOM.
5. **No molestar / Concentración:** clic en la hora; la campana no debe estar activada.
6. **Respuesta de Windows:** copia "Lo que respondió Windows" y pégalo en el chat.

## H01.8 Recordatorios reales

El aviso de prueba está en **Configuración › Avisos** y también en **Diagnóstico** (barra azul de la izquierda). Estas pruebas usan avisos de verdad,
guardados en el programa. Usa textos inventados.

### Recordatorio a 3 minutos con la ventana cerrada (puerta de la historia H01.8)
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Pulsa **Ctrl + Alt + A**, escribe "Prueba de recordatorio" | Se abre la ventana pequeña de captura | |
| 2 | En "Recordarme" elige **otra fecha**, pulsa **Hoy** y escribe la hora de dentro de 3 minutos | | |
| 3 | Pulsa **Enter** | Dice "Guardado P-001" y se cierra sola | |
| 4 | Cierra la ventana grande de AXIOM con la **X** | El icono sigue junto al reloj | |
| 5 | Espera los 3 minutos sin tocar nada | Aparece **un** aviso: "P-001 · Toca dar seguimiento" | |
| 6 | Espera 3 minutos más | **No** aparece otro aviso por lo mismo | |

### T38 otra vez, ahora con un aviso guardado
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Repite los pasos 1 a 5 de arriba con otro texto | Aparece el aviso | |
| 2 | Haz clic en el **cuerpo** del aviso | Se abre AXIOM en esa ficha | |
| 3 | Repite 1 a 5 y pulsa el botón **Abrir** del aviso | Se abre AXIOM en esa ficha | |
| 4 | Repite 1 a 5 y pulsa **Posponer 15 min** | El aviso desaparece. En **Avisos** dice "Pospuesto hasta…" con 15 minutos más | |
| 5 | Espera los 15 minutos | El aviso vuelve a salir **una** vez | |
| 6 | Repite 1 a 5, deja el aviso sin tocar y ábrelo después desde el centro de avisos de Windows (clic en la hora) | Al hacer clic se abre AXIOM en esa ficha o en la pantalla Avisos | |
| 7 | Con un aviso guardado en el centro de Windows: clic derecho en el icono de AXIOM › **Salir**. Luego haz clic en ese aviso | AXIOM se abre y muestra la ficha o la pantalla Avisos | |

Copia en el chat lo que aparezca en Diagnóstico › "Lo que respondió Windows" después del paso 7.

### T37 · Suspender y bloquear
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Pon un recordatorio para dentro de 3 minutos (como arriba) | | |
| 2 | Menú Inicio › Suspender. Espera 5 minutos y despierta la PC | Aparece **un solo** aviso, con "· atrasado" en el título | |
| 3 | Pon otro recordatorio a 3 minutos. Pulsa **Windows + L** (bloquear). Espera 5 minutos y desbloquea | Aparece **un solo** aviso al volver | |

### T41 · Cambiar la hora de Windows
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Pon un recordatorio para dentro de 2 horas | | |
| 2 | Configuración › Hora e idioma › Fecha y hora: apaga "Establecer la hora automáticamente" y adelanta el reloj 3 horas | En menos de un minuto aparece **un** aviso | |
| 3 | Vuelve a encender "Establecer la hora automáticamente" | No aparece un segundo aviso | |
| 4 | Abre la ficha y mira el Historial | Sigue ahí "Aviso creado" con la hora adelantada: lo ocurrido no se borra | |

### T42 y T46 a mano (opcionales: ya pasaron en las pruebas automáticas)
- Cinco recordatorios a la misma hora: debe salir **un** aviso "AXIOM: varios pendientes".
- Deja un aviso sin atender y enciende la PC al día siguiente después de las 9:00: debe salir **un** "AXIOM: buenos días" y ninguno más ese día.

## H01.10 Inicio con Windows y configuración

### T36 · Inicio con Windows
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | En AXIOM abre **Configuración** › Programa | "Abrir AXIOM al encender la computadora" está marcado y abajo dice "Windows lo tiene activado." | |
| 2 | Pon un recordatorio para dentro de 5 minutos | | |
| 3 | Reinicia la PC (menú Inicio › Reiniciar) y entra a tu sesión. No abras AXIOM | El icono de AXIOM aparece junto al reloj sin que se abra ninguna ventana | |
| 4 | Espera a que pase la hora del recordatorio (si ya pasó, espera un minuto) | Aparece el aviso; si la hora ya había pasado dice "· atrasado" | |
| 5 | Desmarca la casilla, pulsa **Guardar** y reinicia otra vez | AXIOM ya **no** arranca solo. Vuelve a marcarla al terminar | |

### T44 · Atajo ocupado
| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Si tienes otro programa que use **Ctrl + Alt + A** (por ejemplo, la captura de pantalla de algún chat), ábrelo primero. Después clic derecho en el icono de AXIOM › **Salir** y vuelve a abrir AXIOM | En **Hoy** aparece una franja: "Otro programa usa Ctrl + Alt + A…" | |
| 2 | Pulsa **Elegir otro atajo** | Se abre Configuración | |
| 3 | En "Atajo para capturar" elige otra tecla (por ejemplo Q) y pulsa **Guardar** | Dice "En uso: Ctrl + Alt + Q" y la franja desaparece | |
| 4 | Pulsa **Ctrl + Alt + Q** desde otro programa | Se abre la ventana pequeña de captura | |

Si no tienes ningún programa que ocupe el atajo, haz solo los pasos 3 y 4 y anota "sin programa para ocuparlo".

### Tema
En Configuración › Programa › Tema elige **Oscuro** y pulsa Guardar: toda la ventana cambia a fondo oscuro. Elige **El de Windows** para que siga a Windows.

## H01.11 Respaldo y restauración (ensayo que pide el apartado 17.1)

Usa datos inventados. Necesitas una carpeta para los respaldos (una USB sirve).

| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Captura dos pendientes inventados | | |
| 2 | **Configuración** › Datos › **Elegir carpeta…**, elige la carpeta y pulsa **Guardar** | Dice "Guardado" | |
| 3 | En "Respaldo y restauración" pulsa **Crear frase…**, escribe una frase de 12 caracteres o más dos veces y **Guardar frase**. Anótala en papel | Dice "Guardada y protegida por Windows en esta computadora." | |
| 4 | Pulsa **Respaldar ahora** | "Respaldo guardado y comprobado: axiom-AAAA-MM-DD-HHmm.axbk". El archivo aparece en la carpeta | |
| 5 | Captura un tercer pendiente | | |
| 6 | **Restaurar…** › **Elegir archivo…** (el del paso 4) › escribe una frase **equivocada** › **Restaurar y reiniciar** | "La frase no abre este respaldo o el archivo está dañado." Tus tres pendientes siguen ahí | |
| 7 | Ahora escribe la frase correcta › **Restaurar y reiniciar** | AXIOM se cierra y se vuelve a abrir solo. Quedan los dos pendientes del paso 1 | |
| 8 | Abre la carpeta `%APPDATA%\AXIOM\copias-antes-de-restaurar` (pégalo en la barra del Explorador) | Hay un archivo "axiom-antes-de-restaurar-…": es la copia con los tres pendientes | |
| 9 | **Exportar CSV…** › lee el aviso › **Entiendo, elegir carpeta y exportar CSV** › elige una carpeta | Aparece una carpeta "axiom-exportacion-…" con un archivo por tabla; `ficha.csv` abre en Excel | |
| 10 | Cierra AXIOM con **Salir** y ábrelo al día siguiente | En la carpeta de respaldos aparece solo un archivo nuevo de ese día | |

Si en el paso 3 dice que la computadora no puede proteger la frase, copia ese mensaje en el chat.

## H01.12 Actualizar y desinstalar

### T43 · Los datos se conservan al actualizar y al desinstalar
Hazla con AXIOM ya instalado y con al menos dos pendientes inventados capturados.

| Paso | Qué hacer | Qué debe pasar | Resultado real |
|---|---|---|---|
| 1 | Clic derecho en el icono junto al reloj › **Salir** | El icono desaparece | |
| 2 | Doble clic otra vez en `AXIOM Setup 0.1.2.exe` (instalar encima) | Se instala y AXIOM se abre solo | |
| 3 | Mira **Bandeja** y **Pendientes** | Tus pendientes inventados siguen ahí | |
| 4 | **Configuración** › Acerca de | Versión 0.1.2 | |
| 5 | Sal de AXIOM (paso 1). Abre Configuración de Windows › Aplicaciones › Aplicaciones instaladas › AXIOM › **Desinstalar** | AXIOM desaparece del menú Inicio y del Escritorio | |
| 6 | Tecla Windows + R, escribe `%APPDATA%\AXIOM`, Enter | La carpeta sigue ahí, con el archivo `axiom.db` (tus datos) | |
| 7 | Reinicia la PC | No aparece ningún error de "no se encuentra AXIOM" al iniciar sesión | |
| 8 | Instala otra vez con `AXIOM Setup 0.1.2.exe` | Se abre con los mismos pendientes | |

Si instalaste la versión 0.1.0 o la 0.1.1 que se entregaron antes, el paso 2 también prueba "versión anterior con datos".
Para borrar los datos de verdad (por ejemplo, antes de empezar con datos reales): con AXIOM desinstalado o
cerrado con **Salir**, borra a mano la carpeta `%APPDATA%\AXIOM`. Eso no se puede deshacer.

## Mejoras del 23 de diciembre · fecha con palabras, paleta, atajos, Bitácora y Hecho hoy

Tiempo: 3 minutos. Con AXIOM abierto y datos ficticios.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Pulsa **C** con la ventana de AXIOM al frente. Escribe `Pedir carta a Carlos mañana 9` | Franja azul: «¿Te recuerdo mañana a las 09:00?» | |
| 2 | **Tab** y luego **Enter** | «Guardado». En la ficha, recordatorio para mañana 09:00 | |
| 3 | **Ctrl + K** | Lista «Ir a…» con el atajo de cada pantalla | |
| 4 | Escribe `bit` y **Enter** | La Bitácora con la captura arriba | |
| 5 | **Alt + 1** | Hoy, con «Hecho hoy» al final | |
| 6 | **?** y luego **Esc** | Se abre y se cierra la lista de atajos | |
| 7 | Con otro programa al frente, pulsa **Alt + 3** | AXIOM **no** debe reaccionar (los atajos son solo de su ventana) | |

Si **Alt + número** hace otra cosa en tu PC (por ejemplo, cambia de pestaña en otro programa abierto encima), anótalo.

## Auditoría · aviso de una ficha que se cierra después de reiniciar AXIOM

1. Captura un pendiente con recordatorio a 2 minutos. Espera el aviso y **no lo toques**.
2. Clic derecho en el icono de AXIOM junto al reloj › **Salir**. Vuelve a abrir AXIOM.
3. Abre la ficha y complétala.
4. Abre el centro de notificaciones de Windows (Windows + N): el aviso de esa ficha **ya no debe estar**.


## Rediseño · burbuja flotante, notas y panel del día

Tiempo: 8 minutos. Con datos ficticios. Nada de esto se ha visto en Windows: anota lo que salga distinto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre AXIOM | La burbuja abajo a la derecha, **encima** de las demás ventanas y **sin** icono propio en la barra de tareas | |
| 2 | Escribe en otro programa (Bloc de notas) mientras la burbuja está a la vista | La burbuja **no te quita el cursor**: lo que escribes sigue cayendo en el Bloc de notas | |
| 3 | Pulsa **C** en AXIOM, escribe `Llamar a Carlos en 62 minutos`, **Tab**, **Enter** | La burbuja dice «en 1 h 2 min» y el texto del pendiente | |
| 4 | Espera 2 minutos sin tocar nada | Letrero blanco en la burbuja: «Falta 1 hora». Se quita solo | |
| 5 | Arrastra la burbuja de su parte de arriba a otra esquina. Cierra AXIOM con **Salir** y vuelve a abrirlo | La burbuja aparece donde la dejaste | |
| 6 | Flechita de la burbuja | Se alarga con la lista de lo siguiente | |
| 7 | Rayita de la burbuja, y luego un clic sobre ella | Se hace pequeña y se vuelve a agrandar | |
| 8 | El ojo de la burbuja | Solo se ve «P-001», sin el texto | |
| 9 | **+1 h** en la burbuja | La cuenta sube una hora. En la ficha, historial: «Recordatorio» nuevo | |
| 10 | **Alt + N**, escribe `Teléfono de prueba 555 010 0199`, elige el color azul, marca **Fijar**, **Ctrl + Enter** | Un papelito azul con alfiler y, abajo, «Nota guardada» que se va sola | |
| 11 | **Alt + 1** | Arriba, el panel del día: saludo, anillo con tu avance, «Lo que viene» y tu nota fijada | |
| 12 | En la burbuja con la lista abierta | Tu nota fijada al final. Un clic en ella abre Notas | |
| 13 | En Notas, el **rayo** de la nota › **Mañana 9:00** | «La nota ya es el pendiente P-002». La nota pasa a Archivadas | |
| 14 | **Hecho** en la burbuja | «P-001 completada». En AXIOM la ficha está en Archivo | |
| 15 | Cierra la ventana de AXIOM con la **X** | La burbuja sigue a la vista | |
| 16 | La **×** de la burbuja | Desaparece. Vuelve en Configuración › Burbuja flotante | |
| 17 | Si tienes dos pantallas: arrastra la burbuja a la otra y desconecta esa pantalla | La burbuja regresa a la pantalla que queda | |
| 18 | En Windows: Configuración › Accesibilidad › Efectos visuales › apaga **Efectos de animación** y abre AXIOM | Todo funciona igual, sin movimiento | |

Si la burbuja tapa algo que usas todo el día, o parpadea al moverla, anótalo: se puede cambiar su lugar de fábrica.

## H02.2 Expediente y tablero

Tiempo: 6 minutos. Con datos ficticios (los nombres de ejemplo). No se ha visto en Windows: anota lo que salga distinto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Proveedores (Alt + 6), con al menos tres proveedores dados de alta | El **tablero**: seis columnas numeradas (Acercamiento, Crédito, Lista, Volumen, Pronto pago, Contrato) y cada proveedor en una tarjeta | |
| 2 | Elige en los filtros «Qué vende», un taller y «Inactivos» | Solo quedan las tarjetas que cumplen; al regresar los filtros vuelven todas | |
| 3 | Toma una tarjeta con el ratón y suéltala en otra columna | La columna se ilumina al pasar. Al soltar se abre el expediente con el formulario de esa etapa. **Nada cambió** todavía | |
| 4 | «‹ Proveedores» y luego el botón **Lista** | La lista de siempre. Si abres un proveedor y regresas, sigue en Lista | |
| 5 | Abre un pendiente cualquiera. En el bloque **Proveedor** elige proveedor, etapa y taller, y pulsa Guardar | «Guardado». En el Historial: «Proveedor: vacío → «nombre»», con nombres, nunca con claves raras | |
| 6 | En ese bloque, «Abrir expediente ›» | El expediente: debajo del nombre «tipo · abasto · folio 360 pendiente»; el pendiente aparece en «Pendientes con este proveedor» | |
| 7 | «Registrar condición» › Plazo de crédito › escribe `treinta` y Guarda | No guarda y dice «Escribe los días con número» | |
| 8 | Escribe `30` y Guarda. Luego registra otra: Límite de crédito `150,000.50` | «Plazo de crédito: 30 días» y «Límite de crédito: $150,000.50» | |
| 9 | Registra otra vez el plazo, ahora `45` | Muestra «45 días · versión 2». En «Otras versiones (1)» sigue la de 30 días con sus fechas | |
| 10 | En Retroalimentación elige un tema, escribe una nota y pulsa Enter | La nota queda en la lista con su fecha y su tema | |
| 11 | Baja al «Historial del proveedor» | Todo lo anterior, lo más reciente arriba; el número del pendiente es un enlace que lo abre | |
| 12 | Vuelve al tablero | La tarjeta del proveedor dice cuántos pendientes tiene y, si toca, «Revisar…», «Por validar» o «Límite vencido» | |
| 13 | Cambia a tema oscuro en Configuración y regresa al tablero | Las columnas y tarjetas se leen bien | |

Nota: todas las tarjetas empiezan en Acercamiento. Las etapas se mueven con su evidencia (sección siguiente).

## H02.3 Etapas (incluye la prueba T28)

Tiempo: 7 minutos. Con un proveedor de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre un proveedor y pulsa la etapa **Crédito** en la tira | Se abre su panel: situación «Sin iniciar», cuándo se logra y los botones En negociación · Lograda · Detenida · No aplica | |
| 2 | Pulsa **Acercamiento** en la tira | En su panel **no** aparece «No aplica» (el acercamiento siempre se hace) | |
| 3 | En Crédito elige «En negociación» y Guarda | La pastilla de Crédito se pone azul. Abajo aparecen 4 pendientes sugeridos | |
| 4 | Pulsa «+ Pedir requisitos» **dos veces rápido** | Queda con ✓ «ya creado» y en tu Bandeja hay **un solo** pendiente «Pedir requisitos — nombre del proveedor» | |
| 5 | Elige «Lograda» y Guarda sin escribir nada | No guarda: «Escribe la evidencia» | |
| 6 | Escribe la evidencia, `30` en días de plazo y `150,000` en límite. Guarda | Crédito en verde. En «Condiciones vigentes»: 30 días y $150,000 con tu evidencia como referencia | |
| 7 | Abre **Contrato**, elige «Lograda» | Antes de guardar avisa: «Para firmar el contrato falta resolver: …» con las etapas que faltan | |
| 8 | Escribe una evidencia y Guarda | **No guarda** y dice «Falta resolver: …» (T28) | |
| 9 | Marca las etapas que faltan como «No aplica»: primero sin motivo, luego con motivo | Sin motivo no guarda («Escribe el motivo»); con motivo sí | |
| 10 | Vuelve a Contrato › Lograda › evidencia › Guarda | Ahora sí: Contrato en verde con su evidencia y su fecha | |
| 11 | En Crédito pulsa «Volver a negociar» y Guarda; luego lógrala otra vez con `45` días | El plazo dice «45 días · versión 2»; la de 30 sigue en «Otras versiones» | |
| 12 | Marca una etapa como «Detenida» con motivo y vuelve al tablero | La tarjeta aparece en esa columna con borde rojo y «Detenida: tu motivo» | |
| 13 | Baja al «Historial del proveedor» y abre la Bitácora › Proveedores | Cada cambio de etapa con «Situación: antes → después», su evidencia o su motivo. Ninguna clave rara | |

## H02.4 Solicitar y esperar (incluye las pruebas T02 y T27)

Tiempo: 8 minutos. Con personas de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

Antes: en Proveedores abre un proveedor de ejemplo y agrégale dos contactos: «Ana», con zona **Quintana Roo · Cancún**, y «Hugo», con zona **Sonora · Hermosillo**.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Pedir lista de precios» y ve a la Bandeja. Pulsa la tecla **2** | Se marca «Depende de alguien» y aparece «¿A quién se lo pides?» con tus personas | |
| 2 | Elige a Ana, escribe qué le pides y pulsa «Pedir y esperar» **sin** poner cuándo vuelves a preguntar | No guarda: «Elige cuándo volverás a preguntar.» Ana y tu texto **siguen ahí** (T02) | |
| 3 | En Ana pulsa «Prometió para…», pon un día y las `17:00` | Pregunta «¿De quién es esa hora?» con dos botones: «Mía · Monterrey» y «De Ana · Cancún» | |
| 4 | Pulsa «De Ana · Cancún» | Aparece «17:00 en Cancún = 16:00 en Monterrey» (T27) | |
| 5 | Agrega a Hugo, «Prometió para…», mismo día, `17:00`, «De Hugo · Hermosillo» | «17:00 en Hermosillo = 18:00 en Monterrey» (T27) | |
| 6 | Abajo, en «¿Cuántas respuestas necesitas?», elige «Las 2». Pon día y hora para volver a preguntar (hoy, dentro de 3 minutos) y guarda | La ficha sale de la Bandeja. Mensaje «Solicitud guardada · En espera» | |
| 7 | Abre la ficha desde Pendientes | Estado «En espera». Tarjeta «A quién le pediste» con Ana y Hugo, cada uno con su promesa en las dos horas y «Volver a preguntar» | |
| 8 | Mira los botones de arriba | No hay «Completar» (en espera no se cierra directo). Sí hay «Lo hago yo», «Pedir a otra persona» y «No procede» | |
| 9 | Pulsa «Pedir a otra persona» › «+ Persona nueva», escribe un nombre y «Agregar persona». Completa y guarda | Ana y Hugo salen apagados con «ya se le pidió». La persona nueva queda en la lista; ahora dice «Necesitas 2 de 3 respuestas» | |
| 10 | Espera a que llegue la hora del paso 6 | **Aviso de Windows** «Toca dar seguimiento» (uno por la ficha, no uno por persona). En la ficha, «Ya toca» junto a cada persona | |
| 11 | Mira el Historial de la ficha y la Bitácora › Seguimiento | «Solicitud a Ana · proveedor», lo que pediste, «Prometió: … (17:00 en Cancún = 16:00 en Monterrey)» y «Volver a preguntar a Ana». Ninguna clave rara | |

Nota: registrar lo que contestaron se prueba en la sección siguiente (H02.5). La entrega llega con H02.6.

## H02.5 Gestiones y promesas (incluye las pruebas T05, T06 y T47)

Tiempo: 10 minutos. Con personas de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

Antes: ten un proveedor de ejemplo con un contacto «Carlos» (misma zona que tú). Captura «Pedir carta a Carlos», pulsa **2** en la Bandeja, elige a Carlos, escribe qué le pides, «Prometió para…» **hoy dentro de 4 minutos**, y «volver a preguntar» **hoy dentro de 2 minutos**. Guarda.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre la ficha desde Pendientes | Tarjeta «A quién le pediste» con Carlos, «Promesa 1 · … Vigente» y el botón azul «Registrar gestión» | |
| 2 | Espera a la hora de volver a preguntar | **Aviso de Windows** «Toca dar seguimiento». En la ficha, «Ya toca» junto a Carlos | |
| 3 | Pulsa «Registrar gestión» y luego «Guardar gestión» sin llenar nada más | No guarda. Te dice lo que falta: «Elige por dónde lo contactaste», «Elige qué respondió» y «Elige cuándo volverás a preguntar» (solo lo que falte) | |
| 4 | Elige «Llamada», «Dijo «recibido»», y para volver a preguntar pon **hoy dentro de 5 minutos**. En «Qué te dijo» escribe «Aún en preparación». Guarda | Mensaje «Gestión guardada». La ficha **sigue «En espera»** (T06). Bajo Carlos: «1 gestión · Llamada: recibido · «Aún en preparación»». La promesa sigue «Vigente». El aviso desapareció de la campana | |
| 5 | Espera a que pase la hora prometida (un minuto más) | **Aviso de Windows** «No llegó lo prometido». En la ficha, «Promesa 1» cambia a **«Incumplida»** en rojo. En Hoy, la ficha aparece en «Intervén» | |
| 6 | Abre la campana de avisos y mira ese aviso | Dice «Se atiende en la ficha, al registrar qué te contestaron» (no ofrece reprogramar) | |
| 7 | En la ficha pulsa «Registrar gestión», elige «WhatsApp», «Dio fecha», pon **mañana 09:00** y pulsa «A la hora prometida» | La fecha para volver a preguntar se llena sola con mañana 09:00 | |
| 8 | Guarda | Ahora hay **dos promesas**: «Promesa 2 · mañana 09:00 · Vigente» y «Promesa 1 · … Incumplida». Ninguna se borró (T05). La ficha sigue «En espera». La campana queda sin avisos | |
| 9 | Mira el Historial de la ficha y la Bitácora › Seguimiento | «Gestión 1 con Carlos · Llamada: recibido», «Promesa 1 de Carlos incumplida», «Gestión 2 con Carlos · WhatsApp: dio fecha» con «Promesa 2: …». Ninguna clave rara | |
| 10 | Mira la burbuja (o «Lo que viene» en Hoy) | Aparece «Te lo prometieron» con la hora de mañana | |
| 11 | Captura otra ficha, «Pedir tramos a Carlos» (tecla **2**, sin promesa). Ábrela y registra **dos** gestiones «No contestó» seguidas | Después de la segunda aparece la franja amarilla «Van 2 gestiones seguidas sin respuesta de Carlos» y «AXIOM no envía nada: tú decides y tú lo mandas» (T47) | |
| 12 | Pulsa «Ver el historial para copiar» y luego «Copiar». Abre el Bloc de notas y pega (Ctrl + V) | Se pega el resumen: número de ficha, qué pediste, las dos gestiones y «Van 2 gestiones seguidas sin respuesta». AXIOM no abrió WhatsApp ni correo | |
| 13 | Registra una gestión «Dijo «recibido»» y después otra «No contestó» | La franja amarilla **desaparece** con el «recibido» y **no vuelve** con una sola «No contestó» (T47) | |
| 14 | En una ficha «En espera», busca el botón «Completar» | No existe: en espera no se cierra directo. Sí están «Lo hago yo» y «No procede» | |

Nota: registrar que la entrega llegó (y aceptarla o devolverla) se prueba en la sección siguiente (H02.6).

## H02.6 Entregas y validación (incluye las pruebas T07 y T26)

Tiempo: 12 minutos. Con personas de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

Antes: ten tres proveedores de ejemplo, cada uno con un contacto («Ana», «Beto» y «Caro», misma zona que tú), y además el contacto «Carlos» de la sección anterior.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Pedir carta a Carlos», tecla **2**, elige a Carlos, «Prometió para…» hoy dentro de 20 minutos, volver a preguntar dentro de 25. Guarda y abre la ficha | «En espera». Junto a Carlos hay dos botones: «Registrar gestión» y «Registrar entrega» | |
| 2 | Pulsa «Registrar entrega» y luego «Guardar entrega» sin escribir | No guarda: «Escribe qué entregó.» | |
| 3 | Escribe «Carta sin flete» y guarda | Mensaje «Entrega guardada». La ficha pasa a **«Por validar»**. Aparece «Entrega 1 · Por revisar» y la promesa 1 dice **«Cumplida»** (llegó a tiempo) | |
| 4 | En la entrega pulsa «No, devolver». Pon una promesa nueva (hoy dentro de 10 minutos) y pulsa «Devolver y seguir esperando» **sin** escribir qué falta | No guarda: «Escribe el motivo.» La hora que pusiste **sigue ahí** (T07) | |
| 5 | Escribe «Falta flete» y guarda | La ficha **vuelve a «En espera»**. «Entrega 1» sigue a la vista, ahora **«Devuelta»** con «Faltó: Falta flete» (T07). Hay «Promesa 2 · Vigente» y la promesa 1 sigue «Cumplida» | |
| 6 | Pulsa «Registrar entrega», escribe «Carta corregida» y guarda | «Entrega 2 · Por revisar» arriba de la entrega 1. Ficha «Por validar» | |
| 7 | Pulsa «Sí, aceptar». Lee la ayuda sin escribir nada; luego escribe «Obtener autorización de Finanzas» | Vacío dice que quedará «Por validar»; al escribir, que pasará a «Lista» para hoy | |
| 8 | Pulsa «Aceptar entrega» | La ficha pasa a **«Lista»** con esa siguiente acción. Carlos queda «Aceptada». Ya no hay avisos ni «volver a preguntar» de esa ficha | |
| 9 | Pulsa «Completar», pon una nota y agrega evidencia | «Completada». En el Historial: «Entrega 1 de Carlos», «Entrega 1 de Carlos devuelta · Faltó: Falta flete», «Entrega 2 de Carlos aceptada» | |
| 10 | Captura «Cotizar balatas», tecla **2**, elige a Ana, Beto y Caro, cada uno con «Prometió para…» hoy dentro de 5 minutos. En «¿Cuántas respuestas necesitas?» elige **2**. Volver a preguntar dentro de 6 minutos. Guarda y abre la ficha | «Necesitas 2 de 3 respuestas» | |
| 11 | Registra la entrega de Ana | Sigue **«En espera»**. «Necesitas 2 de 3 respuestas · llegó 1» (T26) | |
| 12 | Registra la entrega de Beto | Pasa a **«Por validar»**. «… · llegaron 2». Caro sigue «Esperando» con su promesa «Vigente» (T26) | |
| 13 | Espera a que pase la hora prometida por Caro | **Aviso de Windows** de esa ficha («No llegó lo prometido»), aunque ya esté «Por validar» | |
| 14 | En Beto pulsa «Sí, aceptar» › «Aceptar entrega» (sin escribir nada) | Beto «Aceptada». La ficha sigue «Por validar» | |
| 15 | En Caro pulsa «Ya no esperar» | Pregunta «¿Ya no esperas a Caro?» y el porqué dice **«opcional»** (ya aceptaste otra entrega) | |
| 16 | Pulsa «Dejar de esperar». Haz lo mismo con Ana | Caro y Ana quedan «Descartada». La entrega de Ana sigue a la vista como **«No elegida»**. El aviso de Caro desaparece de la campana y de Windows | |
| 17 | Pulsa «Completar» y cierra la ficha | «Completada». En Bitácora › Seguimiento están las entregas, la aceptada y los «Ya no se espera a…» | |
| 18 | En otra ficha «En espera» con una sola persona, pulsa «Ya no esperar», escribe un porqué y confirma | No lo permite: «Es la única persona de la que esperas algo. Usa «Lo hago yo», pídeselo a alguien más o cancela la ficha.» | |

Nota: bloquear una ficha y ligar una con otra se prueba en la sección siguiente (H02.7).

## H02.7 Bloqueos y dependencias (incluye la prueba T13)

Tiempo: 10 minutos. Con fichas de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura dos fichas: «Instalar la rampa» y «Comprar la rampa». Ve a la Bandeja y elige «Instalar la rampa» | La ayuda dice «Elige con las teclas 1 a 5» y hay cinco botones; el 3 es «Algo lo impide» | |
| 2 | Pulsa la tecla **3** y luego «Bloquear» sin escribir nada | No guarda. Dice tres cosas: «Escribe qué la detiene.», «Escribe quién puede resolverlo.» y «Elige cuándo volverás a revisar.» | |
| 3 | Escribe qué la detiene («No ha llegado la rampa»), quién puede resolverlo («Compras») y, en «¿Cuándo vuelves a revisar?», hoy dentro de 5 minutos. Pulsa «Bloquear» | Mensaje «Ficha bloqueada». La Bandeja pasa a la siguiente ficha | |
| 4 | Abre «Pendientes» y entra a «Instalar la rampa» | Estado **«Bloqueada»**. Tarjeta roja «Qué la detiene» con la causa, quién lo resuelve y cuándo revisas. Arriba hay «Reanudar», «Lo hago yo», «Pedir a alguien» y «No procede»; **no** hay «Completar» | |
| 5 | Baja a «Fichas ligadas», pulsa «Depende de otra ficha», escribe «comprar», elige la ficha, escribe «Que llegue la rampa» y pulsa «Ligar» | Mensaje «Fichas ligadas». Aparece «Depende de · P-00X Comprar la rampa · Necesita: Que llegue la rampa». En el Historial: «Depende de P-00X» | |
| 6 | En ese renglón pulsa «Abrir» | Se abre «Comprar la rampa». En «Fichas ligadas» dice «Dependen de esta» con la ficha de instalar | |
| 7 | Ahí mismo pulsa «Depende de otra ficha», busca «instalar», elígela y pulsa «Ligar» (T13) | **No lo permite.** Dice «Esas fichas se bloquearían entre sí.» y «P-00A ya depende de P-00B.» El vínculo del paso 5 sigue igual | |
| 8 | Pulsa «Cancelar». Espera a que pasen los 5 minutos del paso 3 | **Aviso de Windows** de la ficha bloqueada («Toca dar seguimiento») | |
| 9 | En la campana, en ese aviso pulsa «Reprogramar…», elige mañana a una hora, escribe un motivo y confirma | El aviso desaparece. La ficha sigue «Bloqueada» y la tarjeta muestra la nueva fecha para revisar | |
| 10 | Abre «Comprar la rampa», pulsa «Lo hago yo», escribe qué sigue y una fecha; después «Completar» | «Completada». En «Fichas ligadas» ahora dice «La esperaban y ya pueden reanudarse» con la ficha de instalar | |
| 11 | Espera hasta un minuto | **Aviso de Windows** de «Instalar la rampa»: es la propuesta de reanudar, aunque la revisión era para mañana | |
| 12 | Abre «Instalar la rampa» | Sigue «Bloqueada» (AXIOM propone, no la mueve). Franja verde: «Ya no espera a P-00X. Puedes reanudar esta ficha.» En el Historial: «P-00X quedó completada: ya puede reanudarse» | |
| 13 | Pulsa «Reanudar» | Estado «En curso». La tarjeta roja desaparece, el aviso de Windows se retira y en el Historial dice «Ya no la detiene: «No ha llegado la rampa»» | |
| 14 | Pulsa «Algo lo impide», bloquéala otra vez con otra causa. Luego pulsa «Cambiar» en la tarjeta roja, cambia quién lo resuelve, pon una fecha y guarda | La tarjeta muestra lo nuevo. En el Historial: «Cambió lo que la detiene» con el antes y el después. **No** aparece la franja verde (lo que quedó antes de este bloqueo ya no cuenta) | |
| 15 | Con la ficha bloqueada pulsa «Lo hago yo», escribe qué sigue y **no** pongas fecha | No lo permite: pide la fecha (la revisión del bloqueo no cuenta como plan) | |
| 16 | En una ficha nueva liga otra por error y pulsa «Quitar» en ese renglón | Mensaje «Vínculo quitado». El renglón desaparece y el Historial dice «Ya no depende de P-00X». Ahora sí se pueden ligar al revés | |

## H02.8 Seguimiento (incluye la prueba T23)

Tiempo: 10 minutos. Con proveedores y fichas de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

![Seguimiento: lo vencido, agrupado por proveedor](../docs/imagenes/h02-8-seguimiento.png)

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Con el programa recién instalado (sin fichas en espera) pulsa **Alt + S** o «Seguimiento» en la barra de la izquierda | Pantalla «Seguimiento» con cuatro pestañas en cero y el texto «No esperas nada de nadie…» | |
| 2 | Captura «Carta de crédito». En la Bandeja pulsa **2** (Depende de alguien): elige a una persona de un proveedor, marca que prometió algo para **hoy dentro de 4 minutos**, y en «¿Cuándo vuelves a preguntar?» pon **hoy dentro de 3 minutos** | La ficha queda «En espera» | |
| 3 | Abre esa ficha y ponle límite **hoy dentro de 5 minutos** | Se guarda el límite | |
| 4 | Captura otras dos fichas y pídelas a personas de **otro** proveedor: una con revisión hoy en la tarde y otra con revisión pasado mañana | Las dos quedan «En espera» | |
| 5 | Abre «Seguimiento» | Pestañas: «Hoy · 2» y «Próximo · 1». Abre sola la pestaña «Hoy». Cada renglón dice **Quién**, **Me debe** (P-00X y lo que pediste), **Prometió** (la hora o «Sin promesa»), **Volver a preguntar** y **Sin respuesta** (0) | |
| 6 | Espera 6 minutos sin tocar nada (T23) | Llega **un solo aviso de Windows** por la carta de crédito. En «Seguimiento» la barra de la izquierda muestra **1** | |
| 7 | Abre «Hoy» | En «Intervén ahora» la carta de crédito aparece **una sola vez** con tres motivos: «Venció el límite», «No llegó lo prometido» y «Toca dar seguimiento». Debajo de los contadores dice «Lo que esperas de otros: Vencido · 1, Hoy · 1, Próximo · 1, Por validar · 0» | |
| 8 | Pulsa «Vencido · 1» | Abre «Seguimiento» en la pestaña «Vencido» con **una sola fila**: la carta de crédito con los tres motivos en rojo y «Incumplida» junto a la hora prometida | |
| 9 | Regresa a «Hoy» y pulsa «Hoy · 1»; después «Próximo · 1» | Cada uno abre su pestaña con exactamente ese número de filas | |
| 10 | En «Seguimiento» cambia «Agrupar por» a «Persona» | Los renglones se juntan por persona y junto al nombre dice su proveedor | |
| 11 | Pulsa el renglón azul «P-00X · Carta de crédito» y luego «Volver» | Se abre la ficha; al volver sigues en la misma pestaña y agrupado por persona | |
| 12 | En la ficha de la carta registra dos gestiones seguidas con «No contestó» | En «Seguimiento», columna «Sin respuesta»: **2** y la marca «Escalar» | |
| 13 | En otra ficha en espera pulsa «Registrar entrega» junto a la persona y describe lo que llegó | Esa fila pasa a la pestaña «Por validar» con la marca «Entrega por revisar» | |
| 14 | Bloquea una ficha (tecla 3 en la Bandeja) con revisión mañana | En «Próximo» aparece un grupo «Fichas bloqueadas»: quién puede resolverlo, qué la detiene y cuándo revisas | |
| 15 | Completa o cancela una de las fichas en espera | Su fila desaparece de «Seguimiento» y los números de «Hoy» y de las pestañas bajan igual | |

Nota: el mensaje sugerido para copiar (sin enviar nada) se prueba en la sección siguiente (H02.9).

## H02.9 Mensaje sugerido

Tiempo: 8 minutos. Con un proveedor y una persona de ejemplo. No se ha visto en Windows: anota lo que salga distinto.

![Mensaje sugerido dentro de la ficha](../docs/imagenes/h02-9-mensaje.png)

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Condiciones de crédito», tecla **2**, elige a una persona, escribe qué le pides («Carta de crédito con flete incluido»), marca que prometió para **mañana a las 17:00** y guarda. Abre la ficha | «En espera». Junto a la persona hay tres botones: «Registrar gestión», **«Mensaje»** y «Registrar entrega» | |
| 2 | Pulsa «Mensaje» | Se abre un cuadro «Mensaje para (nombre)» con el texto ya escrito: saludo, «Te recuerdo lo que quedó pendiente: «Carta de crédito con flete incluido». Quedamos en que llegaría el (día) a las 17:00.», una pregunta y «Gracias.» Arriba dice «AXIOM no envía nada. Tú lo copias y tú lo mandas por donde quieras.» | |
| 3 | Lee el texto con calma | **No** trae el número P-00X, ni tus notas de gestiones, ni el texto original de la ficha. Solo lo que ves en esa tarjeta | |
| 4 | Pulsa «Firme» y luego «Cordial» | Solo cambia la última petición del mensaje | |
| 5 | Pulsa «Copiar». Abre el Bloc de notas de Windows y pulsa Ctrl + V | Dice «Copiado. Pégalo donde se lo vayas a mandar.» En el Bloc de notas queda **exactamente** el mismo texto, con sus renglones | |
| 6 | Revisa WhatsApp, tu correo o cualquier otro programa | **Nada se envió.** AXIOM no abrió ningún programa ni página | |
| 7 | En el cuadro cambia el texto a tu gusto y pulsa «Copiar»; pégalo en el Bloc de notas | Se pega tu versión. El tono queda apagado y dice «Lo cambiaste a mano…» | |
| 8 | Pulsa «Restablecer» | Vuelve el texto sugerido | |
| 9 | Pulsa «Copiar» y luego «Ya lo mandé: registrar gestión» | Se abre la forma de siempre para registrar la gestión. El Historial **no** tiene ningún renglón nuevo por haber copiado | |
| 10 | Espera a que pase la hora prometida (o prueba con una promesa a 3 minutos). Abre «Seguimiento» y pulsa «Mensaje» en ese renglón | Se abre la ficha con el mensaje listo, en tono «Firme»: «Quedamos en que … llegaría el … y todavía no lo recibo.» | |
| 11 | Registra una entrega, pulsa «Devolver», escribe qué faltó («falta flete») y guarda. Pulsa «Mensaje» | El texto ahora dice «Revisé lo que me enviaste de … y no está completo. Falta: falta flete.» | |
| 12 | Con una persona que esté en otra ciudad con otra hora (por ejemplo Cancún), pide algo con promesa y abre «Mensaje» | La hora va en la de esa persona y lo dice: «a las 18:00 (hora de Cancún)» | |

## H02.10 El caso P-041 a mano, con avisos reales (prueba T22)

Tiempo: 35 minutos, casi todo de espera. Es el caso del apartado 7.4 del documento, con los días convertidos en minutos para que quepa en una sentada. **Anota la hora en que empiezas**: aquí se llama «la hora 0». En automático ya pasó (15 pasos, 2 avisos y todos los conteos); falta verlo con los avisos de Windows de verdad.

Antes de empezar: en «Proveedores» da de alta «Suspensiones Ejemplo» con una persona, «Carlos» (datos ficticios).

| Paso | Cuándo | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|---|
| 1 | Hora 0 | Pulsa Ctrl + Alt + A, escribe «Pedir carta a Carlos» y Enter | La ventanita se cierra. En «Bandeja» hay 1 | |
| 2 | +1 min | En la Bandeja pulsa **2**. Elige a Carlos, marca «Prometió para…» **hora 0 + 8 minutos**, escribe «Carta de crédito con plazo, límite y flete» y en «¿Cuándo vuelves a preguntar?» pon **hora 0 + 4 minutos**. Guarda | La Bandeja queda vacía | |
| 3 | +2 min | Abre la ficha en «Pendientes» y ponle límite **hora 0 + 30 minutos** | Estado «En espera». Promesa 1 «Vigente». Se ve el límite | |
| 4 | +4 min | No toques nada. Puedes cerrar la ventana de AXIOM (sigue junto al reloj) | **Aviso de Windows**: «P-001 · Toca dar seguimiento» | |
| 5 | +5 min | Haz clic en el aviso. En la ficha pulsa «Registrar gestión», elige «Dijo «recibido»», escribe «Aún en preparación» y vuelve a preguntar a la **hora 0 + 8 minutos** | Sigue «En espera». La campana queda en 0 y el aviso desaparece del centro de Windows | |
| 6 | +8 min | Mira la pantalla justo a esa hora (la promesa y el «volver a preguntar» caen en el mismo minuto) | **Un solo aviso de Windows** de P-001 con dos renglones: «No llegó lo prometido» y «Toca dar seguimiento». Si salen dos avisos seguidos (primero uno de un renglón y luego otro de dos), anótalo: es una falla. En la ficha, Promesa 1 dice «Incumplida» | |
| 7 | +10 min | «Registrar gestión», elige «Dio fecha», promesa nueva para **hora 0 + 16 minutos** y pulsa «A la hora prometida» para volver a preguntar | Hay dos promesas: la 2 «Vigente» y la 1 «Incumplida» (no se borró). Campana en 0 | |
| 8 | +13 min | «Registrar entrega»: «Carta de crédito sin flete» | Estado **«Por validar»**. Promesa 2 «Cumplida» | |
| 9 | +14 min | «Devolver»: en qué faltó escribe «falta flete» y pon promesa nueva para **hora 0 + 22 minutos** | Vuelve a «En espera». La Entrega 1 sigue a la vista, «Devuelta», con «Faltó: falta flete». Promesa 3 «Vigente» | |
| 10 | +18 min | «Registrar entrega»: «Carta corregida, con flete». Luego «Aceptar», escribe «Obtener autorización de Finanzas» y guarda | Estado **«Lista»**. Promesa 3 «Cumplida». Entrega 2 «Aceptada» | |
| 11 | +20 min | En «Evidencias» escribe «Autorización de Finanzas» y pulsa «Agregar». Luego «Completar», escribe cómo quedó y confirma | Estado **«Completada»**. En el Historial: «Completada · a tiempo» | |
| 12 | +21 min | Abre «Avisos», «Hoy» y «Seguimiento» | Campana en 0. Nada en «Intervén ahora». Seguimiento dice «No esperas nada de nadie» | |
| 13 | +31 min | Espera a que pase la hora del límite | **No llega ningún aviso más.** En total Windows mostró dos | |

Cuenta final, mirando la ficha en «Archivo»: 1 ficha; cerrada a tiempo; 2 gestiones; 3 promesas (incumplida, cumplida, cumplida); 2 entregas (devuelta, aceptada); 0 avisos; nada pendiente de revisar. Si algún número no coincide, anótalo aquí: _______

## H02.10 Lo que corrigió la auditoría de la fase

Tiempo: 10 minutos. Son cinco cosas que encontró la revisión independiente y ya se corrigieron; en automático pasan todas. Usa datos ficticios.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Crea una ficha, pídesela a alguien («Pedir a alguien») y luego pulsa «Lo hago yo». Escribe qué sigue y **deja la fecha vacía**. Guarda | No se guarda. Dice «Elige cuándo lo harás o cuándo lo revisarás.» y la ficha sigue «En espera» | |
| 2 | Pulsa «Hoy» en la fecha y guarda. Después, en la persona, pulsa «Ya no esperar» y escribe un motivo | La ficha queda en «Lista» y **aparece en «Hoy»** (no se pierde) | |
| 3 | Con la burbuja flotante a la vista, pídele algo a alguien con «volver a preguntar» dentro de una hora | La burbuja dice «Dar seguimiento · P-…» y **no** trae los botones «+1 h» ni «Hecho». Al tocar el texto se abre la ficha | |
| 4 | Liga una ficha a un proveedor y a la etapa «Crédito» (tarjeta «Proveedor»), y complétala | Arriba de la ficha completada aparece «¿Con esto se logró «Crédito» con …?» y el botón «Ver la etapa», que abre el expediente en esa etapa. La etapa no cambia sola | |
| 5 | Registra dos veces «No contestó» a una persona; luego «Registrar entrega» y «Devolver» | Antes de la entrega dice «2 sin respuesta» y propone escalar. Después de devolver, la cuenta vuelve a 0 y ya no propone escalar | |
_____

## H03.1 Calendario laboral: días inhábiles con nombre

Tiempo: 5 minutos. Usa datos ficticios. Al instalar esta versión el programa actualiza su base por sí solo (antes guarda una copia en la carpeta de copias); tus fichas no cambian.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre el programa ya instalado con tus fichas de prueba de antes | Abre normal. Tus fichas, avisos y proveedores están igual que antes de actualizar | |
| 2 | Ve a «Configuración» y baja a la tarjeta «Jornada» | Debajo de «Días inhábiles» dice «Tus próximos días de trabajo:» y cinco días. Si antes tenías días inhábiles guardados, siguen ahí | |
| 3 | En la fecha elige uno de esos cinco días, escribe un nombre (por ejemplo «Inventario») y pulsa «Agregar día» | El día aparece en la lista con su nombre. La línea «Tus próximos días de trabajo» **cambia al momento**: ese día ya no está y entra el siguiente | |
| 4 | Marca «Sáb» en «Días laborales» | La línea vuelve a cambiar: ahora incluye el sábado. Quita la marca | |
| 5 | Pulsa «Guardar». Cierra el programa (clic derecho en el icono junto al reloj, «Salir») y vuelve a abrirlo | En «Configuración» el día inhábil sigue ahí con su nombre | |
| 6 | Ve a «Bitácora» | Arriba hay un renglón «Cambio en la configuración · Jornada» que dice «Días inhábiles: … (Inventario)» | |
| 7 | Regresa a «Configuración», pulsa la × del día inhábil y «Guardar» | La línea de próximos días vuelve a mostrar ese día. En «Bitácora» queda «Días inhábiles: … (Inventario) → ninguno» | |
| 8 | (Opcional) Deja un día inhábil para mañana, con algún aviso sin atender, y enciende la PC mañana | Mañana **no** sale el aviso «AXIOM: buenos días», porque es día inhábil | |

## H03.2 Tareas del 360 (incluye la prueba T29)

Tiempo: 8 minutos. Usa datos ficticios. Recuerda: AXIOM **no** está conectado al 360. Tú haces la tarea en el 360 y aquí solo anotas el folio.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Alta en el 360 · Llantas Muestra». Ábrela desde «Bandeja», pulsa «Lo hago yo», escribe qué sigue, elige «Hoy» y guarda | La ficha queda en «Lista» | |
| 2 | En la tarjeta «Sistema 360» pulsa «Es una tarea del 360», elige «Alta de proveedor» y «Guardar» | La tarjeta dice «Alta de proveedor» y «Falta hacerla en el 360 y anotar el folio.» En el historial: «Tarea del 360: vacío → Alta de proveedor» | |
| 3 | **T29.** Pulsa «Completar» y luego «Completar» otra vez | No se cierra. Dice «Anota el folio o la referencia del 360.» y «Anota cuándo se hizo en el 360.» La ficha sigue en «Lista» | |
| 4 | Pulsa «Anotar folio» | El cursor salta al campo «Folio o referencia». La fecha ya trae el día de hoy | |
| 5 | Sin escribir folio, pulsa «La hice, me falta el folio» | La tarjeta dice «Hecha hoy. Falta el folio.» | |
| 6 | Ve a «Hoy» | En «Intervén ahora» está la ficha con «Hecha sin folio desde hoy · Anotar folio». **No** llegó ningún aviso de Windows por esto | |
| 7 | Ve a «Pendientes» | Arriba hay dos pastillas: «Todas» y «360 sin folio · 1». La ficha trae la marca «360 sin folio». Al pulsar «360 sin folio» solo queda esa ficha y la pastilla se ve activa | |
| 8 | Abre la ficha, escribe un folio inventado (por ejemplo «F360-000123») y pulsa «Guardar folio y completar» | La ficha queda «Completada». La tarjeta dice «Folio F360-000123 · hecha hoy» y ya no deja editar. En el historial: «Folio del 360» | |
| 9 | Vuelve a «Hoy» y a «Pendientes» | Ya no aparece en «Intervén ahora» y las pastillas del filtro ya no están | |
| 10 | Con otra ficha ligada al 360: elige una fecha de mañana y pulsa «La hice, me falta el folio» | «Ese día todavía no llega. Anota el día en que se hizo.» | |
| 11 | En esa misma ficha pulsa «Ya no es del 360» y luego «Completar» | La tarjeta vuelve a «Esta ficha no es una tarea del 360.» y la ficha se completa sin pedir folio | |

## H03.3 Pronto pago (incluye la prueba T32)

Tiempo: 8 minutos. Usa datos ficticios. Recuerda: AXIOM **no** paga ni programa pagos. Solo te avisa a tiempo; el pago se programa en el 360.

Así se ve la tarjeta: `docs/imagenes/h03-3-pronto-pago.png`. La vista previa antes de guardar: `docs/imagenes/h03-3-vista-previa.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Pagar factura de Frenos Prueba con descuento». Ábrela desde «Bandeja», pulsa «Lo hago yo», escribe qué sigue, elige una fecha y guarda | La ficha queda en «Lista» y tiene una tarjeta «Pronto pago» que dice «Sin descuento por pronto pago.» | |
| 2 | Pulsa «Anotar pronto pago» y, sin elegir fecha, «Guardar» | «Elige el día en que se pierde el descuento.» | |
| 3 | **T32.** Elige un **viernes** que esté a dos semanas o más | Debajo aparece «Te avisaré el **martes** … a las 09:00: 3 días hábiles antes.» (el martes de esa misma semana, a tu hora de entrada) | |
| 4 | Pulsa «Guardar» | «El descuento se pierde vie …» y «Te aviso mar …, 09:00 (3 días hábiles antes).» En el historial: «Pronto pago» y «Aviso de pronto pago» | |
| 5 | Ve a «Pendientes» | La ficha trae la marca «Pronto pago vie …» | |
| 6 | **T32, segunda parte.** Ve a «Configuración», en «Jornada» agrega como día inhábil el **miércoles** de esa semana y pulsa «Guardar». Vuelve a la ficha | El aviso cambió al **lunes**: «Te aviso lun …, 09:00». En el historial: «Aviso de pronto pago recalculado» | |
| 7 | Quita ese día inhábil en «Configuración» y guarda. Vuelve a la ficha | El aviso volvió al martes | |
| 8 | En «Configuración», tarjeta «Reglas», cambia la anticipación de 3 a 5 y pulsa «Guardar». Vuelve a la ficha | El aviso se movió al viernes de la semana anterior: «(5 días hábiles antes)». Regresa la regla a 3 al terminar | |
| 9 | En otra ficha en «Lista», anota un pronto pago para **mañana** | «Esa fecha de aviso ya pasó: te avisaré en cuanto guardes.» Al guardar, en menos de un minuto llega el aviso de Windows. En «Hoy», «Intervén ahora» dice «Pronto pago: el descuento se pierde mañana» | |
| 10 | En esa ficha pulsa «El pago se programa en el 360» | La tarjeta «Sistema 360» dice «Programar pago» y pide el folio. Sin folio, la ficha no se completa (H03.2) | |
| 11 | Escribe un folio inventado y pulsa «Guardar folio y completar» | La ficha queda «Completada». La tarjeta «Pronto pago» queda solo de lectura y el aviso desaparece de «Avisos» y de «Hoy» | |
| 12 | En la primera ficha pulsa «Quitar» en la tarjeta «Pronto pago» | Vuelve a «Sin descuento por pronto pago.» y ya no queda aviso programado | |
| 13 | Intenta anotar un pronto pago con una fecha de ayer (escríbela con el teclado) | «Ese día ya pasó: el descuento ya se perdió.» | |

## H03.4 Rutinas (incluye la prueba T12)

Tiempo: 10 minutos. Usa datos ficticios. Una rutina es algo que se repite: la anotas una vez y AXIOM crea el pendiente de cada fecha, con 7 días de anticipación y sin duplicar.

Así se ve la pantalla: `docs/imagenes/h03-4-rutinas.png`. El formulario: `docs/imagenes/h03-4-nueva-rutina.png`. Un pendiente creado por una rutina: `docs/imagenes/h03-4-ficha-de-rutina.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En el menú pulsa «Agenda» (o Alt + A) | Pantalla «Agenda» con la sección «Rutinas» y el texto «Todavía no tienes rutinas…» | |
| 2 | Pulsa «+ Nueva rutina» y luego «Crear rutina» sin escribir nada | «Escribe qué se repite.» | |
| 3 | Escribe «Revisar pagos de la semana», deja «Cada semana» y marca «Lun» y «Vie» | Abajo aparece «Próximas:» con las cuatro fechas que siguen (lunes y viernes) | |
| 4 | Pulsa «Crear rutina» | «Rutina creada. Se crearon … pendientes.» La tarjeta dice «Cada semana: lunes y viernes» y lista los pendientes abiertos (los de hoy a 7 días) | |
| 5 | Ve a «Pendientes» | Están esos pendientes, en «Lista», cada uno con su día | |
| 6 | Abre uno de ellos | Debajo del título: «De la rutina «Revisar pagos de la semana» · toca …». En el historial: «Creada por la rutina …» | |
| 7 | **Abrir varias veces no duplica.** Cierra AXIOM por completo (clic derecho en el icono junto al reloj, «Salir») y ábrelo de nuevo. Repítelo dos veces | En «Pendientes» sigue habiendo los mismos, ni uno más | |
| 8 | **Editar una.** Abre el pendiente del viernes y cámbiale el día planeado al jueves. Vuelve a «Agenda» | Ese pendiente ahora dice jueves. La rutina sigue diciendo «lunes y viernes» | |
| 9 | **Editar las futuras.** En la tarjeta pulsa «Editar las futuras», cambia el nombre a «Revisar pagos y anticipos», desmarca «Lun» y pulsa «Guardar para las futuras» | «Rutina actualizada. Se canceló 1 pendiente futuro que ya no toca.» El de hoy y el que moviste al jueves siguen ahí | |
| 10 | Ve a «Archivo» y abre el pendiente cancelado | Dice «La rutina cambió» | |
| 11 | Ve a «Bitácora» | Aparecen «Rutina nueva» y «Rutina editada» con el nombre anterior y el nuevo | |
| 12 | **T12.** Crea otra rutina: «Enviar reporte mensual», «Cada mes», día «31» | Dice «En los meses que no tienen día 31 toca el último día del mes.» y en «Próximas:» se ve el último día de cada mes (28 de febrero, 31 de marzo, 30 de abril…) | |
| 13 | En esa misma rutina elige «Pasa al día hábil anterior» | Las fechas que caen en domingo cambian al viernes, con la nota «(toca dom …)» | |
| 14 | **Terminar.** En la primera rutina pulsa «Terminar rutina» y luego «Sí, terminar» | «Rutina terminada.» Pasa a «1 rutina terminada» (abajo). Ya no se crean pendientes nuevos; lo de hoy y lo que tocaste se queda | |
| 15 | Deja AXIOM abierto hasta el día siguiente (o revísalo mañana) | Nació solo el pendiente del día nuevo que entró en los 7 días; no hay repetidos | |

## H03.5 Agenda y capacidad (incluye las pruebas T03 y T17)

Tiempo: 12 minutos. Usa datos ficticios. La Agenda muestra el día con sus bloques (juntas, ratos de trabajo, tiempo ocupado) y te dice cuánto cabe. AXIOM nunca mueve nada solo: avisa y tú decides.

Así se ve: `docs/imagenes/h03-5-agenda.png`. Con dos juntas encimadas: `docs/imagenes/h03-5-juntas-encimadas.png`. Dar horario a un pendiente: `docs/imagenes/h03-5-dar-horario.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Crea 3 pendientes para hoy (captura, pásalos a «Lista» con día de hoy) y en cada ficha escribe «120» en «Duración (min)» | Los tres en «Pendientes», planeados hoy | |
| 2 | Abre «Agenda» (Alt + A) | Arriba: «Agenda · (el día de hoy)» y la semana en siete botones. A la derecha, «Capacidad»: «Jornada útil 480 min», «Ocupado 0 · Reserva 60», «Disponible 420 min», «Planeado 360 min, todavía sin horario.» y «Te quedan 60 min libres.» | |
| 3 | Pulsa «+ Bloque», deja «Reunión», y pulsa «Guardar bloque» sin título | «Escribe de qué es el bloque.» | |
| 4 | Título «Junta de Compras», de 10:00 a 11:30, «Guardar bloque» | «Bloque guardado.» La junta aparece dibujada en su hora. «Ocupado 90 · Reserva 60» | |
| 5 | **T17.** Otro bloque: «Junta con Finanzas», de 11:00 a 12:00 | Las dos juntas quedan lado a lado con la marca «Se encima». «Ocupado 120 · Reserva 60», «Disponible 300 min», en rojo «Te pasas por 60 min. AXIOM no mueve nada: tú decides.» y una sugerencia: «P-… puede moverse: no tiene fecha límite.» | |
| 6 | Ve a «Pendientes» | Los tres pendientes siguen planeados hoy: nada se movió solo | |
| 7 | En «Agenda», abajo, en «Planeado sin horario», pulsa «Dar horario» en el primero | El formulario ya trae el pendiente, «Trabajo» y el primer hueco donde cabe (después de las juntas), con «Dura 120 min.» | |
| 8 | Pulsa «Guardar bloque» | El pendiente aparece como bloque azul con su número. «Planeado 360 min: 120 con horario y 240 sin lugar.» | |
| 9 | En otro de los pendientes sin horario pulsa «Otro día», deja mañana y pulsa «Pasar» | «P-… pasó a (mañana). Su promesa y su límite no cambiaron.» Ya no dice que te pasas | |
| 10 | Pulsa «›» (día siguiente) y luego «Hoy» | Mañana muestra ese pendiente sin horario; «Hoy» regresa | |
| 11 | **T03.** Abre un pendiente con horario de hoy, ponle fecha límite (por ejemplo el viernes a las 13:00) y un recordatorio para el miércoles | La ficha muestra su límite, su recordatorio y «En la agenda: hoy, …» | |
| 12 | En «Agenda», en ese bloque pulsa «Mover», cambia el día al miércoles y «Guardar cambio» | «Bloque movido. P-… ahora está planeada para miércoles …» | |
| 13 | Abre la ficha | Solo cambió el día planeado. El límite y el recordatorio están igual. En el historial: «Bloque movido» con el día de antes y el de ahora | |
| 14 | Mueve ese bloque a un día posterior al límite (por ejemplo el sábado) | Se guarda y avisa en ámbar: «Ojo: ese horario ya pasa del límite de la ficha. El límite no cambió.» | |
| 15 | Ve a ese día con el botón de la semana; en el bloque pulsa «Quitar» y luego «Sí, quitar» | En sábado dice «Este día no trabajas: no hay jornada.» Después: «Bloque quitado. Lo demás quedó igual.» | |
| 16 | Toca con el ratón una hora libre de la línea del día | Se abre «Nuevo bloque» con esa hora | |
| 17 | «Configuración» › «Jornada»: cambia «Comida (minutos)» a 30 y guarda | «Jornada útil: 510 minutos» y, debajo, cuánto te queda para planear. En «Agenda»: «Jornada útil 510 min» | |
| 18 | «Bitácora» | Aparecen «Bloque en la agenda», «Bloque movido» y «Bloque quitado de la agenda» | |

## H03.6 Tres resultados del día

Tiempo: 8 minutos. Usa datos ficticios. En «Hoy» eliges hasta tres pendientes que hoy sí deben quedar hechos. Elegirlos no cambia la ficha: solo los pone al frente.

Así se ve: `docs/imagenes/h03-6-tres-resultados.png`. Al elegir: `docs/imagenes/h03-6-elegir-resultado.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Ten 4 pendientes en «Lista» (3 planeados hoy y 1 para mañana) y uno sin clasificar en la Bandeja | — | |
| 2 | Abre «Hoy» | La sección «Tus tres resultados» con tres lugares numerados. Solo el 1 dice «Elegir resultado» en azul; los otros dos están apagados | |
| 3 | Pulsa «Elegir resultado» | «Elige tu resultado 1» con los pendientes en grupos: «Planeado para hoy» y «Otros pendientes». El de la Bandeja no aparece | |
| 4 | Elige uno | «P-… es resultado de hoy.» Queda en el lugar 1 con sus minutos | |
| 5 | Elige el 2 y el 3 de la misma forma | Arriba a la derecha: «0 de 3 logrados». Ya no hay «Elegir resultado»: son máximo tres | |
| 6 | En el tercero pulsa la flecha hacia arriba dos veces | «Orden guardado.» y ese pendiente queda en el lugar 1 | |
| 7 | En el segundo pulsa «Cambiar» y elige otro pendiente | «Cambia tu resultado 2 por otro»; al elegir, el lugar 2 muestra el nuevo | |
| 8 | En el primero pulsa «Quitar» | «P-… ya no es resultado de hoy. La ficha quedó igual.» El lugar 3 vuelve a decir «Elegir resultado» | |
| 9 | Toca el nombre de un resultado para abrir su ficha | Bajo el título: «Es tu resultado … de hoy.» Su día planeado y su estado no cambiaron | |
| 10 | Completa esa ficha y vuelve a «Hoy» | El resultado sigue en su lugar, tachado, con palomita verde y «Logrado». Arriba: «1 de 2 logrados» | |
| 11 | En «Agenda» crea para hoy una reunión dentro de más de una hora (por ejemplo «Junta con Finanzas») y vuelve a «Hoy» | Debajo de los resultados aparece «Después» con la hora y «Reunión: Junta con Finanzas». En «Lo que viene» (arriba) también sale, con cuánto falta | |
| 12 | Mira la burbuja flotante | Dice «Agenda · Reunión», el nombre de la junta y cuánto falta. No tiene «Hecho» ni «+1 h» | |
| 13 | Toca el nombre de la junta en la burbuja | Se abre AXIOM en «Agenda» | |
| 14 | Deja pasar el tiempo hasta que falte 1 hora (o crea la junta a 1 h 2 min y espera 2 minutos) | La burbuja avisa «Falta 1 hora» con «Reunión · Junta con Finanzas». No sale aviso de Windows: la burbuja solo recuerda | |
| 15 | En «Hoy», en «Después», pulsa «Ver agenda» | Abre «Agenda» en el día de hoy | |
| 16 | «Bitácora» › «Cambios» | Un renglón «Resultados del día» por cada cambio, con «Antes: …» y «Ahora: …» | |
| 17 | Al día siguiente abre «Hoy» | Los tres lugares vuelven a empezar vacíos. Los pendientes de ayer que sigan abiertos se ofrecen en «De días anteriores» | |

## H03.7 Cierre del día

Tiempo: 8 minutos. Usa datos ficticios. Al final de la jornada decides qué hacer con cada pendiente que quedó abierto. Nada cambia de fecha si tú no lo decides, y nada se aplica hasta que pulsas «Terminar cierre».

Así se ve: `docs/imagenes/h03-7-cierre-del-dia.png`. Con el día cerrado: `docs/imagenes/h03-7-dia-cerrado.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Ten 4 pendientes en «Lista» planeados para hoy, 1 planeado para un día anterior, 1 sin clasificar en la Bandeja y una persona guardada (por ejemplo «Carlos»). Completa uno de los de hoy | — | |
| 2 | Abre «Hoy» y baja a «Tus tres resultados» | En «Después», al final, la hora en que termina tu jornada y «Cierre del día». Debajo, el botón «Cerrar día» y «5 pendientes por decidir» | |
| 3 | Pulsa «Cerrar día» | «Cerrar (día de hoy) · 0 de 5 decididas», «Hoy completaste 1 pendiente.» y una fila por pendiente abierto. «Terminar cierre» está apagado y dice «Faltan 5 decisiones.» | |
| 4 | Mira el orden y los botones de cada fila | Primero lo de hoy, luego lo de días anteriores («De días anteriores · plan: …») y al final lo de la Bandeja («En Bandeja, sin clasificar», sin el botón «Reprogramar») | |
| 5 | En una fila pulsa «Completar» | A un lado del nombre: «Completada» y «Cambiar». Arriba: «1 de 5 decididas». Si abres esa ficha, todavía está en «Lista»: aún no se aplicó nada | |
| 6 | En otra pulsa «Reprogramar», deja la fecha de hoy y pulsa «Guardar decisión» | En rojo: «Elige un día posterior al que estás cerrando.» | |
| 7 | Elige mañana y guarda | «Reprogramada: (día de mañana)» | |
| 8 | En otra pulsa «Delegar» y guarda sin elegir persona | En rojo: «Elige a quién se lo pides.» | |
| 9 | Elige a Carlos, escribe qué le pides y guarda | «Delegada a Carlos» | |
| 10 | Cierra AXIOM por completo (menú del icono junto al reloj › «Salir») y vuelve a abrirlo | En «Hoy»: «Llevas 3 de 5 decisiones del cierre.» Al pulsar «Cerrar día» siguen ahí las tres decisiones | |
| 11 | En otra fila pulsa «Cancelar», escribe el motivo y guarda. Luego pulsa «Dejar visible lo que falta (1)» | «5 de 5 decididas» y «Todo tiene decisión. Al terminar se aplican todas juntas.» «Terminar cierre» se enciende | |
| 12 | Pulsa «Terminar cierre» | «Día cerrado · (día de hoy)» con el resumen: «Hecho», «Movido», «Delegado», «Cancelado» y «Queda abierto», cada uno con sus pendientes | |
| 13 | Abre las fichas | La completada está en «Archivo»; la reprogramada tiene el día nuevo; la delegada está «En espera» con su fecha para volver a preguntar; la cancelada está cancelada; la que dejaste visible sigue igual, con su misma fecha | |
| 14 | Vuelve a «Hoy» | «Día cerrado hoy (hora).» y «Ver resumen». Ya no hay botón «Cerrar día» | |
| 15 | «Bitácora» › «Cambios» | Un renglón «Cierre del día» con «Hecho … · Movido … · Delegado … · Cancelado … · Queda abierto …» | |
| 16 | Otro día, 15 minutos antes de terminar tu jornada, mira la burbuja flotante | Su botón de abajo cambia a «Cerrar día · (cuántos faltan)». Al tocarlo se abre AXIOM en el cierre. No sale aviso de Windows | |
| 17 | Otro día, liga un pendiente al 360 («Autorizar compra») sin anotar folio, decide «Completar» en el cierre y pulsa «Terminar cierre» | En rojo: «P-…: Anota el folio o la referencia del 360.» y «No se aplicó ninguna decisión. Corrige esa y vuelve a terminar.» Ninguna ficha cambió | |
| 18 | No cierres un día y abre AXIOM al día siguiente | Lo que quedó abierto sigue a la vista en «De días anteriores» con su fecha y su límite de siempre. No hay copias | |

## H03.8 Crédito 70 % (incluye la prueba T31)

Tiempo: 8 minutos. Usa los datos ficticios del documento. Aquí anotas, mes por mes, cuánto se compró y cuánto fue a crédito. AXIOM calcula el avance y qué tanto de lo que falta debe ser a crédito para llegar a la meta. Corregir un mes no borra nada: guarda otra versión.

Así se ve: `docs/imagenes/h03-8-credito.png`. Al corregir un mes: `docs/imagenes/h03-8-corregir-mes.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En el menú pulsa «Crédito» (o Alt + C) | «Compras a crédito (año) · sin mediciones». Avance: «Sin datos». Meta del año: «70.0%». Una franja pide el estimado de compras del año | |
| 2 | En «Meta de (año)» escribe objetivo 0 y pulsa «Guardar meta» | En rojo: «El objetivo va de 0.01% a 100%.» | |
| 3 | Escribe objetivo 70 y compras estimadas 4,000,000. Guarda | «Meta de (año) guardada.» y en «Meta del año»: «Supone compras de $4,000,000» | |
| 4 | En «Registrar un mes» elige Enero, total 300,000, a crédito 350,000, y escribe de dónde salen los números. Guarda | En rojo: «Lo comprado a crédito no puede ser mayor que el total.» | |
| 5 | Cambia «A crédito» a 90,000 | Debajo: «De ese mes, el 30.0% fue a crédito.» | |
| 6 | Guarda | «Enero quedó registrado.» y la forma pasa sola a Febrero | |
| 7 | Registra Febrero con 300,000 y 100,000 (a propósito mal) y Marzo con 400,000 y 210,000 | El título dice «al cierre de marzo». Aparecen la gráfica «Mes por mes» y la tabla | |
| 8 | En la fila de Febrero pulsa «Corregir» | La forma dice «Corregir febrero», trae 300,000 y 100,000, y avisa: «Se guardará como versión 2; la anterior se conserva.» | |
| 9 | Cambia «A crédito» a 120,000 y guarda | «Febrero corregido. Es la versión 2; la anterior se conserva.» En la tabla, Febrero lleva la marca «Versión 2» | |
| 10 | **T31.** Mira las tres cifras grandes | Avance **42.0%**, Meta del año **70.0%**, Ritmo necesario **79.3%**. Debajo: «De lo que falta por comprar, el 79.3% debe ser a crédito. Supone compras de $4,000,000 en el año.» | |
| 11 | Revisa la tabla | Enero 30.0% y 30.0%; Febrero 40.0% y 35.0%; Marzo 52.5% y 42.0% (columnas «% del mes» y «Acumulado») | |
| 12 | En Febrero pulsa «Ver 2 versiones» | Dos renglones: «Versión 2 · vigente» y «Versión 1 · anterior» (con $100,000 tachado), cada uno con su fecha y su fuente | |
| 13 | Pasa el ratón sobre marzo en la gráfica (o llega con la tecla Tab) | Un recuadro: «Marzo (año)», acumulado 42.0%, del mes 52.5%, total $400,000 y a crédito $210,000. La raya punteada dice «Meta 70.0%» | |
| 14 | Corrige Marzo sin cambiar nada y guarda | «Marzo ya tenía esos números. No se guardó otra versión.» | |
| 15 | Cambia las compras estimadas a 900,000 y guarda la meta | Franja: «Las compras reales ($1,000,000) ya superan lo estimado ($900,000). Actualiza el estimado del año.» Regresa el estimado a 4,000,000 | |
| 16 | Con las flechas de arriba a la derecha ve al año siguiente | «Ese año todavía no empieza: no hay meses que registrar.» Regresa al año actual | |
| 17 | «Bitácora» › «Cambios» | Renglones «Compras a crédito» por cada mes, la corrección con «Antes: …» y «Ahora: …», y «Meta de crédito» por cada cambio de meta | |
| 18 | En «Configuración» cambia al tema oscuro y vuelve a «Crédito» | La gráfica se sigue leyendo: columnas naranjas, línea azul y la raya de la meta | |

## H03.9 Filtros y vistas guardadas

Tiempo: 7 minutos. Usa datos ficticios. En «Pendientes» y en «Archivo» puedes quedarte solo con lo que te interesa: por proveedor, por lo que vende, por taller, estado, etapa, persona, fecha o tarea del 360. Lo que estés filtrando siempre se dice arriba, en una franja azul. Un filtro que uses seguido se guarda con nombre («vista») para volver a él de un toque. Filtrar no cambia ninguna ficha.

Así se ve: `docs/imagenes/h03-9-filtros.png`. Al guardar una vista: `docs/imagenes/h03-9-guardar-vista.png`.

Antes de empezar necesitas al menos dos proveedores con pendientes (por ejemplo «Frenos Prueba» y «Llantas Muestra»), uno de ellos con algo pedido a una persona (queda «En espera»).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre «Pendientes» | Arriba de la lista, una fila de casillas: Proveedor, Qué vende, Taller, Estado, Etapa, Persona, Fecha planeada y Tarea del 360 (solo aparecen las que tienen algo que elegir) | |
| 2 | Abre la casilla «Proveedor» | Solo los proveedores que tienen pendientes; uno sin pendientes no aparece | |
| 3 | Elige «Frenos Prueba» | Franja azul: «Estás viendo solo: Proveedor: Frenos Prueba», la cuenta (por ejemplo «2 de 4») y «Quitar filtros». La lista muestra solo esas fichas | |
| 4 | En «Estado» elige «En espera» | La franja suma «Estado: En espera» y la cuenta baja | |
| 5 | Abre una de las fichas y pulsa «← Volver» | El filtro sigue puesto y la franja sigue ahí | |
| 6 | Ve a «Hoy» y regresa a «Pendientes» | Lo mismo: el filtro sigue puesto y a la vista | |
| 7 | Pulsa «Guardar como vista» y, sin escribir nada, «Guardar» | En rojo: «Ponle un nombre a la vista.» | |
| 8 | Escribe «Frenos en espera» y pulsa Enter | Arriba aparece «Mis vistas: Frenos en espera», marcado en azul, y la franja dice «Vista «Frenos en espera»» | |
| 9 | Pulsa la × de «Estado» en la franja | Se quita solo ese filtro; el botón de la vista deja de estar marcado | |
| 10 | Pulsa «Quitar filtros» | Vuelven todas las fichas y la franja azul desaparece | |
| 11 | Pulsa el botón «Frenos en espera» | De un toque vuelve el filtro completo | |
| 12 | Quita los filtros, elige «Estado: En espera», «Guardar como vista» y nómbrala «frenos EN ESPERA» | En rojo: «Ya tienes una vista con ese nombre en esta lista.» Cancela | |
| 13 | En «Fecha planeada» elige «Atrasadas» | Solo lo que tenía fecha anterior a hoy | |
| 14 | Elige dos filtros que no coincidan (un proveedor y una persona de otro) | «Ninguna ficha pasa este filtro.» y la franja sigue ahí con «0 de …» para quitarlo | |
| 15 | Si tienes una tarea del 360 hecha sin folio: pulsa «360 sin folio · 1» | Es un filtro más: la franja dice «Tarea del 360: Hecha, sin folio» | |
| 16 | Abre «Archivo» | Tiene sus propias casillas: la fecha se llama «Se cerró» (Hoy, Últimos 7 días, Últimos 30 días) y no aparecen las vistas de Pendientes | |
| 17 | Cierra AXIOM por completo y ábrelo otra vez. Ve a «Pendientes» | La vista «Frenos en espera» sigue ahí; la lista empieza sin filtro | |
| 18 | Pulsa la × junto a la vista y luego «Sí, quitar» | La vista desaparece. Las fichas siguen igual | |
| 19 | «Bitácora» › «Cambios» | Renglones «Vista guardada»: «Guardaste la vista «Frenos en espera» en Pendientes» con su filtro, y «Quitaste la vista…» | |

## H03.10 Preparar el piloto

Tiempo: 8 minutos. Usa datos ficticios. La pantalla «Piloto» junta tres cosas: la lista de lo que hace falta antes de usar datos reales, las diez jornadas de prueba y las seis medidas con su meta. La guía completa está en `docs/PILOTO.md` y la guía de uso de una página en `docs/GUIA-DE-USO.md`.

Así se ve: `docs/imagenes/h03-10-piloto.png`. Al anotar una jornada: `docs/imagenes/h03-10-jornada.png`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Pulsa `Alt + P` (o «Piloto», al final del menú) | Título «Piloto de diez jornadas» y la tarjeta «Antes de usar datos reales» con siete casillas sin marcar y, en ámbar, «Faltan los 7 puntos. Mientras tanto, usa solo datos ficticios.» | |
| 2 | Marca «El disco está cifrado y la sesión pide contraseña» | La franja dice «Faltan 6 puntos…» y bajo la casilla aparece «Lo marcaste hoy…» con la hora | |
| 3 | Abre «Qué sí y qué nunca se guarda en AXIOM» | Dos listas: «Sí, con autorización» y «Nunca» (cuentas, contraseñas, identificaciones, facturas completas) | |
| 4 | En «Las diez jornadas» deja el día de hoy y pulsa «Empezar piloto» | Diez cuadros numerados con su fecha, sin sábados ni domingos. El de hoy tiene borde azul; los que no han llegado se ven apagados | |
| 5 | Pulsa `Ctrl + Alt + A`, escribe «Prueba de captura» y Enter | Al volver a «Piloto», el cuadro de hoy está en verde con ✓ y dice «1 captura». En «Lo que se mide», «Tiempo de captura» muestra unos segundos y «Cumple» | |
| 6 | Toca el cuadro de hoy | Se abre «Jornada 1 · (fecha)» con lo que AXIOM midió y dos campos | |
| 7 | Escribe «mucho» en los minutos y pulsa «Guardar» | En rojo: «Escribe los minutos con un número entero, de 0 a 600.» | |
| 8 | Escribe 4, en la nota «La Bandeja tenía mucho» y «Guardar» | El cuadro de hoy dice «1 captura · 4 min» y «Revisión de la mañana» muestra «4 min» | |
| 9 | Mira las seis medidas | Cada una dice su meta, cómo se mide y cómo va. Omitidos, duplicados y perdidas en 0 | |
| 10 | Toca un cuadro apagado (un día que no ha llegado) | No hace nada | |
| 11 | Pulsa «Cambiar el inicio», elige una fecha de hace seis meses y «Guardar» | En rojo: «Elige un día de inicio cercano: no más de un mes atrás ni dos meses adelante.» Pulsa «Cancelar» | |
| 12 | Abre «Guía de uso en una página» | Los seis momentos del día, de «Al abrir la PC» a «15 minutos antes de salir» | |
| 13 | «Bitácora» › «Cambios» | Renglones «Piloto»: «Marcaste como listo: …», «El piloto empieza el …» y «Anotaste la jornada del …» con «Revisión de la mañana: 4 min» | |
| 14 | Abre la ficha «Prueba de captura» y mira su historial | El renglón de captura dice «Capturada en … segundos» | |
| 15 | Cierra AXIOM por completo y ábrelo otra vez. Ve a «Piloto» | Todo sigue: la casilla marcada, las diez jornadas y lo anotado | |

Lo que esta sección no puede probar por ti: los siete puntos de la lista son cosas que haces fuera de AXIOM (autorización, cifrado del disco, respaldo en otro lugar). AXIOM solo guarda que tú los diste por hechos.

## Auditoría de F03: lo que se corrigió

Tiempo: 12 minutos. Usa datos ficticios. Son las correcciones que salieron de la revisión independiente de la fase F03. Cada bloque se puede probar por separado.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Captura «Prueba de cierre uno» y «Prueba de cierre dos», clasifícalas a «Lista» con plan para hoy. En «Hoy» pulsa «Cerrar el día» | «Cerrar (hoy) · 0 de 2 decididas» | |
| 2 | En la primera pulsa «Dejar visible». No termines el cierre. Cierra AXIOM por completo | — | |
| 3 | Al día siguiente (o cambia la fecha de la PC al día siguiente y abre AXIOM), entra a «Cerrar el día» | En ámbar: «El cierre del (día anterior) quedó a medias: 1 decisión guardada.» y el botón «Terminar ese cierre» | |
| 4 | Pulsa «Terminar ese cierre» | El título cambia al día anterior, dice «Estás cerrando un día anterior: …» y la primera ficha sigue con «Queda visible» | |
| 5 | En la segunda pulsa «Reprogramar» | La fecha propuesta es **hoy**, no un día que ya pasó | |
| 6 | Guarda y pulsa «Terminar cierre» | «Día cerrado · (día anterior)». Con «Ir al cierre de hoy» regresas y ya no aparece el aviso ámbar | |
| 7 | En «Hoy» elige un resultado del día, cierra el día de hoy y luego intenta cambiar el resultado | En rojo: «Ese día ya se cerró: sus resultados quedaron guardados en el cierre.» | |
| 8 | En «Agenda» › «Rutinas» crea «Corte semanal», cada semana, el día de la semana de pasado mañana, «Pasa al día hábil siguiente» | Aparece su pendiente planeado para pasado mañana | |
| 9 | En «Configuración» › «Jornada» marca pasado mañana como día inhábil y guarda | El pendiente «Corte semanal» ahora está planeado para el siguiente día de trabajo, y en su historial hay un renglón con el cambio de día | |
| 10 | Quita ese día inhábil y guarda | El pendiente regresa a pasado mañana | |
| 11 | Crea una tarea de 120 minutos planeada para hoy. En «Agenda» dale un bloque de 1 hora hoy y otro de 1 hora el viernes | Hoy **no** dice «60 min sin lugar»: las dos horas ya tienen horario | |
| 12 | En «Crédito» registra un mes con compras 1,000,000.00 y a crédito 429,490.00 | El porcentaje del mes dice **42.9 %** (antes decía 43.0 %) | |
| 13 | En «Piloto», borra la fecha de «Primer día del piloto» y pulsa «Empezar piloto» | En rojo: «Elige el día en que empiezas.» | |
| 14 | Elige el lunes de la próxima semana y «Empezar piloto» | El resumen de arriba dice «Empieza el (lunes)», no «Jornada 0 de 10» | |

Lo que no se puede ver a mano: que un seguimiento que se te pasó un día siga contando aunque lo pospongas al día siguiente, y que pedir lo mismo a dos personas a la misma hora no cuente como «aviso duplicado». Eso lo comprueban las pruebas automáticas PL11 y PL12.

## H04.2 Objetivos

Tiempo: 9 minutos. Usa datos ficticios. Es la primera pantalla de la fase F04: entra con «Plan» en el menú o con Alt + O.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Pulsa Alt + O | Título «Plan · Objetivos». Si no hay objetivos: «Todavía no hay objetivos. Empieza con una de las tres metas de 2027:» y tres tarjetas | |
| 2 | En la tarjeta «70 % de compras a crédito en (año)» pulsa «Usar esta» | La forma ya viene llena, con «Se toma de Crédito» elegido. No pide meta ni valores | |
| 3 | Pulsa «Guardar objetivo» | «Objetivo guardado.» y una tarjeta con anillo. Si no has anotado compras en «Crédito», dice «Sin datos» | |
| 4 | Ve a «Crédito» y registra un mes: compras 300,000 y a crédito 90,000, con su fuente. Regresa a «Plan» | La tarjeta ya dice **30.0%** y «Dato de (mes)». No tuviste que escribirlo otra vez | |
| 5 | Pulsa la tarjeta | Tres cifras: «Partida», «Hoy» y «Meta» (70.0%), una barra y, debajo, «De dónde sale el número» con la tabla de meses que anotaste en «Crédito» | |
| 6 | Pulsa «Cambiar», escribe 30 en «Punto de partida (opcional)» y «Guardar cambios» | «Cambios guardados.» «Partida» dice 30.0% y en «Historial» aparece «Partida: sin dato → 30.0%» | |
| 7 | Pulsa «Ir a Crédito», cambia el objetivo del año a 80 y guarda. Regresa a «Plan» | La tarjeta dice «meta 80.0%»: la meta se cambia en «Crédito», no aquí. (Regrésala a 70 al terminar) | |
| 8 | «+ Nuevo objetivo». Nombre «Buenas negociaciones», qué se mide «Contratos firmados», deja «Se anota a mano» y «Cantidad». Pulsa «Guardar objetivo» sin meta | En rojo: «Escribe la meta: a qué número hay que llegar.» | |
| 9 | Escribe 12 en «Meta» y guarda | Otra tarjeta, «Sin datos», «Se anota a mano» | |
| 10 | «+ Nuevo objetivo» con el mismo nombre en MAYÚSCULAS, cualquier meta, y guarda | En rojo: «Ya tienes un objetivo con ese nombre.» Pulsa «Cancelar» | |
| 11 | Abre «Buenas negociaciones». En «Anotar cómo va» escribe 3 y una nota. Pulsa «Anotar» | «Valor anotado.» «Hoy» dice 3 y «25.0% del camino». «Meta» dice «Falta: 9» | |
| 12 | Escribe 4 con el mismo día y pulsa «Anotar» | «Corregido. El valor anterior quedó en la lista.» En «Valores anotados» el 4 dice «vale» y el 3 queda tachado con «corregido» | |
| 13 | Pulsa «Cambiar», pon la meta en 8 y guarda | «Hoy» dice «50.0% del camino». En «Historial»: «Meta: 12 → 8» | |
| 14 | Pulsa «Archivar» | «Objetivo archivado. Sigue en «Ver archivados».» Ya no hay botón «Cambiar» ni forma para anotar | |
| 15 | «Volver a los objetivos» › «Ver archivados · 1 objetivo archivado» › abre el objetivo › «Regresar a los objetivos» | «El objetivo regresó a la lista.» con sus dos valores anotados | |
| 16 | Cierra AXIOM por completo y ábrelo otra vez. Alt + O | Los dos objetivos siguen, con los mismos números | |
| 17 | «Bitácora» › «Plan» | Renglones «Creaste el objetivo…», «Cambiaste el objetivo…», «Archivaste…», «Regresaste…» y «…: 4 al (día)» | |

Lo que esta historia todavía no hace (llega con las siguientes): hitos con peso (H04.3), proyectos con sus fichas (H04.4), decisiones (H04.5) y el resumen semanal (H04.6). Un objetivo «Avanza por hitos» se puede crear, pero se queda en «Sin datos» hasta H04.3.

## H04.3 Hitos con peso

Tiempo: 8 minutos. Usa datos ficticios. Los hitos son los pasos de un objetivo; cada uno pesa una parte del 100 %.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Alt + O › «+ Nuevo objetivo». Nombre «Contrato marco de prueba», qué se mide «Pasos cumplidos», elige «Avanza por hitos» y guarda | No pide unidad, partida ni meta. Aparece la tarjeta con «Sin datos» | |
| 2 | Abre el objetivo | «Hoy» dice «Define sus hitos para ver el avance.» y abajo, en «Hitos», «Todavía no hay hitos.» | |
| 3 | Pulsa «Definir hitos» › «Usar el ejemplo de cuatro pasos» | Cuatro renglones: Diagnóstico 20, Negociación 30, Firma 30, Implementación 20. A la derecha, en verde: «Suman 100 %. Listo para guardar.» | |
| 4 | Cambia el último peso a 10 | En ámbar: «Suman 90.0% · faltan 10.0%» | |
| 5 | Pulsa «Guardar hitos» | En rojo: «Los pesos de los hitos deben sumar 100 %.» No se guardó nada | |
| 6 | Pulsa «Repartir parejo» | Los cuatro pesos quedan en 25 y vuelve el texto verde | |
| 7 | Regresa los pesos a 20, 30, 30 y 20, ponle fecha al primero y pulsa «Guardar hitos» | «Hitos guardados.» «0 de 4 aceptados · 0.0%», una barra de cuatro tramos y la lista con el peso de cada uno | |
| 8 | En «Diagnóstico» pulsa «Aceptar», escribe con qué se da por cumplido y «Confirmar» | ««Diagnóstico» aceptado. El avance por hitos va en 20.0%.» El primer tramo se pone verde y «Hoy» dice **20.0%** | |
| 9 | Pulsa «Cambiar hitos» | El renglón de «Diagnóstico» dice «aceptado» y no tiene «Quitar»; los otros sí. Pulsa «Cancelar» | |
| 10 | «Volver a los objetivos» | La tarjeta dice «20.0% meta 100.0%» y «Hitos: 1 de 4» | |
| 11 | Abre el objetivo, pulsa «Quitar aceptación» en «Diagnóstico» y «Confirmar» sin escribir nada | En rojo: «Escribe el motivo.» | |
| 12 | Escribe un motivo y «Confirmar» | «Se quitó la aceptación de «Diagnóstico». El avance por hitos va en 0.0%.» | |
| 13 | Mira «Historial» | «Definiste los hitos de…», «Aceptaste el hito «Diagnóstico»…» con «Avance por hitos: 0.0% → 20.0%», y «Quitaste la aceptación…» con su motivo | |
| 14 | Abre el objetivo de crédito (o uno que se anota a mano), define ahí dos hitos de 50 y acepta uno | Su número de «Hoy» **no cambia**; en «Hitos» dice «1 de 2 aceptados · 50.0%» | |
| 15 | Cierra AXIOM por completo y ábrelo otra vez. Alt + O | Todo sigue igual | |

Si un hito tiene fecha, ya pasó y no está aceptado, dice «Atrasado» en rojo y su tramo de la barra se marca en rojo.

## H04.4 Proyectos, con lista y tablero de sus fichas

Tiempo: 10 minutos. Usa datos ficticios. Necesitas un objetivo con hitos (el de «H04.3») y tres fichas capturadas (Ctrl + Alt + A, tres veces).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Alt + O. Arriba, pulsa la pestaña «Proyectos» | «Plan · Proyectos» y «Todavía no hay proyectos…» | |
| 2 | «+ Nuevo proyecto» › «Guardar proyecto» sin escribir nada | En rojo: «Escribe el nombre del proyecto.» | |
| 3 | Nombre «Crédito con proveedor de prueba», «Empieza» 1 de julio y «Termina» 30 de junio. Guarda | En rojo: «El último día no puede ser antes del primero.» | |
| 4 | Corrige «Empieza», elige tu objetivo en «Objetivo al que sirve» y guarda | «Proyecto guardado.» Aparece su tarjeta con «Sin fichas todavía» | |
| 5 | Abre una de tus fichas (Ctrl + K y parte de su texto). Baja a «Pertenece a» | «Todavía no pertenece a nada del plan.» y una lista para elegir | |
| 6 | Elige el proyecto y pulsa «Vincular». Luego elige un hito y «Vincular». Luego el objetivo y «Vincular» | Cada vez: «Vinculada a «…».» Quedan tres renglones: Proyecto, Hito y Objetivo | |
| 7 | Vincula las otras dos fichas solo al proyecto | — | |
| 8 | En «Pertenece a», pulsa el nombre del proyecto | Se abre el proyecto: «3 fichas · 0 completadas · 3 abiertas» y las tres en lista | |
| 9 | Pulsa «Tablero» | Seis columnas: Por hacer, En curso, En espera, Bloqueadas, Por validar, Cerradas. Las tres fichas en «Por hacer» | |
| 10 | Abre una ficha del tablero, complétala y pulsa «← Volver» | Regresas al mismo proyecto. Esa ficha ya está en «Cerradas» y dice «33.3%» completado | |
| 11 | Pulsa el nombre del objetivo en «Sirve al objetivo» | En «Fichas que trabajan para este objetivo»: **3 fichas** (no 5): la que ligaste tres veces sale una sola vez y dice «Llega por: Proyecto… · Hito… · Objetivo…» | |
| 12 | Regresa al proyecto. «Pausar» › «Pausar» sin escribir | En rojo: «Escribe el motivo.» | |
| 13 | Escribe un motivo y confirma. Luego «Reanudar» | «Proyecto en pausa.» y después «El proyecto está activo otra vez.» | |
| 14 | «Terminar» | «Quedan 2 fichas abiertas. Terminar el proyecto no las cierra.» Confirma: «Proyecto terminado.» | |
| 15 | «Volver a los proyectos» | «No hay proyectos abiertos.» y un enlace «Ver terminados y cancelados · 1» | |
| 16 | Abre una de las dos fichas que seguían abiertas | Sigue como estaba (terminar el proyecto no la tocó). Su historial dice «Se vinculó al proyecto…» | |
| 17 | Cierra AXIOM por completo y ábrelo otra vez | Todo sigue igual | |

## H04.5 Decisiones con fecha de evaluación

Tiempo: 10 minutos. Usa datos ficticios. Necesitas una ficha capturada (Ctrl + Alt + A) con un problema inventado, por ejemplo «El proveedor de prueba pide pago de contado».

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre esa ficha (Ctrl + K y parte de su texto). Baja a «Decisiones» y pulsa «+ Registrar una decisión sobre esta ficha» | Se abre «Plan · Decisiones» con la forma «Nueva decisión» y una franja verde: «Nace en la ficha P-… · …» | |
| 2 | Pulsa «Guardar decisión» sin escribir nada | En rojo: «Elige el día para evaluar cómo salió.» | |
| 3 | En «Día para evaluar cómo salió» pon el día de **hoy** y guarda | En rojo: lo que falta escribir (problema, decisión y por qué) | |
| 4 | Escribe el problema, qué decidiste y por qué. Guarda | En rojo: «El día de evaluar debe ser después del día en que se decidió.» | |
| 5 | Cambia el día de evaluar a **mañana** y guarda | «Decisión D-001 guardada. La ficha P-… te recordará evaluarla.» Aparece su tarjeta: «Toca pronto · Toca mañana» | |
| 6 | Pulsa la tarjeta. Abajo, en «La recuerda la ficha», pulsa el folio | Una ficha nueva en estado «Lista»: «Evaluar la decisión D-001: …». Arriba, una franja ámbar: «Esta ficha recuerda evaluar la decisión D-001.» | |
| 7 | Alt + A (Agenda) y avanza al día de mañana | La ficha-recordatorio «Evaluar la decisión D-001…» está entre lo planeado para ese día | |
| 8 | Regresa a la decisión (Alt + O › «Decisiones» › su tarjeta). Pulsa «Cambiar», mueve el día de evaluar una semana y guarda | «Cambios guardados.» El historial dice «Se evalúa el: … → …» y la ficha-recordatorio cambió de día | |
| 9 | Pulsa «Evaluar ahora» y luego «Guardar evaluación» sin elegir | En rojo: «Elige cómo salió.» | |
| 10 | Elige «Funcionó a medias» y guarda sin escribir | En rojo: «Escribe qué aprendiste.» | |
| 11 | Escribe qué aprendiste y guarda | «Evaluación guardada. Su recordatorio quedó completado.» Ya no hay botones «Cambiar» ni «Evaluar ahora» | |
| 12 | Mira «La recuerda la ficha» | El folio con «Completada» | |
| 13 | «Volver a las decisiones» | «No hay decisiones por evaluar.» y un enlace «Ver las ya evaluadas · 1 decisión» | |
| 14 | Abre la ficha del paso 1 | En «Decisiones»: «D-001 · …». Su historial dice «Registraste la decisión D-001…» y «Evaluaste la decisión D-001: Funcionó a medias» | |
| 15 | **Aviso en la PC** (solo se puede probar esperando): registra otra decisión con evaluación para mañana y deja AXIOM abierto o en la bandeja. Mañana, a la hora en que empieza tu jornada (09:00 si no la cambiaste) | Llega el aviso de Windows de esa ficha. En «Decisiones» su tarjeta dice «Ya toca evaluarla · Toca evaluarla hoy» | |
| 16 | Cierra AXIOM por completo y ábrelo otra vez | Todo sigue igual | |

## H04.6 Resumen semanal editable

Tiempo: 10 minutos. Usa datos ficticios. Necesitas, hechas esta semana: una ficha completada, una ficha abierta con un límite que ya pasó y una ficha detenida («Algo lo impide»).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Alt + O (Plan) y pulsa la pestaña «Resumen semanal» | «Plan · Resumen semanal», «Semana del lun … al dom …» y «Esta semana todavía no tiene resumen.» El botón «Semana siguiente» está apagado | |
| 2 | Pulsa «← Semana anterior» y luego «Ir a esta semana» | Cambia la semana del título y regresa a la de hoy | |
| 3 | Pulsa «Armar el resumen» | «Resumen armado.», «Versión 1», «Armada por AXIOM» y «Datos leídos: hoy …». Cinco cifras y cuatro partes: Logros, Desvíos, Bloqueos y Decisiones que se necesitan, con tus fichas | |
| 4 | Pulsa un renglón de «Logros» | Se abre **esa** ficha. Con «← Volver» regresas al mismo resumen | |
| 5 | Pulsa «Editar». Corrige el texto de un logro, quita un renglón con ✕ y pulsa «+ Agregar renglón» en «Decisiones que se necesitan» | Aparece un renglón «a mano», vacío | |
| 6 | Pulsa «Guardar versión nueva» con ese renglón vacío | En rojo: «Hay un renglón sin texto. Escríbelo o quítalo.» | |
| 7 | Escribe el renglón, en «Abre la ficha» pon 9999 y guarda | En rojo: «El número de ficha de un renglón no existe.» | |
| 8 | Cambia 9999 por el número de una ficha tuya, escribe una «Nota de la semana» y guarda | «Cambios guardados como versión 2.», «Editada a mano» y la **misma** hora en «Datos leídos» | |
| 9 | Abre la ficha del logro que corregiste (pulsa su renglón) | La ficha dice lo de siempre: tu corrección solo vive en el resumen. Su historial no tiene nada nuevo | |
| 10 | Regresa y pulsa «Versión 1» | El resumen original, con el aviso «Estás viendo una versión anterior.» y sin botón «Editar» | |
| 11 | Pulsa «Ver la más nueva» y luego «Ver como texto» | Un cuadro con el resumen en texto simple. Pulsa «Copiar» y pégalo en el Bloc de notas: llega completo | |
| 12 | Completa la ficha detenida (ábrela, «Reanudar» y «Completar»). Regresa al resumen | El resumen sigue diciendo que está detenida: es una foto | |
| 13 | Pulsa «Volver a leer los datos» | «Resumen armado de nuevo: versión 3.» La ficha ya está en «Logros»; tu nota y tu renglón «a mano» siguen ahí | |
| 14 | Pulsa «Bitácora» en el menú de la izquierda | «Armaste el resumen de la semana…» y «Editaste el resumen de la semana… (versión 2)» | |
| 15 | Cierra AXIOM por completo y ábrelo otra vez. Plan › Resumen semanal | Las tres versiones siguen ahí | |

## Puerta de salida de F04: de la meta del 70 % a la evidencia, sin buscar

Tiempo: 10 minutos. Usa datos ficticios. La regla de esta prueba: **no uses el buscador ni Ctrl + K**. Todo se hace pulsando lo que la pantalla ofrece.

Antes de empezar, deja listo (puedes usar lo que hiciste en las secciones H04.2 a H04.5): el objetivo «70 % de compras a crédito en 2027», un proyecto que sirva a ese objetivo, una ficha completada que pertenezca al proyecto y que tenga al menos una evidencia.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Alt + O (Plan) | La tarjeta del objetivo con su avance y «meta 70.0%» | |
| 2 | Pulsa la tarjeta del objetivo | El objetivo abierto: partida, hoy y meta. Abajo, sus proyectos y sus fichas | |
| 3 | Pulsa la tarjeta del proyecto | El proyecto abierto, con la lista de sus fichas. Cada una dice cuántas evidencias tiene | |
| 4 | Pulsa la ficha que tiene evidencias | La ficha abierta. Baja a «Evidencias»: ahí está la tuya | |
| 5 | Cuenta los clics desde el paso 1 | Fueron **cuatro** (Plan, objetivo, proyecto, ficha) y no escribiste nada | |
| 6 | Pulsa «← Volver» y luego el nombre del objetivo dentro del proyecto | Regresas al proyecto y después al objetivo | |
| 7 | En el objetivo, en «Fichas», pulsa la misma ficha | Llegas a la misma evidencia por otro camino. La ficha se cuenta una sola vez aunque llegue por el proyecto y por el objetivo | |
| 8 | En la ficha, en «Pertenece a», pulsa el nombre del proyecto | Regresas al proyecto | |
| 9 | Si registraste una decisión por este objetivo: ábrela desde el objetivo y pulsa la ficha donde nació | Llegas a esa ficha | |
| 10 | Plan › «Resumen semanal» › «Armar el resumen» (o «Volver a leer los datos») y pulsa el renglón de la ficha completada en «Logros» | Se abre la ficha con su evidencia | |

## Auditoría de F04: lo que se corrigió

Tiempo: 15 minutos. Usa datos ficticios. Cada paso comprueba una corrección de `docs/AUDITORIA-F04.md`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En «Crédito» pon el estimado del año en 4,000,000 y anota enero: 100,000 comprados y 80,000 a crédito. Abre «Plan» | El objetivo de crédito dice «En curso» y «Arriba de la meta, sin asegurar». **No** dice «Logrado» | |
| 2 | Abre ese objetivo | Aviso amarillo: «Hoy vas en la meta o arriba. Se dará por lograda cuando el crédito del año ya la asegure…» | |
| 3 | Pulsa «Cambiar», pon 80 en el punto de partida y guarda | En rojo: «El punto de partida debe ser menor que la meta que está en «Crédito».» No se guarda | |
| 4 | Abre un objetivo que se anota a mano, pulsa «Cambiar», borra la meta y guarda | En rojo: «Escribe la meta: a qué número hay que llegar.» | |
| 5 | En un objetivo «por hitos» con dos hitos, liga una ficha al primero (desde la ficha, en «Pertenece a»). Regresa al objetivo, pulsa «Cambiar hitos», quita el primero, deja el otro en 100 y guarda | «Hitos guardados. La ficha del hito que quitaste quedó ligada directo al objetivo.» La ficha sigue en «Fichas» del objetivo | |
| 6 | Abre esa ficha y mira su historial | «El hito «…» se quitó de «…»: la ficha dejó de pertenecer a él» y «Quedó ligada directo al objetivo «…»» | |
| 7 | Registra una decisión. Abre su ficha-recordatorio y márcala «Algo lo impide» (con causa, responsable y fecha). Regresa a la decisión y evalúala | La decisión queda evaluada. La ficha sigue «Bloqueada» y su historial dice «La decisión D-00… ya se evaluó: esta ficha dejó de recordarla» | |
| 8 | Espera al día de evaluar (o cambia la fecha de evaluación a hoy antes de evaluarla, en otra decisión) | No llega ningún aviso de «Evaluar la decisión…» de una decisión que ya evaluaste | |
| 9 | En «Resumen semanal» pulsa «Armar el resumen» y, sin cambiar nada, «Volver a leer los datos» dos veces | «Tus datos siguen igual que en la versión 1. No hizo falta guardar otra.» Sigue habiendo una sola versión | |
| 10 | Agrega un renglón a mano, guarda, completa una ficha y pulsa «Volver a leer los datos» | Versión nueva: la ficha aparece en «Logros» y tu renglón a mano sigue ahí | |
| 11 | Cambia un proyecto de un objetivo a otro («Cambiar» en el proyecto) y abre el objetivo que lo perdió | En su historial: «Cambiaste el proyecto «…»» con el renglón «Objetivo: «el de antes» → «el nuevo»» | |

## H05.1 Indicadores por semana y mes (T18)

Tiempo: 10 minutos. Usa datos ficticios. Es la primera pantalla de la fase F05: entra con «Rendimiento» en el menú o con Alt + R.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En un AXIOM recién instalado (sin fichas), pulsa Alt + R | Título «Rendimiento · Indicadores» y seis tarjetas. **Las seis dicen «Sin datos»**. En ninguna parte aparece «0%» ni un aviso rojo (T18) | |
| 2 | Pulsa «Mes» y luego «← Mes anterior» | El mes actual y el anterior: las seis siguen en «Sin datos» | |
| 3 | Pulsa «Ir a este mes». Mira el botón «Mes siguiente →» | Está apagado: no se pueden mirar periodos que no han empezado | |
| 4 | Captura una ficha, clasifícala con siguiente acción y ponle límite para hoy. Complétala. Regresa a Rendimiento › «Semana» | «Puntualidad interna» dice «100.0%» y «1 de 1 fichas con límite». Las demás de porcentaje siguen en «Sin datos» | |
| 5 | Pulsa el botón «1 A tiempo» de esa tarjeta | Abajo se abre la lista «Puntualidad interna · A tiempo (1)» con tu ficha, su límite original y cuándo se cerró | |
| 6 | Pulsa el renglón de la ficha | Se abre la ficha. «← Volver» te regresa a la misma semana con la misma lista abierta | |
| 7 | Pulsa otra vez «1 A tiempo» | La lista se cierra | |
| 8 | Captura dos fichas más: clasifica una con su siguiente acción y deja la otra en la Bandeja. Regresa a Rendimiento | «Sin control» muestra un número (no un porcentaje), la leyenda «Foto de hoy» y «0 de 1 fichas abiertas». La de la Bandeja aparece en «Aparte · 1 Bandeja: de hoy» | |
| 9 | En cualquier tarjeta pulsa «Cómo se calcula» | Una explicación corta de qué se divide entre qué y qué va aparte | |
| 10 | Mira «Bitácora» antes y después de pasear por Rendimiento | Mirar indicadores no agrega ningún renglón al historial | |

## H05.2 Avance de proveedores por etapa y días detenidos

Tiempo: 8 minutos. Usa datos ficticios. Entra con Alt + R y pulsa la pestaña «Proveedores».

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Sin proveedores dados de alta, abre Rendimiento › «Proveedores» | Seis tarjetas, una por etapa, todas en «Sin datos» y «No hay proveedores activos.». Ningún «0%» | |
| 2 | Da de alta dos proveedores ficticios en «Proveedores». Regresa a Rendimiento › «Proveedores» | Una tabla con los dos proveedores y seis columnas. Todas las celdas dicen «Sin iniciar · hoy». Las tarjetas dicen «0.0%» y «0 de 2 ya la lograron» | |
| 3 | Pulsa la celda «Crédito» de uno de ellos | Se abre su expediente con la etapa «Crédito» ya abierta. Arriba dice «‹ Rendimiento» | |
| 4 | Marca «Detenida», escribe un motivo, guarda y pulsa «‹ Rendimiento» | Regresas a la misma pestaña. La celda dice «Detenida · hoy». La tarjeta de Crédito muestra «1 Detenida» y «Detenida desde hoy». **No tuviste que capturar nada aquí** | |
| 5 | Pulsa «1 Detenida» en la tarjeta de Crédito | Franja azul: «1 proveedor con «Crédito» en «Detenida»…» y la tabla solo con ese proveedor. «Ver todos» la regresa completa | |
| 6 | Pon una etapa en «No aplica» para los dos proveedores | La tarjeta de esa etapa dice «Sin datos» y «A ningún proveedor le aplica esta etapa.» (no 0 %) | |
| 7 | Deja pasar un día (o revisa mañana) | La celda detenida dice «hace 1 día» y la tarjeta «La que más lleva detenida: 1 día» | |
| 8 | Pasa el cursor sobre una celda | Un recuadro con la situación, los días detenida en total, los días en negociación y el motivo | |
| 9 | Da de baja un proveedor (en su expediente, quita «Activo») y regresa | Ya no aparece en la tabla; arriba dice «No se cuenta 1 proveedor dado de baja.» | |

## Menú completo en una ventana pequeña

Tiempo: 2 minutos. Es una corrección: con 16 pantallas, el menú de la izquierda ya no cabía en ventanas bajas.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Con AXIOM abierto, quita el «maximizado» y arrastra el borde de abajo hacia arriba hasta que la ventana ya no se haga más chica | El menú se aprieta (menos espacio entre renglones). Siguen a la vista «+ Capturar» y «Atajos del teclado» | |
| 2 | Busca «Piloto», la última pantalla del menú | Se ve completa, o aparece una barrita para desplazar solo el menú y llegar a ella | |
| 3 | Pulsa «Piloto» y luego «Rendimiento» | Las dos abren | |
| 4 | Maximiza la ventana | El menú regresa a su espacio normal | |

## H05.3 Registro de tiempo: iniciar, detener y corregir

Tiempo: 10 minutos. Usa datos ficticios. Entra con Alt + R y pulsa la pestaña «Tiempo».

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Rendimiento › «Tiempo» en un día sin nada anotado | «Tiempo real: Sin registro», «Planeado en la Agenda: Sin plan» (o lo que tengas en la Agenda) y «Diferencia: Sin comparación». Ningún «0 min» | |
| 2 | En «Reloj» elige «Trabajo» y un pendiente, y pulsa «Iniciar» | La tarjeta se pinta de azul: «Corriendo desde las …» y «Lleva 0 min». Abajo a la izquierda, en el menú, aparece «Reloj: 0 min · P-…» | |
| 3 | Ve a otra pantalla (por ejemplo «Hoy») y espera un minuto | El aviso «Reloj: 1 min · P-…» sigue en el menú. Al pulsarlo regresas a «Tiempo» | |
| 4 | Pulsa «Detener» | Franja verde «Reloj detenido: … min.». El tramo aparece en «Tramos del día» y el aviso del menú desaparece | |
| 5 | Pulsa «Anotar un tramo que ya pasó». Escribe de 09:00 a 10:30, «Trabajo», y guarda. Anota otro de 10:00 a 11:00, «Reunión» | Al guardar el segundo: «Se encima 30 min con otro tramo: ese rato se cuenta una sola vez.». Los dos renglones llevan la marca «Se encima» | |
| 6 | Mira las cifras de arriba y la franja ámbar | «Tiempo real» cuenta 2 h por esos dos tramos (no 2 h 30 min). La franja dice cuánto daría la suma simple y cuánto es el tiempo real | |
| 7 | Mira «El día en una línea» | Los dos tramos encimados se ven en dos renglones, uno bajo el otro. Arriba, con línea punteada, lo planeado en la Agenda | |
| 8 | Pulsa «Corregir» en la reunión, cámbiala a 10:30 – 11:00 y guarda | «Tramo corregido: ahora dura 30 min.». Las marcas «Se encima» desaparecen y la franja ámbar también | |
| 9 | Pulsa «Anular» en un tramo. Intenta confirmar sin motivo; luego escribe uno y confirma | Sin motivo el botón no deja. Con motivo: «Tramo anulado. Ya no cuenta.». Abajo aparece «1 tramo anulado (no cuenta)» con su motivo | |
| 10 | Abre el pendiente del paso 2 (pulsa su nombre en la tabla) | En su tarjeta «Tiempo»: lo estimado, lo real y el botón «Iniciar reloj». En su historial: «Reloj iniciado», «Reloj detenido» | |
| 11 | Pulsa la flecha «‹» junto a la fecha | Ves el día anterior. Aparece «Ir a hoy». La flecha «›» no deja pasar de hoy | |
| 12 | Inicia el reloj y **déjalo corriendo hasta mañana** (más de 16 horas) | Al abrir «Tiempo» ya no hay botón «Detener»: pregunta «¿A qué hora terminaste de verdad?». Escribe la hora y pulsa «Detener a esa hora» | |
| 13 | Cierra AXIOM con el reloj corriendo y vuelve a abrirlo | El reloj sigue corriendo desde la misma hora (no se reinició ni se perdió) | |

## H05.4 Puntaje ponderado opcional

Tiempo: 8 minutos. Usa datos ficticios. Necesitas al menos tres pendientes abiertos con día planeado distinto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Sin tocar nada, abre «Pendientes» y luego un pendiente | No hay «Orden» arriba de la lista ni tarjeta «Puntaje» en el pendiente: el puntaje viene apagado | |
| 2 | Abre Configuración y baja hasta «Puntaje ponderado (opcional)» | La casilla está apagada. La tabla dice los pesos 30, 20, 15, 15, 10 y 10, y «Total 100» | |
| 3 | Marca «Usar el puntaje para ordenar pendientes» y pulsa «Guardar» | Aparece «Guardado» | |
| 4 | Abre un pendiente. En «Puntaje» pulsa «Calificar» | Seis renglones, cada uno con botones del 0 al 5. Arriba dice «Sin calificar» | |
| 5 | Elige 5, 4, 3, 5 y 4 en los cinco primeros | Sigue «Sin calificar» y dice «Falta 1 valor para tener puntos.» | |
| 6 | Elige 5 en «Compromiso directivo» | Arriba aparece **88** «de 100 puntos». Cada renglón dice su cuenta (por ejemplo «20 × 4 ÷ 5 = 16») | |
| 7 | Pulsa «Guardar puntaje» | «Guardado: 88 puntos.». La tarjeta se cierra y muestra los seis valores. En el historial: «Puntaje puesto» | |
| 8 | Califica otro pendiente con todo en 3 y deja un tercero sin calificar | El segundo dice 60 | |
| 9 | Abre «Pendientes» | Cada renglón dice sus puntos («88 pts», «60 pts») o «Sin calificar». La lista sigue en su orden por fecha | |
| 10 | En «Orden» pulsa «Por puntaje» | Primero el de 88, luego el de 60 y al final el «Sin calificar» | |
| 11 | Abre un pendiente y regresa a «Pendientes» | Sigue «Por puntaje» | |
| 12 | En el pendiente de 88, pulsa «Cambiar valores», pulsa «Quitar» en un renglón y guarda | Vuelve a «Sin calificar» (no a 0). En el historial: «88 puntos → Sin calificar (5 de 6 valores)» | |
| 13 | En «Hoy» pulsa «Elegir resultado» | Cada pendiente de la lista dice sus puntos o «Sin calificar» | |
| 14 | Vuelve a Configuración, apaga el puntaje y guarda. Abre «Pendientes» | Ya no hay «Orden» ni puntos. Al encenderlo otra vez, lo que calificaste sigue ahí | |

## Puerta de salida de F05: diez cifras reproducidas a mano

Tiempo: 20 minutos. Necesitas papel, lápiz y lo que hiciste en las secciones H05.1 a H05.4 (o tus datos del piloto). La regla de esta prueba: **primero haces la cuenta a mano y la anotas; después miras lo que dice el programa**. Si no coinciden, anota las dos cifras y no sigas.

Si quieres un ejemplo ya resuelto para comparar tu manera de contar, está en `docs/CASOS-F05.md`, sección 10 («Una semana de Compras»).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Rendimiento (Alt + R) en una semana que ya terminó. En «Puntualidad interna» pulsa cada cifra chica y cuenta las fichas de cada lista | Tu cuenta (a tiempo ÷ (a tiempo + tarde + vencidas)) da el porcentaje de la tarjeta. Las canceladas no entran | |
| 2 | Haz lo mismo con «Promesas cumplidas» | Cumplidas ÷ primeras promesas que vencían esa semana | |
| 3 | «Aceptación a la primera» | Aceptadas ÷ primeras entregas revisadas | |
| 4 | «Seguimiento oportuno» | Atendidas el mismo día ÷ revisiones que tocaban. Las retiradas no entran | |
| 5 | «Arrastre» | Resultados que seguían abiertos al terminar su día ÷ resultados fijados | |
| 6 | «Sin control» | El número es la cantidad de fichas de su lista. Cada una abre su ficha: no tiene siguiente acción, revisión ni aviso | |
| 7 | Pestaña «Proveedores». Elige una etapa que haya estado detenida. Abre el expediente y, con las fechas de su historial, cuenta los días que estuvo detenida | La celda dice «Detenida … días en total» con tu misma cuenta | |
| 8 | Pestaña «Tiempo», en un día con tramos encimados. Suma a mano los minutos de cada tramo y resta los ratos repetidos | «Tiempo real» da tu resultado. La franja ámbar dice la suma simple | |
| 9 | Suma los bloques de «Trabajo» y «Reunión» de la Agenda de ese día y réstalos del tiempo real | «Diferencia» da tu resultado («… más» o «… menos») | |
| 10 | Con el puntaje encendido, abre un pendiente calificado y pulsa «Cambiar valores». Multiplica cada valor por su peso, divide entre 5 y suma | El total de la tarjeta es tu suma. Cada renglón muestra su cuenta | |
| 11 | Abre Rendimiento en una semana donde no hubo nada (por ejemplo, una de hace meses) | Todas las tarjetas dicen «Sin datos». Ninguna dice «0%» | |
| 12 | Revisa todas las pantallas de Rendimiento | En ninguna hay una calificación general, un promedio de puntos ni una comparación entre personas | |

## Auditoría de F05: lo corregido en el registro de tiempo

Tiempo: 10 minutos. Usa datos ficticios. Necesitas un pendiente abierto.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre un pendiente y pulsa «Iniciar» en su tarjeta de tiempo | El reloj aparece en el menú | |
| 2 | Sin detenerlo, completa ese pendiente | El reloj desaparece del menú. En el historial del pendiente: «Reloj detenido» y «Se detuvo solo al cerrar el pendiente» | |
| 3 | En Rendimiento › Tiempo, pulsa «Iniciar» y, antes de que pase un minuto, vuelve a pulsar «Iniciar» con otra categoría | Quedan dos tramos seguidos (uno de 1 minuto y el que corre). Ninguno dice «Se encima» | |
| 4 | Detén el reloj. Ve a un día anterior con las flechas y anota un tramo de 22:00 a 00:00 | Se guarda con 2 h. No dice «La hora de fin debe ser después de la de inicio» | |
| 5 | Pulsa «Corregir» en ese tramo, cambia solo la categoría y guarda | Se guarda y sigue de 2 h | |
| 6 | Ve al día siguiente y anota un tramo de 00:00 a 00:30 | No se encima con el anterior (aquel terminó justo a la medianoche) | |
| 7 | Abre Rendimiento (Alt + R) con tus datos de siempre | La pantalla aparece sin espera, aunque ya tengas muchos avisos atendidos | |

## H06.1 Proyección lineal y por curva planeada

Tiempo: 10 minutos. Usa datos ficticios.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Plan (Alt + O) y pulsa la pestaña «Proyecciones» | Una franja azul: «Esto es un supuesto. Una proyección es un cálculo, no una probabilidad…» | |
| 2 | En «Objetivos» crea «Visitas de prueba»: se mide a mano, cantidad, parte de 0, meta 120, corte 31 de diciembre de este año. Vuelve a «Proyecciones» | La tarjeta dice «Sin datos» y «Anota el primer valor en el objetivo para poder proyectar». No muestra ceros | |
| 3 | Abre el objetivo, anota un valor (por ejemplo 32) con fecha de hoy y vuelve a «Proyecciones» | «Llevas 32 en N de M meses», y cuatro cifras: Ritmo, Proyectado, Faltan y Necesario. Revisa una con calculadora: Ritmo = 32 ÷ N | |
| 4 | Mira la marca de la esquina de la tarjeta | «A este ritmo llegas» (verde) o «A este ritmo no llegas» (ámbar), según si Proyectado alcanza 120 | |
| 5 | Pasa el ratón por un mes futuro de la gráfica | Un globo con el mes y «Si sigues igual» con su número. La línea punteada termina en el mismo número que «Proyectado» | |
| 6 | Pulsa «Escribir la curva». Cambia un mes para que la suma no dé 100 y pulsa «Guardar la curva» | Mientras escribes: «Suma: … · faltan …». Al guardar: «Los pesos de la curva deben sumar 100 %.» No se guarda | |
| 7 | Corrige para que sume 100 y guarda | «Curva guardada.» Aparece «Según tu plan» con Planeado a hoy, Vas y Siguiendo la curva, y una segunda marca: «Según tu plan llegas» o «no llegas» | |
| 8 | Pulsa el nombre del objetivo | Se abre el objetivo. Su valor de hoy y su meta siguen iguales. En su historial: «Escribiste la curva planeada de…» | |
| 9 | Si tienes compras anotadas en «Crédito», mira la tarjeta del objetivo de crédito | Cifras en pesos y la frase «A este ritmo el año cerraría en … % a crédito. La meta es … %.» | |
| 10 | Archiva «Visitas de prueba» al terminar | Ya no aparece en «Proyecciones» | |

## H06.2 Escenarios: cambiar supuestos sin tocar datos

Tiempo: 10 minutos. Usa datos ficticios. Necesitas el objetivo «Visitas de prueba» de la sección anterior, con un valor anotado (si lo archivaste, regrésalo o crea otro igual).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Plan, pestaña «Proyecciones». Apunta en un papel las cuatro cifras de la tarjeta (Ritmo, Proyectado, Faltan, Necesario) | — | |
| 2 | Pulsa «Probar un escenario» | Un recuadro punteado con la franja «Escenario. Aquí puedes mover los números: tus datos reales no cambian.» Los campos traen tus datos reales y dice «Sin cambios contra los datos reales» | |
| 3 | Escribe un número en «Ritmo desde hoy (por mes)» | El campo se marca en azul. La tabla enseña Real y Escenario lado a lado, con la diferencia. Revisa con calculadora: Proyectado = lo que llevas + ritmo × meses que quedan | |
| 4 | Cambia la meta y «Voy en» por otros números | La tabla cambia al momento. Arriba, las cuatro cifras de la tarjeta real **siguen siendo las de tu papel** | |
| 5 | Escribe 99 en «Meses transcurridos» | Un aviso rojo: «Los meses transcurridos no pueden pasar de los meses en total.» y la tabla desaparece | |
| 6 | Pulsa «Volver a los datos reales» y después «Cerrar sin guardar» | El recuadro se cierra. No queda ningún escenario en la lista. Las cifras son las de tu papel | |
| 7 | Abre otro, pon un ritmo, pulsa «Guardar escenario» sin nombre | «Ponle un nombre al escenario.» | |
| 8 | Ponle nombre y guarda | «Escenario «…» guardado. Tus datos reales siguen iguales.» Aparece en la lista con «llega» o «no llega» | |
| 9 | Abre el objetivo (pulsa su nombre) | Su valor de hoy, su meta y sus valores anotados son los mismos de antes. En la Bitácora: «Guardaste el escenario…» y «No cambió ningún dato real.» | |
| 10 | Anota un valor nuevo en el objetivo y vuelve a «Proyecciones» | El escenario conserva su cifra y dice «Tus datos reales cambiaron desde que lo guardaste…». «Recalcular con los datos de hoy» lo abre con tu ritmo y el avance nuevo | |
| 11 | Pulsa «Archivar» en el escenario; después «Ver archivados» y «Regresar» | Sale de la lista y vuelve. Nunca se borra | |

## H06.3 Informe mensual y anual con corte

Tiempo: 10 minutos. Usa datos ficticios. Necesitas al menos un mes medido en «Crédito» (si no hay, anota uno ficticio: total 100,000 y a crédito 65,000).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Plan, pestaña «Informes» | «Informe de (este mes) de (año)» y «Todavía no hay informe de…». Dice que saldrá marcado como parcial | |
| 2 | Pulsa «← Anterior» hasta el mes que mediste | El nombre del mes cambia. «Siguiente →» se apaga al llegar al mes de hoy | |
| 3 | Escribe una nota corta y pulsa «Emitir informe» | «Versión 1 emitida. Es una foto de este momento.» Arriba: «Emitido hoy (hora) · Versión 1» y «Periodo cerrado» | |
| 4 | Revisa con calculadora la tabla «Crédito»: a crédito ÷ total de cada mes, y la suma del acumulado | Los porcentajes coinciden (dos decimales, sin redondear hacia arriba). Los pesos traen centavos | |
| 5 | Baja a «Conciliación con las mediciones» y pulsa «Ver renglón por renglón» | «Concilia con las mediciones originales». Cada renglón dice «Sí» y «igual» | |
| 6 | Pulsa «Emitir una versión nueva» sin haber cambiado nada | «No hay cambios desde la versión 1: no se guardó otra.» | |
| 7 | Ve a «Crédito» y corrige la medición de ese mes con otro número. Regresa a Plan › Informes y abre ese mes | El informe **sigue con las cifras de antes**. En la conciliación: «Después de emitir se corrigió: (mes). El informe conserva lo que valía entonces.» | |
| 8 | Pulsa «Emitir una versión nueva» | «Versión 2 emitida…» con las cifras corregidas. Aparecen dos botones de versión | |
| 9 | Pulsa «Versión 1» | Las cifras del paso 4, idénticas. No ofrece emitir desde una versión vieja | |
| 10 | Pulsa «Anual» y «Emitir informe» | Doce meses; los medidos con su cifra, el que falta dice «Sin medición» y al pie «Falta medir: …». Dice «Parcial: el periodo no había terminado» | |
| 11 | Abre la Bitácora | «Emitiste el informe de (mes) de (año) (versión 1)», la versión 2 y el anual, cada uno con su crédito acumulado | |

## H06.4 Exportar a PDF y Excel

Tiempo: 10 minutos. Usa datos ficticios. Necesitas un informe emitido (sección anterior) y tener Excel, o cualquier programa que abra .xlsx, y un lector de PDF.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En Plan › Informes, emite un informe con esta nota: `=SUMA(A1:A9)` | La nota se ve tal cual en la pantalla | |
| 2 | Pulsa «Guardar como PDF» y elige el Escritorio | «Guardado: AXIOM informe (periodo) v(n).pdf» y la carpeta. El botón se apaga mientras trabaja | |
| 3 | Abre el PDF | Una hoja carta con el título, «Emitido el …», la versión, la nota y las tablas. **Compara tres cifras con la pantalla** (un porcentaje, un total y el acumulado): son iguales | |
| 4 | Pulsa «Guardar como Excel» y elige el Escritorio | «Guardado: AXIOM informe (periodo) v(n).xlsx» | |
| 5 | Abre el archivo en Excel | Excel lo abre **sin avisos de reparación**. Hay siete hojas: Datos del informe, Crédito, Indicadores, Objetivos, Pendientes, Tiempo y Conciliación | |
| 6 | En la hoja «Crédito», selecciona las celdas de «A crédito» de los meses | Abajo, Excel muestra la suma: son números. La suma es el «Acumulado» | |
| 7 | Compara la hoja «Crédito» con la tabla de la pantalla | Mismos pesos y mismos porcentajes, con dos decimales | |
| 8 | En la hoja «Datos del informe», mira la celda de la nota | Dice `'=SUMA(A1:A9)` con el apóstrofo delante. **No** muestra un resultado ni un error de fórmula | |
| 9 | Pulsa otra vez «Guardar como PDF» en la misma carpeta | Se guarda como «… v(n) (2).pdf». El primero sigue ahí | |
| 10 | Pulsa «Guardar como Excel» y en la ventana de carpetas pulsa «Cancelar» | No pasa nada: ni archivo ni mensaje de error | |
| 11 | Desconecta el internet de la PC y exporta un PDF | Funciona igual: AXIOM no necesita internet para esto | |

## Auditoría de F06: lo corregido

Tiempo: 10 minutos. Usa datos ficticios. Cada paso comprueba una corrección de la auditoría de F06 (docs/AUDITORIA-F06.md).

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Plan › Objetivos › «Nuevo objetivo». Escribe nombre, qué se mide y meta 120. En «Fecha de corte» pon el 31 de diciembre del año que viene | Debajo: «Se cuentan (más de 12) meses: de (este mes) a diciembre de (año que viene). Sin fecha de inicio, se cuenta desde hoy.» y el enlace «Contar desde enero de (año que viene)» | |
| 2 | Pulsa «Contar desde enero de…» | «Empieza» se llena con el 1 de enero y el texto cambia a «Se cuentan 12 meses: de enero de … a diciembre de …» | |
| 3 | En «Empieza» pon una fecha posterior al corte y pulsa «Guardar objetivo» | No guarda. En rojo: «El objetivo no puede empezar después de su fecha de corte.» | |
| 4 | Corrige «Empieza» al 1 de enero y guarda. Abre el objetivo | Bajo el título: «Empieza: (día) 1 de enero de …» | |
| 5 | Crea otro objetivo con meta 100 y corte el 31 de diciembre de este año. Anótale un valor de 25. Ve a Plan › Proyecciones | En «Necesario» una cifra con dos decimales como máximo. Multiplícala por los meses que quedan y súmale 25: da 100 o un poco más, nunca menos | |
| 6 | En esa tarjeta pulsa «Probar un escenario» y luego «Usar el ritmo necesario» | El veredicto dice «Con estos supuestos llegas» | |
| 7 | Pasa el ratón por el último mes de la gráfica del escenario y, sin moverlo, cambia «Meses en total» a un número menor | La gráfica se redibuja con menos meses. **La ventana no queda en blanco** | |
| 8 | Haz clic en un mes de la gráfica de arriba y usa las flechas ← →, Inicio y Fin | El recuadro del mes cambia con cada tecla. Con Tab sales de la gráfica de una sola vez | |
| 9 | Crea un objetivo de porcentaje de 20 a 80 y anótale 60 este mismo mes. Mira su proyección el mes siguiente (o anótalo con fecha del mes pasado) | «Proyectado» no pasa de 100 %. Debajo: «La cuenta se salía de lo que puede valer el indicador; se dejó en su tope.» | |
| 10 | Si tienes el objetivo de crédito con mediciones: pulsa «Probar un escenario» sin mover nada | Las columnas «Real» y «Escenario» dicen lo mismo en «¿Llega a la meta?» y la diferencia es «—». Debajo, una nota que empieza «Aquí se comparan pesos a crédito contra la meta en pesos» | |
| 11 | Plan › Informes › «Anual». Pulsa «← Anterior» muchas veces (o escribe menos: basta comprobar que funciona unas cuantas) | Cada año anterior se muestra sin error. En el año 2000 el botón «← Anterior» queda apagado | |
| 12 | Emite un informe mensual con una nota de dos renglones (Enter en medio) y guárdalo como PDF | En el PDF la nota conserva sus dos renglones | |
| 13 | En ese informe, si tiene conciliación, pulsa «Ver renglón por renglón» | La última columna se llama «Vigente al (fecha de hoy)» | |
| 14 | Guarda el mismo informe como Excel y ábrelo en Excel | En la hoja «Conciliación» la última columna trae la misma fecha | |

## H06.5 Cambio de año

Tiempo: 10 minutos. Usa datos ficticios. Un año solo se puede cerrar cuando ya terminó, así que esta prueba cierra **el año pasado** (el anterior al de la fecha de tu PC). **No cambies la fecha de Windows para probar.** Ojo: un cierre no se deshace; no daña nada (solo deja un informe anual y la marca de «cerrado»), pero hazlo con los datos de prueba.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Deja al menos dos pendientes sin cerrar y uno en la Bandeja. Anota cuántos son y sus números (P-…) | — | |
| 2 | Plan › Informes › «Anual». Estás en el año en curso | Una línea gris: «(año) se podrá cerrar a partir del … 1 de enero de (año siguiente)». **No hay botón de cerrar**. Si el año pasado tuvo datos, arriba hay una línea azul: «(año pasado) ya terminó…» | |
| 3 | Pulsa «← Anterior» (o «Ver el cierre de (año pasado)» en la línea azul) | La tarjeta «Cerrar (año) y abrir (año siguiente)» con tres puntos numerados | |
| 4 | Lee el punto 2 | Dice cuántos pendientes sin cerrar tienes: el mismo número que anotaste en el paso 1 | |
| 5 | Pulsa «Cerrar (año)» | Una franja ámbar: «Un cierre no se deshace. ¿Cerrar (año)?» con dos botones | |
| 6 | Pulsa «Todavía no» | La franja se quita y no pasó nada: la tarjeta sigue ahí | |
| 7 | Escribe una nota abajo, pulsa «Cerrar (año)» y luego «Sí, cerrar (año)» | En verde: «(año) quedó cerrado y (año siguiente) está abierto. Tus pendientes siguen igual.» La tarjeta desaparece y queda la franja verde «(año) quedó cerrado el (hoy), con la versión 1 de este informe» | |
| 8 | Baja por el informe | Es el informe anual, versión 1, «Periodo cerrado», con tu nota | |
| 9 | Ve a «Pendientes» y a «Bandeja» | **Los mismos pendientes del paso 1, con los mismos números. Ninguno repetido, ninguno cerrado, ninguno movido** | |
| 10 | Abre uno de ellos y mira su historial | No tiene ningún renglón nuevo por el cierre | |
| 11 | Ve a «Bitácora» | Arriba: «Cerraste (año) y abriste (año siguiente)», con tres renglones en palabras (informe, pendientes, meta). Sin códigos | |
| 12 | Regresa a Plan › Informes › Anual del año cerrado | Sigue la franja verde. **No hay botón para cerrar otra vez ni para deshacer** | |
| 13 | Cierra AXIOM por completo y vuelve a abrirlo. Repite el paso 12 | Igual: el cierre sigue ahí | |
| 14 | Si el año pasado tenía meta de crédito y el actual no: ve a «Crédito» | El año actual trae la misma meta en porcentaje y pide el estimado de compras | |

## H10.3 Rapidez con 10,000 pendientes de ejemplo

Tiempo: 10 minutos (casi todo es esperar). Esta prueba **no toca tus datos**: el programa crea una base aparte con datos inventados, la mide y la borra. Sirve para saber si AXIOM seguirá abriendo rápido en **tu** PC después de años de uso.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre «Diagnóstico» y baja hasta la tarjeta «Rapidez» | En negritas: «Esta vez, AXIOM tardó … segundos en abrir y tener listo Hoy». Anota aquí la cifra: ______. Debajo, dos botones: «Medir con mis datos» y «Medir con 10,000 pendientes de ejemplo» | |
| 2 | Pulsa «Medir con mis datos» | Enseguida: una franja verde «Todo responde en menos de un segundo…», cuántos pendientes y renglones de historial tienes, y una lista de 16 pantallas con su tiempo, de la más lenta a la más rápida | |
| 3 | Pulsa «Medir con 10,000 pendientes de ejemplo» | Una barra de avance: «Creando los datos de ejemplo… (porcentaje)». Los dos botones se apagan mientras tanto | |
| 4 | Mientras avanza, ve a «Hoy», captura un pendiente y regresa a «Diagnóstico» | El programa responde (puede sentirse un poco más lento). Tu pendiente quedó guardado. Al regresar, la medición sigue o ya terminó | |
| 5 | Espera a que termine (de 2 a 10 minutos según la PC) | Franja verde y «Medido con datos de ejemplo: 10,000 pendientes y 100,0… renglones de historial» | |
| 6 | Lee el renglón «Hoy» de la lista | **Menos de 1,000 milésimas** (un segundo). Anota aquí la cifra: ______ | |
| 7 | Lee la frase «Guardar un pendiente con un avance tardó…» | Menos de 100 milésimas. Anota aquí la cifra: ______ | |
| 8 | Ve a «Pendientes», «Bandeja» y «Bitácora» | Solo están **tus** pendientes. Ninguno dice «caso ficticio» ni «Nota ficticia» | |
| 9 | Cierra AXIOM por completo y ábrelo otra vez con un cronómetro (el del celular sirve) | Desde el doble clic hasta ver «Hoy» con sus contadores. Anota aquí los segundos: ______ | |

Si en el paso 6 sale una franja ámbar («… tardó más de un segundo»), toma una foto de la pantalla y guárdala: con eso se sabe qué pantalla hay que mejorar.

## H10.2 Ensayo de recuperación en otra PC

Tiempo: 20 minutos. Necesitas **otra computadora con Windows** (prestada sirve), tu memoria con el respaldo, tu frase y el instalador. Sigue la guía `docs/GUIA-DE-RECUPERACION.md` **sin pedir ayuda**: de eso se trata la prueba. Aquí solo se anota el resultado.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En tu PC: Configuración › Respaldo y restauración › «Respaldar ahora» | «Respaldo guardado y comprobado: axiom-(fecha)-(hora).axbk». El archivo está en tu memoria | |
| 2 | Anota cuántos pendientes abiertos tienes y el número (P-…) del último | — | |
| 3 | En la otra PC: instala AXIOM (paso 1 de la guía) | AXIOM abre vacío | |
| 4 | Restaura con el archivo y una frase **mal escrita a propósito** | En rojo: «La frase no abre este respaldo o el archivo está dañado.» AXIOM sigue vacío | |
| 5 | Ahora con la frase correcta | AXIOM se cierra y **se abre solo** | |
| 6 | Mira arriba | Franja verde: «Listo: AXIOM abrió con los datos del respaldo. En esta computadora todavía no se hacen respaldos: falta elegir la carpeta y crear la frase.» | |
| 7 | Revisa Hoy, Pendientes y Bitácora | Los mismos pendientes y números del paso 2. La Bitácora termina donde te quedaste | |
| 8 | Pulsa «Ir a Configuración». Elige carpeta, guarda, crea la frase y pulsa «Respaldar ahora» | «Respaldo guardado y comprobado». La franja verde ya no dice que falta algo | |
| 9 | Captura un pendiente | Toma el número que sigue al del paso 2 | |
| 10 | Si tenías un recordatorio para hoy o mañana, deja AXIOM abierto en esa PC hasta que le toque | El aviso aparece junto al reloj de **esa** PC | |
| 11 | Llena la «Hoja del ensayo» de la guía. Después desinstala AXIOM de la PC prestada y borra su carpeta de datos (`%APPDATA%\AXIOM`) | — | |

**La prueba pasa si lo lograste solo, con la guía.** Si dudaste en algún paso, anótalo: la guía se corrige, no tú.

## H10.4 Teclado, lector de pantalla y letra grande

Tiempo: 20 minutos. Datos ficticios o los tuyos. Lo automático ya se revisó (`docs/ACCESIBILIDAD.md`); aquí va lo que solo se puede ver en Windows.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | **Guarda el ratón.** Con AXIOM abierto presiona **F1** | La lista «Atajos del teclado», con el cursor en el buscador | |
| 2 | Presiona **Tab** varias veces | El foco va de «Cerrar» al buscador y de regreso: no se sale de la lista. **Esc** la cierra | |
| 3 | Desde otro programa (el Bloc de notas), presiona tu atajo global (Ctrl + Alt + A) | Aparece la ventana de captura con el cursor listo. Escribe algo y presiona Enter: «Guardado P-…» | |
| 4 | **Alt + 3** y, sin soltar el ritmo, **1** | Bandeja; el cursor cae en «¿Qué sigue?» | |
| 5 | Escribe qué sigue, **Tab** hasta «Hoy», **Espacio**, **Tab** hasta «Clasificar y seguir», **Enter** | El pendiente sale de la Bandeja | |
| 6 | **Ctrl + K**, escribe parte del texto, **Enter** | Se abre ese pendiente | |
| 7 | **Tab** hasta «Completar», **Enter**, escribe el resultado, **Tab** hasta el botón «Completar» que aparece debajo, **Enter** | Estado «Completada» | |
| 8 | Recorre el menú con **Tab** | En cada botón se ve un contorno claro, también en «+ Capturar» | |
| 9 | Abre el **Narrador** de Windows (Ctrl + tecla Windows + Enter) y recorre Hoy con Tab | Dice el nombre de cada botón (no «botón» a secas). Ciérralo con la misma combinación | |
| 10 | Configuración de Windows › Accesibilidad › Temas de contraste › elige uno y aplica | AXIOM se sigue leyendo: ningún texto desaparece ni queda del mismo color que su fondo. Regresa a «Ninguno» | |
| 11 | Configuración de Windows › Pantalla › Escala: **125 %** (y **150 %** si tu pantalla lo ofrece) | AXIOM se ve más grande y **cabe en la pantalla**: se alcanza el menú completo y el botón «+ Capturar». Regresa a tu escala | |
| 12 | Configuración de Windows › Accesibilidad › Efectos visuales › apaga «Efectos de animación» y abre Hoy | Los globos y tarjetas aparecen sin moverse. Vuelve a encenderlo si quieres | |

Si en el paso 11 la ventana **no cabe** (pantallas chicas con escala alta), anótalo con el tamaño de tu pantalla: el tamaño mínimo de la ventana es 960 × 640.

## H10.5 Lo que usas y qué quitar del menú

Tiempo: 10 minutos hoy, y un vistazo a los 60 días. Explicación completa: `docs/QUE-QUITAR.md`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | Abre Plan y luego Notas. Después entra a **Configuración** y baja hasta «Lo que usas» | Una franja azul: «Llevas 1 día anotado. Faltan 59…». En la tabla, Plan y Notas dicen «Hoy» | |
| 2 | Mira la columna «En el menú» | Hoy, Avisos, Bandeja, Pendientes, Bitácora, Configuración y Diagnóstico dicen «Siempre visible». Las otras nueve tienen casilla | |
| 3 | Quita la marca de **Piloto** | «Piloto» desaparece del menú de la izquierda en ese momento | |
| 4 | Presiona **Alt + P** | Se abre Piloto y aparece en el menú mientras está abierta. Al ir a Hoy, vuelve a desaparecer | |
| 5 | Presiona **Ctrl + K** y escribe «Piloto» | Aparece «Ir a Piloto» | |
| 6 | Abre la Bitácora | Hay un renglón del cambio de Configuración. No hay renglones por abrir pantallas | |
| 7 | Cierra AXIOM por completo (icono junto al reloj › Salir) y ábrelo | Piloto sigue oculta. «Lo que usas» conserva lo anotado | |
| 8 | Vuelve a marcar la casilla de Piloto | Regresa al menú | |
| 9 | Abre el Explorador en `%APPDATA%\AXIOM` y abre `uso.json` con el Bloc de notas | Solo nombres de pantallas y fechas. Ningún texto tuyo, ninguna hora | |
| 10 | **A los 60 días:** entra otra vez a «Lo que usas» | Una franja ámbar con lo que no abriste y el botón «Ocultar las … del menú». Decide y cuéntame qué ocultaste | |

Si en el paso 10 la lista no coincide con lo que recuerdas haber usado, anótalo: es justo lo que esta prueba quiere averiguar.

## Auditoría de F10: lo corregido

Tiempo: 5 minutos. Detalle en `docs/AUDITORIA-F10.md`.

| Paso | Haz esto | Debes ver | ¿Pasó? |
|---|---|---|---|
| 1 | En Configuración › «Lo que usas», quita la marca de Piloto y abre la **Bitácora** | Un renglón «Menú» con «Pantallas ocultas: Piloto». No aparece la palabra «menu» en minúsculas ni corchetes | |
| 2 | Vuelve a «Lo que usas» y quita **rápido**, una tras otra, las marcas de Notas y Agenda | Las dos desaparecen del menú. Ninguna regresa sola. Vuelve a marcarlas | |
| 3 | Presiona **F1**, haz **clic** en el texto gris de la lista de atajos y presiona **Tab** varias veces | El foco se queda dentro de la lista. **Esc** la cierra | |
| 4 | Deja AXIOM abierto en una pantalla (por ejemplo Seguimiento) de un día para otro. Al día siguiente vuelve a su ventana y mira «Lo que usas» | Seguimiento dice «Hoy» y un día más que ayer | |
| 5 | En Diagnóstico › Rapidez presiona «Medir con mis datos» teniendo un solo pendiente (o mira el texto) | Si es uno, dice «1 pendiente», no «1 pendientes» | |
