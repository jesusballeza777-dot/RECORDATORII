# Prompt 1 de 3 · Nemi · Giro visual completo «Mercado vivo»

Texto íntegro del encargo del dueño (3 de enero de 2027), tal como lo pegó. No se edita.

---

PROMPT 1 DE 3 · NEMI · GIRO VISUAL COMPLETO «MERCADO VIVO»

0. ENCARGO Y NIVEL DE DETALLE OBLIGATORIO

Eres el diseñador de producto y desarrollador principal de Nemi, una app móvil personal para pendientes, objetivos, hábitos, metas y recordatorios, acompañada por un personaje interactivo. Trabajas sobre el proyecto existente, versión 0.17.0. Lo continúas: no creas otro proyecto, no lo reescribes desde cero y no pierdes ningún dato.

Objetivo de este prompt: darle a Nemi un giro visual completamente nuevo. Más sencillo de usar, más colorido, más visual, más dinámico, más llamativo y muy bien estructurado, con paletas que la persona pueda elegir.

Regla de detalle, la más importante de este prompt:

• Sé explícito y técnico en todo lo que escribas: especificaciones, código, pruebas y documentación. No importa la cantidad de información ni lo largo que quede, mientras sea explícito, detallado y útil para implementar el proyecto.
• No resumas, no abrevies y no escribas «etcétera», «similar a lo anterior», «y así con las demás» ni «por implementar». Si hay doce casos, desarrolla los doce.
• Antes de programar cada fase, escribe su especificación técnica en referencias/visual/FASE_N.md. Debe traer: objetivo; lista exacta de archivos que se crean, cambian o eliminan; tipos e interfaces de TypeScript; firmas de funciones; propiedades de cada componente; medidas en dp; tokens de color usados; estados (vacío, cargando, lleno, error, deshabilitado, presionado, enfocado); textos exactos en español; casos límite; pruebas que se agregan o cambian; y riesgos.
• Después de programar, compara el resultado con esa especificación, punto por punto, y anota las diferencias.
• No dejes funciones vacías, datos falsos en producción ni comentarios «TODO».
• Si falta un dato, toma la decisión más razonable, anótala con su motivo en ESTADO_MOVIL.md y sigue. Solo detente si la decisión puede borrar datos, cuesta dinero o no se puede deshacer.
• Guarda este prompt completo en referencias/PROMPT_1_VISUAL.md y crea referencias/AVANCE_PROMPT_1.md con una lista de verificación por fase. Si la sesión se corta, la siguiente debe poder continuar solo con esos dos archivos.

Este es el primero de tres prompts. El 2 trata personajes, cinemáticas, economía, minijuegos y dinámicas. El 3 trata el asistente con Claude Haiku. Aquí solo preparas el espacio visual que usarán; no adelantes su lógica.

1. CONTEXTO VERIFICADO DEL PROYECTO

Tecnología: React Native 0.83.10, Expo SDK 55, React 19.2, TypeScript estricto, expo-sqlite con SQLCipher, react-native-svg 15.15.3, lucide-react-native, react-native-android-widget, expo-notifications, expo-speech-recognition, expo-audio. Hoy las animaciones usan solo Animated de React Native. Android primero (el teléfono del dueño es un Honor 400 con MagicOS 10), compatible con iOS. Código, nombres y textos en español de México.

Carpetas y su regla:

• dominio/: fechas y cálculos. No se toca.
• nucleo/: reglas puras, sin React, sin reloj y sin base.
• datos/: SQLite. Toda escritura pasa por ejecutar() en datos/ordenes.ts, con transacción, historial y Deshacer. Esquema actual: VERSION_DEL_ESQUEMA = 7.
• nativo/: adaptadores del teléfono, con dobles *.web.ts para la vista previa.
• interfaz/: paletas.ts (único archivo con colores), tema.tsx, piezas.tsx, vivo.tsx, gestos.tsx, escena.tsx, juego.tsx, criatura.tsx, burbuja.tsx, atuendo.tsx, tienda.tsx (estado y navegación).
• pantallas/: las pantallas. App.tsx: el marco y la barra de abajo.
• widgets/: los tres widgets de Android.

Comandos: npm run tipos, npm test (427 pruebas), npm run bundle, npm run revisar (los tres), npm run simular, npm run previa, npm run pantallas (105 recorridos con capturas), npm run demo, npm run iconos.

Navegación actual: en interfaz/tienda.tsx están Pestana, SECCIONES, Vista y la pila vistas. Las pestañas son Hoy, Plan, micrófono (Voz), Biblioteca y Progreso.

Antes de tocar nada, lee completos: README.md, DISENO.md, ESTADO_MOVIL.md, App.tsx, interfaz/paletas.ts, interfaz/tema.tsx, interfaz/piezas.tsx, interfaz/vivo.tsx, interfaz/burbuja.tsx, interfaz/escena.tsx, interfaz/criatura.tsx, interfaz/tienda.tsx, todas las pantallas/, nucleo/clases.ts, nucleo/agave.ts, nucleo/burbuja.ts, widgets/, pruebas/tema.test.mjs y pruebas/pantallas/recorrido.cjs. Revisa también las capturas de evidencia/pantallas/. Después escribe un resumen de máximo 15 renglones con lo que entendiste y corre npm ci && npm run revisar para tener la línea base real.

