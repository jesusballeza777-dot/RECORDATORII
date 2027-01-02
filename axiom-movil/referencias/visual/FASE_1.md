# Fase 1 · Cimientos de «Mercado vivo»

Especificación técnica escrita **antes** de programar (3 de enero de 2027). Al final está la comparación con lo que quedó.

Encargo completo: `referencias/PROMPT_1_VISUAL.md`. Avance por fase: `referencias/AVANCE_PROMPT_1.md`.

## 0. Lo que entendí del proyecto (resumen de lectura)

1. Nemi 0.17.0 es una app de React Native 0.83 / Expo 55 con capas estrictas: `dominio/` → `nucleo/` (reglas puras) → `datos/` (SQLite, una sola puerta de escritura `ejecutar()`) → `nativo/` → `interfaz/` → `pantallas/` → `App.tsx`.
2. Los colores viven solo en `interfaz/paletas.ts` (dos paletas: `dia` y `noche`, «Agave suave»), y `interfaz/tema.tsx` los convierte en estilos (`useTema()` devuelve `{ color, s, sombra }`).
3. La navegación vive en `interfaz/tienda.tsx`: `PESTANAS` (Hoy, Plan, Voz, Biblioteca, Progreso), `SECCIONES` por pestaña, y una pila `vistas` con 30 tipos de `Vista`.
4. `App.tsx` pinta el marco: página con desplazamiento, mensaje con Deshacer en posición absoluta, confeti, chispas, el compañero flotante (`interfaz/burbuja.tsx`) y la barra de abajo con el micrófono sobresaliendo.
5. Hay 28 archivos de pantalla (10,788 renglones entre `App.tsx`, `interfaz/` y `pantallas/`).
6. Las nueve clases de pendiente (`nucleo/clases.ts`) tienen icono (`interfaz/clases.tsx`) pero no color.
7. El compañero se calcula en `nucleo/companero.ts` y `nucleo/cuidado.ts`; su escena (cuarto y patio) se dibuja en `interfaz/escena.tsx` con la luz de `nucleo/escena.ts`.
8. Los ajustes son filas `clave/valor` en la tabla `ajuste` (`datos/consultas.ts`: `Ajustes`, `CLAVES`, `leerAjustes`, `guardarAjuste`); todos viajan en el respaldo salvo los de `AJUSTES_DEL_TELEFONO` (`datos/respaldo.ts`).
9. Las pruebas: 427 en `pruebas/*.test.mjs` (Node, sin teléfono), 30 simulaciones, 105 recorridos de pantalla con Playwright sobre la vista previa (`pruebas/pantallas/recorrido.cjs`, 4,324 renglones) y el «mono».
10. `pruebas/tema.test.mjs` fija el diseño anterior: M130 (contraste), M131 (formato), M132 (un solo matiz), M133 (valores de «Agave suave»), M134 (estados), M135 (tema), M136 (colores solo en paletas), M137 (letra), M138 (mayúsculas), M139 (letras), M140 (icono), M141 (movimiento), M284 (gestos y flotante).
11. Los widgets (`widgets/dibujos.tsx`) y los iconos (`herramientas/iconos.mjs`) leen `PALETAS.dia` y `PALETAS.noche`.
12. El esquema de datos está en la versión 7 y **no cambia** en este prompt: un ajuste nuevo es una fila más en `ajuste`, sin migración.
13. Reglas que no se rompen: toda escritura por `ejecutar()`, nada se mueve solo de fecha, Deshacer siempre, «Aviso programado» solo si el teléfono lo confirmó, cero rojo en hábitos, la app no vibra.
14. Línea base real de hoy: `npm ci` salida 0; `npm run revisar` salida 0 con **427 de 427 pruebas** y el paquete de Android de 2,715 módulos.
15. Nada se ha instalado nunca en un teléfono: todo lo visual se comprueba en la vista previa del navegador y se marca «sin comprobar en teléfono».

## 1. Objetivo de la fase

Dejar listos los cimientos del rediseño sin cambiar todavía la forma de ninguna pantalla:

