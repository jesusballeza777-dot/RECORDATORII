# Fase 2 · Componentes base de «Mercado vivo»

Especificación técnica escrita **antes** de programar (3 de enero de 2027). Al final está la comparación con lo que quedó.

## 1. Objetivo

Tener las 17 piezas del encargo (sección 8), cada una con todos sus estados, medidas y accesibilidad, y verlas juntas en el Muestrario en las 12 combinaciones de paleta y modo. En esta fase las pantallas **no cambian de forma**: las piezas viejas (`Boton`, `Campo`, `Fila`, `Encabezado`, `Opciones`, `Barra`, `Interruptor`) pasan a ser las nuevas por dentro, con el mismo nombre de propiedades y los mismos `testID`, para que los 106 recorridos sigan pasando. Las piezas que solo se usan desde la fase 3 (`BarraInferior`, `HojaInferior`, `FranjaDeDeshacer`) quedan hechas y a la vista en el Muestrario, y se montan en el marco en la fase 3.

## 2. Reglas comunes

- **Ninguna pieza recibe un color a mano.** Recibe una **clase** (`Clase` de `nucleo/clases.ts`) o una **intención**:

```ts
export type Intencion = "accion" | "identidad" | "exito" | "atencion" | "error" | "neutro";
```

| Intención | Color fuerte | Letra encima del fuerte | Fondo suave | Uso |
|---|---|---|---|---|
| `accion` | `acento` | `sobre` | `acentoSuave` | Lo que se puede tocar |
| `identidad` | `secundario` | `sobre` | `secundarioSuave` | Celebración y detalles de Nemi. Nunca un botón de guardar |
| `exito` | `exito` | — (no se usa de relleno) | `exitoSuave` | Estado. Siempre con palabra o icono |
| `atencion` | `atencion` | — | `atencionSuave` | Estado. Siempre con palabra o icono |
| `error` | `error` | — | `errorSuave` | Estado. Siempre con palabra o icono |
| `neutro` | `tinta` | — | `panel` | Contenido sin significado propio |

- **Presionado:** lo que se toca baja 2 dp (`translateY: 2`) y se cubre con un velo de `tinta` al 8 %. En claro, eso lo oscurece 8 %. En oscuro lo aclara 8 %, porque oscurecer una superficie casi negra no se ve (decisión anotada en `ESTADO_MOVIL.md`). Con «reducir movimiento» no baja: solo lleva el velo. No es una animación: es un estado, inmediato.
- **Enfocado** (teclado o lector): contorno de 2 dp en `tinta` alrededor de la pieza.
- **Deshabilitado:** fondo `panelAlto` y letra `tintaSuave` (nunca solo «más transparente»), y debajo un renglón que explica qué falta (`motivo`). El lector oye «deshabilitado» y el motivo.
- **Zona de toque:** 48 × 48 dp como mínimo, siempre.
- **Altos:** siempre `minHeight`; nada lleva alto fijo salvo los dibujos (círculos, iconos, rieles).
- **Movimiento:** ninguna pieza anima por su cuenta. Lo que se mueve usa los ayudantes de `interfaz/vivo.tsx` (`Salto`, `Relleno`), que ya respetan «reducir movimiento».
- **Estados que aplican:** no toda pieza tiene los siete. La tabla de cada pieza dice cuáles tiene; los que no aparecen no existen para esa pieza (por ejemplo, un `Bloque` no tiene «cargando»).

## 3. Archivos

### Se crean

| Archivo | Contenido |
|---|---|
| `interfaz/bloques.tsx` | `Bloque`, `FichaDeClase`, `CirculoDeCompletar`, `FilaDePendiente`, `AnilloSegmentado`, `TarjetaDeAjuste`, `EncabezadoDePantalla` |
| `interfaz/marco.tsx` | `BarraInferior`, `HojaInferior`, `FranjaDeDeshacer` |
| `interfaz/geometria.ts` | `arcosDe()` y `trazoDeArco()`: la geometría del anillo, pura, sin React (para poder probarla) |
| `referencias/visual/FASE_2.md` | Este documento |

