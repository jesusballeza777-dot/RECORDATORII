-- 001_base.sql · Fase F01
CREATE TABLE espacio (
  id         TEXT PRIMARY KEY,
  nombre     TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  zona       TEXT NOT NULL DEFAULT 'America/Monterrey',
  creado_en        TEXT NOT NULL
) STRICT;

CREATE TABLE configuracion (
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  clave      TEXT NOT NULL,
  valor      TEXT NOT NULL,              -- JSON
  PRIMARY KEY (espacio_id, clave)
) STRICT;

CREATE TABLE ficha (
  id                 TEXT PRIMARY KEY,
  espacio_id         TEXT NOT NULL REFERENCES espacio(id),
  numero             INTEGER NOT NULL,   -- se muestra como P-041
  version            INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  texto_original     TEXT NOT NULL CHECK (length(trim(texto_original)) > 0),
  huella_texto       TEXT NOT NULL,      -- SHA-256 del texto normalizado (R13)

   origen             TEXT NOT NULL CHECK (origen IN
                        ('whatsapp','correo','llamada','junta','sistema360','manual')),
   titulo             TEXT,
   resultado_esperado TEXT,
   criterio           TEXT,
   estado             TEXT NOT NULL DEFAULT 'bandeja' CHECK (estado IN
                        ('bandeja','lista','en_curso','en_espera','bloqueada',
                         'por_validar','completada','cancelada')),
   requiere_validacion INTEGER NOT NULL DEFAULT 0 CHECK (requiere_validacion IN (0,1)),
   requiere_evidencia INTEGER NOT NULL DEFAULT 0 CHECK (requiere_evidencia IN (0,1)),
   siguiente_accion   TEXT,
  duracion_min       INTEGER CHECK (duracion_min IS NULL OR duracion_min > 0),
  plan_fecha         TEXT,               -- AAAA-MM-DD
  limite_tipo        TEXT CHECK (limite_tipo IN ('instante','dia')),
  limite_original    TEXT,               -- UTC si es instante, AAAA-MM-DD si es dia
  limite_vigente     TEXT,
  resultado_real     TEXT,
  cerrada_en         TEXT,
  motivo_cierre      TEXT,
  archivada_en       TEXT,
  creada_en          TEXT NOT NULL,
  actualizada_en     TEXT NOT NULL,
  UNIQUE (espacio_id, numero),
  CHECK ((limite_tipo IS NULL) = (limite_vigente IS NULL)),
  CHECK ((limite_original IS NULL) = (limite_vigente IS NULL)),
  CHECK (estado NOT IN ('completada','cancelada') OR cerrada_en IS NOT NULL),
  CHECK (estado <> 'cancelada' OR length(trim(coalesce(motivo_cierre,''))) > 0),
  CHECK (archivada_en IS NULL OR estado IN ('completada','cancelada'))
) STRICT;
CREATE INDEX ix_ficha_estado ON ficha (espacio_id, estado, limite_vigente);
CREATE INDEX ix_ficha_plan   ON ficha (espacio_id, plan_fecha);
CREATE INDEX ix_ficha_huella ON ficha (espacio_id, huella_texto);

-- Todo cambio sube la version exactamente en uno
CREATE TRIGGER tg_ficha_version BEFORE UPDATE ON ficha
WHEN NEW.version <> OLD.version + 1
BEGIN SELECT RAISE(ABORT, 'VERSION_INVALIDA'); END;

-- El limite original nunca cambia una vez fijado
CREATE TRIGGER tg_ficha_limite_original BEFORE UPDATE ON ficha
WHEN OLD.limite_original IS NOT NULL AND NEW.limite_original IS NOT OLD.limite_original
BEGIN SELECT RAISE(ABORT, 'LIMITE_ORIGINAL_INMUTABLE'); END;

-- Una ficha no cambia de espacio ni se borra
CREATE TRIGGER tg_ficha_espacio BEFORE UPDATE OF espacio_id ON ficha
WHEN NEW.espacio_id <> OLD.espacio_id
BEGIN SELECT RAISE(ABORT, 'ESPACIO_INMUTABLE'); END;
CREATE TRIGGER tg_ficha_sin_borrado BEFORE DELETE ON ficha
BEGIN SELECT RAISE(ABORT, 'FICHA_NO_SE_BORRA'); END;