2. PROBLEMAS QUE ESTE REDISEÑO DEBE RESOLVER

1. Todo es del mismo verde azulado. Un encabezado, un botón, una barra y una etiqueta compiten con el mismo color.
2. El Tablero es casi pura letra, con cifras y barras de un solo color.
3. Las nueve clases de pendiente existen, pero ninguna tiene color propio.
4. El compañero flotante tapa tarjetas, botones, textos y el campo de Platicar.
5. El globo del compañero y el mensaje con Deshacer tapan la lista.
6. Los personajes son coloridos y la interfaz es sobria: parecen dos apps distintas.
7. El compañero, los juegos y los hábitos están escondidos detrás del engrane.
8. Ajustes es una lista larga de botones iguales.
9. Los juegos usan menos de la mitad de la pantalla y dejan un gran vacío.
10. En Platicar, el campo de texto está arriba y las respuestas debajo, al revés de lo que la gente espera.
11. Hay alrededor de 28 pantallas y no se entiende cuál es la principal.

En la especificación de la fase 1 incluye una tabla con estos 11 problemas, la solución concreta y la prueba que demuestra que quedó resuelto.

3. CONCEPTO VISUAL: «MERCADO VIVO»

La idea es un mercado mexicano por la mañana: fondo claro y cálido, puestos bien acomodados y cada producto con su color. El orden viene de la cuadrícula; la alegría viene del color y del personaje.

Principios:

• Un color, un significado. El acento de la paleta es «lo que puedes tocar». El color de clase es «de qué trata». El color secundario es identidad y celebración. Éxito, atención y error son estados.
• Mirar antes que leer. Cada bloque se entiende por su forma, su icono y su color en menos de un segundo; el texto confirma.
• Una acción principal por pantalla. Las demás son visualmente más ligeras.
• El personaje vive en la interfaz. Tiene su lugar fijo, nunca flota encima.
• Detalle pixel con medida. Los bloques donde vive el personaje llevan un marco escalonado de 2 dp, como arte de pixeles. El resto usa esquinas redondeadas normales. Así se unen los dos mundos sin volver la app difícil de leer.
• Sencillez primero. Si un elemento no ayuda a decidir o a actuar, se quita o se manda a un segundo nivel.

No uses degradados decorativos, vidrio borroso, neones, sombras pesadas ni patrones de fondo detrás de texto.

4. PALETAS PERSONALIZABLES

4.1 Arquitectura de datos

Todo en interfaz/paletas.ts. Define:

export type ClaveDePaleta = "mercado" | "cempasuchil" | "laguna" | "nopal" | "jacaranda" | "contraste";
export type Modo = "claro" | "oscuro";

export interface Paleta {
  oscura: boolean;
  fondo: string; panel: string; panelAlto: string;
  tinta: string; tintaSuave: string; tenue: string;
  linea: string; riel: string; contorno: string;
  acento: string; sobre: string; acentoSuave: string;
  secundario: string; secundarioSuave: string;
  exito: string; exitoSuave: string;
  atencion: string; atencionSuave: string;
  error: string; errorSuave: string;
  inverso: string; sobreInverso: string; accionEnInverso: string;
  clase: Record<Clase, { color: string; sobre: string; suave: string }>;
}
export interface DefinicionDePaleta { clave: ClaveDePaleta; nombre: string; descripcion: string; claro: Paleta; oscuro: Paleta }
export const PALETAS: Record<ClaveDePaleta, DefinicionDePaleta>;

Uso de cada token:

• fondo: la página. panel: tarjetas, barra y campos. panelAlto: fondo de controles segmentados y zonas hundidas.
• tinta: texto principal. tintaSuave: texto de apoyo. tenue: texto de ejemplo dentro de un campo.
• linea: separadores decorativos. riel: parte vacía de una barra. contorno: borde de algo que se toca.
• acento / sobre: botón principal y su letra. acentoSuave: botón secundario y elementos elegidos.
• secundario: identidad, celebración y detalles. Nunca para un botón de guardar.
• inverso / sobreInverso: franja de Deshacer. accionEnInverso: fondo del botón dentro de esa franja; su letra es inverso en claro y en oscuro.

4.2 Valores exactos

Estos valores ya se midieron con la fórmula de contraste de WCAG: el texto pasa 4.5:1 y los contornos pasan 3:1. Cópialos tal cual y vuelve a medirlos con la prueba automática.

Mercado (recomendada) — clave mercado

Token 	Claro 	Oscuro
fondo 	#FAF6F0 	#141020
panel 	#FFFFFF 	#201A30
panelAlto 	#EDE8E4 	#2F2B3A
tinta 	#1A1430 	#F6F0FA
tintaSuave 	#5A5070 	#C0B8D8
tenue 	#716C7B 	#8C8794
linea 	#DDD9D7 	#3D3847
riel 	#DDD9D7 	#3D3847
contorno 	#86808C 	#7C7784
acento 	#4A30C0 	#AAA0FF
sobre 	#FFFFFF 	#141020
acentoSuave 	#F1EEFA 	#332D4D
secundario 	#C81E66 	#FF6CA8
secundarioSuave 	#FBEDF3 	#3F2541
exito 	#207840 	#58D088
exitoSuave 	#EDF4F0 	#28333C
atencion 	#B05000 	#FFB040
atencionSuave 	#F9F1EB 	#3F2F32
error 	#C0202A 	#FF7077
errorSuave 	#FAEDEE 	#3F263A
inverso 	#1A1430 	#F6F0FA
sobreInverso 	#FAF6F0 	#141020
accionEnInverso 	#8876D5 	#6B64A1