### Cambian

| Archivo | Cambio |
|---|---|
| `interfaz/piezas.tsx` | `Boton`, `Campo`, `Interruptor` rehechos; nuevos `Segmentado`, `BarraDeAvance`, `Cifra`, `EstadoVacio`; `Chip`, `Nota` y `Seccion` afinados; `Opciones`, `Barra`, `Fila` y `Encabezado` quedan como otro nombre de las piezas nuevas |
| `interfaz/vivo.tsx` | `Toque`: en vez de encogerse, baja 2 dp y lleva el velo de 8 %; muestra el contorno de foco |
| `interfaz/paletas.ts` | `PARTE_DE_PRESION = 0.08` |
| `pantallas/Muestrario.tsx` | Sección «Piezas» completa: cada pieza en cada estado |
| `pantallas/*.tsx`, `App.tsx` | Solo el nombre de dos tonos de botón (`claro` → `secundario`); nada más |
| `pruebas/visual.test.mjs` | MV20 a MV29 |
| `pruebas/tema.test.mjs` | M141: el círculo de completar ahora vive en `interfaz/bloques.tsx`; `Toque` ya no tiene duración |
| `pruebas/pantallas/recorrido.cjs` | P107: el Muestrario de piezas |

### Se eliminan

Ninguno.

## 4. Las piezas

Medidas en dp. «Letra» usa la escala de `tema.tsx` (`letra` y `renglon`).

### 4.1 `Bloque`

La caja de todo el tablero.

```ts
export function Bloque(p: {
  children: ReactNode;
  variante?: "liso" | "pixel";            // de fábrica "liso"
  tamano?: "grande" | "mediano";          // radio 24 o 20. De fábrica "grande"
  intencion?: Intencion;                   // de fábrica "neutro" (fondo `panel`)
  clase?: Clase;                           // banda lateral de 8 dp del color de la clase
  alTocar?: () => void;                    // si existe, todo el bloque es un botón
  nombre?: string;                         // lo que oye el lector (obligatorio si se toca)
  prueba?: string;
  altoMinimo?: number;
  relleno?: number;                        // de fábrica 16
  estilo?: StyleProp<ViewStyle>;           // solo acomodo: flex, ancho. Nunca color
}): JSX.Element;
```

- Relleno 16, separación interior 8, radio 24 (`grande`) o 20 (`mediano`).
- Fondo: `panel` (neutro) o el suave de su intención. Borde de 1 dp en `linea` cuando es neutro; sin borde con intención.
- Con `clase`: banda de 8 dp a la izquierda, del color de la clase, de arriba abajo; el contenido empieza 16 dp después de la banda.
- **Variante `pixel`** (solo donde vive el personaje): sin radio; marco escalonado de 2 dp en `tinta`: cuatro lados de 2 dp que no llegan a las esquinas (terminan 4 dp antes) y, en cada esquina, un cuadrito de 2 × 2 corrido hacia adentro. El fondo empieza 2 dp adentro.
- Estados: lleno; presionado y enfocado (solo si `alTocar`).
- Accesibilidad: sin `alTocar` no es un elemento accesible propio (se leen sus hijos). Con `alTocar`: `accessibilityRole="button"` y `accessibilityLabel={nombre}`.

### 4.2 `Boton`

```ts
type Tono = "principal" | "secundario" | "texto" | "peligro";
export function Boton(p: {
  t: string;
  fn: () => void;
  tono?: Tono | "claro" | "linea";        // "claro" y "linea" son nombres viejos; ver nota
  compacto?: boolean;                      // 48 de alto mínimo en vez de 52
  icono?: ReactNode;
  apagado?: boolean;
  motivo?: string;                         // por qué está apagado: se ve debajo y lo oye el lector
  cargando?: boolean;                      // trabajando: no se puede tocar y dice «…»
  nombre?: string;
  prueba?: string;
  festeja?: boolean;                       // suelta chispas al tocarlo (el «Hecho» de lo que sigue)
}): JSX.Element;
```

