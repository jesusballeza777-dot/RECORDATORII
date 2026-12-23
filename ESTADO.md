# Estado de AXIOM
Fase actual: F02 · Proveedores y promesas (F01 auditada)   Última historia cerrada: H02.3 Etapas
H01.3 sigue SIN cerrar: falta que Francisco vea el aviso en su PC. El 2026-12-23 Francisco pidió continuar con todas las fases sin esperar esa prueba; las pruebas W quedan pendientes en cada fase.
Windows: sin comprobar (falta que Francisco lo anote, ver "Pendiente de Windows")
Node: 24.24.0            Electron: 45.8.2

Dónde se construye hoy: en una sesión de Claude Code en la nube (Linux). El instalador se genera ahí
mismo (decisión L12). Instalar y ver los avisos solo se puede comprobar en la PC de Francisco.

## Hecho (historia, fecha, punto de Git)
| Historia | Fecha | Punto de Git |
|---|---|---|
| H01.1 Proyecto base | 2026-12-23 | "H01.1 Proyecto base" |
| H01.2 Programa en segundo plano | 2026-12-23 | "H01.2 Programa en segundo plano" |
| H01.3 Aviso real en Windows (sin cerrar: falta la prueba en la PC) | 2026-12-23 | "H01.3 Aviso de prueba e instalador" |
| H01.4 Base de datos y escritura única | 2026-12-23 | "H01.4 Base de datos y escritura unica" |
| H01.5 Captura rápida | 2026-12-23 | "H01.5 Captura rapida" |
| H01.6 Bandeja y clasificación | 2026-12-23 | "H01.6 Bandeja y clasificacion" |
| H01.7 Detalle, cierre e historial | 2026-12-23 | "H01.7 Detalle, cierre e historial" |
| H01.8 Recordatorios y programador | 2026-12-23 (falta la parte W) | "H01.8 Recordatorios y programador" |
| H01.9 Hoy básico | 2026-12-23 | "H01.9 Hoy basico" |
| H01.10 Inicio con Windows y configuración | 2026-12-23 (falta la parte W) | "H01.10 Inicio con Windows y configuracion" |
| H01.11 Respaldo, restauración y exportación | 2026-12-23 | "H01.11 Respaldo, restauracion y exportacion" |
| H01.12 Cierre de fase: recorrido completo y prueba del programa instalado | 2026-12-23 (falta la parte W) | "H01.12 Recorrido completo y prueba del programa instalado (T43)" |
| Auditoría de F01: 17 hallazgos de un revisor independiente, todos atendidos | 2026-12-23 | "Auditoria de F01" |
| Mejoras de la investigación de productos (L70–L75) | 2026-12-23 | "Mejoras: fecha con palabras, paleta y atajos, Bitacora y Hecho hoy" |
| Etiqueta `antes-de-f02` en el punto 1bd0195 (solo local: GitHub rechazó subir la etiqueta; el punto sí está en la rama) | 2026-12-23 | "Imagenes de las mejoras en el documento de la investigacion" |
| H02.1 Migración 002 y catálogos (proveedor, contacto con zona, taller y cobertura; carga pegando una lista) | 2026-12-23 | "H02.1 Migracion 002 y catalogos" |
| Revisión independiente de todos los módulos: 16 hallazgos (ninguno grave), los 16 corregidos con prueba (L86–L89) | 2026-12-23 | "Revision de modulos, simulaciones y burbuja flotante" |
| Simulador con semilla: historias al azar con candados que se revisan en cada paso (L85) | 2026-12-23 | el mismo punto |
| Burbuja flotante «Lo que viene»: cuánto falta, avisa a 2 h, 1 h, 30, 15 y 5 min, «Hecho» y «+1 h», tres tamaños, privacidad (L90–L92) | 2026-12-23 | el mismo punto |
| Notas: papelitos de colores que se fijan, se ligan a una ficha, se archivan (nunca se borran) y se convierten en pendiente; migración 003 (L93, L94) | 2026-12-23 | "Notas, panel del dia y rediseno visual" |
| Panel del día en Hoy (saludo, avance, lo que viene, notas fijadas), confirmaciones al guardar, iconos y movimiento suave (L95–L97) | 2026-12-23 | el mismo punto |
| Segunda auditoría independiente del rediseño: 14 hallazgos (ninguno grave, 4 medianos), los 14 corregidos con prueba (L99–L101) | 2026-12-23 | "Segunda auditoria: 14 hallazgos corregidos" |
| H02.2 Expediente y tablero (tablero por etapa con filtros y señales; expediente con pendientes, condiciones por versión, retroalimentación e historial; bloque «Proveedor» en la ficha) | 2026-12-23 | "H02.2 Expediente y tablero" |
| H02.3 Etapas (operación `resolverEtapa` con evidencia o motivo, «no aplica», contrato que exige las otras cinco, condición guardada al lograr, pendientes sugeridos que nacen ligados; panel de etapa en el expediente y arrastre del tablero que abre su formulario) | 2026-12-23 | "H02.3 Etapas" |

## Pruebas (id, resultado real, dónde se ejecutó)
Una prueba solo cuenta como aprobada cuando se ejecutó. "Dominio" = la regla pura, sin base ni pantalla.

