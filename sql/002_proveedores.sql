-- 002_proveedores.sql · Fase F02

CREATE TABLE proveedor (
  id TEXT PRIMARY KEY,
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  version INTEGER NOT NULL DEFAULT 1,
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  nombre_norm TEXT NOT NULL,  -- minusculas, sin acentos ni dobles espacios
  tipo TEXT CHECK (tipo IN ('llantas','refacciones_motor','suspension',
    'accesorios','baterias','servicios','otro')),
  abasto TEXT CHECK (abasto IN ('origen','revendedor')),
  folio_360 TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  creado_en TEXT NOT NULL,
  UNIQUE (espacio_id, nombre_norm)
) STRICT;

CREATE TABLE contacto (
  id TEXT PRIMARY KEY,
  proveedor_id TEXT REFERENCES proveedor(id),  -- NULL si es interno
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  puesto TEXT,
  medio TEXT CHECK (medio IN ('whatsapp','correo','llamada','junta')),
  zona TEXT NOT NULL DEFAULT 'America/Monterrey',
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1))
) STRICT;

CREATE TABLE taller (
  id TEXT PRIMARY KEY,
  espacio_id TEXT NOT NULL REFERENCES espacio(id),
  nombre TEXT NOT NULL,
  estado_mx TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  UNIQUE (espacio_id, nombre)
) STRICT;

CREATE TABLE proveedor_taller (
  proveedor_id TEXT NOT NULL REFERENCES proveedor(id),
  taller_id TEXT NOT NULL REFERENCES taller(id),
  PRIMARY KEY (proveedor_id, taller_id)
) STRICT;

CREATE TABLE etapa (
  id TEXT PRIMARY KEY,
  proveedor_id TEXT NOT NULL REFERENCES proveedor(id),
  clave TEXT NOT NULL CHECK (clave IN ('acercamiento','credito','lista_precios',
    'descuento_volumen','descuento_pronto_pago','contrato')),
  situacion TEXT NOT NULL DEFAULT 'sin_iniciar' CHECK (situacion IN
    ('sin_iniciar','en_negociacion','lograda','detenida','no_aplica')),
  motivo TEXT,
  resuelta_en TEXT,
  UNIQUE (proveedor_id, clave),
  CHECK (situacion NOT IN ('detenida','no_aplica') OR length(trim(coalesce(motivo,''))) > 0),
  CHECK (situacion NOT IN ('lograda','no_aplica') OR resuelta_en IS NOT NULL)
) STRICT;

CREATE TABLE condicion_comercial (
  id TEXT PRIMARY KEY,
  proveedor_id TEXT NOT NULL REFERENCES proveedor(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('plazo_credito','limite_credito',
    'lista_precios','descuento_volumen','descuento_pronto_pago')),
  version INTEGER NOT NULL,
  valor INTEGER,  -- dias, centavos o puntos base segun unidad
  unidad TEXT CHECK (unidad IN ('dias','centavos','puntos_base')),
  detalle TEXT NOT NULL,  -- tramos, dias de pronto pago, referencia
  vigente_desde TEXT NOT NULL,
  vigente_hasta TEXT,
  UNIQUE (proveedor_id, tipo, version)
) STRICT;

CREATE TABLE retro_proveedor (
  id TEXT PRIMARY KEY,
  proveedor_id TEXT NOT NULL REFERENCES proveedor(id),
  tema TEXT NOT NULL CHECK (tema IN ('cumplimiento','calidad','servicio','precio')),
  nota TEXT NOT NULL CHECK (length(trim(nota)) > 0),
  creada_en TEXT NOT NULL
) STRICT;

ALTER TABLE ficha ADD COLUMN proveedor_id TEXT REFERENCES proveedor(id);
ALTER TABLE ficha ADD COLUMN etapa_clave TEXT;
ALTER TABLE ficha ADD COLUMN taller_id TEXT REFERENCES taller(id);
ALTER TABLE ficha ADD COLUMN minimo_respuestas INTEGER NOT NULL DEFAULT 1;
ALTER TABLE ficha ADD COLUMN bloqueo_causa TEXT;
ALTER TABLE ficha ADD COLUMN bloqueo_responsable TEXT;
CREATE INDEX ix_ficha_proveedor ON ficha (proveedor_id, etapa_clave, estado);

CREATE TABLE solicitud (
  id TEXT PRIMARY KEY,
  ficha_id TEXT NOT NULL REFERENCES ficha(id),
  contacto_id TEXT NOT NULL REFERENCES contacto(id),
  que_se_pide TEXT NOT NULL CHECK (length(trim(que_se_pide)) > 0),
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN
    ('abierta','recibida','aceptada','descartada')),
  creada_en TEXT NOT NULL,
  UNIQUE (ficha_id, contacto_id)
) STRICT;

CREATE TABLE promesa (
  id TEXT PRIMARY KEY,
  solicitud_id TEXT NOT NULL REFERENCES solicitud(id),
  version INTEGER NOT NULL,
  vence_en TEXT NOT NULL,  -- UTC
  zona_acordada TEXT NOT NULL,  -- zona en la que se dijo la hora (R19)
  resultado TEXT NOT NULL DEFAULT 'vigente' CHECK (resultado IN
    ('vigente','cumplida','incumplida','renegociada')),
  resuelta_en TEXT,
  motivo TEXT,
  creada_en TEXT NOT NULL,
  UNIQUE (solicitud_id, version)
) STRICT;
CREATE UNIQUE INDEX ux_promesa_vigente ON promesa (solicitud_id) WHERE resultado = 'vigente';

CREATE TABLE gestion (
  id TEXT PRIMARY KEY,
  ficha_id TEXT NOT NULL REFERENCES ficha(id),
  solicitud_id TEXT REFERENCES solicitud(id),
  medio TEXT NOT NULL CHECK (medio IN ('whatsapp','correo','llamada','junta')),
  respuesta TEXT NOT NULL CHECK (respuesta IN ('sin_respuesta','acuse','promesa')),
  resumen TEXT NOT NULL,
  ocurrida_en TEXT NOT NULL
) STRICT;

CREATE TABLE entrega (
  id TEXT PRIMARY KEY,
  solicitud_id TEXT NOT NULL REFERENCES solicitud(id),
  numero INTEGER NOT NULL,
  descripcion TEXT NOT NULL,
  resultado TEXT NOT NULL DEFAULT 'por_revisar' CHECK (resultado IN
    ('por_revisar','aceptada','devuelta')),
  motivo TEXT,
  recibida_en TEXT NOT NULL,
  revisada_en TEXT,
  UNIQUE (solicitud_id, numero),
  CHECK (resultado <> 'devuelta' OR length(trim(coalesce(motivo,''))) > 0)
) STRICT;

ALTER TABLE revision ADD COLUMN solicitud_id TEXT REFERENCES solicitud(id);
ALTER TABLE evidencia ADD COLUMN entrega_id   TEXT REFERENCES entrega(id);
ALTER TABLE evidencia ADD COLUMN etapa_id     TEXT REFERENCES etapa(id);
DROP INDEX ux_revision_activa;
CREATE UNIQUE INDEX ux_revision_activa
  ON revision (ficha_id, ifnull(solicitud_id,''), motivo) WHERE estado = 'activa';

CREATE TABLE dependencia (
  ficha_id TEXT NOT NULL REFERENCES ficha(id),
  depende_de TEXT NOT NULL REFERENCES ficha(id),
  condicion TEXT NOT NULL,
  liberada_en TEXT,
  PRIMARY KEY (ficha_id, depende_de),
  CHECK (ficha_id <> depende_de)
) STRICT;
