-- ═══════════════════════════════════════════════════════════════════
-- AJUSTES DEL SISTEMA — todo lo que antes iba en variables de Vercel
-- Pegar en Neon → SQL Editor → Run. Se puede correr más de una vez.
--
-- En Vercel queda UNA sola variable: DATABASE_URL.
-- El resto se guarda acá y se carga desde el sistema:
--   • Usuario y clave del dueño y del administrador → pantalla "Instalación" (la primera vez)
--   • Claves de Gemini, ImageKit, rubro, grupo de WhatsApp → Configuración → Servicios
--
-- Al final muestra el CÓDIGO DE INSTALACIÓN: se pide una sola vez, en la
-- pantalla de instalación, para que nadie más pueda adueñarse del sistema.
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS ajustes_sistema (
  clave      TEXT PRIMARY KEY,
  valor      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Código de instalación (solo si todavía no hay dueño cargado)
INSERT INTO ajustes_sistema (clave, valor)
SELECT 'codigo_instalacion', UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 8))
WHERE NOT EXISTS (SELECT 1 FROM ajustes_sistema WHERE clave = 'owner_username')
ON CONFLICT (clave) DO NOTHING;

SELECT COALESCE(
  (SELECT 'CÓDIGO DE INSTALACIÓN: ' || valor FROM ajustes_sistema WHERE clave = 'codigo_instalacion'),
  'El sistema ya está instalado (hay dueño cargado).'
) AS resultado;