- Seis paletas con modo claro y oscuro, con los valores exactos del encargo, y el color propio de las nueve clases.
- Un tema que se crea una sola vez por combinación `clave + modo` y que sigue la elección guardada.
- El ajuste `paleta`, que viaja en el respaldo y cae en `mercado` si falta o no se reconoce.
- La escala nueva de letra, espacios y radios.
- La prueba automática de contraste para 6 paletas × 2 modos × 9 clases.
- Una pantalla interna «Muestrario» para ver todo en las 12 combinaciones.

Al terminar, la app entera se ve con la paleta «Mercado» (añil y rosa sobre crema) y sigue funcionando igual: las 105 rutas de los recorridos no cambian en esta fase.

## 2. Tabla de los 11 problemas: solución y prueba

| # | Problema | Solución concreta | Fase | Prueba que lo demuestra |
|---|---|---|---|---|
| 1 | Todo es del mismo verde azulado | Tres familias con significado: `acento` = se puede tocar; color de clase = de qué trata; `secundario` = identidad y celebración. Estados aparte (`exito`, `atencion`, `error`) | 1 y 2 | **MV06** (acento, secundario y las nueve clases son matices distintos) y **MV20** (un botón de guardar nunca usa `secundario` ni un color de clase) |
| 2 | El Tablero es casi pura letra | «Yo › Progreso» como historia visual: semana en 7 columnas apiladas por clase, hábitos, camino, récords | 7 | Recorrido **P120** (la gráfica de la semana tiene 7 columnas, leyenda y versión en texto) |
| 3 | Las nueve clases no tienen color | `Paleta.clase[clave] = { color, sobre, suave }`, igual en las seis paletas; `FichaDeClase` lo usa con icono y nombre | 1 y 2 | **MV03** (valores exactos), **MV02** (contraste de las 9 clases sobre fondo, panel y su suave) |
| 4 | El compañero flotante tapa cosas | Deja de flotar: vive en el bloque A de Hoy y en la pestaña Nemi | 3 y 4 | **MV31** (`App.tsx` ya no monta `Burbuja`) y recorrido **P110** (el rectángulo del compañero no cruza ningún texto ni botón en 5 tamaños) |
| 5 | El globo y el mensaje con Deshacer tapan la lista | La franja de Deshacer va dentro de la columna (contenido, franja, barra), sin posición absoluta; lo que decía el globo sale en el Escenario | 3 | Recorrido **P110** (la franja no cruza nada) y **MV32** (la franja no usa `position: "absolute"`) |
| 6 | Personajes coloridos, interfaz sobria | Paletas con color, clases con color y marco escalonado de 2 dp (`Bloque variante="pixel"`) donde vive el personaje | 1, 2 y 4 | **MV22** (el marco escalonado solo se usa en bloques con personaje) y capturas del Muestrario |
| 7 | Compañero, juegos y hábitos escondidos en el engrane | Barra Hoy · Plan · ＋ · Nemi · Yo; Hábitos en Plan; Cuarto y Jugar en Nemi | 3 | **MV30** (toda `Vista` y toda sección tiene un camino de 3 toques o menos) |
| 8 | Ajustes es una lista larga de botones iguales | Ocho tarjetas con icono y su estado en un renglón | 7 | Recorrido **P121** (ocho tarjetas, cada una con su estado) |
| 9 | Los juegos usan menos de la mitad de la pantalla | Durante la partida el juego usa todo el espacio seguro, sin barra, completado con cielo y piso | 6 | Recorrido **P116** (el tablero ocupa al menos el 70 % del alto disponible y la barra no está) |
| 10 | En Platicar el campo está arriba | Mensajes de arriba a abajo, el más nuevo abajo y el campo pegado al teclado | 6 | Recorrido **P117** (el campo queda debajo del último mensaje) |
| 11 | 28 pantallas y no se entiende cuál es la principal | Cuatro lugares y una acción; Hoy es la principal y A, B, C y D caben sin deslizar | 3 y 4 | **MV30** y recorrido **P112** (A, B, C y D completos en 412×892) |