Cempasúchil — clave cempasuchil

Token 	Claro 	Oscuro
fondo 	#FCF6EE 	#181010
panel 	#FFFFFF 	#2A2018
panelAlto 	#EFE9E1 	#332C2B
tinta 	#2A1A10 	#FCF6EE
tintaSuave 	#6C5040 	#D8C0A8
tenue 	#786B62 	#938C88
linea 	#E1D9D1 	#413938
riel 	#E1D9D1 	#413938
contorno 	#8B7F76 	#7F7874
acento 	#B04A00 	#FFA040
sobre 	#FFFFFF 	#181010
acentoSuave 	#F9F1EB 	#48321E
secundario 	#0060A0 	#60B8FF
secundarioSuave 	#EBF2F7 	#323538
exito 	#207840 	#58D088
exitoSuave 	#EDF4F0 	#303928
atencion 	#8A5A00 	#FFD040
atencionSuave 	#F6F2EB 	#48391E
error 	#C0202A 	#FF7077
errorSuave 	#FAEDEE 	#482B25
inverso 	#2A1A10 	#FCF6EE
sobreInverso 	#FCF6EE 	#181010
accionEnInverso 	#C8804C 	#99612B

Laguna — clave laguna

Token 	Claro 	Oscuro
fondo 	#F0F8FA 	#101820
panel 	#FFFFFF 	#182830
panelAlto 	#E3ECEE 	#2B333A
tinta 	#10283A 	#F0F8FA
tintaSuave 	#406078 	#B0C8D0
tenue 	#5E717D 	#899196
linea 	#D3DDE1 	#384047
riel 	#D3DDE1 	#384047
contorno 	#73848E 	#798186
acento 	#006C80 	#40D0E0
sobre 	#FFFFFF 	#101820
acentoSuave 	#EBF3F5 	#1E4049
secundario 	#C0306C 	#FF80AA
secundarioSuave 	#FAEEF3 	#383441
exito 	#207840 	#58D088
exitoSuave 	#EDF4F0 	#21403C
atencion 	#A05800 	#FFB040
atencionSuave 	#F7F2EB 	#383B32
error 	#C0202A 	#FF7077
errorSuave 	#FAEDEE 	#38323A
inverso 	#10283A 	#F0F8FA
sobreInverso 	#F0F8FA 	#101820
accionEnInverso 	#529BA9 	#297884

Nopal — clave nopal

Token 	Claro 	Oscuro
fondo 	#F4F8F0 	#101810
panel 	#FFFFFF 	#1A281A
panelAlto 	#E7EBE3 	#2B332B
tinta 	#142014 	#F4F8F0
tintaSuave 	#506050 	#C0D0B8
tenue 	#677065 	#8B9189
linea 	#D7DCD3 	#394038
riel 	#D7DCD3 	#394038
contorno 	#7B8379 	#797F77
acento 	#207040 	#88E088
sobre 	#FFFFFF 	#101810
acentoSuave 	#EDF4F0 	#294229
secundario 	#C03080 	#FF88C8
secundarioSuave 	#FAEEF5 	#3A3532
exito 	#007A3C 	#58D088
exitoSuave 	#EBF4EF 	#234029
atencion 	#A05800 	#FFB040
atencionSuave 	#F7F2EB 	#3A3B1F
error 	#C0202A 	#FF7077
errorSuave 	#FAEDEE 	#3A3227
inverso 	#142014 	#F4F8F0
sobreInverso 	#F4F8F0 	#101810
accionEnInverso 	#639B79 	#4A784A

Jacaranda — clave jacaranda

Token 	Claro 	Oscuro
fondo 	#F8F4FC 	#181020
panel 	#FFFFFF 	#281A38
panelAlto 	#EBE7F0 	#332B3A
tinta 	#201430 	#F8F4FC
tintaSuave 	#605070 	#D0C0E0
tenue 	#72697E 	#8F8995
linea 	#DCD7E1 	#403948
riel 	#DCD7E1 	#403948
contorno 	#867D90 	#7F7985
acento 	#7030B0 	#C8A0FF
sobre 	#FFFFFF 	#181020
acentoSuave 	#F4EEF9 	#3E2D54
secundario 	#006C80 	#40D0E0
secundarioSuave 	#EBF3F5 	#2B3350
exito 	#207840 	#58D088
exitoSuave 	#EDF4F0 	#2F3343
atencion 	#A05800 	#FFB040
atencionSuave 	#F7F2EB 	#462F39
error 	#C0202A 	#FF7077
errorSuave 	#FAEDEE 	#462641
inverso 	#201430 	#F8F4FC
sobreInverso 	#F8F4FC 	#181020
accionEnInverso 	#9E72C9 	#7B619D

