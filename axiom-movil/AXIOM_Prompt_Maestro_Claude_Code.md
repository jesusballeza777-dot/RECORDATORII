# AXIOM Personal · Prompt maestro de desarrollo para Claude Code

## Encargo

Actúa como responsable técnico y de producto de AXIOM Personal. Trabaja directamente sobre el proyecto móvil existente. Lee el contexto, verifica el código, modifica los archivos, ejecuta las pruebas y prepara una versión Android de prueba. Empieza en esta sesión. Tras un diagnóstico breve, continúa con la implementación sin esperar mi aprobación para decisiones técnicas ordinarias.

Soy Francisco. Quiero poder sacar el teléfono, tocar el micrófono y decir **«Agrega a mis pendientes de hoy llamar a mamá»**. Al terminar de hablar quiero ver **«Guardado en Hoy · Llamar a mamá»**, con la opción de deshacer. Al abrir la app mañana quiero saber qué quedó pendiente, qué hice para acercarme a mis metas y cuál es el siguiente paso que cabe en mi calendario.

Esa experiencia es tu prueba central. Si tienes que elegir entre añadir funciones y que pueda confiar en lo que quedó registrado, elige la confianza.

## 1. Entiende el proyecto antes de cambiarlo

Encuentra la raíz que contenga el paquete `axiom-movil`. Si recibiste el kit completo, ya estás en esa carpeta o en su directorio padre. Si hay una copia más reciente en el repositorio, conserva sus cambios y compara versiones antes de integrar nada. No sobrescribas el trabajo del usuario ni generes otro proyecto desde cero.

Lee en este orden, buscando los archivos por nombre si cambió la ubicación.

1. `referencias/ESENCIA-DE-AXIOM.md`. Identifica las reglas de negocio que dieron origen a AXIOM. Trata sus rutas, atajos y fases de Windows como antecedentes históricos.
2. `referencias/AXIOM_Movil.pdf`. Revisa especialmente las páginas 3–4, 6–11 y 13–14. Distingue las pantallas ilustrativas, el código entregado y las ideas futuras. Si no puedes leer el PDF directamente, usa una herramienta local de extracción de texto. Este documento también contiene las decisiones esenciales para avanzar.
3. `README.md`, `SIGUIENTE_FASE.md`, `package.json`, `app.json`, `index.ts`, `App.tsx`, `motor.ts`, `dominio/`, `pruebas/piloto.test.mjs` y `evidencia/resultados.txt`. Revisa las instrucciones locales aplicables y el estado de Git si existe. La prueba de escritorio con extensión .txt solo sirve como referencia.
4. Sigue en el código una orden desde el micrófono hasta SQLite, desde SQLite hasta Hoy y desde el aviso hasta la ficha. Haz lo mismo con una medición y la barra de logros. Señala en un máximo de ocho líneas qué funciona, qué riesgo verificaste y qué vas a modificar primero. Pasa de inmediato al código.

Si falta una referencia secundaria, trabaja con el resto y anota el faltante. Si solo recibiste este prompt y no encuentras el proyecto móvil, solicita el ZIP de código o la carpeta del piloto antes de sustituir la base existente.

## 2. Conserva la esencia y adapta la experiencia al teléfono

- Todo compromiso tiene un registro único. Hoy, Agenda, Metas y Logros consultan ese registro. Una modificación debe verse en todas las vistas.
- Cada pendiente activo debe dejar claro qué sigue. Mantén independientes el día planeado, el recordatorio personal, la próxima revisión, la promesa de otra persona y el límite original. Solo presenta los campos pertinentes.
- Un pendiente de ayer conserva su fecha. Muestra una sección «De días anteriores» con opciones para resolver, reprogramar o cancelar. Nunca lo pases automáticamente a hoy.
- Ver un aviso no equivale a atenderlo. Completar una tarea tampoco acredita por sí solo el resultado de una meta.
- La app debe poder usarse sin computadora, cuenta ni conexión para las operaciones locales. Conserva la entrada por teclado ante cualquier fallo de voz. Usa español de México y la zona vigente del teléfono. Usa America/Monterrey como caso de prueba.
- La experiencia es exclusivamente móvil. Prioriza Android y conserva la compatibilidad con iOS. Mantén React Native, Expo, TypeScript estricto y SQLite mientras resuelvan las necesidades del proyecto. No recrees Electron ni las 16 pantallas de escritorio.
- Mantén separados los datos personales y los de Compras. No importes axiom.db, proveedores, facturas ni credenciales. Utiliza datos ficticios para el desarrollo. Sin publicación, servicios de pago, telemetría, envío de mensajes, permisos de escritura de calendario o transmisión de audio a servidores en esta entrega.

## 3. Primera entrega ejecutable

Trabaja en el orden siguiente. Completa y comprueba cada recorrido antes de expandir el alcance. Si una prueba física depende de un dispositivo ausente, continúa con los cambios y verificaciones que sí puedan hacerse.

### A. Establece una referencia reproducible

