-- ═══════════════════════════════════════════════════════════════════
-- ACTUALIZACIÓN de la base central (stockea-central) — correr UNA vez
-- Neon → stockea-central → SQL Editor → pegar todo → Run. Se puede correr más de una vez.
--   • credenciales: usuarios y contraseñas de cada comercio, CIFRADAS (las ves en /super)
--   • es_prueba:    comercios de demostración: no cuentan en los totales y nunca se suspenden
-- ═══════════════════════════════════════════════════════════════════
ALTER TABLE comercios ADD COLUMN IF NOT EXISTS credenciales TEXT;
ALTER TABLE comercios ADD COLUMN IF NOT EXISTS es_prueba BOOLEAN NOT NULL DEFAULT FALSE;

-- Tu comercio de demostración "nacho" pasa a ser de prueba
UPDATE comercios SET es_prueba = TRUE WHERE slug = 'nacho';

SELECT slug, nombre, es_prueba FROM comercios ORDER BY es_prueba DESC, nombre;
