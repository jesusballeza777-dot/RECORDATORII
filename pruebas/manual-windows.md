# Pruebas a mano en Windows (marcadas W)

Estas pruebas solo cuentan si Francisco las hizo en su PC y vio el resultado con sus ojos.
Que el programa no marque error **no** demuestra que el aviso se vio.

Cómo anotar: en la columna "Resultado real" escribe **Sí**, **No** o lo que pasó, con la fecha.

## 0. Antes de empezar

| Paso | Qué hacer | Resultado real |
|---|---|---|
| 0.1 | Tecla Windows + R, escribe `winver`, Enter. Anota edición y versión | |
| 0.2 | Descarga el instalador: en GitHub abre el repositorio › pestaña **Actions** › la ejecución más reciente de **Instalador de Windows** (con palomita verde) › abajo, en **Artifacts**, haz clic en **AXIOM-instalador** | |
| 0.3 | Abre el `.zip` descargado y saca el archivo `AXIOM Setup 0.1.0.exe` al Escritorio | |
| 0.4 | Doble clic en `AXIOM Setup 0.1.0.exe`. Si Windows muestra "Windows protegió su PC", haz clic en **Más información** y luego en **Ejecutar de todas formas**. Es la advertencia normal de un programa sin firma digital; no desactives nada | |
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

## Todavía no tocan (historias posteriores)
T36 inicio con Windows (H01.10) · T37 suspender y reanudar (H01.8) · T41 cambio de hora (H01.8) ·
T43 actualizar y desinstalar (H01.12) · T44 atajo ocupado (H01.5).
