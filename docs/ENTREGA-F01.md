# AXIOM · Entrega de la fase F01

**Qué es:** el programa instalado que captura pendientes y te avisa en la PC.
**Versión:** 0.1.1 · **Datos:** solo ficticios · **Internet:** no lo usa.

> Lo más importante de esta hoja: **el aviso de Windows todavía no lo ha visto nadie en una PC real.**
> Todo lo demás se probó de forma automática. Las pruebas que necesitan tus ojos están al final.

---

## 1. Qué funciona hoy

| Pantalla o función | Para qué sirve |
|---|---|
| **Captura rápida** (Ctrl + Alt + A) | Escribes o pegas un pendiente y Enter. Puede recordártelo hoy 16:00, mañana 09:00 u otra fecha. Si escribes «mañana 9» o «viernes 5pm», te propone el recordatorio: Tab lo acepta |
| **Avisos de Windows** | Llegan aunque cierres la ventana con la X. Uno por ficha, sin repetirse. Cinco a la vez salen como un solo resumen |
| **Hoy** | Arriba lo que pide atención ahora; abajo lo planeado, lo atrasado y la Bandeja |
| **Avisos** | Lo que sigue sin atender. Ver un aviso no lo atiende: hay que reprogramar, completar o cambiar el límite |
| **Bandeja** | Clasificas cada captura con el teclado: 1 Lo hago yo · 4 Ya quedó · 5 No procede |
| **Ficha** | Qué sigue, cuándo, límite, evidencia, revisión, historial completo (no se edita ni se borra) |
| **Buscador y paleta** (Ctrl + K) | Busca por texto o número (P-012), sin importar acentos. También te lleva a cualquier pantalla: «ban» + Enter abre la Bandeja |
| **Bitácora** | Todo lo que ha pasado en todas las fichas, por día, con filtros. No se edita ni se borra |
| **Hecho hoy** | Al final de Hoy: lo que completaste y capturaste en el día |
| **Atajos** | Alt + 1…8 cambia de pantalla, C captura, ? o F1 muestra la lista |
| **Configuración** | Silencio nocturno, repaso de la mañana, inicio con Windows, atajo, tema claro u oscuro, jornada |
| **Respaldo** | Copia cifrada con tu frase, automática una vez al día. Restaurar y exportar a CSV o JSON |
| **Rescate** | Si la base de datos se daña, AXIOM lo dice, deja consultar lo que se pueda y te guía para restaurar un respaldo |
| **Diagnóstico** | Estado del programa y botón para probar un aviso |

Si la PC se apaga, AXIOM no puede avisar (ningún programa puede). Al encenderla muestra **una vez** lo atrasado.

---

## 2. Cómo instalarlo

1. Descarga `AXIOM Setup 0.1.1.exe` (se entregó en el chat) y guárdalo en el Escritorio.
2. Doble clic. Si Windows dice **"Windows protegió su PC"**: clic en **Más información** › **Ejecutar de todas formas**.
   Es la advertencia normal de un programa sin firma digital. **No desactives ninguna protección.**
   Si la PC es de la empresa y no te deja, pide autorización a sistemas.
3. Se instala solo (sin permisos de administrador) y se abre.
4. En **Diagnóstico** todo debe decir **Bien**.

---

## 3. Pruébalo en 5 minutos

Usa datos inventados. Ten un reloj a la vista.

| Minuto | Qué haces | Qué debes ver |
|---|---|---|
| 0:00 | Pulsa **Ctrl + Alt + A** | Se abre la ventanita "Capturar" |
| 0:15 | Escribe `Pedir carta al proveedor de prueba`. En **Recordarme** elige **otra fecha** › **Hoy** y pon la hora de **dentro de 3 minutos**. Pulsa **Enter** | "Guardado P-001" y la ventanita se cierra sola |
| 0:45 | Cierra la ventana grande de AXIOM con la **X** | Queda el icono azul con una A junto al reloj |
| 3:00 | Espera sin tocar nada | **Aparece el aviso de Windows** de P-001 |
| 3:15 | Haz clic en el aviso | Se abre AXIOM en esa ficha |
| 3:30 | Ve a **Bandeja**, pulsa **1**, escribe `Llamar al proveedor`, elige **Hoy** y pulsa **Enter** | La Bandeja queda vacía |
| 4:00 | Ve a **Hoy** y abre P-001. Pulsa **Completar**, escribe `Carta recibida` y confirma | La ficha dice **Completada** |
| 4:30 | Pulsa **Ctrl + K** y escribe `carta` | Aparece P-001; también está en **Archivo** |