Usa el archivo de bloqueo del proyecto y revisa el entorno. Con las dependencias correctas instaladas, ejecuta los comandos correspondientes desde la raíz móvil.

```sh
node --version
npm ci
npm run tipos
npm test
```

El piloto entregado reportó 36 pruebas móviles. Verifica el número actual y conserva el detalle de cualquier fallo previo. Las 710 pruebas históricas pertenecen a Windows. No las cuentes como cobertura móvil. No elimines pruebas ni debilites sus condiciones para obtener un resultado favorable.

### B. Construye primero el recorrido de voz a Hoy

1. Observa cómo `dictar`, los eventos del reconocedor, `analizar`, `altaDirecta`, `interpretar` y `ejecutar` se relacionan. Comprueba dónde se genera el identificador de una orden y qué sucede si se reintenta un guardado que sí llegó a SQLite.
2. Asigna una identidad estable al inicio de cada captura. Conserva instante, zona y día de inicio. Separa el borrador de la operación confirmada. Ignora resultados tardíos de sesiones canceladas. Los parciales solo deben alimentar una vista previa. Dos finales de una misma sesión deben producir como máximo una alta.
3. Guarda automáticamente una instrucción directa, completa, inequívoca y reversible como la del encargo. Quita la instrucción del título sin perder letras, acentos o nombres. «Hoy» indica día planeado. Nunca inventes una hora, alarma o vencimiento.
4. Muestra confirmación únicamente después de persistir el cambio. Ofrece «Deshacer» mediante una operación compensatoria con historial. Distingue un reintento técnico de una segunda instrucción deliberada con el mismo texto. En este último caso permite revisar la coincidencia o crear otro pendiente.
5. Si falta claridad, pregunta por el dato concreto y conserva lo entendido. Para «Mañana a las seis correr» ofrece 06:00 y 18:00 en botones. Si hay varias instrucciones, permite revisarlas sin guardar una tarea mal interpretada. Si cambió el día o la zona durante el dictado, presenta ambas fechas antes de confirmar.
6. Permite activar «Revisar siempre antes de guardar». Si falla el micrófono, se deniega el permiso o falta el idioma local, conserva el texto recuperable y permite completar la captura por teclado. No guardes grabaciones.
7. Haz que «¿Qué tengo hoy?» y «¿Cómo voy con mis metas?» respondan con datos actuales y permitan abrir el registro correspondiente. Separa los atrasados de los pendientes de hoy.

### C. Haz corregible cada pendiente y confiable cada aviso

- Implementa una ficha de detalle accesible al tocar el título. Reserva la casilla para completar. Permite editar, cambiar fecha, añadir o quitar un aviso, vincular a una meta, cancelar con motivo, reabrir con siguiente paso y consultar historial. Conserva las cancelaciones fuera de la lista activa y accesibles para recuperación.
- Conserva la base existente mediante migraciones numeradas y probadas sobre una copia ficticia del esquema anterior. Mantén una entrada transaccional para las operaciones de negocio, con identificador, control de versión e historial. Un conflicto debe permitir revisar los cambios. Evita borrar tablas o reiniciar la base para resolver errores de migración.
- Persiste la intención de programar o retirar el aviso junto con el cambio de tarea. Procesa el efecto del sistema operativo después de confirmar la transacción. Distingue «Guardado», «Aviso programado» y «No se pudo programar». No afirmes que el usuario recibió un aviso solo porque el sistema aceptó la solicitud.
- Concilia los avisos de AXIOM al iniciar, volver al frente y detectar cambios de hora o zona. Invalida versiones obsoletas, evita duplicados y permite reintentar. Un toque debe abrir la ficha correcta incluso si la app estaba cerrada. Oculta contenido sensible en pantalla bloqueada de forma predeterminada.

### D. Conecta la acción diaria con el progreso real

Conserva los cinco accesos inferiores **Hoy · Agenda · Voz · Metas · Logros**. La vista Hoy debe mostrar lo próximo, los pendientes anteriores y el avance del día. En Metas permite abrir una meta, ver sus lecturas, asociar un pendiente y registrar avances. Agrega una acción «Crear siguiente paso» que conserve el vínculo.

Distingue «Llevo 120 páginas» de «Leí 10 páginas más». La primera frase registra el total. La segunda registra un incremento único. Si dos metas comparten unidad, pide escoger. Antes de modificar una medición muestra la meta, el valor anterior y el nuevo total. Una corrección conserva el historial. Nunca sumes el mismo incremento dos veces por reintentar.

- Barra diaria = tareas del plan de hoy completadas / tareas vigentes planeadas para hoy. Si el plan está vacío, muestra «Día por planear».
- Barra de una meta = avance medido desde su base hasta el objetivo. Reutiliza el cálculo del dominio. Si falta una lectura, muestra «Sin datos». Conserva el valor real aunque sobrepase la meta.
- Logros a 25, 50, 75 y 100 %. Deben reflejar el valor vigente tras corregirlo. Explica con texto cuánto falta. Evita depender únicamente del color.
- En Agenda conserva la consulta del calendario elegido en modo lectura. Une intervalos superpuestos, excluye eventos libres o cancelados y distingue «Sin permiso» de «Tiempo libre». Si propones un horario, explica qué calendario consultaste. No reserves nada automáticamente.

