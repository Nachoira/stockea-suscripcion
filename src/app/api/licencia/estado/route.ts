// ESTADO DE LA LICENCIA — GET /api/licencia/estado (público, sin montos)
// Lo usan el panel (aviso / pantalla de suspendido) y el middleware (corta la API si está suspendido).
import { NextResponse } from "next/server";
import { leerLicencia } from "@/lib/licencia";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await leerLicencia(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[licencia]", e);
    // Ante un error de base NO se bloquea a nadie
    return NextResponse.json({ error: "No se pudo leer la licencia" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
