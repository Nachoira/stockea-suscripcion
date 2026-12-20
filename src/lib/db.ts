import { Pool, type PoolClient } from "pg";
import { cookies, headers } from "next/headers";

// ═══════════════════════════════════════════════════════════════════
// CONEXIÓN A LA BASE
//
// Dos formas de funcionar, con el MISMO código:
//   • Un comercio (venta / instalaciones viejas): DATABASE_URL es la base del comercio.
//   • Varios comercios (suscripción): DATABASE_URL es la BASE CENTRAL (tabla "comercios",
//     sql/central/INSTALAR_CENTRAL.sql). Cada comercio tiene su propia base en Neon; se
//     elige por la cookie "stk_c" que deja su link (stockea.../kiosco-pepe).
// Todo el sistema usa `pool` igual que siempre: acá se decide a qué base va.
// ═══════════════════════════════════════════════════════════════════

type G = { pgPool?: Pool; pgPools?: Map<string, Pool> };
const g = globalThis as unknown as G;

// Neon y Vercel cortan las conexiones que quedan quietas. Si el sistema intenta reusar una
// conexión ya cortada, la consulta queda colgada ~15 s y falla. Por eso: las quietas se
// cierran solas a los 10 s, se mantienen vivas mientras se usan, y si una lectura falla por
// conexión cortada se reintenta una vez.
export function makePool(connectionString: string | undefined, max = 10) {
  const p = new Pool({
    connectionString,
    // Neon exige SSL; para una base local de pruebas: DATABASE_SSL=off
    ssl: process.env.DATABASE_SSL === "off" ? false : { rejectUnauthorized: false },
    max,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    allowExitOnIdle: false,
  });
  p.on("error", (e) => console.warn("[db] conexión cortada:", e.message));

  const CORTADA = /terminated|ECONNRESET|EPIPE|ETIMEDOUT|Connection terminated|socket|closed/i;
  const original = p.query.bind(p) as (...a: any[]) => any;
  (p as any).query = (...args: any[]) => {
    if (typeof args[args.length - 1] === "function") return original(...args);
    return original(...args).catch((e: any) => {
      const sql = String(typeof args[0] === "string" ? args[0] : args[0]?.text || "").trim();
      if (!/^(SELECT|WITH)\b/i.test(sql) || /\b(INSERT|UPDATE|DELETE)\b/i.test(sql) || !CORTADA.test(String(e?.message || e?.code || ""))) throw e;
      console.warn("[db] reintento por conexión cortada:", e.message);
      return original(...args);
    });
  };
  return p;
}

/** Base de DATABASE_URL: la del comercio (modo un comercio) o la CENTRAL (modo suscripción) */
export const poolCentral: Pool = g.pgPool ?? makePool(process.env.DATABASE_URL, 10);
g.pgPool = poolCentral;
const pools: Map<string, Pool> = (g.pgPools ??= new Map());

// ─── ¿Varios comercios? (existe la tabla "comercios" en DATABASE_URL) ──────────
let multi: { v: boolean; at: number } | null = null;
export async function esMultiComercio(): Promise<boolean> {
  if (multi && (multi.v || Date.now() - multi.at < 60_000)) return multi.v;
  const { rows } = await poolCentral.query(`SELECT to_regclass('public.comercios') IS NOT NULL AS si`);
  multi = { v: rows[0]?.si === true, at: Date.now() };
  return multi.v;
}

// ─── Comercio actual ────────────────────────────────────────────────
export const COMERCIO_COOKIE = "stk_c";
export const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** Slug del comercio de este pedido: cookie del link, o encabezado puesto por el middleware (tickets públicos) */
export function comercioActual(): string | null {
  let v: string | null | undefined = null;
  try { v = headers().get("x-stk-c"); } catch {}
  if (!v) { try { v = cookies().get(COMERCIO_COOKIE)?.value; } catch {} }
  v = (v || "").trim().toLowerCase();
  return SLUG.test(v) ? v : null;
}

export type Comercio = {
  id: number; slug: string; nombre: string; database_url: string; estado: "activo" | "baja";
};
const cacheCom = new Map<string, { at: number; c: Comercio | null }>();
export function olvidarComercio(slug?: string) { if (slug) cacheCom.delete(slug); else cacheCom.clear(); }

export async function comercioPorSlug(slug: string): Promise<Comercio | null> {
  const hit = cacheCom.get(slug);
  if (hit && Date.now() - hit.at < 60_000) return hit.c;
  const { rows } = await poolCentral.query(
    `SELECT id, slug, nombre, database_url, estado FROM comercios WHERE slug = $1`, [slug]);
  const c = (rows[0] as Comercio) || null;
  cacheCom.set(slug, { at: Date.now(), c });
  return c;
}

export class SinComercioError extends Error {
  code = "SIN_COMERCIO";
  constructor() { super("Entrá con el link de tu comercio"); }
}

/** Pool de la base que corresponde a este pedido */
export async function poolActual(): Promise<Pool> {
  if (!(await esMultiComercio())) return poolCentral;
  const slug = comercioActual();
  if (!slug) throw new SinComercioError();
  const c = await comercioPorSlug(slug);
  if (!c) throw new SinComercioError();
  let p = pools.get(slug);
  if (!p) { p = makePool(c.database_url, 4); pools.set(slug, p); }
  return p;
}

/** Cierra el pool de un comercio (al cambiarle la base o darlo de baja) */
export function cerrarPool(slug: string) {
  const p = pools.get(slug);
  if (p) { pools.delete(slug); p.end().catch(() => {}); }
  olvidarComercio(slug);
}

/**
 * El `pool` que usa todo el sistema. Se comporta igual que un Pool de pg
 * (query / connect), pero cada llamada va a la base del comercio actual.
 */
export const pool: Pool = {
  query: (...args: any[]) => poolActual().then((p) => (p.query as any)(...args)),
  connect: (): Promise<PoolClient> => poolActual().then((p) => p.connect()),
  on: () => pool,
} as unknown as Pool;

export async function query<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  let retries = 3;
  while (retries > 0) {
    try {
      const { rows } = await pool.query(sql, params);
      return rows as T[];
    } catch (e: any) {
      retries--;
      if (retries === 0 || e instanceof SinComercioError) throw e;
      await new Promise(r => setTimeout(r, 500));
    }
  }
  throw new Error("Query failed after retries");
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}
