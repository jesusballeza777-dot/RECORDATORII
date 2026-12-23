# Estado de AXIOM
Fase actual: F01            Última historia cerrada: H01.2 Programa en segundo plano (parte de Linux; falta la de Windows)
Windows: sin comprobar (falta que Francisco lo anote, ver "Pendiente de Windows")
Node: 24.24.0            Electron: 45.8.2

Dónde se construye hoy: en una sesión de Claude Code en la nube (Linux). El instalador y los
avisos solo se pueden comprobar en la PC con Windows de Francisco.

## Hecho (historia, fecha, punto de Git)
| Historia | Fecha | Punto de Git |
|---|---|---|
| H01.1 Proyecto base | 2026-12-23 | "H01.1 Proyecto base" |
| H01.2 Programa en segundo plano | 2026-12-23 | "H01.2 Programa en segundo plano" |

## Pruebas (id, resultado real, dónde se ejecutó)
Una prueba solo cuenta como aprobada cuando se ejecutó. "Dominio" = la regla pura, sin base ni pantalla.

| Id | Resultado real | Dónde se ejecutó |
|---|---|---|
| Recorrido H01.1 (7 pasos) | Aprobado 7 de 7 | Linux, Playwright contra el programa compilado, 2026-12-23 |
| T35 cerrar con la X no apaga; Salir sí | Aprobado en Linux (L). Falta Windows (W) | Linux, Playwright, 2026-12-23 |
| T40 instancia única | Aprobado en Linux (L). Falta Windows (W) | Linux, Playwright, 2026-12-23 |
| Recorrido H01.2 (arranque oculto, atajo, Capturar) | Aprobado 3 de 3 | Linux, Playwright, 2026-12-23 |
| Puente 12.4 (8 pruebas) | Aprobado 8 de 8 | Linux, Vitest |
| T10 límite exacto | Aprobado solo en dominio. Falta en el programa (H01.7) | Linux, Vitest |
| T11 límite de día completo | Aprobado solo en dominio. Falta en el programa (H01.7) | Linux, Vitest |
| T15 ficha cerrada sin aviso | Aprobado solo en dominio. Falta en el programa (H01.8) | Linux, Vitest |
| T30 aviso atrasado con hora original | Aprobado solo en dominio. Falta en el programa (H01.8) | Linux, Vitest |
| T42 cinco fichas, un resumen | Aprobado solo en dominio. Falta en el programa (H01.8) | Linux, Vitest |
| npm run revisar | Pasa en limpio: tipos, 23 pruebas y compilación | Linux, 2026-12-23 |

Sin escribir todavía (son de historias posteriores): T01, T04, T08, T09, T14, T16, T21, T25, T34,
T36, T37, T41, T43, T44, T45, T46.

## Pendiente de Windows (id, pasos, quién lo hará)
| Id | Pasos | Quién |
|---|---|---|
| D07 versión de Windows | Tecla Windows + R, escribir `winver`, Enter. Anotar edición y versión | Francisco |
| T35 (W) | Ver `pruebas/manual-windows.md` | Francisco |
| T40 (W) | Ver `pruebas/manual-windows.md` | Francisco |

## Aviso de Windows: texto real de "arguments" al hacer clic y al usar cada botón
Sin datos todavía. Se llena en H01.3 con lo que muestre la PC de Francisco.

