-- Categorías iniciales: carnicería. Correr UNA vez en Neon → SQL Editor, después de 00_esquema_completo.sql.
-- Si querés otras, agregalas con el mismo formato (ver GUIA-ALTA-CLIENTE.md).
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Vacuno', 'vacuno', '🥩', 10),
  ('Cerdo', 'cerdo', '🐖', 11),
  ('Pollo', 'pollo', '🍗', 12),
  ('Embutidos y chacinados', 'embutidos-y-chacinados', '🌭', 13),
  ('Achuras', 'achuras', '🍖', 14),
  ('Elaborados', 'elaborados', '🍔', 15),
  ('Almacén y varios', 'almacen-y-varios', '🛒', 16),
  ('Bebidas', 'bebidas', '🥤', 17),
  ('Otros', 'otros', '📦', 18)
ON CONFLICT DO NOTHING;
