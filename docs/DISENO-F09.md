# F09 · Colaboración: diseño para decidir

Fecha: 24 de diciembre de 2026. Esta fase está **en reserva**. El documento pide solo esto: un diseño corto para decidir si vale la pena. **No se escribió código ni se compartió la base.**

## En una mirada

| | |
|---|---|
| La pregunta | ¿Conviene que otra persona entre a AXIOM? |
| Lo que hoy es cierto | Solo Francisco lo usa (decisión D03 del documento). AXIOM guarda todo en un archivo dentro de su PC |
| Mi recomendación | **Seguir individual** y compartir con informes en PDF y Excel, que ya existen. Activar F09 solo si alguien más necesita **cambiar** datos, no solo verlos |
| Lo que nunca se hace | Poner la base en OneDrive o en una carpeta de red para «compartirla». Dos programas escribiendo el mismo archivo lo pueden dañar |
| Lo que falta para decidir | Tus respuestas a las diez preguntas del final |

```mermaid
flowchart TD
    P{"¿Alguien más necesita<br/>entrar a AXIOM?"}
    P -- "No, o solo quiere<br/>ver resultados" --> A["A · Seguir individual<br/>con informes PDF y Excel"]
    P -- "Sí, y debe ver<br/>datos al día" --> Q{"¿El 360 puede<br/>mostrarlos?"}
    Q -- "Sí" --> B["B · Pedir la función<br/>en el 360"]
    Q -- "No" --> R{"¿Debe también<br/>cambiar datos?"}
    R -- "No" --> A
    R -- "Sí" --> C["C · Servidor propio<br/>para AXIOM"]
```

## Los tres caminos

| | A · Seguir individual con exportaciones | B · Agregar la función al 360 | C · Un servidor para AXIOM |
|---|---|---|---|
| **Qué es** | AXIOM sigue en una PC. Lo que otros necesitan ver sale en informes (PDF, Excel) que tú mandas | Lo que otros necesitan ver o hacer vive en el sistema de la empresa | Los datos pasan de tu PC a un servidor; cada persona entra con su cuenta |
| **Privacidad** | La más alta: nada sale de tu PC salvo el archivo que tú eliges mandar. Un informe exportado ya no está cifrado | La que tenga el 360. Los datos quedarían bajo sus reglas y permisos | Hay que diseñarla: cuentas, permisos por persona, cifrado al viajar y en el servidor, y quién puede ver qué |
| **Costo** | Ninguno nuevo | **Por verificar** con sistemas: si se puede, cuánto tardan y si cobran | **Por verificar**: servidor, dominio, certificados, respaldo y horas de construcción. Es un costo mensual que no termina |
| **Quién lo mantiene** | Tú, como hoy | El área de sistemas | Alguien con nombre y apellido: actualizaciones, respaldos y accesos. Hoy no existe esa persona |
| **Riesgos** | Un informe mandado puede quedar viejo (por eso dice su fecha de corte y «Vigente al…»). Quien lo recibe no puede corregir nada | No sé qué puede hacer el 360: **no invento sus funciones**. Depende de tiempos que no controlas | El más alto: si el servidor falla, nadie trabaja; dos personas cambiando lo mismo; una cuenta robada expone todo |
| **Qué cambia en el programa** | Nada. Quizá un informe más a la medida de quien lo recibe | Nada dentro de AXIOM. Quizá exportar en el formato que pida el 360 (eso es F08) | Casi todo lo de abajo de la pantalla (ver la tabla siguiente) |

## Qué cambiaría en AXIOM con un servidor (camino C)

| Parte | Hoy | Con servidor |
|---|---|---|
| Dónde viven los datos | Un archivo en tu PC | Una base en un servidor, con respaldo propio |
| Quién escribe | Una sola puerta (`ejecutar`) en tu PC | La misma puerta, pero en el servidor y revisando permisos en cada orden |
| Quién hizo cada cambio | El historial solo conoce a «francisco», «reloj» y «sistema» | Cada renglón del historial debe decir qué persona fue. Es un cambio a la base |
| Cuentas y roles | No hay | Entrar con contraseña, recuperar acceso, dar y quitar permisos |
| Dos personas a la vez | No puede pasar | Ya existe el aviso «cambió mientras la editabas»; habría que probarlo de verdad entre dos PC |
| Avisos en la PC | Los calcula tu programa | Cada PC calcula los suyos, pero con datos que cambian otros |
| Sin internet | Funciona siempre | O no funciona, o hay que construir trabajo sin conexión, que es lo más difícil de todo |
| Respaldo y restauración | Tu frase y tu archivo | Del servidor, con otro responsable |
| Lo que se conserva | — | Las reglas, las cuentas, las pantallas y todas las pruebas de la lógica |

No es «agregar usuarios»: es **otro programa** con las mismas reglas. El documento lo dice así: «Cambia la arquitectura».

## Recomendación

1. **Hoy: camino A.** Cumple D03, no cuesta, no arriesga la base y ya está construido (informes con corte, PDF y Excel).
2. **Si alguien solo necesita ver:** primero preguntar a sistemas si el 360 puede mostrarlo (camino B). Si no puede, seguir con informes.
3. **Camino C solo si se cumplen las tres:** otra persona debe **cambiar** datos todas las semanas; hay quien pague y mantenga el servidor; y la empresa autoriza por escrito dónde viven los datos. Antes de empezar se escribe un diseño nuevo con costo, responsable y autorización, como pide el documento.

## Diez preguntas para ti

1. ¿Quién más necesitaría entrar? (Puesto, no hace falta el nombre.)
2. ¿Qué tendría que **ver** esa persona: tus pendientes, los proveedores, el crédito, los informes?
3. ¿Tendría que **cambiar** algo, o le basta con verlo?
4. ¿Cada cuánto lo necesitaría: al momento, una vez por semana o una vez al mes?
5. ¿Hoy cómo se entera esa persona de tu avance: por correo, en una junta, por WhatsApp?
6. Si recibiera el informe mensual en PDF, ¿qué le faltaría?
7. ¿Hay algo en AXIOM que esa persona **no** debería ver?
8. ¿El 360 ya muestra algo de esto a tu jefe o a otras áreas? ¿A quién de sistemas se le puede preguntar qué más puede mostrar?
9. Si hiciera falta un servidor, ¿quién en la empresa podría hacerse cargo de mantenerlo y de pagarlo?
10. Si te vas de vacaciones o cambias de puesto, ¿quién debería poder abrir tu AXIOM, y con qué permiso de la empresa?
