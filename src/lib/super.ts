// ═══════════════════════════════════════════════════════════════════
// PANEL /super — acceso tuyo (SOLO SERVIDOR)
// Usuario y clave en la base CENTRAL (super_ajustes: super_usuario / super_clave_hash).
// La primera vez se crean con el código que muestra sql/central/INSTALAR_CENTRAL.sql.
// La sesión es una cookie aparte (stk_super), firmada con su propia clave: no sirve
// como sesión de ningún comercio y viceversa.
// ═══════════════════════════════════════════════════════════════════
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { poolCentral, esMultiComercio } from "@/lib/db";
import { secretoBase, safeEqual, checkPasswordHash, clientIp } from "@/lib/auth";

export const SUPER_COOKIE = "stk_super";
const HORAS = 8;

function clave(): string | null {
  const b = secretoBase();
  return b ? crypto.createHmac("sha256", b).update("stockea:super:v1").digest("hex") : null;
}
const firmar = (p: string, k: string) => crypto.createHmac("sha256", k).update(p).digest("base64url");

export async function superAjuste(c: string): Promise<string> {
  const { rows } = await poolCentral.query(`SELECT valor FROM super_ajustes WHERE clave = $1`, [c]);
  return rows[0]?.valor || "";
}
export async function guardarSuperAjustes(pares: Record<string, string | null>) {
  for (const [c, v] of Object.entries(pares)) {
    if (v === null || v === "") await poolCentral.query(`DELETE FROM super_ajustes WHERE clave = $1`, [c]);
    else await poolCentral.query(
      `INSERT INTO super_ajustes (clave, valor, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, updated_at = NOW()`, [c, v]);
  }
}

export function tokenSuper(usuario: string): string {
  const k = clave(); if (!k) throw new Error("Falta DATABASE_URL");
  const p = Buffer.from(JSON.stringify({ u: usuario, exp: Math.floor(Date.now() / 1000) + HORAS * 3600 })).toString("base64url");
  return `${p}.${firmar(p, k)}`;
}

export function leerSuper(req: NextRequest): string | null {
  const k = clave(); const t = req.cookies.get(SUPER_COOKIE)?.value;
  if (!k || !t || t.length > 500) return null;
  const [p, s] = t.split(".");
  if (!p || !s || !safeEqual(s, firmar(p, k))) return null;
  try {
    const d = JSON.parse(Buffer.from(p, "base64url").toString());
    return typeof d.exp === "number" && d.exp > Date.now() / 1000 ? String(d.u) : null;
  } catch { return null; }
}

export function ponerCookieSuper(res: NextResponse, usuario: string) {
  res.cookies.set({ name: SUPER_COOKIE, value: tokenSuper(usuario), httpOnly: true, sameSite: "strict",
    secure: process.env.NODE_ENV === "production", path: "/", maxAge: HORAS * 3600 });
}
export function sacarCookieSuper(res: NextResponse) {
  res.cookies.set({ name: SUPER_COOKIE, value: "", maxAge: 0, path: "/", httpOnly: true, sameSite: "strict" });
}

/** Corta si no es el panel (o si esta instalación no es de varios comercios) */
export async function requireSuper(req: NextRequest) {
  try {
    if (!(await esMultiComercio()))
      return NextResponse.json({ error: "Este sistema no está en modo suscripción (falta la base central)" }, { status: 404 });
  } catch { return NextResponse.json({ error: "Sin conexión con la base central" }, { status: 500 }); }
  if (!leerSuper(req)) return NextResponse.json({ error: "Iniciá sesión en el panel", code: "SUPER_LOGIN" }, { status: 401 });
  return null;
}

export async function verificarSuper(usuario: string, pass: string): Promise<boolean> {
  const u = await superAjuste("super_usuario");
  const h = await superAjuste("super_clave_hash");
  const ok = !!u && !!h && safeEqual(usuario.trim().toLowerCase(), u) && checkPasswordHash(pass, h);
  return ok;
}

// ─── Límite de intentos (en la base central) ─────────────────────────
export async function intentos(req: NextRequest, sumar: boolean): Promise<number> {
  const key = `super:${clientIp(req)}`;
  if (sumar) {
    const { rows } = await poolCentral.query(
      `INSERT INTO rate_limits (key, window_start, count) VALUES ($1, NOW(), 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start < NOW() - INTERVAL '15 minutes' THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN rate_limits.window_start < NOW() - INTERVAL '15 minutes' THEN NOW() ELSE rate_limits.window_start END
       RETURNING count`, [key]);
    return rows[0].count;
  }
  const { rows } = await poolCentral.query(
    `SELECT count FROM rate_limits WHERE key = $1 AND window_start >= NOW() - INTERVAL '15 minutes'`, [key]);
  return rows[0]?.count || 0;
}
export async function limpiarIntentos(req: NextRequest) {
  await poolCentral.query(`DELETE FROM rate_limits WHERE key = $1`, [`super:${clientIp(req)}`]);
}
