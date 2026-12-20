-- Categorías iniciales: ferretería. Correr UNA vez en Neon → SQL Editor, después de 00_esquema_completo.sql.
-- Si querés otras, agregalas con el mismo formato (ver GUIA-ALTA-CLIENTE.md).
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Herramientas', 'herramientas', '🔧', 10),
  ('Materiales eléctricos', 'materiales-electricos', '💡', 11),
  ('Plomería', 'plomeria', '🚰', 12),
  ('Pinturas', 'pinturas', '🎨', 13),
  ('Tornillería', 'tornilleria', '🔩', 14),
  ('Construcción', 'construccion', '🧱', 15),
  ('Jardín', 'jardin', '🌿', 16),
  ('Seguridad', 'seguridad', '🔒', 17),
  ('Otros', 'otros', '📦', 18)
ON CONFLICT DO NOTHING;
