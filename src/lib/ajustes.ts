// ═══════════════════════════════════════════════════════════════════
// AJUSTES DEL SISTEMA (tabla ajustes_sistema, sql/02_ajustes.sql) — SOLO SERVIDOR
// Reemplaza a las variables de entorno: en Vercel solo queda DATABASE_URL.
//   • Dueño: owner_username / owner_password_hash / owner_display_name
//   • Servicios: gemini_api_key, business_type, business_profile,
//                imagekit_private_key, imagekit_folder, whatsapp_group_url
// Si una clave no está en la base se usa la variable de entorno vieja (instalaciones anteriores).
// Se guarda 30 s en memoria para no consultar la base en cada pedido.
// ═══════════════════════════════════════════════════════════════════
import { pool, poolCentral, esMultiComercio, comercioActual } from "@/lib/db";

export const SERVICIOS = [
  "gemini_api_key", "business_type", "business_profile",
  "imagekit_private_key", "imagekit_folder", "whatsapp_group_url",
] as const;
export type Servicio = (typeof SERVICIOS)[number];

/** Claves secretas: nunca se mandan completas al navegador */
export const SECRETOS: Servicio[] = ["gemini_api_key", "imagekit_private_key"];

const ENV_VIEJA: Record<string, string> = {
  gemini_api_key: "GEMINI_API_KEY", business_type: "BUSINESS_TYPE", business_profile: "BUSINESS_PROFILE",
  imagekit_private_key: "IMAGEKIT_PRIVATE_KEY", imagekit_folder: "IMAGEKIT_FOLDER", whatsapp_group_url: "WHATSAPP_GROUP_URL",
  owner_username: "OWNER_USERNAME", owner_password_hash: "OWNER_PASSWORD_HASH", owner_display_name: "OWNER_DISPLAY_NAME",
};

// Caché por comercio (en modo un comercio, la clave es "")
const g = globalThis as unknown as { ajCache?: Map<string, { at: number; map: Map<string, string> }> };
const TTL = 30_000;
const cacheAj = (g.ajCache ??= new Map());

async function todas(): Promise<Map<string, string>> {
  const k = comercioActual() || "";
  const hit = cacheAj.get(k);
  if (hit && Date.now() - hit.at < TTL) return hit.map;
  let map = new Map<string, string>();
  try {
    const { rows } = await pool.query(`SELECT clave, valor FROM ajustes_sistema`);
    map = new Map(rows.filter((r: any) => r.valor != null).map((r: any) => [r.clave, r.valor]));
  } catch (e: any) {
    if (e?.code !== "42P01") throw e;   // todavía no se corrió sql/02_ajustes.sql
  }
  cacheAj.set(k, { at: Date.now(), map });
  return map;
}

export function olvidarAjustes() { cacheAj.clear(); }

// Modo suscripción: tus claves de Gemini e ImageKit (panel /super → Ajustes) valen para
// todos los comercios que no carguen una propia. La carpeta de fotos es la del comercio.
const DE_PANEL = new Set(["gemini_api_key", "imagekit_private_key"]);
let panelCache: { at: number; map: Map<string, string> } | null = null;
export async function ajustesPanel(): Promise<Map<string, string>> {
  if (panelCache && Date.now() - panelCache.at < TTL) return panelCache.map;
  const { rows } = await poolCentral.query(`SELECT clave, valor FROM super_ajustes WHERE valor IS NOT NULL`);
  panelCache = { at: Date.now(), map: new Map(rows.map((r: any) => [r.clave, r.valor])) };
  return panelCache.map;
}
export function olvidarAjustesPanel() { panelCache = null; }

/** Valor de un ajuste (base del comercio → panel /super → variable de entorno vieja → "") */
export async function ajuste(clave: string): Promise<string> {
  const v = (await todas()).get(clave);
  if (v != null && v !== "") return v;
  if (await esMultiComercio()) {
    if (DE_PANEL.has(clave)) { const pv = (await ajustesPanel()).get(clave); if (pv) return pv; }
    if (clave === "imagekit_folder") return `/${comercioActual() || "articulos"}`;
  }
  const env = ENV_VIEJA[clave];
  return (env && process.env[env]) || "";
}

export async function guardarAjustes(pares: Record<string, string | null>, client: { query: typeof pool.query } = pool) {
  for (const [clave, valor] of Object.entries(pares)) {
    if (valor === null || valor === "") await client.query(`DELETE FROM ajustes_sistema WHERE clave = $1`, [clave]);
    else await client.query(
      `INSERT INTO ajustes_sistema (clave, valor, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, updated_at = NOW()`, [clave, valor]);
  }
  olvidarAjustes();
}

/** Rubro para las indicaciones a la IA */
export async function rubroIA() {
  return {
    rubro: (await ajuste("business_type")) || "un comercio",
    celu: (await ajuste("business_profile")) === "celulares",
  };
}

/** ¿Falta instalar? (no hay dueño ni en la base ni en variables viejas) */
export async function instalacionPendiente(): Promise<boolean> {
  return !(await ajuste("owner_username")) || !(await ajuste("owner_password_hash")) && !process.env.OWNER_PASSWORD;
}