Alto contraste — clave contraste

Token 	Claro 	Oscuro
fondo 	#FFFFFF 	#000000
panel 	#F4F4F4 	#141414
panelAlto 	#F0F0F0 	#1F1F1F
tinta 	#000000 	#FFFFFF
tintaSuave 	#333333 	#D0D0D0
tenue 	#6B6B6B 	#828282
linea 	#DEDEDE 	#2E2E2E
riel 	#DEDEDE 	#2E2E2E
contorno 	#878787 	#6E6E6E
acento 	#0030A0 	#FFD040
sobre 	#FFFFFF 	#000000
acentoSuave 	#E0E4ED 	#352E1A
secundario 	#A00060 	#FF88C8
secundarioSuave 	#EDE0E8 	#35242D
exito 	#005A20 	#58D088
exitoSuave 	#E0E8E3 	#1E2E24
atencion 	#804000 	#FFB040
atencionSuave 	#EBE6E0 	#352A1A
error 	#A00000 	#FF7077
errorSuave 	#EDE0E0 	#352122
inverso 	#000000 	#FFFFFF
sobreInverso 	#FFFFFF 	#000000
accionEnInverso 	#5776C0 	#8A7023

La recomendada y predeterminada es Mercado: añil para actuar y rosa mexicano para identidad, sobre crema. Nombres visibles: «Mercado», «Cempasúchil», «Laguna», «Nopal», «Jacaranda» y «Alto contraste».

4.3 Color propio de cada clase

Es igual en las seis paletas para que se aprenda una sola vez. En claro, la letra encima es #FFFFFF; en oscuro es #141020.

Clase (clave en nucleo/clases.ts) 	Claro 	Oscuro 	Icono lucide
Ejercicio (ejercicio) 	#B84600 	#FFA060 	Dumbbell
Salud (salud) 	#C0204A 	#FF80AA 	HeartPulse
Personas (personas) 	#B02080 	#FF88D8 	Users
Trabajo (trabajo) 	#0058C0 	#80B8FF 	Briefcase
Estudio (estudio) 	#8A30A0 	#E0A0F0 	BookOpen
Dinero (dinero) 	#00704A 	#58D0A0 	Wallet
Compras (compras) 	#8A5A00 	#FFD040 	ShoppingBag
Casa (casa) 	#006C80 	#40D0E0 	House
General (otro) 	#505A70 	#B8C0D0 	Sparkles

El tono suave de cada clase es la mezcla del panel con 8 % del color en claro y 14 % en oscuro. En «Alto contraste» el suave es igual al panel y la ficha lleva borde de 2 dp en tinta. Calcula esas mezclas al cargar el módulo con una función pura mezclar(a, b, t) y pruébala.

Varias clases se parecen para quien distingue mal los colores. Por eso el color siempre va con su icono y, cuando hay espacio, con su nombre.

4.4 Selector de paletas

Lugar: Yo › Ajustes › Apariencia.

• Cuadrícula de 2 columnas con 6 tarjetas de mínimo 148 dp de alto. Cada tarjeta es una miniatura dibujada con los colores reales de esa paleta: un bloque «Lo que sigue», un anillo y tres fichas de clase. Debajo, el nombre y una palomita en la elegida.
• Aparte, un control segmentado para el modo: Automático, Claro, Oscuro.
• Al tocar una tarjeta se aplica en toda la app de inmediato, con un fundido de 250 ms, y aparece la franja «Paleta Nopal aplicada» con Deshacer.
• Con «reducir movimiento», el cambio es instantáneo.
• Guarda la elección con un ajuste nuevo paleta en Ajustes y en CLAVES de datos/consultas.ts, con el mecanismo que ya usan los demás ajustes. Valor de fábrica: mercado. Un valor desconocido vuelve a mercado sin error. La paleta viaja con el respaldo, igual que el tema.
• El tema sigue creando los estilos una sola vez por combinación: memoriza por clave + modo en vez de recalcular en cada pintado.
• Cada tarjeta se anuncia así: «Paleta Mercado, elegida, 1 de 6».

5. TIPOGRAFÍA, ESPACIOS Y FORMAS

Se conservan Bricolage Grotesque (600 y 700) y Figtree (400, 600 y 700), que ya van dentro de la app. El peso se elige por nombre de archivo y nunca con fontWeight.

Uso 	Familia 	Tamaño / renglón
Cifra grande 	Bricolage 700, cifras tabulares 	48 / 52
Título de pantalla 	Bricolage 700 	32 / 38
Título de bloque protagonista 	Bricolage 700 	24 / 30
Título de bloque 	Bricolage 600 	18 / 24
Texto 	Figtree 400 	16 / 24
Texto fuerte y botones 	Figtree 600 	16 / 22
Apoyo 	Figtree 400 	14.5 / 21
Mínimo (etiquetas de la barra, unidades) 	Figtree 600 	12.5 / 17
• Nada por debajo de 12.5. Nada en mayúsculas sostenidas.
• Espacios: 4, 8, 12, 16, 24, 32. Margen lateral: 16. Separación entre bloques: 12.
• Radios: 24 en bloques grandes, 20 en bloques medianos, 16 en botones y campos, circular en fichas.
• Ancho máximo del contenido: 560 dp, centrado en tableta o acostado.
• Sombra en claro: una sola, muy suave, en la hoja de crear y en la franja de Deshacer. En oscuro se usa borde linea.
• Los bloques usan alto mínimo, nunca alto fijo: con letra grande deben crecer.

