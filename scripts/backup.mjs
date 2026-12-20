// Copia completa de la base (todas las tablas) en un archivo .json.gz
// Uso:  DATABASE_URL=... node scripts/backup.mjs [carpeta-de-salida]
// Lo corre solo GitHub todas las noches (.github/workflows/backup-diario.yml) y anota
// la fecha en la tabla business_settings para que Contabilidad muestre "última copia".
//
// Modo suscripción (DATABASE_URL = base central con la tabla "comercios"): copia la base
// central y la de CADA comercio activo, cada una en su carpeta.
import pg from "pg";
import fs from "fs";
import zlib from "zlib";
import path from "path";

const url = process.env.DATABASE_URL;
if (!url) { console.error("Falta DATABASE_URL"); process.exit(1); }
const out = process.argv[2] || ".";
const ssl = process.env.DATABASE_SSL === "off" ? false : { rejectUnauthorized: false };
const hoy = new Date().toISOString().slice(0, 10);

async function copiar(connectionString, carpeta, anotar) {
  const pool = new pg.Pool({ connectionString, ssl, max: 1 });
  try {
    const { rows: tablas } = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`);
    const dump = { generado: new Date().toISOString(), tablas: {} };
    for (const { table_name: t } of tablas) {
      if (t === "rate_limits") continue;               // contadores temporales, no hace falta guardarlos
      dump.tablas[t] = (await pool.query(`SELECT * FROM "${t}"`)).rows;
    }
    const buf = zlib.gzipSync(JSON.stringify(dump));
    fs.mkdirSync(carpeta, { recursive: true });
    const file = path.join(carpeta, `copia-${hoy}.json.gz`);
    fs.writeFileSync(file, buf);
    if (anotar) await pool.query(
      `INSERT INTO business_settings (key, value) VALUES ('ultimo_backup', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify({ bytes: buf.length, tablas: Object.keys(dump.tablas).length })]);
    console.log(`Copia lista: ${file} (${buf.length} bytes, ${Object.keys(dump.tablas).length} tablas)`);
    return pool;
  } catch (e) { await pool.end().catch(() => {}); throw e; }
}

const central = new pg.Pool({ connectionString: url, ssl, max: 1 });
const { rows: [m] } = await central.query(`SELECT to_regclass('public.comercios') IS NOT NULL AS multi`);
if (!m.multi) {
  await central.end();
  const p = await copiar(url, out, true);
  await p.end();
} else {
  const { rows: comercios } = await central.query(`SELECT slug, database_url FROM comercios WHERE estado = 'activo' ORDER BY slug`);
  await central.end();
  (await copiar(url, path.join(out, "_central"), false)).end();
  let fallas = 0;
  for (const c of comercios) {
    try { (await copiar(c.database_url, path.join(out, c.slug), true)).end(); }
    catch (e) { fallas++; console.error(`No se pudo copiar ${c.slug}:`, e.message); }
  }
  if (fallas) process.exitCode = 1;
}
