# Avance del Prompt 1 · Giro visual «Mercado vivo»

Con este archivo y `referencias/PROMPT_1_VISUAL.md` se puede continuar el trabajo si una sesión se corta.

- **Encargo completo:** `referencias/PROMPT_1_VISUAL.md` (sin editar).
- **Especificación de cada fase:** `referencias/visual/FASE_N.md` (se escribe antes de programar; al final lleva la comparación con lo que quedó).
- **Bitácora y decisiones:** `ESTADO_MOVIL.md`, sección «4 novodecies».
- **Rama:** `claude/jolly-feynman-g9ohu7`.
- **Versión de partida:** 0.17.0 (427 pruebas, 105 recorridos, 30 simulaciones). **Versión de llegada:** 0.18.0.

## Cómo se cierra cada fase

1. `npm run revisar` (tipos, pruebas y paquete de Android).
2. `EXPO_OFFLINE=1 npm run previa` (vista previa del navegador).
3. `npm run pantallas` (recorridos con capturas). **No reconstruir `dist-web` mientras corre.**
4. Revisar las capturas una por una.
5. Llenar la comparación en `FASE_N.md`, actualizar `ESTADO_MOVIL.md` y esta lista.
6. Punto de Git y subirlo.

Marcas: `[x]` hecho y comprobado · `[~]` a medias · `[ ]` falta.

## Antes de empezar

- [x] Leer el proyecto (resumen de 15 renglones en `FASE_1.md`, sección 0).
- [x] Línea base real: `npm ci` salida 0; `npm run revisar` salida 0, **427 de 427** pruebas, paquete de Android de 2,715 módulos.
- [x] Guardar el encargo completo en `referencias/PROMPT_1_VISUAL.md`.

## Fase 1 · Cimientos

- [x] `referencias/visual/FASE_1.md` con la tabla de los 11 problemas.
- [x] `interfaz/paletas.ts`: seis paletas × claro y oscuro con los valores exactos del encargo; colores de las nueve clases; `mezclar`; parejas de contraste.
- [x] `interfaz/tema.tsx`: tema memorizado por `clave:modo`; escala nueva de letra, espacios y radios; `usePaleta()`.
- [x] Cambio de nombres de color en `App.tsx`, `interfaz/` y `pantallas/` (126 lugares).
- [x] Ajuste `paleta` en `datos/consultas.ts` (de fábrica `mercado`; lo desconocido cae en `mercado`; viaja en el respaldo).
- [x] `interfaz/clases.tsx`: iconos del encargo y color de clase.
- [x] Widgets, iconos y arranque leen «Mercado» (su rediseño es de la fase 8).
- [x] `pantallas/Muestrario.tsx` (solo en desarrollo y vista previa).
- [x] Pruebas MV01 a MV12 en `pruebas/visual.test.mjs`; M130 a M135, M137, M140 y M168 adaptadas.
- [x] Recorrido P106 (el Muestrario en las 12 combinaciones).
- [x] `npm run revisar`: salida 0, **439 de 439**, paquete de Android de 2,716 módulos.
- [x] `npm run pantallas` completo: **104 de 106** (P37 y P38 medían lo que la fase cambia; corregidos, pasan) y revisión de capturas.
- [x] Comparación en `FASE_1.md`, `ESTADO_MOVIL.md` y punto de Git (`225026c`).

## Fase 2 · Componentes

- [x] `referencias/visual/FASE_2.md`.
- [x] `Bloque` (con variante `pixel`), `Boton` (principal, secundario, texto, peligro; 52 y 48), `FichaDeClase`, `CirculoDeCompletar`, `FilaDePendiente`, `AnilloSegmentado`, `BarraDeAvance`, `Segmentado`, `HojaInferior`, `FranjaDeDeshacer`, `TarjetaDeAjuste`, `EstadoVacio`, `Campo`, `Interruptor`, `EncabezadoDePantalla`, `BarraInferior`, `Cifra`.
- [x] Todos los estados: vacío, cargando, lleno, error, deshabilitado, presionado, enfocado.
- [x] Presionado: baja 2 dp y oscurece 8 %. Deshabilitado: se distingue por color y por texto.
- [x] Ninguna pieza recibe un color a mano: recibe una clase o una intención.
- [x] El Muestrario enseña todas las piezas en todos sus estados.
- [x] Pruebas MV20 en adelante y recorrido del Muestrario de piezas.
- [x] Cierre de fase: `npm run revisar` salida 0, **449 de 449**, paquete de Android de 2,721 módulos; `npm run pantallas` **107 de 107**; capturas revisadas; punto de Git.

