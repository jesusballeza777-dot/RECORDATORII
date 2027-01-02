# Nemi · móvil 0.16.0

> Hasta la 0.8.0 esta app se llamó «AXIOM Personal». El dueño pidió un nombre más tranquilo y amigable: desde la 0.9.0 es **Nemi** (del náhuatl *nemi*, «vivir»). La carpeta se sigue llamando `axiom-movil/` y por dentro quedan nombres como `axiom.db` o `AXIOM_VARIANTE`: cambiarlos no le sirve a nadie y rompería respaldos y compilaciones. El programa de escritorio de la carpeta de arriba **sigue siendo AXIOM** y no se tocó.

Aplicación para el teléfono (Android primero, compatible con iOS) hecha con React Native, Expo, TypeScript estricto y SQLite. Sirve para registrar pendientes personales por voz o teclado, ver qué sigue hoy, elegir **objetivos** (gimnasio, leer, tomar agua…) con sus días y su hora, y criar a un **compañero** de pixeles que crece con lo que sí cumples. Funciona sin cuenta y sin internet. **Solo datos ficticios en esta etapa.**

La prueba central: tocar el micrófono, decir **«Agrega a mis pendientes de hoy llamar a mamá»** y ver **«Guardado en Hoy · Llamar a mamá»** con **Deshacer**.

> Dónde vamos, qué se probó de verdad y qué falta: **[ESTADO_MOVIL.md](ESTADO_MOVIL.md)**. Léelo antes de continuar el trabajo.
>
> Cómo se ve, de dónde salió cada idea y qué reglas cuidar al cambiar el diseño: **[DISENO.md](DISENO.md)** («el agave del día», desde la 0.9.0 el compañero y los objetivos, desde la 0.10.0 cuidarlo, que flote y lo que dice, desde la 0.11.0 la paleta «Agave suave» y la voz que se ve, y desde la 0.16.0 los dibujos de 64 × 64, su cuarto, su patio de juego y las reglas nuevas de movimiento).

## Probarla en cinco minutos, sin teléfono

No es la app del teléfono: es una vista previa en el navegador con micrófono, avisos, calendario y sonidos **simulados**. Sirve para ver y tocar las pantallas.

```sh
npm ci
npm run demo
```

Abre con doble clic el archivo `dist-web/nemi-demo.html`. Trae pendientes, metas, hábitos y notas de ejemplo (tres semanas ficticias). Cada vez que tocas el micrófono «escucha» una frase de ejemplo distinta.

1. Mira **Hoy**: arriba dice cuántas llevas («1 de 7»). Abajo a la derecha **flota un huevo** con un globo: «¡Hola! Todavía soy un huevo…». Toca **Elegir compañero**.
2. **Elige a tu compañero** entre diez (ajolote, colibrí, xolo, jaguar…), ponle nombre si quieres y toca **Este es mi compañero**.
3. Ya nació y flota en todas las pantallas. **Arrástralo** a donde no te estorbe: se pega a la orilla y se queda ahí.
4. **Tócalo**: te dice algo (cada vez algo distinto) y trae botones. Toca **Cómo está** (o **Darle premios**, si sale).
5. En **Tu compañero** mira **Cómo está** (cuatro barras sin estrenar) y, como la demo trae tres semanas de premios ganados, toca **Darle lo que necesita**: las barras se llenan, se pone radiante y aparece «Le diste … premios» con **Deshacer**.
6. Más abajo está el **Reto de la semana**. Toca **Mi avance**: ahí está tu historia (días, semanas, récords, cómo ha crecido y lo que le has dado).
7. Regresa a **Hoy** y toca el círculo de un objetivo: dice «Hecho hoy · …» con su premio («+1 pesa», «+1 libro»…) y **Deshacer**, y tu compañero festeja.
8. Cierra la pestaña y vuelve a abrir el archivo: te saluda con **otro mensaje**. Cada vez dice algo distinto (a veces un dato curioso).
9. Toca el **micrófono** de abajo y otra vez el micrófono grande: aparece «Guardado en Hoy · Llamar a mamá». Toca **Deshacer**.
10. Toca el **engrane** (arriba a la derecha): en **Compañero y objetivos** están **Compañero flotante** (para guardarlo), los **sonidos** y la hora del **repaso del día**. Ahí mismo, **Elegir otro objetivo** muestra los veinte.
11. Para ver el tema oscuro, en el engrane → **Apariencia** → **Oscuro**.

**Los juegos (0.17.0).** Con tu compañero ya elegido:

1. Toca el **engrane** → **Tu compañero** (o toca al compañero que flota y luego **Cómo está**). Debajo de su hogar está el botón **Jugar con …**.
2. En **Juegos** elige **A brincar** y toca **Empezar**. La primera vez un letrero te dice **«¡Toca ahora!»**. Toca el botón grande **Brincar** (o el dibujo; en la computadora, la barra espaciadora) para pasar macetas, cubetas y troncos. Un segundo toque en el aire da otro brinco. Por debajo de los pájaros se pasa sin brincar. Con el botón de pausa (o la flecha **Regresar**) se detiene; al tocar **Seguir** cuenta «3, 2, 1».
3. Al chocar sin corazones termina: te dice tus puntos, si hubo marca o medalla, y puedes tocar **Otra vez**.
4. Prueba **Lluvia de fruta** (mueve el dedo o el ratón en la franja de abajo; dura un minuto) y **Pares** (encuentra las ocho parejas, sin prisa).
5. De regreso en **Juegos** están tu mejor marca, tus medallas y el **reto de hoy**.

**El asistente (0.12.0).** La demo trae cuatro papeles de mentira (una póliza, un recibo de luz, una cotización y una receta) y tres recuerdos, para que puedas preguntarle:

1. Abajo hay cinco lugares: **Hoy · Plan · micrófono · Biblioteca · Progreso**. Toca el **micrófono** y arriba elige **Platicar**.
2. Escribe **¿Cuál es el teléfono de siniestros?** y toca **Enviar**. Contesta con el dato, un numerito y abajo **de qué papel y de qué página salió** («Póliza del auto, página 2»). Toca esa fuente: abre el papel en esa página.
3. Escribe **Recuérdame pagar la luz el 18 de enero**. No lo guarda: te enseña una tarjeta con **Aprobar** y **No**. Toca **Aprobar** y luego mira que aparece **Deshacer**.
4. Escribe **¿Cuánto tengo en el banco?**: como no lo has guardado, lo dice y no inventa nada.
5. Toca **Qué puedo hacer**: son veintiuna funciones; toca cualquiera y la pregunta con tus datos.
6. Ve a **Biblioteca**: en **Papeles** abre uno y toca **Datos clave**; en **Recuerdos** está lo que Nemi sabe de ti, con su **Olvidar**.
7. Ve a **Progreso**: el **Tablero** tiene tu día y tu semana, lo que Nemi guarda, lo que hizo el asistente y tu compañero.
8. En el engrane → **Mi compañero**: ponle la **gorra** o el **paliacate** y mira **su cuarto**.