| Id | Resultado real | Dónde se ejecutó |
|---|---|---|
| Recorrido H01.1 (8 pasos) | Aprobado 8 de 8 | Linux, Playwright contra el programa compilado, 2026-12-23 |
| T35 cerrar con la X no apaga; Salir sí | Aprobado en Linux (L). Falta Windows (W) | Linux, Playwright, 2026-12-23 |
| T40 instancia única | Aprobado en Linux (L). Falta Windows (W) | Linux, Playwright, 2026-12-23 |
| Recorrido H01.2 (arranque oculto, atajo, Capturar) | Aprobado 3 de 3 | Linux, Playwright, 2026-12-23 |
| Recorrido H01.3 (5 pasos: pedir aviso, doble clic, operación repetida, ventana cerrada, entrada inválida) | Aprobado 5 de 5. En Linux el sistema respondió "NO_SOPORTADO" y quedó anotado; esto NO prueba el aviso | Linux, Playwright, 2026-12-23 |
| Aviso de prueba (7 pruebas de la lógica) | Aprobado 7 de 7 | Linux, Vitest, 2026-12-23 |
| T33 avisos apagados | Sin ejecutar. Solo se probó que un rechazo queda anotado como "fallido" | Falta Windows (W) |
| T38 aviso real, clic y botones | Sin ejecutar. Solo se probó la lógica (abrir muestra la ventana, posponer solo se anota) | Falta Windows (W) |
| T39 No molestar | Sin ejecutar | Falta Windows (W) |
| Instalador generado desde Linux (`npm run instalador:linux`) | Generado: `salida/AXIOM Setup 0.1.0.exe`, 118 MB. Revisado por dentro: instalador NSIS válido, desinstalador válido, `AXIOM.exe`, `app.asar` y `win32-x64.node` presentes, archivo interno íntegro. NO se ha ejecutado en Windows: eso lo prueba Francisco | Linux, 2026-12-23 |
| Wine para generar el instalador | FALLÓ dos veces (el de Ubuntu y el 11 que baja electron-builder no arrancan en este contenedor). Se resolvió sin Wine (decisión L12) | Linux, 2026-12-23 |
| Subir a GitHub | Primer intento FALLÓ (error 403: faltaba la aplicación de Claude en el repositorio). Francisco la instaló y la subida pasó | 2026-12-23 |
| `npm run revisar` en Windows | Aprobado: tipos, 30 pruebas y compilación | Windows Server 2025 (10.0.26100) de GitHub, Node 24.24.0, 2026-12-23 |
| Los 18 recorridos en Windows (incluye T35 y T40 automáticos) | Aprobado 18 de 18. Es un Windows de servidor sin persona delante: NO cuenta como T35 (W), T40 (W) ni como prueba del aviso | Windows Server 2025 de GitHub, Playwright, 2026-12-23 |
| `npm run instalador` en Windows | Generó el instalador (123.6 MB). No se instaló ni se abrió | Windows Server 2025 de GitHub, 2026-12-23 |
| Puente 12.4 (8 pruebas) | Aprobado 8 de 8 | Linux, Vitest |
| npm run revisar | Pasa en limpio: tipos, 146 pruebas y compilación | Linux, 2026-12-23 |
| Los 18 recorridos juntos, 15 veces seguidas | Aprobado 15 de 15. Antes fallaban a veces T35 y "Capturar" por un error de las propias pruebas (pedían cosas antes de que la ventana apareciera o después de apagar el programa); corregido | Linux, Playwright, 2026-12-23 |
| Conexiones de red al abrir el programa | 0 intentos (registro de red de Chromium) | Linux, 2026-12-23 |
| T01 guardar una sola vez | Aprobado en reglas (Vitest) y en el programa (Playwright, por el puente) | Linux, 2026-12-23 |
| T14 conflicto de versión | Aprobado en reglas y en el programa (por el puente). Falta la pantalla de comparación (H01.7) | Linux, 2026-12-23 |
| T16 ficha de otro espacio | Aprobado en reglas: NO_ENCONTRADA al leer y al editar | Linux, Vitest, 2026-12-23 |
| Candados 13.2 (historial, límite original, versión, borrado, espacio, cierre) | Aprobado 6 de 6 | Linux, Vitest, 2026-12-23 |
| Conexión 13.3 (WAL, llaves, base más nueva, copia antes de migrar, migración fallida se deshace, datos persisten) | Aprobado 7 de 7 | Linux, Vitest, 2026-12-23 |
| Recorrido H01.4 (5 pasos, incluye salir y volver a abrir) | Aprobado 5 de 5 | Linux, Playwright, 2026-12-23 |
| T34 texto repetido | Aprobado en reglas y en el programa: avisa, ofrece abrir la anterior y deja guardar | Linux, Vitest y Playwright, 2026-12-23 |
| El borrador sobrevive a un cierre inesperado | Aprobado: se mata el proceso sin aviso y al volver a abrir el texto sigue | Linux, Playwright, 2026-12-23 |
| Un fallo de escritura no pierde el texto | Aprobado: con la base ocupada por otro proceso muestra "Sin guardar. Tu texto sigue aquí."; Reintentar guarda una sola vez | Linux, Playwright, 2026-12-23 |
| Recorrido H01.5 (6 pasos) | Aprobado 6 de 6, cuatro repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| Tiempo de captura (10 s o menos con texto copiado) | Sin medir: se mide a mano en la PC | Falta Windows (W) |
| T25 completar desde Bandeja | Aprobado en reglas y en el programa: se cierra en una acción; si exige validación responde "Este resultado se revisa antes de cerrar." | Linux, Vitest y Playwright, 2026-12-23 |
| Recorrido H01.6 (4 pasos, clasificar solo con teclado) | Aprobado 4 de 4, cuatro repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| T08 completar sin evidencia | Aprobado en reglas y en el programa: "Agrega la evidencia para cerrar." y botón que lleva a agregarla | Linux, Vitest y Playwright, 2026-12-23 |
| T09 reabrir | Aprobado en reglas y en el programa: pide motivo, acción y fecha; el cierre anterior sigue en el historial | Linux, Vitest y Playwright, 2026-12-23 |
| T10 límite exacto | Aprobado en reglas: 13:00:00 puntual, 13:00:01 tarde | Linux, Vitest, 2026-12-23 |
| T11 límite de día completo | Aprobado en reglas (23:59:59 vigente, 00:00 del 9 vencido) y en el programa (un día pasado se muestra vencido) | Linux, Vitest y Playwright, 2026-12-23 |
| T14 pantalla de conflicto | Aprobado en el programa: dos columnas, selección por campo, no pisa lo guardado | Linux, Playwright, 2026-12-23 |
| Recorrido H01.7 (9 pasos) | Aprobado 9 de 9, tres repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| T04 leer no es gestionar | Aprobado en reglas y en el programa: abrir o ver el aviso no lo atiende; la revisión sigue activa | Linux, 2026-12-23 |
| T15 ficha abierta y ficha cerrada | Aprobado en reglas: un aviso de la abierta, ninguno de la cerrada | Linux, Vitest, 2026-12-23 |
| T30 PC apagada desde el lunes | Aprobado en reglas y en el programa (se cierra AXIOM y se abre "el miércoles"): un aviso atrasado con la hora original, ninguno más | Linux, 2026-12-23 |
| T37 suspender y bloquear | Parte L aprobada en reglas (salto de reloj y tres revisiones seguidas: un solo aviso). Parte W sin ejecutar | Linux; falta Windows (W) |
| T38 con avisos guardados | Reglas y programa aprobados con un Windows simulado: posponer mueve solo el aviso, una vez. El aviso real, sin ejecutar | Linux; falta Windows (W) |
| T41 cambio de hora | Aprobado en reglas (adelantar 3 h y regresar: un aviso, sin duplicado, historial intacto). En Windows, sin ejecutar | Linux; falta Windows (W) |
| T42 cinco a la vez | Aprobado en reglas y en el programa: un solo aviso resumen | Linux, 2026-12-23 |
| T46 repaso de la mañana | Aprobado en reglas y en el programa (tres arranques el mismo día: un solo repaso). El documento la marca P (piloto): falta verla en uso real | Linux, 2026-12-23 |
| Silencio 20:00 a 07:30 | Aprobado en reglas: el aviso se guarda de noche y se muestra al terminar, sin mover el vencimiento | Linux, Vitest, 2026-12-23 |
| Recordatorio a 3 minutos con la ventana cerrada, una sola vez (puerta de H01.8) | Aprobado en el programa con reloj controlado y Windows simulado. En la PC real, sin ejecutar | Linux; falta Windows (W) |
| Recorrido H01.8 (8 pasos) | Aprobado 8 de 8, tres repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| Hoy: excepciones arriba y contadores iguales a sus listas (puerta de H01.9) | Aprobado en reglas (5 pruebas) y en el programa | Linux, 2026-12-23 |
| Buscador por texto y número (Ctrl + K) | Aprobado en el programa | Linux, Playwright, 2026-12-23 |
| T33 franja en Hoy | Aprobado con Windows simulado: la franja aparece con los pasos. En Windows real, sin ejecutar | Linux; falta Windows (W) |
| Recorrido H01.9 (4 pasos) y todos los anteriores (54) | Aprobado 54 de 54, cuatro repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| T36 inicio con Windows | Parte L aprobada: el programa pide el inicio al sistema (simulado), arranca oculto y recupera lo atrasado. Reiniciar la PC, sin ejecutar | Linux; falta Windows (W) |
| T44 atajo ocupado | Aprobado con otro programa simulado: lo informa en Hoy y en Configuración, rechaza otro ocupado sin guardar y acepta uno libre. En Windows real, sin ejecutar | Linux; falta Windows (W) |
| Configuración: valores del documento, guardar por grupo y persistencia al reabrir | Aprobado en reglas (10 pruebas) y en el programa | Linux, 2026-12-23 |
| Tema claro, oscuro y el de Windows | Aprobado en el programa; contraste del tema oscuro calculado: mínimo 5.7 a 1 | Linux, 2026-12-23 |
| Recorrido H01.10 (7 pasos) y todos los anteriores (61) | Aprobado 61 de 61, tres repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| T21 respaldar y restaurar en otra ruta | Aprobado: 50 fichas con historial, tablas idénticas fila por fila e integridad correcta | Linux, Vitest, 2026-12-23 |
| T45 restaurar con frase equivocada | Aprobado en reglas (la base queda igual byte por byte, sin restos) y en el programa | Linux, 2026-12-23 |
| Restaurar con la frase correcta | Aprobado en reglas y en el programa: copia verificada de la base actual, cambio de base y reapertura | Linux, 2026-12-23 |
| Conservar 14 diarios y 8 semanales | Aprobado en reglas (6 pruebas) y con archivos reales en carpeta | Linux, Vitest, 2026-12-23 |
| Respaldo automático del primer uso del día y aviso de 48 horas en Hoy | Aprobado en reglas y en el programa | Linux, 2026-12-23 |
| Exportar CSV y JSON | Aprobado: todas las tablas e historial; CSV sin fórmulas ejecutables; pide confirmar | Linux, 2026-12-23 |
| Nada sin cifrar en la carpeta de respaldos, ni si falla a medio camino | Aprobado | Linux, Vitest, 2026-12-23 |
| Frase protegida por Windows (safeStorage) | Sin ejecutar: en Linux se usa un almacén de prueba. Falta comprobarlo en la PC | Falta Windows (W) |
| Recorrido H01.11 (4 pasos) y todos los anteriores (65) | Aprobado 65 de 65, tres repeticiones seguidas | Linux, Playwright, 2026-12-23 |
| T43 actualizar y desinstalar (programa instalado con el instalador de verdad) | Aprobado: 0.0.9 con datos, se instala 0.1.1 encima, se desinstala y se reinstala; los datos se conservan siempre. El desinstalador quita el arranque con Windows. En la PC de Francisco, sin ejecutar | Windows Server 2025 (10.0.26100) de GitHub, 2026-12-23; falta Windows (W) |
| Aviso de prueba desde el programa INSTALADO | Windows respondió "enviado" (aceptó el aviso). Sin persona delante: NO cuenta como T38 | Windows Server 2025 de GitHub, 2026-12-23 |
| T35 y T40 con el programa instalado | Aprobado: cerrar la ventana no lo apaga; abrirlo otra vez no crea un segundo AXIOM | Windows Server 2025 de GitHub, 2026-12-23; falta Windows (W) |
| Inicio con Windows del programa instalado | Queda registrado `AXIOM.exe --oculto` y se quita al desinstalar. Reiniciar la PC, sin ejecutar | Windows Server 2025 de GitHub, 2026-12-23; falta Windows (W) |
| Recorrido completo de F01 (capturar, aviso con ventana cerrada, reiniciar, localizar, cerrar, respaldar, restaurar) | Aprobado | Linux y Windows Server 2025 de GitHub, Playwright, 2026-12-23 |
| H01.5 reabrir la captura durante el segundo de "Guardado" | Antes FALLABA (la ventana se cerraba sola con lo recién escrito); corregido y aprobado | Linux, Playwright, 2026-12-23 |
| Auditoría: base dañada que no se puede leer → pantalla Rescate, frase equivocada no cambia nada, restaura y aparta el archivo dañado | Antes FALLABA (el programa quedaba sin salida); corregido y aprobado | Linux, Vitest y Playwright, 2026-12-23 |
| Auditoría: base dañada que aún se puede leer → se consulta, guardar responde BASE_DANADA y el archivo no cambia ni un byte | Aprobado | Linux, Playwright, 2026-12-23 |
| Auditoría: un programa recién instalado no borra respaldos que no hizo (ni el de hoy ni los viejos) y no respalda una base vacía | Antes FALLABA; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: restauración que no se puede completar → la base sigue como estaba y la pantalla lo dice; un marcador con nombres raros no mueve archivos | Antes fallaba en silencio; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: Windows lanza un error al mostrar → ese aviso queda fallido y los demás salen; aviso guardado sin entregar por un corte queda fallido al reabrir | Antes FALLABA; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: tras reiniciar AXIOM, cerrar la ficha retira su aviso de Windows (reglas; falta verlo en Windows) | Antes FALLABA; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: reabrir una ficha con el límite vencido vuelve a avisar, una vez | Antes FALLABA; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: el segundo aviso de una ficha conserva el motivo del primero (10.3) | Antes FALLABA; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: repaso de la mañana rechazado por Windows se reintenta, máximo 3 veces ese día | Antes no dejaba rastro; corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: una ficha cerrada no acepta cambio de límite; día inhábil inválido responde FECHA_INVALIDA | Corregido y aprobado | Linux, Vitest, 2026-12-23 |
| Auditoría: si la configuración no se guarda, el atajo sigue siendo el anterior | Corregido y aprobado | Linux, Playwright, 2026-12-23 |
| Auditoría de seguridad (12.6) en las dos ventanas: sin Node, sin ventanas nuevas, sin navegar fuera, sin red y sin código inyectado | Aprobado | Linux, Playwright, 2026-12-23 |
| Mejoras: lector de fechas escritas (`cuando.ts`): días, horas, fechas, «en 2 horas», nunca propone el pasado | Aprobado (8 pruebas) | Linux, Vitest, 2026-12-23 |
| Mejoras: Bitácora (orden, filtros, búsqueda, páginas sin saltos, no escribe) y «Hecho hoy» | Aprobado (8 pruebas) | Linux, Vitest, 2026-12-23 |
| Mejoras: buscar sin acentos ni mayúsculas en el buscador y en la Bitácora | Aprobado | Linux, Vitest, 2026-12-23 |
| Mejoras en el programa: captura con fecha propuesta (Tab o clic), paleta Ctrl+K, atajos Alt+1…8 / C / ? / F1, Bitácora y «Hecho hoy» | Aprobado (7 recorridos) | Linux, Playwright, 2026-12-23 |
| GitHub, punto 1bd0195: pruebas en Windows, instalador y T43 | Aprobado (corrida 51259256731). La del punto e942e8a se canceló sola al llegar el siguiente punto; no es una falla | GitHub Actions (Windows), 2026-12-23 |
| H02.1 migración 002 sobre una base con datos de F01 | Aprobado: copia previa verificada, las 3 fichas iguales columna por columna, eventos y operaciones idénticos, llaves e integridad correctas, y el programa sigue capturando y completando | Linux, Vitest (h02-1-catalogos), 2026-12-23 |
| H02.1 proveedores: solo nombre, seis etapas, nombre repetido (acentos, mayúsculas, espacios dobles), edición con versión, catálogo ordenado | Aprobado 4 de 4 | Linux, Vitest, 2026-12-23 |
| H02.1 contactos con zona (zona inexistente rechazada), talleres y cobertura (ambos activos, sin duplicar), T16 aislamiento en proveedores | Aprobado 3 de 3 | Linux, Vitest, 2026-12-23 |
| Recorrido H02.1 (3): alta y lista pegada con vista previa; talleres, contactos, cobertura y Bitácora; abrir esta versión sobre datos de la anterior (20.4) | Aprobado 3 de 3, tres veces seguidas | Linux, Playwright contra el programa compilado, 2026-12-23 |
| Total al cerrar H02.1 | Vitest 183 de 183; recorridos 81 de 81, tres veces seguidas | Linux, 2026-12-23 |
| Simulaciones S01–S02: 400 historias de 300 acciones (semillas 1000–1399): 73 356 guardados, 34 018 rechazos, 16 584 fichas, 94 483 movimientos, 8 796 avisos, 2 441 reinicios, 23 282 días simulados | Aprobado: ningún candado roto | Linux, 2026-12-23 (antes de las correcciones de la revisión) |
| Simulaciones dentro de `npm run probar`: 24 historias de 150 acciones (después de las correcciones) | Aprobado | Linux, 2026-12-23 |
| Comprobación del simulador: se rompieron 4 cosas a propósito (evidencia sin historial, completar sin apagar recordatorios, límite original que cambia, versión que no sube) | El simulador detectó las 4 en menos de 20 pasos; se deshicieron | Linux, 2026-12-23 |
| Revisión de módulos RV03–RV16 (Vitest, 7) + fechas escritas RV04–RV05 (3) + historial en palabras RV06, RV10, RV15 (3) | Aprobado 13 de 13 | Linux, 2026-12-23 |
| Recorrido de la revisión RV01, RV02, RV12, RV13 (4) | Aprobado 4 de 4 | Linux, 2026-12-23 |
| Burbuja B01–B05 (reglas de cuánto falta e hitos) y B10–B15 (consulta «lo que viene», T16 incluido) | Aprobado 11 de 11 | Linux, 2026-12-23 |
| Recorrido de la burbuja B20–B26 (7): aparece sola y encima; hitos de 1 h, 30 min y la hora; «+1 h» y «Hecho» con historial; ficha a la que le falta algo; tres tamaños y lugar recordado; privacidad y apagado; abre ficha y captura | Aprobado 7 de 7 | Linux con pantalla virtual, 2026-12-23 |
| Seguridad 12.6 ahora con tres ventanas (principal, captura y burbuja) | Aprobado | Linux, 2026-12-23 |
| Total tras la revisión y la burbuja | Vitest 210 de 210; recorridos 92 de 92 (una corrida completa) | Linux, 2026-12-23 |
| Notas N01–N08 (crear, editar, fijar, ligar, archivar, convertir, rechazos, migración 003 sobre datos de la versión 2) | Aprobado 8 de 8 | Linux, 2026-12-23 |
| Recorridos de notas y panel N20–N24 (5): Alt + N y Ctrl + Enter; editar, color, archivar y restaurar; convertir con recordatorio; notas dentro de la ficha; panel del día con avance, cuenta regresiva, nota fijada en Hoy y en la burbuja, y confirmación al completar | Aprobado 5 de 5 | Linux, 2026-12-23 |
| Burbuja B20–B26 repetida 6 veces seguidas tras el cambio de arranque (L98) | Aprobado 42 de 42 | Linux, 2026-12-23 |
| Simulador con notas, burbuja en configuración y «lo que viene»: 40 historias de 300 acciones | Aprobado, ningún candado roto (7 119 guardados, 3 480 rechazos) | Linux, 2026-12-23 |
| Total tras notas y rediseño visual | Vitest 218 de 218; recorridos 97 de 97, tres corridas completas seguidas | Linux, 2026-12-23 |
| GitHub Actions del punto «Revision de modulos, simulaciones y burbuja flotante»: pruebas en Windows, instalador e instalar/actualizar/desinstalar (T43) con la burbuja encendida | Aprobado (corrida 51267361194) | Windows Server de GitHub, 2026-12-23 |
| Simulador con notas: 400 historias de 300 acciones sobre el punto «Notas, panel del dia y rediseno visual» | Aprobado, ningún candado roto: 71 958 guardados, 35 140 rechazos, 15 669 fichas, 90 545 movimientos, 8 325 avisos en la PC, 2 430 reinicios, 23 413 días simulados (961 s) | Linux, 2026-12-23 |
| Segunda auditoría A05–A08, A12 y A14 (candados de nota, historial de la ficha de origen, fijada al archivar, búsqueda en Bitácora, respaldo con solo notas, marcas invisibles) | Aprobado 6 de 6 | Linux, 2026-12-23 |
| Recorridos B27 (doble clic en «Hecho» y «+1 h»), B28 (PC dormida y dos a la vez) y N25 (hora al momento del clic; se comprobó que falla con el código anterior) | Aprobado 3 de 3 | Linux, 2026-12-23 |
| Total tras la segunda auditoría | Vitest 224 de 224; recorridos 100 de 100, tres corridas completas seguidas | Linux, 2026-12-23 |
| Simulaciones finales sobre el punto «Segunda auditoria: 14 hallazgos corregidos»: 400 historias de 300 acciones | Aprobado, ningún candado roto: 71 958 guardados, 35 140 rechazos, 15 669 fichas, 90 559 movimientos, 8 325 avisos en la PC, 2 430 reinicios, 23 413 días simulados (1 072 s) | Linux, 2026-12-23 |
| GitHub Actions del punto «Notas, panel del dia y rediseno visual» | Aprobado: pruebas en Windows, instalador y T43 (corrida 51272002644) | Windows Server de GitHub, 2026-12-23 |
| GitHub Actions del punto «Segunda auditoria» | Instalador y T43 aprobados. Pruebas en Windows: Vitest 224 de 224; recorridos 99 de 100. FALLÓ el recorrido «H02.1 alta con solo el nombre»: pulsaba Alt + 6 antes de que la pantalla terminara de dibujarse. Se corrigió la prueba (espera al menú); el programa no cambió | Windows Server de GitHub, 2026-12-23 (corrida 51276482728) |
| Versión 0.1.2 | Vitest 224 de 224; recorridos 100 de 100 (una corrida completa); H02.1 repetido 5 veces: 15 de 15 | Linux, 2026-12-23 |
| GitHub Actions del punto «Version 0.1.2 y recorrido de catalogos que espera a la pantalla» | Aprobado: pruebas en Windows (Vitest y los 100 recorridos), instalador 0.1.2 e instalar/actualizar/desinstalar (T43) con la burbuja encendida (corrida 51280371102) | Windows Server de GitHub, 2026-12-23 |
| H02.2 dominio: columnas del tablero (TB01–TB05) y condiciones (CD01–CD04: centavos, puntos base, lo que pide cada tipo, versión vigente) | Aprobado 9 de 9 | Linux, Vitest, 2026-12-23 |
| H02.2 operaciones: ligar ficha a proveedor, etapa y taller (E01–E03, con T16), expediente con fichas, condiciones por versión, rechazos, retroalimentación e historial (E04–E09), tablero (E10–E12, con T16) | Aprobado 12 de 12 | Linux, Vitest, 2026-12-23 |
| Recorrido H02.2 (2): tablero con filtros, señal de límite vencido y arrastre con el ratón que no cambia nada; expediente completo desde la ficha, condiciones versión 1 y 2, retroalimentación e historial sin códigos | Aprobado 2 de 2; repetido aparte 3 veces: 6 de 6 | Linux, Playwright contra el programa real, 2026-12-23 |
| Simulaciones con las acciones nuevas (ligar fichas, registrar condiciones y retroalimentación) y lectura del tablero: 60 historias de 300 acciones | Aprobado: 10 809 guardados, 5 223 rechazos, 13 722 movimientos, sin faltas | Linux, 2026-12-23 |
| Total al cerrar H02.2 | Vitest 245 de 245; recorridos 102 de 102, tres veces seguidas; `npm run revisar` correcto | Linux, 2026-12-23 |
| T28 crédito sin resolver: marcar contrato firmado responde `ETAPA_PENDIENTE:credito`; con «no aplica» y motivo lo permite | Aprobado en tres niveles: regla (Vitest), operación con la base (Vitest) y en pantalla (recorrido: avisa antes de guardar, rechaza al guardar con «Falta resolver: Crédito.» y después lo permite) | Linux, 2026-12-23 |
| H02.3 dominio (ET01–ET04) y operaciones (G01–G07): movimientos con antes y después, rechazos sin guardar nada, condición por versión al lograr y al renegociar, condición ajena o mala rechaza todo, tablero que se mueve con las etapas, captura ligada, T16 | Aprobado 12 de 12 (más las 2 de T28) | Linux, Vitest, 2026-12-23 |
| Recorrido H02.3 (2): T28 en pantalla; una etapa de principio a fin con arrastre real, sugeridos sin repetir con doble clic, lograda con plazo y límite, renegociación a versión 2, detenida visible en el tablero | Aprobado 2 de 2 | Linux, Playwright contra el programa real, 2026-12-23 |
| Simulaciones con `resolverEtapa` y capturas ligadas (cada contrato logrado comprueba que las otras cinco estaban resueltas): 60 historias de 300 acciones | Aprobado: 10 787 guardados, 5 253 rechazos, 13 612 movimientos, sin faltas | Linux, 2026-12-23 |
| Total al cerrar H02.3 | Vitest 258 de 258; recorridos 104 de 104, tres veces seguidas; `npm run revisar` correcto | Linux, 2026-12-23 |
| GitHub Actions del punto «H02.2 Expediente y tablero» | Aprobado: pruebas en Windows, instalador y T43 | Windows (GitHub Actions), 2026-12-23 |