| Tono | Fondo | Letra | Borde |
|---|---|---|---|
| `principal` | `acento` | `sobre` | — |
| `secundario` | `acentoSuave` | `acento` | — |
| `texto` | transparente | `acento` | — |
| `peligro` | `errorSuave` | `error` | — |
| apagado (cualquiera) | `panelAlto` | `tintaSuave` | — |

- Alto mínimo 52 (48 con `compacto`), radio 16, relleno horizontal 16 y vertical 12, separación 8 entre icono y texto. Letra 16 / 22 Figtree 600… en botones se usa Figtree 700 para que se distinga del texto fuerte (se conserva de la 0.17.0).
- Estados: lleno, presionado, enfocado, deshabilitado (con `motivo` debajo en 14.5 / 21 `tintaSuave`), cargando (el texto se conserva y se le agrega «…»; `accessibilityState={{ busy: true, disabled: true }}`).
- **Nota de compatibilidad:** `claro` se pinta igual que `secundario`. `linea` (106 usos en pantallas que todavía no se rehacen) se pinta como `texto` con un borde de 1.5 dp en `contorno`. Cada pantalla deja de usarlos al rehacerse en su fase; la fase 9 comprueba que no quede ninguno y quita los dos nombres.

### 4.3 `FichaDeClase`

```ts
export function FichaDeClase(p: {
  clase: Clase;
  forma?: "ficha" | "icono";               // "icono": solo el círculo con el dibujo
  tamano?: 24 | 32 | 40;                   // diámetro del círculo en forma "icono". De fábrica 32
  elegida?: boolean;                       // para filtros
  alTocar?: () => void;
  prueba?: string;
}): JSX.Element;
```

- Forma `ficha`: alto 28, radio circular, relleno horizontal 10, icono de 14 y nombre en 12.5 / 17 Figtree 600. Fondo `clase.suave`; icono y letra en `clase.color`.
- En «Alto contraste» (`suave === panel`) la ficha lleva borde de 2 dp en `tinta`.
- Forma `icono`: círculo relleno de `clase.color` con el dibujo en `clase.sobre` (dibujo de 14, 16 o 20 según el diámetro).
- Con `alTocar` (filtro): zona de toque de 48 de alto; `elegida` la rellena de `clase.color` con letra en `clase.sobre`.
- Accesibilidad: sin tocar, `accessibilityLabel="Clase: Ejercicio"`. Con tocar, `accessibilityRole="button"`, el nombre y `accessibilityState={{ selected }}`.
- Estados: lleno, elegida, presionado, enfocado.

### 4.4 `CirculoDeCompletar`

```ts
export function CirculoDeCompletar(p: {
  hecha: boolean;
  alMarcar: () => void;
  titulo: string;                          // para el lector: «Completar: Llamar a mamá»
  clase?: Clase;                           // el relleno al completar; sin clase, `acento`
  prueba?: string;
}): JSX.Element;
```

- Zona de toque de 48 de ancho por 56 de alto mínimo. Círculo de 28.
- Sin completar: borde de 2 dp en `contorno`, sin relleno. Completada: relleno del color de la clase (o `acento`) y palomita de 16 en `sobre`.
- Al completar suelta chispas (`chispear`) y la palomita da un salto (`Salto`). Al desmarcar, nada.
- `accessibilityRole="checkbox"`, `accessibilityState={{ checked }}`, etiqueta «Completar: …» o «Marcar como pendiente: …».
- Estados: lleno (sin marcar), completada, presionado, enfocado.

### 4.5 `FilaDePendiente`

```ts
export function FilaDePendiente(p: {
  titulo: string;
  hecha: boolean;
  alMarcar: () => void;
  alAbrir: () => void;
  clase?: Clase;                           // dibuja la ficha de icono con su color
  detalle?: string;                        // estado del aviso u otra línea de apoyo
  derecha?: string | null;                 // la hora
  alerta?: string | null;                  // en `atencion`, con su palabra
  etiqueta?: string;
  tipo?: ReactNode;                        // compatibilidad: la etiqueta de tipo ya dibujada
  prueba?: string;
  children?: ReactNode;
}): JSX.Element;
```

