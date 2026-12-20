-- ═══════════════════════════════════════════════════════════════════
-- ALTA — VENTA + MANTENIMIENTO ($40.000/mes)
-- Correr UNA vez en la base del cliente, después de 00 y 01.
-- La infraestructura (Vercel, Neon, GitHub) queda a nombre del cliente.
-- Si deja de pagar el mantenimiento, el sistema sigue funcionando:
-- solo avisa que está vencido (sin soporte ni actualizaciones).
-- Cambiá los valores marcados con ← antes de correrlo.
-- ═══════════════════════════════════════════════════════════════════
INSERT INTO licencia (modalidad, monto_mensual, precio_venta, pagado_hasta, dias_aviso, dias_gracia, notas)
VALUES (
  'mantenimiento',
  40000,                                   -- ← cuota mensual de mantenimiento
  0,                                       -- ← precio de venta del sistema (pago único)
  ((NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date + INTERVAL '1 month')::date,  -- ← mantenimiento cubierto hasta
  5,                                       -- ← días de aviso antes del vencimiento
  0,                                       --   (en mantenimiento no hay suspensión)
  'Alta venta + mantenimiento'
)
ON CONFLICT (id) DO UPDATE SET
  modalidad = EXCLUDED.modalidad, monto_mensual = EXCLUDED.monto_mensual, precio_venta = EXCLUDED.precio_venta,
  pagado_hasta = EXCLUDED.pagado_hasta, dias_aviso = EXCLUDED.dias_aviso, dias_gracia = EXCLUDED.dias_gracia,
  suspendido = FALSE, notas = EXCLUDED.notas;

-- Pago único por el sistema
INSERT INTO licencia_pagos (concepto, meses, monto, medio, notas)
VALUES ('venta', 0, 0, 'transferencia', 'Compra del sistema');   -- ← monto y medio

-- Primer mes de mantenimiento (borrá este bloque si viene incluido con la compra)
INSERT INTO licencia_pagos (concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas)
SELECT 'mensual', 1, 40000, 'transferencia',            -- ← monto y medio
       (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date, pagado_hasta, 'Primer mes de mantenimiento'
FROM licencia WHERE id = 1;

SELECT * FROM licencia;