En la demo contesta solo el teléfono («Contesto dentro de tu teléfono. Nada sale a internet»). Claude no se puede probar ahí.

**Lo nuevo de la 0.13.0.** En la demo no hay cámara: «Tomar una foto» entrega un recibo de luz de mentira, ya leído, para que veas qué hace Nemi con él.

1. Toca el **micrófono** de abajo. Hasta abajo de **Guardar** está **O con una foto** → **Tomar una foto**.
2. Se abre **Guardar un papel** con **Esto leyó tu teléfono** (el texto, que puedes corregir) y **Lo que entendí**: «Recibo de luz», la fecha límite y el total. Abajo propone el pendiente **«Pagar la luz ($842)» cuatro días antes** de que venza, con su interruptor.
3. Toca **Guardar en mi Biblioteca**: aparece «Papel guardado. Pendiente creado para el …» con **Deshacer el pendiente**.
4. Arriba elige **Platicar**: te recibe con **Buenos días** (o tardes, o noches) y el resumen de tu día. Escribe **¿Qué me toca hoy en el gym?**: contesta con la rutina de ejemplo y te dice de qué papel salió.
5. Regresa a **Guardar**, escribe **nueva meta leer 240 páginas de Pedro Páramo para el 15 de marzo** y toca **Revisar y guardar**: se abre **Nueva meta** ya llena. Nada se guarda hasta que tocas **Guardar meta**.
6. Engrane → **Mi compañero**: en **Reto de la semana** hay **dos para elegir**; más abajo, **Sus gestos** (toca uno para verlo).
7. Engrane → **Respaldo en un archivo cifrado** → **Automático, cada semana**: enciéndelo con una contraseña de prueba. En la demo no hay carpetas de verdad; solo enseña cómo se ve.

**Lo nuevo de la 0.14.0.** En la demo no hay teléfono: los widgets se enseñan como se verían y los botones de «abrir ajustes» no abren nada.

1. Toca el **engrane**. En **Avisos de tu compañero** ahora dice **Uno o dos al día**: uno a las 8:30 y otro a las 5:30 de la tarde solo si te queda algo. Ahí mismo puedes regresar a **Cada tres horas**.
2. Toca **Haz que tus avisos lleguen**: son cuatro pasos para que tu Honor no cierre la app, y abajo **Manda un aviso de prueba**. En la demo dice «programado para las …»; en el teléfono llega de verdad a los 2 minutos.
3. Regresa y toca **Widgets para tu pantalla de inicio**: ahí están **Dictar**, **Hoy** y **Mi compañero**, dibujados con tus datos de ese momento.
4. Engrane → **Hábitos** → abre uno → **¿Cuándo y dónde lo vas a hacer?** Toca un momento («Después de desayunar»), escribe un lugar y **Guardar plan**. Queda como frase: «Después de desayunar, leer, en la sala.»
5. Toca el **micrófono**, escribe **Después de cenar voy a leer en la sala** y toca **Revisar y guardar**: si ya tienes un hábito de leer, pregunta **«¿Es tu plan para «Leer»?»**.

**Lo nuevo de la 0.15.0.** En la demo no hay calendario ni otras apps: se enseña cómo se vería.

1. Engrane → **Widgets para tu pantalla de inicio**: el de **Hoy** ya enseña los títulos. El interruptor **Mostrar los títulos** los esconde.
2. Abre un pendiente que tenga hora: abajo está **Tu calendario** con el botón para abrir tu app de calendario con el evento ya escrito. En el teléfono, tú tocas Guardar allá.
3. Engrane → **Reporte** de la semana: ahí está el **Diario** de tu compañero, con lo que sí pasó esa semana.
4. Busca sin la palabra exacta: «doctor» encuentra lo que guardaste como «médico», y «polisa del auto» (con el error de dedo) encuentra la póliza del carro.
5. Engrane → **Asistente** → **Claude**: ya no se elige modelo; dice cuál usa (el más económico).

**Lo nuevo de la 0.16.0: más definición, su cuarto, su patio y más movimiento.**

1. Toca al **compañero** (o engrane → **Tu compañero**). Arriba está su **hogar**: dos pestañas, **Su cuarto** y **Patio de juego**.
2. En el dibujo: **tócalo a él** (caricia, salen corazones), **toca el piso** (camina hasta ahí), **toca la pelota** (va por ella y la patea) y, en el patio, **toca el columpio**. Los botones **Acariciar** y **Jugar pelota** hacen lo mismo.
3. Déjalo un momento: **pasea solo**. En el patio pasan las nubes y vuela una mariposa.
4. La luz cambia con tu hora: abre la demo de noche y verás la luna y las estrellas.
5. **Hoy ya no lleva el dibujo de pencas** arriba: quedan la cifra y la frase, y la lista sube. Completa un pendiente: saltan **chispas** donde tocaste. Al subir de nivel cae **confeti**. Las barras de avance se llenan desde la izquierda y la pestaña a la que llegas rebota.
6. Si tu teléfono tiene activado «reducir movimiento» (o «quitar animaciones»), nada de eso se mueve y todo se sigue diciendo con palabras.

## Instalarla en un teléfono Android

GitHub compila la app cada vez que cambia esta carpeta (flujo **«APK de Android»**). **Ya no tienes que crear ninguna llave ni cargar secretos**: desde la 0.9.0 el proyecto trae su propia llave de firma y el instalador sale listo.

**Nadie ha instalado todavía ninguna versión en un teléfono**: lo que sigue son los pasos, no un resultado.

1. Entra a GitHub **con tu cuenta** y abre el repositorio `RECORDATORII`.
2. Arriba toca **Actions** → a la izquierda **APK de Android** → la corrida más reciente (la de hasta arriba, con palomita verde).
3. Hasta abajo, en **Artifacts**, toca **Nemi-apk** (o **Nemi-con-Claude-apk** si vas a usar Claude: ver «El asistente y Claude» más abajo). Se descarga un `.zip` que se conserva 14 días.
4. Abre el `.zip` y saca el archivo `.apk`. Si lo bajaste en la computadora, pásalo al teléfono con el cable (carpeta Descargas).
5. En el teléfono, toca el `.apk`. Android pedirá permiso para **instalar apps de esta fuente**: acéptalo solo para el explorador de archivos que estés usando e instala.
6. Abre **Nemi** y acepta micrófono y notificaciones cuando los pida.
7. En tu **Honor 400 (MagicOS 10)**, dentro de Nemi: engrane → **Haz que tus avisos lleguen**. Te lleva por los cuatro ajustes (notificaciones, inicio de apps, batería y candado) y al final manda un **aviso de prueba** que llega en 2 minutos. El más importante, por si lo quieres hacer a mano: Ajustes → Aplicaciones → Inicio de aplicaciones → **Nemi** → apaga «Gestionar automáticamente» y deja encendidos **inicio automático**, **inicio secundario** y **ejecutar en segundo plano**. Sin eso, MagicOS puede cerrar la app y los avisos no suenan.
8. Para poner un **widget**: deja el dedo en un espacio vacío de tu pantalla de inicio → **Widgets** → busca **Nemi** → arrastra **Dictar**, **Hoy** o **Mi compañero**. (En Nemi: engrane → «Widgets para tu pantalla de inicio» enseña cómo se ven.)
9. En la app: engrane → **Diagnóstico del teléfono y de Nemi**. Debe decir **«Cifrado de la base: activo (SQLCipher …); el archivo no se lee por fuera»**.