## Fase 3 · Navegación

- [ ] `referencias/visual/FASE_3.md` con el mapa completo de pantallas.
- [ ] Barra Hoy · Plan · ＋ · Nemi · Yo (72 dp más margen seguro; pastilla activa de 56 × 32; botón central de 60 dp dentro de la barra).
- [ ] `Pestana` y `SECCIONES` nuevas; se conservan los `tipo` de `Vista` y los enlaces de avisos y widgets.
- [ ] Hoja «Crear»: micrófono de 96 dp, campo con Guardar, cuatro atajos y dos ejemplos. Toque sostenido de 350 ms abre el dictado.
- [ ] La prueba central sigue pasando: «Agrega a mis pendientes de hoy llamar a mamá» → «Guardado en Hoy · Llamar a mamá» con Deshacer, en dos toques como máximo.
- [ ] Franja de Deshacer dentro de la columna (0 dp sin mensaje, 56 dp como mínimo con mensaje).
- [ ] El compañero deja de flotar; `burbuja` y `lugarDeBurbuja` se siguen leyendo de respaldos viejos sin efecto.
- [ ] Prueba MV30: toda `Vista` y toda sección tiene un camino visible de 3 toques o menos.
- [ ] Ayudantes de los 105 recorridos adaptados al mapa nuevo.
- [ ] Cierre de fase.

## Fase 4 · Hoy

- [ ] `referencias/visual/FASE_4.md`.
- [ ] Encabezado (fecha, saludo, búsqueda de 48 dp; sin engrane).
- [ ] Bloques A (Escenario de Nemi), B (Lo que sigue), C (Anillo del día por clases), D (Crecer, con el renglón `premiosExtra` reservado), E (Hábitos de hoy), F (Lo demás de hoy), G (Reto de la semana), H (De otros días).
- [ ] Una sola tarjeta de aviso del sistema.
- [ ] Tres estados completos: vacío, en curso y día completo.
- [ ] A, B, C y D caben sin deslizar en 412 × 892.
- [ ] Cierre de fase.

## Fase 5 · Plan y detalle

- [ ] `referencias/visual/FASE_5.md`.
- [ ] Plan › Agenda, Hábitos y Metas.
- [ ] Detalle de pendiente.
- [ ] Cierre de fase.

## Fase 6 · Nemi

- [ ] `referencias/visual/FASE_6.md`.
- [ ] Cuarto, Jugar (el juego usa todo el espacio seguro, sin barra) y Platicar (campo abajo, pegado al teclado).
- [ ] Cierre de fase.

## Fase 7 · Yo

- [ ] `referencias/visual/FASE_7.md`.
- [ ] Progreso (historia visual), Biblioteca y Ajustes en ocho tarjetas.
- [ ] Selector de paletas: seis tarjetas con colores reales, control Automático · Claro · Oscuro, fundido de 250 ms, franja «Paleta Nopal aplicada» con Deshacer.
- [ ] Primer uso en tres pasos que se pueden saltar.
- [ ] Cierre de fase.

## Fase 8 · Movimiento, widgets, icono y arranque

- [ ] `referencias/visual/FASE_8.md`.
- [ ] `react-native-reanimated` y `react-native-worklets` si son compatibles (`npx expo-doctor` y paquete de Android); si no, se conserva `Animated` y se anota el error exacto.
- [ ] `interfaz/movimiento.ts` y el punto de montaje vacío `<CapaDeCine />`. La app no vibra.
- [ ] Widgets con la paleta elegida; el de Hoy con anillo por clases, sin el dibujo de pencas.
- [ ] Icono nuevo (el huevo de Nemi con tres manchas de color sobre `#4A30C0`) y arranque.
- [ ] Cierre de fase.

## Fase 9 · Accesibilidad, tamaños, limpieza y cierre

- [ ] `referencias/visual/FASE_9.md`.
- [ ] Contraste 6 × 2 × 9, objetivos de 48 × 48, letra al 130 %, bloques de media columna a todo el ancho con letra grande o pantalla angosta.
- [ ] Limpieza de lo que ya no se usa.
- [ ] `DISENO.md` nuevo; el anterior en `referencias/DISENO_0.17.md`.
- [ ] Versión 0.18.0, paquete de Android listo y lista corta de lo que el dueño debe revisar en el teléfono («sin comprobar en teléfono»).
- [ ] Informe final y diez preguntas.