- Alto mínimo 64. De izquierda a derecha: círculo de completar, ficha de icono de 32 con el color de la clase, título (16 / 22, hasta 2 renglones) con detalle debajo, y la hora a la derecha en cifras tabulares.
- Completada: título tachado en `tintaSuave`; la ficha de icono se conserva.
- Línea fina de `linea` debajo.
- Dos botones distintos a propósito: el círculo completa, el texto abre. `testID`: `<prueba>`, `<prueba>-marcar`, `<prueba>-abrir`, `<prueba>-tipo`.
- Estados: lleno, completada, con alerta, presionado, enfocado.

### 4.6 `AnilloSegmentado`

```ts
export interface Segmento { clase: Clase; hecho: boolean }
export function AnilloSegmentado(p: {
  segmentos: readonly Segmento[];
  nombre: string;                          // lo que oye el lector: «3 de 7 cosas de hoy»
  tamano?: number;                         // de fábrica 92
  grosor?: number;                         // de fábrica 12
  children?: ReactNode;                    // el centro: «3 de 7»
}): JSX.Element;
```

Geometría, en `interfaz/geometria.ts` (pura):

```ts
export interface Arco { desde: number; hasta: number; clase: Clase | null; lleno: boolean }   // grados, 0 arriba, sentido del reloj
export const MAXIMO_DE_SEGMENTOS = 12;
export const HUECO_ENTRE_SEGMENTOS = 6;                                                       // grados
export function arcosDe(segmentos: readonly Segmento[]): Arco[];
export function trazoDeArco(cx: number, cy: number, r: number, desde: number, hasta: number): string;  // el `d` de un <Path>
```

- Sin segmentos: un solo arco de 0 a 360, sin clase y vacío (un aro completo en `riel`).
- De 1 a 12 segmentos: un arco por cosa, todos del mismo tamaño, en el orden recibido, con 6 grados de hueco entre uno y otro. Un solo segmento ocupa el aro completo, sin hueco.
- Más de 12: proporcional por clase. Las clases van en el orden de `CLASES`; cada una ocupa su parte del aro según cuántas cosas tiene, con 6 grados de hueco entre clases; dentro de su parte, primero va lo cumplido (lleno) y luego lo que falta (vacío), sin hueco entre ambos.
- Cumplido: color de la clase. Falta: `riel`. Puntas redondeadas cuando son segmentos sueltos; rectas en el modo proporcional.
- Accesibilidad: `accessibilityRole="progressbar"`, `accessibilityLabel={nombre}`, `accessibilityValue={{ min: 0, max: total, now: hechos }}`. El centro siempre lleva la cifra escrita.
- Estados: vacío (sin cosas), lleno (en curso), completo.

### 4.7 `BarraDeAvance`

```ts
export function BarraDeAvance(p: {
  p: number | null;                        // de 0 a 100; null = sin datos
  nombre: string;
  intencion?: "accion" | "identidad" | "exito";   // de fábrica "accion"
  clase?: Clase;                           // si se da, gana a la intención
  alto?: 6 | 8 | 12;                       // de fábrica 8
}): JSX.Element;
```

- Riel en `riel`, relleno del color fuerte. Radio: la mitad del alto. El relleno crece con `Relleno` (respeta «reducir movimiento»).
- `accessibilityRole="progressbar"`; con `null`, el valor dice «Sin datos».
- Estados: vacío (0), lleno, completo (100), sin datos.

### 4.8 `Segmentado`

```ts
export function Segmentado<T extends string>(p: {
  nombre: string;
  opciones: readonly { v: T; t: string }[];
  valor: T;
  alElegir: (v: T) => void;
  prueba: string;
}): JSX.Element;
```