CREATE TABLE revision (
  id           TEXT PRIMARY KEY,
  ficha_id     TEXT NOT NULL REFERENCES ficha(id),
  motivo       TEXT NOT NULL CHECK (motivo IN
                        ('seguimiento','bloqueo','pronto_pago','manual')),
   vence_en           TEXT NOT NULL,            -- UTC
   estado             TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN
                        ('activa','atendida','sustituida','invalidada')),
  resuelta_en         TEXT,
  creada_en           TEXT NOT NULL
) STRICT;
CREATE INDEX ix_revision_activa ON revision (vence_en) WHERE estado = 'activa';

CREATE UNIQUE INDEX ux_revision_activa ON revision (ficha_id, motivo) WHERE estado = 'activa';

CREATE TABLE aviso (
  id             TEXT PRIMARY KEY,
  ficha_id       TEXT NOT NULL REFERENCES ficha(id),
  motivo         TEXT NOT NULL CHECK (motivo IN
                   ('revision_exigible','promesa_incumplida','limite_vencido')),
  clave          TEXT NOT NULL UNIQUE,   -- motivo + id de origen + version

   programado_en         TEXT NOT NULL,          -- hora original del hecho
   estado                TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN
                           ('pendiente','mostrado','pospuesto','atendido','invalidado')),
   mostrar_desde         TEXT NOT NULL,
   mostrado_en           TEXT,
   atrasado              INTEGER NOT NULL DEFAULT 0 CHECK (atrasado IN (0,1)),
   canal_pc              TEXT NOT NULL DEFAULT 'sin_intentar' CHECK (canal_pc IN
                           ('sin_intentar','enviado','fallido','agrupado')),
  resuelto_en            TEXT
) STRICT;
CREATE INDEX ix_aviso_activo ON aviso (mostrar_desde) WHERE estado IN ('pendiente','pospuesto');

CREATE TABLE evidencia (
  id         TEXT PRIMARY KEY,
  ficha_id   TEXT NOT NULL REFERENCES ficha(id),
  tipo       TEXT NOT NULL CHECK (tipo IN ('nota','referencia','archivo')),
  contenido TEXT NOT NULL CHECK (length(trim(contenido)) > 0),
  creada_en TEXT NOT NULL
) STRICT;

CREATE TABLE operacion (
  id          TEXT PRIMARY KEY,         -- UUID que genera la interfaz
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  nombre      TEXT NOT NULL,
  huella      TEXT NOT NULL,            -- SHA-256 de la entrada
  resultado   TEXT NOT NULL,            -- JSON
  aplicada_en TEXT NOT NULL
) STRICT;

CREATE TABLE evento (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  espacio_id   TEXT NOT NULL REFERENCES espacio(id),
  operacion_id TEXT REFERENCES operacion(id) DEFERRABLE INITIALLY DEFERRED,
  ficha_id     TEXT REFERENCES ficha(id),
  tipo         TEXT NOT NULL,
  actor        TEXT NOT NULL CHECK (actor IN ('francisco','reloj','sistema')),
  antes        TEXT,                     -- JSON
  despues      TEXT,                     -- JSON
  motivo       TEXT,
  ocurrido_en TEXT NOT NULL
) STRICT;
CREATE INDEX ix_evento_ficha ON evento (ficha_id, id);
CREATE TRIGGER tg_evento_sin_cambio BEFORE UPDATE ON evento
BEGIN SELECT RAISE(ABORT, 'HISTORIAL_INMUTABLE'); END;
CREATE TRIGGER tg_evento_sin_borrado BEFORE DELETE ON evento
BEGIN SELECT RAISE(ABORT, 'HISTORIAL_INMUTABLE'); END;

CREATE TABLE respaldo (
  id          TEXT PRIMARY KEY,
  ruta        TEXT NOT NULL,
  huella      TEXT NOT NULL,
  bytes       INTEGER NOT NULL CHECK (bytes > 0),
  resultado   TEXT NOT NULL CHECK (resultado IN ('verificado','fallido')),
  creado_en   TEXT NOT NULL
) STRICT;
