-- Categorías iniciales: indumentaria. Correr UNA vez en Neon → SQL Editor, después de 00_esquema_completo.sql.
-- Si querés otras, agregalas con el mismo formato (ver GUIA-ALTA-CLIENTE.md).
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Hombre', 'hombre', '👔', 10),
  ('Mujer', 'mujer', '👗', 11),
  ('Niños', 'ninos', '🧒', 12),
  ('Calzado', 'calzado', '👟', 13),
  ('Accesorios', 'accesorios', '🧢', 14),
  ('Ropa interior', 'ropa-interior', '🩲', 15),
  ('Otros', 'otros', '📦', 16)
ON CONFLICT DO NOTHING;