- Contenedor: fondo `panelAlto`, radio 16, relleno 4, separación 4. Cada opción: alto mínimo 48, radio 12.
- Elegida: fondo `panel`, letra `acento` en Figtree 700. Sin elegir: sin fondo, letra `tintaSuave` en Figtree 600. (Sobre `panelAlto` solo van `tinta`, `tintaSuave` y `acento`: regla 1 de la fase 1.)
- `accessibilityRole="radiogroup"` y cada opción `radio` con `checked`. `testID`: `<prueba>-<v>`.
- Estados: lleno, elegida, presionado, enfocado.

### 4.9 `HojaInferior`

```ts
export function HojaInferior(p: {
  visible: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
  prueba?: string;                         // de fábrica "hoja"
  margenSeguro?: number;                   // el margen de abajo del teléfono
}): JSX.Element | null;
```

- Ocupa toda la pantalla de quien la monta (posición absoluta, de orilla a orilla): por eso se monta en el marco de la app, no dentro de una lista.
- Velo: `inverso` al 40 % de opacidad. Tocarlo cierra.
- Hoja: pegada abajo, ancho máximo 560 y centrada, fondo `panel`, radio 24 solo arriba, relleno 16, alto máximo 88 % de la pantalla con desplazamiento interior. Arriba, un asa de 36 × 4 en `riel`, el título (18 / 24) y un botón ✕ de 48 × 48 («Cerrar»).
- Sombra `SOMBRA.claro` en claro; en oscuro, borde de 1 dp en `linea`.
- El botón «atrás» de Android la cierra.
- Accesibilidad: `accessibilityViewIsModal`, `role="dialog"` con `aria-modal` y `aria-label={titulo}`; el velo se anuncia como «Cerrar».
- `testID`: `<prueba>`, `<prueba>-velo`, `<prueba>-cerrar`.
- Estados: cerrada (no pinta nada), abierta.

### 4.10 `FranjaDeDeshacer`

```ts
export function FranjaDeDeshacer(p: {
  texto: string;
  accion?: { t: string; fn: () => void };
  alCerrar: () => void;
}): JSX.Element;
```

- Alto mínimo 56, radio 16, fondo `inverso`, letra `sobreInverso` en 14.5 / 21 Figtree 600 (hasta 3 renglones).
- Botón de acción: alto mínimo 40 dentro de una zona de toque de 48, radio 12, fondo `accionEnInverso` y letra `inverso` en Figtree 700.
- ✕ de 48 × 48 en `sobreInverso` («Cerrar el mensaje»).
- Sombra `SOMBRA.claro` en claro; en oscuro, borde de 1 dp en `linea`.
- `accessibilityLiveRegion="polite"` y `accessibilityRole="alert"`: el lector la anuncia al aparecer.
- `testID` (los mismos de hoy): `mensaje`, `mensaje-texto`, `mensaje-accion`, `mensaje-cerrar`.
- Estados: con acción, sin acción.

### 4.11 `TarjetaDeAjuste`

```ts
export function TarjetaDeAjuste(p: {
  icono: LucideIcon;
  titulo: string;
  estado: string;                          // un renglón: «Respaldo: hace 3 días»
  alAbrir: () => void;
  prueba: string;
  intencion?: "accion" | "atencion";       // "atencion": algo pide que la veas
}): JSX.Element;
```

- Es un `Bloque` mediano que se toca. Alto mínimo 72. Círculo de 40 en el suave de su intención con el icono de 20 en el fuerte; título 16 / 22; estado 14.5 / 21 en `tintaSuave` (con `atencion`, en `atencion` y Figtree 700); flecha de 20 en `tintaSuave` a la derecha.
- `accessibilityRole="button"`, etiqueta «Título. Estado».
- Estados: lleno, con atención, presionado, enfocado.

### 4.12 `EstadoVacio`

```ts
export function EstadoVacio(p: {
  icono?: LucideIcon;
  titulo: string;
  texto?: string;
  accion?: { t: string; fn: () => void; prueba?: string };
  ejemplos?: readonly { t: string; fn: () => void }[];
  prueba?: string;
}): JSX.Element;
```

- Centrado, relleno 24, separación 12. Círculo de 64 en `secundarioSuave` con el icono de 28 en `secundario`; título 18 / 24; texto 14.5 / 21; botón principal; ejemplos como fichas que se tocan (alto mínimo 48).
- Nunca dice «0» ni «nada»: invita.
- Estados: lleno.