Si a los 3 minutos **no** aparece el aviso, no sigas: abre **Diagnóstico**, pulsa **Probar en 10 segundos** y
copia en el chat lo que diga la tabla "Qué pasó con los avisos".

---

## 4. Resultado real de cada prueba

Tres columnas distintas, para no mezclar lo probado con lo que falta:

- **Automática:** la ejecuté yo en Linux y GitHub la repitió en un Windows real de servidor.
- **Programa instalado (GitHub):** con el instalador de verdad, en un Windows sin persona delante.
- **En tu PC:** solo cuenta cuando tú lo ves. Hoy todas están **pendientes**.

| Prueba | Automática | En tu PC |
|---|---|---|
| T01 guardar una sola vez | Aprobada | No aplica |
| T04 leer no es gestionar | Aprobada | No aplica |
| T08 completar sin evidencia | Aprobada | No aplica |
| T09 reabrir | Aprobada | No aplica |
| T10 límite exacto | Aprobada | No aplica |
| T11 límite de día completo | Aprobada | No aplica |
| T14 conflicto de versión | Aprobada | No aplica |
| T15 ficha cerrada sin aviso | Aprobada | No aplica |
| T16 ficha de otro espacio | Aprobada | No aplica |
| T21 respaldar y restaurar | Aprobada | Ensayo pendiente (sección H01.11 de la guía manual) |
| T25 completar desde Bandeja | Aprobada | No aplica |
| T30 PC apagada dos días | Aprobada con reloj controlado | No aplica |
| T33 avisos apagados en Windows | Aprobada con un Windows simulado | **Pendiente** |
| T34 texto repetido | Aprobada | No aplica |
| T35 cerrar con la X no apaga | Aprobada (también con el programa instalado en GitHub) | **Pendiente** |
| T36 inicio con Windows | Aprobada la parte del programa; en GitHub el instalado queda registrado para arrancar | **Pendiente** (reiniciar la PC) |
| T37 suspender y bloquear | Aprobada con saltos de reloj | **Pendiente** |
| T38 aviso real, clic y botones | Aprobada con un Windows simulado | **Pendiente. Es la más importante** |
| T39 No molestar | No se puede automatizar | **Pendiente** |
| T40 abrirlo dos veces | Aprobada (también con el programa instalado en GitHub) | **Pendiente** |
| T41 cambio de hora | Aprobada con reloj controlado | **Pendiente** |
| T42 cinco a la vez, un resumen | Aprobada | Opcional |
| T43 actualizar y desinstalar | Ver la sección 4.1 | **Pendiente** |
| T44 atajo ocupado | Aprobada con otro programa simulado | **Pendiente** |
| T45 frase equivocada al restaurar | Aprobada | Incluida en el ensayo de respaldo |
| T46 repaso de la mañana | Aprobada (el documento la deja para el piloto) | Piloto |
| El borrador sobrevive a un cierre inesperado | Aprobada | No aplica |
| Un fallo de escritura no pierde el texto | Aprobada | No aplica |
| Los datos persisten al reiniciar | Aprobada | No aplica |
| Base de datos dañada: rescate con respaldo, sin borrar el archivo dañado | Aprobada | Solo si llega a pasar |
| Respaldos de otra instalación nunca se borran solos | Aprobada | No aplica |
| Seguridad de las dos ventanas (sin internet, sin código ajeno) | Aprobada | No aplica |
| Fecha con palabras, paleta, atajos, Bitácora y Hecho hoy | Aprobada | **Pendiente** (3 minutos, ver `INVESTIGACION-PRODUCTOS.md`) |

Números de la última corrida (2026-12-23, Linux): **174 pruebas de reglas** (Vitest) y **78 recorridos del programa**
(Playwright), todos aprobados, los recorridos tres veces seguidas. La prueba del instalador (T43) solo corre en el Windows de GitHub.

**Auditoría de la fase:** un revisor independiente encontró 17 puntos (1 grave, 4 medios, 12 menores).
Los 17 se corrigieron y cada corrección tiene su prueba. El detalle está en `ESTADO.md` (decisiones L60 a L69).

### 4.1 T43 con el instalador de verdad (Windows de GitHub)

