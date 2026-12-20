-- ═══════════════════════════════════════════════════════════════════
-- SUSPENDER / REACTIVAR A MANO (solo modalidad suscripción)
-- Normalmente no hace falta: se suspende sola al pasar los días de gracia
-- y se reactiva sola al registrar el pago. Los datos NO se borran.
-- Corré SOLO la línea que necesites.
-- ═══════════════════════════════════════════════════════════════════

-- Suspender ya (sin esperar la gracia):
UPDATE licencia SET suspendido = TRUE WHERE id = 1;

-- Reactivar sin registrar pago (ej. le das unos días más):
-- UPDATE licencia SET suspendido = FALSE, pagado_hasta = (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date + 7 WHERE id = 1;

-- Pasar de suscripción a mantenimiento (el cliente compra el sistema):
-- UPDATE licencia SET modalidad = 'mantenimiento', monto_mensual = 40000, precio_venta = 0, dias_gracia = 0, suspendido = FALSE WHERE id = 1;
-- INSERT INTO licencia_pagos (concepto, meses, monto, medio, notas) VALUES ('venta', 0, 0, 'transferencia', 'Compra del sistema');
