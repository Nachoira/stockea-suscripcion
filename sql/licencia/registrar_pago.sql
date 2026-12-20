-- ═══════════════════════════════════════════════════════════════════
-- REGISTRAR UN PAGO MENSUAL (cualquiera de las dos modalidades)
-- Correr en la base del cliente cada vez que paga.
--   registrar_pago_licencia(meses, monto, medio, notas)
-- Extiende el vencimiento y, si estaba suspendido, lo reactiva.
-- El sistema lo toma en unos minutos (o al recargar la página).
-- ═══════════════════════════════════════════════════════════════════
SELECT * FROM registrar_pago_licencia(1, 50000, 'transferencia', NULL);   -- ← meses, monto, medio, notas

-- Ejemplos:
-- SELECT * FROM registrar_pago_licencia(1, 40000, 'efectivo', NULL);                 -- 1 mes de mantenimiento
-- SELECT * FROM registrar_pago_licencia(3, 150000, 'transferencia', 'Pagó 3 juntos'); -- 3 meses de suscripción
