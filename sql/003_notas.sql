-- 003_notas.sql · Notas rapidas ("post-it")
-- No viene en la especificacion: la pidio Francisco el 2026-12-23 (ESTADO.md, decision L93).
-- Una nota no es un pendiente: no vence, no avisa. Se puede fijar, ligar a una ficha o convertir en pendiente.
-- Nunca se borra: se archiva. Cada cambio queda en la tabla evento.

CREATE TABLE nota (
  id TEXT PRIMARY KEY,
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  version INTEGER NOT NULL DEFAULT 1,
  texto TEXT NOT NULL CHECK (length(trim(texto)) > 0),
  color TEXT NOT NULL DEFAULT 'amarillo' CHECK (color IN ('amarillo','azul','verde','rosa','morado','gris')),
  fijada INTEGER NOT NULL DEFAULT 0 CHECK (fijada IN (0,1)),
  ficha_id TEXT REFERENCES ficha(id),
  creada_en TEXT NOT NULL,
  actualizada_en TEXT NOT NULL,
  archivada_en TEXT
) STRICT;

CREATE INDEX nota_por_espacio ON nota (espacio_id, archivada_en);
CREATE INDEX nota_por_ficha ON nota (ficha_id) WHERE ficha_id IS NOT NULL;
