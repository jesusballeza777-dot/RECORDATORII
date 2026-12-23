-- AXIOM · migracion 008 · F04: plan, proyectos, decisiones e informes (apartados 13.4 y 16.7, historia H04.1)
-- El documento la llama «migracion 004»: los numeros 004 a 007 ya los usaron las extensiones de F02 y F03.
-- Solo agrega tablas nuevas. No toca ninguna tabla ni dato anterior.
-- Unidades: los porcentajes van en puntos base, el dinero en centavos y las cantidades en enteros.

-- ---------------------------------------------------------------------------
-- Objetivo: una meta del año con su indicador (13.4: nombre, razon, indicador, unidad, base, meta, corte, fuente)
-- ---------------------------------------------------------------------------
CREATE TABLE objetivo (
  id             TEXT PRIMARY KEY,
  espacio_id     TEXT NOT NULL REFERENCES espacio(id),
  version        INTEGER NOT NULL DEFAULT 1,
  nombre         TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  nombre_norm    TEXT NOT NULL,                    -- sin acentos ni mayusculas: para no repetir nombres
  razon          TEXT,                             -- para que sirve
  indicador      TEXT NOT NULL CHECK (length(trim(indicador)) > 0),   -- que se mide, en palabras
  unidad         TEXT NOT NULL CHECK (unidad IN ('porcentaje','cantidad','dinero')),
  -- De donde sale el numero: 'credito' lo toma de las mediciones de F03, 'hitos' de los hitos aceptados, 'manual' de lecturas.
  fuente         TEXT NOT NULL CHECK (fuente IN ('credito','hitos','manual')),
  fuente_nota    TEXT,                             -- de donde lo saca Francisco (un reporte, una hoja...)
  base           INTEGER CHECK (base IS NULL OR base >= 0),           -- punto de partida
  meta           INTEGER CHECK (meta IS NULL OR meta >= 0),           -- a donde hay que llegar
  anio           INTEGER CHECK (anio IS NULL OR anio BETWEEN 2000 AND 2100),
  corte          TEXT NOT NULL CHECK (corte GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  archivado_en   TEXT,
  creado_en      TEXT NOT NULL,
  actualizado_en TEXT NOT NULL,
  -- El de credito no guarda su meta: vive en «Credito» (una sola fuente de verdad). Los demas si.
  CHECK (fuente = 'credito' OR meta IS NOT NULL),
  CHECK (fuente <> 'credito' OR (unidad = 'porcentaje' AND anio IS NOT NULL AND meta IS NULL)),
  CHECK (fuente <> 'hitos' OR (unidad = 'porcentaje' AND base = 0 AND meta = 10000)),
  CHECK (fuente <> 'manual' OR (base IS NOT NULL AND meta <> base))
) STRICT;
CREATE UNIQUE INDEX ux_objetivo_nombre  ON objetivo (espacio_id, nombre_norm) WHERE archivado_en IS NULL;
CREATE UNIQUE INDEX ux_objetivo_credito ON objetivo (espacio_id, anio) WHERE fuente = 'credito' AND archivado_en IS NULL;

CREATE TRIGGER tg_objetivo_version BEFORE UPDATE ON objetivo
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
CREATE TRIGGER tg_objetivo_fijo BEFORE UPDATE ON objetivo
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.fuente <> OLD.fuente OR NEW.unidad <> OLD.unidad OR NEW.creado_en <> OLD.creado_en
BEGIN SELECT RAISE(ABORT, 'OBJETIVO_FIJO'); END;
CREATE TRIGGER tg_objetivo_sin_borrado BEFORE DELETE ON objetivo
BEGIN SELECT RAISE(ABORT, 'OBJETIVO_NO_SE_BORRA'); END;

-- Lecturas de un objetivo «manual»: el valor del indicador en una fecha. Corregir agrega otra lectura; ninguna se cambia.
CREATE TABLE lectura_objetivo (
  objetivo_id   TEXT NOT NULL REFERENCES objetivo(id),
  numero        INTEGER NOT NULL CHECK (numero >= 1),
  fecha         TEXT NOT NULL CHECK (fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  valor         INTEGER NOT NULL CHECK (valor >= 0),
  nota          TEXT,
  registrada_en TEXT NOT NULL,
  PRIMARY KEY (objetivo_id, numero)
) STRICT;
CREATE INDEX ix_lectura_fecha ON lectura_objetivo (objetivo_id, fecha, numero);
CREATE TRIGGER tg_lectura_sin_cambio BEFORE UPDATE ON lectura_objetivo
BEGIN SELECT RAISE(ABORT, 'LECTURA_INMUTABLE'); END;
CREATE TRIGGER tg_lectura_sin_borrado BEFORE DELETE ON lectura_objetivo
BEGIN SELECT RAISE(ABORT, 'LECTURA_INMUTABLE'); END;

-- ---------------------------------------------------------------------------
-- Hito: un paso del objetivo con su peso (13.4: objetivo, nombre, fecha, peso en puntos base, aceptado en)
-- Los pesos de los hitos vigentes de un objetivo suman 10000: lo exige la operacion, que guarda el juego completo.
-- ---------------------------------------------------------------------------
CREATE TABLE hito (
  id            TEXT PRIMARY KEY,
  objetivo_id   TEXT NOT NULL REFERENCES objetivo(id),
  nombre        TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  fecha         TEXT CHECK (fecha IS NULL OR fecha GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  peso_pb       INTEGER NOT NULL CHECK (peso_pb BETWEEN 1 AND 10000),
  orden         INTEGER NOT NULL,
  aceptado_en   TEXT,
  aceptado_nota TEXT,
  quitado_en    TEXT,
  creado_en     TEXT NOT NULL,
  -- Un hito aceptado no se quita: primero se le retira la aceptacion, con motivo.
  CHECK (quitado_en IS NULL OR aceptado_en IS NULL)
) STRICT;
CREATE INDEX ix_hito_objetivo ON hito (objetivo_id, orden) WHERE quitado_en IS NULL;
CREATE TRIGGER tg_hito_fijo BEFORE UPDATE ON hito
WHEN NEW.objetivo_id <> OLD.objetivo_id OR NEW.creado_en <> OLD.creado_en OR (OLD.quitado_en IS NOT NULL AND NEW.quitado_en IS NOT OLD.quitado_en)
BEGIN SELECT RAISE(ABORT, 'HITO_FIJO'); END;
CREATE TRIGGER tg_hito_sin_borrado BEFORE DELETE ON hito
BEGIN SELECT RAISE(ABORT, 'HITO_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Proyecto: trabajo agrupado con un fin (13.4: nombre, alcance, resultado, inicio, fin, situacion)
-- ---------------------------------------------------------------------------
CREATE TABLE proyecto (
  id             TEXT PRIMARY KEY,
  espacio_id     TEXT NOT NULL REFERENCES espacio(id),
  version        INTEGER NOT NULL DEFAULT 1,
  nombre         TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  nombre_norm    TEXT NOT NULL,
  alcance        TEXT,                             -- que incluye y que no
  resultado      TEXT,                             -- que debe quedar cuando termine
  inicio         TEXT CHECK (inicio IS NULL OR inicio GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  fin            TEXT CHECK (fin IS NULL OR fin GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  situacion      TEXT NOT NULL DEFAULT 'activo' CHECK (situacion IN ('activo','en_pausa','terminado','cancelado')),
  motivo         TEXT,                             -- por que se pauso o se cancelo
  cerrado_en     TEXT,
  objetivo_id    TEXT REFERENCES objetivo(id),     -- a que objetivo sirve (opcional)
  creado_en      TEXT NOT NULL,
  actualizado_en TEXT NOT NULL,
  CHECK (inicio IS NULL OR fin IS NULL OR fin >= inicio),
  CHECK (situacion NOT IN ('en_pausa','cancelado') OR (motivo IS NOT NULL AND length(trim(motivo)) > 0)),
  CHECK ((situacion IN ('terminado','cancelado')) = (cerrado_en IS NOT NULL))
) STRICT;
CREATE UNIQUE INDEX ux_proyecto_nombre ON proyecto (espacio_id, nombre_norm) WHERE situacion IN ('activo','en_pausa');
CREATE INDEX ix_proyecto_objetivo ON proyecto (objetivo_id) WHERE objetivo_id IS NOT NULL;
CREATE TRIGGER tg_proyecto_version BEFORE UPDATE ON proyecto
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
CREATE TRIGGER tg_proyecto_fijo BEFORE UPDATE ON proyecto
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.creado_en <> OLD.creado_en
BEGIN SELECT RAISE(ABORT, 'PROYECTO_FIJO'); END;
CREATE TRIGGER tg_proyecto_sin_borrado BEFORE DELETE ON proyecto
BEGIN SELECT RAISE(ABORT, 'PROYECTO_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Vinculo: una ficha puede servir a un objetivo, a un hito o a un proyecto (a varios a la vez).
-- Quitar un vinculo no lo borra: le pone fecha. Al contar, una ficha con varios vinculos cuenta una sola vez (H04.4).
-- ---------------------------------------------------------------------------
CREATE TABLE vinculo_plan (
  id          TEXT PRIMARY KEY,
  espacio_id  TEXT NOT NULL REFERENCES espacio(id),
  ficha_id    TEXT NOT NULL REFERENCES ficha(id),
  objetivo_id TEXT REFERENCES objetivo(id),
  hito_id     TEXT REFERENCES hito(id),
  proyecto_id TEXT REFERENCES proyecto(id),
  creado_en   TEXT NOT NULL,
  quitado_en  TEXT,
  CHECK ((objetivo_id IS NOT NULL) + (hito_id IS NOT NULL) + (proyecto_id IS NOT NULL) = 1)
) STRICT;
CREATE UNIQUE INDEX ux_vinculo_objetivo ON vinculo_plan (ficha_id, objetivo_id) WHERE quitado_en IS NULL AND objetivo_id IS NOT NULL;
CREATE UNIQUE INDEX ux_vinculo_hito     ON vinculo_plan (ficha_id, hito_id)     WHERE quitado_en IS NULL AND hito_id IS NOT NULL;
CREATE UNIQUE INDEX ux_vinculo_proyecto ON vinculo_plan (ficha_id, proyecto_id) WHERE quitado_en IS NULL AND proyecto_id IS NOT NULL;
CREATE INDEX ix_vinculo_de_objetivo ON vinculo_plan (objetivo_id) WHERE quitado_en IS NULL AND objetivo_id IS NOT NULL;
CREATE INDEX ix_vinculo_de_hito     ON vinculo_plan (hito_id)     WHERE quitado_en IS NULL AND hito_id IS NOT NULL;
CREATE INDEX ix_vinculo_de_proyecto ON vinculo_plan (proyecto_id) WHERE quitado_en IS NULL AND proyecto_id IS NOT NULL;
-- De un vinculo solo cambia una cosa, una vez: la fecha en que se quito.
CREATE TRIGGER tg_vinculo_fijo BEFORE UPDATE ON vinculo_plan
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.ficha_id <> OLD.ficha_id OR NEW.objetivo_id IS NOT OLD.objetivo_id
  OR NEW.hito_id IS NOT OLD.hito_id OR NEW.proyecto_id IS NOT OLD.proyecto_id OR NEW.creado_en <> OLD.creado_en
  OR OLD.quitado_en IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'VINCULO_FIJO'); END;
CREATE TRIGGER tg_vinculo_sin_borrado BEFORE DELETE ON vinculo_plan
BEGIN SELECT RAISE(ABORT, 'VINCULO_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Decision: que se decidio y por que (13.4: problema, alternativas, decision, razon, resultado esperado,
-- fecha de evaluacion, aprendizaje). Una ficha propia recuerda evaluarla (H04.5).
-- ---------------------------------------------------------------------------
CREATE TABLE decision (
  id                 TEXT PRIMARY KEY,
  espacio_id         TEXT NOT NULL REFERENCES espacio(id),
  numero             INTEGER NOT NULL,
  version            INTEGER NOT NULL DEFAULT 1,
  problema           TEXT NOT NULL CHECK (length(trim(problema)) > 0),
  alternativas       TEXT,
  decision           TEXT NOT NULL CHECK (length(trim(decision)) > 0),
  razon              TEXT NOT NULL CHECK (length(trim(razon)) > 0),
  resultado_esperado TEXT,
  tomada_el          TEXT NOT NULL CHECK (tomada_el GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  evaluar_el         TEXT NOT NULL CHECK (evaluar_el GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  -- La evaluacion: como salio y que se aprendio. Las tres cosas llegan juntas.
  valoracion         TEXT CHECK (valoracion IS NULL OR valoracion IN ('funciono','a_medias','no_funciono')),
  aprendizaje        TEXT,
  evaluada_en        TEXT,
  ficha_id           TEXT REFERENCES ficha(id),          -- la ficha que recuerda evaluarla
  sobre_ficha_id     TEXT REFERENCES ficha(id),          -- la ficha donde nacio la decision (opcional)
  objetivo_id        TEXT REFERENCES objetivo(id),
  proyecto_id        TEXT REFERENCES proyecto(id),
  creada_en          TEXT NOT NULL,
  actualizada_en     TEXT NOT NULL,
  UNIQUE (espacio_id, numero),
  CHECK ((evaluada_en IS NULL) = (valoracion IS NULL)),
  CHECK ((evaluada_en IS NULL) = (aprendizaje IS NULL)),
  CHECK (aprendizaje IS NULL OR length(trim(aprendizaje)) > 0)
) STRICT;
CREATE INDEX ix_decision_pendiente ON decision (espacio_id, evaluar_el) WHERE evaluada_en IS NULL;
CREATE INDEX ix_decision_ficha     ON decision (ficha_id) WHERE ficha_id IS NOT NULL;
CREATE TRIGGER tg_decision_version BEFORE UPDATE ON decision
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;
-- Una decision evaluada queda como registro: ya no cambia.
CREATE TRIGGER tg_decision_evaluada BEFORE UPDATE ON decision
WHEN OLD.evaluada_en IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'DECISION_EVALUADA'); END;
CREATE TRIGGER tg_decision_fija BEFORE UPDATE ON decision
WHEN NEW.espacio_id <> OLD.espacio_id OR NEW.numero <> OLD.numero OR NEW.creada_en <> OLD.creada_en
BEGIN SELECT RAISE(ABORT, 'DECISION_FIJA'); END;
CREATE TRIGGER tg_decision_sin_borrado BEFORE DELETE ON decision
BEGIN SELECT RAISE(ABORT, 'DECISION_NO_SE_BORRA'); END;

-- ---------------------------------------------------------------------------
-- Informe (13.4: tipo, periodo, corte, contenido, version). «Cada informe guarda su corte y no se reescribe» (15.3):
-- editar o volver a generar agrega otra version. F04 usa el semanal; mensual y anual llegan en F06.
-- periodo: el lunes de la semana (AAAA-MM-DD), el mes (AAAA-MM) o el año (AAAA).
-- ---------------------------------------------------------------------------
CREATE TABLE informe (
  id         TEXT PRIMARY KEY,
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  tipo       TEXT NOT NULL CHECK (tipo IN ('semanal','mensual','anual')),
  periodo    TEXT NOT NULL,
  version    INTEGER NOT NULL CHECK (version >= 1),
  corte      TEXT NOT NULL,                          -- instante UTC en que se leyeron los datos
  origen     TEXT NOT NULL CHECK (origen IN ('generado','editado')),
  contenido  TEXT NOT NULL CHECK (json_valid(contenido)),
  creado_en  TEXT NOT NULL,
  UNIQUE (espacio_id, tipo, periodo, version),
  CHECK ((tipo = 'semanal' AND periodo GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
      OR (tipo = 'mensual' AND periodo GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]')
      OR (tipo = 'anual'   AND periodo GLOB '[0-9][0-9][0-9][0-9]'))
) STRICT;
CREATE TRIGGER tg_informe_sin_cambio BEFORE UPDATE ON informe
BEGIN SELECT RAISE(ABORT, 'INFORME_INMUTABLE'); END;
CREATE TRIGGER tg_informe_sin_borrado BEFORE DELETE ON informe
BEGIN SELECT RAISE(ABORT, 'INFORME_INMUTABLE'); END;