Los identificadores nuevos: **MV** para pruebas de `npm test` (`pruebas/visual.test.mjs`), **P106 en adelante** para recorridos.

## 3. Archivos

### Se crean

| Archivo | Para qué |
|---|---|
| `referencias/PROMPT_1_VISUAL.md` | El encargo completo, sin editar |
| `referencias/AVANCE_PROMPT_1.md` | Lista de verificación por fase |
| `referencias/visual/FASE_1.md` | Este documento |
| `pantallas/Muestrario.tsx` | Pantalla interna con todos los colores, la letra y las piezas |
| `pruebas/visual.test.mjs` | Pruebas MV01 a MV12 de esta fase |

### Cambian

| Archivo | Cambio |
|---|---|
| `interfaz/paletas.ts` | Se reescribe: tipos nuevos, seis paletas × dos modos, clases, `mezclar`, parejas de contraste |
| `interfaz/tema.tsx` | Tema por `clave + modo`, escala nueva, proveedor con paleta |
| `interfaz/clases.tsx` | Iconos del encargo (`ShoppingBag` y `Sparkles`) y color de clase |
| `interfaz/piezas.tsx`, `interfaz/vivo.tsx`, `interfaz/burbuja.tsx`, `interfaz/juego.tsx`, `interfaz/escena.tsx`, `App.tsx` y todas las `pantallas/*.tsx` | Solo el nombre de los colores (tabla de la sección 6). Ninguna forma cambia |
| `interfaz/tienda.tsx` | `Vista` nueva `{ tipo: "muestrario" }` |
| `datos/consultas.ts` | Ajuste `paleta` en `Ajustes`, `CLAVES` y `leerAjustes` |
| `widgets/dibujos.tsx`, `herramientas/iconos.mjs`, `herramientas/imagenes-de-widgets.mjs`, `app.config.ts` | Leen la paleta `mercado` con los nombres nuevos (su rediseño es de la fase 8) |
| `pantallas/Ajustes.tsx` | Botón «Muestrario» solo en la variante de desarrollo y en la vista previa |
| `pruebas/tema.test.mjs` | M130 a M136 y M140 se adaptan (sección 9) |
| `pruebas/pantallas/recorrido.cjs` | Un recorrido nuevo, P106, del Muestrario en las 12 combinaciones |

### Se eliminan

Ninguno en esta fase.

## 4. Tipos y firmas (`interfaz/paletas.ts`)

```ts
import type { Clase } from "../nucleo/clases";

export type ClaveDePaleta = "mercado" | "cempasuchil" | "laguna" | "nopal" | "jacaranda" | "contraste";
export type Modo = "claro" | "oscuro";
export type Fase = "amanecer" | "dia" | "tarde" | "noche";           // se conserva

export interface ColorDeClase { color: string; sobre: string; suave: string }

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
  clase: Record<Clase, ColorDeClase>;
}

export interface DefinicionDePaleta { clave: ClaveDePaleta; nombre: string; descripcion: string; claro: Paleta; oscuro: Paleta }

export const CLAVES_DE_PALETA: readonly ClaveDePaleta[];             // en el orden del selector
export const PALETA_DE_FABRICA: ClaveDePaleta;                        // "mercado"
export const PALETAS: Record<ClaveDePaleta, DefinicionDePaleta>;
export const COLOR_DE_CLASE: Record<Clase, { claro: string; oscuro: string }>;
export const SOBRE_CLASE: Record<Modo, string>;                       // "#FFFFFF" y "#141020"
export const PARTE_DE_CLASE: Record<Modo, number>;                    // 0.08 y 0.14

export function mezclar(a: string, b: string, t: number): string;     // a con t de b; t se acota a [0, 1]
export const esClaveDePaleta: (v: unknown) => v is ClaveDePaleta;
export function leerClaveDePaleta(v: unknown): ClaveDePaleta;         // lo desconocido es "mercado"
export function paletaDe(clave: ClaveDePaleta, modo: Modo): Paleta;

export const PREFERENCIAS_DE_TEMA: readonly ["automatico", "claro", "oscuro"];
export type PreferenciaDeTema = "automatico" | "claro" | "oscuro";
export const esPreferenciaDeTema: (v: unknown) => v is PreferenciaDeTema;
export function modoPara(preferencia: PreferenciaDeTema, delTelefono: string | null | undefined): Modo;

export const SOMBRA: Record<Modo, string | undefined>;                // una sola, muy suave, en claro
export const SALUDO: Record<Fase, string>;
export function faseDe(hora: string): Fase;
export function contraste(a: string, b: string): number;
export interface Pareja { que: string; letra: string; fondo: string; minimo: 4.5 | 3 }
export function parejasDe(p: Paleta): Pareja[];
```

