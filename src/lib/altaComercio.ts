// ═══════════════════════════════════════════════════════════════════
// ALTA DE UN COMERCIO (modo suscripción) — lo usa el panel /super
//   1. Crea su base en Neon (API) — o usa una connection string pegada a mano
//   2. Arma las tablas (sql/comercio/ESQUEMA_COMERCIO.sql) y las categorías del rubro
//   3. Carga el nombre del negocio, el dueño y el administrador
//   4. Lo anota en la base central con su cuota y vencimiento
// Si algo falla a mitad de camino, borra el proyecto de Neon que creó.
// ═══════════════════════════════════════════════════════════════════
import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { poolCentral, makePool, SLUG } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { crearProyectoNeon, borrarProyectoNeon } from "@/lib/neon";
import { cifrar } from "@/lib/cifrado";

const SQL_DIR = path.join(process.cwd(), "sql");
const RESERVADOS = new Set(["admin", "api", "super", "ticket", "images", "public", "next", "static", "favicon", "login", "stockea"]);

export function rubros(): { id: string; nombre: string }[] {
  try {
    return fs.readdirSync(path.join(SQL_DIR, "rubros")).filter((f) => f.endsWith(".sql")).sort()
      .map((f) => ({ id: f.replace(/\.sql$/, ""), nombre: f.replace(/\.sql$/, "").replace(/_/g, " / ") }));
  } catch { return []; }
}
const leerSql = (rel: string) => fs.readFileSync(path.join(SQL_DIR, rel), "utf8");

export const slugDe = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

export type DatosAlta = {
  nombre: string; slug: string; rubro?: string; tipo_negocio?: string; contacto?: string;
  monto_mensual: number; meses_gratis: number; primer_pago: boolean; medio?: string;
  dueno: { usuario: string; nombre: string; clave: string };
  admin: { usuario: string; nombre: string; clave: string };
  database_url?: string;   // opcional: base creada a mano
  es_prueba: boolean;      // demostración: no cuenta en los totales y nunca se suspende
};

export class AltaError extends Error {}