## Pendiente de Windows (id, pasos, quién lo hará)
| Id | Pasos | Quién |
|---|---|---|
| D07 versión de Windows | Tecla Windows + R, escribir `winver`, Enter. Anotar edición y versión | Francisco |
| T35 (W) | Ver `pruebas/manual-windows.md` | Francisco |
| T40 (W) | Ver `pruebas/manual-windows.md` | Francisco |
| T38 (W) aviso con la ventana cerrada, clic, Abrir, Posponer, programa cerrado | Ver `pruebas/manual-windows.md`. Es la puerta para pasar a H01.4 | Francisco |
| T33 (W) avisos de AXIOM apagados | Ver `pruebas/manual-windows.md` | Francisco |
| T39 (W) No molestar | Ver `pruebas/manual-windows.md` | Francisco |
| Recordatorio a 3 minutos, T38 con avisos guardados, T37 (W) y T41 (W) | Pasos en `pruebas/manual-windows.md`, sección H01.8 | Francisco |
| T36 y T44 | Pasos en `pruebas/manual-windows.md`, sección H01.10 | Francisco |
| Ensayo de respaldo y restauración con la frase (17.1) | Pasos en `pruebas/manual-windows.md`, sección H01.11 | Francisco |
| T43 (W) actualizar y desinstalar | Pasos en `pruebas/manual-windows.md`, sección H01.12 | Francisco |
| Aviso de una ficha que se cierra después de reiniciar AXIOM: debe desaparecer del centro de notificaciones | Poner un recordatorio, dejar que suene sin tocarlo, salir de AXIOM, abrirlo y completar la ficha. El aviso debe quitarse solo | Francisco |
| Rescate con base dañada en Windows | No se ensaya dañando datos reales. Solo si llega a pasar: seguir la pantalla "Recuperar tus datos" | Francisco |
| Mejoras del 23 de diciembre (fecha con palabras, paleta, atajos, Bitácora, Hecho hoy) | Tabla «Pruébalo en 3 minutos» de `docs/INVESTIGACION-PRODUCTOS.md`. Revisar que Alt + número no choque con otro programa | Francisco |
| H02.1 en Windows | Instalar la versión nueva encima de la 0.1.1 con fichas ya capturadas: deben seguir todas; en la carpeta de datos aparece `copias-antes-de-migrar`; abrir Proveedores (Alt + 6), agregar uno, pegar una lista de nombres y agregar un contacto de Cancún | Francisco |
| Burbuja flotante en Windows | Al abrir AXIOM debe aparecer abajo a la derecha, encima de las demás ventanas y sin icono en la barra de tareas; no debe quitarte el cursor de donde escribes; arrástrala de la parte de arriba y cierra y abre AXIOM: debe volver al mismo lugar; con un recordatorio a 1 h 2 min, a los 2 minutos debe decir «Falta 1 hora»; probar «Hecho», «+1 h», el ojo y la ×; con dos monitores, moverla al segundo y desconectarlo: debe volver al principal | Francisco |
| Notas, panel del día y confirmaciones en Windows | Sección «Rediseño» de pruebas/manual-windows.md (18 pasos, 8 minutos) | Francisco |
| H02.2 en Windows | Sección «H02.2 Expediente y tablero» de `pruebas/manual-windows.md` (13 pasos, 6 minutos): tablero, filtros, arrastrar una tarjeta, ligar un pendiente, condiciones, retroalimentación e historial | Francisco |
| H02.3 en Windows (incluye T28 a mano) | Sección «H02.3 Etapas» de `pruebas/manual-windows.md` (13 pasos, 7 minutos) | Francisco |