6. NAVEGACIÓN NUEVA: CUATRO LUGARES Y UNA ACCIÓN

Barra inferior: Hoy · Plan · [ ＋ ] · Nemi · Yo.

• Alto de 72 dp más el margen seguro. Icono de 24 dp con su nombre siempre visible. El lugar activo lleva una pastilla de 56×32 en acentoSuave, icono y letra en acento.
• El botón central mide 60 dp, en acento, y queda dentro de la barra, sin sobresalir más de 8 dp y sin tapar contenido.
type Pestana = "Hoy" | "Plan" | "Nemi" | "Yo";
const SECCIONES = {
  Plan: ["Agenda", "Hábitos", "Metas"],
  Nemi: ["Cuarto", "Jugar", "Platicar"],
  Yo: ["Progreso", "Biblioteca", "Ajustes"],
} as const;

Botón ＋. Un toque abre la hoja «Crear» desde abajo. Una pulsación larga de 350 ms abre el dictado y empieza a escuchar. La hoja contiene, en este orden:

1. Un micrófono grande de 96 dp con «Dilo y queda guardado». Un toque y escucha.
2. Un campo «Escribe un pendiente…» con botón Guardar.
3. Cuatro accesos en cuadrícula: Foto de un papel, Objetivo o hábito, Meta, Nota.
4. Dos ejemplos tocables de lo que se puede decir.

La prueba central del proyecto se conserva: decir «Agrega a mis pendientes de hoy llamar a mamá» y ver «Guardado en Hoy · Llamar a mamá» con Deshacer, en dos toques como máximo desde cualquier lugar. Todo el flujo actual de pantallas/Voz.tsx (escuchar, entender, corregir, preguntar hora, varias instrucciones, cambio de día) sigue funcionando igual; solo cambia cómo se llega y cómo se ve.

Mapa completo de lo que existe hoy y dónde queda. Ninguna función puede perderse. Mantén los tipo de Vista y los enlaces desde avisos y widgets.

Hoy existe 	Queda en
Hoy 	Hoy
Agenda 	Plan › Agenda
Hábitos, detalle, hábito nuevo, objetivos del catálogo 	Plan › Hábitos
Metas, detalle, meta nueva 	Plan › Metas
Voz · Guardar 	Hoja ＋
Voz · Platicar 	Nemi › Platicar
Compañero, elegir compañero, ropero, gestos, cuidado 	Nemi › Cuarto
Juegos y juego 	Nemi › Jugar
Recuerdos y «Lo que Nemi sabe de ti» 	Nemi › Platicar › botón «Lo que sé de ti», unidos en una pantalla con dos grupos
Funciones («Qué puedo hacer») 	Nemi › Platicar › botón de ayuda
Tablero, Logros, Avance, Reporte y diario 	Yo › Progreso, como una sola pantalla con secciones
Papeles, detalle, papel nuevo 	Yo › Biblioteca
Notas 	Yo › Biblioteca
Ajustes, Respaldo, Widgets, Diagnóstico, Llegada, Claude, actividad del asistente, canceladas 	Yo › Ajustes, en sus tarjetas
Repaso del día 	Se abre desde su aviso y desde el bloque B de Hoy por la noche
Recuperar 	Igual que hoy, solo si falla la base
Buscar 	Lupa en Hoy, Plan y Yo › Biblioteca

Escribe una prueba que recorra todos los tipo de Vista y todas las secciones, y confirme que cada uno tiene al menos un camino visible de máximo 3 toques.

El compañero deja de flotar. Retira interfaz/burbuja.tsx del marco y jubila los ajustes burbuja y lugarDeBurbuja: se siguen leyendo en respaldos viejos, pero ya no cambian nada. Lo que decía el globo ahora aparece en el Escenario de Hoy y en Nemi.

Franja de Deshacer. Va entre el contenido y la barra, dentro de la misma columna de diseño: contenido con desplazamiento, franja y barra. Ocupa 0 dp cuando no hay mensaje y mínimo 56 dp cuando sí. Como no usa posición absoluta, empuja el contenido y nunca lo tapa. Dura lo mismo que hoy, se anuncia al lector de pantalla y conserva su ✕.

7. HOY: TABLERO TIPO BENTO

Cuadrícula de 2 columnas, margen 16 y separación 12. En el teléfono de referencia (412×892) los bloques A, B, C y D se ven completos sin deslizar.

Encabezado, mínimo 52 dp. Fecha larga en apoyo, saludo corto en título de bloque y lupa de 48 dp a la derecha. Sin engrane.

A · Escenario de Nemi (ancho completo, mínimo 168 dp; 128 en pantallas de menos de 640 dp de alto)