No viene de ninguna tienda y no se actualiza sola: para poner una versión nueva se instala el APK nuevo encima (los datos se conservan porque la firma es la misma). Antes de desinstalar, crea un respaldo.

| Archivo | Para qué | Nombre en el teléfono | Internet | Firma |
|---|---|---|---|---|
| **Nemi-apk** | El tuyo, el de verdad | Nemi (`mx.nemi.personal`) | **Sin permiso de internet** | Llave abierta del proyecto (o la tuya, si cargas secretos) |
| **Nemi-con-Claude-apk** | El mismo, para quien quiera que el asistente le pregunte a Claude | Nemi (`mx.nemi.personal`): **se instala encima del otro y conserva los datos** | Con permiso de internet; solo lo usa Claude, y solo si lo enciendes | La misma llave del proyecto |
| **Nemi-PRUEBA-apk** | Solo para mirar y probar | Nemi prueba (`mx.nemi.personal.dev`) | Con permiso | Llave pública de pruebas |

### La llave abierta: qué es y qué cambia

Android solo deja actualizar una app si la versión nueva viene firmada con la misma llave. Antes te tocaba crearla y cargar cuatro secretos en GitHub. Pediste algo más abierto, así que ahora la llave vive en el proyecto: `firma/nemi-abierta.jks` (explicada en [firma/LEEME.md](firma/LEEME.md)).

- **Lo que ganas:** cero pasos. Cualquier corrida de GitHub, y cualquier computadora con el proyecto, produce un instalador que se actualiza encima del anterior.
- **Lo que no cambia:** tus datos. La base sigue cifrada dentro del teléfono con una clave que solo existe en ese teléfono, y el respaldo sigue cifrado con **tu** contraseña. La llave de firma no abre nada de eso.
- **Lo que cedes:** mientras el repositorio sea público, cualquiera puede bajar esa llave y fabricar un instalador que Android aceptaría como actualización de Nemi. Para que te afecte tendrías que instalarlo tú a mano desde otro lado. **Instala solo lo que bajes de tu propio GitHub.** Si haces privado el repositorio (abajo), ese riesgo se cierra.
- **Si un día quieres una llave solo tuya:** carga los cuatro secretos `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD` en GitHub y el flujo la usa sola. Cambiar de llave obliga a: respaldo → desinstalar → instalar → restaurar.

### Si usabas una versión anterior (AXIOM Personal o el piloto)

Son **otras apps** para Android (`mx.axiom.personal`, `mx.axiom.personal.piloto`): Nemi no las reemplaza ni ve sus datos, y pueden estar instaladas al mismo tiempo. Nada se borra solo. Para pasar tus datos:

1. En la app **vieja**: engrane → **Respaldo en un archivo cifrado** → crea el archivo con una contraseña y guárdalo.
2. En **Nemi**: engrane → **Respaldo** → **Elegir el archivo de respaldo** → pon la contraseña → **Restaurar**. Acepta archivos `.axiom` (los de antes) y `.nemi` (los nuevos).
3. Revisa que estén tus pendientes, metas, hábitos y notas.
4. Solo entonces desinstala la vieja (mantén presionado su icono → Desinstalar).

Un respaldo hecho con la 0.6.0 se restaura completo en esta versión: lo comprueba la prueba M229 con un archivo real de la 0.6.0.

### Variantes (para quien compila)

`app.config.ts` lee la variable `AXIOM_VARIANTE`:

| Variante | Identificador | Internet | Uso |
|---|---|---|---|
| `desarrollo` (si no se pone nada) | `mx.nemi.personal.dev` | Sí (lo necesita Metro) | Programar y el APK de prueba |
| `local` | `mx.nemi.personal` | **Bloqueado** | El del dueño |
| `nube` | `mx.nemi.personal` | Sí | «Nemi con Claude» (0.12.0): igual a `local` más el permiso de internet que necesita el asistente para preguntarle a Claude |

`VERSION_CODE` es el número interno de Android; en GitHub vale el número de corrida más 1000, para que siempre suba. Para compilar en una computadora propia (Android Studio y JDK 17): `npm ci && npm run revisar && AXIOM_VARIANTE=local npx expo prebuild --platform android && cd android && ./gradlew assembleRelease`, con `AXIOM_KEYSTORE_FILE=$PWD/../firma/nemi-abierta.jks`, `AXIOM_KEYSTORE_PASSWORD=nemi-abierta`, `AXIOM_KEY_ALIAS=nemi` y `AXIOM_KEY_PASSWORD=nemi-abierta` en el entorno. Sin ellas el APK sale **sin firmar**; nunca cae en la llave de pruebas.

El dictado exige Android 13 o posterior con el paquete de voz en español instalado para funcionar sin conexión; si no, la app lo dice y se usa el teclado.

### Recomendación: haz privado el repositorio