### E. Mejora la interfaz mientras implementas

Usa como punto de partida la identidad actual en azul profundo, verde y menta. Reserva el contraste más fuerte para la acción principal. Diseña para una mano, con jerarquía clara, botones accesibles, texto ampliable y controles etiquetados para lector de pantalla. Prueba tamaños pequeños y teclado visible. Evita cuadros de confirmación innecesarios para acciones reversibles.

Separa pantallas, persistencia y adaptadores nativos conforme los vayas tocando. Mantén las reglas puras independientes del reloj real, React y la base. Dedica la primera entrega a recorridos utilizables. Evita que una reorganización general del repositorio consuma la sesión.

## 4. Pruebas que definen la aceptación

Convierte cada caso aplicable en prueba automatizada. Para capacidades nativas añade pruebas en emulador o dispositivo cuando estén disponibles y distingue transcripción simulada de voz real.

| Caso | Resultado exigido |
|---|---|
| Dictado central a las 08:00, 17:00 y 23:59 | Una tarea por sesión en el día correcto, sin alarma. Ejecuta los escenarios en bases independientes. |
| Dictado iniciado a las 23:59 y terminado a las 00:01 | Pregunta por la fecha sin perder el título. |
| Parcial, doble resultado final y reintento tras persistir | Una ficha y un solo efecto de alta. |
| Mismo título en otra sesión | Advertencia con opción de crear una segunda ficha. |
| «Recuérdame en 20 minutos leer» a las 23:50 | Vista previa para las 00:10 del día siguiente. |
| Micrófono o avisos denegados | Texto utilizable, tarea recuperable y estado veraz del aviso. |
| Aplazar, cerrar, reabrir y tocar aviso anterior | Sin alarma obsoleta ni cambios involuntarios de estado. |
| Cierre forzado entre persistencia y programación | La tarea reaparece y el aviso se concilia sin duplicación. |
| Lectura 120/240 y cierre de una tarea vinculada | 50 % antes y después del cierre. |
| Sumar 10 con dos reintentos de la misma orden | 130/240. Otra sesión deliberada de 10 puede llevar a 140. |
| Corregir el acumulado a 110/240 | 45 % si se trunca a enteros. Se desactiva el logro de 50 % y queda historial. |
| Eventos de 18:00 a 19:00 y de 18:30 a 19:30 | 90 minutos ocupados. Un hueco posterior empieza como mínimo a las 19:30. |
| Actualizar desde una base anterior con registros ficticios | Se conservan identificadores, asociaciones, lecturas e historial. |

## 5. Compilación y entrega

Al finalizar, ejecuta de nuevo tipos, pruebas y `npm run bundle`. Comprueba también el empaquetado iOS si el entorno lo permite. Para Android verifica el entorno nativo, los permisos combinados y el método de compilación apropiado. Si están disponibles SDK y herramientas, compila un APK local de prueba y verifica que el archivo exista. Distingue si abre por sí solo o necesita Metro. Usa únicamente un emulador o dispositivo de pruebas autorizado para instalación.

Un paquete JavaScript no demuestra que el APK compile ni que funcione el micrófono. Si falta un requisito nativo, documenta el error exacto, deja comandos reproducibles y termina las demás verificaciones. No publiques ni uses compilación remota sin autorización.

Actualiza el README y deja `ESTADO_MOVIL.md` con las decisiones, archivos modificados, resultados, fallos pendientes y primer paso de la siguiente sesión. Al responderme, explica en español sencillo qué puedo hacer ya, cómo probarlo en cinco minutos, dónde está el APK si lo generaste y qué queda sin comprobar. Incluye una tabla breve de pruebas con resultados reales. Si se agota la sesión, conserva el último recorrido funcional y señala exactamente dónde continuar.

## 6. Dirección de las siguientes fases

Tras validar la captura y los recordatorios, sigue con protección local, respaldo cifrado y restauración comprobada antes de usar información sensible. Después desarrolla áreas de vida configurables, hábitos semanales, tres prioridades diarias, hitos, cierre del día y revisión semanal.

La evolución del asistente debe responder «Tengo 20 minutos, ¿qué hago para acercarme a mis metas?». Calcula el tiempo disponible, descuenta compromisos, filtra tareas por duración y dependencia, y ofrece como máximo dos opciones con motivo. Más adelante incorpora contenido compartido voluntariamente desde otras apps, widgets y conectores autorizados de calendario. Cualquier interpretación con IA debe terminar en una propuesta validada por el mismo dominio.

**Empieza ahora.** Abre el proyecto, reproduce la línea base e implementa primero el recorrido completo de dictado, persistencia, confirmación y deshacer. Después continúa con las demás prioridades de esta entrega. Quiero recibir cambios comprobables en la aplicación.