### 4.13 `Campo`

```ts
export function Campo(p: TextInputProps & {
  nombre: string;                          // etiqueta para el lector
  error?: string | null;                   // se pinta debajo, con icono y la palabra
  ayuda?: string;                          // renglón de apoyo debajo
}): JSX.Element;
```

- Alto mínimo 52, radio 16, relleno 14, borde de 1.5 dp en `contorno`, fondo `panel`, letra 16 en `tinta`, ejemplo en `tenue`.
- Enfocado: borde de 2 dp en `acento`. Con error: borde en `error` y debajo un renglón con icono de alerta y el texto en `error`. Deshabilitado (`editable={false}`): fondo `panelAlto` y letra `tintaSuave`.
- Estados: vacío, lleno, enfocado, error, deshabilitado.

### 4.14 `Interruptor`

```ts
export function Interruptor(p: {
  titulo: string;
  detalle: string;
  valor: boolean;
  alCambiar: (v: boolean) => void;
  prueba: string;
  apagado?: boolean;
  motivo?: string;
}): JSX.Element;
```

- Se toca toda la fila. Fila: alto mínimo 64, fondo `panel`, radio 20, relleno 16. Palanca: riel de 52 × 32 y botón de 24.
- Encendido: riel `acento`, botón `sobre`. Apagado: riel `panelAlto` con borde de 1.5 en `contorno`, botón `contorno`.
- Deshabilitado: títulos en `tintaSuave` y el `motivo` en lugar del detalle.
- `accessibilityRole="switch"` con `checked`.
- Estados: encendido, apagado, presionado, enfocado, deshabilitado.

### 4.15 `EncabezadoDePantalla`

```ts
export function EncabezadoDePantalla(p: {
  titulo: string;
  atras?: () => void;                      // con esto aparece «Regresar»
  derecha?: ReactNode;
  apoyo?: string;
}): JSX.Element;
```

- Con `atras`: renglón de 48 de alto mínimo con «Regresar» (flecha de 24 y letra 16 en `acento`) y, a la derecha, lo que se pase.
- Título en 32 / 38 Bricolage 700 (`accessibilityRole="header"`). `apoyo` debajo en 14.5 / 21.
- `testID`: `regresar`, `titulo-de-pantalla`.

### 4.16 `BarraInferior`

```ts
export interface Lugar { clave: string; nombre: string; icono: LucideIcon }
export function BarraInferior(p: {
  lugares: readonly [Lugar, Lugar, Lugar, Lugar];   // dos a la izquierda del ＋ y dos a la derecha
  activo: string | null;
  alElegir: (clave: string) => void;
  alCrear: () => void;                     // un toque en ＋
  alDictar: () => void;                    // toque sostenido de 350 ms en ＋
  margenSeguro: number;
}): JSX.Element;
```

- Alto 72 más el margen seguro. Fondo `panel`, línea de 1 dp en `linea` arriba. Ancho máximo 560, centrada.
- Cada lugar: zona de toque de todo su ancho por 72; pastilla de 56 × 32 (radio 16) con el icono de 24 adentro; debajo, el nombre en 12.5 / 17 Figtree 600. Activo: pastilla `acentoSuave`, icono y letra `acento`. Inactivo: sin pastilla, icono y letra `tintaSuave`.
- Botón central: círculo de 60 en `acento` con un ＋ de 28 en `sobre`, centrado dentro de la barra (no sobresale). `delayLongPress={350}`.
- Accesibilidad: cada lugar `accessibilityRole="tab"` con `selected`; el central, `button` con etiqueta «Crear» y pista «Mantén presionado para dictar».
- `testID`: `pestana-<clave>` y `crear`.
- Estados: activo, inactivo, presionado, enfocado.

### 4.17 `Cifra`

```ts
export function Cifra(p: {
  valor: string;                           // «5 de 8», «72»
  unidad?: string;                         // «pasos», «%»
  tamano?: "grande" | "mediana";           // 48 / 52 o 24 / 30
  intencion?: "neutro" | "accion" | "identidad";
}): JSX.Element;
```

