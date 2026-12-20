-- Categorías iniciales: electrónica y accesorios de celular. Correr UNA vez en Neon → SQL Editor, después de 00_esquema_completo.sql.
-- Si querés otras, agregalas con el mismo formato (ver GUIA-ALTA-CLIENTE.md).
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Smartphones', 'smartphones', '📱', 10),
  ('Auriculares', 'auriculares', '🎧', 11),
  ('Fundas y Templados', 'fundas-y-templados', '🛡️', 12),
  ('Cargadores', 'cargadores', '⚡', 13),
  ('Tablets', 'tablets', '📟', 14),
  ('Accesorios PC', 'accesorios-pc', '🖱️', 15),
  ('Smart TV y Video', 'smart-tv-y-video', '📺', 16),
  ('Smartwatches', 'smartwatches', '⌚', 17),
  ('Parlantes', 'parlantes', '🔊', 18),
  ('Gaming', 'gaming', '🎮', 19),
  ('Iluminación', 'iluminacion', '💡', 20),
  ('Repuestos', 'repuestos', '🔧', 21),
  ('Otros', 'otros', '📦', 22)
ON CONFLICT DO NOTHING;
