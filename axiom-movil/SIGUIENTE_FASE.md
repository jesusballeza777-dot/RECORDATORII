# Instrucción para continuar con Claude Code o Codex

> **Nota del 27-dic-2026.** Este archivo es la instrucción original que acompañó al piloto 0.1.0 y se conserva tal cual. Los puntos 1 a 6 ya se trabajaron en la versión 0.2.0 (salvo compilar en Android y separar revisión, promesa y límite). El punto 7 y la matriz para el dispositivo siguen **pendientes**: nadie ha probado en un teléfono real. El estado vigente y el siguiente paso están en [ESTADO_MOVIL.md](ESTADO_MOVIL.md).

Trabaja exclusivamente en AXIOM Personal, una aplicación móvil para Android y posteriormente iOS. Lee README.md, motor.ts, App.tsx, dominio y pruebas. Conserva la aplicación de Windows y sus migraciones intactas. El piloto usa datos ficticios. No conectes cuentas, no publiques binarios ni subas datos de la empresa.

## Objetivo de la siguiente entrega

Entregar una aplicación Android de prueba que permita capturar, corregir, reprogramar, cancelar y recuperar pendientes sin perder información, incluso cuando se deniegan permisos. Prioriza el flujo diario sobre integrar nuevos servicios. Conserva la frase “Agrega a mis pendientes de hoy llamar a mamá” como prueba central.

1. Reproduce los 36 casos actuales y revisa versión del SDK, compatibilidad de módulos y permisos del manifiesto final combinado. Compila en Android y registra el resultado real. Conserva package-lock.json y documenta si debes cambiar alguna dependencia.
2. Extrae el almacenamiento y los adaptadores de voz, calendario y avisos. Divide los componentes por pantalla. Mantén una sola función transaccional de escritura, con identificador de orden y comprobación de versión. Prueba caída entre escritura y confirmación. Evita que un segundo toque produzca otra operación.
3. Agrega migraciones incrementales a la base personal. Distingue día planeado, instante de recordatorio, revisión, promesa y límite original. Introduce edición de título y fecha, cancelación con motivo y reapertura con acción. Un cambio de plan nunca cambia un límite. Conserva datos al actualizar.
4. Implementa una cola persistente de avisos. Usa identificador estable por ficha y versión. Al arrancar, volver al frente o detectar un cambio de zona, contrasta la cola con el sistema. Retira los obsoletos, reintenta fallos de forma segura y muestra permisos bloqueados. Al pulsar una alerta abre la ficha correcta, incluso con la aplicación cerrada. Verla no equivale a resolverla.
5. Añade a la captura una opción para exigir vista previa siempre. En voz directa guarda solo órdenes claras y reversibles. Al cruzar medianoche usa el instante de inicio de la instrucción y pide confirmar si cambió el día antes de guardar. Conserva un borrador corregible si falla el reconocimiento. No guardes audio.
6. Presenta Historial de lecturas, corrige por nueva versión e incluye un botón para registrar un incremento independiente. Prueba que dos reintentos de “leí 10 páginas más” sumen 10, no 20. Distingue la lectura total “llevo 120”. Las tareas cerradas no inventan mediciones.
7. Valida con la matriz siguiente en un teléfono real de prueba. Registra cada caso como aprobado, fallido o no ejecutado, con evidencia no sensible. Entrega código, informe de resultados, pasos de instalación y artefacto local de depuración si hay SDK y herramientas disponibles.

## Matriz mínima para el dispositivo

| Caso | Resultado esperado |
|---|---|
| Sin red y con modelo local disponible | Una frase sencilla se guarda en Hoy una vez. |
| Sin modelo o con micrófono denegado | El teclado conserva el borrador. No se envía audio a la nube. |
| Transcripción parcial y dos resultados finales iguales | Una única alta por sesión de captura. |
| Mañana a las seis | Aclaración de mañana o tarde. |
| Hoy sin hora, a las 23:59 | Día local correcto sin alarma automática. |
| Aviso sin permiso | Se conserva la tarea y se informa del problema. |
| Reprogramación o cierre antes del aviso | Se retira la alarma anterior y se verifica el estado. |
| Arranque en frío, reinicio y modo de ahorro | Registrar retraso observado y comprobar que no se duplica. |
| Eventos 18:00 a 19:00 y 18:30 a 19:30 | 90 minutos ocupados. El primer hueco posterior empieza a las 19:30. |
| Dos calendarios, evento cancelado y uno de día completo | Respetar alcance, disponibilidad y zona. |
| Desconectar calendario | Desaparece su información y se conservan las fichas propias. |
| 120 de 240, tarea terminada y corrección a 110 | 50 %, 50 % y 45 % truncado. Se retira el trofeo del 50 %. |
| Texto grande y lector de pantalla | Objetivos, controles, porcentaje y estado accesibles sin depender del color. |
| Restaurar en otro dispositivo | Comparar identificadores, relaciones y lecturas. No restaurar avisos dos veces. |

## Evolución posterior

- Proteger base y respaldo con componentes mantenidos, llaves del dispositivo y una ruta de recuperación verificada antes de guardar datos sensibles.
- Añadir áreas personales configurables, hábitos por días objetivo, hitos ponderados, próxima acción por meta y revisión semanal. Mantener la carga laboral fuera del progreso personal.
- Priorizar la recomendación local “tengo 20 minutos”. Recortar a ventanas permitidas, unir intervalos solapados, restar traslados y excluir tareas en espera. Entre tareas que caben, ordenar primero límites próximos, luego metas sin sesión reciente. Explicar la elección y proponer un máximo de dos alternativas. Nunca cambiar horarios sin aceptación.
- Integrar primero la recepción explícita de texto compartido. El texto recibido es contenido de borrador, nunca una instrucción de sistema. Usar integraciones directas solo para cubrir carencias comprobadas.
