-- ═══════════════════════════════════════════════════════════════════
-- LICENCIA — modalidad de cobro del sistema (una por instalación)
-- Pegar en Neon → SQL Editor → Run. Se puede correr más de una vez.
-- Correr en TODAS las bases (clientes nuevos y existentes).
--
--   Modalidad 'suscripcion'   → $50.000/mes. Infra tuya (Vercel/Neon a tu nombre).
--                               Si no paga: aviso → días de gracia → el sistema se SUSPENDE.
--   Modalidad 'mantenimiento' → pago único por el sistema + $40.000/mes de mantenimiento.
--                               Infra del cliente. Si no paga: el sistema SIGUE ANDANDO,
--                               solo muestra que el mantenimiento está vencido (sin soporte
--                               ni actualizaciones). Nunca se bloquea.
--
-- Si la tabla "licencia" está vacía, el sistema funciona normal y no muestra nada
-- (sirve para clientes viejos o instalaciones propias).
-- Los movimientos del día a día están en sql/licencia/ (alta, pagos, suspender).
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS licencia (
  id             SMALLINT      PRIMARY KEY DEFAULT 1 CHECK (id = 1),   -- una sola fila
  modalidad      VARCHAR(20)   NOT NULL CHECK (modalidad IN ('suscripcion','mantenimiento')),
  monto_mensual  NUMERIC(12,2) NOT NULL CHECK (monto_mensual >= 0),    -- cuota de suscripción o de mantenimiento
  precio_venta   NUMERIC(12,2),                                        -- pago único (solo mantenimiento)
  fecha_alta     DATE          NOT NULL DEFAULT ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date),
  pagado_hasta   DATE          NOT NULL,                               -- último día cubierto por los pagos
  dias_aviso     INT           NOT NULL DEFAULT 5  CHECK (dias_aviso  BETWEEN 0 AND 60),  -- aviso antes de vencer
  dias_gracia    INT           NOT NULL DEFAULT 7  CHECK (dias_gracia BETWEEN 0 AND 60),  -- suscripción: días después de vencer antes de suspender
  suspendido     BOOLEAN       NOT NULL DEFAULT FALSE,                 -- corte manual (solo suscripción)
  notas          TEXT,
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS licencia_pagos (
  id             SERIAL        PRIMARY KEY,
  fecha          DATE          NOT NULL DEFAULT ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date),
  concepto       VARCHAR(20)   NOT NULL DEFAULT 'mensual' CHECK (concepto IN ('mensual','venta','otro')),
  meses          INT           NOT NULL DEFAULT 0 CHECK (meses >= 0),  -- meses que cubre (0 = pago único / otro)
  monto          NUMERIC(12,2) NOT NULL CHECK (monto >= 0),
  medio          VARCHAR(30),                                          -- efectivo, transferencia, Mercado Pago…
  periodo_desde  DATE,
  periodo_hasta  DATE,
  notas          TEXT,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_licencia_pagos_fecha ON licencia_pagos (fecha DESC, id DESC);

DROP TRIGGER IF EXISTS trg_licencia_updated ON licencia;
CREATE TRIGGER trg_licencia_updated BEFORE UPDATE ON licencia FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Registrar un pago mensual ──────────────────────────────────────
-- SELECT * FROM registrar_pago_licencia(1, 50000, 'transferencia');
-- Extiende "pagado_hasta" N meses:
--   • si está al día o dentro de los días de gracia → desde el vencimiento (no regala días)
--   • si ya estaba suspendido por falta de pago     → desde hoy
-- También saca la suspensión manual.
CREATE OR REPLACE FUNCTION registrar_pago_licencia(
  p_meses INT,
  p_monto NUMERIC,
  p_medio TEXT DEFAULT NULL,
  p_notas TEXT DEFAULT NULL
) RETURNS TABLE (pago_id INT, cubre_desde DATE, cubre_hasta DATE) AS $$
DECLARE
  hoy   DATE := (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date;
  l     licencia%ROWTYPE;
  base  DATE;
  desde DATE;
  nuevo DATE;
  nid   INT;
BEGIN
  IF p_meses IS NULL OR p_meses < 1 THEN RAISE EXCEPTION 'Los meses tienen que ser 1 o más'; END IF;
  SELECT * INTO l FROM licencia WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No hay licencia cargada: corré primero el alta (sql/licencia/)'; END IF;

  IF l.pagado_hasta + l.dias_gracia >= hoy THEN
    base := l.pagado_hasta;  desde := l.pagado_hasta + 1;   -- sigue desde el vencimiento
  ELSE
    base := hoy;             desde := hoy;                  -- estaba suspendido: arranca hoy
  END IF;
  nuevo := (base + make_interval(months => p_meses))::date;

  UPDATE licencia SET pagado_hasta = nuevo, suspendido = FALSE WHERE id = 1;
  INSERT INTO licencia_pagos (fecha, concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas)
  VALUES (hoy, 'mensual', p_meses, p_monto, p_medio, desde, nuevo, p_notas)
  RETURNING id INTO nid;

  RETURN QUERY SELECT nid, desde, nuevo;
END;
$$ LANGUAGE plpgsql;
