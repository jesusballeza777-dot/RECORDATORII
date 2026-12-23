# AXIOM
Programa de escritorio para Windows. Un solo usuario. Seguimiento de pendientes y proveedores con
avisos en la PC.
Especificación completa: docs/AXIOM.pdf. Avance real: ESTADO.md. Lee ambos antes de trabajar.

## Reglas que no se rompen
- Una fase por sesión. Detente en su puerta de salida.
- Toda escritura pasa por ejecutar(). Nunca un INSERT o UPDATE fuera de src/principal/operaciones, del
programador o de los respaldos.
- El dominio no importa Electron, la base ni React. Recibe la hora como parámetro.
- Fechas solo con dominio/fechas.ts. Instantes en UTC sin milisegundos. Días como AAAA-MM-DD.
- Dinero en centavos enteros. Porcentajes en puntos base.
- El historial no se edita ni se borra. El límite original no cambia.
- Primero se guarda el aviso, después se llama a Windows.
- La interfaz no accede a archivos, base ni Node.
- Una migración publicada no se edita.
- appId es mx.axiom.escritorio y no cambia.

## Prohibido
- Datos reales, credenciales, telemetría, conexiones externas o dependencias nuevas sin anotarlas.
- Enviar mensajes, ejecutar pagos o autorizar compras.
- Inventar funciones del sistema 360.
- Decir que una prueba pasó sin haberla ejecutado.

## Estilo
- Nombres de negocio en español sin acentos. TypeScript estricto, sin any en código nuevo.
- Textos visibles en src/interfaz/textos.ts, en español de México, cortos y sin códigos.
- Pruebas con el identificador en el nombre: "T10 límite exacto".

## Antes de cerrar una historia
npm run revisar, punto de Git y ESTADO.md actualizado.
