-- AXIOM · migracion 009 · F05: registro de tiempo y valoracion (apartados 13.4, 15.4 y 16.8)
-- El documento la llama «migracion 005»: los numeros 005 a 008 ya los usaron F03 y F04.
-- Solo agrega dos tablas nuevas. No toca ninguna tabla ni dato anterior.
-- Los indicadores del 15.3 no guardan nada: se calculan al abrirlos con lo que ya esta en la base.

-- ---------------------------------------------------------------------------
-- Registro de tiempo (13.4: fecha, inicio, fin, categoria, ficha). Un tramo de trabajo real.
-- inicio y fin son instantes UTC; fecha es el dia local en que empezo. Sin fin: el reloj sigue corriendo.
-- ---------------------------------------------------------------------------
CREATE TABLE registro_tiempo (
  id             TEXT PRIMARY KEY,
  espacio_id     TEXT NOT NULL REFERENCES espacio(id),
  version        INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  fecha          TEXT NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  inicio         TEXT NOT NULL,
  fin            TEXT,
  categoria      TEXT NOT NULL CHECK (categoria IN ('trabajo','reunion','imprevisto','otro')),
  ficha_id       TEXT REFERENCES ficha(id),
  nota           TEXT,
  -- 'reloj': se inicio y se detuvo en el momento. 'a_mano': se anoto despues, con sus horas escritas.
  origen         TEXT NOT NULL CHECK (origen IN ('reloj','a_mano')),
  anulado_en     TEXT,                              -- un tramo equivocado no se borra: se anula, con su motivo
  motivo_anulado TEXT,
  creado_en      TEXT NOT NULL,
  actualizado_en TEXT NOT NULL,
  CHECK (fin IS NULL OR fin > inicio),
  CHECK ((anulado_en IS NULL) = (motivo_anulado IS NULL)),
  CHECK (anulado_en IS NULL OR length(trim(motivo_anulado)) > 0),
  CHECK (anulado_en IS NULL OR fin IS NOT NULL)
) STRICT;
-- Un solo reloj corriendo a la vez.
CREATE UNIQUE INDEX ux_tiempo_en_curso ON registro_tiempo (espacio_id) WHERE fin IS NULL;
CREATE INDEX ix_tiempo_fecha ON registro_tiempo (espacio_id, fecha);
CREATE INDEX ix_tiempo_ficha ON registro_tiempo (ficha_id) WHERE ficha_id IS NOT NULL;

CREATE TRIGGER tg_tiempo_version BEFORE UPDATE ON registro_tiempo
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
CREATE TRIGGER tg_tiempo_fijo BEFORE UPDATE ON registro_tiempo
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.creado_en <> OLD.creado_en OR NEW.origen <> OLD.origen
BEGIN SELECT RAISE(ABORT, 'TIEMPO_FIJO'); END;
-- Lo anulado se queda como estaba: ni revive ni se corrige.
CREATE TRIGGER tg_tiempo_anulado BEFORE UPDATE ON registro_tiempo
WHEN OLD.anulado_en IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'TIEMPO_ANULADO'); END;
CREATE TRIGGER tg_tiempo_sin_borrado BEFORE DELETE ON registro_tiempo
BEGIN SELECT RAISE(ABORT, 'TIEMPO_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Valoracion (13.4: ficha, seis valores de 0 a 5, fecha). Sirve al puntaje ponderado opcional (15.4).
-- Un valor vacio es «todavia no lo califico»: con uno solo vacio la ficha queda «sin calificar».
-- ---------------------------------------------------------------------------
CREATE TABLE valoracion (
  ficha_id    TEXT PRIMARY KEY REFERENCES ficha(id),
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  impacto     INTEGER CHECK (impacto   IS NULL OR impacto   BETWEEN 0 AND 5),
  urgencia    INTEGER CHECK (urgencia  IS NULL OR urgencia  BETWEEN 0 AND 5),
  economico   INTEGER CHECK (economico IS NULL OR economico BETWEEN 0 AND 5),
  riesgo      INTEGER CHECK (riesgo    IS NULL OR riesgo    BETWEEN 0 AND 5),
  libera      INTEGER CHECK (libera    IS NULL OR libera    BETWEEN 0 AND 5),   -- dependencias que libera
  directivo   INTEGER CHECK (directivo IS NULL OR directivo BETWEEN 0 AND 5),   -- compromiso directivo
  valorada_en TEXT NOT NULL
) STRICT;
CREATE TRIGGER tg_valoracion_version BEFORE UPDATE ON valoracion
WHEN NEW.version <> OLD.version + 1 OR NEW.ficha_id <> OLD.ficha_id
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
CREATE TRIGGER tg_valoracion_sin_borrado BEFORE DELETE ON valoracion
BEGIN SELECT RAISE(ABORT, 'VALORACION_NO_SE_BORRA'); END;