**Aprobada** el 2026-12-23 en Windows Server 2025 (10.0.26100), sin persona delante:

| Paso | Resultado real |
|---|---|
| Instalar la versión anterior (0.0.9) | Se instaló sin permisos de administrador y creó el acceso directo del menú Inicio |
| Abrirla y capturar dos pendientes | Diagnóstico: programa instalado, identificador `mx.axiom.escritorio`, base lista, atajo libre |
| Inicio con Windows | Quedó registrado: `AXIOM.exe --oculto` |
| Aviso de prueba | Windows **aceptó** el aviso ("enviado"). No demuestra que alguien lo vio |
| Abrirlo otra vez (T40) y cerrar con la X (T35) | Un solo AXIOM; siguió vivo con la ventana cerrada |
| Instalar la 0.1.1 encima | Los dos pendientes siguieron ahí; el siguiente fue P-003 |
| Desinstalar | Se quitó el programa, el acceso directo y el arranque con Windows. **Los datos se quedaron** |
| Instalar de nuevo | Abrió con los tres pendientes |

Falta lo mismo en tu PC (pregunta 10).

---

## 5. Limitaciones conocidas

- **El aviso real no está confirmado en ninguna PC.** Es el mayor riesgo de la fase.
- El instalador **no tiene firma digital**: Windows mostrará la advertencia del paso 2.
- No avisa con la PC apagada ni después de **Salir** (el menú lo advierte).
- Con **No molestar** activo, Windows puede ocultar el aviso; queda en la pantalla Avisos y en el icono.
- Si pierdes la **frase** y la PC, los respaldos no se pueden abrir. Anótala en papel.
- La exportación a CSV o JSON sale **sin cifrar**: cualquiera que abra esos archivos lee todo.
- Todavía no hay proveedores, promesas, agenda ni crédito: llegan en F02 y F03.
- Un solo usuario, una sola PC. No se sincroniza con nada.

---

## 6. Cómo deshacer

| Quieres… | Haz esto | ¿Se pierden datos? |
|---|---|---|
| Quitar el programa | Configuración de Windows › Aplicaciones › AXIOM › Desinstalar | No. Quedan en `%APPDATA%\AXIOM` |
| Volver a instalarlo | Doble clic al instalador | No. Abre con los mismos datos |
| Regresar los datos a un día anterior | Configuración › Respaldo y restauración › **Restaurar…** con el archivo de ese día y tu frase | Se cambia todo por lo del respaldo; antes se guarda una copia de lo actual |
| Borrar todos los datos | Con AXIOM cerrado con **Salir**, borra la carpeta `%APPDATA%\AXIOM` | **Sí, y no se puede deshacer** |
| Regresar el código a antes de F02 | Etiqueta de Git `antes-de-f02` | No aplica |

---

## 7. Diez preguntas que solo tú puedes contestar

Son las pruebas que necesitan tus ojos. Los pasos exactos están en `pruebas/manual-windows.md`.
Contesta **Sí**, **No** o lo que viste.

1. **T38** · ¿Apareció el aviso de Windows con la ventana cerrada? ¿El clic abrió la ficha? ¿Sirvieron **Abrir** y **Posponer 15 min**?
2. **T35** · Al cerrar con la X, ¿se quedó el icono junto al reloj y siguió avisando? Tras **Salir**, ¿dejó de avisar?
3. **T40** · Al abrir AXIOM por segunda vez, ¿apareció la misma ventana y un solo icono?
4. **T36** · Después de reiniciar la PC, ¿AXIOM arrancó solo, sin ventana, y mostró una vez lo atrasado?
5. **T37** · Tras suspender o bloquear la PC a la hora de un recordatorio, ¿llegó **un solo** aviso al volver?
6. **T33** · Con los avisos de AXIOM apagados en Windows, ¿la pantalla Hoy te explicó cómo activarlos?
7. **T39** · Con **No molestar** activo, ¿el aviso quedó en la pantalla Avisos y en el icono?
8. **T41** · Al adelantar y regresar la hora de Windows, ¿hubo un solo aviso, sin repetirse?
9. **T44** · Con el atajo ocupado por otro programa, ¿AXIOM lo dijo y te dejó elegir otro?
10. **T43** · Al instalar encima y al desinstalar, ¿tus pendientes siguieron ahí?

Dato extra que ayuda: tu versión de Windows (tecla Windows + R, escribe `winver`, Enter).
