// PANEL /super — ajustes (tus claves, valen para todos los comercios)
// GET → claves tapadas;  PUT { neon_api_key?, neon_org_id?, neon_region?, gemini_api_key?, imagekit_private_key?,
//                             clave_actual?, clave_nueva? }
import { NextRequest, NextResponse } from "next/server";
import { requireSuper, superAjuste, guardarSuperAjustes, leerSuper, verificarSuper } from "@/lib/super";
import { hashPassword } from "@/lib/auth";
import { olvidarAjustesPanel } from "@/lib/ajustes";
export const dynamic = "force-dynamic";

const SECRETOS = ["neon_api_key", "gemini_api_key", "imagekit_private_key"];
const TEXTOS = ["neon_org_id", "neon_region"];
const REGIONES = ["aws-us-east-1", "aws-us-east-2", "aws-us-west-2", "aws-eu-central-1", "aws-eu-west-2", "aws-ap-southeast-1", "aws-ap-southeast-2", "aws-sa-east-1"];

async function leer() {
  const o: Record<string, string> = {};
  for (const k of SECRETOS) { const v = await superAjuste(k); o[k] = v ? `••••${v.slice(-4)}` : ""; }
  for (const k of TEXTOS) o[k] = await superAjuste(k);
  if (!o.neon_region) o.neon_region = "aws-us-east-1";
  return { ...o, regiones: REGIONES };
}

export async function GET(req: NextRequest) {
  const no = await requireSuper(req); if (no) return no;
  return NextResponse.json(await leer(), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: NextRequest) {
  const no = await requireSuper(req); if (no) return no;
  const b = await req.json().catch(() => ({}));
  const pares: Record<string, string | null> = {};
  for (const k of SECRETOS) if (k in b) pares[k] = String(b[k] ?? "").trim().slice(0, 300) || null;
  if ("neon_org_id" in b) pares.neon_org_id = String(b.neon_org_id ?? "").trim().slice(0, 80) || null;
  if ("neon_region" in b) {
    if (!REGIONES.includes(String(b.neon_region))) return NextResponse.json({ error: "Región inválida" }, { status: 400 });
    pares.neon_region = String(b.neon_region);
  }
  if (b.clave_nueva) {
    const u = leerSuper(req)!;
    if (!(await verificarSuper(u, String(b.clave_actual || "")))) return NextResponse.json({ error: "La contraseña actual no es correcta" }, { status: 401 });
    if (String(b.clave_nueva).length < 10) return NextResponse.json({ error: "La contraseña nueva tiene que tener al menos 10 caracteres" }, { status: 400 });
    pares.super_clave_hash = hashPassword(String(b.clave_nueva));
  }
  await guardarSuperAjustes(pares);
  olvidarAjustesPanel();
  return NextResponse.json(await leer());
}
