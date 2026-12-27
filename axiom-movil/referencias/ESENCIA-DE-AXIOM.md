# La esencia de AXIOM

Todo el proyecto en un solo archivo: qué es, cómo piensa, cómo está hecho, qué está probado y qué falta.
Sirve para retomarlo tú, para explicárselo a otra persona o para dárselo a otra IA junto con el código.

**Versión del programa:** 0.1.2 · **Código al:** 24 de diciembre de 2026 (punto `cbeddcb`) · **Resumen escrito el:** 27 de diciembre de 2026

---

## 1. En una frase

> **AXIOM te dice qué sigue con cada proveedor, a quién buscar y cuándo, y te avisa en tu computadora aunque la ventana esté cerrada.**

| | |
|---|---|
| **Qué es** | Un programa de escritorio para Windows, de un solo usuario |
| **Para quién** | Una persona de Compras y Proveedores que recibe compromisos por WhatsApp, correo, llamadas y juntas |
| **Qué problema quita** | Olvidar lo que alguien prometió, o no anotar lo que llegó |
| **Dónde viven los datos** | Solo en tu PC. Sin internet, sin cuentas, sin nube, sin costo mensual |
| **Lo que nunca hace** | Mandar mensajes, autorizar compras, ejecutar pagos, ni guardar cuentas bancarias o contraseñas |

**La idea de fondo:** todo se captura, todo tiene siguiente paso y fecha, nada se pierde y nada se mueve solo.

---

## 2. Cómo está hoy

```
 F01 ✔  F02 ✔  F03 ✔  F04 ✔  F05 ✔  F06 ✔  F07 ✋  F08 ✋  F09 📄  F10 ✔
 base   prove- agenda  plan   rendi- proyec- IA     cone-  colabo- evaluar
 avisos edores crédito        miento ciones         xiones ración  y mejorar

 ✔ construida y probada en automático   ✋ necesita tu autorización   📄 solo diseño, a propósito
```

**Lo más importante de esta página:** ninguna fase está cerrada de verdad. Todo se probó en máquinas automáticas (Linux y Windows de GitHub), pero **nadie ha instalado AXIOM en una PC real** ni ha visto ahí el aviso de Windows, que es la función principal.

---

## 3. Cómo fluye el trabajo

```mermaid
flowchart LR
    L["Llega algo<br/>WhatsApp, correo, junta"] --> C["Captura rápida<br/>Ctrl + Alt + A"]
    C --> B["Bandeja<br/>sin ordenar"]
    B -->|"lo hago yo"| H["Hoy<br/>con paso y fecha"]
    B -->|"se lo pido a alguien"| S["Seguimiento<br/>persona, promesa y revisión"]
    S -->|"entregó"| V["Por validar"]
    S -->|"no cumplió"| A["Aviso"]
    A --> S
    V -->|"aceptas"| F["Hecho"]
    V -->|"devuelves con motivo"| S
    H --> F
    F --> R["Archivo e historial<br/>nada se borra"]
```

**Un día con AXIOM**

| Momento | Qué haces | Pantalla |
|---|---|---|
| Al abrir (5 min) | Ver qué se atrasó y elegir hasta tres resultados | Hoy |
| Cuando llega algo (10 s) | Pegar el texto y Enter | Captura rápida |
| Dos veces al día | Darle paso y fecha a lo capturado, o pedirlo a alguien | Bandeja |
| Cuando esperas | Registrar qué respondieron y cuándo vuelves a preguntar | Seguimiento |
| Antes de salir | Decidir cada pendiente del día | Cerrar día |

---

## 4. Las palabras que hay que saber

| Palabra | Qué significa |
|---|---|
| **Ficha** | Un pendiente. Es un solo registro aunque aparezca en varias pantallas |
| **Solicitud** | Lo que le pides a una persona dentro de una ficha |
| **Promesa** | Cuándo dijo esa persona que respondería. Cada promesa nueva es otra versión |
| **Gestión** | Cada contacto que haces para dar seguimiento |
| **Revisión** | Cuándo debes volver a intervenir tú |
| **Entrega** | Lo que te mandaron. Se acepta o se devuelve con motivo |
| **Límite** | Cuándo debe quedar validado. El original nunca cambia |
| **Etapa** | Uno de los seis pasos de la negociación con un proveedor |
| **360** | El sistema de la empresa. AXIOM no está conectado: aquí solo anotas el folio |

**Cuatro fechas que no son lo mismo**

| Fecha | Pregunta que contesta | Si la cambias |
|---|---|---|
| Día planeado | ¿Cuándo quiero trabajarlo? | Solo cambia la agenda |
| Revisión | ¿Cuándo debo intervenir? | Se sustituye la anterior |
| Promesa | ¿Cuándo dijo que respondería? | Se crea otra versión |
| Límite | ¿Cuándo debe quedar? | Cambia el vigente, con motivo |