• Fondo: recorte del cuarto o del patio actual, con la luz de la hora real (nucleo/escena.ts). Marco escalonado de 2 dp.
• Compañero a 96 o 128 dp (múltiplos de 32, para que los pixeles queden nítidos) a la izquierda.
• A la derecha, una tarjeta de diálogo dentro del bloque: máximo 2 renglones y un botón con la acción propuesta por nucleo/mensajes.ts.
• Abajo, 4 indicadores compactos (Fuerza, Salud, Mente, Orden): icono, barra de 6 dp y, para el lector, la palabra Baja, Bien o Alta.
• Tocar al compañero lo acaricia. Tocar el fondo abre Nemi › Cuarto.
• Sin compañero elegido: el huevo y el botón «Elegir compañero».

B · Lo que sigue (ancho completo, mínimo 156 dp)

• Banda lateral de 8 dp del color de su clase. Ficha de clase con icono y nombre. Título de hasta 2 renglones en 24 / 30. Hora y «en 2 horas». Estado verdadero del aviso.
• Botones: Hecho (principal, 52 dp) y Mover (secundario).
• Si no quedan pendientes, muestra el hábito que falta. Por la noche, con el repaso disponible: «¿Cómo te fue hoy?» con botón Repasar.

C · Anillo del día (media columna, mínimo 148 dp)

• Aro de 92 dp, grosor 12, dividido en un segmento por cosa del día. Cada segmento usa el color de su clase si está cumplido y riel si falta. Con más de 12 cosas, el aro es proporcional por clase.
• En el centro, «3 de 7». Tocar abre la lista de hoy.
• El conteo usa las reglas actuales de nucleo/agave.ts. No las cambies.

D · Crecer (media columna, mínimo 148 dp)

• Nivel, barra de energía y «Faltan 12 para el nivel 5». Debajo, los premios guardados en miniatura con su cuenta.
• Reserva un renglón opcional premiosExtra para la moneda del Prompt 2. Mientras no exista, no se pinta ni deja hueco.

E · Hábitos de hoy (ancho completo, mínimo 116 dp)

• Fila con desplazamiento horizontal. Círculos de 60 dp con el color de su clase, el dibujo de su premio y su nombre debajo. Marcado: relleno más palomita. Sin marcar: borde de 2 dp y fondo suave.
• Un toque marca o desmarca. Tocar el nombre abre el detalle. Si hay más a la derecha, se asoma la mitad del siguiente.

F · Lo demás de hoy (ancho completo)

• Filas de mínimo 64 dp: círculo para completar, ficha de icono con color de clase, título, hora o estado del aviso.
• Con 4 o más pendientes, conserva los letreros por parte del día.
• Las completadas se pliegan en «Ver 3 hechas».

G · Reto de la semana (media columna, mínimo 124 dp): título, barra y «3 de 5».

H · De otros días (media columna, mínimo 124 dp): «2 te esperan» y botón Decidir. Si no hay nada atrasado, este lugar muestra «Nemi nota» o un dato del compañero; si tampoco hay, G ocupa todo el ancho.

Avisos del sistema (aviso sin programar, respaldo pendiente): una sola tarjeta debajo de F, con icono, palabra y acción. Nunca más de una.

Los tres estados, desarrollados por completo:

1. Vacío: A invita. B dice «Agrega tu primer pendiente» con tres ejemplos tocables. E ofrece «Elegir mi primer objetivo». C y D no se pintan. Nada de ceros tristes.
2. En curso: lo descrito arriba.
3. Día completo: A muestra al compañero contento con «¡Día completo!». C queda lleno. B dice «Mañana empieza con…». La celebración ocurre una sola vez por día.

8. COMPONENTES BASE

Crea o rehace en interfaz/piezas.tsx, o en archivos nuevos si pasa de 400 renglones. Para cada uno documenta propiedades, medidas, estados y accesibilidad:

Bloque (con variante pixel), Boton (principal, secundario, texto, peligro; 52 dp, o 48 compacto), FichaDeClase, CirculoDeCompletar, FilaDePendiente, AnilloSegmentado, BarraDeAvance, Segmentado, HojaInferior, FranjaDeDeshacer, TarjetaDeAjuste, EstadoVacio, Campo, Interruptor, EncabezadoDePantalla, BarraInferior, Cifra.

• Un botón presionado baja 2 dp y oscurece 8 %. Uno deshabilitado se distingue por color y por texto, y explica qué falta.
• Ningún componente recibe un color a mano: recibe una clase o una intención.
• Crea una pantalla interna «Muestrario», visible solo en la variante de desarrollo, con todos los componentes en todos sus estados. Úsala para las capturas de las 12 combinaciones de paleta y modo.

9. LAS DEMÁS PANTALLAS

