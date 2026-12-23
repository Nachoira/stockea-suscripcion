-- ═══════════════════════════════════════════════════════════════════
-- STOCKEA — BASE CENTRAL (modo SUSCRIPCIÓN, varios comercios)
-- Se corre UNA sola vez, en tu proyecto de Neon "stockea-central".
-- Neon → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
--
-- Acá vive la lista de comercios, sus cuotas y pagos, y tus ajustes del panel /super.
-- Cada comercio tiene SU PROPIA base (la crea el panel /super con la API de Neon).
-- Al final muestra el CÓDIGO DEL PANEL: se pide la primera vez que entrás a /super.
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS comercios (
  id               SERIAL        PRIMARY KEY,
  slug             VARCHAR(40)   NOT NULL UNIQUE,              -- el link: stockea.../kiosco-pepe
  nombre           VARCHAR(80)   NOT NULL,
  database_url     TEXT          NOT NULL,                     -- base propia del comercio
  neon_project_id  TEXT,                                       -- si la creó el panel
  estado           VARCHAR(10)   NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','baja')),
  monto_mensual    NUMERIC(12,2) NOT NULL DEFAULT 50000 CHECK (monto_mensual >= 0),
  fecha_alta       DATE          NOT NULL DEFAULT ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date),
  pagado_hasta     DATE          NOT NULL,
  dias_aviso       INT           NOT NULL DEFAULT 5 CHECK (dias_aviso  BETWEEN 0 AND 60),
  dias_gracia      INT           NOT NULL DEFAULT 7 CHECK (dias_gracia BETWEEN 0 AND 60),
  suspendido       BOOLEAN       NOT NULL DEFAULT FALSE,
  contacto         TEXT,                                       -- teléfono / WhatsApp del dueño
  credenciales     TEXT,                                       -- usuarios y contraseñas, cifrados (se ven en /super)
  es_prueba        BOOLEAN       NOT NULL DEFAULT FALSE,       -- demostración: no cuenta en totales, nunca se suspende
  notas            TEXT,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comercio_pagos (
  id             SERIAL        PRIMARY KEY,
  comercio_id    INT           NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
  fecha          DATE          NOT NULL DEFAULT ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date),
  concepto       VARCHAR(20)   NOT NULL DEFAULT 'mensual' CHECK (concepto IN ('mensual','venta','otro')),
  meses          INT           NOT NULL DEFAULT 1 CHECK (meses >= 0),
  monto          NUMERIC(12,2) NOT NULL CHECK (monto >= 0),
  medio          VARCHAR(30),
  periodo_desde  DATE,
  periodo_hasta  DATE,
  notas          TEXT,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comercio_pagos ON comercio_pagos (comercio_id, fecha DESC, id DESC);

CREATE TABLE IF NOT EXISTS super_ajustes (
  clave      TEXT PRIMARY KEY,
  valor      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  count        INT         NOT NULL DEFAULT 1
);

-- Pago mensual de un comercio: corre el vencimiento (desde el vencimiento si está en
-- gracia; desde hoy si ya estaba suspendido) y saca la suspensión manual.
CREATE OR REPLACE FUNCTION registrar_pago_comercio(
  p_comercio INT, p_meses INT, p_monto NUMERIC, p_medio TEXT DEFAULT NULL, p_notas TEXT DEFAULT NULL
) RETURNS TABLE (pago_id INT, cubre_desde DATE, cubre_hasta DATE) AS $$
DECLARE
  hoy   DATE := (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date;
  c     comercios%ROWTYPE;
  base  DATE; desde DATE; nuevo DATE; nid INT;
BEGIN
  IF p_meses IS NULL OR p_meses < 1 THEN RAISE EXCEPTION 'Los meses tienen que ser 1 o más'; END IF;
  SELECT * INTO c FROM comercios WHERE id = p_comercio FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'El comercio no existe'; END IF;
  IF c.pagado_hasta + c.dias_gracia >= hoy THEN base := c.pagado_hasta; desde := c.pagado_hasta + 1;
  ELSE base := hoy; desde := hoy; END IF;
  nuevo := (base + make_interval(months => p_meses))::date;
  UPDATE comercios SET pagado_hasta = nuevo, suspendido = FALSE, updated_at = NOW() WHERE id = p_comercio;
  INSERT INTO comercio_pagos (comercio_id, fecha, concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas)
  VALUES (p_comercio, hoy, 'mensual', p_meses, p_monto, p_medio, desde, nuevo, p_notas)
  RETURNING id INTO nid;
  RETURN QUERY SELECT nid, desde, nuevo;
END;
$$ LANGUAGE plpgsql;

-- Código para crear tu usuario del panel /super (solo si todavía no existe)
INSERT INTO super_ajustes (clave, valor)
SELECT 'codigo_panel', UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 8))
WHERE NOT EXISTS (SELECT 1 FROM super_ajustes WHERE clave = 'super_usuario')
ON CONFLICT (clave) DO NOTHING;

SELECT COALESCE(
  (SELECT 'CÓDIGO DEL PANEL /super: ' || valor FROM super_ajustes WHERE clave = 'codigo_panel'),
  'El panel ya tiene usuario creado.'
) AS resultado;
