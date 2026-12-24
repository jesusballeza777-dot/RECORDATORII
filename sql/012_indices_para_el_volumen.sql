-- F10 · H10.3 Rendimiento con 10,000 fichas y 100,000 eventos.
-- Cinco índices. No cambian ningún dato ni ninguna regla: solo hacen que la base encuentre directo lo que antes buscaba
-- leyendo una tabla completa. Con pocos datos no se notaba; con 10,000 fichas, guardar cualquier cosa tardaba diez
-- veces más que al principio y seguía creciendo.

-- 1. Cada renglón del historial apunta a la operación que lo creó, y ese enlace se comprueba al final de la transacción
--    (es diferido: el evento se escribe antes que su operación). Para comprobarlo la base buscaba en TODO el historial
--    los eventos de esa operación. Era la causa principal: afectaba a todas las órdenes por igual.
CREATE INDEX ix_evento_operacion ON evento (operacion_id);

-- 2. Contar o listar las evidencias de un pendiente leía todas las evidencias de todos los pendientes.
CREATE INDEX ix_evidencia_ficha ON evidencia (ficha_id);

-- 3. Los pendientes abiertos son pocos; los cerrados se acumulan con los años. Este índice guarda solo los abiertos,
--    para que vigilar límites y revisiones no tenga que pasar por los miles que ya se cerraron.
CREATE INDEX ix_ficha_abierta ON ficha (espacio_id, limite_vigente) WHERE estado NOT IN ('completada', 'cancelada');

-- 4. «Lo que hiciste hoy» (en Hoy y en la burbuja) y las cuentas diarias del piloto preguntan por los renglones del
--    historial de un día. Sin este índice leían el historial completo cada vez que se abría Hoy.
CREATE INDEX ix_evento_fecha ON evento (ocurrido_en);

-- 5. La agenda suma, para cada pendiente del día, el tiempo que ya tiene apartado en otros días. Sin este índice
--    repasaba todos los bloques de todos los días por cada pendiente.
CREATE INDEX ix_bloque_ficha ON bloque (ficha_id);