---

## 5. Los ocho estados de una ficha

| Estado | Para entrar necesita |
|---|---|
| **Bandeja** | Nada: es lo recién capturado |
| **Lista** | Siguiente acción y una fecha (día planeado o recordatorio) |
| **En curso** | Estar trabajándola |
| **En espera** | Una solicitud a alguien y una próxima revisión |
| **Bloqueada** | Causa, responsable y revisión |
| **Por validar** | Una entrega (o tu propia evidencia si el trabajo es tuyo) |
| **Completada** | Evidencia o validación, si la ficha las pide; folio y fecha si es del 360 |
| **Cancelada** | Motivo |

Completada y Cancelada solo regresan a Lista, y reabrir exige motivo, acción y fecha. Un «recibido» no saca a nadie de En espera: solo una entrega.

---

## 6. Las 21 reglas que hacen que sea AXIOM

Si algún día se cambia el programa, esto es lo que no se debe romper.

| # | Regla |
|---|---|
| R01 | Guardar dos veces lo mismo crea una sola ficha |
| R02 | Para esperar hay que decir a quién, qué se pidió y cuándo se revisa |
| R03 | Ver un aviso no es atenderlo: la revisión sigue viva |
| R04 | Contactar sin respuesta se registra y no toca promesa ni límite |
| R05 | Una promesa incumplida se marca una vez y una nueva no la borra |
| R06 | Un acuse no es una entrega |
| R07 | Mover una cosa mueve solo esa cosa |
| R08 | Cerrar o reabrir guarda hora y motivo, y limpia avisos y revisiones |
| R09 | Nada pasa solo al día siguiente: tú decides cada pendiente |
| R10 | Una rutina crea una sola ficha por fecha; si no hay día 31, usa el último del mes |
| R11 | Si dos pantallas editan lo mismo, avisa y deja elegir campo por campo |
| R12 | Tras dos gestiones sin respuesta, sugiere escalar. Tú decides |
| R13 | Avisa si capturas un texto repetido, pero te deja guardarlo |
| R14 | Se puede pedir lo mismo a varios proveedores en una sola ficha |
| R15 | Una etapa lograda exige evidencia; el contrato exige resolver las otras cinco |
| R16 | Una tarea del 360 no se completa sin folio y fecha |
| R17 | El pronto pago avisa 3 días hábiles antes |
| R18 | Lo atrasado se avisa una sola vez, con su hora original |
| R19 | Una hora con alguien de otra zona se muestra en las dos zonas |
| R20 | Cerrar con la X no apaga los avisos; «Salir» sí, y lo advierte |
| R21 | Si la PC se suspende o cambia de hora, recalcula todo sin duplicar |

---

## 7. Lo que tiene adentro

**16 pantallas en el menú**

| Para el día | Para dar seguimiento | Para mirar lejos | Para cuidar el programa |
|---|---|---|---|
| Hoy | Seguimiento | Plan | Configuración |
| Avisos | Pendientes | Rendimiento | Diagnóstico |
| Bandeja | Proveedores | Crédito | Bitácora |
| Agenda | Archivo | | Piloto |
| Notas | | | |

**Y además**

- **Captura rápida** desde cualquier programa: entiende «mañana 9».
- **Burbuja flotante** que te dice qué sigue y cuánto falta: a 2 horas, 1 hora, 30, 15 y 5 minutos.
- **Buscador** (`Ctrl + K`) y **lista de atajos** (`F1` o `?`). Todo se puede hacer sin ratón.
- **Expediente del proveedor**: contactos, talleres, condiciones por versión y las seis etapas: acercamiento, crédito, lista de precios, descuento por volumen, descuento por pronto pago y contrato.
- **Plan**: objetivos, hitos, proyectos, decisiones, proyecciones, resumen semanal e informes en PDF y Excel.
- **Rendimiento**: seis indicadores, reloj de tiempo y puntaje opcional (viene apagado).
- **Lo que usas**: anota en tu PC qué pantallas abres y a los 60 días sugiere cuáles ocultar.

---

## 8. Las cuentas