## Decisiones tomadas (id, razón, efecto, cómo revertir)
| Id | Decisión | Razón | Efecto | Cómo revertir |
|---|---|---|---|---|
| L01 | Dependencias fuera del 12.2: `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `@types/luxon` 3.7.6, `@types/better-sqlite3` 9.6.0 | Sin ellas `npm run tipos` no pasa en modo estricto. Son solo definiciones de tipos. Autorizado por Francisco el 2026-12-23 | Solo desarrollo; no entran al instalador | Quitarlas de `package.json` |
| L02 | Playwright se instala como `@playwright/test` 1.66.1 | Es el paquete oficial para correr recorridos; trae `playwright` 1.66.1 | Ninguno en el programa | Cambiar a `playwright` |
| L03 | Se apagan las conexiones propias de Chromium (`disable-component-update`, `disable-background-networking`) | En el primer recorrido Electron intentó conectarse a un servidor de Google. AXIOM debe funcionar sin internet y sin conexiones externas (2.4, 12.6) | El programa no hace llamadas de red por su cuenta | Quitar las dos líneas en `src/principal/index.ts` |
| L04 | Todo se compila a `dist/` (principal, puente, interfaz) | El instalador del 12.7 empaqueta `dist/**`; electron-vite usa `out/` por defecto | `principal.ts` encuentra sus rutas sin cambios | Editar `electron.vite.config.ts` |
| L05 | `npm run dev` compila y abre el programa, sin recarga en caliente | La política de contenido (12.6) y `loadFile` del código de referencia funcionan igual que en el instalado | Hay que volver a ejecutar `npm run dev` tras cada cambio | Cambiar el comando en `package.json` |
| L06 | En desarrollo los datos viven en `%APPDATA%\AXIOM-desarrollo`; en pruebas, en una carpeta temporal | 12.8 pide base ficticia separada | El programa instalado nunca comparte datos con desarrollo | Editar `src/principal/index.ts` |
| L07 | `docs/AXIOM.pdf` está en la carpeta pero NO se sube a GitHub (`.gitignore`) | El repositorio es público y el PDF trae nombre y empresa | Una copia nueva del repositorio no trae el PDF: hay que ponerlo a mano en `docs/` | Quitar la línea de `.gitignore` si Francisco lo aprueba |
| L09 | El icono es provisional: una A blanca sobre azul marino con un punto ámbar (`recursos/icono.svg`) | La especificación no trae icono | Se ve en el reloj, la ventana y el instalador | Sustituir los tres archivos de `recursos/` |
| L10 | El menú "Capturar" y el atajo Ctrl+Alt+A solo muestran la ventana con un mensaje | `principal.ts` (21.11) ya los registra, pero la captura rápida es de H01.5 | Ninguno en datos | Se reemplaza en H01.5 |
| L11 | No se compila better-sqlite3: la versión 13.2.0 ya trae binarios listos para Windows, Linux y Mac | Comprobado al instalar: carpeta `prebuilds/` con `win32-x64.node` | No hace falta Visual Studio en la PC | No aplica |
| L08 | No se creó la etiqueta "antes de F01" ni un respaldo (16.2, regla 6) | El repositorio estaba vacío y aún no hay base de datos | Para volver atrás basta el primer punto de Git | No aplica |

## Contradicciones encontradas en la especificación
| Id | Contradicción | Qué se sigue |
|---|---|---|
| C1 | El código 21.12 llama `Notification.remove` en Windows; los tipos de Electron 45.8.2 la marcan solo para Mac | Sin resolver. El diagnóstico mostrará en la PC real si existe. Se decide en H01.8 |
| C2 | "Primero se guarda el aviso, después se llama a Windows" (10.1, 20.1) contra H01.3, que va antes de la base (H01.4) | Fases (16): "Probar aviso" es un diagnóstico que no guarda nada. La regla aplica desde H01.8 |
| C3 | 12.3 pone el arranque en `src/principal/index.ts`; el 21 pone `principal.ts` en `escritorio/` con rutas de otra ubicación | Ambos: `index.ts` llama a `escritorio/principal.ts`, con los `import` ajustados como indica el 21 |
| C4 | 12.7 empaqueta `dist/**`; electron-vite compila a `out/` | Se compila a `dist/` (decisión L04) |
| C5 | R07 está marcada F01, pero su prueba T03 y su historia H03.5 son de F03 | En F01 solo aplica "posponer aviso" |
| C6 | El comentario de `aviso.clave` en 21.1 dice "+ version"; 10.2 y `avisos.ts` no usan versión | 10.2. Se revisa en H01.4 |
| C7 | El orden de prioridad del 1.2 no menciona los apartados 10, 12, 20 ni 21 | Supuesto: el texto manda sobre el código de referencia |

## Riesgos abiertos
- El aviso real de Windows sigue sin probarse. Es el mayor riesgo de F01 (H01.3).
- Generar el instalador de Windows desde Linux está sin probar.
- El instalador no tiene firma digital: Windows puede mostrar una advertencia al instalarlo.
- El repositorio de GitHub es público. Solo debe contener código y datos ficticios.
- `npm audit` reporta 10 avisos (5 moderados, 5 altos) en herramientas de desarrollo. Sin revisar.

## Siguiente paso exacto
H01.3 Aviso real en Windows: `notificador.ts` (21.12), botón "Probar aviso", instalador NSIS por
usuario y prueba en la PC de Francisco. Pruebas T33, T38 y T39 (todas W).
