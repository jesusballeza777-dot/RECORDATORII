-- 006_avance_de_cierre.sql · Fase F03 · H03.7 Cierre del día
-- El apartado 11.9 pide que «salir antes conserve el avance» del cierre. La especificación (21.3) solo trae la
-- tabla de la foto final (cierre_diario); esta guarda, mientras el día no se cierra, la decisión elegida para
-- cada ficha. Al terminar el cierre se aplican todas juntas y estas filas se borran. No es historial.
-- Una migración publicada no se edita.

CREATE TABLE cierre_avance (
  espacio_id  TEXT NOT NULL REFERENCES espacio(id),
  fecha       TEXT NOT NULL,                 -- AAAA-MM-DD, el día que se está cerrando
  ficha_id    TEXT NOT NULL REFERENCES ficha(id),
  decision    TEXT NOT NULL CHECK (decision IN ('completar','reprogramar','delegar','cancelar','dejar')),
  datos       TEXT NOT NULL,                 -- JSON con lo que la decisión necesita (día nuevo, persona, motivo)
  guardado_en TEXT NOT NULL,
  PRIMARY KEY (espacio_id, fecha, ficha_id)
) STRICT;
