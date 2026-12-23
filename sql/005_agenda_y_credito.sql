-- 005_agenda_y_credito.sql · Fase F03
-- Es la migración que la especificación llama 003_agenda_y_credito.sql (apartado 21.3).
-- Aquí lleva el número 005 porque 003 y 004 ya son las notas. Una migración publicada no se edita.

ALTER TABLE ficha ADD COLUMN tarea360_tipo TEXT CHECK (tarea360_tipo IN
  ('alta_proveedor','autorizar_compra','programar_pago'));
ALTER TABLE ficha ADD COLUMN tarea360_folio TEXT;
ALTER TABLE ficha ADD COLUMN tarea360_fecha TEXT;
ALTER TABLE ficha ADD COLUMN pronto_pago_vence TEXT;       -- AAAA-MM-DD

CREATE TABLE serie (
  id            TEXT PRIMARY KEY,
  espacio_id    TEXT NOT NULL REFERENCES espacio(id),
  titulo        TEXT NOT NULL,
  frecuencia    TEXT NOT NULL CHECK (frecuencia IN ('diaria','semanal','mensual')),
  dias_semana   TEXT,                    -- JSON [1..7], lunes = 1
  dia_mes       INTEGER CHECK (dia_mes BETWEEN 1 AND 31),
  inicia        TEXT NOT NULL,
  termina       TEXT,
  inhabil       TEXT NOT NULL DEFAULT 'respetar' CHECK (inhabil IN ('respetar','anterior','siguiente')),
  activa        INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0,1)),
  CHECK (frecuencia <> 'mensual' OR dia_mes IS NOT NULL),
  CHECK (frecuencia <> 'semanal' OR dias_semana IS NOT NULL)
) STRICT;

CREATE TABLE serie_ocurrencia (
  serie_id TEXT NOT NULL REFERENCES serie(id),
  fecha    TEXT NOT NULL,
  ficha_id TEXT NOT NULL REFERENCES ficha(id),
  PRIMARY KEY (serie_id, fecha)          -- impide duplicar la ocurrencia
) STRICT;

CREATE TABLE dia_inhabil (
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  fecha      TEXT NOT NULL,
  nombre     TEXT NOT NULL,
  PRIMARY KEY (espacio_id, fecha)
) STRICT;

CREATE TABLE bloque (
  id         TEXT PRIMARY KEY,
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  fecha      TEXT NOT NULL,
  inicio_min INTEGER NOT NULL CHECK (inicio_min BETWEEN 0 AND 1439),
  fin_min    INTEGER NOT NULL CHECK (fin_min BETWEEN 1 AND 1440),
  tipo       TEXT NOT NULL CHECK (tipo IN ('trabajo','reunion','ocupado')),
  ficha_id   TEXT REFERENCES ficha(id),
  titulo     TEXT,
  CHECK (fin_min > inicio_min)
) STRICT;

CREATE TABLE prioridad_dia (
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  fecha      TEXT NOT NULL,
  orden      INTEGER NOT NULL CHECK (orden BETWEEN 1 AND 3),
  ficha_id   TEXT NOT NULL REFERENCES ficha(id),
  PRIMARY KEY (espacio_id, fecha, orden),
  UNIQUE (espacio_id, fecha, ficha_id)
) STRICT;

CREATE TABLE cierre_diario (
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  fecha      TEXT NOT NULL,
  foto       TEXT NOT NULL,              -- JSON con el estado al cerrar
  cerrado_en TEXT NOT NULL,
  PRIMARY KEY (espacio_id, fecha)
) STRICT;

CREATE TABLE meta_credito (
  espacio_id        TEXT NOT NULL REFERENCES espacio(id),
  anio              INTEGER NOT NULL,
  objetivo_pb       INTEGER NOT NULL CHECK (objetivo_pb BETWEEN 1 AND 10000), -- 7000 = 70%
  estimado_centavos INTEGER CHECK (estimado_centavos > 0),
  PRIMARY KEY (espacio_id, anio)
) STRICT;

CREATE TABLE medicion_credito (
  espacio_id       TEXT NOT NULL REFERENCES espacio(id),
  mes              TEXT NOT NULL CHECK (mes GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  version          INTEGER NOT NULL,
  total_centavos   INTEGER NOT NULL CHECK (total_centavos >= 0),
  credito_centavos INTEGER NOT NULL CHECK (credito_centavos >= 0),
  fuente           TEXT NOT NULL,
  registrada_en    TEXT NOT NULL,
  PRIMARY KEY (espacio_id, mes, version),
  CHECK (credito_centavos <= total_centavos)
) STRICT;

-- ---------------------------------------------------------------------------
-- Extensiones propias de AXIOM (no vienen en el apartado 21.3)
-- ---------------------------------------------------------------------------

-- Para leer rápido la agenda de un día, las rutinas de una ficha y lo ligado al 360.
CREATE INDEX ix_bloque_fecha            ON bloque (espacio_id, fecha, inicio_min);
CREATE INDEX ix_serie_ocurrencia_ficha  ON serie_ocurrencia (ficha_id);
CREATE INDEX ix_ficha_360               ON ficha (espacio_id, tarea360_tipo) WHERE tarea360_tipo IS NOT NULL;

-- Corregir un mes crea otra versión (20.5): una medición guardada no se cambia ni se borra.
CREATE TRIGGER tg_medicion_sin_cambio BEFORE UPDATE ON medicion_credito
BEGIN SELECT RAISE(ABORT, 'MEDICION_INMUTABLE'); END;
CREATE TRIGGER tg_medicion_sin_borrado BEFORE DELETE ON medicion_credito
BEGIN SELECT RAISE(ABORT, 'MEDICION_INMUTABLE'); END;

-- Los días inhábiles que F01 guardaba dentro de la configuración de la jornada pasan a su tabla
-- (sin nombre: Francisco puede ponérselo después). La configuración conserva lo demás.
INSERT OR IGNORE INTO dia_inhabil (espacio_id, fecha, nombre)
SELECT c.espacio_id, j.value, ''
FROM configuracion c, json_each(CASE WHEN json_valid(c.valor) THEN c.valor ELSE '{}' END, '$.inhabiles') j
WHERE c.clave = 'jornada' AND j.type = 'text'
  AND j.value GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]';

UPDATE configuracion SET valor = json_set(valor, '$.inhabiles', json('[]'))
WHERE clave = 'jornada' AND json_valid(valor) AND json_type(valor, '$.inhabiles') = 'array';