| Cuenta | Cómo se hace | Ejemplo comprobado |
|---|---|---|
| **Avance de crédito** | Crédito acumulado ÷ compras acumuladas | $420,000 de $1,000,000 = 42.0 % |
| **Ritmo necesario** | (Meta × compras estimadas del año − crédito acumulado) ÷ (compras estimadas − compras acumuladas) | Con meta de 70 % y $4,000,000 al año: 79.3 % |
| **Tiempo disponible** | Jornada − ocupado (sin contar doble) − reserva | 480 − 120 − 60 = 300 min |
| **Proyección** | Logrado ÷ meses que pasaron × meses totales | 32 en 4 de 12 meses = 96 |
| **Puntaje** | Suma de peso × valor ÷ 5. Pesos: impacto 30, urgencia 20, económico 15, riesgo 15, libera 10, directivo 10 | 5, 4, 3, 5, 4, 5 = 88 |

Si no hay con qué dividir dice **«Sin datos»**, nunca 0 %. Los indicadores no se usan para calificar personas.

---

## 9. Cómo está hecho por dentro

```mermaid
flowchart TB
    subgraph P["Lo que ves"]
        I["Interfaz<br/>React"]
    end
    subgraph Q["Puente: solo 3 funciones"]
        X["consultar · ordenar · alCambiar"]
    end
    subgraph N["El programa en segundo plano"]
        E["ejecutar()<br/>única puerta de escritura"]
        G["Programador<br/>revisa cada 60 s como máximo"]
        R["Respaldos cifrados"]
    end
    D[("axiom.db<br/>SQLite en tu PC")]
    W["Aviso de Windows"]
    M["Dominio: las reglas puras<br/>sin pantalla, sin base, sin reloj"]
    I --> X --> E --> D
    X -->|"leer"| D
    G -->|"1. primero guarda el aviso"| D
    G -->|"2. después avisa"| W
    R --> D
    E -.-> M
    G -.-> M
    I -.-> M
```

| Carpeta | Qué contiene |
|---|---|
| `src/dominio` | Las reglas y cuentas (42 archivos). No conocen pantallas, base de datos ni reloj |
| `src/principal` | Segundo plano: base, operaciones, avisos, respaldos, informes |
| `src/interfaz` | Las pantallas. Todos los textos están en `textos.ts` |
| `src/puente` | Lo único que conecta pantallas con programa |
| `src/compartido` | Los tipos y la validación de todo lo que entra |
| `sql` | 12 migraciones numeradas, 42 tablas. Una publicada no se edita: se agrega la 013 |
| `pruebas` | Reglas, base de datos, programa abierto, simulador y guía manual de Windows |
| `docs` | Guías, auditorías, propuestas y fotos |

**Tamaño:** unas 29,400 líneas de programa y 28,300 de pruebas.

**Herramientas:** Electron 45.8.2, TypeScript 7.1.2, React 19.3.1, SQLite con better-sqlite3 13.2.0, Luxon 3.7.2, Zod 4.6.7, Vitest, Playwright y electron-builder.

### Las reglas para quien toque el código

1. Toda escritura pasa por `ejecutar()`: guarda el cambio, su historial y su identificador, o no guarda nada. Las excepciones son el programador de avisos y los respaldos.
2. Las fechas solo se calculan en `src/dominio/fechas.ts`. Instantes en UTC sin milisegundos; días como `AAAA-MM-DD`.
3. Dinero en centavos enteros; porcentajes en puntos base (70 % = 7000).
4. El historial no se edita ni se borra.
5. Primero se guarda el aviso y después se llama a Windows.
6. La interfaz no toca archivos, base ni Node.
7. El identificador `mx.axiom.escritorio` no cambia nunca: rompería actualizaciones y avisos.
8. Ninguna conexión externa, telemetría ni dependencia nueva sin anotarla.
9. No se dice que una prueba pasó sin haberla ejecutado.

La versión completa está en `CLAUDE.md`. Más de 400 decisiones, cada una con su razón y cómo deshacerla, están en `ESTADO.md`.

---

## 10. Seguridad y respaldo

| Tema | Cómo es |
|---|---|
| **Base en uso** | `%APPDATA%\AXIOM\axiom.db`. **No va cifrada por AXIOM**: la protege el cifrado del disco y tu sesión de Windows |
| **Respaldos** | Cifrados con tu frase (AES-256-GCM). Se hacen solos en el primer uso del día, cuando ya elegiste carpeta y frase |
| **Tu frase** | 12 caracteres o más. **Si la pierdes junto con la PC, nadie puede abrir el respaldo** |
| **Restaurar** | Revisa el archivo primero y respalda lo actual antes de cambiar. Con la frase equivocada no toca nada |
| **Exportaciones** (CSV, JSON, PDF, Excel) | Salen **sin cifrar**. Son para compartir, no para recuperar |
| **Nunca se guarda** | CLABE, tarjetas, contraseñas, e.firma, identificaciones, facturas completas |

---

## 11. Lo probado y lo que falta