### `mezclar(a, b, t)`

- Entradas: dos colores `#RRGGBB` y una parte `t`.
- Salida: `#RRGGBB` en mayúsculas; cada canal es `Math.round(ca * (1 - t) + cb * t)`.
- `t` menor que 0 cuenta como 0; mayor que 1, como 1; si no es un número finito, 0.
- `mezclar(a, b, 0) === a` y `mezclar(a, b, 1) === b` (en mayúsculas).

### Color de cada clase

- `color`: el de la tabla del encargo, según el modo.
- `sobre`: `#FFFFFF` en claro y `#141020` en oscuro (la letra o el icono encima del color).
- `suave`: `mezclar(panel, color, 0.08)` en claro y `mezclar(panel, color, 0.14)` en oscuro. En «Alto contraste» el suave es igual al `panel`, y la ficha lleva borde de 2 dp en `tinta` (eso lo hace la pieza `FichaDeClase` en la fase 2, mirando `suave === panel`).
- Las mezclas se calculan una vez, al cargar el módulo.

### Nombres y descripciones visibles

| Clave | Nombre | Descripción |
|---|---|---|
| `mercado` | Mercado | Añil y rosa mexicano sobre crema |
| `cempasuchil` | Cempasúchil | Naranja de flor y azul talavera |
| `laguna` | Laguna | Azul de agua y rosa de nenúfar |
| `nopal` | Nopal | Verde de penca y rosa de tuna |
| `jacaranda` | Jacaranda | Morado de flor y azul de tarde |
| `contraste` | Alto contraste | Blanco y negro, con lo mínimo de color |

### Parejas de contraste (`parejasDe`)

Las que la app usa de verdad. Mínimo 4.5 para texto, 3 para contornos que se tocan y dibujos con información.

- Sobre `fondo`, `panel`, `panelAlto`, `acentoSuave` y `secundarioSuave`: `tinta`, `tintaSuave` y `acento` a 4.5.
- Sobre `fondo`, `panel` y `panelAlto`: `contorno` a 3.
- Sobre `fondo` y `panel`: `secundario`, `exito`, `atencion` y `error` a 4.5.
- `tenue` sobre `panel` y sobre `fondo` a 4.5.
- `sobre` encima de `acento` y encima de `secundario` a 4.5.
- `secundario` sobre `secundarioSuave`; `exito` sobre `exitoSuave`; `atencion` sobre `atencionSuave`; `error` sobre `errorSuave`, a 4.5.
- `tinta` sobre `exitoSuave`, `atencionSuave` y `errorSuave` a 4.5.
- `sobreInverso` sobre `inverso` a 4.5; `inverso` (la letra del botón) sobre `accionEnInverso` a 4.5; `accionEnInverso` contra `inverso` a 3.
- `acento` contra `riel` a 3 (la parte llena de una barra contra la vacía).
- Por cada una de las 9 clases: `color` sobre `fondo`, sobre `panel` y sobre su `suave` a 4.5; `sobre` encima de `color` a 4.5; `tinta` sobre su `suave` a 4.5; `color` contra `riel` a 3 (un segmento del anillo cumplido contra uno que falta).

**Dos reglas que salen de medir los valores del encargo** (se midieron antes de escribir esto):