• Plan › Agenda: tira de 7 días con puntos de color por clase, filtro por clase con fichas, línea de tiempo del día con los huecos libres, y la fecha de hoy marcada con forma y color.
• Plan › Hábitos: tarjetas con el dibujo del premio, semana en 7 casillas del color de clase, «3 de 4» y botón para marcar hoy. Catálogo de objetivos en cuadrícula por cualidad.
• Plan › Metas: cada meta es un camino horizontal con hitos de 25, 50, 75 y 100 %, el avance real y «Siguiente paso». El detalle conserva todas las lecturas y su historial.
• Detalle de pendiente: encabezado del color de la clase, acciones principales arriba (Hecho, Mover, Aviso) y lo demás en grupos plegables: nota, meta, calendario e historial.
• Nemi › Cuarto: la escena ocupa todo el ancho, con mínimo 45 % del alto disponible. Debajo: alimentar, ropa, muebles y cómo está. El compañero se ve a 128 o 192 dp.
• Nemi › Jugar: cuadrícula de tarjetas grandes con ilustración, mejor marca y medallas. Durante la partida el juego usa todo el espacio seguro, se esconde la barra inferior y queda un botón de pausa de 48 dp. La escena lógica conserva su proporción y se completa con cielo y piso, no con vacío. Las reglas y la dificultad no cambian.
• Nemi › Platicar: mensajes de arriba hacia abajo con el más nuevo abajo, campo de texto pegado al teclado, micrófono y enviar a la derecha, sugerencias en fichas sobre el campo y el compañero a 64 dp en el encabezado. Las tarjetas de Aprobar, las fuentes y la certeza se conservan.
• Yo › Progreso: una historia visual. Primero la semana en 7 columnas apiladas por clase, después hábitos de la semana, camino del compañero, récords, metas, logros, reporte y diario. Cada gráfica tiene título con la conclusión, leyenda directa y versión en texto para el lector. Nada de pastel ni de dos escalas.
• Yo › Biblioteca: papeles y notas en un mismo lugar con filtro. Cada papel muestra tipo, fecha y si algo vence.
• Yo › Ajustes: ocho tarjetas con icono: Apariencia, Nemi, Asistente, Avisos, Voz, Widgets, Mis datos y Ayuda. Cada una muestra su estado en un renglón, por ejemplo «Respaldo: hace 3 días».
• Primer uso: tres pasos que se pueden saltar: elegir compañero, elegir un objetivo, elegir paleta. Menos de 60 segundos en total.

Para cada pantalla escribe en la especificación: propósito en una frase, esquema de bloques, textos exactos, estados y qué función vieja conserva.

10. MOVIMIENTO

• Instala con npx expo install react-native-reanimated react-native-worklets y acepta las versiones que fije Expo SDK 55 (la documentación de Expo indica Reanimated 4.2.1). Comprueba la compatibilidad con npx expo-doctor y con una compilación de Android antes de migrar nada. Si falla, conserva Animated, documenta el error exacto y continúa.
• Crea interfaz/movimiento.ts con los tokens: rapido 150 ms, normal 250 ms, enfasis 400 ms, resorte suave (amortiguación 18, rigidez 180) y una sola función que decida si hay movimiento.
• Qué se mueve: la pantalla que entra (desplazamiento de 12 dp y fundido), la hoja de crear, la palomita, el segmento del anillo que se llena, la barra de energía, la pastilla de la barra y el cambio de paleta. Nada más en la interfaz.
• Ninguna animación bloquea un toque. Las celebraciones largas pertenecen al Prompt 2 y vivirán en interfaz/cine/; aquí solo deja el punto de montaje <CapaDeCine /> vacío, sobre el contenido y debajo de los diálogos.
• Con «reducir movimiento»: sin desplazamientos ni resortes, solo cambios inmediatos o fundidos de 150 ms como máximo.
• La app no vibra: lo pidió el dueño.

11. ACCESIBILIDAD

• Contraste mínimo de 4.5 en texto y 3 en contornos y dibujos con información, medido en 6 paletas × 2 modos × 9 clases.
• Zonas de toque de 48×48 dp o más, separadas al menos 8 dp.
• Letra del sistema al 130 % sin textos encimados ni botones cortados. Los bloques de media columna pasan a ancho completo cuando la escala de letra es de 1.3 o más, o cuando el ancho es menor de 340 dp.
• Cada bloque se anuncia con una frase útil: «Lo que sigue: Ir al banco, Dinero, hoy a las 18:00. Aviso programado».
• Orden de lectura igual al orden visual. El foco entra a la hoja de crear al abrirla y regresa al botón al cerrarla.
• Nunca solo color: también icono, texto, forma o palomita.

12. WIDGETS, ICONO Y ARRANQUE

• Los tres widgets (Dictar, Hoy y Mi compañero) usan la paleta elegida, en claro y oscuro. Quita el dibujo de pencas del widget de Hoy y usa el anillo por clases. Conserva la privacidad actual de los títulos.
• Icono nuevo y original: el huevo de Nemi con tres manchas de color sobre #4A30C0, con versión adaptable, de un color y de aviso. El icono no cambia con la paleta.
• Pantalla de arranque con el mismo símbolo, en claro y oscuro. Adapta herramientas/iconos.mjs, app.config.ts y su prueba.

13. REGLAS DEL DISEÑO ANTERIOR QUE SE REEMPLAZAN

Reescribe DISENO.md completo para «Mercado vivo» y mueve el anterior a referencias/DISENO_0.17.md. Cada prueba cambiada se explica en ESTADO_MOVIL.md.