Hoy el repositorio es público. No trae datos reales, pero cualquiera puede ver el código, la llave abierta y descargar los APK. Para hacerlo privado: GitHub → **Settings** → hasta abajo, **Change repository visibility** → **Make private**. Es tu decisión; nadie la cambió por ti.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run tipos` | Revisa los tipos de TypeScript. |
| `npm test` | 427 pruebas (desde la 0.17.0, J01–J17 y J05b de los juegos: que toda pista se pueda pasar, puntos, medallas, reto, empujón y la partida guardada; desde la 0.16.0, D01–D12 del afinado de dibujos, los dos lugares, la luz según la hora, a dónde camina, qué pasa al tocar y lo que llega de afuera; desde la 0.15.0, Q01–Q10 de Haiku, títulos del widget, calendario, compartir, diario y búsqueda; desde la 0.14.0, G01–G24 de avisos, plan de hábitos, guía de avisos, widgets, Claude por partes y nuevo comienzo; desde la 0.13.0, F01–F19 de fotos, recibos, rutina, saludo, meta por voz, reto, respaldo automático y gestos; desde la 0.12.0, K01–K74 del asistente y V01–V15 de la ropa y el cuarto) de reglas, datos, colores de los dos temas, letras, gramática, respaldo, hábitos, frases, reportes, cimientos, el agave del día y, desde la 0.9.0, objetivos con días, compañero, repaso y dibujos (Node, SQLite en memoria y sin cifrado). |
| `npm run simular` | 30 simulaciones (desde la 0.17.0, S66 a S70: cientos de partidas completas de los juegos jugadas por jugadores de prueba y 1,500 partidas guardadas, buenas y malas; desde la 0.11.0, S64 y S65: 38,000 frases dichas de prisa y 690 con números que no son horas) y con historias al azar repetibles: vida diaria, órdenes mal formadas, frases, tiempo y zonas, actualización desde el piloto, carga, meses de hábitos, avisos y reportes, y el compañero (30 historias de 90 días: nunca pierde energía). Tarda unos 5 minutos. |
| `npm run mono` | Recorridos al azar sobre la vista previa (toques, texto, dictados, reaperturas). Requiere `npm run previa` antes. `SEMILLA=7 MONOS=1` repite una historia. |
| `npm run bundle` | Empaqueta el código para Android. No es un instalador. |
| `npm run revisar` | Los tres anteriores, en ese orden. |
| `npm run previa` | Compila la vista previa de navegador en `dist-web/`. |
| `npm run pantallas` | 105 recorridos automáticos sobre la vista previa (P102–P105, de la 0.17.0, juegan «A brincar», «Lluvia de fruta» y «Pares» y prueban «reducir movimiento»; P99–P101, de la 0.16.0, recorren el cuarto y el patio, «reducir movimiento» y las chispas; P94–P98, de la 0.15.0, el calendario, lo compartido, el diario, la búsqueda y las anclas; P87–P93, de la 0.14.0, recorren los avisos, la guía con su aviso de prueba, el plan de un hábito a mano y por voz, los widgets, la dirección de «Dictar» y la respuesta de Claude por partes; P79–P86, de la 0.13.0, recorren la foto de un recibo, la rutina del gym, la foto desde el micrófono, la meta por voz, el saludo, el reto a elegir, el respaldo automático y los gestos; P66–P78, de la 0.12.0, recorren los avisos de cada dos horas, la barra nueva, la plática con fuentes, aprobar y deshacer, los recuerdos, la Biblioteca, leer una foto con permiso, los ajustes de Claude, el tablero, las veinte funciones, un papel con órdenes escondidas y el compañero con ropa y cuarto; P53–P65, de la 0.11.0, recorren la voz que entiende, las preguntas, posponer, el cierre de la noche, el filtro por tipo y «Lo que Nemi sabe de ti»; P48–P52, de la 0.10.0, recorren el flotante, los mensajes, el cuidado, «Mi avance» y el dictado con días; P37–P41 miden Hoy en 412×892, los dos temas, cinco tamaños con letra al 130 %, zonas de toque y movimiento; P42–P47 recorren el compañero, los objetivos, los premios, los niveles, el repaso y el nombre nuevo); deja capturas en `evidencia/pantallas/`. `SOLO=P37,P39 npm run pantallas` corre solo esos. Usa el Playwright del proyecto de escritorio (carpeta de arriba, `npm ci`). |
| `npm run demo` | Vista previa en un solo archivo, con las letras dentro: `dist-web/nemi-demo.html`. |
| `npm run iconos` | Vuelve a dibujar el icono, el icono de aviso y la pantalla de inicio (`assets/*.png`) con la geometría del agave y los colores de la paleta. Solo hace falta si cambia alguno de los dos. |
| `npx expo export --platform ios --output-dir dist-ios` | Empaqueta el código para iOS. |

## Cómo está hecha

```
dominio/     9 archivos tomados del AXIOM de escritorio (fechas, cálculos). No se tocan.
nucleo/      Reglas puras: no conocen reloj, pantalla ni base. Reciben la hora como dato.
             entender (frases) · correccion (corregir hablando) · captura (sesión de dictado) · medicion · avisos · dia · avance · libre · textos · entrada · pulso
             agave (qué cuenta hoy, la frase y la geometría de las pencas) · diagnostico
             catalogo (los 20 objetivos y su premio) · companero (energía, nivel, etapa, ánimo, reto, medallas y trofeos, calculados de lo guardado)
             cuidado (las cuatro barras) · retos · historia («Mi avance») · mensajes y curiosos (lo que dice) · burbuja (dónde flota)
             criaturas (los dibujos de cuadritos: 10 compañeros × 3 etapas, huevo y premios) · pixeles (la cara según el ánimo) · premios
             habitos (semana y meta) · dichos (notas, «ya lo hice», hábito nuevo, preguntas) · recordatorios (avisos de hábito y repaso del día) · reporte · patrones («Nemi nota»)
             cofre (cifrado del respaldo: scrypt + AES-256-GCM)
             carrera · cosecha · pares (las reglas de los tres juegos del compañero) · juegos (medallas, marcas, reto de hoy y empujón) · arteDeJuego (sus dibujos)
datos/       SQLite. migraciones (numeradas) · ordenes (la puerta para escribir) · consultas · capturar · conciliar · respaldo (exportar y restaurar)
nativo/      Adaptadores del teléfono: base, voz, avisos, calendario, reloj, archivos, sonidos. Los *.web.ts son dobles para la vista previa.
interfaz/    paletas (los colores de día y de noche, el único lugar donde viven) · tema (letras, tamaños y estilos por tema) · piezas · vivo (orbe de voz, anillo, chispas, confeti y movimiento) · escena (el cuarto y el patio del compañero) · selectores · tienda (estado de la app) · criatura (pinta los cuadritos) · companero.
pantallas/   Hoy · Agenda · Voz · Metas · Logros · DetalleDeFicha · NuevaTarea · Ajustes · Respaldo · Habitos · Notas · Reporte
             Companero (y elegirlo) · Objetivos (catálogo y formulario con días y hora) · Repaso («¿Cumpliste hoy?»)
             Juegos (el menú de juegos y la pantalla donde se juega)
assets/      Letras (Bricolage Grotesque y Figtree, con su licencia), iconos y los dos sonidos.
firma/       La llave abierta del proyecto y su explicación.
App.tsx      El marco: carga las letras, abre la base, sigue el tema del teléfono, barra de abajo con el micrófono y el mensaje con «Deshacer».
motor.ts     Fachada que conserva las 36 pruebas del piloto 0.1.0.
pruebas/     *.test.mjs (reglas y datos) y pantallas/recorrido.cjs (recorridos de pantalla).
```

Reglas que no se rompen:

- **Un solo registro por compromiso.** Hoy, Agenda, Metas y Logros leen la misma ficha.
- **Toda escritura pasa por `ejecutar()`** (`datos/ordenes.ts`): una transacción, con identificador de orden, versión e historial. Repetir la misma orden no hace nada; el historial no se edita ni se borra. La única otra vía es restaurar un respaldo (`datos/respaldo.ts`): reemplaza todo en una transacción y lo anota en el historial.
- **Primero se guarda, después se toca el teléfono.** El aviso queda en una cola; `conciliar` lo programa y solo entonces dice «Aviso programado».
- **Nada se mueve solo.** Un pendiente de ayer conserva su fecha y aparece en «De días anteriores».
- **Ver un aviso no es atenderlo. Completar una tarea no suma a la meta.**
- **Nunca se inventa una hora ni un día.** «A las seis» pregunta 06:00 o 18:00; «en ocho días» muestra los dos días posibles.
- **Corregir no es dictar.** La corrección por voz tiene su botón; lo que no se entiende deja la propuesta intacta y un «sí» suelto no guarda.
- **Un hábito se mide por semana y nada lo marca solo.** Ni el aviso ni un pendiente con el mismo nombre.
- **«Nemi nota» sugiere, no actúa.** Cada patrón muestra su evidencia y se calcula en el teléfono.
- **El compañero nunca pierde.** Su energía, su nivel y sus premios se calculan de lo que está guardado; no cumplir no quita nada, y Deshacer una marca deshace su premio.
- **Jugar es por gusto.** Una partida terminada queda en el historial, pero no suma energía, no mueve las barras del compañero y no marca ningún objetivo. Al revés sí: lo que cumples hoy le da un empujón en el juego.
- Fechas solo con `dominio/fechas.ts`; instantes en UTC; días como AAAA-MM-DD.

## Privacidad y límites de esta entrega

- Sin cuenta, sin telemetría, sin envío de mensajes ni pagos. La variante `local` **ni siquiera tiene permiso de internet**: el flujo de GitHub lo revisa en el APK final. La única salida a internet de todo el proyecto es la de «Nemi con Claude» hacia la API de Claude, **apagada mientras el dueño no escriba su llave y la encienda** (ver «El asistente y Claude»).
- La voz se reconoce **en el teléfono** (`requiresOnDeviceRecognition`). No se graba ni se envía audio. Si el teléfono no puede, se usa el teclado.
- **Cámara y fotos (0.13.0):** el permiso de cámara se pide hasta que tocas «Tomar una foto». La foto se lee **dentro del teléfono** (lector de letras ML Kit de Google, con su modelo incluido en el APK: no descarga nada). La foto no se guarda: se guarda el texto leído, que puedes corregir. Ese lector trae una pieza que manda estadísticas de uso a Google cuando hay internet; Nemi le quita su camino de salida (`herramientas/sin-telemetria.plugin.cjs`) y el flujo de GitHub falla si reaparece. En «Nemi» (sin permiso de internet) no puede salir nada de todos modos. Mandar una foto a Claude sigue siendo aparte, opcional y con aviso («Releer con Claude»).
- **Respaldo automático (0.13.0):** apagado de fábrica. Si lo enciendes, la contraseña queda en el almacén seguro del teléfono (no en la base ni en el respaldo) y cada 7 días, al abrir la app, se deja un archivo cifrado nuevo en la carpeta que elegiste. No sube nada y no borra respaldos anteriores.
- **Widgets (0.14.0):** para dibujarlos con la app cerrada, Nemi deja en el almacén seguro del teléfono una «foto» chica con hoy y los dos días siguientes (cuántos pendientes, los primeros títulos, y el compañero). **Con «ocultar contenido» encendido —así viene— esa foto no guarda ningún título ni el nombre del compañero**, y el widget solo dice cuántos hay. La librería de widgets entrega la imagen a la pantalla de inicio por una pieza de solo lectura que Android exige «exportada»; cada imagen lleva un nombre al azar de 64 letras que hace de contraseña. Los widgets no agregan permisos ni salen a internet. Ojo: un widget está en tu pantalla de inicio, a la vista de quien tome tu teléfono desbloqueado.
- **Guía de avisos (0.14.0):** «Haz que tus avisos lleguen» solo abre ajustes del teléfono y programa un aviso de prueba local. No manda nada a ningún lado. Nemi no puede comprobar los ajustes de MagicOS: «Ya lo hice» es tu palabra.
- **Compartir hacia Nemi (0.15.0):** Nemi aparece en el menú «Compartir» de otras apps para recibir **un texto o una foto**. Lo recibido entra a la revisión de siempre y no se guarda solo; no se manda a ningún lado. Nemi no lee nada de la otra app: solo lo que tú eliges compartir.
- **Apuntar en tu calendario (0.15.0):** Nemi **no escribe** en tu calendario. Abre tu app de calendario con el evento ya llenado y tú decides si lo guardas.
- **Su cuarto y su patio (0.16.0):** acariciarlo, jugar o pasearlo no se guarda en ningún lado. Lo único que se recuerda es en cuál de los dos lugares lo dejaste.
- Calendario: **solo lectura** (`WRITE_CALENDAR` bloqueado). Se leen horarios del calendario que elijas; los títulos no se guardan ni se muestran. No se reserva nada.
- Avisos: por defecto el aviso no muestra el título de la tarea («Tienes un recordatorio») ni el nombre del hábito («Tienes un hábito por hoy»). Se cambia en Ajustes o desde el formulario del hábito.
- Reportes, patrones y las veintiuna funciones del asistente se calculan en el teléfono con los datos de la propia app. Un modelo de lenguaje (Claude) solo entra si el dueño lo enciende, y aun así las fuentes, la certeza y lo que se propone lo deciden las reglas.
- La base (`axiom.db`) va **cifrada con SQLCipher**. Su llave son 32 bytes al azar guardados en el almacén seguro del teléfono (Android Keystore), sin pedir huella: así los avisos se pueden conciliar con la pantalla bloqueada. Al abrir, la app comprueba que el cifrado de verdad esté activo; si no, no guarda nada. Si la base está pero la llave se perdió, no crea otra por su cuenta: enseña una pantalla de recuperación. La vista previa del navegador y las pruebas en Node **no cifran** (solo llevan datos ficticios). Desinstalar la app borra los datos, salvo que hayas creado un **respaldo**: un archivo cifrado con tu contraseña (scrypt + AES-256-GCM) que tú guardas donde quieras. La app no lo sube a ningún lado y no pide permiso de almacenamiento. Si olvidas la contraseña, no hay forma de abrirlo.
- No importa nada del AXIOM de escritorio (ni `axiom.db`, ni proveedores, ni facturas).
- Avisos a la hora exacta: se declara `USE_EXACT_ALARM`, que Android 13 o posterior concede solo. Aun así un Honor puede retrasarlos si no se ajusta el inicio de aplicaciones (paso 7 de la instalación). **Ojo si algún día se publica en Google Play:** ese permiso está reservado a apps cuya función central es alarma, temporizador o calendario, y Google pide declararlo; Nemi no se publica en tiendas, así que hoy no aplica.

## El asistente y Claude (0.12.0)

El compañero ahora contesta. **Funciona completo sin internet**: busca en tus papeles, notas, recuerdos, pendientes, hábitos y metas, y dice de dónde salió cada dato. Claude es un extra opcional que redacta mejor y lee fotos y PDF.

**Para usar Claude hacen falta tres cosas, y las tres las haces tú:**

1. Instalar **Nemi-con-Claude-apk** en vez de (o encima de) Nemi-apk. Es la misma app con permiso de internet.
2. Conseguir una **llave de la Consola de Claude**. No es tu cuenta de claude.ai: es una cuenta aparte en `platform.claude.com`, se paga por uso (centavos por pregunta). Ahí: crea la cuenta → **Billing** (pon saldo, con 5 dólares sobra para empezar) → **API keys** → **Create key** → cópiala.
3. En Nemi: engrane → **Asistente** → **Claude** → pega la llave → **Guardar la llave** → **Probar la conexión** → enciende **Usar Claude por internet**.

**La llave no se manda por chat a nadie, ni a un asistente.** Solo se escribe en esa pantalla de Nemi. Queda en el almacén seguro del teléfono, no se vuelve a ver (solo sus últimas cuatro letras), no viaja en el respaldo y se quita con **Quitar la llave**.

| Qué | Cómo quedó |
|---|---|
| Qué sale del teléfono | La pregunta, los fragmentos de tus papeles que la contestan y tu agenda de hoy. Nunca contraseñas, NIP, tarjetas ni CLABE (esos ni se guardan). Una foto o PDF solo sale si dices que sí a la tarjeta que lo avisa |
| Cuánto cuesta | Tope del mes elegido por ti (1, 3, 5 o 10 dólares; empieza en 3). Cada respuesta tiene tope de 5 centavos de dólar. El gasto se ve en el Tablero |
| Si falla | Sin internet, sin saldo, llave mala o tope alcanzado: contesta el teléfono y lo dice. Nada se rompe |
| Qué puede hacer | Contestar y **proponer** pendientes, recordatorios y recuerdos. Todo espera tu **Aprobar**. No manda mensajes, no escribe en tu calendario y no borra |
| Quién decide la certeza | Las reglas de Nemi («Verificado», «Probable», «No verificado»), no Claude |

Desde la **0.14.0** la respuesta de Claude **se ve llegar poco a poco** en la plática, y las instrucciones fijas se marcan para que la API las guarde unos minutos y cobre una fracción por releerlas. La cuenta de gasto que ves en el Tablero cuenta esa memoria de más, nunca de menos. Si la transmisión se corta a la mitad, lo que se alcanzó a ver se descarta y contesta el teléfono.

Desde la **0.15.0**, por pedido del dueño, **todo lo que va a Claude usa el modelo más económico (Claude Haiku 5.5)**: contestar, leer fotos y PDF, todo. Ya no se elige modelo. Una pregunta normal cuesta fracciones de centavo; leer un recibo, alrededor de una décima de centavo de dólar.

Nada de esto se ha probado con una llave real: aquí no hay llave ni salida a la API. Está en la lista «Por probar en el teléfono (0.12.0)» de `ESTADO_MOVIL.md`.

## Qué se le puede decir (0.11.0)

Todo se entiende **dentro del teléfono**, con reglas: sin internet y sin enviar la voz a ningún lado. Si duda, pregunta; nunca inventa una hora ni un día.

| Dices | Qué hace |
|---|---|
| «gym 6:30» · «dentista mañana 10 am» · «Salida con mis amigos a las 7pm» | Un pendiente con su día, su aviso y su tipo (Ejercicio, Salud, Personas…). Lo enseña en tres fichas que se corrigen con un toque |
| «tengo que llevar el carro al taller el viernes» | Quita el «tengo que» y guarda «Llevar el carro al taller» el viernes |
| «cada martes y jueves gym a las 7» · «leer 20 páginas diarias» | Abre el formulario de objetivo ya lleno |
| «Idea: regalo para mamá» · «nota: la clave es 4521» | Una nota |
| «¿qué tengo mañana?» · «¿qué sigue?» · «¿cuándo es el dentista?» | Contesta con lo que ya guardaste; no guarda nada |
| «mejor a las siete» · «mejor el viernes» · «sin alarma» · «guárdalo» | Corrige la propuesta hablando |
| «ya fui al gym» | Marca el objetivo de hoy |

Desde la 0.13.0, diciendo la palabra **meta** al principio se crea una meta: «nueva meta leer 240 páginas de Pedro Páramo para el 15 de marzo», «crea una meta: ahorrar 5 mil pesos antes del 30 de junio», «mi meta es correr 100 km para fin de año». Se abre el formulario con lo que entendió; lo que no dijiste (el número o la fecha) te lo pide ahí. «Para marzo», sin día, no se toma como fecha.

Lo que **no** entiende todavía: metas dichas sin la palabra «meta» («quiero ahorrar 5000 pesos para marzo») y horarios de tal a tal hora («junta de 10:00 a 11:00», «trabajo de 9 a 5 pm»). Ahí pregunta en vez de adivinar, y ofrece guardar la frase como nota. «Trabajo de 9 a 5», sin más, queda como pendiente de hoy sin alarma.

## Archivos agregados en 0.17.0 (sin dependencias nuevas)

Los juegos del compañero: «A brincar», «Lluvia de fruta» y «Pares». Se abren desde la pantalla del compañero, con el botón «Jugar con …».

| Qué | Para qué |
|---|---|
| `nucleo/carrera.ts` | Las reglas de «A brincar»: correr, brincar (y un segundo brinco en el aire), corazones, estrellas, burbuja, imán y las pistas, que siempre se pueden pasar. Pura: sin reloj ni azar del teléfono, todo sale de una semilla |
| `nucleo/cosecha.ts` | Las reglas de «Lluvia de fruta»: un minuto, fruta que cae a su alcance, racha que multiplica y abejorros que aturden |
| `nucleo/pares.ts` | Las reglas de «Pares»: ocho parejas, sin reloj |
| `nucleo/juegos.ts` | Cuáles juegos hay, las medallas, la mejor marca, el reto de hoy y el empujón que da lo que cumples |
| `herramientas/arte64/juego.py` y `nucleo/arteDeJuego.ts` (generado) | Los dibujos de los juegos: lo que se brinca, lo que se atrapa y los fondos que corren. Arte original; no se edita a mano |
| `interfaz/juego.tsx` | Los tres tableros y el motor (`useBucle`): el único lugar de Nemi que se mueve cuadro por cuadro, y solo mientras se juega |
| `pantallas/Juegos.tsx` | El menú de juegos y la pantalla donde se juega, se pausa y se ve el resultado |
| Orden nueva `partida` | Una partida terminada queda en el historial (juego, puntos y día). **Sin tabla nueva y sin migración**: la estructura de datos sigue en la 7 |

## Archivos agregados en 0.16.0 (sin dependencias nuevas)

| Qué | Para qué |
|---|---|
| `herramientas/arte64/` (`lienzo.py`, `pulir.py`, `generar.py`, `hoja.py`, `hoja_premios.py`, `escenas.py`) | El molde que dibuja a los compañeros a 64 × 64 y los premios a 32 × 32 (usa las mismas especies de `arte32`), y el que dibuja el cuarto, el patio y lo que se mueve. Python con Pillow, solo para quien cambie los dibujos: `python3 herramientas/arte64/generar.py --escribir` y `python3 herramientas/arte64/escenas.py --escribir` |
| `nucleo/criaturas.ts` (vuelto a generar), `nucleo/escenas.ts` (nuevo, generado) | Los dibujos como datos. No se editan a mano |
| `nucleo/afinar.ts` | Dobla un dibujo de cuadritos redondeando esquinas y adelgazando el contorno: así se ven la ropa y los muebles |
| `nucleo/escena.ts` | Las reglas del hogar del compañero: la luz según la hora, dónde se para, a dónde pasea, qué se tocó y qué dice. Pura, sin azar ni reloj |
| `interfaz/escena.tsx` | La escena viva (`Hogar`) |
| `interfaz/vivo.tsx` | Piezas nuevas de movimiento: chispas, confeti, rebote de pestaña, barra que se llena y el ciclo de ambiente |
| `herramientas/llegada.plugin.cjs` | Cambia la pantalla principal de Android al compilar: lo último que llega de afuera (compartir, widget «Dictar») es lo que vale aunque Android hubiera cerrado la app, y lo ya atendido no regresa. Salió de la revisión; sin probar en un teléfono |
| Ajuste nuevo `lugar_del_companero` | En cuál de los dos lugares se quedó. Viaja en el respaldo. **Sin migración**: la estructura de datos sigue en la 7 |

## Archivos agregados en 0.15.0 (sin paquetes nuevos)

| Qué | Para qué |
|---|---|
| `nucleo/modelos.ts` | Un solo modelo para todo lo de Claude (el más económico) y su cuenta de costo, con la tarifa mayor cuando la entrada pasa de 100 mil unidades |
| `nucleo/cita.ts`, `nativo/calendario.ts` (`abrirCalendarioCon`) | Armar el evento y abrir la app de calendario del teléfono con él. Usa `expo-calendar`, que ya estaba; **no pide permiso de escritura** |
| `nucleo/compartido.ts`, `nativo/compartido.ts`, `modules/nemi-lector` (Kotlin) | Recibir un texto o una foto desde «Compartir» de otra app. En `app.config.ts`, dos filtros nuevos (`SEND` de texto y de imagen) |
| `nucleo/diario.ts` | El diario semanal del compañero, escrito con reglas dentro del teléfono |
| `nucleo/busqueda.ts` | Más sinónimos y tolerancia a errores de dedo |
| Revisión nueva en `apk-android.yml` | La compilación falla si el APK no declara que recibe textos y fotos compartidos |

## Dependencia y archivos agregados en 0.14.0

| Qué | Para qué | Licencia |
|---|---|---|
| `react-native-android-widget` **0.25.0** (versión exacta; la 0.26 es para React Native 0.88 y aquí se usa 0.83) | Los tres widgets de la pantalla de inicio. Agrega al APK sus tres receptores, un servicio para listas y la pieza que entrega la imagen del widget. **No agrega permisos** | MIT |
| `expo/fetch` | Recibir la respuesta de Claude por partes. **Ya venía dentro de Expo**: no es un paquete nuevo | MIT |
| `nucleo/widget.ts`, `widgets/` (`dibujos.tsx`, `tarea.tsx`, `registro.ts`), `nativo/widgets.ts`, `nativo/enlaces.ts`, `pantallas/Widgets.tsx` | La «foto» que leen los widgets, cómo se dibujan, la tarea que los pinta con la app cerrada, la dirección `nemi://dictar` y la pantalla que los enseña | Propio del proyecto |
| `herramientas/imagenes-de-widgets.mjs`, `assets/widgets/*.png` | Las tres imágenes de muestra que el teléfono enseña al elegir un widget | Propio del proyecto |
| `nucleo/llegada.ts`, `nativo/llegada.ts`, `pantallas/Llegada.tsx` | La guía «Haz que tus avisos lleguen» y su aviso de prueba | Propio del proyecto |
| `nucleo/plan.ts` | El plan «después de…, haré…, en…» de un hábito, y entenderlo dicho de corrido | Propio del proyecto |
| `nucleo/flujo.ts` | Armar la respuesta de Claude conforme llega | Propio del proyecto |
| `nucleo/comienzo.ts` | «Nuevo comienzo»: lunes, primero de mes, año nuevo y 7 de enero | Propio del proyecto |
| Revisión nueva en `apk-android.yml` | La compilación falla si el APK no declara los tres widgets | Propio del proyecto |
| Sin migración | El plan de un hábito vive en el historial (orden `habito_plan`); el ritmo de avisos y la guía, en la tabla de ajustes. La estructura de datos sigue en la **7** | — |

## Dependencias y archivos agregados en 0.13.0

| Qué | Para qué | Licencia |
|---|---|---|
| `expo-image-picker` ~55.0.24 (instalada con `EXPO_OFFLINE=1 npx expo install`) | La cámara y el selector de fotos del sistema para «Tomar una foto» y «Elegir una foto». Agrega el permiso de **cámara**, que se pide al tocar el botón. No se le quitó el permiso de micrófono porque el dictado lo usa | MIT |
| `com.google.mlkit:text-recognition:16.0.1` (Gradle, dentro de `modules/nemi-lector`) | Lee las letras de una foto **dentro del teléfono**, con el modelo latino incluido en el APK (unos MB más; no necesita internet ni Google Play para bajar nada) | Términos de ML Kit de Google (no es software libre) |
| `modules/nemi-lector` (módulo local de Expo, Kotlin) | El puente mínimo hacia ese lector: `leer(ruta)` → líneas con su lugar en la foto | Propio del proyecto |
| `herramientas/sin-telemetria.plugin.cjs` | Quita del APK el camino por el que ML Kit manda estadísticas de uso. El flujo `apk-android.yml` revisa que no reaparezca, que sí esté el lector y que estén los permisos de cámara y micrófono | Propio del proyecto |
| `nucleo/renglones.ts`, `recibos.ts` | Acomodar lo leído por renglones; reconocer qué papel es (luz, agua, gas, tarjeta, internet, teléfono, predial, tenencia, seguro, colegiatura, renta, rutina, receta, cita, garantía, contrato), su fecha de pago y su total, y proponer el pendiente 4 días antes | Propio del proyecto |
| `nucleo/metaDicha.ts`, `respaldoAuto.ts`, `gestos.ts` | La meta dicha de corrido, cuándo toca el respaldo semanal y qué gesto va con qué momento | Propio del proyecto |
| `nativo/lector.ts` (y `lector.web.ts`), `interfaz/respaldoSolo.ts` | Llamar al lector de fotos; crear el respaldo de la semana sin preguntar | Propio del proyecto |
| Sin migración | El reto elegido vive en el historial (orden `reto`); los ajustes del respaldo automático, en la tabla de ajustes de siempre. La estructura de datos sigue en la **7** | — |

## Dependencia y archivos agregados en 0.12.0

| Qué | Para qué | Licencia |
|---|---|---|
| `expo-image-manipulator` ~55.0.21 | Achica la foto de un papel antes de mandarla a leer a Claude (cuesta menos y sale menos del teléfono). Solo la usa `nativo/papeles.ts`. Sin permisos nuevos | MIT |
| `nucleo/asistente.ts`, `habilidades.ts`, `saber.ts`, `busqueda.ts`, `trozos.ts`, `extraer.ts`, `cuentas.ts`, `certeza.ts` | El cerebro de reglas: veinte funciones, búsqueda en lo guardado, fuentes y certeza | Propio del proyecto |
| `nucleo/guardian.ts`, `memoria.ts`, `huella.ts` | Qué se puede proponer, qué nunca se guarda (secretos) y la huella de cada papel | Propio del proyecto |
| `nucleo/orquesta.ts`, `instrucciones.ts`, `peticion.ts`, `modelos.ts` | Cuándo preguntarle a Claude, con qué instrucciones, con qué topes y cuánto cuesta | Propio del proyecto |
| `nucleo/pulsos.ts`, `tablero.ts`, `atuendo.ts` | Avisos de cada dos horas (cada tres desde la 0.13.0), números del tablero, ropa y cuarto del compañero | Propio del proyecto |
| `datos/saber.ts`, `platica.ts`, `charla.ts`, `aprobar.ts` | Leer lo guardado para el asistente, la plática, el registro de actividad y aprobar o deshacer | Propio del proyecto |
| `nativo/claude.ts`, `secreto.ts`, `papeles.ts` (y sus dobles `.web.ts`) | La llamada a Claude con `fetch`, la llave en el almacén seguro y elegir foto o PDF | Propio del proyecto |
| `pantallas/Charla.tsx`, `Biblioteca.tsx`, `Recuerdos.tsx`, `Tablero.tsx`, `Claude.tsx`, `Funciones.tsx`, `interfaz/atuendo.tsx` | Las pantallas nuevas | Propio del proyecto |
| Migración 7 (`datos/migraciones.ts`) | Tablas `papel`, `trozo`, `recuerdo`, `olvido`, `charla` y `actividad` | Propio del proyecto |

## Archivos agregados en 0.11.0 (sin dependencias nuevas)

| Qué | Para qué | Licencia |
|---|---|---|
| `nucleo/oido.ts` | Acomoda las horas dichas de prisa antes de interpretarlas | Propio del proyecto |
| `nucleo/clases.ts` | Deduce el tipo de cada pendiente con una lista de palabras a la vista y aprende de lo que el dueño acomoda | Propio del proyecto |
| `nucleo/preguntas.ts` | Contesta preguntas sobre lo guardado | Propio del proyecto |
| `nucleo/sugerencias.ts` | Las frases de «Prueba decir…» | Propio del proyecto |
| `pantallas/Aprendido.tsx` | «Lo que Nemi sabe de ti», con «Olvidar» | Propio del proyecto |
| Migración 6 (`datos/migraciones.ts`) | Agrega a cada pendiente su tipo, vacío mientras no se elija a mano | Propio del proyecto |

## Archivos agregados en 0.10.0 (sin dependencias nuevas)

| Qué | Para qué | Licencia |
|---|---|---|
| `nucleo/criaturas.ts` (reescrito) | Los dibujos a 32×32 y los premios a 16×16. Arte original hecho para Nemi. | Propio del proyecto |
| `herramientas/arte32/` | El programa con el que se dibujaron (Python con la biblioteca PIL). **No es parte de la app** ni se instala con ella: solo hace falta si se quiere redibujar. | Propio del proyecto |
| `nucleo/curiosos.ts` | Los 14 datos curiosos, cada uno con su fuente. Lista fija: la app no baja nada de internet. | Textos propios; las fuentes se citan |

## Dependencias y archivos agregados en 0.9.0

| Qué | Para qué | Licencia |
|---|---|---|
| `expo-audio` ~55.0.18 | Tocar los dos sonidos cortos (premio y nivel). Se usa **sin** su complemento de configuración: no agrega servicios en segundo plano. Suma un permiso normal de Android, `MODIFY_AUDIO_SETTINGS` (no pide nada al usuario). | MIT |
| `assets/sonidos/premio.wav` y `nivel.wav` | Los dos sonidos. Se generaron aquí con un programa (tonos tipo marimba); no se bajaron de ningún sitio. | Propios del proyecto |
| `nucleo/criaturas.ts` | Los dibujos de cuadritos. Arte original hecho para Nemi. | Propio del proyecto |
| `firma/nemi-abierta.jks` | La llave abierta con la que se firma el instalador. | Propia del proyecto |

## Dependencias y letras agregadas en 0.8.0

| Qué | Para qué | Licencia |
|---|---|---|
| `expo-font` ~55.0.8 | Meter las letras dentro de la app (complemento de configuración) y cargarlas en la vista previa. | MIT |
| **Bricolage Grotesque** 600 y 700 (`assets/fuentes/`) | Títulos y cifras. Archivos estáticos, uno por peso. | SIL Open Font License 1.1 (`LICENCIA-BricolageGrotesque-OFL.txt`) |
| **Figtree** 400, 600 y 700 (`assets/fuentes/`) | Todo el texto. Archivos estáticos, uno por peso. | SIL Open Font License 1.1 (`LICENCIA-Figtree-OFL.txt`) |

Las letras van dentro del APK: la app no descarga nada. No se agregó `expo-system-ui` ni `expo-splash-screen` (no están en la lista del plan): el tema automático usa el tema DayNight de Android y la pantalla de inicio se configura con lo que ya trae Expo.

## Dependencias agregadas en 0.7.0

| Paquete | Para qué | Licencia |
|---|---|---|
| `expo-secure-store` | Guardar la llave de la base en el almacén seguro del teléfono. | MIT |
| `expo-device` | Marca, modelo y versión de Android para Diagnóstico. | MIT |
| `expo-constants` | Saber con qué variante se compiló (ya venía con Expo; ahora se declara). | MIT |

Además, `expo-sqlite` se compila con **SQLCipher** (`useSQLCipher: true`); no es un paquete nuevo, es otra forma de compilar el mismo.

## Dependencias agregadas en 0.6.0

Ninguna.

## Dependencias agregadas en 0.5.0

Estas sí entran en la app del teléfono; las tres son para el respaldo y ninguna usa la red:

- `@noble/hashes` 2.5.1 y `@noble/ciphers` 2.5.0: cifrado en JavaScript puro (sin código nativo), versión exacta.
- `expo-file-system` ~55.0.26: ya venía instalada con Expo; ahora se declara porque se usa su selector de carpetas y de archivos.

## Dependencias de desarrollo agregadas en 0.2.0

Solo para la vista previa en navegador; **no entran en la app del teléfono**: `react-dom`, `react-native-web`, `@expo/metro-runtime` (versiones que pide Expo 55) y `sql.js` (SQLite compilado a JavaScript). En `app.json` se agregó la plataforma `web` por la misma razón.
