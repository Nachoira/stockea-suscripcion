-- ═══════════════════════════════════════════════════════════════════
-- RECUPERAR ACCESO — si se olvidaron la clave del dueño o del administrador
-- Borra SOLO los datos del dueño y genera un código nuevo: /admin vuelve a
-- mostrar la pantalla de Instalación. No toca ventas, artículos ni nada más.
-- ═══════════════════════════════════════════════════════════════════
DELETE FROM ajustes_sistema WHERE clave LIKE 'owner%' OR clave = 'codigo_instalacion';

INSERT INTO ajustes_sistema (clave, valor)
VALUES ('codigo_instalacion', UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 8)));

SELECT 'CÓDIGO DE INSTALACIÓN: ' || valor AS resultado FROM ajustes_sistema WHERE clave = 'codigo_instalacion';