1. Sobre `panelAlto` (zonas hundidas y controles segmentados) solo van `tinta`, `tintaSuave` y `acento`. Un color de clase, `secundario` o `atencion` ahí bajan de 4.5 en cinco paletas claras (4.32 a 4.50). Por eso `parejasDe` no pide esas parejas y las piezas no las usan.
2. `contorno` se usa como borde solo sobre `fondo`, `panel` y `panelAlto`. Sobre `acentoSuave` y `secundarioSuave` mide entre 2.65 y 2.97 en varias paletas: lo elegido lleva borde de `acento`.

## 5. Tema (`interfaz/tema.tsx`)

```ts
export const F = { regular, semi, negrita, titulo, tituloSemi };                       // igual que hoy
export const letra = { cifra: 48, titulo: 32, protagonista: 24, h: 18, cuerpo: 16, apoyo: 14.5, minima: 12.5 } as const;
export const renglon = { cifra: 52, titulo: 38, protagonista: 30, h: 24, cuerpo: 24, fuerte: 22, apoyo: 21, minima: 17 } as const;
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radio = { campo: 16, boton: 16, mediano: 20, grande: 24, panel: 20, heroe: 24, pastilla: 16 } as const;
export const ANCHO_MAXIMO = 560;
export const MARGEN = 16;
export const SEPARACION = 12;
export const ALTO_DE_BARRA = 64;             // pasa a 72 en la fase 3, con la barra nueva

export interface Tema { clave: ClaveDePaleta; modo: Modo; color: Paleta; s: Estilos; sombra: string | undefined }
export function temaDe(clave: ClaveDePaleta, modo: Modo): Tema;                         // memoriza por `clave:modo`
export function ProveedorDeTema({ children }: { children: ReactNode }): JSX.Element;
export const useTema: () => Tema;
export function usePreferenciaDeTema(): [PreferenciaDeTema, (p: PreferenciaDeTema) => void];
export function usePaleta(): [ClaveDePaleta, (c: ClaveDePaleta) => void];
```

- `temaDe` guarda cada tema en un `Map<string, Tema>`: los estilos de una combinación se crean la primera vez que se pide y nunca más. El objeto devuelto es el mismo mientras no cambie la combinación.
- `radio.panel`, `radio.heroe` y `radio.pastilla` se conservan como nombres para que las pantallas que todavía no se rehacen sigan compilando; se retiran en la fase 9 si ya nadie los usa.
- Solo en la vista previa del navegador: `?tema=claro|oscuro` y `?paleta=<clave>` fuerzan la combinación para tomar capturas. En el teléfono no existen.
- Estilos `s` (nombres que se conservan): `fondo`, `pagina` (margen 16, separación 12), `marca`, `titulo` (32 / 38), `h` (18 / 24), `seccion`, `txt` (14.5 / 21 en `tintaSuave`), `fuerte` (16 / 22), `cifra`, `linea`, `envuelve`, `panel` (radio 20), `heroe` (radio 24), `propuesta` (borde de 1.5 en `acento`), `boton` (mínimo 52, radio 16), `chip`, `campo` (radio 16, mínimo 52), `redondo`, `renglon`.

## 6. Nombres de color que cambian en las pantallas

Cambio mecánico, archivo por archivo. Ninguna forma ni medida cambia en esta fase.

| Antes | Ahora | Motivo |
|---|---|---|
| `suave` (texto de apoyo) | `tintaSuave` | El encargo tiene dos tintas y el `tenue` de los campos |
| `hondo` | `acento` | El encabezado de Hoy y el micrófono pasan a ser «lo que puedes tocar»; el encabezado se rehace en la fase 4 |
| `sobreHondo` | `sobre` | La letra encima del acento |
| `suaveEnHondo` | `sobre` | Ya no hay dos tintas sobre el acento |
| `acentoMedio` (solo adorno) | `contorno` | Adorno neutro; no lleva información |
| `acentoBorde` | `acento` | El borde de lo elegido (regla 2 de la sección 4) |
| `calido` | `secundario` | Identidad y celebración |
| `calidoSuave` | `secundarioSuave` | — |
| `pencaCumplida` | `sobre` | Solo lo usaba el dibujo de pencas del widget, que se retira en la fase 8 |
| `pencaFalta` | `contorno` | Igual |
| `ambar` / `ambarFondo` | `atencion` / `atencionSuave` | Nombre del estado, no del color |
| `rojo` / `rojoFondo` | `error` / `errorSuave` | Igual |
| `PALETAS.dia` / `PALETAS.noche` | `PALETAS.mercado.claro` / `PALETAS.mercado.oscuro` | — |
| `paletaPara()` | `modoPara()` | Devuelve `"claro"` u `"oscuro"` |
| `SOMBRA_DE_DIA` | `SOMBRA.claro` | — |
| `letra.sigue` (29) | `letra.protagonista` (24) | Escala del encargo |
| `letra.titulo` 38 y `letra.cifra` 76 | 32 y 48 | Escala del encargo |