- Bricolage 700 con cifras tabulares. La unidad va a la derecha, en 12.5 / 17 Figtree 600 `tintaSuave`, alineada abajo.
- El lector oye valor y unidad juntos.

### 4.18 Piezas que se conservan y se afinan

- `Chip`: ficha genérica que se elige. Alto mínimo 48, radio circular, borde 1.5 en `contorno`; elegida: fondo `acentoSuave`, borde `acento`, palomita de 14 y letra en `acento`.
- `Nota`: lleva icono además de color (información, atención, error) y radio 16.
- `Seccion`: título de sección en 14.5 / 21 Figtree 700 `tintaSuave`.

## 5. Muestrario

La sección «Piezas» enseña, con su letrero, cada pieza en cada estado que tiene:

1. Botones: principal, secundario, texto, peligro; compacto; con icono; deshabilitado con motivo; cargando.
2. Fichas de clase: las nueve en forma de ficha y de icono; una elegida y otra sin elegir como filtro.
3. Círculo de completar: sin marcar y marcado (se puede tocar).
4. Filas de pendiente: normal, con hora, con alerta y completada.
5. Anillo segmentado: vacío, 3 de 7, completo y proporcional (15 cosas).
6. Barras de avance: 0, 60, 100, sin datos, de identidad y de una clase.
7. Segmentado, Interruptor (encendido, apagado, deshabilitado), Campo (vacío, con error, deshabilitado).
8. Bloques: liso, con clase, de intención, pixel.
9. Tarjetas de ajuste: normal y con atención.
10. Estado vacío con ejemplos.
11. Cifras: grande con unidad y mediana.
12. Franja de Deshacer: con acción y sin acción.
13. Barra inferior (dibujada dentro de la página, sin funcionar como la barra real) y un botón «Abrir hoja de muestra» que abre la `HojaInferior`.

## 6. Pruebas

### Nuevas (`pruebas/visual.test.mjs`)

| Id | Qué comprueba |
|---|---|
| MV20 | Un botón de guardar nunca usa `secundario` ni un color de clase: `Boton` solo conoce los cuatro tonos y sus colores salen de `acento`, `acentoSuave` y `error`; ninguna pantalla le pasa `style` ni color |
| MV21 | Ninguna pieza recibe un color a mano: en `piezas.tsx`, `bloques.tsx` y `marco.tsx` ninguna propiedad pública se llama `color`, `fondo` ni `tinta`; las piezas reciben `clase` o `intencion` |
| MV22 | El marco escalonado (`variante="pixel"`) solo se usa en los bloques donde vive el personaje (lista cerrada de archivos) |
| MV23 | Presionado: `Toque` baja 2 dp y lleva el velo de 8 %; no anima (sin `Animated.timing` para el toque) y con «reducir movimiento» no se desplaza |
| MV24 | Deshabilitado: `Boton` apagado usa `panelAlto` y `tintaSuave`, no opacidad, y pinta el `motivo` |
| MV25 | Geometría del anillo: 0, 1, 7, 12, 13 y 40 segmentos; los arcos no se enciman, cubren el aro menos los huecos, y el modo proporcional agrupa por clase en el orden de `CLASES` |
| MV26 | Medidas mínimas: botón 52 (48 compacto), campo 52, fila de pendiente 64, franja 56, barra 72, botón central 60 con toque sostenido de 350 ms, pastilla 56 × 32 |
| MV27 | Accesibilidad de las piezas: papeles (`button`, `checkbox`, `switch`, `radiogroup`, `tab`, `progressbar`, `alert`) y etiquetas |
| MV28 | La franja y la hoja: la franja no usa posición absoluta; la hoja cierra con el velo, con ✕ y con «atrás» |
| MV29 | Compatibilidad: `Fila`, `Encabezado`, `Opciones` y `Barra` son las piezas nuevas con otro nombre; los `testID` de siempre siguen ahí |

### Cambian

