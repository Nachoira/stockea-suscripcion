// LINK PROPIO DE CADA COMERCIO (modo suscripción) — stockea.../kiosco-pepe
// Guarda el comercio en esta compu/celular (cookie por 1 año) y lleva al panel.
// Las rutas fijas (/admin, /super, /ticket, /api) tienen prioridad sobre esta.
import { NextRequest, NextResponse } from "next/server";
import { esMultiComercio, comercioPorSlug, COMERCIO_COOKIE, SLUG } from "@/lib/db";
export const dynamic = "force-dynamic";

const noEncontrado = () => new NextResponse(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
   <body style="font-family:system-ui;background:#f2f4f7;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0">
   <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px;max-width:380px;text-align:center">
   <h1 style="font-size:20px;margin:0 0 8px">Comercio no encontrado</h1>
   <p style="color:#475467;font-size:14px;margin:0">Revisá el link que te pasaron.</p></div></body>`,
  { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });

export async function GET(req: NextRequest, { params }: { params: { comercio: string } }) {
  const slug = String(params.comercio || "").toLowerCase();
  try {
    if (!SLUG.test(slug) || !(await esMultiComercio()) || !(await comercioPorSlug(slug))) return noEncontrado();
  } catch (e) {
    console.error("[comercio]", e);
    return noEncontrado();
  }
  const res = NextResponse.redirect(new URL("/admin", req.url));
  res.cookies.set({
    name: COMERCIO_COOKIE, value: slug, path: "/", httpOnly: true, sameSite: "lax",
    secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