## 7. Ajuste `paleta`

- `Ajustes.paleta: "mercado" | "cempasuchil" | "laguna" | "nopal" | "jacaranda" | "contraste"` en `datos/consultas.ts`; clave en la tabla: `paleta`.
- `leerAjustes`: si la fila no existe o su valor no es una de las seis claves, devuelve `"mercado"`. Nunca lanza error.
- `guardarAjuste(base, "paleta", clave, ahora)` la guarda como texto. No pasa por `ejecutar()` porque un ajuste no es un dato de negocio (igual que `tema`).
- Viaja en el respaldo: no está en `AJUSTES_DEL_TELEFONO`. Un respaldo viejo, sin la fila, se restaura y la app abre en `mercado`.
- `datos/` no importa `interfaz/`: la lista de claves se escribe en `datos/consultas.ts` (`PALETAS_GUARDABLES`) y la prueba MV08 exige que sea idéntica a `CLAVES_DE_PALETA`.
- En `App.tsx`, `TemaDeAjustes` avisa al tema de la paleta guardada, igual que hoy avisa del modo.
- El selector con miniaturas y Deshacer es de la fase 7. En esta fase la paleta se puede cambiar desde el Muestrario (sin Deshacer) y por la dirección de la vista previa.

## 8. Pantalla «Muestrario» (`pantallas/Muestrario.tsx`)

- **Propósito:** ver de un golpe todos los colores, la letra y las piezas, en cualquiera de las 12 combinaciones, para revisar y tomar capturas.
- **Quién la ve:** solo la variante `desarrollo` y la vista previa (`variante()` devuelve `"desarrollo"` o `"vista previa"`). En las variantes que se instalan de verdad (`local` y `nube`) el botón no existe.
- **Cómo se llega:** Ajustes › «Muestrario» (`testID="abrir-muestrario"`); en la vista previa también con `?vista=muestrario`.
- **Vista:** `{ tipo: "muestrario" }`.

Esquema, de arriba abajo:

1. Encabezado «Muestrario» con Regresar.
2. **Paleta y modo**: seis fichas con el nombre de cada paleta (`testID="muestra-paleta-<clave>"`) y un control de tres opciones Automático · Claro · Oscuro (`testID="muestra-modo-<valor>"`). Cambian la app entera al tocarlas.
3. **Superficies**: tres muestras rotuladas (`fondo`, `panel`, `panelAlto`) con su valor.
4. **Tintas**: un renglón de ejemplo en `tinta`, `tintaSuave` y `tenue`.
5. **Acento y secundario**: muestra con letra encima (`sobre`) y su versión suave.
6. **Estados**: éxito, atención y error, cada uno con su palabra («Listo», «Atención», «Error») sobre su suave.
7. **Franja inversa**: el texto «Guardado en Hoy · Llamar a mamá» sobre `inverso` con el botón «Deshacer» sobre `accionEnInverso`.
8. **Las nueve clases**: por cada una, un círculo con su color y su icono en `sobre`, su nombre, y una ficha con fondo `suave` e icono y letra del color (`testID="muestra-clase-<clave>"`).
9. **Letra**: un renglón por cada tamaño de la escala, con su nombre y medida («Título de pantalla · 32 / 38»).
10. **Piezas** (las que existen hoy; la fase 2 agrega las nuevas con todos sus estados): botones en sus cuatro tonos y deshabilitado, fichas elegida y sin elegir, barra de avance, campo, interruptor, control de opciones y notas.