- **M141** (`pruebas/tema.test.mjs`): buscaba `if (!hecha) chispear(e);` en `interfaz/piezas.tsx`; el círculo de completar ahora vive en `interfaz/bloques.tsx` y ahí se busca. La regla es la misma: chispas solo al completar.

### Recorrido nuevo

- **P107** «El Muestrario de piezas»: abre el Muestrario; comprueba que cada pieza está; toca el círculo de completar (se marca), el interruptor, el segmentado; abre la hoja de muestra y la cierra con el velo, con ✕ y con «atrás»; mide que todo lo que se toca tenga 48 × 48 o más; toma capturas en Mercado claro y oscuro y en Alto contraste.

## 7. Casos límite

- `Boton` con texto muy largo: crece de alto, no se corta.
- `AnilloSegmentado` con 1 segmento: aro completo sin hueco. Con 0: aro vacío.
- `BarraDeAvance` con valores fuera de 0 a 100: se acotan.
- `FichaDeClase` en «Alto contraste»: borde de 2 dp porque su suave es el panel.
- `FranjaDeDeshacer` con texto de tres renglones y letra al 130 %: crece de alto; el botón no se encoge.
- `HojaInferior` con contenido más alto que la pantalla: se desplaza por dentro.
- `FilaDePendiente` sin clase (pantallas viejas): no dibuja la ficha de icono.

## 8. Riesgos

| Riesgo | Cómo se cuida |
|---|---|
| Cambiar `Toque` cambia la sensación de todo lo que se toca | Es lo que pide el encargo; los recorridos comprueban que todo sigue respondiendo |
| `Fila` con ficha de icono cambia el alto de las listas | En esta fase las pantallas viejas no pasan `clase`: se ven igual |
| Los 106 botones `linea` se verían como enlaces sueltos si pasaran a `texto` | Se conserva su contorno hasta que cada pantalla se rehaga (nota de 4.2) |
| La hoja inferior y el teclado en Android | Se monta en el marco, que ya sabe del teclado; queda «sin comprobar en teléfono» |

## 9. Comparación con lo que quedó

Comparado punto por punto contra esta especificación al cerrar la fase:

| Punto | Quedó | Diferencia |
|---|---|---|
| Las 16 piezas del encargo | Sí, en `piezas.tsx`, `bloques.tsx` y `marco.tsx` | Dos archivos de más: `interfaz/intenciones.ts` y `pantallas/MuestrarioDePiezas.tsx` (decisión 193) |
| Ninguna pieza recibe un color a mano | Sí, lo exigen MV20 y MV21 | Ninguna |
| Presionado: baja 2 dp y velo de 8 % | Sí (`Toque` en `interfaz/vivo.tsx`), sin animación | El velo es `tinta` al 8 % (decisión 189) |
| Enfocado: contorno de 2 dp | Sí | En el navegador solo con teclado (decisión 190) |
| Apagado: otro color y su motivo | Sí, MV24 | Ninguna |
| Marco de pixel solo donde vive el personaje | Sí, MV22 con lista de archivos | Las fases 4 y 6 agregan sus archivos a la lista |
| Anillo del día por clases (1 a 12 segmentos; más de 12, proporcional) | Sí, `interfaz/geometria.ts`, MV25 | Ninguna |
| Hoja inferior: velo, ✕ y «atrás» | Sí | Se agregó la capa `CapaDeHojas` (decisión 192); «atrás» no se puede probar en el navegador: **sin comprobar en teléfono** |
| Franja de Deshacer fuera de posición absoluta | Sí, MV28 | Ninguna |
| Fichas y filtros accesibles | Sí | `Chip` y `FichaDeClase` llevan además `aria-selected` para que el navegador lo diga |
| Muestrario con cada pieza en cada estado | Sí, P107 | La captura larga se toma a 7,600 de alto para que quepa completa |
| Pruebas | 449 de 449; recorridos 107 de 107 | Ninguna |

Sin comprobar en teléfono: la sensación del toque (2 dp), el botón «atrás» sobre la hoja y la hoja con el teclado abierto.
