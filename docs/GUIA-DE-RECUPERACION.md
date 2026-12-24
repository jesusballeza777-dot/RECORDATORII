# Recuperar AXIOM en otra computadora

**Para qué sirve esta guía:** si tu PC se pierde, se descompone o la cambias, con esta hoja vuelves a tener AXIOM con todos tus datos en otra computadora. Está hecha para que lo hagas **tú solo**, sin ayuda.

**Cuánto tarda:** unos 10 minutos.

> **Haz un ensayo antes de necesitarla.** Un respaldo que nunca se ha restaurado es una esperanza, no un respaldo. Al final hay una hoja para anotar tu ensayo.

---

## Las tres cosas que necesitas

Sin las tres no se puede. Revisa **hoy** que las tienes fuera de tu PC.

| | Qué | Dónde está | ¿La tengo fuera de mi PC? |
|---|---|---|---|
| 1 | **El archivo de respaldo más reciente.** Se llama `axiom-AAAA-MM-DD-HHMM.axbk` (la fecha y la hora van en el nombre) | En la carpeta de respaldos que elegiste en Configuración › Datos. Debe estar **fuera de la PC**: memoria USB, disco externo o una carpeta que la empresa permita | ☐ |
| 2 | **Tu frase de respaldo.** La que escribiste al crearla (12 caracteres o más) | En tu memoria y en un papel guardado. **No** está en el archivo ni en ningún otro lado | ☐ |
| 3 | **El instalador de AXIOM** (`AXIOM Setup ….exe`) | Guárdalo junto al respaldo | ☐ |

**Lo más importante:** si pierdes la frase **y** la PC, nadie puede abrir tus respaldos. Ni yo, ni quien te ayude, ni el programa. Así está hecho a propósito: el respaldo va cifrado para que nadie más lo lea.

```mermaid
flowchart LR
    A[PC de siempre] -->|cada día, solo| B[(Archivo .axbk<br/>cifrado)]
    B --> C[Memoria USB o<br/>carpeta permitida]
    C --> D[PC nueva]
    E[Tu frase<br/>en papel] --> D
    F[Instalador] --> D
    D --> G[AXIOM con<br/>todos tus datos]
```

---

## Los pasos

### Paso 1 · Instala AXIOM en la computadora nueva

Doble clic en el instalador y sigue las pantallas. Al abrir verás AXIOM **vacío**. Es normal.

Si Windows muestra una pantalla azul «Windows protegió su PC», haz clic en **Más información** y luego en **Ejecutar de todas formas**. Es la advertencia normal de un programa sin firma digital. **No desactives ninguna protección de Windows ni de la empresa**; si la computadora es de la empresa y no te deja instalar, pide el permiso a sistemas.

### Paso 2 · Conecta la memoria con tu respaldo

Abre la carpeta y busca el archivo `.axbk` **con la fecha más reciente** en el nombre.

### Paso 3 · Restaura

1. En AXIOM, entra a **Configuración** (menú de la izquierda).
2. Baja hasta **Respaldo y restauración**.
3. Pulsa **Restaurar…**
4. Pulsa **Elegir archivo…** y elige tu archivo `.axbk`.
5. Escribe tu **frase** en «Frase con la que se hizo ese respaldo».
6. Pulsa **Restaurar y reiniciar**.

![Restaurar: archivo elegido y frase escrita](imagenes/h10-2-restaurar.png)

*(La foto es de la computadora de pruebas; en Windows la ruta se verá como `E:\Respaldos\axiom-….axbk`.)*

AXIOM comprueba el archivo, se cierra y **se abre solo** con tus datos.

**¿Sale en rojo «La frase no abre este respaldo o el archivo está dañado»?** No pasó nada: no se cambió ningún dato. Revisa mayúsculas, guiones y espacios, y escribe la frase otra vez.

### Paso 4 · Comprueba que todo volvió

Arriba verás una franja verde: **«Listo: AXIOM abrió con los datos del respaldo.»**

![Después de restaurar](imagenes/h10-2-listo.png)

Revisa tres cosas:

| Revisa | Debe pasar |
|---|---|
| **Hoy** | Están tus pendientes, con sus números (P-001, P-002…) |
| **Bitácora** | Está tu historial; lo último es lo último que hiciste antes de ese respaldo |
| **Proveedores** y **Plan** | Están tus proveedores y tus objetivos |

Lo que hayas hecho **después** de ese respaldo no está. Por eso conviene el respaldo más reciente.

### Paso 5 · Deja esta computadora respaldando

La franja verde también dice: **«En esta computadora todavía no se hacen respaldos: falta elegir la carpeta y crear la frase.»** Pasa porque:

- **La frase** la guardaba Windows en la otra PC. No viaja en el respaldo.
- **La carpeta** de antes puede no existir aquí.

Pulsa **Ir a Configuración** y:

![Lo que falta en la computadora nueva](imagenes/h10-2-falta.png)

1. En **Datos › Carpeta de respaldo**: pulsa **Elegir carpeta…**, elige una carpeta de tu memoria o disco externo, y pulsa **Guardar**.
2. En **Respaldo y restauración**: pulsa **Crear frase…** y escríbela dos veces. **Puede ser la misma de siempre** (así solo recuerdas una).
3. Pulsa **Respaldar ahora**. Debe decir «Respaldo guardado y comprobado».
4. Regresa arriba y pulsa **Entendido** en la franja verde.

