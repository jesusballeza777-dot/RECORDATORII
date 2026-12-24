-- AXIOM · migracion 010 · F06: escenarios, curva planeada y cierre de año (apartados 13.4, 15.5 y 16.9)
-- El documento la llama «migracion 006»: los numeros 006 a 009 ya los usaron F03, F04 y F05.
-- Agrega dos tablas, una columna opcional y un indice. No cambia ningun dato anterior.
-- Los informes mensual y anual usan la tabla `informe` de la migracion 008, que ya los admite y ya impide cambiarlos.

-- ---------------------------------------------------------------------------
-- Escenario (13.4: nombre, supuestos, resultado, base usada). Un «¿que pasaria si…?» sobre un objetivo.
-- Guarda sus propios numeros: nunca escribe en el objetivo, sus lecturas, sus hitos ni las mediciones de credito.
-- base_usada es la foto de los datos reales con los que se calculo; corte, el instante en que se leyeron.
-- ---------------------------------------------------------------------------
CREATE TABLE escenario (
  id             TEXT PRIMARY KEY,
  espacio_id     TEXT NOT NULL REFERENCES espacio(id),
  version        INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  objetivo_id    TEXT NOT NULL REFERENCES objetivo(id),
  nombre         TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  supuestos      TEXT NOT NULL CHECK (json_valid(supuestos)),
  resultado      TEXT NOT NULL CHECK (json_valid(resultado)),
  base_usada     TEXT NOT NULL CHECK (json_valid(base_usada)),
  corte          TEXT NOT NULL,
  archivado_en   TEXT,                              -- un escenario no se borra: se archiva
  creado_en      TEXT NOT NULL,
  actualizado_en TEXT NOT NULL
) STRICT;
CREATE INDEX ix_escenario_objetivo ON escenario (objetivo_id) WHERE archivado_en IS NULL;

CREATE TRIGGER tg_escenario_version BEFORE UPDATE ON escenario
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
CREATE TRIGGER tg_escenario_fijo BEFORE UPDATE ON escenario
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.objetivo_id <> OLD.objetivo_id OR NEW.creado_en <> OLD.creado_en
BEGIN SELECT RAISE(ABORT, 'ESCENARIO_FIJO'); END;
CREATE TRIGGER tg_escenario_sin_borrado BEFORE DELETE ON escenario
BEGIN SELECT RAISE(ABORT, 'ESCENARIO_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Curva planeada de un objetivo (15.5, H06.1): como se reparte el camino a la meta entre los meses.
-- Una lista de pesos en puntos base, uno por mes, que suman 10000. Sin curva, el plan es parejo (linea recta).
-- Los objetivos por hitos no la usan: su curva sale de las fechas y los pesos de sus hitos.
-- ---------------------------------------------------------------------------
ALTER TABLE objetivo ADD COLUMN curva TEXT CHECK (curva IS NULL OR json_valid(curva));

-- ---------------------------------------------------------------------------
-- Cierre de año (H06.5). Un renglon por año cerrado, con el informe anual que se emitio al cerrarlo.
-- Cerrar un año no copia ni mueve ninguna ficha: las abiertas siguen siendo las mismas.
-- ---------------------------------------------------------------------------
CREATE TABLE cierre_anual (
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  anio       INTEGER NOT NULL CHECK (anio BETWEEN 2000 AND 2100),
  cerrado_en TEXT NOT NULL,
  informe_id TEXT NOT NULL REFERENCES informe(id),
  PRIMARY KEY (espacio_id, anio)
) STRICT;
CREATE TRIGGER tg_cierre_anual_sin_cambio BEFORE UPDATE ON cierre_anual
BEGIN SELECT RAISE(ABORT, 'CIERRE_ANUAL_INMUTABLE'); END;
CREATE TRIGGER tg_cierre_anual_sin_borrado BEFORE DELETE ON cierre_anual
BEGIN SELECT RAISE(ABORT, 'CIERRE_ANUAL_INMUTABLE'); END;

-- ---------------------------------------------------------------------------
-- Los avisos de una ficha se buscan seguido (detalle, «Sin control») y los avisos nunca se borran:
-- con este indice no hay que recorrerlos todos (auditoria de F05, decision L329).
-- ---------------------------------------------------------------------------
CREATE INDEX ix_aviso_ficha ON aviso (ficha_id);
