-- Si te olvidaste el usuario o la clave del panel /super: borra tu usuario y da un código nuevo.
-- Entrá a /super y creá el usuario otra vez. No toca ningún comercio.
DELETE FROM super_ajustes WHERE clave IN ('super_usuario', 'super_clave_hash', 'codigo_panel');
INSERT INTO super_ajustes (clave, valor) VALUES ('codigo_panel', UPPER(SUBSTR(MD5(RANDOM()::text || CLOCK_TIMESTAMP()::text), 1, 8)));
SELECT 'CÓDIGO DEL PANEL /super: ' || valor AS resultado FROM super_ajustes WHERE clave = 'codigo_panel';
