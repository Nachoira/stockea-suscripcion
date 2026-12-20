// PLAN Y PAGOS — GET /api/licencia (solo el dueño)
// Modalidad, cuota, vencimiento e historial de pagos. Solo lectura: los pagos se
// registran por SQL (sql/licencia/registrar_pago.sql).
import { NextRequest, NextResponse } from "next/server";
import { requireOwner, errorResponse } from "@/lib/pos";
import { leerLicenciaDetalle } from "@/lib/licencia";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const unauth = requireOwner(req); if (unauth) return unauth;
  try { return NextResponse.json(await leerLicenciaDetalle(), { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { return errorResponse(e); }
}