export function validar(b: any): DatosAlta {
  const t = (v: any, n = 80) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const nombre = t(b.nombre, 80);
  if (nombre.length < 2) throw new AltaError("Ingresá el nombre del negocio");
  const slug = slugDe(t(b.slug) || nombre);
  if (!SLUG.test(slug)) throw new AltaError("El link tiene que tener entre 3 y 40 letras, números o guiones");
  if (RESERVADOS.has(slug)) throw new AltaError("Ese link está reservado, elegí otro");
  const persona = (x: any, quien: string) => {
    const p = { usuario: t(x?.usuario, 40).toLowerCase(), nombre: t(x?.nombre, 80), clave: String(x?.clave || "") };
    if (!/^[a-z0-9._-]{3,40}$/.test(p.usuario)) throw new AltaError(`Usuario del ${quien}: entre 3 y 40 letras o números, sin espacios`);
    if (p.nombre.length < 2) throw new AltaError(`Ingresá el nombre del ${quien}`);
    if (p.clave.length < 8 || p.clave.length > 200) throw new AltaError(`La contraseña del ${quien} tiene que tener al menos 8 caracteres`);
    return p;
  };
  const dueno = persona(b.dueno, "dueño"), admin = persona(b.admin, "administrador");
  if (dueno.usuario === admin.usuario) throw new AltaError("El usuario del dueño tiene que ser distinto al del administrador");
  const monto = Number(b.monto_mensual);
  if (!Number.isFinite(monto) || monto < 0 || monto > 100_000_000) throw new AltaError("Cuota mensual inválida");
  const gratis = Math.trunc(Number(b.meses_gratis || 0));
  if (!(gratis >= 0 && gratis <= 12)) throw new AltaError("Meses gratis: de 0 a 12");
  const rubro = t(b.rubro, 40);
  if (rubro && !rubros().some((r) => r.id === rubro)) throw new AltaError("Rubro inválido");
  const url = t(b.database_url, 500);
  if (url && !/^postgres(ql)?:\/\//.test(url)) throw new AltaError("La connection string tiene que empezar con postgresql://");
  return {
    nombre, slug, rubro: rubro || undefined, tipo_negocio: t(b.tipo_negocio, 60) || undefined, contacto: t(b.contacto, 60) || undefined,
    monto_mensual: monto, meses_gratis: gratis, primer_pago: !!b.primer_pago && gratis === 0, medio: t(b.medio, 30) || undefined,
    dueno, admin, database_url: url || undefined, es_prueba: !!b.es_prueba,
  };
}

/** Espera a que la base nueva acepte conexiones (Neon tarda unos segundos en prenderla) */
async function conectar(url: string): Promise<Pool> {
  const p = makePool(url, 1);
  for (let i = 0; i < 12; i++) {
    try { await p.query("SELECT 1"); return p; }
    catch (e) { if (i === 11) { await p.end().catch(() => {}); throw e; } await new Promise((r) => setTimeout(r, 2500)); }
  }
  return p;
}

export async function darDeAlta(d: DatosAlta): Promise<{ id: number; slug: string }> {
  try { await poolCentral.query(`SELECT credenciales, es_prueba FROM comercios LIMIT 0`); }
  catch (e: any) {
    if (e?.code === "42703") throw new AltaError("Falta actualizar la base central: corré sql/central/ACTUALIZAR_01_credenciales_y_prueba.sql en stockea-central");
    throw e;
  }
  const { rows: ya } = await poolCentral.query(`SELECT 1 FROM comercios WHERE slug = $1`, [d.slug]);
  if (ya.length) throw new AltaError("Ya hay un comercio con ese link");

  let neonId: string | null = null;
  let url = d.database_url;
  if (!url) { const p = await crearProyectoNeon(`stockea-${d.slug}`); neonId = p.id; url = p.url; }

  let db: Pool | null = null;
  try {
    db = await conectar(url);
    const { rows: tablas } = await db.query(`SELECT to_regclass('public.sales') IS NOT NULL AS hay`);
    if (tablas[0]?.hay) throw new AltaError("Esa base ya tiene un sistema instalado: usá una base vacía");

    await db.query(leerSql("comercio/ESQUEMA_COMERCIO.sql"));
    if (d.rubro) await db.query(leerSql(`rubros/${d.rubro}.sql`));

    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const aj = (k: string, v: string) => c.query(
        `INSERT INTO ajustes_sistema (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, updated_at = NOW()`, [k, v]);
      await aj("owner_username", d.dueno.usuario);
      await aj("owner_display_name", d.dueno.nombre);
      await aj("owner_password_hash", hashPassword(d.dueno.clave));
      if (d.tipo_negocio) await aj("business_type", d.tipo_negocio);
      await c.query(`INSERT INTO app_users (username, display_name, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
        [d.admin.usuario, d.admin.nombre, hashPassword(d.admin.clave)]);
      await c.query(`INSERT INTO business_settings (key, value) VALUES ('business_name', $1)
                     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`, [d.nombre.slice(0, 60)]);
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; }
    finally { c.release(); }

    // Base central: el comercio, su vencimiento y (si corresponde) el primer pago
    const hoy = `(NOW() AT TIME ZONE 'America/Argentina/Tucuman')::date`;
    const meses = d.meses_gratis > 0 ? d.meses_gratis : d.primer_pago ? 1 : 0;
    const { rows: [com] } = await poolCentral.query(
      `INSERT INTO comercios (slug, nombre, database_url, neon_project_id, monto_mensual, pagado_hasta, contacto, notas, credenciales, es_prueba)
       VALUES ($1, $2, $3, $4, $5, (${hoy} + make_interval(months => $6))::date, $7, $8, $9, $10) RETURNING id, pagado_hasta::text`,
      [d.slug, d.nombre, url, neonId, d.es_prueba ? 0 : d.monto_mensual, meses, d.contacto || null,
       d.es_prueba ? "Comercio de prueba / demostración" : d.meses_gratis ? `${d.meses_gratis} mes(es) gratis` : null,
       cifrar({ dueno: { usuario: d.dueno.usuario, clave: d.dueno.clave, at: new Date().toISOString() },
                admin: { usuario: d.admin.usuario, clave: d.admin.clave, at: new Date().toISOString() } }),
       d.es_prueba]);
    if (d.primer_pago && !d.es_prueba)
      await poolCentral.query(
        `INSERT INTO comercio_pagos (comercio_id, concepto, meses, monto, medio, periodo_desde, periodo_hasta, notas)
         VALUES ($1, 'mensual', 1, $2, $3, ${hoy}, $4, 'Primer mes')`, [com.id, d.monto_mensual, d.medio || null, com.pagado_hasta]);
    return { id: com.id, slug: d.slug };
  } catch (e: any) {
    if (e?.code === "42703") e = new AltaError("Falta actualizar la base central: corré sql/central/ACTUALIZAR_01_credenciales_y_prueba.sql en stockea-central");
    if (neonId) await borrarProyectoNeon(neonId).catch((x) => console.error("[alta] no se pudo borrar el proyecto de Neon", neonId, x));
    throw e;
  } finally {
    if (db) await db.end().catch(() => {});
  }
}

/** Abre una conexión corta a la base de un comercio (para cambiarle la clave del dueño, etc.) */
export async function conComercio<T>(url: string, fn: (p: Pool) => Promise<T>): Promise<T> {
  const p = makePool(url, 1);
  try { return await fn(p); } finally { await p.end().catch(() => {}); }
}