Estados de la pantalla: solo «lleno» (no lee datos). Textos exactos: los de arriba. Accesibilidad: cada muestra de color se anuncia con su nombre y su valor («fondo, #FAF6F0»).

## 9. Pruebas

### Nuevas (`pruebas/visual.test.mjs`)

| Id | Qué comprueba |
|---|---|
| MV01 | Los valores de las seis paletas, en claro y oscuro, son exactamente los del encargo (se leen de `referencias/PROMPT_1_VISUAL.md` y se comparan uno por uno: 6 × 2 × 23 = 276 colores) |
| MV02 | Contraste: las 12 combinaciones cumplen todas las parejas de `parejasDe`, incluidas las 9 clases sobre fondo, panel y su suave |
| MV03 | Los colores de clase son los del encargo, iguales en las seis paletas; `sobre` es `#FFFFFF` en claro y `#141020` en oscuro; cada clase tiene el icono del encargo |
| MV04 | `mezclar`: extremos, punto medio, redondeo, mayúsculas y partes fuera de rango |
| MV05 | El suave de clase es la mezcla del panel con 8 % en claro y 14 % en oscuro; en «Alto contraste» es igual al panel |
| MV06 | Un color, un significado: en cada combinación `acento`, `secundario` y los estados son matices distintos entre sí; las nueve clases son nueve colores distintos |
| MV07 | Formato: todo color es `#RRGGBB` en mayúsculas; las 12 paletas tienen exactamente las mismas piezas; claro es claro y oscuro es oscuro |
| MV08 | Ajuste `paleta`: de fábrica `mercado`; un valor desconocido, vacío o ausente cae en `mercado`; se guarda y se lee; la lista de `datos/` es la misma que la de `interfaz/` |
| MV09 | Respaldo: un respaldo sin `paleta` se restaura y abre en `mercado`; uno con `paleta` la trae de vuelta; la paleta no es un ajuste «del teléfono» |
| MV10 | El tema se crea una sola vez por combinación: el archivo memoriza por `clave:modo` y no crea estilos dentro de un componente |
| MV11 | Escala de letra, espacios y radios del encargo; nada por debajo de 12.5 |
| MV12 | Nombres visibles de las paletas, en el orden del selector, y `mercado` como recomendada y de fábrica |

### Cambian (`pruebas/tema.test.mjs`)

| Prueba | Decía | Ahora | Por qué |
|---|---|---|---|
| M130 | Contraste de día y de noche | Contraste de las 12 combinaciones con las parejas nuevas | Los mismos mínimos, ahora en todas las paletas (encargo, sección 13) |
| M131 | Dos paletas con las mismas piezas | Doce con las mismas piezas y formato | Seis paletas |
| M132 | Un solo matiz de marca, superficies sin color | Se **jubila**: la regla «un solo matiz» se reemplaza a propósito por «un color, un significado» (la cubre MV06). Conserva su número con una prueba que comprueba lo que sí sigue en pie: claro es claro, oscuro es oscuro y las superficies no son chillonas | Encargo, sección 13 |
| M133 | Valores de «Agave suave» | Valores exactos de «Mercado» en claro y oscuro (los demás en MV01) | Encargo, sección 13 |
| M134 | Atención y error lejos del acento por matiz | Se mide en las 12 combinaciones; donde el acento de la paleta es naranja o ámbar (Cempasúchil y Alto contraste oscuro) la distancia se exige contra el `secundario` y siempre va con palabra | Con seis paletas el acento puede ser cálido |
| M135 | `paletaPara` devuelve `dia` o `noche` | `modoPara` devuelve `claro` u `oscuro` | Cambio de nombre |
| M136 | Ningún color fuera de `paletas.ts` | Igual; se agrega `pantallas/Muestrario.tsx` a la revisión | Se conserva |
| M137 | Tamaños 76, 38, 29… | 48, 32, 24, 18, 16, 14.5, 12.5 | Escala del encargo |
| M140 | Colores de arranque = `hondo` | Colores de arranque = `#4A30C0` (acento de Mercado) y sus pares | El icono no cambia con la paleta (encargo, sección 12); el dibujo nuevo es de la fase 8 |

M138, M139, M141 y M284 no cambian en esta fase.

### Recorrido nuevo

- **P106** «El Muestrario en las seis paletas, en claro y en oscuro»: abre `?vista=muestrario`, y por cada una de las 12 combinaciones toca su ficha y su modo, comprueba que el color de fondo de la página es el de esa paleta y que las nueve clases están, y toma una captura (`evidencia/pantallas/180-muestrario-<clave>-<modo>.png`).

## 10. Casos límite

- Ajuste `paleta` con mayúsculas, espacios o una clave vieja (`"dia"`): cae en `mercado`.
- `?paleta=` con un valor inválido en la vista previa: se ignora.
- El teléfono no dice si está en claro u oscuro (`null`): claro.
- Restaurar un respaldo de la 0.17.0 (sin `paleta`, con `burbuja` y `lugar_de_burbuja`): abre en `mercado`; las filas viejas se conservan en la base sin efecto.
- Cambiar de paleta con una pantalla abierta: todo se repinta porque cada pieza lee `useTema()`; los estilos ya creados no se vuelven a crear.
- `mezclar` con `t` no finito: devuelve el primer color.

## 11. Riesgos

| Riesgo | Cómo se cuida |
|---|---|
| El cambio mecánico de nombres toca unos 150 lugares | TypeScript estricto: un nombre viejo que quede es un error de tipos; `npm run revisar` no pasa |
| Con los colores nuevos, alguna pantalla vieja puede quedar con poco contraste hasta que se rehaga en su fase | Las parejas de `parejasDe` son las reglas; las capturas de la fase se revisan una por una |
| Los 105 recorridos toman capturas que cambian todas de color | Es lo esperado; ninguna ruta cambia en esta fase, así que deben seguir pasando los 105 |
| El icono conserva el dibujo de pencas hasta la fase 8, pero su fondo ya es añil | Se anota como pendiente de la fase 8; no afecta ninguna función |
| La paleta de la vista previa forzada por la dirección podría ocultar un error del ajuste | MV08 y MV09 prueban el ajuste en la base, sin la vista previa |

## 12. Comparación con lo que quedó

Comparado punto por punto contra esta especificación al cerrar la fase:

| Punto | Quedó | Diferencia |
|---|---|---|
| Seis paletas × claro y oscuro con los valores del encargo | Sí, en `interfaz/paletas.ts` | Ninguna: no se alteró ningún valor |
| Color de las nueve clases | Sí (`clase[clave] = { color, sobre, suave }`) | Ninguna |
| Contraste 4.5 en texto y 3 en contornos, en las 12 combinaciones | Sí, medido por MV02 a MV05 | Salieron dos reglas de uso (decisión 182): sobre `panelAlto` solo `tinta`, `tintaSuave` y `acento`; `contorno` solo como borde |
| Tema por `paleta:modo`, escala de letra, espacios y radios | Sí | Ninguna |
| Nombres de color nuevos en las pantallas | Sí, 126 lugares | Ninguna |
| Ajuste `paleta` (de fábrica, inválido, respaldo viejo) | Sí, MV07 a MV09 | Ninguna |
| Muestrario | Sí, desde Ajustes, solo en desarrollo y vista previa | **No** se hizo la entrada por dirección `?vista=muestrario` (decisión 186) |
| Widgets, icono y arranque leen «Mercado» | Sí | Su rediseño es de la fase 8 (decisiones 183 y 184) |
| Pruebas | 439 de 439; recorridos 104 de 106 y, corregidos P37 y P38, todos | P37 y P38 medían lo que esta fase cambia (ver `ESTADO_MOVIL.md`) |

Sin comprobar en teléfono: cómo se ven las seis paletas en la pantalla real del Honor 400 (brillo, modo oscuro del sistema).
