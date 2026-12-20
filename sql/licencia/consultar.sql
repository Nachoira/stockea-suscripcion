-- ═══════════════════════════════════════════════════════════════════
-- CONSULTAR ESTADO Y PAGOS
-- ═══════════════════════════════════════════════════════════════════
SELECT modalidad, monto_mensual, precio_venta, fecha_alta, pagado_hasta,
       pagado_hasta - (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date AS dias_restantes,
       CASE
         WHEN modalidad = 'suscripcion' AND suspendido THEN 'SUSPENDIDO (manual)'
         WHEN pagado_hasta >= (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date THEN 'al día'
         WHEN modalidad = 'suscripcion' AND pagado_hasta + dias_gracia >= (NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date THEN 'vencido (en gracia)'
         WHEN modalidad = 'suscripcion' THEN 'SUSPENDIDO (falta de pago)'
         ELSE 'mantenimiento vencido (sigue andando)'
       END AS estado
FROM licencia;

SELECT fecha, concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas
FROM licencia_pagos ORDER BY fecha DESC, id DESC;