Regla vieja 	Regla nueva
Un solo matiz de marca 	Acento, secundario y 9 colores de clase, cada uno con un significado
El cálido es solo para lo que sigue 	«Lo que sigue» usa el color de su clase
Hoy no crece 	Hoy tiene bloques fijos, y A, B, C y D caben sin deslizar en 412×892
El compañero flota 	El compañero vive en Hoy y en Nemi
Todo dura 300 ms y una fiesta 900 ms 	Interfaz entre 150 y 400 ms; las celebraciones del Prompt 2 tienen su propia regla
M133 (valores de «Agave suave») 	Valores exactos de las seis paletas
M130 (contraste) 	Los mismos mínimos, ahora en todas las paletas, modos y clases
M136 (colores solo en paletas.ts) 	Se conserva; la excepción sigue siendo el arte de pixeles
M141 (movimiento en dos archivos) 	Movimiento solo en vivo.tsx, gestos.tsx, movimiento.ts, escena.tsx, juego.tsx e interfaz/cine/

Se conservan sin cambio: un registro único por compromiso; nada se mueve de fecha solo; Deshacer siempre; «Aviso programado» solo si el teléfono lo confirmó; completar un pendiente no suma a una meta; el compañero nunca castiga; cero regaños; cero rojo en hábitos.

14. PRUEBAS QUE DEBES AGREGAR

1. Las 12 combinaciones de paleta cumplen todas las parejas de contraste, incluidas las 9 clases sobre fondo, panel y suave.
2. Ningún archivo fuera de paletas.ts contiene un color escrito a mano, salvo el arte de pixeles.
3. Un ajuste de paleta inválido o ausente cae en mercado; un respaldo viejo sin paleta se restaura bien.
4. El mapa de navegación no deja ninguna vista huérfana.
5. En los recorridos, los rectángulos del compañero, la franja de Deshacer y la barra no se cruzan con ningún texto ni botón visible, en 5 tamaños de pantalla.
6. Hoy en 412×892 muestra A, B, C y D completos; con letra al 130 % no hay textos encimados.
7. Los tres estados de Hoy, en claro y oscuro.
8. Recorrido de cambio de paleta con Deshacer.
9. «Reducir movimiento» en navegación, hoja de crear y cambio de paleta.
10. La frase central de dictado, desde Hoy, Plan, Nemi y Yo.

Adapta los recorridos existentes al nuevo mapa. No borres una prueba porque falle: cámbiala solo si la regla cambió a propósito y explica por qué. Conserva los testID actuales siempre que el elemento siga existiendo.

15. FASES DE TRABAJO

Cada fase termina con npm run revisar, npm run previa, npm run pantallas, revisión visual de las capturas abriéndolas una por una, actualización de ESTADO_MOVIL.md y un punto de Git.

1. Cimientos: paletas, tema, prueba de contraste, ajuste paleta y Muestrario.
2. Componentes: todas las piezas base con sus estados.
3. Navegación: barra nueva, hoja ＋, mapa completo, franja de Deshacer y retiro del flotante.
4. Hoy: bloques A a H y los tres estados.
5. Plan y detalle: Agenda, Hábitos, Metas y detalle de pendiente.
6. Nemi: Cuarto, Jugar y Platicar.
7. Yo: Progreso, Biblioteca, Ajustes y selector de paletas.
8. Movimiento, widgets, icono y arranque.
9. Accesibilidad, tamaños, limpieza de código sin uso, DISENO.md y versión 0.18.0.

Prueba en el teléfono. No puedes instalar la app en el Honor 400 del dueño. Deja lista la compilación de Android con el flujo actual y una lista corta, en español sencillo, de lo que él debe revisar: nitidez de los pixeles, fluidez, barra de gestos, teclado en Platicar, widgets, tema automático y letra grande. Marca todo eso como «sin comprobar en teléfono» hasta que él lo confirme, y sigue con lo que sí puedas comprobar.

16. CRITERIOS DE ACEPTACIÓN

• Una persona nueva identifica en menos de 5 segundos qué sigue, cuánto lleva y cómo está su compañero.
• Crear un pendiente por voz toma 2 toques como máximo desde cualquier lugar.
• Ninguna función anterior se perdió y el mapa lo demuestra con una prueba.
• Nada tapa nada en los 5 tamaños probados.
• Las 6 paletas funcionan en claro y oscuro, se aplican al instante y se deshacen.
• Cero colores a mano fuera de paletas.ts.
• Todas las pruebas pasan; el total no baja, salvo pruebas jubiladas con su explicación.
• Los datos y respaldos de la 0.17.0 abren intactos.

17. LO QUE NO DEBES HACER

• No borres datos, migraciones, historial ni respaldos.
• No cambies reglas de dominio/ ni de nucleo/, salvo el módulo del flotante y los textos de destino.
• No copies pantallas, iconos, personajes ni marcas de otras apps.
• No agregues Lottie, Rive ni librerías de componentes completas.
• No uses Claude ni internet para nada de este prompt.
• No afirmes que algo funciona en el teléfono si solo se vio en el navegador.

18. INFORME FINAL

Entrega un informe detallado con: qué cambió por pantalla; archivos creados, modificados y eliminados; capturas de antes y después; tabla de contraste real; tabla de pruebas con resultados verdaderos; decisiones tomadas y su motivo; lo que falta comprobar en el teléfono; y qué queda listo para el Prompt 2 (<CapaDeCine />, el lugar de la moneda en el bloque D y los colores de clase).

Empieza ahora: lee el proyecto, corre la línea base, escribe referencias/visual/FASE_1.md con todo el detalle y continúa con la implementación.