### Paso 6 · Sigue trabajando

Captura un pendiente. Debe tomar el número que sigue. Tus recordatorios pendientes sonarán en esta computadora cuando les toque.

---

## Si algo sale mal

| Lo que ves | Qué significa | Qué hacer |
|---|---|---|
| «La frase no abre este respaldo o el archivo está dañado» | La frase no coincide, o el archivo se dañó al copiarlo | Escribe la frase otra vez con cuidado. Si sigue igual, prueba con el respaldo del día anterior |
| «Estos datos son de una versión más nueva de AXIOM…» | El respaldo se hizo con un AXIOM más reciente que el instalado | Instala el instalador más nuevo y repite |
| El respaldo es de una versión **anterior** | No hay problema | AXIOM lo abre, guarda una copia y lo actualiza solo |
| «La restauración no se pudo completar. Tus datos siguen como estaban» | No se pudo cambiar de base | Cierra AXIOM por completo (clic derecho en su icono junto al reloj › Salir), ábrelo e inténtalo otra vez |
| «La carpeta de respaldos no está en esta computadora…» | La memoria no está conectada o la carpeta es de la otra PC | Conecta la memoria, o elige otra carpeta |
| No recuerdo la frase | El respaldo no se puede abrir | Busca el papel donde la anotaste. No hay otra forma |

**Nunca borres nada para «arreglarlo».** AXIOM guarda una copia de lo que había antes de restaurar, en la carpeta `copias-antes-de-restaurar` dentro de sus datos.

---

## Qué viaja en el respaldo y qué no

| Sí viaja | No viaja (se queda en cada computadora) |
|---|---|
| Pendientes, historial completo, evidencias | **La frase de respaldo** |
| Proveedores, contactos, talleres | La carpeta de respaldos elegida (viaja el nombre, pero puede no existir aquí) |
| Avisos y recordatorios programados | La posición de la burbuja flotante |
| Plan, objetivos, proyecciones, informes emitidos | Un texto a medio escribir en la captura |
| Notas, agenda, tiempo registrado | El registro de la prueba de aviso (Diagnóstico) |
| Tus ajustes: atajo, tema, horario de silencio, abrir con Windows | |

---

## Hoja del ensayo

Hazlo una vez, con calma, en una computadora que no sea la tuya (o pide prestada una). **No hace falta borrar nada de tu PC.**

| | |
|---|---|
| Fecha del ensayo | |
| Computadora usada | |
| Archivo de respaldo usado | |
| ¿Lo lograste solo, solo con esta guía? | ☐ Sí ☐ No |
| ¿Cuánto tardaste? | |
| ¿En qué paso dudaste? | |
| ¿Tus pendientes y tu historial estaban completos? | ☐ Sí ☐ No |
| ¿Hizo un respaldo nuevo en esa computadora? | ☐ Sí ☐ No |

Al terminar el ensayo, **desinstala AXIOM de la computadora prestada** y borra su carpeta de datos, para no dejar ahí una copia de tu información.

---

## Lo que ya se probó y lo que falta

**Probado en automático** (computadora de construcción, datos ficticios):

- **T245**: el recorrido completo de esta guía, con pantalla: una PC con datos y respaldo; otra «PC» vacía; restaurar con frase mal escrita (no pasa nada) y bien escrita; lo que muestran diez pantallas es **idéntico** en las dos; el programa avisa lo que falta; se crea carpeta y frase; respalda; el número de pendiente continúa y el recordatorio pendiente suena.
- **T246**: lo mismo sin pantalla, comparando **todas las tablas fila por fila**, con 60 pendientes.
- **T247**: un respaldo de la versión anterior se restaura en el programa nuevo, saca copia, se actualiza y no pierde nada.
- **T21, T45**: respaldar y restaurar da tablas idénticas; con frase equivocada no se toca nada.

**Falta, y solo tú puedes hacerlo:** el ensayo en **otra PC con Windows de verdad**. La «otra PC» de las pruebas es una carpeta vacía en la misma máquina: comprueba el programa, no comprueba tu memoria USB, tu papel con la frase ni el instalador en otro Windows.

---

## Diez preguntas para ti

1. ¿Dónde guardas hoy tus respaldos: memoria USB, disco externo, carpeta de la empresa? ¿Está permitido por la empresa?
2. ¿Tienes la frase anotada en papel, en un lugar que no sea junto a la PC?
3. ¿Alguien de confianza sabe dónde está ese papel, por si tú no estás?
4. ¿Tienes una segunda computadora con Windows para hacer el ensayo? ¿Cuándo podrías hacerlo?
5. ¿El instalador está guardado junto al respaldo?
6. Si pierdes un día de trabajo (lo hecho después del último respaldo), ¿es aceptable? ¿O quieres respaldos más seguidos?
7. ¿Prefieres usar la misma frase en la computadora nueva o una distinta?
8. ¿Algún paso de esta guía no se entiende o usa una palabra rara?
9. ¿Quieres que AXIOM te recuerde cada cierto tiempo hacer un ensayo de recuperación?
10. ¿Quieres una versión de esta guía en una sola hoja para imprimir y guardar con la frase?