| Qué | Resultado |
|---|---|
| Pruebas de reglas y base | 710 de 710, en Linux y en Windows de GitHub |
| Recorridos con el programa abierto | 194 de 194, en Linux y en Windows de GitHub |
| Simulaciones al azar | 40 historias de 300 pasos, dos veces, sin fallas |
| Instalar, actualizar encima y desinstalar | Aprobado en Windows de GitHub, conserva los datos |
| Rapidez con 10,000 pendientes | Hoy se dibuja en 0.12 a 0.14 s, en la computadora de construcción |
| **Instalado en una PC real** | **No se ha hecho** |
| **Aviso de Windows visto por una persona** | **No se ha hecho** |
| **Piloto de 10 jornadas** | **No se ha hecho** |

**Los cinco riesgos que más pesan**

1. Que tu PC no muestre el aviso, o que el clic no abra la ficha. Solo se sabe probando.
2. Que Windows o la empresa bloqueen el instalador: no tiene firma digital y dirá «Editor desconocido».
3. Que se deje de usar, como la libreta y el Excel. Son 16 pantallas y conviene bajarlas a 10 o menos.
4. Perder la PC sin respaldo fuera de ella, o perder la frase.
5. Usar datos reales sin autorización escrita de la empresa.

---

## 12. Cómo se abre y se construye

**Solo para usarlo** no necesitas este código: baja el instalador de GitHub.

1. Entra a tu repositorio en GitHub, con tu sesión iniciada.
2. Pestaña **Actions** › **Instalador de Windows** › la corrida más reciente con palomita verde.
3. Abajo, en **Artifacts**, baja **AXIOM-instalador** y descomprímelo. El actual **caduca el 7 de enero de 2027**.
4. Ejecuta el `.exe`. Si Windows dice «Editor desconocido», es por la falta de firma.

**Para trabajar con el código** hace falta Node 24 o más nuevo. En la carpeta del proyecto:

| Comando | Para qué |
|---|---|
| `npm ci` | Instalar las herramientas. Es lo primero y solo una vez |
| `npm run demo` | Abrir AXIOM con datos ficticios |
| `npm run dev` | Abrir AXIOM desde el código |
| `npm run revisar` | Revisar tipos, reglas y compilación |
| `npm run recorridos` | Probar el programa abierto |
| `npm run simular` | Simular historias de uso al azar |
| `npm run instalador` | Generar el instalador, en Windows |

**Qué leer y en qué orden:** este archivo → `docs/GUIA-DE-USO.md` → `pruebas/manual-windows.md` → `docs/AUDITORIA-F10.md` → `ESTADO.md` si vas a cambiar algo.

---

## 13. Lo que sigue

```mermaid
flowchart LR
    A["1. Instalar<br/>en tu PC"] --> B["2. Ver el aviso<br/>de Windows"]
    B --> C["3. Pruebas a mano"]
    C --> D["4. Autorización<br/>para datos reales"]
    D --> E["5. Piloto<br/>10 jornadas"]
    E --> F{"¿Lo usaste<br/>9 de 10?"}
    F -->|"Sí"| G["Decidir F07 y F08"]
    F -->|"No"| H["Quitar pasos,<br/>no agregar"]
```

| Fase detenida | Lo que necesita de ti |
|---|---|
| **F07 · Asistente con IA** | Autorización escrita sobre qué datos pueden salir de la PC, y un límite de gasto mensual |
| **F08 · Conexiones** | Cuál conexión, quién la autorizó, con qué permisos, y un archivo de muestra del 360 con datos inventados. WhatsApp queda fuera |
| **F09 · Colaboración** | Nada por ahora: la recomendación es seguir individual y compartir informes |

---

## 14. Diez preguntas para seguir afinando

1. ¿Qué día vas a instalar AXIOM? Sin eso, todo lo demás es teoría.
2. ¿La PC es solo tuya o hay reglas de la empresa que puedan bloquear el instalador?
3. ¿Tienes por escrito qué datos de proveedores puedes guardar, y qué pasa con ellos si cambias de puesto?
4. ¿El disco de tu PC está cifrado (BitLocker)? La base que usas a diario depende de eso.
5. ¿En qué lugar, fuera de esa PC, vas a guardar los respaldos y la frase?
6. ¿El repositorio debe seguir público? El código no trae datos reales, pero cualquiera puede leer cómo trabajas.
7. De las 16 pantallas, ¿cuáles cinco usarías todos los días?
8. ¿Cuál fue tu porcentaje de compras a crédito en 2026? Sin ese dato, el 70 % no tiene punto de partida.
9. Si mañana se pierde tu PC, ¿podrías recuperar todo tú solo? ¿Cuándo haces el ensayo?
10. ¿Qué te haría dejar de usarlo en la primera semana? Eso es lo primero que hay que quitar.
