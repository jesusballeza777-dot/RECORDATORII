-- AXIOM · migracion 011 · F06 (auditoria): desde cuando se cuenta un objetivo
-- Hasta la 010 los meses de un objetivo se contaban desde el mes en que se creo en el programa. Un objetivo del año
-- siguiente creado en diciembre contaba un mes de mas, y su ritmo y su proyeccion salian bajos.
-- Agrega una columna opcional. No cambia ningun dato anterior: los objetivos que ya existen quedan sin inicio y se
-- siguen contando igual que antes (desde el dia en que se crearon), hasta que la persona les escriba uno.
-- El objetivo de credito no la usa: su periodo es su año, de enero a diciembre.

ALTER TABLE objetivo ADD COLUMN inicio TEXT
  CHECK (inicio IS NULL OR inicio GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]');
