-- ═══════════════════════════════════════════════════════════════════
-- ALTA — SUSCRIPCIÓN MENSUAL ($50.000/mes)
-- Correr UNA vez en la base del cliente, después de 00 y 01.
-- La infraestructura (Vercel, Neon, GitHub) es tuya.
-- Cambiá los valores marcados con ← antes de correrlo.
-- ═══════════════════════════════════════════════════════════════════
INSERT INTO licencia (modalidad, monto_mensual, precio_venta, pagado_hasta, dias_aviso, dias_gracia, notas)
VALUES (
  'suscripcion',
  50000,                                   -- ← cuota mensual
  NULL,                                    --   (sin pago único)
  ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date + INTERVAL '1 month')::date,  -- ← cubierto hasta (1 mes desde hoy)
  5,                                       -- ← días de aviso antes del vencimiento
  7,                                       -- ← días de gracia antes de suspender
  'Alta suscripción'
)
ON CONFLICT (id) DO UPDATE SET
  modalidad = EXCLUDED.modalidad, monto_mensual = EXCLUDED.monto_mensual, precio_venta = EXCLUDED.precio_venta,
  pagado_hasta = EXCLUDED.pagado_hasta, dias_aviso = EXCLUDED.dias_aviso, dias_gracia = EXCLUDED.dias_gracia,
  suspendido = FALSE, notas = EXCLUDED.notas;

-- Primer mes cobrado (borrá este bloque si el primer mes es de prueba gratis)
INSERT INTO licencia_pagos (concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas)
SELECT 'mensual', 1, 50000, 'transferencia',            -- ← monto y medio
       (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date, pagado_hasta, 'Primer mes'
FROM licencia WHERE id = 1;

SELECT * FROM licencia;
