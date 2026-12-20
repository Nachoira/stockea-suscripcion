-- Categorías iniciales: kiosco / almacén. Correr UNA vez en Neon → SQL Editor, después de 00_esquema_completo.sql.
-- Si querés otras, agregalas con el mismo formato (ver GUIA-ALTA-CLIENTE.md).
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Bebidas', 'bebidas', '🥤', 10),
  ('Golosinas y snacks', 'golosinas-y-snacks', '🍬', 11),
  ('Cigarrillos', 'cigarrillos', '🚬', 12),
  ('Almacén', 'almacen', '🛒', 13),
  ('Lácteos y fiambres', 'lacteos-y-fiambres', '🧀', 14),
  ('Panificados', 'panificados', '🥖', 15),
  ('Limpieza', 'limpieza', '🧽', 16),
  ('Perfumería', 'perfumeria', '🧴', 17),
  ('Congelados', 'congelados', '🧊', 18),
  ('Otros', 'otros', '📦', 19)
ON CONFLICT DO NOTHING;