## Aviso de Windows: texto real de "arguments" al hacer clic y al usar cada botón
Sin datos todavía. La pantalla "Lo que respondió Windows" los muestra y tiene el botón "Copiar todo".

| Acción | Texto real de "arguments" | Fecha |
|---|---|---|
| Clic en el cuerpo del aviso | pendiente | |
| Botón Abrir | pendiente | |
| Botón Posponer 15 min | pendiente | |
| Clic desde el centro de avisos con AXIOM cerrado | pendiente | |

## Decisiones tomadas (id, razón, efecto, cómo revertir)
| Id | Decisión | Razón | Efecto | Cómo revertir |
|---|---|---|---|---|
| L01 | Dependencias fuera del 12.2: `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `@types/luxon` 3.7.6, `@types/better-sqlite3` 9.6.0 | Sin ellas `npm run tipos` no pasa en modo estricto. Son solo definiciones de tipos. Autorizado por Francisco el 2026-12-23 | Solo desarrollo; no entran al instalador | Quitarlas de `package.json` |
| L02 | Playwright se instala como `@playwright/test` 1.66.1 | Es el paquete oficial para correr recorridos; trae `playwright` 1.66.1 | Ninguno en el programa | Cambiar a `playwright` |
| L03 | Se apagan las conexiones propias de Chromium (`disable-component-update`, `disable-background-networking`) y su corrector ortográfico | Electron intentó conectarse a un servidor de Google (actualizador y diccionario de ortografía en inglés). Comprobado con el registro de red: 0 intentos después del cambio. AXIOM debe funcionar sin internet y sin conexiones externas (2.4, 12.6) | El programa no hace llamadas de red por su cuenta. No hay subrayado rojo de ortografía | Quitar esas líneas en `src/principal/index.ts` |
| L04 | Todo se compila a `dist/` (principal, puente, interfaz) | El instalador del 12.7 empaqueta `dist/**`; electron-vite usa `out/` por defecto | `principal.ts` encuentra sus rutas sin cambios | Editar `electron.vite.config.ts` |
| L05 | `npm run dev` compila y abre el programa, sin recarga en caliente | La política de contenido (12.6) y `loadFile` del código de referencia funcionan igual que en el instalado | Hay que volver a ejecutar `npm run dev` tras cada cambio | Cambiar el comando en `package.json` |
| L06 | En desarrollo los datos viven en `%APPDATA%\AXIOM-desarrollo`; en pruebas, en una carpeta temporal | 12.8 pide base ficticia separada | El programa instalado nunca comparte datos con desarrollo | Editar `src/principal/index.ts` |
| L07 | `docs/AXIOM.pdf` está en la carpeta pero NO se sube a GitHub (`.gitignore`) | El repositorio es público y el PDF trae nombre y empresa | Una copia nueva del repositorio no trae el PDF: hay que ponerlo a mano en `docs/` | Quitar la línea de `.gitignore` si Francisco lo aprueba |
| L09 | El icono es provisional: una A blanca sobre azul marino con un punto ámbar (`recursos/icono.svg`) | La especificación no trae icono | Se ve en el reloj, la ventana y el instalador | Sustituir los tres archivos de `recursos/` |
| L10 | (Resuelta en H01.5) El menú "Capturar" y el atajo abren la ventana de captura rápida | — | — | — |
| L11 | No se compila better-sqlite3: la versión 13.2.0 ya trae binarios listos para Windows, Linux y Mac | Comprobado al instalar: carpeta `prebuilds/` con `win32-x64.node` | No hace falta Visual Studio en la PC | No aplica |
| L12 | Desde Linux el instalador se genera con `npm run instalador:linux`, que usa `herramientas/sin-wine/wine` en lugar de Wine | electron-builder solo usa Wine para sacar el desinstalador de un instalador intermedio. En Mac hace eso mismo con su lector propio (`UninstallerReader`); el sustituto llama a ese lector. En Windows no hace falta: `npm run instalador` funciona directo | El instalador se puede generar en la nube sin instalar nada en la PC | Borrar la carpeta `herramientas/` y el comando `instalador:linux` |
| L16 | Tarea opcional en GitHub (`.github/workflows/instalador-windows.yml`): genera el instalador y corre `npm run revisar` y los recorridos en un Windows real | Da una segunda comprobación en Windows sin tocar la PC. Francisco autorizó guardar en GitHub | Solo corre cuando se sube código. El instalador queda 14 días en la pestaña Actions; como el repositorio es público, cualquiera con cuenta de GitHub puede bajarlo. No se publica como versión | Borrar ese archivo |
| L13 | `npmRebuild: false` y solo viaja el binario de Windows de 64 bits de better-sqlite3 | Ver L11. Ahorra unos 25 MB | Ninguno en el programa | Editar `electron-builder.yml` |
| L14 | "Probar aviso" es una orden del escritorio (`probarAviso`), no una de las 41 operaciones del 14. No guarda nada | H01.3 va antes de la base (C2) | Respeta el contrato del puente: nombre en lista, entrada validada, identificador de operación | Se quita o se pasa a Ajustes en H01.10 |
| L15 | `notificador.ts` copia el 21.12 con un añadido: la salida opcional `activacion`, que entrega el texto crudo de Windows | 10.5 y la plantilla 20.2 piden anotar ese texto | Ninguno en los avisos | Quitar la línea |
| L08 | No se creó la etiqueta "antes de F01" ni un respaldo (16.2, regla 6) | El repositorio estaba vacío y aún no hay base de datos | Para volver atrás basta el primer punto de Git | No aplica |
| L17 | La copia previa a una migración es una copia sin cifrar junto a la base (`copias-antes-de-migrar/`), verificada con `revisarBase` | 13.3 pide respaldo verificado antes de migrar, pero la frase del respaldo cifrado puede no existir todavía. La base en uso tampoco va cifrada (17.1) | Solo se crea cuando la base ya tenía datos | Borrar la carpeta a mano |
| L18 | Al abrir una base nueva se crea el único espacio ("Principal", zona America/Monterrey) con `iniciarEspacio`, que usa `ejecutar()` pero no es una de las 41 operaciones | La especificación no dice quién crea el espacio | Un solo usuario, un solo espacio | No aplica |
| L19 | En `ejecutar.ts` (21.9) se cambiaron los `any` por el tipo `FilaFicha` y el conflicto entrega la ficha ya convertida | CLAUDE.md pide código sin `any` | Ninguno en el comportamiento | No aplica |
| L20 | `revisarReloj` y las demás operaciones se validan con su esquema Zod también dentro del núcleo, no solo en el puente | El programador y las pruebas no pasan por el puente | Una entrada inválida da ENTRADA_INVALIDA en cualquier camino | No aplica |
| L21 | El borrador de la captura se guarda en un archivo aparte (`borrador-captura.json`), no en la base | Así sobrevive a un cierre inesperado sin llenar el historial con cada tecla. Guarda también el identificador de operación, para que un reintento tras un apagón no duplique | El archivo se borra al guardar la ficha | Borrar `borrador.ts` |
| L22 | Consulta nueva `borrador` y órdenes de escritorio `abrirCaptura`, `cerrarCaptura`, `guardarBorrador`, `abrirFicha` | 12.4 solo permite tres funciones en el puente; mover ventanas necesita nombres propios. Ninguna escribe en la base | Siguen validadas con Zod y por lista | Quitarlas de `tipos.ts` |
| L23 | El texto repetido se comprueba ANTES de guardar (consulta `buscar` exacta); `capturar` además devuelve las repetidas | El flujo 1a deja elegir entre abrir la anterior o guardar de todos modos | Un Enter extra cuando el texto ya existía | Quitar la comprobación en `CapturaRapida.tsx` |
| L24 | Los destinos de la Bandeja conservan las teclas 1, 4 y 5 del apartado 11.3 (2 y 3 llegan en F02) | Así la costumbre no cambia cuando lleguen los proveedores | En F01 no hay tecla 2 ni 3 | No aplica |
| L25 | El programa pide a Chromium el idioma es-MX (`--lang`) | Para que el calendario muestre dd/mm/aaaa en cualquier PC | Ninguno en datos | Quitar la línea en `index.ts` |
| L26 | Una ficha cerrada solo vuelve con `reabrir`; `moverEstado` la rechaza | 14.2 separa reabrir porque exige motivo y conserva el cierre (R08) | Ninguno | No aplica |
| L27 | Consulta nueva `fichas` (grupo abiertas o cerradas) y pantallas "Pendientes" y "Archivo" | Hace falta un lugar para encontrar una ficha cerrada y reabrirla (T09). 12.4 no trae una consulta para eso | Dos entradas más en la barra lateral | Quitar `Fichas.tsx` y la consulta |
| L28 | `agregarEvidencia` no cambia la versión de la ficha | 14.2 no le pide versión en la entrada | Agregar evidencia nunca provoca conflicto | No aplica |
| L29 | `completar` acepta evidencia opcional: es el botón "Adjuntar y confirmar" de 6.3 (evidencia, Por validar y Completada en una sola operación) | 6.3 lo pide como un solo botón con tres eventos | Ninguno | No aplica |
| L30 | Un límite ya fijado no se puede quitar, solo cambiar con motivo | La base (21.1) exige que original y vigente existan juntos y el original no cambia | No hay botón "quitar límite" | Requeriría una migración nueva |
| L31 | El repaso de la mañana cuenta solo los avisos que ya se mostraron en días anteriores y siguen sin atender. Lo nuevo de la noche sale al terminar el silencio como aviso normal | 10.6 dice que el repaso es "la única repetición automática": no debe duplicar lo que se acaba de mostrar | Si a la hora del repaso hay avisos viejos y nuevos, salen juntos en un solo "AXIOM: buenos días" | Cambiar `deDiasAnteriores` en `programador.ts` |
| L32 | El repaso sale desde la hora de inicio de jornada (09:00) y solo en días laborales | 10.6 dice "al inicio de la jornada" | Sábado y domingo no hay repaso | Se ajusta en Configuración (H01.10) |
| L33 | Códigos nuevos que no están en 14.3: FECHA_PASADA, FICHA_CERRADA y AVISO_INACTIVO, con su texto | 14.2 pide "futuro, o confirmar si ya pasó" y "aviso activo" pero no les da código | Tres textos más en `textos.ts` | No aplica |
| L34 | Desde un aviso se puede: posponer, reprogramar con motivo, cambiar el límite con motivo o cerrar la ficha. No hay botón "ya lo vi" | R03: leer no es gestionar | Un aviso no desaparece por verlo | No aplica |
| L35 | `revisarReloj` solo se ejecuta cuando hay un hecho nuevo; el programador marca "mostrado" y el canal directamente | Evita una fila de operación cada minuto. CLAUDE.md permite al programador escribir | El historial solo guarda avisos reales | No aplica |
| L36 | Banco de pruebas (`AXIOM_PRUEBAS=1`): reloj controlado y Windows simulado. Solo al abrir desde el código; el instalado no lo carga | 18.4 pide reloj controlado; sin él no se puede probar T30 o T42 en el programa | Ninguno en el programa instalado | Borrar `modoPruebas.ts` |
| L37 | El botón "Posponer 15 min" de Windows usa un identificador fijo calculado del aviso y su hora | T38 pide que posponer ocurra una sola vez aunque el clic llegue dos veces | Ninguno | No aplica |
| L38 | "Intervén ahora" se calcula con la hora del programa, no con los avisos ya mostrados | Si Windows falla o es de noche, Hoy debe decir la verdad igual | El contador de Intervén cuenta fichas; el de Avisos cuenta avisos (una ficha puede tener dos) | No aplica |
| L39 | AXIOM abre en Hoy. La Bandeja queda a un clic y con su contador | 11.1 define Hoy como pantalla principal | Ninguno | Cambiar INICIO en App.tsx |
| L40 | Las órdenes del banco de pruebas esperan su turno (setImmediate) | Llegaban por el inspector a media consulta y la base respondía "ocupada". Solo pasa en pruebas | Ninguno en el programa instalado | No aplica |
| L41 | Cada grupo de Configuración tiene su botón Guardar | Evita guardar una hora a medio escribir | Nada cambia hasta pulsarlo | No aplica |
| L42 | Al cambiar el atajo, primero se toma el nuevo y luego se suelta el anterior. Si está ocupado responde ATAJO_OCUPADO y no guarda | T44: nunca quedarse sin atajo por un intento fallido | Ninguno | No aplica |
| L43 | El inicio con Windows solo se registra en el programa instalado | Abierto desde el código registraría a Electron, no a AXIOM | En desarrollo la pantalla dice "Solo aplica en el programa instalado" | No aplica |
| L44 | El tema se aplica marcando la página (data-tema), además de avisar a Windows | En Linux la regla de color del navegador no siguió al programa; la marca funciona igual en todos | Ninguno | Borrar `tema.ts` |
| L45 | El grupo "Reglas" de Configuración (pronto pago, escalar) no aparece todavía | Son reglas de F02 y F03 | Aparece cuando existan esas funciones | No aplica |
| L46 | Código nuevo CARPETA_NO_DISPONIBLE y consulta `acercaDe`; orden de escritorio `elegirCarpeta`; el puente acepta respuestas que tardan (promesas) | El diálogo de carpetas de Windows no responde al instante | Ninguno | No aplica |
| L47 | "Probar aviso" está en Configuración › Avisos (como pide 11.11) y sigue también en Diagnóstico | Diagnóstico muestra junto lo que respondió Windows | Dos lugares, mismo botón | Quitar de Diagnóstico.tsx |
| L48 | La copia temporal sin cifrar del respaldo no sale de la carpeta de datos | La carpeta de respaldos puede ser USB, OneDrive o red | Cambio pequeño al código de referencia 21.10, anotado en el archivo | Quitar el cuarto parámetro de respaldar() |
| L49 | Respaldar, restaurar, exportar y guardar la frase son órdenes de escritorio, no pasan por ejecutar() | ejecutar() guarda cada orden y la frase nunca debe quedar en la base. CLAUDE.md permite a los respaldos escribir su tabla | La tabla respaldo la escribe solo el servicio de respaldos | No aplica |
| L50 | La frase se guarda en un archivo aparte protegido por Windows, no en la base | Al restaurar una base de otra PC no debe viajar la frase | Tras restaurar, la frase de esta PC sigue ahí | No aplica |
| L51 | Antes de restaurar se guarda una copia local verificada (sin cifrar, en la carpeta de datos) de la base actual | 17.3: "Respaldar la base actual" antes de cambiar | Carpeta copias-antes-de-restaurar; no se borra sola | Borrarla a mano |
| L52 | "14 diarios y 8 semanales": el más reciente de cada uno de los últimos 14 días con respaldo y, de lo anterior, el más reciente de cada una de las 8 semanas más recientes | El documento no detalla la regla | Solo se borran archivos con nombre axiom-AAAA-MM-DD-HHmm.axbk de esa carpeta | Cambiar `respaldosQueSobran` |
| L53 | El CSV pone un apóstrofo delante de textos que empiezan con = + - @ | Excel los ejecutaría como fórmula. El JSON sale tal cual | Para copia fiel usar JSON | Cambiar `celdaCSV` |
| L54 | Hoy avisa de respaldo solo si ya hay fichas | Un programa recién instalado no debe empezar regañando | Ninguno | No aplica |
| L55 | Códigos nuevos: FALTA_CARPETA_DE_RESPALDO, FALTA_FRASE, FRASE_CORTA, FRASES_DISTINTAS, FRASE_SIN_PROTECCION | 14.3 no los trae | Textos en textos.ts | No aplica |
| L56 | Si el respaldo automático falla, se anota y se reintenta una hora después | No debe insistir cada minuto ni detener los avisos | La falla se ve en Configuración y, a las 48 horas, en Hoy | No aplica |
| L57 | T43 se prueba sola en el Windows de GitHub con el instalador de verdad (trabajo "Instalar, actualizar y desinstalar") | Es lo más cerca de una PC real que se puede llegar sin Francisco | Cada subida instala y desinstala AXIOM en una máquina desechable. Nunca corre fuera de GitHub | Borrar el trabajo del archivo de GitHub Actions |
| L58 | El desinstalador borra el registro de arranque con Windows (recursos/instalador.nsh) | Si no, Windows intentaría abrir un programa que ya no existe | Al actualizar no se borra. Los datos no se tocan | Quitar `include` de electron-builder.yml |
| L59 | Versión 0.1.1 para la entrega de F01 | Distinguirla del instalador 0.1.0 entregado en H01.3 | Ninguno | No aplica |
| L60 | Base dañada: AXIOM la abre solo para leer (si se puede) y ofrece la pantalla "Recuperar tus datos" | 14.3 y 17.4 lo piden; antes el programa quedaba sin datos y sin forma de restaurar | Las consultas funcionan; toda orden responde BASE_DANADA; el programador y los respaldos no arrancan | Quitar `crearDatosDeSoloLectura` y la pantalla Rescate |
| L61 | Al restaurar con la base dañada, el archivo dañado se aparta entero en `copias-antes-de-restaurar/axiom-danada-<marca>.db` | De una base dañada no se puede sacar copia verificada; tampoco se debe borrar | Queda un archivo más en la carpeta de datos | Borrar ese archivo a mano cuando ya no haga falta |
| L62 | El cambio de base al restaurar se hace al volver a abrir, antes de abrir la base, y su resultado se dice en pantalla | Hacerlo con el programa abierto podía fallar en silencio (archivo tomado) | Queda `restauracion-pendiente.json` unos segundos; si el cambio falla, la base sigue como estaba y se avisa | Volver a `cambiarDeBase` con el programa abierto |
| L63 | La limpieza de respaldos (14 diarios, 8 semanales) solo borra archivos que ESTA base hizo y anotó | Un programa recién instalado en la misma carpeta podía borrar el único respaldo bueno | Los respaldos de otra instalación o de antes de restaurar nunca se borran solos: ocupan espacio hasta que Francisco los quite | Quitar el filtro `propios` en `servicio.ts` |
| L64 | El respaldo automático no corre si la base no tiene ninguna ficha | Respaldar "nada" no protege y estorba | Una instalación nueva no respalda hasta la primera captura | Quitar esa condición en `siToca` |
| L65 | El aviso de límite vencido lleva también el número de reaperturas en su clave | 10.2 no cubre la ficha que se reabre con el límite ya vencido: no volvía a avisar | Una reapertura con límite vencido avisa una vez más | Quitar `reaperturas` de la clave en `avisos.ts` |
| L66 | Un aviso guardado que nunca se entregó a Windows (corte de luz, error) se marca como fallido al abrir | Regla "primero se guarda, después Windows": si lo segundo no ocurre, debe saberse | Aparece en Avisos como "Windows no lo mostró" | Quitar la marca al crear el programador |
| L67 | El repaso de la mañana rechazado por Windows se reintenta hasta 3 veces ese día | 10.6 no dice qué hacer si Windows lo rechaza | A lo mucho 3 intentos, uno por minuto | Cambiar el tope en `programador.ts` |
| L68 | Las pantallas conservan el identificador de operación cuando un guardado falla y lo cambian solo si se guardó o si ya se usó con otros datos | 12.4: un reintento no debe guardar dos veces | Ninguno visible | Volver a `renovar()` sin condición |
| L69 | Las palabras de fechas ("hoy", "mañana", nombres de días y meses) viven en `dominio/fechas.ts` y `dominio/cuando.ts`, no en `textos.ts` | La regla "fechas solo con dominio/fechas.ts" pesa más que "textos en textos.ts" para estas palabras; el dominio no puede importar la interfaz | Dos archivos con texto visible además de `textos.ts` | Pasar las palabras como parámetro desde `textos.ts` |
| L70 | Francisco pidió el 2026-12-23 estudiar los mejores programas de pendientes y traer lo mejor a AXIOM. Resultado en `docs/INVESTIGACION-PRODUCTOS.md` | Petición directa | 5 mejoras entran ya en F01; 10 quedan asignadas a F02–F05; 4 se descartan | No aplica |
| L71 | La captura PROPONE el recordatorio cuando el texto trae una fecha («mañana 9») y Francisco lo acepta con Tab o clic | 11.2: la captura no decide por él ni cambia su texto | Sin Tab no se crea recordatorio; el texto se guarda tal cual | Quitar `sugerencia` de `CapturaRapida.tsx` |
| L72 | Pantalla nueva «Bitácora» y consulta `bitacora`: el historial de todas las fichas en una línea de tiempo | Francisco pidió «todo el historial»; la especificación solo lo muestra ficha por ficha | Solo lectura de la tabla `evento`; sin migración. Una entrada más en el menú | Quitar la pantalla y la consulta |
| L73 | «Hecho hoy» al final de la pantalla Hoy | Ver el avance del día además de lo pendiente | `hoy` devuelve además `hecho`; sin migración | Quitar la sección y el campo |
| L74 | El buscador (Ctrl + K) también lleva a pantallas y acciones, y hay atajos: Alt + 1…8, C, /, ? y F1 | Manejar todo con teclado y que los atajos se descubran solos | Las letras solas no actúan mientras se escribe en un campo. En la Bandeja 1, 4 y 5 siguen siendo destinos (por eso el cambio de pantalla usa Alt) | Quitar el manejador de teclas de `App.tsx` |
| L75 | Buscar ignora acentos y mayúsculas con la función `plano()` registrada en la conexión | «bitacora» no encontraba «Bitácora» | Solo afecta consultas; ninguna tabla ni índice depende de ella; sin migración | Volver a `LIKE` directo |
| L76 | Operación `guardarTaller`, que el apartado 14.2 no trae | H02.1 pide el catálogo de talleres y 14.2 solo tiene `vincularTaller`; sin alta no hay qué vincular | Una operación más, con la misma forma y su evento | Quitarla del catálogo de operaciones y cargar talleres por semilla |
| L77 | Códigos nuevos con su texto: PROVEEDOR_NO_ENCONTRADO, PROVEEDOR_INACTIVO, CONTACTO_NO_ENCONTRADO, ZONA_INVALIDA, TALLER_REPETIDO, TALLER_NO_ENCONTRADO, TALLER_INACTIVO | 14.3 solo trae PROVEEDOR_REPETIDO; las validaciones de 14.2 (zona válida, ambos activos) necesitan decir qué falló | Textos en `textos.ts`; nunca se ve el código solo | Mapearlos a un texto general |
| L78 | `vincularTaller` acepta `vinculado: false` para quitar una cobertura | Sin eso un clic equivocado no tiene arreglo; el historial conserva las dos cosas | La casilla del expediente marca y desmarca | Quitar el campo del esquema |
| L79 | Proveedor, contacto, taller y cobertura dejan evento en el historial (con el nombre del proveedor) y la Bitácora tiene el filtro «Proveedores» | Regla del proyecto: todo queda en el historial; idea de la investigación (bitácora por proveedor) | Cuatro tipos de evento nuevos sin ficha | Dejar de emitirlos (los ya escritos no se borran) |  |
| L80 | Un contacto no cambia de proveedor al editarlo | Sus solicitudes (H02.4) quedarían en el expediente equivocado | Para moverlo se desactiva y se crea en el otro | Permitir el cambio en `guardarContacto` |
| L81 | «Pegar una lista» guarda proveedor por proveedor, con vista previa de nuevo / ya existe / repetido | Cada alta queda con su evento; si una falla las demás entran y la fallida se queda en el cuadro para reintentar | No es todo-o-nada | Crear una operación única por lista |
| L82 | El menú gana «Proveedores» en Alt + 6; Bitácora pasa a Alt + 7, Configuración a Alt + 8 y Diagnóstico a Alt + 9 | El orden del menú sigue el uso diario | Cambian tres atajos de F01 (la ayuda `?` los muestra) | Mover Proveedores al final del menú |
| L83 | Las pruebas ya no escriben la versión de la base a mano: leen la última migración de `sql/` | Con la 002 fallaron 5 pruebas de F01 que decían «versión 1» | Cada migración futura no rompe pruebas viejas | — |  |
| L84 | «Respaldo verificado» antes de F02 en desarrollo = la copia automática antes de migrar (probada) y la etiqueta `antes-de-f02` | En la nube no hay datos reales que respaldar; en la PC de Francisco la copia la hace sola el programa al actualizar | — | — |  |
| L85 | Se agrega un simulador (pruebas/simulaciones): con una semilla inventa historias de cientos de acciones (capturar, mover, cerrar, reabrir, límites, avisos, catálogos, repetir operaciones, entradas mal hechas, reinicios, Windows fallando, paso del tiempo) y después de cada paso revisa candados: nada se pierde, el historial solo crece y no cambia, un rechazo no toca la base, lo cerrado no conserva recordatorios, las pantallas se pueden consultar | Francisco pidió «muchas simulaciones hasta que empiecen a haber errores» | `npm run probar` corre 24 historias de 150 pasos (unos 40 s); `npm run simular` corre 400 de 300 (unos 17 min) | Quitar `pruebas/simulaciones` de vitest.config.mts |
| L86 | Hallazgos de la revisión corregidos: (1) el detalle de ficha y el expediente se reinician al cambiar de ficha o proveedor; (2) Alt + teclado numérico no navega; (4) piezas y medidas («12 marchas», «5/8», «Dom Pérez», «a las 3 sucursales») ya no se leen como fecha, una fecha escrita gana al día de la semana y «12 de la noche» es medianoche; (6)(7) altas con todo en el historial, guardar sin cambios no deja movimiento vacío ni reactiva; (8) la Bitácora busca en lo escrito (antes y después), no en nombres internos; (9) no vuelve a la primera página con cambios de fondo; (10) la configuración dice qué cambió; (12) aviso «primero tómala»; (13) editar taller; (14) buscador que no se traba si falla; (15) sin renglones «vacío → vacío»; (16) zonaValida sin leer la hora | Revisión independiente pedida por Francisco | Cada punto tiene prueba (RVnn) | Revertir el punto de Git |
| L87 | `capturar` rechaza un recordatorio que ya pasó (FECHA_PASADA) y una fecha pasada escrita en el texto ya no se propone | Antes avisaba al instante por una factura vieja («15/01/2020»); la especificación no lo define para capturar | La captura no se pierde: el texto sigue en la ventana y se elige otra fecha | En capturar.ts quitar la comprobación |
| L88 | `editarFicha`: fuera de la Bandeja, una ficha abierta no puede quedarse sin «qué sigue», ni sin fecha si no tiene recordatorio (6.3); guardar sin cambios no sube la versión ni deja movimiento | Una ficha en Lista sin nada desaparecía de Hoy | Responde FALTA_SIGUIENTE_ACCION o FALTA_FECHA | En editarFicha.ts quitar el bloque |
| L89 | La clave del aviso de límite lleva `:cN` desde el segundo cambio de límite | Si el límite volvía a un valor que ya había avisado, no avisaba otra vez (10.2) | Las fichas con un solo límite conservan su clave de antes | En avisos.ts quitar el sufijo |
| L90 | Burbuja flotante: ventana aparte sin marco, NO transparente, siempre encima, sin icono en la barra de tareas, que no toma el foco al aparecer; se enciende sola y muestra el texto del pendiente | Francisco pidió «una notificación flotante que te va diciendo: tienes esto en 1 hora»; la transparencia de Windows falla en algunas PC y dejaría un cuadro negro; el aviso de Windows sigue sin mostrar el título por omisión (10.3), la burbuja sí porque es para tenerla a la vista: el ojo oculta los textos | Tercera ventana con la misma seguridad (12.6); su lugar y tamaño van en `burbuja.json`, fuera de la base | Configuración › Burbuja flotante › apagar; o quitar `crearBurbuja` de index.ts |
| L91 | La burbuja no crea avisos de Windows ni cambia sus reglas: solo lee la consulta nueva «proximos»; «Hecho» usa `completar` y «+1 h» usa `programarRevision`, con su historial; si falta algo para cerrar, abre la ficha | Un solo camino para escribir (ejecutar) | Dos órdenes de escritorio nuevas: `burbuja` (tamaño) y `abrirPrincipal` | — |
| L92 | Los recorridos de F01 corren sin burbuja con `AXIOM_SIN_BURBUJA=1`, que solo se atiende al abrir desde el código (nunca instalado) | Esos recorridos cuentan ventanas visibles | Los recorridos B20–B26 y el de seguridad la encienden | Quitar la variable de ayuda.ts |
| L93 | Las notas no están en la especificación: las pidió Francisco el 2026-12-23. Su tabla llega con `003_notas.sql`; la migración que la especificación llama `003_agenda_y_credito.sql` tomará el siguiente número libre (ver L99) | Una migración publicada no se edita (la 002 ya salió) y los números van en orden | F03 usará el siguiente número libre y las demás se recorren; el contenido de cada migración de la especificación no cambia | Antes de publicar un instalador con la 003 se podría renombrar; después ya no |
| L94 | Una nota no se borra: se archiva y se puede restaurar. Convertirla en pendiente crea la ficha con «capturar», liga la nota a esa ficha y la archiva, todo en una sola operación. Cada cambio deja un movimiento tipo «nota» (en la Bitácora, y en el historial de la ficha si la acompaña) | «Que siempre haya historial» (Francisco) y la regla de no borrar | Las notas ligadas a una ficha se ven en su detalle | Agregar un borrado definitivo requeriría una operación nueva y su decisión |
| L95 | Las confirmaciones («Nota guardada», «¡Completada! Una menos.») salen de un aviso interno de la interfaz (`axiom:hecho`) que se dispara cuando una orden se guardó; no guardan nada ni llaman a Windows | Confirmar sin estorbar: se van solas en menos de 3 segundos | Solo algunas órdenes tienen texto; las demás no muestran nada | Quitar `<Tostadas />` de App.tsx |
| L96 | Notas se abre con Alt + N y es la décima pantalla del menú; Alt + 1 a Alt + 9 no cambiaron | No mover atajos que ya se aprendieron | La lista de atajos muestra 16 | Cambiar `teclaDe` en App.tsx |
| L97 | Todo el movimiento es CSS (sin dependencias nuevas) y se apaga con «reducir movimiento» de Windows. Las notas conservan su color de papel con letra oscura también en el tema oscuro | 14.4 pide respetar la accesibilidad; un papelito amarillo debe verse amarillo | — | Borrar el bloque «Rediseño dinamico» de estilos.css |
| L98 | La burbuja se crea cuando la ventana principal ya cargó, y las pruebas buscan la principal por su dirección (la que no lleva «#») | En 1 de cada 6 arranques la burbuja nacía antes y era «la primera ventana» | En Windows la principal siempre aparece antes que la burbuja | Volver a `setImmediate(acomodarBurbuja)` |
| L99 | Migración `004_candados_de_nota.sql`: una nota no se puede borrar, su versión sube de uno en uno y no cambia de espacio (igual que la ficha) | La auditoría mostró que la 003 no traía esos candados; la 003 ya estaba publicada y no se edita | La migración de agenda y crédito de la especificación será la 005 (corrige lo dicho en L93) | No se quita: una migración publicada no se edita |
| L100 | Segunda auditoría, burbuja: «Hecho» y «+1 h» descansan 0.7 s tras cada clic (un doble clic ya no completa también el siguiente pendiente); si la PC estuvo dormida el letrero dice lo que falta de verdad («Viene en 31 min»); si dos cruzan su marca a la vez dice «y 1 más»; al cambiar de tamaño se acomoda dentro de su pantalla en vez de saltar a la esquina; Alt + F4 no la esconde | Hallazgos 1, 4, 11 y 13 | La burbuja solo se apaga con su × o en Configuración | Cada cambio está marcado en Burbuja.tsx y burbuja.ts |
| L101 | Segunda auditoría, notas: «en 1 hora» y «mañana 9:00» preguntan la hora en el momento del clic y la pantalla se refresca cada minuto; mover o soltar una nota queda en el historial de la ficha de origen; archivar una fijada anota que dejó de estar fijada; la Bitácora ya encuentra notas que empiezan con fecha y no confunde el color con el texto; una nota de puras marcas invisibles se rechaza; con solo notas ya se hace el respaldo automático; la palomita verde queda solo en Hoy y Bandeja vacías; foco y rótulos legibles sobre el papel en tema oscuro | Hallazgos 2, 3, 6, 7, 8, 9, 10, 12 y 14 | El banco de pruebas tiene `pasar(minutos)`: el tiempo corre sin avisar a las pantallas | Cada cambio tiene su prueba A06–A14, B27, B28 o N25 |
| L102 | Versión 0.1.2 para la entrega del rediseño (burbuja, notas, migraciones 003 y 004) | Distinguirla del instalador 0.1.1 entregado con F01 | Se instala encima de la 0.1.0 o la 0.1.1 y conserva los datos; antes de migrar guarda una copia | No aplica |
| L103 | Tablero: un proveedor con las seis etapas resueltas se queda en la columna Contrato; los pendientes ligados al proveedor sin etapa cuentan en su primera columna | 11.6 dice dónde aparece si tiene etapas activas o sin resolver, pero no qué pasa cuando ya no queda ninguna; y un pendiente sin etapa no debe volverse invisible | Ningún proveedor desaparece del tablero y toda tarjeta refleja sus pendientes | Cambiar `columnasDe` en `src/dominio/tablero.ts` y `consultarTablero` |
| L104 | `registrarCondicion` y `registrarRetro` se construyen en H02.2 (14.2 las lista para F02 sin asignarlas a una historia) | La historia pide «expediente con condiciones, retroalimentación»; sin las operaciones solo habría secciones vacías | Cada condición nueva es una versión: la anterior termina un día antes y se conserva; la retroalimentación no se edita | Quitar las dos operaciones y sus formularios |
| L105 | Al ligar una ficha, el historial guarda también el nombre del proveedor y del taller (no solo su identificador) | El historial no se edita: si después cambia el nombre, debe seguir diciendo con quién se ligó; y un identificador no le dice nada a quien lo lee | El evento «editada» lleva `proveedor` y `taller` además de los ids; la pantalla oculta los ids | Dejar de pasar los nombres en `editarFicha` |
| L106 | Arrastrar una tarjeta abre el expediente en la etapa destino (desde H02.3, con su formulario de evidencia) | 11.6: «Arrastrar no cambia la etapa: abre el formulario que pide evidencia»; ese formulario es `resolverEtapa`, de la historia siguiente | Hoy el arrastre no cambia nada (probado con el ratón real); en H02.3 abrirá el formulario | Quitar `onDrop` de `Tablero.tsx` |
| L107 | La pantalla Proveedores abre en el tablero y la lista queda a un clic («Tablero · Lista»); se recuerda la elección mientras el programa esté abierto | 11.6 dibuja el tablero como la pantalla de proveedores; la lista de H02.1 sigue sirviendo para ver las seis etapas de cada uno | Los recorridos de H02.1 pulsan «Lista» antes de usarla | Cambiar el valor inicial de `ultimaVista` en `Proveedores.tsx` |
| L108 | La evidencia de una etapa lograda se guarda en su movimiento del historial, no en la tabla `etapa` | El esquema 21.2 de `etapa` solo trae situación, motivo y fecha; la migración 002 ya está publicada y no se edita; el historial no se borra ni se edita | El expediente lee la evidencia del último movimiento «lograda» de esa etapa | Una migración nueva que agregue la columna y la llene desde el historial |
| L109 | `resolverEtapa` permite pasar de cualquier situación a cualquiera de las cuatro elegibles; nunca de vuelta a «sin iniciar», y repetir la misma situación se rechaza | El código de referencia 21.7 no limita el origen y «el orden guía, no obliga»; obligar a pasar por «en negociación» antes de «lograda» solo agrega un clic | Un proveedor puede lograr una etapa directo desde «sin iniciar», siempre con evidencia | Agregar la tabla de pasos permitidos en `resolverEtapa` |
| L110 | Al lograr una etapa, guardar lo acordado es opcional; si se guarda sin detalle propio, lleva la evidencia como referencia | R15 solo exige evidencia; los criterios de 9.1 dicen ser «una propuesta» que Francisco confirma | Crédito puede quedar lograda con plazo y límite «sin acordar» si no se escriben | Volver obligatorias las condiciones en `resolverEtapa` |
| L111 | `capturar` acepta proveedor y etapa: un pendiente sugerido nace ligado en una sola operación, con el texto «título — proveedor» | 9.3: «Francisco elige; nada se crea solo». Con dos operaciones (capturar y luego ligar) podía quedar a medias; y «Pedir requisitos» a secas no dice de quién es en Hoy | El sugerido ya creado se reconoce por su texto original y no se ofrece otra vez | Quitar los dos campos de `entradaCapturar` |

## Contradicciones encontradas en la especificación
| Id | Contradicción | Qué se sigue |
|---|---|---|
| C1 | El código 21.12 llama `Notification.remove` en Windows; los tipos de Electron 45.8.2 la marcan solo para Mac | Sin resolver. H01.3 no retira avisos, así que no estorba la prueba. Se decide en H01.8 con una prueba en la PC real |
| C2 | "Primero se guarda el aviso, después se llama a Windows" (10.1, 20.1) contra H01.3, que va antes de la base (H01.4) | Fases (16): "Probar aviso" es un diagnóstico que no guarda nada. La regla aplica desde H01.8 |
| C3 | 12.3 pone el arranque en `src/principal/index.ts`; el 21 pone `principal.ts` en `escritorio/` con rutas de otra ubicación | Ambos: `index.ts` llama a `escritorio/principal.ts`, con los `import` ajustados como indica el 21 |
| C4 | 12.7 empaqueta `dist/**`; electron-vite compila a `out/` | Se compila a `dist/` (decisión L04) |
| C5 | R07 está marcada F01, pero su prueba T03 y su historia H03.5 son de F03 | En F01 solo aplica "posponer aviso" |
| C6 | El comentario de `aviso.clave` en 21.1 dice "+ version"; 10.2 y `avisos.ts` no usan versión | 10.2. Se revisa en H01.4 |
| C7 | El orden de prioridad del 1.2 no menciona los apartados 10, 12, 20 ni 21 | Supuesto: el texto manda sobre el código de referencia |
| El código 21.10 hace la copia sin cifrar junto al respaldo; 13.3 (regla 6) dice que en OneDrive o red solo van respaldos cifrados | La copia temporal sin cifrar se hace en la carpeta de datos de la PC; en la carpeta de respaldos solo se escribe lo cifrado. También se borran los archivos -wal y -shm que dejaba | L48 |
| C8 | 9.1 dice que el contrato firmado guarda su «vigencia», pero `condicion_comercial` (21.2) no tiene un tipo para el contrato | La vigencia del contrato se escribe en la evidencia. No se inventa un tipo nuevo; si Francisco la quiere como dato aparte, va en una migración |

## Riesgos abiertos
- El aviso real de Windows sigue sin probarse en una PC. Es el mayor riesgo de F01 (H01.3).
- El instalador no tiene firma digital: Windows mostrará una advertencia al instalarlo.
- El repositorio de GitHub es público. Solo debe contener código y datos ficticios.
- `npm audit --omit=dev` (lo que va dentro del programa instalado): 0 avisos. `npm audit` completo: 10 avisos (5 moderados, 5 altos), todos en herramientas para construir el instalador (cadena de `tar` de electron-builder); no viajan en el programa. Se revisa al actualizar electron-builder.
- Ningún instalador se ha ejecutado todavía en un Windows. Hay dos: el generado en Linux (entregado en el chat) y el que genera GitHub en Windows (pestaña Actions, L16). Si el primero falla al instalar, se usa el segundo.

## Siguiente paso exacto
H02.3 cerrada (T28 aprobada). Lo que sigue: **H02.4 Solicitar y esperar** (una o varias personas, promesa opcional, zona del contacto, revisión obligatoria; pruebas T02 y T27).

Pregunta abierta para Francisco (9.1: «Los criterios son una propuesta. Francisco los confirma antes de F02»): ¿los criterios y la evidencia mínima de cada etapa quedan como están en la tabla 9.1? Mientras no diga otra cosa se usan tal cual (L110).

Lo que solo Francisco puede hacer: instalar el instalador más reciente en su PC y seguir `pruebas/manual-windows.md` (sobre todo H01.3, el aviso real; y las secciones «Rediseño», «H02.2» y «H02.3»). Recordar al llegar a F03: su migración será la 005 (L93, L99).
