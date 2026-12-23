-- 007_primera_vez_del_aviso.sql · Fase F03 · H03.10 Preparar el piloto
-- El piloto (16.6) mide «seguimientos omitidos teniendo aviso». Para saber en qué jornada salió un aviso hace falta
-- la PRIMERA vez que se mostró: mostrado_en guarda la última (cambia cuando un aviso pospuesto vuelve a salir).
-- Sin esta columna, posponer un aviso al día siguiente borraba la omisión del día anterior.
-- Una migración publicada no se edita.

ALTER TABLE aviso ADD COLUMN primera_vez_en TEXT;   -- UTC. Se escribe una sola vez, al mostrarse por primera vez.

-- Lo que ya se había mostrado: lo más cercano que se conoce es su última vez.
UPDATE aviso SET primera_vez_en = mostrado_en WHERE mostrado_en IS NOT NULL;
