// ¿Con qué comercio está esta compu? — GET /api/comercio
// → { multi: false }                                    (instalación de un solo comercio)
// → { multi: true, comercio: { slug, nombre } | null }  (suscripción; null = falta entrar con el link)
import { NextResponse } from "next/server";
import { esMultiComercio, comercioActual, comercioPorSlug } from "@/lib/db";
export const dynamic = "force-dynamic";

export async function GET() {
  const h = { "Cache-Control": "no-store" };
  try {
    if (!(await esMultiComercio())) return NextResponse.json({ multi: false }, { headers: h });
    const slug = comercioActual();
    const c = slug ? await comercioPorSlug(slug) : null;
    return NextResponse.json({ multi: true, comercio: c ? { slug: c.slug, nombre: c.nombre } : null }, { headers: h });
  } catch (e) {
    console.error("[comercio]", e);
    return NextResponse.json({ multi: false, error: "Sin conexión con la base" }, { status: 500, headers: h });
  }
}
